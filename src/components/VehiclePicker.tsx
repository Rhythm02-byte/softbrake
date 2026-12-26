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
      <select
        aria-label={t.vehicleType}
        value={vehicle.id}
        onChange={(event) => onChange(vehicleById(event.target.value))}
        className="ml-auto min-h-11 rounded-[2px] border border-control bg-background px-2 text-note lg:ml-4"
      >
        {ofKind(vehicle.kind).map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </div>
  );
}
