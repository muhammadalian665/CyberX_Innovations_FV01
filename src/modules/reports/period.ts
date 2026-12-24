/** Reporting periods. Boundaries are whole UTC days, the same days deals and projects are stored in. Safe in client components. */

export const PERIODS = {
  "30d": "Last 30 days",
  "90d": "Last 90 days",
  ytd: "This year",
  "last-year": "Last year",
  all: "All time",
} as const;

export type PeriodKey = keyof typeof PERIODS;
export const DEFAULT_PERIOD: PeriodKey = "90d";

/** Start (inclusive) and end (exclusive) of a period; null means open-ended. */
export type Range = { from: Date | null; to: Date | null };

export function parsePeriod(value: string | string[] | undefined): PeriodKey {
  const key = Array.isArray(value) ? value[0] : value;
  return key && Object.hasOwn(PERIODS, key) ? (key as PeriodKey) : DEFAULT_PERIOD;
}

export function periodRange(key: PeriodKey, now: Date): Range {
  const year = now.getUTCFullYear();
  const tomorrow = new Date(Date.UTC(year, now.getUTCMonth(), now.getUTCDate() + 1));
  const daysBack = (days: number) => new Date(tomorrow.getTime() - days * 86_400_000);
  switch (key) {
    case "30d":
      return { from: daysBack(30), to: null };
    case "90d":
      return { from: daysBack(90), to: null };
    case "ytd":
      return { from: new Date(Date.UTC(year, 0, 1)), to: null };
    case "last-year":
      return { from: new Date(Date.UTC(year - 1, 0, 1)), to: new Date(Date.UTC(year, 0, 1)) };
    case "all":
      return { from: null, to: null };
  }
}

/** A Prisma date filter for a range, or undefined for all time. */
export function within(range: Range): { gte?: Date; lt?: Date } | undefined {
  if (!range.from && !range.to) return undefined;
  return { ...(range.from ? { gte: range.from } : {}), ...(range.to ? { lt: range.to } : {}) };
}
