import { expect, it } from "vitest";
import { findRealBike } from "./real-bikes";

it.each([
  ["BMW R 1300 GS", "BMW R 1300 GS", "adventure"],
  ["bmw r1300gs Adventure", "BMW R 1300 GS", "adventure"],
  ["Kawasaki Z900", "Kawasaki Z 900", "naked"],
  ["zed 900", "Kawasaki Z 900", "naked"],
  ["Honda CBR-650 R", "Honda CBR 650 R", "sport"],
  ["CF Moto 675 SR-R", "CFMoto 675 SR-R", "sport"],
  ["Kawasaki Z 650", "Kawasaki Z 650", "naked"],
])("recognises %s", (spoken, name, type) => {
  expect(findRealBike(spoken)).toEqual({ name, type });
});

it.each(["BMW R 1250 GS", "Kawasaki Z 900 RS", "Kawasaki Ninja 650", "Honda CB 650 R", "Kawasaki", ""])(
  "does not guess for %j",
  (spoken) => {
    expect(findRealBike(spoken)).toBeNull();
  },
);
