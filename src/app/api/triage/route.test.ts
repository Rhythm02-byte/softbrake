import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ticketStore } from "@/lib/tickets";
import { POST } from "./route";

const post = (body: string) =>
  POST(new Request("http://localhost/api/triage", { method: "POST", body }));
const report = (text: string) => post(JSON.stringify({ text }));

const triageAnswers = (answer: object) =>
  vi.stubGlobal("fetch", vi.fn(async () => Response.json(answer)));

beforeEach(() => {
  vi.stubEnv("TICKETS_DB", ":memory:");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("POST /api/triage", () => {
  it("saves the ticket and returns its route and parts", async () => {
    const triage = {
      category: "app_bug",
      urgency: "low",
      language: "de",
      summary: "The front brake feels soft.",
      safety_terms: ["brakes"],
    };
    triageAnswers(triage);
    const response = await report("  Die Bremse fühlt sich weich an  ");
    expect(response.status).toBe(201);
    const reply = await response.json();
    expect(reply).toMatchObject({ route: "escalate", parts: ["brake_front", "brake_rear"] });
    expect(ticketStore().get(reply.ticket_id)).toMatchObject({
      text: "Die Bremse fühlt sich weich an",
      route: "escalate",
      triage,
    });
  });

  it("still saves and escalates the ticket when triage is down", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
    const response = await report("My phone won't pair");
    expect(response.status).toBe(201);
    const reply = await response.json();
    expect(reply).toMatchObject({ route: "escalate", parts: [], category: null });
    expect(ticketStore().get(reply.ticket_id)).toMatchObject({
      text: "My phone won't pair",
      route: "escalate",
      triage: null,
    });
  });

  it("reports an error, not success, when the ticket can't be saved", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
    vi.spyOn(ticketStore(), "create").mockImplementation(() => {
      throw new Error("disk full");
    });
    expect((await report("help")).status).toBe(500);
  });

  it.each(["", "not json", "null", "{}", '{"text":"   "}', '{"text":5}'])(
    "rejects %j",
    async (body) => {
      expect((await post(body)).status).toBe(400);
    },
  );

  it("rejects text that is too long for the triage service", async () => {
    expect((await report("x".repeat(4001))).status).toBe(400);
  });
});
