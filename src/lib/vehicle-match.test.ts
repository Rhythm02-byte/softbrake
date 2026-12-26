import { describe, expect, it } from "vitest";
import { matchVehicle } from "./vehicle-match";
import { ofKind, vehicleById } from "./vehicles";
import { PARTS_LISTS } from "./vehicle-parts";

const BIKE = vehicleById("z650");
const CAR = vehicleById("tiguan");

describe("matchVehicle", () => {
  it.each([
    ["BMW R 1300 GS", "gs"],
    ["Kawasaki Z900", "z900"],
    ["Zett 900", "z900"],
    ["Honda CBR-650 R", "cbr"],
    ["CFMoto 675 SR-R", "sr"],
    ["Kawasaki Z 650", "z650"],
    ["Honda CBR650R", "cbr"],
    ["Kawasaki Z900SE", "z900"],
    ["bmw r1300gs Adventure", "gs"],
    ["Vespa GTS 310", "vespa"],
    ["Vespa GTS Super 310", "vespa"],
    ["Yamaha MT-07", "mt07"],
    ["Yamaha MT 7", "mt07"],
    ["Honda CB 750 Hornet", "hornet"],
    ["Hornet 750", "hornet"],
    ["Yamaha Ténéré 700", "tenere"],
    ["CFMoto 450 MT", "mt450"],
    ["VW Golf", "golf"],
    ["Golf 8 GTI", "golf"],
    ["VW T-Roc", "t_roc"],
    ["Volkswagen Tiguan", "tiguan"],
    ["Mercedes GLC", "glc"],
    ["BMW X 1", "x1"],
    ["BMW X1", "x1"],
    ["Opel Corsa", "corsa"],
    ["BMW X3", "x3"],
    ["Audi A6 Avant", "a6"],
    ["Audi A 6", "a6"],
    ["Tesla Model Y", "model_y"],
    ["Škoda Elroq", "elroq"],
  ])("shows %s as %s", (spoken, id) => {
    expect(matchVehicle(spoken, BIKE).id).toBe(id);
    expect(matchVehicle(spoken, CAR).id).toBe(id);
  });

  // Common in Germany, or easy to mix up, but without a model of their own.
  it.each([
    ["bmw r1250gs adventure", "bike"],
    ["BMW S 1000 RR", "bike"],
    ["BMW C 400 GT", "bike"],
    ["BMW R 12 nineT", "bike"],
    ["Kawasaki Z 900 RS", "bike"],
    ["Honda CBR 650 F", "bike"],
    ["Honda CBR650F", "bike"],
    ["Kawasaki Z 650 RS", "bike"],
    ["Kawasaki Z 500", "bike"],
    ["Kawasaki Ninja 650", "bike"],
    ["BMW R 1250 RT", "bike"],
    ["Yamaha MT-09", "bike"],
    ["Royal Enfield Classic 350", "bike"],
    ["Honda Forza 125", "bike"],
    ["Golf 7 Variant", "car"],
    ["Golf Cabrio", "car"],
    ["VW e-Golf", "car"],
    ["VW T6 Bulli", "car"],
    ["VW ID.4", "car"],
    ["VW ID. Buzz", "car"],
    ["Škoda Octavia", "car"],
    ["Mercedes V-Klasse", "car"],
    ["Mercedes C 220 d", "car"],
    ["Audi A 4", "car"],
    ["BMW 3er Touring", "car"],
    ["BMW 320d", "car"],
    ["BMW Z4", "car"],
    ["BMW i4", "car"],
    ["Hyundai i30", "car"],
    ["Honda Civic", "car"],
    ["Tesla Model 3", "car"],
    ["Citroën Berlingo", "car"],
    ["Fiat 500", "car"],
    ["Yamaha Ténéré 700 World Raid", "bike"],
    ["Honda Africa Twin", "bike"],
    ["Honda XL 750 Transalp", "bike"],
    ["Honda CB 1000 Hornet", "bike"],
    ["BMW F 900 R", "bike"],
    ["KTM 690 SMC R", "bike"],
    ["Honda CMX 500 Rebel", "bike"],
    ["Harley-Davidson Sportster", "bike"],
    ["BMW F 900 XR", "bike"],
    ["Yamaha Tracer 7", "bike"],
    ["BMW R 1300 RT", "bike"],
    ["Vespa GTS 300", "bike"],
    ["Honda SH 125", "bike"],
    ["Simson Schwalbe", "bike"],
    ["Yamaha X-MAX 300", "bike"],
    ["NIU NQiX 500", "bike"],
    ["Opel Corsa-e", "car"],
    ["VW Polo", "car"],
    ["Audi A3", "car"],
    ["Škoda Kodiaq", "car"],
    ["BMW iX3", "car"],
    ["Toyota Land Cruiser", "car"],
    ["Toyota Yaris Cross", "car"],
    ["Toyota Yaris", "car"],
    ["Škoda Enyaq", "car"],
    ["VW ID.3", "car"],
    ["VW ID.7", "car"],
    ["Mercedes CLA", "car"],
    ["Audi A5", "car"],
    ["Audi A6 e-tron", "car"],
    ["BMW 5er", "car"],
    ["VW Passat", "car"],
    ["VW Transporter", "car"],
    ["Ford Transit", "car"],
    ["Mini Cooper", "car"],
  ] as const)("knows that %s is a %s, and changes the picture only if it has to", (spoken, kind) => {
    const [same, other] = kind === "bike" ? [BIKE, CAR] : [CAR, BIKE];
    expect(matchVehicle(spoken, same)).toBe(same);
    expect(matchVehicle(spoken, other)).toBe(ofKind(kind)[0]);
  });

  it("shows every vehicle with a parts list as itself", () => {
    for (const { name } of PARTS_LISTS) expect(matchVehicle(name, BIKE).name).toBe(name);
  });

  it("gets motorcycle or car right when only the make is known", () => {
    expect(matchVehicle("Ducati", CAR).kind).toBe("bike");
    expect(matchVehicle("Audi", BIKE).kind).toBe("car");
    expect(matchVehicle("Audi", CAR)).toBe(CAR);
  });

  it.each(["BMW", "Honda", "something old", "", "???"])("changes nothing for %j", (spoken) => {
    expect(matchVehicle(spoken, BIKE)).toBe(BIKE);
    expect(matchVehicle(spoken, CAR)).toBe(CAR);
  });
});
