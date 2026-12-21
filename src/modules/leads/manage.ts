import "server-only";
import type { LeadStatus } from "@/generated/prisma/enums";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { can, ROLES, type Permission } from "@/lib/rbac";
import type { SessionUser } from "@/modules/auth/session";

/**
 * Changes made to leads from the CRM. Every function takes the acting user,
 * checks the permission itself, records an activity on the lead and writes
 * the audit log, so callers can't skip any of it.
 */

export const NOTE_MAX_LENGTH = 5000;

/** Roles whose members work on leads, and so can be assigned one. */
export const LEAD_ROLES = ROLES.filter((role) => can(role, "lead.view"));

type Meta = { ip?: string };

function assertCan(actor: SessionUser, permission: Permission) {
  if (!can(actor.role, permission)) throw new AppError("FORBIDDEN", "You don't have permission to do that.");
}

const leadGone = () => new AppError("NOT_FOUND", "This lead no longer exists or has been archived.");

export async function changeLeadStatus(actor: SessionUser, leadId: string, to: LeadStatus, meta: Meta = {}) {
  assertCan(actor, "lead.update");
  const lead = await db.lead.findFirst({ where: { id: leadId, archivedAt: null }, select: { status: true } });
  if (!lead) throw leadGone();
  if (lead.status === to) return;

  await db.$transaction(async (tx) => {
    // Only move from the status this user saw, so a colleague's change in between isn't overwritten.
    const { count } = await tx.lead.updateMany({
      where: { id: leadId, status: lead.status, archivedAt: null },
      data: { status: to },
    });
    if (count === 0) {
      throw new AppError(
        "CONFLICT",
        "Someone else changed this lead a moment ago. Reload the page and try again.",
      );
    }
    await tx.activity.create({
      data: {
        type: "lead.status_changed",
        subjectType: "LEAD",
        subjectId: leadId,
        actorId: actor.id,
        data: { from: lead.status, to },
      },
    });
  });
  await audit({
    action: "lead.status_changed",
    actorId: actor.id,
    entity: "lead",
    entityId: leadId,
    ip: meta.ip,
    diff: { from: lead.status, to },
  });
}

export async function assignLead(
  actor: SessionUser,
  leadId: string,
  assigneeId: string | null,
  meta: Meta = {},
) {
  assertCan(actor, "lead.assign");
  const lead = await db.lead.findFirst({
    where: { id: leadId, archivedAt: null },
    select: { assigneeId: true },
  });
  if (!lead) throw leadGone();
  if (lead.assigneeId === assigneeId) return;

  let assigneeName: string | null = null;
  if (assigneeId) {
    const assignee = await db.user.findFirst({
      where: { id: assigneeId, isActive: true, role: { in: LEAD_ROLES } },
      select: { name: true },
    });
    if (!assignee) throw new AppError("VALIDATION", "Choose an active team member who works on leads.");
    assigneeName = assignee.name;
  }

  await db.$transaction([
    db.lead.update({ where: { id: leadId }, data: { assigneeId } }),
    db.activity.create({
      data: {
        type: "lead.assigned",
        subjectType: "LEAD",
        subjectId: leadId,
        actorId: actor.id,
        // The name is kept as it was at the time, so the history still reads correctly after renames.
        data: { to: assigneeId, toName: assigneeName },
      },
    }),
  ]);
  await audit({
    action: "lead.assigned",
    actorId: actor.id,
    entity: "lead",
    entityId: leadId,
    ip: meta.ip,
    diff: { from: lead.assigneeId, to: assigneeId },
  });
}

export async function addLeadNote(actor: SessionUser, leadId: string, body: string): Promise<string> {
  assertCan(actor, "lead.update");
  const text = body.trim();
  if (!text) throw new AppError("VALIDATION", "Write something before saving the note.");
  if (text.length > NOTE_MAX_LENGTH) {
    throw new AppError(
      "VALIDATION",
      `Keep notes under ${NOTE_MAX_LENGTH.toLocaleString("en-GB")} characters.`,
    );
  }
  const lead = await db.lead.findFirst({ where: { id: leadId, archivedAt: null }, select: { id: true } });
  if (!lead) throw leadGone();

  const note = await db.note.create({
    data: { subjectType: "LEAD", subjectId: leadId, authorId: actor.id, body: text },
    select: { id: true },
  });
  return note.id;
}

/** Soft delete: the lead leaves every list but its record and history stay in the database. */
export async function archiveLead(actor: SessionUser, leadId: string, meta: Meta = {}) {
  assertCan(actor, "lead.archive");
  await db.$transaction(async (tx) => {
    const { count } = await tx.lead.updateMany({
      where: { id: leadId, archivedAt: null },
      data: { archivedAt: new Date() },
    });
    if (count === 0) throw leadGone();
    await tx.activity.create({
      data: { type: "lead.archived", subjectType: "LEAD", subjectId: leadId, actorId: actor.id },
    });
  });
  await audit({ action: "lead.archived", actorId: actor.id, entity: "lead", entityId: leadId, ip: meta.ip });
}
