import { expect, test } from "@playwright/test";

test("the rider's page opens", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "What's wrong with your bike?" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Talk to Nico" })).toBeEnabled();
});
