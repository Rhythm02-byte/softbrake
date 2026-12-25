// Which original parts fit the five bikes in real-bikes.ts. Every number was read from the catalogue
// page in its `source`. Never add a number without one: a wrong brake part is dangerous.
import data from "./bike-parts.json";
import type { Lang } from "./messages";
import { findRealBike } from "./real-bikes";

export const AREAS = ["front_brake", "rear_brake", "front_wheel", "rear_wheel", "lights", "engine"] as const;
export type Area = (typeof AREAS)[number];
type Text = Record<Lang, string>;

export type BikePart = { area: Area; name: Text; number: string; note?: Text; source: string };
export type PartsBike = {
  name: string;
  /** Model years the catalogue pages were for. Empty if the catalogue gives none. */
  years: number[];
  /** Country of the catalogue. Bikes sold in Germany can differ. */
  market: string;
  parts: BikePart[];
  /** What we looked for and did not find. */
  missing: Record<Lang, string[]>;
};

export const PARTS_BIKES = data.bikes as PartsBike[];
export const PARTS_CHECKED = data.checked;

export const AREA_NAMES: Record<Area, Text> = {
  front_brake: { en: "Front brake", de: "Vorderradbremse" },
  rear_brake: { en: "Rear brake", de: "Hinterradbremse" },
  front_wheel: { en: "Front wheel", de: "Vorderrad" },
  rear_wheel: { en: "Rear wheel", de: "Hinterrad" },
  lights: { en: "Lights", de: "Licht" },
  engine: { en: "Engine", de: "Motor" },
};

export const slug = (bike: PartsBike) => bike.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");

/** The parts list for a spoken name, or null. Never the list of a similar bike. */
export function partsBike(spoken: string): PartsBike | null {
  const name = findRealBike(spoken)?.name;
  return PARTS_BIKES.find((bike) => bike.name === name) ?? null;
}

export const partsIn = (bike: PartsBike, area: Area) => bike.parts.filter((part) => part.area === area);

/** True if the catalogue was for another model year than the rider's, or either is unknown. */
export const otherYear = (bike: PartsBike, year: string) => !bike.years.includes(Number(year));

export const ebaySearch = (part: BikePart) =>
  `https://www.ebay.de/sch/i.html?${new URLSearchParams({ _nkw: part.number })}`;
