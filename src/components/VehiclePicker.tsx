import type { Lang } from "@/lib/messages";
import { MESSAGES } from "@/lib/messages";
import { KINDS, ofKind, vehicleById, type Vehicle } from "@/lib/vehicles";

/** Motorcycle or car, then which model. It lies over the picture, so it takes no room from the page. */
export function VehiclePicker({
  vehicle,
  lang,
  onChange,
}: {
  vehicle: Vehicle;
  lang: Lang;
  onChange: (vehicle: Vehicle) => void;
}) {
  const t = MESSAGES[lang];
  return (
    <div role="group" aria-label={t.vehicle} className="flex flex-wrap items-center">
      {KINDS.map((kind) => (
        <button
          key={kind}
          type="button"
          aria-pressed={vehicle.kind === kind}
          onClick={() => vehicle.kind !== kind && onChange(ofKind(kind)[0])}
          className="min-h-11 bg-background px-2 text-note text-quiet underline-offset-8 first:-ml-2 hover:text-foreground aria-pressed:font-semibold aria-pressed:text-foreground aria-pressed:underline aria-pressed:decoration-2"
        >
          {t.kinds[kind]}
        </button>
      ))}
      {/* Its own arrow, because Safari's built-in style ignores the height. */}
      <div className="relative ml-auto lg:ml-4">
        <select
          aria-label={t.vehicleType}
          value={vehicle.id}
          onChange={(event) => onChange(vehicleById(event.target.value))}
          className="min-h-11 appearance-none rounded-[2px] border border-control bg-background pr-9 pl-3 text-note"
        >
          {ofKind(vehicle.kind).map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 fill-none stroke-current stroke-2"
        >
          <path d="m5 9 7 7 7-7" />
        </svg>
      </div>
    </div>
  );
}
