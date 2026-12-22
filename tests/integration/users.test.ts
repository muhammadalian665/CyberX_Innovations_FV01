import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import type { RoleKey } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { hashPassword } from "@/lib/password";
import { authenticate } from "@/modules/auth/service";
import { createSession, validateSessionToken, type SessionUser } from "@/modules/auth/session";
import {
  changeOwnPassword,
  createPasswordResetLink,
  createTeamMember,
  inspectToken,
  listUsers,
  setPasswordWithToken,
  setTeamMemberActive,
  updateTeamMember,
} from "@/modules/users/service";

const PASSWORD = "a long enough password";
const people = {} as Record<"superAdmin" | "admin" | "sales", SessionUser>;

async function person(key: keyof typeof people, role: RoleKey) {
  people[key] = await db.user.create({
    data: {
      email: `${key.toLowerCase()}@example.com`,
      name: `${key} person`,
      passwordHash: await hashPassword(PASSWORD),
      role,
    },
    select: { id: true, name: true, email: true, role: true },
  });
}

async function expectAppError(promise: Promise<unknown>, code: AppError["code"]) {
  await expect(promise).rejects.toSatisfy((err) => err instanceof AppError && err.code === code);
}

const newMember = { name: "Sara Malik", email: "Sara.Malik@Example.com ", role: "SALES_MANAGER" as const };

beforeEach(async () => {
  await db.note.deleteMany();
  await db.activity.deleteMany();
  await db.lead.deleteMany();
  await db.userToken.deleteMany();
  await db.session.deleteMany();
  await db.auditLog.deleteMany();
  await db.user.deleteMany();
  await person("superAdmin", "SUPER_ADMIN");
  await person("admin", "ADMIN");
  await person("sales", "SALES_MANAGER");
});

afterAll(async () => {
  await db.$disconnect();
});

describe("adding a team member", () => {
  it("creates an account that only works after its owner sets a password through the invite link", async () => {
    const { user, token } = await createTeamMember(people.admin, newMember, { ip: "203.0.113.4" });

    expect(user).toMatchObject({ name: "Sara Malik", email: "sara.malik@example.com" });
    expect(await inspectToken(token)).toEqual({
      purpose: "INVITE",
      name: "Sara Malik",
      email: "sara.malik@example.com",
    });
    const stored = await db.userToken.findFirstOrThrow({ where: { userId: user.id } });
    expect(stored.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(stored.tokenHash).not.toContain(token);
    expect(await authenticate(user.email, "anything at all")).toEqual({ ok: false, reason: "invalid" });

    await setPasswordWithToken(token, "sara's own new password");
    expect(await authenticate(user.email, "sara's own new password")).toEqual({ ok: true, userId: user.id });
    expect(await db.auditLog.count({ where: { action: "user.created", actorId: people.admin.id } })).toBe(1);
  });

  it("refuses duplicates, bad input, and roles the actor may not grant", async () => {
    await createTeamMember(people.admin, newMember);
    await expectAppError(createTeamMember(people.admin, newMember), "CONFLICT");
    await expect(
      createTeamMember(people.admin, { ...newMember, email: "not-an-email" }),
    ).rejects.toBeInstanceOf(ZodError);
    await expectAppError(
      createTeamMember(people.admin, { ...newMember, email: "x@example.com", role: "SUPER_ADMIN" }),
      "FORBIDDEN",
    );
    await expectAppError(
      createTeamMember(people.sales, { ...newMember, email: "y@example.com" }),
      "FORBIDDEN",
    );
  });
});

describe("one-time links", () => {
  it("work once, and only before they expire", async () => {
    const { user, token } = await createTeamMember(people.admin, newMember);
    await setPasswordWithToken(token, "first password chosen");
    await expectAppError(setPasswordWithToken(token, "second password tried"), "VALIDATION");
    expect(await inspectToken(token)).toBeNull();

    const reset = await createPasswordResetLink(people.admin, user.id);
    await db.userToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    expect(await inspectToken(reset)).toBeNull();
    await expectAppError(setPasswordWithToken(reset, "too late for this one"), "VALIDATION");
  });

  it("replace any earlier unused link for the same person", async () => {
    const { user, token: invite } = await createTeamMember(people.admin, newMember);
    const reset = await createPasswordResetLink(people.admin, user.id);
    expect(await inspectToken(invite)).toBeNull();
    expect(await inspectToken(reset)).toMatchObject({ purpose: "PASSWORD_RESET" });
  });

  it("reject a short password without using up the link", async () => {
    const { token } = await createTeamMember(people.admin, newMember);
    await expect(setPasswordWithToken(token, "short")).rejects.toBeInstanceOf(ZodError);
    expect(await inspectToken(token)).not.toBeNull();
  });

  it("sign the account out everywhere once used", async () => {
    const { token: session } = await createSession(people.sales.id);
    const reset = await createPasswordResetLink(people.admin, people.sales.id);
    await setPasswordWithToken(reset, "a brand new password");
    expect(await validateSessionToken(session)).toBeNull();
  });
});

describe("managing accounts", () => {
  it("deactivation signs the person out, cancels pending links and blocks sign-in", async () => {
    const { token: session } = await createSession(people.sales.id);
    const pending = await createPasswordResetLink(people.admin, people.sales.id);

    await setTeamMemberActive(people.admin, people.sales.id, false);
    expect(await validateSessionToken(session)).toBeNull();
    expect(await inspectToken(pending)).toBeNull();
    expect(await authenticate(people.sales.email, PASSWORD)).toEqual({ ok: false, reason: "invalid" });
    await expectAppError(createPasswordResetLink(people.admin, people.sales.id), "VALIDATION");

    await setTeamMemberActive(people.admin, people.sales.id, true);
    expect(await authenticate(people.sales.email, PASSWORD)).toMatchObject({ ok: true });
  });

  it("protects super admins and the actor's own account", async () => {
    await expectAppError(setTeamMemberActive(people.admin, people.superAdmin.id, false), "FORBIDDEN");
    await expectAppError(setTeamMemberActive(people.admin, people.admin.id, false), "VALIDATION");
    await expectAppError(
      updateTeamMember(people.admin, people.sales.id, { name: "Sales", role: "SUPER_ADMIN" }),
      "FORBIDDEN",
    );
    await expectAppError(
      updateTeamMember(people.admin, people.admin.id, { name: "Admin", role: "TEAM_MEMBER" }),
      "VALIDATION",
    );
  });

  it("updates names and roles, and lists everyone for managers only", async () => {
    await updateTeamMember(people.superAdmin, people.sales.id, {
      name: "Sales Lead",
      role: "PROJECT_MANAGER",
    });
    const updated = await db.user.findUniqueOrThrow({ where: { id: people.sales.id } });
    expect(updated).toMatchObject({ name: "Sales Lead", role: "PROJECT_MANAGER" });

    expect((await listUsers(people.admin)).length).toBe(3);
    await expectAppError(listUsers(people.sales), "FORBIDDEN");
  });
});

describe("changing your own password", () => {
  it("needs the current password and keeps only the session that made the change", async () => {
    const { token: here } = await createSession(people.sales.id);
    const { token: elsewhere } = await createSession(people.sales.id);

    await expectAppError(
      changeOwnPassword(people.sales, "wrong current", "a new long password", here),
      "VALIDATION",
    );
    await expectAppError(changeOwnPassword(people.sales, PASSWORD, PASSWORD, here), "VALIDATION");

    await changeOwnPassword(people.sales, PASSWORD, "a new long password", here);
    expect(await validateSessionToken(here)).not.toBeNull();
    expect(await validateSessionToken(elsewhere)).toBeNull();
    expect(await authenticate(people.sales.email, "a new long password")).toMatchObject({ ok: true });
  });
});
