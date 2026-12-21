"use client";

import { HStack } from "@astryxdesign/core/HStack";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Text } from "@astryxdesign/core/Text";
import type { LeadStatus } from "@/generated/prisma/enums";
import { LEAD_STATUS_LABELS, LEAD_STATUS_TONES } from "@/modules/leads/labels";

/** A lead's pipeline status as a coloured dot plus its name, so colour is never the only signal. */
export function LeadStatusLabel({ status }: { status: LeadStatus }) {
  const label = LEAD_STATUS_LABELS[status];
  return (
    <HStack gap={2} vAlign="center">
      <StatusDot variant={LEAD_STATUS_TONES[status]} label={`Status: ${label}`} />
      <Text>{label}</Text>
    </HStack>
  );
}
