# Vehicle models

Twenty vehicles, all our own designs. They follow the type and layout of the real vehicle but are simplified drawings without logos or signature looks, not replicas.

| App id | Vehicle | Rank in Germany, 2026 | Script |
|---|---|---|---|
| `gs` | BMW R 1300 GS | Motorcycles 1 | `build_top_bikes.py` |
| `z900` | Kawasaki Z 900 | Motorcycles 2 | `build_top_bikes.py` |
| `cbr` | Honda CBR 650 R | Motorcycles 3 | `build_top_bikes.py` |
| `sr` | CFMoto 675 SR-R | Motorcycles 4 | `build_top_bikes.py` |
| `z650` | Kawasaki Z 650 | Motorcycles 5 | `build_top_bikes.py` |
| `vespa` | Vespa GTS 310 | Scooters 1 | `build_top_bikes.py` |
| `mt07` | Yamaha MT-07 | Motorcycles 6 | `build_top_bikes.py` |
| `hornet` | Honda CB 750 Hornet | Motorcycles 7 | `build_top_bikes.py` |
| `tenere` | Yamaha Ténéré 700 | Motorcycles 8 | `build_top_bikes.py` |
| `mt450` | CFMoto 450 MT | Motorcycles 11 | `build_top_bikes.py` |
| `golf` | VW Golf 8 | Cars 1 | `build_fleet.py` |
| `t_roc` | VW T-Roc | Cars 2 | `build_fleet.py` |
| `tiguan` | VW Tiguan | Cars 3 | `build_fleet.py` |
| `glc` | Mercedes GLC | Cars 4 | `build_fleet.py` |
| `x1` | BMW X1 | Cars 5 | `build_fleet.py` |
| `corsa` | Opel Corsa | Cars 6 | `build_fleet.py` |
| `x3` | BMW X3 | Cars 7 | `build_fleet.py` |
| `a6` | Audi A6, as an estate | Cars 10 | `build_fleet.py` |
| `model_y` | Tesla Model Y | Cars 11 | `build_fleet.py` |
| `elroq` | Skoda Elroq | Cars 12 | `build_fleet.py` |

New registrations: cars January to November 2026 ([focus2move](https://www.focus2move.com/germany-best-selling-cars/)), motorcycles January to September 2026 ([IVM](https://ivm-ev.de/assets/Uploads/IVM-Performance-2026-10.pdf)).

Besides the parts of `parts.json`, each has the parts a rider can look up, such as the headlight and the oil filter. On cars the engine and oil filter are under the bonnet: the app fades the body to show them. The two electric cars (`electric=True` in `fleet_cars.py`) have neither, so their parts lists need `"without": ["oil_filter"]`. The Elroq has drum brakes at the rear (`rear_drums=True`).

To add one: add it to `build_top_bikes.py` or `fleet_cars.py` and build it, then add it to `src/lib/vehicles.ts`, `src/lib/real-vehicles.ts` and `src/lib/vehicle-parts.json`, with the same name in all three. The tests check that every part is there.

The picture shows one version per vehicle. Other versions built since 2021 have only a parts list, marked `otherPicture` in `vehicle-parts.json`. Give each list its model years. If two lists share a year, both need a `version` name and a `said` pattern.

Until 26 December 2026 there were also 28 general types, such as "Roadster" and "SUV". They are in the git history.
