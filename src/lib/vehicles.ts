// The vehicles the 3D picture can show. Every model has the same part names, see parts.json.
// How each one was made: blender/vehicles.md.

export const KINDS = ["bike", "car"] as const;
export type Kind = (typeof KINDS)[number];

// Each is named exactly as in real-vehicles.ts and vehicle-parts.json.
export const VEHICLES = [
  { id: "gs", kind: "bike", model: "/models/gs.glb", name: "BMW R 1300 GS", paint: "#92754a" },
  { id: "z900", kind: "bike", model: "/models/z900.glb", name: "Kawasaki Z 900", paint: "#2f5d8c" },
  { id: "cbr", kind: "bike", model: "/models/cbr.glb", name: "Honda CBR 650 R", paint: "#cfc8b6" },
  { id: "sr", kind: "bike", model: "/models/sr.glb", name: "CFMoto 675 SR-R", paint: "#bd7a10" },
  { id: "z650", kind: "bike", model: "/models/z650.glb", name: "Kawasaki Z 650", paint: "#0e6b66" },
  { id: "vespa", kind: "bike", model: "/models/vespa.glb", name: "Vespa GTS 310", paint: "#a3ab84" },
  { id: "mt07", kind: "bike", model: "/models/mt07.glb", name: "Yamaha MT-07", paint: "#5d4a73" },
  { id: "hornet", kind: "bike", model: "/models/hornet.glb", name: "Honda CB 750 Hornet", paint: "#9aa1a4" },
  { id: "tenere", kind: "bike", model: "/models/tenere.glb", name: "Yamaha Ténéré 700", paint: "#66788a" },
  { id: "mt450", kind: "bike", model: "/models/mt450.glb", name: "CFMoto 450 MT", paint: "#3f5e45" },
  { id: "golf", kind: "car", model: "/models/golf.glb", name: "VW Golf 8", paint: "#0e6b66" },
  { id: "t_roc", kind: "car", model: "/models/t_roc.glb", name: "VW T-Roc", paint: "#bd7a10" },
  { id: "tiguan", kind: "car", model: "/models/tiguan.glb", name: "VW Tiguan", paint: "#1f3f6e" },
  { id: "glc", kind: "car", model: "/models/glc.glb", name: "Mercedes GLC", paint: "#8f979b" },
  { id: "x1", kind: "car", model: "/models/x1.glb", name: "BMW X1", paint: "#4a5a34" },
  { id: "corsa", kind: "car", model: "/models/corsa.glb", name: "Opel Corsa", paint: "#b9a27a" },
  { id: "x3", kind: "car", model: "/models/x3.glb", name: "BMW X3", paint: "#5b4636" },
  { id: "a6", kind: "car", model: "/models/a6.glb", name: "Audi A6", paint: "#5a7590" },
  { id: "model_y", kind: "car", model: "/models/model_y.glb", name: "Tesla Model Y", paint: "#a08d84" },
  { id: "elroq", kind: "car", model: "/models/elroq.glb", name: "Skoda Elroq", paint: "#6b5876" },
] as const satisfies readonly {
  id: string;
  kind: Kind;
  model: string;
  name: string;
  /** Colour of the bodywork. Never red or the light teal of a chosen part, see DESIGN.md. */
  paint: string;
}[];

export type Vehicle = (typeof VEHICLES)[number];
export type VehicleId = Vehicle["id"];

export const DEFAULT_VEHICLE: Vehicle = VEHICLES[0];

export const ofKind = (kind: Kind): Vehicle[] => VEHICLES.filter((v) => v.kind === kind);
export const vehicleById = (id: string): Vehicle =>
  VEHICLES.find((vehicle) => vehicle.id === id) ?? DEFAULT_VEHICLE;
