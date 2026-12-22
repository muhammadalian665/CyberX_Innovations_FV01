import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { can } from "@/lib/rbac";
import { loadFeed } from "@/modules/activity/feed";
import type { SessionUser } from "@/modules/auth/session";
import { CLIENTS_PAGE_SIZE, type ClientFilters } from "./filters";

/** Reads for the CRM. Each takes the signed-in user and checks the permission itself. */

function assertCanView(actor: SessionUser) {
  if (!can(actor.role, "client.view"))
    throw new AppError("FORBIDDEN", "You don't have permission to see clients.");
}

export async function listClients(actor: SessionUser, filters: ClientFilters) {
  assertCanView(actor);
  const where: Prisma.ClientWhereInput = { archivedAt: null };
  if (filters.status) where.status = filters.status;
  if (filters.q) {
    where.OR = [
      { companyName: { contains: filters.q } },
      { primaryEmail: { contains: filters.q } },
      { contacts: { some: { name: { contains: filters.q } } } },
    ];
  }

  const [total, rows] = await Promise.all([
    db.client.count({ where }),
    db.client.findMany({
      where,
      orderBy: { companyName: "asc" },
      skip: (filters.page - 1) * CLIENTS_PAGE_SIZE,
      take: CLIENTS_PAGE_SIZE,
      select: {
        id: true,
        companyName: true,
        primaryEmail: true,
        status: true,
        createdAt: true,
        contacts: { where: { isPrimary: true }, take: 1, select: { name: true } },
      },
    }),
  ]);
  return { rows, total, pageCount: Math.max(1, Math.ceil(total / CLIENTS_PAGE_SIZE)) };
}

/** One client with its contacts, the enquiries it came from, and its notes and history. */
export async function getClientDetail(actor: SessionUser, id: string) {
  assertCanView(actor);
  const client = await db.client.findFirst({
    where: { id, archivedAt: null },
    select: {
      id: true,
      companyName: true,
      primaryEmail: true,
      phone: true,
      website: true,
      status: true,
      createdAt: true,
      contacts: {
        orderBy: [{ isPrimary: "desc" }, { name: "asc" }],
        select: { id: true, name: true, title: true, email: true, phone: true, isPrimary: true },
      },
      convertedLeads: {
        orderBy: { createdAt: "desc" },
        select: { id: true, name: true, createdAt: true, archivedAt: true },
      },
    },
  });
  if (!client) return null;
  return { client, feed: await loadFeed("CLIENT", id) };
}

/** Active clients to pick from, e.g. when adding a lead to an existing client. */
export async function listClientChoices(actor: SessionUser) {
  assertCanView(actor);
  return db.client.findMany({
    where: { archivedAt: null },
    orderBy: { companyName: "asc" },
    take: 1000,
    select: { id: true, companyName: true, primaryEmail: true },
  });
}
