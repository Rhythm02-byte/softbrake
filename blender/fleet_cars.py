"""Measurements of our five cars, in metres. Each follows the type and size of the real car, as a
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
