import type { Metadata } from "next";
import { Suspense } from "react";
import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { VStack } from "@astryxdesign/core/VStack";
import { ROLE_LABELS } from "@/lib/rbac";
import { requireUser } from "@/modules/auth/dal";
import { ChangePasswordForm } from "./password-form";

export const metadata: Metadata = { title: "Your account" };

export default function AccountPage() {
  return (
    <VStack gap={6}>
      <Heading level={1}>Your account</Heading>
      <Suspense fallback={<Skeleton height={320} />}>
        <AccountView />
      </Suspense>
    </VStack>
  );
}

async function AccountView() {
  const user = await requireUser();
  return (
    <Grid columns={{ minWidth: 320, max: 2, repeat: "fit" }} gap={6} align="start">
      <Card padding={6}>
        <VStack gap={4}>
          <Heading level={2}>Profile</Heading>
          <MetadataList>
            <MetadataListItem label="Name">{user.name}</MetadataListItem>
            <MetadataListItem label="Email">{user.email}</MetadataListItem>
            <MetadataListItem label="Role">{ROLE_LABELS[user.role]}</MetadataListItem>
          </MetadataList>
        </VStack>
      </Card>
      <Card padding={6}>
        <VStack gap={4}>
          <Heading level={2}>Password</Heading>
          <ChangePasswordForm />
        </VStack>
      </Card>
    </Grid>
  );
}
