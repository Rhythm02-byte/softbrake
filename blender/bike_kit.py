"""Parts for our own motorcycle and scooter types. Used by fleet_bikes.py.

Front is +X, up is +Z, left is +Y, metres. The exhaust is on the right, the chain on the left.
Besides the parts in parts.json, every bike has separate objects for what riders look up:
headlight, axle_front, axle_rear, and, if the type has them, oil_filter and chain.
"""
import math

import bpy
import numpy as np
from mathutils import Vector

import build_bike as kit
from build_bike import join, rod, tube
from car_kit import lathe, new_mesh, outward

kit.COLOURS.update({
    "gold": ((0.5, 0.32, 0.09), 0.9, 0.35),
    "black_seat": ((0.018, 0.018, 0.02), 0.0, 0.8),
    "tan_seat": ((0.2, 0.09, 0.04), 0.0, 0.7),
    "amber": ((0.85, 0.3, 0.02), 0.0, 0.25),
    "screen_glass": ((0.12, 0.17, 0.18), 0.0, 0.08),
})
V = Vector


def spline(points, steps):
    """A smooth line through the given points (Catmull-Rom)."""
    p = [np.array(q, float) for q in points]
    p = [2 * p[0] - p[1], *p, 2 * p[-1] - p[-2]]
    out = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        for i in range(steps):
            u = i / steps
            out.append(.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u ** 2 + (3 * b - a - 3 * c + d) * u ** 3))
    return out + [p[-2]]


def straight(points, steps):
    return [np.array(points[0], float)] + [np.array(b, float) for b in points[1:]]


def box(name, centre, size, material, tilt=0.0, bevel=.006, turn=0.0):
    """A small rounded box with few triangles. `tilt` leans it, `turn` rotates it seen from above."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=centre)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    mod = o.modifiers.new("bevel", "BEVEL")
    mod.width, mod.segments = min(bevel, min(size) * .45), 1
    kit.apply_modifiers(o)
    o.rotation_euler = (0, math.radians(tilt), math.radians(turn))
    return kit.finish(o, name, material)


def skin(name, rows, material, thick=.006, crease=False, steps=5, both=True, clear=False):
    """A body panel through rows of points. Creased panels keep each row as a sharp edge."""
    lines = [spline(r, steps) for r in rows]
    columns = [(straight if crease else spline)([l[i] for l in lines], steps) for i in range(len(lines[0]))]
    n, m = len(columns[0]), len(columns)
    objs = []
    for sign in ((1, -1) if both else (1,)):
        verts = [(p[0], p[1] * sign, p[2]) for c in columns for p in c]
        faces = [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(m - 1) for j in range(n - 1)]
        o = outward(new_mesh(name, verts, faces))
        mod = o.modifiers.new("solid", "SOLIDIFY")
        mod.thickness, mod.offset = thick, 0
        kit.apply_modifiers(o)
        objs.append(kit.finish(o, name, material))
        if clear:
            m_ = kit.mat(material)
            next(x for x in m_.node_tree.nodes if x.type == "BSDF_PRINCIPLED").inputs["Alpha"].default_value = .55
            m_.surface_render_method = "BLENDED"
    return objs


SHAPES = {  # half cross-sections: (share of width, share of height), from below to the top middle
    "tank": [(0, 0), (.5, .0), (.78, .22), (1, .58), (.9, .82), (.55, .97), (0, 1)],
    "seat": [(0, 0), (.6, 0), (.92, .3), (1, .68), (.8, .94), (.4, 1), (0, .98)],
    "round": [(0, 0), (.38, .04), (.71, .15), (.96, .38), (.96, .64), (.71, .85), (.38, .97), (0, 1)],
    "box": [(0, 0), (.75, .0), (.97, .08), (1, .5), (.95, .92), (.7, 1), (0, 1)],
    "wedge": [(0, 0), (.3, .02), (.62, .3), (1, .7), (.86, .9), (.5, .98), (0, 1)],
    "case": [(0, 0), (.8, .02), (1, .16), (1, .5), (1, .84), (.8, .98), (0, 1)],
}


def hull(name, sections, material, shape="tank", steps=4, y=0.0):
    """A closed body through cross-sections (x below, z below, x above, z above, half width)."""
    profile = spline(SHAPES[shape], 3)
    rings = []
    for xb, zb, xt, zt, w in spline(sections, steps):
        half = [(xb + (xt - xb) * v, max(w, .002) * max(u, 0), zb + (zt - zb) * v) for u, v in profile]
        rings.append(half + [(a, -b, c) for a, b, c in half[-2:0:-1]])
    n = len(rings[0])
    verts = [(a, b + y, c) for r in rings for a, b, c in r]
    faces = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(rings) - 1) for j in range(n)]
    for start in (0, (len(rings) - 1) * n):
        verts.append(tuple(np.mean(verts[start:start + n], axis=0)))
        faces += [(start + j, start + (j + 1) % n, len(verts) - 1) for j in range(n)]
    return kit.finish(outward(new_mesh(name, verts, faces)), name, material)


def pair(make):
    """Runs `make(sign)` for the left (+1) and right (-1) side, and collects the pieces."""
    out = []
    for s in (1, -1):
        got = make(s)
        out += got if isinstance(got, (list, tuple)) else [got]
    return out


def spring(a, b, radius, material, turns=7, wire=.006):
    a, b = V(a), V(b)
    axis = (b - a).normalized()
    u = axis.cross(V((0, 1, 0))).normalized()
    w = axis.cross(u)
    n = turns * 10
    pts = [a.lerp(b, i / n) + (u * math.cos(i * .2 * math.pi) + w * math.sin(i * .2 * math.pi)) * radius for i in range(n + 1)]
    c = bpy.data.curves.new("spring", "CURVE")
    c.dimensions, c.bevel_depth, c.bevel_resolution = "3D", wire, 1
    s = c.splines.new("POLY")
    s.points.add(n)
    for p, q in zip(s.points, pts):
        p.co = (*q, 1)
    o = bpy.data.objects.new("spring", c)
    bpy.context.collection.objects.link(o)
    kit.apply_modifiers(o)
    return kit.finish(bpy.context.object, "spring", material)


def pipe(points, radius, material):
    """A bent pipe with fewer triangles than build_bike.tube."""
    c = bpy.data.curves.new("pipe", "CURVE")
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.use_fill_caps = "3D", radius, 2, True
    pts = spline(points, 5)
    s = c.splines.new("POLY")
    s.points.add(len(pts) - 1)
    for p, q in zip(s.points, pts):
        p.co = (*q, 1)
    o = bpy.data.objects.new("pipe", c)
    bpy.context.collection.objects.link(o)
    kit.apply_modifiers(o)
    return kit.finish(bpy.context.object, "pipe", material)


# --- wheels and brakes -----------------------------------------------------

def tyre(name, c, radius, width, rim, knobby=False):
    c, h = V(c), width / 2
    arc = [(radius - (radius - rim) * .62 * (1 - math.cos(a)) , h * math.sin(a)) for a in np.linspace(-math.pi / 2, math.pi / 2, 15)]
    profile = [(rim - .004, -h * .62), (rim + .006, -h * .7)] + [(max(r, rim + .02), y) for r, y in arc] + [(rim + .006, h * .7), (rim - .004, h * .62)]
    bits = [lathe("carcass", profile, c, "rubber", 56)]
    if knobby:
        verts, faces = [], []
        for i in range(40):
            a = 2 * math.pi * i / 40
            for y, w in ((-.34, .2), (.34, .2)) if i % 2 else ((0, .26), (-.72, .16), (.72, .16)):
                fall = (radius - rim) * .62 * (1 - math.sqrt(max(0, 1 - y * y)))
                k = len(verts)
                for r in (radius - fall - .008, radius - fall + .009):
                    for da in (-.042, .042):
                        for dy in (-w / 2, w / 2):
                            t = a + da
                            verts.append(c + V((r * math.cos(t), (y + dy) * h, r * math.sin(t))))
                faces += [tuple(k + j for j in f) for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3))]
        bits.append(kit.finish(outward(new_mesh("knobs", verts, faces)), "knobs", "rubber", smooth=False))
    else:
        for i in range(26):  # slanted tread cuts, laid on as thin dark strips
            a = 2 * math.pi * i / 26
            for s in (1, -1):
                pts = []
                for t in (.12, .4, .68):
                    fall = (radius - rim) * .62 * (1 - math.sqrt(1 - t * t))
                    b = a + (t * .22 if s > 0 else .12 + t * .22)
                    pts.append(c + V(((radius - fall + .0002) * math.cos(b), s * t * h, (radius - fall + .0002) * math.sin(b))))
                verts = []
                for p in pts:
                    side = V((-(p - c).z, 0, (p - c).x)).normalized() * .0022
                    verts += [p - side, p + side]
                bits.append(kit.finish(new_mesh("cut", verts, [(0, 1, 3, 2), (2, 3, 5, 4)]), "cut", "gloss_black", smooth=False))
    return join(name, *bits)


def rim(name, c, r, width, style, material="dark_metal", hub=.045):
    c, h = V(c), width / 2 * .66
    bits = [lathe("rim", [(r - .004, -h), (r + .004, -h * 1.05), (r + .004, -h * .8), (r - .014, -h * .5), (r - .016, h * .5), (r + .004, h * .8), (r + .004, h * 1.05), (r - .004, h),
                          (r - .012, h * .8), (r - .03, h * .4), (r - .03, -h * .4), (r - .012, -h * .8), (r - .004, -h)], c, material, 56),
            lathe("hub", [(.012, -.062), (hub * .8, -.062), (hub, -.05), (hub * .8, -.03), (hub * .8, .03), (hub, .05), (hub * .8, .062), (.012, .062)], c, material, 28)]
    turn = 2 * math.pi
    if style == "wire":
        for i in range(32):
            a, s = turn * i / 32, 1 if i % 2 else -1
            b = a + (.5 if i % 4 < 2 else -.5)
            bits.append(rod("spoke", c + V((hub * .9 * math.cos(b), s * .045, hub * .9 * math.sin(b))), c + V(((r - .02) * math.cos(a), s * .008, (r - .02) * math.sin(a))), .0022, "steel", 5))
    else:
        count, spread, w = {"five": (5, 0, .034), "y": (5, .2, .02), "ten": (10, 0, .02), "three": (3, .16, .03), "seven": (7, 0, .028)}[style]
        for i in range(count):
            a = turn * i / count + math.pi / 2
            for d in ((-spread, spread) if spread else (0,)):
                p0, p1 = c + V((math.cos(a), 0, math.sin(a))) * hub * .7, c + V((math.cos(a + d), 0, math.sin(a + d))) * (r - .022)
                along = (p1 - p0).normalized()
                across = V((-along.z, 0, along.x))
                verts = [p + across * u * ww + V((0, v, 0)) for p, ww, t in ((p0, w * .62, .024), (p1, w * .5, .015))
                         for u, v in ((-1, -t * .5), (-.6, -t), (.6, -t), (1, -t * .5), (1, t * .5), (.6, t), (-.6, t), (-1, t * .5))]
                faces = [(j, (j + 1) % 8, 8 + (j + 1) % 8, 8 + j) for j in range(8)]
                bits.append(kit.finish(outward(new_mesh("spoke", verts, faces)), "spoke", material))
    return join(name, *bits)


def disc(c, side, radius, lead, caliper="dark_metal", y=.075, mount=True):
    """A floating brake disc with holes, carrier arms and a caliper."""
    c = V((c[0], c[1] + side * y, c[2]))
    o = V((0, side, 0))
    bits = [lathe("disc", [(radius * .7, .0025), (radius, .0025), (radius, -.0025), (radius * .7, -.0025), (radius * .7, .0025)], c, "steel", 48),
            lathe("carrier", [(.02, .004), (radius * .34, .004), (radius * .34, -.004), (.02, -.004)], c, "dark_metal", 24)]
    for i in range(7):
        a = 2 * math.pi * i / 7
        bits.append(rod("arm", c + V((math.cos(a), 0, math.sin(a))) * radius * .3, c + V((math.cos(a + .25), 0, math.sin(a + .25))) * radius * .74, .0055, "dark_metal", 6))
    for i in range(24):
        a, q = 2 * math.pi * i / 24, (.78, .85, .92)[i % 3]
        p = c + V((math.cos(a), 0, math.sin(a))) * radius * q
        bits.append(rod("hole", p - o * .003, p + o * .0034, .0042, "gloss_black", 8))
    a = math.radians(145 if lead < 0 else 35)
    k = c + V((math.cos(a), 0, math.sin(a))) * radius * .86
    tilt = -math.degrees(a) + 90
    bits += [box("caliper", k + o * .014, (.105, .03, .05), caliper, tilt=tilt, bevel=.01), box("caliper", k - o * .012, (.095, .022, .046), caliper, tilt=tilt, bevel=.008)]
    for d in (-.027, .027):
        t = V((-math.sin(a), 0, math.cos(a)))
        bits.append(rod("piston", k + t * d + o * .026, k + t * d + o * .032, .015, "steel", 16))
    return bits


def axle(name, c, half):
    c, o = V(c), V((0, half, 0))
    bits = [rod("pin", c - o, c + o, .0105, "steel", 16)]
    for s in (1, -1):
        bits += [rod("nut", c + o * s, c + o * s * (1 + .012 / half), .02, "steel", 6), rod("washer", c + o * s * (1 - .006 / half), c + o * s, .024, "dark_metal", 20)]
    return join(name, *bits)


# --- chassis ---------------------------------------------------------------

class Fork:
    """The front suspension: points are measured along the leg, from the axle up."""

    def __init__(self, c, rake, length, half=.1, lead=.03):
        self.c, self.half, self.length = V(c), half, length
        self.d = V((-math.sin(math.radians(rake)), 0, math.cos(math.radians(rake))))
        self.rake = rake
        self.back = V((-self.d.z, 0, self.d.x)) * lead
        self.lead = lead

    def at(self, s, y=0.0):
        """A point on the legs; `head` below is on the steering axis behind them."""
        return self.c + self.d * s + V((0, y, 0))

    def head(self, s):
        return self.at(s) + self.back

    def build(self, inverted=True, upper="dark_metal", lower="steel", guard=None, boots=False, wide=.028):
        L, bits = self.length, []
        for s in (1, -1):
            y = self.half * s
            if inverted:
                bits += [rod("stanchion", self.at(.04, y), self.at(.34, y), .021, lower, 20), rod("tube", self.at(.27, y), self.at(L, y), wide, upper, 24),
                         rod("seal", self.at(.262, y), self.at(.285, y), wide + .003, "gloss_black", 24)]
            else:
                bits += [rod("slider", self.at(.0, y), self.at(.36, y), wide, upper, 24), rod("tube", self.at(.34, y), self.at(L, y), .02, lower, 20),
                         rod("seal", self.at(.35, y), self.at(.372, y), wide + .002, "gloss_black", 24)]
            if boots:
                bits += [rod("boot", self.at(.37 + i * .022, y), self.at(.385 + i * .022, y), .031 - .003 * (i % 2), "rubber", 16) for i in range(7)]
            bits.append(box("foot", self.at(.0, y), (.055, .036, .085), upper if not inverted else "dark_metal", tilt=-self.rake, bevel=.01))
            bits.append(rod("cap", self.at(L, y), self.at(L + .014, y), wide * .8, "steel", 16))
            if guard:
                bits += [box("guard", self.at(.17, y) + V((.03, 0, .01)), (.012, .07, .27), guard, tilt=-self.rake, bevel=.005)]
        for s, w in ((L - .19, .06), (L - .012, .045)):
            c = self.at(s) + self.back * .6
            bits.append(box("yoke", c, (.085, self.half * 2 + .065, .032), "dark_metal", tilt=-self.rake, bevel=.008))
        bits.append(rod("stem", self.head(L - .21), self.head(L + .015), .024, "dark_metal", 20))
        return join("fork", *bits)


def swingarm(pivot, c, half=.105, material="alloy", drop=0.0, thick=.05):
    p, c = V(pivot), V(c)
    bits = []
    for s in (1, -1):
        rows = [(p.x + .01, p.z), ((p.x * .6 + c.x * .4), p.z * .6 + c.z * .4 + drop + .012), (c.x + .1, c.z + .01), (c.x - .045, c.z)]
        bits.append(hull("arm", [(x, z - t, x, z + t, .017) for (x, z), t in zip(rows, (thick * .7, thick * .8, thick * .55, thick * .5))], material, "case", 4, y=s * half))
        bits.append(box("adjuster", c + V((-.035, s * (half + .012), 0)), (.05, .012, .034), "steel", bevel=.004))
    bits.append(rod("cross", p + V((-.11, -half, -.008)), p + V((-.11, half, -.008)), .026, material, 16))
    bits.append(rod("pivot", p - V((0, half + .03, 0)), p + V((0, half + .03, 0)), .02, "steel", 16))
    return bits


def chain(pivot, c, y=.075, big=.1, small=.034, teeth=38):
    """Sprockets and a chain made of links."""
    a, b = V((pivot[0] + .055, y, pivot[1])), V((c[0], y, c[2]))
    span = a - b
    dist, tilt = span.length, math.atan2(span.z, span.x)
    lean = math.asin((big - small) / dist)
    path = []
    for t in np.linspace(math.pi / 2 + lean, 3 * math.pi / 2 - lean, 18):  # around the rear sprocket
        path.append(b + V((math.cos(t + tilt), 0, math.sin(t + tilt))) * big)
    for t in np.linspace(-math.pi / 2 - lean, math.pi / 2 + lean, 9):
        path.append(a + V((math.cos(t + tilt), 0, math.sin(t + tilt))) * small)
    path.append(path[0])
    gaps = np.concatenate([[0], np.cumsum([(q - p).length for p, q in zip(path, path[1:])])])
    n = int(gaps[-1] / .0165) // 2 * 2
    spots = [V([np.interp(gaps[-1] * i / n, gaps, [p[k] for p in path]) for k in range(3)]) for i in range(n + 1)]
    verts, faces = [], []
    for i in range(n):
        p, q = spots[i], spots[i + 1]
        along = (q - p) * .58
        up = V((-along.z, 0, along.x)).normalized() * .0062
        w = V((0, .0085 if i % 2 else .006, 0))
        m, k = (p + q) / 2, len(verts)
        verts += [m + along * i1 + w * i2 + up * i3 for i1 in (-1, 1) for i2 in (-1, 1) for i3 in (-1, 1)]
        faces += [tuple(k + j for j in f) for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3))]
    bits = [kit.finish(outward(new_mesh("links", verts, faces)), "links", "dark_metal", smooth=False)]
    for centre, r, count in ((b, big, teeth), (a, small, 14)):
        ring = []
        for i in range(count * 4):
            t = 2 * math.pi * i / (count * 4)
            rr = r + (.0045 if i % 4 in (0, 1) else -.004)
            ring.append((rr * math.cos(t), rr * math.sin(t)))
        nn = len(ring)
        verts = [centre + V((u, d, v)) for d in (-.0025, .0025) for u, v in ring]
        bits.append(kit.finish(outward(new_mesh("sprocket", verts, [tuple(range(nn)), tuple(range(2 * nn - 1, nn - 1, -1))] + [(i, (i + 1) % nn, nn + (i + 1) % nn, nn + i) for i in range(nn)])), "sprocket", "steel", smooth=False))
        bits += [rod("cut", centre + V((math.cos(t) * r * .62, -.003, math.sin(t) * r * .62)), centre + V((math.cos(t) * r * .62, .003, math.sin(t) * r * .62)), r * .17, "gloss_black", 14)
                 for t in (2 * math.pi * i / 6 for i in range(6))] if r > .06 else []
    return join("chain", *bits)


def shock(a, b, colour="cream", radius=.027):
    a, b = V(a), V(b)
    return [rod("damper", a, a.lerp(b, .55), radius * .72, "dark_metal", 18), rod("shaft", a.lerp(b, .5), b, .008, "steel", 12),
            spring(a.lerp(b, .12), a.lerp(b, .88), radius, colour), rod("seat", a.lerp(b, .08), a.lerp(b, .13), radius * 1.25, "dark_metal", 18),
            rod("seat", a.lerp(b, .87), a.lerp(b, .92), radius * 1.25, "dark_metal", 18)]


# --- engines ---------------------------------------------------------------

def crankcase(x, z, half=.15, material="engine", size=1.0, filter_at=None):
    """The lower engine with clutch and generator covers, bolts, sump and oil filter."""
    q = size
    bits = [hull("case", [(x - .23 * q, z + .0, x - .23 * q, z + .11 * q, .07), (x - .19 * q, z - .06 * q, x - .19 * q, z + .13 * q, half * .85), (x, z - .11 * q, x - .02, z + .1 * q, half * .92),
                          (x + .15 * q, z - .1 * q, x + .13 * q, z + .08 * q, half * .85), (x + .2 * q, z - .06 * q, x + .19 * q, z + .04 * q, half * .6)], material, "case", 4),
            hull("sump", [(x - .12 * q, z - .15 * q, x - .12 * q, z - .06, .07), (x, z - .17 * q, x, z - .06, .085), (x + .12 * q, z - .14 * q, x + .12 * q, z - .06, .06)], "dark_metal", "box", 3)]

    def cover(cx, cz, r, side, deep, mat):
        c = V((cx, side * half * .86, cz))
        o = V((0, side, 0))
        got = [lathe("cover", [(.001, side * deep), (r * .62, side * deep), (r * .7, side * deep * .86), (r * .92, side * deep * .55), (r, side * deep * .4), (r, 0)], c, mat, 32)]
        got += [rod("bolt", c + V((math.cos(t) * r * .93, 0, math.sin(t) * r * .93)) + o * deep * .4, c + V((math.cos(t) * r * .93, 0, math.sin(t) * r * .93)) + o * (deep * .5 + .005), .0055, "steel", 6)
                for t in (2 * math.pi * i / 8 for i in range(8))]
        return got
    bits += cover(x - .06 * q, z + .01, .085 * q, -1, .05, "dark_metal") + cover(x + .1 * q, z - .015, .06 * q, -1, .036, "dark_metal")
    bits += cover(x + .07 * q, z - .005, .075 * q, 1, .045, "dark_metal")
    bits.append(rod("filler", (x - .13 * q, -half * .86, z + .085 * q), (x - .13 * q, -half * .86 - .035, z + .085 * q), .014, "gloss_black", 12))
    if filter_at is not False:
        f = V(filter_at or (x + .19 * q, .0, z - .05))
        d = V((.055, 0, -.012))
        join("oil_filter", rod("can", f, f + d, .034, "gloss_black", 24), rod("rim", f - d * .1, f + d * .12, .037, "steel", 24), rod("nut", f + d, f + d * 1.18, .012, "steel", 6))
    return bits


def cylinder(base, lean, height, w, d, fins=0, material="engine", head="dark_metal"):
    """A cylinder block and head. `lean` is forwards, in degrees."""
    u = V((math.sin(math.radians(lean)), 0, math.cos(math.radians(lean))))
    b = V(base)
    bits = [box("block", b + u * height * .32, (d, w, height * .66), material, tilt=lean, bevel=.012)]
    for i in range(fins):
        bits.append(box("fin", b + u * height * (.1 + .52 * i / max(fins - 1, 1)), (d + .035, w + .035, .006), material, tilt=lean, bevel=.002))
    bits += [box("head", b + u * height * .76, (d * 1.12, w * 1.04, height * .22), material, tilt=lean, bevel=.012),
             box("cover", b + u * height * .92, (d * .92, w * .96, height * .16), head, tilt=lean, bevel=.016)]
    for s in (-1, 1):
        for e in (-.32, .32):
            f = b + u * height * 1.0 + V((u.z, 0, -u.x)) * d * e + V((0, s * w * .36, 0))
            bits.append(rod("bolt", f, f + u * .006, .008, "steel", 6))
    return bits, b + u * height * .74, u


def radiator(centre, size, lean=-20):
    c = V(centre)
    w, h = size
    r = math.radians(lean)
    up, out = V((-math.sin(-r), 0, math.cos(r))), V((math.cos(r), 0, math.sin(-r)))
    bits = [box("core", c, (.03, w, h), "gloss_black", tilt=lean, bevel=.004)]
    bits += [box("rib", c + up * h * (i / 12 - .46) + out * .002, (.034, w * .93, .0025), "dark_metal", tilt=lean, bevel=.0008) for i in range(12)]
    bits += [box("tank", c + V((0, s * w * .5, 0)), (.042, .03, h * 1.04), "dark_metal", tilt=lean, bevel=.008) for s in (1, -1)]
    return bits


def exhaust(ports, collect, end, muffler=(.05, .3), material="steel", can="dark_metal", under=.2, side=-1):
    """Header pipes from the engine, joined under it, and a silencer from `collect` to `end`."""
    c, e = V(collect), V(end)
    bits = []
    for p in ports:
        p = V(p)
        bits += [pipe([p, p + V((.035, 0, -.03)), p + V((.05, 0, -.12)), (p.x + .02, p.y * .8, under + .06), (p.x - .09, p.y * .5, under), (0, p.y * .3 - .02 * -side, under), (c.x, c.y, c.z)], .0185, material),
                 rod("flange", p - V((.012, 0, -.004)), p + V((.012, 0, -.004)), .029, "dark_metal", 16)]
    join("headers", *bits)
    d = (e - c).normalized()
    r, _ = muffler
    a = c + d * .06
    bits = [rod("link", c - d * .01, a + d * .02, .023, material, 18), rod("cone", a, a + d * .05, r * .8, "steel", 24)]
    can_ = rod("can", a + d * .045, e, r, can, 32)
    bits += [can_, rod("ring", a + d * .04, a + d * .055, r + .003, "steel", 32), rod("ring", e - d * .012, e + d * .004, r + .003, "steel", 32),
             rod("cap", e, e + d * .025, r * .78, "steel", 28), rod("tip", e + d * .02, e + d * .04, r * .42, "gloss_black", 20)]
    m = a.lerp(e, .55)
    bits.append(box("strap", m + V((0, 0, r * .9)), (.03, .012, .06), "dark_metal", bevel=.003))
    return join("exhaust", *bits)


# --- rider controls and lights ---------------------------------------------

def handlebar(centre, half=.37, rise=.07, sweep=.07, guards=None, material="dark_metal", mirrors="square", clip=False, high=.13, brace=False):
    """Bars with grips, levers, switch boxes, cables and mirrors."""
    c = V(centre)
    bits = []
    if clip:
        for s in (1, -1):
            bits.append(rod("clip", c + V((0, s * .1, -.02)), c + V((-sweep, s * half, -.05)), .011, material, 14))
    else:
        bits.append(pipe([c + V((-sweep, half, rise * .86)), c + V((-sweep * .55, half * .62, rise)), c + V((-.004, half * .28, rise * .2)), c + V((0, .1 * half, 0)), c + V((0, -.1 * half, 0)),
                          c + V((-.004, -half * .28, rise * .2)), c + V((-sweep * .55, -half * .62, rise)), c + V((-sweep, -half, rise * .86))], .0115, material))
        bits += [box("clamp", c + V((0, s * .035, -.008)), (.045, .028, .05), "dark_metal") for s in (1, -1)]
        if brace:
            bits.append(rod("brace", c + V((-sweep * .3, half * .42, rise * .62)), c + V((-sweep * .3, -half * .42, rise * .62)), .008, material, 10))
            bits.append(rod("pad", c + V((-sweep * .3, .09, rise * .62)), c + V((-sweep * .3, -.09, rise * .62)), .022, "black_seat", 14))
    z = -.05 if clip else rise * .86
    zi = -.035 if clip else rise * .98
    for s in (1, -1):
        e, i = c + V((-sweep, s * half, z)), c + V((-sweep * .62, s * half * .67, zi))
        d = (e - i).normalized()
        bits += [rod("grip", i + d * .015, e, .0165, "rubber", 16), rod("end", e, e + d * .024, .015, "steel", 16),
                 box("switch", i - d * .012, (.036, .035, .04), "gloss_black", bevel=.008), box("mount", i - d * .045 + V((.02, 0, 0)), (.05, .03, .028), "dark_metal"),
                 rod("reservoir", i - d * .05 + V((.03, 0, .012)), i - d * .05 + V((.03, 0, .042)), .02, "module", 18),
                 pipe([i - d * .03 + V((.035, 0, 0)), i + d * .04 + V((.052, 0, -.004)), e + V((.045, -s * .02, -.012))], .0052, "steel"),
                 pipe([i - d * .06 + V((.02, 0, 0)), i - d * .1 + V((.075, 0, .02)), c + V((.07, s * .06, -.06)), c + V((.03, s * .03, -.2))], .0045, "rubber")]
        if guards:
            g = [[e + V((.02, s * .03, -.03)), e + V((.075, -s * .0, -.035)), i + V((.105, s * .01, -.04)), i + V((.075, -s * .06, -.04))],
                 [e + V((.025, s * .03, .045)), e + V((.08, -s * .0, .06)), i + V((.105, s * .01, .05)), i + V((.075, -s * .06, .02))]]
            bits += skin("handguard", g, guards, .005, both=False)
            bits.append(rod("stay", e + d * .02, e + V((.045, s * .015, .005)), .006, "dark_metal", 8))
        if mirrors:
            foot, top = i - d * .04, i + V((-.01 if mirrors != "low" else .0, s * .035, high))
            bits.append(pipe([foot, foot + V((.012, s * .01, high * .5)), top], .0055, "dark_metal"))
            if mirrors == "round":
                bits += [lathe("mirror", [(.001, 0), (.045, 0), (.05, .006)], (0, 0, 0), "dark_metal", 28)]
                bits[-1].rotation_euler = (0, 0, math.radians(-90))
                bits[-1].location = top + V((0, 0, .035))
                bits.append(rod("glass", top + V((-.0, 0, .035)), top + V((-.004, 0, .035)), .046, "steel", 28))
                bits.append(rod("shell", top + V((.002, 0, .035)), top + V((.016, 0, .035)), .05, "dark_metal", 28))
            else:
                bits += [box("mirror", top + V((.004, s * .02, .022)), (.026, .125, .068), "gloss_black", bevel=.012, turn=s * 6), box("glass", top + V((-.0105, s * .02, .022)), (.003, .11, .055), "steel", bevel=.001, turn=s * 6)]
    return join("handlebar", *bits)


def indicators(front, rear):
    bits = []
    for (x, y, z), dx in ((front, .0), (rear, .0)):
        for s in (1, -1):
            a, b = V((x, s * y, z)), V((x - .005, s * (y + .06), z + .004))
            bits += [rod("stem", a, b, .006, "gloss_black", 8), box("body", b + V((0, s * .02, 0)), (.03, .06, .022), "gloss_black", bevel=.008),
                     box("lens", b + V((.012 if front[0] == x else -.012, s * .02, 0)), (.014, .052, .016), "amber", bevel=.004)]
    return bits


def plate_holder(top, bottom, lamp=True):
    """The arm behind the seat with number plate, light and reflector."""
    a, b = V(top), V(bottom)
    d = (b - a).normalized()
    lean = 18  # the plate's lower edge points a little forwards
    down = V((math.sin(math.radians(lean)), 0, -math.cos(math.radians(lean))))
    out = V((-math.cos(math.radians(lean)), 0, -math.sin(math.radians(lean))))
    c = b + out * .012 + down * .06
    return [hull("arm", [(a.x + .03, a.z - .02, a.x + .02, a.z + .015, .04), (a.x * .5 + b.x * .5 + .012, (a.z + b.z) / 2 - .012, (a.x + b.x) / 2 + .012, (a.z + b.z) / 2 + .012, .03), (b.x + .01, b.z - .01, b.x + .01, b.z + .014, .03)], "cladding", "box", 3),
            box("back", c, (.008, .19, .19), "cladding", tilt=-lean, bevel=.0015), box("plate", c + out * .005, (.004, .18, .18), "plate", tilt=-lean, bevel=.0015),
            box("reflector", c + down * .112, (.01, .07, .026), "red_lens", tilt=-lean, bevel=.003), box("plate_lamp", c - down * .1 + out * .012, (.034, .06, .016), "gloss_black", tilt=-lean)]


def foot_controls(x, z, half=.17, material="alloy", back=None):
    def side(s):
        got = [rod("peg", (x, s * half, z), (x - .01, s * (half + .1), z + .004), .0125, "rubber", 12), box("bracket", (x + .005, s * (half - .012), z + .035), (.05, .016, .11), material, tilt=20, bevel=.006),
               box("heel", (x - .05, s * (half - .008), z + .05), (.07, .006, .08), material, bevel=.003),
               pipe([(x - .005, s * (half + .004), z - .005), (x + .08, s * (half + .018), z - .022), (x + .16, s * (half + .02), z - .012)], .006, "steel"),
               rod("toe", (x + .158, s * (half + .015), z - .012), (x + .16, s * (half + .058), z - .012), .008, "rubber", 10)]
        if back:
            got += [rod("peg2", (back[0], s * (half - .01), back[1]), (back[0] - .01, s * (half + .075), back[1] + .004), .0125, "rubber", 12),
                    pipe([(back[0], s * (half - .01), back[1]), (back[0] - .01, s * (half - .03), back[1] + .09), (back[0] + .05, s * .1, back[1] + .22)], .009, "dark_metal")]
        return got
    return pair(side)


def side_stand(x, z, y=.12):
    return [rod("stand", (x, y, z), (x - .05, y + .13, .02), .0115, "dark_metal", 12), box("shoe", (x - .055, y + .138, .012), (.075, .035, .008), "dark_metal", bevel=.002)]


def headlight(name="headlight", *bits):
    return join(name, *bits)


def rider_parts(shop, screen, phone, sensor, antenna):
    shop.add_bike_parts(dict(screen=screen, phone=phone, sensor=sensor, antenna=antenna))
