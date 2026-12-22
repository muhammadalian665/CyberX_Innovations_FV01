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
import { NoAccess } from "@/components/admin/no-access";
import { formatDateTime } from "@/lib/format";
import { can, canManageRole, ROLES } from "@/lib/rbac";
import { requireUser } from "@/modules/auth/dal";
import { getUser } from "@/modules/users/service";
import { ActiveLabel, MemberForm, MemberStatusButton, ResetLinkButton } from "../team-ui";

export const metadata: Metadata = { title: "Team member" };

export default function TeamMemberPage({ params }: PageProps<"/admin/team/[id]">) {
  return (
    <Suspense fallback={<Skeleton height={420} />}>
      <MemberView params={params} />
    </Suspense>
  );
}

async function MemberView({ params }: { params: PageProps<"/admin/team/[id]">["params"] }) {
  const user = await requireUser();
  if (!can(user.role, "user.manage")) return <NoAccess />;
  const member = await getUser(user, (await params).id);
  if (!member) notFound();

  const canEdit = canManageRole(user.role, member.role);
  const isSelf = member.id === user.id;

  return (
    <VStack gap={6}>
      <Breadcrumbs>
        <BreadcrumbItem href="/admin/team">Team</BreadcrumbItem>
        <BreadcrumbItem>{member.name}</BreadcrumbItem>
      </Breadcrumbs>

      <HStack gap={4} hAlign="between" vAlign="start" wrap="wrap">
        <VStack gap={1}>
          <Heading level={1}>{member.name}</Heading>
          <Text color="secondary">{member.email}</Text>
        </VStack>
        <ActiveLabel isActive={member.isActive} />
      </HStack>

      <Grid columns={1} gap={6} align="start" className="lg:grid-cols-3">
        <Card padding={6} className="lg:col-span-2">
          <VStack gap={5}>
            <Heading level={2}>Details</Heading>
            <MemberForm
              key={`${member.name}:${member.role}`}
              userId={member.id}
              name={member.name}
              role={member.role}
              roleOptions={canEdit ? ROLES.filter((r) => canManageRole(user.role, r)) : [member.role]}
              canEdit={canEdit}
              isSelf={isSelf}
            />
            <Divider />
            <MetadataList>
              <MetadataListItem label="Added">{formatDateTime(member.createdAt)}</MetadataListItem>
              <MetadataListItem label="Last sign-in">
                {member.lastLoginAt ? formatDateTime(member.lastLoginAt) : "Never"}
              </MetadataListItem>
            </MetadataList>
          </VStack>
        </Card>

        <Card padding={6}>
          <VStack gap={4}>
            <Heading level={2}>Access</Heading>
            {isSelf ? (
              <Text color="secondary">
                This is your account. Change your password in <Link href="/admin/account">Your account</Link>.
              </Text>
            ) : canEdit ? (
              <>
                {member.isActive && <ResetLinkButton userId={member.id} />}
                <MemberStatusButton userId={member.id} name={member.name} isActive={member.isActive} />
              </>
            ) : (
              <Text color="secondary">Only a super admin can manage this account.</Text>
            )}
          </VStack>
        </Card>
      </Grid>
    </VStack>
  );
}
