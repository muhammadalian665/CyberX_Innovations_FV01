import { Suspense } from "react";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { StatusLabel } from "@/components/admin/status-label";
import { formatDateTime, formatDay } from "@/lib/format";
import { can } from "@/lib/rbac";
import { requireUser } from "@/modules/auth/dal";
import { DOMAIN_LABELS, OPEN_PIPELINE_STATUSES } from "@/modules/leads/labels";
import { getLeadOverview } from "@/modules/leads/queries";
import { TASK_STATUS_LABELS, TASK_STATUS_TONES } from "@/modules/projects/labels";
import { getMyWork } from "@/modules/projects/queries";
import { RecentLeadsTable } from "./recent-leads-table";

export default function DashboardPage() {
  return (
    <VStack gap={6}>
      <Heading level={1}>Dashboard</Heading>
      <Suspense fallback={<OverviewSkeleton />}>
        <Overview />
      </Suspense>
    </VStack>
  );
}

/** Sales roles see the lead pipeline; everyone who works on projects sees their own tasks and projects. */
async function Overview() {
  const user = await requireUser();
  const firstName = user.name.split(" ")[0] ?? user.name;
  const [leads, work] = await Promise.all([
    can(user.role, "lead.view") ? getLeadOverview(user) : null,
    can(user.role, "project.view") ? getMyWork(user) : null,
  ]);

  return (
    <VStack gap={8}>
      <Text color="secondary">Welcome back, {firstName}.</Text>
      {leads && <LeadsSection overview={leads} />}
      {work && <MyWork work={work} />}
    </VStack>
  );
}

function LeadsSection({ overview }: { overview: Awaited<ReturnType<typeof getLeadOverview>> }) {
  const { byStatus, lastSevenDays, recent } = overview;
  const tiles = [
    { label: "New leads", value: byStatus.NEW, hint: "Waiting for a first reply" },
    {
      label: "In the pipeline",
      value: OPEN_PIPELINE_STATUSES.reduce((sum, s) => sum + byStatus[s], 0),
      hint: "Contacted, qualified, proposal or negotiation",
    },
    { label: "Won", value: byStatus.WON, hint: "Leads marked as won" },
    { label: "Last 7 days", value: lastSevenDays, hint: "New enquiries from every source" },
  ];

  return (
    <VStack gap={6}>
      <Grid columns={{ minWidth: 150, max: 4, repeat: "fit" }} gap={4}>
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
      <VStack gap={3}>
        <HStack gap={3} hAlign="between" vAlign="center">
          <Heading level={2}>Recent enquiries</Heading>
          <Link href="/admin/leads">View all leads</Link>
        </HStack>
        <Card padding={0}>
          <RecentLeadsTable
            rows={recent.map((l) => ({
              id: l.id,
              name: l.name,
              company: l.company,
              service: l.domain ? DOMAIN_LABELS[l.domain] : "Not sure yet",
              status: l.status,
              received: formatDateTime(l.createdAt),
            }))}
          />
        </Card>
      </VStack>
    </VStack>
  );
}

function MyWork({ work }: { work: Awaited<ReturnType<typeof getMyWork>> }) {
  return (
    <Grid columns={{ minWidth: 320, max: 2, repeat: "fit" }} gap={6} align="start">
      <Card padding={6}>
        <VStack gap={4}>
          <Heading level={2}>Your tasks</Heading>
          {work.tasks.length === 0 && <Text color="secondary">No open tasks are assigned to you.</Text>}
          {work.tasks.map((t, i) => (
            <VStack key={t.id} gap={3}>
              {i > 0 && <Divider />}
              <HStack gap={3} hAlign="between" vAlign="start" wrap="wrap">
                <VStack gap={0.5}>
                  <Link href={`/admin/projects/${t.project.id}`}>{t.title}</Link>
                  <Text type="supporting" color="secondary">
                    {t.project.name}
                    {t.dueDate ? `, due ${formatDay(t.dueDate)}` : ""}
                  </Text>
                </VStack>
                <StatusLabel label={TASK_STATUS_LABELS[t.status]} tone={TASK_STATUS_TONES[t.status]} />
              </HStack>
            </VStack>
          ))}
        </VStack>
      </Card>
      <Card padding={6}>
        <VStack gap={4}>
          <HStack gap={3} hAlign="between" vAlign="center">
            <Heading level={2}>Your projects</Heading>
            <Link href="/admin/projects">All projects</Link>
          </HStack>
          {work.projects.length === 0 && <Text color="secondary">You aren&apos;t on any open projects.</Text>}
          {work.projects.map((p, i) => (
            <VStack key={p.id} gap={3}>
              {i > 0 && <Divider />}
              <VStack gap={1}>
                <Link href={`/admin/projects/${p.id}`}>{p.name}</Link>
                <Text type="supporting" color="secondary">
                  {p.client.companyName}
                  {p.dueDate ? `, due ${formatDay(p.dueDate)}` : ""}
                </Text>
              </VStack>
              <ProgressBar label={`${p.name} progress`} isLabelHidden value={p.progress} hasValueLabel />
            </VStack>
          ))}
        </VStack>
      </Card>
    </Grid>
  );
}

function OverviewSkeleton() {
  return (
    <Grid columns={{ minWidth: 150, max: 4, repeat: "fit" }} gap={4}>
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} height={132} index={i} />
      ))}
    </Grid>
  );
}
