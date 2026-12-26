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
  ["Opel Corsa", "Opel Corsa"],
  ["Corsa F 1.2 Turbo", "Opel Corsa"],
  ["Opel Corsa Edition", "Opel Corsa"],
  ["Corsa Diesel", "Opel Corsa"],
  ["BMW X3", "BMW X3"],
  ["X3 xDrive 20d", "BMW X3"],
  ["BMW X3 G01", "BMW X3"],
  ["BMW X3 M40i", "BMW X3"],
  ["Audi A6 Avant", "Audi A6"],
  ["Audi A 6 45 TDI", "Audi A6"],
  ["Audi A6 C8", "Audi A6"],
  ["Tesla Model Y Performance", "Tesla Model Y"],
  ["Tesla Y", "Tesla Model Y"],
  ["Model Y Juniper", "Tesla Model Y"],
  ["Škoda Elroq 85", "Skoda Elroq"],
])("recognises %s", (spoken, name) => {
  expect(findRealVehicle(spoken)).toBe(name);
});

it.each([
  "BMW R 1250 GS", "Kawasaki Z 900 RS", "Kawasaki Ninja 650", "Honda CB 650 R", "Kawasaki", "",
  "Vespa GTS 300", "Vespa GTS 125", "Yamaha MT-09", "Yamaha MT-07 Y-AMT", "Yamaha MT-07 Tracer", "Yamaha MT-10", "Honda CB 1000 Hornet",
  "Honda Hornet 600", "Honda CB 750", "Yamaha Ténéré 700 World Raid", "Yamaha Ténéré 700 Rally", "Yamaha XT 700", "CFMoto 800 MT", "CFMoto 450 SR",
  "Golf 7", "Golf VII", "Golf 4", "VW Golf 7 Variant", "Golf Variant", "Golf Plus", "Golf Cabrio", "VW e-Golf",
  "T-Roc Cabrio", "Tiguan Allspace", "VW Tiguan 1", "Tiguan I", "Mercedes GLC Coupé", "Mercedes GLB", "BMW iX1", "BMW X1 E84", "VW",
  "Opel Corsa-e", "Corsa Electric", "Opel Corsa Elektro", "e-Corsa", "Opel Corsa D", "Corsa D 1.2", "Corsa E", "Corsa OPC", "Opel Astra",
  "BMW iX3", "BMW X3 M", "BMW X3 M Competition", "BMW X3 E83", "BMW X3 20d F25", "BMW X4", "Mazda CX-3", "BMW 320d",
  "Audi A6 e-tron", "Audi A6 Avant e-tron", "Audi A6 allroad", "Audi RS 6", "Audi S6", "Audi A6 C7", "Audi A6 Avant C6", "Audi A6 4G", "Audi A4", "Audi Q6",
  "Tesla Model 3", "Tesla Model X", "Tesla Model S", "Tesla", "Toyota Model Yaris", "Skoda Enyaq", "Skoda Kodiaq",
])("does not guess for %j", (spoken) => {
  expect(findRealVehicle(spoken)).toBeNull();
});
