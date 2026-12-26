// The motorcycles and cars that have a 3D model and a parts list of their own.
// Names only: no logos and no copies of the real designs (see "Brands" in CLAUDE.md).
//
// The best-selling ones in Germany in 2026. Motorcycles: numbers 1 to 8 and 11, and the number 1 scooter.
// Cars: numbers 1 to 7 and 10 to 12.
// Motorcycles, January to September: https://ivm-ev.de/assets/Uploads/IVM-Performance-2026-10.pdf
// Cars, January to November: https://www.focus2move.com/germany-best-selling-cars/

// The patterns run on the spoken name without spaces and punctuation. "RS" models are other bikes,
// and an older Golf or an estate has other parts, so neither counts as the Golf 8. The same goes for the
// MT-07 with automatic gears (Y-AMT) and the special Ténérés, such as the World Raid. Versions built since
// 2021 share one name here, such as the Tiguan 2 and 3: vehicle-parts.ts keeps their numbers apart.
// A car's electric sister is another car: the Corsa-e, the BMW iX3 and the A6 e-tron are left out. So are the
// Corsa A to E, the X3 M, and the A6 allroad.
const NAMES: { name: string; pattern: RegExp }[] = [
  { name: "BMW R 1300 GS", pattern: /r1300gs/ },
  { name: "Kawasaki Z 900", pattern: /z900(?!rs|\d)/ },
  { name: "Honda CBR 650 R", pattern: /cbr650r/ },
  { name: "CFMoto 675 SR-R", pattern: /675sr/ },
  { name: "Kawasaki Z 650", pattern: /z650(?!rs|\d)/ },
  { name: "Vespa GTS 310", pattern: /gts(super(tech|sport)?)?310/ },
  { name: "Yamaha MT-07", pattern: /mt(07|7(?!\d))(?!yamt|tracer)/ },
  { name: "Honda CB 750 Hornet", pattern: /cb750hornet|hornet(cb)?750/ },
  { name: "Yamaha Ténéré 700", pattern: /(tenere|xtz|^t|yamahat)700(?!worldraid|rally|extreme|explore)/ },
  { name: "CFMoto 450 MT", pattern: /(?<!\d)450mt/ },
  { name: "VW Golf 8", pattern: /(?<!e)golf(8|viii)?(?!1(?!\d)|[2-7]|[iv]|plus|sportsvan|cabrio|alltrack|kombi|estate)/ },
  { name: "VW T-Roc", pattern: /troc(?!cabrio)/ },
  { name: "VW Tiguan", pattern: /tiguan(?!allspace|limited|1(?!\d)|i(?!i))/ },
  { name: "Mercedes GLC", pattern: /glc(?!coupe)/ },
  { name: "BMW X1", pattern: /(^|bmw)x1(?!e84)/ },
  { name: "Opel Corsa", pattern: /^(?!.*(ele[ck]tr|opc)).*(?<!^e|opele)corsa(?!e(?!dition|legance)|[a-d](?!esign|olor|iesel|enzin))/ },
  { name: "BMW X3", pattern: /^(?!.*(e83|f25|f97|ele[ck]tr)).*(^|bmw)x3(?!m(?!40|50|sport|paket))/ },
  { name: "Audi A6", pattern: /^(?!.*(etron|ele[ck]tr|allroad)).*(^|audi)a6(?!(avant|limousine)?(c[4-7]|4[abfg]))/ },
  { name: "Tesla Model Y", pattern: /(model|tesla)y(?!aris)/ },
  { name: "Skoda Elroq", pattern: /elroq/ },
];

/** "Tiguan II" -> "tiguanii", with a spoken "Zett 900" as "z900". */
export const squash = (spoken: string) =>
  spoken
    .toLowerCase()
    .normalize("NFD") // "Coupé" -> "coupe"
    .replace(/\p{M}/gu, "")
    .replace(/\b(zed|zett|zee)\b/g, "z")
    .replace(/[^a-z0-9]/g, "");

/** The vehicle the rider named, or null if it is not on the list. Never guesses a similar one. */
export function findRealVehicle(spoken: string): string | null {
  const text = squash(spoken);
  return NAMES.find(({ pattern }) => pattern.test(text))?.name ?? null;
}
