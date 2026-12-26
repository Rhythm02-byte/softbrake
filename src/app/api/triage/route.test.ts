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

  it("marks only the end the rider named, and still sends it to a person", async () => {
    triageAnswers({ category: "safety", urgency: "high", language: "en", summary: "x", safety_terms: ["brakes"] });
    const reply = await (await report("My front brake feels soft")).json();
    expect(reply).toMatchObject({ route: "escalate", parts: ["brake_front"] });
    expect(ticketStore().get(reply.ticket_id)?.parts).toEqual(["brake_front"]);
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

  describe("a report sent twice", () => {
    const id = "3f0c1a52-7b8d-4e1f-9a2b-0c1d2e3f4a5b";
    const send = (text: string, id: unknown) => post(JSON.stringify({ text, id }));
    const waiting = (text: string) => ticketStore().list().filter((ticket) => ticket.text === text);

    it("is saved once, with the same answer", async () => {
      const text = "The app logs me out";
      const triage = { category: "account", urgency: "low", language: "en", summary: "x", safety_terms: [] };
      triageAnswers(triage);
      const first = await (await send(text, id)).json();
      triageAnswers({ ...triage, urgency: "high" });
      const second = await send(text, id);
      expect(second.status).toBe(201);
      expect(await second.json()).toEqual(first);
      expect(first.ticket_id).toBe(id);
      expect(waiting(text)).toHaveLength(1);
    });

    it("is saved once even if both arrive at the same time", async () => {
      vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
      const other = id.replace("3f", "4f");
      const replies = await Promise.all([send("Both at once", other), send("Both at once", other)]);
      expect(replies.map(({ status }) => status)).toEqual([201, 201]);
      expect(waiting("Both at once")).toHaveLength(1);
    });

    it("is a new report if support has already resolved the first one", async () => {
      vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
      const other = id.replace("3f", "6f");
      await send("It happened again", other);
      ticketStore().move(other, "open", "picked_up");
      ticketStore().move(other, "picked_up", "resolved");
      const reply = await (await send("It happened again", other)).json();
      expect(reply.ticket_id).not.toBe(other);
      expect(ticketStore().get(reply.ticket_id)?.status).toBe("open");
    });

    it("never gets the answer to another report", async () => {
      vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
      const other = id.replace("3f", "5f");
      await send("First words", other);
      expect((await send("Other words", other)).status).toBe(409);
    });

    it("is accepted, and found again, if it contains half an emoji", async () => {
      vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
      const other = id.replace("3f", "7f");
      const replies = [await send("Soft brake \ud83d", other), await send("Soft brake \ud83d", other)];
      expect(replies.map(({ status }) => status)).toEqual([201, 201]);
      expect((await replies[1].json()).ticket_id).toBe(other);
    });

    it("is saved under a new id if its own is broken", async () => {
      vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
      const reply = await (await send("Broken id", "1 OR 1")).json();
      expect(reply.ticket_id).not.toBe("1 OR 1");
      expect(ticketStore().get(reply.ticket_id)?.text).toBe("Broken id");
    });
  });

  it("rejects text that is too long for the triage service", async () => {
    expect((await report("x".repeat(4001))).status).toBe(400);
  });
});
