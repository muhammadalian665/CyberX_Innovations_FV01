"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { Pagination } from "@astryxdesign/core/Pagination";
import { Selector } from "@astryxdesign/core/Selector";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Table } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import type { ClientStatus } from "@/generated/prisma/enums";
import { CLIENTS_PAGE_SIZE, clientsHref, type ClientFilters } from "@/modules/clients/filters";
import { CLIENT_STATUS_LABELS, CLIENT_STATUS_TONES } from "@/modules/clients/labels";

const ALL = "ALL";
const statusOptions = [
  { value: ALL, label: "All statuses" },
  ...Object.entries(CLIENT_STATUS_LABELS).map(([value, label]) => ({ value, label })),
];

export function ClientStatusLabel({ status }: { status: ClientStatus }) {
  const label = CLIENT_STATUS_LABELS[status];
  return (
    <HStack gap={2} vAlign="center">
      <StatusDot variant={CLIENT_STATUS_TONES[status]} label={`Status: ${label}`} />
      <Text>{label}</Text>
    </HStack>
  );
}

export function ClientsFilterBar({ filters }: { filters: ClientFilters }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [query, setQuery] = useState(filters.q ?? "");
  const go = (next: Partial<ClientFilters>) =>
    startTransition(() => router.push(clientsHref({ ...filters, ...next, page: 1 })));

  return (
    <form
      role="search"
      aria-label="Filter clients"
      onSubmit={(e) => {
        e.preventDefault();
        go({ q: query.trim() || undefined });
      }}
    >
      <HStack gap={3} wrap="wrap" vAlign="end">
        <TextInput
          label="Search"
          type="search"
          value={query}
          onChange={setQuery}
          placeholder="Company, email or contact"
          width={280}
        />
        <Selector
          label="Status"
          options={statusOptions}
          value={filters.status ?? ALL}
          onChange={(v) => go({ status: v && v !== ALL ? (v as ClientStatus) : undefined })}
          width={200}
        />
        <Button type="submit" label="Search" variant="secondary" isLoading={isPending} />
        {(filters.status || filters.q) && <Link href="/admin/clients">Clear filters</Link>}
      </HStack>
    </form>
  );
}

export type ClientRow = {
  id: string;
  companyName: string;
  primaryEmail: string;
  contact: string | null;
  status: ClientStatus;
  added: string;
};

export function ClientsTable({ rows, isFiltered }: { rows: ClientRow[]; isFiltered: boolean }) {
  return (
    <Table
      data={rows}
      idKey="id"
      hasHover
      columns={[
        {
          key: "companyName",
          header: "Client",
          renderCell: (row) => (
            <VStack gap={0.5}>
              <Link href={`/admin/clients/${row.id}`}>{row.companyName}</Link>
              <Text type="supporting" color="secondary">
                {row.primaryEmail}
              </Text>
            </VStack>
          ),
        },
        {
          key: "contact",
          header: "Primary contact",
          renderCell: (row) =>
            row.contact ?? (
              <Text type="supporting" color="secondary">
                None yet
              </Text>
            ),
        },
        { key: "status", header: "Status", renderCell: (row) => <ClientStatusLabel status={row.status} /> },
        { key: "added", header: "Client since" },
      ]}
      emptyState={
        <EmptyState
          title={isFiltered ? "No clients match these filters" : "No clients yet"}
          description={
            isFiltered
              ? "Try a different search, or clear the filters."
              : "Convert a won lead into a client, or add one yourself."
          }
          isCompact
        />
      }
    />
  );
}

export function ClientsPagination({ filters, total }: { filters: ClientFilters; total: number }) {
  if (total <= CLIENTS_PAGE_SIZE) return null;
  return (
    <Pagination
      page={filters.page}
      totalItems={total}
      pageSize={CLIENTS_PAGE_SIZE}
      getPageHref={(page) => clientsHref({ ...filters, page })}
      onChange={() => {}}
    />
  );
}
