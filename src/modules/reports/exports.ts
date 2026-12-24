import "server-only";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { can, type Permission } from "@/lib/rbac";
import type { SessionUser } from "@/modules/auth/session";
import { DEAL_STAGE_LABELS } from "@/modules/deals/labels";
import { DOMAIN_LABELS, LEAD_SOURCE_LABELS, LEAD_STATUS_LABELS } from "@/modules/leads/labels";
import { PRIORITY_LABELS, PROJECT_STATUS_LABELS } from "@/modules/projects/labels";
import { toCsv } from "./csv";
import { within, type PeriodKey, type Range } from "./period";

/** CSV downloads for a period. Each needs the export permission and the right to see the records; each is audited. */

export const EXPORT_KINDS = ["leads", "deals", "projects"] as const;
export type ExportKind = (typeof EXPORT_KINDS)[number];

/** Rows per file; a bigger period is cut here rather than loaded whole. */
export const EXPORT_LIMIT = 10_000;

const NEEDS: Record<ExportKind, Permission> = {
  leads: "lead.view",
  deals: "deal.view",
  projects: "project.view",
};

export function canExport(actor: SessionUser, kind: ExportKind): boolean {
  return can(actor.role, "report.export") && can(actor.role, NEEDS[kind]);
}

async function leadsCsv(range: Range) {
  const leads = await db.lead.findMany({
    where: { archivedAt: null, createdAt: within(range) },
    orderBy: { createdAt: "desc" },
    take: EXPORT_LIMIT,
    select: {
      createdAt: true,
      name: true,
      email: true,
      phone: true,
      company: true,
      domain: true,
      serviceInterest: true,
      budgetRange: true,
      source: true,
      status: true,
      assignee: { select: { name: true } },
      convertedClient: { select: { companyName: true } },
    },
  });
  return toCsv(
    [
      "Received",
      "Name",
      "Email",
      "Phone",
      "Company",
      "Practice",
      "Service",
      "Budget",
      "Source",
      "Status",
      "Assigned to",
      "Client",
    ],
    leads.map((l) => [
      l.createdAt,
      l.name,
      l.email,
      l.phone,
      l.company,
      l.domain ? DOMAIN_LABELS[l.domain] : "",
      l.serviceInterest,
      l.budgetRange,
      LEAD_SOURCE_LABELS[l.source],
      LEAD_STATUS_LABELS[l.status],
      l.assignee?.name,
      l.convertedClient?.companyName,
    ]),
  );
}

/** Deals opened or closed in the period. Estimated and agreed values are separate columns. */
async function dealsCsv(range: Range) {
  const period = within(range);
  const deals = await db.deal.findMany({
    where: { archivedAt: null, ...(period ? { OR: [{ createdAt: period }, { closedAt: period }] } : {}) },
    orderBy: { createdAt: "desc" },
    take: EXPORT_LIMIT,
    select: {
      createdAt: true,
      title: true,
      stage: true,
      currency: true,
      estimatedValue: true,
      wonValue: true,
      expectedCloseAt: true,
      closedAt: true,
      client: { select: { companyName: true } },
      lead: { select: { name: true } },
      owner: { select: { name: true } },
    },
  });
  return toCsv(
    [
      "Opened",
      "Deal",
      "Client",
      "Lead",
      "Owner",
      "Stage",
      "Currency",
      "Estimated value",
      "Agreed value",
      "Expected close",
      "Closed",
    ],
    deals.map((d) => [
      d.createdAt,
      d.title,
      d.client?.companyName,
      d.lead?.name,
      d.owner?.name,
      DEAL_STAGE_LABELS[d.stage],
      d.currency,
      d.estimatedValue.toString(),
      d.wonValue?.toString(),
      d.expectedCloseAt,
      d.closedAt,
    ]),
  );
}

async function projectsCsv(range: Range) {
  const projects = await db.project.findMany({
    where: { archivedAt: null, createdAt: within(range) },
    orderBy: { createdAt: "desc" },
    take: EXPORT_LIMIT,
    select: {
      createdAt: true,
      name: true,
      domain: true,
      status: true,
      priority: true,
      progress: true,
      startDate: true,
      dueDate: true,
      client: { select: { companyName: true } },
      _count: { select: { tasks: true } },
    },
  });
  return toCsv(
    [
      "Created",
      "Project",
      "Client",
      "Practice",
      "Status",
      "Priority",
      "Tasks",
      "Tasks done (%)",
      "Start",
      "Due",
    ],
    projects.map((p) => [
      p.createdAt,
      p.name,
      p.client.companyName,
      DOMAIN_LABELS[p.domain],
      PROJECT_STATUS_LABELS[p.status],
      PRIORITY_LABELS[p.priority],
      p._count.tasks,
      p.progress,
      p.startDate,
      p.dueDate,
    ]),
  );
}

const BUILD: Record<ExportKind, (range: Range) => Promise<string>> = {
  leads: leadsCsv,
  deals: dealsCsv,
  projects: projectsCsv,
};

export async function buildExport(
  actor: SessionUser,
  kind: ExportKind,
  period: PeriodKey,
  range: Range,
  meta: { ip?: string } = {},
): Promise<{ filename: string; csv: string }> {
  if (!canExport(actor, kind)) throw new AppError("FORBIDDEN", "You don't have permission to export this.");
  const csv = await BUILD[kind](range);
  await audit({
    action: "report.exported",
    actorId: actor.id,
    entity: "report",
    entityId: kind,
    ip: meta.ip,
    diff: { period },
  });
  const day = new Date().toISOString().slice(0, 10);
  return { filename: `cyberx-${kind}-${period}-${day}.csv`, csv };
}
