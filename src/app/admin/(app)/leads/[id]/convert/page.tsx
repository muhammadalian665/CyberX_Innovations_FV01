import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { BreadcrumbItem, Breadcrumbs } from "@astryxdesign/core/Breadcrumbs";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Link } from "@astryxdesign/core/Link";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { NoAccess } from "@/components/admin/no-access";
import { can } from "@/lib/rbac";
import { requireUser } from "@/modules/auth/dal";
import { listClientChoices } from "@/modules/clients/queries";
import { getLeadDetail } from "@/modules/leads/queries";
import { ConvertLeadForm } from "./convert-form";

export const metadata: Metadata = { title: "Convert lead" };

export default function ConvertLeadPage({ params }: PageProps<"/admin/leads/[id]/convert">) {
  return (
    <Suspense fallback={<Skeleton height={360} />}>
      <ConvertView params={params} />
    </Suspense>
  );
}

async function ConvertView({ params }: { params: PageProps<"/admin/leads/[id]/convert">["params"] }) {
  const user = await requireUser();
  if (!can(user.role, "lead.convert")) return <NoAccess />;

  const detail = await getLeadDetail(user, (await params).id);
  if (!detail) notFound();
  const { lead } = detail;
  const clients = await listClientChoices(user);
  const match = clients.find((c) => c.primaryEmail === lead.email.toLowerCase());
  const choice = (c: (typeof clients)[number]) => ({
    id: c.id,
    label: `${c.companyName} (${c.primaryEmail})`,
  });

  return (
    <VStack gap={6} maxWidth={720}>
      <Breadcrumbs>
        <BreadcrumbItem href="/admin/leads">Leads</BreadcrumbItem>
        <BreadcrumbItem href={`/admin/leads/${lead.id}`}>{lead.name}</BreadcrumbItem>
        <BreadcrumbItem>Convert</BreadcrumbItem>
      </Breadcrumbs>
      <VStack gap={2}>
        <Heading level={1}>Convert {lead.name} to a client</Heading>
        <Text color="secondary">
          The lead is marked as won and linked to the client. Its notes and history stay on the lead.
        </Text>
      </VStack>

      {lead.convertedClient ? (
        <Banner status="info" title="This lead has already been converted">
          <Link href={`/admin/clients/${lead.convertedClient.id}`}>
            Open {lead.convertedClient.companyName}
          </Link>
        </Banner>
      ) : (
        <Card padding={6}>
          <ConvertLeadForm
            leadId={lead.id}
            defaultCompany={lead.company ?? lead.name}
            clients={clients.map(choice)}
            suggested={match ? choice(match) : null}
            canCreate={can(user.role, "client.create")}
            canLink={can(user.role, "client.update")}
          />
        </Card>
      )}
    </VStack>
  );
}
