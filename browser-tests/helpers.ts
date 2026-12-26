import { expect, type Page } from "@playwright/test";
import type { Ticket } from "../src/lib/ticket";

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
export const LONG_WORD = [ticket(6, { triage: null, parts: [], text: "https://photos.example.com/share/AF1QipNxk3ZbL9rVt7QmW2sYcHdE8uJgKfP4oTiRaXvB6nMw0lSqCzD5yUeGhI1j" })];

/** The dashboard with made-up reports in every state. */
export async function openDashboard(page: Page, tickets = TICKETS) {
  await page.route("**/api/tickets", (route) =>
    route.fulfill({ json: { now: "2026-12-26T10:00:00Z", tickets } }),
  );
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: /^Needs a person/ })).toBeVisible();
}
