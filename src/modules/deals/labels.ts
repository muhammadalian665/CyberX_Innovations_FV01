import type { DealStage } from "@/generated/prisma/enums";

/** Display names and colours for deal stages. Safe to import in client components. */
export const DEAL_STAGE_LABELS: Record<DealStage, string> = {
  PROSPECT: "Prospect",
  PROPOSAL: "Proposal",
  NEGOTIATION: "Negotiation",
  WON: "Won",
  LOST: "Lost",
};

export const DEAL_STAGE_TONES: Record<DealStage, "accent" | "neutral" | "warning" | "success" | "error"> = {
  PROSPECT: "neutral",
  PROPOSAL: "accent",
  NEGOTIATION: "warning",
  WON: "success",
  LOST: "error",
};

/** Stages of a deal still being worked, in pipeline order. */
export const OPEN_DEAL_STAGES = [
  "PROSPECT",
  "PROPOSAL",
  "NEGOTIATION",
] as const satisfies readonly DealStage[];
export type OpenDealStage = (typeof OPEN_DEAL_STAGES)[number];

/** "USD 12,500" style amounts. Values arrive as strings so decimals never lose precision on the way. */
export function formatMoney(amount: string | number, currency: string): string {
  const value = typeof amount === "string" ? Number(amount) : amount;
  try {
    return new Intl.NumberFormat("en-GB", { style: "currency", currency, maximumFractionDigits: 0 }).format(
      value,
    );
  } catch {
    return `${currency} ${value.toLocaleString("en-GB")}`;
  }
}
