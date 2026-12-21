import { z } from "zod";
import { DomainKey, LeadStatus } from "@/generated/prisma/enums";

/** Lead list filters, read from the URL. Shared by the list page (server) and its filter bar (client). */
export const LEADS_PAGE_SIZE = 25;

/** "NONE" finds leads that didn't pick a service ("Not sure yet"). */
export const SERVICE_FILTERS = [...Object.values(DomainKey), "NONE"] as const;

const schema = z.object({
  status: z.enum(LeadStatus).optional().catch(undefined),
  service: z.enum(SERVICE_FILTERS).optional().catch(undefined),
  q: z.string().trim().max(100).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(100_000).catch(1),
});

export type LeadFilters = z.output<typeof schema>;

type SearchParams = Record<string, string | string[] | undefined>;

export function parseLeadFilters(params: SearchParams): LeadFilters {
  const one = (key: string) => {
    const value = params[key];
    return (Array.isArray(value) ? value[0] : value) || undefined;
  };
  return schema.parse({
    status: one("status"),
    service: one("service"),
    q: one("q"),
    page: one("page") ?? 1,
  });
}

/** The list URL for a set of filters, leaving out empty ones and page 1. */
export function leadsHref(filters: Partial<LeadFilters>): string {
  const params = new URLSearchParams();
  if (filters.status) params.set("status", filters.status);
  if (filters.service) params.set("service", filters.service);
  if (filters.q) params.set("q", filters.q);
  if (filters.page && filters.page > 1) params.set("page", String(filters.page));
  const query = params.toString();
  return query ? `/admin/leads?${query}` : "/admin/leads";
}
