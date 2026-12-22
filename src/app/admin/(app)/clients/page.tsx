import type { Metadata } from "next";
import { Suspense } from "react";
import { Button } from "@astryxdesign/core/Button";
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
import { parseClientFilters } from "@/modules/clients/filters";
import { listClients } from "@/modules/clients/queries";
import { ClientsFilterBar, ClientsPagination, ClientsTable } from "./clients-list";

export const metadata: Metadata = { title: "Clients" };

export default function ClientsPage({ searchParams }: PageProps<"/admin/clients">) {
  return (
    <Suspense fallback={<Skeleton height={420} />}>
      <ClientList searchParams={searchParams} />
    </Suspense>
  );
}

async function ClientList({ searchParams }: { searchParams: PageProps<"/admin/clients">["searchParams"] }) {
  const user = await requireUser();
  if (!can(user.role, "client.view")) return <NoAccess />;

  const filters = parseClientFilters(await searchParams);
  const { rows, total, pageCount } = await listClients(user, filters);

  return (
    <VStack gap={6}>
      <HStack gap={4} hAlign="between" vAlign="center" wrap="wrap">
        <Heading level={1}>Clients</Heading>
        {can(user.role, "client.create") && (
          <Button href="/admin/clients/new" label="Add client" variant="primary" />
        )}
      </HStack>
      <ClientsFilterBar key={JSON.stringify(filters)} filters={filters} />
      <Card padding={0}>
        <ClientsTable
          isFiltered={Boolean(filters.status || filters.q)}
          rows={rows.map((c) => ({
            id: c.id,
            companyName: c.companyName,
            primaryEmail: c.primaryEmail,
            contact: c.contacts[0]?.name ?? null,
            status: c.status,
            added: formatDate(c.createdAt),
          }))}
        />
      </Card>
      <HStack gap={4} hAlign="between" vAlign="center" wrap="wrap">
        <Text type="supporting" color="secondary">
          {total === 1 ? "1 client" : `${total.toLocaleString("en-GB")} clients`}
          {pageCount > 1 ? `, page ${filters.page} of ${pageCount}` : ""}
        </Text>
        <ClientsPagination filters={filters} total={total} />
      </HStack>
    </VStack>
  );
}
