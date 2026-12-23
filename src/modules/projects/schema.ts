import { z } from "zod";
import { DomainKey, Priority, TaskStatus } from "@/generated/prisma/enums";

/** Project, milestone and task fields, shared by the forms (client) and the services (server). */

/** A calendar day as YYYY-MM-DD, stored as midnight UTC; empty means none. */
export const optionalDay = z
  .string()
  .trim()
  .refine(
    (v) => v === "" || (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`))),
    "Enter a valid date",
  )
  .transform((v) => (v ? new Date(`${v}T00:00:00Z`) : null));

const description = z
  .string()
  .trim()
  .max(5000, "Keep the description under 5,000 characters")
  .transform((v) => v || null);

export const projectSchema = z
  .object({
    name: z.string().trim().min(2, "Enter the project name").max(160, "Keep the name under 160 characters"),
    description,
    domain: z.enum(DomainKey, { error: "Choose a practice" }),
    priority: z.enum(Priority).default("MEDIUM"),
    startDate: optionalDay,
    dueDate: optionalDay,
  })
  .refine((p) => !p.startDate || !p.dueDate || p.dueDate >= p.startDate, {
    message: "The due date can't be before the start date",
    path: ["dueDate"],
  });

export type ProjectInput = z.input<typeof projectSchema>;

export const milestoneSchema = z.object({
  title: z.string().trim().min(2, "Enter the milestone").max(160, "Keep it under 160 characters"),
  dueDate: optionalDay,
});

export type MilestoneInput = z.input<typeof milestoneSchema>;

export const taskSchema = z.object({
  title: z.string().trim().min(2, "Enter the task").max(200, "Keep it under 200 characters"),
  description,
  assigneeId: z
    .string()
    .trim()
    .max(191)
    .transform((v) => v || null),
  priority: z.enum(Priority).default("MEDIUM"),
  dueDate: optionalDay,
});

export type TaskInput = z.input<typeof taskSchema>;

export const taskStatusSchema = z.enum(TaskStatus);
