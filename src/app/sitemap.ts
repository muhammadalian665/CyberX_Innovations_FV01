import type { MetadataRoute } from "next";
import { site } from "@/config/site";
import { serviceAreas } from "@/content/services";

/**
 * Public pages for search engines. No lastModified: with Cache Components a
 * timestamp would make the sitemap render on every request instead of once.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const page = (path: string, priority: number): MetadataRoute.Sitemap[number] => ({
    url: `${site.url}${path}`,
    priority,
  });
  return [
    page("", 1),
    page("/services", 0.9),
    ...serviceAreas.map((a) => page(`/services/${a.slug}`, 0.9)),
    page("/about", 0.7),
    page("/contact", 0.8),
    page("/privacy", 0.3),
    page("/terms", 0.3),
  ];
}
