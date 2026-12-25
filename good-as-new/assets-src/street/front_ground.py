"""The ground from our wall to theirs: a concrete apron that falls to its drain, a road mended nine times,
and over there a pavement on which one can see where each shop begins.

Drawn like a map: a place (x, z) of the plan is (x, -z) in a drawing. Nothing is higher or lower than three
centimetres, because everybody stands and drives at zero.
"""
import numpy as np

from lib import *
from lib.chance import noise
from lib.lean import brick, cut_out, face, ink, prism, stroke
from shop.building_skin import Spot, blot, crack, skin

from street.front_plan import ARCH, DRAIN, END, KERB, OURS, THEIRS, showing

CEMENT, TAR, EARTH = ('concrete', 'concrete'), ('asphalt', 'asphalt'), ('plaster', 'beige', -0.4)
LIP, EDGE = DRAIN - 0.16, DRAIN + 0.16  # of the drain
NEAR = (-12.0, 12.6)                    # the piece of road that is looked at
TRENCH = (-3.36, -2.16, 14.0)           # its two sides, and how far it goes: to the lid of the water board


def height(x, z) -> np.ndarray:
    x, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(z, float))
    p = np.stack([x, 0 * x, z], -1).reshape(-1, 3)
    rough = (0.006 * noise(p, 2.6, 41) + 0.003 * noise(p, 0.8, 42)).reshape(x.shape)
    apron = -0.026 * np.clip((z - OURS) / (DRAIN - OURS), 0, 1)
    road = -0.026 + 0.045 * (1 - np.clip(((z - 12.3) / 3.4) ** 2, 0, 1))
    walk = 0.018 - 0.008 * np.clip((z - KERB) / 4, 0, 1)
    flat = np.where(z < DRAIN, apron, np.where(z < KERB - 0.1, road, walk))
    return flat + rough * np.clip((z - OURS) / 0.4, 0, 1)


def lie(shape: Shape, over=0.0) -> Shape:
    """Lets a flat drawing follow the ground."""
    return shape.warp(lambda p: p + np.outer(height(p[:, 0], p[:, 2]) + over, [0, 1, 0]))


def field(x0, x1, z0, z1, look, spots=(), step=1.1, seed=1) -> Shape:
    for s in spots:
        s.outline = np.asarray(s.outline, float) * (1, -1)
        s.spine = None if s.spine is None else s.spine * (1, -1)
    return lie(skin(np.array([(x0, -z1), (x1, -z1), (x1, -z0), (x0, -z0)]), (), list(spots), look, step, seed=seed))


def patch(x0, x1, z0, z1, look, seed, lift=0.007) -> Spot:
    """A mend with sides somebody cut and corners he didn't."""
    rng = chance('patch', seed)
    q = np.array([(x0, z0), ((x0 + x1) / 2, z0), (x1, z0), (x1, (z0 + z1) / 2), (x1, z1), ((x0 + x1) / 2, z1), (x0, z1), (x0, (z0 + z1) / 2)])
    return Spot(q + rng.normal(0, 0.05, q.shape), look, lift, 0.05, 0.6)


def bitumen(a, b, seed) -> Shape:
    """The seam along a saw cut, poured from a can by somebody who was looking elsewhere."""
    a, b = np.array(a, float), np.array(b, float)
    long = float(np.linalg.norm(b - a))
    way = (b - a) / long
    side = np.array([-way[1], way[0]])
    rng = chance('bitumen', seed)
    t = np.linspace(0, long, int(long / 0.17) + 1)
    left, right = (0.052 + 0.022 * rng.normal(size=len(t)).clip(-1, 1.6) + 0.05 * (rng.random(len(t)) < 0.09) for _ in range(2))
    middle = a + np.outer(t, way)
    rows = [np.column_stack([q[:, 0], np.full(len(t), y), q[:, 1]]) for q, y in ((middle - side * left[:, None], 0.0), (middle - side * left[:, None] * 0.55, 0.021), (middle + side * right[:, None] * 0.55, 0.021), (middle + side * right[:, None], 0.0))]
    return showing(Shape.grid(np.stack(rows)), (0, 1, 0)).smooth(80).project(seed=seed).material('resin', 'oil_black', 0.2)


def split(points, wide, seed) -> Spot:
    s = crack([(x, -z) for x, z in points], wide, seed, ('concrete', 'grey_dark'), 0.012)
    s.outline, s.spine = s.outline * (1, -1), s.spine * (1, -1)
    return s


def apron(pack: Pack) -> None:
    spots = [patch(-2.75, -1.95, 5.75, 7.6, ('concrete', 'grey_warm'), 5), patch(1.1, 2.35, 7.7, 8.6, ('concrete', 'grey_cool'), 6),
             Spot(blot((-0.35, 6.9), 0.95, 1.5, 3), ('concrete', 'concrete_dark', 0.3), 0, step=0.3), Spot(blot((-0.42, 7.1), 0.42, 0.62, 4), ('resin', 'soot', -0.5), 0, step=0.2),
             Spot(blot((-4.9, 7.15), 1.1, 0.8, 7), ('concrete', 'concrete_dark', 0.2), 0, step=0.3), Spot(blot((0.75, 7.75), 0.34, 0.24, 8), ('resin', 'soot', -0.4), 0),
             Spot(blot((-2.4, 5.6), 0.7, 0.5, 9), ('concrete', 'concrete_dark', 0.5), 0, step=0.2),
             split([(-3.05, 5.3), (-2.98, 6.3), (-3.1, 7.4), (-3.0, 8.62)], 0.022, 1), split([(1.62, 5.3), (1.55, 6.2), (1.62, 7.3), (1.58, 7.62)], 0.018, 2),
             split([(-6.2, 6.6), (-5.5, 6.75), (-4.7, 6.35), (-3.9, 6.5), (-3.12, 6.4)], 0.02, 3), split([(1.68, 6.75), (2.2, 6.62), (2.7, 6.9), (3.15, 6.8)], 0.016, 4),
             split([(-1.85, 7.9), (-1.1, 7.75), (-0.4, 8.05), (0.3, 7.95), (1.05, 8.2)], 0.018, 5)]
    pack.add('ground-apron', _soiled(field(-6.3, 3.2, OURS, LIP, CEMENT, spots, 0.75, 3)))

    marks = []
    for x in (-0.87, 0.47):             # where every car has come in for fifty years
        for k, dx in enumerate((-0.05, 0.0, 0.05)):
            marks.append(face(stroke([(x + dx, -8.6), (x + dx + 0.02, -7.2), (x + dx - 0.01, -6.1), (x + dx, -5.32)], 0.034, 0.8)).material('concrete', 'wool_grey', -0.3))
    pack.add('ground-marks', lie(join(marks), 0.004), allow=('floating',))

    # Weeds where wall and ground meet, and where nobody turns.
    rng = chance('weeds', 1)
    tufts = []
    for x, z, k in [(-6.15, 5.42, 1.2), (-5.85, 5.38, 0.8), (-2.86, 5.4, 0.7), (3.05, 8.5, 1.0), (3.12, 7.6, 0.8), (-6.2, 8.4, 1.1), (-5.6, 8.55, 0.7), (2.75, 8.6, 0.8)]:
        for _ in range(7):
            a, long = rng.uniform(0, 360), rng.uniform(0.09, 0.2) * k
            blade = Shape.from_faces([(-0.009, 0, 0), (0.009, 0, 0), (0.012, long * 0.6, long * 0.18), (0, long, long * 0.5), (-0.006, long * 0.6, long * 0.18)], [[0, 1, 2, 3, 4]])
            tufts.append(join(blade, showing(blade.copy(), (0, 0, 1)).move(0, 0, 0.001)).turn(y=a).move(x + rng.normal(0, 0.05), -0.03, z + rng.normal(0, 0.04)))
    pack.add('ground-weeds', join(tufts).project().material('sponge', 'olive').material('sponge', 'green', where=lambda p, n: noise(p, 0.12, 4) > 0.1))


def _soiled(shape: Shape) -> Shape:
    return shape.paint('dirt', lambda p, n: np.clip(0.28 + 0.34 * noise(p, 1.5, 12, 2) + 0.35 * np.clip((p[:, 2] - 8.0) / 0.7, 0, 1), 0, 0.8))


def drain(pack: Pack) -> None:
    """A gutter with an iron grate in front of us. One piece of it went for scrap and is a road sign now."""
    parts = [showing(Shape.grid(np.array([[(x, y, z) for x in np.linspace(-6.3, 3.2, 9)] for y, z in ((-0.03, LIP), (-0.2, LIP + 0.02), (-0.2, EDGE - 0.02), (-0.03, EDGE))])), (0, 1, 0)).smooth(20).project().material('concrete', 'soot', -0.5)]
    iron, x, i = [], -6.28, 0
    while x < 3.0:
        long = 0.86
        y = -0.028 + (0.012 if i == 4 else 0)
        if i == 7:                      # NO ENTRY, face down in the gutter
            iron.append(cut_out(rect(long, 0.34, 0.02), 0.006, 0.0).turn(z=1.2).move(x + long / 2, y - 0.004, DRAIN).material('paint', 'white', -0.4))
            iron.append(face(rect(long * 0.62, 0.11, 0), 0.0065).turn(z=1.2).move(x + long / 2, y - 0.0035, DRAIN).material('paint', 'red', -0.3))
        else:
            for k in range(11):
                iron.append(prism(rect(0.027, 0.30, 0.0), [(1, 0), (1, 0.017), (0.9, 0.02)], bottom=False).move(x + 0.04 + k * (long - 0.08) / 10, y - 0.016, DRAIN))
            iron += [brick(long, 0.022, 0.026, 0.004, open_=('-y',), wobble=0).move(x + long / 2, y - 0.018, DRAIN + s * 0.145) for s in (-1, 1)]
        x += long + 0.013
        i += 1
    grate = join(iron)
    plain = grate.surface < 0
    grate.material('cast', 'iron', -0.2, where=lambda *_: plain)
    pack.add('ground-drain', join(*parts, grate).wear(bare=1.6))

    # In front of everybody else it is a gutter under slabs; the lid that clacks is at x 6.4.
    rng = chance('slabs', 3)
    slabs, x = [], ARCH
    while x < END - 0.3:
        long = rng.uniform(1.1, 1.9)
        if x < -6.3 < x + long:
            long = -6.3 - x
        if -6.31 < x < 3.2:
            x = 3.2
            continue
        long = min(long, END - x)
        lid = abs(x + long / 2 - 6.4) < 0.9
        slabs.append(prism(rect(long - 0.015, 0.32, 0.0), [(1, 0), (1, 0.052), (0.985, 0.06)], bottom=False).turn(z=rng.normal(0, 0.35), x=rng.normal(0, 0.5)).move(x + long / 2, -0.082, DRAIN)
                     .material(*(('cast', 'iron') if lid else ('concrete', ('concrete', 'grey_warm', 'concrete_dark')[int(rng.integers(3))]))))
        x += long
    pack.add('ground-slabs', join(slabs))


def road(pack: Pack) -> None:
    dark, light, new = ('asphalt', 'charcoal'), ('asphalt', 'grey_dark'), ('asphalt', 'oil_black', 0.2)
    west, east, end = TRENCH
    trench = Spot(np.array([(west, EDGE + 0.02), (east, EDGE + 0.02), (east, end), (west, end)]), new, 0.010, 0.015, 0.6)
    spots = [trench, patch(-1.75, 1.0, 9.6, 11.3, light, 1), patch(1.7, 3.6, 11.0, 14.9, dark, 2), patch(-8.9, -6.4, 12.4, 14.4, light, 3), patch(5.4, 8.3, 9.3, 10.6, new, 4, 0.012),
             patch(-0.8, 0.7, 12.9, 14.0, dark, 5), patch(-5.6, -4.2, 13.4, 15.3, ('concrete', 'concrete'), 6), patch(8.9, 11.6, 12.6, 14.8, light, 7), patch(-11.6, -9.6, 9.5, 11.2, dark, 8),
             Spot(blot((-5.2, 10.6), 1.3, 0.9, 11), ('asphalt', 'oil_black', 0.5), 0, step=0.4), Spot(blot((4.4, 13.0), 0.9, 1.3, 12), ('asphalt', 'oil_black', 0.6), -0.012, 0.3, 0.3),
             Spot(blot((-1.25, 12.2), 1.0, 0.7, 13), ('asphalt', 'charcoal', 0.3), -0.016, 0.3, 0.3), Spot(disc(0.48, 18, (-2.6, 14.6)), ('concrete', 'concrete_dark'), 0.004, 0.03),
             split([(-3.9, 9.1), (-4.3, 10.4), (-3.7, 11.8), (-4.0, 13.1)], 0.03, 21), split([(4.2, 9.2), (4.6, 10.6), (4.3, 11.9)], 0.028, 22), split([(-7.9, 9.4), (-7.4, 10.6), (-7.8, 11.9)], 0.026, 23),
             split([(1.1, 12.1), (0.3, 12.4), (-0.5, 12.2)], 0.024, 24)]
    pack.add('ground-road', _gritty(field(*NEAR, EDGE, KERB - 0.12, TAR, spots, 1.0, 4)))
    lid = cut_out(disc(0.36, 20), 0.02, 0.005).material('cast', 'iron')
    bars = [brick(0.05, 0.007, l, 0.0025, open_=('-y',), wobble=0).move(d, 0.019, 0).material('cast', 'iron') for d, l in ((-0.24, 0.42), (-0.12, 0.62), (0, 0.68), (0.12, 0.62), (0.24, 0.42))]
    name = ink('DEMİRKUYU', 0.055, 'plate', y=0.0272).move(0, 0, 0.0)
    pack.add('ground-manhole', join(lid, *bars, name.material('cast', 'iron')).turn(y=23, z=1.4).move(-2.6, float(height(-2.6, 14.6)) - 0.003, 14.6).wear(bare=2.2))

    # NO PARKING, by a hand that ran out of paint. Then the water board dug from the gutter to its lid and
    # tarred over the last three letters, and since then it says that parking is done. Half an M looks out.
    paint_ = []
    word = ink('PARK YAPILMAZ', 0.42, 'plate', fine=0.4).move(-4.35, 0, 9.85)
    word.dense(0.13).slice('x', [west - 0.04])
    gone = noise(word.face_centres(), 0.2, 7, 2)
    keep = (gone > np.quantile(gone, 0.09)) & (word.face_centres()[:, 0] < west - 0.04)
    used, corners = np.unique(word.corners[np.repeat(keep, word.counts)], return_inverse=True)
    rest = Shape(word.v[used], word.counts[keep], corners.reshape(-1)).project(seed=2)
    paint_.append(rest)
    pack.add('ground-seam', lie(join(bitumen((west, EDGE), (west, end), 1), bitumen((east, EDGE), (east, end), 2), bitumen((west - 0.05, end), (east + 0.05, end), 3))), allow=('floating',))
    arrow = face(np.array([(-1.25, -0.05), (0.75, -0.06), (0.74, -0.2), (1.25, 0.0), (0.76, 0.21), (0.75, 0.07), (-1.22, 0.06)]))
    paint_.append(arrow.turn(y=2).move(-4.5, 0, 10.45))
    pack.add('ground-paint', lie(join(paint_).dense(0.5).material('paint', 'chalk', -0.8), 0.006), allow=('floating',))

    for name, x0, x1, seed in (('west', ARCH, NEAR[0], 31), ('east', NEAR[1], END, 32)):
        rng = chance('road', seed)
        far = [patch(x, x + rng.uniform(1.5, 3.4), z, z + rng.uniform(1.2, 2.6), (dark, light, new)[int(rng.integers(3))], seed + i) for i, (x, z) in enumerate((x0 + (x1 - x0) * k, rng.uniform(9.3, 12.9)) for k in (0.08, 0.3, 0.52, 0.74))]
        far.append(split([(x0 + 4, 9.2), (x0 + 4.6, 11), (x0 + 4.1, 12.7)], 0.035, seed + 9))
        pack.add(f'ground-road_{name}', _gritty(field(x0, x1, EDGE, KERB - 0.12, TAR, far, 2.2, seed)))


def _gritty(shape: Shape) -> Shape:
    """Dust gathers at both edges, and between the lanes, where no wheel ever goes."""
    def f(p, n):
        z = p[:, 2]
        still = np.exp(-((z - 9.1) / 0.5) ** 2) + np.exp(-((z - 15.5) / 0.6) ** 2) + 0.45 * np.exp(-((z - 12.3) / 0.4) ** 2)
        return np.clip(still * (0.55 + 0.4 * noise(p, 1.2, 9)) + 0.12, 0, 0.85)
    return shape.paint('dirt', f)


def pavement(pack: Pack) -> None:
    """Theirs. In front of Cengiz it is tiled, exactly as wide as he pays rent for."""
    rng = chance('kerb', 5)
    stones, x = [], ARCH
    while x < END - 0.2:
        long = min(rng.uniform(0.8, 1.15), END - x)
        if rng.random() > 0.06:
            white = -3.7 < x + long / 2 < 4.5 and int((x + 40) / 1.0) % 2 == 0
            s = prism(rect(long - 0.02, 0.15, 0.0), [(1, 0), (1, 0.075), (0.97, 0.09)], bottom=False).turn(x=rng.normal(0, 1.2), y=rng.normal(0, 0.5), z=rng.normal(0, 0.5)).move(x + long / 2, -0.057, KERB - 0.05)
            stones.append(s.material(*(('paint', 'white', -0.5) if white else ('concrete', ('concrete', 'grey_warm', 'chalk')[int(rng.integers(3))]))))
        x += long
    pack.add('ground-kerb', join(stones).wear(bare=1.5))

    gate = [Spot(blot((-6.6, 17.9), 2.2, 3.2, 51), ('concrete', 'concrete_dark', 0.2), 0, step=0.5), Spot(blot((-5.6, 18.6), 0.9, 0.7, 52), ('resin', 'soot', -0.5), 0), split([(-9.3, 17.4), (-8.0, 17.7), (-6.6, 17.2), (-5.2, 17.6), (-3.8, 17.3)], 0.025, 53)]
    pack.add('ground-walk_scrap', _soiled2(field(-9.5, -3.7, KERB, THEIRS + 0.2, CEMENT, gate, 1.0, 5)))
    # His tiles, straight as a ruler, with a mat that asks something of you.
    tiles, n, m = [], 16, 7
    w, d = 8.1 / n, 3.98 / m
    for i in range(n):
        for j in range(m):
            tiles.append(face(rect(w - 0.014, d - 0.014, 0.0), 0.0).turn(x=rng.normal(0, 0.12), z=rng.normal(0, 0.12)).move(-3.65 + (i + 0.5) * w, 0, KERB + 0.02 + (j + 0.5) * d)
                         .material('tile', 'chalk' if (i + j) % 2 else 'grey_cool', float(rng.uniform(-0.3, -0.1))))
    grout = field(-3.7, 4.5, KERB, THEIRS + 0.02, ('concrete', 'grey_warm'), (), 1.6, 6).move(0, -0.006, 0)
    mat = join(brick(1.15, 0.018, 0.62, 0.005, open_=('-y',)).material('rubber', 'green_dark'), ink('AYAKLAR', 0.13, 'plate', y=0.0184).move(0, 0, 0.0).turn(y=180).material('paint', 'white', clean=True))
    pack.add('ground-walk_rival', join(grout, lie(join(tiles), 0.002), mat.move(0.4, float(height(0.4, 19.2)) + 0.002, 19.25)).wear(dirt=0.4))
    old = [patch(6.0, 8.6, 16.6, 19.2, ('concrete', 'concrete_dark'), 61), split([(4.6, 17.3), (5.8, 17.0), (7.3, 17.5), (9.9, 17.2)], 0.03, 62), Spot(blot((7.4, 18.1), 1.5, 0.8, 63), ('concrete', 'soot', 0.3), 0, step=0.4)]
    pack.add('ground-walk_ghost', _soiled2(field(4.5, 9.9, KERB, THEIRS + 0.02, CEMENT, old, 1.0, 7)))
    for name, x0, x1, look, seed in (('west', ARCH, -9.5, ('concrete', 'grey_warm'), 71), ('east', 9.9, END, CEMENT, 72)):
        rng = chance('walk', seed)
        spots = [patch(x, x + rng.uniform(1.6, 3), z, z + rng.uniform(1, 1.8), (('concrete', 'concrete_dark'), ('concrete', 'grey_cool'), ('asphalt', 'charcoal'))[i % 3], seed + i) for i, (x, z) in enumerate((x0 + (x1 - x0) * k, rng.uniform(16.0, 17.6)) for k in (0.1, 0.33, 0.58, 0.8))]
        pack.add(f'ground-walk_{name}', _soiled2(field(x0, x1, KERB, THEIRS + 0.02, look, spots, 2.2, seed)))
    for name, x0, x1, look, seed in (('tyres', -17.3, -6.3, ('concrete', 'concrete_dark'), 81), ('west_ours', ARCH, -17.3, CEMENT, 82), ('seats', 3.2, 8.7, ('concrete', 'grey_warm'), 83), ('east_ours', 8.7, END, CEMENT, 84)):
        rng = chance('ours', seed)
        spots = [patch(x, x + 1.8, 6.2, 8.0, ('concrete', 'concrete_dark' if i else 'grey_cool'), seed + i) for i, x in enumerate((x0 + (x1 - x0) * k) for k in (0.2, 0.65))]
        if name == 'seats':
            spots = [Spot(blot((7.6, 7.75), 1.7, 1.4, 85), EARTH, 0.012, 0.2, 0.3), *[Spot(blot((x, z), r, r * 0.8, 86 + i, points=7), ('concrete', 'purple', -0.3), 0) for i, (x, z, r) in enumerate(((5.3, 7.3, 0.11), (5.62, 6.9, 0.07), (5.9, 7.95, 0.13), (6.35, 8.3, 0.08), (6.2, 7.2, 0.1), (6.5, 6.7, 0.07), (5.1, 8.2, 0.06), (7.0, 6.45, 0.09), (7.9, 6.5, 0.08)))]]   # mulberries
        pack.add(f'ground-walk_{name}', _soiled2(field(x0, x1, OURS, LIP, look, spots, 1.0 if name == 'seats' else 2.0, seed)))


def _soiled2(shape: Shape) -> Shape:
    return shape.paint('dirt', lambda p, n: np.clip(0.25 + 0.4 * noise(p, 1.9, 14, 2), 0, 0.7))


def build(pack: Pack) -> None:
    apron(pack)
    drain(pack)
    road(pack)
    pavement(pack)
