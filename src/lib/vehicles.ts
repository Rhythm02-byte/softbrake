// The vehicles the 3D picture can show. Every model has the same part names, see parts.json.
// How each one was made: blender/vehicles.md.

export const KINDS = ["bike", "car"] as const;
export type Kind = (typeof KINDS)[number];

// Each is named exactly as in real-vehicles.ts and vehicle-parts.json.
export const VEHICLES = [
  { id: "gs", kind: "bike", model: "/models/gs.glb", name: "BMW R 1300 GS" },
  { id: "z900", kind: "bike", model: "/models/z900.glb", name: "Kawasaki Z 900" },
  { id: "cbr", kind: "bike", model: "/models/cbr.glb", name: "Honda CBR 650 R" },
  { id: "sr", kind: "bike", model: "/models/sr.glb", name: "CFMoto 675 SR-R" },
  { id: "z650", kind: "bike", model: "/models/z650.glb", name: "Kawasaki Z 650" },
  { id: "golf", kind: "car", model: "/models/golf.glb", name: "VW Golf 8" },
  { id: "t_roc", kind: "car", model: "/models/t_roc.glb", name: "VW T-Roc" },
  { id: "tiguan", kind: "car", model: "/models/tiguan.glb", name: "VW Tiguan" },
  { id: "glc", kind: "car", model: "/models/glc.glb", name: "Mercedes GLC" },
  { id: "x1", kind: "car", model: "/models/x1.glb", name: "BMW X1" },
] as const satisfies readonly {
  id: string;
  kind: Kind;
  model: string;
  name: string;
}[];

export type Vehicle = (typeof VEHICLES)[number];
export type VehicleId = Vehicle["id"];

export const DEFAULT_VEHICLE: Vehicle = VEHICLES[0];

export const ofKind = (kind: Kind): Vehicle[] => VEHICLES.filter((v) => v.kind === kind);
export const vehicleById = (id: string): Vehicle =>
  VEHICLES.find((vehicle) => vehicle.id === id) ?? DEFAULT_VEHICLE;
