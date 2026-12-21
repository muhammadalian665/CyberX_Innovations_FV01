import "server-only";
import { createHash } from "node:crypto";
import { db } from "./db";
import { env } from "./env";
import { logger } from "./logger";

/**
 * Fixed-window rate limiter stored in MySQL (the hosting has no Redis).
 * Each (key, window) pair is one row; the count is incremented atomically.
 */
export async function hitRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): Promise<{ allowed: boolean; remaining: number; retryAfterMs: number }> {
  const now = Date.now();
  const windowStart = new Date(Math.floor(now / windowMs) * windowMs);
  const retryAfterMs = windowStart.getTime() + windowMs - now;

  const upsert = () =>
    db.rateLimitHit.upsert({
      where: { key_windowStart: { key, windowStart } },
      create: { key, windowStart, count: 1 },
      update: { count: { increment: 1 } },
      select: { count: true },
    });

  let row: { count: number };
  try {
    row = await upsert();
  } catch (err) {
    // Two first hits in the same window can race on the insert; the second one retries as an update.
    if ((err as { code?: string }).code !== "P2002") throw err;
    row = await upsert();
  }

  // Shared hosting has no cron worth relying on, so expired windows are cleared
  // as a side effect of roughly one call in fifty, without delaying the caller.
  if (Math.random() < 1 / 50) {
    void pruneRateLimits().catch((err) => logger.error("rate_limit.prune_failed", err));
  }

  return { allowed: row.count <= limit, remaining: Math.max(0, limit - row.count), retryAfterMs };
}

/** Removes windows older than `olderThanMs` (a day by default). */
export async function pruneRateLimits(olderThanMs = 24 * 60 * 60 * 1000) {
  const { count } = await db.rateLimitHit.deleteMany({
    where: { windowStart: { lt: new Date(Date.now() - olderThanMs) } },
  });
  return count;
}

/** Hashes an IP with the session secret so raw IPs are never stored. */
export function hashIp(ip: string): string {
  return createHash("sha256").update(`${ip}|${env.SESSION_SECRET}`).digest("hex").slice(0, 32);
}
