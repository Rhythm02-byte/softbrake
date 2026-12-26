// The vehicles the 3D picture can show. Every model has the same part names, see parts.json.
// bike.glb comes from blender/build_bike.py, the others from blender/build_vehicles.py;
// the five named after real bikes from blender/build_top_bikes.py (our own shapes, by type).
import type { Lang } from "./messages";

export const KINDS = ["bike", "car"] as const;
export type Kind = (typeof KINDS)[number];

export const VEHICLES = [
  { id: "standard", kind: "bike", model: "/models/bike.glb", name: { en: "Roadster", de: "Roadster" } },
  { id: "cafe", kind: "bike", model: "/models/cafe.glb", name: { en: "Classic", de: "Klassiker" } },
  { id: "moped", kind: "bike", model: "/models/moped.glb", name: { en: "Moped", de: "Moped" } },
  { id: "gs", kind: "bike", model: "/models/gs.glb", name: { en: "BMW R 1300 GS", de: "BMW R 1300 GS" } },
  { id: "z900", kind: "bike", model: "/models/z900.glb", name: { en: "Kawasaki Z 900", de: "Kawasaki Z 900" } },
  { id: "cbr", kind: "bike", model: "/models/cbr.glb", name: { en: "Honda CBR 650 R", de: "Honda CBR 650 R" } },
  { id: "sr", kind: "bike", model: "/models/sr.glb", name: { en: "CFMoto 675 SR-R", de: "CFMoto 675 SR-R" } },
  { id: "z650", kind: "bike", model: "/models/z650.glb", name: { en: "Kawasaki Z 650", de: "Kawasaki Z 650" } },
  { id: "compact", kind: "car", model: "/models/compact.glb", name: { en: "Small car", de: "Kleinwagen" } },
  { id: "estate", kind: "car", model: "/models/estate.glb", name: { en: "Estate", de: "Kombi" } },
  { id: "electric", kind: "car", model: "/models/electric.glb", name: { en: "Electric", de: "Elektroauto" } },
  { id: "van", kind: "car", model: "/models/van.glb", name: { en: "Van", de: "Van" } },
  { id: "convertible", kind: "car", model: "/models/convertible.glb", name: { en: "Convertible", de: "Cabrio" } },
] as const satisfies readonly {
  id: string;
  kind: Kind;
  model: string;
  name: Record<Lang, string>;
}[];

export type Vehicle = (typeof VEHICLES)[number];
export type VehicleId = Vehicle["id"];

export const DEFAULT_VEHICLE: Vehicle = VEHICLES[0];

export const ofKind = (kind: Kind): Vehicle[] => VEHICLES.filter((v) => v.kind === kind);
export const vehicleById = (id: string): Vehicle =>
  VEHICLES.find((vehicle) => vehicle.id === id) ?? DEFAULT_VEHICLE;
