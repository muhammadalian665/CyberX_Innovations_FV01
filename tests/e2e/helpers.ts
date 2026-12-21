import type { Page } from "@playwright/test";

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
export async function useFreshClientIp(page: Page) {
  const octet = () => Math.floor(Math.random() * 254) + 1;
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `203.${octet()}.${octet()}.${octet()}` });
}
