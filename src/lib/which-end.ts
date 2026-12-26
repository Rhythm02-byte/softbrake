// Triage only says "brakes" or "tyres". The rider's own words often say which end: "my front brake".
// Anything unclear keeps both, because a wrong mark is worse than one too many. This changes the
// picture only, never the route to a person.
import type { Part } from "./parts";

type End = "front" | "rear";

const PAIRS: { parts: Record<End, Part>; noun: string; many: RegExp }[] = [
  {
    parts: { front: "brake_front", rear: "brake_rear" },
    noun: "(?:brakes?|bremsen?)",
    many: /(?<!\p{L})(?:brakes|bremsen)(?!\p{L})/u,
  },
  {
    parts: { front: "tyre_front", rear: "tyre_rear" },
    noun: "(?:tyres?|tires?|reifen)",
    many: /(?<!\p{L})(?:tyres|tires|reifen)(?!\p{L})/u,
  },
];

const WORDS: Record<End, { before: string; joined: string; after: string; any: RegExp }> = {
  front: {
    before: "(?:front|vordere[nrsm]?)",
    joined: "(?:vorderrad|vorder|front)",
    after: "(?:at the front|on the front|in front(?! of)|vorne?)",
    any: /(?<!\p{L})(?:front|vorn|vorder)/u,
  },
  rear: {
    before: "(?:rear|back|hintere[nrsm]?)",
    joined: "(?:hinterrad|hinter|heck)",
    after: "(?:at the (?:rear|back)|on the (?:rear|back)|hinten)",
    // Not every "back" or "hinter" is an end of the vehicle: "back home", "hinter mir".
    any: /(?<!\p{L})(?:rear|back (?:one|wheel|brake|tyre|tire|and front)|the back|hinten|hintere|hinterrad|hinterreifen|hinterbrems|hinter und vorder|heckbrems|heckreifen)/u,
  },
};

/** Words that make it unclear which end is meant: both of them, another one, or one that is fine. */
const UNCLEAR =
  /(?<!\p{L})(?:both|all|either|others?|beide[nrs]?|alle[nr]?|andere[nrsm]?|fine|ok|okay|good|works|(?:is|are|still) working|normal|in ordnung|gut|funktioniert(?! nicht)|geht(?! (?:nicht|um))|not (?:the|my)|nicht (?:die|der|das|den|meine?))(?!\p{L})/u;

function endOf(text: string, noun: string, many: RegExp): End | null {
  if (UNCLEAR.test(text)) return null;
  const said = (["front", "rear"] as const).filter((end) => WORDS[end].any.test(text));
  if (said.length !== 1) return null;
  const { before, joined, after } = WORDS[said[0]];
  const named = new RegExp(
    `(?<!\\p{L})(?:${before}(?: (?:wheel|left|right|linke[nrsm]?|rechte[nrsm]?))? ${noun}|${joined}${noun}|${noun} ${after})(?!\\p{L})`,
    "gu",
  );
  const rest = text.replace(named, " ");
  // "My front brake is soft. The brakes squeal too": the second part can be about both.
  return rest !== text && !many.test(rest) ? said[0] : null;
}

/** Keeps only the front or the rear one of a pair if the rider's words clearly say which. */
export function narrowToEnd(parts: readonly Part[], words: string): Part[] {
  // The end of a sentence stays a comma, so that "On my way back, brakes failed" has no "back brakes".
  const text = words
    .toLowerCase()
    .replace(/[.,;:!?()\n–—]+/g, " , ")
    .replace(/[^\p{L},]+/gu, " ");
  const dropped = PAIRS.flatMap(({ parts: pair, noun, many }) => {
    if (!parts.includes(pair.front) || !parts.includes(pair.rear)) return [];
    const end = endOf(text, noun, many);
    return end ? [pair[end === "front" ? "rear" : "front"]] : [];
  });
  return parts.filter((part) => !dropped.includes(part));
}
