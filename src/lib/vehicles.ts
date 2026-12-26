// The vehicles the 3D picture can show. Every model has the same part names, see parts.json.
// How each one was made: blender/vehicles.md.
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
  { id: "twin", kind: "bike", model: "/models/twin.glb", name: { en: "Naked bike", de: "Naked Bike" } },
  { id: "adventure", kind: "bike", model: "/models/adventure.glb", name: { en: "Adventure bike", de: "Reiseenduro" } },
  { id: "rally", kind: "bike", model: "/models/rally.glb", name: { en: "Enduro", de: "Enduro" } },
  { id: "supermoto", kind: "bike", model: "/models/supermoto.glb", name: { en: "Supermoto", de: "Supermoto" } },
  { id: "crosstourer", kind: "bike", model: "/models/crosstourer.glb", name: { en: "Sports tourer", de: "Sporttourer" } },
  { id: "tourer", kind: "bike", model: "/models/tourer.glb", name: { en: "Tourer", de: "Tourer" } },
  { id: "cruiser", kind: "bike", model: "/models/cruiser.glb", name: { en: "Cruiser", de: "Cruiser" } },
  { id: "scooter", kind: "bike", model: "/models/scooter.glb", name: { en: "Scooter", de: "Roller" } },
  { id: "maxi_scooter", kind: "bike", model: "/models/maxi_scooter.glb", name: { en: "Large scooter", de: "Großroller" } },
  { id: "electric_scooter", kind: "bike", model: "/models/electric_scooter.glb", name: { en: "Electric scooter", de: "Elektroroller" } },
  // The five with a parts list. Each is named exactly as in real-bikes.ts.
  { id: "gs", kind: "bike", model: "/models/gs.glb", name: { en: "BMW R 1300 GS", de: "BMW R 1300 GS" } },
  { id: "z900", kind: "bike", model: "/models/z900.glb", name: { en: "Kawasaki Z 900", de: "Kawasaki Z 900" } },
  { id: "cbr", kind: "bike", model: "/models/cbr.glb", name: { en: "Honda CBR 650 R", de: "Honda CBR 650 R" } },
  { id: "sr", kind: "bike", model: "/models/sr.glb", name: { en: "CFMoto 675 SR-R", de: "CFMoto 675 SR-R" } },
  { id: "z650", kind: "bike", model: "/models/z650.glb", name: { en: "Kawasaki Z 650", de: "Kawasaki Z 650" } },
  { id: "supermini", kind: "car", model: "/models/supermini.glb", name: { en: "Supermini", de: "Stadtauto" } },
  { id: "hatchback", kind: "car", model: "/models/hatchback.glb", name: { en: "Hatchback", de: "Kompaktwagen" } },
  { id: "saloon", kind: "car", model: "/models/saloon.glb", name: { en: "Saloon", de: "Limousine" } },
  { id: "fastback", kind: "car", model: "/models/fastback.glb", name: { en: "Four-door coupe", de: "Viertüriges Coupé" } },
  { id: "crossover", kind: "car", model: "/models/crossover.glb", name: { en: "Crossover", de: "Crossover" } },
  { id: "suv", kind: "car", model: "/models/suv.glb", name: { en: "SUV", de: "SUV" } },
  { id: "large_suv", kind: "car", model: "/models/large_suv.glb", name: { en: "Large SUV", de: "Großer SUV" } },
  { id: "electric_hatch", kind: "car", model: "/models/electric_hatch.glb", name: { en: "Electric hatchback", de: "Elektro-Kompaktwagen" } },
  { id: "electric_suv", kind: "car", model: "/models/electric_suv.glb", name: { en: "Electric SUV", de: "Elektro-SUV" } },
  { id: "transporter", kind: "car", model: "/models/transporter.glb", name: { en: "Panel van", de: "Transporter" } },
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
