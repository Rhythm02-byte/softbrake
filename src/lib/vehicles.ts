// The vehicles the 3D picture can show. Every model has the same part names, see parts.json.
// bike.glb comes from blender/build_bike.py, the others from blender/build_vehicles.py.
import type { Lang } from "./messages";

export const KINDS = ["bike", "car"] as const;
export type Kind = (typeof KINDS)[number];

export const VEHICLES = [
  { id: "standard", kind: "bike", model: "/models/bike.glb", name: { en: "Roadster", de: "Roadster" } },
  { id: "cafe", kind: "bike", model: "/models/cafe.glb", name: { en: "Classic", de: "Klassiker" } },
  { id: "moped", kind: "bike", model: "/models/moped.glb", name: { en: "Moped", de: "Moped" } },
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
