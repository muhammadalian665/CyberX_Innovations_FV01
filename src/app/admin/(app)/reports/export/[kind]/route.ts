import type { NextRequest } from "next/server";
import { clientIp } from "@/lib/client-ip";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { getCurrentUser } from "@/modules/auth/dal";
import { buildExport, EXPORT_KINDS, type ExportKind } from "@/modules/reports/exports";
import { parsePeriod, periodRange } from "@/modules/reports/period";

/** GET /admin/reports/export/{leads|deals|projects}?period=90d — a CSV download. */
export async function GET(request: NextRequest, ctx: RouteContext<"/admin/reports/export/[kind]">) {
  const { kind } = await ctx.params;
  if (!(EXPORT_KINDS as readonly string[]).includes(kind)) return new Response("Not found", { status: 404 });

  const user = await getCurrentUser();
  if (!user) return new Response("Sign in to download reports.", { status: 401 });

  const period = parsePeriod(request.nextUrl.searchParams.get("period") ?? undefined);
  try {
    const { filename, csv } = await buildExport(
      user,
      kind as ExportKind,
      period,
      periodRange(period, new Date()),
      {
        ip: clientIp(request.headers, env.TRUSTED_PROXY_HOPS),
      },
    );
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    if (err instanceof AppError && err.code === "FORBIDDEN") {
      return new Response("You don't have permission to export this.", { status: 403 });
    }
    logger.error("reports.export_failed", err);
    return new Response("The export failed. Try again.", { status: 500 });
  }
}
