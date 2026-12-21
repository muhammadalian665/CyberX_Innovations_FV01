import "server-only";
import { cache } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { AppError } from "@/lib/errors";
import { can, type Permission } from "@/lib/rbac";
import { readSessionCookie } from "./session-cookie";
import { validateSessionToken, type SessionUser } from "./session";

/**
 * Data access layer for the signed-in user: the one place that reads the
 * session. Deduplicated per request, so every component can call it freely.
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const token = await readSessionCookie();
  if (!token) return null;
  // A database read follows. io() keeps it, and everything that depends on the
  // user, out of every prerender, including the prefetches of partial prefetching.
  await io();
  return validateSessionToken(token);
});

/** For pages and layouts: the signed-in user, or a redirect to the sign-in page. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/login");
  return user;
}

/** For server actions and data functions: throws FORBIDDEN when the role lacks the permission. */
export async function requirePermission(permission: Permission): Promise<SessionUser> {
  const user = await requireUser();
  if (!can(user.role, permission)) throw new AppError("FORBIDDEN", "You don't have permission to do that.");
  return user;
}

export type { SessionUser };
