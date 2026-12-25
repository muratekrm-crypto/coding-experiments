"""Rıza's yard: a gate made of everything that ever came through it, and behind it doors in every colour
that was ever sprayed on a car. It is the lowest front in the street, so above it one sees the hills.
"""
import numpy as np

from lib import *
from lib.chance import noise
from lib.lean import bar, brick, cut_out, face, showing, wire
from shop.building_parts import strip
from shop.building_skin import Spot, blot, fallen, skin

from street.front_ground import lie
from street.front_plan import THERE, corrugated, letters, quad

X0, X1 = -9.4, -3.8
GATE = (-8.8, -4.4)
HIGH, DEEP, WEST = 2.55, 39.2, -19.2
COLOURS = ('mustard', 'turquoise', 'cream', 'sanayi_blue', 'orange', 'green', 'pink', 'blue_pale', 'yellow', 'olive', 'white', 'purple', 'tile_blue', 'brown', 'red', 'green_dark', 'beige', 'navy', 'plaster_green', 'grey_cool')


def car_door(kind: int, colour: str, seed: int, back=False) -> Shape:
    """One door, standing on its lower edge, its outside towards -z. Three makers, three ideas of a window."""
    rng = chance('door', kind, colour, seed=seed)
    w, h, waist = ((1.02, 1.12, 0.60), (0.84, 1.10, 0.62), (0.98, 1.24, 0.72))[kind]
    outer = {0: [(-w / 2, 0.05), (-w / 2 + 0.06, 0), (w / 2 - 0.05, 0), (w / 2, 0.06), (w / 2 + 0.02, waist), (w / 2 - 0.12, h - 0.04), (w / 2 - 0.2, h), (-0.12, h), (-w / 2 + 0.04, waist + 0.02)],
             1: [(-w / 2, 0.06), (-w / 2 + 0.05, 0), (w / 2 - 0.24, 0), (w / 2 - 0.1, 0.16), (w / 2, 0.38), (w / 2, waist), (w / 2 - 0.14, h), (-w / 2 + 0.06, h), (-w / 2, waist)],
             2: [(-w / 2, 0.04), (-w / 2 + 0.04, 0), (w / 2 - 0.04, 0), (w / 2, 0.04), (w / 2, h - 0.14), (w / 2 - 0.12, h), (-w / 2 + 0.16, h), (-w / 2, waist + 0.1)]}[kind]
    q = np.array(outer, float)
    a, b = waist + 0.05, h - 0.055
    left = np.interp([a, b], [waist, h], [-w / 2 + 0.09, (-0.12, -w / 2 + 0.11, -w / 2 + 0.2)[kind] + 0.03])
    right = np.interp([a, b], [waist, h], [w / 2 - 0.06, w / 2 - (0.25, 0.2, 0.17)[kind]])
    hole = np.array([(left[0], a), (right[0], a), (right[1], b), (left[1], b)])
    s = cut_out(q, 0.055, 0.012, (hole,), back=back).material('enamel', colour, float(rng.uniform(-0.5, 0.0)))
    s.material('rust', 'rust', where=lambda p, n: noise(p, 0.22, seed) - 1.6 * (-p[:, 2]) + 0.15 > 0.12)
    parts = [s, strip((-w / 2 + 0.02, waist * 0.62), (w / 2 - 0.02, waist * 0.62), 0.024, 0.066, 0.012).material('chrome' if seed % 3 else 'paint', 'chrome' if seed % 3 else 'grey_dark')]
    parts.append(strip((w / 2 - 0.22, waist - 0.08), (w / 2 - 0.08, waist - 0.08), 0.028, 0.078, 0.022).material('chrome', 'chrome'))
    if seed % 4 == 1:
        parts.append(face(hole, 0.02).material('lens', 'grey_dark', 0.2))
    if seed % 5 == 2:                   # what Rıza wants for it
        parts.append(letters(str(int(rng.integers(3, 9)) * 50), 0.16, None, 'plate', 0.4).move(-0.05, 0.057, -waist * 0.33).material('paint', 'white' if colour not in ('white', 'cream', 'beige', 'yellow') else 'oil_black', -0.5))
    s = join(*parts).aim('-z', 'y')
    return s.flip('x') if seed % 2 else s


def walls(pack: Pack) -> None:
    f = THERE
    look = ('plaster', 'concrete', -0.2)
    spots = [Spot(fallen((-9.12, 1.7), 0.4, 0.9, 61), ('concrete', 'brick', -0.3), -0.02, 0.014), Spot(fallen((-4.1, 0.8), 0.42, 0.6, 62), ('concrete', 'brick', -0.3), -0.02, 0.014)]
    posts = [f.wall(X0, GATE[0], 0, HIGH, spots=spots[:1], look=look, step=0.5, seed=31), f.wall(GATE[1], X1, 0, HIGH + 0.1, spots=spots[1:], look=look, step=0.5, seed=32)]
    t = 0.18
    z0, z1 = f.z, DEEP
    # Behind the tea house the yard goes round the corner, so on that side the wall ends early.
    bend = 28.2
    sides = [showing(quad((X0 + t, 0, z0), (X0 + t, 0, bend), (X0 + t, HIGH, bend), (X0 + t, HIGH, z0)), (1, 0, 0)), showing(quad((X1 - t, 0, z0), (X1 - t, 0, z1), (X1 - t, HIGH, z1), (X1 - t, HIGH, z0)), (-1, 0, 0)),
             showing(quad((WEST, 0, z1), (X1 - t, 0, z1), (X1 - t, HIGH, z1), (WEST, HIGH, z1)), (0, 0, -1)), showing(quad((X0, 0, z0), (X0, 0, bend), (X0, HIGH, bend), (X0, HIGH, z0)), (-1, 0, 0)),
             showing(quad((X0, 0, bend), (X0 + t, 0, bend), (X0 + t, HIGH, bend), (X0, HIGH, bend)), (0, 0, 1)), showing(quad((WEST, 0, bend), (WEST, 0, z1), (WEST, HIGH, z1), (WEST, HIGH, bend)), (1, 0, 0)),
             showing(quad((X1, 0, z0 + 9), (X1, 0, z1), (X1, HIGH, z1), (X1, HIGH, z0 + 9)), (1, 0, 0)), showing(quad((WEST, 0, z1 + t), (X1, 0, z1 + t), (X1, HIGH, z1 + t), (WEST, HIGH, z1 + t)), (0, 0, 1))]
    back = join(*sides).dense(2.4).material('concrete', 'grey_warm', -0.2)
    tops = [brick(t + 0.06, 0.05, z - z0, 0.01, (0, 0, 5), wobble=0.012).move(x, HIGH - 0.01, (z0 + z) / 2) for x, z in ((X0 + t / 2, bend), (X1 - t / 2, z1))] + [brick(X1 - WEST, 0.05, t + 0.06, 0.01, (6, 0, 0), wobble=0.012).move((WEST + X1) / 2, HIGH - 0.01, z1 + t / 2)]
    tops += [f.block(X0 - 0.02, GATE[0] + 0.03, HIGH - 0.01, HIGH + 0.06, -0.24, 0.05, 0.012), f.block(GATE[1] - 0.03, X1 + 0.02, HIGH + 0.09, HIGH + 0.16, -0.24, 0.05, 0.012)]
    inner = [showing(quad((x, 0, z0), (x, 0, z0 + 0.22), (x, HIGH, z0 + 0.22), (x, HIGH, z0)), (s, 0, 0)) for x, s in ((GATE[0], 1), (GATE[1], -1))]
    pack.add('scrap-walls', join(*posts, back, join(*tops).material('concrete', 'concrete'), join(*inner).material(*look)).paint('dirt', lambda p, n: np.clip(0.8 * np.exp(-p[:, 1] / 0.5) + 0.25 + 0.25 * noise(p, 1.2, 8), 0, 0.9)))
    spots = [Spot(blot((-6.4, -23.0), 2.6, 2.4, 63), ('concrete', 'concrete_dark', -0.2), 0, step=0.8), Spot(blot((-7.9, -26.5), 0.9, 1.6, 64), ('resin', 'soot', -0.5), 0), Spot(blot((-5.2, -21.3), 0.7, 0.5, 65), ('resin', 'soot', -0.4), 0)]
    earth = skin(np.array([(X0 + t, -z0), (X0 + t, -bend), (WEST, -bend), (WEST, -z1), (X1 - t, -z1), (X1 - t, -z0)]), (), spots, ('plaster', 'beige', -0.5), 1.8, seed=33)
    pack.add('scrap-ground', lie(earth, -0.004).paint('dirt', lambda p, n: np.clip(0.35 + 0.4 * noise(p, 1.6, 9), 0, 0.8)))


def gate(pack: Pack) -> None:
    f = THERE
    z = f.z + 0.11
    # Its left leaf still turns. It is a bus, a boiler and two bonnets, riveted to bed frames.
    def leaf(w: float, seed: int, sheets) -> Shape:
        iron = [strip(p, q, 0.05, 0.03, 0.05) for p, q in (((0, 0.08), (0, 2.42)), ((w, 0.08), (w, 2.42)), ((0, 0.08), (w, 0.08)), ((0, 2.42), (w, 2.42)), ((0, 1.25), (w, 1.25)), ((0.02, 0.1), (w - 0.02, 1.24)))]
        parts = [join(*iron).material('rust', 'rust')]
        for i, (a, b, c, d, look, wave) in enumerate(sheets):
            if wave:
                s = corrugated(a, b, [(0.0, -c), (0.0, -(c + d) / 2), (0.0, -d)], 0.13, 0.011, (0, 1, 0), seed + i)
                s.v = s.v[:, [0, 1, 2]] + [0, 0.05, 0]
            else:
                s = cut_out(denser_box(a, b, c, d, seed + i), 0.012, 0.003, back=False).turn(y=float(chance('sheet', seed + i).normal(0, 0.7)), at=((a + b) / 2, 0, -(c + d) / 2)).move(0, 0.032 + 0.012 * i, 0)
            parts.append(s.material(*look))
            parts += [face(disc(0.016, 5), 0.0475 + 0.012 * i).move(x, 0, -y).material('steel', 'iron') for x in (a + 0.06, b - 0.06) for y in (c + 0.07, d - 0.07) if not wave]
        s = join(*parts)
        return s.paint('bare', lambda p, n: np.clip(noise(p, 0.3, seed, 2) - 0.1, 0, 0.7))

    left = leaf(2.14, 71, [(0.02, 1.1, 0.12, 1.3, ('enamel', 'mustard', -0.4), False), (1.05, 2.1, 0.1, 1.2, ('sheet', 'zinc'), True), (0.03, 0.86, 1.2, 2.4, ('sheet', 'tin_roof'), True), (0.82, 2.12, 1.16, 2.38, ('enamel', 'blue', -0.4), False)])
    words = letters('GİRİLMEZ', 0.17, 1.05, 'plate', 0.4).move(1.47, 0.0935, -1.9).material('paint', 'white', -0.5)
    under = letters('(GİRİN)', 0.10, 0.55, 'plate', 0.4).move(1.5, 0.0935, -1.66).material('paint', 'white', -0.5)      # KEEP OUT (come in)
    # It stands ajar, by as much as a man needs who carries a door under his arm.
    ajar = (0, 28, 0)
    hinge = pack.door('scrap', (GATE[1] - 0.03, 0.0, z), 'y', 64, turn=ajar)
    pack.add('scrap-gate_left', join(left, words, under).aim('-z', 'y'), parent=hinge, at=(GATE[1] - 0.03, 0.0, z), turn=ajar, allow=('floating',))
    # The other one came off its hinge some spring and has been leaning there ever since, inwards.
    right = leaf(2.14, 72, [(0.02, 1.32, 0.12, 1.26, ('sheet', 'zinc'), True), (1.26, 2.12, 0.1, 1.3, ('enamel', 'turquoise', -0.5), False), (0.02, 1.0, 1.22, 2.4, ('enamel', 'cream', -0.5), False), (0.96, 2.12, 1.25, 2.38, ('rust', 'rust'), True)])
    pack.add('scrap-gate_right', right.aim('-z', 'y').turn(x=-9).turn(y=180 + 68), at=(GATE[0] + 0.2, -0.05, f.z + 0.35), solid=True, allow=('floating',))
    posts = [bar((x, 0, z), (x, 2.95, z), 0.045, 7) for x in (GATE[0] + 0.03, GATE[1] - 0.0)]
    beam = bar((GATE[0] - 0.1, 2.88, z), (GATE[1] + 0.1, 2.93, z), 0.04, 7)
    # A bonnet makes a good sign: it is domed, it sheds water, and it has had its paint baked on.
    w, h = 2.0, 1.22
    u, v = np.meshgrid(np.linspace(-1, 1, 7), np.linspace(-1, 1, 5))
    half = w / 2 * (1 - 0.07 * (v + 1) - 0.05 * u ** 2 * v)
    g = np.stack([u * half, 0.10 * (1 - u ** 2) * (1 - 0.35 * v ** 2) + 0.03, v * h / 2 + 0.03 * (1 - u ** 2)], -1)
    top = showing(Shape.grid(g), (0, 1, 0)).smooth(60).project(seed=5)
    hood = join(top, showing(top.copy(), (0, -1, 0)).move(0, -0.006, 0)).material('enamel', 'orange', -0.2).material('rust', 'rust', where=lambda p, n: noise(p, 0.3, 77) + 0.9 * (np.abs(p[:, 0]) > 0.86) - 0.35 > 0.3)
    over = lambda s: s.dense(0.2).warp(lambda p: p + np.outer(0.10 * (1 - (p[:, 0] / (w / 2)) ** 2) * (1 - 0.35 * (p[:, 2] / (h / 2)) ** 2) + 0.034, [0, 1, 0]))
    name = over(letters('RIZA', 0.42, 1.22, 'slab', 0.4).move(0, 0, -0.2)).material('paint', 'cream', -0.2)
    trade = over(letters('HURDA · ÇIKMA PARÇA', 0.115, 1.6, 'plate', 0.4).move(0, 0, 0.19)).material('paint', 'cream', -0.2)
    phone = over(letters('PAZARLIK VAR, ÇAY YOK', 0.075, 1.42, 'plate', 0.4).move(0, 0, 0.40)).material('paint', 'cream', -0.3)      # haggling yes, tea no
    sign_ = f.lay(join(hood, name, trade, phone), -7.35, 3.5, 0.02, turn=-1.8)
    ties = [wire([(x, 2.9, z), (x, 2.98, z - 0.1), (x + 0.02, 3.05, f.z - 0.02)], 0.008, 4) for x in (-7.9, -6.8)]
    pack.add('scrap-arch', join(join(*posts, beam).material('rust', 'rust'), sign_, join(*ties, bar((-7.95, 2.9, z), (-7.95, 3.8, z - 0.03), 0.02, 5), bar((-6.75, 2.9, z), (-6.75, 3.8, z - 0.03), 0.02, 5)).material('steel', 'iron')), allow=('floating',))


def denser_box(a, b, c, d, seed) -> np.ndarray:
    rng = chance('cut', seed)
    q = np.array([(a, c), ((a + b) / 2, c), (b, c), (b, (c + d) / 2), (b, d), ((a + b) / 2, d), (a, d), (a, (c + d) / 2)])
    return q + rng.normal(0, 0.012, q.shape)


def doors(pack: Pack) -> None:
    """Stacked like records, upright, on scaffolding. He finds any of them blind."""
    rng = chance('stack', 4)
    n = 0
    def pick() -> str:
        nonlocal n
        n += 1
        return COLOURS[(n * 7) % len(COLOURS)]

    # The rack across the yard, three storeys: what looks over the gate.
    parts = []
    for floor, y in enumerate((0.0, 1.36, 2.74)):
        x = -9.12
        while x < -4.55:
            if floor < 2 and -8.8 < x + 0.42 < -7.0:      # the way through, under the top storey
                x = -7.1
            for deep in range(3 if floor else 2):
                kind = int(rng.integers(3))
                parts.append(car_door(kind, pick(), n).turn(x=float(rng.uniform(-9, -4)), z=float(rng.normal(0, 2.2))).move(x + 0.42 + 0.2 * deep + float(rng.normal(0, 0.05)), y + 0.07, 25.75 + deep * 0.17))
            x += float(rng.uniform(0.62, 0.8))
    for x, c in ((-8.2, 'tile_blue'), (-6.4, 'mustard'), (-5.2, 'cream')):    # lying on top, since a wind in March
        n += 1
        parts.append(car_door(0, c, n, back=True).turn(x=-74).move(x, 4.18, 25.9))
    pack.add('scrap-doors', join(*parts), allow=('floating',))
    rack = [bar((x, 0, z), (x, 4.1, z), 0.03, 6) for x in (-9.12, -7.2, -5.6, -4.1) for z in (25.6, 26.6)]
    rack += [bar((-7.3 if y < 2 else -9.18, y, z), (-4.0, y, z), 0.026, 5) for y in (1.36, 2.74, 4.08) for z in (25.6, 26.6)] + [bar((-7.2, 0.1, 26.62), (-5.6, 1.36, 26.62), 0.018, 4), bar((-5.6, 1.4, 26.62), (-4.1, 2.7, 26.62), 0.018, 4)]
    boards = [brick(w, 0.04, 0.22, 0.008, (3, 0, 0), wobble=0.008).move(-4.06 - w / 2, y + 0.026, z) for y, w in ((1.36, 3.2), (2.74, 5.1)) for z in (25.78, 26.1, 26.42)]
    pack.add('scrap-rack', join(join(*rack).material('rust', 'rust'), join(*boards).material('wood', 'wool_grey')), solid=True)

    # Along the wall to Cengiz, leaning, as if they were queueing at his door.
    lean = []
    for i in range(7):
        lean.append(car_door(i % 3, pick(), n).turn(x=-14).turn(y=62 + float(rng.normal(0, 7))).move(-4.62 + float(rng.normal(0, 0.05)), 0.0, 21.5 + i * 0.36))
    pack.add('scrap-queue', join(*lean), solid=True, allow=('floating',))


def hulk(colour: str, seed: int, flat=1.0) -> Shape:
    """What is left of a car when everybody has been to see it: a shell without wheels, glass or shame."""
    rng = chance('hulk', seed)
    line = np.array([(-1.9, 0.18), (-1.92, 0.62), (-1.8, 0.72), (-0.72, 0.82), (-0.28, 1.26), (0.95, 1.28), (1.35, 0.86), (1.86, 0.8), (1.9, 0.3), (1.78, 0.18)])
    line[:, 1] = 0.18 + (line[:, 1] - 0.18) * flat
    s = np.array([-0.76, -0.7, -0.35, 0.35, 0.7, 0.76])
    inset_ = np.array([0.05, 0.0, 0.0, 0.0, 0.0, 0.05])
    g = np.stack([np.column_stack([line[:, 0], line[:, 1] - k + rng.normal(0, 0.018, len(line)), np.full(len(line), z * 1.0) * (1 - 0.16 * (line[:, 1] > 1.0 * flat))]) for z, k in zip(s, inset_)])
    shell = showing(Shape.grid(g), (0, 1, 0)).smooth(30)
    sides = [showing(face(np.column_stack([line[:, 0], line[:, 1]])).aim('z', 'y').move(0, 0, 0).warp(lambda p, k=k: np.column_stack([p[:, 0], p[:, 1] - 0.05, np.where(p[:, 1] > 1.0 * flat, 0.84, 1.0) * k * 0.76])), (0, 0, k)) for k in (-1, 1)]
    body_ = join(shell, *sides).project(seed=seed).material('enamel', colour, -0.6).material('rust', 'rust', where=lambda p, n: noise(p, 0.7, seed) + 0.2 - 0.5 * p[:, 1] > 0.05)
    holes = []
    for k in (-1, 1):
        holes += [face(q).aim('z' if k > 0 else '-z', 'y').move(0, 0, k * 0.768).warp(lambda p, k=k: np.column_stack([p[:, 0], p[:, 1] - 0.05, np.interp(p[:, 1], [0.9 * flat, 1.3 * flat], [0.77, 0.655]) * k])) for q in
                  (np.array([(-0.5, 0.84), (0.2, 0.84), (0.2, 1.2), (-0.24, 1.2)]) * [k, flat], np.array([(0.3, 0.84), (1.12, 0.86), (0.88, 1.2), (0.3, 1.2)]) * [k, flat])]
        holes += [face(disc(0.31, 10, (x * k, 0.33)) * [1, flat]).aim('z' if k > 0 else '-z', 'y').move(0, 0, k * 0.77) for x in (-1.22, 1.2)]
    return join(body_, join(*holes).project().material('rust', 'soot'))


def heaps(pack: Pack) -> None:
    pile = [hulk('blue_pale', 1).turn(y=8).move(-6.5, 0, 31.5), hulk('mustard', 2, 0.8).turn(y=-6, z=2).move(-6.2, 1.18, 31.4), hulk('green', 3, 0.62).turn(y=4, z=-3).move(-6.6, 2.1, 31.6), hulk('white', 4).turn(y=84).move(-4.9, 0, 35.6), hulk('orange', 5, 0.7).turn(y=80, x=3).move(-5.0, 1.22, 35.4)]
    pack.add('scrap-hulks', join(*pile), solid=True, allow=('floating',))
    r = chance('tyres', 6)
    ring_ = lathe([(0.25, 0.0), (0.315, 0.035), (0.315, 0.13), (0.25, 0.165), (0.19, 0.12)], sides=11, wobble=0).smooth(50)
    tyres_ = [ring_.copy().turn(x=float(r.normal(0, 3)), z=float(r.normal(0, 3))).move(-9.0 + 0.12 * (k == 2) + float(r.normal(0, 0.025)) + 0.12, 0.16 * i, 21.2 + k * 0.68) for k, high in enumerate((7, 5, 8)) for i in range(high)]
    pack.add('scrap-tyres', join(*tyres_).project(seed=1).material('rubber', 'grey_dark', -0.4).paint('dirt', 0.45), solid=True, allow=('floating',))
    # A lamp post that used to belong to the state, a boiler, half a bath.
    mast = join(bar((-9.0, 0, 28.6), (-8.98, 6.3, 28.6), 0.055, 7), wire([(-8.98, 6.2, 28.6), (-8.9, 6.55, 28.45), (-8.6, 6.7, 28.1)], 0.03, 5), brick(0.34, 0.12, 0.42, 0.03).turn(x=20).move(-8.55, 6.62, 28.0)).material('paint', 'grey_cool', -0.3)
    boiler = join(lathe([(0, 0), (0.3, 0.02), (0.36, 0.1), (0.36, 1.3), (0.3, 1.42), (0, 1.46)], sides=14, wobble=0.004).smooth(50), bar((0.2, 1.38, 0), (0.2, 1.75, 0), 0.05, 7)).turn(z=7).move(-8.75, 0, 24.6).material('rust', 'rust_light')
    pack.add('scrap-things', join(mast, boiler), solid=True, allow=('floating',))


def build(pack: Pack) -> None:
    walls(pack)
    gate(pack)
    doors(pack)
    heaps(pack)
