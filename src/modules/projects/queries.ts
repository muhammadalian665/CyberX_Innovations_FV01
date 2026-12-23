import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { can, type Permission } from "@/lib/rbac";
import { loadFeed } from "@/modules/activity/feed";
import type { SessionUser } from "@/modules/auth/session";
import { PROJECTS_PAGE_SIZE, type ProjectFilters } from "./filters";
import { OPEN_PROJECT_STATUSES } from "./labels";
import { projectScope } from "./service";

/** Reads for the CRM. Each checks the permission, and team members only see their own projects. */

function assertCan(actor: SessionUser, permission: Permission) {
  if (!can(actor.role, permission)) throw new AppError("FORBIDDEN", "You don't have permission to see this.");
}

export async function listProjects(actor: SessionUser, filters: ProjectFilters) {
  assertCan(actor, "project.view");
  const where: Prisma.ProjectWhereInput = { archivedAt: null, ...projectScope(actor) };
  if (filters.status === "OPEN") where.status = { in: [...OPEN_PROJECT_STATUSES] };
  else if (filters.status) where.status = filters.status;
  if (filters.q) {
    where.OR = [{ name: { contains: filters.q } }, { client: { companyName: { contains: filters.q } } }];
  }
  const [total, rows] = await Promise.all([
    db.project.count({ where }),
    db.project.findMany({
      where,
      orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
      skip: (filters.page - 1) * PROJECTS_PAGE_SIZE,
      take: PROJECTS_PAGE_SIZE,
      select: {
        id: true,
        name: true,
        status: true,
        priority: true,
        progress: true,
        dueDate: true,
        client: { select: { companyName: true } },
      },
    }),
  ]);
  return { rows, total, pageCount: Math.max(1, Math.ceil(total / PROJECTS_PAGE_SIZE)) };
}

export async function getProjectDetail(actor: SessionUser, id: string) {
  assertCan(actor, "project.view");
  const project = await db.project.findFirst({
    where: { id, archivedAt: null, ...projectScope(actor) },
    select: {
      id: true,
      name: true,
      description: true,
      domain: true,
      status: true,
      priority: true,
      progress: true,
      startDate: true,
      dueDate: true,
      createdAt: true,
      client: { select: { id: true, companyName: true, archivedAt: true } },
      members: {
        orderBy: { user: { name: "asc" } },
        select: { user: { select: { id: true, name: true, role: true, isActive: true } } },
      },
      milestones: {
        orderBy: [{ order: "asc" }, { createdAt: "asc" }],
        select: { id: true, title: true, dueDate: true, completedAt: true },
      },
      tasks: {
        orderBy: [{ status: "asc" }, { dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
        select: {
          id: true,
          title: true,
          description: true,
          status: true,
          priority: true,
          dueDate: true,
          assignee: { select: { id: true, name: true } },
        },
      },
    },
  });
  if (!project) return null;
  return { project, feed: await loadFeed("PROJECT", id) };
}

/** Active people who can be added to a project. */
export async function listPeopleChoices(actor: SessionUser) {
  assertCan(actor, "project.update");
  return db.user.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
}

/** Active clients a new project can belong to. */
export async function listProjectClientChoices(actor: SessionUser) {
  assertCan(actor, "project.create");
  return db.client.findMany({
    where: { archivedAt: null },
    orderBy: { companyName: "asc" },
    take: 1000,
    select: { id: true, companyName: true },
  });
}

/** A client's projects, for its page. */
export async function listClientProjects(actor: SessionUser, clientId: string) {
  assertCan(actor, "project.view");
  return db.project.findMany({
    where: { clientId, archivedAt: null, ...projectScope(actor) },
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true, status: true, progress: true, dueDate: true },
  });
}

/** The signed-in person's open tasks and the open projects they belong to, for the dashboard. */
export async function getMyWork(actor: SessionUser) {
  assertCan(actor, "project.view");
  const [tasks, projects] = await Promise.all([
    db.task.findMany({
      where: { assigneeId: actor.id, status: { not: "DONE" }, project: { archivedAt: null } },
      orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
      take: 20,
      select: {
        id: true,
        title: true,
        status: true,
        dueDate: true,
        project: { select: { id: true, name: true } },
      },
    }),
    db.project.findMany({
      where: {
        archivedAt: null,
        status: { in: [...OPEN_PROJECT_STATUSES] },
        members: { some: { userId: actor.id } },
      },
      orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { updatedAt: "desc" }],
      take: 10,
      select: {
        id: true,
        name: true,
        status: true,
        progress: true,
        dueDate: true,
        client: { select: { companyName: true } },
      },
    }),
  ]);
  return { tasks, projects };
}
