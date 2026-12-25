// Where a triaged ticket goes. Keep in sync with llm-ticket-triage/src/triage/routing.py:
// routing.cases.json holds that file's answers, and routing.test.ts checks this copy against them.

export const CATEGORIES = [
  "connectivity",
  "app_bug",
  "navigation",
  "account",
  "safety",
  "feedback",
] as const;
export const URGENCIES = ["high", "medium", "low"] as const;

export type Category = (typeof CATEGORIES)[number];
export type Urgency = (typeof URGENCIES)[number];
export type Route = "escalate" | "product_backlog" | "support_queue";

export function route(
  category: Category,
  urgency: Urgency,
  safetyTerms: readonly string[] = [],
): Route {
  // Safety issues and anything urgent go to a person straight away.
  // safetyTerms come from the keyword safety net and override the model's answer.
  if (category === "safety" || urgency === "high" || safetyTerms.length > 0) return "escalate";
  if (category === "feedback") return "product_backlog";
  return "support_queue";
}
