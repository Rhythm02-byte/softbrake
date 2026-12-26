import { expect, test, type Page } from "@playwright/test";
import type { Ticket } from "../src/lib/ticket";
import { openWithPicture, report } from "./helpers";

const ticket = (id: number, change: Partial<Ticket>): Ticket => ({
  id: String(id),
  created_at: "2026-12-26T09:58:00Z",
  text: "My front brake feels soft when I pull the lever.",
  route: "escalate",
  parts: ["brake_front", "brake_rear"],
  status: "open",
  picked_up_at: null,
  resolved_at: null,
  vehicle: "Kawasaki Z 900",
  transcript: [],
  triage: {
    category: "safety",
    urgency: "high",
    language: "en",
    summary: "Front brake lever feels soft",
    safety_terms: ["brakes"],
  },
  ...change,
});

// The same reports in every picture, including one that was not sorted.
const TICKETS: Ticket[] = [
  ticket(1, {
    transcript: [
      { role: "agent", text: "Hi, I'm Nico, an AI assistant. What's wrong?" },
      { role: "user", text: "My front brake feels soft when I pull the lever." },
    ],
  }),
  ticket(2, { triage: null, parts: [], text: "The app logs me out every time I start the engine." }),
  ticket(3, { route: "support_queue", status: "picked_up", picked_up_at: "2026-12-26T09:59:00Z", parts: [] }),
  ticket(4, { route: "product_backlog", parts: [] }),
  ticket(5, { status: "resolved", resolved_at: "2026-12-26T09:59:30Z" }),
];

/** For example a pasted link. */
const LONG_WORD = [ticket(6, { triage: null, parts: [], text: "https://photos.example.com/share/AF1QipNxk3ZbL9rVt7QmW2sYcHdE8uJgKfP4oTiRaXvB6nMw0lSqCzD5yUeGhI1j" })];

async function openDashboard(page: Page, tickets = TICKETS) {
  await page.route("**/api/tickets", (route) =>
    route.fulfill({ json: { now: "2026-12-26T10:00:00Z", tickets } }),
  );
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: /^Needs a person/ })).toBeVisible();
}

const PAGES: Record<string, (page: Page) => Promise<void>> = {
  rider: (page) => openWithPicture(page),
  "rider-part": async (page) => {
    await openWithPicture(page);
    await page.getByRole("button", { name: "Front brake" }).click();
  },
  "rider-sent": async (page) => {
    await openWithPicture(page);
    await report(page, "My front brake feels soft");
    await expect(page.getByRole("button", { name: "Report another problem" })).toBeVisible();
  },
  "rider-sent-turned": async (page) => {
    await openWithPicture(page);
    await page.getByRole("combobox", { name: "Model", exact: true }).selectOption("Kawasaki Z 900");
    await report(page, "My front brake feels soft");
    await expect(page.getByRole("button", { name: "Report another problem" })).toBeVisible();
    const line = page.locator("svg.part-lines g:last-child path").first();
    for (let i = 0; i < 3; i++) {
      // Again until it moves: a click does nothing while the motorcycle is still loading.
      await expect(async () => {
        const before = await line.getAttribute("d", { timeout: 1000 });
        await page.getByRole("button", { name: "Turn left" }).click();
        await expect(line).not.toHaveAttribute("d", before!, { timeout: 1000 });
      }).toPass();
    }
  },
  "rider-german-car": async (page) => {
    await openWithPicture(page);
    await page.getByRole("button", { name: "Deutsch (DE)" }).click();
    await page.getByRole("button", { name: "Auto", exact: true }).click();
  },
  bike: (page) => openWithPicture(page, "/bike"),
  dashboard: (page) => openDashboard(page),
  "dashboard-report": async (page) => {
    await openDashboard(page);
    await page.getByRole("button", { name: /^Front brake/ }).first().click();
  },
  "dashboard-long-word": async (page) => {
    await openDashboard(page, LONG_WORD);
    await page.getByRole("button", { name: /photos.example.com/ }).click();
  },
};

for (const [name, open] of Object.entries(PAGES)) {
  for (const width of [375, 768, 1440]) {
    test(`${name} at ${width}px`, async ({ page }, info) => {
      await page.setViewportSize({ width, height: width === 1440 ? 900 : width === 768 ? 1024 : 812 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await open(page);
      if (await page.locator("canvas").count()) {
        await expect(page.locator("svg.part-lines")).toHaveAttribute("data-drawn", "", { timeout: 20_000 });
        await page.waitForTimeout(500); // the last frame
      }
      await page.screenshot({
        path: `screenshots/${name}-${width}-${info.project.name}.png`,
        fullPage: true,
        style: "nextjs-portal { display: none }", // the development badge
      });

      const problems = await page.evaluate(() => {
        const found: string[] = [];
        const wide = document.documentElement.scrollWidth - innerWidth;
        if (wide > 0) found.push(`the page scrolls sideways by ${wide}px`);
        const label = (e: Element) =>
          `${e.tagName.toLowerCase()} "${(e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 40)}"`;
        for (const element of document.querySelectorAll<HTMLElement>("body *:not(nextjs-portal, script, style)")) {
          const box = element.getBoundingClientRect();
          if (!box.width || !box.height || element.closest("svg")) continue;
          if (box.right > innerWidth + 1 || box.left < -1) found.push(`${label(element)} sticks out of the page`);
          if (element.matches("button, select, a, textarea") && box.height < 43.5)
            found.push(`${label(element)} is only ${Math.round(box.height)}px high`);
          const ownText = [...element.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim());
          if (ownText && parseFloat(getComputedStyle(element).fontSize) < 16)
            found.push(`${label(element)} has text under 16px`);
          if (element.scrollWidth > element.clientWidth + 1 && ownText && element.clientWidth)
            found.push(`${label(element)} is cut off or runs over`);
        }
        // Every line of text, and every button, as boxes on the page.
        const solid: { name: string; box: DOMRect }[] = [];
        const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (texts.nextNode()) {
          const node = texts.currentNode as Text;
          if (!node.data.trim() || !node.parentElement?.checkVisibility()) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          for (const box of range.getClientRects()) solid.push({ name: `the text "${node.data.trim().slice(0, 40)}"`, box });
          const emergency = node.data.match(/Call\s112|die\s112\san/);
          if (emergency) {
            range.setStart(node, emergency.index!);
            range.setEnd(node, emergency.index! + emergency[0].length);
            const lines = new Set([...range.getClientRects()].map((box) => Math.round(box.top)));
            if (lines.size > 1) found.push(`"${emergency[0]}" is split over two lines`);
          }
        }
        for (const button of document.querySelectorAll("button")) solid.push({ name: label(button), box: button.getBoundingClientRect() });

        if (location.pathname === "/" && !/Call\s112|die\s112\san/.test(document.body.innerText)) found.push("the 112 notice is missing");

        // The line from a part to its label must not run through anything on its way.
        const crossed = new Set<string>();
        for (const line of document.querySelectorAll<SVGPathElement>("svg.part-lines g:last-child path")) {
          const origin = line.ownerSVGElement!.getBoundingClientRect();
          for (let at = 0; at < line.getTotalLength(); at += 2) {
            const point = line.getPointAtLength(at);
            const [x, y] = [point.x + origin.x, point.y + origin.y];
            for (const { name, box } of solid)
              if (x > box.left && x < box.right && y > box.top && y < box.bottom) crossed.add(name);
          }
        }
        if (crossed.size) found.push(`the part line runs through ${crossed.size} things: ${[...crossed].slice(0, 3).join(", ")}`);
        return found;
      });
      expect(problems).toEqual([]);
    });
  }
}
