import { expect, test } from "@playwright/test";
import { dbQuery, HAS_ADMIN, openPage, signInAsAdmin } from "./helpers";

const uniqueTag = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

test.describe("CRM clients", () => {
  test.skip(!HAS_ADMIN, "Needs SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD, seeded with npm run db:seed");
  // Whole CRM journeys: each step keeps its own timeout, the journey gets a minute.
  test.setTimeout(60_000);

  test("convert a lead into a client, then work with its contacts, details and notes", async ({ page }) => {
    const tag = uniqueTag();
    const lead = {
      id: `e2e${tag}`,
      name: `Zara Test ${tag}`,
      email: `zara.${tag}@example.com`,
      company: `Harbour Foods ${tag}`,
    };
    await dbQuery(
      `INSERT INTO leads (id, name, email, company, domain, message, source, status, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, 'DEVELOPMENT', 'We want online ordering.', 'WEBSITE', 'QUALIFIED', NOW(3), NOW(3))`,
      [lead.id, lead.name, lead.email, lead.company],
    );
    await signInAsAdmin(page);

    // Convert from the lead page into a new client.
    await openPage(page, `/admin/leads/${lead.id}`);
    await page.getByRole("link", { name: "Convert to client" }).click();
    const form = page.getByRole("form", { name: "Convert lead" });
    await expect(form.getByRole("textbox", { name: /^Company name/ })).toHaveValue(lead.company);
    await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
    await form.getByRole("button", { name: "Convert to client" }).click();

    await expect(page).toHaveURL(/\/admin\/clients\/[\w-]+$/, { timeout: 15_000 });
    await expect(page.getByRole("heading", { level: 1, name: lead.company })).toBeVisible();
    const clientId = new URL(page.url()).pathname.split("/").pop()!;
    await expect(page.getByText(lead.name, { exact: true }).filter({ visible: true })).toBeVisible();

    // Add a second contact and make them the primary contact.
    const contact = { name: `Lina Test ${tag}`, email: `lina.${tag}@example.com` };
    await page.getByRole("button", { name: "Add a contact" }).click();
    const contactForm = page.getByRole("form", { name: "Add contact" });
    await contactForm.getByRole("textbox", { name: /^Name/ }).fill(contact.name);
    await contactForm.getByRole("textbox", { name: /^Email/ }).fill(contact.email);
    await contactForm.getByRole("button", { name: "Add contact" }).click();
    await expect(page.getByRole("link", { name: contact.email })).toBeVisible();
    await page.getByRole("button", { name: "Make primary" }).click();
    await expect(page.getByRole("button", { name: "Make primary" })).toHaveCount(1);
    await expect
      .poll(async () =>
        (
          await dbQuery<{ name: string }>("SELECT name FROM contacts WHERE clientId = ? AND isPrimary = 1", [
            clientId,
          ])
        ).map((r) => r.name),
      )
      .toEqual([contact.name]);

    // Edit the website: a bare domain is saved as an https address.
    await page.getByRole("button", { name: "Edit details" }).click();
    await page
      .getByRole("form", { name: "Client details" })
      .getByRole("textbox", { name: /^Website/ })
      .fill("harbour.example");
    await page.getByRole("button", { name: "Save details" }).click();
    await expect(page.getByRole("link", { name: "harbour.example" })).toHaveAttribute(
      "href",
      "https://harbour.example",
    );

    // Add a note.
    const note = `Kick-off call booked (${tag}).`;
    await page.getByRole("textbox", { name: "Add a note" }).fill(note);
    await page.getByRole("button", { name: "Save note" }).click();
    await expect(page.getByText(note).filter({ visible: true })).toBeVisible();

    // The lead now points to its client and is marked as won.
    await openPage(page, `/admin/leads/${lead.id}`);
    await expect(page.getByRole("link", { name: lead.company })).toHaveAttribute(
      "href",
      `/admin/clients/${clientId}`,
    );
    await expect(page.getByText(/converted the lead to the client/).filter({ visible: true })).toBeVisible();
    const [saved] = await dbQuery<{ status: string }>("SELECT status FROM leads WHERE id = ?", [lead.id]);
    expect(saved?.status).toBe("WON");
  });

  test("add a client by hand, then archive it", async ({ page }) => {
    const tag = uniqueTag();
    const company = `Corner Shop ${tag}`;
    await signInAsAdmin(page);

    await openPage(page, "/admin/clients/new");
    const form = page.getByRole("form", { name: "Add a client" });
    await form.getByRole("textbox", { name: /^Company name/ }).fill(company);
    await form.getByRole("textbox", { name: /^Main email/ }).fill(`hello.${tag}@example.com`);
    await form.getByRole("textbox", { name: /^Name/ }).fill(`Owner ${tag}`);
    await form.getByRole("button", { name: "Add client" }).click();

    await expect(page.getByRole("heading", { level: 1, name: company })).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: "Archive client" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Archive client" }).click();
    await expect(page).toHaveURL(/\/admin\/clients$/, { timeout: 15_000 });

    await openPage(page, `/admin/clients?q=${encodeURIComponent(company)}`);
    await expect(
      page.getByText("No clients match these filters").filter({ visible: true }).first(),
    ).toBeVisible();
  });
});
