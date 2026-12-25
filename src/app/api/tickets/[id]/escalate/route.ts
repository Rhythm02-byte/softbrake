import { ticketStore } from "@/lib/tickets";

/** Hands a ticket to a person, whatever route it had. Safe to call twice. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    if (!ticketStore().escalate(id)) {
      return Response.json({ error: "no such ticket" }, { status: 404 });
    }
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Could not escalate the ticket:", error);
    return Response.json({ error: "the ticket could not be escalated" }, { status: 500 });
  }
}
