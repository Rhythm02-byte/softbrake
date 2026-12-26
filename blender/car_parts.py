"""The electronics every car gets, and the export to public/models. Used by build_fleet.py."""
from pathlib import Path

import bpy
from mathutils import Vector

import build_bike as kit  # its helpers: box, rod, join, select

REPO = Path(__file__).resolve().parent.parent
SPOTS = ["headlight", "oil_filter"]  # what riders look up besides the parts of parts.json


def stand(spot, up):
    return Vector(spot) + Vector((0, 0, up))


def add_car_parts(spec, body):
    kit.join("dashboard",
             kit.box("case", stand(spec["screen"], 0.07), (0.03, 0.36, 0.17), "plastic"),
             kit.box("screen", stand(spec["screen"], 0.07) - Vector((0.016, 0, 0)),
                     (0.004, 0.33, 0.14), "screen", bevel=0.001))
    kit.join("phone_mount",
             kit.box("phone", stand(spec["phone"], 0.1), (0.014, 0.085, 0.17), "plastic"),
             kit.rod("foot", stand(spec["phone"], -0.02), stand(spec["phone"], 0.05), 0.014, "dark_metal"))
    kit.join("telematics_unit",
             kit.box("base", stand(spec["antenna"], 0.012), (0.2, 0.09, 0.03), "module"),
             kit.box("fin", stand(spec["antenna"], 0.055), (0.11, 0.022, 0.09), "module", tilt=-25))
    # Crash sensor: on the front bumper, beside the number plate.
    to_body = body.matrix_world.inverted()
    hit, at, _, _ = body.ray_cast(to_body @ Vector((4, 0.42, 0.44)), to_body.to_3x3() @ Vector((-1, 0, 0)))
    if not hit:
        raise RuntimeError("no bumper found for the crash sensor")
    at = body.matrix_world @ at
    kit.join("sensor_unit",
             kit.box("case", at, (0.07, 0.17, 0.1), "module"),
             kit.box("lid", at + Vector((0.036, 0, 0)), (0.006, 0.12, 0.06), "plastic", bevel=0.002))


def export(name, electric=False):
    objects = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    names = {o.name for o in objects}
    missing = [p for p in [*kit.PARTS, *SPOTS] if p not in names and not (electric and p == "oil_filter")]
    if missing:
        raise RuntimeError(f"{name}: parts missing: {missing}")
    if electric and names & {"engine", "oil_filter"}:
        raise RuntimeError(f"{name}: an electric car has no engine and no oil filter")
    kit.select(*objects)
    target = REPO / f"public/models/{name}.glb"
    bpy.ops.export_scene.gltf(filepath=str(target), export_format="GLB", use_selection=True,
                              export_apply=True, export_yup=True, export_image_format="WEBP",
                              export_image_quality=82, export_cameras=False, export_lights=False)
    triangles = sum(len(p.vertices) - 2 for o in objects for p in o.data.polygons)
    print(f"BUILT {name}: {triangles} triangles, {target.stat().st_size // 1024} KB")
