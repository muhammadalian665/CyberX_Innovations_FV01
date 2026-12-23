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
import { formatDay } from "@/lib/format";
import { can } from "@/lib/rbac";
import { requireUser } from "@/modules/auth/dal";
import { parseProjectFilters } from "@/modules/projects/filters";
import { PRIORITY_LABELS } from "@/modules/projects/labels";
import { listProjects } from "@/modules/projects/queries";
import { ProjectsFilterBar, ProjectsPagination, ProjectsTable } from "./projects-list";

export const metadata: Metadata = { title: "Projects" };

export default function ProjectsPage({ searchParams }: PageProps<"/admin/projects">) {
  return (
    <Suspense fallback={<Skeleton height={420} />}>
      <ProjectList searchParams={searchParams} />
    </Suspense>
  );
}

async function ProjectList({ searchParams }: { searchParams: PageProps<"/admin/projects">["searchParams"] }) {
  const user = await requireUser();
  if (!can(user.role, "project.view")) return <NoAccess />;
  const filters = parseProjectFilters(await searchParams);
  const { rows, total, pageCount } = await listProjects(user, filters);

  return (
    <VStack gap={6}>
      <HStack gap={4} hAlign="between" vAlign="center" wrap="wrap">
        <Heading level={1}>Projects</Heading>
        {can(user.role, "project.create") && (
          <Button href="/admin/projects/new" label="New project" variant="primary" />
        )}
      </HStack>
      <ProjectsFilterBar key={JSON.stringify(filters)} filters={filters} />
      <Card padding={0}>
        <ProjectsTable
          isFiltered={Boolean(filters.status || filters.q)}
          rows={rows.map((p) => ({
            id: p.id,
            name: p.name,
            client: p.client.companyName,
            status: p.status,
            progress: p.progress,
            due: p.dueDate ? formatDay(p.dueDate) : "No due date",
            priority: PRIORITY_LABELS[p.priority],
          }))}
        />
      </Card>
      <HStack gap={4} hAlign="between" vAlign="center" wrap="wrap">
        <Text type="supporting" color="secondary">
          {total === 1 ? "1 project" : `${total.toLocaleString("en-GB")} projects`}
          {pageCount > 1 ? `, page ${filters.page} of ${pageCount}` : ""}
        </Text>
        <ProjectsPagination filters={filters} total={total} />
      </HStack>
    </VStack>
  );
}
