"""Measurements of our ten cars, in metres. Each follows the type and size of the real car, as a
simplified drawing without logos, not a replica. Front is +X. See car_kit.py for what each value does.

`top`, `belt` and `bottom` are side-view lines (roof, window line, sill), `plan` is the half width,
and `details` are shapes in the front or rear view: (y, z) points, y = 0 is the middle of the car.
"""
from car_kit import ellipse, rounded


def quad(*points, r=.02):
    return rounded(list(points), r)


def bar(y0, y1, z, h, r=None):
    """A flat strip in the front or rear view."""
    return rounded([(y0, z - h / 2), (y1, z - h / 2), (y1, z + h / 2), (y0, z + h / 2)], h * .45 if r is None else r)


def plate(at, z):
    return dict(at=at, shape=bar(-.26, .26, z, .112, .012), mat="plate", out=.012, hole=False)


def strip(shape, mat="drl", out=.004):
    return dict(shape=shape, mat=mat, out=out)


def eyes(z, *ys, r=.021):
    return [strip(ellipse(y, z, r, n=20), "lamp") for y in ys]


def slats(half, zs, h=.014, mat="gloss_black"):
    return [strip(bar(-half, half, z, h), mat, -.006) for z in zs]


CARS = {
    # VW Golf 8: compact hatchback
    "golf": dict(
        front=2.12, rear=-2.15, axles=(1.3, -1.33), wheel=.32, arch=.363, track=.785, tyre=.225, rim=.223, style="double",
        top=[(-2.15, .94), (-2.1, 1.01), (-1.75, 1.36), (-1.4, 1.43), (-.4, 1.475), (.24, 1.43), (1.02, .985), (1.5, .915), (1.95, .8), (2.12, .75)],
        belt=[(-2.15, .97), (-1.4, .955), (0, .92), (1.1, .885), (2.1, .78)],
        bottom=[(-2.15, .33), (-1.7, .19), (-1, .155), (1, .155), (1.65, .18), (2.12, .23)],
        plan=[(-2.15, .8), (-1.4, .89), (0, .895), (1.3, .89), (2.12, .79)],
        nose=[(.17, .1), (.3, .025), (.5, 0), (.65, .01), (.78, .05)], tail=[(.25, .07), (.45, 0), (.8, .015), (.98, .07)],
        cowl=1.0, deck=-1.65, windows=(.72, .12, -1.12, -1.32), pillars=[(-.22, -.03, .075), (-1.04, -.06, .05)], rear_corner=.04,
        screen_front=(.98, .3), screen_rear=(-2.01, -1.79), doors=(.86, -.22, -1.05), bonnet=(1.0, 1.96),
        gate=(.62, .56, .54, 1.33), gate_x=-1.5, flap=(-1.55, .78), dash=.6, seats=(-.34, -1.12), seat_tall=.5, mirror=(.6, .97),
        spoiler=(-1.72, .16, .54),
        details=[
            dict(at="front", pair=True, shape=quad((.43, .665), (.83, .635), (.86, .745), (.44, .725)), mat="gloss_black",
                 strips=[strip(quad((.45, .705), (.84, .722), (.845, .736), (.45, .718), r=.004)), strip(quad((.76, .645), (.82, .642), (.835, .715), (.8, .715), r=.005)), *eyes(.677, .55, .65)]),
            dict(at="front", shape=bar(-.42, .42, .695, .042), mat="gloss_black", strips=[strip(bar(-.42, .42, .712, .009))]),
            dict(at="front", shape=quad((-.72, .25), (.72, .25), (.62, .43), (-.62, .43), r=.05), mat="cladding", out=-.02, strips=slats(.62, (.29, .335, .38))),
            dict(at="rear", pair=True, shape=quad((.42, .845), (.88, .82), (.88, .945), (.44, .95)), mat="red_lens", out=.006, reach=.32, strips=[strip(quad((.46, .895), (.87, .885), (.87, .9), (.46, .91), r=.004), "drl", .008)]),
            dict(at="rear", shape=quad((-.66, .21), (.66, .21), (.6, .35), (-.6, .35), r=.04), mat="cladding", out=.004),
            plate("front", .53), plate("rear", .67)],
        screen=(.58, 0, .97), phone=(.58, -.3, .97), antenna=(-1.32, 0, 1.44)),

    # VW T-Roc: small crossover
    "t_roc": dict(
        front=2.1, rear=-2.13, axles=(1.27, -1.32), wheel=.338, arch=.385, track=.79, tyre=.225, rim=.235, style="split",
        top=[(-2.13, .98), (-2.06, 1.06), (-1.62, 1.47), (-1.2, 1.545), (-.3, 1.575), (.28, 1.53), (1.02, 1.045), (1.5, .985), (1.95, .885), (2.1, .84)],
        belt=[(-2.13, 1.05), (-1.4, 1.04), (0, .985), (1.1, .945), (2.1, .86)],
        bottom=[(-2.13, .36), (-1.7, .24), (-1, .19), (1, .19), (1.7, .22), (2.1, .28)],
        plan=[(-2.13, .82), (-1.4, .905), (0, .905), (1.3, .905), (2.1, .82)],
        nose=[(.2, .1), (.35, .03), (.55, 0), (.7, .01), (.86, .06)], tail=[(.3, .08), (.5, .0), (.85, .02), (1.05, .07)],
        cowl=1.0, deck=-1.6, windows=(.74, .16, -1.3, -1.6), pillars=[(-.2, -.03, .075), (-1.08, -.09, .07)],
        screen_front=(.98, .33), screen_rear=(-1.99, -1.66), doors=(.86, -.2, -1.06), bonnet=(1.0, 1.93),
        gate=(.62, .62, .52, 1.42), gate_x=-1.45, flap=(-1.55, .86), dash=.62, seats=(-.3, -1.12), mirror=(.62, 1.03),
        cladding=.055, rails=(.12, -1.45, .055), rail_mat="gloss_black", spoiler=(-1.56, .16, .54),
        details=[
            dict(at="front", pair=True, shape=quad((.47, .735), (.84, .765), (.87, .835), (.5, .81)), mat="gloss_black",
                 strips=[strip(quad((.49, .795), (.86, .817), (.87, .83), (.5, .808), r=.004)), *eyes(.767, .585, .675)]),
            dict(at="front", shape=bar(-.45, .45, .775, .05), mat="gloss_black"),
            dict(at="front", shape=quad((-.62, .3), (.62, .3), (.56, .5), (-.56, .5), r=.05), mat="cladding", out=-.02, strips=slats(.56, (.36, .41, .46))),
            dict(at="front", pair=True, shape=quad((.68, .5), (.78, .5), (.76, .58), (.68, .58)), mat="gloss_black", strips=[strip(bar(.69, .765, .54, .016))]),
            dict(at="rear", shape=bar(-.86, .86, .93, .035), mat="gloss_black", reach=.3),
            dict(at="rear", pair=True, shape=quad((.5, .87), (.9, .85), (.9, .98), (.56, .975)), mat="red_lens", out=.008, reach=.3, hole=False, strips=[strip(quad((.56, .915), (.89, .905), (.89, .92), (.56, .93), r=.004), "drl", .01)]),
            dict(at="rear", shape=quad((-.72, .28), (.72, .28), (.66, .46), (-.66, .46), r=.04), mat="cladding", out=.004, strips=[strip(bar(-.4, .4, .34, .05), "alloy", .008)]),
            plate("front", .6), plate("rear", .7)],
        screen=(.6, 0, 1.0), phone=(.6, -.3, 1.0), antenna=(-1.25, 0, 1.55)),

    # VW Tiguan: family SUV
    "tiguan": dict(
        front=2.24, rear=-2.28, axles=(1.35, -1.34), wheel=.358, arch=.408, track=.8, tyre=.235, rim=.25, style="five",
        top=[(-2.28, 1.1), (-2.23, 1.18), (-1.95, 1.56), (-1.6, 1.645), (-.4, 1.68), (.24, 1.635), (.98, 1.13), (1.5, 1.08), (2.05, .99), (2.24, .93)],
        belt=[(-2.28, 1.13), (-1.5, 1.1), (0, 1.06), (1.1, 1.03), (2.24, .95)],
        bottom=[(-2.28, .38), (-1.8, .25), (-1, .2), (1, .2), (1.8, .24), (2.24, .3)],
        plan=[(-2.28, .85), (-1.4, .92), (0, .92), (1.35, .92), (2.24, .85)],
        nose=[(.22, .1), (.38, .03), (.6, 0), (.8, .01), (.97, .06)], tail=[(.3, .08), (.55, 0), (.95, .015), (1.15, .07)],
        nose_bow=.17, crown=.04, cowl=.97, deck=-1.9, windows=(.72, .13, -1.66, -1.86), pillars=[(-.24, -.03, .08), (-1.16, -.06, .08)],
        screen_front=(.95, .3), screen_rear=(-2.17, -1.97), doors=(.84, -.24, -1.12), bonnet=(.97, 2.07),
        gate=(.66, .66, .56, 1.52), gate_x=-1.7, flap=(-1.7, .92), dash=.58, seats=(-.34, -1.2), seat_tall=.57, mirror=(.6, 1.11),
        cladding=.055, clad_sill=.13, rails=(.06, -1.75, .06), spoiler=(-1.92, .17, .57), side=[(0, .07), (.1, .03), (.35, .022), (.6, .006), (.78, 0), (.84, .006), (1, .035)],
        details=[
            dict(at="front", pair=True, shape=quad((.46, .79), (.86, .8), (.89, .92), (.46, .9)), mat="gloss_black",
                 strips=[strip(quad((.48, .883), (.88, .9), (.885, .913), (.48, .896), r=.004)), strip(bar(.48, .86, .805, .012)), *eyes(.845, .56, .65, .74)]),
            dict(at="front", shape=quad((-.45, .74), (.45, .74), (.45, .9), (-.45, .9)), mat="gloss_black", out=-.012, strips=[strip(bar(-.44, .44, z, .016), "alloy", -.002) for z in (.78, .82, .86)]),
            dict(at="front", shape=quad((-.7, .32), (.7, .32), (.6, .5), (-.6, .5), r=.05), mat="cladding", out=-.02, strips=slats(.6, (.38, .44))),
            dict(at="front", shape=bar(-.45, .45, .315, .04), mat="alloy", out=.01),
            dict(at="rear", pair=True, shape=quad((.42, .97), (.91, .93), (.91, 1.08), (.44, 1.075)), mat="red_lens", out=.006, reach=.32, strips=[strip(quad((.47, 1.02), (.9, .995), (.9, 1.01), (.47, 1.035), r=.004), "drl", .008)]),
            dict(at="rear", shape=bar(-.4, .4, 1.02, .022), mat="alloy", out=.004),
            dict(at="rear", shape=quad((-.76, .3), (.76, .3), (.68, .5), (-.68, .5), r=.04), mat="cladding", out=.004, strips=[strip(bar(-.5, .5, .37, .05), "alloy", .008)]),
            plate("front", .62), plate("rear", .8)],
        screen=(.56, 0, 1.075), phone=(.56, -.3, 1.075), antenna=(-1.5, 0, 1.65)),

    # Mercedes GLC: large SUV
    "glc": dict(
        grid=.082,  # the longest body: a slightly wider mesh keeps it under 80,000 triangles
        front=2.37, rear=-2.4, axles=(1.46, -1.42), wheel=.378, arch=.43, track=.82, tyre=.255, rim=.268, style="multi",
        top=[(-2.4, 1.12), (-2.34, 1.2), (-2.0, 1.56), (-1.6, 1.645), (-.4, 1.69), (.24, 1.645), (.98, 1.165), (1.5, 1.125), (2.15, 1.055), (2.37, 1.0)],
        belt=[(-2.4, 1.16), (-1.5, 1.11), (0, 1.075), (1.1, 1.06), (2.37, 1.0)],
        bottom=[(-2.4, .4), (-1.9, .26), (-1, .21), (1, .21), (1.9, .24), (2.37, .3)],
        plan=[(-2.4, .87), (-1.5, .945), (0, .94), (1.45, .945), (2.37, .88)],
        nose=[(.22, .09), (.38, .02), (.6, 0), (.85, 0), (1.03, .04)], tail=[(.3, .08), (.55, 0), (.98, .015), (1.2, .08)],
        nose_bow=.14, flare=.03, crown=.045, cowl=.97, deck=-1.95, windows=(.72, .13, -1.7, -1.96), pillars=[(-.26, -.03, .08), (-1.2, -.07, .08)],
        screen_front=(.95, .3), screen_rear=(-2.27, -2.02), doors=(.84, -.26, -1.17), bonnet=(.97, 2.2),
        gate=(.68, .68, .56, 1.52), gate_x=-1.75, flap=(-1.8, .95), dash=.58, seats=(-.36, -1.24), seat_tall=.57, mirror=(.6, 1.13),
        cladding=.03, clad_sill=.1, rails=(.06, -1.8, .06), rail_mat="alloy", spoiler=(-1.98, .18, .57),
        details=[
            dict(at="front", shape=quad((-.36, .62), (.36, .62), (.44, .9), (.38, .97), (-.38, .97), (-.44, .9), r=.05), mat="alloy", out=.004),
            dict(at="front", shape=quad((-.335, .645), (.335, .645), (.41, .895), (.365, .95), (-.365, .95), (-.41, .895), r=.04), mat="gloss_black", out=.007, hole=False,
                 strips=[strip(bar(-.37, .37, z, .013), "alloy", .011) for z in (.7, .75, .8, .85, .9)]),
            dict(at="front", pair=True, shape=quad((.5, .82), (.89, .83), (.92, .95), (.52, .94)), mat="gloss_black",
                 strips=[strip(quad((.53, .918), (.9, .93), (.905, .943), (.53, .932), r=.004)), strip(quad((.53, .85), (.6, .85), (.62, .9), (.605, .9), (.59, .863), (.53, .863), r=.003)), *eyes(.88, .69, .79, r=.024)]),
            dict(at="front", shape=quad((-.42, .33), (.42, .33), (.36, .48), (-.36, .48), r=.04), mat="cladding", out=-.02, strips=slats(.38, (.38, .43))),
            dict(at="front", pair=True, shape=quad((.55, .38), (.82, .42), (.8, .56), (.66, .54)), mat="gloss_black", out=-.012, strips=[strip(quad((.62, .44), (.8, .465), (.8, .478), (.62, .453), r=.003), "alloy", 0)]),
            dict(at="front", shape=bar(-.55, .55, .32, .04), mat="alloy", out=.01),
            dict(at="rear", pair=True, shape=quad((.36, 1.0), (.94, .985), (.94, 1.1), (.4, 1.105)), mat="red_lens", out=.006, reach=.36, strips=[strip(quad((.44, 1.05), (.52, 1.02), (.92, 1.02), (.92, 1.035), (.52, 1.035), (.45, 1.065), r=.003), "drl", .008)]),
            dict(at="rear", shape=quad((-.78, .32), (.78, .32), (.7, .5), (-.7, .5), r=.04), mat="cladding", out=.004, strips=[strip(bar(-.6, -.36, .4, .07), "alloy", .008), strip(bar(.36, .6, .4, .07), "alloy", .008)]),
            plate("front", .56), plate("rear", .82)],
        screen=(.56, 0, 1.09), phone=(.56, -.3, 1.09), antenna=(-1.5, 0, 1.655)),
}

# BMW X1: the size of the Tiguan, but shorter behind the wheels, lower, and with its own face and rims.
CARS["x1"] = {
    **CARS["tiguan"],
    "front": 2.2, "rear": -2.26, "style": "multi", "rail_mat": "alloy", "cladding": .04,
    "top": [(-2.26, 1.09), (-2.2, 1.17), (-1.93, 1.52), (-1.6, 1.6), (-.4, 1.635), (.24, 1.595), (.98, 1.125), (1.5, 1.085), (2.03, 1.01), (2.2, .95)],
    "bonnet": (.97, 2.03),
    "details": [
        dict(at="front", shape=quad((-.42, .74), (.42, .74), (.46, .83), (.42, .9), (-.42, .9), (-.46, .83)), mat="gloss_black", out=-.01,
             strips=slats(.4, (.79, .84))),
        dict(at="front", pair=True, shape=quad((.5, .8), (.86, .82), (.89, .92), (.52, .91)), mat="gloss_black",
             strips=[strip(quad((.52, .893), (.87, .902), (.875, .915), (.52, .905), r=.004)), *eyes(.85, .61, .73, r=.024)]),
        dict(at="front", shape=quad((-.68, .32), (.68, .32), (.6, .48), (-.6, .48), r=.05), mat="cladding", out=-.02, strips=slats(.58, (.38, .43))),
        dict(at="rear", pair=True, shape=quad((.46, .95), (.91, .93), (.91, 1.06), (.62, 1.07)), mat="red_lens", out=.006, reach=.32,
             strips=[strip(quad((.6, 1.0), (.9, .985), (.9, 1.0), (.6, 1.015), r=.004), "drl", .008)]),
        dict(at="rear", shape=quad((-.74, .3), (.74, .3), (.68, .48), (-.68, .48), r=.04), mat="cladding", out=.004),
        plate("front", .57), plate("rear", .8)],
    "screen": (.56, 0, 1.075), "phone": (.56, -.3, 1.075), "antenna": (-1.5, 0, 1.605),
}

# Opel Corsa: the smallest one, with a short bonnet and an upright tail
CARS["corsa"] = dict(
    front=2.03, rear=-2.03, axles=(1.24, -1.298), wheel=.315, arch=.357, track=.758, tyre=.205, rim=.217, style="split",
    top=[(-2.03, .94), (-1.985, 1.02), (-1.7, 1.335), (-1.38, 1.4), (-.4, 1.433), (.22, 1.392), (.98, .97), (1.42, .9), (1.86, .785), (2.03, .73)],
    belt=[(-2.03, .99), (-1.3, .965), (0, .91), (1.05, .87), (2.03, .765)],
    bottom=[(-2.03, .33), (-1.6, .19), (-1, .155), (1, .155), (1.58, .18), (2.03, .23)],
    plan=[(-2.03, .77), (-1.3, .872), (0, .875), (1.24, .872), (2.03, .765)],
    nose=[(.17, .1), (.3, .025), (.5, 0), (.65, .01), (.77, .05)], tail=[(.25, .07), (.45, 0), (.8, .012), (.98, .06)],
    cowl=.96, deck=-1.6, windows=(.69, .1, -1.06, -1.3), pillars=[(-.2, -.03, .075), (-1.0, -.05, .06)], rear_corner=.05,
    screen_front=(.94, .28), screen_rear=(-1.92, -1.73), doors=(.83, -.2, -.99), bonnet=(.96, 1.87),
    gate=(.6, .55, .5, 1.31), gate_x=-1.45, flap=(-1.5, .78), dash=.57, seats=(-.32, -1.06), seat_tall=.5, mirror=(.58, .955),
    spoiler=(-1.68, .15, .5),
    details=[
        dict(at="front", pair=True, shape=quad((.44, .615), (.77, .6), (.81, .725), (.5, .7)), mat="gloss_black",
             strips=[strip(quad((.465, .62), (.485, .62), (.525, .69), (.79, .708), (.795, .72), (.51, .702), r=.003)), *eyes(.65, .57, .67)]),
        dict(at="front", shape=bar(-.36, .36, .665, .05), mat="gloss_black", strips=slats(.34, (.665,), .008, "alloy")),
        dict(at="front", shape=quad((-.6, .25), (.6, .25), (.68, .41), (-.68, .41), r=.05), mat="cladding", out=-.02, strips=slats(.6, (.3, .35))),
        dict(at="rear", pair=True, shape=quad((.5, .8), (.86, .78), (.86, .925), (.58, .915)), mat="red_lens", out=.006, reach=.32,
             strips=[strip(quad((.57, .85), (.85, .84), (.85, .855), (.575, .865), r=.004), "drl", .008)]),
        dict(at="rear", shape=quad((-.64, .21), (.64, .21), (.56, .37), (-.56, .37), r=.04), mat="cladding", out=.004),
        plate("front", .5), plate("rear", .62)],
    screen=(.55, 0, .955), phone=(.55, -.3, .955), antenna=(-1.3, 0, 1.405))

# BMW X3: a large SUV with a long, flat bonnet and a square tail
CARS["x3"] = dict(
    grid=.082,
    front=2.37, rear=-2.385, axles=(1.46, -1.405), wheel=.366, arch=.417, track=.826, tyre=.24, rim=.263, style="five",
    top=[(-2.385, 1.12), (-2.33, 1.2), (-2.05, 1.53), (-1.65, 1.615), (-.45, 1.66), (.2, 1.62), (.95, 1.155), (1.5, 1.12), (2.18, 1.05), (2.37, .98)],
    belt=[(-2.385, 1.15), (-1.5, 1.12), (0, 1.075), (1.1, 1.05), (2.37, .99)],
    bottom=[(-2.385, .4), (-1.9, .26), (-1, .21), (1, .21), (1.9, .24), (2.37, .3)],
    plan=[(-2.385, .88), (-1.5, .955), (0, .95), (1.45, .955), (2.37, .89)],
    nose=[(.22, .1), (.38, .03), (.6, 0), (.85, 0), (1.0, .03)], tail=[(.3, .08), (.55, 0), (.98, .012), (1.2, .06)],
    nose_bow=.12, flare=.034, crown=.04, cowl=.94, deck=-2.0, windows=(.68, .1, -1.72, -1.95), pillars=[(-.28, -.03, .08), (-1.22, -.06, .08)], rear_corner=.09,
    screen_front=(.92, .27), screen_rear=(-2.26, -2.06), doors=(.81, -.28, -1.18), bonnet=(.94, 2.22),
    gate=(.7, .7, .58, 1.5), gate_x=-1.8, flap=(-1.8, .95), dash=.55, seats=(-.38, -1.26), seat_tall=.56, mirror=(.57, 1.125),
    cladding=.045, clad_sill=.12, rails=(.02, -1.82, .06), rail_mat="gloss_black", spoiler=(-2.03, .19, .58), flush_handles=True,
    side=[(0, .07), (.1, .03), (.35, .018), (.6, .004), (.74, 0), (.8, .012), (1, .035)],
    details=[
        dict(at="front", shape=quad((-.4, .66), (.4, .66), (.46, .78), (.4, .93), (-.4, .93), (-.46, .78), r=.035), mat="gloss_black", out=-.012,
             strips=[strip(bar(-.43, .43, z, .016), "alloy_dark", -.003) for z in (.72, .78, .84, .89)]),
        dict(at="front", pair=True, shape=quad((.54, .81), (.9, .84), (.92, .945), (.54, .92)), mat="gloss_black",
             strips=[strip(quad((.555, .895), (.905, .92), (.905, .933), (.555, .908), r=.004)), strip(bar(.56, .7, .828, .009)), *eyes(.862, .65, .76, r=.022)]),
        dict(at="front", shape=quad((-.5, .33), (.5, .33), (.44, .5), (-.44, .5), r=.04), mat="cladding", out=-.02, strips=slats(.44, (.39, .44))),
        dict(at="front", pair=True, shape=quad((.68, .36), (.8, .4), (.8, .62), (.72, .58)), mat="gloss_black", out=-.012),
        dict(at="rear", pair=True, shape=quad((.38, 1.0), (.94, .95), (.94, 1.09), (.42, 1.075)), mat="red_lens", out=.006, reach=.36,
             strips=[strip(quad((.44, 1.03), (.925, .99), (.925, 1.005), (.44, 1.045), r=.004), "drl", .008)]),
        dict(at="rear", shape=quad((-.78, .32), (.78, .32), (.7, .54), (-.7, .54), r=.04), mat="cladding", out=.004, strips=[strip(bar(-.5, .5, .39, .05), "alloy_dark", .008)]),
        plate("front", .575), plate("rear", .84)],
    screen=(.53, 0, 1.09), phone=(.53, -.3, 1.09), antenna=(-1.55, 0, 1.625))

# Audi A6: the estate, long and low, as most of them are in Germany
CARS["a6"] = dict(
    grid=.086,
    front=2.47, rear=-2.53, axles=(1.5, -1.423), wheel=.342, arch=.388, track=.806, tyre=.23, rim=.25, style="multi",
    top=[(-2.53, .95), (-2.47, 1.03), (-2.12, 1.33), (-1.7, 1.415), (-.55, 1.465), (.15, 1.428), (1.04, .965), (1.6, .91), (2.26, .8), (2.47, .74)],
    belt=[(-2.53, .985), (-1.6, .965), (0, .92), (1.1, .88), (2.47, .77)],
    bottom=[(-2.53, .34), (-2.0, .2), (-1, .16), (1, .16), (1.95, .19), (2.47, .24)],
    plan=[(-2.53, .82), (-1.6, .925), (0, .93), (1.5, .925), (2.47, .82)],
    nose=[(.18, .1), (.32, .025), (.52, 0), (.68, .005), (.8, .05)], tail=[(.26, .08), (.48, 0), (.82, .012), (1.0, .07)],
    cowl=1.02, deck=-2.1, windows=(.74, .06, -1.62, -2.02), pillars=[(-.28, -.03, .075), (-1.27, -.08, .065)], rear_corner=.06,
    screen_front=(1.0, .23), screen_rear=(-2.37, -2.12), doors=(.88, -.27, -1.2), bonnet=(1.02, 2.3),
    gate=(.68, .6, .56, 1.31), gate_x=-1.85, flap=(-1.9, .8), dash=.6, seats=(-.38, -1.26), seat_tall=.5, mirror=(.62, .97),
    rails=(-.05, -1.95, .06), rail_mat="alloy", spoiler=(-2.09, .18, .55), flush_handles=True,
    details=[
        dict(at="front", shape=quad((-.42, .4), (.42, .4), (.5, .5), (.46, .66), (-.46, .66), (-.5, .5), r=.04), mat="gloss_black", out=-.014,
             strips=slats(.44, (.45, .5, .56, .61), .01, "alloy_dark")),
        dict(at="front", pair=True, shape=quad((.5, .63), (.85, .655), (.87, .745), (.5, .7)), mat="gloss_black",
             strips=[*[strip(quad((y, .695 + (y - .5) * .1), (y + .035, .698 + (y - .5) * .1), (y + .035, .71 + (y - .5) * .1), (y, .707 + (y - .5) * .1), r=.002)) for y in (.525, .585, .645, .705, .765)],
                     *eyes(.672, .63, .74, r=.018)]),
        dict(at="front", pair=True, shape=quad((.62, .28), (.82, .32), (.8, .47), (.66, .46)), mat="cladding", out=-.016),
        dict(at="front", shape=bar(-.55, .55, .29, .07), mat="cladding", out=-.016),
        dict(at="rear", shape=bar(-.8, .8, .885, .035), mat="red_lens", out=.005, reach=.34),
        dict(at="rear", pair=True, shape=quad((.46, .84), (.92, .815), (.92, .925), (.5, .925)), mat="red_lens", out=.007, reach=.34, hole=False,
             strips=[strip(quad((y, .86), (y + .012, .86), (y + .03, .905), (y + .018, .905), r=.002), "drl", .009) for y in (.55, .62, .69, .76, .83)]),
        dict(at="rear", shape=quad((-.72, .22), (.72, .22), (.64, .38), (-.64, .38), r=.04), mat="cladding", out=.004, strips=[strip(bar(-.5, .5, .27, .03), "alloy", .008)]),
        plate("front", .53), plate("rear", .66)],
    screen=(.58, 0, .975), phone=(.58, -.3, .975), antenna=(-1.6, 0, 1.425))

# Tesla Model Y: electric, one long curve from nose to tail, no grille
CARS["model_y"] = dict(
    electric=True, grid=.084, soft=.09,
    front=2.33, rear=-2.46, axles=(1.47, -1.42), wheel=.354, arch=.4, track=.818, tyre=.25, rim=.26, style="aero", dark_rims=True,
    top=[(-2.46, 1.03), (-2.4, 1.1), (-2.0, 1.27), (-1.5, 1.455), (-.9, 1.58), (-.25, 1.624), (.35, 1.57), (1.2, 1.06), (1.65, .965), (2.15, .81), (2.33, .74)],
    belt=[(-2.46, 1.06), (-1.6, 1.07), (0, 1.01), (1.2, .955), (2.33, .77)],
    bottom=[(-2.46, .36), (-1.95, .22), (-1, .175), (1, .175), (1.85, .2), (2.33, .26)],
    plan=[(-2.46, .84), (-1.5, .95), (0, .945), (1.45, .945), (2.33, .82)],
    nose=[(.18, .1), (.34, .025), (.5, 0), (.62, .015), (.78, .08)], tail=[(.3, .08), (.55, 0), (.92, .01), (1.1, .05)],
    nose_bow=.26, cowl=1.16, deck=-1.6, windows=(.88, .2, -1.3, -1.92), pillars=[(-.2, -.03, .075), (-1.16, -.08, .06)], rear_corner=.05,
    screen_front=(1.14, .36), screen_rear=(-2.12, -1.42), doors=(.94, -.19, -1.1), bonnet=(1.16, 2.13),
    gate=(.7, .7, .6, 1.44), gate_x=-1.35, flap=(-1.9, .93), dash=.72, seats=(-.26, -1.1), seat_tall=.54, mirror=(.72, 1.06),
    cladding=.03, clad_sill=.09, flush_handles=True,
    details=[
        dict(at="front", pair=True, shape=quad((.5, .69), (.86, .7), (.88, .765), (.5, .725), r=.015), mat="gloss_black",
             strips=[strip(quad((.51, .712), (.86, .742), (.865, .754), (.51, .721), r=.003)), *eyes(.71, .66, .76, r=.013)]),
        dict(at="front", shape=quad((-.58, .28), (.58, .28), (.5, .37), (-.5, .37), r=.035), mat="cladding", out=-.02, strips=slats(.5, (.325,))),
        dict(at="rear", pair=True, shape=quad((.44, .965), (.93, .94), (.93, 1.05), (.5, 1.045)), mat="red_lens", out=.006, reach=.36,
             strips=[strip(quad((.53, 1.018), (.92, 1.02), (.92, 1.034), (.53, 1.031), r=.003), "drl", .008)]),
        dict(at="rear", shape=quad((-.74, .24), (.74, .24), (.66, .45), (-.66, .45), r=.05), mat="cladding", out=.004),
        plate("front", .47), plate("rear", .8)],
    screen=(.7, 0, 1.03), phone=(.7, -.3, 1.03), antenna=(-1.05, 0, 1.555))

# Skoda Elroq: electric, short and upright, with a closed panel instead of a grille
CARS["elroq"] = dict(
    electric=True, rear_drums=True,
    front=2.19, rear=-2.298, axles=(1.385, -1.38), wheel=.36, arch=.41, track=.812, tyre=.235, rim=.26, style="turbine",
    top=[(-2.298, 1.08), (-2.245, 1.16), (-1.93, 1.5), (-1.55, 1.585), (-.4, 1.625), (.3, 1.58), (1.08, 1.105), (1.5, 1.055), (2.02, .96), (2.19, .89)],
    belt=[(-2.298, 1.11), (-1.5, 1.1), (0, 1.04), (1.1, 1.005), (2.19, .92)],
    bottom=[(-2.298, .38), (-1.8, .24), (-1, .19), (1, .19), (1.8, .23), (2.19, .3)],
    plan=[(-2.298, .85), (-1.4, .938), (0, .935), (1.38, .938), (2.19, .86)],
    nose=[(.22, .1), (.38, .03), (.6, 0), (.78, .01), (.93, .05)], tail=[(.3, .08), (.55, 0), (.95, .015), (1.15, .07)],
    nose_bow=.15, crown=.042, cowl=1.05, deck=-1.88, windows=(.79, .18, -1.5, -1.82), pillars=[(-.2, -.03, .08), (-1.12, -.08, .09)], rear_corner=.05,
    screen_front=(1.03, .35), screen_rear=(-2.18, -1.95), doors=(.9, -.2, -1.1), bonnet=(1.05, 2.02),
    gate=(.67, .66, .55, 1.47), gate_x=-1.68, flap=(-1.72, .92), dash=.64, seats=(-.3, -1.16), seat_tall=.55, mirror=(.66, 1.09),
    cladding=.06, clad_sill=.14, rails=(.1, -1.65, .06), rail_mat="gloss_black", spoiler=(-1.9, .18, .56),
    details=[
        dict(at="front", shape=quad((-.5, .745), (.5, .745), (.52, .86), (-.52, .86), r=.02), mat="gloss_black", out=.003),
        dict(at="front", pair=True, shape=quad((.55, .74), (.86, .765), (.89, .875), (.55, .86)), mat="gloss_black",
             strips=[strip(quad((.56, .838), (.875, .85), (.88, .863), (.56, .85), r=.004)), *eyes(.795, .64, .75, r=.024)]),
        dict(at="front", shape=quad((-.62, .32), (.62, .32), (.56, .5), (-.56, .5), r=.05), mat="cladding", out=-.02, strips=slats(.54, (.38, .44))),
        dict(at="rear", pair=True, shape=quad((.46, .99), (.92, .94), (.92, 1.075), (.72, 1.075), (.68, 1.035), (.46, 1.04)), mat="red_lens", out=.006, reach=.33,
             strips=[strip(quad((.5, 1.005), (.9, .975), (.9, .99), (.5, 1.02), r=.004), "drl", .008)]),
        dict(at="rear", shape=quad((-.76, .3), (.76, .3), (.68, .53), (-.68, .53), r=.04), mat="cladding", out=.004, strips=[strip(bar(-.4, .4, .37, .05), "alloy_dark", .008)]),
        plate("front", .59), plate("rear", .8)],
    screen=(.62, 0, 1.055), phone=(.62, -.3, 1.055), antenna=(-1.4, 0, 1.59))
