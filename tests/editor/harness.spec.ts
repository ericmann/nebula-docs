import { expect, test } from "@playwright/test";

test("the harness serves the bundle and marks the root ready", async ({ page }) => {
  const response = await page.goto("harness/index.html");
  expect(response?.status()).toBe(200);
  await expect(page.locator("#nebula-root")).toHaveAttribute("data-nebula-ready", "1");
  expect(await page.evaluate(() => (window as unknown as { nebulaHarness?: { mounted: boolean } }).nebulaHarness?.mounted)).toBe(true);
});
