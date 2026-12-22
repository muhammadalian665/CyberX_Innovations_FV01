import "server-only";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import type { ClientStatus } from "@/generated/prisma/enums";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { can, type Permission } from "@/lib/rbac";
import { cleanNoteBody } from "@/modules/activity/feed";
import type { SessionUser } from "@/modules/auth/session";
import { clientSchema, contactSchema, type ClientInput, type ContactInput } from "./schema";

/**
 * Changes made to clients and their contacts from the CRM, including turning
 * a lead into a client. Every function checks the permission itself, records
 * an activity on the client and writes the audit log.
 */

type Meta = { ip?: string };
type Db = Prisma.TransactionClient;

function assertCan(actor: SessionUser, permission: Permission) {
  if (!can(actor.role, permission)) throw new AppError("FORBIDDEN", "You don't have permission to do that.");
}

const clientGone = () => new AppError("NOT_FOUND", "This client no longer exists or has been archived.");
const contactGone = () => new AppError("NOT_FOUND", "This contact no longer exists.");

const logActivity = (tx: Db, clientId: string, actorId: string, type: string, data?: Prisma.InputJsonValue) =>
  tx.activity.create({ data: { type, subjectType: "CLIENT", subjectId: clientId, actorId, data } });

async function activeClient(tx: Db, clientId: string) {
  const client = await tx.client.findFirst({
    where: { id: clientId, archivedAt: null },
    select: { id: true, companyName: true, primaryEmail: true, phone: true, website: true, status: true },
  });
  if (!client) throw clientGone();
  return client;
}

/** One active client per email address, so the same company isn't entered twice. */
async function assertEmailFree(tx: Db, email: string, exceptClientId?: string) {
  const existing = await tx.client.findFirst({
    where: {
      primaryEmail: email,
      archivedAt: null,
      ...(exceptClientId ? { id: { not: exceptClientId } } : {}),
    },
    select: { companyName: true },
  });
  if (existing)
    throw new AppError("CONFLICT", `A client with this email already exists: ${existing.companyName}.`);
}

async function activeContact(contactId: string) {
  const contact = await db.contact.findFirst({
    where: { id: contactId, client: { archivedAt: null } },
    select: { id: true, clientId: true, name: true, isPrimary: true },
  });
  if (!contact) throw contactGone();
  return contact;
}

export async function createClient(
  actor: SessionUser,
  input: { client: ClientInput; contact?: ContactInput | null },
  meta: Meta = {},
): Promise<string> {
  assertCan(actor, "client.create");
  // Parsed together, so an error names its part: "client.phone" versus "contact.phone".
  const { client: data, contact } = z
    .object({ client: clientSchema, contact: contactSchema.nullable() })
    .parse({ client: input.client, contact: input.contact ?? null });
  await assertEmailFree(db, data.primaryEmail);

  const id = await db.$transaction(async (tx) => {
    const created = await tx.client.create({ data, select: { id: true } });
    if (contact) await tx.contact.create({ data: { ...contact, clientId: created.id, isPrimary: true } });
    await logActivity(tx, created.id, actor.id, "client.created");
    return created.id;
  });
  await audit({ action: "client.created", actorId: actor.id, entity: "client", entityId: id, ip: meta.ip });
  return id;
}

const DETAIL_FIELDS = ["companyName", "primaryEmail", "phone", "website"] as const;

export async function updateClient(
  actor: SessionUser,
  clientId: string,
  input: ClientInput,
  meta: Meta = {},
) {
  assertCan(actor, "client.update");
  const data = clientSchema.parse(input);
  const before = await activeClient(db, clientId);
  await assertEmailFree(db, data.primaryEmail, clientId);

  const changed = DETAIL_FIELDS.filter((field) => before[field] !== data[field]);
  if (changed.length === 0) return;
  await db.$transaction(async (tx) => {
    await tx.client.update({ where: { id: clientId }, data });
    await logActivity(tx, clientId, actor.id, "client.updated", { fields: [...changed] });
  });
  await audit({
    action: "client.updated",
    actorId: actor.id,
    entity: "client",
    entityId: clientId,
    ip: meta.ip,
    diff: {
      from: Object.fromEntries(changed.map((f) => [f, before[f]])),
      to: Object.fromEntries(changed.map((f) => [f, data[f]])),
    },
  });
}

export async function setClientStatus(
  actor: SessionUser,
  clientId: string,
  status: ClientStatus,
  meta: Meta = {},
) {
  assertCan(actor, "client.update");
  const before = await activeClient(db, clientId);
  if (before.status === status) return;
  await db.$transaction(async (tx) => {
    await tx.client.update({ where: { id: clientId }, data: { status } });
    await logActivity(tx, clientId, actor.id, "client.status_changed", { from: before.status, to: status });
  });
  await audit({
    action: "client.status_changed",
    actorId: actor.id,
    entity: "client",
    entityId: clientId,
    ip: meta.ip,
    diff: { from: before.status, to: status },
  });
}

/** Soft delete: the client leaves every list, but its record, contacts and history stay. */
export async function archiveClient(actor: SessionUser, clientId: string, meta: Meta = {}) {
  assertCan(actor, "client.archive");
  await db.$transaction(async (tx) => {
    const { count } = await tx.client.updateMany({
      where: { id: clientId, archivedAt: null },
      data: { archivedAt: new Date() },
    });
    if (count === 0) throw clientGone();
    await logActivity(tx, clientId, actor.id, "client.archived");
  });
  await audit({
    action: "client.archived",
    actorId: actor.id,
    entity: "client",
    entityId: clientId,
    ip: meta.ip,
  });
}

/** The first contact of a client becomes its primary contact. */
export async function addContact(actor: SessionUser, clientId: string, input: ContactInput): Promise<string> {
  assertCan(actor, "client.update");
  const data = contactSchema.parse(input);
  return db.$transaction(async (tx) => {
    await activeClient(tx, clientId);
    const hasPrimary = (await tx.contact.count({ where: { clientId, isPrimary: true } })) > 0;
    const contact = await tx.contact.create({
      data: { ...data, clientId, isPrimary: !hasPrimary },
      select: { id: true },
    });
    await logActivity(tx, clientId, actor.id, "client.contact_added", { name: data.name });
    return contact.id;
  });
}

export async function updateContact(actor: SessionUser, contactId: string, input: ContactInput) {
  assertCan(actor, "client.update");
  const data = contactSchema.parse(input);
  const contact = await activeContact(contactId);
  await db.$transaction(async (tx) => {
    await tx.contact.update({ where: { id: contactId }, data });
    await logActivity(tx, contact.clientId, actor.id, "client.contact_updated", { name: data.name });
  });
}

/** Exactly one contact per client is primary. */
export async function setPrimaryContact(actor: SessionUser, contactId: string) {
  assertCan(actor, "client.update");
  const contact = await activeContact(contactId);
  if (contact.isPrimary) return;
  await db.$transaction(async (tx) => {
    await tx.contact.updateMany({
      where: { clientId: contact.clientId, isPrimary: true },
      data: { isPrimary: false },
    });
    await tx.contact.update({ where: { id: contactId }, data: { isPrimary: true } });
    await logActivity(tx, contact.clientId, actor.id, "client.primary_contact_changed", {
      name: contact.name,
    });
  });
}

/** Removing the primary contact hands that role to the longest-standing remaining contact. */
export async function removeContact(actor: SessionUser, contactId: string) {
  assertCan(actor, "client.update");
  const contact = await activeContact(contactId);
  await db.$transaction(async (tx) => {
    await tx.contact.delete({ where: { id: contactId } });
    if (contact.isPrimary) {
      const next = await tx.contact.findFirst({
        where: { clientId: contact.clientId },
        orderBy: { createdAt: "asc" },
        select: { id: true },
      });
      if (next) await tx.contact.update({ where: { id: next.id }, data: { isPrimary: true } });
    }
    await logActivity(tx, contact.clientId, actor.id, "client.contact_removed", { name: contact.name });
  });
}

export async function addClientNote(actor: SessionUser, clientId: string, body: string): Promise<string> {
  assertCan(actor, "client.update");
  const text = cleanNoteBody(body);
  await activeClient(db, clientId);
  const note = await db.note.create({
    data: { subjectType: "CLIENT", subjectId: clientId, authorId: actor.id, body: text },
    select: { id: true },
  });
  return note.id;
}

export type ConversionChoice = { mode: "new"; companyName: string } | { mode: "existing"; clientId: string };

/**
 * Turns a lead into a client: either a new client (with the lead's person as
 * primary contact) or an existing one (adding them as a contact if they aren't
 * one yet). The lead is linked to the client and marked as won.
 */
export async function convertLeadToClient(
  actor: SessionUser,
  leadId: string,
  choice: ConversionChoice,
  meta: Meta = {},
): Promise<{ clientId: string }> {
  assertCan(actor, "lead.convert");
  assertCan(actor, choice.mode === "new" ? "client.create" : "client.update");

  const lead = await db.lead.findFirst({
    where: { id: leadId, archivedAt: null },
    select: { id: true, name: true, email: true, phone: true, status: true, convertedClientId: true },
  });
  if (!lead) throw new AppError("NOT_FOUND", "This lead no longer exists or has been archived.");
  const alreadyConverted = () =>
    new AppError("CONFLICT", "This lead has already been converted to a client.");
  if (lead.convertedClientId) throw alreadyConverted();

  const companyName = choice.mode === "new" ? clientSchema.shape.companyName.parse(choice.companyName) : null;
  if (companyName) await assertEmailFree(db, lead.email);

  const client = await db.$transaction(async (tx) => {
    let target: { id: string; companyName: string };
    if (companyName) {
      target = await tx.client.create({
        data: { companyName, primaryEmail: lead.email, phone: lead.phone },
        select: { id: true, companyName: true },
      });
      await tx.contact.create({
        data: { clientId: target.id, name: lead.name, email: lead.email, phone: lead.phone, isPrimary: true },
      });
      await logActivity(tx, target.id, actor.id, "client.created", { leadId: lead.id, leadName: lead.name });
    } else {
      target = await activeClient(tx, (choice as { clientId: string }).clientId);
      const isKnown = (await tx.contact.count({ where: { clientId: target.id, email: lead.email } })) > 0;
      if (!isKnown) {
        const hasPrimary = (await tx.contact.count({ where: { clientId: target.id, isPrimary: true } })) > 0;
        await tx.contact.create({
          data: {
            clientId: target.id,
            name: lead.name,
            email: lead.email,
            phone: lead.phone,
            isPrimary: !hasPrimary,
          },
        });
      }
      await logActivity(tx, target.id, actor.id, "client.lead_linked", {
        leadId: lead.id,
        leadName: lead.name,
      });
    }

    // Claim the lead atomically, so two people converting it at once can't both succeed.
    const { count } = await tx.lead.updateMany({
      where: { id: lead.id, convertedClientId: null, archivedAt: null },
      data: { convertedClientId: target.id, status: "WON" },
    });
    if (count === 0) throw alreadyConverted();

    const onLead = { subjectType: "LEAD" as const, subjectId: lead.id, actorId: actor.id };
    if (lead.status !== "WON") {
      await tx.activity.create({
        data: { ...onLead, type: "lead.status_changed", data: { from: lead.status, to: "WON" } },
      });
    }
    await tx.activity.create({
      data: {
        ...onLead,
        type: "lead.converted",
        data: { clientId: target.id, clientName: target.companyName },
      },
    });
    return target;
  });

  await audit({
    action: "lead.converted",
    actorId: actor.id,
    entity: "lead",
    entityId: lead.id,
    ip: meta.ip,
    diff: { clientId: client.id, mode: choice.mode },
  });
  return { clientId: client.id };
}
