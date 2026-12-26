import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PARTS_LISTS, SPOTS, spotsOf } from "./vehicle-parts";
import data from "./parts.json";
import { describeParts, PARTS, partsFor } from "./parts";
import { CATEGORIES } from "./routing";
import { VEHICLES } from "./vehicles";

type Gltf = {
  nodes: { name: string; mesh?: number }[];
  meshes: { primitives: { indices: number }[] }[];
  accessors: { count: number }[];
};

/** A .glb is a 12-byte header, then a JSON chunk: 4-byte length, 4-byte type, data. */
function readGlb(path: string): Gltf {
  const file = readFileSync(path);
  expect(file.toString("ascii", 0, 4)).toBe("glTF");
  return JSON.parse(file.toString("utf8", 20, 20 + file.readUInt32LE(12)));
}

describe.each(VEHICLES)("$id", ({ id, model, kind, name }) => {
  const vehicle = readGlb(`public${model}`);

  it.each(PARTS)("has a visible object named %s", (part) => {
    const matches = vehicle.nodes.filter((node) => node.name === part);
    expect(matches).toHaveLength(1);
    expect(matches[0].mesh).toBeDefined();
  });

  it.runIf(kind === "car")("has the covers the app takes off to show brakes and dashboard", () => {
    const names = vehicle.nodes.filter((node) => node.mesh !== undefined).map((node) => node.name);
    expect(names).toEqual(expect.arrayContaining(["rims_front", "rims_rear", "windows", "body"]));
  });

  const list = PARTS_LISTS.find(({ name: listed }) => listed === name);
  it("has everything a rider can look up", () => {
    const names = vehicle.nodes.filter((node) => node.mesh !== undefined).map((node) => node.name);
    expect(SPOTS.filter((spot) => names.includes(spot))).toEqual(spotsOf(list!, kind));
  });

  it("has a small still image for the time the model loads (npm run stills)", () => {
    const image = readFileSync(`public/stills/${id}.webp`);
    expect(image.toString("ascii", 8, 12)).toBe("WEBP");
    expect(image.length).toBeLessThan(120_000);
  });

  it("stays light enough for a phone", () => {
    const triangles = vehicle.meshes
      .flatMap((mesh) => mesh.primitives)
      .reduce((sum, primitive) => sum + vehicle.accessors[primitive.indices].count / 3, 0);
    expect(triangles).toBeLessThan(80_000);
  });
});

describe("partsFor", () => {
  it("only names parts that exist, for every term and category", () => {
    const used = [...Object.values(data.bySafetyTerm), ...Object.values(data.byCategory)].flat();
    expect(used.filter((part) => !(PARTS as string[]).includes(part))).toEqual([]);
    expect(Object.keys(data.byCategory).sort()).toEqual([...CATEGORIES].sort());
  });

  it("follows the category when there are no safety terms", () => {
    expect(partsFor("connectivity")).toEqual(["telematics_unit"]);
    expect(partsFor("account")).toEqual([]);
  });

  it("lets safety terms override the category", () => {
    expect(partsFor("app_bug", ["brakes"])).toEqual(["brake_front", "brake_rear"]);
  });

  it("combines several terms without repeats", () => {
    expect(partsFor("safety", ["emergency call", "accident", "tyres"])).toEqual([
      "dashboard",
      "tyre_front",
      "tyre_rear",
    ]);
  });

  it("ignores a safety term it does not know and falls back to the category", () => {
    expect(partsFor("navigation", ["something new"])).toEqual(["dashboard"]);
  });
});

describe("describeParts", () => {
  it("names a pair once, because triage can't tell front from rear", () => {
    expect(describeParts(partsFor("safety", ["brakes"]), "en")).toBe("Brakes");
    expect(describeParts(partsFor("safety", ["accident", "tyres"]), "de")).toBe("Display, Reifen");
  });

  it("names a single part exactly", () => {
    expect(describeParts(["brake_front"], "en")).toBe("Front brake");
    expect(describeParts(["brake_front"], "en", "car")).toBe("Front brakes");
    expect(describeParts(["dashboard"], "de", "car")).toBe("Display");
  });
});
