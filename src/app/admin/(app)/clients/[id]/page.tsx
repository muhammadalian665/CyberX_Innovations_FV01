import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BreadcrumbItem, Breadcrumbs } from "@astryxdesign/core/Breadcrumbs";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { ActivityFeed } from "@/components/admin/activity-feed";
import { NoAccess } from "@/components/admin/no-access";
import { NoteForm } from "@/components/admin/note-form";
import { formatDate, formatDay } from "@/lib/format";
import { can } from "@/lib/rbac";
import { requireUser } from "@/modules/auth/dal";
import { getClientDetail } from "@/modules/clients/queries";
import { listLinkedDeals } from "@/modules/deals/queries";
import { listClientProjects } from "@/modules/projects/queries";
import { ProjectStatusLabel } from "../../projects/projects-list";
import { LinkedDeals } from "../../deals/linked-deals";
import { addNoteToClient } from "../actions";
import { ClientStatusLabel } from "../clients-list";
import {
  ArchiveClientButton,
  ClientDetailsEditor,
  ClientStatusControl,
  ContactsPanel,
} from "./client-controls";

export const metadata: Metadata = { title: "Client" };

export default function ClientPage({ params }: PageProps<"/admin/clients/[id]">) {
  return (
    <Suspense fallback={<Skeleton height={480} />}>
      <ClientView params={params} />
    </Suspense>
  );
}

async function ClientView({ params }: { params: PageProps<"/admin/clients/[id]">["params"] }) {
  const user = await requireUser();
  if (!can(user.role, "client.view")) return <NoAccess />;

  const detail = await getClientDetail(user, (await params).id);
  if (!detail) notFound();
  const { client, feed } = detail;
  const canEdit = can(user.role, "client.update");
  const canSeeLeads = can(user.role, "lead.view");
  const [projects, deals] = await Promise.all([
    can(user.role, "project.view") ? listClientProjects(user, client.id) : null,
    can(user.role, "deal.view") ? listLinkedDeals(user, { clientId: client.id }) : null,
  ]);

  return (
    <VStack gap={6}>
      <Breadcrumbs>
        <BreadcrumbItem href="/admin/clients">Clients</BreadcrumbItem>
        <BreadcrumbItem>{client.companyName}</BreadcrumbItem>
      </Breadcrumbs>

      <HStack gap={4} hAlign="between" vAlign="start" wrap="wrap">
        <VStack gap={1}>
          <Heading level={1}>{client.companyName}</Heading>
          <Text color="secondary">Client since {formatDate(client.createdAt)}</Text>
        </VStack>
        <ClientStatusLabel status={client.status} />
      </HStack>

      <Grid columns={1} gap={6} align="start" className="lg:grid-cols-3">
        <VStack gap={6} className="lg:col-span-2">
          <Card padding={6}>
            <VStack gap={4}>
              <Heading level={2}>Details</Heading>
              <ClientDetailsEditor
                key={[client.companyName, client.primaryEmail, client.phone, client.website].join("|")}
                client={client}
                canEdit={canEdit}
              />
            </VStack>
          </Card>

          <Card padding={6}>
            <VStack gap={4}>
              <Heading level={2}>Contacts</Heading>
              <ContactsPanel clientId={client.id} contacts={client.contacts} canEdit={canEdit} />
            </VStack>
          </Card>

          {deals && (
            <LinkedDeals
              deals={deals}
              newHref={can(user.role, "deal.create") ? `/admin/deals/new?client=${client.id}` : null}
              empty="No deals with this client yet."
            />
          )}

          {projects && (
            <Card padding={6}>
              <VStack gap={4}>
                <HStack gap={3} hAlign="between" vAlign="center">
                  <Heading level={2}>Projects</Heading>
                  {can(user.role, "project.create") && (
                    <Button
                      href={`/admin/projects/new?client=${client.id}`}
                      label="New project"
                      variant="secondary"
                    />
                  )}
                </HStack>
                {projects.length === 0 && <Text color="secondary">No projects for this client yet.</Text>}
                {projects.map((p, i) => (
                  <VStack key={p.id} gap={3}>
                    {i > 0 && <Divider />}
                    <HStack gap={3} hAlign="between" vAlign="center" wrap="wrap">
                      <VStack gap={0.5}>
                        <Link href={`/admin/projects/${p.id}`}>{p.name}</Link>
                        <Text type="supporting" color="secondary">
                          {p.dueDate ? `Due ${formatDay(p.dueDate)}, ` : ""}
                          {p.progress}% of tasks done
                        </Text>
                      </VStack>
                      <ProjectStatusLabel status={p.status} />
                    </HStack>
                  </VStack>
                ))}
              </VStack>
            </Card>
          )}

          <Card padding={6}>
            <VStack gap={5}>
              <Heading level={2}>Notes and activity</Heading>
              {canEdit && <NoteForm save={addNoteToClient.bind(null, client.id)} />}
              <ActivityFeed items={feed} />
            </VStack>
          </Card>
        </VStack>

        <Card padding={6}>
          <VStack gap={5}>
            <Heading level={2}>Manage</Heading>
            <ClientStatusControl
              key={client.status}
              clientId={client.id}
              status={client.status}
              canChange={canEdit}
            />
            {client.convertedLeads.length > 0 && (
              <VStack gap={2}>
                <Text type="supporting" color="secondary">
                  {client.convertedLeads.length === 1 ? "From the enquiry" : "From the enquiries"}
                </Text>
                {client.convertedLeads.map((lead) =>
                  canSeeLeads && !lead.archivedAt ? (
                    <Link key={lead.id} href={`/admin/leads/${lead.id}`}>
                      {lead.name}, {formatDate(lead.createdAt)}
                    </Link>
                  ) : (
                    <Text key={lead.id}>
                      {lead.name}, {formatDate(lead.createdAt)}
                    </Text>
                  ),
                )}
              </VStack>
            )}
            {can(user.role, "client.archive") && (
              <>
                <Divider />
                <ArchiveClientButton clientId={client.id} companyName={client.companyName} />
              </>
            )}
          </VStack>
        </Card>
      </Grid>
    </VStack>
  );
}
