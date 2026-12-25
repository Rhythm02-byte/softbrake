import { ticketStore } from "@/lib/tickets";

const MAX_LENGTH = 200;

/** Saves which bike a report is about, as the rider said it: { bike }. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { bike?: unknown } | null;
  const bike = typeof body?.bike === "string" ? body.bike.trim() : "";
  if (!bike || bike.length > MAX_LENGTH) {
    return Response.json({ error: `bike must be 1 to ${MAX_LENGTH} characters` }, { status: 400 });
  }
  return ticketStore().setBike(id, bike)
    ? Response.json({ ok: true })
    : Response.json({ error: "no such ticket" }, { status: 404 });
}
