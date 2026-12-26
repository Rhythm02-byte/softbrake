import { describe, expect, it } from "vitest";
import { ebaySearch, otherYear, partsAt, partsBike, PARTS_BIKES, SPOTS, spotOf, spotsOf } from "./bike-parts";

describe.each(PARTS_BIKES)("$name", (bike) => {
  it("is found by its own name", () => expect(partsBike(bike.name)).toBe(bike));

  it("has a full number, a source page and a place on the bike for every part", () => {
    const numbers = bike.parts.map((part) => part.number);
    expect(new Set(numbers).size).toBe(numbers.length);
    for (const part of bike.parts) {
      expect(spotsOf(bike)).toContain(part.spot);
      // Group references such as "41080" are not part numbers.
      expect(part.number).toMatch(/^[A-Z0-9-]{7,}$/);
      expect(part.source).toMatch(/^https:\/\//);
      expect(part.name.en && part.name.de).toBeTruthy();
    }
    expect(partsAt(bike, null)).toHaveLength(bike.parts.length);
  });
});

it("never offers a similar bike's parts", () => {
  expect(partsBike("Kawasaki Z 900 RS")).toBeNull();
  expect(partsBike("Yamaha MT-07")).toBeNull();
});

it("offers no chain for a bike with a drive shaft", () => {
  expect(spotsOf(partsBike("BMW R 1300 GS"))).not.toContain("chain");
  expect(spotsOf(null)).toEqual([...SPOTS]);
});

it("knows what was clicked", () => {
  expect(spotOf("headlight")).toBe("headlight");
  expect(spotOf("wheel_front")).toBe("axle_front");
  expect(spotOf("seat")).toBeNull();
});

it("notices when the catalogue was for another year", () => {
  const bike = partsBike("Kawasaki Z 900")!;
  expect(otherYear(bike, "2025")).toBe(false);
  expect(otherYear(bike, "2019")).toBe(true);
  expect(otherYear(bike, "")).toBe(true);
});

it("searches eBay for the make and the number", () => {
  const bike = partsBike("BMW R 1300 GS")!;
  const part = partsAt(bike, "oil_filter")[0];
  expect(ebaySearch(bike, part)).toBe("https://www.ebay.de/sch/i.html?_nkw=BMW+11427105320");
});
