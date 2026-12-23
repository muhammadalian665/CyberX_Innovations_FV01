import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import type { RoleKey } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import type { SessionUser } from "@/modules/auth/session";
import { getDealDetail, getPipeline, listDealChoices, listLinkedDeals } from "@/modules/deals/queries";
import {
  addDealNote,
  archiveDeal,
  createDeal,
  loseDeal,
  moveDeal,
  updateDeal,
  winDeal,
} from "@/modules/deals/service";

const people = {} as Record<"sales" | "admin" | "pm" | "dev", SessionUser>;
let clientId: string;
let leadId: string;

async function person(key: keyof typeof people, role: RoleKey) {
  people[key] = await db.user.create({
    data: { email: `${key}@example.com`, name: `${key} person`, passwordHash: "x", role },
    select: { id: true, name: true, email: true, role: true },
  });
}

async function expectAppError(promise: Promise<unknown>, code: AppError["code"]) {
  await expect(promise).rejects.toSatisfy((err) => err instanceof AppError && err.code === code);
}

const rebuild = {
  title: "Website rebuild",
  clientId: "",
  leadId: "",
  ownerId: "",
  estimatedValue: "12,500",
  currency: "USD",
  expectedCloseAt: "2027-02-15",
};

const newDeal = (overrides: Partial<typeof rebuild> = {}) =>
  createDeal(people.sales, { ...rebuild, clientId, ...overrides });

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
  await person("admin", "ADMIN");
  await person("pm", "PROJECT_MANAGER");
  await person("dev", "TEAM_MEMBER");
  clientId = (
    await db.client.create({ data: { companyName: "Harbour Foods", primaryEmail: "ops@hf.example" } })
  ).id;
  leadId = (
    await db.lead.create({
      data: {
        name: "Sana Malik",
        email: "sana@example.com",
        message: "We need an app",
        company: "Kite Labs",
      },
    })
  ).id;
});

afterAll(async () => {
  await cleanUp();
  await db.$disconnect();
});

describe("creating a deal", () => {
  it("stores the estimate exactly, defaults the owner to its creator and records it", async () => {
    const id = await newDeal();
    const detail = await getDealDetail(people.sales, id);
    expect(detail?.deal).toMatchObject({ title: "Website rebuild", stage: "PROSPECT", currency: "USD" });
    expect(detail?.deal.estimatedValue.toString()).toBe("12500");
    expect(detail?.deal.wonValue).toBeNull();
    expect(detail?.deal.ownerId).toBe(people.sales.id);
    expect(detail?.deal.expectedCloseAt?.toISOString()).toBe("2027-02-15T00:00:00.000Z");
    expect(detail?.feed.map((f) => (f.kind === "activity" ? f.type : f.kind))).toEqual(["deal.created"]);
    expect(await db.auditLog.count({ where: { action: "deal.created", entityId: id } })).toBe(1);
  });

  it("can be linked to a lead alone, but needs a client or a lead", async () => {
    const id = await newDeal({ clientId: "", leadId });
    expect((await listLinkedDeals(people.sales, { leadId })).map((d) => d.id)).toEqual([id]);
    await expect(newDeal({ clientId: "", leadId: "" })).rejects.toBeInstanceOf(ZodError);
  });

  it("rejects bad amounts, unknown currencies and archived links", async () => {
    await expect(newDeal({ estimatedValue: "0" })).rejects.toBeInstanceOf(ZodError);
    await expect(newDeal({ estimatedValue: "12.345" })).rejects.toBeInstanceOf(ZodError);
    await expect(newDeal({ estimatedValue: "lots" })).rejects.toBeInstanceOf(ZodError);
    await expect(newDeal({ currency: "XYZ" })).rejects.toBeInstanceOf(ZodError);
    await db.client.update({ where: { id: clientId }, data: { archivedAt: new Date() } });
    await expectAppError(newDeal(), "VALIDATION");
  });

  it("only lets someone who works deals own one", async () => {
    await expectAppError(newDeal({ ownerId: people.dev.id }), "VALIDATION");
    const id = await newDeal({ ownerId: people.admin.id });
    expect((await getDealDetail(people.sales, id))?.deal.ownerId).toBe(people.admin.id);
    const owners = (await listDealChoices(people.sales)).owners.map((o) => o.name).sort();
    expect(owners).toEqual(["admin person", "sales person"]);
  });

  it("is refused to roles without deal access", async () => {
    await expectAppError(createDeal(people.pm, { ...rebuild, clientId }), "FORBIDDEN");
    await expectAppError(createDeal(people.dev, { ...rebuild, clientId }), "FORBIDDEN");
    await expectAppError(getPipeline(people.dev, { mine: false }), "FORBIDDEN");
  });
});

describe("moving and closing deals", () => {
  it("moves between open stages and records each move", async () => {
    const id = await newDeal();
    await moveDeal(people.sales, id, "PROPOSAL");
    await moveDeal(people.sales, id, "PROPOSAL"); // no-op, not recorded twice
    const detail = await getDealDetail(people.sales, id);
    expect(detail?.deal.stage).toBe("PROPOSAL");
    const moves = detail?.feed.filter((f) => f.kind === "activity" && f.type === "deal.stage_changed");
    expect(moves).toHaveLength(1);
  });

  it("refuses closed stages through a move", async () => {
    const id = await newDeal();
    await expect(moveDeal(people.sales, id, "WON" as never)).rejects.toBeInstanceOf(ZodError);
  });

  it("needs the agreed value to win, and keeps it apart from the estimate", async () => {
    const id = await newDeal();
    await expect(winDeal(people.sales, id, "")).rejects.toBeInstanceOf(ZodError);
    await winDeal(people.sales, id, "11000.50");
    const { deal } = (await getDealDetail(people.sales, id))!;
    expect(deal.stage).toBe("WON");
    expect(deal.estimatedValue.toString()).toBe("12500");
    expect(deal.wonValue?.toString()).toBe("11000.5");
    expect(deal.closedAt).toBeInstanceOf(Date);
    await expectAppError(winDeal(people.sales, id, "11000"), "CONFLICT");
  });

  it("records why a deal was lost", async () => {
    const id = await newDeal();
    await loseDeal(people.sales, id, "Went with an in-house team");
    const detail = await getDealDetail(people.sales, id);
    expect(detail?.deal.stage).toBe("LOST");
    expect(detail?.deal.wonValue).toBeNull();
    const lost = detail?.feed.find((f) => f.kind === "activity" && f.type === "deal.lost");
    expect(lost?.kind === "activity" && lost.data).toMatchObject({ reason: "Went with an in-house team" });
  });

  it("clears the agreed value and close date when a won deal is reopened", async () => {
    const id = await newDeal();
    await winDeal(people.sales, id, "9000");
    await moveDeal(people.sales, id, "NEGOTIATION");
    const { deal } = (await getDealDetail(people.sales, id))!;
    expect(deal).toMatchObject({ stage: "NEGOTIATION", wonValue: null, closedAt: null });
  });
});

describe("the pipeline", () => {
  it("totals open estimates and this year's won value per currency, never mixing the two", async () => {
    const a = await newDeal({ estimatedValue: "1000" });
    await newDeal({ estimatedValue: "2500.25" });
    const b = await newDeal({ estimatedValue: "400000", currency: "PKR" });
    await moveDeal(people.sales, b, "NEGOTIATION");
    const won = await newDeal({ estimatedValue: "8000" });
    await winDeal(people.sales, won, "7500");
    const lost = await newDeal({ estimatedValue: "99999" });
    await loseDeal(people.sales, lost, "");

    const pipeline = await getPipeline(people.sales, { mine: false });
    expect(pipeline.openEstimated).toEqual([
      { currency: "PKR", amount: "400000" },
      { currency: "USD", amount: "3500.25" },
    ]);
    expect(pipeline.wonThisYear).toEqual([{ currency: "USD", amount: "7500" }]);
    const prospect = pipeline.stages.find((s) => s.stage === "PROSPECT")!;
    expect(prospect.deals.map((d) => d.id)).toContain(a);
    expect(prospect.totals).toEqual([{ currency: "USD", amount: "3500.25" }]);
    expect(pipeline.stages.find((s) => s.stage === "NEGOTIATION")!.deals.map((d) => d.id)).toEqual([b]);
    expect(pipeline.closed.map((d) => d.stage).sort()).toEqual(["LOST", "WON"]);
  });

  it("filters to my deals and by search, and leaves archived deals out", async () => {
    await newDeal({ title: "Mobile app", ownerId: people.admin.id });
    const mine = await newDeal({ title: "SEO retainer" });
    const archived = await newDeal({ title: "Old idea" });
    await archiveDeal(people.admin, archived);

    const all = await getPipeline(people.sales, { mine: false });
    expect(all.stages[0].deals.map((d) => d.title).sort()).toEqual(["Mobile app", "SEO retainer"]);
    const own = await getPipeline(people.sales, { mine: true });
    expect(own.stages[0].deals.map((d) => d.id)).toEqual([mine]);
    const found = await getPipeline(people.sales, { mine: false, q: "harbour" });
    expect(found.stages[0].deals).toHaveLength(2);
    expect(await getDealDetail(people.sales, archived)).toBeNull();
    await expectAppError(moveDeal(people.sales, archived, "PROPOSAL"), "NOT_FOUND");
  });
});

describe("editing", () => {
  it("updates the details and accepts notes", async () => {
    const id = await newDeal();
    await updateDeal(people.sales, id, {
      ...rebuild,
      clientId,
      title: "Website and CMS",
      estimatedValue: "15000",
    });
    await addDealNote(people.sales, id, "Call booked for Monday");
    const detail = await getDealDetail(people.sales, id);
    expect(detail?.deal.title).toBe("Website and CMS");
    expect(detail?.deal.estimatedValue.toString()).toBe("15000");
    expect(detail?.feed.some((f) => f.kind === "note" && f.body === "Call booked for Monday")).toBe(true);
  });
});
