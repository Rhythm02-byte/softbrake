import { connection } from "next/server";
import { answerOrError } from "@/lib/answer";
import type { TicketList } from "@/lib/ticket";
import { ticketStore } from "@/lib/tickets";

/** All tickets for the dashboard. No login yet: see "Risks and limits" in plan.md. */
export async function GET() {
  await connection(); // read the tickets on every request, never while building the app
  return answerOrError("load the tickets", () => {
    const list: TicketList = { now: new Date().toISOString(), tickets: ticketStore().list() };
    return Response.json(list, { headers: { "Cache-Control": "no-store" } });
  });
}
