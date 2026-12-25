// Real motorcycles a rider can name, and the type of our own model that stands for each.
// Names only: no logos and no copies of the real designs (see "Brands" in CLAUDE.md).
//
// The five most registered motorcycles in Germany, January to September 2026, in order. Source: IVM,
// https://ivm-ev.de/assets/Uploads/IVM-Performance-2026-10.pdf

import type { VehicleId } from "./vehicles";

export type BikeType = "adventure" | "naked" | "sport";
export type RealBike = { name: string; type: BikeType };

// The patterns run on the spoken name without spaces and punctuation. "RS" models are other bikes.
const BIKES: (RealBike & { pattern: RegExp })[] = [
  { name: "BMW R 1300 GS", type: "adventure", pattern: /r1300gs/ },
  { name: "Kawasaki Z 900", type: "naked", pattern: /z900(?!rs|\d)/ },
  { name: "Honda CBR 650 R", type: "sport", pattern: /cbr650r/ },
  { name: "CFMoto 675 SR-R", type: "sport", pattern: /675sr/ },
  { name: "Kawasaki Z 650", type: "naked", pattern: /z650(?!rs|\d)/ },
];

/** Our model for each type. Adventure and sport have none of their own yet. */
export const PICTURE: Record<BikeType, VehicleId> = {
  naked: "standard",
  adventure: "standard",
  sport: "standard",
};

/** The bike the rider named, or null if it is not on the list. Never guesses a similar one. */
export function findRealBike(spoken: string): RealBike | null {
  const text = spoken
    .toLowerCase()
    .replace(/\b(zed|zett|zee)\b/g, "z")
    .replace(/[^a-z0-9]/g, "");
  const bike = BIKES.find(({ pattern }) => pattern.test(text));
  return bike ? { name: bike.name, type: bike.type } : null;
}
