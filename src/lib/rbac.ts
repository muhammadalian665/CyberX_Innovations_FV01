/**
 * Role-based access control. Every permission is defined in this file.
 * Server code must call `can` or `assertCan` before each protected read or write.
 * Hiding a button in the UI is never treated as protection.
 */
export const ROLES = ["SUPER_ADMIN", "ADMIN", "SALES_MANAGER", "PROJECT_MANAGER", "TEAM_MEMBER"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: "Super admin",
  ADMIN: "Admin",
  SALES_MANAGER: "Sales manager",
  PROJECT_MANAGER: "Project manager",
  TEAM_MEMBER: "Team member",
};

/** What each role is for, shown when choosing one. Keep in step with the matrix below. */
export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  SUPER_ADMIN: "Everything, including settings and other super admins",
  ADMIN: "Everything except settings",
  SALES_MANAGER: "Leads, clients, deals and reports",
  PROJECT_MANAGER: "Clients, projects and tasks",
  TEAM_MEMBER: "The projects and tasks they're assigned",
};

export const PERMISSIONS = [
  "dashboard.view",
  "lead.view",
  "lead.create",
  "lead.update",
  "lead.assign",
  "lead.archive",
  "lead.convert",
  "client.view",
  "client.create",
  "client.update",
  "client.archive",
  "project.view",
  "project.create",
  "project.update",
  "project.archive",
  "task.view",
  "task.create",
  "task.update",
  "task.delete",
  "deal.view",
  "deal.create",
  "deal.update",
  "deal.archive",
  "content.manage",
  "user.manage",
  "audit.view",
  "report.view",
  "report.export",
  "settings.manage",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const ALL = new Set<Permission>(PERMISSIONS);

const MATRIX: Record<Role, ReadonlySet<Permission>> = {
  SUPER_ADMIN: ALL,
  ADMIN: new Set(PERMISSIONS.filter((p) => p !== "settings.manage")),
  SALES_MANAGER: new Set<Permission>([
    "dashboard.view",
    "lead.view",
    "lead.create",
    "lead.update",
    "lead.assign",
    "lead.archive",
    "lead.convert",
    "client.view",
    "client.create",
    "client.update",
    "deal.view",
    "deal.create",
    "deal.update",
    "deal.archive",
    "project.view",
    "report.view",
    "report.export",
  ]),
  PROJECT_MANAGER: new Set<Permission>([
    "dashboard.view",
    "client.view",
    "project.view",
    "project.create",
    "project.update",
    "project.archive",
    "task.view",
    "task.create",
    "task.update",
    "task.delete",
    "report.view",
  ]),
  // Team members see only work assigned to them. Services enforce that row-level rule.
  TEAM_MEMBER: new Set<Permission>(["dashboard.view", "project.view", "task.view", "task.update"]),
};

export function can(role: Role, permission: Permission): boolean {
  return MATRIX[role]?.has(permission) ?? false;
}

/** Roles that see only their own assigned records, not every record. */
export function isScopedToSelf(role: Role): boolean {
  return role === "TEAM_MEMBER";
}

/** Only a SUPER_ADMIN may create or modify another SUPER_ADMIN, which blocks privilege escalation. */
export function canManageRole(actor: Role, target: Role): boolean {
  if (!can(actor, "user.manage")) return false;
  if (target === "SUPER_ADMIN") return actor === "SUPER_ADMIN";
  return true;
}
