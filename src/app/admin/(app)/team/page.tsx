import type { Metadata } from "next";
import { Suspense } from "react";
import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { NoAccess } from "@/components/admin/no-access";
import { formatDateTime } from "@/lib/format";
import { can, canManageRole, ROLE_LABELS, ROLES } from "@/lib/rbac";
import { requireUser } from "@/modules/auth/dal";
import { listUsers } from "@/modules/users/service";
import { AddMemberForm, TeamTable } from "./team-ui";

export const metadata: Metadata = { title: "Team" };

export default function TeamPage() {
  return (
    <VStack gap={6}>
      <Heading level={1}>Team</Heading>
      <Suspense fallback={<Skeleton height={400} />}>
        <TeamView />
      </Suspense>
    </VStack>
  );
}

async function TeamView() {
  const user = await requireUser();
  if (!can(user.role, "user.manage")) return <NoAccess />;
  const users = await listUsers(user);

  return (
    <Grid columns={1} gap={6} align="start" className="lg:grid-cols-3">
      <VStack gap={3} className="lg:col-span-2">
        <Card padding={0}>
          <TeamTable
            rows={users.map((u) => ({
              id: u.id,
              name: u.name,
              email: u.email,
              role: ROLE_LABELS[u.role],
              isActive: u.isActive,
              lastSignIn: u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "Never",
            }))}
          />
        </Card>
        <Text type="supporting" color="secondary">
          {users.filter((u) => u.isActive).length} active of {users.length}
        </Text>
      </VStack>
      <Card padding={6}>
        <VStack gap={4}>
          <VStack gap={1}>
            <Heading level={2}>Add a team member</Heading>
            <Text type="supporting" color="secondary">
              You&apos;ll get a one-time link for them to set their own password.
            </Text>
          </VStack>
          <AddMemberForm grantableRoles={ROLES.filter((r) => canManageRole(user.role, r))} />
        </VStack>
      </Card>
    </Grid>
  );
}
