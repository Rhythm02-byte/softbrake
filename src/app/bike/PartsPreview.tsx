"use client";

import { useState } from "react";
import { BikeViewer } from "@/components/BikeViewer";
import { PARTS, PART_LABELS, partsFor, type Part } from "@/lib/parts";

const CHOICES: { label: string; parts: Part[] }[] = [
  { label: "None", parts: [] },
  ...PARTS.map((part) => ({ label: PART_LABELS[part].en, parts: [part] })),
  { label: "Both tyres", parts: partsFor("safety", ["tyres"]) },
  { label: "Both brakes", parts: partsFor("safety", ["brakes"]) },
];

export function PartsPreview() {
  const [selected, setSelected] = useState(CHOICES[0]);
  return (
    <>
      <BikeViewer highlight={selected.parts} lang="en" />
      <div className="flex flex-wrap justify-center gap-2">
        {CHOICES.map((choice) => (
          <button
            key={choice.label}
            type="button"
            aria-pressed={choice === selected}
            onClick={() => setSelected(choice)}
            className="min-h-11 rounded-full border border-current px-4 aria-pressed:bg-foreground aria-pressed:text-background"
          >
            {choice.label}
          </button>
        ))}
      </div>
    </>
  );
}
