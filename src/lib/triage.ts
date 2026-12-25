// Asks llm-ticket-triage to sort a problem. Fails safe: whatever goes wrong, the
// result is "escalate", so a person looks at it. This function never throws.
import { CATEGORIES, URGENCIES, route, type Category, type Route, type Urgency } from "./routing";

export const TRIAGE_TIMEOUT_MS = 15_000;

export type Triage = {
  category: Category;
  urgency: Urgency;
  language: "de" | "en";
  summary: string;
  safety_terms: string[];
};

export type TriageOutcome = {
  /** null when the service could not sort the ticket. */
  triage: Triage | null;
  route: Route;
};

function isTriage(value: unknown): value is Triage {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    (CATEGORIES as readonly unknown[]).includes(v.category) &&
    (URGENCIES as readonly unknown[]).includes(v.urgency) &&
    (v.language === "de" || v.language === "en") &&
    typeof v.summary === "string" &&
    // Must be present: without it we can't tell whether the keyword safety net ran.
    Array.isArray(v.safety_terms) &&
    v.safety_terms.every((term) => typeof term === "string")
  );
}

export async function triageText(
  text: string,
  {
    url = process.env.TRIAGE_URL || "http://127.0.0.1:8000",
    timeoutMs = TRIAGE_TIMEOUT_MS,
  }: { url?: string; timeoutMs?: number } = {},
): Promise<TriageOutcome> {
  try {
    const response = await fetch(new URL("/triage", url), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      // Covers reading the body too, not just the first byte.
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error(`triage service answered ${response.status}`);
    const body: unknown = await response.json();
    if (!isTriage(body)) throw new Error("triage service sent an unexpected answer");
    const { category, urgency, language, summary, safety_terms } = body;
    return {
      triage: { category, urgency, language, summary, safety_terms },
      route: route(category, urgency, safety_terms),
    };
  } catch (error) {
    console.error("Triage failed, escalating to a person:", error);
    return { triage: null, route: "escalate" };
  }
}
