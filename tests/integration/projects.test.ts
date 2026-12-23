import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import type { RoleKey } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import type { SessionUser } from "@/modules/auth/session";
import { parseProjectFilters } from "@/modules/projects/filters";
import { getMyWork, getProjectDetail, listProjects } from "@/modules/projects/queries";
import {
  addMilestone,
  archiveProject,
  createProject,
  createTask,
  deleteTask,
  removeProjectMember,
  setMilestoneDone,
  setProjectStatus,
  setTaskStatus,
} from "@/modules/projects/service";

const people = {} as Record<"pm" | "sales" | "dev" | "designer", SessionUser>;
let clientId: string;

async function person(key: keyof typeof people, role: RoleKey) {
  people[key] = await db.user.create({
    data: { email: `${key}@example.com`, name: `${key} person`, passwordHash: "x", role },
    select: { id: true, name: true, email: true, role: true },
  });
}

async function expectAppError(promise: Promise<unknown>, code: AppError["code"]) {
  await expect(promise).rejects.toSatisfy((err) => err instanceof AppError && err.code === code);
}

const portal = {
  name: "Distributor portal",
  description: "",
  domain: "DEVELOPMENT" as const,
  priority: "HIGH" as const,
  startDate: "2027-01-04",
  dueDate: "2027-03-31",
};

const newProject = (memberIds: string[] = []) => createProject(people.pm, { ...portal, clientId, memberIds });

beforeEach(async () => {
  await db.note.deleteMany();
  await db.activity.deleteMany();
  await db.deal.deleteMany();
  await db.project.deleteMany();
  await db.lead.deleteMany();
  await db.client.deleteMany();
  await db.userToken.deleteMany();
  await db.session.deleteMany();
  await db.auditLog.deleteMany();
  await db.user.deleteMany();
  await person("pm", "PROJECT_MANAGER");
  await person("sales", "SALES_MANAGER");
  await person("dev", "TEAM_MEMBER");
  await person("designer", "TEAM_MEMBER");
  clientId = (
    await db.client.create({ data: { companyName: "Harbour Foods", primaryEmail: "ops@hf.example" } })
  ).id;
});

afterAll(async () => {
  await db.deal.deleteMany();
  await db.project.deleteMany();
  await db.client.deleteMany();
  await db.$disconnect();
});

describe("creating a project", () => {
  it("stores dates as days, puts the creator on the team and records it", async () => {
    const id = await newProject([people.dev.id]);
    const detail = await getProjectDetail(people.pm, id);
    expect(detail?.project).toMatchObject({ name: "Distributor portal", status: "PLANNING", progress: 0 });
    expect(detail?.project.dueDate?.toISOString()).toBe("2027-03-31T00:00:00.000Z");
    expect(detail?.project.members.map((m) => m.user.name).sort()).toEqual(["dev person", "pm person"]);
    expect(detail?.feed.map((f) => (f.kind === "activity" ? f.type : f.kind))).toEqual(["project.created"]);
  });

  it("refuses roles that can't create projects and dates in the wrong order", async () => {
    await expectAppError(createProject(people.sales, { ...portal, clientId }), "FORBIDDEN");
    await expect(newProjectWith({ startDate: "2027-04-01" })).rejects.toBeInstanceOf(ZodError);
  });
});

function newProjectWith(changes: Partial<typeof portal>) {
  return createProject(people.pm, { ...portal, ...changes, clientId });
}

describe("who sees what", () => {
  it("shows team members only the projects they belong to", async () => {
    const theirs = await newProject([people.dev.id]);
    const other = await newProject([people.designer.id]);

    const seenByDev = await listProjects(people.dev, parseProjectFilters({}));
    expect(seenByDev.rows.map((p) => p.id)).toEqual([theirs]);
    expect(await getProjectDetail(people.dev, other)).toBeNull();
    expect((await listProjects(people.sales, parseProjectFilters({}))).total).toBe(2);
  });
});

describe("tasks", () => {
  it("are assigned to project members only and drive the progress", async () => {
    const id = await newProject([people.dev.id]);
    await expectAppError(
      createTask(people.pm, id, {
        title: "Design screens",
        description: "",
        assigneeId: people.designer.id,
        dueDate: "",
      }),
      "VALIDATION",
    );
    const first = await createTask(people.pm, id, {
      title: "Build API",
      description: "",
      assigneeId: people.dev.id,
      dueDate: "",
    });
    await createTask(people.pm, id, { title: "Write docs", description: "", assigneeId: "", dueDate: "" });

    await setTaskStatus(people.dev, first, "DONE");
    expect((await db.project.findUniqueOrThrow({ where: { id } })).progress).toBe(50);
    expect((await db.task.findUniqueOrThrow({ where: { id: first } })).completedAt).not.toBeNull();
  });

  it("let team members move only their own tasks, and not create or delete any", async () => {
    const id = await newProject([people.dev.id, people.designer.id]);
    const designers = await createTask(people.pm, id, {
      title: "Logo",
      description: "",
      assigneeId: people.designer.id,
      dueDate: "",
    });
    await expectAppError(setTaskStatus(people.dev, designers, "DONE"), "FORBIDDEN");
    await expectAppError(
      createTask(people.dev, id, { title: "Mine", description: "", assigneeId: "", dueDate: "" }),
      "FORBIDDEN",
    );
    await expectAppError(deleteTask(people.dev, designers), "FORBIDDEN");
  });

  it("are unassigned when their assignee leaves the project", async () => {
    const id = await newProject([people.dev.id]);
    const task = await createTask(people.pm, id, {
      title: "Build API",
      description: "",
      assigneeId: people.dev.id,
      dueDate: "",
    });
    await removeProjectMember(people.pm, id, people.dev.id);
    expect((await db.task.findUniqueOrThrow({ where: { id: task } })).assigneeId).toBeNull();
  });

  it("show up as the assignee's open work", async () => {
    const id = await newProject([people.dev.id]);
    await createTask(people.pm, id, {
      title: "Build API",
      description: "",
      assigneeId: people.dev.id,
      dueDate: "2027-01-10",
    });
    const done = await createTask(people.pm, id, {
      title: "Kick-off",
      description: "",
      assigneeId: people.dev.id,
      dueDate: "",
    });
    await setTaskStatus(people.dev, done, "DONE");

    const work = await getMyWork(people.dev);
    expect(work.tasks.map((t) => t.title)).toEqual(["Build API"]);
    expect(work.projects.map((p) => p.id)).toEqual([id]);
  });
});

describe("milestones, status and archiving", () => {
  it("records milestone progress and status changes, then hides archived projects", async () => {
    const id = await newProject();
    await addMilestone(people.pm, id, { title: "First release", dueDate: "2027-02-15" });
    const milestone = await db.milestone.findFirstOrThrow({ where: { projectId: id } });
    await setMilestoneDone(people.pm, milestone.id, true);
    await setProjectStatus(people.pm, id, "IN_PROGRESS");

    const detail = await getProjectDetail(people.pm, id);
    expect(detail?.project.milestones[0]?.completedAt).not.toBeNull();
    expect(detail?.project.status).toBe("IN_PROGRESS");

    await archiveProject(people.pm, id);
    expect((await listProjects(people.pm, parseProjectFilters({}))).total).toBe(0);
  });
});
