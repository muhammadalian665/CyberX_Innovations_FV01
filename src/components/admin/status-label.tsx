"use client";

import { HStack } from "@astryxdesign/core/HStack";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Text } from "@astryxdesign/core/Text";

/** A coloured dot plus the status name, so colour is never the only signal. */
export function StatusLabel({
  label,
  tone,
}: {
  label: string;
  tone: "accent" | "neutral" | "warning" | "success" | "error";
}) {
  return (
    <HStack gap={2} vAlign="center">
      <StatusDot variant={tone} label={`Status: ${label}`} />
      <Text>{label}</Text>
    </HStack>
  );
}
