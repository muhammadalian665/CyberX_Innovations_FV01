import type { MetadataRoute } from "next";
import { site } from "@/config/site";

/** Everything public may be crawled; the CRM stays out of search engines. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/admin" },
    sitemap: `${site.url}/sitemap.xml`,
  };
}
