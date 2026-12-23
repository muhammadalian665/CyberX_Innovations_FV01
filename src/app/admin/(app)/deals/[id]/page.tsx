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
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { ActivityFeed } from "@/components/admin/activity-feed";
import { NoAccess } from "@/components/admin/no-access";
import { NoteForm } from "@/components/admin/note-form";
import { formatDay, toDayInput } from "@/lib/format";
import { can } from "@/lib/rbac";
import { requireUser } from "@/modules/auth/dal";
import { formatMoney } from "@/modules/deals/labels";
import { getDealDetail, listDealChoices } from "@/modules/deals/queries";
import { addNoteToDeal } from "../actions";
import { DealStageLabel } from "../deals-board";
import { ArchiveDealButton, DealDetails, DealStageControls } from "./deal-controls";

export const metadata: Metadata = { title: "Deal" };

export default function DealPage({ params }: PageProps<"/admin/deals/[id]">) {
  return (
    <Suspense fallback={<Skeleton height={520} />}>
      <DealView params={params} />
    </Suspense>
  );
}

async function DealView({ params }: { params: PageProps<"/admin/deals/[id]">["params"] }) {
  const user = await requireUser();
  if (!can(user.role, "deal.view")) return <NoAccess />;
  const detail = await getDealDetail(user, (await params).id);
  if (!detail) notFound();
  const { deal, feed } = detail;

  const canEdit = can(user.role, "deal.update");
  const choices = canEdit ? await listDealChoices(user) : { clients: [], leads: [], owners: [] };
  // A deal may point at a lead that is no longer offered for new deals (lost); keep it choosable here.
  if (deal.lead && !choices.leads.some((l) => l.id === deal.lead!.id)) choices.leads.unshift(deal.lead);

  const client = deal.client;
  const lead = deal.lead;
  const party =
    client && can(user.role, "client.view") && !client.archivedAt ? (
      <Link href={`/admin/clients/${client.id}`}>{client.companyName}</Link>
    ) : client ? (
      client.companyName
    ) : lead && can(user.role, "lead.view") && !lead.archivedAt ? (
      <Link href={`/admin/leads/${lead.id}`}>{lead.company || lead.name}</Link>
    ) : (
      (lead?.company ?? lead?.name ?? "")
    );

  return (
    <VStack gap={6}>
      <Breadcrumbs>
        <BreadcrumbItem href="/admin/deals">Deals</BreadcrumbItem>
        <BreadcrumbItem>{deal.title}</BreadcrumbItem>
      </Breadcrumbs>

      <HStack gap={4} hAlign="between" vAlign="start" wrap="wrap">
        <VStack gap={1}>
          <Heading level={1}>{deal.title}</Heading>
          <Text color="secondary">
            With {party}
            {client && lead ? ", from the enquiry of " : ""}
            {client && lead ? (
              can(user.role, "lead.view") && !lead.archivedAt ? (
                <Link href={`/admin/leads/${lead.id}`}>{lead.name}</Link>
              ) : (
                lead.name
              )
            ) : null}
          </Text>
        </VStack>
        <DealStageLabel stage={deal.stage} />
      </HStack>

      <Grid columns={1} gap={6} align="start" className="lg:grid-cols-3">
        <Card padding={6} className="lg:col-span-2">
          <VStack gap={5}>
            <Heading level={2}>Notes and activity</Heading>
            {canEdit && <NoteForm save={addNoteToDeal.bind(null, deal.id)} />}
            <ActivityFeed items={feed} />
          </VStack>
        </Card>

        <Card padding={6}>
          <VStack gap={5}>
            <Heading level={2}>Manage</Heading>
            {canEdit && <DealStageControls key={deal.stage} dealId={deal.id} stage={deal.stage} />}
            <DealDetails
              key={`${deal.title}|${deal.estimatedValue}|${deal.currency}|${deal.ownerId}|${toDayInput(deal.expectedCloseAt)}`}
              dealId={deal.id}
              canEdit={canEdit}
              choices={{
                clients: choices.clients.map((c) => ({ id: c.id, label: c.companyName })),
                leads: choices.leads.map((l) => ({
                  id: l.id,
                  label: l.company ? `${l.name}, ${l.company}` : l.name,
                })),
                owners: choices.owners.map((o) => ({ id: o.id, label: o.name })),
              }}
              values={{
                title: deal.title,
                clientId: deal.clientId ?? "",
                leadId: deal.leadId ?? "",
                ownerId: deal.ownerId ?? "",
                estimatedValue: deal.estimatedValue.toString(),
                currency: deal.currency,
                expectedCloseAt: toDayInput(deal.expectedCloseAt),
              }}
              summary={{
                estimated: formatMoney(deal.estimatedValue.toString(), deal.currency),
                won: deal.wonValue ? formatMoney(deal.wonValue.toString(), deal.currency) : null,
                owner: deal.owner?.name ?? "No owner",
                expectedClose: deal.expectedCloseAt ? formatDay(deal.expectedCloseAt) : "Not set",
                opened: formatDay(deal.createdAt),
              }}
            />
            {can(user.role, "deal.archive") && (
              <>
                <Divider />
                <ArchiveDealButton dealId={deal.id} title={deal.title} />
              </>
            )}
          </VStack>
        </Card>
      </Grid>
    </VStack>
  );
}
