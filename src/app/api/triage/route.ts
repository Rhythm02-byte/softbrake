import { partsFor } from "@/lib/parts";
import { ticketStore } from "@/lib/tickets";
import { triageText } from "@/lib/triage";
import type { TriageReply } from "@/lib/triage-reply";

const MAX_LENGTH = 4000; // the triage service's own limit

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const text = (body as { text?: unknown } | null)?.text;
  if (typeof text !== "string" || !text.trim() || text.trim().length > MAX_LENGTH) {
    return Response.json(
      { error: `text must be between 1 and ${MAX_LENGTH} characters` },
      { status: 400 },
    );
  }

  const { triage, route } = await triageText(text.trim());
  const parts = triage ? partsFor(triage.category, triage.safety_terms) : [];

  try {
    const ticket = ticketStore().create({ text: text.trim(), triage, route, parts });
    const reply: TriageReply = {
      ticket_id: ticket.id,
      route,
      parts,
      category: triage?.category ?? null,
      urgency: triage?.urgency ?? null,
      safety_terms: triage?.safety_terms ?? [],
      summary: triage?.summary ?? null,
    };
    return Response.json(reply, { status: 201 });
  } catch (error) {
    // No ticket means nobody will see it, so the rider must be told it did not go through.
    console.error("Could not save the ticket:", error);
    return Response.json({ error: "the ticket could not be saved" }, { status: 500 });
  }
}
