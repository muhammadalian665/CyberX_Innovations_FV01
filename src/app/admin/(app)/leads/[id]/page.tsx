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
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { ActivityFeed } from "@/components/admin/activity-feed";
import { LeadStatusLabel } from "@/components/admin/lead-status";
import { NoAccess } from "@/components/admin/no-access";
import { NoteForm } from "@/components/admin/note-form";
import { formatDateTime } from "@/lib/format";
import { can } from "@/lib/rbac";
import { requireUser } from "@/modules/auth/dal";
import { listLinkedDeals } from "@/modules/deals/queries";
import { DOMAIN_LABELS, LEAD_SOURCE_LABELS } from "@/modules/leads/labels";
import { getLeadDetail, listAssignableUsers } from "@/modules/leads/queries";
import { LinkedDeals } from "../../deals/linked-deals";
import { addNoteToLead } from "../actions";
import { ArchiveLeadButton, LeadAssigneeControl, LeadStatusControl } from "./lead-controls";

export const metadata: Metadata = { title: "Lead" };

export default function LeadPage({ params }: PageProps<"/admin/leads/[id]">) {
  return (
    <Suspense fallback={<Skeleton height={480} />}>
      <LeadView params={params} />
    </Suspense>
  );
}

async function LeadView({ params }: { params: PageProps<"/admin/leads/[id]">["params"] }) {
  const user = await requireUser();
  if (!can(user.role, "lead.view")) return <NoAccess />;

  const detail = await getLeadDetail(user, (await params).id);
  if (!detail) notFound();
  const { lead, feed } = detail;

  const canUpdate = can(user.role, "lead.update");
  const canAssign = can(user.role, "lead.assign");
  const canConvert = can(user.role, "lead.convert") && can(user.role, "client.create");
  const assignable = canAssign ? await listAssignableUsers(user) : [];
  const client = lead.convertedClient;
  const deals = can(user.role, "deal.view") ? await listLinkedDeals(user, { leadId: lead.id }) : null;
  const newDealHref = can(user.role, "deal.create")
    ? `/admin/deals/new?lead=${lead.id}${client && !client.archivedAt ? `&client=${client.id}` : ""}`
    : null;
  const notGiven = (
    <Text color="secondary" type="supporting">
      Not given
    </Text>
  );

  return (
    <VStack gap={6}>
      <Breadcrumbs>
        <BreadcrumbItem href="/admin/leads">Leads</BreadcrumbItem>
        <BreadcrumbItem>{lead.name}</BreadcrumbItem>
      </Breadcrumbs>

      <HStack gap={4} hAlign="between" vAlign="start" wrap="wrap">
        <VStack gap={1}>
          <Heading level={1}>{lead.name}</Heading>
          <Text color="secondary">
            {lead.company ? `${lead.company}, received ` : "Received "}
            {formatDateTime(lead.createdAt)} from the {LEAD_SOURCE_LABELS[lead.source].toLowerCase()}
          </Text>
        </VStack>
        <LeadStatusLabel status={lead.status} />
      </HStack>

      <Grid columns={1} gap={6} align="start" className="lg:grid-cols-3">
        <VStack gap={6} className="lg:col-span-2">
          <Card padding={6}>
            <VStack gap={4}>
              <Heading level={2}>Enquiry</Heading>
              <Text className="whitespace-pre-wrap">{lead.message}</Text>
              <Divider />
              <MetadataList>
                <MetadataListItem label="Email">
                  <Link href={`mailto:${lead.email}`}>{lead.email}</Link>
                </MetadataListItem>
                <MetadataListItem label="Phone">
                  {lead.phone ? <Link href={`tel:${lead.phone}`}>{lead.phone}</Link> : notGiven}
                </MetadataListItem>
                <MetadataListItem label="Company">{lead.company ?? notGiven}</MetadataListItem>
                <MetadataListItem label="Service">
                  {lead.domain ? DOMAIN_LABELS[lead.domain] : "Not sure yet"}
                </MetadataListItem>
                <MetadataListItem label="Budget">{lead.budgetRange ?? notGiven}</MetadataListItem>
              </MetadataList>
            </VStack>
          </Card>

          {deals && (
            <LinkedDeals deals={deals} newHref={newDealHref} empty="No deals for this enquiry yet." />
          )}

          <Card padding={6}>
            <VStack gap={5}>
              <Heading level={2}>Notes and activity</Heading>
              {canUpdate && <NoteForm save={addNoteToLead.bind(null, lead.id)} />}
              <ActivityFeed items={feed} />
            </VStack>
          </Card>
        </VStack>

        <Card padding={6}>
          <VStack gap={5}>
            <Heading level={2}>Manage</Heading>
            <LeadStatusControl
              key={lead.status}
              leadId={lead.id}
              status={lead.status}
              canChange={canUpdate}
            />
            <LeadAssigneeControl
              key={lead.assignee?.id ?? "none"}
              leadId={lead.id}
              assigneeId={lead.assignee?.id ?? null}
              options={assignable}
              canChange={canAssign}
            />
            <Divider />
            {client ? (
              <VStack gap={1}>
                <Text type="supporting" color="secondary">
                  Converted to client
                </Text>
                {client.archivedAt ? (
                  <Text>{client.companyName} (archived)</Text>
                ) : (
                  <Link href={`/admin/clients/${client.id}`}>{client.companyName}</Link>
                )}
              </VStack>
            ) : (
              canConvert && (
                <Button
                  href={`/admin/leads/${lead.id}/convert`}
                  label="Convert to client"
                  variant="primary"
                  width="100%"
                />
              )
            )}
            {can(user.role, "lead.archive") && <ArchiveLeadButton leadId={lead.id} />}
          </VStack>
        </Card>
      </Grid>
    </VStack>
  );
}
