import { partsFor } from "@/lib/parts";
import type { Ticket } from "@/lib/ticket";
import { ticketStore } from "@/lib/tickets";
import { triageText } from "@/lib/triage";
import type { TriageReply } from "@/lib/triage-reply";
import { narrowToEnd } from "@/lib/which-end";

const MAX_LENGTH = 4000; // the triage service's own limit
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function saved(ticket: Ticket, text: string) {
  // The same id with other words is not a second try. Never answer it with someone else's report.
  if (ticket.text !== text) {
    return Response.json({ error: "this id belongs to another report" }, { status: 409 });
  }
  const { triage } = ticket;
  const reply: TriageReply = {
    ticket_id: ticket.id,
    route: ticket.route,
    parts: ticket.parts,
    category: triage?.category ?? null,
    urgency: triage?.urgency ?? null,
    safety_terms: triage?.safety_terms ?? [],
    summary: triage?.summary ?? null,
  };
  return Response.json(reply, { status: 201 });
}

/** Files a report: { text, id? }. Sent twice with the same id, it is saved once. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { text?: unknown; id?: unknown } | null;
  // Half an emoji can't be stored as it is. Replaced here, the saved words stay equal to the sent ones.
  const text = typeof body?.text === "string" ? body.text.trim().toWellFormed() : "";
  if (!text || text.length > MAX_LENGTH) {
    return Response.json(
      { error: `text must be between 1 and ${MAX_LENGTH} characters` },
      { status: 400 },
    );
  }
  // A report counts more than its id: with a broken one it is saved under a new id.
  let id = typeof body?.id === "string" && UUID.test(body.id) ? body.id : undefined;

  try {
    const earlier = id && ticketStore().get(id);
    // Nobody looks at a resolved report any more, so then the same words are a new one.
    if (earlier && earlier.status === "resolved" && earlier.text === text) id = undefined;
    else if (earlier) return saved(earlier, text);
  } catch (error) {
    console.error("Could not look for an earlier report:", error);
  }

  const { triage, route } = await triageText(text);
  const parts = triage ? narrowToEnd(partsFor(triage.category, triage.safety_terms), text) : [];

  try {
    return saved(ticketStore().create({ id, text, triage, route, parts }), text);
  } catch (error) {
    // No ticket means nobody will see it, so the rider must be told it did not go through.
    console.error("Could not save the ticket:", error);
    return Response.json({ error: "the ticket could not be saved" }, { status: 500 });
  }
}
