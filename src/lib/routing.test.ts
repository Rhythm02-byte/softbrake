import { describe, expect, it } from "vitest";
import cases from "./routing.cases.json";
import { CATEGORIES, URGENCIES, route, type Category, type Urgency } from "./routing";

describe("route", () => {
  it("covers every category and urgency, with and without safety terms", () => {
    expect(cases).toHaveLength(CATEGORIES.length * URGENCIES.length * 2);
  });

  it.each(cases)(
    "$category / $urgency / $safety_terms goes to $route, as in routing.py",
    ({ category, urgency, safety_terms, route: expected }) => {
      expect(route(category as Category, urgency as Urgency, safety_terms)).toBe(expected);
    },
  );
});
