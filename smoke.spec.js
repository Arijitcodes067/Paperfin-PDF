import { test, expect } from "@playwright/test";
import { tools } from "./catalog";
test("catalog", async ({ page }) => {
  page.on("pageerror", (e) => console.log(e.message.slice(0, 600)));
  await page.goto("/");
  await expect(page.locator("article")).toHaveCount(tools.length, {
    timeout: 4000,
  });
  await page.screenshot({ path: test.info().outputPath("home.png") });
});
test("all document operations", async ({ page }) => {
  await page.goto("/checks.html");
  await expect(page.locator("#report")).toContainText(
    "Finished 40 checks, 0 failed",
    { timeout: 42000 },
  );
});
test("phone viewport", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 760 });
  await page.goto("/");
  await page.getByRole("button", { name: "Security", exact: true }).click();
  await expect(page.locator("article")).toHaveCount(4);
  expect(
    await page.locator("body").evaluate((b) => b.scrollWidth),
  ).toBeLessThanOrEqual(375);
});
test("offline restart", async ({ page, context }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Offline", exact: true }).click();
  await expect(
    page.getByRole("button", { name: /Offline ready|Install app/ }),
  ).toBeVisible({ timeout: 30000 });
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("article")).toHaveCount(tools.length);
});
