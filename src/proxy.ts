import { NextResponse, type NextRequest } from "next/server";
import { domains } from "@/config/site";

const SERVICE_SLUGS = new Set<string>(domains.map((d) => d.slug));

/**
 * With Cache Components a page's own notFound() runs after the response has
 * started with a 200, which search engines treat as a soft 404. Unknown
 * service slugs are caught here, before rendering, and get a real 404.
 */
export function proxy(request: NextRequest) {
  const slug = request.nextUrl.pathname.split("/")[2];
  if (slug && !SERVICE_SLUGS.has(slug)) {
    return NextResponse.rewrite(new URL("/_not-a-page", request.url));
  }
}

export const config = {
  matcher: "/services/:slug",
};
