import { answerOrError } from "@/lib/answer";
import { MOVES, type Status } from "@/lib/ticket";
import { ticketStore } from "@/lib/tickets";

/** Changes a ticket's status: { from, to }. 409 if someone else changed it first. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { from?: unknown; to?: unknown } | null;
  const from = body?.from;
  const allowed =
    typeof from === "string" && Object.hasOwn(MOVES, from) ? MOVES[from as Status] : [];
  const move = allowed.find(({ to }) => to === body?.to);
  if (!move) return Response.json({ error: "not a possible status change" }, { status: 400 });

  return answerOrError("change the status", () => {
    const store = ticketStore();
    if (store.move(id, from as Status, move.to)) return Response.json(store.get(id));
    return store.get(id)
      ? Response.json({ error: "someone else changed this ticket" }, { status: 409 })
      : Response.json({ error: "no such ticket" }, { status: 404 });
  });
}
