import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Table } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { NoAccess } from "@/components/admin/no-access";
import { can } from "@/lib/rbac";
import { requireUser } from "@/modules/auth/dal";
import { DEAL_STAGE_LABELS, formatMoney } from "@/modules/deals/labels";
import { DOMAIN_LABELS, LEAD_SOURCE_LABELS, LEAD_STATUS_LABELS } from "@/modules/leads/labels";
import { PROJECT_STATUS_LABELS } from "@/modules/projects/labels";
import { canExport, EXPORT_LIMIT, type ExportKind } from "@/modules/reports/exports";
import { PERIODS, parsePeriod, periodRange } from "@/modules/reports/period";
import { getDealReport, getLeadReport, getProjectReport, type MoneyTotal } from "@/modules/reports/queries";
import { DownloadButton, PeriodSelect } from "./report-controls";

export const metadata: Metadata = { title: "Reports" };

export default function ReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  return (
    <Suspense fallback={<Skeleton height={640} />}>
      <Reports searchParams={searchParams} />
    </Suspense>
  );
}

const number = (n: number) => n.toLocaleString("en-GB");
const percent = (ratio: number | null) =>
  ratio === null ? "No closed deals" : `${Math.round(ratio * 100)}%`;
const money = (totals: MoneyTotal[]) =>
  totals.length ? totals.map((t) => formatMoney(t.amount, t.currency)).join(", ") : "0";

async function Reports({ searchParams }: { searchParams: PageProps<"/admin/reports">["searchParams"] }) {
  const user = await requireUser();
  if (!can(user.role, "report.view")) return <NoAccess />;
  const period = parsePeriod((await searchParams).period);
  const now = new Date();
  const range = periodRange(period, now);

  const [leads, deals, projects] = await Promise.all([
    can(user.role, "lead.view") ? getLeadReport(user, range) : null,
    can(user.role, "deal.view") ? getDealReport(user, range) : null,
    can(user.role, "project.view") ? getProjectReport(user, range, now) : null,
  ]);
  const exportButton = (kind: ExportKind, label: string) =>
    canExport(user, kind) ? (
      <DownloadButton href={`/admin/reports/export/${kind}?period=${period}`} label={label} />
    ) : null;

  return (
    <VStack gap={8}>
      <HStack gap={4} hAlign="between" vAlign="end" wrap="wrap">
        <VStack gap={1}>
          <Heading level={1}>Reports</Heading>
          <Text color="secondary">
            {PERIODS[period]}, from live CRM records. Archived records are left out.
          </Text>
        </VStack>
        <PeriodSelect period={period} />
      </HStack>

      {leads && (
        <Section title="Leads" action={exportButton("leads", "Download leads CSV")}>
          <Tiles
            tiles={[
              {
                label: "Enquiries received",
                value: number(leads.total),
                hint: "Every source, in this period",
              },
              {
                label: "Became clients",
                value: number(leads.converted),
                hint: leads.total
                  ? `${Math.round((leads.converted / leads.total) * 100)}% of the enquiries received`
                  : "No enquiries in this period",
              },
            ]}
          />
          <Grid columns={{ minWidth: 280, max: 3, repeat: "fit" }} gap={4} align="start">
            <Breakdown
              title="By source"
              total={leads.total}
              rows={leads.bySource.map((r) => ({ label: LEAD_SOURCE_LABELS[r.key], count: r.count }))}
            />
            <Breakdown
              title="By practice"
              total={leads.total}
              rows={leads.byDomain.map((r) => ({
                label: r.key === "NONE" ? "Not sure yet" : DOMAIN_LABELS[r.key],
                count: r.count,
              }))}
            />
            <Breakdown
              title="Where they are now"
              total={leads.total}
              rows={leads.byStatus.map((r) => ({ label: LEAD_STATUS_LABELS[r.key], count: r.count }))}
            />
          </Grid>
        </Section>
      )}

      {deals && (
        <Section title="Deals" action={exportButton("deals", "Download deals CSV")}>
          <Tiles
            tiles={[
              {
                label: "Won",
                value: number(deals.wonCount),
                hint: `${number(deals.lostCount)} lost in this period`,
              },
              {
                label: "Agreed value won",
                value: money(deals.wonValue),
                hint: "What clients agreed to pay on deals won in this period",
              },
              { label: "Win rate", value: percent(deals.winRate), hint: "Won out of all deals closed" },
              {
                label: "Days to win",
                value: deals.averageDaysToWin === null ? "None won" : number(deals.averageDaysToWin),
                hint: "Average from opening a deal to winning it",
              },
            ]}
          />
          <Grid columns={{ minWidth: 320, max: 2, repeat: "fit" }} gap={4} align="start">
            <Card padding={5}>
              <VStack gap={3}>
                <Heading level={3}>Won by owner</Heading>
                <Table
                  data={deals.byOwner.map((o) => ({ id: o.name, ...o, value: money(o.totals) }))}
                  idKey="id"
                  columns={[
                    { key: "name", header: "Owner" },
                    { key: "count", header: "Deals won" },
                    { key: "value", header: "Agreed value" },
                  ]}
                  emptyState={<Text color="secondary">No deals won in this period.</Text>}
                />
              </VStack>
            </Card>
            <Card padding={5}>
              <VStack gap={3}>
                <VStack gap={1}>
                  <Heading level={3}>Open pipeline today</Heading>
                  <Text type="supporting" color="secondary">
                    Estimates on deals still being worked, whatever the period. A forecast, not revenue.
                  </Text>
                </VStack>
                <Table
                  data={deals.pipeline.map((p) => ({
                    id: p.stage,
                    stage: DEAL_STAGE_LABELS[p.stage],
                    count: p.count,
                    estimated: money(p.estimated),
                  }))}
                  idKey="id"
                  columns={[
                    { key: "stage", header: "Stage" },
                    { key: "count", header: "Deals" },
                    { key: "estimated", header: "Estimated value" },
                  ]}
                />
              </VStack>
            </Card>
          </Grid>
        </Section>
      )}

      {projects && (
        <Section title="Projects" action={exportButton("projects", "Download projects CSV")}>
          <Tiles
            tiles={[
              {
                label: "Active projects",
                value: number(projects.active),
                hint: "Not completed or cancelled",
              },
              {
                label: "Overdue projects",
                value: number(projects.overdueProjects),
                hint: "Past their due date",
              },
              {
                label: "Tasks completed",
                value: number(projects.completedTasks),
                hint: "Marked done in this period",
              },
              {
                label: "Overdue tasks",
                value: number(projects.overdueTasks),
                hint: "Open and past their due date",
              },
            ]}
          />
          <Grid columns={{ minWidth: 320, max: 2, repeat: "fit" }} gap={4} align="start">
            <Breakdown
              title="Projects by status"
              total={projects.byStatus.reduce((sum, s) => sum + s.count, 0)}
              rows={projects.byStatus.map((s) => ({ label: PROJECT_STATUS_LABELS[s.key], count: s.count }))}
              empty="No projects yet."
            />
            <Breakdown
              title="Tasks completed by person"
              total={projects.completedTasks}
              rows={projects.byPerson.map((p) => ({ label: p.name, count: p.count }))}
              empty="No tasks completed in this period."
            />
          </Grid>
        </Section>
      )}

      {(["leads", "deals", "projects"] as const).some((kind) => canExport(user, kind)) && (
        <Text type="supporting" color="secondary">
          Downloads cover the selected period, up to {number(EXPORT_LIMIT)} rows each, and are recorded in the
          audit log.
        </Text>
      )}
    </VStack>
  );
}

function Section({ title, action, children }: { title: string; action: ReactNode; children: ReactNode }) {
  return (
    <VStack gap={4}>
      <HStack gap={3} hAlign="between" vAlign="center" wrap="wrap">
        <Heading level={2}>{title}</Heading>
        {action}
      </HStack>
      {children}
    </VStack>
  );
}

function Tiles({ tiles }: { tiles: Array<{ label: string; value: string; hint: string }> }) {
  return (
    <Grid columns={{ minWidth: 180, max: 4, repeat: "fit" }} gap={4}>
      {tiles.map((t) => (
        <Card key={t.label} padding={5}>
          <VStack gap={2}>
            <Text type="supporting" color="secondary">
              {t.label}
            </Text>
            <Text type="display-3" hasTabularNumbers>
              {t.value}
            </Text>
            <Text type="supporting" color="secondary">
              {t.hint}
            </Text>
          </VStack>
        </Card>
      ))}
    </Grid>
  );
}

/** A meter list: each row's share of the whole, with its count. One hue; the label and the figure carry identity. */
function Breakdown({
  title,
  rows,
  total,
  empty = "Nothing in this period.",
}: {
  title: string;
  rows: Array<{ label: string; count: number }>;
  total: number;
  empty?: string;
}) {
  return (
    <Card padding={5}>
      <VStack gap={4}>
        <Heading level={3}>{title}</Heading>
        {rows.length === 0 || total === 0 ? (
          <Text color="secondary">{empty}</Text>
        ) : (
          rows.map((r) => (
            <VStack key={r.label} gap={1}>
              <HStack gap={3} hAlign="between" vAlign="center">
                <Text>{r.label}</Text>
                <Text hasTabularNumbers color="secondary">
                  {number(r.count)} ({Math.round((r.count / total) * 100)}%)
                </Text>
              </HStack>
              <ProgressBar label={`${title}: ${r.label}`} isLabelHidden value={r.count} max={total} />
            </VStack>
          ))
        )}
      </VStack>
    </Card>
  );
}
