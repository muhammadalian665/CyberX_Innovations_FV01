import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import type { RoleKey, TokenPurpose } from "@/generated/prisma/enums";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { hashPassword, verifyPassword } from "@/lib/password";
import { can, canManageRole } from "@/lib/rbac";
import { deleteUserSessions, type SessionUser } from "@/modules/auth/session";
import { newPasswordSchema, teamMemberSchema, type TeamMemberInput } from "./schema";

/**
 * Team accounts. New members and password resets go through one-time links
 * (only a hash of each is stored), so no administrator ever knows or sends
 * someone else's password. Every change is audited.
 */

export const TOKEN_TTL_MS: Record<TokenPurpose, number> = {
  INVITE: 72 * 60 * 60 * 1000,
  PASSWORD_RESET: 24 * 60 * 60 * 1000,
};

type Meta = { ip?: string };

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

function assertManager(actor: SessionUser) {
  if (!can(actor.role, "user.manage"))
    throw new AppError("FORBIDDEN", "You don't have permission to manage the team.");
}

function assertCanManageRole(actor: SessionUser, role: RoleKey) {
  if (!canManageRole(actor.role, role)) {
    throw new AppError("FORBIDDEN", "Only a super admin can manage super admin accounts.");
  }
}

const userNotFound = () => new AppError("NOT_FOUND", "That team member doesn't exist.");

const PUBLIC_FIELDS = {
  id: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
} as const;

export async function listUsers(actor: SessionUser) {
  assertManager(actor);
  return db.user.findMany({ orderBy: [{ isActive: "desc" }, { name: "asc" }], select: PUBLIC_FIELDS });
}

export async function getUser(actor: SessionUser, userId: string) {
  assertManager(actor);
  return db.user.findUnique({ where: { id: userId }, select: PUBLIC_FIELDS });
}

/** Replaces any unused link of the user with a fresh one and returns the raw token, which is shown once. */
async function issueToken(
  tx: Prisma.TransactionClient,
  userId: string,
  purpose: TokenPurpose,
  createdById: string | null,
): Promise<string> {
  await tx.userToken.deleteMany({ where: { userId, usedAt: null } });
  const token = randomBytes(32).toString("base64url");
  await tx.userToken.create({
    data: {
      userId,
      purpose,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + TOKEN_TTL_MS[purpose]),
      createdById,
    },
  });
  return token;
}

export async function createTeamMember(actor: SessionUser, input: TeamMemberInput, meta: Meta = {}) {
  assertManager(actor);
  const data = teamMemberSchema.parse(input);
  assertCanManageRole(actor, data.role);

  if (await db.user.findUnique({ where: { email: data.email }, select: { id: true } })) {
    throw new AppError("CONFLICT", "Someone with this email already has an account.");
  }
  // The account can't be signed in to until its owner sets a password through the invite link.
  const unusableHash = await hashPassword(randomBytes(32).toString("base64url"));

  try {
    const result = await db.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { ...data, passwordHash: unusableHash },
        select: { id: true, name: true, email: true },
      });
      return { user, token: await issueToken(tx, user.id, "INVITE", actor.id) };
    });
    await audit({
      action: "user.created",
      actorId: actor.id,
      entity: "user",
      entityId: result.user.id,
      ip: meta.ip,
      diff: { role: data.role },
    });
    return result;
  } catch (err) {
    if ((err as { code?: string }).code === "P2002") {
      throw new AppError("CONFLICT", "Someone with this email already has an account.");
    }
    throw err;
  }
}

export async function updateTeamMember(
  actor: SessionUser,
  userId: string,
  input: { name: string; role: RoleKey },
  meta: Meta = {},
) {
  assertManager(actor);
  const data = teamMemberSchema.pick({ name: true, role: true }).parse(input);
  const target = await db.user.findUnique({ where: { id: userId }, select: { name: true, role: true } });
  if (!target) throw userNotFound();
  assertCanManageRole(actor, target.role);
  assertCanManageRole(actor, data.role);
  if (userId === actor.id && data.role !== target.role) {
    throw new AppError("VALIDATION", "You can't change your own role. Ask another administrator.");
  }

  await db.user.update({ where: { id: userId }, data });
  await audit({
    action: "user.updated",
    actorId: actor.id,
    entity: "user",
    entityId: userId,
    ip: meta.ip,
    diff: { from: target, to: data },
  });
}

/** Deactivating signs the person out everywhere and cancels any pending link. */
export async function setTeamMemberActive(
  actor: SessionUser,
  userId: string,
  isActive: boolean,
  meta: Meta = {},
) {
  assertManager(actor);
  if (userId === actor.id) throw new AppError("VALIDATION", "You can't deactivate your own account.");
  const target = await db.user.findUnique({ where: { id: userId }, select: { role: true, isActive: true } });
  if (!target) throw userNotFound();
  assertCanManageRole(actor, target.role);
  if (target.isActive === isActive) return;

  await db.user.update({ where: { id: userId }, data: { isActive } });
  if (!isActive) {
    await deleteUserSessions(userId);
    await db.userToken.deleteMany({ where: { userId, usedAt: null } });
  }
  await audit({
    action: isActive ? "user.reactivated" : "user.deactivated",
    actorId: actor.id,
    entity: "user",
    entityId: userId,
    ip: meta.ip,
  });
}

export async function createPasswordResetLink(actor: SessionUser, userId: string, meta: Meta = {}) {
  assertManager(actor);
  const target = await db.user.findUnique({ where: { id: userId }, select: { role: true, isActive: true } });
  if (!target) throw userNotFound();
  assertCanManageRole(actor, target.role);
  if (!target.isActive)
    throw new AppError("VALIDATION", "Reactivate this account before resetting its password.");

  const token = await db.$transaction((tx) => issueToken(tx, userId, "PASSWORD_RESET", actor.id));
  await audit({
    action: "user.reset_link_created",
    actorId: actor.id,
    entity: "user",
    entityId: userId,
    ip: meta.ip,
  });
  return token;
}

/** The account a link belongs to, or null when the link is unknown, used, expired or the account is inactive. */
export async function inspectToken(token: string) {
  const record = await db.userToken.findUnique({
    where: { tokenHash: hashToken(token) },
    select: {
      purpose: true,
      usedAt: true,
      expiresAt: true,
      user: { select: { name: true, email: true, isActive: true } },
    },
  });
  if (!record || record.usedAt || record.expiresAt.getTime() <= Date.now() || !record.user.isActive)
    return null;
  return { purpose: record.purpose, name: record.user.name, email: record.user.email };
}

const linkUnusable = () =>
  new AppError(
    "VALIDATION",
    "This link has expired or has already been used. Ask an administrator to send you a new one.",
  );

/** Sets the password from a one-time link, then signs the account out everywhere. */
export async function setPasswordWithToken(token: string, password: string, meta: Meta = {}) {
  const newHash = await hashPassword(newPasswordSchema.parse(password));

  const { userId, purpose } = await db.$transaction(async (tx) => {
    const record = await tx.userToken.findUnique({
      where: { tokenHash: hashToken(token) },
      select: {
        id: true,
        userId: true,
        purpose: true,
        usedAt: true,
        expiresAt: true,
        user: { select: { isActive: true } },
      },
    });
    if (!record || record.usedAt || record.expiresAt.getTime() <= Date.now() || !record.user.isActive) {
      throw linkUnusable();
    }
    // Claim the link atomically, so two submissions can't both use it.
    const { count } = await tx.userToken.updateMany({
      where: { id: record.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (count === 0) throw linkUnusable();

    await tx.user.update({
      where: { id: record.userId },
      data: { passwordHash: newHash, failedLogins: 0, lockedUntil: null },
    });
    await tx.userToken.deleteMany({ where: { userId: record.userId, usedAt: null } });
    return { userId: record.userId, purpose: record.purpose };
  });

  await deleteUserSessions(userId);
  await audit({
    action: "user.password_set",
    actorId: userId,
    entity: "user",
    entityId: userId,
    ip: meta.ip,
    diff: { via: purpose },
  });
}

/** Changes the signed-in user's own password and signs out their other sessions. */
export async function changeOwnPassword(
  actor: SessionUser,
  currentPassword: string,
  newPassword: string,
  currentSessionToken: string,
  meta: Meta = {},
) {
  const next = newPasswordSchema.parse(newPassword);
  const user = await db.user.findUnique({ where: { id: actor.id }, select: { passwordHash: true } });
  if (!user || !(await verifyPassword(user.passwordHash, currentPassword))) {
    throw new AppError("VALIDATION", "Your current password isn't right.");
  }
  if (next === currentPassword) throw new AppError("VALIDATION", "Choose a password you haven't been using.");

  await db.user.update({ where: { id: actor.id }, data: { passwordHash: await hashPassword(next) } });
  await deleteUserSessions(actor.id, currentSessionToken);
  await audit({
    action: "user.password_changed",
    actorId: actor.id,
    entity: "user",
    entityId: actor.id,
    ip: meta.ip,
  });
}
