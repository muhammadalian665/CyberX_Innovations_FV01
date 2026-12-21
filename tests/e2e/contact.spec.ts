import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import mariadb from "mariadb";

/** Each test posts from its own address, so the hourly per-IP limit never couples test runs. */
async function useFreshClientIp(page: Page) {
  const octet = () => Math.floor(Math.random() * 254) + 1;
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `203.${octet()}.${octet()}.${octet()}` });
}

/** Reads the leads stored for an email straight from the app's database. */
async function leadsFor(email: string): Promise<Array<Record<string, unknown>>> {
  const url = new URL(process.env.DATABASE_URL ?? "");
  const conn = await mariadb.createConnection({
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: url.pathname.slice(1),
  });
  try {
    const rows: Array<Record<string, unknown>> = await conn.query(
      "SELECT status, source, domain, company FROM leads WHERE email = ?",
      [email],
    );
    return rows.map((r) => ({ ...r }));
  } finally {
    await conn.end();
  }
}

test.describe("contact form", () => {
  test.beforeEach(async ({ page }) => {
    await useFreshClientIp(page);
    await page.goto("/contact");
    // The submit button turns on once the form is interactive.
    await expect(page.getByRole("button", { name: "Send enquiry" })).toBeEnabled();
    // A late web-font swap shifts the layout and can move a field out from under a click.
    await page.evaluate(() => document.fonts.ready);
  });

  test("flags every missing required field", async ({ page }) => {
    await page.getByRole("button", { name: "Send enquiry" }).click();

    await expect(page.getByText("Please check the highlighted fields.")).toBeVisible();
    for (const message of [
      "Please enter your name",
      "Please enter a valid email address",
      "Please choose what you need help with",
      "Please tell us a little more (at least 20 characters)",
      "Please accept the privacy policy",
    ]) {
      await expect(page.getByText(message).first()).toBeVisible();
    }
  });

  test("sends a valid enquiry and stores it as a new website lead", async ({ page }) => {
    const openedAt = Date.now();
    const email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;

    const form = page.getByRole("form", { name: "Project enquiry" });
    await form.getByRole("textbox", { name: /^Full name/ }).fill("E2E Visitor");
    await form.getByRole("textbox", { name: /^Business email/ }).fill(email);
    await form.getByRole("textbox", { name: /^Company/ }).fill("Example Retail");
    // Typing on the closed field picks the option, as with a native select. Keystrokes are
    // queued in order, so this stays deterministic when the machine is under load.
    const need = form.getByRole("combobox", { name: /^Service needed/ });
    await need.focus();
    await page.keyboard.type("Mark");
    await expect(need).toContainText("Marketing");
    await form
      .getByRole("textbox", { name: /^Project details/ })
      .fill("We want to plan and run a paid social campaign for a product launch.");
    await form.getByRole("checkbox", { name: /I agree/ }).check();

    // The server quietly ignores forms completed faster than a person could (3 s).
    await page.waitForTimeout(Math.max(0, 3500 - (Date.now() - openedAt)));
    await page.getByRole("button", { name: "Send enquiry" }).click();

    await expect(page.getByText("Thanks, your message has been sent.")).toBeVisible();
    const leads = await leadsFor(email);
    expect(leads).toHaveLength(1);
    expect(leads[0]).toMatchObject({
      status: "NEW",
      source: "WEBSITE",
      domain: "MARKETING",
      company: "Example Retail",
    });
  });

  test("has no serious accessibility violations", async ({ page }) => {
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(
      serious,
      JSON.stringify(
        serious.map((v) => ({ id: v.id, nodes: v.nodes.length })),
        null,
        2,
      ),
    ).toEqual([]);
  });
});
