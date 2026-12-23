import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { dbQuery, HAS_ADMIN, openPage, signInAsAdmin } from "./helpers";

test.describe("CRM deals", () => {
  test.skip(!HAS_ADMIN, "Needs SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD, seeded with npm run db:seed");
  // Whole CRM journeys: each step keeps its own timeout, the journey gets a minute.
  test.setTimeout(60_000);

  test("open a deal from a client, move it along the pipeline and win it at the agreed value", async ({
    page,
  }) => {
    const tag = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const clientId = `e2e${tag}`;
    const title = `Website rebuild ${tag}`;
    await dbQuery(
      "INSERT INTO clients (id, companyName, primaryEmail, status, createdAt, updatedAt) VALUES (?, ?, ?, 'ACTIVE', NOW(3), NOW(3))",
      [clientId, `Kite Labs ${tag}`, `ops.${tag}@example.com`],
    );
    await signInAsAdmin(page);

    // From the client's page, open a deal; the client is already chosen.
    await openPage(page, `/admin/clients/${clientId}`);
    await page.getByRole("link", { name: "New deal" }).click();
    const form = page.getByRole("form", { name: "New deal" });
    await expect(form.getByRole("button", { name: /^Client/ })).toContainText(`Kite Labs ${tag}`);
    await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
    await form.getByRole("textbox", { name: /^Deal/ }).fill(title);
    await form.getByRole("textbox", { name: /^Estimated value/ }).fill("15,000");
    await form.getByRole("button", { name: "Create deal" }).click();

    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible({ timeout: 15_000 });

    // Move it on to negotiation.
    await page.getByRole("combobox", { name: /^Stage/ }).click();
    await page.getByRole("option", { name: "Negotiation" }).click();
    await expect(
      page
        .getByText("moved the deal from Prospect to Negotiation", { exact: false })
        .filter({ visible: true }),
    ).toBeVisible();

    // Win it: the agreed value is entered, and kept apart from the estimate.
    await page.getByRole("button", { name: "Mark as won" }).click();
    const win = page.getByRole("form", { name: "Mark as won" });
    await win.getByRole("textbox", { name: /^Agreed value/ }).fill("14000");
    await win.getByRole("button", { name: "Mark as won" }).click();
    await expect(
      page.getByText("marked the deal as won at US$14,000", { exact: false }).filter({ visible: true }),
    ).toBeVisible({ timeout: 15_000 });

    const [saved] = await dbQuery<{ stage: string; estimatedValue: string; wonValue: string }>(
      "SELECT stage, estimatedValue, wonValue FROM deals WHERE title = ?",
      [title],
    );
    expect(saved).toMatchObject({ stage: "WON" });
    expect(Number(saved?.estimatedValue)).toBe(15000);
    expect(Number(saved?.wonValue)).toBe(14000);

    // It leaves the open board and shows among recently closed deals.
    await openPage(page, "/admin/deals");
    await expect(page.getByRole("heading", { name: "Recently closed" })).toBeVisible();
    await expect(page.getByRole("link", { name: title }).filter({ visible: true })).toHaveCount(1);

    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious, JSON.stringify(serious.map((v) => ({ id: v.id, nodes: v.nodes.length })))).toEqual([]);
  });
});
