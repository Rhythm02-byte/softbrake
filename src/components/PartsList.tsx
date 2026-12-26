import {
  ebaySearch,
  otherYear,
  partsAt,
  PARTS_CHECKED,
  fittingVersions,
  specAt,
  SPOT_NAMES,
  spotsOf,
  versionName,
  yearsOf,
  type PartsVehicle,
  type Spot,
} from "@/lib/vehicle-parts";
import { MESSAGES, type Lang } from "@/lib/messages";
import type { Kind } from "@/lib/vehicles";

const link = "inline-flex min-h-11 items-center underline underline-offset-4";

/** The parts to pick from. Does the same as a click on the 3D model, for keyboards too. */
export function PartsList({
  list,
  name,
  kind,
  spot,
  lang,
  onSpot,
}: {
  list: PartsVehicle | null;
  /** The rider's vehicle, also if we have no list for it. */
  name: string;
  kind: Kind;
  spot: Spot | null;
  lang: Lang;
  onSpot: (spot: Spot | null) => void;
}) {
  const t = MESSAGES[lang].parts;
  return (
    <section aria-labelledby="parts-title" className="flex flex-col gap-1">
      <h2 id="parts-title" className="text-body font-semibold">
        {t.title}
      </h2>
      {list ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))]">
          {[null, ...spotsOf(list, kind)].map((option) => (
            <button
              key={option ?? "all"}
              type="button"
              aria-pressed={option === spot}
              onClick={() => onSpot(option)}
              className="min-h-11 text-left text-note text-quiet underline-offset-8 hover:text-foreground aria-pressed:font-semibold aria-pressed:text-foreground aria-pressed:underline aria-pressed:decoration-2"
            >
              {option ? SPOT_NAMES[option][lang] : t.all}
            </button>
          ))}
        </div>
      ) : (
        <p className="text-body">{t.noList(name)}</p>
      )}
    </section>
  );
}

/** Under the picture: the numbers of the chosen part, or of all parts, for one version of the vehicle. */
export function PartNumbers({
  versions,
  list,
  kind,
  year,
  spot,
  lang,
  onVersion,
}: {
  versions: PartsVehicle[];
  /** Null if the rider's year fits none of the versions, or two of them. */
  list: PartsVehicle | null;
  kind: Kind;
  /** The rider's model year if they said it, otherwise empty. */
  year: string;
  spot: Spot | null;
  lang: Lang;
  onVersion: (list: PartsVehicle) => void;
}) {
  const t = MESSAGES[lang].parts;
  const parts = list ? partsAt(list, spot) : [];
  // Say what is missing, so that a short list does not look complete.
  const gaps = list && !spot ? spotsOf(list, kind).filter((option) => partsAt(list, option).length === 0) : [];
  const spec = list && spot && specAt(list, spot);
  const { name } = versions[0];
  return (
    <section id="parts" aria-labelledby="numbers-title" className="flex flex-col gap-3 border-t border-line pt-5">
      <h2 id="numbers-title" className="font-display text-[1.75rem] leading-tight font-semibold">
        {t.numbers}: {name}
        {spot && `, ${SPOT_NAMES[spot][lang]}`}
      </h2>
      {(versions.length > 1 || !list) && (
        <div role="group" aria-label={t.version} className="flex flex-wrap items-baseline gap-x-6">
          <span className="text-note text-quiet">{t.version}</span>
          {[...versions]
            .sort((a, b) => a.years[0] - b.years[0])
            .map((version) => (
              <button
                key={version.years[0]}
                type="button"
                aria-pressed={version === list}
                onClick={() => onVersion(version)}
                className="min-h-11 text-left text-note text-quiet underline-offset-8 hover:text-foreground aria-pressed:font-semibold aria-pressed:text-foreground aria-pressed:underline aria-pressed:decoration-2"
              >
                {versionName(version, lang)}
              </button>
            ))}
        </div>
      )}
      <div aria-live="polite" className="flex flex-col gap-3">
        {!list && (
          <p className="text-body">
            {fittingVersions(name, year).length > 1 ? t.whichVersion(year) : t.noYear(name, year)}
          </p>
        )}
        {list?.otherPicture && <p className="text-note text-quiet">{t.otherPicture}</p>}
        {spot?.startsWith("axle") && !list?.wheelsOnHub && <p className="text-note text-quiet">{t.axle}</p>}
        {list && parts.length === 0 && <p className="text-body">{t.missing}</p>}
        {list && parts.length > 0 && (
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
                    href={ebaySearch(list, part)}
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
        {parts.length > 0 && gaps.length > 0 && (
          <p className="max-w-[60ch] text-note">{t.gaps(gaps.map((option) => SPOT_NAMES[option][lang]).join(", "))}</p>
        )}
        {spec && (
          <p className="text-note">
            {spec.text[lang]}.{" "}
            <a
              href={spec.source}
              target="_blank"
              rel="noreferrer"
              className={`${link} text-quiet hover:text-foreground`}
            >
              {t.spec}
            </a>
          </p>
        )}
      </div>
      {list && (
        <p className="max-w-[60ch] text-note">
          {year && otherYear(list, year) && `${t.otherYear} `}
          {t.catalogue(list.market, yearsOf(list))} {t.check}
        </p>
      )}
      <p className="max-w-[60ch] text-note text-quiet">{t.independent(PARTS_CHECKED)}</p>
    </section>
  );
}
