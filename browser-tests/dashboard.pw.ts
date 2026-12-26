import { expect, test } from "@playwright/test";
import { openWithPicture, report, unique } from "./helpers";

test("a rider's report arrives and support works through it", async ({ page, isMobile }) => {
  const text = unique("My front brake feels soft");
  await openWithPicture(page);
  await page.getByRole("combobox", { name: "Model", exact: true }).selectOption("Kawasaki Z 900");
  const other = page.getByRole("group", { name: "Model year" }).locator('[aria-pressed="false"]');
  const years = (await other.textContent())!;
  await other.click();
  const saved = page.waitForResponse((response) => response.url().endsWith("/vehicle"));
  await report(page, text);
  await saved;

  await page.goto("/dashboard"); // there is no login: README.md lists that as a limit
  const row = page.getByRole("button", { name: text });
  await row.click();
  const detail = page.getByRole("article");
  await expect(detail.getByText(`Kawasaki Z 900, ${years}`)).toBeVisible();
  await expect(detail.getByText("Front brake", { exact: true })).toBeVisible();

  await detail.getByRole("button", { name: "Pick up" }).click();
  await detail.getByRole("button", { name: "Put back in the queue" }).click();
  await detail.getByRole("button", { name: "Pick up" }).click();
  await detail.getByRole("button", { name: "Mark as resolved" }).click();
  await expect(detail.getByRole("button", { name: "Reopen" })).toBeVisible();

  const back = page.getByRole("button", { name: "Back to all reports" });
  if (isMobile) {
    await expect(row).toBeHidden();
    await back.click();
  } else {
    await expect(back).toBeHidden();
  }
  await expect(page.getByRole("region").or(page.locator("section")).filter({ hasText: /^Resolved/ }).getByRole("button", { name: text })).toBeVisible();
});

test("without reports it says so", async ({ page }) => {
  await page.route("**/api/tickets", (route) =>
    route.fulfill({ json: { now: new Date().toISOString(), tickets: [] } }),
  );
  await page.goto("/dashboard");
  await expect(page.getByText("No reports yet.")).toBeVisible();
  await expect(page.getByText("Nobody is waiting for a person")).toBeVisible();
});

test("it warns when the server is gone, and recovers", async ({ page }) => {
  await page.route("**/api/tickets", (route) => route.abort());
  await page.goto("/dashboard");
  const warning = page.getByText("The reports can't be loaded. Trying again.");
  await expect(warning).toBeVisible();
  await page.unroute("**/api/tickets");
  await expect(warning).toBeHidden();
});

test("it says when someone else was faster", async ({ page }) => {
  const text = unique("My front brake feels soft");
  await page.request.post("/api/triage", { data: { text } });
  await page.route(/\/api\/tickets\/.+/, (route) => route.fulfill({ status: 409, json: {} }));
  await page.goto("/dashboard");
  await page.getByRole("button", { name: text }).click();
  await page.getByRole("button", { name: "Pick up" }).click();
  await expect(page.getByText("Someone else just changed this report.")).toBeVisible();
});
