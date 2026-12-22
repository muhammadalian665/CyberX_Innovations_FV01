import { z } from "zod";
import { ClientStatus } from "@/generated/prisma/enums";

/** Client list filters, read from the URL. Shared by the list page (server) and its filter bar (client). */
export const CLIENTS_PAGE_SIZE = 25;

const schema = z.object({
  status: z.enum(ClientStatus).optional().catch(undefined),
  q: z.string().trim().max(100).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(100_000).catch(1),
});

export type ClientFilters = z.output<typeof schema>;

export function parseClientFilters(params: Record<string, string | string[] | undefined>): ClientFilters {
  const one = (key: string) => {
    const value = params[key];
    return (Array.isArray(value) ? value[0] : value) || undefined;
  };
  return schema.parse({ status: one("status"), q: one("q"), page: one("page") ?? 1 });
}

export function clientsHref(filters: Partial<ClientFilters>): string {
  const params = new URLSearchParams();
  if (filters.status) params.set("status", filters.status);
  if (filters.q) params.set("q", filters.q);
  if (filters.page && filters.page > 1) params.set("page", String(filters.page));
  const query = params.toString();
  return query ? `/admin/clients?${query}` : "/admin/clients";
}
