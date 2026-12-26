import { describe, expect, it } from "vitest";
import { ebaySearch, fittingVersions, otherYear, partsAt, partsVehicle, PARTS_LISTS, partsVersions, SPOTS, spotOf, spotsOf, vehicleText, yearsOf } from "./vehicle-parts";
import { VEHICLES } from "./vehicles";

const kindOf = (name: string) => VEHICLES.find((vehicle) => vehicle.name === name)!.kind;

describe.each(PARTS_LISTS)("$name, $years", (bike) => {
  it("is found by its own name", () => expect(partsVersions(bike.name)).toContain(bike));

  it("has a full number, a source page and a place on the bike for every part", () => {
    const numbers = bike.parts.map((part) => part.number);
    expect(new Set(numbers).size).toBe(numbers.length);
    for (const part of bike.parts) {
      expect(spotsOf(bike, kindOf(bike.name))).toContain(part.spot);
      // Group references such as "41080" are not part numbers. Vespa's shortest have six characters.
      expect(part.number).toMatch(/^[A-Z0-9-]{6,}$/);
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
  for (const other of [
    "Yamaha MT-09", "Yamaha MT-07 Y-AMT", "Yamaha Tracer 7", "Yamaha Ténéré 700 World Raid", "Yamaha Ténéré 700 Rally",
    "Honda CB 750", "Honda CB 500 Hornet", "Honda CB 1000 Hornet", "Vespa GTS 300", "Vespa GTS 125", "CFMoto 800 MT", "VW T7",
    "Opel Corsa-e", "BMW iX3", "BMW X3 M", "Audi A6 e-tron", "Audi A6 allroad", "Tesla Model 3", "Skoda Enyaq",
  ])
    expect(partsVehicle(other), other).toBeNull();
});

it("offers no chain for a bike with a drive shaft or a belt, and no chain or axles for a car", () => {
  expect(spotsOf(partsVehicle("BMW R 1300 GS"), "bike")).not.toContain("chain");
  expect(spotsOf(partsVehicle("Vespa GTS 310"), "bike")).not.toContain("chain");
  expect(spotsOf(null, "bike")).toEqual([...SPOTS]);
  expect(spotsOf(partsVehicle("VW Golf 8"), "car")).toEqual([
    "headlight", "brake_front", "tyre_front", "oil_filter", "brake_rear", "tyre_rear",
  ]);
});

it("offers no oil filter for an electric car", () => {
  for (const name of ["Tesla Model Y", "Skoda Elroq"])
    for (const list of partsVersions(name)) {
      expect(spotsOf(list, "car")).toEqual(["headlight", "brake_front", "tyre_front", "brake_rear", "tyre_rear"]);
      expect(partsAt(list, "oil_filter")).toEqual([]);
    }
  for (const name of ["Opel Corsa", "BMW X3", "Audi A6"]) expect(spotsOf(partsVehicle(name), "car")).toContain("oil_filter");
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
  expect(yearsOf(partsVehicle("Kawasaki Z 900")!)).toBe("2025–2026");
  expect(yearsOf(partsVehicle("CFMoto 675 SR-R")!)).toBe("");
});

describe("the versions of one vehicle", () => {
  const numbers = (spoken: string, year: string) =>
    fittingVersions(spoken, year).flatMap((list) => partsAt(list, "brake_front")).map(({ number }) => number);
  const versions = (spoken: string, year: string) => fittingVersions(spoken, year).map(({ version }) => version?.en);

  it("come with the one in the picture first, and only one is in the picture", () => {
    for (const { name } of PARTS_LISTS) {
      expect(partsVersions(name).map((list) => Boolean(list.otherPicture)).indexOf(true)).not.toBe(0);
      expect(partsVehicle(name)!.otherPicture).toBeFalsy();
    }
  });

  it("have a name wherever a year fits two of them", () => {
    for (const { name } of PARTS_LISTS) {
      for (let year = 2015; year <= 2030; year++) {
        const lists = fittingVersions(name, String(year));
        if (lists.length > 1) expect(new Set(lists.map((list) => list.version?.en)).size).toBe(lists.length);
        if (lists.length > 1) expect(lists.every((list) => list.version && list.said)).toBe(true);
      }
    }
  });

  it("are chosen by the model year", () => {
    expect(numbers("Kawasaki Z 900", "2024")).toContain("43082-0195");
    expect(numbers("Kawasaki Z 900", "2025")).toContain("43082-0222");
    expect(numbers("Kawasaki Z 900", "2024")).not.toContain("43082-0222");
  });

  it("are never swapped for another year", () => {
    expect(fittingVersions("Kawasaki Z 900", "2019")).toEqual([]);
    expect(fittingVersions("Honda CBR 650 R", "2026")).toEqual([]);
  });

  it("both stay when the year fits two, until the rider says which", () => {
    expect(versions("VW Tiguan", "2024")).toEqual(["Tiguan 3, from 2024", "Tiguan 2, until April 2024"]);
    expect(versions("VW Tiguan 2", "2024")).toEqual(["Tiguan 2, until April 2024"]);
    expect(versions("Tiguan III", "")).toEqual(["Tiguan 3, from 2024"]);
    expect(versions("Tiguan II", "")).toEqual(["Tiguan 2, until April 2024"]);
    expect(versions("VW Tiguan 2", "2026")).toEqual([]);
    expect(versions("Tiguan 2.0 TDI", "2022")).toEqual(["Tiguan 2, until April 2024"]);
    expect(versions("Tiguan 2.0 TDI", "2025")).toEqual(["Tiguan 3, from 2024"]);
    expect(versions("BMW X1 F48", "2022")).toEqual(["Old X1 (F48), until August 2022"]);
    expect(versions("Mercedes GLC", "2022")).toHaveLength(2);
    expect(versions("VW T-Roc 2", "")).toEqual(["Second T-Roc, from autumn 2025"]);
    expect(versions("BMW X3", "2024")).toEqual(["New X3 (G45), from late 2024", "Previous X3 (G01), until late 2024"]);
    expect(versions("BMW X3 G01", "2024")).toEqual(["Previous X3 (G01), until late 2024"]);
    expect(versions("Audi A6", "2025")).toHaveLength(2);
    expect(versions("Audi A6 C8", "2025")).toEqual(["Previous A6 (C8), until 2025"]);
    expect(versions("Tesla Model Y", "2025")).toHaveLength(2);
    expect(versions("Tesla Model Y Juniper", "2025")).toEqual(["New Model Y (Juniper), from 2025"]);
    expect(versions("Tesla Model Y pre-Juniper", "2025")).toEqual(["First Model Y, until early 2025"]);
    expect(versions("Tesla Model Y", "2023")).toEqual(["First Model Y, until early 2025"]);
  });

  it("stay possible when the catalogue names no year", () => {
    expect(fittingVersions("BMW R 1300 GS", "2025")).toHaveLength(1);
  });
});

describe("the vehicle on a report", () => {
  const [newest, older] = partsVersions("Kawasaki Z 900");

  it("names the version the rider picked", () => {
    expect(vehicleText("Kawasaki Z 900", "", older)).toBe("Kawasaki Z 900, 2021–2024");
    expect(vehicleText("BMW X1", "", partsVersions("BMW X1")[1])).toBe("BMW X1, Old X1 (F48), until August 2022");
  });

  it("keeps the exact year if the rider said one", () => {
    expect(vehicleText("Kawasaki Z 900", "2025", newest)).toBe("Kawasaki Z 900, 2025");
    expect(vehicleText("BMW X1", "2022", partsVersions("BMW X1")[0])).toBe("BMW X1, 2022, New X1 (U11), from autumn 2022");
  });

  it("names both if the rider picked a version from other years than the one they said", () => {
    expect(vehicleText("Kawasaki Z 900", "2022", newest)).toBe(`Kawasaki Z 900, 2022, ${yearsOf(newest)}`);
  });

  it("adds nothing if neither is known", () => {
    expect(vehicleText("BMW R 1300 GS")).toBe("BMW R 1300 GS");
    expect(vehicleText("BMW R 1300 GS", "", null)).toBe("BMW R 1300 GS");
  });
});
