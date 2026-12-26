// Which original parts fit the vehicles in real-vehicles.ts, and the main spec of each part. Every
// number and spec was read from the page in its `source`. Never add one without: a wrong brake part
// is dangerous.
import data from "./vehicle-parts.json";
import type { Lang } from "./messages";
import { findRealVehicle } from "./real-vehicles";
import type { Kind } from "./vehicles";

type Text = Record<Lang, string>;

/** What a rider can click on the 3D model. Each is an object of that name in the model. */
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

export type VehiclePart = { spot: Spot; name: Text; number: string; note?: Text; source: string };
/** The one thing to know about a part, such as the tyre size. */
export type Spec = { spot: Spot; text: Text; source: string };
export type PartsVehicle = {
  name: string;
  /** Model years the catalogue pages were for. Empty if the catalogue gives none. */
  years: number[];
  /** Country of the catalogue. Vehicles sold in Germany can differ. */
  market: string;
  parts: VehiclePart[];
  specs: Spec[];
  /** Spots this bike does not have, such as a chain on a bike with a drive shaft. */
  without?: Spot[];
};

export const PARTS_LISTS = data.vehicles as PartsVehicle[];
export const PARTS_CHECKED = data.checked;

/** Small things sit on bigger ones: a click on the wheel's middle means its axle. */
const CLICKED: Record<string, Spot> = {
  wheel_front: "axle_front",
  wheel_rear: "axle_rear",
  engine: "oil_filter",
  rims_front: "brake_front",
  rims_rear: "brake_rear",
};

export const spotOf = (objectName: string): Spot | null =>
  SPOTS.find((spot) => spot === objectName) ?? CLICKED[objectName] ?? null;

/** The parts list for a spoken name, or null. Never the list of a similar vehicle. */
export function partsVehicle(spoken: string): PartsVehicle | null {
  const name = findRealVehicle(spoken);
  return PARTS_LISTS.find((vehicle) => vehicle.name === name) ?? null;
}

/** A car's wheels sit on hubs, and its engine drives them without a chain. */
const BIKES_ONLY: readonly Spot[] = ["axle_front", "axle_rear", "chain"];

export const spotsOf = (vehicle: PartsVehicle | null, kind: Kind) =>
  SPOTS.filter((spot) => !vehicle?.without?.includes(spot) && (kind === "bike" || !BIKES_ONLY.includes(spot)));

export const specAt = (vehicle: PartsVehicle, spot: Spot) => vehicle.specs.find((spec) => spec.spot === spot);

/** "2024", "2020–2026" or empty. */
export const yearsOf = ({ years }: PartsVehicle) => [...new Set([years[0], years.at(-1)])].filter(Boolean).join("–");

export const partsAt = (vehicle: PartsVehicle, spot: Spot | null) =>
  spot
    ? vehicle.parts.filter((part) => part.spot === spot)
    : [...vehicle.parts].sort((a, b) => SPOTS.indexOf(a.spot) - SPOTS.indexOf(b.spot));

/** True if the catalogue was for another model year than the rider's, or either is unknown. */
export const otherYear = (vehicle: PartsVehicle, year: string) => !vehicle.years.includes(Number(year));

export const ebaySearch = (vehicle: PartsVehicle, part: VehiclePart) =>
  `https://www.ebay.de/sch/i.html?${new URLSearchParams({ _nkw: `${vehicle.name.split(" ")[0]} ${part.number}` })}`;
