import { describe, expect, it } from "vitest";
import { PERMISSIONS, ROLES, can, canManageRole, isScopedToSelf } from "./rbac";

describe("rbac", () => {
  it("gives SUPER_ADMIN every permission", () => {
    for (const p of PERMISSIONS) expect(can("SUPER_ADMIN", p)).toBe(true);
  });

  it("keeps settings.manage away from ADMIN", () => {
    expect(can("ADMIN", "settings.manage")).toBe(false);
    expect(can("ADMIN", "user.manage")).toBe(true);
  });

  it("limits TEAM_MEMBER to tasks and projects", () => {
    expect(can("TEAM_MEMBER", "task.update")).toBe(true);
    expect(can("TEAM_MEMBER", "lead.view")).toBe(false);
    expect(can("TEAM_MEMBER", "deal.view")).toBe(false);
    expect(can("TEAM_MEMBER", "user.manage")).toBe(false);
    expect(isScopedToSelf("TEAM_MEMBER")).toBe(true);
  });

  it("separates sales from project duties", () => {
    expect(can("SALES_MANAGER", "lead.convert")).toBe(true);
    expect(can("SALES_MANAGER", "project.create")).toBe(false);
    expect(can("PROJECT_MANAGER", "project.create")).toBe(true);
    expect(can("PROJECT_MANAGER", "lead.view")).toBe(false);
  });

  it("gives no one but admins user or audit access", () => {
    for (const r of ROLES) {
      const admin = r === "SUPER_ADMIN" || r === "ADMIN";
      expect(can(r, "user.manage")).toBe(admin);
      expect(can(r, "audit.view")).toBe(admin);
    }
  });

  it("blocks escalation to SUPER_ADMIN", () => {
    expect(canManageRole("ADMIN", "SUPER_ADMIN")).toBe(false);
    expect(canManageRole("ADMIN", "SALES_MANAGER")).toBe(true);
    expect(canManageRole("SUPER_ADMIN", "SUPER_ADMIN")).toBe(true);
    expect(canManageRole("SALES_MANAGER", "TEAM_MEMBER")).toBe(false);
  });
});
