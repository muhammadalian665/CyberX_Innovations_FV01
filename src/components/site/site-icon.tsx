"use client";

import { Icon } from "@astryxdesign/core/Icon";
import {
  ChartBarIcon,
  CheckIcon,
  CodeBracketIcon,
  DocumentTextIcon,
  KeyIcon,
  MegaphoneIcon,
  ShieldCheckIcon,
  UserGroupIcon,
} from "@heroicons/react/24/outline";

/**
 * Server components can't pass icon components (functions) to the client-side
 * Astryx Icon, so they pass a name and this wrapper resolves it.
 */
const ICONS = {
  development: CodeBracketIcon,
  "growth-sales": ChartBarIcon,
  marketing: MegaphoneIcon,
  check: CheckIcon,
  team: UserGroupIcon,
  shield: ShieldCheckIcon,
  document: DocumentTextIcon,
  key: KeyIcon,
} as const;

export type SiteIconName = keyof typeof ICONS;

export function SiteIcon({
  name,
  size = "md",
  color = "accent",
}: {
  name: SiteIconName;
  size?: "xsm" | "sm" | "md" | "lg";
  color?: "primary" | "secondary" | "accent";
}) {
  return <Icon icon={ICONS[name]} size={size} color={color} />;
}
