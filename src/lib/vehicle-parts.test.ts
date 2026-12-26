import { describe, expect, it } from "vitest";
import { ebaySearch, otherYear, partsAt, partsVehicle, PARTS_LISTS, SPOTS, spotOf, spotsOf, yearsOf } from "./vehicle-parts";
import { VEHICLES } from "./vehicles";

const kindOf = (name: string) => VEHICLES.find((vehicle) => vehicle.name === name)!.kind;

describe.each(PARTS_LISTS)("$name", (bike) => {
  it("is found by its own name", () => expect(partsVehicle(bike.name)).toBe(bike));

  it("has a full number, a source page and a place on the bike for every part", () => {
    const numbers = bike.parts.map((part) => part.number);
    expect(new Set(numbers).size).toBe(numbers.length);
    for (const part of bike.parts) {
      expect(spotsOf(bike, kindOf(bike.name))).toContain(part.spot);
      // Group references such as "41080" are not part numbers.
      expect(part.number).toMatch(/^[A-Z0-9-]{7,}$/);
      expect(part.source).toMatch(/^https:\/\//);
      expect(part.name.en && part.name.de).toBeTruthy();
    }
    expect(partsAt(bike, null)).toHaveLength(bike.parts.length);
  });

  it("has a source page for every spec, one per place, always with the tyres and brakes", () => {
    const spots = bike.specs.map((spec) => spec.spot);
    expect(new Set(spots).size).toBe(spots.length);
    expect(spots).toEqual(expect.arrayContaining(["tyre_front", "tyre_rear", "brake_front", "brake_rear"]));
    for (const spec of bike.specs) {
      expect(spotsOf(bike, kindOf(bike.name))).toContain(spec.spot);
      expect(spec.source).toMatch(/^https:\/\//);
      expect(spec.text.en && spec.text.de).toBeTruthy();
    }
  });
});

it("never offers a similar bike's parts", () => {
  expect(partsVehicle("Kawasaki Z 900 RS")).toBeNull();
  expect(partsVehicle("Yamaha MT-07")).toBeNull();
});

it("offers no chain for a bike with a drive shaft, and no chain or axles for a car", () => {
  expect(spotsOf(partsVehicle("BMW R 1300 GS"), "bike")).not.toContain("chain");
  expect(spotsOf(null, "bike")).toEqual([...SPOTS]);
  expect(spotsOf(partsVehicle("VW Golf 8"), "car")).toEqual([
    "headlight", "brake_front", "tyre_front", "oil_filter", "brake_rear", "tyre_rear",
  ]);
});

it("knows what was clicked", () => {
  expect(spotOf("headlight")).toBe("headlight");
  expect(spotOf("wheel_front")).toBe("axle_front");
  expect(spotOf("seat")).toBeNull();
});

it("notices when the catalogue was for another year", () => {
  const bike = partsVehicle("Kawasaki Z 900")!;
  expect(otherYear(bike, "2025")).toBe(false);
  expect(otherYear(bike, "2019")).toBe(true);
  expect(otherYear(bike, "")).toBe(true);
});

it("searches eBay for the make and the number", () => {
  const bike = partsVehicle("BMW R 1300 GS")!;
  const part = partsAt(bike, "oil_filter")[0];
  expect(ebaySearch(bike, part)).toBe("https://www.ebay.de/sch/i.html?_nkw=BMW+11427105320");
});

it("writes several model years as a range", () => {
  expect(yearsOf(partsVehicle("VW Golf 8")!)).toBe("2020–2026");
  expect(yearsOf(partsVehicle("Kawasaki Z 900")!)).toBe("2025");
  expect(yearsOf(partsVehicle("CFMoto 675 SR-R")!)).toBe("");
});
