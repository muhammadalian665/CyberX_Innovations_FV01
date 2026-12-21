import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { hitRateLimit } from "@/lib/rate-limit";
import { contactSchema } from "@/modules/leads/contact-schema";
import { createWebsiteLead } from "@/modules/leads/service";

const input = () =>
  contactSchema.parse({
    name: "Integration Test",
    email: `test+${Date.now()}@example.com`,
    company: "Test Co",
    phone: "",
    domain: "MARKETING",
    budget: "$2,000 – $5,000",
    message: "We need help launching paid campaigns for a new product line.",
    consent: true,
    website: "",
    startedAt: Date.now() - 10_000,
  });

beforeEach(async () => {
  await db.activity.deleteMany();
  await db.lead.deleteMany();
  await db.rateLimitHit.deleteMany();
});

afterAll(async () => {
  await db.$disconnect();
});

describe("website enquiry → lead", () => {
  it("stores a NEW website lead with an activity record", async () => {
    const data = input();
    const { id, duplicate } = await createWebsiteLead(data);
    expect(duplicate).toBe(false);

    const lead = await db.lead.findUniqueOrThrow({ where: { id } });
    expect(lead).toMatchObject({
      name: "Integration Test",
      email: data.email,
      company: "Test Co",
      phone: null,
      domain: "MARKETING",
      budgetRange: "$2,000 – $5,000",
      source: "WEBSITE",
      status: "NEW",
    });

    const activities = await db.activity.findMany({ where: { subjectType: "LEAD", subjectId: id } });
    expect(activities).toHaveLength(1);
    expect(activities[0]!.type).toBe("lead.created");
  });

  it("stores 'Not sure yet' as no domain", async () => {
    const { id } = await createWebsiteLead({ ...input(), domain: "NOT_SURE" });
    expect((await db.lead.findUniqueOrThrow({ where: { id } })).domain).toBeNull();
  });

  it("treats an identical resubmission as a duplicate, not a second lead", async () => {
    const data = input();
    const first = await createWebsiteLead(data);
    const second = await createWebsiteLead(data);
    expect(second).toEqual({ id: first.id, duplicate: true });
    expect(await db.lead.count({ where: { email: data.email } })).toBe(1);
  });
});

describe("rate limiting", () => {
  it("allows up to the limit in a window, then blocks", async () => {
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await hitRateLimit("test:key", 3, 60_000));
    expect(results.map((r) => r.allowed)).toEqual([true, true, true, false]);
  });

  it("counts concurrent first hits correctly", async () => {
    const results = await Promise.all(Array.from({ length: 6 }, () => hitRateLimit("test:race", 10, 60_000)));
    expect(results.every((r) => r.allowed)).toBe(true);
    const row = await db.rateLimitHit.findFirstOrThrow({ where: { key: "test:race" } });
    expect(row.count).toBe(6);
  });
});
