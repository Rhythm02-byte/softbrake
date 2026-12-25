"""Measurements of our car types, in metres. Front is +X. See car_kit.py for what each value does.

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
    # Small car, like Opel Corsa or VW Polo
    "supermini": dict(
        front=1.98, rear=-2.0, axles=(1.2, -1.32), wheel=.312, arch=.354, track=.765, tyre=.205, rim=.212, style="five",
        top=[(-2.0, .95), (-1.95, 1.02), (-1.66, 1.35), (-1.3, 1.425), (-.35, 1.455), (.22, 1.41), (.93, .985), (1.4, .915), (1.83, .8), (1.98, .75)],
        belt=[(-2.0, 1.02), (-1.4, 1.0), (-.3, .925), (1, .88), (2, .78)],
        bottom=[(-2, .33), (-1.6, .2), (-1, .16), (1, .16), (1.55, .18), (1.98, .23)],
        plan=[(-2.0, .79), (-1.4, .87), (0, .87), (1.2, .87), (1.98, .78)],
        nose=[(.17, .09), (.3, .02), (.5, 0), (.65, .015), (.78, .06)], tail=[(.25, .07), (.45, 0), (.8, .015), (1.0, .07)],
        cowl=.92, deck=-1.6, windows=(.66, .1, -1.14, -1.42), pillars=[(-.24, -.03, .075)], rear_corner=.1,
        screen_front=(.9, .28), screen_rear=(-1.89, -1.69), doors=(.78, -.24, -1.0), bonnet=(.92, 1.83),
        gate=(.6, .56, .52, 1.32), gate_x=-1.4, flap=(-1.5, .8), dash=.55, seats=(-.36, -1.1), seat_tall=.5, mirror=(.55, .97),
        spoiler=(-1.62, .14, .52),
        details=[
            dict(at="front", pair=True, shape=quad((.44, .64), (.8, .67), (.83, .77), (.47, .725)), mat="gloss_black",
                 strips=[strip(quad((.46, .652), (.5, .652), (.52, .715), (.48, .715), r=.005)), strip(quad((.5, .7), (.8, .732), (.8, .748), (.5, .715), r=.004)), *eyes(.688, .59, .68)]),
            dict(at="front", shape=quad((-.42, .645), (.42, .645), (.445, .72), (-.445, .72)), mat="gloss_black"),
            dict(at="front", shape=quad((-.5, .25), (.5, .25), (.44, .4), (-.44, .4), r=.04), mat="cladding", out=-.018, strips=slats(.45, (.3, .35))),
            dict(at="front", pair=True, shape=quad((.6, .28), (.74, .3), (.74, .44), (.66, .42)), mat="gloss_black"),
            dict(at="rear", pair=True, shape=quad((.5, .84), (.86, .82), (.86, .98), (.6, .98), (.5, .92)), mat="red_lens", out=.006, reach=.3, strips=[strip(bar(.55, .84, .885, .018), "drl", .008)]),
            dict(at="rear", shape=quad((-.62, .22), (.62, .22), (.56, .38), (-.56, .38), r=.04), mat="cladding", out=.004),
            plate("front", .5), plate("rear", .69)],
        screen=(.52, 0, .965), phone=(.52, -.29, .965), antenna=(-1.25, 0, 1.425)),

    # Compact hatchback, like VW Golf
    "hatchback": dict(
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

    # Small crossover, like VW T-Roc or T-Cross
    "crossover": dict(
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

    # Family SUV, like VW Tiguan or BMW X1
    "suv": dict(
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

    # Large SUV, like Mercedes GLC, BMW X3 or Skoda Kodiaq
    "large_suv": dict(
        grid=.078,  # the longest body: a slightly wider mesh keeps it under 80,000 triangles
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

    # Electric SUV, like Tesla Model Y or Skoda Enyaq
    "electric_suv": dict(
        front=2.36, rear=-2.4, axles=(1.47, -1.43), wheel=.362, arch=.41, track=.82, tyre=.255, rim=.262, style="aero",
        top=[(-2.4, 1.05), (-2.32, 1.13), (-1.95, 1.33), (-1.2, 1.555), (-.3, 1.625), (.35, 1.565), (1.32, 1.0), (1.7, .92), (2.15, .8), (2.36, .73)],
        belt=[(-2.4, 1.12), (-1.6, 1.08), (0, 1.0), (1.3, .93), (2.36, .74)],
        bottom=[(-2.4, .37), (-1.9, .22), (-1, .175), (1, .175), (1.9, .2), (2.36, .25)],
        plan=[(-2.4, .83), (-1.5, .945), (0, .945), (1.4, .945), (2.36, .82)],
        nose=[(.17, .09), (.3, .02), (.5, 0), (.62, .02), (.76, .08)], tail=[(.3, .08), (.55, 0), (.9, .015), (1.12, .08)],
        nose_bow=.24, flare=.026, soft=.1, cowl=1.28, deck=-1.7, windows=(1.0, .3, -1.42, -1.86), pillars=[(-.14, -.03, .08), (-1.16, -.1, .08)], rear_corner=.05,
        screen_front=(1.27, .42), screen_rear=(-2.22, -1.42), doors=(1.02, -.14, -1.12), bonnet=(1.3, 2.16),
        gate=(.66, .66, .6, 1.4), gate_x=-1.3, flap=(-1.8, .92), dash=.72, seats=(-.26, -1.2), seat_tall=.55, mirror=(.84, 1.04), flush_handles=True,
        side=[(0, .06), (.1, .02), (.3, .012), (.6, 0), (.85, .006), (1, .04)],
        details=[
            dict(at="front", pair=True, shape=quad((.44, .68), (.84, .635), (.87, .72), (.46, .725), r=.02), mat="gloss_black",
                 strips=[strip(quad((.47, .705), (.86, .7), (.862, .714), (.47, .718), r=.004)), *eyes(.68, .6, .69, r=.018)]),
            dict(at="front", shape=bar(-.44, .44, .712, .012), mat="drl"),
            dict(at="front", shape=quad((-.66, .24), (.66, .24), (.56, .36), (-.56, .36), r=.04), mat="cladding", out=-.018, strips=slats(.58, (.28, .32))),
            dict(at="rear", shape=bar(-.92, .92, 1.0, .05), mat="gloss_black", reach=.34, strips=[strip(bar(-.9, .9, 1.0, .02), "red_lens", .006)]),
            dict(at="rear", pair=True, shape=quad((.6, .965), (.93, .955), (.93, 1.035), (.62, 1.035)), mat="red_lens", out=.008, reach=.34, hole=False),
            dict(at="rear", shape=quad((-.74, .26), (.74, .26), (.66, .44), (-.66, .44), r=.04), mat="cladding", out=.004),
            plate("front", .48), plate("rear", .76)],
        screen=(.7, 0, 1.01), phone=(.7, -.32, 1.01), antenna=(-1.2, 0, 1.555)),

    # Electric hatchback, like VW ID.3
    "electric_hatch": dict(
        front=2.11, rear=-2.15, axles=(1.4, -1.37), wheel=.345, arch=.39, track=.79, tyre=.225, rim=.25, style="turbine", dark_rims=True,
        top=[(-2.15, 1.0), (-2.1, 1.08), (-1.8, 1.43), (-1.4, 1.515), (-.3, 1.565), (.42, 1.51), (1.4, .985), (1.7, .92), (1.98, .82), (2.11, .77)],
        belt=[(-2.15, 1.04), (-1.4, 1.02), (0, .965), (1.3, .91), (2.11, .78)],
        bottom=[(-2.15, .35), (-1.75, .2), (-1, .165), (1, .165), (1.75, .19), (2.11, .24)],
        plan=[(-2.15, .81), (-1.4, .9), (0, .905), (1.4, .9), (2.11, .8)],
        nose=[(.17, .09), (.3, .02), (.5, 0), (.65, .015), (.8, .07)], tail=[(.28, .07), (.5, 0), (.85, .015), (1.05, .07)],
        nose_bow=.22, soft=.08, cowl=1.35, deck=-1.7, windows=(1.06, .34, -1.24, -1.5), pillars=[(-.14, -.03, .08), (-1.1, -.07, .06)], rear_corner=.05,
        screen_front=(1.34, .47), screen_rear=(-2.03, -1.83), doors=(1.02, -.14, -1.1), bonnet=(1.38, 1.96),
        gate=(.62, .6, .56, 1.4), gate_x=-1.5, flap=(-1.62, .85), dash=.75, seats=(-.24, -1.15), seat_tall=.54, mirror=(.84, 1.01), flush_handles=True,
        spoiler=(-1.76, .17, .55), spoiler_mat="gloss_black",
        details=[
            dict(at="front", pair=True, shape=quad((.45, .665), (.6, .635), (.83, .66), (.86, .765), (.47, .725), r=.03), mat="gloss_black",
                 strips=[strip(quad((.48, .71), (.845, .745), (.848, .758), (.48, .722), r=.004)), *eyes(.688, .59, .71, r=.024)]),
            dict(at="front", shape=bar(-.45, .45, .712, .012), mat="drl"),
            dict(at="front", shape=quad((-.7, .25), (.7, .25), (.6, .42), (-.6, .42), r=.05), mat="cladding", out=-.018, strips=slats(.6, (.29, .335, .38))),
            dict(at="rear", shape=quad((-.64, .9), (.64, .9), (.6, 1.07), (-.6, 1.07), r=.04), mat="gloss_black", reach=.3),
            dict(at="rear", pair=True, shape=quad((.4, .915), (.9, .885), (.9, 1.0), (.42, 1.0), r=.025), mat="red_lens", out=.008, reach=.3, hole=False, strips=[strip(quad((.44, .955), (.89, .94), (.89, .953), (.44, .968), r=.003), "drl", .01)]),
            dict(at="rear", shape=quad((-.66, .23), (.66, .23), (.6, .4), (-.6, .4), r=.04), mat="cladding", out=.004),
            plate("front", .53), plate("rear", .7)],
        screen=(.73, 0, .985), phone=(.73, -.3, .985), antenna=(-1.35, 0, 1.52)),

    # Saloon, like BMW 5 Series, Mercedes C- or E-Class
    "saloon": dict(
        front=2.44, rear=-2.46, axles=(1.52, -1.4), wheel=.343, arch=.388, track=.8, tyre=.245, rim=.245, style="double",
        top=[(-2.46, 1.03), (-2.4, 1.07), (-1.95, 1.11), (-1.1, 1.4), (-.45, 1.46), (.12, 1.425), (.95, 1.02), (1.5, .965), (2.2, .86), (2.44, .8)],
        belt=[(-2.46, 1.0), (-1.5, .985), (0, .935), (1.1, .91), (2.44, .82)],
        bottom=[(-2.46, .34), (-1.9, .2), (-1, .155), (1, .155), (1.95, .18), (2.44, .23)],
        plan=[(-2.46, .82), (-1.5, .92), (0, .92), (1.5, .92), (2.44, .82)],
        nose=[(.17, .1), (.3, .03), (.5, 0), (.7, .005), (.83, .05)], tail=[(.27, .08), (.5, 0), (.85, 0), (1.02, .035)],
        nose_bow=.2, cowl=.94, deck=-1.9, windows=(.66, .02, -1.02, -1.5), pillars=[(-.3, -.03, .07), (-1.16, -.02, .05)], rear_corner=.03,
        screen_front=(.92, .18), screen_rear=(-1.88, -1.14), doors=(.78, -.3, -1.12), bonnet=(.95, 2.24), flap=(-1.75, .82),
        dash=.54, seats=(-.4, -1.18), seat_tall=.48, mirror=(.54, .98),
        details=[
            dict(at="front", shape=quad((-.36, .56), (.36, .56), (.41, .66), (.38, .735), (-.38, .735), (-.41, .66), r=.03), mat="gloss_black", out=-.01,
                 strips=[strip(bar(-w, w, z, .012), "alloy", -.002) for w, z in ((.36, .595), (.385, .635), (.385, .675), (.365, .71))]),
            dict(at="front", pair=True, shape=quad((.42, .69), (.84, .655), (.87, .77), (.44, .765)), mat="gloss_black",
                 strips=[strip(quad((.46, .74), (.86, .745), (.862, .758), (.46, .754), r=.004)), strip(quad((.5, .68), (.6, .672), (.6, .684), (.5, .693), r=.003)), *eyes(.712, .56, .7, r=.02)]),
            dict(at="front", shape=quad((-.66, .24), (.66, .24), (.56, .4), (-.56, .4), r=.04), mat="cladding", out=-.02, strips=slats(.57, (.29, .34))),
            dict(at="rear", pair=True, shape=quad((.36, .85), (.92, .82), (.92, .93), (.38, .94)), mat="red_lens", out=.006, reach=.4, strips=[strip(quad((.42, .89), (.9, .868), (.9, .88), (.42, .902), r=.003), "drl", .008)]),
            dict(at="rear", shape=rounded([(-.62, .99), (-.6, .64), (.6, .64), (.62, .99), (.61, .99), (.59, .65), (-.59, .65), (-.61, .99)], .02), mat="gloss_black", out=-.004),
            dict(at="rear", shape=quad((-.7, .22), (.7, .22), (.62, .36), (-.62, .36), r=.04), mat="cladding", out=.004, strips=[strip(bar(-.6, -.4, .29, .06), "alloy", .01), strip(bar(.4, .6, .29, .06), "alloy", .01)]),
            plate("front", .47), plate("rear", .76)],
        screen=(.52, 0, .985), phone=(.52, -.3, .985), antenna=(-.95, 0, 1.43)),

    # Four-door coupe, like Mercedes CLA or Audi A5
    "fastback": dict(
        front=2.34, rear=-2.38, axles=(1.45, -1.36), wheel=.338, arch=.38, track=.795, tyre=.235, rim=.245, style="split", dark_rims=True,
        top=[(-2.38, .98), (-2.3, 1.02), (-2.05, 1.065), (-1.1, 1.33), (-.4, 1.415), (.12, 1.385), (1.0, .965), (1.5, .91), (2.1, .79), (2.34, .72)],
        belt=[(-2.38, .97), (-1.5, .98), (0, .915), (1.1, .88), (2.34, .74)],
        bottom=[(-2.38, .32), (-1.85, .18), (-1, .14), (1, .14), (1.85, .16), (2.34, .2)],
        plan=[(-2.38, .8), (-1.4, .915), (0, .905), (1.4, .91), (2.34, .79)],
        nose=[(.15, .09), (.28, .02), (.45, 0), (.6, .02), (.75, .08)], tail=[(.25, .08), (.45, 0), (.8, 0), (.97, .04)],
        nose_bow=.25, flare=.03, soft=.09, tumble=.36, cowl=.98, deck=-1.9, windows=(.7, .04, -1.0, -1.48), pillars=[(-.28, -.03, .06)], rear_corner=.03,
        screen_front=(.96, .19), screen_rear=(-2.0, -1.12), doors=(.82, -.28, -1.1), bonnet=(1.0, 2.13), flap=(-1.7, .79), gate=(.6, .8, .56, 1.24), gate_x=-1.0,
        dash=.58, seats=(-.38, -1.12), seat_tall=.45, mirror=(.58, .95), flush_handles=True,
        details=[
            dict(at="front", shape=bar(-.46, .46, .635, .03), mat="gloss_black"),
            dict(at="front", shape=quad((-.5, .42), (.5, .42), (.42, .56), (-.42, .56), r=.04), mat="gloss_black", out=-.012, strips=slats(.44, (.46, .49, .52), mat="alloy_dark")),
            dict(at="front", pair=True, shape=quad((.5, .625), (.8, .6), (.84, .705), (.52, .69)), mat="gloss_black",
                 strips=[strip(quad((.53, .668), (.82, .682), (.822, .695), (.53, .681), r=.004)), *eyes(.64, .62, .71, r=.019)]),
            dict(at="front", pair=True, shape=quad((.6, .25), (.8, .27), (.78, .44), (.66, .4)), mat="gloss_black", out=-.012),
            dict(at="front", shape=bar(-.55, .55, .25, .05), mat="cladding", out=-.01),
            dict(at="rear", shape=bar(-.9, .9, .87, .055), mat="gloss_black", reach=.34, strips=[strip(bar(-.89, .89, .876, .016), "red_lens", .006)]),
            dict(at="rear", pair=True, shape=quad((.5, .83), (.91, .82), (.91, .905), (.54, .905)), mat="red_lens", out=.008, reach=.34, hole=False),
            dict(at="rear", shape=quad((-.7, .2), (.7, .2), (.6, .36), (-.6, .36), r=.04), mat="cladding", out=.004, strips=[strip(ellipse(-.5, .28, .055, .035, 24), "alloy", .012), strip(ellipse(.5, .28, .055, .035, 24), "alloy", .012)]),
            plate("front", .345), plate("rear", .68)],
        screen=(.56, 0, .95), phone=(.56, -.3, .95), antenna=(-.95, 0, 1.38)),

    # Panel van, like VW Transporter or Ford Transit Custom
    "transporter": dict(
        front=2.48, rear=-2.52, axles=(1.55, -1.52), wheel=.345, arch=.395, track=.86, tyre=.215, rim=.222, style="steel",
        top=[(-2.52, 1.95), (-1.5, 1.97), (.5, 1.965), (1.02, 1.91), (1.72, 1.2), (2.05, 1.1), (2.36, 1.0), (2.48, .95)],
        belt=[(-2.52, 1.14), (0, 1.13), (1.2, 1.1), (2.48, .96)],
        bottom=[(-2.52, .38), (-1.9, .25), (-1, .2), (1, .2), (2.0, .22), (2.48, .27)],
        plan=[(-2.52, .94), (-1.8, .985), (0, .99), (1.5, .985), (2.48, .88)],
        nose=[(.2, .08), (.35, .02), (.55, 0), (.75, .015), (.98, .09)], tail=[(.3, 0), (1.0, .0), (1.9, .06)],
        nose_bow=.2, tail_bow=.03, screen_bow=.12, end_round=.06, tumble=.1, crown=.035, roof_round=.1, cowl=1.68, deck=-2.4,
        windows=(1.36, .86, .22, .2), pillars=[], rear_corner=.05, screen_front=(1.66, 1.08), screen_rear=(None, None),
        back_window=rounded([(-.68, 1.18), (.68, 1.18), (.62, 1.76), (-.62, 1.76)], .07),
        doors=(1.32, .1), door_foot=.12, bonnet=(1.68, 2.3), gate=(.84, .42, .78, 1.86), gate_x=-2.2, split_gate=(.42, 1.86), flap=(-.95, .85),
        side_gaps=[[(.02, 1.84), (.02, .34), (-1.0, .34), (-1.06, .7), (-1.12, .85), (-1.12, 1.84), (.02, 1.84)], [(-1.14, 1.2), (-2.3, 1.2)]],
        dash=1.1, seats=(.32,), seat_tall=.6, mirror=(1.2, 1.17), cladding=.035, clad_sill=.1,
        details=[
            dict(at="front", pair=True, shape=quad((.52, .8), (.86, .77), (.91, .95), (.84, .97), (.54, .89), r=.03), mat="gloss_black",
                 strips=[strip(quad((.54, .81), (.56, .81), (.58, .885), (.56, .885), r=.004)), strip(quad((.56, .87), (.86, .94), (.86, .955), (.56, .885), r=.004)), *eyes(.835, .67, .78, r=.032)]),
            dict(at="front", shape=quad((-.5, .78), (.5, .78), (.52, .88), (-.52, .88)), mat="gloss_black", out=-.01, strips=[strip(bar(-.5, .5, z, .013), "alloy", 0) for z in (.81, .85)]),
            dict(at="front", shape=quad((-.86, .22), (.86, .22), (.84, .44), (-.84, .44), r=.05), mat="cladding", out=.004, strips=[strip(bar(-.5, .5, .35, .12, .03), "gloss_black", .006)]),
            dict(at="rear", pair=True, shape=quad((.865, .86), (.96, .86), (.96, 1.36), (.865, 1.36), r=.03), mat="red_lens", out=.006, reach=.16, strips=[strip(quad((.875, .95), (.95, .95), (.95, 1.03), (.875, 1.03), r=.01), "drl", .008)]),
            dict(at="rear", shape=quad((-.9, .3), (.9, .3), (.9, .41), (-.9, .41), r=.03), mat="cladding", out=.02, hole=False),
            plate("front", .62), plate("rear", .78)],
        screen=(1.12, 0, 1.14), phone=(1.12, -.36, 1.14), antenna=(-1.9, 0, 1.955)),
}
