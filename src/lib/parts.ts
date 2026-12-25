// Which parts of the 3D bike a triage result points at. See the part map in plan.md.
// Part names are object names in public/models/bike.glb; parts.test.ts checks they exist.
import data from "./parts.json";
import type { Lang } from "./messages";
import type { Category } from "./routing";

export type Part = keyof typeof data.labels;

export const PARTS = Object.keys(data.labels) as Part[];
export const PART_LABELS: Record<Part, Record<Lang, string>> = data.labels;

const bySafetyTerm = data.bySafetyTerm as Record<string, Part[]>;
const byCategory = data.byCategory as Record<Category, Part[]>;

export function partsFor(category: Category, safetyTerms: readonly string[] = []): Part[] {
  // Safety terms win: "my app says the brakes failed" is about the brakes, not the app.
  const fromTerms = safetyTerms.flatMap((term) => bySafetyTerm[term] ?? []);
  return fromTerms.length > 0 ? [...new Set(fromTerms)] : byCategory[category];
}

/** Triage can't tell front from rear, so both brakes together read "Brakes", not two findings. */
export function describeParts(parts: readonly Part[], lang: Lang): string {
  const names = parts.map((part) => {
    const pair = data.pairs.find(
      (p) => p.parts.includes(part) && p.parts.every((name) => (parts as string[]).includes(name)),
    );
    return pair ? pair[lang] : PART_LABELS[part][lang];
  });
  return [...new Set(names)].join(", ");
}
