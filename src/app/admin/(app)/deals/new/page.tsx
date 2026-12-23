import type { Metadata } from "next";
import { Suspense } from "react";
import { BreadcrumbItem, Breadcrumbs } from "@astryxdesign/core/Breadcrumbs";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { VStack } from "@astryxdesign/core/VStack";
import { NoAccess } from "@/components/admin/no-access";
import { site } from "@/config/site";
import { can } from "@/lib/rbac";
import { requireUser } from "@/modules/auth/dal";
import { listDealChoices } from "@/modules/deals/queries";
import { NewDealForm } from "../deal-fields";

export const metadata: Metadata = { title: "New deal" };

export default function NewDealPage({ searchParams }: PageProps<"/admin/deals/new">) {
  return (
    <VStack gap={6} maxWidth={880}>
      <Breadcrumbs>
        <BreadcrumbItem href="/admin/deals">Deals</BreadcrumbItem>
        <BreadcrumbItem>New deal</BreadcrumbItem>
      </Breadcrumbs>
      <Heading level={1}>New deal</Heading>
      <Suspense fallback={<Skeleton height={420} />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </VStack>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/admin/deals/new">["searchParams"] }) {
  const user = await requireUser();
  if (!can(user.role, "deal.create")) return <NoAccess />;
  const [{ clients, leads, owners }, params] = await Promise.all([listDealChoices(user), searchParams]);
  const wanted = (key: string) => (typeof params[key] === "string" ? params[key] : "");
  const clientId = clients.some((c) => c.id === wanted("client")) ? wanted("client") : "";
  const leadId = leads.some((l) => l.id === wanted("lead")) ? wanted("lead") : "";

  return (
    <Card padding={6}>
      <NewDealForm
        choices={{
          clients: clients.map((c) => ({ id: c.id, label: c.companyName })),
          leads: leads.map((l) => ({ id: l.id, label: l.company ? `${l.name}, ${l.company}` : l.name })),
          owners: owners.map((o) => ({ id: o.id, label: o.name })),
        }}
        initial={{
          title: "",
          clientId,
          leadId,
          ownerId: owners.some((o) => o.id === user.id) ? user.id : "",
          estimatedValue: "",
          currency: site.currencies[0],
          expectedCloseAt: "",
        }}
      />
    </Card>
  );
}
