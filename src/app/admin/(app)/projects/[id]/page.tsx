import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BreadcrumbItem, Breadcrumbs } from "@astryxdesign/core/Breadcrumbs";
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
import { ActivityFeed } from "@/components/admin/activity-feed";
import { NoAccess } from "@/components/admin/no-access";
import { NoteForm } from "@/components/admin/note-form";
import { formatDay, toDayInput } from "@/lib/format";
import { can, isScopedToSelf } from "@/lib/rbac";
import { requireUser } from "@/modules/auth/dal";
import { getProjectDetail, listPeopleChoices } from "@/modules/projects/queries";
import { addNoteToProject } from "../actions";
import { ProjectStatusLabel } from "../projects-list";
import {
  ArchiveProjectButton,
  MembersPanel,
  MilestonesPanel,
  ProjectDetailsEditor,
  ProjectStatusControl,
  TasksPanel,
} from "./project-controls";

export const metadata: Metadata = { title: "Project" };

export default function ProjectPage({ params }: PageProps<"/admin/projects/[id]">) {
  return (
    <Suspense fallback={<Skeleton height={520} />}>
      <ProjectView params={params} />
    </Suspense>
  );
}

async function ProjectView({ params }: { params: PageProps<"/admin/projects/[id]">["params"] }) {
  const user = await requireUser();
  if (!can(user.role, "project.view")) return <NoAccess />;
  const detail = await getProjectDetail(user, (await params).id);
  if (!detail) notFound();
  const { project, feed } = detail;

  const canEdit = can(user.role, "project.update");
  const people = canEdit ? await listPeopleChoices(user) : [];
  const members = project.members.map((m) => ({ id: m.user.id, name: m.user.name }));
  const day = (d: Date | null, none: string) => (d ? formatDay(d) : none);

  return (
    <VStack gap={6}>
      <Breadcrumbs>
        <BreadcrumbItem href="/admin/projects">Projects</BreadcrumbItem>
        <BreadcrumbItem>{project.name}</BreadcrumbItem>
      </Breadcrumbs>

      <HStack gap={4} hAlign="between" vAlign="start" wrap="wrap">
        <VStack gap={1}>
          <Heading level={1}>{project.name}</Heading>
          <Text color="secondary">
            For{" "}
            {can(user.role, "client.view") && !project.client.archivedAt ? (
              <Link href={`/admin/clients/${project.client.id}`}>{project.client.companyName}</Link>
            ) : (
              project.client.companyName
            )}
            {project.dueDate ? `, due ${formatDay(project.dueDate)}` : ""}
          </Text>
        </VStack>
        <ProjectStatusLabel status={project.status} />
      </HStack>

      <Grid columns={1} gap={6} align="start" className="lg:grid-cols-3">
        <VStack gap={6} className="lg:col-span-2">
          <Card padding={6}>
            <VStack gap={4}>
              <Heading level={2}>Tasks</Heading>
              <TasksPanel
                projectId={project.id}
                me={user.id}
                members={members}
                canPlan={can(user.role, "task.create")}
                canDelete={can(user.role, "task.delete")}
                canMoveAny={can(user.role, "task.update") && !isScopedToSelf(user.role)}
                canMoveOwn={can(user.role, "task.update")}
                tasks={project.tasks.map((t) => ({
                  id: t.id,
                  title: t.title,
                  description: t.description,
                  status: t.status,
                  priority: t.priority,
                  dueDate: toDayInput(t.dueDate),
                  due: t.dueDate ? `due ${formatDay(t.dueDate)}` : "no due date",
                  assignee: t.assignee,
                }))}
              />
            </VStack>
          </Card>

          <Card padding={6}>
            <VStack gap={4}>
              <Heading level={2}>Milestones</Heading>
              <MilestonesPanel
                projectId={project.id}
                canEdit={canEdit}
                milestones={project.milestones.map((m) => ({
                  id: m.id,
                  title: m.title,
                  due: m.completedAt ? "Done" : day(m.dueDate, "No due date"),
                  isDone: Boolean(m.completedAt),
                }))}
              />
            </VStack>
          </Card>

          <Card padding={6}>
            <VStack gap={5}>
              <Heading level={2}>Notes and activity</Heading>
              <NoteForm save={addNoteToProject.bind(null, project.id)} />
              <ActivityFeed items={feed} />
            </VStack>
          </Card>
        </VStack>

        <VStack gap={6}>
          <Card padding={6}>
            <VStack gap={5}>
              <Heading level={2}>Manage</Heading>
              <ProjectStatusControl
                key={project.status}
                projectId={project.id}
                status={project.status}
                canChange={canEdit}
              />
              <ProgressBar label="Tasks done" value={project.progress} hasValueLabel />
              <ProjectDetailsEditor
                key={`${project.name}|${project.priority}|${toDayInput(project.dueDate)}`}
                canEdit={canEdit}
                project={{
                  id: project.id,
                  name: project.name,
                  description: project.description,
                  domain: project.domain,
                  priority: project.priority,
                  startDate: toDayInput(project.startDate),
                  dueDate: toDayInput(project.dueDate),
                  startLabel: day(project.startDate, "Not set"),
                  dueLabel: day(project.dueDate, "Not set"),
                }}
              />
              {can(user.role, "project.archive") && (
                <>
                  <Divider />
                  <ArchiveProjectButton projectId={project.id} name={project.name} />
                </>
              )}
            </VStack>
          </Card>
          <Card padding={6}>
            <VStack gap={4}>
              <Heading level={2}>Team</Heading>
              <MembersPanel
                projectId={project.id}
                members={members}
                people={people.map((p) => ({ id: p.id, name: p.name }))}
                canEdit={canEdit}
              />
            </VStack>
          </Card>
        </VStack>
      </Grid>
    </VStack>
  );
}
