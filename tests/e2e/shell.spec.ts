import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { openPage } from "./helpers";

test.describe("site shell", () => {
  test("home renders navigation, hero and footer", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/CyberX Innovations/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Software, sales and marketing");
    await expect(page.getByRole("navigation", { name: "Main" })).toBeAttached();
    await expect(page.getByRole("contentinfo")).toBeVisible();
  });

  test("each business domain links to its services page", async ({ page }) => {
    await page.goto("/");
    for (const slug of ["development", "growth-sales", "marketing"]) {
      await expect(page.getByRole("main").locator(`a[href="/services/${slug}"]`).first()).toBeAttached();
    }
  });

  test("unknown route shows custom 404 with 404 status", async ({ page }) => {
    const res = await page.goto("/does-not-exist");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("couldn't find that page");
  });

  test("home has no serious accessibility violations", async ({ page }) => {
    await page.goto("/");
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

test.describe("mobile navigation", () => {
  test.skip(({ isMobile }) => !isMobile, "mobile only");

  test("menu button opens the drawer with every section", async ({ page }) => {
    await openPage(page, "/");
    await page
      .getByRole("button", { name: /menu|navigation/i })
      .first()
      .click();
    for (const label of ["Services", "Work", "About", "Contact"]) {
      await expect(page.getByRole("dialog").getByText(label, { exact: true }).first()).toBeVisible();
    }
  });
});
