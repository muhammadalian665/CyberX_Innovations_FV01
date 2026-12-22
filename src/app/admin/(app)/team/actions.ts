"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { RoleKey } from "@/generated/prisma/enums";
import { clientIp } from "@/lib/client-ip";
import { env } from "@/lib/env";
import { toActionError, type ActionResult } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { escapeHtml, sendMail } from "@/lib/mailer";
import { requireUser } from "@/modules/auth/dal";
import { teamMemberSchema } from "@/modules/users/schema";
import {
  createPasswordResetLink,
  createTeamMember,
  setTeamMemberActive,
  updateTeamMember,
} from "@/modules/users/service";

const idSchema = z.string().min(1).max(191);

/** The token goes after "#", which browsers never send to the server, so it stays out of access logs. */
const linkFor = (token: string) => `${env.APP_URL}/admin/set-password#token=${token}`;

async function requestIp() {
  return clientIp(await headers(), env.TRUSTED_PROXY_HOPS);
}

function failure(err: unknown): Extract<ActionResult, { ok: false }> {
  if (err instanceof z.ZodError) {
    const fields: Record<string, string[]> = {};
    for (const issue of err.issues) (fields[String(issue.path[0] ?? "form")] ??= []).push(issue.message);
    return { ok: false, code: "VALIDATION", message: "Please check the highlighted fields.", fields };
  }
  const result = toActionError(err);
  if (result.code === "INTERNAL") logger.error("team.action_failed", err);
  return result;
}

export type AddMemberState =
  | { status: "idle" }
  | { status: "error"; message: string; fields?: Record<string, string[]> }
  | { status: "created"; name: string; link: string; emailed: boolean };

export async function addTeamMember(_prev: AddMemberState, formData: FormData): Promise<AddMemberState> {
  const user = await requireUser();
  try {
    const { user: member, token } = await createTeamMember(
      user,
      {
        name: String(formData.get("name") ?? ""),
        email: String(formData.get("email") ?? ""),
        role: String(formData.get("role") ?? "") as RoleKey,
      },
      { ip: await requestIp() },
    );
    const link = linkFor(token);
    // Best effort: the administrator can always copy the link and send it themselves.
    const emailed = await sendMail({
      to: member.email,
      subject: "You've been added to the CyberX Innovations CRM",
      text: `Hi ${member.name},\n\n${user.name} added you to the CyberX Innovations CRM. Set your password with this link (it works once, for 72 hours):\n\n${link}\n`,
      html: `<p>Hi ${escapeHtml(member.name)},</p><p>${escapeHtml(user.name)} added you to the CyberX Innovations CRM. Set your password with this link (it works once, for 72 hours):</p><p><a href="${link}">Set your password</a></p>`,
    });
    revalidatePath("/admin/team");
    return { status: "created", name: member.name, link, emailed };
  } catch (err) {
    const result = failure(err);
    return { status: "error", message: result.message, fields: result.fields };
  }
}

export async function saveTeamMember(
  userId: string,
  input: { name: string; role: string },
): Promise<ActionResult> {
  const user = await requireUser();
  try {
    await updateTeamMember(
      user,
      idSchema.parse(userId),
      teamMemberSchema.pick({ name: true, role: true }).parse(input),
      { ip: await requestIp() },
    );
  } catch (err) {
    return failure(err);
  }
  revalidatePath("/admin", "layout");
  return { ok: true, data: undefined };
}

export async function setTeamMemberStatus(userId: string, isActive: boolean): Promise<ActionResult> {
  const user = await requireUser();
  try {
    await setTeamMemberActive(user, idSchema.parse(userId), z.boolean().parse(isActive), {
      ip: await requestIp(),
    });
  } catch (err) {
    return failure(err);
  }
  revalidatePath("/admin", "layout");
  return { ok: true, data: undefined };
}

export async function makePasswordResetLink(userId: string): Promise<ActionResult<{ link: string }>> {
  const user = await requireUser();
  try {
    const token = await createPasswordResetLink(user, idSchema.parse(userId), { ip: await requestIp() });
    return { ok: true, data: { link: linkFor(token) } };
  } catch (err) {
    return failure(err);
  }
}
