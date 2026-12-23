"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ProjectStatus } from "@/generated/prisma/enums";
import { clientIp } from "@/lib/client-ip";
import { env } from "@/lib/env";
import { toActionError, type ActionResult } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { requireUser } from "@/modules/auth/dal";
import type { MilestoneInput, ProjectInput, TaskInput } from "@/modules/projects/schema";
import {
  addMilestone,
  addProjectMember,
  addProjectNote,
  archiveProject,
  createProject,
  createTask,
  deleteTask,
  removeMilestone,
  removeProjectMember,
  setMilestoneDone,
  setProjectStatus,
  setTaskStatus,
  updateProject,
  updateTask,
} from "@/modules/projects/service";

const idSchema = z.string().min(1).max(191);
type Failure = Extract<ActionResult, { ok: false }>;

async function requestIp() {
  return clientIp(await headers(), env.TRUSTED_PROXY_HOPS);
}

function failure(err: unknown): Failure {
  if (err instanceof z.ZodError) {
    const fields: Record<string, string[]> = {};
    for (const issue of err.issues)
      (fields[issue.path.length ? issue.path.join(".") : "form"] ??= []).push(issue.message);
    return { ok: false, code: "VALIDATION", message: "Please check the highlighted fields.", fields };
  }
  const result = toActionError(err);
  if (result.code === "INTERNAL") logger.error("projects.action_failed", err);
  return result;
}

/** Runs a change for the signed-in user and refreshes the CRM; requireUser() redirects by throwing, so it stays outside. */
async function run(
  change: (user: Awaited<ReturnType<typeof requireUser>>) => Promise<unknown>,
): Promise<ActionResult> {
  const user = await requireUser();
  try {
    await change(user);
  } catch (err) {
    return failure(err);
  }
  revalidatePath("/admin", "layout");
  return { ok: true, data: undefined };
}

export type FormState = { error?: Failure } | undefined;

export async function createProjectFromForm(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const text = (key: string) => String(formData.get(key) ?? "");
  let id: string;
  try {
    id = await createProject(
      user,
      {
        clientId: idSchema.parse(text("clientId")),
        name: text("name"),
        description: text("description"),
        domain: text("domain") as ProjectInput["domain"],
        priority: (text("priority") || "MEDIUM") as ProjectInput["priority"],
        startDate: text("startDate"),
        dueDate: text("dueDate"),
        memberIds: formData.getAll("memberIds").map(String).filter(Boolean),
      },
      { ip: await requestIp() },
    );
  } catch (err) {
    return { error: failure(err) };
  }
  revalidatePath("/admin", "layout");
  redirect(`/admin/projects/${id}`);
}

export const saveProject = async (projectId: string, input: ProjectInput) =>
  run(async (user) => updateProject(user, idSchema.parse(projectId), input, { ip: await requestIp() }));

export const changeProjectStatus = async (projectId: string, status: string) =>
  run(async (user) =>
    setProjectStatus(user, idSchema.parse(projectId), z.enum(ProjectStatus).parse(status), {
      ip: await requestIp(),
    }),
  );

export const addMember = async (projectId: string, userId: string) =>
  run((user) => addProjectMember(user, idSchema.parse(projectId), idSchema.parse(userId)));

export const removeMember = async (projectId: string, userId: string) =>
  run((user) => removeProjectMember(user, idSchema.parse(projectId), idSchema.parse(userId)));

export const addProjectMilestone = async (projectId: string, input: MilestoneInput) =>
  run((user) => addMilestone(user, idSchema.parse(projectId), input));

export const markMilestone = async (milestoneId: string, done: boolean) =>
  run((user) => setMilestoneDone(user, idSchema.parse(milestoneId), z.boolean().parse(done)));

export const deleteMilestone = async (milestoneId: string) =>
  run((user) => removeMilestone(user, idSchema.parse(milestoneId)));

export const addTask = async (projectId: string, input: TaskInput) =>
  run((user) => createTask(user, idSchema.parse(projectId), input));

export const saveTask = async (taskId: string, input: TaskInput) =>
  run((user) => updateTask(user, idSchema.parse(taskId), input));

export const moveTask = async (taskId: string, status: string) =>
  run((user) => setTaskStatus(user, idSchema.parse(taskId), status as Parameters<typeof setTaskStatus>[2]));

export const removeTask = async (taskId: string) => run((user) => deleteTask(user, idSchema.parse(taskId)));

export const addNoteToProject = async (projectId: string, body: string) =>
  run((user) => addProjectNote(user, idSchema.parse(projectId), z.string().max(20_000).parse(body)));

export async function archiveProjectAndReturn(projectId: string): Promise<ActionResult> {
  const result = await run(async (user) =>
    archiveProject(user, idSchema.parse(projectId), { ip: await requestIp() }),
  );
  if (result.ok) redirect("/admin/projects");
  return result;
}
