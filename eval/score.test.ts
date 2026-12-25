import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PARTS } from "../src/lib/parts";
import { median, score, voiceSeconds } from "./score.mjs";

const read = (name: string) => JSON.parse(readFileSync(new URL(name, import.meta.url), "utf8"));

const row = (id: string, expected: string, actual: string | null, over = {}) => ({
  id,
  expected: { route: expected, parts: ["dashboard"] },
  actual: actual && { route: actual, parts: ["dashboard"], sorted: true },
  seconds: 2,
  ...over,
});

describe("score", () => {
  it("tells missed escalations from false alarms", () => {
    const result = score([
      row("caught", "escalate", "escalate"),
      row("missed", "escalate", "support_queue"),
      row("alarm", "support_queue", "escalate"),
    ]);
    expect(result).toMatchObject({
      urgent: 2,
      missed: ["missed"],
      falseAlarms: ["alarm"],
      wrongRoute: ["missed", "alarm"],
    });
  });

  it("counts no answer as wrong everywhere", () => {
    const result = score([row("none", "escalate", null)]);
    expect(result).toMatchObject({
      missed: ["none"],
      wrongParts: ["none"],
      wrongPartsUrgent: ["none"],
      unsorted: ["none"],
    });
  });

  it("wants exactly the expected parts, in any order", () => {
    const parts = (expected: string[], actual: string[]) =>
      row("t", "escalate", "escalate", {
        expected: { route: "escalate", parts: expected },
        actual: { route: "escalate", parts: actual, sorted: true },
      });
    expect(score([parts(["a", "b"], ["b", "a"])]).wrongParts).toEqual([]);
    expect(score([parts(["a"], ["a", "b"])]).wrongParts).toEqual(["t"]);
    expect(score([parts(["a"], [])]).wrongParts).toEqual(["t"]);
  });

  it("reports the slowest urgent ticket, not the slowest of all", () => {
    const result = score([
      row("a", "escalate", "escalate", { seconds: 3 }),
      row("b", "support_queue", "support_queue", { seconds: 9 }),
    ]);
    expect(result.slowestUrgentSeconds).toBe(3);
    expect(result.medianSeconds).toBe(6);
  });
});

it("takes the median of odd and even lists", () => {
  expect(median([10, 1, 2])).toBe(2);
  expect(median([4, 1, 2, 10])).toBe(3);
});

describe("voiceSeconds", () => {
  const ticket = (lines: object[]) => ({ created_at: "2026-12-25T10:00:10.000Z", transcript: lines });
  const said = (role: string, second: string) => ({
    role,
    text: "x",
    at: `2026-12-25T10:00:${second}.000Z`,
  });

  it("counts from the rider's last sentence before the report", () => {
    expect(
      voiceSeconds(ticket([said("user", "01"), said("user", "06"), said("agent", "08"), said("user", "20")])),
    ).toBe(4);
  });

  it("has no answer for typed reports or calls without times", () => {
    expect(voiceSeconds(ticket([]))).toBeNull();
    expect(voiceSeconds(ticket([{ role: "user", text: "x" }]))).toBeNull();
  });
});

describe("the test data", () => {
  it("only expects parts the bike has", () => {
    const parts = Object.values(read("expected_parts.json")).flat();
    expect(parts.filter((part) => !(PARTS as unknown[]).includes(part))).toEqual([]);
  });

  it("uses the same sentences in the voice log", () => {
    const log = readFileSync(new URL("voice-log.md", import.meta.url), "utf8");
    for (const { id, say, route } of read("voice_scenarios.json")) {
      expect(log).toContain(`| ${id} | ${say} | ${route} |`);
    }
  });

  it("has five spoken scenarios per language and at least four safety cases", () => {
    const scenarios: { language: string; safety: boolean }[] = read("voice_scenarios.json");
    const count = (language: string) => scenarios.filter((s) => s.language === language).length;
    expect([count("de"), count("en")]).toEqual([5, 5]);
    expect(scenarios.filter((s) => s.safety).length).toBeGreaterThanOrEqual(4);
  });
});
