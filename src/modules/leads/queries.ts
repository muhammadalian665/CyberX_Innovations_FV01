import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { DomainKey, LeadSource, LeadStatus } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { can, type Permission } from "@/lib/rbac";
import type { SessionUser } from "@/modules/auth/session";
import { LEADS_PAGE_SIZE, type LeadFilters } from "./filters";
import { LEAD_ROLES } from "./manage";

/** Reads for the CRM. Each takes the signed-in user and checks the permission itself. */

function assertCan(actor: SessionUser, permission: Permission) {
  if (!can(actor.role, permission)) throw new AppError("FORBIDDEN", "You don't have permission to see this.");
}

const ACTIVE = { archivedAt: null } as const;

const EMPTY_COUNTS: Record<LeadStatus, number> = {
  NEW: 0,
  CONTACTED: 0,
  QUALIFIED: 0,
  PROPOSAL_SENT: 0,
  NEGOTIATION: 0,
  WON: 0,
  LOST: 0,
};

export type LeadOverview = {
  byStatus: Record<LeadStatus, number>;
  lastSevenDays: number;
  recent: Array<{
    id: string;
    name: string;
    company: string | null;
    domain: DomainKey | null;
    status: LeadStatus;
    createdAt: Date;
  }>;
};

/** Live lead counts and the latest enquiries for the dashboard. Archived leads are left out. */
export async function getLeadOverview(actor: SessionUser): Promise<LeadOverview> {
  assertCan(actor, "lead.view");
  const [groups, lastSevenDays, recent] = await Promise.all([
    db.lead.groupBy({ by: ["status"], where: ACTIVE, _count: { _all: true } }),
    db.lead.count({
      where: { ...ACTIVE, createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } },
    }),
    db.lead.findMany({
      where: ACTIVE,
      orderBy: { createdAt: "desc" },
      take: 6,
      select: { id: true, name: true, company: true, domain: true, status: true, createdAt: true },
    }),
  ]);
  const byStatus = { ...EMPTY_COUNTS };
  for (const g of groups) byStatus[g.status] = g._count._all;
  return { byStatus, lastSevenDays, recent };
}

export type LeadListItem = {
  id: string;
  name: string;
  email: string;
  company: string | null;
  domain: DomainKey | null;
  status: LeadStatus;
  createdAt: Date;
  assignee: { name: string } | null;
};

export async function listLeads(actor: SessionUser, filters: LeadFilters) {
  assertCan(actor, "lead.view");
  const where: Prisma.LeadWhereInput = { ...ACTIVE };
  if (filters.status) where.status = filters.status;
  if (filters.service) where.domain = filters.service === "NONE" ? null : filters.service;
  if (filters.q) {
    where.OR = [
      { name: { contains: filters.q } },
      { email: { contains: filters.q } },
      { company: { contains: filters.q } },
    ];
  }

  const [total, rows] = await Promise.all([
    db.lead.count({ where }),
    db.lead.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (filters.page - 1) * LEADS_PAGE_SIZE,
      take: LEADS_PAGE_SIZE,
      select: {
        id: true,
        name: true,
        email: true,
        company: true,
        domain: true,
        status: true,
        createdAt: true,
        assignee: { select: { name: true } },
      },
    }),
  ]);
  return {
    rows: rows satisfies LeadListItem[],
    total,
    pageCount: Math.max(1, Math.ceil(total / LEADS_PAGE_SIZE)),
  };
}

export type LeadFeedItem =
  | { kind: "note"; id: string; at: Date; author: string; body: string }
  | { kind: "activity"; id: string; at: Date; actor: string | null; type: string; data: Prisma.JsonValue };

export type LeadDetail = {
  lead: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    company: string | null;
    domain: DomainKey | null;
    budgetRange: string | null;
    message: string;
    source: LeadSource;
    status: LeadStatus;
    createdAt: Date;
    assignee: { id: string; name: string } | null;
  };
  feed: LeadFeedItem[];
};

/** One lead with its notes and history, newest first; null when it doesn't exist or is archived. */
export async function getLeadDetail(actor: SessionUser, id: string): Promise<LeadDetail | null> {
  assertCan(actor, "lead.view");
  const lead = await db.lead.findFirst({
    where: { id, ...ACTIVE },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      company: true,
      domain: true,
      budgetRange: true,
      message: true,
      source: true,
      status: true,
      createdAt: true,
      assignee: { select: { id: true, name: true } },
    },
  });
  if (!lead) return null;

  const subject = { subjectType: "LEAD" as const, subjectId: id };
  const [notes, activities] = await Promise.all([
    db.note.findMany({
      where: subject,
      orderBy: { createdAt: "desc" },
      take: 200,
      select: { id: true, body: true, createdAt: true, author: { select: { name: true } } },
    }),
    db.activity.findMany({
      where: subject,
      orderBy: { createdAt: "desc" },
      take: 200,
      select: { id: true, type: true, data: true, createdAt: true, actor: { select: { name: true } } },
    }),
  ]);

  const feed: LeadFeedItem[] = [
    ...notes.map((n) => ({
      kind: "note" as const,
      id: n.id,
      at: n.createdAt,
      author: n.author.name,
      body: n.body,
    })),
    ...activities.map((a) => ({
      kind: "activity" as const,
      id: a.id,
      at: a.createdAt,
      actor: a.actor?.name ?? null,
      type: a.type,
      data: a.data,
    })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());

  return { lead, feed };
}

/** Active team members a lead can be assigned to. */
export async function listAssignableUsers(actor: SessionUser) {
  assertCan(actor, "lead.assign");
  return db.user.findMany({
    where: { isActive: true, role: { in: LEAD_ROLES } },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
}
