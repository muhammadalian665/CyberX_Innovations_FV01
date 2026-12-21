import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { RoleKey } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import type { SessionUser } from "@/modules/auth/session";
import { parseLeadFilters } from "@/modules/leads/filters";
import { addLeadNote, archiveLead, assignLead, changeLeadStatus } from "@/modules/leads/manage";
import { getLeadDetail, getLeadOverview, listAssignableUsers, listLeads } from "@/modules/leads/queries";

const users: Record<"admin" | "sales" | "pm" | "member", SessionUser> = {} as never;
let leadId: string;

async function makeUser(key: keyof typeof users, role: RoleKey, isActive = true) {
  const u = await db.user.create({
    data: { email: `${key}@example.com`, name: `${key} user`, passwordHash: "x", role, isActive },
    select: { id: true, name: true, email: true, role: true },
  });
  users[key] = u;
  return u;
}

async function makeLead(
  data: Partial<{
    name: string;
    email: string;
    company: string;
    domain: "DEVELOPMENT" | "GROWTH_SALES" | "MARKETING" | null;
  }> = {},
) {
  const lead = await db.lead.create({
    data: {
      name: data.name ?? "Asha Khan",
      email: data.email ?? "asha@example.com",
      company: data.company ?? "Northwind Traders",
      domain: data.domain === undefined ? "DEVELOPMENT" : data.domain,
      message: "We need a customer portal for our distributors.",
      source: "WEBSITE",
    },
    select: { id: true },
  });
  return lead.id;
}

async function expectAppError(promise: Promise<unknown>, code: AppError["code"]) {
  await expect(promise).rejects.toSatisfy((err) => err instanceof AppError && err.code === code);
}

beforeEach(async () => {
  await db.note.deleteMany();
  await db.activity.deleteMany();
  await db.lead.deleteMany();
  await db.session.deleteMany();
  await db.auditLog.deleteMany();
  await db.user.deleteMany();
  await makeUser("admin", "SUPER_ADMIN");
  await makeUser("sales", "SALES_MANAGER");
  await makeUser("pm", "PROJECT_MANAGER");
  await makeUser("member", "TEAM_MEMBER");
  leadId = await makeLead();
});

afterAll(async () => {
  await db.note.deleteMany();
  await db.$disconnect();
});

describe("changing a lead's status", () => {
  it("records who moved it from which status to which, in the history and the audit log", async () => {
    await changeLeadStatus(users.sales, leadId, "CONTACTED", { ip: "203.0.113.5" });

    expect((await db.lead.findUniqueOrThrow({ where: { id: leadId } })).status).toBe("CONTACTED");
    const activity = await db.activity.findFirstOrThrow({
      where: { subjectId: leadId, type: "lead.status_changed" },
    });
    expect(activity).toMatchObject({ actorId: users.sales.id, data: { from: "NEW", to: "CONTACTED" } });
    const entry = await db.auditLog.findFirstOrThrow({ where: { action: "lead.status_changed" } });
    expect(entry).toMatchObject({ actorId: users.sales.id, entityId: leadId, ip: "203.0.113.5" });
  });

  it("does nothing when the status is already the chosen one", async () => {
    await changeLeadStatus(users.sales, leadId, "NEW");
    expect(await db.activity.count({ where: { subjectId: leadId } })).toBe(0);
  });

  it("is refused for roles without lead access", async () => {
    await expectAppError(changeLeadStatus(users.member, leadId, "WON"), "FORBIDDEN");
    await expectAppError(changeLeadStatus(users.pm, leadId, "WON"), "FORBIDDEN");
    expect((await db.lead.findUniqueOrThrow({ where: { id: leadId } })).status).toBe("NEW");
  });
});

describe("assigning a lead", () => {
  it("assigns and unassigns, keeping the assignee's name in the history", async () => {
    await assignLead(users.admin, leadId, users.sales.id);
    expect((await db.lead.findUniqueOrThrow({ where: { id: leadId } })).assigneeId).toBe(users.sales.id);

    await assignLead(users.admin, leadId, null);
    expect((await db.lead.findUniqueOrThrow({ where: { id: leadId } })).assigneeId).toBeNull();

    const history = await db.activity.findMany({
      where: { subjectId: leadId, type: "lead.assigned" },
      orderBy: { createdAt: "asc" },
    });
    expect(history.map((a) => a.data)).toEqual([
      { to: users.sales.id, toName: "sales user" },
      { to: null, toName: null },
    ]);
  });

  it("only accepts active team members who work on leads", async () => {
    await expectAppError(assignLead(users.admin, leadId, users.member.id), "VALIDATION");
    await db.user.update({ where: { id: users.sales.id }, data: { isActive: false } });
    await expectAppError(assignLead(users.admin, leadId, users.sales.id), "VALIDATION");
    await expectAppError(assignLead(users.admin, leadId, "no-such-user"), "VALIDATION");
  });

  it("offers only active lead roles as assignees, and only to roles that may assign", async () => {
    const options = await listAssignableUsers(users.admin);
    expect(options.map((o) => o.name).sort()).toEqual(["admin user", "sales user"]);
    await expectAppError(listAssignableUsers(users.pm), "FORBIDDEN");
  });
});

describe("notes", () => {
  it("stores a trimmed note against its author", async () => {
    await addLeadNote(users.sales, leadId, "  Called back, sending a proposal on Friday.  ");
    const note = await db.note.findFirstOrThrow({ where: { subjectId: leadId } });
    expect(note).toMatchObject({
      authorId: users.sales.id,
      body: "Called back, sending a proposal on Friday.",
    });
  });

  it("rejects empty and oversized notes", async () => {
    await expectAppError(addLeadNote(users.sales, leadId, "   "), "VALIDATION");
    await expectAppError(addLeadNote(users.sales, leadId, "x".repeat(5001)), "VALIDATION");
  });
});

describe("archiving", () => {
  it("hides the lead from lists, details and further changes, but keeps the record", async () => {
    await archiveLead(users.admin, leadId);

    expect((await listLeads(users.admin, parseLeadFilters({}))).total).toBe(0);
    expect(await getLeadDetail(users.admin, leadId)).toBeNull();
    await expectAppError(changeLeadStatus(users.admin, leadId, "WON"), "NOT_FOUND");
    await expectAppError(archiveLead(users.admin, leadId), "NOT_FOUND");
    expect(await db.lead.count({ where: { id: leadId } })).toBe(1);
  });
});

describe("the lead list", () => {
  it("filters by status, service and search text", async () => {
    await makeLead({
      name: "Bilal Ahmed",
      email: "bilal@shop.example",
      company: "Corner Shop",
      domain: "MARKETING",
    });
    await makeLead({ name: "Chen Wu", email: "chen@example.com", company: "Wu Logistics", domain: null });
    await changeLeadStatus(users.admin, leadId, "QUALIFIED");

    const names = async (params: Record<string, string>) =>
      (await listLeads(users.sales, parseLeadFilters(params))).rows.map((r) => r.name).sort();

    expect(await names({})).toEqual(["Asha Khan", "Bilal Ahmed", "Chen Wu"]);
    expect(await names({ status: "QUALIFIED" })).toEqual(["Asha Khan"]);
    expect(await names({ service: "MARKETING" })).toEqual(["Bilal Ahmed"]);
    expect(await names({ service: "NONE" })).toEqual(["Chen Wu"]);
    expect(await names({ q: "LOGISTICS" })).toEqual(["Chen Wu"]);
    expect(await names({ q: "shop.example" })).toEqual(["Bilal Ahmed"]);
    expect(await names({ status: "not-a-status" })).toEqual(["Asha Khan", "Bilal Ahmed", "Chen Wu"]);
  });

  it("pages through results 25 at a time", async () => {
    await db.lead.createMany({
      data: Array.from({ length: 29 }, (_, i) => ({
        name: `Bulk ${String(i).padStart(2, "0")}`,
        email: `bulk${i}@example.com`,
        message: "Bulk enquiry used to test paging.",
      })),
    });
    const first = await listLeads(users.sales, parseLeadFilters({}));
    const second = await listLeads(users.sales, parseLeadFilters({ page: "2" }));
    expect([first.total, first.pageCount, first.rows.length, second.rows.length]).toEqual([30, 2, 25, 5]);
  });

  it("is refused for roles without lead access", async () => {
    await expectAppError(listLeads(users.member, parseLeadFilters({})), "FORBIDDEN");
    await expectAppError(getLeadOverview(users.pm), "FORBIDDEN");
  });
});

describe("the lead detail and dashboard", () => {
  it("merges notes and history, newest first", async () => {
    await changeLeadStatus(users.sales, leadId, "CONTACTED");
    await new Promise((r) => setTimeout(r, 20));
    await addLeadNote(users.sales, leadId, "Left a voicemail.");

    const detail = await getLeadDetail(users.sales, leadId);
    expect(detail?.feed.map((f) => (f.kind === "note" ? `note:${f.body}` : f.type))).toEqual([
      "note:Left a voicemail.",
      "lead.status_changed",
    ]);
  });

  it("counts active leads by status", async () => {
    await makeLead({ email: "second@example.com" });
    await changeLeadStatus(users.sales, leadId, "WON");
    const overview = await getLeadOverview(users.sales);
    expect(overview.byStatus).toMatchObject({ NEW: 1, WON: 1, LOST: 0 });
    expect(overview.lastSevenDays).toBe(2);
  });
});
