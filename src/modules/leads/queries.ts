import "server-only";
import type { DomainKey, LeadStatus } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { requirePermission } from "@/modules/auth/dal";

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

const EMPTY_COUNTS: Record<LeadStatus, number> = {
  NEW: 0,
  CONTACTED: 0,
  QUALIFIED: 0,
  PROPOSAL_SENT: 0,
  NEGOTIATION: 0,
  WON: 0,
  LOST: 0,
};

/** Live lead counts and the latest enquiries for the dashboard. Archived leads are left out. */
export async function getLeadOverview(): Promise<LeadOverview> {
  await requirePermission("lead.view");

  const active = { archivedAt: null };
  const [groups, lastSevenDays, recent] = await Promise.all([
    db.lead.groupBy({ by: ["status"], where: active, _count: { _all: true } }),
    db.lead.count({
      where: { ...active, createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } },
    }),
    db.lead.findMany({
      where: active,
      orderBy: { createdAt: "desc" },
      take: 6,
      select: { id: true, name: true, company: true, domain: true, status: true, createdAt: true },
    }),
  ]);

  const byStatus = { ...EMPTY_COUNTS };
  for (const g of groups) byStatus[g.status] = g._count._all;
  return { byStatus, lastSevenDays, recent };
}
