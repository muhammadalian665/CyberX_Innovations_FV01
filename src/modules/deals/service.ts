import "server-only";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import type { DealStage } from "@/generated/prisma/enums";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { can, ROLES, type Permission } from "@/lib/rbac";
import { cleanNoteBody } from "@/modules/activity/feed";
import type { SessionUser } from "@/modules/auth/session";
import { OPEN_DEAL_STAGES, type OpenDealStage } from "./labels";
import { amountSchema, dealSchema, type DealInput } from "./schema";

/**
 * Changes to deals. Estimated value and won value are kept apart on purpose:
 * the estimate is a forecast, and only the value agreed when a deal is won
 * counts as won business. Every change checks the permission, records an
 * activity on the deal and is audited.
 */

type Meta = { ip?: string };
type Tx = Prisma.TransactionClient;

/** Roles that work deals, and so can own one. */
export const DEAL_ROLES = ROLES.filter((role) => can(role, "deal.view"));

function assertCan(actor: SessionUser, permission: Permission) {
  if (!can(actor.role, permission)) throw new AppError("FORBIDDEN", "You don't have permission to do that.");
}

const dealGone = () => new AppError("NOT_FOUND", "This deal no longer exists or has been archived.");
const changedMeanwhile = () =>
  new AppError("CONFLICT", "Someone else changed this deal a moment ago. Reload the page and try again.");

const logActivity = (tx: Tx, dealId: string, actorId: string, type: string, data?: Prisma.InputJsonValue) =>
  tx.activity.create({ data: { type, subjectType: "DEAL", subjectId: dealId, actorId, data } });

async function activeDeal(tx: Tx, dealId: string) {
  const deal = await tx.deal.findFirst({
    where: { id: dealId, archivedAt: null },
    select: { id: true, title: true, stage: true, currency: true },
  });
  if (!deal) throw dealGone();
  return deal;
}

/** The client, lead and owner a deal points to must exist and be in use. */
async function checkLinks(
  tx: Tx,
  data: { clientId: string | null; leadId: string | null; ownerId: string | null },
) {
  if (
    data.clientId &&
    !(await tx.client.findFirst({ where: { id: data.clientId, archivedAt: null }, select: { id: true } }))
  ) {
    throw new AppError("VALIDATION", "Choose an active client.");
  }
  if (
    data.leadId &&
    !(await tx.lead.findFirst({ where: { id: data.leadId, archivedAt: null }, select: { id: true } }))
  ) {
    throw new AppError("VALIDATION", "Choose an active lead.");
  }
  if (
    data.ownerId &&
    !(await tx.user.findFirst({
      where: { id: data.ownerId, isActive: true, role: { in: DEAL_ROLES } },
      select: { id: true },
    }))
  ) {
    throw new AppError("VALIDATION", "Choose an active team member who works on deals.");
  }
}

export async function createDeal(actor: SessionUser, input: DealInput, meta: Meta = {}): Promise<string> {
  assertCan(actor, "deal.create");
  const data = dealSchema.parse(input);
  const id = await db.$transaction(async (tx) => {
    await checkLinks(tx, data);
    const deal = await tx.deal.create({
      data: { ...data, ownerId: data.ownerId ?? actor.id },
      select: { id: true },
    });
    await logActivity(tx, deal.id, actor.id, "deal.created", {
      estimatedValue: data.estimatedValue,
      currency: data.currency,
    });
    return deal.id;
  });
  await audit({ action: "deal.created", actorId: actor.id, entity: "deal", entityId: id, ip: meta.ip });
  return id;
}

export async function updateDeal(actor: SessionUser, dealId: string, input: DealInput, meta: Meta = {}) {
  assertCan(actor, "deal.update");
  const data = dealSchema.parse(input);
  await db.$transaction(async (tx) => {
    await activeDeal(tx, dealId);
    await checkLinks(tx, data);
    await tx.deal.update({ where: { id: dealId }, data });
    await logActivity(tx, dealId, actor.id, "deal.updated");
  });
  await audit({ action: "deal.updated", actorId: actor.id, entity: "deal", entityId: dealId, ip: meta.ip });
}

/** Moves a deal between open stages, or reopens a closed one (its won value and close date are cleared). */
export async function moveDeal(actor: SessionUser, dealId: string, stage: OpenDealStage, meta: Meta = {}) {
  assertCan(actor, "deal.update");
  const to = z.enum(OPEN_DEAL_STAGES).parse(stage);
  const from = await db.$transaction(async (tx) => {
    const deal = await activeDeal(tx, dealId);
    if (deal.stage === to) return null;
    const { count } = await tx.deal.updateMany({
      where: { id: dealId, stage: deal.stage, archivedAt: null },
      data: { stage: to, wonValue: null, closedAt: null },
    });
    if (count === 0) throw changedMeanwhile();
    await logActivity(tx, dealId, actor.id, "deal.stage_changed", { from: deal.stage, to });
    return deal.stage;
  });
  if (from) {
    await audit({
      action: "deal.stage_changed",
      actorId: actor.id,
      entity: "deal",
      entityId: dealId,
      ip: meta.ip,
      diff: { from, to },
    });
  }
}

async function close(
  actor: SessionUser,
  dealId: string,
  stage: Extract<DealStage, "WON" | "LOST">,
  values: { wonValue: string | null; reason: string | null },
  meta: Meta,
) {
  await db.$transaction(async (tx) => {
    const deal = await activeDeal(tx, dealId);
    if (deal.stage === stage)
      throw new AppError("CONFLICT", `This deal is already marked as ${stage.toLowerCase()}.`);
    const { count } = await tx.deal.updateMany({
      where: { id: dealId, stage: deal.stage, archivedAt: null },
      data: { stage, wonValue: values.wonValue, closedAt: new Date() },
    });
    if (count === 0) throw changedMeanwhile();
    await logActivity(tx, dealId, actor.id, stage === "WON" ? "deal.won" : "deal.lost", {
      from: deal.stage,
      ...(values.wonValue ? { wonValue: values.wonValue, currency: deal.currency } : {}),
      ...(values.reason ? { reason: values.reason } : {}),
    });
  });
  await audit({
    action: stage === "WON" ? "deal.won" : "deal.lost",
    actorId: actor.id,
    entity: "deal",
    entityId: dealId,
    ip: meta.ip,
    diff: { wonValue: values.wonValue, reason: values.reason },
  });
}

/** Won business is the value actually agreed, entered here, never the earlier estimate. */
export async function winDeal(actor: SessionUser, dealId: string, wonValue: string, meta: Meta = {}) {
  assertCan(actor, "deal.update");
  const value = amountSchema("won value").parse(wonValue);
  await close(actor, dealId, "WON", { wonValue: value, reason: null }, meta);
}

export async function loseDeal(actor: SessionUser, dealId: string, reason: string, meta: Meta = {}) {
  assertCan(actor, "deal.update");
  const why = z.string().trim().max(500, "Keep the reason under 500 characters").parse(reason);
  await close(actor, dealId, "LOST", { wonValue: null, reason: why || null }, meta);
}

export async function archiveDeal(actor: SessionUser, dealId: string, meta: Meta = {}) {
  assertCan(actor, "deal.archive");
  await db.$transaction(async (tx) => {
    await activeDeal(tx, dealId);
    await tx.deal.update({ where: { id: dealId }, data: { archivedAt: new Date() } });
    await logActivity(tx, dealId, actor.id, "deal.archived");
  });
  await audit({ action: "deal.archived", actorId: actor.id, entity: "deal", entityId: dealId, ip: meta.ip });
}

export async function addDealNote(actor: SessionUser, dealId: string, body: string): Promise<string> {
  assertCan(actor, "deal.update");
  const text = cleanNoteBody(body);
  await activeDeal(db, dealId);
  const note = await db.note.create({
    data: { subjectType: "DEAL", subjectId: dealId, authorId: actor.id, body: text },
    select: { id: true },
  });
  return note.id;
}
