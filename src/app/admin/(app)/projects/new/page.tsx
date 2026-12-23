import type { Metadata } from "next";
import { Suspense } from "react";
import { BreadcrumbItem, Breadcrumbs } from "@astryxdesign/core/Breadcrumbs";
import { Card } from "@astryxdesign/core/Card";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Heading } from "@astryxdesign/core/Heading";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { VStack } from "@astryxdesign/core/VStack";
import { NoAccess } from "@/components/admin/no-access";
import { can } from "@/lib/rbac";
import { requireUser } from "@/modules/auth/dal";
import { listPeopleChoices, listProjectClientChoices } from "@/modules/projects/queries";
import { NewProjectForm } from "./new-project-form";

export const metadata: Metadata = { title: "New project" };

export default function NewProjectPage({ searchParams }: PageProps<"/admin/projects/new">) {
  return (
    <VStack gap={6} maxWidth={880}>
      <Breadcrumbs>
        <BreadcrumbItem href="/admin/projects">Projects</BreadcrumbItem>
        <BreadcrumbItem>New project</BreadcrumbItem>
      </Breadcrumbs>
      <Heading level={1}>New project</Heading>
      <Suspense fallback={<Skeleton height={480} />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </VStack>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/admin/projects/new">["searchParams"] }) {
  const user = await requireUser();
  if (!can(user.role, "project.create")) return <NoAccess />;
  const [clients, people, params] = await Promise.all([
    listProjectClientChoices(user),
    listPeopleChoices(user),
    searchParams,
  ]);
  if (clients.length === 0) {
    return (
      <EmptyState
        title="Add a client first"
        description="Every project belongs to a client. Add one, or convert a won lead into a client."
      />
    );
  }
  const wanted = typeof params.client === "string" ? params.client : "";
  return (
    <Card padding={6}>
      <NewProjectForm
        clients={clients.map((c) => ({ id: c.id, label: c.companyName }))}
        people={people.filter((p) => p.id !== user.id).map((p) => ({ id: p.id, label: p.name }))}
        defaultClientId={clients.some((c) => c.id === wanted) ? wanted : ""}
      />
    </Card>
  );
}
