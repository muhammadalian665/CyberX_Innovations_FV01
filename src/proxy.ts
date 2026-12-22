import { NextResponse, type NextRequest } from "next/server";
import { domains } from "@/config/site";
import { SESSION_COOKIE } from "@/modules/auth/constants";

const SERVICE_SLUGS = new Set<string>(domains.map((d) => d.slug));

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    // Optimistic check only: without a session cookie, go straight to sign-in.
    // The session itself is verified against the database by every page and action.
    const isPublic = pathname === "/admin/login" || pathname === "/admin/set-password";
    if (!isPublic && !request.cookies.has(SESSION_COOKIE)) {
      const login = new URL("/admin/login", request.url);
      login.searchParams.set("next", pathname + search);
      return NextResponse.redirect(login);
    }
    return;
  }

  // With Cache Components a page's own notFound() runs after the response has
  // started with a 200, which search engines treat as a soft 404. Unknown
  // service slugs are caught here, before rendering, and get a real 404.
  const slug = pathname.split("/")[2];
  if (slug && !SERVICE_SLUGS.has(slug)) {
    return NextResponse.rewrite(new URL("/_not-a-page", request.url));
  }
}

export const config = {
  matcher: ["/services/:slug", "/admin", "/admin/:path*"],
};
