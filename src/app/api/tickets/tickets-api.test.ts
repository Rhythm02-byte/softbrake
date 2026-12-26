import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ticketStore } from "@/lib/tickets";
import { PATCH } from "./[id]/route";
import { POST as saveVehicle } from "./[id]/vehicle/route";
import { POST as saveTranscript } from "./[id]/transcript/route";
import { GET } from "./route";

// connection() only works inside a running Next.js server.
vi.mock("next/server", () => ({ connection: async () => {} }));

beforeEach(() => void vi.stubEnv("TICKETS_DB", ":memory:"));
afterEach(() => void vi.unstubAllEnvs());

const newTicket = () =>
  ticketStore().create({ text: "x", triage: null, route: "escalate", parts: [] }).id;
const at = (id: string) => ({ params: Promise.resolve({ id }) });
const request = (method: string, body: unknown) =>
  new Request("http://localhost/", { method, body: JSON.stringify(body) });
const patch = (id: string, body: unknown) => PATCH(request("PATCH", body), at(id));
const transcript = (id: string, body: unknown) => saveTranscript(request("POST", body), at(id));

it("lists the tickets with the server's time", async () => {
  const id = newTicket();
  const { now, tickets } = await (await GET()).json();
  expect(Date.parse(now)).not.toBeNaN();
  expect(tickets.map((ticket: { id: string }) => ticket.id)).toContain(id);
});

describe("PATCH /api/tickets/[id]", () => {
  it("picks up a ticket once, then answers 409", async () => {
    const id = newTicket();
    const move = { from: "open", to: "picked_up" };
    const response = await patch(id, move);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ id, status: "picked_up" });
    expect((await patch(id, move)).status).toBe(409);
  });

  it("answers 404 for a ticket that does not exist", async () => {
    expect((await patch("nope", { from: "open", to: "picked_up" })).status).toBe(404);
  });

  it.each([
    [{ from: "open", to: "resolved" }],
    [{ from: "open", to: "deleted" }],
    [{ from: "toString", to: "open" }],
    [{ to: "open" }],
    [null],
  ])("rejects %j", async (body) => {
    expect((await patch(newTicket(), body)).status).toBe(400);
  });
});

describe("POST /api/tickets/[id]/vehicle", () => {
  const vehicle = (id: string, body: unknown) => saveVehicle(request("POST", body), at(id));

  it("saves the vehicle", async () => {
    const id = newTicket();
    expect((await vehicle(id, { vehicle: " Adventure 1300, 2025 " })).status).toBe(200);
    expect(ticketStore().get(id)?.vehicle).toBe("Adventure 1300, 2025");
  });

  it("rejects an empty or very long name, and an unknown ticket", async () => {
    for (const bad of [null, {}, { vehicle: " " }, { vehicle: 1 }, { vehicle: "x".repeat(201) }]) {
      expect((await vehicle(newTicket(), bad)).status).toBe(400);
    }
    expect((await vehicle("nope", { vehicle: "x" })).status).toBe(404);
  });
});

describe("POST /api/tickets/[id]/transcript", () => {
  it("saves the lines, and only their role, text and time", async () => {
    const id = newTicket();
    const response = await transcript(id, {
      lines: [
        { role: "user", text: "hi", at: "2026-12-25T10:00:00.000Z", extra: 1 },
        { role: "agent", text: "hello" },
      ],
    });
    expect(response.status).toBe(200);
    expect(ticketStore().get(id)?.transcript).toEqual([
      { role: "user", text: "hi", at: "2026-12-25T10:00:00.000Z" },
      { role: "agent", text: "hello" },
    ]);
  });

  it("answers 404 for a ticket that does not exist", async () => {
    expect((await transcript("nope", { lines: [] })).status).toBe(404);
  });

  it.each([
    [{}],
    [{ lines: "hi" }],
    [{ lines: [null] }],
    [{ lines: [{ role: "admin", text: "x" }] }],
    [{ lines: [{ role: "user", text: "x".repeat(4001) }] }],
    [{ lines: [{ role: "user", text: "x", at: "yesterday" }] }],
    [{ lines: Array(201).fill({ role: "user", text: "x" }) }],
  ])("rejects a bad transcript", async (body) => {
    expect((await transcript(newTicket(), body)).status).toBe(400);
  });
});

describe("when the database fails", () => {
  afterEach(() => void vi.restoreAllMocks());

  it.each([
    ["the list", "list", () => GET()],
    ["a status change", "move", (id: string) => patch(id, { from: "open", to: "picked_up" })],
    ["a transcript", "setTranscript", (id: string) => transcript(id, { lines: [] })],
    ["a vehicle", "setVehicle", (id: string) => saveVehicle(request("POST", { vehicle: "x" }), at(id))],
  ] as const)("answers %s with a JSON error and logs why", async (_name, method, call) => {
    const id = newTicket();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const reason = new Error("database is locked");
    vi.spyOn(ticketStore(), method).mockImplementation(() => {
      throw reason;
    });
    const response = await call(id);
    expect(response.status).toBe(500);
    expect((await response.json()).error).toMatch(/^could not /);
    expect(log).toHaveBeenCalledWith(expect.any(String), reason);
  });
});
