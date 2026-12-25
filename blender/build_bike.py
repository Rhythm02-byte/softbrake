"""Builds the stylised motorcycle, stage by stage, and exports it for the app.

Run inside Blender (Text Editor, or through the MCP server) with REPO set to the repo path.
The bike faces +X, up is +Z, and units are metres. Objects named in PARTS are the ones
the app can highlight: keep those names in sync with src/lib/parts.json.
"""
import math
from pathlib import Path

import bpy
from mathutils import Vector

PARTS = [
    "tyre_front", "tyre_rear", "brake_front", "brake_rear",
    "sensor_unit", "telematics_unit", "dashboard", "phone_mount",
]
FRONT = Vector((0.74, 0, 0.33))
REAR = Vector((-0.72, 0, 0.33))

COLOURS = {  # name: (colour, metallic, roughness)
    "rubber": ((0.018, 0.018, 0.02), 0.0, 0.85),
    "steel": ((0.55, 0.57, 0.6), 1.0, 0.3),
    "dark_metal": ((0.05, 0.055, 0.065), 0.7, 0.45),
    "engine": ((0.2, 0.21, 0.23), 0.8, 0.45),
    "paint": ((0.02, 0.2, 0.2), 0.15, 0.28),
    "cream": ((0.75, 0.68, 0.54), 0.0, 0.4),
    "seat": ((0.13, 0.06, 0.03), 0.0, 0.7),
    "plastic": ((0.035, 0.037, 0.042), 0.0, 0.5),
    "module": ((0.32, 0.35, 0.39), 0.2, 0.45),
    "screen": ((0.03, 0.25, 0.36), 0.0, 0.15),
    "lamp": ((0.95, 0.92, 0.8), 0.0, 0.1),
    "tail_lamp": ((0.35, 0.01, 0.01), 0.0, 0.2),
}


# --- helpers ---------------------------------------------------------------

def mat(name):
    m = bpy.data.materials.get(name)
    if m is None:
        colour, metallic, roughness = COLOURS[name]
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        bsdf = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        bsdf.inputs["Base Color"].default_value = (*colour, 1)
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
        m.diffuse_color = (*colour, 1)
    return m


def finish(obj, name, material, smooth=True):
    obj.name = name
    obj.data.name = name
    obj.data.materials.clear()
    obj.data.materials.append(mat(material))
    if smooth:
        select(obj)
        bpy.ops.object.shade_auto_smooth(angle=math.radians(40))
        apply_modifiers(obj)
    return obj


def select(*objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]


def apply_modifiers(obj):
    select(obj)
    bpy.ops.object.convert(target="MESH")


def join(name, *objs):
    """One object from several, with its origin at the centre so the app can aim at it."""
    select(*objs)
    if len(objs) > 1:
        bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.origin_set(type="ORIGIN_GEOMETRY", center="BOUNDS")
    obj.name = name
    obj.data.name = name
    return obj


def torus(name, centre, major, minor, material, seg=56, ring=14):
    bpy.ops.mesh.primitive_torus_add(
        location=centre, rotation=(math.pi / 2, 0, 0), major_radius=major,
        minor_radius=minor, major_segments=seg, minor_segments=ring)
    return finish(bpy.context.object, name, material)


def rod(name, a, b, radius, material, verts=16):
    a, b = Vector(a), Vector(b)
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=verts, radius=radius, depth=(b - a).length, location=(a + b) / 2)
    obj = bpy.context.object
    obj.rotation_euler = (b - a).to_track_quat("Z", "Y").to_euler()
    return finish(obj, name, material)


def tube(name, points, radius, material):
    """A smooth bent pipe through the given points."""
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = radius
    curve.bevel_resolution = 3
    curve.resolution_u = 8
    curve.use_fill_caps = True
    spline = curve.splines.new("BEZIER")
    spline.bezier_points.add(len(points) - 1)
    for bp, p in zip(spline.bezier_points, points):
        bp.co = p
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    apply_modifiers(obj)
    return finish(bpy.context.object, name, material)


def box(name, centre, size, material, tilt=0.0, bevel=0.01):
    """A rounded box. tilt (degrees) leans it around the side-to-side axis."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=centre)
    obj = bpy.context.object
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    mod = obj.modifiers.new("bevel", "BEVEL")
    mod.width = min(bevel, min(size) * 0.45)
    mod.segments = 3
    apply_modifiers(obj)
    obj.rotation_euler.y = math.radians(tilt)
    return finish(obj, name, material)


def loft(name, sections, material, points=28, power=2.6):
    """A smooth shell through rounded cross-sections: (x, z centre, half width, half height)."""
    verts, faces = [], []
    for x, z, w, h in sections:
        for i in range(points):
            t = 2 * math.pi * i / points
            c, s = math.cos(t), math.sin(t)
            verts.append((x, w * math.copysign(abs(c) ** (2 / power), c),
                          z + h * math.copysign(abs(s) ** (2 / power), s)))
    for r in range(len(sections) - 1):
        for i in range(points):
            j = (i + 1) % points
            faces.append((r * points + i, r * points + j, (r + 1) * points + j, (r + 1) * points + i))
    faces.append(tuple(reversed(range(points))))
    faces.append(tuple((len(sections) - 1) * points + i for i in range(points)))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    select(obj)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    mod = obj.modifiers.new("subsurf", "SUBSURF")
    mod.levels = mod.render_levels = 1
    apply_modifiers(obj)
    return finish(obj, name, material)


def mudguard(name, centre, radius, start, end, half_width, material):
    """A curved strip over a wheel, from start to end degrees (0 = forwards, 90 = up)."""
    steps, across = 20, 6
    verts, faces = [], []
    for i in range(steps + 1):
        a = math.radians(start + (end - start) * i / steps)
        for j in range(across + 1):
            y = -1 + 2 * j / across
            r = radius - 0.025 * y * y
            verts.append((centre.x + r * math.cos(a), y * half_width, centre.z + r * math.sin(a)))
    for i in range(steps):
        for j in range(across):
            k = i * (across + 1) + j
            faces.append((k, k + 1, k + across + 2, k + across + 1))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    mod = obj.modifiers.new("solid", "SOLIDIFY")
    mod.thickness = 0.008
    apply_modifiers(obj)
    return finish(obj, name, material)


# --- stages ----------------------------------------------------------------

def stage_reset():
    """Clears only what is in this file's Bike collection, or an untouched default scene."""
    old = bpy.data.collections.get("Bike")
    if old:
        for o in list(old.objects):
            bpy.data.objects.remove(o, do_unlink=True)
    elif {o.name for o in bpy.data.objects} == {"Cube", "Camera", "Light"}:
        for o in list(bpy.data.objects):
            bpy.data.objects.remove(o, do_unlink=True)
    bike = old or bpy.data.collections.new("Bike")
    if not old:
        bpy.context.scene.collection.children.link(bike)
    layer = bpy.context.view_layer.layer_collection.children["Bike"]
    bpy.context.view_layer.active_layer_collection = layer
    bpy.data.orphans_purge(do_recursive=True)


def stage_wheels():
    for end, c, half in (("front", FRONT, 0.062), ("rear", REAR, 0.075)):
        torus(f"tyre_{end}", c, 0.33 - half, half, "rubber")
        bits = [torus("rim", c, 0.215, 0.016, "dark_metal", ring=10),
                rod("hub", c - Vector((0, 0.07, 0)), c + Vector((0, 0.07, 0)), 0.035, "dark_metal", 24)]
        for i in range(10):
            a = 2 * math.pi * i / 10
            d = Vector((math.cos(a), 0, math.sin(a)))
            side = Vector((0, 0.03 if i % 2 else -0.03, 0))
            bits.append(rod("spoke", c + d * 0.03 + side, c + d * 0.21, 0.008, "dark_metal", 8))
        join(f"wheel_{end}", *bits)
        # Twin discs in front, one at the back, each with its caliper.
        discs = []
        radius = 0.15 if end == "front" else 0.12
        for y in ((-0.082, 0.082) if end == "front" else (0.088,)):
            discs.append(rod("disc", c + Vector((0, y - 0.003, 0)), c + Vector((0, y + 0.003, 0)), radius, "steel", 48))
            sign = -1 if end == "front" else 1
            discs.append(box("caliper", c + Vector((sign * radius * 0.8, y, radius * 0.62)),
                             (0.05, 0.034, 0.085), "cream", tilt=-sign * 50))
        join(f"brake_{end}", *discs)


def stage_chassis():
    bits = []
    for y in (-0.11, 0.11):
        bits.append(rod("fork_leg", (FRONT.x, y, FRONT.z), (0.565, y, 0.71), 0.026, "dark_metal"))
        bits.append(rod("fork_tube", (0.565, y, 0.71), (0.435, y, 0.99), 0.019, "steel"))
    bits.append(rod("axle_f", FRONT - Vector((0, 0.13, 0)), FRONT + Vector((0, 0.13, 0)), 0.013, "steel"))
    for x, z in ((0.525, 0.8), (0.452, 0.955)):
        bits.append(box("yoke", (x, 0, z), (0.075, 0.28, 0.03), "dark_metal", tilt=25))
    join("fork", *bits)

    bits = []
    for s in (-1, 1):
        bits += [
            tube("cradle", [(0.44, 0.03 * s, 0.84), (0.33, 0.1 * s, 0.6), (0.24, 0.13 * s, 0.31),
                            (-0.1, 0.13 * s, 0.27), (-0.23, 0.12 * s, 0.42), (-0.25, 0.11 * s, 0.73)], 0.016, "dark_metal"),
            tube("top_rail", [(0.45, 0.03 * s, 0.88), (0.1, 0.09 * s, 0.79), (-0.25, 0.1 * s, 0.74), (-0.68, 0.08 * s, 0.8)], 0.016, "dark_metal"),
            tube("swingarm", [(-0.2, 0.115 * s, 0.42), (-0.45, 0.125 * s, 0.38), (REAR.x, 0.125 * s, REAR.z)], 0.022, "dark_metal"),
            rod("shock_rod", (-0.62, 0.15 * s, 0.38), (-0.46, 0.13 * s, 0.75), 0.011, "steel"),
            rod("sensor_bracket", (-0.24, 0.1 * s, 0.665), (-0.15, 0.1 * s, 0.665), 0.012, "dark_metal"),
            rod("engine_mount_r", (-0.23, 0.12 * s, 0.42), (-0.12, 0.08 * s, 0.42), 0.018, "dark_metal"),
            rod("engine_mount_f", (0.26, 0.125 * s, 0.38), (0.14, 0.08 * s, 0.39), 0.018, "dark_metal"),
            rod("foot_peg", (-0.16, 0.13 * s, 0.36), (-0.16, 0.25 * s, 0.36), 0.013, "rubber"),
        ]
        for i in range(9):  # spring coils on the shock
            p = Vector((-0.6, 0.148 * s, 0.426)).lerp(Vector((-0.49, 0.134 * s, 0.68)), i / 8)
            bpy.ops.mesh.primitive_torus_add(location=p, major_radius=0.024, minor_radius=0.006,
                                             major_segments=16, minor_segments=6,
                                             rotation=(0, math.radians(23), 0))
            bits.append(finish(bpy.context.object, "coil", "cream"))
    bits.append(rod("axle_r", REAR - Vector((0, 0.145, 0)), REAR + Vector((0, 0.145, 0)), 0.013, "steel"))
    join("frame", *bits)

    # Crankcase with round side covers, and one finned cylinder leaning forwards.
    bits = [loft("case", [(-0.2, 0.42, 0.09, 0.07), (-0.14, 0.42, 0.12, 0.11), (0.1, 0.4, 0.13, 0.115),
                          (0.19, 0.39, 0.11, 0.09), (0.21, 0.39, 0.08, 0.06)], "engine")]
    for s in (-1, 1):
        bits.append(rod("cover", (0.07, 0.11 * s, 0.4), (0.07, 0.155 * s, 0.4), 0.085, "dark_metal", 32))
        bits.append(rod("cover_small", (-0.1, 0.1 * s, 0.42), (-0.1, 0.145 * s, 0.42), 0.055, "dark_metal", 32))
    base, up = Vector((0.1, 0, 0.5)), Vector((0.26, 0, 0.965))
    bits.append(box("barrel", base + up * 0.1, (0.13, 0.15, 0.22), "engine", tilt=15))
    for i in range(8):
        bits.append(box("fin", base + up * (0.025 + 0.022 * i), (0.19, 0.22, 0.008), "engine", tilt=15, bevel=0.003))
    bits.append(box("head", base + up * 0.215, (0.17, 0.19, 0.05), "dark_metal", tilt=15, bevel=0.015))
    join("engine", *bits)

    join("exhaust",
         tube("pipe", [(0.21, -0.03, 0.62), (0.31, -0.05, 0.5), (0.29, -0.1, 0.3), (0.12, -0.17, 0.225),
                       (-0.2, -0.18, 0.24), (-0.4, -0.19, 0.3)], 0.021, "steel"),
         rod("muffler", (-0.38, -0.19, 0.295), (-0.8, -0.205, 0.43), 0.046, "dark_metal", 28),
         rod("muffler_tip", (-0.8, -0.205, 0.43), (-0.83, -0.206, 0.44), 0.03, "steel", 24))


def stage_body():
    join("tank", loft("tank", [
        (0.4, 0.9, 0.045, 0.04), (0.37, 0.905, 0.09, 0.075), (0.27, 0.915, 0.135, 0.105),
        (0.12, 0.91, 0.145, 0.105), (-0.04, 0.88, 0.115, 0.085), (-0.14, 0.85, 0.08, 0.055),
        (-0.17, 0.84, 0.05, 0.03)], "paint"),
        rod("filler_cap", (0.2, 0, 1.0), (0.2, 0, 1.027), 0.036, "steel", 28))
    join("tank_stripe", loft("tank_stripe", [
        (0.375, 0.908, 0.022, 0.078), (0.27, 0.918, 0.03, 0.106), (0.12, 0.913, 0.03, 0.106),
        (-0.04, 0.883, 0.026, 0.086), (-0.14, 0.853, 0.02, 0.056)], "cream"))
    join("seat", loft("seat", [
        (-0.1, 0.835, 0.06, 0.03), (-0.14, 0.832, 0.095, 0.04), (-0.3, 0.822, 0.125, 0.04),
        (-0.45, 0.835, 0.125, 0.042), (-0.58, 0.86, 0.11, 0.036), (-0.61, 0.866, 0.08, 0.024)], "seat"))
    join("tail", loft("tail", [
        (-0.42, 0.79, 0.09, 0.025), (-0.55, 0.812, 0.11, 0.035), (-0.72, 0.85, 0.095, 0.035),
        (-0.83, 0.88, 0.06, 0.022)], "paint"),
        box("tail_lamp", (-0.835, 0, 0.88), (0.025, 0.1, 0.03), "tail_lamp"))
    # Each mudguard is held by a stay on both sides.
    front = [mudguard("m", FRONT, 0.365, 35, 150, 0.072, "paint")]
    rear = [mudguard("m", REAR, 0.385, 50, 165, 0.085, "paint")]
    for s in (-1, 1):
        front.append(rod("stay", (FRONT.x, 0.105 * s, FRONT.z), (0.787, 0.068 * s, 0.655), 0.006, "steel", 10))
        rear.append(rod("stay", (REAR.x, 0.14 * s, REAR.z), (-0.95, 0.08 * s, 0.594), 0.006, "steel", 10))
        rear.append(rod("hanger", (-0.6, 0.075 * s, 0.685), (-0.58, 0.085 * s, 0.79), 0.008, "dark_metal", 10))
    join("mudguard_front", *front)
    join("mudguard_rear", *rear)
    join("headlight",
         loft("shell", [(0.5, 0.9, 0.04, 0.04), (0.53, 0.9, 0.08, 0.08), (0.6, 0.9, 0.095, 0.095),
                        (0.635, 0.9, 0.095, 0.095)], "dark_metal", power=2),
         rod("bracket", (0.48, 0, 0.88), (0.54, 0, 0.9), 0.03, "dark_metal"),
         rod("lens", (0.63, 0, 0.9), (0.648, 0, 0.9), 0.082, "lamp", 36))
    bits = [tube("bar", [(0.3, -0.37, 1.055), (0.35, -0.24, 1.075), (0.41, -0.08, 1.015),
                         (0.41, 0.08, 1.015), (0.35, 0.24, 1.075), (0.3, 0.37, 1.055)], 0.012, "steel")]
    for s in (-1, 1):
        bits.append(rod("riser", (0.445, 0.06 * s, 0.955), (0.41, 0.06 * s, 1.022), 0.015, "dark_metal"))
        bits.append(rod("grip", (0.337, 0.27 * s, 1.071), (0.295, 0.385 * s, 1.052), 0.018, "rubber"))
        bits.append(tube("lever", [(0.37, 0.25 * s, 1.07), (0.385, 0.3 * s, 1.06), (0.36, 0.38 * s, 1.045)], 0.006, "steel"))
        bits.append(rod("mirror_stem", (0.35, 0.25 * s, 1.075), (0.37, 0.31 * s, 1.2), 0.006, "dark_metal", 10))
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=0.055, location=(0.372, 0.33 * s, 1.215))
        mirror = bpy.context.object
        mirror.scale = (0.25, 1.1, 0.75)
        bits.append(finish(mirror, "mirror", "dark_metal"))
    join("handlebar", *bits)


def stage_electronics():
    """The parts a connected-bike problem points at."""
    tilt = -50
    n = Vector((math.sin(math.radians(tilt)), 0, math.cos(math.radians(tilt))))
    c = Vector((0.445, 0, 1.085))
    join("dashboard",
         box("case", c, (0.115, 0.19, 0.024), "plastic", tilt),
         box("screen", c + n * 0.0115, (0.093, 0.168, 0.004), "screen", tilt, 0.002),
         rod("bracket", (0.42, 0, 1.01), c, 0.012, "dark_metal"))
    c = Vector((0.37, -0.175, 1.115))
    join("phone_mount",
         box("holder", c, (0.13, 0.088, 0.014), "module", tilt),
         box("phone", c + n * 0.011, (0.145, 0.074, 0.01), "plastic", tilt),
         box("screen", c + n * 0.0165, (0.132, 0.066, 0.002), "screen", tilt, 0.001),
         rod("clamp", (0.375, -0.175, 1.055), c, 0.012, "dark_metal"))
    # Crash sensor: under the seat, wider than the frame so it shows from both sides.
    join("sensor_unit",
         box("case", (-0.12, 0, 0.665), (0.13, 0.27, 0.085), "module", bevel=0.014),
         box("lid_l", (-0.12, 0.137, 0.665), (0.09, 0.006, 0.05), "plastic", bevel=0.002),
         box("lid_r", (-0.12, -0.137, 0.665), (0.09, 0.006, 0.05), "plastic", bevel=0.002))
    # Telematics (mobile connection): on the tail, with a stub antenna.
    join("telematics_unit",
         box("case", (-0.71, 0, 0.91), (0.13, 0.12, 0.045), "module", tilt=12, bevel=0.012),
         rod("antenna", (-0.75, 0.035, 0.92), (-0.775, 0.035, 1.02), 0.007, "plastic", 12))


def stage_export():
    """Writes public/models/bike.glb. Fails if a highlightable part is missing."""
    bike = bpy.data.collections["Bike"]
    missing = [p for p in PARTS if p not in bike.objects]
    if missing:
        raise RuntimeError(f"parts missing: {missing}")
    select(*bike.objects)
    target = Path(REPO) / "public/models/bike.glb"
    bpy.ops.export_scene.gltf(filepath=str(target), export_format="GLB", use_selection=True,
                              export_apply=True, export_yup=True, export_cameras=False, export_lights=False)
    tris = sum(len(p.vertices) - 2 for o in bike.objects for p in o.data.polygons)
    return {"tris": tris, "objects": len(bike.objects), "kb": target.stat().st_size // 1024}


def save():
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(REPO) / "blender/bike.blend"))


def stage_studio():
    """Camera and lights for preview renders. Not exported to the app."""
    if "Studio" in bpy.data.collections:
        return
    studio = bpy.data.collections.new("Studio")
    bpy.context.scene.collection.children.link(studio)
    camera = bpy.data.objects.new("Preview camera", bpy.data.cameras.new("Preview camera"))
    camera.data.lens = 60
    studio.objects.link(camera)
    bpy.context.scene.camera = camera
    for name, loc, energy, size in (("Key", (2.5, -2.5, 3), 160, 2), ("Fill", (-2.5, -2, 1.5), 60, 2.5),
                                    ("Rim", (-1, 3, 2.5), 160, 2)):
        light = bpy.data.objects.new(name, bpy.data.lights.new(name, "AREA"))
        light.data.energy, light.data.size = energy, size
        light.location = loc
        light.rotation_euler = (Vector(loc) - Vector((0, 0, 0.6))).to_track_quat("Z", "Y").to_euler()
        studio.objects.link(light)
    world = bpy.context.scene.world or bpy.data.worlds.new("World")
    bpy.context.scene.world = world
    world.use_nodes = True
    background = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    background.inputs[0].default_value = (0.5, 0.53, 0.56, 1)
    background.inputs[1].default_value = 0.7


def render(path, direction, distance=4.3, target=(0, 0, 0.6), size=(1100, 800)):
    scene = bpy.context.scene
    d = Vector(direction).normalized()
    scene.camera.location = Vector(target) + d * distance
    scene.camera.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.resolution_percentage = 100
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
