import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import type { RoleKey } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import type { SessionUser } from "@/modules/auth/session";
import { parseClientFilters } from "@/modules/clients/filters";
import { getClientDetail, listClients } from "@/modules/clients/queries";
import {
  addClientNote,
  addContact,
  archiveClient,
  convertLeadToClient,
  createClient,
  removeContact,
  setPrimaryContact,
  updateClient,
} from "@/modules/clients/service";

const people = {} as Record<"admin" | "sales" | "pm" | "member", SessionUser>;

async function person(key: keyof typeof people, role: RoleKey) {
  people[key] = await db.user.create({
    data: { email: `${key}@example.com`, name: `${key} person`, passwordHash: "x", role },
    select: { id: true, name: true, email: true, role: true },
  });
}

async function expectAppError(promise: Promise<unknown>, code: AppError["code"]) {
  await expect(promise).rejects.toSatisfy((err) => err instanceof AppError && err.code === code);
}

const harbour = {
  companyName: "Harbour Foods",
  primaryEmail: "Ops@HarbourFoods.example ",
  phone: "",
  website: "harbourfoods.example",
};

async function makeLead(email = "zara@harbourfoods.example") {
  const lead = await db.lead.create({
    data: {
      name: "Zara Ali",
      email,
      phone: "+92 300 1234567",
      company: "Harbour Foods",
      message: "Online ordering, please.",
    },
    select: { id: true },
  });
  return lead.id;
}

beforeEach(async () => {
  await db.note.deleteMany();
  await db.activity.deleteMany();
  await db.deal.deleteMany(); // deals and projects block deleting their clients
  await db.project.deleteMany();
  await db.lead.deleteMany();
  await db.client.deleteMany();
  await db.userToken.deleteMany();
  await db.session.deleteMany();
  await db.auditLog.deleteMany();
  await db.user.deleteMany();
  await person("admin", "ADMIN");
  await person("sales", "SALES_MANAGER");
  await person("pm", "PROJECT_MANAGER");
  await person("member", "TEAM_MEMBER");
});

afterAll(async () => {
  await db.note.deleteMany();
  await db.lead.deleteMany();
  await db.client.deleteMany();
  await db.$disconnect();
});

describe("adding a client", () => {
  it("stores the client with a normalised website and its main contact as primary", async () => {
    const id = await createClient(people.sales, {
      client: harbour,
      contact: { name: "Omar Shah", title: "Operations lead", email: "", phone: "" },
    });

    const detail = await getClientDetail(people.sales, id);
    expect(detail?.client).toMatchObject({
      companyName: "Harbour Foods",
      primaryEmail: "ops@harbourfoods.example",
      phone: null,
      website: "https://harbourfoods.example",
      status: "ACTIVE",
    });
    expect(detail?.client.contacts).toEqual([
      expect.objectContaining({ name: "Omar Shah", title: "Operations lead", email: null, isPrimary: true }),
    ]);
    expect(detail?.feed.map((f) => (f.kind === "activity" ? f.type : "note"))).toEqual(["client.created"]);
  });

  it("names the part an error belongs to", async () => {
    const attempt = createClient(people.sales, {
      client: { ...harbour, website: "not a site" },
      contact: { name: "Omar Shah", title: "", email: "not-an-email", phone: "" },
    });
    await expect(attempt).rejects.toBeInstanceOf(ZodError);
    const paths = ((await attempt.catch((e) => e)) as ZodError).issues.map((i) => i.path.join("."));
    expect(paths.sort()).toEqual(["client.website", "contact.email"]);
  });

  it("refuses a second active client with the same email, but not after the first is archived", async () => {
    const first = await createClient(people.admin, { client: harbour });
    await expectAppError(
      createClient(people.admin, { client: { ...harbour, companyName: "Harbour 2" } }),
      "CONFLICT",
    );
    await archiveClient(people.admin, first);
    await expect(createClient(people.admin, { client: harbour })).resolves.toEqual(expect.any(String));
  });

  it("respects each role's permissions", async () => {
    await expectAppError(createClient(people.pm, { client: harbour }), "FORBIDDEN");
    const id = await createClient(people.sales, { client: harbour });
    expect((await listClients(people.pm, parseClientFilters({}))).total).toBe(1);
    await expectAppError(updateClient(people.pm, id, harbour), "FORBIDDEN");
    await expectAppError(archiveClient(people.sales, id), "FORBIDDEN");
    await expectAppError(listClients(people.member, parseClientFilters({})), "FORBIDDEN");
  });
});

describe("editing a client", () => {
  it("records which details changed, and does nothing when nothing did", async () => {
    const id = await createClient(people.sales, { client: harbour });
    await updateClient(people.sales, id, harbour);
    await updateClient(people.sales, id, { ...harbour, phone: "021 555 0100", website: "" });

    const changes = await db.activity.findMany({ where: { subjectId: id, type: "client.updated" } });
    expect(changes.map((c) => c.data)).toEqual([{ fields: ["phone", "website"] }]);
    const client = await db.client.findUniqueOrThrow({ where: { id } });
    expect(client).toMatchObject({ phone: "021 555 0100", website: null });
  });

  it("archives into history: gone from lists and closed to changes", async () => {
    const id = await createClient(people.admin, { client: harbour });
    await archiveClient(people.admin, id);
    expect((await listClients(people.admin, parseClientFilters({}))).total).toBe(0);
    expect(await getClientDetail(people.admin, id)).toBeNull();
    await expectAppError(updateClient(people.admin, id, harbour), "NOT_FOUND");
    await expectAppError(addClientNote(people.admin, id, "Too late"), "NOT_FOUND");
  });
});

describe("contacts", () => {
  it("keep exactly one primary contact", async () => {
    const id = await createClient(people.sales, { client: harbour });
    const first = await addContact(people.sales, id, { name: "Omar Shah", title: "", email: "", phone: "" });
    const second = await addContact(people.sales, id, {
      name: "Lina Noor",
      title: "",
      email: "lina@hf.example",
      phone: "",
    });
    const primaries = async () =>
      (await db.contact.findMany({ where: { clientId: id, isPrimary: true } })).map((c) => c.name);

    expect(await primaries()).toEqual(["Omar Shah"]);
    await setPrimaryContact(people.sales, second);
    expect(await primaries()).toEqual(["Lina Noor"]);
    await removeContact(people.sales, second);
    expect(await primaries()).toEqual(["Omar Shah"]);
    expect(await db.contact.count({ where: { id: first } })).toBe(1);
  });
});

describe("the client list", () => {
  it("searches by company, email and contact name, and filters by status", async () => {
    await createClient(people.admin, {
      client: harbour,
      contact: { name: "Omar Shah", title: "", email: "", phone: "" },
    });
    const other = await createClient(people.admin, {
      client: { companyName: "Corner Shop", primaryEmail: "hi@corner.example", phone: "", website: "" },
    });
    await db.client.update({ where: { id: other }, data: { status: "INACTIVE" } });

    const names = async (params: Record<string, string>) =>
      (await listClients(people.admin, parseClientFilters(params))).rows.map((r) => r.companyName);
    expect(await names({})).toEqual(["Corner Shop", "Harbour Foods"]);
    expect(await names({ q: "omar" })).toEqual(["Harbour Foods"]);
    expect(await names({ q: "corner.example" })).toEqual(["Corner Shop"]);
    expect(await names({ status: "INACTIVE" })).toEqual(["Corner Shop"]);
  });
});

describe("converting a lead", () => {
  it("creates the client and its contact, marks the lead won and records it on both", async () => {
    const leadId = await makeLead();
    const { clientId } = await convertLeadToClient(people.sales, leadId, {
      mode: "new",
      companyName: "Harbour Foods",
    });

    const lead = await db.lead.findUniqueOrThrow({ where: { id: leadId } });
    expect(lead).toMatchObject({ convertedClientId: clientId, status: "WON" });
    const detail = await getClientDetail(people.sales, clientId);
    expect(detail?.client).toMatchObject({
      companyName: "Harbour Foods",
      primaryEmail: "zara@harbourfoods.example",
    });
    expect(detail?.client.contacts).toEqual([
      expect.objectContaining({ name: "Zara Ali", phone: "+92 300 1234567", isPrimary: true }),
    ]);
    expect(detail?.client.convertedLeads.map((l) => l.id)).toEqual([leadId]);

    const onLead = await db.activity.findMany({
      where: { subjectId: leadId },
      orderBy: { createdAt: "asc" },
    });
    expect(onLead.map((a) => a.type).sort()).toEqual(["lead.converted", "lead.status_changed"]);
    expect(await db.auditLog.count({ where: { action: "lead.converted", entityId: leadId } })).toBe(1);
  });

  it("happens once per lead", async () => {
    const leadId = await makeLead();
    await convertLeadToClient(people.sales, leadId, { mode: "new", companyName: "Harbour Foods" });
    await expectAppError(
      convertLeadToClient(people.sales, leadId, { mode: "new", companyName: "Again" }),
      "CONFLICT",
    );
  });

  it("points to the existing client instead of creating a duplicate", async () => {
    await createClient(people.admin, { client: { ...harbour, primaryEmail: "zara@harbourfoods.example" } });
    const leadId = await makeLead();
    await expectAppError(
      convertLeadToClient(people.sales, leadId, { mode: "new", companyName: "Harbour Foods" }),
      "CONFLICT",
    );
  });

  it("adds several leads to one client, adding each person as a contact only once", async () => {
    const clientId = await createClient(people.admin, { client: harbour });
    const first = await makeLead("zara@harbourfoods.example");
    const repeat = await makeLead("zara@harbourfoods.example");

    await convertLeadToClient(people.sales, first, { mode: "existing", clientId });
    await convertLeadToClient(people.sales, repeat, { mode: "existing", clientId });

    const detail = await getClientDetail(people.sales, clientId);
    expect(detail?.client.convertedLeads).toHaveLength(2);
    expect(detail?.client.contacts.map((c) => c.name)).toEqual(["Zara Ali"]);
  });

  it("is refused for roles that can't convert leads, and for archived leads", async () => {
    const leadId = await makeLead();
    await expectAppError(
      convertLeadToClient(people.pm, leadId, { mode: "new", companyName: "Harbour" }),
      "FORBIDDEN",
    );
    await db.lead.update({ where: { id: leadId }, data: { archivedAt: new Date() } });
    await expectAppError(
      convertLeadToClient(people.sales, leadId, { mode: "new", companyName: "Harbour" }),
      "NOT_FOUND",
    );
  });
});

describe("client notes", () => {
  it("appear in the client's feed", async () => {
    const id = await createClient(people.sales, { client: harbour });
    await addClientNote(people.sales, id, "  Kick-off call booked for Monday.  ");
    const detail = await getClientDetail(people.sales, id);
    expect(detail?.feed[0]).toMatchObject({
      kind: "note",
      body: "Kick-off call booked for Monday.",
      author: "sales person",
    });
  });
});
