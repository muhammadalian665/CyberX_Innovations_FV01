import "server-only";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { dummyPasswordHash, verifyPassword } from "@/lib/password";

/** Consecutive wrong passwords that lock an account... */
export const MAX_FAILED_LOGINS = 5;
/** ...for this long. */
export const LOCKOUT_MS = 15 * 60 * 1000;

export type LoginResult = { ok: true; userId: string } | { ok: false; reason: "invalid" | "locked" };

/**
 * Checks an email and password. Wrong passwords count towards a temporary
 * lockout; every outcome is written to the audit log. Unknown emails,
 * wrong passwords and deactivated accounts all give the same answer.
 */
export async function authenticate(
  email: string,
  password: string,
  meta: { ip?: string } = {},
): Promise<LoginResult> {
  const user = await db.user.findUnique({
    where: { email: email.trim().toLowerCase() },
    select: { id: true, passwordHash: true, isActive: true, lockedUntil: true },
  });

  if (!user) {
    // Spend the same time as a real check so the response doesn't reveal that the email is unknown.
    await verifyPassword(await dummyPasswordHash(), password);
    await audit({
      action: "auth.login_failed",
      entity: "user",
      ip: meta.ip,
      diff: { reason: "unknown_account" },
    });
    return { ok: false, reason: "invalid" };
  }

  if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
    await audit({ action: "auth.login_blocked", entity: "user", entityId: user.id, ip: meta.ip });
    return { ok: false, reason: "locked" };
  }

  const passwordOk = await verifyPassword(user.passwordHash, password);

  if (!passwordOk) {
    // Atomic increment, so parallel guesses can't slip past the limit.
    const { failedLogins } = await db.user.update({
      where: { id: user.id },
      data: { failedLogins: { increment: 1 } },
      select: { failedLogins: true },
    });
    if (failedLogins >= MAX_FAILED_LOGINS) {
      await db.user.update({
        where: { id: user.id },
        data: { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCKOUT_MS) },
      });
      await audit({ action: "auth.locked", entity: "user", entityId: user.id, ip: meta.ip });
      return { ok: false, reason: "locked" };
    }
    await audit({
      action: "auth.login_failed",
      entity: "user",
      entityId: user.id,
      ip: meta.ip,
      diff: { reason: "wrong_password" },
    });
    return { ok: false, reason: "invalid" };
  }

  if (!user.isActive) {
    await audit({
      action: "auth.login_failed",
      entity: "user",
      entityId: user.id,
      ip: meta.ip,
      diff: { reason: "inactive" },
    });
    return { ok: false, reason: "invalid" };
  }

  await db.user.update({
    where: { id: user.id },
    data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() },
  });
  await audit({ action: "auth.login", actorId: user.id, entity: "user", entityId: user.id, ip: meta.ip });
  return { ok: true, userId: user.id };
}
