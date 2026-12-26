// Finds the picture closest to the vehicle a rider names, for example "VW Golf" -> small car.
// The pictures are our own unbranded models, by type, never copies of the real vehicle.
// The closest type is not always exact: there is no SUV (shown as an estate), and only
// five motorcycles have a model of their own (others are shown as the roadster).
import { ofKind, vehicleById, type Kind, type Vehicle, type VehicleId } from "./vehicles";

// The first rule that fits wins, so exact models come before body types, and makes come last.
const MODELS: [VehicleId, RegExp][] = [
  // Motorcycles first: "BMW R 1250 GS" must not be read as a BMW car.
  ["moped", /\b(vespa|moped|mofa|roller|scooter|simson|schwalbe|forza|pcx|nmax|xmax|tmax|sh ?(125|150|350)|bmw c ?\d{3})\b/],
  ["cafe", /\b(bonneville|thruxton|royal enfield|z ?(650|900) ?rs|w ?800|gb ?350|r ?(12 )?nine ?t|cafe racer|caferacer)\b/],
  // The five bikes with a parts list. Only these exact ones: the picker shows the name.
  ["gs", /\b(bmw )?r ?1300 ?gs\b/],
  ["z900", /\bz ?900\b/],
  ["z650", /\bz ?650\b/],
  ["cbr", /\bcbr ?650\b/],
  ["sr", /\b675 ?sr\b/],
  ["standard", /\bbmw (r|f|s|g|k) ?(12|18|\d{3,4})\b|\b(r|f|s|g|k) ?\d{3,4} ?(gs|r|rr|rs|rt|xr|gt|gtl)\b/],
  ["standard", /\b(z ?(125|400|500|650|900|1000|1100)|zx ?\d+ ?rr?|ninja|versys|vulcan|cbr? ?\d{3,4}|cmx ?\d+|crf ?\d+|xl ?750|nc ?750|msx|rebel|hornet|africa twin|transalp|gold ?wing|mt ?\d{2,3}|yzf|r ?125|tracer|tenere|gsx|sv ?650|v ?strom|hayabusa|duke|monster|multistrada|panigale|street bob|fat boy|sportster|street triple|speed triple|speed twin|tiger|(675|800) ?(sr|mt|nk))\b/],

  ["van", /\b(van|minivan|bus|bulli|transporter|multivan|california|t[4-7]|touran|sharan|caddy|buzz|vito|viano|sprinter|[vb] klasse|[vb] class|transit|tourneo|galaxy|s max|zafira|vivaro|combo|berlingo|jumpy|kangoo|trafic|scenic|espace|rifter|partner|ducato|doblo|dokker|jogger|proace|staria)\b/],
  ["convertible", /\b(cabrio|cabriolet|convertible|roadster|spider|spyder|mx ?5|boxster|z[34]|slk|slc|eos|tt)\b/],
  ["electric", /\b(electric|elektro|elektroauto|ev|tesla|model [3ysx]|id ?[34567]|e golf|e up|e tron|i ?[34578]|ix ?[123]?|eq[abces]|zoe|megane e|ioniq|ev ?\d|enyaq|elroq|born|leaf|ariya|polestar|taycan|mach e|dolphin|spring)\b/],
  ["estate", /\b(kombi|estate|station wagon|wagon|variant|avant|touring|sportswagon|sports tourer|combi|t modell)\b/],
  ["compact", /\b(golf|polo|up|lupo|fox|a[123]|ibiza|leon|fabia|scala|corsa|astra|adam|karl|fiesta|focus|ka|clio|twingo|megane|sandero|[12]0[678]|30[78]|c[1234]|i[123]0|picanto|rio|ceed|yaris|aygo|auris|corolla|micra|swift|jazz|civic|mazda ?[23]|colt|panda|punto|fiat 500|smart|mini|cooper|[12]er|1[1-4]\d [di]|a klasse|a class|kleinwagen|small car)\b/],
  ["estate", /\b(passat|arteon|tiguan|t roc|t cross|taigo|tayron|touareg|octavia|superb|kamiq|karoq|kodiaq|ateca|arona|formentor|terramar|insignia|mokka|grandland|crossland|frontera|mondeo|kuga|puma|captur|kadjar|austral|duster|bigster|[23]008|508|c5|tucson|kona|santa fe|sportage|niro|sorento|stonic|rav ?4|c hr|yaris cross|qashqai|juke|x trail|cx ?\d+|cr v|hr v|v[4679]0|xc ?\d0|a[4568]|q[2-8]|[3578]er|x[1-7]|[35][1-4]\d ?[di]|gl[abces]|[ces] klasse|[ces] class|mercedes (benz )?[ces]\d{3}|suv|macan|cayenne|panamera)\b/],
];

// Makes that build only one of the two. BMW, Honda, Suzuki and Peugeot build both.
const MAKES: [Kind, RegExp][] = [
  ["bike", /\b(kawasaki|yamaha|ktm|ducati|harley|triumph|aprilia|moto guzzi|husqvarna|cf ?moto|voge|benelli|motorrad|motorcycle|motorbike)\b/],
  ["car", /\b(vw|volkswagen|audi|mercedes|benz|opel|ford|skoda|seat|cupra|porsche|renault|dacia|citroen|fiat|alfa|toyota|nissan|mazda|mitsubishi|hyundai|kia|volvo|jeep|lexus|byd|mg|auto|car)\b/],
];

/** "Škoda Citigo-e" -> "skoda citigo e", with a spoken "Zett 900" as "z900". */
function normalise(spoken: string): string {
  return spoken
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(zed|zett|zee)\b/g, "z")
    .replace(/\b([a-z]) (?=\d)/g, "$1") // "a 4" -> "a4"
    .trim();
}

/** The vehicle to show. Stays at `current` if the name says nothing we know. */
export function matchVehicle(spoken: string, current: Vehicle): Vehicle {
  const name = normalise(spoken);
  const model = MODELS.find(([, pattern]) => pattern.test(name));
  if (model) return vehicleById(model[0]);
  // Only the make is known: get motorcycle or car right, and keep a type chosen by hand.
  const kind = MAKES.find(([, pattern]) => pattern.test(name))?.[0];
  return kind && kind !== current.kind ? ofKind(kind)[0] : current;
}
