import { expect, test } from "@playwright/test";
import { HAS_ADMIN, openPage, setFreshClientIp, signInAsAdmin, submitSignIn } from "./helpers";

test.describe("CRM team", () => {
  test.skip(!HAS_ADMIN, "Needs SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD, seeded with npm run db:seed");
  // Whole CRM journeys: each step keeps its own timeout, the journey gets a minute.
  test.setTimeout(60_000);

  test("invite a sales manager, who sets a password, signs in, and is locked out once deactivated", async ({
    page,
    browser,
    isMobile,
  }) => {
    const tag = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const member = {
      name: `Hina Test ${tag}`,
      email: `hina.${tag}@example.com`,
      password: `hina picks a password ${tag}`,
    };

    // The administrator adds the person and gets a one-time link.
    await signInAsAdmin(page);
    await openPage(page, "/admin/team");
    const form = page.getByRole("form", { name: "Add a team member" });
    await form.getByRole("textbox", { name: /^Name/ }).fill(member.name);
    await form.getByRole("textbox", { name: /^Work email/ }).fill(member.email);
    await form.getByRole("combobox", { name: /^Role/ }).focus();
    await page.keyboard.type("Sales");
    await expect(form.getByRole("combobox", { name: /^Role/ })).toContainText("Sales manager");
    await form.getByRole("button", { name: "Add and create link" }).click();

    await expect(page.getByText(`${member.name} has been added`)).toBeVisible();
    const link = await page.getByRole("textbox", { name: "Set-password link" }).inputValue();
    expect(link).toMatch(/\/admin\/set-password#token=[\w-]{40,}$/);

    // The new member opens the link in their own browser and sets a password.
    const theirs = await browser.newContext();
    const them = await theirs.newPage();
    await setFreshClientIp(them);
    await openPage(them, new URL(link).pathname + new URL(link).hash);
    const setForm = them.getByRole("form", { name: "Set your password" });
    await expect(setForm.getByText(`Welcome, ${member.name}.`)).toBeVisible();
    await setForm.getByLabel(/^New password/).fill(member.password);
    await setForm.getByLabel(/^Confirm password/).fill(member.password);
    await setForm.getByRole("button", { name: "Set password" }).click();
    await expect(them).toHaveURL(/\/admin\/login\?password=set$/, { timeout: 15_000 });
    await expect(them.getByText("Your password is set. Sign in with it below.")).toBeVisible();

    // They sign in and see what a sales manager may use.
    await submitSignIn(them, member.email, member.password);
    await expect(them).toHaveURL(/\/admin$/, { timeout: 15_000 });
    // On phones the navigation sits in a drawer (the new context uses the same device settings).
    if (isMobile) await them.getByRole("button", { name: "Open navigation" }).click();
    await expect(them.getByRole("link", { name: "Leads", exact: true })).toBeAttached();
    await expect(them.getByRole("link", { name: "Team", exact: true })).toHaveCount(0);

    // The link can't be used a second time.
    await openPage(them, new URL(link).pathname + new URL(link).hash);
    await expect(them.getByText("This link has expired or has already been used")).toBeVisible();

    // The administrator deactivates the account...
    await openPage(page, "/admin/team");
    await page.getByRole("link", { name: member.name }).click();
    await page.getByRole("button", { name: "Deactivate account" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Deactivate" }).click();
    // Next keeps the previous page mounted but hidden for back navigation, so look at visible text only.
    await expect(page.getByText("Deactivated", { exact: true }).filter({ visible: true })).toBeVisible();

    // ...and the member's session ends immediately.
    await them.goto("/admin");
    await expect(them).toHaveURL(/\/admin\/login/);
    await theirs.close();
  });
});
