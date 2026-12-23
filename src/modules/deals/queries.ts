import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { can } from "@/lib/rbac";
import { loadFeed } from "@/modules/activity/feed";
import type { SessionUser } from "@/modules/auth/session";
import { OPEN_DEAL_STAGES } from "./labels";
import { DEAL_ROLES } from "./service";

/** Reads for the CRM. Money leaves as strings and totals stay per currency: amounts in different currencies are never added together. */

function assertCanView(actor: SessionUser) {
  if (!can(actor.role, "deal.view"))
    throw new AppError("FORBIDDEN", "You don't have permission to see deals.");
}

export type MoneyTotal = { currency: string; amount: string };

const byCurrency = (
  groups: Array<{ currency: string; _sum: { amount: Prisma.Decimal | null } }>,
): MoneyTotal[] =>
  groups
    .filter((g) => g._sum.amount && !g._sum.amount.isZero())
    .map((g) => ({ currency: g.currency, amount: g._sum.amount!.toString() }))
    .sort((a, b) => a.currency.localeCompare(b.currency));

export type DealFilters = { mine: boolean; q?: string };

export function parseDealFilters(params: Record<string, string | string[] | undefined>): DealFilters {
  const one = (key: string) => {
    const value = params[key];
    return (Array.isArray(value) ? value[0] : value) || undefined;
  };
  const q = one("q")?.trim().slice(0, 100);
  return { mine: one("owner") === "me", q: q || undefined };
}

const CARD = {
  id: true,
  title: true,
  stage: true,
  estimatedValue: true,
  wonValue: true,
  currency: true,
  expectedCloseAt: true,
  closedAt: true,
  owner: { select: { name: true } },
  client: { select: { companyName: true } },
  lead: { select: { name: true, company: true } },
} as const;

type CardRow = Prisma.DealGetPayload<{ select: typeof CARD }>;

const toCard = (d: CardRow) => ({
  id: d.id,
  title: d.title,
  stage: d.stage,
  estimatedValue: d.estimatedValue.toString(),
  wonValue: d.wonValue?.toString() ?? null,
  currency: d.currency,
  expectedCloseAt: d.expectedCloseAt,
  closedAt: d.closedAt,
  owner: d.owner?.name ?? null,
  party: d.client?.companyName ?? d.lead?.company ?? d.lead?.name ?? "",
});

export type DealCard = ReturnType<typeof toCard>;

/** Open deals by stage with estimated totals, this year's won business, and recently closed deals. */
export async function getPipeline(actor: SessionUser, filters: DealFilters) {
  assertCanView(actor);
  const scope: Prisma.DealWhereInput = { archivedAt: null };
  if (filters.mine) scope.ownerId = actor.id;
  if (filters.q) {
    scope.OR = [
      { title: { contains: filters.q } },
      { client: { companyName: { contains: filters.q } } },
      { lead: { name: { contains: filters.q } } },
      { lead: { company: { contains: filters.q } } },
    ];
  }
  const open = { ...scope, stage: { in: [...OPEN_DEAL_STAGES] } };
  const yearStart = new Date(Date.UTC(new Date().getUTCFullYear(), 0, 1));

  const [openDeals, stageTotals, wonThisYear, closed] = await Promise.all([
    db.deal.findMany({
      where: open,
      orderBy: [{ expectedCloseAt: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
      take: 300,
      select: CARD,
    }),
    db.deal.groupBy({ by: ["stage", "currency"], where: open, _sum: { estimatedValue: true } }),
    db.deal.groupBy({
      by: ["currency"],
      where: { ...scope, stage: "WON", closedAt: { gte: yearStart } },
      _sum: { wonValue: true },
    }),
    db.deal.findMany({
      where: { ...scope, stage: { in: ["WON", "LOST"] } },
      orderBy: { closedAt: "desc" },
      take: 10,
      select: CARD,
    }),
  ]);

  const stages = OPEN_DEAL_STAGES.map((stage) => ({
    stage,
    deals: openDeals.filter((d) => d.stage === stage).map(toCard),
    totals: byCurrency(
      stageTotals
        .filter((t) => t.stage === stage)
        .map((t) => ({ currency: t.currency, _sum: { amount: t._sum.estimatedValue } })),
    ),
  }));

  const openTotals = new Map<string, Prisma.Decimal>();
  for (const t of stageTotals) {
    if (!t._sum.estimatedValue) continue;
    const prev = openTotals.get(t.currency);
    openTotals.set(t.currency, prev ? prev.plus(t._sum.estimatedValue) : t._sum.estimatedValue);
  }

  return {
    stages,
    openEstimated: byCurrency([...openTotals].map(([currency, amount]) => ({ currency, _sum: { amount } }))),
    wonThisYear: byCurrency(
      wonThisYear.map((w) => ({ currency: w.currency, _sum: { amount: w._sum.wonValue } })),
    ),
    closed: closed.map(toCard),
  };
}

export async function getDealDetail(actor: SessionUser, id: string) {
  assertCanView(actor);
  const deal = await db.deal.findFirst({
    where: { id, archivedAt: null },
    select: {
      ...CARD,
      createdAt: true,
      clientId: true,
      leadId: true,
      ownerId: true,
      client: { select: { id: true, companyName: true, archivedAt: true } },
      lead: { select: { id: true, name: true, company: true, archivedAt: true } },
    },
  });
  if (!deal) return null;
  return { deal, feed: await loadFeed("DEAL", id) };
}

/** Clients, leads and owners a deal can be linked to. */
export async function listDealChoices(actor: SessionUser) {
  assertCanView(actor);
  const [clients, leads, owners] = await Promise.all([
    db.client.findMany({
      where: { archivedAt: null },
      orderBy: { companyName: "asc" },
      take: 1000,
      select: { id: true, companyName: true },
    }),
    db.lead.findMany({
      where: { archivedAt: null, status: { not: "LOST" } },
      orderBy: { createdAt: "desc" },
      take: 500,
      select: { id: true, name: true, company: true },
    }),
    db.user.findMany({
      where: { isActive: true, role: { in: DEAL_ROLES } },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);
  return { clients, leads, owners };
}

/** The deals of one client or one lead, for its page. */
export async function listLinkedDeals(actor: SessionUser, link: { clientId: string } | { leadId: string }) {
  assertCanView(actor);
  const deals = await db.deal.findMany({
    where: { ...link, archivedAt: null },
    orderBy: { createdAt: "desc" },
    select: CARD,
  });
  return deals.map(toCard);
}
