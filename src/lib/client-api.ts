// Calls from the rider's browser to our own server.
import type { TranscriptLine } from "./ticket";
import type { TriageReply } from "./triage-reply";

// A little longer than the server waits for triage, so its fail-safe answer gets through.
const TIMEOUT_MS = 20_000;

async function post<T>(path: string, body?: object): Promise<T> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`${path} answered ${response.status}`);
  return (await response.json()) as T;
}

// Reports without an answer yet, with their ids. Sending the same words again uses the same id, so a
// report that was saved although its answer got lost does not become a second ticket.
const unanswered = new Map<string, string>();

function reportId(text: string): string {
  const id = unanswered.get(text) ?? newId();
  unanswered.set(text, id);
  return id;
}

/** crypto.randomUUID is missing on pages opened over plain http, such as on a phone in the same Wi-Fi. */
function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})/, "$1-$2-$3-$4-");
}

export async function sendReport(words: string): Promise<TriageReply> {
  const text = words.trim();
  const reply = await post<TriageReply>("/api/triage", { id: reportId(text), text });
  unanswered.delete(text); // the same problem can come up again later, as a new report
  return reply;
}

/**
 * For the moment the page closes: the browser still delivers it, but nobody can read the answer.
 * A report that was already on its way keeps its id, so it is not saved twice.
 */
export function sendLastReport(words: string) {
  const text = words.trim().slice(0, 4000); // the server refuses more, and nobody could shorten it now
  const body = new Blob([JSON.stringify({ id: reportId(text), text })], { type: "application/json" });
  if (!navigator.sendBeacon("/api/triage", body)) console.error("The last report was not sent");
}

export const escalateTicket = (id: string) =>
  post<{ ok: true }>(`/api/tickets/${encodeURIComponent(id)}/escalate`);
export const saveTranscript = (id: string, lines: TranscriptLine[]) =>
  post<{ ok: true }>(`/api/tickets/${encodeURIComponent(id)}/transcript`, { lines });
export const saveVehicle = (id: string, vehicle: string) =>
  post<{ ok: true }>(`/api/tickets/${encodeURIComponent(id)}/vehicle`, { vehicle });
export const voiceToken = () => post<{ token: string }>("/api/voice/session");
