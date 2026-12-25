import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import type { Route, Urgency } from "./routing";
import { TicketStore } from "./tickets";

const add = (store: TicketStore, text: string, route: Route, urgency: Urgency | null) =>
  store.create({
    text,
    route,
    parts: [],
    triage: urgency && {
      category: "app_bug",
      urgency,
      language: "en",
      summary: text,
      safety_terms: [],
    },
  }).id;

const texts = (store: TicketStore) => store.list().map((ticket) => ticket.text);

describe("list", () => {
  it("puts escalated tickets first, then sorts by urgency, then by waiting time", () => {
    const store = new TicketStore(":memory:");
    add(store, "idea", "product_backlog", "low");
    add(store, "queue low", "support_queue", "low");
    add(store, "queue medium", "support_queue", "medium");
    add(store, "person medium", "escalate", "medium");
    add(store, "person high 1", "escalate", "high");
    add(store, "person unsorted", "escalate", null);
    add(store, "person high 2", "escalate", "high");
    expect(texts(store)).toEqual([
      "person high 1",
      "person unsorted",
      "person high 2",
      "person medium",
      "queue medium",
      "queue low",
      "idea",
    ]);
  });

  it("puts a waiting ticket above one that somebody already has", () => {
    const store = new TicketStore(":memory:");
    const taken = add(store, "taken", "escalate", "high");
    add(store, "waiting", "escalate", "medium");
    add(store, "queue", "support_queue", "high");
    store.move(taken, "open", "picked_up");
    expect(texts(store)).toEqual(["waiting", "taken", "queue"]);
  });

  it("puts resolved tickets last, whatever their urgency", () => {
    const store = new TicketStore(":memory:");
    const urgent = add(store, "urgent", "escalate", "high");
    add(store, "idea", "product_backlog", "low");
    store.move(urgent, "open", "resolved");
    expect(texts(store)).toEqual(["idea", "urgent"]);
  });
});

describe("move", () => {
  it("records when a ticket was picked up and resolved, and clears it when undone", () => {
    const store = new TicketStore(":memory:");
    const id = add(store, "x", "escalate", "high");
    expect(store.get(id)).toMatchObject({ status: "open", picked_up_at: null, resolved_at: null });
    store.move(id, "open", "picked_up");
    const pickedUp = store.get(id)!.picked_up_at;
    expect(pickedUp).toEqual(expect.any(String));
    store.move(id, "picked_up", "resolved");
    expect(store.get(id)).toMatchObject({ picked_up_at: pickedUp, resolved_at: expect.any(String) });
    store.move(id, "resolved", "picked_up");
    expect(store.get(id)).toMatchObject({ picked_up_at: pickedUp, resolved_at: null });
    store.move(id, "picked_up", "open");
    expect(store.get(id)).toMatchObject({ status: "open", picked_up_at: null });
  });

  it("lets only one of two people pick up a ticket", () => {
    const store = new TicketStore(":memory:");
    const id = add(store, "x", "escalate", "high");
    expect(store.move(id, "open", "picked_up")).toBe(true);
    expect(store.move(id, "open", "picked_up")).toBe(false);
  });
});

describe("escalate", () => {
  it("reopens a resolved ticket, so it is not overlooked", () => {
    const store = new TicketStore(":memory:");
    const id = add(store, "x", "support_queue", "low");
    store.move(id, "open", "picked_up");
    store.move(id, "picked_up", "resolved");
    store.escalate(id);
    expect(store.get(id)).toMatchObject({ route: "escalate", status: "open", resolved_at: null });
  });

  it("leaves a picked-up ticket with the person who has it", () => {
    const store = new TicketStore(":memory:");
    const id = add(store, "x", "support_queue", "low");
    store.move(id, "open", "picked_up");
    store.escalate(id);
    expect(store.get(id)).toMatchObject({ route: "escalate", status: "picked_up" });
  });
});

it("opens a ticket file from before the dashboard, and opens it again", () => {
  const folder = mkdtempSync(join(tmpdir(), "tickets-"));
  try {
    const path = join(folder, "old.db");
    const old = new DatabaseSync(path);
    old.exec(`CREATE TABLE tickets (id TEXT PRIMARY KEY, created_at TEXT NOT NULL,
      text TEXT NOT NULL, route TEXT NOT NULL, parts TEXT NOT NULL, triage TEXT)`);
    old.exec("INSERT INTO tickets VALUES ('a', '2026-12-25T20:00:00Z', 'old', 'escalate', '[]', NULL)");
    old.close();
    new TicketStore(path);
    expect(new TicketStore(path).list()).toMatchObject([
      { id: "a", text: "old", status: "open", transcript: [], triage: null, vehicle: null },
    ]);
  } finally {
    rmSync(folder, { recursive: true });
  }
});
