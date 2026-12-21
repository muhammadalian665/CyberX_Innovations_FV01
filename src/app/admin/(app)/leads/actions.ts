"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { LeadStatus } from "@/generated/prisma/enums";
import { clientIp } from "@/lib/client-ip";
import { env } from "@/lib/env";
import { toActionError, type ActionResult } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { requireUser } from "@/modules/auth/dal";
import { addLeadNote, archiveLead, assignLead, changeLeadStatus } from "@/modules/leads/manage";

const leadIdSchema = z.string().min(1).max(191);

async function requestIp() {
  return clientIp(await headers(), env.TRUSTED_PROXY_HOPS);
}

function failure(err: unknown): Extract<ActionResult, { ok: false }> {
  if (err instanceof z.ZodError) return { ok: false, code: "VALIDATION", message: "That value isn't valid." };
  const result = toActionError(err);
  if (result.code === "INTERNAL") logger.error("leads.action_failed", err);
  return result;
}

/** Every CRM screen shows lead data, so a change refreshes them all. */
function refreshCrm() {
  revalidatePath("/admin", "layout");
}

// requireUser() stays outside the try blocks: it signs the user out by redirecting, which works by throwing.

export async function setLeadStatus(leadId: string, status: string): Promise<ActionResult> {
  const user = await requireUser();
  try {
    await changeLeadStatus(user, leadIdSchema.parse(leadId), z.enum(LeadStatus).parse(status), {
      ip: await requestIp(),
    });
  } catch (err) {
    return failure(err);
  }
  refreshCrm();
  return { ok: true, data: undefined };
}

export async function setLeadAssignee(leadId: string, assigneeId: string | null): Promise<ActionResult> {
  const user = await requireUser();
  try {
    await assignLead(user, leadIdSchema.parse(leadId), assigneeId ? leadIdSchema.parse(assigneeId) : null, {
      ip: await requestIp(),
    });
  } catch (err) {
    return failure(err);
  }
  refreshCrm();
  return { ok: true, data: undefined };
}

export async function addNoteToLead(leadId: string, body: string): Promise<ActionResult> {
  const user = await requireUser();
  try {
    await addLeadNote(user, leadIdSchema.parse(leadId), z.string().max(20_000).parse(body));
  } catch (err) {
    return failure(err);
  }
  refreshCrm();
  return { ok: true, data: undefined };
}

export async function archiveLeadAndReturn(leadId: string): Promise<ActionResult> {
  const user = await requireUser();
  try {
    await archiveLead(user, leadIdSchema.parse(leadId), { ip: await requestIp() });
  } catch (err) {
    return failure(err);
  }
  refreshCrm();
  redirect("/admin/leads");
}
