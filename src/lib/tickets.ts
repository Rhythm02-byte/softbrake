// Ticket storage in a local SQLite file. Server only.
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { NewTicket, Status, Ticket, TranscriptLine } from "./ticket";

const RESOLVED_SHOWN = 50;

// Most urgent first: riders who need a person, then reports nobody has picked up yet, then by
// urgency, then who has waited longest.
// A ticket the triage service could not sort has no urgency, so it counts as high.
const QUEUE_ORDER = `
  CASE route WHEN 'escalate' THEN 0 WHEN 'support_queue' THEN 1 ELSE 2 END,
  CASE status WHEN 'open' THEN 0 ELSE 1 END,
  CASE coalesce(json_extract(triage, '$.urgency'), 'high')
    WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END,
  created_at, rowid
`;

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
    // Columns added later, so that files from earlier versions keep working.
    const columns = this.db.prepare("SELECT name FROM pragma_table_info('tickets')").all();
    for (const [name, type] of [
      ["status", "TEXT NOT NULL DEFAULT 'open'"],
      ["picked_up_at", "TEXT"],
      ["resolved_at", "TEXT"],
      ["transcript", "TEXT NOT NULL DEFAULT '[]'"], // JSON list
      ["vehicle", "TEXT"],
    ]) {
      if (!columns.some((column) => column.name === name)) {
        this.db.exec(`ALTER TABLE tickets ADD COLUMN ${name} ${type}`);
      }
    }
  }

  /** Saves a report. If its id is already there, the first one stays as it is and is returned. */
  create(ticket: NewTicket): Ticket {
    const id = ticket.id ?? randomUUID();
    this.db
      .prepare(
        `INSERT INTO tickets (id, created_at, text, route, parts, triage) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT (id) DO NOTHING`,
      )
      .run(
        id,
        new Date().toISOString(),
        ticket.text,
        ticket.route,
        JSON.stringify(ticket.parts),
        ticket.triage && JSON.stringify(ticket.triage),
      );
    return this.get(id)!;
  }

  get(id: string): Ticket | null {
    const row = this.db.prepare("SELECT * FROM tickets WHERE id = ?").get(id);
    return row ? toTicket(row) : null;
  }

  /** Everything still to do, most urgent first, then the latest resolved tickets. */
  list(): Ticket[] {
    const waiting = this.db
      .prepare(`SELECT * FROM tickets WHERE status != 'resolved' ORDER BY ${QUEUE_ORDER}`)
      .all();
    const resolved = this.db
      .prepare("SELECT * FROM tickets WHERE status = 'resolved' ORDER BY resolved_at DESC LIMIT ?")
      .all(RESOLVED_SHOWN);
    return [...waiting, ...resolved].map(toTicket);
  }

  /** Sends a ticket to a person, and reopens it if it was resolved. False if there is none. */
  escalate(id: string): boolean {
    const result = this.db
      .prepare(
        `UPDATE tickets SET route = 'escalate', resolved_at = NULL,
           picked_up_at = CASE status WHEN 'resolved' THEN NULL ELSE picked_up_at END,
           status = CASE status WHEN 'resolved' THEN 'open' ELSE status END
         WHERE id = ?`,
      )
      .run(id);
    return result.changes === 1;
  }

  /** Changes the status only if it is still `from`, so two people can't both pick up a ticket. */
  move(id: string, from: Status, to: Status): boolean {
    const now = new Date().toISOString();
    const result = this.db
      .prepare(
        `UPDATE tickets SET status = :to,
           picked_up_at = CASE :to WHEN 'open' THEN NULL ELSE coalesce(picked_up_at, :now) END,
           resolved_at = CASE :to WHEN 'resolved' THEN :now ELSE NULL END
         WHERE id = :id AND status = :from`,
      )
      .run({ id, from, to, now });
    return result.changes === 1;
  }

  setVehicle(id: string, vehicle: string): boolean {
    return this.db.prepare("UPDATE tickets SET vehicle = ? WHERE id = ?").run(vehicle, id).changes === 1;
  }

  setTranscript(id: string, lines: TranscriptLine[]): boolean {
    return (
      this.db
        .prepare("UPDATE tickets SET transcript = ? WHERE id = ?")
        .run(JSON.stringify(lines), id).changes === 1
    );
  }
}

function toTicket(row: Record<string, unknown>): Ticket {
  return {
    ...(row as Pick<
      Ticket,
      "id" | "created_at" | "text" | "route" | "status" | "picked_up_at" | "resolved_at" | "vehicle"
    >),
    parts: JSON.parse(row.parts as string),
    triage: row.triage === null ? null : JSON.parse(row.triage as string),
    transcript: JSON.parse(row.transcript as string),
  };
}

let store: TicketStore | undefined;

/** The app's store, opened on first use so that building the app needs no database. */
export function ticketStore(): TicketStore {
  store ??= new TicketStore(process.env.TICKETS_DB || "data/tickets.db");
  return store;
}
