import type { TranscriptLine } from "@/lib/ticket";
import { ticketStore } from "@/lib/tickets";

const MAX_LINES = 200; // far more than a 3-minute call can have
const MAX_LENGTH = 4000;

function isLine(value: unknown): value is TranscriptLine {
  const line = value as Partial<TranscriptLine> | null;
  return (
    (line?.role === "user" || line?.role === "agent") &&
    typeof line.text === "string" &&
    line.text.length <= MAX_LENGTH
  );
}

/** Saves what was said in the call so far: { lines }. Replaces the earlier version. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { lines?: unknown } | null;
  const lines = body?.lines;
  if (!Array.isArray(lines) || lines.length > MAX_LINES || !lines.every(isLine)) {
    return Response.json({ error: "not a transcript" }, { status: 400 });
  }
  const saved = ticketStore().setTranscript(
    id,
    lines.map(({ role, text }) => ({ role, text })),
  );
  return saved
    ? Response.json({ ok: true })
    : Response.json({ error: "no such ticket" }, { status: 404 });
}
