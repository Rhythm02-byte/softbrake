import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { openDashboard, openWithPicture, report } from "./helpers";

// Checks what a program can check: names, roles, contrast, labels, order of headings. It can't tell
// whether the page makes sense with a screen reader, so it does not replace trying one.
const PAGES: Record<string, (page: Page) => Promise<unknown>> = {
  "the rider's page": (page) => openWithPicture(page),
  "the rider's page in German, with a car": async (page) => {
    await openWithPicture(page);
    await page.getByRole("button", { name: /Deutsch$/ }).click();
    await page.getByRole("button", { name: "Auto", exact: true }).click();
  },
  "a chosen part": async (page) => {
    await openWithPicture(page);
    await page.getByRole("button", { name: "Front brake" }).click();
  },
  "a report that went to a person": async (page) => {
    await openWithPicture(page);
    await report(page, "My brakes feel soft");
    await expect(page.getByRole("button", { name: "Report another problem" })).toBeVisible();
  },
  "a report that is with support": async (page) => {
    await openWithPicture(page);
    await report(page, "I can't change my password");
    await expect(page.getByRole("button", { name: "Report another problem" })).toBeVisible();
  },
  "a report that was not sent": async (page) => {
    await page.route("**/api/triage", (route) => route.abort());
    await openWithPicture(page);
    await report(page, "I can't change my password");
    await expect(page.getByText("Your report was not sent")).toBeVisible();
  },
  "the parts preview": (page) => openWithPicture(page, "/bike"),
  "the dashboard": (page) => openDashboard(page),
  "a report on the dashboard": async (page) => {
    await openDashboard(page);
    await page.getByRole("button", { name: /^Front brake/ }).first().click();
  },
  "an empty dashboard": async (page) => {
    await page.route("**/api/tickets", (route) =>
      route.fulfill({ json: { now: "2026-12-26T10:00:00Z", tickets: [] } }),
    );
    await page.goto("/dashboard");
    await expect(page.getByText("No reports yet.")).toBeVisible();
  },
  "a dashboard without its server": async (page) => {
    await page.route("**/api/tickets", (route) => route.abort());
    await page.goto("/dashboard");
    await expect(page.getByText("The reports can't be loaded. Trying again.")).toBeVisible();
  },
};

for (const [name, open] of Object.entries(PAGES)) {
  test(`${name} follows the accessibility rules`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
      .exclude("nextjs-portal") // the development badge
      .analyze();
    expect(
      violations.map(({ id, help, nodes }) => `${id}: ${help}: ${nodes.map(({ html }) => html.slice(0, 160)).join(" | ")}`),
    ).toEqual([]);
  });
}
