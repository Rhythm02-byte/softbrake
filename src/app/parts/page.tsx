import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { PartsList, PartsWarning } from "@/components/PartsList";
import { AREA_NAMES, AREAS, PARTS_BIKES, PARTS_CHECKED, partsIn, slug } from "@/lib/bike-parts";
import { MESSAGES, type Lang } from "@/lib/messages";

export const metadata: Metadata = {
  title: "Parts that fit your motorcycle",
  description: "Original part numbers for five motorcycles, each with its catalogue page",
};

// The list comes straight from a file, so there is nothing slow to show a placeholder for.
export const instant = false;

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function PartsPage({ searchParams }: PageProps<"/parts">) {
  const query = await searchParams;
  const asked = one(query.lang);
  const accepts = (await headers()).get("accept-language") ?? "";
  const lang: Lang =
    asked === "de" || asked === "en" ? asked : accepts.toLowerCase().startsWith("de") ? "de" : "en";
  const bike = PARTS_BIKES.find((b) => slug(b) === one(query.bike)) ?? PARTS_BIKES[0];
  const t = MESSAGES[lang];
  const missing = bike.missing[lang];
  const choice =
    "inline-flex min-h-11 items-center text-quiet underline-offset-8 hover:text-foreground aria-[current]:font-semibold aria-[current]:text-foreground aria-[current]:underline aria-[current]:decoration-2";

  return (
    <main lang={lang} className="mx-auto w-full max-w-[1360px] flex-1 px-5 pb-12 lg:px-12">
      <div className="flex items-center gap-1 py-2 lg:py-5">
        <Link href="/" className="mr-auto inline-flex min-h-11 items-center text-note font-semibold underline underline-offset-4">
          {t.parts.back}
        </Link>
        {(["de", "en"] as const).map((code) => (
          <Link
            key={code}
            lang={code}
            href={`/parts?bike=${slug(bike)}&lang=${code}`}
            aria-current={lang === code ? "true" : undefined}
            className={`${choice} px-2 text-note`}
          >
            {code === "de" ? "Deutsch" : "English"}
          </Link>
        ))}
      </div>

      <h1 className="max-w-[18ch] pt-3 font-display text-headline font-semibold text-balance lg:text-headline-wide">
        {t.parts.title}
      </h1>

      <div className="grid gap-x-12 gap-y-8 pt-8 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <nav aria-label={t.parts.bikes} className="lg:sticky lg:top-8 lg:self-start">
          <ul className="flex flex-wrap gap-x-6 lg:flex-col">
            {PARTS_BIKES.map((b) => (
              <li key={b.name}>
                <Link
                  href={`/parts?bike=${slug(b)}&lang=${lang}`}
                  scroll={false}
                  aria-current={b === bike ? "page" : undefined}
                  className={`${choice} text-body`}
                >
                  {b.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex flex-col gap-12">
          <div className="max-w-[65ch]">
            <PartsWarning bike={bike} lang={lang} />
          </div>
          {AREAS.map((area) => (
            <section key={area} aria-labelledby={area} className="flex flex-col gap-3">
              <h2 id={area} className="font-display text-[1.75rem] leading-tight font-semibold">
                {AREA_NAMES[area][lang]}
              </h2>
              {area === "front_wheel" && <p className="text-note text-quiet">{t.parts.axle}</p>}
              {partsIn(bike, area).length > 0 ? (
                <PartsList bike={bike} area={area} lang={lang} />
              ) : (
                <p className="text-body">{`${t.parts.missing}.`}</p>
              )}
            </section>
          ))}
          <footer className="max-w-[65ch] text-note text-quiet">
            {missing.length > 0 && <p>{`${t.parts.missing}: ${missing.join(", ")}.`}</p>}
            <p>{t.parts.independent(PARTS_CHECKED)}</p>
          </footer>
        </div>
      </div>
    </main>
  );
}
