// Which original parts fit the five bikes in real-bikes.ts. Every number was read from the catalogue
// page in its `source`. Never add a number without one: a wrong brake part is dangerous.
import data from "./bike-parts.json";
import type { Lang } from "./messages";
import { findRealBike } from "./real-bikes";

type Text = Record<Lang, string>;

/** What a rider can click on the 3D bike. Each is an object of that name in the model. */
export const SPOTS = [
  "headlight",
  "brake_front",
  "tyre_front",
  "axle_front",
  "oil_filter",
  "chain",
  "brake_rear",
  "tyre_rear",
  "axle_rear",
] as const;
export type Spot = (typeof SPOTS)[number];

export const SPOT_NAMES: Record<Spot, Text> = {
  headlight: { en: "Headlight", de: "Scheinwerfer" },
  brake_front: { en: "Front brake", de: "Vorderradbremse" },
  tyre_front: { en: "Front tyre", de: "Vorderreifen" },
  axle_front: { en: "Front axle", de: "Vorderachse" },
  oil_filter: { en: "Oil filter", de: "Ölfilter" },
  chain: { en: "Chain", de: "Kette" },
  brake_rear: { en: "Rear brake", de: "Hinterradbremse" },
  tyre_rear: { en: "Rear tyre", de: "Hinterreifen" },
  axle_rear: { en: "Rear axle", de: "Hinterachse" },
};

export type BikePart = { spot: Spot; name: Text; number: string; note?: Text; source: string };
export type PartsBike = {
  name: string;
  /** Model years the catalogue pages were for. Empty if the catalogue gives none. */
  years: number[];
  /** Country of the catalogue. Bikes sold in Germany can differ. */
  market: string;
  parts: BikePart[];
  /** Spots this bike does not have, such as a chain on a bike with a drive shaft. */
  without?: Spot[];
};

export const PARTS_BIKES = data.bikes as PartsBike[];
export const PARTS_CHECKED = data.checked;

/** Small things sit on bigger ones: a click on the wheel's middle means its axle. */
const CLICKED: Record<string, Spot> = {
  wheel_front: "axle_front",
  wheel_rear: "axle_rear",
  engine: "oil_filter",
};

export const spotOf = (objectName: string): Spot | null =>
  SPOTS.find((spot) => spot === objectName) ?? CLICKED[objectName] ?? null;

/** The parts list for a spoken name, or null. Never the list of a similar bike. */
export function partsBike(spoken: string): PartsBike | null {
  const name = findRealBike(spoken)?.name;
  return PARTS_BIKES.find((bike) => bike.name === name) ?? null;
}

export const spotsOf = (bike: PartsBike | null) => SPOTS.filter((spot) => !bike?.without?.includes(spot));

export const partsAt = (bike: PartsBike, spot: Spot | null) =>
  spot
    ? bike.parts.filter((part) => part.spot === spot)
    : [...bike.parts].sort((a, b) => SPOTS.indexOf(a.spot) - SPOTS.indexOf(b.spot));

/** True if the catalogue was for another model year than the rider's, or either is unknown. */
export const otherYear = (bike: PartsBike, year: string) => !bike.years.includes(Number(year));

export const ebaySearch = (bike: PartsBike, part: BikePart) =>
  `https://www.ebay.de/sch/i.html?${new URLSearchParams({ _nkw: `${bike.name.split(" ")[0]} ${part.number}` })}`;
