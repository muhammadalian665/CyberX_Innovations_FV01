import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { authenticate, LOCKOUT_MS, MAX_FAILED_LOGINS } from "@/modules/auth/service";
import {
  createSession,
  deleteSession,
  deleteUserSessions,
  SESSION_IDLE_MS,
  SESSION_MAX_AGE_MS,
  validateSessionToken,
} from "@/modules/auth/session";

const EMAIL = "auth-test@example.com";
const PASSWORD = "correct horse battery staple";
let userId: string;

beforeEach(async () => {
  await db.note.deleteMany(); // notes block deleting their authors
  await db.session.deleteMany();
  await db.auditLog.deleteMany();
  await db.user.deleteMany();
  const user = await db.user.create({
    data: {
      email: EMAIL,
      name: "Auth Test",
      passwordHash: await hashPassword(PASSWORD),
      role: "SALES_MANAGER",
    },
  });
  userId = user.id;
});

afterAll(async () => {
  await db.$disconnect();
});

describe("sign-in", () => {
  it("accepts the right password, clears earlier failures and records the sign-in", async () => {
    await db.user.update({ where: { id: userId }, data: { failedLogins: 3 } });

    expect(await authenticate("  Auth-Test@Example.com ", PASSWORD, { ip: "203.0.113.9" })).toEqual({
      ok: true,
      userId,
    });

    const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
    expect(user.failedLogins).toBe(0);
    expect(user.lastLoginAt).not.toBeNull();
    const entry = await db.auditLog.findFirstOrThrow({ where: { action: "auth.login" } });
    expect(entry).toMatchObject({ actorId: userId, entityId: userId, ip: "203.0.113.9" });
  });

  it("gives the same answer for an unknown email and a wrong password", async () => {
    expect(await authenticate("nobody@example.com", PASSWORD)).toEqual({ ok: false, reason: "invalid" });
    expect(await authenticate(EMAIL, "not the password")).toEqual({ ok: false, reason: "invalid" });
  });

  it("locks the account after repeated wrong passwords, then refuses even the right one", async () => {
    for (let i = 1; i < MAX_FAILED_LOGINS; i++) {
      expect(await authenticate(EMAIL, `wrong guess ${i}`)).toEqual({ ok: false, reason: "invalid" });
    }
    expect(await authenticate(EMAIL, "last wrong guess")).toEqual({ ok: false, reason: "locked" });
    expect(await authenticate(EMAIL, PASSWORD)).toEqual({ ok: false, reason: "locked" });

    const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
    expect(user.lockedUntil!.getTime()).toBeGreaterThan(Date.now() + LOCKOUT_MS - 60_000);
    expect(await db.auditLog.count({ where: { action: "auth.locked", entityId: userId } })).toBe(1);
  });

  it("counts parallel wrong guesses without losing any", async () => {
    await Promise.all(Array.from({ length: 3 }, (_, i) => authenticate(EMAIL, `parallel guess ${i}`)));
    expect((await db.user.findUniqueOrThrow({ where: { id: userId } })).failedLogins).toBe(3);
  });

  it("lets the user back in once the lock has expired", async () => {
    await db.user.update({ where: { id: userId }, data: { lockedUntil: new Date(Date.now() - 1000) } });
    expect(await authenticate(EMAIL, PASSWORD)).toEqual({ ok: true, userId });
  });

  it("refuses a deactivated account", async () => {
    await db.user.update({ where: { id: userId }, data: { isActive: false } });
    expect(await authenticate(EMAIL, PASSWORD)).toEqual({ ok: false, reason: "invalid" });
  });
});

describe("sessions", () => {
  it("resolves a new session to its user and stores only a hash of the token", async () => {
    const { token } = await createSession(userId, { ip: "203.0.113.9", userAgent: "vitest" });

    expect(await validateSessionToken(token)).toEqual({
      id: userId,
      name: "Auth Test",
      email: EMAIL,
      role: "SALES_MANAGER",
    });
    const stored = await db.session.findFirstOrThrow({ where: { userId } });
    expect(stored.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(stored.tokenHash).not.toContain(token);
  });

  it("rejects a token that was never issued", async () => {
    expect(await validateSessionToken("not-a-real-token")).toBeNull();
  });

  it("rejects and deletes a session past its idle deadline", async () => {
    const { token } = await createSession(userId);
    await db.session.updateMany({ where: { userId }, data: { expiresAt: new Date(Date.now() - 1000) } });

    expect(await validateSessionToken(token)).toBeNull();
    expect(await db.session.count({ where: { userId } })).toBe(0);
  });

  it("ends a session past its maximum age even while it is in use", async () => {
    const { token } = await createSession(userId);
    await db.session.updateMany({
      where: { userId },
      data: { createdAt: new Date(Date.now() - SESSION_MAX_AGE_MS - 1000) },
    });
    expect(await validateSessionToken(token)).toBeNull();
  });

  it("pushes back the idle deadline of a session in use", async () => {
    const { token } = await createSession(userId);
    await db.session.updateMany({
      where: { userId },
      data: { expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
    });

    expect(await validateSessionToken(token)).not.toBeNull();
    const renewed = await db.session.findFirstOrThrow({ where: { userId } });
    expect(renewed.expiresAt.getTime()).toBeGreaterThan(Date.now() + SESSION_IDLE_MS - 60_000);
  });

  it("stops working when the user is deactivated", async () => {
    const { token } = await createSession(userId);
    await db.user.update({ where: { id: userId }, data: { isActive: false } });
    expect(await validateSessionToken(token)).toBeNull();
  });

  it("stops working after sign-out, here and on every device", async () => {
    const first = await createSession(userId);
    const second = await createSession(userId);

    await deleteSession(first.token);
    expect(await validateSessionToken(first.token)).toBeNull();
    expect(await validateSessionToken(second.token)).not.toBeNull();

    expect(await deleteUserSessions(userId)).toBe(1);
    expect(await validateSessionToken(second.token)).toBeNull();
  });
});
