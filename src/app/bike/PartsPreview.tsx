"use client";

import { useState } from "react";
import { BikeViewer } from "@/components/BikeViewer";
import { VehiclePicker } from "@/components/VehiclePicker";
import { PARTS, PART_LABELS, partsFor, type Part } from "@/lib/parts";
import { DEFAULT_VEHICLE, type Vehicle } from "@/lib/vehicles";

const CHOICES: { label: string; parts: Part[] }[] = [
  { label: "None", parts: [] },
  ...PARTS.map((part) => ({ label: PART_LABELS[part].en, parts: [part] })),
  { label: "Both tyres", parts: partsFor("safety", ["tyres"]) },
  { label: "Both brakes", parts: partsFor("safety", ["brakes"]) },
];

export function PartsPreview() {
  const [selected, setSelected] = useState(CHOICES[0]);
  const [vehicle, setVehicle] = useState<Vehicle>(DEFAULT_VEHICLE);
  return (
    <>
      <VehiclePicker vehicle={vehicle} lang="en" onChange={setVehicle} />
      <BikeViewer vehicle={vehicle} highlight={selected.parts} lang="en" />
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
