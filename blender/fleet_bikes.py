"""Our own motorcycle and scooter types. Shapes come from bike_kit.py. No real bike is copied."""
import math

from mathutils import Vector as V

import build_vehicles as shop
from bike_kit import (Fork, axle, box, chain, crankcase, cylinder, disc, exhaust, foot_controls, handlebar, hull,
                      indicators, join, kit, lathe, pair, pipe, plate_holder, radiator, rider_parts, rim, rod, shock,
                      side_stand, skin, swingarm, tyre)


def running_gear(front, rear, fork, wheel, sizes, discs=(.15, .12), twin_discs=True, caliper="dark_metal", rim_colour="dark_metal", knobby=False, rear_side=-1):
    """Wheels, tyres, brakes and axles. `sizes` is (radius, width, rim radius) for front and rear.
    `rear_side` is the side of the rear disc: -1 right, 1 left."""
    for end, c, (r, w, rr) in (("front", front, sizes[0]), ("rear", rear, sizes[1])):
        tyre(f"tyre_{end}", c, r, w, rr, knobby)
        rim(f"wheel_{end}", c, rr, w, wheel, rim_colour)
    y = .068
    bits = disc(front, 1, discs[0], -1, caliper, y)
    if twin_discs:
        bits += disc(front, -1, discs[0], -1, caliper, y)
    join("brake_front", *bits)
    join("brake_rear", *disc(rear, rear_side, discs[1], 1, "dark_metal", .078))
    axle("axle_front", front, fork.half + .03)
    axle("axle_rear", rear, .15)


def lamp_round(c, r, material="dark_metal"):
    c = V(c)
    shell = hull("shell", [(c.x - .1, c.z - r * .35, c.x - .1, c.z + r * .35, r * .35), (c.x - .06, c.z - r * .85, c.x - .06, c.z + r * .85, r * .85), (c.x, c.z - r, c.x, c.z + r, r), (c.x + .02, c.z - r, c.x + .02, c.z + r, r)], material, "round", 4)
    front = c.x + .021
    return join("headlight", shell, rod("ring", (front - .008, 0, c.z), (front + .006, 0, c.z), r * 1.03, "steel", 40), rod("lens", (front, 0, c.z), (front + .009, 0, c.z), r * .9, "lamp", 40),
                rod("bar", (front + .004, -r * .8, c.z), (front + .004, r * .8, c.z), .006, "gloss_black", 8))


def tail_lamp(x, z, w=.05, lean=0):
    return [box("lamp", (x, 0, z), (.03, w * 2, .026), "red_lens", tilt=lean, bevel=.008), box("strip", (x - .015, 0, z), (.004, w * 1.7, .008), "red_lens", tilt=lean, bevel=.001)]


def fender_front(front, r, half, start, end, material="paint", stay=True, fork=None):
    bits = [kit.mudguard("guard", V(front), r + .022, start, end, half, material)]
    if stay and fork:
        for s in (1, -1):
            bits.append(rod("stay", fork.at(.12, s * (fork.half - .012)), fork.at(r + .012, s * half * .9), .009, "dark_metal", 10))
    return join("mudguard_front", *bits)


def frame_tubes(head, pivot, wide=.11, style="beam"):
    h, p = V(head), V(pivot)

    def side(s):
        if style == "trellis":
            top = [h + V((0, s * .03, 0)), h.lerp(p, .45) + V((.02, s * wide, .1)), p + V((.0, s * wide, .1))]
            low = [h + V((.0, s * .03, -.1)), h.lerp(p, .45) + V((.0, s * wide, -.04)), p + V((.0, s * wide, 0))]
            got = [pipe(top, .014, "dark_metal"), pipe(low, .014, "dark_metal"), rod("web", top[2], low[2], .012, "dark_metal", 10)]
            for a, b in ((.25, .45), (.45, .65), (.65, .85)):
                t = lambda pts, u: pts[0].lerp(pts[1], u * 2) if u < .5 else pts[1].lerp(pts[2], u * 2 - 1)
                got.append(rod("web", t(top, a), t(low, b), .01, "dark_metal", 10))
            return got
        beam = hull("beam", [(h.x - .02, h.z - .1, h.x + .02, h.z + .0, .018), (h.x * .55 + p.x * .45, h.z * .55 + p.z * .45 + .02, h.x * .5 + p.x * .5, h.z * .5 + p.z * .5 + .13, .02),
                             (p.x + .02, p.z + .1, p.x - .02, p.z + .2, .02), (p.x + .02, p.z - .05, p.x - .05, p.z + .05, .018)], "dark_metal", "case", 5, y=0)
        for v in beam.data.vertices:  # spread the beam outwards from the steering head
            t = min(1, max(0, (h.x - v.co.x) / max(h.x - p.x, .01)))
            v.co.y += s * (.035 + (wide - .035) * min(1, t * 2.4))
        return [beam]
    return pair(side) + [rod("head", h + V((.012, 0, -.13)), h + V((-.035, 0, .02)), .034, "dark_metal", 20)]


def subframe(front, back, y0=.1, y1=.06, r=.011):
    f, b = V(front), V(back)
    return pair(lambda s: [pipe([f + V((0, s * y0, 0)), f.lerp(b, .5) + V((0, s * (y0 + y1) / 2, .01)), b + V((0, s * y1, 0))], r, "dark_metal"),
                           pipe([f + V((.02, s * y0, -.2)), f.lerp(b, .45) + V((0, s * (y0 + y1) / 2, -.06)), b + V((.08, s * y1, -.012))], r, "dark_metal")])


def side_case(x, z, y, size=(.42, .3, .2), material="alloy", lid="cladding"):
    """A pannier on each side of the back wheel."""
    l, h, w = size

    def side(s):
        c = V((x, s * (y + w / 2), z))
        return [hull("case", [(x - l / 2, z - h * .36, x - l / 2, z + h * .46, w * .46), (x - l * .44, z - h * .46, x - l * .44, z + h * .5, w / 2), (x + l * .3, z - h * .5, x + l * .42, z + h * .5, w / 2), (x + l * .4, z - h * .4, x + l * .5, z + h * .44, w * .44)], material, "case", 4, y=c.y),
                box("seam", c + V((0, s * .0, h * .27)), (l * 1.0, w * 1.02, .012), lid, bevel=.003), box("latch", c + V((.06, s * w * .51, h * .24)), (.05, .012, .05), lid), box("latch", c + V((-.1, s * w * .51, h * .24)), (.05, .012, .05), lid),
                rod("rack", (x + l * .3, s * (y - .03), z + h * .3), (x - l * .3, s * (y - .03), z + h * .3), .009, "dark_metal", 10)]
    return pair(side)


# --- the types -------------------------------------------------------------

def twin():
    """Light naked bike, like Yamaha MT-07 or Honda CB 750 Hornet."""
    F, R = (.70, 0, .3), (-.70, 0, .315)
    fork = Fork(F, 24.5, .74)
    fork.build(upper="dark_metal")
    running_gear(F, R, fork, "five", ((.3, .12, .216), (.315, .18, .216)))
    head, P = fork.head(.72), (-.2, .43)
    join("frame", *frame_tubes(head, (P[0], 0, P[1])), *subframe((-.12, 0, .74), (-.62, 0, .83)), *foot_controls(-.2, .37, back=(-.36, .47)), *side_stand(-.05, .27))
    join("swingarm", *swingarm((P[0], 0, P[1]), R), *shock((-.33, 0, .42), (-.2, 0, .66)))
    chain(P, R)
    block, port, _ = cylinder((.09, 0, .47), 20, .31, .27, .17)
    join("engine", *crankcase(.03, .4), *block, *radiator((.405, 0, .57), (.3, .26), -14), *pair(lambda s: skin("duct", [[(.36, .16, .7), (.32, .19, .56), (.3, .16, .42)], [(.22, .17, .68), (.22, .175, .56), (.24, .15, .44)]], "cladding", both=False) if s > 0 else []),
         *pair(lambda s: skin("duct", [[(.36, -.16, .7), (.32, -.19, .56), (.3, -.16, .42)], [(.22, -.17, .68), (.22, -.175, .56), (.24, -.15, .44)]], "cladding", both=False) if s < 0 else []))
    exhaust([(port.x + .085, y, port.z - .02) for y in (-.055, .055)], (-.17, -.1, .2), (-.42, -.165, .36), (.052, .3))
    join("tank", hull("tank", [(.33, .85, .31, .915, .05), (.3, .81, .27, .96, .12), (.18, .79, .14, 1.0, .152), (.02, .79, -.02, .975, .13), (-.08, .79, -.1, .9, .085), (-.12, .8, -.13, .85, .05)], "paint"),
         *skin("shroud", [[(.44, .12, .86), (.3, .165, .93), (.12, .15, .93)], [(.42, .165, .78), (.28, .195, .8), (.1, .155, .83)], [(.34, .15, .68), (.25, .165, .69), (.12, .14, .75)]], "paint", crease=True),
         *skin("intake", [[(.41, .172, .8), (.33, .192, .82)], [(.36, .165, .725), (.3, .184, .74)]], "gloss_black", .012),
         rod("cap", (.12, 0, .995), (.115, 0, 1.012), .036, "steel", 28))
    join("seat", hull("seat", [(-.07, .86, -.07, .9, .05), (-.12, .81, -.13, .875, .085), (-.27, .79, -.27, .835, .13), (-.4, .81, -.4, .862, .125), (-.5, .845, -.48, .905, .105), (-.66, .87, -.65, .925, .08), (-.71, .885, -.7, .92, .05)], "black_seat", "seat"))
    join("tail", hull("tail", [(-.12, .77, -.12, .81, .09), (-.3, .755, -.3, .81, .125), (-.5, .79, -.5, .86, .11), (-.7, .85, -.7, .893, .07), (-.77, .875, -.76, .898, .035)], "paint", "wedge"), *tail_lamp(-.755, .878), *plate_holder((-.68, 0, .85), (-.88, 0, .69)))
    join("mudguard_rear", kit.mudguard("hugger", V(R), .335, 40, 130, .08, "cladding"))
    fender_front(F, .3, .066, 50, 150, fork=fork)
    x = .53
    join("headlight", hull("shell", [(x - .1, .8, x - .12, .93, .08), (x - .03, .775, x - .06, .95, .105), (x + .03, .8, x - .01, .92, .085), (x + .045, .825, x + .015, .89, .06)], "paint", "round"),
         box("lens", (x + .018, 0, .85), (.03, .115, .05), "lamp", tilt=-20, bevel=.012), *[box("brow", (x - .012, s * .05, .912), (.04, .075, .012), "drl", tilt=-20, turn=-s * 14, bevel=.003) for s in (1, -1)],
         *indicators((x - .08, .09, .84), (-.775, .02, .765)), *skin("fly", [[(x - .0, 0, .925), (x - .005, .05, .92), (x - .03, .085, .9)], [(x - .08, 0, 1.02), (x - .085, .05, 1.01), (x - .1, .08, .98)]], "screen_glass", .004, clear=True))
    handlebar((.375, 0, 1.01), mirrors="square")
    rider_parts(shop, (.44, 0, 1.05), (.33, -.2, 1.09), (-.03, 0, .735), (-.6, 0, .92))


def moved(rows, dx=0.0, dy=0.0, dz=0.0):
    return [[(x + dx, y + (dy if y else 0), z + dz) for x, y, z in r] for r in rows]


def engine_guard(x, z, w=.24):
    """Crash bars around the engine."""
    return pair(lambda s: [pipe([(x + .16, s * .06, z + .26), (x + .17, s * w, z + .18), (x + .1, s * (w + .03), z - .02), (x + .06, s * w, z - .13), (x + .02, s * .08, z - .17)], .0125, "steel"),
                           pipe([(x + .14, s * (w + .02), z + .08), (x - .02, s * w, z + .1), (x - .14, s * .13, z + .12)], .0125, "steel")])


def bash_plate(x, z, half=.13, material="alloy"):
    return skin("bash", [[(x + .27, 0, z + .13), (x + .25, half * .9, z + .14)], [(x + .22, 0, z - .03), (x + .2, half * .95, z - .01)], [(x + .1, 0, z - .1), (x + .1, half, z - .075)], [(x - .2, 0, z - .1), (x - .2, half * .9, z - .08)]], material, .005)


def rack(x0, x1, z, half=.1):
    bits = [pipe([(x0, .06, z - .05), (x0 - .04, half, z), (x1 + .04, half, z + .01), (x1, half * .55, z + .012), (x1, -half * .55, z + .012), (x1 + .04, -half, z + .01), (x0 - .04, -half, z), (x0, -.06, z - .05)], .009, "dark_metal")]
    return bits + [rod("bar", (x, -half, z + .004), (x, half, z + .004), .007, "dark_metal", 10) for x in (x0 - .07, (x0 + x1) / 2)]


def rally():
    """Slim long-distance enduro, like Yamaha Tenere 700."""
    F, R = (.80, 0, .345), (-.79, 0, .335)
    fork = Fork(F, 27, .97, half=.105)
    fork.build(upper="gold", guard="cladding")
    running_gear(F, R, fork, "wire", ((.345, .095, .268), (.335, .15, .228)), discs=(.141, .12), rim_colour="dark_metal", knobby=True)
    head, P = fork.head(.93), (-.2, .5)
    join("frame", *frame_tubes(head, (P[0], 0, P[1]), style="trellis"), *subframe((-.12, 0, .83), (-.68, 0, .91)), *foot_controls(-.17, .42, back=(-.38, .52)), *side_stand(-.05, .34), *rack(-.6, -.86, .975))
    join("swingarm", *swingarm((P[0], 0, P[1]), R, drop=.02), *shock((-.33, 0, .47), (-.2, 0, .76)))
    chain(P, R)
    block, port, _ = cylinder((.1, 0, .54), 18, .32, .27, .17)
    join("engine", *crankcase(.03, .48, filter_at=(.2, -.05, .44)), *block, *radiator((.4, 0, .67), (.27, .25), -12))
    join("skid_plate", *bash_plate(.03, .42))
    exhaust([(port.x + .085, y, port.z - .02) for y in (-.055, .055)], (-.3, -.15, .43), (-.74, -.2, .69), (.05, .3), under=.29)
    join("tank", hull("tank", [(.35, .95, .33, 1.03, .06), (.3, .87, .27, 1.085, .13), (.16, .84, .13, 1.09, .155), (.0, .84, -.03, 1.02, .12), (-.1, .86, -.12, .97, .07), (-.13, .87, -.14, .93, .04)], "paint"),
         *skin("shroud", [[(.47, .1, .98), (.32, .16, 1.02), (.1, .15, 1.0)], [(.5, .15, .86), (.33, .215, .85), (.08, .165, .87)], [(.44, .15, .72), (.3, .2, .69), (.12, .15, .74)]], "paint", crease=True),
         *skin("stripe", [[(.5, .154, .872), (.33, .221, .862), (.1, .172, .882)], [(.485, .156, .82), (.33, .219, .8), (.1, .168, .84)]], "cream", .008, crease=True), rod("cap", (.12, 0, 1.088), (.117, 0, 1.104), .034, "steel", 28))
    join("seat", hull("seat", [(-.06, .97, -.06, 1.0, .05), (-.12, .88, -.13, .96, .08), (-.3, .87, -.3, .93, .12), (-.5, .885, -.5, .942, .115), (-.72, .91, -.71, .965, .09), (-.76, .925, -.75, .955, .05)], "black_seat", "seat"))
    join("tail", hull("tail", [(-.1, .82, -.1, .88, .08), (-.35, .81, -.35, .885, .115), (-.6, .855, -.6, .92, .1), (-.82, .905, -.81, .945, .06), (-.88, .925, -.87, .945, .03)], "paint", "wedge"), *tail_lamp(-.86, .925), *plate_holder((-.8, 0, .9), (-.97, 0, .73)))
    join("mudguard_rear", hull("flap", [(-.5, .8, -.5, .84, .07), (-.75, .83, -.75, .86, .08), (-.92, .8, -.92, .825, .06)], "cladding", "box"))
    join("mudguard_front", hull("fender", [(.36, .815, .36, .85, .05), (.55, .83, .55, .865, .075), (.78, .82, .78, .852, .07), (1.0, .765, 1.0, .79, .055), (1.1, .73, 1.1, .748, .035)], "paint", "wedge"))
    x = .56
    join("headlight", *skin("mask", [[(x - .07, 0, 1.2), (x - .08, .07, 1.19), (x - .13, .115, 1.16)], [(x, 0, 1.08), (x - .02, .095, 1.07), (x - .1, .145, 1.05)], [(x + .02, 0, .95), (x, .085, .95), (x - .09, .125, .95)], [(x - .02, 0, .88), (x - .03, .05, .88), (x - .08, .08, .89)]], "paint", crease=True),
         box("panel", (x + .012, 0, 1.02), (.02, .125, .17), "gloss_black", tilt=-7, bevel=.01), *[rod("lens", (x + .018 - k * .009, s * .03, 1.06 - .075 * k * -1 - .075), (x + .03 - k * .009, s * .03, 1.06 + .075 * k - .075), .025, "lamp", 20) for s in (1, -1) for k in (0, 1)],
         *skin("screen", [[(x - .06, 0, 1.18), (x - .075, .075, 1.175), (x - .13, .12, 1.15)], [(x - .1, 0, 1.31), (x - .11, .08, 1.3), (x - .155, .115, 1.27)], [(x - .15, 0, 1.43), (x - .155, .065, 1.42), (x - .185, .09, 1.39)]], "screen_glass", .004, clear=True),
         *indicators((x - .12, .12, .98), (-.86, .02, .82)))
    handlebar((.345, 0, 1.245), half=.42, rise=.07, sweep=.08, guards="cladding", mirrors="square", brace=True)
    rider_parts(shop, (.44, 0, 1.31), (.31, -.2, 1.33), (-.02, 0, .79), (-.66, 0, .985))


def adventure():
    """Large travel enduro with cases, like Honda Africa Twin or BMW F 900 GS."""
    F, R = (.81, 0, .345), (-.80, 0, .335)
    fork = Fork(F, 27, .95, half=.11)
    fork.build(upper="dark_metal", wide=.031)
    running_gear(F, R, fork, "wire", ((.345, .1, .268), (.335, .165, .228)), discs=(.155, .128), rim_colour="gold")
    head, P = fork.head(.91), (-.21, .48)
    join("frame", *frame_tubes(head, (P[0], 0, P[1]), .12), *subframe((-.12, 0, .8), (-.66, 0, .9)), *foot_controls(-.18, .41, back=(-.38, .52)), *side_stand(-.05, .32), *rack(-.56, -.88, .985, .12))
    join("swingarm", *swingarm((P[0], 0, P[1]), R, drop=.02, material="dark_metal"), *shock((-.33, 0, .46), (-.2, 0, .74)))
    chain(P, R)
    block, port, _ = cylinder((.09, 0, .52), 16, .33, .3, .18)
    join("engine", *crankcase(.02, .46, filter_at=(.2, -.05, .42)), *block, *radiator((.42, 0, .66), (.32, .24), -12), *engine_guard(.1, .5, .27))
    join("skid_plate", *bash_plate(.02, .4))
    exhaust([(port.x + .09, y, port.z - .02) for y in (-.06, .06)], (-.3, -.155, .4), (-.7, -.2, .6), (.056, .3), under=.27, can="alloy")
    join("tank", hull("tank", [(.36, .93, .35, 1.03, .08), (.3, .85, .28, 1.105, .17), (.14, .82, .11, 1.12, .19), (-.02, .82, -.05, 1.03, .135), (-.12, .85, -.13, .96, .08), (-.15, .86, -.15, .92, .045)], "paint"),
         *skin("side", [[(.62, .1, 1.04), (.46, .19, 1.06), (.2, .185, 1.05)], [(.64, .13, .95), (.45, .265, .93), (.12, .2, .9)], [(.52, .15, .8), (.4, .25, .74), (.16, .185, .74)]], "paint", crease=True),
         *skin("winglet", [[(.55, .205, .9), (.42, .272, .885), (.25, .245, .88)], [(.5, .19, .84), (.41, .262, .81), (.27, .235, .81)]], "gloss_black", .012, crease=True), rod("cap", (.1, 0, 1.118), (.097, 0, 1.134), .036, "steel", 28))
    join("seat", hull("seat", [(-.08, .95, -.08, .985, .06), (-.14, .86, -.15, .935, .1), (-.3, .84, -.3, .895, .14), (-.42, .865, -.41, .925, .135), (-.5, .9, -.48, .965, .125), (-.7, .92, -.69, .975, .11), (-.75, .93, -.74, .96, .06)], "black_seat", "seat"))
    join("tail", hull("tail", [(-.12, .8, -.12, .86, .1), (-.35, .79, -.35, .87, .14), (-.6, .84, -.6, .915, .12), (-.82, .895, -.81, .94, .07), (-.88, .915, -.87, .94, .035)], "paint", "wedge"), *tail_lamp(-.86, .92), *plate_holder((-.8, 0, .9), (-.99, 0, .74)))
    join("luggage", *side_case(-.56, .69, .175), rod("cross", (-.72, -.2, .86), (-.72, .2, .86), .01, "dark_metal", 10))
    join("mudguard_rear", kit.mudguard("hugger", V(R), .36, 40, 125, .085, "cladding"))
    fender_front(F, .345, .06, 55, 150, "cladding", fork=fork)
    x = .62
    join("headlight", hull("beak", [(.44, .9, .44, .985, .09), (.62, .885, .62, .955, .085), (.82, .85, .82, .9, .06), (.99, .8, 1.0, .825, .03), (1.03, .79, 1.035, .803, .012)], "paint", "wedge"),
         *skin("nose", [[(x - .06, 0, 1.13), (x - .08, .09, 1.12), (x - .19, .16, 1.08)], [(x + .02, 0, 1.05), (x - .02, .125, 1.045), (x - .17, .205, 1.0)], [(x + .02, 0, .95), (x - .02, .11, .94), (x - .16, .18, .92)]], "gloss_black", crease=True),
         *skin("led", [[(x + .03, .012, 1.045), (x - .008, .115, 1.045), (x - .085, .17, 1.03)], [(x + .032, .012, 1.0), (x + .0, .11, .995), (x - .08, .16, 1.0)]], "lamp", .008),
         *skin("screen", [[(x - .055, 0, 1.12), (x - .075, .09, 1.115), (x - .16, .15, 1.09)], [(x - .13, 0, 1.28), (x - .145, .105, 1.27), (x - .205, .155, 1.23)], [(x - .21, 0, 1.44), (x - .22, .095, 1.425), (x - .255, .13, 1.38)]], "screen_glass", .004, clear=True),
         *indicators((x - .1, .2, .97), (-.87, .02, .82)))
    handlebar((.345, 0, 1.24), half=.43, rise=.075, sweep=.09, guards="cladding", mirrors="square")
    rider_parts(shop, (.44, 0, 1.3), (.31, -.21, 1.33), (-.03, 0, .77), (-.7, 0, 1.0))


def supermoto():
    """Light single-cylinder bike on road tyres, like KTM 690 SMC R."""
    F, R = (.735, 0, .3), (-.735, 0, .312)
    fork = Fork(F, 26, .9, half=.105)
    fork.build(upper="gold", guard="cladding")
    running_gear(F, R, fork, "wire", ((.3, .12, .216), (.312, .16, .216)), discs=(.16, .12), twin_discs=False, caliper="gold", rim_colour="gloss_black")
    head, P = fork.head(.86), (-.2, .46)
    join("frame", *frame_tubes(head, (P[0], 0, P[1]), .1, "trellis"), *subframe((-.12, 0, .8), (-.7, 0, .89), .09, .04), *foot_controls(-.17, .39), *side_stand(-.05, .31))
    join("swingarm", *swingarm((P[0], 0, P[1]), R, drop=.02), *shock((-.33, 0, .45), (-.2, 0, .74)))
    chain(P, R)
    block, port, _ = cylinder((.1, 0, .5), 14, .33, .19, .18)
    join("engine", *crankcase(.04, .44, .13, size=.92), *block, *pair(lambda s: radiator((.36, s * .115, .73), (.12, .24), -14)))
    exhaust([(port.x + .09, 0, port.z - .02)], (-.22, -.13, .5), (-.68, -.17, .76), (.052, .3), under=.27)
    join("tank", hull("tank", [(.3, .92, .28, .98, .05), (.24, .86, .21, 1.0, .1), (.1, .84, .07, 1.0, .12), (-.04, .85, -.06, .97, .085), (-.1, .87, -.11, .95, .05)], "paint"),
         *skin("shroud", [[(.46, .13, .92), (.26, .135, .98), (.02, .11, .97)], [(.47, .19, .8), (.28, .195, .82), (.0, .13, .87)], [(.37, .175, .62), (.27, .18, .66), (.06, .125, .78)]], "paint", crease=True),
         *skin("flash", [[(.46, .194, .8), (.28, .2, .815), (.08, .152, .85)], [(.41, .19, .7), (.28, .193, .72), (.09, .142, .8)]], "cream", .008, crease=True), rod("cap", (.12, 0, .998), (.118, 0, 1.012), .03, "steel", 24))
    join("seat", hull("seat", [(.06, .985, .05, 1.01, .05), (-.04, .925, -.05, .975, .075), (-.25, .885, -.25, .935, .105), (-.5, .89, -.5, .942, .1), (-.72, .915, -.72, .957, .075), (-.77, .93, -.77, .95, .04)], "black_seat", "seat"))
    join("tail", *skin("number", [[(-.08, .1, .87), (-.35, .13, .88), (-.7, .085, .92)], [(-.12, .115, .76), (-.38, .15, .76), (-.68, .09, .87)]], "paint", crease=True), hull("fender", [(-.3, .84, -.3, .885, .1), (-.6, .87, -.6, .915, .095), (-.85, .915, -.85, .945, .07), (-.96, .935, -.96, .952, .04)], "paint", "wedge"),
         *tail_lamp(-.94, .93), *plate_holder((-.84, 0, .91), (-.99, 0, .75)))
    join("mudguard_front", hull("fender", [(.3, .765, .3, .8, .045), (.5, .78, .5, .815, .07), (.74, .765, .74, .797, .065), (.96, .71, .96, .735, .05), (1.05, .68, 1.05, .697, .03)], "paint", "wedge"))
    x = .5
    join("headlight", *skin("mask", [[(x - .055, 0, 1.13), (x - .06, .05, 1.125), (x - .09, .085, 1.1)], [(x + .01, 0, 1.0), (x, .085, .99), (x - .05, .125, .98)], [(x + .035, 0, .9), (x + .02, .075, .89), (x - .04, .1, .89)], [(x + .01, 0, .84), (x, .04, .84), (x - .04, .06, .85)]], "paint", crease=True),
         box("lens", (x + .027, 0, .93), (.022, .105, .075), "gloss_black", tilt=-14, bevel=.012), box("led", (x + .037, 0, .945), (.012, .085, .022), "lamp", tilt=-14, bevel=.005), box("led", (x + .043, 0, .912), (.012, .07, .018), "lamp", tilt=-14, bevel=.005),
         *indicators((x - .07, .09, .9), (-.89, .02, .84)))
    handlebar((.35, 0, 1.15), half=.41, rise=.07, sweep=.07, guards="paint", mirrors="square", brace=True)
    rider_parts(shop, (.4, 0, 1.2), (.31, -.19, 1.235), (-.04, 0, .775), (-.66, 0, .955))


def cruiser():
    """Low cruiser, like Honda Rebel 500."""
    F, R = (.80, 0, .325), (-.70, 0, .32)
    fork = Fork(F, 29, .80, half=.115)
    fork.build(inverted=False, upper="dark_metal", lower="steel", boots=True)
    running_gear(F, R, fork, "ten", ((.325, .135, .205), (.32, .155, .205)), discs=(.14, .12), twin_discs=False, rim_colour="gloss_black")
    head, P = fork.head(.76), (-.2, .38)

    def side(s):
        return [pipe([head + V((0, s * .03, -.02)), (.1, s * .07, .83), (-.12, s * .1, .68), (-.4, s * .11, .62), (-.55, s * .11, .64)], .016, "dark_metal"),
                pipe([head + V((.03, s * .03, -.12)), (.32, s * .1, .52), (.25, s * .12, .26), (.0, s * .12, .22), (-.2, s * .12, .3), (-.2, s * .11, .62)], .016, "dark_metal"),
                rod("mount", (.28, s * .11, .36), (.18, s * .08, .38), .014, "dark_metal", 10)]
    join("frame", *pair(side), rod("head", head + V((.03, 0, -.13)), head + V((-.01, 0, .01)), .034, "dark_metal", 20), *foot_controls(.02, .3, .17), *side_stand(-.05, .24),
         *pair(lambda s: hull("cover", [(-.02, .5, -.02, .6, .012), (-.1, .46, -.12, .645, .02), (-.2, .47, -.26, .64, .012)], "cladding", "round", 4, y=s * .115)))
    join("swingarm", *swingarm((P[0], 0, P[1]), R, half=.11, material="dark_metal", thick=.036), *pair(lambda s: shock((-.62, s * .145, .37), (-.44, s * .13, .655), "dark_metal", .026)))
    chain(P, R, y=.085)
    block, port, _ = cylinder((.09, 0, .43), 12, .33, .23, .17, fins=8, material="engine")
    join("engine", *crankcase(.03, .36), *block, *radiator((.37, 0, .52), (.19, .24), -18))
    exhaust([(port.x + .1, y, port.z - .02) for y in (-.05, .05)], (-.16, -.15, .235), (-.72, -.19, .3), (.046, .4), under=.17, can="dark_metal")
    join("tank", hull("tank", [(.34, .89, .33, .945, .04), (.3, .85, .27, .985, .09), (.18, .8, .15, .975, .13), (.02, .75, .0, .9, .125), (-.1, .72, -.11, .82, .085), (-.15, .715, -.155, .77, .04)], "paint"),
         *skin("line", [[(.3, .092, .925), (.15, .134, .89), (-.05, .112, .81)], [(.3, .092, .915), (.15, .134, .876), (-.05, .112, .798)]], "cream", .004), rod("cap", (.16, 0, .97), (.156, 0, .988), .036, "steel", 28))
    join("seat", hull("seat", [(-.1, .77, -.1, .8, .05), (-.15, .7, -.16, .765, .1), (-.28, .665, -.28, .715, .145), (-.4, .67, -.4, .73, .145), (-.47, .69, -.46, .775, .11), (-.49, .71, -.48, .77, .06)], "tan_seat", "seat"),
         hull("pillion", [(-.52, .7, -.52, .73, .05), (-.56, .69, -.56, .748, .085), (-.72, .69, -.72, .738, .08), (-.79, .675, -.79, .71, .045)], "tan_seat", "seat"))
    join("mudguard_rear", kit.mudguard("guard", V(R), .365, 48, 172, .092, "paint"), *tail_lamp(-1.045, .5, .04), *pair(lambda s: rod("strut", (-.55, s * .1, .64), (-.86, s * .098, .64), .014, "dark_metal", 10)), *plate_holder((-1.03, 0, .47), (-1.09, 0, .42)))
    fender_front(F, .325, .076, 60, 150, fork=fork)
    lamp_round((.62, 0, .845), .085)
    join("indicators", *indicators((.5, .115, .8), (-.98, .07, .55)), rod("lamp_mount", (.46, 0, .83), (.54, 0, .845), .025, "dark_metal"))
    handlebar((.38, 0, 1.045), half=.42, rise=.09, sweep=.17, mirrors="round", high=.11)
    rider_parts(shop, (.44, 0, 1.085), (.31, -.2, 1.15), (-.03, 0, .665), (-.62, 0, .738))


def crosstourer():
    """Tall sports tourer, like BMW F 900 XR or Yamaha Tracer 7."""
    F, R = (.765, 0, .3), (-.755, 0, .315)
    fork = Fork(F, 24.5, .84)
    fork.build(upper="gold", lower="steel")
    running_gear(F, R, fork, "y", ((.3, .12, .216), (.315, .18, .216)), discs=(.16, .12), caliper="dark_metal")
    head, P = fork.head(.81), (-.2, .44)
    join("frame", *frame_tubes(head, (P[0], 0, P[1])), *subframe((-.12, 0, .77), (-.64, 0, .87)), *foot_controls(-.2, .39, back=(-.37, .49)), *side_stand(-.05, .29), *rack(-.58, -.84, .955))
    join("swingarm", *swingarm((P[0], 0, P[1]), R), *shock((-.33, 0, .43), (-.2, 0, .68)))
    chain(P, R)
    block, port, _ = cylinder((.09, 0, .48), 20, .31, .28, .17)
    join("engine", *crankcase(.03, .41), *block, *radiator((.43, 0, .59), (.32, .25), -14))
    join("skid_plate", *skin("belly", [[(.36, .1, .4), (.1, .15, .36), (-.14, .12, .33)], [(.33, .06, .25), (.1, .1, .225), (-.16, .08, .24)], [(.31, 0, .235), (.1, 0, .21), (-.16, 0, .23)]], "cladding"))
    exhaust([(port.x + .085, y, port.z - .02) for y in (-.09, -.03, .03, .09)], (-.2, -.12, .22), (-.56, -.18, .42), (.054, .3), under=.25)
    join("tank", hull("tank", [(.33, .88, .32, .975, .06), (.29, .82, .26, 1.03, .14), (.15, .8, .12, 1.05, .165), (.0, .8, -.03, .985, .13), (-.1, .81, -.12, .92, .08), (-.13, .82, -.14, .88, .045)], "paint"), rod("cap", (.11, 0, 1.046), (.107, 0, 1.062), .036, "steel", 28))
    join("fairing", *skin("side", [[(.56, .1, 1.055), (.42, .185, 1.02), (.2, .17, .985)], [(.66, .115, .95), (.45, .25, .91), (.16, .19, .9)], [(.6, .13, .84), (.42, .245, .76), (.17, .18, .77)], [(.5, .13, .68), (.4, .185, .58), (.28, .17, .6)]], "paint", crease=True),
         *skin("vent", [[(.53, .2, .845), (.42, .252, .81), (.26, .218, .805)], [(.49, .195, .79), (.41, .245, .745), (.28, .21, .745)]], "gloss_black", .012, crease=True))
    join("seat", hull("seat", [(-.08, .89, -.08, .93, .055), (-.14, .83, -.15, .9, .09), (-.29, .81, -.29, .86, .135), (-.41, .83, -.41, .885, .13), (-.49, .865, -.47, .925, .115), (-.68, .89, -.67, .945, .095), (-.73, .9, -.72, .935, .05)], "black_seat", "seat"))
    join("tail", hull("tail", [(-.12, .78, -.12, .835, .095), (-.32, .77, -.32, .84, .13), (-.55, .81, -.55, .89, .115), (-.76, .87, -.75, .917, .07), (-.83, .895, -.82, .92, .035)], "paint", "wedge"), *tail_lamp(-.81, .9), *plate_holder((-.74, 0, .87), (-.93, 0, .7)))
    join("mudguard_rear", kit.mudguard("hugger", V(R), .335, 40, 130, .08, "cladding"))
    fender_front(F, .3, .066, 48, 150, fork=fork)
    nose = [[(.62, 0, 1.075), (.56, .1, 1.06), (.5, .14, 1.04)], [(.745, 0, .975), (.68, .115, .96), (.56, .185, .935)], [(.715, 0, .885), (.64, .12, .865), (.55, .18, .85)], [(.62, 0, .83), (.56, .09, .8), (.5, .12, .8)]]
    join("headlight", *skin("nose", nose, "paint", crease=True), *skin("led", [[(.748, .022, .965), (.692, .11, .955), (.6, .172, .945)], [(.738, .022, .925), (.678, .112, .905), (.59, .172, .915)]], "lamp", .01),
         *skin("chin", [[(.718, .0, .9), (.68, .06, .893)], [(.69, 0, .868), (.655, .05, .86)]], "gloss_black", .012),
         *skin("screen", [[(.61, 0, 1.07), (.555, .1, 1.055), (.49, .135, 1.04)], [(.53, 0, 1.2), (.49, .11, 1.18), (.44, .14, 1.15)], [(.45, 0, 1.32), (.42, .09, 1.3), (.385, .115, 1.26)]], "screen_glass", .004, clear=True), *indicators((.5, .19, .86), (-.83, .02, .79)))
    handlebar((.385, 0, 1.11), half=.4, rise=.075, sweep=.09, guards="cladding", mirrors="square")
    rider_parts(shop, (.47, 0, 1.13), (.34, -.2, 1.2), (-.03, 0, .735), (-.66, 0, .97))


def tourer():
    """Large touring bike with full fairing and cases, like BMW R 1300 RT."""
    F, R = (.78, 0, .3), (-.74, 0, .315)
    fork = Fork(F, 25, .80)
    fork.build(upper="dark_metal")
    running_gear(F, R, fork, "three", ((.3, .12, .216), (.315, .19, .216)), discs=(.16, .138), caliper="dark_metal")
    head, P = fork.head(.77), (-.2, .43)
    join("frame", *frame_tubes(head, (P[0], 0, P[1]), .12), *subframe((-.12, 0, .73), (-.66, 0, .82)), *foot_controls(-.13, .34, .19, back=(-.36, .45)), *side_stand(-.05, .27))
    # A drive shaft inside the swingarm, so this one has no chain.
    join("swingarm", *swingarm((P[0], 0, P[1]), R, material="dark_metal"), *shock((-.33, 0, .42), (-.2, 0, .66)))
    join("final_drive", hull("shaft", [(-.2, .39, -.2, .47, .035), (-.45, .345, -.45, .42, .036), (-.62, .29, -.62, .37, .042)], "module", "round", 4, y=.125), lathe("bevel", [(.001, .062), (.05, .06), (.085, .04), (.095, .01), (.09, -.03)], (R[0], .105, R[2]), "module", 32),
         *[rod("bolt", (R[0] + .068 * math.cos(a), .15, R[2] + .068 * math.sin(a)), (R[0] + .068 * math.cos(a), .162, R[2] + .068 * math.sin(a)), .006, "steel", 6) for a in (i * math.pi / 4 for i in range(8))])
    block, port, _ = cylinder((.09, 0, .46), 20, .29, .3, .17)
    join("engine", *crankcase(.03, .39, .16), *block, *radiator((.43, 0, .56), (.34, .26), -12))
    exhaust([(port.x + .085, y, port.z - .02) for y in (-.09, -.03, .03, .09)], (-.2, -.13, .21), (-.74, -.2, .33), (.056, .4), under=.2, can="alloy")
    join("tank", hull("tank", [(.34, .86, .33, .97, .08), (.28, .8, .25, 1.03, .17), (.14, .77, .11, 1.045, .185), (-.02, .77, -.05, .97, .14), (-.12, .78, -.13, .89, .09), (-.15, .79, -.15, .85, .05)], "paint"), rod("cap", (.1, 0, 1.042), (.097, 0, 1.058), .036, "steel", 28))
    side = [[(.62, .13, 1.08), (.46, .25, 1.06), (.22, .2, 1.0)], [(.73, .15, .93), (.5, .335, .93), (.14, .215, .88)], [(.7, .15, .8), (.48, .33, .74), (.1, .21, .7)], [(.55, .16, .55), (.4, .26, .47), (.06, .2, .46)], [(.42, .12, .33), (.3, .18, .27), (.02, .16, .29)]]
    join("fairing", *skin("side", side, "paint", steps=6), *skin("vent", [[(.44, .322, .7), (.32, .295, .69), (.2, .25, .685)], [(.41, .3, .6), (.31, .275, .59), (.21, .24, .6)]], "gloss_black", .014),
         *skin("trim", [[(.6, .287, .925), (.5, .341, .92), (.34, .312, .9)], [(.6, .287, .905), (.5, .341, .9), (.34, .312, .88)]], "cream", .016), *skin("belly", [[(.42, .12, .33), (.3, .18, .27), (.02, .16, .29)], [(.4, 0, .25), (.28, 0, .2), (.02, 0, .22)]], "cladding"),
         *skin("inner", [[(.6, 0, 1.075), (.56, .16, 1.07), (.46, .25, 1.055)], [(.42, 0, 1.0), (.4, .13, .99), (.34, .2, .99)]], "cladding"))
    join("seat", hull("seat", [(-.09, .87, -.09, .91, .07), (-.15, .8, -.16, .87, .12), (-.3, .775, -.3, .83, .17), (-.42, .79, -.41, .86, .165), (-.5, .83, -.47, .915, .15), (-.68, .85, -.67, .915, .14), (-.74, .86, -.73, .9, .08)], "black_seat", "seat"))
    join("tail", hull("tail", [(-.12, .74, -.12, .8, .1), (-.32, .73, -.32, .81, .16), (-.55, .765, -.55, .86, .155), (-.78, .815, -.77, .885, .13), (-.87, .845, -.86, .88, .08)], "paint", "wedge"), *tail_lamp(-.855, .862, .08), *plate_holder((-.8, 0, .82), (-1.0, 0, .64)))

    def pannier(s):
        body = hull("pannier", [(-.98, .56, -.96, .78, .05), (-.93, .505, -.92, .815, .1), (-.7, .49, -.68, .825, .12), (-.45, .51, -.42, .8, .1), (-.36, .57, -.35, .72, .05)], "paint", "case", 5, y=s * .285)
        return [body, hull("lid", [(-.985, .625, -.985, .637, .066), (-.93, .625, -.93, .637, .112), (-.7, .625, -.7, .637, .125), (-.43, .625, -.43, .637, .11), (-.35, .625, -.35, .637, .064)], "cladding", "case", 5, y=s * .285), box("latch", (-.68, s * .405, .66), (.11, .016, .035), "alloy"), box("reflector", (-.965, s * .3, .56), (.014, .1, .03), "red_lens", bevel=.004)]
    join("luggage", *pair(pannier), hull("topcase", [(-1.06, .98, -1.05, 1.1, .12), (-1.02, .94, -1.01, 1.19, .2), (-.86, .925, -.85, 1.235, .225), (-.7, .935, -.71, 1.2, .2), (-.66, .97, -.68, 1.12, .13)], "paint", "case", 5),
         hull("seam", [(-1.065, 1.035, -1.065, 1.05, .14), (-1.025, 1.035, -1.025, 1.05, .208), (-.86, 1.035, -.86, 1.05, .23), (-.7, 1.035, -.7, 1.05, .206), (-.655, 1.035, -.655, 1.05, .14)], "cladding", "case", 5), box("lamp", (-1.058, 0, 1.0), (.02, .22, .025), "red_lens"), box("rest", (-.665, 0, 1.09), (.04, .28, .12), "black_seat", tilt=-8, bevel=.018), *rack(-.66, -1.0, .91, .12))
    join("mudguard_rear", kit.mudguard("hugger", V(R), .335, 35, 150, .085, "cladding"))
    fender_front(F, .3, .07, 40, 158, fork=fork)
    nose = [[(.69, 0, 1.1), (.65, .1, 1.09), (.55, .17, 1.075)], [(.82, 0, .955), (.77, .14, .945), (.64, .235, .935)], [(.8, 0, .83), (.75, .13, .815), (.62, .22, .8)], [(.7, 0, .76), (.66, .1, .75), (.57, .17, .73)]]
    join("headlight", *skin("nose", nose, "paint"),          *[box("lamp_bed", (.783, y, .905), (.05, .115, .085), "gloss_black", tilt=-4, turn=t, bevel=.012) for y, t in ((.075, 18), (-.075, -18))],
         *[box("led", (.809, y, z), (.012, .095, h), "lamp", tilt=-4, turn=t, bevel=.003) for y, t in ((.077, 18), (-.077, -18)) for z, h in ((.923, .03), (.885, .018))],
         *skin("screen", [[(.69, 0, 1.09), (.65, .11, 1.08), (.53, .19, 1.07)], [(.58, 0, 1.25), (.55, .15, 1.23), (.46, .22, 1.2)], [(.47, 0, 1.42), (.445, .13, 1.4), (.38, .19, 1.34)]], "screen_glass", .005, clear=True))
    join("mirrors", *pair(lambda s: [hull("mirror", [(.4, .9, .4, .96, .03), (.44, .87, .43, .985, .085), (.52, .88, .52, .975, .09), (.58, .905, .58, .945, .04)], "paint", "round", 4, y=s * .4), box("glass", (.398, s * .4, .93), (.008, .13, .08), "steel", bevel=.003), box("signal", (.575, s * .42, .925), (.02, .07, .014), "amber", bevel=.004)]))
    handlebar((.35, 0, 1.075), half=.36, rise=.05, sweep=.11, mirrors=None)
    rider_parts(shop, (.49, 0, 1.115), (.33, -.2, 1.15), (-.02, 0, .71), (-.86, 0, 1.24))


def maxi_scooter():
    """Large automatic scooter, like Honda Forza or Yamaha XMAX."""
    F, R = (.77, 0, .285), (-.76, 0, .272)
    fork = Fork(F, 26, .5, half=.095)
    fork.build(upper="dark_metal", inverted=False)
    running_gear(F, R, fork, "y", ((.285, .12, .192), (.272, .14, .18)), discs=(.125, .115), twin_discs=False, rim_colour="alloy_dark")
    join("frame", *pair(lambda s: pipe([(.5, s * .06, .72), (.42, s * .12, .4), (.2, s * .15, .25), (-.2, s * .15, .25), (-.5, s * .12, .45), (-.9, s * .08, .7)], .016, "dark_metal")), *side_stand(-.15, .22, .16),
         rod("stem", fork.head(.48), (.44, 0, 1.05), .024, "dark_metal"), *pair(lambda s: rod("stand", (-.4, s * .1, .2), (-.52, s * .14, .08), .012, "dark_metal", 10)))
    # Engine, belt drive and gearbox swing together with the back wheel.
    join("engine", hull("belt", [(-.22, .24, -.22, .36, .03), (-.28, .2, -.28, .4, .04), (-.5, .21, -.5, .36, .042), (-.74, .2, -.74, .35, .04), (-.84, .24, -.84, .32, .025)], "engine", "case", 4, y=.125), hull("case", [(-.12, .26, -.12, .36, .07), (-.2, .2, -.2, .42, .12), (-.4, .22, -.4, .4, .1), (-.5, .26, -.5, .36, .06)], "engine", "case", 4),
         *[rod("bolt", (x, .16, z), (x, .17, z), .006, "steel", 6) for x, z in ((-.25, .23), (-.25, .37), (-.45, .225), (-.45, .355), (-.62, .22), (-.62, .35), (-.8, .25), (-.8, .33))],
         *[rod("vent", (-.33 - i * .03, .162, .25 + i * .006), (-.33 - i * .03, .162, .34 + i * .003), .005, "gloss_black", 8) for i in range(5)], hull("airbox", [(-.45, .4, -.45, .48, .03), (-.6, .38, -.6, .5, .05), (-.8, .38, -.8, .47, .04)], "cladding", "case", 4, y=.13), *pair(lambda s: shock((-.79, s * .165, .3), (-.66, s * .15, .62), "steel", .022)))
    join("exhaust", pipe([(-.1, -.03, .24), (-.2, -.1, .19), (-.36, -.16, .2), (-.45, -.18, .24)], .018, "steel"), hull("can", [(-.42, .2, -.42, .29, .03), (-.5, .19, -.48, .33, .05), (-.8, .27, -.77, .42, .055), (-.93, .33, -.91, .42, .04)], "dark_metal", "round", 4, y=-.185),
         hull("shield", [(-.5, .23, -.5, .325, .02), (-.65, .24, -.64, .375, .024), (-.8, .295, -.785, .4, .02)], "alloy", "round", 4, y=-.226), rod("tip", (-.92, -.185, .375), (-.955, -.185, .39), .022, "gloss_black", 18))
    join("body", hull("tail", [(-.02, .44, -.05, .62, .1), (-.12, .4, -.14, .72, .165), (-.35, .44, -.35, .77, .2), (-.6, .53, -.6, .81, .2), (-.85, .67, -.84, .845, .15), (-1.02, .77, -1.0, .865, .09), (-1.07, .81, -1.06, .86, .045)], "paint", "wedge"),
         hull("tunnel", [(.46, .34, .44, .7, .1), (.3, .3, .28, .6, .12), (.1, .3, .08, .56, .13), (-.1, .32, -.12, .62, .14)], "cladding", "box"),
         *pair(lambda s: hull("board", [(.5, .3, .47, .47, .05), (.42, .235, .4, .34, .085), (.2, .21, .2, .285, .095), (-.12, .22, -.12, .3, .09), (-.25, .27, -.25, .36, .06)], "paint", "case", 4, y=s * .19)),
         *pair(lambda s: box("mat", (.13, s * .2, .292), (.48, .13, .01), "rubber", bevel=.003)), *skin("line", [[(-.13, .166, .6), (-.4, .206, .655), (-.7, .182, .72), (-.95, .115, .81)], [(-.13, .166, .575), (-.4, .206, .635), (-.7, .184, .706), (-.95, .115, .8)]], "cream", .008),
         *skin("vent", [[(-.2, .188, .54), (-.4, .206, .585)], [(-.24, .185, .48), (-.4, .202, .53)]], "gloss_black", .012), hull("belly", [(.44, .2, .44, .3, .08), (.2, .165, .2, .3, .12), (-.1, .18, -.1, .3, .11)], "cladding", "box"),
         *skin("inner", [[(.47, 0, .98), (.45, .14, .96), (.42, .22, .9)], [(.42, 0, .75), (.41, .15, .74), (.39, .24, .72)], [(.42, 0, .5), (.42, .15, .5), (.4, .25, .48)]], "cladding"))
    join("seat", hull("seat", [(-.03, .7, -.05, .77, .08), (-.12, .72, -.14, .82, .13), (-.32, .74, -.32, .815, .18), (-.46, .78, -.44, .86, .175), (-.53, .81, -.5, .92, .155), (-.75, .83, -.74, .93, .14), (-.92, .84, -.91, .91, .09)], "black_seat", "seat"))
    join("rack", *pair(lambda s: pipe([(-.68, s * .16, .85), (-.82, s * .165, .92), (-1.0, s * .12, .93), (-1.05, s * .03, .925)], .012, "alloy")))
    join("tail", box("lamp", (-1.062, 0, .835), (.025, .1, .035), "red_lens"), *pair(lambda s: skin("rear", [[(-1.04, s * .05, .852), (-.95, s * .115, .845), (-.88, s * .142, .835)], [(-1.045, s * .05, .82), (-.955, s * .108, .81), (-.885, s * .133, .8)]], "red_lens", .014, both=False)), *plate_holder((-.96, 0, .78), (-1.08, 0, .6)))
    fender_front(F, .285, .07, 20, 165, fork=fork)
    join("mudguard_rear", kit.mudguard("hugger", V(R), .3, 35, 165, .08, "cladding"))
    nose = [[(.62, 0, 1.03), (.58, .1, 1.02), (.5, .17, .99)], [(.8, 0, .9), (.74, .15, .89), (.55, .25, .87)], [(.84, 0, .78), (.77, .15, .77), (.55, .27, .74)], [(.74, 0, .66), (.69, .11, .64), (.52, .25, .58)], [(.6, 0, .6), (.56, .1, .54), (.46, .24, .42)]]
    join("headlight", *skin("nose", nose, "paint"), *pair(lambda s: skin("lamp", [[(.835, s * .025, .86), (.775, s * .14, .87), (.655, s * .222, .895)], [(.853, s * .025, .8), (.787, s * .145, .81), (.675, s * .222, .85)]], "gloss_black", .012, both=False)),
         *pair(lambda s: skin("led", [[(.848, s * .035, .852), (.784, s * .142, .863), (.668, s * .224, .888)], [(.852, s * .035, .84), (.788, s * .144, .851), (.671, s * .226, .878)]], "drl", .01, both=False)), *pair(lambda s: box("lens", (.836, s * .075, .815), (.02, .06, .03), "lamp", turn=s * 26, bevel=.008)),
         *skin("screen", [[(.63, 0, 1.02), (.59, .11, 1.01), (.51, .18, .98)], [(.53, 0, 1.18), (.5, .13, 1.165), (.44, .185, 1.13)], [(.43, 0, 1.34), (.41, .11, 1.325), (.37, .155, 1.27)]], "screen_glass", .005, clear=True))
    handlebar((.41, 0, 1.05), half=.35, rise=.03, sweep=.1, mirrors="square", high=.15)
    rider_parts(shop, (.47, 0, 1.03), (.34, -.19, 1.1), (.02, 0, .49), (-.98, 0, .94))


def electric_scooter():
    """Electric city scooter with a hub motor, like NIU NQi."""
    F, R = (.66, 0, .24), (-.64, 0, .235)
    fork = Fork(F, 25, .44, half=.08)
    fork.build(upper="dark_metal", inverted=False, wide=.024)
    running_gear(F, R, fork, "three", ((.24, .1, .165), (.235, .115, .16)), discs=(.105, .1), twin_discs=False, rim_colour="alloy_dark", rear_side=1)
    join("motor", lathe("motor", [(.001, .05), (.1, .05), (.118, .035), (.12, -.035), (.1, -.05), (.001, -.05)], R, "module", 36), *[rod("bolt", (R[0] + .085 * math.cos(a), .046, R[2] + .085 * math.sin(a)), (R[0] + .085 * math.cos(a), .055, R[2] + .085 * math.sin(a)), .006, "steel", 6) for a in (i * math.pi / 4 for i in range(8))])
    join("swingarm", *pair(lambda s: hull("arm", [(-.2, .24, -.2, .31, .016), (-.4, .22, -.4, .28, .016), (-.68, .21, -.68, .26, .014)], "dark_metal", "case", 4, y=s * .095)), *pair(lambda s: shock((-.6, s * .125, .27), (-.5, s * .12, .52), "cream", .022)))
    join("frame", rod("stem", fork.head(.42), (.4, 0, .93), .026, "dark_metal"), *pair(lambda s: pipe([(.46, s * .04, .6), (.4, s * .09, .3), (.25, s * .12, .2), (-.15, s * .12, .2), (-.3, s * .1, .32), (-.8, s * .08, .6)], .015, "dark_metal")), *side_stand(-.12, .2, .13))
    # The battery sits under the floor, low and in the middle.
    join("battery", hull("battery", [(.26, .17, .26, .235, .09), (.2, .155, .2, .25, .125), (-.12, .155, -.12, .25, .125), (-.2, .18, -.2, .24, .09)], "module", "case", 3), *[box("rib", (x, 0, .15), (.02, .2, .012), "dark_metal", bevel=.003) for x in (-.08, .0, .08, .16)])
    join("body", hull("floor", [(.42, .25, .4, .36, .1), (.34, .235, .33, .3, .165), (.1, .235, .1, .29, .175), (-.14, .24, -.15, .31, .165), (-.2, .26, -.22, .36, .12)], "paint", "case"), box("mat", (.11, 0, .291), (.38, .27, .012), "rubber", bevel=.003), *[box("rib", (.11, y, .298), (.36, .012, .006), "gloss_black", bevel=.002) for y in (-.1, -.05, 0, .05, .1)],
         hull("tail", [(-.12, .3, -.1, .62, .1), (-.18, .3, -.16, .68, .145), (-.36, .36, -.35, .7, .165), (-.6, .48, -.6, .725, .155), (-.8, .58, -.79, .745, .11), (-.87, .64, -.86, .74, .06)], "paint", "box"),
         *skin("line", [[(-.2, .154, .545), (-.4, .171, .575), (-.65, .152, .64)], [(-.2, .154, .5), (-.4, .171, .535), (-.65, .152, .61)]], "cream", .008), *skin("shield_in", [[(.42, 0, .86), (.41, .1, .85), (.38, .17, .8)], [(.36, 0, .6), (.35, .12, .6), (.33, .2, .57)], [(.36, 0, .32), (.35, .12, .32), (.33, .17, .31)]], "cladding"),
         rod("hook", (.36, 0, .72), (.31, 0, .73), .009, "steel", 10), box("port", (-.105, 0, .52), (.02, .08, .06), "gloss_black"))
    join("seat", hull("seat", [(-.08, .67, -.1, .73, .08), (-.16, .67, -.17, .765, .125), (-.36, .69, -.36, .76, .155), (-.55, .71, -.54, .785, .145), (-.75, .73, -.74, .81, .12), (-.82, .74, -.81, .79, .07)], "black_seat", "seat"))
    join("rack", *pair(lambda s: pipe([(-.62, s * .14, .74), (-.74, s * .15, .8), (-.9, s * .12, .81), (-.94, s * .03, .805)], .011, "alloy")))
    join("tail", *pair(lambda s: skin("lamp", [[(-.875, 0, .7), (-.85, s * .07, .7), (-.79, s * .112, .7)], [(-.87, 0, .67), (-.845, s * .068, .67), (-.785, s * .11, .67)]], "red_lens", .016, both=False)), *plate_holder((-.8, 0, .62), (-.92, 0, .5)))
    fender_front(F, .24, .062, 15, 165, fork=fork)
    join("mudguard_rear", kit.mudguard("hugger", V(R), .262, 30, 170, .07, "cladding"))
    face = [[(.47, 0, .88), (.45, .1, .87), (.39, .17, .82)], [(.55, 0, .72), (.52, .13, .71), (.39, .215, .68)], [(.57, 0, .55), (.53, .13, .54), (.38, .21, .5)], [(.5, 0, .42), (.47, .1, .4), (.36, .175, .34)]]
    join("shield", *skin("face", face, "paint"), *pair(lambda s: skin("blink", [[(.525, s * .135, .69), (.45, s * .192, .68)], [(.529, s * .135, .665), (.453, s * .194, .655)]], "amber", .012, both=False)))
    join("headlight", hull("head", [(.27, .93, .27, .99, .06), (.33, .885, .32, 1.02, .12), (.43, .87, .41, 1.02, .125), (.49, .89, .475, .99, .1), (.505, .91, .495, .97, .06)], "paint", "box"), box("bed", (.488, 0, .935), (.04, .17, .062), "gloss_black", tilt=-8, bevel=.014), box("lens", (.506, 0, .935), (.012, .13, .026), "lamp", tilt=-8, bevel=.006), box("drl", (.505, 0, .96), (.012, .15, .006), "drl", tilt=-8, bevel=.002))
    handlebar((.35, 0, .985), half=.34, rise=.02, sweep=.08, mirrors="round", high=.15)
    rider_parts(shop, (.37, 0, 1.045), (.29, -.19, 1.075), (-.075, 0, .41), (-.88, 0, .82))


BIKES = {f.__name__: f for f in (rally, adventure, twin, supermoto, cruiser, crosstourer, tourer, maxi_scooter, electric_scooter)}
