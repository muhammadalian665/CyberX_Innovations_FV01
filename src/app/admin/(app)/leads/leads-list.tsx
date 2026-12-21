"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { Pagination } from "@astryxdesign/core/Pagination";
import { Selector } from "@astryxdesign/core/Selector";
import { Table } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import type { LeadStatus } from "@/generated/prisma/enums";
import { LeadStatusLabel } from "@/components/admin/lead-status";
import { LEADS_PAGE_SIZE, leadsHref, type LeadFilters } from "@/modules/leads/filters";
import { DOMAIN_LABELS, LEAD_STATUS_LABELS } from "@/modules/leads/labels";

const ALL = "ALL";
const statusOptions = [
  { value: ALL, label: "All statuses" },
  ...Object.entries(LEAD_STATUS_LABELS).map(([value, label]) => ({ value, label })),
];
const serviceOptions = [
  { value: ALL, label: "All services" },
  ...Object.entries(DOMAIN_LABELS).map(([value, label]) => ({ value, label })),
  { value: "NONE", label: "Not sure yet" },
];

/** Filters live in the URL, so a filtered list can be bookmarked, shared and reloaded. */
export function LeadsFilterBar({ filters }: { filters: LeadFilters }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [query, setQuery] = useState(filters.q ?? "");
  const go = (next: Partial<LeadFilters>) =>
    startTransition(() => router.push(leadsHref({ ...filters, ...next, page: 1 })));
  const isFiltered = Boolean(filters.status || filters.service || filters.q);

  return (
    <form
      role="search"
      aria-label="Filter leads"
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
          placeholder="Name, email or company"
          width={280}
        />
        <Selector
          label="Status"
          options={statusOptions}
          value={filters.status ?? ALL}
          onChange={(v) => go({ status: v && v !== ALL ? (v as LeadStatus) : undefined })}
          width={200}
        />
        <Selector
          label="Service"
          options={serviceOptions}
          value={filters.service ?? ALL}
          onChange={(v) => go({ service: v && v !== ALL ? (v as LeadFilters["service"]) : undefined })}
          width={200}
        />
        <Button type="submit" label="Search" variant="secondary" isLoading={isPending} />
        {isFiltered && <Link href="/admin/leads">Clear filters</Link>}
      </HStack>
    </form>
  );
}

export type LeadRow = {
  id: string;
  name: string;
  email: string;
  company: string | null;
  service: string;
  status: LeadStatus;
  assignee: string | null;
  received: string;
};

export function LeadsTable({ rows, isFiltered }: { rows: LeadRow[]; isFiltered: boolean }) {
  return (
    <Table
      data={rows}
      idKey="id"
      hasHover
      columns={[
        {
          key: "name",
          header: "Lead",
          renderCell: (row) => (
            <VStack gap={0.5}>
              <Link href={`/admin/leads/${row.id}`}>{row.name}</Link>
              <Text type="supporting" color="secondary">
                {row.company ? `${row.company} · ${row.email}` : row.email}
              </Text>
            </VStack>
          ),
        },
        { key: "service", header: "Service" },
        { key: "status", header: "Status", renderCell: (row) => <LeadStatusLabel status={row.status} /> },
        {
          key: "assignee",
          header: "Assigned to",
          renderCell: (row) =>
            row.assignee ?? (
              <Text color="secondary" type="supporting">
                Unassigned
              </Text>
            ),
        },
        { key: "received", header: "Received" },
      ]}
      emptyState={
        <EmptyState
          title={isFiltered ? "No leads match these filters" : "No leads yet"}
          description={
            isFiltered
              ? "Try a different search, or clear the filters."
              : "Enquiries sent through the website contact form appear here."
          }
          isCompact
        />
      }
    />
  );
}

export function LeadsPagination({ filters, total }: { filters: LeadFilters; total: number }) {
  if (total <= LEADS_PAGE_SIZE) return null;
  return (
    <Pagination
      page={filters.page}
      totalItems={total}
      pageSize={LEADS_PAGE_SIZE}
      getPageHref={(page) => leadsHref({ ...filters, page })}
      onChange={() => {}}
    />
  );
}
