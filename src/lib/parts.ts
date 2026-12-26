// Which parts of the 3D vehicle a triage result points at. See the part map in plan.md.
// Part names are object names in every model of vehicles.ts; parts.test.ts checks they exist.
import data from "./parts.json";
import type { Lang } from "./messages";
import type { Category } from "./routing";
import type { Kind } from "./vehicles";

export type Part = keyof typeof data.labels;

export const PARTS = Object.keys(data.labels) as Part[];
export const PART_LABELS: Record<Part, Record<Lang, string>> = data.labels;

// A car has two wheels at each end, so its front tyre is "Front tyres".
const CAR_LABELS: Partial<Record<Part, Record<Lang, string>>> = data.carLabels;

const bySafetyTerm = data.bySafetyTerm as Record<string, Part[]>;
const byCategory = data.byCategory as Record<Category, Part[]>;

export function partsFor(category: Category, safetyTerms: readonly string[] = []): Part[] {
  // Safety terms win: "my app says the brakes failed" is about the brakes, not the app.
  const fromTerms = safetyTerms.flatMap((term) => bySafetyTerm[term] ?? []);
  return fromTerms.length > 0 ? [...new Set(fromTerms)] : byCategory[category];
}

/** True for the front and the rear one of the same thing, such as the two brakes. */
export const isOtherEnd = (a: Part, b: Part) =>
  a !== b && data.pairs.some(({ parts }) => parts.includes(a) && parts.includes(b));

/** Triage can't tell front from rear, so both brakes together read "Brakes", not two findings. */
export function describeParts(parts: readonly Part[], lang: Lang, kind: Kind = "bike"): string {
  const labels = kind === "car" ? { ...PART_LABELS, ...CAR_LABELS } : PART_LABELS;
  const names = parts.map((part) => {
    const pair = data.pairs.find(
      (p) => p.parts.includes(part) && p.parts.every((name) => (parts as string[]).includes(name)),
    );
    return pair ? pair[lang] : labels[part][lang];
  });
  return [...new Set(names)].join(", ");
}
