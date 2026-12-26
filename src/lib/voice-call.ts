// What one voice call can do in the app. No React or ElevenLabs in here, so it can be tested.
//
// Safety does not depend on the voice agent: tickets, highlights and escalation come from
// /api/triage, and if a call ends before the agent filed a report, the app files it.
import { fittingVersions, otherYear, partsAt, PARTS_LISTS, partsVersions, SPOTS, versionName, type Spot } from "./vehicle-parts";
import { isOtherEnd, PARTS, type Part } from "./parts";
import type { TranscriptLine } from "./ticket";
import type { TriageReply } from "./triage-reply";

type Params = Record<string, unknown>;

/** What the rider said, not checked against any list. The year is empty if they did not know it. */
export type SpokenVehicle = { name: string; year: string };

/** The part the rider asked about. */
export type AskedParts = { spot: Spot };

export type CallHandlers = {
  send: (text: string) => Promise<TriageReply>;
  /** Sends a report while the page closes, without waiting for an answer. */
  sendLast: (text: string) => void;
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
  sendLast,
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
  let namedSinceReport = false;
  let vehicle: SpokenVehicle | null = null;
  let latestTicket: string | null = null;
  let filing: Promise<unknown> = Promise.resolve();
  let onItsWay: string | null = null;
  let ended = false;

  function show(reply: TriageReply) {
    // A later, harmless report must not replace "a person is taking over" on screen.
    if (shown?.route === "escalate" && reply.route !== "escalate") return;
    shown = reply;
    onReply(reply);
    // The report's words may leave both brakes marked although the rider named one, or name the front
    // one before the rider corrects it to the rear. The ticket keeps the parts from its words.
    const part = named;
    if (!part) return;
    const corrected = namedSinceReport && reply.parts.some((other) => isOtherEnd(part, other));
    if (corrected || reply.parts.includes(part)) onHighlight([part]);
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
    onItsWay = text;
    namedSinceReport = false;
    const report = send(text).then((reply) => {
      latestTicket = reply.ticket_id;
      tickets.push(reply.ticket_id);
      noteVehicle(reply.ticket_id);
      shareTranscript();
      show(reply);
      return reply;
    });
    filing = report
      .catch(() => {})
      .finally(() => {
        if (onItsWay === text) onItsWay = null;
      });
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
      namedSinceReport = true;
      onHighlight([named]);
      return answer({ ok: true });
    },

    // Only looks numbers up. It never decides that a part is worn, or that a bike is fine.
    find_parts({ part }: Params) {
      if (!(SPOTS as readonly unknown[]).includes(part)) {
        return answer({ error: `Unknown part. Use one of: ${SPOTS.join(", ")}` });
      }
      if (!vehicle) return answer({ error: "Ask which vehicle it is, call set_vehicle, then try again." });
      const known = partsVersions(vehicle.name);
      if (known.length === 0) {
        return answer({
          error: `No parts list for this vehicle, only for: ${[...new Set(PARTS_LISTS.map(({ name }) => name))].join(", ")}. Say so and name a dealer as the place to ask. Never guess a part or a number.`,
        });
      }
      const { name, year } = vehicle;
      const versions = fittingVersions(name, year);
      if (versions.length === 0) {
        return answer({
          error: `We have no numbers for this vehicle from ${year}, only for: ${known.map((list) => versionName(list, "en")).join("; ")}. Say so and name a dealer as the place to ask. Never offer numbers from another year.`,
        });
      }
      if (!year && versions.length > 1) {
        return answer({
          error: "The numbers depend on the model year. Ask for it, call set_vehicle again with the year, then try again. If the rider doesn't know the year, say a dealer can look the part up with the VIN.",
        });
      }
      const spot = part as Spot;
      if (versions.every((list) => list.without?.includes(spot))) {
        return answer({
          error: `The ${known[0].name} has no such part. Say so. Don't send the rider to a dealer for it, and never guess.`,
        });
      }
      const parts = versions.flatMap((list) =>
        partsAt(list, spot).map(({ name, number, note }) => ({ version: list.version, name, number, note })),
      );
      if (parts.length === 0) {
        return answer({
          error: "We have no numbers for this part of this vehicle yet. Say so and name a dealer as the place to ask. Never guess.",
        });
      }
      onParts({ spot });
      return answer({
        bike: known[0].name,
        parts,
        instructions:
          "Name the parts in one sentence and say the numbers are on the screen. Read a number out only if asked. " +
          (versions.length > 1
            ? `Two versions were sold in ${year}: ${versions.map((list) => versionName(list, "en")).join("; ")}. First ask which one the rider has, and name only its parts. `
            : "") +
          (year && otherYear(versions[0], year)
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
    /** Call when the page closes. A report that is on its way is sent again: closing may stop it. */
    leave() {
      const words = onItsWay ?? (latestTicket ? "" : heard.join(" "));
      if (words) sendLast(words);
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
