import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { ProjectStatus, TaskStatus } from "@/generated/prisma/enums";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { can, isScopedToSelf, type Permission } from "@/lib/rbac";
import { cleanNoteBody } from "@/modules/activity/feed";
import type { SessionUser } from "@/modules/auth/session";
import {
  milestoneSchema,
  projectSchema,
  taskSchema,
  taskStatusSchema,
  type MilestoneInput,
  type ProjectInput,
  type TaskInput,
} from "./schema";

/**
 * Changes to projects, their members, milestones and tasks. Every function
 * checks the permission itself, keeps team members to the projects they
 * belong to, records an activity on the project and audits project-level
 * changes. Project progress is the share of its tasks that are done.
 */

type Meta = { ip?: string };
type Tx = Prisma.TransactionClient;

function assertCan(actor: SessionUser, permission: Permission) {
  if (!can(actor.role, permission)) throw new AppError("FORBIDDEN", "You don't have permission to do that.");
}

const projectGone = () =>
  new AppError("NOT_FOUND", "This project no longer exists or you don't have access to it.");

/** Team members only reach projects they belong to. */
export function projectScope(actor: SessionUser): Prisma.ProjectWhereInput {
  return isScopedToSelf(actor.role) ? { members: { some: { userId: actor.id } } } : {};
}

async function visibleProject(tx: Tx, actor: SessionUser, projectId: string) {
  const project = await tx.project.findFirst({
    where: { id: projectId, archivedAt: null, ...projectScope(actor) },
    select: { id: true, name: true, status: true, clientId: true },
  });
  if (!project) throw projectGone();
  return project;
}

const logActivity = (
  tx: Tx,
  projectId: string,
  actorId: string,
  type: string,
  data?: Prisma.InputJsonValue,
) => tx.activity.create({ data: { type, subjectType: "PROJECT", subjectId: projectId, actorId, data } });

async function refreshProgress(tx: Tx, projectId: string) {
  const total = await tx.task.count({ where: { projectId } });
  const done = await tx.task.count({ where: { projectId, status: "DONE" } });
  await tx.project.update({
    where: { id: projectId },
    data: { progress: total ? Math.round((done * 100) / total) : 0 },
  });
}

async function activeUserIds(tx: Tx, ids: string[]): Promise<string[]> {
  if (ids.length === 0) return [];
  const users = await tx.user.findMany({ where: { id: { in: ids }, isActive: true }, select: { id: true } });
  if (users.length !== new Set(ids).size)
    throw new AppError("VALIDATION", "Choose active team members only.");
  return users.map((u) => u.id);
}

export async function createProject(
  actor: SessionUser,
  input: ProjectInput & { clientId: string; memberIds?: string[] },
  meta: Meta = {},
): Promise<string> {
  assertCan(actor, "project.create");
  const data = projectSchema.parse(input);
  const id = await db.$transaction(async (tx) => {
    const client = await tx.client.findFirst({
      where: { id: input.clientId, archivedAt: null },
      select: { id: true },
    });
    if (!client) throw new AppError("VALIDATION", "Choose an active client.");
    // The person creating a project is on it, so it never starts without anyone responsible.
    const memberIds = await activeUserIds(tx, [...new Set([...(input.memberIds ?? []), actor.id])]);
    const project = await tx.project.create({
      data: { ...data, clientId: client.id, members: { create: memberIds.map((userId) => ({ userId })) } },
      select: { id: true },
    });
    await logActivity(tx, project.id, actor.id, "project.created");
    return project.id;
  });
  await audit({ action: "project.created", actorId: actor.id, entity: "project", entityId: id, ip: meta.ip });
  return id;
}

export async function updateProject(
  actor: SessionUser,
  projectId: string,
  input: ProjectInput,
  meta: Meta = {},
) {
  assertCan(actor, "project.update");
  const data = projectSchema.parse(input);
  await db.$transaction(async (tx) => {
    await visibleProject(tx, actor, projectId);
    await tx.project.update({ where: { id: projectId }, data });
    await logActivity(tx, projectId, actor.id, "project.updated");
  });
  await audit({
    action: "project.updated",
    actorId: actor.id,
    entity: "project",
    entityId: projectId,
    ip: meta.ip,
  });
}

export async function setProjectStatus(
  actor: SessionUser,
  projectId: string,
  status: ProjectStatus,
  meta: Meta = {},
) {
  assertCan(actor, "project.update");
  const from = await db.$transaction(async (tx) => {
    const project = await visibleProject(tx, actor, projectId);
    if (project.status === status) return null;
    await tx.project.update({ where: { id: projectId }, data: { status } });
    await logActivity(tx, projectId, actor.id, "project.status_changed", {
      from: project.status,
      to: status,
    });
    return project.status;
  });
  if (from) {
    await audit({
      action: "project.status_changed",
      actorId: actor.id,
      entity: "project",
      entityId: projectId,
      ip: meta.ip,
      diff: { from, to: status },
    });
  }
}

export async function archiveProject(actor: SessionUser, projectId: string, meta: Meta = {}) {
  assertCan(actor, "project.archive");
  await db.$transaction(async (tx) => {
    await visibleProject(tx, actor, projectId);
    await tx.project.update({ where: { id: projectId }, data: { archivedAt: new Date() } });
    await logActivity(tx, projectId, actor.id, "project.archived");
  });
  await audit({
    action: "project.archived",
    actorId: actor.id,
    entity: "project",
    entityId: projectId,
    ip: meta.ip,
  });
}

export async function addProjectMember(actor: SessionUser, projectId: string, userId: string) {
  assertCan(actor, "project.update");
  await db.$transaction(async (tx) => {
    await visibleProject(tx, actor, projectId);
    const [id] = await activeUserIds(tx, [userId]);
    const user = await tx.user.findUniqueOrThrow({ where: { id: id! }, select: { name: true } });
    const exists = await tx.projectMember.findUnique({ where: { projectId_userId: { projectId, userId } } });
    if (exists) return;
    await tx.projectMember.create({ data: { projectId, userId } });
    await logActivity(tx, projectId, actor.id, "project.member_added", { name: user.name });
  });
}

/** Their open tasks on the project become unassigned, so nothing is left with someone who can't see it. */
export async function removeProjectMember(actor: SessionUser, projectId: string, userId: string) {
  assertCan(actor, "project.update");
  await db.$transaction(async (tx) => {
    await visibleProject(tx, actor, projectId);
    const membership = await tx.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId } },
      select: { user: { select: { name: true } } },
    });
    if (!membership) return;
    await tx.projectMember.delete({ where: { projectId_userId: { projectId, userId } } });
    await tx.task.updateMany({
      where: { projectId, assigneeId: userId, status: { not: "DONE" } },
      data: { assigneeId: null },
    });
    await logActivity(tx, projectId, actor.id, "project.member_removed", { name: membership.user.name });
  });
}

export async function addMilestone(actor: SessionUser, projectId: string, input: MilestoneInput) {
  assertCan(actor, "project.update");
  const data = milestoneSchema.parse(input);
  await db.$transaction(async (tx) => {
    await visibleProject(tx, actor, projectId);
    const order = await tx.milestone.count({ where: { projectId } });
    await tx.milestone.create({ data: { ...data, projectId, order } });
    await logActivity(tx, projectId, actor.id, "project.milestone_added", { title: data.title });
  });
}

async function projectMilestone(tx: Tx, actor: SessionUser, milestoneId: string) {
  const milestone = await tx.milestone.findUnique({
    where: { id: milestoneId },
    select: { id: true, projectId: true, title: true, completedAt: true },
  });
  if (!milestone) throw new AppError("NOT_FOUND", "This milestone no longer exists.");
  await visibleProject(tx, actor, milestone.projectId);
  return milestone;
}

export async function setMilestoneDone(actor: SessionUser, milestoneId: string, done: boolean) {
  assertCan(actor, "project.update");
  await db.$transaction(async (tx) => {
    const milestone = await projectMilestone(tx, actor, milestoneId);
    if (Boolean(milestone.completedAt) === done) return;
    await tx.milestone.update({
      where: { id: milestoneId },
      data: { completedAt: done ? new Date() : null },
    });
    await logActivity(
      tx,
      milestone.projectId,
      actor.id,
      done ? "project.milestone_completed" : "project.milestone_reopened",
      {
        title: milestone.title,
      },
    );
  });
}

export async function removeMilestone(actor: SessionUser, milestoneId: string) {
  assertCan(actor, "project.update");
  await db.$transaction(async (tx) => {
    const milestone = await projectMilestone(tx, actor, milestoneId);
    await tx.milestone.delete({ where: { id: milestoneId } });
    await logActivity(tx, milestone.projectId, actor.id, "project.milestone_removed", {
      title: milestone.title,
    });
  });
}

/** A task can only be assigned to someone on the project. */
async function assertMember(tx: Tx, projectId: string, userId: string | null) {
  if (!userId) return;
  const member = await tx.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } },
    select: { user: { select: { isActive: true } } },
  });
  if (!member?.user.isActive)
    throw new AppError("VALIDATION", "Assign the task to an active member of this project.");
}

export async function createTask(actor: SessionUser, projectId: string, input: TaskInput): Promise<string> {
  assertCan(actor, "task.create");
  const data = taskSchema.parse(input);
  return db.$transaction(async (tx) => {
    await visibleProject(tx, actor, projectId);
    await assertMember(tx, projectId, data.assigneeId);
    const task = await tx.task.create({ data: { ...data, projectId }, select: { id: true } });
    await refreshProgress(tx, projectId);
    await logActivity(tx, projectId, actor.id, "project.task_added", { title: data.title });
    return task.id;
  });
}

async function projectTask(tx: Tx, actor: SessionUser, taskId: string) {
  const task = await tx.task.findUnique({
    where: { id: taskId },
    select: { id: true, projectId: true, title: true, status: true, assigneeId: true },
  });
  if (!task) throw new AppError("NOT_FOUND", "This task no longer exists.");
  await visibleProject(tx, actor, task.projectId);
  return task;
}

/** Editing a task's details is for people who plan the work, not for team members. */
export async function updateTask(actor: SessionUser, taskId: string, input: TaskInput) {
  assertCan(actor, "task.create");
  const data = taskSchema.parse(input);
  await db.$transaction(async (tx) => {
    const task = await projectTask(tx, actor, taskId);
    await assertMember(tx, task.projectId, data.assigneeId);
    await tx.task.update({ where: { id: taskId }, data });
  });
}

/** Team members may move only the tasks assigned to them. */
export async function setTaskStatus(actor: SessionUser, taskId: string, status: TaskStatus) {
  assertCan(actor, "task.update");
  const next = taskStatusSchema.parse(status);
  await db.$transaction(async (tx) => {
    const task = await projectTask(tx, actor, taskId);
    if (isScopedToSelf(actor.role) && task.assigneeId !== actor.id) {
      throw new AppError("FORBIDDEN", "You can only update tasks assigned to you.");
    }
    if (task.status === next) return;
    await tx.task.update({
      where: { id: taskId },
      data: { status: next, completedAt: next === "DONE" ? new Date() : null },
    });
    await refreshProgress(tx, task.projectId);
    await logActivity(tx, task.projectId, actor.id, "project.task_status_changed", {
      title: task.title,
      from: task.status,
      to: next,
    });
  });
}

export async function deleteTask(actor: SessionUser, taskId: string) {
  assertCan(actor, "task.delete");
  await db.$transaction(async (tx) => {
    const task = await projectTask(tx, actor, taskId);
    await tx.task.delete({ where: { id: taskId } });
    await refreshProgress(tx, task.projectId);
    await logActivity(tx, task.projectId, actor.id, "project.task_removed", { title: task.title });
  });
}

export async function addProjectNote(actor: SessionUser, projectId: string, body: string): Promise<string> {
  assertCan(actor, "project.view");
  const text = cleanNoteBody(body);
  await visibleProject(db, actor, projectId);
  const note = await db.note.create({
    data: { subjectType: "PROJECT", subjectId: projectId, authorId: actor.id, body: text },
    select: { id: true },
  });
  return note.id;
}
