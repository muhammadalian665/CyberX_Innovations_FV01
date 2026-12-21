import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { openPage } from "./helpers";

const pages = [
  { path: "/about", heading: "One team for building, selling and marketing" },
  { path: "/privacy", heading: "Privacy policy" },
  { path: "/terms", heading: "Terms and conditions" },
];

test.describe("company and legal pages", () => {
  for (const p of pages) {
    test(`${p.path} renders and has no serious accessibility violations`, async ({ page }) => {
      const res = await openPage(page, p.path);
      expect(res?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(p.heading);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(serious, JSON.stringify(serious.map((v) => ({ id: v.id, nodes: v.nodes.length })))).toEqual([]);
    });
  }

  test("every footer link leads to a page that exists", async ({ page, request }) => {
    await openPage(page, "/");
    const hrefs = await page
      .getByRole("contentinfo")
      .locator('a[href^="/"]')
      .evaluateAll((links) => [...new Set(links.map((a) => a.getAttribute("href")!))]);
    expect(hrefs.length).toBeGreaterThan(5);
    for (const href of hrefs) {
      const res = await request.get(href);
      expect(res.status(), href).toBe(200);
    }
  });

  test("the contact form links to the privacy policy next to the consent box", async ({ page }) => {
    await openPage(page, "/contact");
    await expect(
      page.getByRole("form", { name: "Project enquiry" }).getByRole("link", { name: "privacy policy" }),
    ).toHaveAttribute("href", "/privacy");
  });
});
