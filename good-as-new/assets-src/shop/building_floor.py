"""The floor, poured in three goes by three people, and the pit somebody dug into it afterwards.

Drawn like a map: x to the right, -z up, so a point (x, z) of the plan is (x, -z) here.
"""
import numpy as np

from lib import *
from lib.chance import noise
from lib.lean import brick, cut_out, face, ink, showing, stroke
from lib.solids import inset

from shop.building_hand import drawn
from shop.building_marks import chalk, coin, drips, floor_paint, guide, machine, oil, on_map, paws, ring, rolled, rough, sawdust, seksek
from shop.building_parts import nail, tile
from shop.building_plan import BACK, DARK_BACK, DARK_LEFT, DOOR, DRAIN, DRIP, FRONT, LEFT, NICHE, PIT, RIGHT, ground, on_ground
from shop.building_skin import Spot, blot, crack, fallen, joint, mend, runs, skin, smear
from shop.building_wires import niche_lamp

EDGE = 5.27                             # where the street begins
X0, X1, Z0, Z1, DEEP, Z2 = PIT
GREY = ('concrete', 'concrete')
STEPS = 6


# --- the floor ------------------------------------------------------------------------------------------------

def slab(pack: Pack) -> None:
    outline = on_map((LEFT, BACK), (RIGHT, BACK), (RIGHT, FRONT), (DOOR[1], FRONT), (DOOR[1], EDGE), (DOOR[0], EDGE), (DOOR[0], FRONT), (-3.0, FRONT), (-3.0, EDGE),
                   (-5.7, EDGE), (-5.7, FRONT), (DARK_LEFT, FRONT), (DARK_LEFT, DARK_BACK), (LEFT, DARK_BACK))
    outline[:, 0] += np.where(outline[:, 0] == RIGHT, 0.02, np.where(outline[:, 0] == DARK_LEFT, -0.02, 0))
    outline[:, 1] += np.where(outline[:, 1] == -BACK, 0.02, 0)
    pit = on_map((X0, Z2), (X1, Z2), (X1, Z0), (X0, Z0))
    drain = disc(0.135, 16, (DRAIN[0], -DRAIN[1]))
    dug = rough(on_map((-0.86, 3.98), (-0.2, 4.05), (0.5, 3.94), (0.84, 3.9), (0.92, 2.4), (0.83, 0.9), (0.9, -0.5), (0.8, -1.86), (0.0, -1.95), (-0.78, -1.84), (-0.88, -0.4), (-0.8, 1.2), (-0.9, 2.6)), 3, 0.028)
    front = rough(on_map((RIGHT + 0.05, 1.72), (2.0, 1.86), (1.25, 1.75), (0.97, 1.9), (1.0, 3.0), (0.9, 4.1), (0.2, 4.2), (-0.6, 4.22), (-1.1, 4.1), (-1.9, 4.25), (-2.45, 4.2), (-2.45, 5.35), (RIGHT + 0.05, 5.35)), 4, 0.022)
    scar = rough(on_map((-2.47, DARK_BACK - 0.05), (-2.73, DARK_BACK - 0.05), (-2.7, 0.2), (-2.74, 2.6), (-2.7, 5.05), (-2.47, 5.05), (-2.5, 3.0), (-2.45, 0.8)), 5, 0.016)
    dark = rough(on_map((-2.7, DARK_BACK - 0.05), (DARK_LEFT - 0.1, DARK_BACK - 0.05), (DARK_LEFT - 0.1, 5.35), (-2.7, 5.35)), 6, 0.0, 0.5)
    wet = blot((DRIP[0] - 0.03, -DRIP[1]), 0.62, 0.5, 11, 0.16, 20, 22)
    run = np.array([(2.0, 3.02), (1.75, 3.1), (1.5, 3.13), (1.2, 3.22), (1.12, 3.3), (1.13, 3.38), (1.32, 3.32), (1.55, 3.24), (1.8, 3.23), (2.0, 3.22)])
    paint, flakes = floor_paint(('paint', 'brick', -0.7), GREY)
    foot, bolts = machine()
    dust, crumbs = sawdust((1.45, 0.98), 0.4, 0.3, 24)
    spots = [
        Spot(front, ('concrete', 'grey_cool'), 0.003, 0.03), Spot(dark, ('concrete', 'concrete_dark')), Spot(scar, ('concrete', 'rag_grey'), -0.006, 0.02),
        Spot(dug, ('concrete', 'rag_grey'), 0.004, 0.025), 
        *paint, *foot,
        mend(smear((-1.55, 0.82), 1.06, 0.66, 15, 9), ('concrete', 'rag_grey'), 0.005, 0.02), *paws(),
        # Where a pipe goes across to the pit.
        mend(rough(on_map((2.24, 0.41), (2.24, 0.49), (0.4, 0.5), (0.4, 0.4)), 7, 0.007), ('concrete', 'rag_grey'), 0.004, 0.015),
        Spot(wet, ('concrete', 'concrete_dark', 0.5)), Spot(run, ('concrete', 'concrete_dark', 0.5)),
        *oil((1.38, 1.02), 0.52, 0.34, 21, 10), dust, *oil((-0.05, 1.98), 0.34, 0.26, 25), Spot(blot((-4.3, -0.2), 0.7, 0.45, 27, 0.2, 30, 20), ('concrete', 'grey_dark', 0.2)),
        mend(smear((1.95, -4.15), 0.8, 0.46, 28, 12), ('concrete', 'rag_grey'), 0.004, 0.02), mend(smear((-1.75, 4.3), 0.55, 0.42, 29, -6), ('concrete', 'rag_grey'), 0.004, 0.02),
        # Where one day's work met another's.
        joint(front[2:22], 0.009, 31, ('concrete', 'soot')), joint(dug[4:19], 0.007, 32, ('concrete', 'soot')), joint(dug[21:36], 0.007, 33, ('concrete', 'soot')),
        mend(np.array([(-5.2, 0.9), (-4.4, 0.98), (-4.35, 1.75), (-5.25, 1.7)]), ('concrete', 'grey_warm'), -0.004, 0.02)]
    dark_line = ('concrete', 'soot')
    cracks = [
        [(-0.42, 1.5), (-0.75, 1.85), (-1.1, 1.98), (-1.45, 2.4), (-2.0, 2.52), (-2.55, 2.95)], [(0.42, 1.5), (0.62, 1.95), (0.78, 2.6), (0.9, 3.18)],
        [(1.06, 3.42), (1.3, 3.9), (1.7, 4.3), (1.9, 4.9), (2.4, 5.2)], [(0.42, -1.0), (0.9, -0.9), (1.4, -1.2), (1.9, -1.15), (2.4, -1.5), (2.88, -1.45)],
        [(-0.42, -0.4), (-0.8, -0.35), (-1.25, -0.62), (-1.7, -0.55), (-2.1, -0.8), (-2.48, -0.75)], [(1.3, -3.2), (1.7, -3.5), (1.8, -4.1), (2.2, -4.6), (2.3, -5.2)],
        [(-3.2, -0.6), (-3.8, -0.9), (-4.2, -1.6), (-5.0, -1.9), (-6.05, -2.0)], [(-3.6, 2.1), (-4.0, 1.5), (-4.9, 1.2), (-5.4, 0.4)], [(-1.4, -3.0), (-1.25, -3.6), (-1.5, -4.1)],
        [(-2.4, 5.8), (-1.7, 5.7), (-1.1, 6.3), (-0.3, 6.4)]]
    spots += [crack(q, 0.011 if i % 3 else 0.015, 80 + i, dark_line, 0.012) for i, q in enumerate(cracks)]
    floor = skin(outline, [pit, drain], spots, GREY, step=0.52, seed=17, deep=0.05,
                 dense=[(s * 0.67, -0.4, 0.2, 9.6, 0.16) for s in (-1, 1)])
    lanes = Mask(lambda p, n: np.maximum(*[np.exp(-(((p[:, 0] - s * 0.67) / 0.17) ** 4)) for s in (-1, 1)]) * np.clip((p[:, 2] + 4.5) / 0.6, 0, 1) * np.clip((5.3 - p[:, 2]) / 0.5, 0, 1))
    floor.paint('dirt', lanes * patchy(1.7, 0.75, 4) * 0.65)
    floor.paint('dirt', Mask(lambda p, n: (p[:, 2] < -3.3) * 0.4) * patchy(0.8, 0.5, 6))
    pack.add('floor', on_ground(floor))

    marks = [flakes, rolled(-1), rolled(1), bolts, crumbs, coin(),
             drips((0.02, 3.66), 0.42, 0.34, 16, 1), drips((1.38, 1.02), 0.62, 0.42, 9, 2), drips((-0.05, 1.98), 0.5, 0.26, 7, 3), drips((-0.1, -4.5), 0.4, 0.3, 7, 4)]
    # A crack closed with tar: a line as fat as a finger, dabbed flat with something round.
    tar = [face(stroke([(1.9, 0.62), (2.15, 0.55), (2.42, 0.72), (2.87, 0.7)], 0.05, 0.6), 0.0016)] + [face(blot((2.42, 0.72), 0.12, 0.09, 5, 0.1, 0, 9), 0.002)]
    marks.append(join(tar).material('resin', 'charcoal', -0.5))
    stubs = []      # what the wall between the bays stood on
    rng = chance('stubs', 4)
    z = DARK_BACK + 0.12
    while z < FRONT - 0.1:
        # They stand in runs: where the mortar was good they stayed, elsewhere they went with the wall.
        for side in (-0.052, 0.052):
            if noise(np.array([[side * 8, 0, z]]), 0.8, 5)[0] > -0.12 and rng.random() < 0.9 and abs(z - 1.4) > 0.3:
                w, l = 0.046, 0.098 * rng.choice([1, 1, 0.55])
                q = np.array([(-w, -l), (w, -l), (w, l), (-w, l)]) + rng.normal(0, 0.005, (4, 2)) + (-2.6 + side, -z - side)
                stubs.append(tile(q, rng.normal(0, 1.0, 2), -0.007, 0.009, 0.006).material('concrete', 'brick', -0.3))
        z += 0.211
    drum = join(ring((-2.16, -2.74), 0.285, 0.017, 20, 335, 61), ring((-2.02, -2.62), 0.285, 0.014, -100, 130, 62)).move(0, 0.0015, 0).material('concrete', 'rust')
    pack.add('floor-marks', on_ground(join(*marks, *stubs, drum, chalk(), seksek(), guide())))


def iron(pack: Pack) -> None:
    """The steel round the pit and in the doorways, and the grating, which was a clutch once."""
    parts = []
    z_mid, long = (Z0 + Z2) / 2, Z2 - Z0
    for x, s in ((X0, -1), (X1, 1)):
        flat = brick(0.062, 0.009, long + 0.1, 0.002, (0, 0, 8), wobble=0, open_=('-y',)).move(x + s * 0.028, 0.002, z_mid)
        leg = brick(0.008, 0.06, long, 0.002, (0, 0, 8), wobble=0, open_=('y', 'z', '-z', 'x' if s > 0 else '-x')).move(x, -0.056, z_mid)
        rail = join(flat, leg)
        bump = 0.75 if s > 0 else 1.9
        rail.warp(lambda p, b=bump, s=s: p + np.outer(np.exp(-((p[:, 2] - b) / 0.16) ** 2), [-s * 0.014, -0.006, 0]))
        parts.append(rail)
    for z, s in ((Z0, -1), (Z2, 1)):
        parts.append(brick(X1 - X0 + 0.1, 0.009, 0.062, 0.002, (3, 0, 0), wobble=0, open_=('-y',)).move(0, 0.002, z + s * 0.028))
        parts.append(brick(X1 - X0, 0.06, 0.008, 0.002, wobble=0).move(0, -0.056, z))
    frame = on_ground(join(parts)).project().material('paint', 'yellow', -0.2).wear(bare=2.6)
    frame.paint('bare', patchy(0.16, 0.62, 5)).paint('bare', between('z', -1.5, 1.2, 0.4) * 0.8)
    sills = [on_ground(join(brick(x1 - x0 + 0.1, 0.006, 0.12, 0.002, (5, 0, 0), wobble=0, open_=('-y',)).move((x0 + x1) / 2, 0.002, 4.92),
                            *[brick(x1 - x0 + 0.1, 0.012, 0.012, 0.002, (5, 0, 0), wobble=0, open_=('-y',)).move((x0 + x1) / 2, 0.004, 4.92 + d) for d in (-0.05, 0.05)]))
             .material('rust', 'iron' if k == 0 else 'rust').paint('bare', 0.5 * (k == 0)) for k, (x0, x1) in enumerate(((-1.9, 1.5), (-5.7, -3.0)))]

    slots = [np.array([(np.cos(a) * r - np.sin(a) * w, np.sin(a) * r + np.cos(a) * w) for r, w in ((0.048, -0.005), (0.105, -0.011), (0.105, 0.011), (0.048, 0.005))]) for a in np.arange(10) / 10 * 2 * np.pi]
    grate = cut_out(disc(0.145, 24), 0.012, 0.003, [disc(0.026, 10), *slots], back=False)
    rivets = [lathe([(0.009, 0.012), (0.006, 0.017), (0, 0.018)], sides=6, wobble=0).move(np.cos(a) * 0.125, 0, np.sin(a) * 0.125) for a in np.arange(5) / 5 * 2 * np.pi + 0.3]
    hub = lathe([(0.048, 0.012), (0.044, 0.024), (0.03, 0.026), (0.026, 0.012)], sides=14, wobble=0)
    grate = join(grate, hub, *rivets).material('cast', 'iron').paint('bare', near((0, 0.02, 0), 0.12) * 0.6)
    well = lathe([(0.135, -0.35), (0.135, 0.002)], sides=16, wobble=0)
    well._turn_inside_out()
    bottom = face(disc(0.135, 16), -0.35)
    well = join(well, bottom).material('concrete', 'soot')
    drain = join(grate.turn(z=2.4, x=-1).move(0, -0.006, 0), well).move(DRAIN[0], float(ground(*DRAIN)[0]), DRAIN[1])
    pack.add('floor-iron', join(frame, *sills, drain))


# --- the pit -----------------------------------------------------------------------------------------------------



def pit(pack: Pack) -> None:
    """Dug by hand in one summer. Whitewashed to look bigger, and as black as any other by autumn."""
    white, bare, black = ('plaster', 'chalk', -0.4), GREY, ('concrete', 'grey_dark', 0.3)
    parts = []
    n0, n1, n2, n3, deep = NICHE

    def flank(x: float, s: int, niche: bool) -> Shape:
        """One long wall, drawn flat as seen from inside; `a` runs to the right."""
        k = -s                              # for the left wall (x < 0) a = -z, for the right one a = z
        a0, a1 = (-Z2, -Z0) if s < 0 else (Z0, Z2)
        sign = -1 if s < 0 else 1
        steps = [(sign * (Z1 + (Z2 - Z1) / (STEPS - 1) * i), -DEEP + DEEP / STEPS * (i + 1)) for i in range(STEPS)]
        line = [(a0, -DEEP), (a1, -DEEP), (a1, 0.0), (a0, 0.0)]
        rng = chance('white', s)
        a = np.linspace(a0 - 0.05, a1 + 0.05, 24)
        low = -1.12 + 0.05 * np.sin(a * 2.3 + s) + rng.normal(0, 0.03, len(a))
        coat = np.array([*zip(a, low), (a1 + 0.05, 0.05), (a0 - 0.05, 0.05)])
        spots = [Spot(coat, white), Spot(runs(a0 + 2.9, a0 + 3.75, 0.02, (0.34, 0.62, 0.2, 0.88, 0.45), 3 + s), black), Spot(runs(a0 + 1.5, a0 + 1.95, 0.02, (0.5, 0.26, 0.66), 9 + s), black),
                 Spot(fallen((a0 + 2.35, -0.62), 0.62, 0.34, 5 + s, 8 * s), bare),
                 Spot(blot((a0 + 2.4, -1.35), 2.6, 0.34, 6 + s, 0.12, 0, 26), black),
                 crack([(a0 + 2.75, -0.05), (a0 + 2.8, -0.5), (a0 + 2.68, -0.95)], 0.008, 5 + s, ('concrete', 'soot'))]
        holes = [np.array([(-n1, n2), (-n0, n2), (-n0, n3), (-n1, n3)])] if niche else []
        w = skin(line, holes, spots, bare, step=0.34, seed=30 + s, deep=deep, sides=('concrete', 'soot'))
        w.warp(lambda p: p + np.outer(0.008 * noise(p, 0.7, 40 + s), [0, 1, 0]))
        return w.aim('x' if s < 0 else '-x').move(x, 0, 0), k, steps

    left, right = flank(X0, -1, True)[0], flank(X1, 1, False)[0]
    parts += [left, right]
    head = skin([(X0, -DEEP), (X1, -DEEP), (X1, 0), (X0, 0)], (), [Spot(np.array([(-0.5, -1.0), (0.0, -1.06), (0.5, -0.98), (0.5, 0.1), (-0.5, 0.1)]), white),
                                                                     Spot(blot((0.05, -1.3), 0.7, 0.4, 5, 0.15, 0, 16), black)], bare, step=0.3, seed=33)
    parts.append(head.aim('z').move(0, 0, Z0))
    floor = skin(on_map((X0, Z1), (X1, Z1), (X1, Z0), (X0, Z0)), (), [Spot(blot((0.05, -0.2), 0.66, 1.5, 7, 0.1, 4, 26), black), Spot(blot((-0.08, 0.75), 0.42, 0.7, 8, 0.12, -10, 18), ('concrete', 'charcoal', 0.8))], bare, step=0.35, seed=34)
    parts.append(floor.move(0, -DEEP, 0))
    back = np.array([(-n1, n2), (-n0, n2), (-n0, n3), (-n1, n3)])
    parts.append(face(back, -deep).material('concrete', 'soot').aim('x').move(X0, 0, 0))
    run, rise = (Z2 - Z1) / (STEPS - 1), DEEP / STEPS
    for i in range(STEPS):
        z, y = Z1 + run * i, -DEEP + rise * i
        front_ = Shape.grid(np.stack([np.stack([np.linspace(X0, X1, 7), np.full(7, h) + 0 * h, np.full(7, z)], 1) for h in (y, y + rise - 0.014)]))
        parts.append(showing(front_, (0, 0, -1)).material('concrete', 'concrete_dark'))
        if i < STEPS - 1:
            xs = np.linspace(X0, X1, 7)
            hollow = 0.022 * np.exp(-((xs - 0.05 * (-1) ** i) / 0.2) ** 2)      # worn where every foot goes
            top = Shape.grid(np.stack([np.stack([xs, np.full(7, y + rise) - d - hollow * k, np.full(7, z + dz)], 1) for d, k, dz in ((0.014, 0.8, 0.0), (0, 1, 0.012), (0, 0.6, run * 0.5), (0, 0, run + 0.002))]))
            parts.append(showing(top, (0, 1, 0)).material(*bare).paint('bare', 0.2))
    pit_ = join(parts).project()
    # Whoever worked down here counted days. He stopped in the middle of a week.
    tally = []
    rng = chance('tally')
    for g in range(5):
        for k in range(4 if g < 4 else 3):
            a = -0.55 + g * 0.115 + k * 0.021
            tally.append(drawn(np.array([(a, -0.42), (a + rng.normal(0, 0.004), -0.35)]) + rng.normal(0, 0.003, (2, 2)), 0.0055, g * 9 + k))
        if g < 4:
            a = -0.55 + g * 0.115
            tally.append(drawn(np.array([(a - 0.014, -0.405), (a + 0.078, -0.362)]) + rng.normal(0, 0.003, (2, 2)), 0.0055, g * 9 + 8))
    pack.add('pit', join(pit_, niche_lamp(), join(tally).move(0, 0.009, 0).aim('-x').move(X1, 0, 0).material('concrete', 'grey_dark')))


def planks(pack: Pack) -> None:
    """Over the end of the pit, so that nobody disappears while talking. Loose; the game may lift them."""
    looks = (('wood', 'oak'), ('wood', 'pine'), ('paint', 'sanayi_blue', -0.3))
    z = Z0 + 0.012
    for i, (wide, look) in enumerate(zip((0.17, 0.145, 0.19), looks)):
        p = brick(X1 - X0 - 0.018, 0.034, wide, 0.004, (4, 0, 1)).sag(0.007 if i != 1 else 0.012, 'x').material(*look)
        if i == 2:      # a sign, cut to length without reading it
            word = ink('ADYATÖ', 0.115, 'slab', fine=0.35).turn(y=180)
            word = word.scale(0.8 / word.size[0], 1, 1).move(0.0, 0, 0)
            word.warp(lambda p, w=wide: np.column_stack([p[:, 0], 0.0346 - 0.007 * (1 - (p[:, 0] / 0.41) ** 2), p[:, 2]]))
            p = join(p.wear(bare=2).paint('bare', patchy(0.1, 0.5, 6) * 0.7), word.material('paint', 'cream').paint('bare', patchy(0.07, 0.45, 9) * 0.9))
        else:
            p = join(p, *[nail(0.004, 0.002).move(s * 0.385, 0.032, d) for s in (-1, 1) for d in (-0.04, 0.045)])
        pack.add(f'pit_plank_{i + 1}', p, at=(0.004 * (-1) ** i, -0.031, z + wide / 2), turn=(0, (0.5, -0.9, 0.4)[i], 0))
        z += wide + (0.011, 0.02, 0)[i]


def drip_tin(pack: Pack) -> None:
    """Olives came in it. Since the skylight was mended it stands here."""
    y = float(ground(*DRIP)[0])
    w, d, h = 0.235, 0.17, 0.2
    outline = rounded([(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)], 0.028, 2)
    rows = [(inset(outline, k), yy) for k, yy in ((0.004, 0.0), (0.0, 0.006), (0.0, 0.1), (0.002, h - 0.012), (-0.002, h - 0.006), (0.002, h), (0.006, h - 0.006), (0.006, 0.05))]
    wall = Shape.grid(np.stack([np.column_stack([q[:, 0], np.full(len(q), yy), -q[:, 1]]) for q, yy in rows], 1), True, False).smooth(40)
    wall.material('paint', 'green_dark', 0.2).material('sheet', 'zinc', where=lambda c, n: ((c[:, 0] * n[:, 0] + c[:, 2] * n[:, 2]) < 0) | (c[:, 1] > h - 0.012))
    label = [face(blot((0, 0), 0.13, 0.085, 5, 0.02, 0, 16), 0.0004).material('paint', 'cream'), face(blot((0.012, 0.004), 0.05, 0.034, 6, 0.03, 20, 10), 0.0009).material('paint', 'olive'),
             ink('ZEYTİN', 0.017, 'slab', fine=0.3, y=0.0013).move(0, 0, 0.027).material('paint', 'tomato')]
    label = join(label).aim('z').move(0, 0.103, d / 2 + 0.0006)
    tin = join(wall, label).dent((w / 2, 0.12, 0.01), 0.07, 0.016, '-x').paint('dirt', between('y', -1, 0.03, 0.05) * 0.8)
    node = pack.add('drip_tin', tin, at=(DRIP[0], y, DRIP[1]), turn=(0, -24, 0), solid=True)
    water = face(inset(outline, 0.008), 0.0).material('lens', 'blue_pale', 0.6)
    node.add('drip_tin-water', water, at=(0, 0.128, 0), draw='liquid')


def build(pack: Pack) -> None:
    slab(pack)
    iron(pack)
    pit(pack)
    planks(pack)
    drip_tin(pack)
