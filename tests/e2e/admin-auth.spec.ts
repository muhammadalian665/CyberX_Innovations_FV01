import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  HAS_ADMIN,
  openPage,
  submitSignIn as signIn,
  setFreshClientIp,
} from "./helpers";

test.describe("CRM sign-in", () => {
  test.skip(!HAS_ADMIN, "Needs SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD, seeded with npm run db:seed");

  test.beforeEach(async ({ page }) => {
    await setFreshClientIp(page);
  });

  test("signed-out visitors are sent to the sign-in page", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login\?next=%2Fadmin$/);
    await expect(page.getByRole("heading", { level: 1, name: "Sign in to the CRM" })).toBeVisible();
  });

  test("wrong credentials are refused without saying which part was wrong", async ({ page }) => {
    await openPage(page, "/admin/login");
    // An unknown email, so the real administrator's failed-attempt count is untouched.
    await signIn(page, `nobody-${Date.now()}@example.com`, "not the password at all");
    await expect(page.getByText("Incorrect email or password.")).toBeVisible({ timeout: 15_000 });
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test("signing in opens the dashboard, and signing out locks the CRM again", async ({ page, isMobile }) => {
    await openPage(page, "/admin/login?next=%2Fadmin");
    await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);

    // Password hashing is deliberately expensive; on a busy CI machine sign-in can take seconds.
    await expect(page).toHaveURL(/\/admin$/, { timeout: 15_000 });
    await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
    await expect(page.getByText("New leads", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Recent enquiries" })).toBeVisible();

    if (isMobile)
      await page
        .getByRole("button", { name: /menu|navigation/i })
        .first()
        .click();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/admin\/login$/, { timeout: 15_000 });

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test("sign-in page has no serious accessibility violations", async ({ page }) => {
    await openPage(page, "/admin/login");
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious, JSON.stringify(serious.map((v) => ({ id: v.id, nodes: v.nodes.length })))).toEqual([]);
  });
});
