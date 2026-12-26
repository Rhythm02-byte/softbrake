import { answerOrError } from "@/lib/answer";
import type { TranscriptLine } from "@/lib/ticket";
import { ticketStore } from "@/lib/tickets";

const MAX_LINES = 200; // far more than a 3-minute call can have
const MAX_LENGTH = 4000;
const ISO_DATE = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;

function isLine(value: unknown): value is TranscriptLine {
  const line = value as Partial<TranscriptLine> | null;
  return (
    (line?.role === "user" || line?.role === "agent") &&
    typeof line.text === "string" &&
    line.text.length <= MAX_LENGTH &&
    (line.at === undefined || (typeof line.at === "string" && ISO_DATE.test(line.at)))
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
  return answerOrError("save the transcript", () =>
    ticketStore().setTranscript(
      id,
      lines.map(({ role, text, at }) => ({ role, text, ...(at && { at }) })),
    )
      ? Response.json({ ok: true })
      : Response.json({ error: "no such ticket" }, { status: 404 }),
  );
}
