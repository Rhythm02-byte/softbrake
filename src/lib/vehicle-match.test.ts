import { describe, expect, it } from "vitest";
import { PARTS_BIKES } from "./bike-parts";
import { matchVehicle } from "./vehicle-match";
import { DEFAULT_VEHICLE, vehicleById } from "./vehicles";

const match = (spoken: string, current = "moped") => matchVehicle(spoken, vehicleById(current)).id;

describe("matchVehicle", () => {
  it.each([
    // The most registered motorcycles and cars in Germany in 2026, and names that are easy to mix up.
    ["BMW R 1300 GS", "gs"],
    ["bmw r1250gs adventure", "standard"],
    ["BMW S 1000 RR", "standard"],
    ["BMW C 400 GT", "moped"],
    ["BMW R 12 nineT", "cafe"],
    ["Kawasaki Z900", "z900"],
    ["Zett 900", "z900"],
    ["Kawasaki Z 900 RS", "cafe"],
    ["Honda CBR-650 R", "cbr"],
    ["CFMoto 675 SR-R", "sr"],
    ["Kawasaki Z 650", "z650"],
    ["BMW R 1250 RT", "standard"],
    ["Yamaha MT-07", "standard"],
    ["Royal Enfield Classic 350", "cafe"],
    ["Honda Forza 125", "moped"],
    ["VW Golf", "compact"],
    ["Golf 7 Variant", "estate"],
    ["Golf Cabrio", "convertible"],
    ["VW e-Golf", "electric"],
    ["VW T-Roc", "estate"],
    ["Volkswagen Tiguan", "estate"],
    ["VW T6 Bulli", "van"],
    ["VW ID.4", "electric"],
    ["VW ID. Buzz", "van"],
    ["Škoda Octavia", "estate"],
    ["Mercedes GLC", "estate"],
    ["Mercedes V-Klasse", "van"],
    ["Mercedes C 220 d", "estate"],
    ["Audi A 4", "estate"],
    ["BMW X 1", "estate"],
    ["BMW X1", "estate"],
    ["BMW 3er Touring", "estate"],
    ["BMW 320d", "estate"],
    ["BMW Z4", "convertible"],
    ["BMW i4", "electric"],
    ["Hyundai i30", "compact"],
    ["Honda Civic", "compact"],
    ["Tesla Model Y", "electric"],
    ["Citroën Berlingo", "van"],
    ["Fiat 500", "compact"],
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
