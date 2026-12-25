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

export const sendReport = (text: string) => post<TriageReply>("/api/triage", { text });
export const escalateTicket = (id: string) =>
  post<{ ok: true }>(`/api/tickets/${encodeURIComponent(id)}/escalate`);
export const saveTranscript = (id: string, lines: TranscriptLine[]) =>
  post<{ ok: true }>(`/api/tickets/${encodeURIComponent(id)}/transcript`, { lines });
export const saveVehicle = (id: string, vehicle: string) =>
  post<{ ok: true }>(`/api/tickets/${encodeURIComponent(id)}/vehicle`, { vehicle });
export const voiceToken = () => post<{ token: string }>("/api/voice/session");
