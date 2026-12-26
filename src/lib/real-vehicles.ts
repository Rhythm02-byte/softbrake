// The motorcycles and cars that have a 3D model and a parts list of their own.
// Names only: no logos and no copies of the real designs (see "Brands" in CLAUDE.md).
//
// The five most registered of each in Germany in 2026, in order.
// Motorcycles, January to September: https://ivm-ev.de/assets/Uploads/IVM-Performance-2026-10.pdf
// Cars, January to November: https://www.focus2move.com/germany-best-selling-cars/

// The patterns run on the spoken name without spaces and punctuation. "RS" models are other bikes,
// and an older Golf or an estate has other parts, so neither counts as the Golf 8. Versions built since
// 2021 share one name here, such as the Tiguan 2 and 3: vehicle-parts.ts keeps their numbers apart.
const NAMES: { name: string; pattern: RegExp }[] = [
  { name: "BMW R 1300 GS", pattern: /r1300gs/ },
  { name: "Kawasaki Z 900", pattern: /z900(?!rs|\d)/ },
  { name: "Honda CBR 650 R", pattern: /cbr650r/ },
  { name: "CFMoto 675 SR-R", pattern: /675sr/ },
  { name: "Kawasaki Z 650", pattern: /z650(?!rs|\d)/ },
  { name: "VW Golf 8", pattern: /(?<!e)golf(8|viii)?(?!1(?!\d)|[2-7]|[iv]|plus|sportsvan|cabrio|alltrack|kombi|estate)/ },
  { name: "VW T-Roc", pattern: /troc(?!cabrio)/ },
  { name: "VW Tiguan", pattern: /tiguan(?!allspace|limited|1(?!\d)|i(?!i))/ },
  { name: "Mercedes GLC", pattern: /glc(?!coupe)/ },
  { name: "BMW X1", pattern: /(^|bmw)x1(?!e84)/ },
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
