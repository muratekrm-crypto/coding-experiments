"""Overhead: cast beams, crooked timber, tin from many places, the skylight and the chain hoist.

The tin runs over the walls without closing, so along the long walls a row of small moons of daylight
shows under every wave.
"""
import numpy as np

from lib import *
from lib.chance import noise3
from lib.lean import bar, brick, cut_out, ink, jagged, peg, showing, wire

from shop.building_parts import chain, nail, nut, rag, tile
from shop.building_plan import (BACK, BEAM_HIGH, BEAM_LOW, BEAM_WIDE, BEAMS, DARK_BACK, DARK_LEFT, DARK_PURLINS, FRONT, LEFT, LONG_BEAM_LOW,
                                PURLINS, RAIL, RIGHT, SKYLIGHT, THICK, TOP)
from shop.building_skin import Spot, blot, crack, skin

GREY = ('concrete', 'concrete')
WAVE = 0.028
S0, S1, SZ0, SZ1 = SKYLIGHT


# --- beams ------------------------------------------------------------------------------------------------------

def beam(long: float, high: float, wide: float, seed: int, marks=()) -> Shape:
    """A beam as it came out of its boards, lying along x around the origin with its underside at y = 0.
    Its three faces are one drawing, folded: u runs down the +z side, across below and up the -z side."""
    c = 0.016
    folds = [high - c, high - c + c * 1.414, high + wide - c * 3 + c * 1.414, high + wide - c * 3 + c * 2.828]
    whole = folds[3] + high - c
    rng = chance('beam', long, seed=seed)

    def strip(u0, u1, k):
        x = np.linspace(-long / 2 + 0.002, long / 2 - 0.002, max(4, int(long / 0.5)))
        return np.concatenate([np.column_stack([x, np.full(len(x), u0)]), np.column_stack([x[::-1], np.full(len(x), u1)])])

    spots = [Spot(strip(folds[0], folds[1], 0)), Spot(strip(folds[2], folds[3], 1))]
    for u in (0.17, whole - 0.15):       # where one board ended and the next began
        x = np.linspace(-long / 2, long / 2, max(5, int(long / 0.7)))
        q = np.concatenate([np.column_stack([x, u + rng.normal(0, 0.0022, len(x))]), np.column_stack([x[::-1], u + 0.006 + rng.normal(0, 0.0015, len(x))])])
        spots.append(Spot(q, ('concrete', 'concrete_dark')))
    spots += list(marks)
    s = skin([(-long / 2, 0), (long / 2, 0), (long / 2, whole), (-long / 2, whole)], (), spots, GREY, step=0.4, seed=seed)

    knots = np.array([0, folds[0], folds[1], folds[2], folds[3], whole])
    y, z = np.array([high, c, 0, 0, c, high]), np.array([wide / 2, wide / 2, wide / 2 - c, -wide / 2 + c, -wide / 2, -wide / 2])

    def fold(p):
        u, out = -p[:, 2], p[:, 1]
        d = np.interp(u, (knots[:-1] + knots[1:]) / 2, [0, np.pi / 4, np.pi / 2, np.pi * 0.75, np.pi])
        return np.column_stack([p[:, 0], np.interp(u, knots, y) - np.sin(d) * out, np.interp(u, knots, z) + np.cos(d) * out])
    s.warp(fold)
    if s.face_vectors()[:, 1].sum() > 0:
        s._turn_inside_out()
    return s.warp(lambda p: p + noise3(p, 0.9, seed) * [0, 0.006, 0.006]).project(seed=seed)


def spalled(x: float, long: float, high: float, wide: float) -> tuple[list[Spot], Shape]:
    """Water got at the iron, the iron grew, and the concrete let go of it. Rust still runs from there."""
    u = high + wide / 2 - 0.01
    hole = jagged((x, u), 0.86, 0.2, 9, 0.12, 19)
    marks = [Spot(blot((x + 0.02, u), 1.15, 0.27, 6, 0.1, 0, 24), ('concrete', 'rust_light')), Spot(hole, ('concrete', 'concrete_dark'), -0.034, 0.02)]
    rods = [wire([(x - 0.46, 0.022, z), (x - 0.2, 0.012, z), (x + 0.02, 0.004 - 0.012 * (z > 0), z + 0.006), (x + 0.24, 0.012, z), (x + 0.46, 0.024, z)], 0.0078, 6, 'soft') for z in (-0.055, 0.0, 0.06)]
    rods += [peg((x + d, 0.026, -0.085), (x + d + 0.02, 0.022, 0.085), 0.0055, 5) for d in (-0.2, 0.05, 0.27)]
    return marks, join(rods).material('rust', 'rust')


def straps(x: float, high: float, wide: float) -> Shape:
    """Two iron bands with a rod, put on by a man who also mended ploughs."""
    parts = []
    for d in (-0.17, 0.17):
        w = wide + 0.014
        parts += [brick(0.05, 0.007, w, 0.001).move(x + d, -0.009, 0), *[brick(0.05, high * 0.8, 0.007, 0.001).move(x + d, -0.006, s * w / 2) for s in (-1, 1)]]
        parts += [nut(0.024, 'iron').aim((0, 0, s)).move(x + d, y, s * (w / 2 + 0.003)) for s in (-1, 1) for y in (0.06, 0.2)]
    parts += [bar((x - 0.24, 0.12, s * (wide / 2 + 0.018)), (x + 0.24, 0.13, s * (wide / 2 + 0.018)), 0.009, 7) for s in (-1, 1)]
    return join(parts).project().material('rust', 'iron').paint('dirt', 0.3)


def beams(pack: Pack) -> None:
    high, wide = BEAM_HIGH - BEAM_LOW, BEAM_WIDE
    parts = []
    for i, z in enumerate(BEAMS):
        x0 = LEFT if i == 0 else DARK_LEFT - 0.05
        long, mid = RIGHT + 0.05 - x0, (RIGHT + 0.05 + x0) / 2
        marks, extra = [], []
        if i == 1:
            marks, rods = spalled(1.55 - mid, long, high, wide)
            extra = [rods, straps(-0.95 - mid, high, wide)]
        if i == 0:
            marks = [Spot(blot((0.5, 0.2), 1.3, 0.24, 3, 0.12, 0, 22), ('concrete', 'chalk')), crack([(1.2, 0.02), (1.25, 0.3), (1.18, 0.5), (1.24, 0.8)], 0.006, 3, ('concrete', 'soot'))]
        if i == 2:
            marks = [Spot(blot((1.3 - mid, 0.46), 0.7, 0.18, 8, 0.12, 0, 18), ('concrete', 'chalk'), 0.004, 0.02), crack([(-1.0, 0.02), (-1.04, 0.3), (-0.96, 0.5)], 0.006, 4, ('concrete', 'soot'))]
        if i == 3:
            marks = [crack([(1.8, 0.02), (1.76, 0.35), (1.84, 0.6), (1.8, 0.9)], 0.006, 5, ('concrete', 'soot')), Spot(blot((3.2, 0.6), 0.6, 0.3, 12, 0.13, 0, 18), ('concrete', 'concrete_dark'))]
        parts.append(join(beam(long, high, wide, 20 + i, marks), *extra).move(mid, BEAM_LOW, z))
    z0, z1 = DARK_BACK - 0.02, FRONT + 0.02
    # In place of the wall that was taken out. It is a hand thicker than the others: somebody was afraid.
    long_ = beam(z1 - z0, BEAM_HIGH - LONG_BEAM_LOW, 0.3, 31, [Spot(blot((-0.6, 0.55), 0.9, 0.2, 5, 0.14, 0, 20), ('concrete', 'concrete_dark')), crack([(1.3, 0.05), (1.34, 0.4), (1.26, 0.7)], 0.006, 6, ('concrete', 'soot'))])
    parts.append(long_.turn(y=-90).move(LEFT, LONG_BEAM_LOW, (z0 + z1) / 2))
    pack.add('ceiling-beams', join(parts))


# --- timber -----------------------------------------------------------------------------------------------------

UNSEEN = ('y', 'z', '-z')               # of a purlin, by anybody below


def timber(pack: Pack) -> None:
    looks = (('wood', 'brown'), ('wood', 'walnut'), ('wood', 'oak'), ('wood', 'walnut'), ('paint', 'green_dark'))
    rng = chance('timber')
    parts = []
    low = BEAM_HIGH - 0.004
    for i, x in enumerate((*PURLINS, *DARK_PURLINS)):
        z0, z1 = (BACK - 0.1, FRONT + 0.12) if x > LEFT else (DARK_BACK - 0.1, FRONT + 0.12)
        cuts = [z0, rng.uniform(-1.5, -0.9) if x > LEFT else z1, z1]
        for k, (a, b) in enumerate(zip(cuts, cuts[1:])):
            if b - a < 0.2:
                continue
            w, h = rng.uniform(0.06, 0.085), 0.088
            p = brick(w, h, b - a + 0.24, 0.007, (0, 0, 3), wobble=0.007, open_=UNSEEN).turn(z=rng.normal(0, 2.4), y=rng.normal(0, 0.25))
            parts.append(p.move(x + k * (w + 0.004), low, (a + b) / 2).material(*looks[(i * 2 + k) % 5], float(rng.uniform(-0.3, 0))))
    # Round the skylight, and the bars its sheets lie on. In front of the milky light they are only shadows.
    for z in (SZ0 - 0.03, SZ1 + 0.03):
        parts.append(brick(S1 - S0 + 0.1, 0.07, 0.05, 0.006, (6, 0, 0), wobble=0.005, open_=('x', '-x', 'y')).move((S0 + S1) / 2, low + 0.02, z).material('wood', 'walnut', -0.3))
    for k in range(1, 5):
        x = S0 + (S1 - S0) * k / 5
        parts.append(brick(0.04, 0.05, SZ1 - SZ0 + 0.1, 0.005, (0, 0, 3), wobble=0.005, open_=UNSEEN).move(x + rng.normal(0, 0.008), low + 0.036, (SZ0 + SZ1) / 2).material('wood', 'oak' if k == 3 else 'walnut', -0.3))
    parts.append(brick(1.62, 0.04, 0.055, 0.005, (4, 0, 0), wobble=0.004).move(0.14, low - 0.036, 1.93).material('wood', 'pine', -0.2))
    parts.append(splint(PURLINS[2] + 0.036, low, 0.35))
    pack.add('ceiling-timber', join(parts))


def splint(x: float, y: float, z: float) -> Shape:
    """The leaf spring of some lorry, clamped under a purlin that was about to give up. It has been
    carrying the roof longer than it ever carried the lorry."""
    parts = []
    for k, long in enumerate((1.25, 0.96, 0.66, 0.36)):
        t = np.linspace(-1, 1, 7)
        bow = 0.055 * (1 - (t * long / 1.25) ** 2)
        rows = np.stack([np.stack([np.full(7, x + dx), y - 0.004 - bow - k * 0.0115 + dy, z + t * long / 2], 1) for dx, dy in ((0.032, 0.0), (0.032, -0.0095), (-0.032, -0.0095), (-0.032, 0.0))], 1)
        leaf = Shape.grid(rows, False, True)
        ends = [Shape.from_faces(rows[e], [np.arange(4)]) for e in (0, -1)]
        parts += [leaf, showing(ends[0], (0, 0, -1)), showing(ends[1], (0, 0, 1))]
    leaves = join(parts).project().material('rust', 'iron').paint('bare', 0.2)
    clamps = []
    for d in (-0.17, 0.19):
        clamps += [wire([(x - 0.05, y - 0.135, z + d), (x - 0.05, y + 0.1, z + d), (x + 0.05, y + 0.1, z + d), (x + 0.05, y - 0.135, z + d)], 0.0065, 4),
                   brick(0.13, 0.009, 0.045, 0.001).move(x, y - 0.115, z + d), *[nut(0.02).turn(x=180).move(x + s * 0.05, y - 0.116, z + d) for s in (-1, 1)]]
    return join(leaves, join(clamps).material('sheet', 'zinc').paint('dirt', 0.4))


# --- tin -----------------------------------------------------------------------------------------------------------

def height(z, pitch: float, start: float):
    return WAVE * np.cos((np.asarray(z) - start) / pitch * 2 * np.pi)


def sheet(x0: float, x1: float, z0: float, waves: int, pitch: float, y: float, columns=2, fine=4, lift=None) -> Shape:
    """Corrugated tin, its waves running along x, seen from below."""
    z = z0 + np.arange(waves * fine + 1) / fine * pitch
    x = np.linspace(x0, x1, columns + 1)
    g = np.stack([np.stack([np.full(len(z), q), y + height(z, pitch, z0) - 0.006 * np.sin(np.pi * i / columns), z], 1) for i, q in enumerate(x)])
    if lift is not None:
        g[..., 1] += lift(g[..., 0], g[..., 2])
    return showing(Shape.grid(g), (0, -1, 0)).smooth(120).project(grain='x')


def tin(pack: Pack) -> None:
    rng = chance('tin')
    kinds = [('sheet', 'tin_roof', 0.0), ('sheet', 'zinc', 0.0), ('rust', 'rust', 0.0), ('sheet', 'tin_roof', -0.2), ('rust', 'rust_light', 0.0), ('sheet', 'iron', -0.2), ('paint', 'green_dark', -0.4)]
    order = [0, 1, 0, 2, 3, 0, 5, 1, 0, 4, 3, 1, 2, 0, 0, 3, 1, 5, 0, 1, 4, 0, 3, 2, 1, 0]
    west, east = LEFT - 0.05, RIGHT + THICK
    parts, n = [], 0
    rows = [(SZ0 - 0.93 * (k + 1), 0.93) for k in range(5)] + [(SZ0, 0.75), (SZ0 + 0.75, 0.75)] + [(SZ1 + 0.962 * k, 0.962) for k in range(7)]
    for r, (z0, wide) in enumerate(rows):
        waves = 5 if wide > 0.8 else 4
        pitch = wide / waves
        if SZ0 - 0.01 < z0 < SZ1 - 0.01:
            spans = [(west - 0.1, S0 + 0.1), (S1 - 0.1, east)]
        else:
            lap = rng.uniform(-0.55, 0.85)
            spans = [(west - 0.1, lap + 0.08), (lap - 0.08, east)]
        for k, (a, b) in enumerate(spans):
            kind = kinds[order[n % len(order)]]
            y = TOP + 0.012 + 0.006 * ((r + k) % 2) + rng.uniform(-0.002, 0.002)
            lift = None
            if r == 9 and k == 1:       # bent up by a storm; the sky comes in at the corner
                lift = lambda x, z, z1=z0 + wide: 0.16 * np.clip((x - 2.2) / 0.9, 0, 1) ** 2 * np.clip((z - z1 + 0.55) / 0.55, 0, 1)
            s = sheet(a, b, z0 - pitch * 0.25, waves, pitch, y, 3 if lift else 1, lift=lift)
            if r == 8 and k == 0:
                kind = ('paint', 'mustard', -0.3)
                s = join(s.material(*kind), hoarding((a + b) / 2 + 0.25, z0 - pitch * 0.25, wide, pitch, y))
            else:
                s.material(*kind)
            parts.append(s.paint('dirt', patchy(0.7, 0.5, n) * 0.6))
            n += 1
    for k in range(8):
        wide = 0.985
        z0 = DARK_BACK - THICK - 0.01 + 0.955 * k
        for a, b in (((DARK_LEFT - THICK, -4.2), (-4.35, west)) if k % 3 else ((DARK_LEFT - THICK, west),)):
            kind = kinds[[2, 5, 4, 0, 2, 6, 3, 5, 2, 4, 0, 5, 2][n % 13]]
            parts.append(sheet(a, b, z0, 5, wide / 5, TOP + 0.012 + 0.005 * (n % 2), 1).material(*kind).paint('dirt', 0.4))
            n += 1
    pack.add('ceiling', join(*parts, patch()))


def hoarding(x: float, z0: float, wide: float, pitch: float, y: float) -> Shape:
    """This sheet stood by a road once and said something about lemonade."""
    word = ink('ZOZ', 0.66, 'slab', fine=0.4).turn(z=180)
    word.move(x - word.middle[0], 0, z0 + wide / 2 - word.middle[2])
    steps = [z0 + pitch * k / 4 for k in range(int(wide / pitch * 4) + 1)]
    word.slice('z', [q for q in steps if word.low[2] + 0.004 < q < word.high[2] - 0.004])
    word.warp(lambda p: np.column_stack([p[:, 0], y + np.interp(p[:, 2], np.arange(80) / 4 * pitch + z0, height(np.arange(80) / 4 * pitch + z0, pitch, z0)) - 0.011, p[:, 2]]))
    return showing(word, (0, -1, 0)).smooth(120).material('paint', 'tomato', -0.3).paint('bare', patchy(0.2, 0.45, 5) * 0.8)


def patch() -> Shape:
    """Half of the shutter's cover is missing. Here it is."""
    x, z, y = 1.7, 0.75, TOP - 0.034
    lines = [np.array([(x - 0.62, -z - 0.3), (x + 0.6, -z - 0.27), (x + 0.62, -z + 0.31), (x - 0.6, -z + 0.28)])]
    s = tile(lines[0], (0, 0), 0.0, 0.004, 0.002).turn(x=180, at=(x, 0, z)).move(0, y, 0)
    s.dense(0.3).warp(lambda p: p + noise3(p, 0.3, 4) * [0, 0.012, 0]).material('paint', 'sanayi_blue', -0.2).wear(bare=2)
    s.paint('bare', patchy(0.2, 0.4, 8) * 0.8)
    pins = [nail(0.004, 0.003).turn(x=180).move(x + dx, y - 0.006, z + dz) for dx in (-0.56, 0.0, 0.56) for dz in (-0.25, 0.25)]
    return join(s, *pins)


def skylight(pack: Pack) -> None:
    """Five sheets of milky plastic. One was a present and is clear; one was hit by something."""
    pitch, waves = 0.1875, 8
    milky, clear = [], None
    for k in range(5):
        a, b = S0 + 0.9 * k - 0.05, S0 + 0.9 * (k + 1) + 0.05
        s = sheet(a, b, SZ0, waves, pitch, TOP + 0.016 + 0.006 * (k % 2), 2)
        if k == 3:
            clear = s.material('lens', 'white', 0.3).paint('dirt', patchy(0.4, 0.4, 4) * 0.3)
        else:
            milky.append(s.material('lens', 'chalk', -0.5).paint('dirt', (patchy(0.5, 0.45, k) * 0.5) + (between('z', SZ1 - 0.12, 9, 0.2) * 0.7)))
    pack.add('skylight-milky', join(milky), draw='glass')
    pack.add('skylight-clear', clear, draw='glass')
    pitchy = []
    y = TOP - 0.022
    for i, q in enumerate((((-0.95, 1.72), (-0.82, 1.95), (-0.9, 2.2), (-0.74, 2.5), (-0.8, 2.76)), ((-1.06, 2.1), (-0.8, 2.14), (-0.5, 2.06)), ((-0.95, 2.5), (-0.7, 2.44)))):
        line = spline([(x, y, -v) for x, v in q])
        t = np.linspace(0, 1, 9)
        p, d = line.at(t), line.tangent(t)
        side = np.column_stack([-d[:, 2], 0 * t, d[:, 0]]) * (0.055 * (1 + 0.35 * np.sin(t * 17 + i)))[:, None]
        pitchy.append(showing(Shape.grid(np.stack([p - side, p - [0, 0.008, 0], p + side], 1)), (0, -1, 0)))
    pitchy = join(pitchy).material('resin', 'charcoal', -0.5).project()
    # What lies on it: leaves, a ball that nobody came to ask for, and the slipper that was to fetch it.
    top = TOP + 0.045
    ball_ = ball(0.115, 10, wobble=0).material('rubber', 'tomato').move(-1.62, top - 0.02, -2.05)
    slipper = cut_out(blot((0, 0), 0.1, 0.27, 3, 0.03, 0, 14), 0.02, 0.004).turn(y=38, z=3).move(-1.32, top, -2.5).material('rubber', 'sanayi_blue')
    rng = chance('leaves')
    leaves = []
    for k in range(17):
        x, z = (rng.uniform(S0 + 0.05, S1 - 0.05), rng.uniform(SZ0 + 0.1, SZ1 - 0.08)) if k > 4 else (rng.uniform(0.7, 1.4), rng.uniform(-1.9, -1.6))
        r = rng.uniform(0.028, 0.05)
        leaf = Shape.from_faces([(0, 0.006, r), (r * 0.6, 0, 0), (0, 0.01, -r * 1.2), (-r * 0.6, 0, 0)], [[0, 1, 2], [0, 2, 3]])
        leaves.append(showing(leaf.turn(y=rng.uniform(0, 360)), (0, -1, 0)).move(x, top - 0.035, z))
    leaves = join(leaves).material('paper', 'brown').project()
    pack.add('skylight-top', join(pitchy, ball_, slipper, leaves))


# --- things that hang ------------------------------------------------------------------------------------------------

def rail() -> Shape:
    x, low, z0, z1 = RAIL
    h, w, t = BEAM_LOW - low, 0.1, 0.011
    long, mid = z1 - z0, (z0 + z1) / 2
    web = brick(0.009, h, long, 0.001, (0, 0, 4), wobble=0).move(x, low, mid)
    flanges = [brick(w, t, long, 0.002, (0, 0, 4), wobble=0).move(x, y, mid) for y in (low, low + h - t)]
    stops = [brick(0.07, 0.06, 0.03, 0.003).move(x, low + t, z) for z in (z0 + 0.04, z1 - 0.04)]
    beam_ = join(web, *flanges, *stops).project(grain='z').material('paint', 'green_dark', -0.2).wear(bare=1.6)
    beam_.paint('bare', Mask(lambda p, n: ((np.abs(p[:, 1] - low - t) < 0.004) & (np.abs(p[:, 0] - x) > 0.02)) * 0.8) * patchy(0.6, 0.6, 3))
    plates = []
    for z in BEAMS[:2]:
        plates.append(brick(0.2, 0.012, 0.2, 0.002).move(x, BEAM_LOW - 0.01, z).material('rust', 'iron'))
        plates += [nut(0.026, 'iron').turn(x=180).move(x + sx * 0.076, BEAM_LOW - 0.01, z + sz * 0.076) for sx in (-1, 1) for sz in (-1, 1)]
    return join(beam_, *plates)


def hoist(pack: Pack) -> None:
    x, low = RAIL[:2]
    t, z = 0.011, -2.42
    parts = []
    for s in (-1, 1):
        parts.append(cut_out(rounded([(-0.1, -0.12), (0.1, -0.12), (0.12, 0.05), (-0.12, 0.05)], 0.02, 1), 0.009, 0.002).aim((s, 0, 0)).move(x + s * 0.066, low + 0.035, z).material('paint', 'mustard'))
        for d in (-0.066, 0.066):
            parts.append(lathe([(0, 0), (0.037, 0), (0.033, 0.024), (0.012, 0.028), (0, 0.028)], sides=12, wobble=0).turn(z=s * 90).move(x + s * 0.052, low + t + 0.035, z + d).material('cast', 'iron'))
    parts.append(bar((x - 0.09, low - 0.062, z), (x + 0.09, low - 0.062, z), 0.011, 8).material('steel', 'steel'))
    y = low - 0.21
    body = lathe([(0, 0), (0.085, 0), (0.108, 0.016), (0.108, 0.1), (0.085, 0.118), (0, 0.118)], 0.0, 12, wobble=0).smooth(40).turn(z=90).move(x + 0.059, y, z)
    ribs = [lathe([(0.108, 0), (0.114, 0.004), (0.108, 0.008)], sides=12, wobble=0).turn(z=90).move(x + q, y, z) for q in (-0.02, 0.028)]
    parts.append(join(body, *ribs).material('paint', 'mustard').wear(bare=1.6))
    wheel = lathe([(0.03, 0), (0.095, 0), (0.098, 0.008), (0.088, 0.015), (0.098, 0.022), (0.095, 0.03), (0.03, 0.03)], sides=14, wobble=0).turn(z=-90).move(x + 0.064, y, z)
    parts.append(wheel.material('cast', 'iron'))
    parts.append(cut_out(lug_(0.022, 0.05), 0.02, 0.003).aim('x').move(x - 0.01, y + 0.08, z).material('cast', 'iron'))
    parts.append(ink('1 TON', 0.036, 'plate', fine=0.35, y=0.0008).aim('-x').move(x - 0.0595, y - 0.012, z).material('paint', 'charcoal'))
    hook_y = 2.44
    load = [chain(Curve(np.array([(x + 0.012, y - 0.1, z + d), (x + 0.006, hook_y + 0.06, z + d * 0.45)])), 0.082, 0.0072, seed=3 + i) for i, d in enumerate((-0.05, 0.05))]
    parts += [q.material('steel', 'iron') for q in load]
    block = join(lathe([(0, 0), (0.044, 0), (0.05, 0.008), (0.05, 0.026), (0.044, 0.034), (0, 0.034)], sides=12, wobble=0).turn(z=90).move(x + 0.021, hook_y + 0.02, z),
                 bar((x + 0.004, hook_y - 0.075, z), (x + 0.004, hook_y - 0.02, z), 0.014, 8)).material('paint', 'yellow').wear(bare=2)
    a = np.radians([90, 60, 20, -20, -60, -100, -140, -175, -205])
    hook = limb_([(x + 0.004, hook_y - 0.118 + np.sin(q) * 0.044 + (0.0 if i else 0.012), z + np.cos(q) * 0.044) for i, q in enumerate(a)], [0.01, 0.013, 0.016, 0.018, 0.019, 0.018, 0.015, 0.011, 0.005])
    parts += [block, hook.material('steel', 'iron').wear(bare=2)]
    pull = Curve(np.concatenate([[(x + 0.079, y + 0.096 * np.sin(q), z + 0.096 * np.cos(q)) for q in np.linspace(0, np.pi, 7)],
                                 [(x + 0.082, 2.75, z - 0.09), (x + 0.085, 2.4, z - 0.06), (x + 0.086, 2.31, z - 0.03), (x + 0.086, 2.28, z + 0.01), (x + 0.086, 2.32, z + 0.05), (x + 0.085, 2.42, z + 0.075), (x + 0.082, 2.75, z + 0.093)]]), True)
    parts.append(chain(pull, 0.13, 0.0056, seed=9).material('sheet', 'zinc'))
    pack.add('hoist', join(parts), pivot=(x, low, z))


def lug_(r: float, long: float) -> np.ndarray:
    return rounded([(-r, -long), (r, -long), (r, long * 0.3), (-r, long * 0.3)], r * 0.9, 2)


def limb_(points, sizes) -> Shape:
    from lib.lean import limb
    return limb(points, sizes, 7)


def odds() -> Shape:
    """Hooks that carried engines, and one that carries a loop of wire nobody dares to take down."""
    parts = []
    for x, z in ((-1.7, BEAMS[1]), (2.2, BEAMS[2]), (-0.5, BEAMS[2]), (1.3, BEAMS[3]), (-1.2, BEAMS[3]), (-4.4, BEAMS[2]), (-3.6, BEAMS[1])):
        q = [(x, BEAM_LOW + 0.03, z), (x, BEAM_LOW - 0.045, z), (x + 0.028, BEAM_LOW - 0.075, z), (x + 0.056, BEAM_LOW - 0.05, z), (x + 0.056, BEAM_LOW - 0.025, z)]
        parts.append(wire(q, 0.0065, 4, 'soft', angle=50).material('rust', 'iron'))
    x, z = 2.225, BEAMS[2]
    for k in range(4):
        a = np.linspace(0, 2 * np.pi, 11)[:-1]
        r = 0.16 + 0.012 * k
        parts.append(tube(Curve(np.stack([x + 0.02 + np.sin(a) * r * 0.8, BEAM_LOW - 0.075 - r * 1.25 + np.cos(a) * r * 1.25, z + 0.012 * (k - 1.5) + 0.01 * np.cos(a * 2 + k)], 1), True), 0.0045, sides=4, step=9, angle=50).material('rubber', 'wire_red' if k == 2 else 'hose'))
    for y, at, c, w in ((TOP - 0.01, (DARK_LEFT + 0.03, 1.25), 'rag_red', 0.15), (TOP - 0.01, (DARK_LEFT + 0.03, 2.75), 'overall_worn', 0.17), (TOP - 0.012, (RIGHT - 0.03, 2.1), 'overall_blue', 0.14)):
        r = rag((0, 0, 0), w, c, int(at[1] * 10)).turn(x=90).turn(y=90 if at[0] < 0 else -90).move(at[0], y, at[1])
        parts.append(r)
    return join(parts)


def cobweb(pack: Pack) -> None:
    """In one corner only. The spider has been told that she can stay."""
    corner = np.array([DARK_LEFT + 0.01, TOP - 0.06, FRONT - 0.01])
    rng = chance('spider')
    parts = []
    ends_a = [corner + (0, -d, -e) for d, e in ((0.0, 0.62), (0.1, 0.55), (0.24, 0.46), (0.42, 0.3), (0.62, 0.12))]        # on the side wall
    ends_b = [corner + (e, -d, 0) for d, e in ((0.02, 0.7), (0.12, 0.6), (0.3, 0.42), (0.5, 0.26), (0.66, 0.1))]           # on the door wall
    for i, a in enumerate(ends_a):
        for j, b in enumerate(ends_b):
            if (i + j) % 2 and rng.random() < 0.95:
                continue
            sag = rng.uniform(0.02, 0.1)
            parts.append(tube(hang(a, b, sag), rng.uniform(0.0012, 0.0026), sides=3, step=0.34, angle=40))
    for k in range(7):          # dust makes ropes of them, and knots
        a, b = ends_a[rng.integers(5)], ends_b[rng.integers(5)]
        p = hang(a, b, 0.06).at(rng.uniform(0.25, 0.75))
        parts.append(tube(hang(p, p + [rng.uniform(-0.02, 0.02), -rng.uniform(0.08, 0.2), rng.uniform(-0.02, 0.02)], 0.0), 0.0022, sides=3, step=0.2))
    fly = ball(0.011, 5, wobble=0).scale(1, 1.4, 1).move(*(corner + [0.2, -0.3, -0.2]))
    pack.add('ceiling-cobweb', join(join(parts).material('felt', 'grey_warm'), fly.material('felt', 'charcoal')))


def shell(pack: Pack) -> None:
    """The outside of the walls as plain plates, and behind the skins and the tin a lining that looks inside.
    Nobody ever sees the one; it keeps the sun out where the inside is only a skin. Of the other one sees
    what a crack should show, which is nothing, and not the sky. Doors, windows, the gap under the eaves
    and the sheet that a storm bent stay open."""
    from shop.building_plan import BACK_DOOR, DARK_DOOR, DOOR, WINDOWS
    t = THICK
    low, high = -0.05, TOP - 0.03

    def plate_(outline, holes, look, at, aim, axis):
        s = skin(outline, holes, (), ('concrete', 'concrete_dark'), step=9.0, deep=0.0, seed=1)
        return s.aim(aim).move(*at)

    rect_ = lambda a0, a1, b0, b1: np.array([(a0, b0), (a1, b0), (a1, b1), (a0, b1)], float)
    w = {k: rect_(*v) for k, v in WINDOWS.items()}
    parts = [
        plate_(rect_(-FRONT - t, -BACK + t, low, high), [], 'x', (RIGHT + t, 0, 0), 'x', 0),
        plate_(rect_(-RIGHT - t, -LEFT + t, low, high), [np.column_stack([-w[k][:, 0], w[k][:, 1]]) for k in ('loft_1', 'loft_2', 'office')] + [rect_(-BACK_DOOR[1], -BACK_DOOR[0], 0.0, BACK_DOOR[2])], '-z', (0, 0, BACK - t), '-z', 0),
        plate_(rect_(BACK - t, DARK_BACK, low, high), [], '-x', (LEFT - t, 0, 0), '-x', 0),
        plate_(rect_(-LEFT, -DARK_LEFT + t, low, high), [], '-z', (0, 0, DARK_BACK - t), '-z', 0),
        plate_(rect_(DARK_BACK - t, FRONT + t, low, high), [np.column_stack([-w[k][:, 0], w[k][:, 1]]) for k in ('dark_1', 'dark_2')], '-x', (DARK_LEFT - t, 0, 0), '-x', 0),
        plate_(rect_(DARK_LEFT - t, RIGHT + t, low, high), [rect_(DOOR[0], DOOR[1], low + 0.001, DOOR[2]), rect_(DARK_DOOR[0], DARK_DOOR[1], low + 0.001, DARK_DOOR[2])], 'z', (0, 0, FRONT + t - 0.012), 'z', 0)]
    # The holes of the lining are those that a window leaves outside (building_windows.py).
    o = {k: rect_(a0 + 0.035, a1 - 0.03, b0 + 0.05, b1 - 0.02) for k, (a0, a1, b0, b1) in WINDOWS.items()}
    back = t - 0.012
    lining = [
        plate_(rect_(BACK - t, FRONT + t, low, high), [], '-x', (RIGHT + back, 0, 0), '-x', 0),
        plate_(rect_(LEFT - t, RIGHT + t, low, high), [o[k] for k in ('loft_1', 'loft_2', 'office')] + [rect_(BACK_DOOR[0], BACK_DOOR[1], 0.0, BACK_DOOR[2])], 'z', (0, 0, BACK - back), 'z', 0),
        plate_(rect_(-DARK_BACK, -BACK + t, low, high), [], 'x', (LEFT - back, 0, 0), 'x', 0),
        plate_(rect_(DARK_LEFT - t, LEFT, low, high), [], 'z', (0, 0, DARK_BACK - back), 'z', 0),
        plate_(rect_(-FRONT - t, -DARK_BACK + t, low, high), [o[k] for k in ('dark_1', 'dark_2')], 'x', (DARK_LEFT - back, 0, 0), 'x', 0),
        plate_(rect_(-RIGHT - t, -DARK_LEFT + t, low, high), [rect_(-DOOR[1], -DOOR[0], low + 0.001, DOOR[2]), rect_(-DARK_DOOR[1], -DARK_DOOR[0], low + 0.001, DARK_DOOR[2])], '-z', (0, 0, FRONT + t - 0.024), '-z', 0)]
    roof = [skin(outline, holes, (), ('concrete', 'concrete_dark'), step=9.0, deep=0.0, seed=1).turn(x=180).move(0, TOP + 0.062, 0) for outline, holes in (
        (rect_(LEFT - 0.05, RIGHT + t, BACK - t, FRONT + t), [rect_(S0, S1, SZ0, SZ1), rect_(2.15, RIGHT + 0.2, 0.78, 1.45)]),
        (rect_(DARK_LEFT - t, LEFT - 0.05, DARK_BACK - t, FRONT + t), []))]
    pack.add('shell', join(*parts, *lining, *roof).material('concrete', 'soot'), allow=('floating',))


def build(pack: Pack) -> None:
    beams(pack)
    timber(pack)
    tin(pack)
    skylight(pack)
    pack.add('ceiling-things', join(rail(), odds()))
    hoist(pack)
    cobweb(pack)
    shell(pack)
