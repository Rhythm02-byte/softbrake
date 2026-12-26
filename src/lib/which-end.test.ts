import { describe, expect, it } from "vitest";
import type { Part } from "./parts";
import { narrowToEnd } from "./which-end";

const BRAKES: Part[] = ["brake_front", "brake_rear"];
const TYRES: Part[] = ["tyre_front", "tyre_rear"];

describe("the end the rider names", () => {
  it.each([
    ["My front brake feels soft", "brake_front"],
    ["the FRONT brakes, they squeal", "brake_front"],
    ["Front-wheel brake is dragging", "brake_front"],
    ["the brake at the front is not working", "brake_front"],
    ["My rear brake does nothing", "brake_rear"],
    ["the back brake is grinding since I came back home", "brake_rear"],
    ["Die Vorderbremse fühlt sich weich an", "brake_front"],
    ["Meine Vorderradbremse funktioniert nicht", "brake_front"],
    ["Die vordere Bremse quietscht", "brake_front"],
    ["Die Bremse vorne ist weich", "brake_front"],
    ["Die Hinterradbremse schleift", "brake_rear"],
    ["Die hinteren Bremsen schleifen", "brake_rear"],
    ["Bremse hinten ohne Wirkung", "brake_rear"],
    ["Meine Heckbremse schleift", "brake_rear"],
    ["My front brake isn't working", "brake_front"],
    ["My front brake stopped working", "brake_front"],
    ["Die Vorderbremse geht nicht mehr", "brake_front"],
  ])("%s", (words, part) => expect(narrowToEnd(BRAKES, words)).toEqual([part]));

  it.each([
    ["There is a nail in my rear tyre", "tyre_rear"],
    ["front left tire is flat", "tyre_front"],
    ["Mein Hinterreifen verliert Luft", "tyre_rear"],
    ["Der vordere Reifen ist platt", "tyre_front"],
  ])("%s", (words, part) => expect(narrowToEnd(TYRES, words)).toEqual([part]));
});

describe("both stay marked if it is unclear", () => {
  it.each([
    "My brake feels soft",
    "The brakes squeal",
    "Front and rear brakes are soft",
    "The front brake is soft and the back one too",
    "The front brake is fine, but the bike does not stop",
    "Not the front brake, the other one",
    "Both front brakes and the others squeal",
    "My front brake is soft. Now the brakes squeal",
    "Something at the front hits the brake",
    "The car in front of me stopped and my brake failed",
    "I had to brake for the car behind me and now I am back home",
    "Die Bremse ist weich",
    "Vorderbremse und Hinterbremse sind weich",
    "Beide Bremsen vorne und die anderen quietschen",
    "Die Vorderbremse funktioniert, aber ich komme nicht zum Stehen",
    "Nicht die Vorderbremse, die andere",
    "Das Auto hinter mir hat meine Bremse beschädigt",
    "nothing happens when I pull the front lever",
    "The front brake is soft and so is the other one",
    "My front brake squeals and the back too",
    "Back and front brakes are soft",
    "The front brake is working, but the bike won't stop",
    "I had to brake in front of a traffic light and nothing happened",
    "A car stopped in front. Brakes did not respond",
    "On my way back, brakes failed",
    "Vorderbremse und Heckbremse sind weich",
    "Hinter- und Vorderbremse sind weich",
    "Die Vorderbremse ist weich und die andere auch",
    "Die Vorderbremse geht, aber das Motorrad hält nicht",
    "",
  ])("%s", (words) => expect(narrowToEnd(BRAKES, words)).toEqual(BRAKES));
});

it("leaves every other part alone", () => {
  expect(narrowToEnd(["dashboard"], "my front brake")).toEqual(["dashboard"]);
  expect(narrowToEnd(["brake_rear"], "my front brake")).toEqual(["brake_rear"]);
  expect(narrowToEnd([...BRAKES, "sensor_unit"], "front brake")).toEqual(["brake_front", "sensor_unit"]);
  expect(narrowToEnd([...TYRES, ...BRAKES], "my rear tyre is flat and the brake is soft")).toEqual([
    "tyre_rear",
    ...BRAKES,
  ]);
});
