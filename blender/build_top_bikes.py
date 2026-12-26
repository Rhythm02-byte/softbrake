"""Builds the ten motorcycles as our own simplified models.

Run from the repo folder, in the background, so an open Blender window is not touched:
    blender -b --python-exit-code 1 -P blender/build_top_bikes.py -- [--preview FOLDER] [NAME ...]

Each follows the type, proportions and layout of the real bike (engine, drive, exhaust side), in
our own teal and without logos or badges. They are drawings to point at parts, not replicas.
Front is +X, up is +Z, left is +Y, units are metres. Besides the parts of parts.json each has the
parts riders look up: SPOTS, the same names as in src/lib/vehicle-parts.ts.
"""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

REPO = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO / "blender"))
import build_bike as kit  # noqa: E402
from build_bike import box, join, loft, rod, torus, tube  # noqa: E402

SPOTS = ["headlight", "axle_front", "axle_rear", "oil_filter", "chain"]
kit.COLOURS.update({
    "gold": ((0.55, 0.36, 0.1), 0.9, 0.35),
    "glass": ((0.03, 0.05, 0.055), 0.1, 0.08),
    "seat": ((0.02, 0.019, 0.018), 0.0, 0.75),
    "black": ((0.012, 0.013, 0.015), 0.1, 0.4),
})
V = Vector


# --- shapes ----------------------------------------------------------------

def through(points, steps=6):
    """More points on a smooth curve through the given ones (Catmull-Rom)."""
    points = [V(p) for p in points]
    ends = [2 * points[0] - points[1], *points, 2 * points[-1] - points[-2]]
    out = []
    for a, b, c, d in zip(ends, ends[1:], ends[2:], ends[3:]):
        for i in range(steps):
            u = i / steps
            out.append(0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
    return [*out, points[-1]]


def patch(name, rows, material, thickness=0.01, soft=False, shift=(0, 0)):
    """A body panel on both sides of the bike. Each row is a line along the bike and becomes a crease;
    a soft panel is round in both directions. Rows with y = 0 meet in the middle."""
    rows = [through([(x + shift[0], y, z + shift[1]) for x, y, z in row]) for row in rows]
    if soft:
        rows = [list(row) for row in zip(*[through(column) for column in zip(*rows)])]
    cols = len(rows[0])
    faces = [(r * cols + c, r * cols + c + 1, (r + 1) * cols + c + 1, (r + 1) * cols + c)
             for r in range(len(rows) - 1) for c in range(cols - 1)]
    made = []
    for side in (1, -1):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([(p.x, p.y * side, p.z) for row in rows for p in row], [], faces)
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        solid = obj.modifiers.new("solid", "SOLIDIFY")
        solid.thickness, solid.offset = thickness, 0
        kit.apply_modifiers(obj)
        kit.select(obj)
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.mesh.normals_make_consistent(inside=False)
        bpy.ops.object.mode_set(mode="OBJECT")
        made.append(kit.finish(obj, name, material))
    return made


def both(make):
    """The same thing on the left (1) and on the right (-1)."""
    return [item for side in (1, -1) for item in make(side)]


# --- what all five have ----------------------------------------------------

def wheels(s):
    for end in ("front", "rear"):
        c, radius, half = s[end], s[f"{end}_radius"], s.get("front_half", 0.06) if end == "front" else s["rear_half"]
        torus(f"tyre_{end}", c, radius - half, half, "rubber", seg=64)
        rim = radius - 2 * half + 0.012
        bits = [torus("rim", c, rim, 0.014, "black", ring=10),
                rod("barrel", c - V((0, half * 0.6, 0)), c + V((0, half * 0.6, 0)), rim * 0.24, "black", 28)]
        for i in range(18 if s.get("wire") else 0):  # crossed wires from both sides of the hub
            for k in (1, -1):
                a = 2 * math.pi * (i + 0.25 * k) / 18
                start = c + V((math.cos(a + 0.9 * k), 0, math.sin(a + 0.9 * k))) * rim * 0.2 + V((0, half * 0.5 * k, 0))
                bits.append(rod("spoke", start, c + V((math.cos(a), 0, math.sin(a))) * rim, 0.0032, "steel", 6))
        for i in range(0 if s.get("wire") else 5):  # five pairs of cast spokes
            for spread in (-0.16, 0.16):
                a = 2 * math.pi * i / 5 + 0.3
                start = c + V((math.cos(a), 0, math.sin(a))) * rim * 0.2
                stop = c + V((math.cos(a + spread), 0, math.sin(a + spread))) * rim
                bits.append(rod("spoke", start, stop, 0.011, "black", 8))
        join(f"wheel_{end}", *bits)

        discs = []
        size = s["front_disc"] if end == "front" else s["rear_disc"]
        for y in s.get("front_discs", (-0.078, 0.078)) if end == "front" else (s["rear_disc_side"] * 0.085,):
            at = c + V((0, y, 0))
            discs.append(torus("ring", at, size * 0.82, 0.004, "steel", ring=8))
            ring = rod("disc", at - V((0, 0.0025, 0)), at + V((0, 0.0025, 0)), size, "steel", 56)
            carrier = rod("carrier", at - V((0, 0.004, 0)), at + V((0, 0.004, 0)), size * 0.6, "dark_metal", 40)
            discs += [ring, carrier]
            back = V((-0.72, 0, 0.62)) if end == "front" else V((0.55, 0, 0.72))
            discs.append(box("caliper", at + back * size, (0.05, 0.05, 0.1), "gold" if end == "front" and s["fork_colour"] == "gold" else "dark_metal",
                             tilt=-38 if end == "front" else 40, bevel=0.012))
        join(f"brake_{end}", *discs)

        reach = 0.135 if end == "front" else s["swing"] + 0.035
        bits = [rod("shaft", c - V((0, reach, 0)), c + V((0, reach, 0)), 0.011, "steel", 20)]
        for side in (1, -1):
            bits.append(rod("nut", c + V((0, side * (reach - 0.012), 0)), c + V((0, side * (reach + 0.012), 0)),
                            0.021, "steel", 6))
        join(f"axle_{end}", *bits)


def front_end(s):
    """Upside-down fork, yokes, handlebar with levers and mirrors."""
    c, rake, length = s["front"], math.radians(s["rake"]), s["fork"]
    up = V((-math.sin(rake), 0, math.cos(rake)))
    foot = c + V((-0.035, 0, 0.0))
    top = foot + up * length
    bits = []
    for side in (1, -1):
        y = V((0, 0.105 * side, 0))
        bits += [box("foot", c + y + V((-0.015, 0, 0.0)), (0.075, 0.034, 0.06), "dark_metal", bevel=0.012),
                 rod("slider", foot + y, foot + y + up * length * 0.5, 0.018, "steel"),
                 rod("tube", foot + y + up * length * 0.42, top + y, 0.027, s["fork_colour"], 24)]
    for share, depth in ((0.72, 0.07), (0.97, 0.06)):
        bits.append(box("yoke", foot + up * length * share + V((-0.02, 0, 0)), (depth, 0.265, 0.028), "dark_metal",
                        tilt=-s["rake"], bevel=0.008))
    join("fork", *bits)

    bar = top + V(s["bar"])
    wide, rise = s["bar_half"], s["bar_rise"]
    bits = []
    if s["clip_ons"]:
        bits += both(lambda k: [rod("bar", bar + V((0.01, 0.1 * k, 0)), bar + V((-0.07, wide * k, -0.03)), 0.011, "dark_metal")])
    else:
        bits.append(tube("bar", [bar + V((-0.09, -wide, rise)), bar + V((-0.03, -wide * 0.55, rise)), bar + V((0, -0.06, 0)),
                                 bar + V((0, 0.06, 0)), bar + V((-0.03, wide * 0.55, rise)), bar + V((-0.09, wide, rise))],
                         0.011, "dark_metal"))
        bits += both(lambda k: [rod("riser", top + V((0, 0.04 * k, 0)), bar + V((0, 0.04 * k, 0)), 0.014, "dark_metal")])
    drop = V((-0.07, 0, -0.03)) if s["clip_ons"] else V((-0.09, 0, rise))
    for k in (1, -1):
        end = bar + drop + V((0, wide * k, 0))
        inner = end + V((0.035, -0.115 * k, 0.0 if not s["clip_ons"] else 0.012))
        bits += [rod("grip", inner, end, 0.017, "rubber"),
                 rod("switch", inner + V((0.012, -0.045 * k, 0)), inner, 0.021, "black"),
                 tube("lever", [inner + V((0.03, -0.01 * k, 0)), inner + V((0.05, 0.05 * k, -0.005)), end + V((0.055, 0, -0.01))], 0.005, "steel")]
        glass = V(s["mirror"])
        at = V((glass.x, glass.y * k, glass.z))
        bits.append(rod("stem", V((s["mirror_foot"][0], s["mirror_foot"][1] * k, s["mirror_foot"][2])), at, 0.006, "black", 10))
        bits.append(box("mirror", at, (0.03, 0.13, 0.07), "black", bevel=0.014))
    join("handlebar", *bits)
    return top


def electronics(s, top):
    """The connected parts a report can point at."""
    tilt = -40
    n = V((math.sin(math.radians(tilt)), 0, math.cos(math.radians(tilt))))
    c = V(s["screen"])
    join("dashboard", box("case", c, (0.1, 0.17, 0.02), "plastic", tilt),
         box("screen", c + n * 0.01, (0.082, 0.15, 0.004), "screen", tilt, 0.002),
         rod("bracket", c - n * 0.07, c, 0.012, "dark_metal"))
    c = V(s["phone"])
    join("phone_mount", box("holder", c, (0.12, 0.085, 0.012), "module", tilt),
         box("phone", c + n * 0.011, (0.14, 0.072, 0.009), "plastic", tilt),
         box("glass", c + n * 0.0165, (0.127, 0.064, 0.002), "screen", tilt, 0.001),
         rod("clamp", c - n * 0.06, c, 0.01, "dark_metal"))
    c = V(s["sensor"])
    join("sensor_unit", box("case", c, (0.11, 0.24, 0.07), "module", bevel=0.012),
         *both(lambda k: [box("lid", c + V((0, 0.122 * k, 0)), (0.075, 0.006, 0.042), "plastic", bevel=0.002)]))
    c = V(s["antenna"])
    join("telematics_unit", box("case", c, (0.11, 0.09, 0.035), "module", bevel=0.01),
         rod("stub", c + V((-0.03, 0, 0.01)), c + V((-0.05, 0, 0.09)), 0.006, "plastic", 12))


def rear_end(s):
    """Swingarm, shock, and a chain or a drive shaft."""
    r, pivot, w = s["rear"], V(s["pivot"]), s["swing"]
    bits = []
    if s["shaft"]:  # one arm on the left, with the shaft inside
        bits += [rod("arm", pivot + V((0, 0.1, 0)), r + V((0.05, w, 0.01)), 0.045, "dark_metal", 28),
                 rod("drive", r + V((0, 0.05, 0)), r + V((0, w + 0.02, 0)), 0.085, "dark_metal", 36)]
    else:
        for k in (1, -1):
            bits += [box("end", r + V((0.01, w * k, 0)), (0.11, 0.022, 0.06), "dark_metal", bevel=0.008)]
            bits += [rod("arm", pivot + V((0, 0.105 * k, 0)), r + V((0.03, w * k, 0)), 0.027, "dark_metal", 20)]
        bits.append(rod("cross", pivot + V((-0.12, -0.12, 0)), pivot + V((-0.12, 0.12, 0)), 0.024, "dark_metal"))
    low, high = pivot + V((-0.1, 0, 0.03)), pivot + V((-0.03, 0, 0.32))
    bits.append(rod("damper", low, high, 0.02, "steel"))
    for i in range(8):
        p = low.lerp(high, 0.2 + 0.085 * i)
        bpy.ops.mesh.primitive_torus_add(location=p, major_radius=0.036, minor_radius=0.007, major_segments=20, minor_segments=6)
        bits.append(kit.finish(bpy.context.object, "coil", "cream"))
    join("swingarm", *bits)

    if s["shaft"]:
        return
    y = w - 0.03
    big, small, front = 0.105, 0.036, V((s["sprocket"][0], y, s["sprocket"][1]))
    back = r + V((0, y, 0))
    links = [rod("sprocket", back - V((0, 0.003, 0)), back + V((0, 0.003, 0)), big, "dark_metal", 44),
             rod("pinion", front - V((0, 0.005, 0)), front + V((0, 0.005, 0)), small, "dark_metal", 24)]
    # The path of the chain: over both sprockets and straight between them.
    along = (front - back).normalized()
    path = []
    normal = V((-along.z, 0, along.x))
    for centre, radius, turn in ((back, big, 1), (front, small, -1)):
        for i in range(13):
            a = math.pi * i / 12
            path.append(centre + (normal * math.cos(a) - along * math.sin(a) * turn) * (radius + 0.004) * (1 if turn == 1 else -1))
    loop, total = path + [path[0]], 0
    for a, b in zip(loop, loop[1:]):
        steps = max(1, round((b - a).length / 0.03))
        for i in range(steps):
            p, q = a.lerp(b, i / steps), a.lerp(b, (i + 0.8) / steps)
            links.append(rod("link", p, q, 0.0085 if total % 2 else 0.0065, "steel", 6))
            total += 1
    join("chain", *links)


def inline_engine(s):
    """Two or four cylinders side by side, leaning forwards."""
    x, z, w = *s["engine"], s["engine_half"]
    bits = [loft("case", [(x - 0.21, z + 0.02, w * 0.75, 0.07), (x - 0.15, z, w * 0.95, 0.115), (x + 0.06, z - 0.015, w, 0.12),
                          (x + 0.16, z - 0.01, w * 0.95, 0.09), (x + 0.19, z - 0.01, w * 0.8, 0.06)], "engine", power=4),
            box("sump", (x + 0.02, 0, z - 0.14), (0.22, w * 1.2, 0.06), "dark_metal", bevel=0.02)]
    lean = math.radians(s["lean"])
    up = V((math.sin(lean), 0, math.cos(lean)))
    base = V((x + 0.09, 0, z + 0.08))
    width = 2 * w * 0.95
    bits += [box("block", base + up * 0.07, (0.15, width, 0.14), "engine", tilt=s["lean"], bevel=0.012),
             box("head", base + up * 0.175, (0.17, width * 1.03, 0.08), "dark_metal", tilt=s["lean"], bevel=0.015),
             box("cover", base + up * 0.235, (0.15, width, 0.045), "black", tilt=s["lean"], bevel=0.02)]
    for i in range(5):
        bits.append(box("fin", base + up * (0.025 + 0.024 * i), (0.158, width + 0.012, 0.006), "engine", tilt=s["lean"], bevel=0.002))
    bits += [rod("clutch", (x - 0.06, -w, z + 0.01), (x - 0.06, -w - 0.045, z + 0.01), 0.088, "dark_metal", 40),
             rod("clutch_cap", (x - 0.06, -w - 0.04, z + 0.01), (x - 0.06, -w - 0.055, z + 0.01), 0.05, "engine", 32),
             rod("alternator", (x + 0.09, w, z - 0.01), (x + 0.09, w + 0.04, z - 0.01), 0.07, "dark_metal", 40),
             rod("crank", (x + 0.1, -w, z - 0.015), (x + 0.1, -w - 0.03, z - 0.015), 0.05, "dark_metal", 32)]
    join("engine", *bits)
    f = V((x + 0.17, s["filter_y"], z - 0.055))
    ahead = V((0.93, 0, -0.36))
    join("oil_filter", rod("can", f, f + ahead * 0.085, 0.034, "cream", 32), rod("end", f + ahead * 0.08, f + ahead * 0.095, 0.022, "black", 12))

    # Header pipes run down in front of the engine and join under it.
    n, port = s["cylinders"], base + up * 0.165 + V((0.085, 0, 0))
    pipes = []
    for i in range(n):
        y = (i - (n - 1) / 2) * width / n * 0.92
        pipes.append(tube("header", [port + V((-0.01, y, 0)), port + V((0.075, y, -0.05)), V((x + 0.285, y * 0.95, z - 0.02)),
                                     V((x + 0.23, y * 0.75, z - 0.17)), V((x + 0.05, y * 0.45 - 0.03, z - 0.2))], 0.019, "steel"))
    join("headers", *pipes)
    # Radiator between the front wheel and the pipes.
    join("radiator", box("core", (x + 0.335, 0, z + 0.19), (0.035, 0.32, 0.24), "black", tilt=-14, bevel=0.01),
         *[box("rib", (x + 0.352 + 0.0 * i, 0, z + 0.1 + 0.03 * i), (0.012, 0.29, 0.004), "dark_metal", tilt=-14, bevel=0.001) for i in range(7)])


def muffler(points, radius, tip):
    """The silencer, on the right."""
    bits = [tube("link_pipe", points, 0.024, "steel")]
    a, b = V(points[-1]), V(tip)
    bits += [rod("can", a, b, radius, "dark_metal", 32), rod("ring", b, b + (b - a).normalized() * 0.012, radius * 0.92, "steel", 32),
             rod("outlet", b, b + (b - a).normalized() * 0.018, radius * 0.5, "black", 24)]
    join("exhaust", *bits)


def trellis(s):
    """A frame of straight tubes."""
    x, z = s["engine"]
    top = V(s["head"])
    bits = []
    for k in (1, -1):
        a, b = top + V((0, 0.045 * k, 0.03)), top + V((0.02, 0.045 * k, -0.11))
        c, d = V((x + 0.05, 0.155 * k, z + 0.36)), V((x + 0.06, 0.16 * k, z + 0.22))
        e, f = V((x - 0.17, 0.14 * k, z + 0.27)), V((x - 0.2, 0.135 * k, z + 0.03))
        tail = V((s["tail_end"][0], 0.06 * k, s["tail_end"][1] - 0.07))
        for p, q in ((a, c), (b, d), (a, d), (b, c), (c, e), (d, e), (d, f), (e, f), (c, d), (e, tail)):
            bits.append(rod("tube", p, q, 0.0125, "dark_metal", 12))
        bits.append(rod("peg", (x - 0.23, 0.14 * k, z - 0.02), (x - 0.23, 0.25 * k, z - 0.02), 0.011, "rubber"))
    join("frame", *bits)


def twin_spar(s):
    """Two wide beams from the steering head to the swingarm."""
    x, z = s["engine"]
    top = V(s["head"])
    bits = []
    for k in (1, -1):
        a, b, c = top + V((0, 0.05 * k, -0.03)), V((x + 0.02, 0.17 * k, z + 0.27)), V((x - 0.2, 0.15 * k, z + 0.02))
        for i, (p, q) in enumerate(((a, b), (b, c))):
            bits += [rod("spar", p + V((0, 0, o)), q + V((0, 0, o)), 0.02, "dark_metal", 12) for o in (-0.03, 0, 0.03)]
        bits.append(rod("rail", b + V((-0.12, -0.05 * k, 0)), (s["tail_end"][0], 0.06 * k, s["tail_end"][1] - 0.07), 0.013, "dark_metal", 12))
        bits.append(rod("peg", (x - 0.25, 0.14 * k, z + 0.02), (x - 0.25, 0.25 * k, z + 0.02), 0.011, "rubber"))
    join("frame", *bits)


def guards(s):
    front = [kit.mudguard("m", s["front"], s["front_radius"] + 0.022, *s.get("guard_arc", (52, 158)), 0.068, s["guard"])]
    for k in (1, -1):
        front.append(rod("stay", s["front"] + V((-0.03, 0.09 * k, 0.12)), s["front"] + V((-0.08, 0.062 * k, s["front_radius"])), 0.01, s["guard"], 10))
    join("mudguard_front", *front)
    rear = [kit.mudguard("m", s["rear"], s["rear_radius"] + 0.02, 40, 112, s["rear_half"] * 0.95, "black")]
    x, z = s["tail_end"]
    rear += [rod("holder", (x + 0.06, 0, z - 0.05), (x - 0.13, 0, z - 0.27), 0.016, "black", 12),
             box("plate", (x - 0.15, 0, z - 0.31), (0.008, 0.18, 0.13), "cream", tilt=-18, bevel=0.003)]
    rear += both(lambda k: [box("indicator", (x - 0.06, 0.12 * k, z - 0.18), (0.05, 0.03, 0.022), "gold", bevel=0.008),
                            rod("arm", (x - 0.06, 0, z - 0.18), (x - 0.06, 0.12 * k, z - 0.18), 0.006, "black", 8)])
    join("mudguard_rear", *rear)


def lens(name, at, size, tilt, yaw=0.0, roll=0.0):
    """One lamp: a dark case with a bright front."""
    parts = [box("case", V((0, 0, 0)), (0.05, size[0] * 1.16, size[1] * 1.3), "black", bevel=0.012),
             box("lamp", V((0.02, 0, 0)), (0.022, size[0], size[1]), "lamp", bevel=0.008)]
    kit.select(*parts)
    bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.location = at
    obj.rotation_euler = (math.radians(roll), math.radians(tilt), math.radians(yaw))
    obj.name = name
    return obj


# --- the bodies ------------------------------------------------------------

def tank(dx=0.0, dz=0.0):
    join("tank", *patch("tank", [
        [(0.36, 0, 0.93), (0.26, 0, 1.01), (0.08, 0, 1.025), (-0.08, 0, 0.94), (-0.2, 0, 0.84)],
        [(0.37, 0.065, 0.92), (0.26, 0.105, 0.995), (0.08, 0.115, 1.005), (-0.08, 0.085, 0.925), (-0.2, 0.055, 0.83)],
        [(0.38, 0.09, 0.87), (0.27, 0.165, 0.915), (0.09, 0.165, 0.92), (-0.07, 0.115, 0.865), (-0.2, 0.08, 0.79)],
        [(0.36, 0.09, 0.78), (0.25, 0.145, 0.79), (0.08, 0.145, 0.80), (-0.07, 0.11, 0.775), (-0.2, 0.085, 0.74)]], "paint", shift=(dx, dz)),
         rod("cap", (0.17 + dx, 0, 1.01 + dz), (0.17 + dx, 0, 1.032 + dz), 0.034, "steel", 28))


def seat_and_tail(dz=0.0, kick=0.0):
    """Rider seat, a small pillion seat and a pointed tail. `kick` lifts the end."""
    join("seat", *patch("rider", [
        [(-0.13, 0, 0.86), (-0.25, 0, 0.82), (-0.38, 0, 0.822), (-0.475, 0, 0.885)],
        [(-0.13, 0.055, 0.855), (-0.25, 0.105, 0.813), (-0.38, 0.125, 0.815), (-0.475, 0.115, 0.878)],
        [(-0.13, 0.075, 0.80), (-0.25, 0.135, 0.762), (-0.38, 0.148, 0.77), (-0.475, 0.125, 0.83)]], "seat", shift=(0, dz)),
         *patch("pillion", [
             [(-0.465, 0, 0.9 + kick * 0.3), (-0.56, 0, 0.93 + kick * 0.6), (-0.69, 0, 0.95 + kick)],
             [(-0.465, 0.085, 0.893 + kick * 0.3), (-0.56, 0.085, 0.923 + kick * 0.6), (-0.69, 0.045, 0.943 + kick)],
             [(-0.465, 0.105, 0.86 + kick * 0.3), (-0.56, 0.1, 0.89 + kick * 0.6), (-0.69, 0.052, 0.92 + kick)]], "seat", shift=(0, dz)))
    end = V((-0.8, 0, 0.945 + kick + dz))
    join("tail", *patch("side", [
        [(-0.17, 0.09, 0.79), (-0.38, 0.15, 0.775), (-0.58, 0.108, 0.885 + kick * 0.6), (-0.7, 0.055, 0.935 + kick), (-0.8, 0.04, 0.955 + kick)],
        [(-0.17, 0.115, 0.745), (-0.38, 0.162, 0.735), (-0.58, 0.122, 0.84 + kick * 0.6), (-0.7, 0.065, 0.905 + kick), (-0.805, 0.042, 0.935 + kick)],
        [(-0.2, 0.1, 0.66), (-0.36, 0.13, 0.665), (-0.56, 0.085, 0.785 + kick * 0.6), (-0.7, 0.03, 0.88 + kick), (-0.79, 0.02, 0.92 + kick)]], "paint", shift=(0, dz)),
         *patch("top", [[(-0.69, 0, 0.953 + kick), (-0.75, 0, 0.965 + kick), (-0.8, 0, 0.96 + kick)],
                        [(-0.69, 0.055, 0.935 + kick), (-0.75, 0.048, 0.95 + kick), (-0.8, 0.04, 0.95 + kick)]], "paint", shift=(0, dz)),
         *patch("under", [[(-0.36, 0.13, 0.665), (-0.56, 0.085, 0.785 + kick * 0.6), (-0.79, 0.02, 0.92 + kick)],
                          [(-0.36, 0, 0.665), (-0.56, 0, 0.775 + kick * 0.6), (-0.79, 0, 0.92 + kick)]], "black", shift=(0, dz)),
         box("tail_lamp", end, (0.02, 0.075, 0.02), "tail_lamp", bevel=0.006))


def naked_body(s):
    """Bare engine, sharp tank and radiator shrouds, a small lamp mask and a short high tail."""
    small = s["cylinders"] == 2
    tank(-0.01 if small else 0.0, -0.01 if small else 0.0)
    f = -0.035 if small else 0.0
    join("shrouds", *patch("shroud", [
        [(0.52 + f, 0.165, 0.885), (0.4 + f, 0.19, 0.915), (0.24, 0.185, 0.905), (0.08, 0.165, 0.87)],
        [(0.545 + f, 0.18, 0.825), (0.4 + f, 0.215, 0.825), (0.24, 0.205, 0.82), (0.09, 0.165, 0.80)],
        [(0.46 + f, 0.16, 0.70), (0.37 + f, 0.185, 0.715), (0.26, 0.18, 0.735), (0.13, 0.15, 0.765)]], "paint"),
         *patch("inlay", [[(0.45 + f, 0.158, 0.70), (0.36 + f, 0.18, 0.71), (0.24, 0.172, 0.735)],
                          [(0.4 + f, 0.15, 0.60), (0.34 + f, 0.165, 0.615), (0.25, 0.155, 0.67)]], "black"))
    seat_and_tail(kick=-0.02 if small else 0.02)
    m = s["mask"]
    join("mask", *patch("mask", [
        [(-0.12, 0, 0.13), (-0.02, 0, 0.095), (0.055, 0, 0.05)],
        [(-0.13, 0.095, 0.1), (-0.03, 0.09, 0.075), (0.05, 0.055, 0.042)],
        [(-0.12, 0.13, 0.025), (-0.01, 0.118, 0.01), (0.06, 0.07, 0.0)],
        [(-0.07, 0.08, -0.07), (0.0, 0.07, -0.07), (0.05, 0.04, -0.06)],
        [(-0.06, 0, -0.085), (0.0, 0, -0.085), (0.045, 0, -0.07)]], "paint", shift=m),
         *patch("face", [[(0.045, 0, 0.045), (0.045, 0.05, 0.038)], [(0.05, 0, 0.0), (0.05, 0.064, 0.0)], [(0.038, 0, -0.066), (0.038, 0.036, -0.058)]], "black", shift=m),
         *patch("visor", [[(-0.14, 0, 0.235), (-0.07, 0, 0.17), (0.01, 0, 0.09)], [(-0.15, 0.085, 0.2), (-0.08, 0.09, 0.145), (0.0, 0.08, 0.07)]], "glass", 0.006, shift=m))
    at = V((m[0], 0, m[1]))
    lamps = both(lambda k: [lens("lamp", at + V((0.052, 0.052 * k, 0.018)), (0.07, 0.024), -10, 22 * k, 20 * k)])
    if small:
        lamps.append(lens("low", at + V((0.05, 0, -0.035)), (0.05, 0.03), 6))
    join("headlight", *lamps)
    kx, kz = s["engine"]
    join("belly", *patch("belly", [[(kx + 0.25, 0.1, kz - 0.09), (kx + 0.08, 0.15, kz - 0.13), (kx - 0.17, 0.12, kz - 0.11)],
                                   [(kx + 0.22, 0.09, kz - 0.17), (kx + 0.06, 0.125, kz - 0.21), (kx - 0.14, 0.1, kz - 0.19)],
                                   [(kx + 0.18, 0.04, kz - 0.215), (kx + 0.05, 0.05, kz - 0.24), (kx - 0.12, 0.05, kz - 0.225)]], "paint"))


def sport_body(s):
    """Full fairing with a pointed nose and screen, tank and a sharp tail."""
    sharp = s["sharp"]
    tank(-0.04, -0.045)
    seat_and_tail(-0.02, 0.045 if sharp else 0.02)
    n = (-0.01, -0.012) if sharp else (0, 0)
    w = 0.93 if sharp else 1.0
    join("nose", *patch("nose", [
        [(0.5, 0, 0.985), (0.62, 0, 0.94), (0.765, 0, 0.85)],
        [(0.45, 0.13 * w, 0.965), (0.6, 0.105 * w, 0.925), (0.76, 0.035, 0.845)],
        [(0.41, 0.215 * w, 0.90), (0.58, 0.165 * w, 0.872), (0.77, 0.04, 0.82)],
        [(0.42, 0.205 * w, 0.82), (0.57, 0.15 * w, 0.80), (0.745, 0.035, 0.79)],
        [(0.45, 0.1, 0.765), (0.57, 0.07, 0.765), (0.735, 0.0, 0.778)]], "paint", shift=n))
    join("screen", *patch("screen", [
        [(0.3, 0, 1.105), (0.41, 0, 1.055), (0.53, 0, 0.972)],
        [(0.31, 0.06, 1.095), (0.41, 0.068, 1.043), (0.52, 0.065, 0.967)],
        [(0.35, 0.112, 1.03), (0.42, 0.125, 0.995), (0.49, 0.125, 0.955)]], "glass", 0.006, soft=True, shift=n))
    side = [
        [(0.58, 0.163 * w, 0.862), (0.42, 0.215 * w, 0.895), (0.26, 0.212, 0.85), (0.1, 0.18, 0.79)],
        [(0.565, 0.15 * w, 0.775), (0.42, 0.232 * w, 0.775), (0.24, 0.242, 0.72), (0.05, 0.2, 0.675)],
        [(0.455, 0.145, 0.60), (0.35, 0.215, 0.58), (0.19, 0.237, 0.55), (0.03, 0.212, 0.545)],
        [(0.36, 0.12, 0.42), (0.27, 0.185, 0.38), (0.14, 0.208, 0.35), (-0.03 if not sharp else 0.02, 0.19, 0.37)],
        [(0.31, 0.04, 0.29), (0.22, 0.085, 0.24), (0.05, 0.095, 0.21), (-0.16, 0.085, 0.24)]]
    join("fairing", *patch("side", side, "paint"),
         *patch("vent", [[(0.42, 0.232, 0.70), (0.3, 0.247, 0.675), (0.13, 0.235, 0.645)], [(0.37, 0.226, 0.63), (0.28, 0.24, 0.61), (0.13, 0.232, 0.60)]], "black", 0.012),
         *patch("inner", [[(0.42, 0.2, 0.895), (0.26, 0.2, 0.85), (0.1, 0.17, 0.79)], [(0.4, 0.1, 0.86), (0.26, 0.12, 0.8), (0.1, 0.13, 0.74)]], "black"),
         *(both(lambda k: [box("wing", (0.5, 0.245 * k, 0.8), (0.11, 0.085, 0.008), "black", tilt=8, bevel=0.003),
                           box("tip", (0.49, 0.287 * k, 0.785), (0.09, 0.006, 0.04), "black", tilt=8, bevel=0.002)]) if sharp else []))
    high = 0.022 if sharp else 0.03
    join("headlight", *both(lambda k: [lens("lamp", V((0.655 + n[0], 0.108 * w * k, 0.838 + n[1])), (0.125, high), -12, 38 * k, 12 * k)]))


def adventure_body(s):
    """High bars, a beak over a big front wheel, a tall screen, flat cylinders and a long seat."""
    tank(0.03, 0.065)
    join("shrouds", *patch("shroud", [
        [(0.5, 0.15, 1.0), (0.38, 0.195, 1.02), (0.2, 0.2, 1.0), (0.03, 0.165, 0.95)],
        [(0.545, 0.165, 0.94), (0.38, 0.24, 0.915), (0.2, 0.235, 0.9), (0.03, 0.175, 0.87)],
        [(0.45, 0.15, 0.78), (0.36, 0.205, 0.775), (0.22, 0.205, 0.78), (0.08, 0.155, 0.80)]], "paint"),
         *patch("grille", [[(0.44, 0.148, 0.78), (0.35, 0.2, 0.775), (0.22, 0.2, 0.78)], [(0.4, 0.135, 0.65), (0.33, 0.175, 0.645), (0.24, 0.175, 0.67)]], "black"))
    join("beak", *patch("beak", [
        [(0.46, 0, 0.965), (0.62, 0, 0.935), (0.78, 0, 0.885), (0.91, 0, 0.83)],
        [(0.46, 0.1, 0.95), (0.62, 0.085, 0.92), (0.78, 0.055, 0.875), (0.91, 0.02, 0.825)],
        [(0.47, 0.125, 0.89), (0.62, 0.105, 0.872), (0.78, 0.065, 0.845), (0.9, 0.022, 0.812)],
        [(0.47, 0, 0.86), (0.62, 0, 0.85), (0.78, 0, 0.835), (0.9, 0, 0.81)]], "paint"))
    join("cowl", *patch("cowl", [
        [(0.42, 0, 1.12), (0.52, 0, 1.09), (0.59, 0, 1.055)],
        [(0.42, 0.115, 1.09), (0.52, 0.11, 1.065), (0.585, 0.09, 1.045)],
        [(0.43, 0.145, 0.99), (0.53, 0.135, 0.985), (0.6, 0.105, 0.985)],
        [(0.45, 0.08, 0.94), (0.53, 0.08, 0.94), (0.6, 0.06, 0.945)]], "black"))
    join("screen", *patch("screen", [
        [(0.37, 0, 1.42), (0.45, 0, 1.27), (0.55, 0, 1.09)],
        [(0.365, 0.085, 1.405), (0.44, 0.1, 1.26), (0.54, 0.09, 1.085)],
        [(0.35, 0.135, 1.34), (0.41, 0.16, 1.23), (0.49, 0.135, 1.08)]], "glass", 0.006, soft=True))
    join("headlight", lens("main", V((0.6, 0, 1.0)), (0.095, 0.055), -8),
         *both(lambda k: [lens("side", V((0.588, 0.09 * k, 1.005)), (0.05, 0.026), -8, 20 * k)]))
    x, z = s["tail_end"]
    join("seat", *patch("rider", [
        [(-0.09, 0, 0.92), (-0.22, 0, 0.875), (-0.36, 0, 0.875), (-0.45, 0, 0.93)],
        [(-0.09, 0.06, 0.915), (-0.22, 0.125, 0.868), (-0.36, 0.155, 0.868), (-0.45, 0.145, 0.923)],
        [(-0.09, 0.085, 0.86), (-0.22, 0.155, 0.81), (-0.36, 0.178, 0.815), (-0.45, 0.165, 0.87)]], "seat"),
         *patch("pillion", [
             [(-0.44, 0, 0.94), (-0.56, 0, 0.955), (-0.75, 0, 0.965)],
             [(-0.44, 0.13, 0.932), (-0.56, 0.135, 0.948), (-0.75, 0.095, 0.958)],
             [(-0.44, 0.15, 0.885), (-0.56, 0.15, 0.90), (-0.75, 0.105, 0.925)]], "seat"))
    join("tail", *patch("side", [
        [(-0.12, 0.1, 0.85), (-0.36, 0.175, 0.82), (-0.58, 0.152, 0.895), (x, 0.09, z + 0.015)],
        [(-0.12, 0.125, 0.80), (-0.36, 0.182, 0.775), (-0.58, 0.155, 0.85), (x, 0.09, z - 0.02)],
        [(-0.16, 0.11, 0.70), (-0.36, 0.15, 0.70), (-0.58, 0.115, 0.80), (x + 0.01, 0.06, z - 0.05)]], "paint"),
         *patch("under", [[(-0.36, 0.15, 0.70), (-0.58, 0.115, 0.80), (x + 0.01, 0.06, z - 0.05)], [(-0.36, 0, 0.70), (-0.58, 0, 0.80), (x + 0.01, 0, z - 0.05)]], "black"),
         box("tail_lamp", (x - 0.005, 0, z - 0.02), (0.02, 0.12, 0.03), "tail_lamp", bevel=0.006),
         *both(lambda k: [tube("rack", [(-0.56, 0.155 * k, 0.9), (-0.66, 0.165 * k, 0.985), (x, 0.13 * k, z + 0.06), (x - 0.07, 0.06 * k, z + 0.055)], 0.01, "dark_metal")]),
         box("deck", (x + 0.02, 0, z + 0.05), (0.17, 0.22, 0.014), "black", bevel=0.005))
    join("hand_guards", *patch("guard", [
        [(0.32, 0.435, 1.185), (0.395, 0.385, 1.19), (0.43, 0.29, 1.175)],
        [(0.335, 0.44, 1.15), (0.415, 0.39, 1.15), (0.445, 0.28, 1.145)],
        [(0.325, 0.43, 1.115), (0.4, 0.38, 1.105), (0.435, 0.3, 1.12)]], "black", 0.007))


def boxer_engine(s):
    """Two flat cylinders, one out to each side."""
    x, z = s["engine"]
    bits = [loft("case", [(x - 0.24, z + 0.03, 0.09, 0.09), (x - 0.18, z + 0.03, 0.12, 0.14), (x + 0.1, z + 0.02, 0.13, 0.15), (x + 0.2, z, 0.12, 0.13), (x + 0.23, z, 0.09, 0.1)], "engine", power=3.6),
            rod("front_cover", (x + 0.2, 0, z), (x + 0.25, 0, z), 0.085, "dark_metal", 36)]
    pipes = []
    for k in (1, -1):
        cx = x + 0.07 + 0.02 * k
        for i in range(6):
            bits.append(box("fin", (cx, (0.145 + 0.02 * i) * k, z + 0.03), (0.17, 0.007, 0.15), "engine", bevel=0.003))
        bits += [box("barrel", (cx, 0.19 * k, z + 0.03), (0.14, 0.13, 0.125), "engine", bevel=0.02),
                 box("head", (cx, 0.285 * k, z + 0.03), (0.185, 0.075, 0.165), "dark_metal", bevel=0.025),
                 box("cover", (cx, 0.335 * k, z + 0.03), (0.165, 0.045, 0.14), "gold", bevel=0.02)]
        pipes.append(tube("header", [(cx + 0.07, 0.27 * k, z - 0.03), (cx + 0.14, 0.26 * k, z - 0.1), (cx + 0.06, 0.18 * k, z - 0.19), (x - 0.12, 0.06 * k - 0.04, z - 0.2)], 0.021, "steel"))
        bits.append(rod("peg", (x - 0.26, 0.13 * k, z - 0.04), (x - 0.26, 0.26 * k, z - 0.04), 0.012, "rubber"))
    join("engine", *bits)
    join("headers", *pipes)
    f = V((x + 0.12, -0.075, z - 0.115))
    join("oil_filter", rod("can", f, f + V((0.05, -0.03, -0.065)), 0.036, "cream", 32), rod("end", f + V((0.047, -0.028, -0.062)), f + V((0.053, -0.032, -0.072)), 0.022, "black", 12))
    join("skid_plate", *patch("plate", [[(x + 0.27, 0.0, z - 0.02), (x + 0.26, 0.09, z - 0.03)], [(x + 0.2, 0.0, z - 0.19), (x + 0.2, 0.11, z - 0.18)], [(x - 0.1, 0.0, z - 0.235), (x - 0.1, 0.11, z - 0.225)]], "steel", 0.006))


def street_body(s):
    """The two middleweight naked bikes: bare engine, no belly pan, and a face of their own."""
    hornet = s["face"] == "sharp"
    if hornet:  # a flat wing that runs from beside the fork to a point at the seat
        join("tank", *patch("tank", [
            [(0.35, 0, 0.93), (0.24, 0, 1.0), (0.08, 0, 1.0), (-0.07, 0, 0.92), (-0.18, 0, 0.83)],
            [(0.36, 0.07, 0.92), (0.24, 0.12, 0.985), (0.08, 0.12, 0.98), (-0.07, 0.085, 0.905), (-0.18, 0.055, 0.82)],
            [(0.43, 0.12, 0.88), (0.26, 0.19, 0.905), (0.08, 0.17, 0.885), (-0.08, 0.11, 0.84), (-0.19, 0.08, 0.785)],
            [(0.36, 0.1, 0.8), (0.24, 0.15, 0.8), (0.08, 0.14, 0.79), (-0.07, 0.105, 0.765), (-0.19, 0.08, 0.735)]], "paint"),
             rod("cap", (0.16, 0, 0.995), (0.16, 0, 1.015), 0.034, "steel", 28))
        join("shrouds", *patch("wing", [
            [(0.54, 0.15, 0.9), (0.38, 0.2, 0.9), (0.2, 0.195, 0.875), (0.02, 0.15, 0.82)],
            [(0.52, 0.165, 0.85), (0.38, 0.215, 0.845), (0.2, 0.2, 0.83), (0.02, 0.15, 0.8)],
            [(0.42, 0.15, 0.745), (0.34, 0.185, 0.76), (0.2, 0.175, 0.785), (0.03, 0.14, 0.785)]], "paint"),
             *patch("inlay", [[(0.42, 0.148, 0.745), (0.34, 0.183, 0.76), (0.24, 0.17, 0.775)],
                              [(0.36, 0.14, 0.62), (0.31, 0.16, 0.64), (0.24, 0.15, 0.7)]], "black"))
        seat_and_tail(kick=0.0)
    else:  # a tall round tank between two deep air scoops
        join("tank", *patch("tank", [
            [(0.33, 0, 0.94), (0.22, 0, 1.035), (0.06, 0, 1.035), (-0.08, 0, 0.94), (-0.19, 0, 0.84)],
            [(0.33, 0.07, 0.93), (0.22, 0.115, 1.01), (0.06, 0.125, 1.005), (-0.08, 0.09, 0.92), (-0.19, 0.06, 0.825)],
            [(0.33, 0.09, 0.86), (0.22, 0.17, 0.9), (0.06, 0.17, 0.895), (-0.08, 0.115, 0.845), (-0.19, 0.08, 0.785)],
            [(0.32, 0.09, 0.77), (0.22, 0.135, 0.775), (0.06, 0.14, 0.78), (-0.08, 0.11, 0.765), (-0.19, 0.085, 0.735)]], "paint", soft=True),
             rod("cap", (0.14, 0, 1.03), (0.14, 0, 1.05), 0.034, "steel", 28))
        join("shrouds", *patch("scoop", [
            [(0.44, 0.15, 0.94), (0.33, 0.18, 0.955), (0.17, 0.17, 0.915), (0.03, 0.145, 0.86)],
            [(0.49, 0.175, 0.865), (0.35, 0.21, 0.86), (0.17, 0.19, 0.84), (0.02, 0.15, 0.815)],
            [(0.45, 0.165, 0.8), (0.34, 0.195, 0.79), (0.18, 0.175, 0.79), (0.04, 0.145, 0.785)]], "paint"),
             *patch("inlay", [[(0.44, 0.16, 0.8), (0.34, 0.19, 0.79), (0.22, 0.17, 0.79)], [(0.38, 0.14, 0.67), (0.32, 0.16, 0.68), (0.24, 0.15, 0.73)]], "black"),
             *patch("intake", [[(0.445, 0.14, 0.93), (0.43, 0.07, 0.92)], [(0.475, 0.165, 0.86), (0.45, 0.08, 0.86)],
                               [(0.43, 0.145, 0.75), (0.42, 0.07, 0.76)]], "black"))
        seat_and_tail(kick=-0.03)
    m = s["mask"]
    at = V((m[0], 0, m[1]))
    if hornet:  # wide and low, two slanted lamps under a pointed brow
        join("mask", *patch("mask", [
            [(-0.13, 0, 0.12), (-0.02, 0, 0.09), (0.085, 0, 0.03)],
            [(-0.14, 0.1, 0.1), (-0.04, 0.1, 0.075), (0.06, 0.06, 0.028)],
            [(-0.13, 0.145, 0.045), (-0.03, 0.13, 0.03), (0.055, 0.072, 0.008)]], "paint", shift=m),
             *patch("chin", [[(-0.12, 0.13, 0.03), (-0.02, 0.115, 0.015), (0.05, 0.06, 0.0)],
                             [(-0.08, 0.07, -0.09), (-0.01, 0.055, -0.085), (0.03, 0.03, -0.07)],
                             [(-0.08, 0, -0.1), (-0.01, 0, -0.095), (0.03, 0, -0.08)]], "black", shift=m),
             *patch("face", [[(0.05, 0, 0.02), (0.045, 0.06, 0.012)], [(0.03, 0, -0.078), (0.03, 0.03, -0.07)]], "black", shift=m))
        join("headlight", *both(lambda k: [lens("lamp", at + V((0.035, 0.066 * k, -0.008)), (0.085, 0.02), -4, 30 * k, 26 * k)]),
             lens("low", at + V((0.03, 0, -0.045)), (0.045, 0.02), 4))
    else:  # tall and narrow, one round lamp with a short light bar on each side
        join("mask", *patch("mask", [
            [(-0.085, 0, 0.15), (-0.03, 0, 0.125), (0.03, 0, 0.08)],
            [(-0.09, 0.07, 0.125), (-0.03, 0.065, 0.105), (0.025, 0.05, 0.07)],
            [(-0.075, 0.1, 0.03), (-0.02, 0.09, 0.015), (0.04, 0.065, 0.0)],
            [(-0.03, 0.065, -0.07), (0.0, 0.06, -0.078), (0.03, 0.045, -0.08)],
            [(-0.02, 0, -0.09), (0.005, 0, -0.095), (0.025, 0, -0.095)]], "paint", shift=m),
             *patch("face", [[(0.03, 0, 0.075), (0.026, 0.048, 0.065)], [(0.044, 0, 0.0), (0.042, 0.063, 0.0)], [(0.028, 0, -0.09), (0.032, 0.042, -0.076)]], "black", shift=m))
        ring = at + V((0.04, 0, -0.03))
        join("headlight", rod("case", ring - V((0.03, 0, 0)), ring + V((0.012, 0, 0)), 0.046, "black", 36),
             rod("lamp", ring, ring + V((0.018, 0, 0)), 0.036, "lamp", 36),
             *both(lambda k: [lens("bar", at + V((0.032, 0.046 * k, 0.045)), (0.014, 0.05), -10, 14 * k, 18 * k)]))


def rally_body(s):
    """Long travel, wire wheels and a flat seat. `tower`: a tall upright face; otherwise a beak and a low lamp."""
    tower = s["face"] == "tower"
    slim = 0.88 if tower else 1.06
    join("tank", *patch("tank", [
        [(0.38, 0, 1.03), (0.27, 0, 1.1), (0.12, 0, 1.095), (-0.02, 0, 1.0), (-0.12, 0, 0.945)],
        [(0.38, 0.07 * slim, 1.02), (0.27, 0.11 * slim, 1.08), (0.12, 0.12 * slim, 1.07), (-0.02, 0.095, 0.985), (-0.12, 0.07, 0.935)],
        [(0.4, 0.12 * slim, 0.95), (0.28, 0.185 * slim, 0.965), (0.12, 0.18 * slim, 0.95), (-0.02, 0.12, 0.91), (-0.12, 0.085, 0.885)],
        [(0.36, 0.11 * slim, 0.83), (0.27, 0.155 * slim, 0.82), (0.12, 0.15 * slim, 0.82), (-0.02, 0.115, 0.82), (-0.12, 0.09, 0.815)]], "paint"),
         rod("cap", (0.2, 0, 1.092), (0.2, 0, 1.115), 0.034, "steel", 28))
    join("shrouds", *patch("shroud", [
        [(0.47, 0.13, 1.0), (0.38, 0.18 * slim, 1.01), (0.22, 0.2 * slim, 0.975)],
        [(0.5, 0.145, 0.92), (0.39, 0.215 * slim, 0.9), (0.22, 0.215 * slim, 0.885)],
        [(0.42, 0.14, 0.72 if tower else 0.77), (0.35, 0.18 * slim, 0.71 if tower else 0.77), (0.24, 0.18 * slim, 0.78)]], "paint"),
         *patch("grille", [[(0.42, 0.138, 0.76), (0.34, 0.175 * slim, 0.76), (0.25, 0.17 * slim, 0.78)],
                           [(0.4, 0.12, 0.63), (0.34, 0.15 * slim, 0.63), (0.26, 0.15 * slim, 0.67)]], "black"))
    flat = 0.012 if tower else 0.05  # how much lower the rider sits than the passenger
    join("seat", *patch("seat", [
        [(-0.08, 0, 0.97), (-0.22, 0, 0.965 - flat), (-0.38, 0, 0.965 - flat), (-0.48, 0, 0.985), (-0.72, 0, 1.0)],
        [(-0.08, 0.06, 0.963), (-0.22, 0.105, 0.957 - flat), (-0.38, 0.13, 0.957 - flat), (-0.48, 0.125, 0.977), (-0.72, 0.08, 0.992)],
        [(-0.08, 0.08, 0.895), (-0.22, 0.13, 0.885 - flat), (-0.38, 0.15, 0.89 - flat), (-0.48, 0.14, 0.915), (-0.72, 0.09, 0.95)]], "seat"))
    x, z = s["tail_end"]
    join("tail", *patch("side", [
        [(-0.1, 0.095, 0.885), (-0.34, 0.15, 0.87 - flat), (-0.55, 0.14, 0.925), (x, 0.07, z + 0.02)],
        [(-0.1, 0.12, 0.83), (-0.34, 0.165, 0.81 - flat), (-0.55, 0.145, 0.875), (x, 0.07, z - 0.02)],
        [(-0.14, 0.105, 0.73), (-0.34, 0.135, 0.73 - flat), (-0.55, 0.1, 0.825), (x + 0.02, 0.05, z - 0.045)]], "paint"),
         *patch("under", [[(-0.34, 0.135, 0.73 - flat), (-0.55, 0.1, 0.825), (x + 0.02, 0.05, z - 0.045)],
                          [(-0.34, 0, 0.73 - flat), (-0.55, 0, 0.825), (x + 0.02, 0, z - 0.045)]], "black"),
         box("tail_lamp", (x - 0.005, 0, z - 0.01), (0.02, 0.09, 0.025), "tail_lamp", bevel=0.006),
         *both(lambda k: [tube("rack", [(-0.5, 0.15 * k, 0.94), (-0.62, 0.155 * k, 1.01), (x + 0.02, 0.1 * k, z + 0.06), (x - 0.06, 0.05 * k, z + 0.055)], 0.0095, "dark_metal")]))
    if tower:  # a flat clear face as tall as the instruments, four small lamps behind it
        join("cowl", *patch("cowl", [
            [(0.45, 0.115, 1.2), (0.5, 0.1, 1.2), (0.535, 0.07, 1.2)],
            [(0.44, 0.135, 1.08), (0.51, 0.115, 1.075), (0.56, 0.075, 1.07)],
            [(0.44, 0.12, 0.95), (0.52, 0.1, 0.94), (0.575, 0.06, 0.935)],
            [(0.46, 0, 0.92), (0.53, 0, 0.91), (0.58, 0, 0.91)]], "paint"),
             *patch("back", [[(0.515, 0, 1.2), (0.515, 0.07, 1.2)], [(0.54, 0, 1.07), (0.535, 0.075, 1.07)], [(0.56, 0, 0.93), (0.555, 0.06, 0.935)]], "black"))
        join("screen", *patch("screen", [
            [(0.42, 0, 1.44), (0.47, 0, 1.33), (0.525, 0, 1.2), (0.57, 0, 1.07)],
            [(0.415, 0.075, 1.43), (0.465, 0.085, 1.32), (0.52, 0.085, 1.2), (0.562, 0.08, 1.07)],
            [(0.395, 0.115, 1.39), (0.44, 0.13, 1.3), (0.49, 0.125, 1.19), (0.53, 0.105, 1.08)]], "glass", 0.006, soft=True))
        lamps = []
        for y in (0.034, -0.034):
            for h in (1.02, 0.955):
                p = V((0.565 + (1.02 - h) * 0.15, y, h))
                lamps += [rod("case", p, p + V((0.028, 0, 0)), 0.03, "black", 28), rod("lamp", p, p + V((0.034, 0, 0)), 0.022, "lamp", 28)]
        join("headlight", *lamps)
        join("mudguard_high", *patch("guard", [
            [(0.42, 0, 0.83), (0.62, 0, 0.862), (0.82, 0, 0.845), (1.04, 0, 0.765)],
            [(0.42, 0.06, 0.822), (0.62, 0.075, 0.85), (0.82, 0.07, 0.832), (1.03, 0.035, 0.757)],
            [(0.44, 0.075, 0.79), (0.62, 0.09, 0.815), (0.82, 0.08, 0.8), (1.0, 0.045, 0.745)]], "paint"))
    else:
        join("beak", *patch("beak", [
            [(0.46, 0, 0.98), (0.6, 0, 0.945), (0.74, 0, 0.9), (0.85, 0, 0.85)],
            [(0.46, 0.09, 0.965), (0.6, 0.085, 0.93), (0.74, 0.06, 0.888), (0.85, 0.028, 0.845)],
            [(0.46, 0.115, 0.89), (0.6, 0.1, 0.875), (0.74, 0.068, 0.858), (0.84, 0.03, 0.83)],
            [(0.46, 0, 0.86), (0.6, 0, 0.855), (0.74, 0, 0.845), (0.84, 0, 0.828)]], "paint"))
        join("cowl", *patch("cowl", [
            [(0.42, 0, 1.18), (0.5, 0, 1.15), (0.555, 0, 1.11)],
            [(0.42, 0.105, 1.15), (0.5, 0.1, 1.125), (0.55, 0.075, 1.095)],
            [(0.42, 0.15, 1.05), (0.52, 0.13, 1.035), (0.585, 0.085, 1.025)],
            [(0.44, 0.1, 0.95), (0.53, 0.09, 0.945), (0.6, 0.055, 0.95)]], "paint"),
             *patch("face", [[(0.55, 0, 1.1), (0.548, 0.07, 1.09)], [(0.582, 0, 1.03), (0.58, 0.08, 1.025)], [(0.597, 0, 0.955), (0.595, 0.053, 0.952)]], "black"))
        join("screen", *patch("screen", [
            [(0.37, 0, 1.4), (0.43, 0, 1.28), (0.515, 0, 1.14)],
            [(0.365, 0.08, 1.385), (0.425, 0.095, 1.265), (0.505, 0.085, 1.135)],
            [(0.35, 0.125, 1.33), (0.4, 0.145, 1.24), (0.47, 0.125, 1.125)]], "glass", 0.006, soft=True))
        join("headlight", lens("high", V((0.565, 0, 1.065)), (0.085, 0.03), -14), lens("low", V((0.585, 0, 1.005)), (0.075, 0.03), -8),
             *both(lambda k: [lens("side", V((0.55, 0.082 * k, 1.045)), (0.012, 0.075), -14, 22 * k, 10 * k)]))
    h = s["front"].z + s["fork"] * math.cos(math.radians(s["rake"])) + s["bar"][2] + s["bar_rise"]  # the height of the grips
    join("hand_guards", *patch("guard", [
        [(0.27, s["bar_half"] + 0.025, h + 0.03), (0.34, 0.37, h + 0.035), (0.375, 0.27, h + 0.02)],
        [(0.28, s["bar_half"] + 0.03, h), (0.36, 0.375, h), (0.39, 0.265, h - 0.005)],
        [(0.27, s["bar_half"] + 0.02, h - 0.035), (0.345, 0.365, h - 0.045), (0.38, 0.28, h - 0.03)]], "black", 0.007))
    kx, kz = s["engine"]
    join("skid_plate", *patch("plate", [[(kx + 0.3, 0, kz - 0.02), (kx + 0.29, 0.09, kz - 0.03)], [(kx + 0.23, 0, kz - 0.2), (kx + 0.23, 0.11, kz - 0.19)],
                                        [(kx - 0.12, 0, kz - 0.25), (kx - 0.12, 0.11, kz - 0.24)]], "steel", 0.006))


# --- the scooter -----------------------------------------------------------

def scooter(s):
    """A steel-bodied scooter: a shield, a flat floor, and engine and wheel in one swinging unit under the seat."""
    f, r = s["front"], s["rear"]
    # The front wheel hangs on one short arm that swings behind the steering tube.
    up = V((-math.sin(math.radians(s["rake"])), 0, math.cos(math.radians(s["rake"]))))
    k = s["arm_side"]
    foot = f + V((-0.075, 0.1 * k, 0.09))
    neck = V((f.x - 0.13, 0, 0.56))
    join("fork", tube("column", [foot, foot + V((-0.01, 0, 0.12)), neck + V((0.02, 0.05 * k, -0.02)), neck], 0.027, "dark_metal"),
         rod("stem", neck, neck + up * 0.5, 0.024, "dark_metal"),
         rod("arm", foot, f + V((0, 0.1 * k, 0)), 0.03, "steel", 24), rod("pivot", foot - V((0, 0.03, 0)), foot + V((0, 0.03, 0)), 0.036, "steel", 28),
         rod("damper", f + V((0.01, 0.12 * k, 0.03)), f + V((-0.09, 0.12 * k, 0.29)), 0.017, "steel"),
         *[rod("coil", f + V((-0.02 - 0.012 * i, 0.12 * k, 0.1 + 0.031 * i)), f + V((-0.024 - 0.012 * i, 0.12 * k, 0.112 + 0.031 * i)), 0.03, "cream", 24) for i in range(6)])
    arc = lambda radius, y, a0, a1: [(f.x + radius * math.cos(math.radians(a0 + (a1 - a0) * i / 6)), y, f.z + radius * math.sin(math.radians(a0 + (a1 - a0) * i / 6))) for i in range(7)]
    join("mudguard_front", *patch("m", [arc(0.275, 0, 22, 160), arc(0.268, 0.05, 21, 161), arc(0.24, 0.088, 20, 162), arc(0.185, 0.098, 26, 156)], "paint", 0.006, soft=True))

    # Shield: rows from the middle outwards, each from the top down to the floor.
    join("body", *patch("shield", [
        [(0.42, 0, 0.99), (0.475, 0, 0.85), (0.525, 0, 0.7), (0.56, 0, 0.56), (0.55, 0, 0.45)],
        [(0.405, 0.1, 0.985), (0.455, 0.12, 0.85), (0.5, 0.125, 0.7), (0.525, 0.12, 0.55), (0.51, 0.115, 0.42)],
        [(0.37, 0.18, 0.955), (0.405, 0.225, 0.84), (0.435, 0.235, 0.7), (0.445, 0.225, 0.54), (0.43, 0.2, 0.37)],
        [(0.34, 0.205, 0.93), (0.365, 0.26, 0.83), (0.39, 0.27, 0.7), (0.395, 0.255, 0.53), (0.36, 0.215, 0.32)]], "paint", 0.012, soft=True),
         # Floor edge from the shield to the rear body.
         *patch("sill", [[(0.41, 0.2, 0.36), (0.25, 0.205, 0.305), (0.05, 0.2, 0.3), (-0.08, 0.2, 0.33)],
                         [(0.4, 0.21, 0.32), (0.25, 0.215, 0.265), (0.05, 0.21, 0.26), (-0.08, 0.21, 0.29)],
                         [(0.38, 0.12, 0.29), (0.25, 0.12, 0.235), (0.05, 0.12, 0.23), (-0.08, 0.12, 0.26)]], "paint", soft=True),
         # Rear body: a round cheek on each side that runs to a point over the wheel.
         *patch("cheek", [
             [(0.03, 0.085, 0.765), (-0.15, 0.14, 0.775), (-0.4, 0.165, 0.785), (-0.65, 0.13, 0.785), (-0.86, 0.05, 0.76)],
             [(0.0, 0.105, 0.68), (-0.15, 0.185, 0.68), (-0.4, 0.232, 0.69), (-0.66, 0.19, 0.69), (-0.92, 0.075, 0.68)],
             [(-0.02, 0.115, 0.55), (-0.15, 0.205, 0.545), (-0.4, 0.262, 0.55), (-0.68, 0.215, 0.56), (-0.95, 0.085, 0.575)],
             [(-0.02, 0.12, 0.4), (-0.15, 0.205, 0.4), (-0.4, 0.25, 0.42), (-0.68, 0.2, 0.455), (-0.935, 0.08, 0.485)],
             [(0.0, 0.13, 0.3), (-0.15, 0.19, 0.315), (-0.4, 0.225, 0.36), (-0.66, 0.18, 0.42), (-0.9, 0.07, 0.455)]], "paint", soft=True),
         *patch("tail_end", [[(-0.86, 0, 0.765), (-0.86, 0.05, 0.76)], [(-0.925, 0, 0.68), (-0.92, 0.075, 0.68)], [(-0.955, 0, 0.575), (-0.95, 0.085, 0.575)],
                             [(-0.905, 0, 0.455), (-0.9, 0.07, 0.455)]], "paint"),
         *patch("knee", [[(0.035, 0, 0.765), (0.03, 0.085, 0.765)], [(0.01, 0, 0.68), (0.0, 0.105, 0.68)], [(-0.01, 0, 0.55), (-0.02, 0.115, 0.55)], [(-0.01, 0, 0.4), (-0.02, 0.12, 0.4)], [(0.01, 0, 0.3), (0.0, 0.13, 0.3)]], "paint"),
         tube("rail", [(-0.5, 0.17, 0.82), (-0.72, 0.15, 0.845), (-0.87, 0.07, 0.85), (-0.89, 0, 0.85), (-0.87, -0.07, 0.85), (-0.72, -0.15, 0.845), (-0.5, -0.17, 0.82)], 0.0095, "steel"),
         box("tail_lamp", (-0.945, 0, 0.665), (0.03, 0.12, 0.05), "tail_lamp", tilt=14, bevel=0.012))
    join("trim", *patch("tie", [[(0.45, 0, 0.92), (0.505, 0, 0.77), (0.55, 0, 0.6)], [(0.447, 0.018, 0.92), (0.5, 0.028, 0.77), (0.544, 0.018, 0.6)]], "black", 0.02),
         *both(lambda k: [tube("edge", [(0.41, 0.09 * k, 0.99), (0.35, 0.2 * k, 0.94), (0.362, 0.262 * k, 0.83), (0.388, 0.274 * k, 0.7), (0.393, 0.258 * k, 0.53), (0.36, 0.218 * k, 0.33)], 0.0075, "steel"),
                          box("grille", (0.475, 0.175 * k, 0.6), (0.012, 0.05, 0.13), "black", bevel=0.005),
                          box("indicator", (0.425, 0.222 * k, 0.8), (0.025, 0.045, 0.028), "gold", tilt=-15, bevel=0.01),
                          box("indicator", (-0.905, 0.095 * k, 0.665), (0.05, 0.03, 0.028), "gold", bevel=0.01)]))
    join("floor", box("mat", (0.16, 0, 0.3), (0.5, 0.39, 0.02), "rubber", bevel=0.008), box("tunnel", (0.18, 0, 0.33), (0.44, 0.1, 0.07), "plastic", bevel=0.025),
         *patch("glove_box", [[(0.36, 0, 0.93), (0.36, 0.17, 0.91)], [(0.34, 0, 0.75), (0.34, 0.23, 0.75)], [(0.38, 0, 0.45), (0.37, 0.215, 0.45)], [(0.38, 0, 0.32), (0.36, 0.19, 0.32)]], "plastic", 0.014))
    join("seat", *patch("seat", [
        [(0.06, 0, 0.815), (-0.12, 0, 0.83), (-0.32, 0, 0.835), (-0.44, 0, 0.87), (-0.62, 0, 0.88), (-0.78, 0, 0.855)],
        [(0.05, 0.07, 0.81), (-0.12, 0.115, 0.822), (-0.32, 0.135, 0.827), (-0.44, 0.135, 0.862), (-0.62, 0.115, 0.872), (-0.77, 0.055, 0.85)],
        [(0.04, 0.095, 0.77), (-0.12, 0.15, 0.775), (-0.32, 0.168, 0.782), (-0.44, 0.166, 0.79), (-0.62, 0.142, 0.795), (-0.78, 0.07, 0.8)]], "seat", 0.012))

    # Handlebar with the round lamp in it.
    h = V((0.37, 0, 1.06))
    bits = [loft("head", [(0.27, 1.045, 0.05, 0.035), (0.31, 1.05, 0.085, 0.055), (0.4, 1.05, 0.1, 0.07), (0.455, 1.045, 0.085, 0.072), (0.47, 1.045, 0.078, 0.066)], "paint")]
    for k in (1, -1):
        end = V((0.25, 0.36 * k, 1.06))
        inner = V((0.31, 0.225 * k, 1.06))
        bits += [rod("arm", (0.36, 0.05 * k, 1.05), inner, 0.03, "paint", 24), rod("grip", inner, end, 0.018, "rubber"), rod("switch", inner, inner.lerp(end, 0.12), 0.026, "black", 24),
                 tube("lever", [inner + V((0.03, 0, 0)), inner + V((0.045, 0.06 * k, 0)), end + V((0.055, 0, -0.005))], 0.005, "steel"),
                 tube("stem", [(0.33, 0.15 * k, 1.08), (0.34, 0.2 * k, 1.17), (0.33, 0.27 * k, 1.235)], 0.0055, "steel"),
                 rod("mirror", (0.325, 0.29 * k, 1.25), (0.35, 0.29 * k, 1.253), 0.052, "steel", 32), rod("glass", (0.32, 0.29 * k, 1.25), (0.326, 0.29 * k, 1.25), 0.046, "screen", 32)]
    join("handlebar", *bits)
    join("headlight", rod("ring", (0.45, 0, 1.045), (0.487, 0, 1.041), 0.068, "steel", 44), rod("lamp", (0.47, 0, 1.043), (0.496, 0, 1.04), 0.056, "lamp", 44))

    # Engine, belt case and rear wheel swing together.
    join("engine", loft("block", [(-0.12, 0.3, 0.07, 0.06), (-0.18, 0.3, 0.1, 0.09), (-0.34, 0.29, 0.115, 0.105), (-0.46, 0.27, 0.09, 0.08), (-0.5, 0.26, 0.06, 0.05)], "engine", power=4),
         *[box("fin", (-0.12 - 0.02 * i, 0, 0.3), (0.007, 0.2, 0.15), "engine", bevel=0.002) for i in range(4)],
         box("sump", (-0.36, -0.02, 0.18), (0.17, 0.16, 0.05), "dark_metal", bevel=0.018))
    y = 0.135
    join("swingarm", *[rod("case", (r.x + 0.4 - 0.05 * i, y - 0.03, 0.29 - 0.006 * i), (r.x + 0.4 - 0.05 * i, y + 0.03, 0.29 - 0.006 * i), 0.1 - 0.0035 * i, "dark_metal", 36) for i in range(9)],
         rod("cover", (r.x + 0.38, y + 0.02, 0.29), (r.x + 0.38, y + 0.045, 0.29), 0.07, "engine", 36), rod("hub", (r.x, y - 0.02, r.z), (r.x, y + 0.04, r.z), 0.055, "engine", 32),
         box("arm", (r.x + 0.19, -0.125, 0.265), (0.42, 0.022, 0.05), "dark_metal", tilt=6, bevel=0.01),
         *both(lambda k: [rod("damper", (r.x + 0.01, 0.15 * k, r.z + 0.03), (r.x + 0.1, 0.15 * k, 0.6), 0.016, "steel"),
                          *[rod("coil", (r.x + 0.03 + 0.0065 * i, 0.15 * k, 0.35 + 0.026 * i), (r.x + 0.032 + 0.0065 * i, 0.15 * k, 0.361 + 0.026 * i), 0.031, "cream", 20) for i in range(8)]]))
    filt = V((-0.4, -0.11, 0.2))
    join("oil_filter", rod("can", filt, filt + V((0, -0.075, -0.012)), 0.036, "cream", 32), rod("end", filt + V((0, -0.07, -0.011)), filt + V((0, -0.084, -0.0135)), 0.022, "black", 12))
    join("headers", tube("pipe", [(-0.14, -0.03, 0.24), (-0.16, -0.08, 0.17), (-0.3, -0.15, 0.15), (-0.45, -0.18, 0.2)], 0.017, "steel"))
    a, b = V((-0.44, -0.2, 0.225)), V((-0.86, -0.21, 0.33))
    join("exhaust", rod("can", a, b, 0.066, "dark_metal", 36), rod("tip", b, b + (b - a).normalized() * 0.04, 0.026, "steel", 24),
         rod("guard", a.lerp(b, 0.2) + V((0, -0.03, 0.02)), a.lerp(b, 0.85) + V((0, -0.03, 0.02)), 0.045, "steel", 32))
    join("mudguard_rear", kit.mudguard("m", r, s["rear_radius"] + 0.03, 60, 175, 0.07, "black"),
         rod("holder", (-0.88, 0, 0.47), (-0.97, 0, 0.33), 0.014, "black", 12), box("plate", (-0.985, 0, 0.36), (0.008, 0.18, 0.14), "cream", tilt=-14, bevel=0.003))
    join("stand", *both(lambda k: [rod("leg", (-0.3, 0.09 * k, 0.17), (-0.42, 0.13 * k, 0.1), 0.012, "black", 12)]), rod("bar", (-0.42, -0.13, 0.1), (-0.42, 0.13, 0.1), 0.012, "black", 12))
    return h


# --- the ten ---------------------------------------------------------------

SPORT = dict(front_radius=0.3, rear_radius=0.315, rear_half=0.085, rake=24.5, front_disc=0.155, rear_disc=0.12, rear_disc_side=-1, shaft=False,
             swing=0.13, clip_ons=False, fork_colour="dark_metal", guard="paint", filter_y=-0.05, lean=22)

BIKES = {
    "gs": dict(SPORT, body=adventure_body, front=V((0.79, 0, 0.335)), rear=V((-0.73, 0, 0.33)), front_radius=0.335, rear_radius=0.33, rear_half=0.082,
               rake=26, fork=0.72, bar=(-0.03, 0, 0.11), bar_half=0.41, bar_rise=0.06, rear_disc=0.14, rear_disc_side=1, shaft=True, front_disc=0.155,
               fork_colour="gold", pivot=(-0.24, 0, 0.42), engine=(0.06, 0.45), head=(0.42, 0, 0.93), tail_end=(-0.82, 0.92),
               mirror=(0.33, 0.33, 1.31), mirror_foot=(0.38, 0.27, 1.16), screen=(0.4, 0, 1.2), phone=(0.36, -0.17, 1.22), sensor=(-0.17, 0, 0.72), antenna=(-0.8, 0, 1.0)),
    "z900": dict(SPORT, body=naked_body, front=V((0.72, 0, 0.3)), rear=V((-0.73, 0, 0.315)), fork=0.655, bar=(-0.02, 0, 0.055), bar_half=0.37, bar_rise=0.05, rear_half=0.09,
                 fork_colour="gold", pivot=(-0.19, 0, 0.42), engine=(0.08, 0.43), engine_half=0.18, cylinders=4, head=(0.4, 0, 0.86), tail_end=(-0.78, 0.955), sprocket=(-0.14, 0.42),
                 mask=(0.56, 0.875), muffler=([(0.1, -0.03, 0.23), (-0.1, -0.09, 0.225), (-0.24, -0.15, 0.27)], 0.052, (-0.55, -0.185, 0.4)),
                 mirror=(0.33, 0.32, 1.17), mirror_foot=(0.36, 0.22, 1.0), screen=(0.44, 0, 1.03), phone=(0.32, -0.17, 1.09), sensor=(-0.2, 0, 0.67), antenna=(-0.71, 0, 0.99)),
    "cbr": dict(SPORT, body=sport_body, front=V((0.72, 0, 0.3)), rear=V((-0.73, 0, 0.315)), fork=0.62, clip_ons=True, bar=(-0.03, 0, 0.055), bar_half=0.33, bar_rise=0, fork_colour="gold",
                pivot=(-0.2, 0, 0.41), engine=(0.07, 0.42), engine_half=0.145, cylinders=4, lean=28, head=(0.4, 0, 0.82), tail_end=(-0.76, 0.935), sprocket=(-0.15, 0.41), sharp=False,
                muffler=([(0.08, -0.03, 0.22), (-0.12, -0.1, 0.225), (-0.25, -0.155, 0.27)], 0.054, (-0.56, -0.19, 0.4)),
                mirror=(0.56, 0.31, 1.03), mirror_foot=(0.6, 0.13, 0.93), screen=(0.41, 0, 0.98), phone=(0.32, -0.15, 1.02), sensor=(-0.22, 0, 0.67), antenna=(-0.7, 0, 0.97)),
    "sr": dict(SPORT, body=sport_body, front=V((0.7, 0, 0.3)), rear=V((-0.7, 0, 0.315)), fork=0.61, clip_ons=True, bar=(-0.03, 0, 0.05), bar_half=0.32, bar_rise=0,
               pivot=(-0.19, 0, 0.41), engine=(0.07, 0.42), engine_half=0.135, cylinders=3, lean=20, head=(0.38, 0, 0.82), tail_end=(-0.78, 0.975), sprocket=(-0.14, 0.41), sharp=True,
               muffler=([(0.06, -0.03, 0.22), (-0.06, -0.06, 0.205), (-0.14, -0.1, 0.205)], 0.062, (-0.36, -0.15, 0.25)),
               mirror=(0.55, 0.32, 1.0), mirror_foot=(0.59, 0.12, 0.91), screen=(0.4, 0, 0.965), phone=(0.3, -0.15, 1.01), sensor=(-0.22, 0, 0.67), antenna=(-0.7, 0, 0.995)),
    "z650": dict(SPORT, body=naked_body, front=V((0.7, 0, 0.3)), rear=V((-0.71, 0, 0.315)), fork=0.645, bar=(-0.02, 0, 0.075), bar_half=0.37, bar_rise=0.06, rear_half=0.078,
                 pivot=(-0.19, 0, 0.42), engine=(0.08, 0.43), engine_half=0.14, cylinders=2, lean=16, head=(0.39, 0, 0.85), tail_end=(-0.74, 0.925), sprocket=(-0.14, 0.42), front_disc=0.148, rear_disc=0.108,
                 mask=(0.54, 0.865), muffler=([(0.08, -0.03, 0.23), (-0.05, -0.06, 0.205), (-0.13, -0.09, 0.205)], 0.06, (-0.36, -0.14, 0.235)),
                 mirror=(0.31, 0.32, 1.19), mirror_foot=(0.34, 0.22, 1.02), screen=(0.42, 0, 1.03), phone=(0.3, -0.17, 1.1), sensor=(-0.2, 0, 0.67), antenna=(-0.67, 0, 0.955)),
    "vespa": dict(SPORT, scooter=True, front=V((0.69, 0, 0.236)), rear=V((-0.69, 0, 0.243)), front_radius=0.236, rear_radius=0.243, rear_half=0.062, rake=27, front_disc=0.11, rear_disc=0.11,
                  front_discs=(-0.072,), arm_side=-1, swing=0.12, screen=(0.3, 0, 1.115), phone=(0.27, -0.13, 1.14), sensor=(0.3, 0, 0.62), antenna=(-0.86, 0, 0.885)),
    "mt07": dict(SPORT, body=street_body, face="round", front=V((0.69, 0, 0.3)), rear=V((-0.7, 0, 0.315)), fork=0.65, bar=(-0.02, 0, 0.08), bar_half=0.38, bar_rise=0.06, rear_half=0.088, rake=24.5,
                 pivot=(-0.19, 0, 0.42), engine=(0.08, 0.43), engine_half=0.135, cylinders=2, lean=26, head=(0.38, 0, 0.86), tail_end=(-0.75, 0.915), sprocket=(-0.14, 0.42), front_disc=0.149, rear_disc=0.1225,
                 mask=(0.55, 0.88), muffler=([(0.08, -0.03, 0.23), (-0.04, -0.06, 0.205), (-0.12, -0.09, 0.21)], 0.058, (-0.33, -0.15, 0.27)),
                 mirror=(0.31, 0.33, 1.2), mirror_foot=(0.33, 0.23, 1.04), screen=(0.42, 0, 1.06), phone=(0.3, -0.17, 1.11), sensor=(-0.2, 0, 0.67), antenna=(-0.68, 0, 0.95)),
    "hornet": dict(SPORT, body=street_body, face="sharp", front=V((0.71, 0, 0.3)), rear=V((-0.71, 0, 0.315)), fork=0.64, bar=(-0.02, 0, 0.06), bar_half=0.375, bar_rise=0.05, rear_half=0.08, rake=25,
                   fork_colour="gold", pivot=(-0.19, 0, 0.42), engine=(0.08, 0.43), engine_half=0.145, cylinders=2, lean=20, head=(0.39, 0, 0.85), tail_end=(-0.77, 0.94), sprocket=(-0.14, 0.42),
                   front_disc=0.148, rear_disc=0.12, mask=(0.56, 0.885), muffler=([(0.08, -0.03, 0.23), (-0.08, -0.09, 0.225), (-0.2, -0.14, 0.26)], 0.054, (-0.46, -0.18, 0.36)),
                   mirror=(0.32, 0.32, 1.17), mirror_foot=(0.35, 0.22, 1.01), screen=(0.43, 0, 1.03), phone=(0.31, -0.17, 1.09), sensor=(-0.2, 0, 0.67), antenna=(-0.7, 0, 0.97)),
    "tenere": dict(SPORT, body=rally_body, face="tower", wire=True, front=V((0.83, 0, 0.348)), rear=V((-0.765, 0, 0.333)), front_radius=0.348, rear_radius=0.333, front_half=0.046, rear_half=0.074, rake=27,
                   fork=0.79, bar=(-0.03, 0, 0.1), bar_half=0.43, bar_rise=0.055, guard="black", guard_arc=(75, 135), pivot=(-0.21, 0, 0.47), engine=(0.07, 0.49), engine_half=0.135, cylinders=2, lean=26,
                   head=(0.41, 0, 0.96), tail_end=(-0.84, 0.985), sprocket=(-0.16, 0.47), front_disc=0.141, rear_disc=0.1225,
                   muffler=([(0.08, -0.03, 0.29), (-0.14, -0.13, 0.33), (-0.3, -0.18, 0.5)], 0.052, (-0.72, -0.2, 0.74)),
                   mirror=(0.28, 0.33, 1.36), mirror_foot=(0.32, 0.25, 1.23), screen=(0.41, 0, 1.23), phone=(0.32, -0.17, 1.25), sensor=(-0.2, 0, 0.74), antenna=(-0.8, 0, 1.075)),
    "mt450": dict(SPORT, body=rally_body, face="beak", wire=True, front=V((0.78, 0, 0.348)), rear=V((-0.725, 0, 0.333)), front_radius=0.348, rear_radius=0.333, front_half=0.046, rear_half=0.07, rake=25.5,
                  fork=0.76, bar=(-0.03, 0, 0.1), bar_half=0.42, bar_rise=0.055, front_discs=(0.078,), pivot=(-0.2, 0, 0.46), engine=(0.07, 0.47), engine_half=0.115, cylinders=2, lean=18, head=(0.41, 0, 0.95),
                  tail_end=(-0.82, 0.985), sprocket=(-0.15, 0.46), front_disc=0.16, rear_disc=0.12,
                  muffler=([(0.08, -0.03, 0.27), (-0.14, -0.12, 0.29), (-0.28, -0.17, 0.38)], 0.056, (-0.64, -0.2, 0.55)),
                  mirror=(0.3, 0.33, 1.34), mirror_foot=(0.33, 0.25, 1.2), screen=(0.42, 0, 1.2), phone=(0.33, -0.17, 1.22), sensor=(-0.2, 0, 0.72), antenna=(-0.78, 0, 1.075)),
}


def build(name, s):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    wheels(s)
    if s.get("scooter"):
        electronics(s, scooter(s))
        return export(name, s)
    top = front_end(s)
    rear_end(s)
    if s["shaft"]:
        boxer_engine(s)
        trellis(s)
        muffler([(-0.06, -0.06, 0.25), (-0.2, -0.12, 0.27), (-0.34, -0.17, 0.36)], 0.058, (-0.7, -0.22, 0.55))
    else:
        inline_engine(s)
        (twin_spar if s["body"] is sport_body else trellis)(s)
        muffler(*s["muffler"])
    guards(s)
    s["body"](s)
    electronics(s, top)
    return export(name, s)


def export(name, s):
    objects = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    wanted = [p for p in kit.PARTS + SPOTS if not (p == "chain" and (s["shaft"] or s.get("scooter")))]
    missing = [p for p in wanted if p not in {o.name for o in objects}]
    if missing:
        raise RuntimeError(f"{name}: parts missing: {missing}")
    kit.select(*objects)
    target = REPO / f"public/models/{name}.glb"
    bpy.ops.export_scene.gltf(filepath=str(target), export_format="GLB", use_selection=True, export_apply=True, export_yup=True,
                              export_cameras=False, export_lights=False)
    triangles = sum(len(p.vertices) - 2 for o in objects for p in o.data.polygons)
    print(f"BUILT {name}: {triangles} triangles, {target.stat().st_size // 1024} KB")


def preview(folder, name):
    """Right side from the front, the left side, and the front."""
    kit.stage_studio()
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.view_settings.view_transform = "Standard"
    size = dict(size=(720, 520), distance=4.9, target=(0, 0, 0.62))
    kit.render(f"{folder}/{name}_1.png", (2.2, -2.75, 0.88), **size)
    kit.render(f"{folder}/{name}_2.png", (0.1, 4.3, 0.35), **size)


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    folder = None
    if "--preview" in args:
        at = args.index("--preview")
        folder = args[at + 1]
        del args[at:at + 2]
    for name, spec in BIKES.items():
        if not args or name in args:
            build(name, spec)
            if folder:
                preview(folder, name)
