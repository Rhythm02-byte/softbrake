// Finds the picture closest to the vehicle a rider names, for example "VW Golf" -> small car.
// The pictures are our own unbranded models, by type, never copies of the real vehicle.
// The five bikes in real-bikes.ts have a model of their own. For all others the closest type is not
// always exact: there is no general sports bike yet (shown as the roadster).
import { findRealBike } from "./real-bikes";
import { ofKind, VEHICLES, vehicleById, type Kind, type Vehicle, type VehicleId } from "./vehicles";

// The first rule that fits wins, so exact models come before body types, and makes come last.
const MODELS: [VehicleId, RegExp][] = [
  // Motorcycles first: "BMW R 1250 GS" must not be read as a BMW car.
  ["electric_scooter", /\b(niu|[nmfr]qix?|horwin|unu|cuv e|(elektro|e) ?(motor)?roller|electric scooter)\b/],
  ["maxi_scooter", /\b(forza|pcx|n ?max|x ?max|t ?max|x ?adv|adv ?\d{3}|burgman|beverly|joyride|sr ?gt|gro(ss|ß)roller|maxi ?scooter|bmw c ?\d{3})\b/],
  ["moped", /\b(moped|mofa|simson|schwalbe)\b/],
  ["scooter", /\b(vespa|primavera|gts ?\d{3}|(motor)?roller|scooter|sh ?(125|150|350)|vision|medley|liberty)\b/],
  ["cafe", /\b(bonneville|thruxton|royal enfield|z ?(650|900) ?rs|w ?800|gb ?350|r ?(12 )?nine ?t|cafe racer|caferacer)\b/],
  ["supermoto", /\b(supermoto|sm ?[cr]|hypermotard)\b/],
  ["rally", /\b(tenere|450 ?mt|crf ?(250|300|450)( ?[lr]| rally)?|690 enduro|enduro|wr ?\d{3}f?|kle ?500|klx ?\d+)\b/],
  ["tourer", /\b([rk] ?\d{4} ?(rt|gtl?)|gold ?wing|nt ?1100|electra glide|street glide|road glide)\b/],
  ["adventure", /\b([rf] ?\d{2,4} ?gs|africa twin|crf ?1100|transalp|xl ?750|adventure|v ?strom|tiger|(800|1000) ?mt x?|ds ?\d{3} ?x|pan america)\b/],
  ["crosstourer", /\b([sf] ?\d{3,4} ?xr|tracer|versys|nc ?750|multistrada)\b/],
  ["cruiser", /\b(rebel|cmx ?\d+|vulcan|eliminator|chopper|(?<!land )cruiser|bobber|r ?18|harley|street bob|fat boy|sportster|nightster)\b/],
  ["twin", /\b(z ?(125|400|500|650|900|1000|1100)|mt ?\d{2,3}|hornet|cb ?(125|500|650|750|1000) ?[rf]?|duke|monster|street triple|speed triple|trident|sv ?650|(675|800) ?nk|[sf] ?\d{3,4} ?r|naked bike)\b/],
  ["standard", /\bbmw (r|f|s|g|k) ?(12|18|\d{3,4})\b|\b(r|f|s|g|k) ?\d{3,4} ?(r|rr|rs|gt)\b/],
  ["standard", /\b(zx ?\d+ ?rr?|ninja|cbr ?\d{3,4} ?(f|rr?)?|msx|yzf|r ?125|gsx|hayabusa|panigale|speed twin|675 ?sr|rs ?(457|660))\b/],

  ["transporter", /\b(transporter|crafter|sprinter|vito|transit|ducato|vivaro|trafic|jumpy|expert|proace|kastenwagen|lieferwagen|panel van)\b/],
  ["van", /\b(van|minivan|bus|bulli|multivan|california|t[4-7]|touran|sharan|caddy|buzz|viano|[vb] klasse|[vb] class|tourneo|galaxy|s max|zafira|combo|berlingo|kangoo|scenic|espace|rifter|partner|doblo|dokker|jogger|staria)\b/],
  ["convertible", /\b(cabrio|cabriolet|convertible|roadster|spider|spyder|mx ?5|boxster|z[34]|slk|slc|eos|tt)\b/],
  ["electric_hatch", /\b(id ?[23]|id polo|e golf|e up|zoe|leaf|born|megane e|i ?3|mg ?4|dolphin|e 208|corsa (e|electric))\b/],
  ["electric_suv", /\b(model [yx]|id ?[456]|enyaq|elroq|ix ?[123]?|eq[abc]|ioniq ?5|ev ?[3569]|q[468] e tron|ariya|mach e|atto ?\d|polestar ?[34])\b/],
  ["electric", /\b(electric|elektro|elektroauto|ev|tesla|model [3s]|id ?7|e tron|i ?[4578]|eq[es]|ioniq|polestar|taycan|spring)\b/],
  ["estate", /\b(kombi|estate|station wagon|wagon|variant|avant|touring|sportswagon|sports tourer|combi|t modell)\b/],
  ["crossover", /\b(t roc|t cross|taigo|kamiq|arona|captur|puma|mokka|crossland|frontera|2008|juke|c hr|yaris cross|hr v|kona|stonic|niro|q2|c3 aircross|crossover)\b/],
  ["large_suv", /\b(gl[ces]|g klasse|x[3-7]|kodiaq|tayron|touareg|q[578]|sorento|santa fe|xc ?[69]0|cayenne|macan|land cruiser|defender|5008|bigster)\b/],
  ["suv", /\b(tiguan|x[12]|gl[ab]|q[34]|karoq|ateca|formentor|terramar|kuga|tucson|sportage|rav ?4|qashqai|x trail|cx ?\d+|cr v|3008|grandland|c5 aircross|duster|austral|kadjar|xc ?40|suv)\b/],
  ["fastback", /\b(cl[as]|a[57]|arteon|gran coupe|fastback|panamera)\b/],
  ["supermini", /\b(polo|corsa|fiesta|ibiza|fabia|clio|sandero|20[678]|c3|i20|rio|yaris|micra|swift|jazz|mazda ?2|colt|a1|lupo|fox|punto)\b/],
  ["hatchback", /\b(golf|a[23]|leon|scala|astra|focus|megane|30[78]|c4|i30|ceed|auris|corolla|civic|mazda ?3|1er|1[1-4]\d [di]|a klasse|a class|kompaktwagen|hatchback)\b/],
  ["compact", /\b(up|adam|karl|ka|twingo|10[78]|c[12]|i10|picanto|aygo|panda|fiat 500|smart|mini|cooper|kleinwagen|small car)\b/],
  ["saloon", /\b(a[468]|[3578]er|[357][1-4]\d ?[di]|[ces] klasse|[ces] class|mercedes (benz )?[ces]\d{3}|limousine|saloon|sedan)\b/],
  ["estate", /\b(passat|octavia|superb|insignia|mondeo|508|c5|v[4679]0)\b/],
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
  // Exact bikes first, from the same list as the parts, so picture and part numbers always agree.
  const exact = findRealBike(spoken)?.name;
  const own = VEHICLES.find((vehicle) => vehicle.name.en === exact);
  if (own) return own;
  const name = normalise(spoken);
  const model = MODELS.find(([, pattern]) => pattern.test(name));
  if (model) return vehicleById(model[0]);
  // Only the make is known: get motorcycle or car right, and keep a type chosen by hand.
  const kind = MAKES.find(([, pattern]) => pattern.test(name))?.[0];
  return kind && kind !== current.kind ? ofKind(kind)[0] : current;
}
