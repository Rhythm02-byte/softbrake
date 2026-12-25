import type { Part } from "./parts";
import type { Category, Route, Urgency } from "./routing";

/** What POST /api/triage returns. The voice agent's triage_issue tool will use it too. */
export type TriageReply = {
  ticket_id: string;
  route: Route;
  parts: Part[];
  /** category, urgency and summary are null when the triage service failed. */
  category: Category | null;
  urgency: Urgency | null;
  safety_terms: string[];
  summary: string | null;
};
