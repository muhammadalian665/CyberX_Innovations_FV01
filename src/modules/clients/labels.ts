import type { ClientStatus } from "@/generated/prisma/enums";

/** Display names and status colours for clients. Safe to import in client components. */
export const CLIENT_STATUS_LABELS: Record<ClientStatus, string> = {
  ACTIVE: "Active",
  INACTIVE: "Inactive",
};

export const CLIENT_STATUS_TONES: Record<ClientStatus, "success" | "neutral"> = {
  ACTIVE: "success",
  INACTIVE: "neutral",
};
