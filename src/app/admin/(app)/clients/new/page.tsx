import type { Metadata } from "next";
import { Suspense } from "react";
import { BreadcrumbItem, Breadcrumbs } from "@astryxdesign/core/Breadcrumbs";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { VStack } from "@astryxdesign/core/VStack";
import { NoAccess } from "@/components/admin/no-access";
import { can } from "@/lib/rbac";
import { requireUser } from "@/modules/auth/dal";
import { NewClientForm } from "./new-client-form";

export const metadata: Metadata = { title: "Add client" };

export default function NewClientPage() {
  return (
    <VStack gap={6} maxWidth={880}>
      <Breadcrumbs>
        <BreadcrumbItem href="/admin/clients">Clients</BreadcrumbItem>
        <BreadcrumbItem>Add client</BreadcrumbItem>
      </Breadcrumbs>
      <Heading level={1}>Add a client</Heading>
      <Suspense fallback={<Skeleton height={480} />}>
        <Gate />
      </Suspense>
    </VStack>
  );
}

async function Gate() {
  const user = await requireUser();
  if (!can(user.role, "client.create")) return <NoAccess />;
  return (
    <Card padding={6}>
      <NewClientForm />
    </Card>
  );
}
