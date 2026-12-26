import { expect, test } from "@playwright/test";
import { openWithPicture } from "./helpers";

test("every button marks its part, on a motorcycle and a car", async ({ page }) => {
  await openWithPicture(page, "/bike");
  const caption = page.locator("figcaption");
  const choices = page.locator("main > div").last().getByRole("button");
  expect(await choices.count()).toBeGreaterThan(5);
  for (const kind of ["Motorcycle", "Car"]) {
    await page.getByRole("button", { name: kind, exact: true }).click();
    for (const choice of await choices.all()) {
      await choice.click();
      await expect(choice).toHaveAttribute("aria-pressed", "true");
      if ((await choice.textContent()) === "None") await expect(caption).toBeEmpty();
      else await expect(caption).toContainText("Affected: ");
    }
  }
});
