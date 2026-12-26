import { expect, it } from "vitest";
import { findRealVehicle } from "./real-vehicles";

it.each([
  ["BMW R 1300 GS", "BMW R 1300 GS"],
  ["bmw r1300gs Adventure", "BMW R 1300 GS"],
  ["Kawasaki Z900", "Kawasaki Z 900"],
  ["zed 900", "Kawasaki Z 900"],
  ["Honda CBR-650 R", "Honda CBR 650 R"],
  ["CF Moto 675 SR-R", "CFMoto 675 SR-R"],
  ["Kawasaki Z 650", "Kawasaki Z 650"],
  ["Vespa GTS 310 SuperTech", "Vespa GTS 310"],
  ["GTS Super 310", "Vespa GTS 310"],
  ["MT-07", "Yamaha MT-07"],
  ["Yamaha MT 07 35 kW", "Yamaha MT-07"],
  ["CB750 Hornet", "Honda CB 750 Hornet"],
  ["Hornet 750", "Honda CB 750 Hornet"],
  ["Yamaha Tenere 700", "Yamaha Ténéré 700"],
  ["Yamaha XTZ 700", "Yamaha Ténéré 700"],
  ["CF Moto 450 MT-X", "CFMoto 450 MT"],
  ["VW Golf", "VW Golf 8"],
  ["Volkswagen Golf VIII", "VW Golf 8"],
  ["Golf 8 1.5 TSI", "VW Golf 8"],
  ["VW T-Roc", "VW T-Roc"],
  ["Tiguan", "VW Tiguan"],
  ["VW Tiguan 2", "VW Tiguan"],
  ["Tiguan II", "VW Tiguan"],
  ["Tiguan III", "VW Tiguan"],
  ["BMW X1 F48", "BMW X1"],
  ["Mercedes-Benz GLC 200", "Mercedes GLC"],
  ["BMW X1 18i", "BMW X1"],
])("recognises %s", (spoken, name) => {
  expect(findRealVehicle(spoken)).toBe(name);
});

it.each([
  "BMW R 1250 GS", "Kawasaki Z 900 RS", "Kawasaki Ninja 650", "Honda CB 650 R", "Kawasaki", "",
  "Vespa GTS 300", "Vespa GTS 125", "Yamaha MT-09", "Yamaha MT-07 Y-AMT", "Yamaha MT-07 Tracer", "Yamaha MT-10", "Honda CB 1000 Hornet",
  "Honda Hornet 600", "Honda CB 750", "Yamaha Ténéré 700 World Raid", "Yamaha Ténéré 700 Rally", "Yamaha XT 700", "CFMoto 800 MT", "CFMoto 450 SR",
  "Golf 7", "Golf VII", "Golf 4", "VW Golf 7 Variant", "Golf Variant", "Golf Plus", "Golf Cabrio", "VW e-Golf",
  "T-Roc Cabrio", "Tiguan Allspace", "VW Tiguan 1", "Tiguan I", "Mercedes GLC Coupé", "Mercedes GLB", "BMW iX1", "BMW X1 E84", "BMW X3", "VW",
])("does not guess for %j", (spoken) => {
  expect(findRealVehicle(spoken)).toBeNull();
});
