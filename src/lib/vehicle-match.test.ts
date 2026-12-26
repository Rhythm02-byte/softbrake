import { describe, expect, it } from "vitest";
import { PARTS_BIKES } from "./bike-parts";
import { matchVehicle } from "./vehicle-match";
import { DEFAULT_VEHICLE, vehicleById } from "./vehicles";

const match = (spoken: string, current = "moped") => matchVehicle(spoken, vehicleById(current)).id;

describe("matchVehicle", () => {
  it.each([
    // The most registered motorcycles and cars in Germany in 2026, and names that are easy to mix up.
    ["BMW R 1300 GS", "gs"],
    ["bmw r1250gs adventure", "adventure"],
    ["BMW S 1000 RR", "standard"],
    ["BMW C 400 GT", "maxi_scooter"],
    ["BMW R 12 nineT", "cafe"],
    ["Kawasaki Z900", "z900"],
    ["Zett 900", "z900"],
    ["Kawasaki Z 900 RS", "cafe"],
    ["Honda CBR-650 R", "cbr"],
    ["CFMoto 675 SR-R", "sr"],
    ["Kawasaki Z 650", "z650"],
    ["Honda CBR650R", "cbr"],
    ["Honda CBR 650 F", "standard"],
    ["Honda CBR650F", "standard"],
    ["Kawasaki Z900SE", "z900"],
    ["Kawasaki Z 650 RS", "cafe"],
    ["Kawasaki Z 500", "twin"],
    ["Kawasaki Ninja 650", "standard"],
    ["bmw r1300gs Adventure", "gs"],
    ["BMW R 1250 RT", "tourer"],
    ["Yamaha MT-07", "twin"],
    ["Royal Enfield Classic 350", "cafe"],
    ["Honda Forza 125", "maxi_scooter"],
    ["VW Golf", "hatchback"],
    ["Golf 7 Variant", "estate"],
    ["Golf Cabrio", "convertible"],
    ["VW e-Golf", "electric_hatch"],
    ["VW T-Roc", "crossover"],
    ["Volkswagen Tiguan", "suv"],
    ["VW T6 Bulli", "van"],
    ["VW ID.4", "electric_suv"],
    ["VW ID. Buzz", "van"],
    ["Škoda Octavia", "estate"],
    ["Mercedes GLC", "large_suv"],
    ["Mercedes V-Klasse", "van"],
    ["Mercedes C 220 d", "saloon"],
    ["Audi A 4", "saloon"],
    ["BMW X 1", "suv"],
    ["BMW X1", "suv"],
    ["BMW 3er Touring", "estate"],
    ["BMW 320d", "saloon"],
    ["BMW Z4", "convertible"],
    ["BMW i4", "electric"],
    ["Hyundai i30", "hatchback"],
    ["Honda Civic", "hatchback"],
    ["Tesla Model Y", "electric_suv"],
    ["Citroën Berlingo", "van"],
    ["Fiat 500", "compact"],
    ["Yamaha Ténéré 700", "rally"],
    ["Honda Africa Twin", "adventure"],
    ["Honda XL 750 Transalp", "adventure"],
    ["Honda CB 750 Hornet", "twin"],
    ["BMW F 900 R", "twin"],
    ["KTM 690 SMC R", "supermoto"],
    ["Honda CMX 500 Rebel", "cruiser"],
    ["Harley-Davidson Sportster", "cruiser"],
    ["BMW F 900 XR", "crosstourer"],
    ["Yamaha Tracer 7", "crosstourer"],
    ["BMW R 1300 RT", "tourer"],
    ["Vespa GTS 310", "scooter"],
    ["Honda SH 125", "scooter"],
    ["Simson Schwalbe", "moped"],
    ["Yamaha X-MAX 300", "maxi_scooter"],
    ["NIU NQiX 500", "electric_scooter"],
    ["Opel Corsa", "supermini"],
    ["VW Polo", "supermini"],
    ["Audi A3", "hatchback"],
    ["Škoda Kodiaq", "large_suv"],
    ["BMW X3", "large_suv"],
    ["Toyota Land Cruiser", "large_suv"],
    ["Toyota Yaris Cross", "crossover"],
    ["Toyota Yaris", "supermini"],
    ["Škoda Elroq", "electric_suv"],
    ["VW ID.3", "electric_hatch"],
    ["VW ID.7", "electric"],
    ["Mercedes CLA", "fastback"],
    ["Audi A5", "fastback"],
    ["Audi A6 Avant", "estate"],
    ["BMW 5er", "saloon"],
    ["VW Passat", "estate"],
    ["VW Transporter", "transporter"],
    ["Ford Transit", "transporter"],
    ["Mini Cooper", "compact"],
  ])("shows %s as %s", (spoken, id) => {
    expect(match(spoken)).toBe(id);
    expect(match(spoken, "van")).toBe(id);
  });

  it("shows every bike with a parts list as itself", () => {
    for (const { name } of PARTS_BIKES) expect(matchVehicle(name, DEFAULT_VEHICLE).name.en).toBe(name);
  });

  it("gets motorcycle or car right when only the make is known, and keeps a chosen type", () => {
    expect(match("Ducati", "van")).toBe(DEFAULT_VEHICLE.id);
    expect(match("Ducati", "moped")).toBe("moped");
    expect(match("Audi", "moped")).toBe("compact");
    expect(match("Audi", "convertible")).toBe("convertible");
  });

  it.each(["BMW", "Honda", "something old", "", "???"])("changes nothing for %j", (spoken) => {
    expect(match(spoken, "van")).toBe("van");
    expect(match(spoken, "cafe")).toBe("cafe");
  });
});
