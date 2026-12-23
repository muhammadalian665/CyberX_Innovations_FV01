import { z } from "zod";
import { ProjectStatus } from "@/generated/prisma/enums";

/** Project list filters, read from the URL. "OPEN" means any status still being worked on. */
export const PROJECTS_PAGE_SIZE = 25;

const schema = z.object({
  status: z
    .union([z.enum(ProjectStatus), z.literal("OPEN")])
    .optional()
    .catch(undefined),
  q: z.string().trim().max(100).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(100_000).catch(1),
});

export type ProjectFilters = z.output<typeof schema>;

export function parseProjectFilters(params: Record<string, string | string[] | undefined>): ProjectFilters {
  const one = (key: string) => {
    const value = params[key];
    return (Array.isArray(value) ? value[0] : value) || undefined;
  };
  return schema.parse({ status: one("status"), q: one("q"), page: one("page") ?? 1 });
}

export function projectsHref(filters: Partial<ProjectFilters>): string {
  const params = new URLSearchParams();
  if (filters.status) params.set("status", filters.status);
  if (filters.q) params.set("q", filters.q);
  if (filters.page && filters.page > 1) params.set("page", String(filters.page));
  const query = params.toString();
  return query ? `/admin/projects?${query}` : "/admin/projects";
}
