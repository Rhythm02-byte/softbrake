import {
  ebaySearch,
  otherYear,
  partsAt,
  PARTS_BIKES,
  PARTS_CHECKED,
  SPOT_NAMES,
  spotsOf,
  type PartsBike,
  type Spot,
} from "@/lib/bike-parts";
import { MESSAGES, type Lang } from "@/lib/messages";

const choice =
  "min-h-11 text-left text-quiet underline-offset-8 hover:text-foreground aria-pressed:font-semibold aria-pressed:text-foreground aria-pressed:underline aria-pressed:decoration-2";
const link = "inline-flex min-h-11 items-center underline underline-offset-4";

/** Under the 3D bike: choose the bike, choose a part here or on the model, get its number. */
export function PartsPanel({
  bike,
  year,
  spot,
  lang,
  onBike,
  onSpot,
}: {
  bike: PartsBike | null;
  /** The rider's model year if they said it, otherwise empty. */
  year: string;
  spot: Spot | null;
  lang: Lang;
  onBike: (bike: PartsBike) => void;
  onSpot: (spot: Spot | null) => void;
}) {
  const t = MESSAGES[lang].parts;
  const parts = bike ? partsAt(bike, spot) : [];
  return (
    <section id="parts" aria-labelledby="parts-title" className="flex flex-col gap-5 border-t border-line pt-5">
      <h2 id="parts-title" className="font-display text-[1.75rem] leading-tight font-semibold">
        {t.title}
      </h2>

      <div role="group" aria-label={t.bikes} className="flex flex-wrap gap-x-6">
        {PARTS_BIKES.map((option) => (
          <button
            key={option.name}
            type="button"
            aria-pressed={option === bike}
            onClick={() => onBike(option)}
            className={`${choice} text-body`}
          >
            {option.name}
          </button>
        ))}
      </div>

      {!bike ? (
        <p className="text-body">{t.choose}</p>
      ) : (
        <>
          <div role="group" aria-label={t.spots} className="flex flex-wrap gap-x-5 border-t border-line pt-2">
            {[null, ...spotsOf(bike)].map((option) => (
              <button
                key={option ?? "all"}
                type="button"
                aria-pressed={option === spot}
                onClick={() => onSpot(option)}
                className={`${choice} text-note`}
              >
                {option ? SPOT_NAMES[option][lang] : t.all}
              </button>
            ))}
          </div>

          <div aria-live="polite" className="flex flex-col gap-3">
            {spot?.startsWith("axle") && <p className="text-note text-quiet">{t.axle}</p>}
            {parts.length === 0 ? (
              <p className="text-body">{t.missing}</p>
            ) : (
              <ul className="border-t border-line">
                {parts.map((part) => (
                  <li
                    key={part.number}
                    className="flex flex-wrap items-baseline gap-x-5 border-b border-line py-2"
                  >
                    <div className="min-w-0 flex-[1_1_13rem]">
                      <p className="text-body font-semibold">{part.name[lang]}</p>
                      {part.note && <p className="text-note text-quiet">{part.note[lang]}</p>}
                    </div>
                    <p className="font-display text-action font-semibold break-all">{part.number}</p>
                    <p className="flex gap-x-5 text-note">
                      <a
                        href={ebaySearch(bike, part)}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`${t.ebay}: ${part.name[lang]} ${part.number}`}
                        className={`${link} font-semibold text-accent hover:text-accent-deep`}
                      >
                        {t.ebay}
                      </a>
                      <a
                        href={part.source}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`${t.source}: ${part.name[lang]} ${part.number}`}
                        className={`${link} text-quiet hover:text-foreground`}
                      >
                        {t.source}
                      </a>
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <p className="max-w-[70ch] text-note">
            {year && otherYear(bike, year) && `${t.otherYear} `}
            {t.catalogue(bike.market, bike.years.join(", "))} {t.check}
          </p>
          <p className="max-w-[70ch] text-note text-quiet">{t.independent(PARTS_CHECKED)}</p>
        </>
      )}
    </section>
  );
}
