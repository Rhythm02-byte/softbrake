import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ticketStore } from "@/lib/tickets";
import { POST } from "./route";

const escalate = (id: string) =>
  POST(new Request("http://localhost/", { method: "POST" }), { params: Promise.resolve({ id }) });

beforeEach(() => void vi.stubEnv("TICKETS_DB", ":memory:"));
afterEach(() => void vi.unstubAllEnvs());

it("sends an existing ticket to a person", async () => {
  const { id } = ticketStore().create({
    text: "x",
    triage: null,
    route: "support_queue",
    parts: [],
  });
  expect((await escalate(id)).status).toBe(200);
  expect(ticketStore().get(id)?.route).toBe("escalate");
});

it("answers 404 for a ticket that does not exist", async () => {
  expect((await escalate("nope")).status).toBe(404);
});
