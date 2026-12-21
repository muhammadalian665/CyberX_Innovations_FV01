import type { DomainKey, LeadSource, LeadStatus } from "@/generated/prisma/enums";

/** Display names and status colours for leads. Safe to import in client components. */
export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  NEW: "New",
  CONTACTED: "Contacted",
  QUALIFIED: "Qualified",
  PROPOSAL_SENT: "Proposal sent",
  NEGOTIATION: "Negotiation",
  WON: "Won",
  LOST: "Lost",
};

export type StatusTone = "accent" | "neutral" | "warning" | "success" | "error";

export const LEAD_STATUS_TONES: Record<LeadStatus, StatusTone> = {
  NEW: "accent",
  CONTACTED: "neutral",
  QUALIFIED: "neutral",
  PROPOSAL_SENT: "warning",
  NEGOTIATION: "warning",
  WON: "success",
  LOST: "error",
};

/** Statuses between first contact and a decision. */
export const OPEN_PIPELINE_STATUSES: ReadonlyArray<LeadStatus> = [
  "CONTACTED",
  "QUALIFIED",
  "PROPOSAL_SENT",
  "NEGOTIATION",
];

export const DOMAIN_LABELS: Record<DomainKey, string> = {
  DEVELOPMENT: "Development",
  GROWTH_SALES: "Growth & Sales",
  MARKETING: "Marketing",
};

export const LEAD_SOURCE_LABELS: Record<LeadSource, string> = {
  WEBSITE: "Website",
  MANUAL: "Added manually",
  REFERRAL: "Referral",
  SOCIAL: "Social media",
  EMAIL: "Email",
  OTHER: "Other",
};
