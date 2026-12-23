"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { Pagination } from "@astryxdesign/core/Pagination";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { Selector } from "@astryxdesign/core/Selector";
import { Table } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { StatusLabel } from "@/components/admin/status-label";
import type { ProjectStatus } from "@/generated/prisma/enums";
import { PROJECTS_PAGE_SIZE, projectsHref, type ProjectFilters } from "@/modules/projects/filters";
import { PROJECT_STATUS_LABELS, PROJECT_STATUS_TONES } from "@/modules/projects/labels";

const ALL = "ALL";
const statusOptions = [
  { value: ALL, label: "All projects" },
  { value: "OPEN", label: "Open projects" },
  ...Object.entries(PROJECT_STATUS_LABELS).map(([value, label]) => ({ value, label })),
];

export function ProjectStatusLabel({ status }: { status: ProjectStatus }) {
  return <StatusLabel label={PROJECT_STATUS_LABELS[status]} tone={PROJECT_STATUS_TONES[status]} />;
}

export function ProjectsFilterBar({ filters }: { filters: ProjectFilters }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [query, setQuery] = useState(filters.q ?? "");
  const go = (next: Partial<ProjectFilters>) =>
    startTransition(() => router.push(projectsHref({ ...filters, ...next, page: 1 })));

  return (
    <form
      role="search"
      aria-label="Filter projects"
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
          placeholder="Project or client"
          width={280}
        />
        <Selector
          label="Status"
          options={statusOptions}
          value={filters.status ?? ALL}
          onChange={(v) => go({ status: v && v !== ALL ? (v as ProjectFilters["status"]) : undefined })}
          width={200}
        />
        <Button type="submit" label="Search" variant="secondary" isLoading={isPending} />
        {(filters.status || filters.q) && <Link href="/admin/projects">Clear filters</Link>}
      </HStack>
    </form>
  );
}

export type ProjectRow = {
  id: string;
  name: string;
  client: string;
  status: ProjectStatus;
  progress: number;
  due: string;
  priority: string;
};

export function ProjectsTable({ rows, isFiltered }: { rows: ProjectRow[]; isFiltered: boolean }) {
  return (
    <Table
      data={rows}
      idKey="id"
      hasHover
      columns={[
        {
          key: "name",
          header: "Project",
          renderCell: (row) => (
            <VStack gap={0.5}>
              <Link href={`/admin/projects/${row.id}`}>{row.name}</Link>
              <Text type="supporting" color="secondary">
                {row.client}
              </Text>
            </VStack>
          ),
        },
        { key: "status", header: "Status", renderCell: (row) => <ProjectStatusLabel status={row.status} /> },
        {
          key: "progress",
          header: "Progress",
          renderCell: (row) => (
            <ProgressBar label={`${row.name} progress`} isLabelHidden value={row.progress} hasValueLabel />
          ),
        },
        { key: "priority", header: "Priority" },
        { key: "due", header: "Due" },
      ]}
      emptyState={
        <EmptyState
          title={isFiltered ? "No projects match these filters" : "No projects yet"}
          description={
            isFiltered
              ? "Try a different search, or clear the filters."
              : "Projects you create or join appear here."
          }
          isCompact
        />
      }
    />
  );
}

export function ProjectsPagination({ filters, total }: { filters: ProjectFilters; total: number }) {
  if (total <= PROJECTS_PAGE_SIZE) return null;
  return (
    <Pagination
      page={filters.page}
      totalItems={total}
      pageSize={PROJECTS_PAGE_SIZE}
      getPageHref={(page) => projectsHref({ ...filters, page })}
      onChange={() => {}}
    />
  );
}
