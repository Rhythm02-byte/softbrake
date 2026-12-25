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

Licence of all Grab3D models: CC0 1.0 (https://grab3d.com/license/, checked 2026-12-25). No credit needed, changes and commercial use allowed.

What we changed: our teal paint, smaller textures, tyres as separate objects, and added brakes, dashboard screen, phone, crash sensor and connection unit.

To add one: add it to `BIKES` or `CARS` in `build_vehicles.py`, run the script, then add it to `src/lib/vehicles.ts`. The tests check that every part is there. Use unbranded models only.
