import { AREA_NAMES, ebaySearch, otherYear, partsIn, type Area, type PartsBike } from "@/lib/bike-parts";
import { MESSAGES, type Lang } from "@/lib/messages";

/** The parts of one area, with number, note and links. */
export function PartsList({ bike, area, lang }: { bike: PartsBike; area: Area; lang: Lang }) {
  const t = MESSAGES[lang].parts;
  return (
    <ul className="border-t border-line">
      {partsIn(bike, area).map((part) => (
        <li key={part.number} className="flex flex-wrap items-baseline gap-x-5 border-b border-line py-3">
          <div className="min-w-0 flex-[1_1_14rem]">
            <p className="text-body font-semibold">{part.name[lang]}</p>
            {part.note && <p className="text-note text-quiet">{part.note[lang]}</p>}
          </div>
          <p className="font-display text-action font-semibold break-all">{part.number}</p>
          <p className="flex gap-x-5 text-note">
            <a
              href={ebaySearch(part)}
              target="_blank"
              rel="noreferrer"
              aria-label={`${t.ebay}: ${part.name[lang]} ${part.number}`}
              className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4 hover:text-accent-deep"
            >
              {t.ebay}
            </a>
            <a
              href={part.source}
              target="_blank"
              rel="noreferrer"
              aria-label={`${t.source}: ${part.name[lang]} ${part.number}`}
              className="inline-flex min-h-11 items-center text-quiet underline underline-offset-4 hover:text-foreground"
            >
              {t.source}
            </a>
          </p>
        </li>
      ))}
    </ul>
  );
}

/** What the rider must know before buying. */
export function PartsWarning({ bike, year, lang }: { bike: PartsBike; year?: string; lang: Lang }) {
  const t = MESSAGES[lang].parts;
  return (
    <p className="text-note">
      {year !== undefined && otherYear(bike, year) && `${t.otherYear} `}
      {t.catalogue(bike.market, bike.years.join(", "))} {t.check}
    </p>
  );
}

/** Shown beside the bike when the rider asks Nico for parts. */
export function SpokenParts({ bike, area, year, lang }: { bike: PartsBike; area: Area; year: string; lang: Lang }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-display text-[1.75rem] leading-tight font-semibold">
        {`${bike.name}: ${AREA_NAMES[area][lang]}`}
      </h2>
      <PartsList bike={bike} area={area} lang={lang} />
      <PartsWarning bike={bike} year={year} lang={lang} />
    </section>
  );
}
