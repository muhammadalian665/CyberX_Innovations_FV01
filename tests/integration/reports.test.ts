import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { RoleKey } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import type { SessionUser } from "@/modules/auth/session";
import { createDeal, loseDeal, winDeal } from "@/modules/deals/service";
import { buildExport, canExport } from "@/modules/reports/exports";
import { periodRange } from "@/modules/reports/period";
import { getDealReport, getLeadReport, getProjectReport } from "@/modules/reports/queries";

const people = {} as Record<"sales" | "pm" | "dev", SessionUser>;
let clientId: string;
const now = new Date();
const all = periodRange("all", now);
const recent = periodRange("30d", now);

async function person(key: keyof typeof people, role: RoleKey) {
  people[key] = await db.user.create({
    data: { email: `${key}@example.com`, name: `${key} person`, passwordHash: "x", role },
    select: { id: true, name: true, email: true, role: true },
  });
}

async function expectAppError(promise: Promise<unknown>, code: AppError["code"]) {
  await expect(promise).rejects.toSatisfy((err) => err instanceof AppError && err.code === code);
}

const deal = (estimatedValue: string, currency = "USD") =>
  createDeal(people.sales, {
    title: `Deal ${estimatedValue}`,
    clientId,
    leadId: "",
    ownerId: "",
    estimatedValue,
    currency,
    expectedCloseAt: "",
  });

const cleanUp = async () => {
  await db.note.deleteMany();
  await db.activity.deleteMany();
  await db.deal.deleteMany();
  await db.project.deleteMany();
  await db.lead.deleteMany();
  await db.client.deleteMany();
};

beforeEach(async () => {
  await cleanUp();
  await db.userToken.deleteMany();
  await db.session.deleteMany();
  await db.auditLog.deleteMany();
  await db.user.deleteMany();
  await person("sales", "SALES_MANAGER");
  await person("pm", "PROJECT_MANAGER");
  await person("dev", "TEAM_MEMBER");
  clientId = (
    await db.client.create({ data: { companyName: "Harbour Foods", primaryEmail: "ops@hf.example" } })
  ).id;
});

afterAll(async () => {
  await cleanUp();
  await db.$disconnect();
});

describe("lead report", () => {
  it("counts enquiries in the period by source, practice and status, without archived ones", async () => {
    const old = new Date(now.getTime() - 200 * 86_400_000);
    await db.lead.createMany({
      data: [
        { name: "A", email: "a@example.com", message: "m", source: "WEBSITE", domain: "DEVELOPMENT" },
        {
          name: "B",
          email: "b@example.com",
          message: "m",
          source: "WEBSITE",
          status: "WON",
          convertedClientId: clientId,
        },
        { name: "C", email: "c@example.com", message: "m", source: "REFERRAL" },
        { name: "D", email: "d@example.com", message: "m", archivedAt: now },
        { name: "E", email: "e@example.com", message: "m", createdAt: old },
      ],
    });
    const report = await getLeadReport(people.sales, recent);
    expect(report.total).toBe(3);
    expect(report.converted).toBe(1);
    expect(report.bySource).toEqual([
      { key: "WEBSITE", count: 2 },
      { key: "REFERRAL", count: 1 },
    ]);
    expect(report.byDomain).toContainEqual({ key: "NONE", count: 2 });
    expect((await getLeadReport(people.sales, all)).total).toBe(4);
    await expectAppError(getLeadReport(people.pm, all), "FORBIDDEN");
  });
});

describe("deal report", () => {
  it("counts only agreed value as won, per currency, and keeps estimates in the pipeline", async () => {
    const a = await deal("10000");
    const b = await deal("500000", "PKR");
    const c = await deal("7000");
    await deal("3000");
    await winDeal(people.sales, a, "9500");
    await winDeal(people.sales, b, "450000");
    await loseDeal(people.sales, c, "Budget");

    const report = await getDealReport(people.sales, recent);
    expect(report.wonCount).toBe(2);
    expect(report.lostCount).toBe(1);
    expect(report.winRate).toBeCloseTo(2 / 3);
    expect(report.wonValue).toEqual([
      { currency: "PKR", amount: "450000" },
      { currency: "USD", amount: "9500" },
    ]);
    expect(report.averageDaysToWin).toBe(0);
    expect(report.byOwner).toEqual([{ name: "sales person", count: 2, totals: expect.any(Array) }]);
    expect(report.pipeline.find((p) => p.stage === "PROSPECT")).toEqual({
      stage: "PROSPECT",
      count: 1,
      estimated: [{ currency: "USD", amount: "3000" }],
    });
    await expectAppError(getDealReport(people.pm, all), "FORBIDDEN");
  });
});

describe("project report", () => {
  it("counts active and overdue work and tasks done in the period", async () => {
    const yesterday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1));
    await db.project.create({
      data: {
        clientId,
        name: "Late one",
        domain: "DEVELOPMENT",
        status: "IN_PROGRESS",
        dueDate: yesterday,
        tasks: {
          create: [
            { title: "Done", status: "DONE", completedAt: now, assigneeId: people.dev.id },
            { title: "Late", status: "TODO", dueDate: yesterday },
          ],
        },
      },
    });
    await db.project.create({
      data: { clientId, name: "Shipped", domain: "MARKETING", status: "COMPLETED", dueDate: yesterday },
    });

    const report = await getProjectReport(people.pm, recent, now);
    expect(report).toMatchObject({ active: 1, overdueProjects: 1, overdueTasks: 1, completedTasks: 1 });
    expect(report.byPerson).toEqual([{ name: "dev person", count: 1 }]);
    await expectAppError(getProjectReport(people.dev, recent, now), "FORBIDDEN");
  });
});

describe("exports", () => {
  it("writes a lead CSV that neutralises formulas and records the download", async () => {
    await db.lead.create({
      data: { name: "=cmd|' /C calc'!A0", email: "x@example.com", message: "m", company: "Kite, Labs" },
    });
    const { filename, csv } = await buildExport(people.sales, "leads", "30d", recent, { ip: "203.0.113.5" });
    expect(filename).toMatch(/^cyberx-leads-30d-\d{4}-\d{2}-\d{2}\.csv$/);
    const [header, row] = csv.replace("\uFEFF", "").split("\r\n");
    expect(header.startsWith("Received,Name,Email")).toBe(true);
    expect(row).toContain(`,'=cmd|' /C calc'!A0,`);
    expect(row).toContain('"Kite, Labs"');
    expect(await db.auditLog.count({ where: { action: "report.exported", entityId: "leads" } })).toBe(1);
  });

  it("puts estimated and agreed values in separate deal columns", async () => {
    const id = await deal("12000");
    await winDeal(people.sales, id, "11000");
    const { csv } = await buildExport(people.sales, "deals", "all", all);
    const [header, row] = csv.replace("\uFEFF", "").split("\r\n");
    expect(header).toContain("Estimated value,Agreed value");
    expect(row).toContain(",USD,12000,11000,");
  });

  it("is refused without the export permission", async () => {
    expect(canExport(people.pm, "projects")).toBe(false);
    expect(canExport(people.sales, "deals")).toBe(true);
    await expectAppError(buildExport(people.pm, "projects", "all", all), "FORBIDDEN");
    await expectAppError(buildExport(people.dev, "leads", "all", all), "FORBIDDEN");
  });
});
