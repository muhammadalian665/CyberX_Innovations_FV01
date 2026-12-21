"use client";

import { Suspense, use } from "react";
import { usePathname } from "next/navigation";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { SideNav, SideNavHeading, SideNavItem, SideNavSection } from "@astryxdesign/core/SideNav";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { GlobeAltIcon, HomeIcon } from "@heroicons/react/24/outline";
import { ROLE_LABELS } from "@/lib/rbac";
import type { SessionUser } from "@/modules/auth/session";
import { logout } from "./actions";

/**
 * CRM side navigation. The links render immediately; the signed-in user
 * streams into the footer once the session has been read.
 */
export function CrmNav({ userPromise }: { userPromise: Promise<SessionUser | null> }) {
  const pathname = usePathname();

  return (
    <SideNav
      header={<SideNavHeading heading="CyberX CRM" headingHref="/admin" />}
      footer={
        <Suspense fallback={null}>
          <SignedInUser userPromise={userPromise} />
        </Suspense>
      }
    >
      <SideNavSection title="Workspace" isHeaderHidden>
        <SideNavItem label="Dashboard" href="/admin" icon={HomeIcon} isSelected={pathname === "/admin"} />
      </SideNavSection>
      <SideNavSection title="Website">
        <SideNavItem label="View website" href="/" icon={GlobeAltIcon} />
      </SideNavSection>
    </SideNav>
  );
}

function SignedInUser({ userPromise }: { userPromise: Promise<SessionUser | null> }) {
  const user = use(userPromise);
  if (!user) return null;

  return (
    <VStack gap={3}>
      <HStack gap={2} vAlign="center">
        <Avatar name={user.name} size="sm" />
        <VStack gap={0.5}>
          <Text weight="semibold">{user.name}</Text>
          <Text type="supporting" color="secondary">
            {ROLE_LABELS[user.role]}
          </Text>
        </VStack>
      </HStack>
      <form action={logout}>
        <Button type="submit" label="Sign out" variant="secondary" size="sm" width="100%" />
      </form>
    </VStack>
  );
}
