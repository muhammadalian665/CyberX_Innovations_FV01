"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { clientIp } from "@/lib/client-ip";
import { env } from "@/lib/env";
import { toActionError, type ActionResult } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { requireUser } from "@/modules/auth/dal";
import { OPEN_DEAL_STAGES } from "@/modules/deals/labels";
import type { DealInput } from "@/modules/deals/schema";
import {
  addDealNote,
  archiveDeal,
  createDeal,
  loseDeal,
  moveDeal,
  updateDeal,
  winDeal,
} from "@/modules/deals/service";

const idSchema = z.string().min(1).max(191);
type Failure = Extract<ActionResult, { ok: false }>;

async function requestIp() {
  return clientIp(await headers(), env.TRUSTED_PROXY_HOPS);
}

function failure(err: unknown): Failure {
  if (err instanceof z.ZodError) {
    const fields: Record<string, string[]> = {};
    for (const issue of err.issues)
      (fields[issue.path.length ? issue.path.join(".") : "form"] ??= []).push(issue.message);
    return { ok: false, code: "VALIDATION", message: "Please check the highlighted fields.", fields };
  }
  const result = toActionError(err);
  if (result.code === "INTERNAL") logger.error("deals.action_failed", err);
  return result;
}

/** Runs a change for the signed-in user and refreshes the CRM; requireUser() redirects by throwing, so it stays outside. */
async function run(
  change: (user: Awaited<ReturnType<typeof requireUser>>) => Promise<unknown>,
): Promise<ActionResult> {
  const user = await requireUser();
  try {
    await change(user);
  } catch (err) {
    return failure(err);
  }
  revalidatePath("/admin", "layout");
  return { ok: true, data: undefined };
}

export type FormState = { error?: Failure } | undefined;

export async function createDealFromForm(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const text = (key: string) => String(formData.get(key) ?? "");
  let id: string;
  try {
    id = await createDeal(
      user,
      {
        title: text("title"),
        clientId: text("clientId"),
        leadId: text("leadId"),
        ownerId: text("ownerId"),
        estimatedValue: text("estimatedValue"),
        currency: text("currency"),
        expectedCloseAt: text("expectedCloseAt"),
      },
      { ip: await requestIp() },
    );
  } catch (err) {
    return { error: failure(err) };
  }
  revalidatePath("/admin", "layout");
  redirect(`/admin/deals/${id}`);
}

export const saveDeal = async (dealId: string, input: DealInput) =>
  run(async (user) => updateDeal(user, idSchema.parse(dealId), input, { ip: await requestIp() }));

export const moveDealToStage = async (dealId: string, stage: string) =>
  run(async (user) =>
    moveDeal(user, idSchema.parse(dealId), z.enum(OPEN_DEAL_STAGES).parse(stage), { ip: await requestIp() }),
  );

export const markDealWon = async (dealId: string, wonValue: string) =>
  run(async (user) =>
    winDeal(user, idSchema.parse(dealId), z.string().max(40).parse(wonValue), { ip: await requestIp() }),
  );

export const markDealLost = async (dealId: string, reason: string) =>
  run(async (user) =>
    loseDeal(user, idSchema.parse(dealId), z.string().max(2000).parse(reason), { ip: await requestIp() }),
  );

export const addNoteToDeal = async (dealId: string, body: string) =>
  run((user) => addDealNote(user, idSchema.parse(dealId), z.string().max(20_000).parse(body)));

export async function archiveDealAndReturn(dealId: string): Promise<ActionResult> {
  const result = await run(async (user) =>
    archiveDeal(user, idSchema.parse(dealId), { ip: await requestIp() }),
  );
  if (result.ok) redirect("/admin/deals");
  return result;
}
