"""Builds our own models of ten cars that are common in Germany. The list: blender/vehicles.md.

Run from the repo folder, in the background, so an open Blender window is not touched:
    blender -b --python-exit-code 1 -P blender/build_fleet.py -- [--preview FOLDER] [NAME ...]
"""
import subprocess
import sys
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_bike as kit  # noqa: E402
import car_parts as shop  # noqa: E402  (electronics and export)
import car_kit  # noqa: E402
from fleet_cars import CARS  # noqa: E402


def build(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    car_kit.build_car(CARS[name])
    shop.add_car_parts(CARS[name], bpy.data.objects["body"])
    for o in sorted(bpy.context.scene.objects, key=lambda o: -len(o.data.polygons)):
        print("  ", o.name, sum(len(p.vertices) - 2 for p in o.data.polygons))
    shop.export(name, CARS[name].get("electric", False))
    shrink(shop.REPO / f"public/models/{name}.glb")


def shrink(path):
    """Stores positions and normals in fewer bytes. Three.js reads this without an extra decoder."""
    off = [f"--{step}=false" for step in ("flatten", "join", "instance", "palette", "simplify", "texture-compress")]
    subprocess.run(["npx", "--yes", "@gltf-transform/cli@4", "optimize", str(path), str(path),
                    "--compress", "quantize", *off], check=True, capture_output=True)
    print(f"SHRUNK {path.stem}: {path.stat().st_size // 1024} KB")


def preview(folder, name):
    """Four pictures: front, back, the brakes without rims, and the engine without the body."""
    kit.stage_studio()
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.view_settings.view_transform = "Standard"
    world = next(n for n in scene.world.node_tree.nodes if n.type == "BACKGROUND")
    world.inputs[0].default_value = (.8, .83, .82, 1)
    for light in ("Key", "Fill", "Rim"):
        lamp = bpy.data.objects[light]
        lamp.location *= 2
        lamp.data.energy *= 3
    bpy.ops.mesh.primitive_plane_add(size=60)
    kit.finish(bpy.context.object, "floor", "plate", smooth=False)
    view = dict(size=(900, 620), distance=8.6)
    kit.render(f"{folder}/{name}_1.png", (2.2, -2.75, 1.0), target=(0, 0, .72), **view)
    kit.render(f"{folder}/{name}_2.png", (-2.4, -2.2, 1.1), target=(0, 0, .72), **view)
    for part in ("rims_front", "rims_rear", "windows"):
        bpy.data.objects[part].hide_render = True
    kit.render(f"{folder}/{name}_3.png", (.1, 4.3, .35), target=(0, 0, .72), **view)
    bpy.data.objects["body"].hide_render = True
    kit.render(f"{folder}/{name}_4.png", (2.4, -1.2, 1.0), target=(1.2, 0, .6), size=(900, 620), distance=4)


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    folder = None
    if "--preview" in args:
        at = args.index("--preview")
        folder = args[at + 1]
        del args[at:at + 2]
    for name in args or CARS:
        build(name)
        if folder:
            preview(folder, name)
