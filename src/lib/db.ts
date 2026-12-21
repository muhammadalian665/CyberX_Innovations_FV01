import "server-only";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@/generated/prisma/client";
import { env } from "./env";

/**
 * Turns the mysql:// URL into pool settings. Shared hosting limits MySQL
 * connections per user, so the pool is kept deliberately small.
 */
export function poolConfigFromUrl(url: string, connectionLimit = 5) {
  const u = new URL(url);
  return {
    host: u.hostname,
    port: u.port ? Number(u.port) : 3306,
    user: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
    database: u.pathname.replace(/^\//, ""),
    connectionLimit,
    acquireTimeout: 10_000,
  };
}

function createClient() {
  const adapter = new PrismaMariaDb(poolConfigFromUrl(env.DATABASE_URL));
  return new PrismaClient({
    adapter,
    log: env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

// Reuse one client across hot reloads in development, so connections don't pile up.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db = globalForPrisma.prisma ?? createClient();

if (env.NODE_ENV !== "production") globalForPrisma.prisma = db;
