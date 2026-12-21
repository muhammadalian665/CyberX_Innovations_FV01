import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { serviceAreas } from "../../src/content/services";
import { openPage } from "./helpers";

test.describe("services", () => {
  test("overview lists every practice with a link to its page", async ({ page }) => {
    await openPage(page, "/services");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Build, sell and market with one team");
    for (const area of serviceAreas) {
      await expect(page.getByRole("heading", { level: 2, name: area.name, exact: true })).toBeVisible();
      await expect(page.getByRole("main").locator(`a[href="/services/${area.slug}"]`)).toBeVisible();
    }
  });

  for (const area of serviceAreas) {
    test(`${area.name} page lists its services and answers questions`, async ({ page }) => {
      const res = await openPage(page, `/services/${area.slug}`);
      expect(res?.status()).toBe(200);
      await expect(page).toHaveTitle(`${area.title} | CyberX Innovations`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(area.title);
      for (const offering of area.offerings) {
        await expect(page.getByText(offering.title, { exact: true })).toBeVisible();
      }

      const [faq] = area.faqs;
      const question = page.getByRole("button", { name: faq!.q });
      await expect(question).toHaveAttribute("aria-expanded", "false");
      await question.click();
      await expect(question).toHaveAttribute("aria-expanded", "true");
      await expect(page.getByText(faq!.a)).toBeVisible();
    });
  }

  test("an unknown practice returns a real 404", async ({ page }) => {
    const res = await page.goto("/services/not-a-practice");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("couldn't find that page");
  });

  test("starting a project from a practice preselects it on the contact form", async ({ page }) => {
    await openPage(page, "/services/marketing");
    await page.getByRole("main").getByRole("link", { name: "Start a project" }).click();
    await expect(page).toHaveURL(/\/contact\?service=marketing$/);
    await expect(page.getByRole("combobox", { name: /^Service needed/ })).toContainText("Marketing");
  });

  test("overview and practice pages have no serious accessibility violations", async ({ page }) => {
    for (const path of ["/services", "/services/growth-sales"]) {
      await openPage(page, path);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(
        serious,
        `${path}: ${JSON.stringify(serious.map((v) => ({ id: v.id, nodes: v.nodes.length })))}`,
      ).toEqual([]);
    }
  });
});
