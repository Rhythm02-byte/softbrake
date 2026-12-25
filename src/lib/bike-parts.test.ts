import { describe, expect, it } from "vitest";
import { AREAS, ebaySearch, otherYear, partsBike, PARTS_BIKES, partsIn, slug } from "./bike-parts";

describe.each(PARTS_BIKES)("$name", (bike) => {
  it("is found by its own name and says so where a number is missing", () => {
    expect(partsBike(bike.name)).toBe(bike);
    const empty = AREAS.filter((area) => partsIn(bike, area).length === 0);
    expect(bike.missing.en.length).toBeGreaterThanOrEqual(empty.length);
    expect(bike.missing.de).toHaveLength(bike.missing.en.length);
  });

  it("has a full number and a source page for every part", () => {
    const numbers = bike.parts.map((part) => part.number);
    expect(new Set(numbers).size).toBe(numbers.length);
    for (const part of bike.parts) {
      expect(AREAS).toContain(part.area);
      // Group references such as "41080" are not part numbers.
      expect(part.number).toMatch(/^[A-Z0-9-]{7,}$/);
      expect(part.source).toMatch(/^https:\/\//);
      expect(part.name.en && part.name.de).toBeTruthy();
    }
  });
});

it("never offers a similar bike's parts", () => {
  expect(partsBike("Kawasaki Z 900 RS")).toBeNull();
  expect(partsBike("Yamaha MT-07")).toBeNull();
});

it("notices when the catalogue was for another year", () => {
  const bike = partsBike("Kawasaki Z 900")!;
  expect(otherYear(bike, "2025")).toBe(false);
  expect(otherYear(bike, "2019")).toBe(true);
  expect(otherYear(bike, "")).toBe(true);
});

it("builds links", () => {
  const bike = partsBike("BMW R 1300 GS")!;
  expect(slug(bike)).toBe("bmw-r-1300-gs");
  expect(ebaySearch(bike.parts[0])).toBe("https://www.ebay.de/sch/i.html?_nkw=34117108409");
});
