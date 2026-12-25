// Ticket storage in a local SQLite file. Server only.
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Part } from "./parts";
import type { Route } from "./routing";
import type { Triage, TriageOutcome } from "./triage";

export type Ticket = TriageOutcome & {
  id: string;
  created_at: string;
  text: string;
  parts: Part[];
};

export type NewTicket = Omit<Ticket, "id" | "created_at">;

export class TicketStore {
  private db: DatabaseSync;

  constructor(path: string) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS tickets (
        id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        text TEXT NOT NULL,
        route TEXT NOT NULL,
        parts TEXT NOT NULL,  -- JSON list
        triage TEXT           -- JSON object, NULL if the triage service failed
      )
    `);
  }

  create(ticket: NewTicket): Ticket {
    const saved = { id: randomUUID(), created_at: new Date().toISOString(), ...ticket };
    this.db
      .prepare(
        "INSERT INTO tickets (id, created_at, text, route, parts, triage) VALUES (?, ?, ?, ?, ?, ?)",
      )
      .run(
        saved.id,
        saved.created_at,
        saved.text,
        saved.route,
        JSON.stringify(saved.parts),
        saved.triage && JSON.stringify(saved.triage),
      );
    return saved;
  }

  /** Sends a ticket to a person. False if there is no such ticket. */
  escalate(id: string): boolean {
    return (
      this.db.prepare("UPDATE tickets SET route = 'escalate' WHERE id = ?").run(id).changes === 1
    );
  }

  get(id: string): Ticket | null {
    const row = this.db.prepare("SELECT * FROM tickets WHERE id = ?").get(id);
    if (!row) return null;
    return {
      id: row.id as string,
      created_at: row.created_at as string,
      text: row.text as string,
      route: row.route as Route,
      parts: JSON.parse(row.parts as string) as Part[],
      triage: row.triage === null ? null : (JSON.parse(row.triage as string) as Triage),
    };
  }
}

let store: TicketStore | undefined;

/** The app's store, opened on first use so that building the app needs no database. */
export function ticketStore(): TicketStore {
  store ??= new TicketStore(process.env.TICKETS_DB || "data/tickets.db");
  return store;
}
