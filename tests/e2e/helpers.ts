import { expect, type Page } from "@playwright/test";
import mariadb from "mariadb";

/**
 * Opens a page and waits until React has hydrated it (Providers marks <html>)
 * and web fonts have settled the layout, so clicks land where they are aimed.
 */
export async function openPage(page: Page, path: string) {
  const response = await page.goto(path);
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
  await page.evaluate(() => document.fonts.ready);
  return response;
}

/** Gives a test its own client address, so per-IP rate limits never couple tests or runs. */
export async function setFreshClientIp(page: Page) {
  const octet = () => Math.floor(Math.random() * 254) + 1;
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `203.${octet()}.${octet()}.${octet()}` });
}

/** The administrator created by `npm run db:seed` (CI sets these for its throwaway database). */
export const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? "";
export const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "";
export const HAS_ADMIN = Boolean(ADMIN_EMAIL && ADMIN_PASSWORD);

export async function submitSignIn(page: Page, email: string, password: string) {
  const form = page.getByRole("form", { name: "Sign in" });
  await form.getByRole("textbox", { name: /^Email/ }).fill(email);
  await form.getByLabel(/^Password/).fill(password);
  await form.getByRole("button", { name: "Sign in" }).click();
}

/** Signs in as the seeded administrator and waits for the dashboard. */
export async function signInAsAdmin(page: Page) {
  await setFreshClientIp(page);
  await openPage(page, "/admin/login");
  await submitSignIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  // Password hashing is deliberately expensive; on a busy CI machine sign-in can take seconds.
  await expect(page).toHaveURL(/\/admin$/, { timeout: 15_000 });
}

/** Runs one query against the app's database, for setting up and checking test data. */
export async function dbQuery<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  const url = new URL(process.env.DATABASE_URL ?? "");
  const conn = await mariadb.createConnection({
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: url.pathname.slice(1),
  });
  try {
    const rows: T[] = await conn.query(sql, params);
    return Array.isArray(rows) ? rows.map((r) => ({ ...r })) : [];
  } finally {
    await conn.end();
  }
}
