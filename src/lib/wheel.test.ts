import { describe, expect, it } from "vitest";
import { nearestTurn, wheelMeans } from "./wheel";

const event = { deltaX: 0, deltaY: 0, deltaMode: 0, ctrlKey: false };

describe("wheelMeans", () => {
  it.each([
    ["two fingers up or down", { deltaY: 7, wheelDeltaY: -21 }, "turn"],
    ["two fingers sideways", { deltaX: -12, wheelDeltaY: 0 }, "turn"],
    ["a pinch", { deltaY: -3.2, wheelDeltaY: 120, ctrlKey: true }, "pinch"],
    ["a mouse wheel on Windows", { deltaY: 100, wheelDeltaY: -120 }, "wheel"],
    ["a mouse wheel on a Mac", { deltaY: 4.000244140625, wheelDeltaY: -120 }, "wheel"],
    ["a mouse wheel that counts lines", { deltaY: 3, deltaMode: 1 }, "wheel"],
  ])("reads %s", (_, change, meaning) => {
    expect(wheelMeans({ ...event, ...change })).toBe(meaning);
  });
});

describe("nearestTurn", () => {
  it("unwinds full rounds but keeps the direction", () => {
    expect(nearestTurn(0.7 + 6 * Math.PI, 0.7)).toBeCloseTo(0.7);
    expect(nearestTurn(-3, 3)).toBeCloseTo(2 * Math.PI - 3);
    expect(nearestTurn(1, 0.5)).toBe(1);
  });
});
