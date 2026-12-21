import { expect, test } from "@playwright/test";

test.describe("search engines and link previews", () => {
  test("robots.txt keeps the CRM out and points to the sitemap", async ({ request }) => {
    const body = await (await request.get("/robots.txt")).text();
    expect(body).toContain("Disallow: /admin");
    expect(body).toContain("Sitemap: https://cyberxinnovations.tech/sitemap.xml");
  });

  test("the sitemap lists the public pages and nothing from the CRM", async ({ request }) => {
    const res = await request.get("/sitemap.xml");
    expect(res.status()).toBe(200);
    const xml = await res.text();
    for (const path of [
      "/services/development",
      "/services/growth-sales",
      "/services/marketing",
      "/about",
      "/contact",
    ]) {
      expect(xml).toContain(`<loc>https://cyberxinnovations.tech${path}</loc>`);
    }
    expect(xml).not.toContain("/admin");
  });

  test("pages carry a share image and the homepage describes the organisation", async ({ page, request }) => {
    await page.goto("/");
    const image = await page.locator('meta[property="og:image"]').getAttribute("content");
    expect(image).toMatch(/\/opengraph-image/);
    const res = await request.get(new URL(image!).pathname + new URL(image!).search);
    expect(res.headers()["content-type"]).toBe("image/png");

    const jsonLd = JSON.parse(
      (await page.locator('script[type="application/ld+json"]').textContent()) ?? "{}",
    );
    expect(jsonLd["@graph"][0]).toMatchObject({ "@type": "Organization", name: "CyberX Innovations" });
  });
});
