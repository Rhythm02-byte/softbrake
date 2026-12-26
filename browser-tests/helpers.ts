import { expect, type Page } from "@playwright/test";

/** Opens a page with a 3D picture. The canvas is added in the browser, so once it is there the page reacts. */
export async function openWithPicture(page: Page, path = "/") {
  await page.goto(path);
  await expect(page.locator("canvas")).toBeVisible({ timeout: 20_000 });
}

export const problemBox = (page: Page) => page.getByRole("textbox", { name: "Your problem" });

export async function report(page: Page, text: string) {
  await problemBox(page).fill(text);
  await page.getByRole("button", { name: "Send", exact: true }).click();
}

/** The tests share one ticket list, so each looks for its own words. */
export const unique = (text: string) => `${text} ${Math.random().toString(36).slice(2, 10)}`;
