import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { DealStage, DomainKey, LeadSource, LeadStatus, ProjectStatus } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { can, type Permission } from "@/lib/rbac";
import type { SessionUser } from "@/modules/auth/session";
import { OPEN_DEAL_STAGES } from "@/modules/deals/labels";
import { within, type Range } from "./period";

/**
 * Figures for the reports page, all read straight from the database. Archived
 * records are left out. Money stays per currency and as strings: amounts in
 * different currencies are never added, and estimates never count as revenue.
 */

function assertCan(actor: SessionUser, ...permissions: Permission[]) {
  if (!permissions.every((p) => can(actor.role, p)))
    throw new AppError("FORBIDDEN", "You don't have permission to see this report.");
}

export type Count<K extends string> = { key: K; count: number };
export type MoneyTotal = { currency: string; amount: string };

const counts = <K extends string>(
  rows: Array<{ _count: { _all: number } } & Record<string, unknown>>,
  by: string,
) =>
  rows
    .map((r) => ({ key: (r[by] ?? "NONE") as K, count: r._count._all }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));

export async function getLeadReport(actor: SessionUser, range: Range) {
  assertCan(actor, "report.view", "lead.view");
  const where: Prisma.LeadWhereInput = { archivedAt: null, createdAt: within(range) };
  const [total, bySource, byDomain, byStatus, converted] = await Promise.all([
    db.lead.count({ where }),
    db.lead.groupBy({ by: ["source"], where, _count: { _all: true } }),
    db.lead.groupBy({ by: ["domain"], where, _count: { _all: true } }),
    db.lead.groupBy({ by: ["status"], where, _count: { _all: true } }),
    db.lead.count({ where: { ...where, convertedClientId: { not: null } } }),
  ]);
  return {
    total,
    converted,
    bySource: counts<LeadSource>(bySource, "source"),
    byDomain: counts<DomainKey | "NONE">(byDomain, "domain"),
    byStatus: counts<LeadStatus>(byStatus, "status"),
  };
}

const sumByCurrency = (
  rows: Array<{ currency: string; _sum: { value: Prisma.Decimal | null } }>,
): MoneyTotal[] =>
  rows
    .filter((r) => r._sum.value && !r._sum.value.isZero())
    .map((r) => ({ currency: r.currency, amount: r._sum.value!.toString() }))
    .sort((a, b) => a.currency.localeCompare(b.currency));

export async function getDealReport(actor: SessionUser, range: Range) {
  assertCan(actor, "report.view", "deal.view");
  const closedIn = within(range);
  const won: Prisma.DealWhereInput = { archivedAt: null, stage: "WON", closedAt: closedIn ?? { not: null } };
  const lost: Prisma.DealWhereInput = {
    archivedAt: null,
    stage: "LOST",
    closedAt: closedIn ?? { not: null },
  };
  const open: Prisma.DealWhereInput = { archivedAt: null, stage: { in: [...OPEN_DEAL_STAGES] } };

  const [wonDeals, lostCount, wonValue, byOwner, pipeline] = await Promise.all([
    db.deal.findMany({ where: won, select: { createdAt: true, closedAt: true }, take: 10_000 }),
    db.deal.count({ where: lost }),
    db.deal.groupBy({ by: ["currency"], where: won, _sum: { wonValue: true } }),
    db.deal.groupBy({
      by: ["ownerId", "currency"],
      where: won,
      _sum: { wonValue: true },
      _count: { _all: true },
    }),
    db.deal.groupBy({
      by: ["stage", "currency"],
      where: open,
      _sum: { estimatedValue: true },
      _count: { _all: true },
    }),
  ]);

  const owners = await db.user.findMany({
    where: { id: { in: byOwner.map((o) => o.ownerId).filter((id): id is string => Boolean(id)) } },
    select: { id: true, name: true },
  });
  const ownerName = new Map(owners.map((o) => [o.id, o.name]));
  const ownerRows = new Map<string, { name: string; count: number; totals: MoneyTotal[] }>();
  for (const row of byOwner) {
    const key = row.ownerId ?? "none";
    const entry = ownerRows.get(key) ?? {
      name: row.ownerId ? (ownerName.get(row.ownerId) ?? "Former team member") : "No owner",
      count: 0,
      totals: [],
    };
    entry.count += row._count._all;
    if (row._sum.wonValue)
      entry.totals.push({ currency: row.currency, amount: row._sum.wonValue.toString() });
    ownerRows.set(key, entry);
  }

  const days = wonDeals
    .filter((d) => d.closedAt)
    .map((d) => (d.closedAt!.getTime() - d.createdAt.getTime()) / 86_400_000);
  const closed = wonDeals.length + lostCount;

  return {
    wonCount: wonDeals.length,
    lostCount,
    winRate: closed ? wonDeals.length / closed : null,
    averageDaysToWin: days.length ? Math.round(days.reduce((a, b) => a + b, 0) / days.length) : null,
    wonValue: sumByCurrency(
      wonValue.map((w) => ({ currency: w.currency, _sum: { value: w._sum.wonValue } })),
    ),
    byOwner: [...ownerRows.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    pipeline: OPEN_DEAL_STAGES.map((stage: DealStage) => {
      const rows = pipeline.filter((p) => p.stage === stage);
      return {
        stage,
        count: rows.reduce((sum, r) => sum + r._count._all, 0),
        estimated: sumByCurrency(
          rows.map((r) => ({ currency: r.currency, _sum: { value: r._sum.estimatedValue } })),
        ),
      };
    }),
  };
}

const FINISHED: ProjectStatus[] = ["COMPLETED", "CANCELLED"];

export async function getProjectReport(actor: SessionUser, range: Range, now: Date) {
  assertCan(actor, "report.view", "project.view");
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const live: Prisma.ProjectWhereInput = { archivedAt: null };
  const doneIn = within(range);

  const [byStatus, overdueProjects, overdueTasks, completedTasks, byPerson] = await Promise.all([
    db.project.groupBy({ by: ["status"], where: live, _count: { _all: true } }),
    db.project.count({ where: { ...live, status: { notIn: FINISHED }, dueDate: { lt: today } } }),
    db.task.count({ where: { project: live, status: { not: "DONE" }, dueDate: { lt: today } } }),
    db.task.count({ where: { project: live, status: "DONE", completedAt: doneIn ?? { not: null } } }),
    db.task.groupBy({
      by: ["assigneeId"],
      where: { project: live, status: "DONE", completedAt: doneIn ?? { not: null } },
      _count: { _all: true },
    }),
  ]);

  const people = await db.user.findMany({
    where: { id: { in: byPerson.map((p) => p.assigneeId).filter((id): id is string => Boolean(id)) } },
    select: { id: true, name: true },
  });
  const name = new Map(people.map((p) => [p.id, p.name]));
  const statuses = counts<ProjectStatus>(byStatus, "status");

  return {
    active: statuses.filter((s) => !FINISHED.includes(s.key)).reduce((sum, s) => sum + s.count, 0),
    overdueProjects,
    overdueTasks,
    completedTasks,
    byStatus: statuses,
    byPerson: byPerson
      .map((p) => ({
        name: p.assigneeId ? (name.get(p.assigneeId) ?? "Former team member") : "Unassigned",
        count: p._count._all,
      }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
  };
}
