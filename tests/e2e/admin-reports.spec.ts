import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { HAS_ADMIN, openPage, signInAsAdmin } from "./helpers";

test.describe("CRM reports", () => {
  test.skip(!HAS_ADMIN, "Needs SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD, seeded with npm run db:seed");
  test.setTimeout(60_000);

  test("change the period, read the figures and download a CSV", async ({ page }) => {
    await signInAsAdmin(page);
    await openPage(page, "/admin/reports");
    await expect(page.getByRole("heading", { level: 1, name: "Reports" })).toBeVisible();
    for (const section of ["Leads", "Deals", "Projects"]) {
      await expect(page.getByRole("heading", { level: 2, name: section })).toBeVisible();
    }
    await expect(
      page.getByText("A forecast, not revenue.", { exact: false }).filter({ visible: true }),
    ).toBeVisible();

    await page.getByRole("combobox", { name: "Period" }).click();
    await page.getByRole("option", { name: "All time" }).click();
    await expect(page).toHaveURL(/period=all/, { timeout: 15_000 });
    await expect(
      page.getByText("All time, from live CRM records", { exact: false }).filter({ visible: true }),
    ).toBeVisible();

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("link", { name: "Download leads CSV" }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^cyberx-leads-all-\d{4}-\d{2}-\d{2}\.csv$/);
    const csv = await readFile((await download.path())!, "utf8");
    expect(csv.replace("\uFEFF", "").split("\r\n")[0]).toBe(
      "Received,Name,Email,Phone,Company,Practice,Service,Budget,Source,Status,Assigned to,Client",
    );

    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious, JSON.stringify(serious.map((v) => ({ id: v.id, nodes: v.nodes.length })))).toEqual([]);
  });

  test("exports need a signed-in user", async ({ request }) => {
    const response = await request.get("/admin/reports/export/leads?period=all", { maxRedirects: 0 });
    // The proxy sends visitors without a session to sign-in before the handler runs.
    expect([302, 307, 401]).toContain(response.status());
  });
});
