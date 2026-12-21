import type { Metadata } from "next";
import { Suspense } from "react";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { NoAccess } from "@/components/admin/no-access";
import { formatDate } from "@/lib/format";
import { can } from "@/lib/rbac";
import { requireUser } from "@/modules/auth/dal";
import { parseLeadFilters } from "@/modules/leads/filters";
import { DOMAIN_LABELS } from "@/modules/leads/labels";
import { listLeads } from "@/modules/leads/queries";
import { LeadsFilterBar, LeadsPagination, LeadsTable } from "./leads-list";

export const metadata: Metadata = { title: "Leads" };

export default function LeadsPage({ searchParams }: PageProps<"/admin/leads">) {
  return (
    <VStack gap={6}>
      <Heading level={1}>Leads</Heading>
      <Suspense fallback={<Skeleton height={420} />}>
        <LeadList searchParams={searchParams} />
      </Suspense>
    </VStack>
  );
}

async function LeadList({ searchParams }: { searchParams: PageProps<"/admin/leads">["searchParams"] }) {
  const user = await requireUser();
  if (!can(user.role, "lead.view")) return <NoAccess />;

  const filters = parseLeadFilters(await searchParams);
  const { rows, total, pageCount } = await listLeads(user, filters);
  const isFiltered = Boolean(filters.status || filters.service || filters.q);

  return (
    <VStack gap={4}>
      <LeadsFilterBar key={JSON.stringify(filters)} filters={filters} />
      <Card padding={0}>
        <LeadsTable
          isFiltered={isFiltered}
          rows={rows.map((l) => ({
            id: l.id,
            name: l.name,
            email: l.email,
            company: l.company,
            service: l.domain ? DOMAIN_LABELS[l.domain] : "Not sure yet",
            status: l.status,
            assignee: l.assignee?.name ?? null,
            received: formatDate(l.createdAt),
          }))}
        />
      </Card>
      <HStack gap={4} hAlign="between" vAlign="center" wrap="wrap">
        <Text type="supporting" color="secondary">
          {total === 1 ? "1 lead" : `${total.toLocaleString("en-GB")} leads`}
          {pageCount > 1 ? `, page ${filters.page} of ${pageCount}` : ""}
        </Text>
        <LeadsPagination filters={filters} total={total} />
      </HStack>
    </VStack>
  );
}
