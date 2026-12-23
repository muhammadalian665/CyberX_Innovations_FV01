import { expect, test } from "@playwright/test";
import { dbQuery, HAS_ADMIN, openPage, signInAsAdmin } from "./helpers";

/** Inserts a fresh website lead with a unique name, so parallel runs never see each other's data. */
async function insertLead() {
  const tag = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const lead = {
    id: `e2e${tag}`,
    name: `Zara Test ${tag}`,
    email: `zara.${tag}@example.com`,
    company: "Harbour Foods",
    message: "We want online ordering for our three restaurants.\nDelivery and pickup.",
  };
  await dbQuery(
    `INSERT INTO leads (id, name, email, company, domain, message, source, status, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, 'DEVELOPMENT', ?, 'WEBSITE', 'NEW', NOW(3), NOW(3))`,
    [lead.id, lead.name, lead.email, lead.company, lead.message],
  );
  return lead;
}

test.describe("CRM leads", () => {
  test.skip(!HAS_ADMIN, "Needs SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD, seeded with npm run db:seed");
  // Whole CRM journeys: each step keeps its own timeout, the journey gets a minute.
  test.setTimeout(60_000);

  test("find a lead, work it through the pipeline, then archive it", async ({ page }) => {
    const lead = await insertLead();
    await signInAsAdmin(page);

    // Find it with the search box.
    await openPage(page, "/admin/leads");
    const filters = page.getByRole("search", { name: "Filter leads" });
    await filters.getByRole("searchbox", { name: /^Search/ }).fill(lead.name);
    await filters.getByRole("button", { name: "Search" }).click();
    await expect(page).toHaveURL(/\/admin\/leads\?q=/);
    await page.getByRole("link", { name: lead.name }).click();

    // The detail page shows the enquiry as sent.
    await expect(page.getByRole("heading", { level: 1, name: lead.name })).toBeVisible();
    await expect(page.getByText("We want online ordering for our three restaurants.")).toBeVisible();
    await expect(page.getByRole("link", { name: lead.email })).toHaveAttribute(
      "href",
      `mailto:${lead.email}`,
    );
    await page.locator("html[data-hydrated]").waitFor({ state: "attached" });

    // Move it to Contacted: typing on the closed selector picks the option, as with a native select.
    const status = page.getByRole("combobox", { name: /^Status/ });
    await status.focus();
    await page.keyboard.type("Cont");
    await expect(page.getByText(/changed the status from New to Contacted/)).toBeVisible({ timeout: 10_000 });

    // Add a note.
    const note = `Spoke with Zara, proposal due Friday (${lead.id}).`;
    await page.getByRole("textbox", { name: "Add a note" }).fill(note);
    await page.getByRole("button", { name: "Save note" }).click();
    await expect(page.getByText(note)).toBeVisible({ timeout: 10_000 });

    const [saved] = await dbQuery<{ status: string }>("SELECT status FROM leads WHERE id = ?", [lead.id]);
    expect(saved?.status).toBe("CONTACTED");

    // Archive it: confirm, land on the list, and it's gone from search.
    await page.getByRole("button", { name: "Archive lead" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Archive lead" }).click();
    await expect(page).toHaveURL(/\/admin\/leads$/, { timeout: 10_000 });
    await openPage(page, `/admin/leads?q=${encodeURIComponent(lead.name)}`);
    await expect(page.getByText("No leads match these filters").first()).toBeVisible();
  });

  test("an unknown lead shows the not-found page", async ({ page }) => {
    await signInAsAdmin(page);
    await page.goto("/admin/leads/does-not-exist");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("couldn't find that page");
  });
});
