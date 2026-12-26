import { answerOrError } from "@/lib/answer";
import { ticketStore } from "@/lib/tickets";

const MAX_LENGTH = 200;

/** Saves which vehicle a report is about, as the rider said it: { vehicle }. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { vehicle?: unknown } | null;
  const vehicle = typeof body?.vehicle === "string" ? body.vehicle.trim() : "";
  if (!vehicle || vehicle.length > MAX_LENGTH) {
    return Response.json({ error: `vehicle must be 1 to ${MAX_LENGTH} characters` }, { status: 400 });
  }
  return answerOrError("save the vehicle", () =>
    ticketStore().setVehicle(id, vehicle)
      ? Response.json({ ok: true })
      : Response.json({ error: "no such ticket" }, { status: 404 }),
  );
}
