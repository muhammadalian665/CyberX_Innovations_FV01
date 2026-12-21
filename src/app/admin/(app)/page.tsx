import { Suspense } from "react";
import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { formatDateTime } from "@/lib/format";
import { can } from "@/lib/rbac";
import { requireUser } from "@/modules/auth/dal";
import { DOMAIN_LABELS, OPEN_PIPELINE_STATUSES } from "@/modules/leads/labels";
import { getLeadOverview } from "@/modules/leads/queries";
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

async function Overview() {
  const user = await requireUser();
  const firstName = user.name.split(" ")[0] ?? user.name;

  if (!can(user.role, "lead.view")) {
    return (
      <Text color="secondary">
        Welcome, {firstName}. Projects and tasks assigned to you will appear here.
      </Text>
    );
  }

  const { byStatus, lastSevenDays, recent } = await getLeadOverview(user);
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
      <Text color="secondary">Welcome back, {firstName}.</Text>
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

function OverviewSkeleton() {
  return (
    <Grid columns={{ minWidth: 150, max: 4, repeat: "fit" }} gap={4}>
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} height={132} index={i} />
      ))}
    </Grid>
  );
}
