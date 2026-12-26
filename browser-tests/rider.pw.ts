import { expect, test, type Page } from "@playwright/test";
import { openWithPicture, problemBox, report, unique } from "./helpers";

const heading = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });

test.describe("choosing", () => {
  test.beforeEach(({ page }) => openWithPicture(page));

  test("the language buttons switch every text", async ({ page }) => {
    await page.getByRole("button", { name: "Deutsch (DE)" }).click();
    await expect(heading(page, "Was stimmt mit deinem Motorrad nicht?")).toBeVisible();
    await expect(page.getByRole("button", { name: "Mit Nico sprechen" })).toBeVisible();
    await expect(page.locator("main")).toHaveAttribute("lang", "de");
    await page.getByRole("button", { name: "English (EN)" }).click();
    await expect(heading(page, "What's wrong with your bike?")).toBeVisible();
  });

  test("motorcycle or car, then the model", async ({ page }) => {
    const model = page.getByRole("combobox", { name: "Model", exact: true });
    await page.getByRole("button", { name: "Car", exact: true }).click();
    await expect(heading(page, "What's wrong with your car?")).toBeVisible();
    await expect(model.locator("option")).toHaveCount(10);
    await model.selectOption("BMW X1");
    await expect(page.getByRole("heading", { name: "Part numbers: BMW X1" })).toBeVisible();
    await page.getByRole("button", { name: "Motorcycle", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Part numbers: BMW R 1300 GS" })).toBeVisible();
  });

  test("a short parts list says which numbers are missing", async ({ page }) => {
    await page.getByRole("button", { name: "Car", exact: true }).click();
    await page.getByRole("combobox", { name: "Model", exact: true }).selectOption("BMW X3");
    const numbers = page.locator("#parts");
    await expect(numbers).toContainText("No number yet for: Headlight, Front brake, Front tyre, Oil filter, Rear tyre.");
    await page.getByRole("region", { name: "Pick a part" }).getByRole("button", { name: "Rear brake" }).click();
    await expect(numbers).not.toContainText("No number yet");
  });

  test("an electric car offers no oil filter", async ({ page }) => {
    await page.getByRole("button", { name: "Car", exact: true }).click();
    const oil = page.getByRole("region", { name: "Pick a part" }).getByRole("button", { name: "Oil filter" });
    await expect(oil).toBeVisible();
    for (const name of ["Tesla Model Y", "Skoda Elroq"]) {
      await page.getByRole("combobox", { name: "Model", exact: true }).selectOption(name);
      await expect(page.getByRole("heading", { name: `Part numbers: ${name}` })).toBeVisible();
      await expect(oil).toHaveCount(0);
    }
  });

  test("the model year changes the part numbers", async ({ page }) => {
    await page.getByRole("combobox", { name: "Model", exact: true }).selectOption("Kawasaki Z 900");
    const numbers = page.locator("#parts");
    const years = numbers.getByRole("group", { name: "Model year" }).getByRole("button");
    await expect(years).toHaveCount(2);
    const other = years.and(page.locator('[aria-pressed="false"]'));
    const name = (await other.textContent())!;
    const before = await numbers.getByRole("listitem").allTextContents();
    await other.click();
    await expect(years.filter({ hasText: name })).toHaveAttribute("aria-pressed", "true");
    expect(await numbers.getByRole("listitem").allTextContents()).not.toEqual(before);
  });

  test("the parts list shows one part, then all again", async ({ page }) => {
    const parts = page.getByRole("region", { name: "Pick a part" });
    const brake = parts.getByRole("button", { name: "Front brake" });
    await brake.click();
    await expect(brake).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("heading", { name: "Part numbers: BMW R 1300 GS, Front brake" })).toBeVisible();
    await expect(page.locator("figcaption")).toContainText("Front brake");
    await parts.getByRole("button", { name: "All parts" }).click();
    await expect(brake).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator("figcaption")).toBeEmpty();
  });

  test("a click on the 3D model picks that part", async ({ page }) => {
    const picture = page.locator("canvas");
    await expect(page.locator("svg.part-lines")).toHaveAttribute("data-drawn", ""); // the model is there
    const { width, height } = (await picture.boundingBox())!;
    await picture.click({ position: { x: width * 0.5, y: height * 0.58 } }); // the engine
    await expect(page.locator("figcaption a")).toHaveText("Oil filter");
  });

  test("the arrows turn the vehicle", async ({ page }) => {
    const picture = page.locator("canvas");
    await expect(page.locator("svg.part-lines")).toHaveAttribute("data-drawn", "");
    for (const name of ["Turn left", "Turn right"]) {
      const before = await picture.screenshot();
      await page.getByRole("button", { name }).click();
      await expect.poll(async () => (await picture.screenshot()).equals(before)).toBe(false);
      await page.waitForTimeout(800); // the turn takes less than this
    }
  });
});

test.describe("typing a report", () => {
  test.beforeEach(({ page }) => openWithPicture(page));

  test("nothing can be sent without words", async ({ page }) => {
    const send = page.getByRole("button", { name: "Send", exact: true });
    await expect(send).toBeDisabled();
    await problemBox(page).fill("   ");
    await expect(send).toBeDisabled();
    await problemBox(page).fill("x");
    await expect(send).toBeEnabled();
  });

  test("a safety problem goes to a person and shows the part", async ({ page }) => {
    await report(page, "My front brake feels soft");
    await expect(heading(page, "A person is taking over")).toBeVisible();
    await expect(page.getByText("Affected: Front brake").filter({ visible: true })).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Talk to Nico" })).toBeHidden();
    await page.getByRole("button", { name: "Report another problem" }).click();
    await expect(heading(page, "What's wrong with your bike?")).toBeVisible();
    await expect(problemBox(page)).toHaveValue("");
  });

  test("without front or rear both brakes are marked", async ({ page }) => {
    await report(page, "My brakes feel soft");
    await expect(page.getByText("Affected: Brakes").filter({ visible: true })).toHaveCount(1);
  });

  for (const [text, title] of [
    ["I can't change my password", "Your report is with support"],
    ["I love the new map", "Thanks for your feedback"],
    ["SORTING DOWN", "A person is taking over"],
  ]) {
    test(`"${text}" ends with "${title}"`, async ({ page }) => {
      await report(page, text);
      await expect(heading(page, title)).toBeVisible();
    });
  }

  test("while it is checked, the page says so", async ({ page }) => {
    let answer = () => {};
    const wait = new Promise<void>((done) => (answer = done));
    await page.route("**/api/triage", async (route) => {
      await wait;
      await route.continue();
    });
    await report(page, "I can't change my password");
    await expect(page.getByText("One moment, I'm checking that…")).toBeVisible();
    await expect(page.getByRole("button", { name: "Send", exact: true })).toBeDisabled();
    answer();
    await expect(heading(page, "Your report is with support")).toBeVisible();
  });

  test("a failed send keeps the text for another try", async ({ page }) => {
    await page.route("**/api/triage", (route) => route.abort(), { times: 1 });
    await report(page, "I can't change my password");
    await expect(heading(page, "Your report was not sent")).toBeVisible();
    await expect(problemBox(page)).toHaveValue("I can't change my password");
    await page.getByRole("button", { name: "Send", exact: true }).click();
    await expect(heading(page, "Your report is with support")).toBeVisible();
  });

  test("a report that was saved, but not answered, is not saved twice", async ({ page }) => {
    const text = unique("I can't change my password");
    // The server gets the first report, but its answer never reaches the rider.
    await page.route("**/api/triage", async (route) => { await route.fetch(); await route.abort(); }, { times: 1 });
    await report(page, text);
    await expect(heading(page, "Your report was not sent")).toBeVisible();
    await page.getByRole("button", { name: "Send", exact: true }).click();
    await expect(heading(page, "Your report is with support")).toBeVisible();
    const { tickets } = await (await page.request.get("/api/tickets")).json();
    expect(tickets.filter((ticket: { text: string }) => ticket.text === text)).toHaveLength(1);
  });

  test("it works with the keyboard alone", async ({ page }) => {
    await problemBox(page).focus();
    await page.keyboard.type("I can't change my password");
    await page.getByRole("button", { name: "Send", exact: true }).focus();
    await page.keyboard.press("Enter");
    await expect(heading(page, "Your report is with support")).toBeVisible();
  });
});

test.describe("the call button", () => {
  // A stand-in for the microphone. The test server has no ElevenLabs key, so no call is ever made.
  const microphone = (page: Page, allowed: boolean) =>
    page.addInitScript((allowed) => {
      MediaDevices.prototype.getUserMedia = async () => {
        if (!allowed) throw new DOMException("refused", "NotAllowedError");
        return new MediaStream();
      };
    }, allowed);

  test("without a microphone it points to typing", async ({ page }) => {
    await microphone(page, false);
    await openWithPicture(page);
    await page.getByRole("button", { name: "Talk to Nico" }).click();
    await expect(page.getByText("The app can't use your microphone.")).toBeVisible();
    await expect(problemBox(page)).toBeVisible();
  });

  test("without the voice service it points to typing", async ({ page }) => {
    await microphone(page, true);
    await openWithPicture(page);
    await page.getByRole("button", { name: "Talk to Nico" }).click();
    await expect(page.getByText("Voice isn't available right now.")).toBeVisible();
    await expect(problemBox(page)).toBeVisible();
  });

  test("a call that is connecting hides the form and can be ended", async ({ page }) => {
    await microphone(page, true);
    await page.route("**/api/voice/session", () => {}); // never answers
    await openWithPicture(page);
    await page.getByRole("button", { name: "Talk to Nico" }).click();
    await expect(page.getByText("Connecting…")).toBeVisible();
    await expect(problemBox(page)).toBeHidden();
    await page.getByRole("button", { name: "End call" }).click();
    await expect(problemBox(page)).toBeVisible();
  });
});

test("the server takes a report that is sent while the page closes", async ({ page }) => {
  // A call needs ElevenLabs, so this sends the report in the same way as sendLastReport.
  const text = unique("My front brake feels soft");
  await page.goto("/");
  await page.evaluate((text) => {
    addEventListener("pagehide", () => {
      navigator.sendBeacon("/api/triage", new Blob([JSON.stringify({ text })], { type: "application/json" }));
    });
  }, text);
  await page.goto("/dashboard");
  await expect(page.getByRole("button", { name: text })).toBeVisible();
});

test.describe("a German browser", () => {
  test.use({ locale: "de-DE" });
  test("starts in German", async ({ page }) => {
    await openWithPicture(page);
    await expect(heading(page, "Was stimmt mit deinem Motorrad nicht?")).toBeVisible();
  });
});
