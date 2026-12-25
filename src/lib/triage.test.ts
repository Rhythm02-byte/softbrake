import { createServer, type RequestListener, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { triageText } from "./triage";

const GOOD = {
  category: "app_bug",
  urgency: "low",
  language: "en",
  summary: "The app shows the wrong screen.",
  safety_terms: [],
  model: "test",
  latency_ms: 1,
};
const ESCALATED = { triage: null, route: "escalate" };

let server: Server | undefined;

/** A real local server, so timeouts and broken connections behave as they would in use. */
async function serve(listener: RequestListener): Promise<string> {
  server = createServer(listener);
  await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}
const json = (body: unknown, status = 200) =>
  serve((_, response) => response.writeHead(status).end(JSON.stringify(body)));

beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => {
  vi.restoreAllMocks();
  server?.closeAllConnections();
  server?.close();
});

describe("triageText", () => {
  it("returns the sorted ticket and its route", async () => {
    const { triage, route } = await triageText("wrong screen", { url: await json(GOOD) });
    expect(route).toBe("support_queue");
    expect(triage).toMatchObject({ category: "app_bug", urgency: "low" });
  });

  it("escalates on a safety term even if the model saw no danger", async () => {
    const url = await json({ ...GOOD, safety_terms: ["brakes"] });
    expect((await triageText("brakes", { url })).route).toBe("escalate");
  });

  it.each([500, 502, 503, 422])("escalates when the service answers %i", async (status) => {
    expect(await triageText("x", { url: await json(GOOD, status) })).toEqual(ESCALATED);
  });

  it("escalates when the service is not running", async () => {
    const url = await json(GOOD);
    await new Promise((resolve) => server!.close(resolve));
    expect(await triageText("x", { url })).toEqual(ESCALATED);
  });

  it("escalates when the service is too slow", async () => {
    const url = await serve(() => {});
    expect(await triageText("x", { url, timeoutMs: 50 })).toEqual(ESCALATED);
  });

  it("escalates when the answer starts but never finishes", async () => {
    const url = await serve((_, response) => void response.writeHead(200).write('{"category":'));
    expect(await triageText("x", { url, timeoutMs: 50 })).toEqual(ESCALATED);
  });

  it.each([
    ["not JSON", "oops"],
    ["an unknown category", { ...GOOD, category: "billing" }],
    ["an unknown urgency", { ...GOOD, urgency: "urgent" }],
    ["no safety_terms", { ...GOOD, safety_terms: undefined }],
    ["null", null],
  ])("escalates when the answer has %s", async (_, body) => {
    expect(await triageText("x", { url: await json(body) })).toEqual(ESCALATED);
  });

  it("escalates when TRIAGE_URL is not a valid address", async () => {
    expect(await triageText("x", { url: "nonsense" })).toEqual(ESCALATED);
  });
});
