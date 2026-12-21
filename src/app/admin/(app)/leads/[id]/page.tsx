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
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { LeadStatusLabel } from "@/components/admin/lead-status";
import { NoAccess } from "@/components/admin/no-access";
import type { LeadStatus } from "@/generated/prisma/enums";
import { formatDateTime } from "@/lib/format";
import { can } from "@/lib/rbac";
import { requireUser } from "@/modules/auth/dal";
import { DOMAIN_LABELS, LEAD_SOURCE_LABELS, LEAD_STATUS_LABELS } from "@/modules/leads/labels";
import { getLeadDetail, listAssignableUsers, type LeadFeedItem } from "@/modules/leads/queries";
import { ArchiveLeadButton, LeadAssigneeControl, LeadNoteForm, LeadStatusControl } from "./lead-controls";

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
  const assignable = canAssign ? await listAssignableUsers(user) : [];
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
            {[lead.company, LEAD_SOURCE_LABELS[lead.source], `Received ${formatDateTime(lead.createdAt)}`]
              .filter(Boolean)
              .join(" · ")}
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

          <Card padding={6}>
            <VStack gap={5}>
              <Heading level={2}>Notes and activity</Heading>
              {canUpdate && <LeadNoteForm leadId={lead.id} />}
              <LeadFeed items={feed} />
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
            {can(user.role, "lead.archive") && (
              <>
                <Divider />
                <ArchiveLeadButton leadId={lead.id} />
              </>
            )}
          </VStack>
        </Card>
      </Grid>
    </VStack>
  );
}

function describeActivity(item: Extract<LeadFeedItem, { kind: "activity" }>): string {
  const who = item.actor ?? "Someone";
  const data = (item.data ?? {}) as Record<string, unknown>;
  const status = (value: unknown) => LEAD_STATUS_LABELS[value as LeadStatus] ?? String(value);
  switch (item.type) {
    case "lead.created":
      return "Enquiry received through the website";
    case "lead.status_changed":
      return `${who} changed the status from ${status(data.from)} to ${status(data.to)}`;
    case "lead.assigned":
      return data.to ? `${who} assigned the lead to ${String(data.toName)}` : `${who} removed the assignee`;
    case "lead.archived":
      return `${who} archived the lead`;
    default:
      return `${who}: ${item.type}`;
  }
}

function LeadFeed({ items }: { items: LeadFeedItem[] }) {
  if (items.length === 0) {
    return <Text color="secondary">No notes or activity yet.</Text>;
  }
  return (
    <VStack gap={4}>
      {items.map((item, i) => (
        <VStack key={item.id} gap={3}>
          {i > 0 && <Divider />}
          {item.kind === "note" ? (
            <VStack gap={1}>
              <Text type="supporting" color="secondary">
                {item.author} added a note · {formatDateTime(item.at)}
              </Text>
              <Text className="whitespace-pre-wrap">{item.body}</Text>
            </VStack>
          ) : (
            <VStack gap={1}>
              <Text>{describeActivity(item)}</Text>
              <Text type="supporting" color="secondary">
                {formatDateTime(item.at)}
              </Text>
            </VStack>
          )}
        </VStack>
      ))}
    </VStack>
  );
}
