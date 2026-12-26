"""Models a modern car from a few measurements. Used by build_fleet.py.

How it works: `Shell` turns side, plan and end profiles into one smooth closed surface. Windows,
panel gaps and wheel arches are cut out of it. Lamps, grilles and cladding are `inlay`s: pieces of
the same surface, moved in or out by a few millimetres, so they always follow the body.
Front is +X, up is +Z, metres. All shapes are our own, by type; none copies a real car.
"""
import math

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.interpolate import poly_3d_calc

import build_bike as kit

kit.COLOURS.update({
    "gloss_black": ((0.008, 0.009, 0.011), 0.0, 0.12),
    "cladding": ((0.028, 0.03, 0.033), 0.0, 0.62),
    "alloy": ((0.6, 0.62, 0.65), 0.9, 0.32),
    "alloy_dark": ((0.1, 0.105, 0.115), 0.85, 0.35),
    "plate": ((0.82, 0.83, 0.82), 0.0, 0.4),
    "drl": ((0.95, 0.97, 1.0), 0.0, 0.1),
    "red_lens": ((0.42, 0.008, 0.012), 0.0, 0.14),
    "interior": ((0.33, 0.32, 0.3), 0.0, 0.75),
    "interior_dark": ((0.045, 0.047, 0.052), 0.0, 0.7),
    "glass": ((0.045, 0.085, 0.095), 0.0, 0.05),
})
GLASS_ALPHA = 0.62


def glass():
    m = kit.mat("glass")
    next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Alpha"].default_value = GLASS_ALPHA
    m.surface_render_method = "BLENDED"
    return m


# --- 2D helpers ------------------------------------------------------------

def smoothstep(x, a, b):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def curve(points, soft, lo=-4.0, hi=4.0, step=0.005):
    """A function through (x, value) points with its corners rounded over about `soft` metres."""
    points = sorted(points)
    xs = np.arange(lo, hi, step)
    ys = np.interp(xs, *zip(*points))
    n = max(1, int(3 * soft / step))
    k = np.exp(-0.5 * (np.arange(-n, n + 1) * step / max(soft, 1e-6)) ** 2)
    ys = np.convolve(np.pad(ys, n, mode="edge"), k / k.sum(), mode="valid")
    return lambda x: np.interp(x, xs, ys)


def rounded(points, radius, steps=5):
    """A closed outline with rounded corners. `radius` is one number, or one per corner."""
    n, out = len(points), []
    radii = radius if isinstance(radius, (list, tuple)) else [radius] * n
    for i in range(n):
        p, a, b = (Vector(points[j % n]) for j in (i, i - 1, i + 1))
        r = min(radii[i], 0.48 * (a - p).length, 0.48 * (b - p).length)
        if r < 1e-4:
            out.append(tuple(p))
            continue
        a, b = p + (a - p).normalized() * r, p + (b - p).normalized() * r
        for s in range(steps + 1):
            t = s / steps
            out.append(tuple(a * (1 - t) ** 2 + p * 2 * t * (1 - t) + b * t * t))
    return out


def fillet(path, radius, steps=5):
    """An open line with rounded corners."""
    out = [tuple(path[0])]
    for a, p, b in zip(path, path[1:], path[2:]):
        a, p, b = Vector(a), Vector(p), Vector(b)
        r = min(radius, 0.48 * (a - p).length, 0.48 * (b - p).length)
        a, b = p + (a - p).normalized() * r, p + (b - p).normalized() * r
        out += [tuple(a * (1 - s / steps) ** 2 + p * 2 * (s / steps) * (1 - s / steps) + b * (s / steps) ** 2)
                for s in range(steps + 1)]
    return out + [tuple(path[-1])]


def offset(points, distance, closed=True):
    """Moves a line sideways, keeping the number of points."""
    p = np.array(points, float)
    prev, following = np.roll(p, 1, 0), np.roll(p, -1, 0)
    if not closed:
        prev[0], following[-1] = p[0], p[-1]

    def normal(d):
        return np.stack([d[:, 1], -d[:, 0]], 1) / np.maximum(np.linalg.norm(d, axis=1), 1e-9)[:, None]
    a, b = normal(p - prev), normal(following - p)
    if not closed:
        a[0], b[-1] = b[0], a[-1]
    m = a + b
    m /= np.maximum((m * m).sum(1) / 2, 0.5)[:, None]
    return [tuple(q) for q in p + m * distance]


def ellipse(cx, cy, rx, ry=None, n=36):
    ry = ry or rx
    return [(cx + rx * math.cos(2 * math.pi * i / n), cy + ry * math.sin(2 * math.pi * i / n)) for i in range(n)]


def mirrored(points):
    return [(-a, b) for a, b in reversed(points)]


# --- solids ----------------------------------------------------------------

AXES = {"side": lambda a, b, d: (a, d, b),    # outline in (x, z), pushed along y
        "end": lambda a, b, d: (d, a, b),     # outline in (y, z), pushed along x
        "top": lambda a, b, d: (a, b, d)}     # outline in (x, y), pushed along z


def new_mesh(name, verts, faces):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(map(float, v)) for v in verts], [], faces)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def outward(obj):
    kit.select(obj)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    return obj


def prism(outline, view, lo, hi):
    to = AXES[view]
    n = len(outline)
    verts = [to(a, b, d) for d in (lo, hi) for a, b in outline]
    faces = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
    faces += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    return outward(new_mesh("prism", verts, faces))


def ribbon(path, width, view, lo, hi, closed=False):
    """A thin wall that follows a line: used to cut panel gaps and to lay trim strips."""
    left, right = offset(path, width / 2, closed), offset(path, -width / 2, closed)
    if not closed:
        return prism(left + right[::-1], view, lo, hi)
    to, n = AXES[view], len(path)
    verts = [to(a, b, d) for d in (lo, hi) for line in (left, right) for a, b in line]
    faces = []
    for i in range(n):
        j = (i + 1) % n
        faces += [(i, j, n + j, n + i), (2 * n + i, 3 * n + i, 3 * n + j, 2 * n + j),
                  (i, 2 * n + i, 2 * n + j, j), (n + i, n + j, 3 * n + j, 3 * n + i)]
    return outward(new_mesh("ribbon", verts, faces))


def boolean(obj, cutter, operation):
    mod = obj.modifiers.new("cut", "BOOLEAN")
    mod.operation, mod.object = operation, cutter
    mod.solver = "MANIFOLD"
    kit.apply_modifiers(obj)
    if not obj.data.polygons:
        raise RuntimeError(f"nothing left after {operation} of {obj.name}")
    bpy.data.objects.remove(cutter)
    return obj


def lathe(name, profile, centre, material, segments=48):
    """Turns a (radius, y) profile around a wheel's axle."""
    c, n = Vector(centre), len(profile)
    verts = [c + Vector((r * math.cos(a), y, r * math.sin(a)))
             for a in (2 * math.pi * i / segments for i in range(segments)) for r, y in profile]
    faces = [(i * n + k, i * n + k + 1, ((i + 1) % segments) * n + k + 1, ((i + 1) % segments) * n + k)
             for i in range(segments) for k in range(n - 1)]
    return kit.finish(outward(new_mesh(name, verts, faces)), name, material)


# --- the body surface ------------------------------------------------------

class Shell:
    def __init__(self, s):
        self.s = s
        self.front, self.rear = s["front"], s["rear"]
        self.top = curve(s["top"], s.get("soft", 0.06))
        self.belt = curve(s["belt"], 0.12)
        self.bottom = curve(s["bottom"], 0.08)
        self.plan = curve(s["plan"], 0.16)
        self.nose = curve(s["nose"], 0.035, 0, 2.5)
        self.tail = curve(s["tail"], 0.035, 0, 2.5)
        # How far the side is inside the widest point, from sill (0) to window line (1).
        self.side = curve(s.get("side", [(0, 0.075), (0.1, 0.03), (0.3, 0.018), (0.5, 0.016), (0.68, 0.012),
                                         (0.77, -0.006), (0.82, 0.01), (1, 0.035)]), 0.018, -1, 2, 0.002)
        self.surface = self.build()
        mesh = self.surface.data
        self.normals = np.array([v.vector for v in mesh.vertex_normals])
        self.verts = np.array([v.co for v in mesh.vertices])
        self.faces = [tuple(p.vertices) for p in mesh.polygons]
        self.tree = BVHTree.FromPolygons([Vector(v) for v in self.verts], self.faces)

    # Heights of a cross-section
    def crown(self, x):
        return self.s.get("crown", 0.045)

    def corner(self, x):
        cabin = smoothstep(self.top(x) - self.belt(x), 0.08, 0.3)
        return 0.05 + (self.s.get("roof_round", 0.09) - 0.05) * cabin

    def wall_top(self, x):
        return self.top(x) - self.crown(x) - self.corner(x)

    def half_width(self, x, z):
        s, w = self.s, self.plan(x)
        low = self.bottom(x)
        belt = min(self.belt(x), self.wall_top(x) - 0.012)
        cabin = smoothstep(self.top(x) - self.belt(x), 0.08, 0.3)
        u = (z - low) / (belt - low)
        inside = self.side(np.clip(u, 0, 1))
        over = np.maximum(z - belt, 0)
        inside = inside + cabin * (np.minimum(over / 0.02, 1) * 0.016 + over * s.get("tumble", 0.32)) + (1 - cabin) * over * 0.5
        flare = 0
        for ax in s["axles"]:
            r = np.hypot(x - ax, z - s["wheel"])
            flare = flare + s.get("flare", 0.022) * np.exp(-(np.maximum(r - s["arch"], 0) / 0.085) ** 2)
        return w - inside + flare

    def section(self, x, inset=0.0):
        """Half a cross-section, from the middle of the floor, up the side, to the middle of the roof."""
        low, z1, ztop = self.bottom(x), self.wall_top(x), self.top(x)
        belt = min(self.belt(x), z1 - 0.012)
        z = np.concatenate([low + (belt - low) * np.array([0, .02, .05, .1, .17, .25, .34, .43, .52, .6, .67, .73, .77, .81, .87, .94, 1]),
                            belt + (z1 - belt) * np.array([.06, .14, .3, .48, .66, .84, 1])])
        y = self.half_width(x, z)
        floor = [(y[0] * t, low) for t in (0, .35, .7, .93)]
        edge = ztop - self.crown(x)
        yc = float(self.half_width(x, np.array([edge]))[0])
        yd = yc - self.corner(x) * 1.5
        a, c, d = Vector((y[-1], z1)), Vector((yc, edge)), Vector((yd, ztop - self.crown(x) * (yd / yc) ** 2))
        turn = [a * (1 - t) ** 2 + c * 2 * t * (1 - t) + d * t * t for t in (.17, .33, .5, .67, .83, 1)]
        roof = [(yd * t, ztop - self.crown(x) * (yd * t / yc) ** 2) for t in (.86, .7, .52, .34, .17, 0)]
        ring = np.array(floor + list(zip(y, z)) + [tuple(p) for p in turn] + roof)
        if inset:
            ring[:, 0] = ring[:, 0] * (1 - inset / ring[:, 0].max())
            mid = (low + ztop) / 2
            ring[:, 1] = mid + (ring[:, 1] - mid) * (1 - inset / ((ztop - low) / 2))
        return ring

    def shift(self, x, y, z):
        """Bends the flat cross-sections: bowed screens and rounded ends."""
        s, a = self.s, np.abs(y) / self.plan(np.clip(x, self.rear, self.front))
        f0, f1 = max(s["axles"]), self.front
        r0, r1 = min(s["axles"]), self.rear
        wf, wr = smoothstep(x, f0 + 0.12, f1), smoothstep(-x, -r0 + 0.12, -r1)
        out = -s.get("screen_bow", 0.09) * smoothstep(x, 0, s["cowl"]) * a ** 2
        out = out - wf * (s.get("nose_bow", 0.2) * a ** 2.8 + self.nose(z))
        out = out + s.get("tail_screen_bow", 0.05) * smoothstep(-x, 0, -s["deck"]) * a ** 2
        return out + wr * (s.get("tail_bow", 0.13) * a ** 3 + self.tail(z))

    def stations(self):
        xs = np.arange(self.rear, self.front, 0.004)
        length = np.concatenate([[0], np.cumsum(np.hypot(0.004, np.diff(self.top(xs))))])
        return np.interp(np.linspace(0, length[-1], int(length[-1] / self.s.get("grid", 0.07))), length, xs)

    def build(self):
        r = self.s.get("end_round", 0.055)
        rings = []
        angles = [math.radians(a) for a in (90, 72, 54, 36, 18)]
        ends = {}
        for end, sign in ((self.rear, 1), (self.front, -1)):
            ends[end] = [(end + sign * r * (1 - math.sin(a)), r * (1 - math.cos(a))) for a in angles]
        middle = [x for x in self.stations() if self.rear + r <= x <= self.front - r]
        for x, inset in ends[self.rear] + [(x, 0) for x in middle] + ends[self.front][::-1]:
            rings.append((x, self.section(x, inset)))
        caps = {}
        for end, ring in ((0, rings[0][1]), (1, rings[-1][1])):
            mid = np.array([0, (ring[0, 1] + ring[-1, 1]) / 2])
            caps[end] = [mid + (ring - mid) * k for k in (.93, .82, .68, .52, .35, .18)]
        rings = ([(rings[0][0], c) for c in caps[0][::-1]] + rings + [(rings[-1][0], c) for c in caps[1]])
        verts = []
        for x, half in rings:
            full = np.concatenate([half, (half * [-1, 1])[-2:0:-1]])
            sx = self.shift(np.full(len(full), x), full[:, 0], full[:, 1])
            verts += list(zip(x + sx, full[:, 0], full[:, 1]))
        n, m = len(full), len(rings)
        faces = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j)
                 for i in range(m - 1) for j in range(n)]
        for start in (0, (m - 1) * n):
            ring = np.array(verts[start:start + n])
            verts.append(tuple(ring.mean(0)))
            faces += [(start + j, start + (j + 1) % n, len(verts) - 1) for j in range(n)]
        return outward(new_mesh("surface", verts, faces))

    # Pieces of the surface
    def layer(self, outer, inner):
        """A hollow shell between two distances from the surface (positive is outside)."""
        n = len(self.verts)
        verts = np.concatenate([self.verts + self.normals * outer, self.verts + self.normals * inner])
        faces = self.faces + [tuple(i + n for i in reversed(f)) for f in self.faces]
        obj = new_mesh("layer", verts, faces)
        obj.data.materials.append(kit.mat("paint"))
        return obj

    def dress(self, obj, name, material, inner=None):
        """Gives a cut piece the smooth shading of the whole body, and drops its hidden back."""
        obj.name = name
        obj.data.materials.clear()
        obj.data.materials.append(glass() if material == "glass" else kit.mat(material))
        mesh = obj.data
        if inner is not None:
            import bmesh
            bm = bmesh.new()
            bm.from_mesh(mesh)
            back = []
            for f in bm.faces:
                at = f.calc_center_median()
                near, normal, _, dist = self.tree.find_nearest(at)
                if (at - near).dot(normal) < inner + 0.0015 and f.normal.dot(normal) < -0.6:
                    back.append(f)
            bmesh.ops.delete(bm, geom=back, context="FACES")
            bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
            bm.to_mesh(mesh)
            bm.free()
        if name == "shell":  # the walls of the panel gaps are dark, or they catch the light as white lines
            mesh.materials.append(kit.mat("interior_dark"))
        normals = [None] * len(mesh.loops)
        for p in mesh.polygons:
            p.use_smooth = True
            _, normal, _, _ = self.tree.find_nearest(p.center)
            on_surface = p.normal.dot(normal) > 0.75
            p.material_index = int(name == "shell" and not on_surface)
            for li in p.loop_indices:
                n = p.normal
                if on_surface:
                    at, _, face, _ = self.tree.find_nearest(mesh.vertices[mesh.loops[li].vertex_index].co)
                    corners = self.faces[face]
                    w = poly_3d_calc([Vector(self.verts[c]) for c in corners], at)
                    n = sum((Vector(self.normals[c]) * k for c, k in zip(corners, w)), Vector()).normalized()
                normals[li] = n
        mesh.normals_split_custom_set(normals)
        return obj

    def inlay(self, cutter, material, out=0.002, depth=0.012):
        return self.dress(boolean(self.layer(out, out - depth), cutter, "INTERSECT"), material, material, out - depth)

    def hit(self, origin, direction):
        at, normal, _, _ = self.tree.ray_cast(Vector(origin), Vector(direction))
        if at is None:
            raise RuntimeError(f"no body at {origin}")
        return at, normal

    def at_side(self, x, z, sign=1):
        return self.hit((x, 3 * sign, z), (0, -sign, 0))

    def at_top(self, x, y):
        return self.hit((x, y, 4), (0, 0, -1))


# --- wheels ----------------------------------------------------------------

def wheel(centre, sign, radius, width, rim, style, dark=False):
    """One tyre and one alloy wheel. `sign` is +1 on the left side; the rim's face looks outwards."""
    c, h, bead = Vector(centre), width / 2, rim
    profile = [(bead - 0.012, -h * .8), (bead + 0.008, -h * .93), ((radius + bead) / 2, -h * 1.0), (radius - 0.03, -h * .95),
               (radius - 0.008, -h * .82), (radius, -h * .66)]
    for g in (-.36, 0, .36):  # three grooves around the tread
        profile += [(radius, h * g - .008), (radius - .008, h * g - .005), (radius - .008, h * g + .005), (radius, h * g + .008)]
    profile += [(r, -y) for r, y in profile[5::-1]]
    tyre = lathe("tyre", profile, c, "rubber", 56)
    metal = "alloy_dark" if dark else "alloy"
    out = sign * h * 0.86
    bits = [lathe("barrel", [(bead - .002, sign * h * .9), (bead - .004, out + sign * .004), (bead - .02, out), (bead - .028, out - sign * .02),
                             (bead - .034, -out * .7), (bead - .004, -out)], c, metal, 56)]
    face = out - sign * 0.012

    def spoke(angle, r0, r1, w0, w1, drop=0.03, lean=0.0, material=metal):
        """A tapered bar from hub to rim that dips towards the middle."""
        sections = [(r0, w0, -drop), (r0 + (r1 - r0) * .35, w0 * .55 + w1 * .45, -drop * .35), (r1, w1, 0)]
        verts, faces = [], []
        for k, (r, w, d) in enumerate(sections):
            a = angle + lean * k / 2
            along, across = Vector((math.cos(a), 0, math.sin(a))), Vector((-math.sin(a), 0, math.cos(a)))
            for y, side in ((-.024, -1), (-.004, -1), (0, -.72), (0, .72), (-.004, 1), (-.024, 1)):
                verts.append(c + along * r + across * w / 2 * side + Vector((0, face + sign * (y + d), 0)))
        for k in range(2):
            faces += [(k * 6 + j, k * 6 + (j + 1) % 6, k * 6 + 6 + (j + 1) % 6, k * 6 + 6 + j) for j in range(6)]
        faces += [tuple(range(6)), tuple(range(12, 18))]
        return kit.finish(outward(new_mesh("spoke", verts, faces)), "spoke", material)

    end = bead - 0.018
    turn = 2 * math.pi
    if style == "five":
        bits += [spoke(turn * i / 5 + .31, .035, end, .075, .06) for i in range(5)]
    elif style == "double":
        bits += [spoke(turn * i / 5 + .31 + d, .035, end, .034, .03) for i in range(5) for d in (-.13, .13)]
    elif style == "split":
        bits += [spoke(turn * i / 5 + .31, .035, end, .045, .024, lean=d) for i in range(5) for d in (-.24, .24)]
    elif style == "multi":
        bits += [spoke(turn * i / 10, .035, end, .03, .028) for i in range(10)]
    elif style == "turbine":
        bits += [spoke(turn * i / 9, .035, end, .035, .07, .018, lean=.3) for i in range(9)]
    elif style == "aero":  # a closed cover with slots, as on electric cars
        bits.append(lathe("cover", [(.03, face - sign * .02), (bead * .55, face - sign * .008), (bead * .6, face - sign * .014)], c, metal, 48))
        bits += [spoke(turn * i / 5 + .31, bead * .5, end, .15, .2, .01) for i in range(5)]
    elif style == "steel":
        bits.append(lathe("cover", [(.03, face - sign * .03), (bead * .45, face - sign * .03), (bead * .62, face - sign * .012), (end, face - sign * .02)], c, metal, 48))
        bits += [kit.rod("hole", c + Vector((math.cos(a) * bead * .72, face - sign * .03, math.sin(a) * bead * .72)),
                         c + Vector((math.cos(a) * bead * .72, face - sign * .008, math.sin(a) * bead * .72)), .02, "cladding", 14)
                 for a in (turn * i / 10 for i in range(10))]
    bits.append(kit.rod("hub", c + Vector((0, face - sign * .06, 0)), c + Vector((0, face - sign * .018, 0)), .05, metal, 28))
    bits.append(kit.rod("cap", c + Vector((0, face - sign * .02, 0)), c + Vector((0, face - sign * .012, 0)), .03, "gloss_black", 24))
    return tyre, bits


def drum(centre, sign, width, rim):
    """A closed drum brake with cooling ribs, as on the rear wheels of some electric cars."""
    c = Vector((centre[0], centre[1] + sign * (width / 2 - .085), centre[2]))
    r = rim * .7
    bits = [lathe("drum", [(.03, sign * .03), (r * .9, sign * .03), (r, sign * .018), (r, -sign * .05), (r * .5, -sign * .05)], c, "steel", 56),
            lathe("plate", [(.03, -sign * .056), (r * 1.06, -sign * .056), (r * 1.06, -sign * .05), (.03, -sign * .05)], c, "dark_metal", 48)]
    return bits + [lathe("rib", [(r, y - .003), (r + .007, y - .003), (r + .007, y + .003), (r, y + .003)], c, "dark_metal", 48)
                   for y in (-sign * .034, -sign * .016, sign * .002)]


def brake(centre, sign, width, rim, end):
    c = Vector((centre[0], centre[1] + sign * (width / 2 - .085), centre[2]))
    side, r = Vector((0, sign, 0)), rim * (.8 if end == "front" else .74)
    lead = -1 if end == "front" else 1
    bits = [lathe("disc", [(r * .45, sign * .006), (r, sign * .006), (r, -sign * .006), (r * .45, -sign * .006)], c, "steel", 56),
            lathe("bell", [(.028, sign * .022), (r * .42, sign * .022), (r * .46, sign * .004)], c, "dark_metal", 40),
            kit.box("caliper", c + Vector((lead * r * .78, 0, r * .34)), (r * .42, .062, r * .8), "module", tilt=-lead * 24, bevel=.014)]
    bits += [kit.rod("vent", c + Vector((math.cos(a) * r * q, 0, math.sin(a) * r * q)) + side * .005,
                     c + Vector((math.cos(a) * r * q, 0, math.sin(a) * r * q)) + side * .0068, .0045, "dark_metal", 8)
             for i in range(20) for a, q in ((2 * math.pi * i / 20, .62 if i % 2 else .84),)]
    return bits


# --- cabin -----------------------------------------------------------------

def seat(x, y, z, width=.48, bench=False, tall=.55):
    """The upper half of a seat; the lower half is below the window line and never seen."""
    back = kit.loft("back", [(0, 0, width * .42, .035), (.05, 0, width * .5, .07), (.4, 0, width * .47, .062), (.56, 0, width * .4, .05), (.6, 0, width * .3, .025)], "interior", 12)
    back.rotation_euler = (0, math.radians(-90 - 14), 0)
    back.location = (x, y, z)
    back.scale.x = (tall - .02) / .6
    bits = [back]
    for hy in ((-.4, .4) if bench else (0,)):
        head = kit.loft("head", [(0, 0, .1, .03), (.03, 0, .13, .05), (.13, 0, .12, .045), (.16, 0, .08, .02)], "interior", 10)
        head.rotation_euler = (0, math.radians(-90 - 10), 0)
        head.location = (x - .165, y + hy, z + tall)
        bits += [head] + [kit.rod("post", (x - .13, y + hy + d, z + tall - .12), (x - .165, y + hy + d, z + tall + .04), .007, "steel", 8) for d in (-.045, .045)]
    return bits


def cabin(s, shell):
    x, z = s["cowl"], float(shell.belt(s["cowl"] - .5))
    half = float(shell.half_width(x - .5, np.array([z]))[0]) - .07
    dash = s["dash"]
    bits = [kit.box("shelf", (dash + .22, 0, z - .07), (.62, 2 * half - .06, .12), "interior_dark", bevel=.05),
            kit.box("tray", (s["seats"][-1] - .3, 0, z - .12), (.6, 2 * half - .1, .05), "interior_dark", bevel=.02),
            kit.box("console", (dash - .45, 0, z - .2), (.7, .22, .1), "interior_dark", bevel=.03)]
    left = .36
    wheel_at = Vector((dash - .2, left, z + .02))
    bpy.ops.mesh.primitive_torus_add(location=wheel_at, rotation=(0, math.radians(-64), 0), major_radius=.18, minor_radius=.014, major_segments=36, minor_segments=8)
    bits.append(kit.finish(bpy.context.object, "steering", "gloss_black"))
    bits += [kit.rod("column", wheel_at, wheel_at + Vector((.22, 0, -.09)), .03, "interior_dark"),
             kit.box("spokes", wheel_at, (.02, .33, .035), "interior_dark", tilt=-64 + 90, bevel=.008)]
    for y in (-left, left):
        bits += seat(s["seats"][0], y, z - .2, tall=s.get("seat_tall", .55))
    for sx in s["seats"][1:]:
        bits += seat(sx, 0, z - .2, 1.2, True, s.get("seat_tall", .55) - .05)
    return bits


# --- a whole car -----------------------------------------------------------

def engine(x, top):
    """Under the bonnet, seen only when the app fades the body to show the oil filter."""
    z = top - .34
    bits = [kit.box("block", (x, 0, z - .1), (.36, .62, .3), "dark_metal", bevel=.03),
            kit.box("cover", (x - .02, 0, z + .1), (.4, .56, .09), "gloss_black", bevel=.03),
            kit.box("sump", (x, 0, z - .29), (.3, .5, .1), "steel", bevel=.03),
            kit.box("gearbox", (x - .02, .42, z - .15), (.3, .24, .26), "steel", bevel=.06)]
    bits += [kit.rod("intake", (x + .12, y, z + .08), (x + .22, y, z - .02), .028, "gloss_black") for y in (-.21, -.07, .07, .21)]
    kit.join("engine", *bits)
    at = Vector((x + .2, -.17, z - .14))
    kit.join("oil_filter", kit.rod("can", at, at + Vector((.13, 0, -.03)), .052, "alloy", 28),
             kit.rod("seat", at - Vector((.03, 0, 0)), at + Vector((.012, 0, 0)), .06, "dark_metal", 28),
             kit.rod("cap", at + Vector((.13, 0, -.03)), at + Vector((.15, 0, -.034)), .04, "steel", 6))


def build_car(s):
    """Builds every object except the electronics, which build_vehicles.add_car_parts adds."""
    sh = Shell(s)
    parts, cuts = [], []
    body = sh.layer(0, -0.022)
    front, rear = max(s["axles"]), min(s["axles"])
    R, zw = s["arch"], s["wheel"]
    kind = s.get("trim", "gloss_black")

    def cut(cutter):
        cuts.append(cutter)

    def both(outline, make):
        """Runs `make` for the left and the right side of the car (outline in the side view)."""
        for lo, hi in ((.25, 1.6), (-1.6, -.25)):
            make(outline, lo, hi)

    def ends(outline):
        """A front or rear view outline, and its mirror image."""
        return (outline, mirrored(outline))

    # Side windows: between the pillars, just above the window line.
    top_of = lambda x: float(sh.wall_top(x)) + .012
    base_of = lambda x: float(sh.belt(x)) + .028
    a0, a1, d1, d0 = s["windows"]  # x at: front bottom, front top, rear top, rear bottom
    xs_top, xs_low = np.linspace(a1, d1, 14), np.linspace(d0, a0, 14)
    raw = [(x, top_of(x)) for x in xs_top] + [(x, base_of(x)) for x in xs_low]
    radii = [0.0] * len(raw)
    radii[0], radii[13], radii[14], radii[-1] = .05, s.get("rear_corner", .07), s.get("rear_corner", .07), .02
    outline = rounded(raw, radii)
    both(outline, lambda o, lo, hi: parts.append(sh.inlay(ribbon(offset(o, .004), .02, "side", lo, hi, True), kind, .003, .02)))
    both(outline, lambda o, lo, hi: cut(prism(o, "side", lo, hi)))
    windows = []
    both(outline, lambda o, lo, hi: windows.append(sh.inlay(prism(offset(o, .003), "side", lo, hi), "glass", -.006, .006)))
    for x, lean, width in s["pillars"]:
        z0, z1 = base_of(x) - .02, top_of(x) + .02
        post = [(x + width / 2, z0), (x + width / 2 + lean, z1), (x - width / 2 + lean, z1), (x - width / 2, z0)]
        both(post, lambda o, lo, hi: parts.append(sh.inlay(prism(o, "side", lo, hi), "gloss_black", 0, .014)))

    # Windscreen and rear window, seen from the end. Their sides follow the pillars.
    def screen(x_low, x_high, margin):
        rows = []
        for x in np.linspace(x_low, x_high, 9):
            edge = float(sh.top(x) - sh.crown(x))
            rows.append((float(sh.half_width(x, np.array([edge]))[0]) - margin, float(sh.top(x)), sh.crown(x)))
        arc = lambda w, z, c, k: [(w * t, z - c * t * t * .8) for t in np.linspace(k, -k, 11)]
        w0, z0, c0 = rows[0]
        w1, z1, c1 = rows[-1]
        right = [(w, z - c * .8) for w, z, c in rows[1:-1]]
        pts = arc(w1, z1, c1, 1) + [(-w, z) for w, z in right[::-1]] + arc(w0, z0, c0, 1)[::-1] + right
        n = len(pts)
        radii = [0.0] * n
        for i in (0, 10, 10 + len(right) + 1, 20 + len(right) + 1):
            radii[i] = .05
        return rounded(pts, radii)

    for (low, high), lo, hi in ((s["screen_front"], .02, 3), (s["screen_rear"], -3, -.3)):
        if low is None:
            continue
        o = screen(low, high, .075)
        parts.append(sh.inlay(ribbon(offset(o, 0), .022, "end", lo, hi, True), "gloss_black", .001, .02))
        cut(prism(o, "end", lo, hi))
        windows.append(sh.inlay(prism(offset(o, .003), "end", lo, hi), "glass", -.006, .006))

    if s.get("back_window"):
        o = s["back_window"]
        cut(prism(o, "end", -3, sh.rear + .5))
        windows.append(sh.inlay(prism(offset(o, .003), "end", -3, sh.rear + .5), "glass", -.006, .006))
        parts.append(sh.inlay(ribbon(o, .022, "end", -3, sh.rear + .5, True), "gloss_black", .001, .02))

    # Wheel arches.
    for ax in s["axles"]:
        both(ellipse(ax, zw, R, n=64), lambda o, lo, hi: cut(prism(o, "side", lo, hi)))

    # Panel gaps: doors, bonnet, tailgate, charging or fuel flap.
    gap = .009
    sill = float(sh.bottom(0)) + s.get("sill", .13)
    d = s["doors"]
    bz = lambda x: float(sh.belt(x)) + .012
    rear_foot = rear + math.sqrt(max((R + .05) ** 2 - (zw + .12 - zw) ** 2, 0))
    path = fillet([(d[0], bz(d[0])), (d[0] - .015, .62), (d[0] - .05, sill), (max(rear_foot, d[-1]) + .03, sill),
                   (max(rear_foot, d[-1] + .02), zw + .16), (d[-1], zw + R + .1), (d[-1] - .01, bz(d[-1]))], .08)
    both(path, lambda o, lo, hi: cut(ribbon(o, gap, "side", lo, hi)))
    for x in d[1:-1]:
        both([(x, bz(x)), (x - .005, .7), (x + .01, sill)], lambda o, lo, hi: cut(ribbon(o, gap, "side", lo, hi)))
    x0, x1 = s["bonnet"]
    y0 = float(sh.half_width(x0, np.array([sh.top(x0) - .05]))[0]) - .055
    y1 = float(sh.half_width(x1, np.array([sh.top(x1) - .05]))[0]) - .13
    cut(ribbon(fillet([(x0, y0), (x1 - .22, y1 + .02), (x1, y1 - .2), (x1 + .02, 0), (x1, -y1 + .2), (x1 - .22, -y1 - .02), (x0, -y0)], .12), gap, "top", .5, 1.6))
    if s.get("gate"):
        w0, z0, w1, z1 = s["gate"]
        cut(ribbon(rounded([(w0, z0), (w1, z1), (-w1, z1), (-w0, z0)], .06), gap, "end", -3, s.get("gate_x", rear - .1), True))
    for path in s.get("side_gaps", ()):
        both(fillet(path, .06), lambda o, lo, hi: cut(ribbon(o, gap, "side", lo, hi)))
    if s.get("split_gate"):
        z0, z1 = s["split_gate"]
        cut(ribbon([(0, z0), (0, z1)], gap, "end", -3, sh.rear + .5))
    if s.get("flap"):
        x, z = s["flap"]
        cut(ribbon(rounded([(x - .08, z - .07), (x + .08, z - .07), (x + .08, z + .07), (x - .08, z + .07)], .03), .005, "side", -1.6, -.3, True))

    # Lamps, grilles, plates and cladding from the car's own list.
    lights = []
    for item in s["details"]:
        # The headlights are an object of their own, so the app can point at them.
        is_light = item["at"] == "front" and any(strip["mat"] == "lamp" for strip in item.get("strips", ()))
        group = lights if is_light else parts
        o, reach = item["shape"], item.get("reach", .42)
        end = (sh.front - reach, 3.2) if item["at"] == "front" else (-3.2, sh.rear + reach)
        for shape in (ends(o) if item.get("pair") else (o,)):
            if item.get("hole", True):
                cut(prism(offset(shape, .002), "end", *end))
            group.append(sh.inlay(prism(shape, "end", *end), item["mat"], item.get("out", .002), .014))
            for strip in item.get("strips", ()):
                strip_shape = strip["shape"] if shape is o else mirrored(strip["shape"])
                group.append(sh.inlay(prism(strip_shape, "end", *end), strip["mat"], strip.get("out", .004), .008))
    if s.get("cladding"):
        band = s["cladding"]
        for ax in s["axles"]:
            arc = [(ax + (R + band / 2 - .004) * math.cos(a), zw + (R + band / 2 - .004) * math.sin(a))
                   for a in np.linspace(math.radians(-32), math.radians(212), 48)]
            both(arc, lambda o, lo, hi: parts.append(sh.inlay(ribbon(o, band, "side", lo, hi), "cladding", .009, .022)))
        low = float(sh.bottom(0)) - .05
        top = float(sh.bottom(0)) + s.get("clad_sill", .12)
        both([(rear + R - .02, low), (front - R + .02, low), (front - R - .01, top), (rear + R + .01, top)],
             lambda o, lo, hi: parts.append(sh.inlay(prism(o, "side", lo, hi), "cladding", .008, .02)))

    for cutter in cuts:
        boolean(body, cutter, "DIFFERENCE")
    sh.dress(body, "shell", "paint", -.022)
    parts.append(body)

    # Behind the gaps and arches: a dark inner body, open where the wheels are.
    inner = {**s, "top": [(x, min(z, float(sh.belt(x)) - .045)) for x, z in s["top"]], "plan": [(x, w - .03) for x, w in s["plan"]],
             "bottom": [(x, z + .02) for x, z in s["bottom"]], "front": sh.front - .03, "rear": sh.rear + .03, "flare": 0, "grid": .16}
    xs = np.linspace(sh.rear, sh.front, 60)
    inner["top"] = [(x, float(min(sh.top(x) - .035, sh.belt(x) - .05))) for x in xs]
    liner = Shell(inner).surface
    for ax in s["axles"]:
        for lo, hi in ((.42, 1.6), (-1.6, -.42)):
            boolean(liner, prism(ellipse(ax, zw, R + .012, n=40), "side", lo, hi), "DIFFERENCE")
    parts.append(kit.finish(liner, "liner", "interior_dark"))
    parts += cabin(s, sh)

    # Mirrors, handles, wipers, rails.
    mx, mz = s["mirror"]
    for sign in (1, -1):
        at, _ = sh.at_side(mx, mz - .06, sign)
        c = at + Vector((-.01, sign * .13, .075))
        cap = kit.loft("mirror", [(.075, 0, .03, .025), (.06, 0, .075, .052), (.02, 0, .098, .068), (-.035, 0, .1, .07), (-.05, 0, .092, .063)], "paint", 24)
        cap.location = c
        parts += [cap, kit.box("mirror_glass", c + Vector((-.052, 0, 0)), (.006, .165, .105), "steel", bevel=.002),
                  kit.box("mirror_base", c + Vector((.005, 0, -.055)), (.085, .13, .03), "gloss_black", bevel=.012),
                  kit.rod("mirror_arm", at - Vector((0, sign * .02, 0)), c + Vector((0, -sign * .03, -.055)), .017, "gloss_black")]
        for x in d[1:]:
            hx, hz = x + .13, float(sh.belt(x)) - .1
            at, normal = sh.at_side(hx, hz, sign)
            if s.get("flush_handles"):
                o = rounded([(hx - .1, hz - .014), (hx + .1, hz - .014), (hx + .1, hz + .014), (hx - .1, hz + .014)], .013)
                parts.append(sh.inlay(prism(o, "side", *((.25, 1.6) if sign > 0 else (-1.6, -.25))), "gloss_black", .0015, .008))
            else:
                parts.append(kit.box("handle", at + normal * .013, (.2, .034, .026), "paint", bevel=.008))
    if s["screen_front"][0] is not None:
        for y0, y1 in ((-.55, .02), (.08, .62)):
            path = [sh.at_top(s["cowl"] - .02 - .05 * t, y0 + (y1 - y0) * t)[0] + Vector((0, 0, .012)) for t in np.linspace(0, 1, 6)]
            parts.append(kit.tube("wiper", path, .006, "gloss_black"))
    if s.get("rails"):
        x0, x1, inset = s["rails"]
        for sign in (1, -1):
            line = []
            for t in np.linspace(0, 1, 9):
                x = x0 + (x1 - x0) * t
                y = sign * (float(sh.half_width(x, np.array([sh.top(x) - sh.crown(x)]))[0]) - inset)
                line.append(sh.at_top(x, y)[0] + Vector((0, 0, .038 * min(1, 9 * t * (1 - t)) - .004)))
            parts.append(kit.tube("rail", line, .013, s.get("rail_mat", "steel")))
    if s.get("spoiler"):
        x, length, half = s["spoiler"]
        z = float(sh.top(x))
        wing = kit.loft("spoiler", [(x + .08, z - .012, half * .96, .02), (x, z - .008, half, .018), (x - length * .6, z - .02, half * .98, .014), (x - length, z - .034, half * .93, .007)],
                        s.get("spoiler_mat", "paint"), 32, 5)
        parts.append(wing)
    parts += s["extra"](sh) if s.get("extra") else []
    bpy.data.objects.remove(sh.surface)

    # Wheels. The app highlights tyres and brakes, and takes the rims off to show the brakes.
    for end, ax in (("front", front), ("rear", rear)):
        tyres, rims, brakes = [], [], []
        for sign in (1, -1):
            c = (ax, sign * s["track"], zw)
            tyre, rim = wheel(c, sign, zw, s["tyre"], s["rim"], s["style"], s.get("dark_rims", False))
            tyres.append(tyre)
            rims += rim
            brakes += (drum(c, sign, s["tyre"], s["rim"]) if end == "rear" and s.get("rear_drums")
                       else brake(c, sign, s["tyre"], s["rim"], end))
        kit.join(f"tyre_{end}", *tyres)
        kit.join(f"rims_{end}", *rims)
        kit.join(f"brake_{end}", *brakes)
    kit.join("windows", *windows)
    kit.join("body", *parts)
    kit.join("headlight", *lights)
    if not s.get("electric"):  # no engine and no oil filter: the app must not offer one
        engine(front, float(sh.top(front)))
