import { expect, test, type Page } from "@playwright/test";
import { openWithPicture, report } from "./helpers";

/** Collects what the browser complains about while a page is used. */
function listen(page: Page) {
  const problems = new Set<string>();
  const warnings = new Set<string>();
  page.on("console", (message) => {
    if (message.type() === "error") problems.add(`console: ${message.text()}`);
    if (message.type() === "warning") warnings.add(message.text().slice(0, 200));
  });
  page.on("pageerror", (error) => problems.add(`error: ${error.message}`));
  page.on("requestfailed", (request) =>
    problems.add(`request failed: ${request.url()} ${request.failure()?.errorText}`),
  );
  page.on("response", (response) => {
    if (response.status() >= 400) problems.add(`${response.status()}: ${response.url()}`);
  });
  return { problems, warnings };
}

/** Images that did not load, links inside the site that lead nowhere, and links out that are not https. */
async function brokenThings(page: Page) {
  const { broken, inside } = await page.evaluate(() => {
    const broken = [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => `image ${i.src}`);
    const inside: string[] = [];
    for (const link of document.querySelectorAll("a")) {
      const url = new URL(link.href, location.href);
      if (url.origin === location.origin) {
        inside.push(url.pathname);
        if (url.hash && !document.getElementById(url.hash.slice(1))) broken.push(`link to ${url.hash}`);
      } else if (url.protocol !== "https:") broken.push(`link ${url.href}`);
    }
    for (const icon of document.querySelectorAll<HTMLLinkElement>("link[rel~=icon]")) inside.push(new URL(icon.href).pathname);
    return { broken, inside: [...new Set(inside)] };
  });
  for (const path of inside) {
    const response = await page.request.get(path);
    if (!response.ok()) broken.push(`${response.status()} ${path}`);
  }
  return broken;
}

test("the rider's page has no errors, with every vehicle and after a report", async ({ page }, info) => {
  const { problems, warnings } = listen(page);
  await openWithPicture(page);
  const model = page.getByRole("combobox", { name: "Model", exact: true });
  const drawn = page.locator("svg.part-lines");
  for (const kind of ["Motorcycle", "Car"]) {
    await page.getByRole("button", { name: kind, exact: true }).click();
    for (const name of await model.locator("option").allTextContents()) {
      await model.selectOption(name);
      await page.getByRole("button", { name: "Front brake" }).click();
      await expect(drawn).toHaveAttribute("data-drawn", ""); // the model was loaded and shown
      expect(await brokenThings(page), name).toEqual([]);
    }
  }
  await report(page, "The brakes feel soft");
  await expect(page.getByRole("heading", { name: "A person is taking over" })).toBeVisible();
  info.annotations.push({ type: "warnings", description: [...warnings].join("\n") });
  console.log(`[${info.project.name}] warnings:`, [...warnings]);
  expect([...problems]).toEqual([]);
});

for (const path of ["/bike", "/dashboard"]) {
  test(`${path} has no errors`, async ({ page }, info) => {
    const { problems, warnings } = listen(page);
    await page.goto(path);
    if (path === "/bike") await expect(page.locator("svg.part-lines")).toHaveAttribute("data-drawn", "", { timeout: 20_000 });
    else await page.waitForResponse("**/api/tickets"); // it asks again every 2 seconds
    expect(await brokenThings(page)).toEqual([]);
    console.log(`[${info.project.name}] ${path} warnings:`, [...warnings]);
    expect([...problems]).toEqual([]);
  });
}

test("an unknown address shows the not-found page", async ({ page }) => {
  const response = await page.goto("/no-such-page");
  expect(response?.status()).toBe(404);
  await expect(page.getByText("This page could not be found.")).toBeVisible();
});

test("a still image stands in for the vehicle until its model is there", async ({ page }) => {
  let load = () => {};
  const wait = new Promise<void>((done) => (load = done));
  await page.route("**/*.glb", async (route) => {
    await wait;
    await route.continue();
  });
  await openWithPicture(page);
  const still = page.locator("img.still");
  const loaded = () => still.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0);
  await expect(still).toHaveAttribute("src", "/stills/gs.webp");
  await expect.poll(loaded).toBe(true);
  await page.getByRole("button", { name: "Car", exact: true }).click();
  await expect(still).toHaveAttribute("src", "/stills/golf.webp");
  await expect.poll(loaded).toBe(true);
  load();
  await expect(still).toHaveCount(0);
});

test("the 3D model is downloaded only once", async ({ page }) => {
  const downloads: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.endsWith(".glb")) downloads.push(request.url());
  });
  await openWithPicture(page);
  await expect(page.locator("svg.part-lines")).toHaveAttribute("data-drawn", "", { timeout: 20_000 });
  expect(downloads).toHaveLength(1);
});
