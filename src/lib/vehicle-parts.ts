// Which original parts fit the vehicles in real-vehicles.ts, and the main spec of each part. Every
// number and spec was read from the page in its `source`. Never add one without: a wrong brake part
// is dangerous.
import data from "./vehicle-parts.json";
import type { Lang } from "./messages";
import { findRealVehicle, squash } from "./real-vehicles";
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
  /** Which version this is, if two of them were built in the same year. Then the year is not enough. */
  version?: Text;
  /** A pattern for the squashed name of a rider who said the version, such as "Tiguan 2". */
  said?: string;
  /** The 3D picture shows another version. */
  otherPicture?: boolean;
  /** Country of the catalogue. Vehicles sold in Germany can differ. */
  market: string;
  parts: VehiclePart[];
  specs: Spec[];
  /** Spots this bike does not have, such as a chain on a bike with a drive shaft. */
  without?: Spot[];
  /** The wheels are screwed to a hub, as on a car. Then the usual sentence about axles is wrong. */
  wheelsOnHub?: boolean;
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

/** All parts lists for a spoken name, the version in the picture first. Never those of a similar vehicle. */
export function partsVersions(spoken: string): PartsVehicle[] {
  const name = findRealVehicle(spoken);
  return PARTS_LISTS.filter((vehicle) => vehicle.name === name);
}

export const partsVehicle = (spoken: string): PartsVehicle | null => partsVersions(spoken)[0] ?? null;

/** The lists that can fit what the rider said. None: we don't cover that year. Several: ask the rider. */
export function fittingVersions(spoken: string, year: string): PartsVehicle[] {
  const all = partsVersions(spoken);
  const named = all.filter(({ said }) => said && new RegExp(said).test(squash(spoken)));
  const versions = named.length > 0 ? named : all;
  // A catalogue without a year stays in: the page then says that the year is unknown.
  return year ? versions.filter((list) => list.years.length === 0 || !otherYear(list, year)) : versions;
}

export const versionName = (list: PartsVehicle, lang: Lang) => list.version?.[lang] ?? yearsOf(list);

/** The vehicle as support reads it on a report: name, the year the rider said, the version they picked. */
export function vehicleText(name: string, year = "", version?: PartsVehicle | null): string {
  // A said year is more exact than the years of its version. A version's own name adds to it, and so
  // do the years of a version the rider picked although they said another year.
  const picked = version && (version.version || otherYear(version, year)) ? versionName(version, "en") : "";
  return [name, year, picked].filter(Boolean).join(", ");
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
