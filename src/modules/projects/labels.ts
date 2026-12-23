import type { Priority, ProjectStatus, TaskStatus } from "@/generated/prisma/enums";

/** Display names and status colours for projects and tasks. Safe to import in client components. */
export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  PLANNING: "Planning",
  IN_PROGRESS: "In progress",
  ON_HOLD: "On hold",
  REVIEW: "In review",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export const PROJECT_STATUS_TONES: Record<
  ProjectStatus,
  "accent" | "neutral" | "warning" | "success" | "error"
> = {
  PLANNING: "neutral",
  IN_PROGRESS: "accent",
  ON_HOLD: "warning",
  REVIEW: "warning",
  COMPLETED: "success",
  CANCELLED: "error",
};

/** Projects still being worked on. */
export const OPEN_PROJECT_STATUSES: ReadonlyArray<ProjectStatus> = [
  "PLANNING",
  "IN_PROGRESS",
  "ON_HOLD",
  "REVIEW",
];

export const PRIORITY_LABELS: Record<Priority, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  URGENT: "Urgent",
};

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  TODO: "To do",
  IN_PROGRESS: "In progress",
  BLOCKED: "Blocked",
  DONE: "Done",
};

export const TASK_STATUS_TONES: Record<TaskStatus, "accent" | "neutral" | "error" | "success"> = {
  TODO: "neutral",
  IN_PROGRESS: "accent",
  BLOCKED: "error",
  DONE: "success",
};
