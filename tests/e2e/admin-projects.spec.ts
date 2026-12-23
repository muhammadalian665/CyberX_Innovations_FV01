import { expect, test } from "@playwright/test";
import { dbQuery, HAS_ADMIN, openPage, signInAsAdmin } from "./helpers";

test.describe("CRM projects", () => {
  test.skip(!HAS_ADMIN, "Needs SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD, seeded with npm run db:seed");
  // Whole CRM journeys: each step keeps its own timeout, the journey gets a minute.
  test.setTimeout(60_000);

  test("start a project from a client, finish a task, add a milestone and see it on the dashboard", async ({
    page,
  }) => {
    const tag = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const clientId = `e2e${tag}`;
    const project = `Ordering app ${tag}`;
    await dbQuery(
      "INSERT INTO clients (id, companyName, primaryEmail, status, createdAt, updatedAt) VALUES (?, ?, ?, 'ACTIVE', NOW(3), NOW(3))",
      [clientId, `Harbour Foods ${tag}`, `ops.${tag}@example.com`],
    );
    await signInAsAdmin(page);

    // From the client's page, start a project; the client is already chosen.
    await openPage(page, `/admin/clients/${clientId}`);
    await page.getByRole("link", { name: "New project" }).click();
    const form = page.getByRole("form", { name: "New project" });
    await expect(form.getByRole("button", { name: /^Client/ })).toContainText(`Harbour Foods ${tag}`);
    await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
    await form.getByRole("textbox", { name: /^Project name/ }).fill(project);
    await form.getByRole("combobox", { name: /^Practice/ }).focus();
    await page.keyboard.type("Dev");
    await expect(form.getByRole("combobox", { name: /^Practice/ })).toContainText("Development");
    await form.getByRole("button", { name: "Create project" }).click();

    await expect(page.getByRole("heading", { level: 1, name: project })).toBeVisible({ timeout: 15_000 });

    // Add a task, then mark it done: progress follows the tasks.
    await page.getByRole("button", { name: "Add a task" }).click();
    const taskForm = page.getByRole("form", { name: "Add task" });
    await taskForm.getByRole("textbox", { name: /^Task/ }).fill(`Build the menu ${tag}`);
    await taskForm.getByRole("button", { name: "Add task" }).click();
    await expect(
      page.getByText(`Build the menu ${tag}`, { exact: true }).filter({ visible: true }),
    ).toBeVisible();

    const status = page.getByRole("combobox", { name: `Status of Build the menu ${tag}` });
    await status.focus();
    await page.keyboard.type("Done");
    await expect(page.getByRole("progressbar", { name: "Tasks done" })).toHaveAttribute(
      "aria-valuenow",
      "100",
    );

    // Add a milestone.
    const milestones = page.getByRole("form", { name: "Add a milestone" });
    await milestones.getByRole("textbox", { name: /^New milestone/ }).fill("First release");
    await milestones.getByRole("button", { name: "Add milestone" }).click();
    await expect(page.getByRole("checkbox", { name: /First release/ })).toBeVisible();

    const [saved] = await dbQuery<{ progress: number }>("SELECT progress FROM projects WHERE name = ?", [
      project,
    ]);
    expect(saved?.progress).toBe(100);

    // The creator is on the team, so it shows among their projects.
    await openPage(page, "/admin");
    await expect(page.getByRole("link", { name: project })).toBeVisible();
  });
});
