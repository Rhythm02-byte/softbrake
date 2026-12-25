"""Turns downloaded CC0 vehicles into models the app can use. Sources: blender/vehicles.md.

Run from the repo folder, in the background, so an open Blender window is not touched:
    blender -b --python-exit-code 1 -P blender/build_vehicles.py -- [--preview FOLDER] [NAME ...]

For each vehicle it turns the front to +X, repaints it in our own teal, cuts the tyres out as
objects of their own, adds the parts the sources don't have, and writes
public/models/<name>.glb. Part names are the same as in bike.glb, so the app treats all alike.
On cars the wheel rims are "rims_front" and "rims_rear": the app hides them to show the brakes.
"""
import colorsys
import math
import sys
import urllib.request
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector

REPO = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO / "blender"))
import build_bike as kit  # noqa: E402  (its helpers: box, rod, join, select)

SOURCES = REPO / "blender/sources"  # git-ignored
PAINT = np.array([0.15, 0.485, 0.485])  # the teal of bike.glb, as sRGB
TEXTURE = 1024

# paint: the source's own colour (sRGB). hue: how far from it still counts as paint.
# screen, phone, antenna: (x, y, z) of the surface each one stands on. Metres, front is +X.
CARS = {
    "compact": dict(source="compact-car", paint=(0.60, 0.88, 0.77), hue=0.06,
                    screen=(0.14, 0, 1.09), phone=(0.14, -0.32, 1.09), antenna=(-1.2, 0, 1.48)),
    "estate": dict(source="station-wagon", paint=(0.64, 0.87, 0.78), hue=0.06,
                   screen=(0.42, 0, 1.14), phone=(0.42, -0.32, 1.14), antenna=(-1.75, 0, 1.56)),
    "electric": dict(source="electric-car", paint=(0.61, 0.78, 0.93), hue=0.05,
                     screen=(0.55, 0, 1.12), phone=(0.55, -0.32, 1.12), antenna=(-1.2, 0, 1.39)),
    "van": dict(source="minivan", paint=(0.75, 0.66, 0.90), hue=0.06,
                screen=(1.1, 0, 1.2), phone=(1.1, -0.36, 1.2), antenna=(-1.8, 0, 1.88)),
    "convertible": dict(source="convertible", paint=(0.95, 0.60, 0.53), hue=0.022,
                        screen=(0.36, 0, 0.87), phone=(0.36, -0.32, 0.87), antenna=(-1.7, 0, 0.92)),
}
BIKES = {
    "cafe": dict(source="motorcycle", paint=(0.56, 0.83, 0.71), hue=0.06, disc=(0.135, 0.062),
                 screen=(0.36, 0, 1.12), phone=(0.27, -0.2, 1.13), sensor=(-0.3, 0, 0.72),
                 antenna=(-0.8, 0, 0.93)),
    "moped": dict(source="moped", paint=(0.97, 0.71, 0.56), hue=0.05, disc=(0.105, 0.05),
                  screen=(0.27, 0, 1.08), phone=(0.17, -0.16, 1.1), sensor=(-0.3, 0, 0.66),
                  antenna=(-0.8, 0, 0.72)),
    "scooter": dict(source="scooter", paint=(0.56, 0.83, 0.71), hue=0.06, disc=(0.085, 0.06),
                    screen=(0.02, 0, 1.19), phone=(0.05, -0.2, 1.17), sensor=(0.05, 0, 0.42),
                    antenna=(-0.62, 0, 0.86)),
}


def fetch(source):
    path = SOURCES / f"{source}.glb"
    if not path.exists():
        SOURCES.mkdir(exist_ok=True)
        request = urllib.request.Request(f"https://grab3d.com/dl/{source}/{source}.glb",
                                         headers={"User-Agent": "Mozilla/5.0"})
        path.write_bytes(urllib.request.urlopen(request, timeout=60).read())
    return path


# --- colour ----------------------------------------------------------------

def repaint(rgb, paint, tolerance):
    """Moves every pixel of the paint's hue to our teal, keeping its shading."""
    hue, sat, value = colorsys.rgb_to_hsv(*paint)
    high, low = rgb.max(axis=1), rgb.min(axis=1)
    spread = np.maximum(high - low, 1e-6)
    r, g, b = rgb.T
    h = np.select([high == r, high == g], [((g - b) / spread) % 6, (b - r) / spread + 2],
                  (r - g) / spread + 4) / 6
    distance = np.abs((h - hue + 0.5) % 1 - 0.5)
    share = np.clip((high - low) / np.maximum(high, 1e-6) / sat, 0, 1) * (distance < tolerance)
    share = np.where(share > 0.25, share, 0)[:, None]
    grey = high[:, None]
    painted = share * np.clip(PAINT * grey / value, 0, 1) + (1 - share) * grey
    return np.where(share > 0, painted, rgb)


def to_srgb(c):
    c = np.asarray(c)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - 0.055)


def to_linear(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def recolour(spec):
    for image in bpy.data.images:
        if "_body_" not in image.name:
            continue
        image.scale(TEXTURE, TEXTURE)
        if image.name.endswith("_basecolor"):
            pixels = np.empty(TEXTURE * TEXTURE * 4, dtype=np.float32)
            image.pixels.foreach_get(pixels)
            pixels = pixels.reshape(-1, 4)
            pixels[:, :3] = repaint(pixels[:, :3], spec["paint"], spec["hue"])
            image.pixels.foreach_set(pixels.ravel())
        image.update()
        image.pack()
    for material in bpy.data.materials:
        if any(word in material.name for word in ("glass", "lamp", "light", "seat")):
            continue
        colour = next(n for n in material.node_tree.nodes
                      if n.type == "BSDF_PRINCIPLED").inputs["Base Color"]
        if not colour.is_linked:
            rgb = to_srgb(np.array(colour.default_value[:3]))[None]
            colour.default_value[:3] = to_linear(repaint(rgb, spec["paint"], spec["hue"]))[0]


# --- shape -----------------------------------------------------------------

def is_tyre(material):
    return "tire" in material.name or "whitewall" in material.name


def cut_tyre(wheel):
    """Splits a wheel into its tyre and the rest."""
    slots = {i for i, s in enumerate(wheel.material_slots) if is_tyre(s.material)}
    kit.select(wheel)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_mode(type="FACE")
    bpy.ops.mesh.select_all(action="DESELECT")
    bpy.ops.object.mode_set(mode="OBJECT")
    for polygon in wheel.data.polygons:
        polygon.select = polygon.material_index in slots
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.separate(type="SELECTED")
    bpy.ops.object.mode_set(mode="OBJECT")
    tyre = next(o for o in bpy.context.selected_objects if o is not wheel)
    for obj in (tyre, wheel):
        kit.select(obj)
        bpy.ops.object.material_slot_remove_unused()
    return tyre, wheel


def disc(centre, y, radius):
    """A brake disc with its caliper and hub, on one side of a wheel."""
    c = Vector((centre.x, y, centre.z))
    side = Vector((0, math.copysign(1, y), 0))
    return [
        kit.rod("disc", c - side * 0.004, c + side * 0.004, radius, "steel", 48),
        kit.rod("hub", c - side * 0.03, c + side * 0.014, radius * 0.4, "dark_metal", 32),
        kit.box("caliper", c + Vector((-radius * 0.72, 0, radius * 0.5)),
                (radius * 0.5, 0.045, radius * 0.75), "dark_metal", tilt=-35),
    ]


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


def add_bike_parts(spec):
    tilt = -35  # the screens lean back towards the rider
    kit.join("dashboard",
             kit.box("case", spec["screen"], (0.095, 0.16, 0.025), "plastic", tilt=tilt),
             kit.box("screen", Vector(spec["screen"]) + Vector((-0.008, 0, 0.011)),
                     (0.075, 0.14, 0.006), "screen", tilt=tilt, bevel=0.001))
    phone = Vector(spec["phone"])
    kit.join("phone_mount",
             kit.box("holder", phone, (0.13, 0.085, 0.014), "module", tilt=tilt),
             kit.box("phone", phone + Vector((-0.006, 0, 0.01)), (0.145, 0.074, 0.01), "plastic", tilt=tilt),
             kit.rod("clamp", phone, phone + Vector((0.03, 0, -0.07)), 0.01, "dark_metal"))
    kit.join("sensor_unit", kit.box("case", spec["sensor"], (0.13, 0.27, 0.085), "module"))
    kit.join("telematics_unit",
             kit.box("case", stand(spec["antenna"], 0.02), (0.12, 0.1, 0.045), "module"),
             kit.rod("antenna", stand(spec["antenna"], 0.03) - Vector((0.04, 0, 0)),
                     stand(spec["antenna"], 0.13) - Vector((0.06, 0, 0)), 0.006, "plastic"))


def build(name, spec, car):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(fetch(spec["source"])))
    root = next(o for o in bpy.context.scene.objects if o.parent is None)
    root.matrix_world = Matrix.Rotation(math.pi / 2, 4, "Z") @ root.matrix_world
    bpy.context.view_layer.update()
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    for obj in meshes:
        world = obj.matrix_world.copy()
        obj.parent = None
        obj.matrix_world = world
        obj.name = obj.name.removeprefix(spec["source"] + "_")
    bpy.data.objects.remove(root)
    recolour(spec)

    # Chosen before anything is joined: joining deletes objects.
    wheels = {end: [o for o in meshes if o.name.startswith("wheel_" + (end[0] if car else end))]
              for end in ("front", "rear")}
    for end in wheels:
        tyres, rims, brakes = [], [], []
        for wheel in wheels[end]:
            centre = wheel.matrix_world.translation.copy()
            corners = [wheel.matrix_world @ Vector(c) for c in wheel.bound_box]
            tyre, rim = cut_tyre(wheel)
            if car:
                sign = math.copysign(1, centre.y)
                outside = max(abs(c.y) for c in corners)
                radius = 0.8 * max(rim.dimensions.x, rim.dimensions.z) / 2
                brakes += disc(centre, sign * (outside - 0.07), radius)
            else:
                radius, y = spec["disc"]
                for side in (1, -1) if end == "front" else (1,):
                    brakes += disc(centre, side * y, radius)
            tyres.append(tyre)
            rims.append(rim)
        kit.join(f"tyre_{end}", *tyres)
        kit.join(f"rims_{end}", *rims)
        kit.join(f"brake_{end}", *brakes)

    if car:
        add_car_parts(spec, bpy.data.objects["body"])
    else:
        add_bike_parts(spec)
    return export(name)


def export(name):
    objects = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    missing = [p for p in kit.PARTS if p not in {o.name for o in objects}]
    if missing:
        raise RuntimeError(f"{name}: parts missing: {missing}")
    kit.select(*objects)
    target = REPO / f"public/models/{name}.glb"
    bpy.ops.export_scene.gltf(filepath=str(target), export_format="GLB", use_selection=True,
                              export_apply=True, export_yup=True, export_image_format="WEBP",
                              export_image_quality=82, export_cameras=False, export_lights=False)
    triangles = sum(len(p.vertices) - 2 for o in objects for p in o.data.polygons)
    print(f"BUILT {name}: {triangles} triangles, {target.stat().st_size // 1024} KB")


def preview(folder, name, car):
    """Three pictures: the whole vehicle, the brakes without rims, and the dashboard side."""
    kit.stage_studio()
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.view_settings.view_transform = "Standard"
    size = dict(size=(640, 460), distance=11 if car else 5, target=(0, 0, 0.7))
    kit.render(f"{folder}/{name}_1.png", (2.2, -2.75, 1.1), **size)
    if car:
        for part in ("rims_front", "rims_rear", "windows"):
            bpy.data.objects[part].hide_render = True
    kit.render(f"{folder}/{name}_2.png", (0.3, 4.3, 0.35), **size)
    kit.render(f"{folder}/{name}_3.png", (1.2, -0.8, 1.5), **{**size, "distance": 7 if car else 3})


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    folder = None
    if "--preview" in args:
        at = args.index("--preview")
        folder = args[at + 1]
        del args[at:at + 2]
    for name, spec in {**BIKES, **CARS}.items():
        if not args or name in args:
            build(name, spec, name in CARS)
            if folder:
                preview(folder, name, name in CARS)
