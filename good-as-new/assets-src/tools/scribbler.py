"""Sabri's machine. It writes down what an engine says, and nobody who sees it believes that.

The arm is of his mother's sewing machine, the bell and the keys are of the till of a grocer who gave up, the drum was
a rolling pin, the second pen rides on a teaspoon, and what drives the drum was elastic for pyjamas. It stands on two
rubber feet because the third leg is the clamp that holds it to the car."""
import numpy as np

from lib import Shape, join, near, patchy, spline, sweep, tube
from lib.cast import lump, rod, slab
from lib.curves import disc, rect, rounded
from lib.lean import bar, brick, cut_out, face, limb, showing, slotted
from tools.common import Grip, Part, Tool, lying, printed, rings, scratched

HIGH = 0.094                 # top of the box
WIDE, DEEP = 0.25, 0.152
PAPER = 0.062                # how wide the till roll is
MIDDLE = -0.068              # where its middle runs
DRUM = (MIDDLE, HIGH + 0.031, 0.036)
DRUM_R = 0.0165
ROLL = (MIDDLE, HIGH + 0.056, -0.048)
ROLL_R = 0.027
WHEEL = (0.112, HIGH + 0.088, -0.006)


def _box() -> Shape:
    """Dovetailed badly, by somebody who repairs cars."""
    tall = HIGH - 0.018
    case = brick(WIDE - 0.012, tall - 0.008, DEEP - 0.012, 0.004, (2, 1, 1), wobble=0.0015, seed=4).move(0, 0.018, 0).material('wood', 'walnut', 0.3)
    lid = brick(WIDE, 0.012, DEEP, 0.004, (2, 1, 1), wobble=0.001, seed=9).move(0, HIGH - 0.012, 0).material('wood', 'oak', 0.2)
    lid.paint('bare', near((0.11, HIGH, 0.07), 0.05)).paint('dirt', near((-0.02, HIGH, 0.0), 0.09) * patchy(0.03, 0.5, 2))
    tails = [cut_out([(-0.006, -0.005), (0.006, -0.008), (0.006, 0.008), (-0.006, 0.005)], 0.0012, 0.0003).aim('z', 'y').move(s * (WIDE / 2 - 0.0125), y, DEEP / 2 - 0.0062).material('wood', 'pine')
             for s in (-1, 1) for y in (0.032, 0.051, 0.070)]
    nails = [slotted(0.0032, 0, 'brass').move(x, HIGH - 0.0004, z) for x, z in ((-0.116, 0.068), (0.116, 0.068), (0.116, -0.068), (-0.116, -0.068))]
    ring = [rings([(0.0125, 0.0002), (0.0152, 0.0004), (0.0148, 0.0006), (0.0125, 0.0003)], 18, ('paint', 'oil_old'), 60).move(0.030, HIGH, 0.052)]  # where a tea glass stands
    return join(case, lid, *tails, *nails, *ring)


def _arm() -> Shape:
    arm = lump(0.01, ('enamel', 'oil_black'))
    arm.add(slab(0.074, 0.016, 0.052, 0.007).move(0.062, 0, 0)).add(rod((0.064, 0.01, 0), (0.064, 0.088, 0), 0.0215, 0.0175), r=0.018)
    arm.add(rod((0.064, 0.088, 0), (-0.035, 0.094, 0), 0.0185, 0.0135), r=0.022).add(rod((-0.043, 0.104, 0), (-0.043, 0.062, 0), 0.0145, 0.0125), r=0.01)
    body = arm.shape(430).move(0, HIGH, WHEEL[2])
    body.paint('bare', near((-0.043, HIGH + 0.062, WHEEL[2]), 0.012) + near((0.062, HIGH + 0.108, WHEEL[2]), 0.02) * 0.7)
    front = WHEEL[2]
    # Gold flowers, half rubbed off. They only survive where no hand goes.
    vine = [[(0.052, 0.101, 0.0165), (0.028, 0.0985, 0.0165), (0.004, 0.1005, 0.0155), (-0.018, 0.0965, 0.0148)], [(0.066, 0.078, 0.0193), (0.061, 0.058, 0.0212), (0.069, 0.04, 0.0217), (0.063, 0.026, 0.0232)]]
    gold = [tube(spline([(x, HIGH + y, front + z) for x, y, z in v]), 0.0011, sides=4, step=0.02) for v in vine]
    for x, y, z in ((0.030, 0.0925, 0.0186), (0.008, 0.094, 0.0172), (0.067, 0.049, 0.0216), (0.057, 0.066, 0.0202)):
        petals = np.array([(np.cos(a) * k, np.sin(a) * k) for i in range(5) for a, k in ((i * 1.2566, 0.0052), (i * 1.2566 + 0.628, 0.0022))])
        gold.append(cut_out(petals, 0.0012, 0).aim('z', 'y').move(x, HIGH + y, front + z))
    return join(body, *[g.material('brass', 'brass') for g in gold]).wear(bare=0.7)


def _bell() -> Shape:
    """Of the till. It rings when the drawer opens. There is no drawer."""
    dome = rings([(0.0268, 0.010), (0.0276, 0.0115), (0.0262, 0.0195), (0.0195, 0.0275), (0.009, 0.0315), (0, 0.0322)], 16, ('chrome', 'chrome'), 60)
    under = rings([(0, 0.0105), (0.0268, 0.0105)], 16, ('chrome', 'steel'))
    knob = rings([(0.0045, 0.0315), (0.0045, 0.0345), (0.0022, 0.0372), (0, 0.0372)], 9, ('brass', 'brass'), 45)
    foot = rings([(0.0075, 0), (0.005, 0.004), (0.005, 0.011)], 9, ('brass', 'brass'))
    return join(dome, under, knob, foot).dent((0.012, 0.028, 0.012), 0.011, 0.003)


def _clamp() -> tuple[Shape, Shape]:
    """Of a mincer. The iron that doesn't turn, and the screw."""
    x = -WIDE / 2 - 0.0035
    outline = [(0.0, 0.0), (0.0, 0.086), (-0.012, 0.092), (-0.054, 0.092), (-0.060, 0.084), (-0.060, 0.074), (-0.052, 0.069), (-0.022, 0.069), (-0.017, 0.062), (-0.017, 0.026), (-0.023, 0.016), (-0.056, 0.0135), (-0.061, 0.008), (-0.059, 0.0)]
    iron = cut_out(rounded(outline, 0.004, 1), 0.024, 0.0035).smooth(35).aim('z', 'y').move(x + 0.006, 0, 0.004).project(seed=3).material('cast', 'green')
    iron.paint('bare', near((x - 0.05, 0.09, 0.016), 0.03) + near((x - 0.05, 0.0, 0.016), 0.03))
    pad = rings([(0.0095, 0.0135), (0.0095, 0.0185), (0, 0.0185)], 10, ('rubber', 'rubber')).move(x - 0.040, 0, 0.016)
    plates = [slotted(0.006, 0, 'zinc', True).aim('-x').move(x - 0.0105, y, 0.016) for y in (0.036, 0.055)]
    cx = x - 0.040
    turns = [q for i in range(7) for q in ((0.0062, 0.037 + i * 0.0121), (0.0078, 0.0430 + i * 0.0121))]
    screw = join(rings([(0, 0.0285), (0.0115, 0.0285), (0.0125, 0.0315), (0.0075, 0.0355), *turns, (0.0062, 0.123), (0.0095, 0.125), (0.0095, 0.139), (0, 0.1405)], 9, ('steel', 'steel'), 40).move(cx, 0, 0.016),
                 bar((cx - 0.004, 0.132, 0.016 - 0.026), (cx + 0.004, 0.132, 0.016 + 0.030), 0.0032, 6).material('steel', 'zinc'),
                 *[rings([(0, -0.004), (0.0052, -0.003), (0.0052, 0.003), (0, 0.004)], 7, ('steel', 'steel')).aim('z').move(cx + s * 0.004, 0.132, z) for s, z in ((-1, -0.011), (1, 0.047))])
    return join(iron, pad, *plates).wear(bare=1.2), screw.wear(bare=1.2)


def _paper() -> tuple[Shape, list]:
    """From the roll, slack under the nose of the machine, over the drum and down in front, where it curls. With the first strip it ever wrote on it."""
    x, r = MIDDLE, ROLL_R
    dy, dz = DRUM[1], DRUM[2]
    over = [(0, dy + np.cos(a) * (DRUM_R + 0.0019), dz + np.sin(a) * (DRUM_R + 0.0019)) for a in np.radians((-24, 0, 24, 48, 72, 94))]
    line = spline([(0, ROLL[1] + r * 0.1, ROLL[2] + r + 0.0004), (0, HIGH + 0.0400, -0.0130), (0, HIGH + 0.0372, 0.002), *over, (0, HIGH + 0.005, 0.0715), (0, 0.062, 0.0875), (0, 0.026, 0.093), (0, 0.004, 0.110), (0, 0.0022, 0.136), (0, 0.010, 0.153), (0, 0.021, 0.149)])
    p = line.at(np.linspace(0, 1, 32))
    sheet = showing(Shape.grid(np.stack([p + [x + s * PAPER / 2, 0, 0] for s in (-1, 1)])), (0, 1, 0.4)).smooth(70).project().thicken(0.0006).material('paper', 'paper').wear(bare=0)
    beat, dots = [], []
    n = 90
    for i in range(n):
        k = 0.36 + i / (n - 1) * 0.6
        q, way = line.at([k])[0], line.tangent([k])[0]
        up = np.cross(way, [1, 0, 0])
        up = up if up @ np.array([0, 1, 0.4]) > 0 else -up
        # Four strokes, one of them short: what this one says is that the third valve is burnt.
        kick = {0: 0.012, 1: -0.007, 2: 0.0028, 3: -0.0014}.get(i % 6, 0.0006) * (0.35 if (i // 6) % 4 == 2 else 1)
        beat.append((q + up * 0.0010 + [x - 0.006 + kick, 0, 0], up))
        if i % 12 == 0:
            dots.append(face(disc(0.0015, 6)).aim(up, (1, 0, 0)).move(q + up * 0.0011 + [x + 0.022, 0, 0]))
    at, ups = np.array([b[0] for b in beat]), np.array([b[1] for b in beat])
    way = np.gradient(at, axis=0)
    side = np.cross(ups, way)
    side /= np.linalg.norm(side, axis=1, keepdims=True)
    pen = Shape.grid(np.stack([at - side * 0.00055, at + side * 0.00055]))
    pen = showing(pen, (0, 1, 0.4)).project()
    ink_ = [s.material('paper', c, clean=True).wear(bare=0) for s, c in ((pen, 'carbon_blue'), (join(*dots), 'red'))]
    return join(sheet, *ink_), [[round(float(v), 4) for v in q] for q in line.at(np.linspace(0, 1, 9))]


def scribbler() -> Tool:
    base = _box()
    foot = rings([(0, 0), (0.0145, 0), (0.0165, 0.0035), (0.0155, 0.014), (0.012, 0.018), (0, 0.018)], 12, ('rubber', 'rubber'), 45)
    feet = [foot.copy().move(0.092, 0, z) for z in (-0.052, 0.052)]
    ground_clamp, screw = _clamp()

    # What carries the roll: two cheeks sawn out of a crate.
    cheeks = [cut_out(rounded([(-0.027, 0), (0.027, 0), (0.024, 0.045), (0.013, 0.072), (-0.013, 0.072), (-0.024, 0.045)], 0.004, 1), 0.0075, 0.0015).aim('x', 'y').move(x, HIGH, ROLL[2]).project(seed=i).material('wood', c)
              for i, (x, c) in enumerate(((MIDDLE - PAPER / 2 - 0.0165, 'pine'), (MIDDLE + PAPER / 2 + 0.009, 'oak')))]
    axle = join(bar((ROLL[0] - 0.054, ROLL[1], ROLL[2]), (ROLL[0] + 0.054, ROLL[1], ROLL[2]), 0.0042, 7).material('steel', 'zinc'),
                rings([(0.0042, 0), (0.0075, 0.001), (0.0075, 0.006), (0, 0.0072)], 8, ('brass', 'brass')).turn(z=-90).move(ROLL[0] + 0.054, ROLL[1], ROLL[2]))
    roll = join(rings([(0.0105, -PAPER / 2), (ROLL_R - 0.0005, -PAPER / 2 + 0.0004), (ROLL_R, -PAPER / 2 + 0.0012), (ROLL_R, PAPER / 2 - 0.0012), (ROLL_R - 0.0005, PAPER / 2 - 0.0004), (0.0105, PAPER / 2)], 22, ('paper', 'paper'), 40),
                *[rings([(0.0128, 0), (0.0128, 0.0012), (0.0085, 0.0012)], 12, ('cardboard', 'card')).turn(z=0 if s > 0 else 180).move(0, s * PAPER / 2, 0) for s in (-1, 1)],
                *[rings([(q, 0), (q + 0.0007, 0.0002)], 18, ('paper', 'grey_warm')).move(0, PAPER / 2 - 0.0002, 0) for q in (0.0165, 0.0215)])
    roll.turn(z=-90)

    # The drum was a rolling pin; its axle goes on to the pulley under the wheel.
    posts = [join(cut_out(rounded([(-0.011, 0), (0.011, 0), (0.0085, 0.039), (-0.0085, 0.039)], 0.004, 1), 0.0035, 0.0008).aim('x', 'y').move(x, HIGH, DRUM[2])).material('sheet', 'zinc') for x in (MIDDLE - PAPER / 2 - 0.0135, MIDDLE + PAPER / 2 + 0.008, 0.088)]
    drum = join(lying(rings([(0, -PAPER / 2 - 0.004), (0.0125, -PAPER / 2 - 0.004), (DRUM_R, -PAPER / 2 + 0.001), (DRUM_R + 0.0004, 0), (DRUM_R, PAPER / 2 - 0.001), (0.0125, PAPER / 2 + 0.004), (0, PAPER / 2 + 0.004)], 16, ('wood', 'pine'), 40)),
                bar((-0.052, 0, 0), (0.186, 0, 0), 0.004, 7).material('steel', 'steel'),
                lying(rings([(0.0045, 0.169), (0.0185, 0.169), (0.0185, 0.1715), (0.0135, 0.1755), (0.0185, 0.1795), (0.0185, 0.182), (0.0045, 0.182)], 16, ('bakelite', 'tomato'), 35)),
                cut_out([(-0.0024, -0.0024), (0.0024, -0.0024), (0.0024, 0.0024), (-0.0024, 0.0024)], 0.0014, 0).move(0.1755, 0.0182, 0).material('paint', 'white'))

    # The hand wheel, with a drawer knob to turn it by, and the elastic down to the drum.
    spokes = [limb([(0, np.cos(a) * 0.009, np.sin(a) * 0.009), (0.001, np.cos(a) * 0.02, np.sin(a) * 0.02), (0, np.cos(a) * 0.0335, np.sin(a) * 0.0335)], [0.0042, 0.003, 0.0038], 6) for a in np.radians((20, 110, 200, 290))]
    crank = join(lying(rings([(0.0325, -0.0062), (0.0385, -0.0055), (0.0405, 0.0), (0.0385, 0.0055), (0.0325, 0.0062), (0.0325, -0.0062)], 20, None, 40)),
                 lying(rings([(0, -0.014), (0.0062, -0.014), (0.0062, -0.007), (0.0115, -0.006), (0.0115, 0.0075), (0.0065, 0.0105), (0, 0.0105)], 12, None, 40)), *spokes).project().material('chrome', 'steel')
    crank = join(crank, lying(rings([(0.0062, 0.0105), (0.0142, 0.0105), (0.0142, 0.0125), (0.0108, 0.015), (0.0142, 0.0175), (0.0142, 0.0195), (0, 0.0195)], 14, ('wood', 'pine'), 35)),
                 lying(rings([(0.0032, 0.004), (0.0032, 0.013), (0.0062, 0.0145), (0.0092, 0.022), (0.0108, 0.034), (0.0098, 0.0445), (0.0052, 0.0495), (0, 0.0498)], 12, ('wood_painted', 'mustard'), 50)).move(0, 0.0295, 0.0195))
    crank.paint('bare', near((0.0, 0.034, 0.0), 0.03) * 0.7 + near((0.04, 0.0295, 0.0195), 0.016) * 0.8)
    a, b = np.array(WHEEL) + [0.015, 0, 0], np.array(DRUM) + [0.1755, 0, 0]
    way = np.degrees(np.arctan2(b[2] - a[2], b[1] - a[1]))
    loop = [a + [0, np.cos(q) * 0.0118, np.sin(q) * 0.0118] for q in np.radians(np.linspace(way + 95, way + 265, 7))] + [b + [0, np.cos(q) * 0.0145, np.sin(q) * 0.0145] for q in np.radians(np.linspace(way - 85, way + 85, 7))]
    belt = sweep(rect(0.0046, 0.0016, 0), spline(loop, closed=True), up='x', step=0.02, edge=0, angle=20).smooth(60).material('weave', 'cream')
    mid = (loop[-1] + loop[0]) / 2
    knot = join(lump(0.002, ('weave', 'cream')).add(rod((-0.002, -0.0025, 0), (0.002, 0.0025, 0), 0.0033, 0.003)).shape(70).move(mid), *[limb([mid, mid + q], [0.0014, 0.0018], 4, ('weave', 'cream')) for q in ([0.006, -0.012, 0.007], [0.009, -0.004, 0.012])])

    # The pen that listens. It hangs on the needle bar; a cable pulls at its tail.
    tip = np.array([MIDDLE - 0.006, DRUM[1] + DRUM_R + 0.001, DRUM[2] + 0.001])
    hang = np.array([-0.043, HIGH + 0.0605, WHEEL[2]])
    bar_ = join(bar(hang + [0, 0.012, 0], hang + [0, -0.018, 0], 0.0034, 8).material('steel', 'steel'), rings([(0.0062, -0.0125), (0.0062, -0.0015), (0.004, 0.0005), (0, 0.0005)], 8, ('brass', 'brass')).move(hang),
                slotted(0.004, 0.004, 'brass').aim((-0.5, 0, 1)).move(hang + [-0.0035, -0.007, 0.0055]))
    reach = tip - hang
    out = join(limb([hang + [0.013, -0.0165, -0.011], hang + [0, -0.0165, 0], hang + reach * [0.55, 0, 0.6] + [0, -0.0135, 0], tip + [0.001, 0.0095, -0.004]], [(0.0042, 0.0016), (0.0042, 0.0016), (0.003, 0.0014), (0.0022, 0.0014)], 6).material('steel', 'aluminium'),
               join(rings([(0.0004, 0), (0.0014, 0.004), (0.0014, 0.007), (0.0036, 0.0105), (0.0038, 0.036), (0.003, 0.0385), (0, 0.0385)], 8, ('bakelite', 'blue')), rings([(0.0004, -0.0001), (0.0015, 0.0042), (0.0015, 0.0068)], 7, ('brass', 'brass'))).aim((0.16, 1, -0.2)).move(tip),
               rings([(0.004, 0.0085), (0.0052, 0.0095), (0.0052, 0.0165), (0.004, 0.0175)], 8, ('vinyl', 'wire_yellow')).aim((0.16, 1, -0.2)).move(tip))
    pen = join(out, bar_)

    # The pen that counts: a red pencil stub on a teaspoon, which the wheel's cam kicks once a turn.
    pivot = np.array([0.004, HIGH + 0.047, 0.030])
    dot = np.array([MIDDLE + 0.022, DRUM[1] + DRUM_R + 0.0035, DRUM[2] - 0.002])
    stand = join(bar((pivot[0], HIGH, pivot[2] - 0.006), pivot + [0, 0.004, -0.006], 0.0034, 6), bar(pivot + [0, 0, -0.0095], pivot + [0, 0, 0.007], 0.0024, 6)).material('brass', 'brass')
    spoon = limb([pivot + [0.052, 0.013, -0.004], pivot + [0.03, 0.004, -0.001], pivot, dot + [0.018, 0.0085, 0], dot + [0.009, 0.0105, 0], dot + [-0.003, 0.0095, 0], dot + [-0.012, 0.0105, 0]],
                 [(0.0052, 0.0009), (0.0036, 0.0011), (0.0028, 0.0013), (0.0025, 0.0012), (0.0082, 0.0014), (0.0092, 0.0014), (0.0042, 0.0012)], 8, ('chrome', 'chrome'))
    stub = join(rings([(0.0005, 0), (0.0031, 0.0075)], 6, ('wood', 'pine')), rings([(0.0031, 0.0075), (0.0031, 0.0265), (0, 0.0265)], 6, ('wood_painted', 'red'), 20), rings([(0.0004, -0.0001), (0.0013, 0.0027)], 6, ('paint', 'red'))).aim((0.1, 1, 0.12)).move(dot)
    wound = rings([(0.004, 0.0088), (0.0045, 0.0105), (0.0045, 0.0128), (0.004, 0.0142)], 7, ('steel', 'copper')).aim((0.1, 1, 0.12)).move(dot)
    counter = join(spoon, stub, wound)

    # The till: two keys on levers, and the flags they push up. Fifty is off.
    plate = cut_out(rounded(rect(0.066, 0.038, 0), 0.004, 1), 0.002, 0.0006).aim('z', 'y').move(0.080, 0.056, DEEP / 2 - 0.0062).material('sheet', 'zinc')
    slots = [face(rect(0.0045, 0.027, 0)).aim('z', 'y').move(x, 0.056, DEEP / 2 - 0.0038).material('rubber', 'soot', clean=True) for x in (0.066, 0.094)]

    def key(x: float, words: str, colour: str) -> Shape:
        cap = join(rings([(0.0105, 0), (0.0118, 0.0015), (0.0118, 0.0045), (0.0105, 0.006), (0, 0.0055)], 14, ('bakelite', colour), 40), printed(words, 0.0085, 'ink', level=0.0061, font='plate', craft='paint'))
        rim = rings([(0.0112, 0.0056), (0.0121, 0.0066), (0.0112, 0.0072)], 14, ('chrome', 'chrome'), 45)
        return join(bar((x, 0.056, DEEP / 2 - 0.012), (x, 0.056, DEEP / 2 + 0.016), 0.0028, 6).material('steel', 'steel'), join(cap, rim).turn(x=62).move(x, 0.0565, DEEP / 2 + 0.0155))
    still_key = key(0.094, '50', 'cream').turn_about('x', 9, (0, 0.056, 0.05))
    switch = key(0.066, '1', 'cream')
    flag_box = join(brick(0.058, 0.036, 0.016, 0.002).material('sheet', 'zinc'), face(rect(0.046, 0.024, 0)).aim('z', 'y').move(0, 0.0185, 0.0081).material('rubber', 'soot', clean=True)).move(0.079, HIGH, 0.056)
    flag = join(cut_out(rounded(rect(0.0205, 0.021, 0), 0.0025, 1), 0.0012, 0.0003), printed('1', 0.0165, 'ink', level=0.0014, font='plate', craft='paint')).aim('z', 'y').material('enamel', 'white', where=lambda p, n: p[:, 2] < 0.0013).move(0.068, HIGH + 0.0185, 0.0645)
    flag2 = join(cut_out(rounded(rect(0.0205, 0.021, 0), 0.0025, 1), 0.0012, 0.0003), printed('50', 0.0135, 'red', level=0.0014, font='plate', craft='paint')).aim('z', 'y').material('enamel', 'white', where=lambda p, n: p[:, 2] < 0.0013).move(0.0905, HIGH + 0.0125, 0.0645)

    # Its name, painted by hand: what a till is called, and what this is.
    name = join(cut_out(rounded(rect(0.070, 0.030, 0), 0.003, 1), 0.0022, 0.0006).material('enamel', 'cream'), printed('YAZAR', 0.0142, 'sanayi_blue', 0.0, 0.0005, 'brush', 0.012, 'paint', 1.5, level=0.0024),
                scratched([[(-0.029, -0.0102), (-0.004, -0.0108), (0.027, -0.0100)]], 0.0011, 'red').move(0, 0.0024, 0)).aim('z', 'y').move(0.004, 0.053, DEEP / 2 - 0.0062)
    ends = [slotted(0.003, 0, 'brass').aim('z').move(0.004 + s * 0.0312, 0.053, DEEP / 2 - 0.004) for s in (-1, 1)]

    # A brake cable of a bicycle runs from the pen to the clip in which the rod is held.
    start = hang + [0.004, -0.0165, -0.016]
    lead = spline([start, start + [0.006, 0.004, -0.03], (-0.015, HIGH + 0.03, -0.078), (0.02, 0.07, -0.105), (0.08, 0.012, -0.112), (0.155, 0.0045, -0.09), (0.186, 0.0045, -0.03), (0.178, 0.0045, 0.03), (0.182, 0.0075, 0.062)])
    cable = tube(lead, 0.0037, sides=6, step=0.03, angle=30).smooth(60).material('vinyl', 'cream')
    clip = join(sweep(rect(0.013, 0.0022, 0), spline([(0.0115, 0.0135, 0), (0.0062, 0.0075, 0), (0.0088, 0.0028, 0), (0, 0.0002, 0), (-0.0088, 0.0028, 0), (-0.0062, 0.0075, 0), (-0.0115, 0.0135, 0)]), up='z', step=0.008, edge=0).smooth(50).material('brass', 'copper'),
                rings([(0.0045, 0), (0.0062, 0.003), (0.0062, 0.013), (0.0042, 0.0155)], 8, ('brass', 'brass')).aim('-z').move(0, 0.0055, -0.0062)).move(0.182, 0.0012, 0.086)

    paper, runs = _paper()
    body = join(base, *feet, ground_clamp, *cheeks, axle, *posts, _arm(), _bell().move(0.096, HIGH, -0.052), belt, knot, stand, plate, *slots, still_key, flag_box, flag2, name, *ends, cable, clip)
    body.paint('dirt', near((-0.068, HIGH, 0.03), 0.045) * 0.55 + near((0.125, 0.05, 0.03), 0.04) * 0.35).paint('wet', near((0.092, HIGH, 0.0), 0.02) * 0.6)
    return Tool(body, 4.1, (Grip('key', (WHEEL[0] + 0.043, WHEEL[1] + 0.0295 + 0.0098, WHEEL[2] + 0.0195), '-y', '-x', 'crank'), Grip('rest', (0.03, HIGH + 0.1105, WHEEL[2] + 0.001), '-y', '-x', 'carry')), (
        Part('turn:scribbler.crank', crank.move(WHEEL), WHEEL, 'x', props={'free': True}),
        Part('turn:scribbler.drum', drum.move(DRUM), DRUM, 'x', props={'free': True, 'r': DRUM_R}),
        Part('turn:scribbler.roll', roll.move(ROLL), ROLL, 'x', props={'free': True, 'r': ROLL_R}),
        Part('turn:scribbler.pen', pen, tuple(hang), 'y', (-16, 16), props={'tip': [round(float(v), 4) for v in tip - hang]}),
        Part('turn:scribbler.dots', counter, tuple(pivot), 'z', (-9, 0), props={'tip': [round(float(v), 4) for v in dot - pivot]}),
        Part('turn:scribbler.switch', switch, (0.066, 0.056, 0.05), 'x', (0, 11)),
        Part('turn:scribbler.flag', flag, (0.068, HIGH + 0.0185, 0.0645), 'y', None, (-0.02, 0)),
        Part('turn:scribbler.clamp', screw, (-WIDE / 2 - 0.0435, 0.132, 0.016), 'y', None, (-0.012, 0.03)),
        Part('scribbler.paper', paper, DRUM, props={'wide': PAPER, 'line': runs})), dict(rod=(0.182, 0.0085, 0.086)), lods=(0.45, 0.2), allow=('floating',))
