import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { RoleKey } from "@/generated/prisma/client";
import { db } from "@/lib/db";

/** A session ends after this long without use. */
export const SESSION_IDLE_MS = 7 * 24 * 60 * 60 * 1000;
/** ...and never lives longer than this, however active. It is also the cookie lifetime. */
export const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
/** Extend the idle deadline at most once per this interval, to avoid a write on every request. */
const RENEW_AFTER_MS = 24 * 60 * 60 * 1000;

export type SessionUser = { id: string; name: string; email: string; role: RoleKey };

/** Only a SHA-256 of the token is stored, so a database leak can't be replayed as cookies. */
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(userId: string, meta: { ip?: string; userAgent?: string } = {}) {
  const token = randomBytes(32).toString("base64url");
  const now = Date.now();
  await db.session.create({
    data: {
      tokenHash: hashToken(token),
      userId,
      expiresAt: new Date(now + SESSION_IDLE_MS),
      ip: meta.ip?.slice(0, 45),
      userAgent: meta.userAgent?.slice(0, 255),
    },
  });
  return { token, cookieExpiresAt: new Date(now + SESSION_MAX_AGE_MS) };
}

/**
 * Resolves a session token to its user. Expired sessions, sessions past their
 * maximum age and sessions of deactivated users are deleted and yield null.
 */
export async function validateSessionToken(token: string): Promise<SessionUser | null> {
  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    select: {
      id: true,
      expiresAt: true,
      createdAt: true,
      user: { select: { id: true, name: true, email: true, role: true, isActive: true } },
    },
  });
  if (!session) return null;

  const now = Date.now();
  const tooOld = session.createdAt.getTime() + SESSION_MAX_AGE_MS <= now;
  if (session.expiresAt.getTime() <= now || tooOld || !session.user.isActive) {
    await db.session.deleteMany({ where: { id: session.id } });
    return null;
  }

  if (session.expiresAt.getTime() - now < SESSION_IDLE_MS - RENEW_AFTER_MS) {
    await db.session.update({
      where: { id: session.id },
      data: { expiresAt: new Date(now + SESSION_IDLE_MS) },
    });
  }

  const { id, name, email, role } = session.user;
  return { id, name, email, role };
}

export async function deleteSession(token: string): Promise<void> {
  await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
}

/**
 * Signs a user out everywhere, e.g. after a password change or deactivation.
 * Pass the current token to keep the session that made the change.
 */
export async function deleteUserSessions(userId: string, exceptToken?: string): Promise<number> {
  const { count } = await db.session.deleteMany({
    where: { userId, ...(exceptToken ? { tokenHash: { not: hashToken(exceptToken) } } : {}) },
  });
  return count;
}
