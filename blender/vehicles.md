# Vehicle models

| App id | Shown as | Model | Source |
|---|---|---|---|
| `standard` | Roadster | `bike.glb` | Our own, `build_bike.py` |
| `cafe` | Classic | `cafe.glb` | https://grab3d.com/models/vehicles/motorcycle/ |
| `moped` | Moped | `moped.glb` | https://grab3d.com/models/vehicles/moped/ |
| `compact` | Small car | `compact.glb` | https://grab3d.com/models/vehicles/compact-car/ |
| `estate` | Estate | `estate.glb` | https://grab3d.com/models/vehicles/station-wagon/ |
| `electric` | Electric | `electric.glb` | https://grab3d.com/models/vehicles/electric-car/ |
| `van` | Van | `van.glb` | https://grab3d.com/models/vehicles/minivan/ |
| `convertible` | Convertible | `convertible.glb` | https://grab3d.com/models/vehicles/convertible/ |
| `twin` | Naked bike | `twin.glb` | Our own, `build_fleet.py` |
| `adventure` | Adventure bike | `adventure.glb` | Our own, `build_fleet.py` |
| `rally` | Enduro | `rally.glb` | Our own, `build_fleet.py` |
| `supermoto` | Supermoto | `supermoto.glb` | Our own, `build_fleet.py` |
| `crosstourer` | Sports tourer | `crosstourer.glb` | Our own, `build_fleet.py` |
| `tourer` | Tourer | `tourer.glb` | Our own, `build_fleet.py` |
| `cruiser` | Cruiser | `cruiser.glb` | Our own, `build_fleet.py` |
| `maxi_scooter` | Large scooter | `maxi_scooter.glb` | Our own, `build_fleet.py` |
| `electric_scooter` | Electric scooter | `electric_scooter.glb` | Our own, `build_fleet.py` |
| `gs` | BMW R 1300 GS | `gs.glb` | Our own, `build_top_bikes.py` |
| `z900` | Kawasaki Z 900 | `z900.glb` | Our own, `build_top_bikes.py` |
| `cbr` | Honda CBR 650 R | `cbr.glb` | Our own, `build_top_bikes.py` |
| `sr` | CFMoto 675 SR-R | `sr.glb` | Our own, `build_top_bikes.py` |
| `z650` | Kawasaki Z 650 | `z650.glb` | Our own, `build_top_bikes.py` |
| `supermini` | Supermini | `supermini.glb` | Our own, `build_fleet.py` |
| `hatchback` | Hatchback | `hatchback.glb` | Our own, `build_fleet.py` |
| `saloon` | Saloon | `saloon.glb` | Our own, `build_fleet.py` |
| `fastback` | Four-door coupe | `fastback.glb` | Our own, `build_fleet.py` |
| `crossover` | Crossover | `crossover.glb` | Our own, `build_fleet.py` |
| `suv` | SUV | `suv.glb` | Our own, `build_fleet.py` |
| `large_suv` | Large SUV | `large_suv.glb` | Our own, `build_fleet.py` |
| `electric_hatch` | Electric hatchback | `electric_hatch.glb` | Our own, `build_fleet.py` |
| `electric_suv` | Electric SUV | `electric_suv.glb` | Our own, `build_fleet.py` |
| `transporter` | Panel van | `transporter.glb` | Our own, `build_fleet.py` |
| `scooter` | Scooter | `scooter.glb` | https://grab3d.com/models/vehicles/scooter/ |

Licence of all Grab3D models: CC0 1.0 (https://grab3d.com/license/, checked 2026-12-25). No credit needed, changes and commercial use allowed.

What we changed: our teal paint, smaller textures, tyres as separate objects, and added brakes, dashboard screen, phone, crash sensor and connection unit.

To add one: for a free model, add it to `BIKES` or `CARS` in `build_vehicles.py`. For our own, add it to `fleet_bikes.py` or `fleet_cars.py` and run `build_fleet.py`. For a bike with its own parts list, add it to `build_top_bikes.py`, `src/lib/real-bikes.ts` and `src/lib/bike-parts.json`, with the same name in all of them. Then add it to `src/lib/vehicles.ts`. The tests check that every part is there. Use unbranded models only.

## The five exact bikes

`gs`, `z900`, `cbr`, `sr` and `z650` stand for the five most registered motorcycles in Germany (source: `src/lib/real-bikes.ts`). They follow the type and layout of the real bike, but are simplified drawings without logos, not replicas. They also have the parts a rider can look up, such as the oil filter and the axles. A rider who names one of them sees it; similar bikes, such as the R 1250 GS, show the general type.

## Why these 20 types

The 20 newest types cover vehicles that are common in Germany. The names are examples of what each type stands for. The models are our own neutral designs, not copies, and carry no logos.

New registrations: cars January to November 2026 (rank, [focus2move](https://www.focus2move.com/germany-best-selling-cars/)); motorcycles and scooters January to September 2026 (number, [IVM](https://ivm-ev.de/assets/Uploads/IVM-Performance-2026-10.pdf)).

| # | App id | Common examples in Germany | New registrations |
|---|---|---|---|
| 1 | `twin` | Yamaha MT-07, Honda CB 750 Hornet | 1,744 and 1,668 |
| 2 | `adventure` | Honda Africa Twin, Honda Transalp, BMW F 900 GS | 1,282, 1,116 and 975 |
| 3 | `rally` | Yamaha Ténéré 700, CFMoto 450 MT | 1,548 and 1,387 |
| 4 | `supermoto` | KTM 690 SMC R | 722 |
| 5 | `crosstourer` | BMW F 900 XR, Yamaha Tracer 7 | 854 and 576 |
| 6 | `tourer` | BMW R 1300 RT | not in the IVM figures we read |
| 7 | `cruiser` | Honda CMX 500 Rebel | 765 |
| 8 | `scooter` | Vespa GTS 310 | 5,822 |
| 9 | `maxi_scooter` | Honda Forza 350, Yamaha X-MAX 300 | 722 and 587 |
| 10 | `electric_scooter` | NIU NQiX 500 | 1,329 |
| 11 | `supermini` | Opel Corsa, VW Polo | rank 6 and 17 |
| 12 | `hatchback` | VW Golf, Audi A3, Seat Leon | rank 1, 21 and 25 |
| 13 | `saloon` | Audi A6, BMW 5 Series | rank 10 and 24 |
| 14 | `fastback` | Mercedes CLA, Audi A5 | rank 13 and 20 |
| 15 | `crossover` | VW T-Roc, VW T-Cross | rank 2 and 18 |
| 16 | `suv` | VW Tiguan, BMW X1 | rank 3 and 5 |
| 17 | `large_suv` | Mercedes GLC, BMW X3, Skoda Kodiaq | rank 4, 7 and 22 |
| 18 | `electric_hatch` | VW ID.3 | rank 15 |
| 19 | `electric_suv` | Tesla Model Y, Skoda Elroq, Skoda Enyaq | rank 11, 12 and 23 |
| 20 | `transporter` | VW Transporter | rank 19 |

## Were ready-made models available? (checked 2026-12-25)

- **Grab3D (CC0):** only the scooter fits. Its cars are in a 1980s and 1990s toy style, so they do not look like today's cars.
- **Sketchfab (CC0, downloadable):** no motorcycles, SUVs or vans. The cars are copies of real ones, which our brand rule forbids.
- **Kenney, Quaternius, Kay Lousberg (CC0):** far too simple next to our other models.

Result: 1 reused, 19 modelled by us.
