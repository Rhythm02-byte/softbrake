// What one voice call can do in the app. No React or ElevenLabs in here, so it can be tested.
//
// Safety does not depend on the voice agent: tickets, highlights and escalation come from
// /api/triage, and if a call ends before the agent filed a report, the app files it.
import { AREAS, otherYear, partsBike, PARTS_BIKES, partsIn, type Area, type PartsBike } from "./bike-parts";
import { PARTS, type Part } from "./parts";
import type { TranscriptLine } from "./ticket";
import type { TriageReply } from "./triage-reply";

type Params = Record<string, unknown>;

/** What the rider said, not checked against any list. The year is empty if they did not know it. */
export type SpokenVehicle = { name: string; year: string };

/** The parts list the rider asked for. */
export type AskedParts = { bike: PartsBike; area: Area; year: string };

export type CallHandlers = {
  send: (text: string) => Promise<TriageReply>;
  escalate: (ticketId: string) => Promise<unknown>;
  saveTranscript: (ticketId: string, lines: TranscriptLine[]) => Promise<unknown>;
  saveVehicle: (ticketId: string, vehicle: string) => Promise<unknown>;
  onReply: (reply: TriageReply) => void;
  onHighlight: (parts: Part[]) => void;
  onVehicle: (vehicle: SpokenVehicle) => void;
  onParts: (asked: AskedParts) => void;
  /** The rider's words could not be saved. */
  onFailed: (words: string) => void;
};

const NEXT_STEP = {
  escalate:
    "Tell the rider a person is taking over the report, and not to ride or drive on if they are unsure the vehicle is safe.",
  support_queue: "Tell the rider the report is with the support team, who work through them in order.",
  product_backlog: "Thank the rider and say the feedback goes to the product team.",
} as const;

const NOT_SENT =
  "The report did NOT go through. Say so plainly, and tell the rider to phone support, or 112 if anyone is in danger.";

const answer = (value: object) => JSON.stringify(value);
const asText = (value: unknown) => (typeof value === "string" ? value.trim() : "");

export function createCall({
  send,
  escalate,
  saveTranscript,
  saveVehicle,
  onReply,
  onHighlight,
  onVehicle,
  onParts,
  onFailed,
}: CallHandlers) {
  const heard: string[] = [];
  const transcript: TranscriptLine[] = [];
  const tickets: string[] = [];
  let saving: Promise<unknown> = Promise.resolve();
  let shown: TriageReply | null = null;
  let named: Part | null = null;
  let vehicle: SpokenVehicle | null = null;
  let latestTicket: string | null = null;
  let filing: Promise<unknown> = Promise.resolve();
  let ended = false;

  function show(reply: TriageReply) {
    // A later, harmless report must not replace "a person is taking over" on screen.
    if (shown?.route === "escalate" && reply.route !== "escalate") return;
    shown = reply;
    onReply(reply);
    // Triage can't tell front from rear, but a rider who said "front brake" can. The ticket
    // keeps both.
    if (named && reply.parts.includes(named)) onHighlight([named]);
  }

  /** Support reads along during the call, so this runs after every sentence, one at a time. */
  function shareTranscript() {
    const lines = [...transcript];
    if (lines.length === 0) return;
    for (const id of tickets) {
      saving = saving
        .then(() => saveTranscript(id, lines))
        .catch((error) => console.error("Transcript not saved:", error));
    }
  }

  /** Support can work without the vehicle's name, so a failure here never stops the call. */
  function noteVehicle(ticketId: string) {
    if (!vehicle) return;
    const text = [vehicle.name, vehicle.year].filter(Boolean).join(", ");
    saveVehicle(ticketId, text).catch((error) => console.error("Vehicle not saved:", error));
  }

  function file(text: string): Promise<TriageReply> {
    const report = send(text).then((reply) => {
      latestTicket = reply.ticket_id;
      tickets.push(reply.ticket_id);
      noteVehicle(reply.ticket_id);
      shareTranscript();
      show(reply);
      return reply;
    });
    filing = report.catch(() => {});
    return report;
  }

  const tools = {
    async triage_issue({ description }: Params) {
      const text = asText(description) || heard.join(" ");
      if (!text) return answer({ error: "Ask the rider what is wrong first." });
      try {
        const reply = await file(text);
        return answer({ ...reply, instructions: NEXT_STEP[reply.route] });
      } catch (error) {
        console.error(error);
        onFailed(heard.join(" ") || text);
        return answer({ error: NOT_SENT });
      }
    },

    // Can come before or after the report: a rider with no brakes should not have to name the vehicle.
    set_vehicle({ name, year }: Params) {
      const spoken = asText(name).slice(0, 150);
      if (!spoken) return answer({ error: "Ask which vehicle it is, or carry on without it." });
      vehicle = { name: spoken, year: /\b(19|20)\d\d\b/.exec(String(year ?? ""))?.[0] ?? "" };
      tickets.forEach(noteVehicle);
      onVehicle(vehicle);
      return answer({ ok: true });
    },

    show_part({ part }: Params) {
      if (!(PARTS as unknown[]).includes(part)) {
        return answer({ error: `Unknown part. Use one of: ${PARTS.join(", ")}` });
      }
      named = part as Part;
      onHighlight([named]);
      return answer({ ok: true });
    },

    // Only looks numbers up. It never decides that a part is worn, or that a bike is fine.
    find_parts({ area }: Params) {
      if (!(AREAS as readonly unknown[]).includes(area)) {
        return answer({ error: `Unknown area. Use one of: ${AREAS.join(", ")}` });
      }
      if (!vehicle) return answer({ error: "Ask which bike it is, call set_vehicle, then try again." });
      const bike = partsBike(vehicle.name);
      if (!bike) {
        return answer({
          error: `No parts list for this bike, only for: ${PARTS_BIKES.map(({ name }) => name).join(", ")}. Say so and name a dealer as the place to ask. Never guess a part or a number.`,
        });
      }
      const asked = { bike, area: area as Area, year: vehicle.year };
      if (partsIn(bike, asked.area).length === 0) {
        return answer({
          error: "We have no numbers for this area of this bike yet. Say so and name a dealer as the place to ask. Never guess.",
        });
      }
      onParts(asked);
      return answer({
        bike: bike.name,
        parts: partsIn(bike, asked.area).map(({ name, number, note }) => ({ name, number, note })),
        instructions:
          "Name the parts in one sentence and say the numbers are on the screen. Read a number out only if asked. " +
          (otherYear(bike, asked.year)
            ? "Say the list may be for another model year. "
            : "") +
          "Say a dealer should check the number with the VIN before buying, and a workshop should fit brake and wheel parts.",
      });
    },

    async escalate_to_human({ reason }: Params) {
      // The app knows the ticket. The agent's ticket_id is only a hint and may be misspelled.
      try {
        await filing;
        if (!latestTicket) {
          await file(heard.join(" ") || asText(reason) || "The rider asked for a person.");
        }
        await escalate(latestTicket!);
        if (shown) show({ ...shown, route: "escalate" });
        return answer({ ok: true, instructions: NEXT_STEP.escalate });
      } catch (error) {
        console.error(error);
        onFailed(heard.join(" ") || asText(reason));
        return answer({ error: NOT_SENT });
      }
    },
  };

  return {
    tools,
    /** Call with each finished sentence, from the rider ("user") or the agent. */
    hear(text: string, role: TranscriptLine["role"] = "user") {
      const said = text.trim();
      if (!said) return;
      if (role === "user") heard.push(said);
      transcript.push({ role, text: said, at: new Date().toISOString() });
      shareTranscript();
    },
    /** Call when the call is over, for any reason. Files the rider's words if nothing was filed. */
    async end() {
      if (ended) return;
      ended = true;
      await filing;
      if (latestTicket || heard.length === 0) return;
      try {
        await file(heard.join(" "));
      } catch (error) {
        console.error(error);
        onFailed(heard.join(" "));
      }
    },
  };
}
