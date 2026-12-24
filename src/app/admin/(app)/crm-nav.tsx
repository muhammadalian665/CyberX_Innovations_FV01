"use client";

import { Suspense, use } from "react";
import { usePathname } from "next/navigation";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { SideNav, SideNavHeading, SideNavItem, SideNavSection } from "@astryxdesign/core/SideNav";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import {
  BriefcaseIcon,
  BuildingOffice2Icon,
  ChartBarIcon,
  CurrencyDollarIcon,
  GlobeAltIcon,
  HomeIcon,
  InboxIcon,
  UserGroupIcon,
} from "@heroicons/react/24/outline";
import { Link } from "@astryxdesign/core/Link";
import { can, ROLE_LABELS } from "@/lib/rbac";
import type { SessionUser } from "@/modules/auth/session";
import { logout } from "./actions";

/**
 * CRM side navigation. The frame renders immediately; the items that depend
 * on the current URL or the signed-in user stream in behind Suspense, since
 * neither is known when the page shell is prerendered.
 */
export function CrmNav({ userPromise }: { userPromise: Promise<SessionUser | null> }) {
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
        <Suspense fallback={<SideNavItem label="Dashboard" href="/admin" icon={HomeIcon} />}>
          <WorkspaceItems userPromise={userPromise} />
        </Suspense>
      </SideNavSection>
      <SideNavSection title="Website">
        <SideNavItem label="View website" href="/" icon={GlobeAltIcon} />
      </SideNavSection>
    </SideNav>
  );
}

/** Sections appear only for roles that may open them. The pages check access again on the server. */
function WorkspaceItems({ userPromise }: { userPromise: Promise<SessionUser | null> }) {
  const pathname = usePathname();
  const user = use(userPromise);
  const isIn = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
      <SideNavItem label="Dashboard" href="/admin" icon={HomeIcon} isSelected={pathname === "/admin"} />
      {user && can(user.role, "lead.view") && (
        <SideNavItem label="Leads" href="/admin/leads" icon={InboxIcon} isSelected={isIn("/admin/leads")} />
      )}
      {user && can(user.role, "client.view") && (
        <SideNavItem
          label="Clients"
          href="/admin/clients"
          icon={BuildingOffice2Icon}
          isSelected={isIn("/admin/clients")}
        />
      )}
      {user && can(user.role, "deal.view") && (
        <SideNavItem
          label="Deals"
          href="/admin/deals"
          icon={CurrencyDollarIcon}
          isSelected={isIn("/admin/deals")}
        />
      )}
      {user && can(user.role, "project.view") && (
        <SideNavItem
          label="Projects"
          href="/admin/projects"
          icon={BriefcaseIcon}
          isSelected={isIn("/admin/projects")}
        />
      )}
      {user && can(user.role, "report.view") && (
        <SideNavItem
          label="Reports"
          href="/admin/reports"
          icon={ChartBarIcon}
          isSelected={isIn("/admin/reports")}
        />
      )}
      {user && can(user.role, "user.manage") && (
        <SideNavItem label="Team" href="/admin/team" icon={UserGroupIcon} isSelected={isIn("/admin/team")} />
      )}
    </>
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
          <Text type="supporting">
            <Link href="/admin/account">Your account</Link>
          </Text>
        </VStack>
      </HStack>
      <form action={logout}>
        <Button type="submit" label="Sign out" variant="secondary" size="sm" width="100%" />
      </form>
    </VStack>
  );
}
