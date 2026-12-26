// What a ticket looks like. Shared by the server and the dashboard.
import type { Part } from "./parts";
import type { TriageOutcome } from "./triage";

export type Status = "open" | "picked_up" | "resolved";
export type TranscriptLine = {
  role: "user" | "agent";
  text: string;
  /** When the sentence was finished, as an ISO date. Used to measure how long a call takes. */
  at?: string;
};

export type NewTicket = TriageOutcome & {
  /** Chosen by the rider's browser, so that a report sent twice is saved once. */
  id?: string;
  text: string;
  parts: Part[];
};

export type Ticket = Omit<NewTicket, "id"> & {
  id: string;
  created_at: string;
  status: Status;
  picked_up_at: string | null;
  resolved_at: string | null;
  /** Name and year as the rider said them, if they did. */
  vehicle: string | null;
  /** Empty for typed reports. */
  transcript: TranscriptLine[];
};

/** What support can do with a ticket in each status. The second one undoes a mistake. */
export const MOVES: Record<Status, { to: Status; label: string }[]> = {
  open: [{ to: "picked_up", label: "Pick up" }],
  picked_up: [
    { to: "resolved", label: "Mark as resolved" },
    { to: "open", label: "Put back in the queue" },
  ],
  resolved: [{ to: "picked_up", label: "Reopen" }],
};

export type TicketList = { now: string; tickets: Ticket[] };
