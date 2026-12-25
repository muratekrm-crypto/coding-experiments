"""The two shutters. One goes up every morning; the other was painted as far as the first letter."""
import numpy as np

from lib import *
from lib.lean import bar, brick, cut_out, face, ink, peg, showing, wire
from lib.lettering import outlines

from shop.building_hand import drawn, write
from shop.building_parts import chain, nut, screw
from shop.building_plan import DARK_DOOR, DOOR, FRONT
from shop.building_roll import COUNT, DRUM, FOOT, GUIDE, OPEN, PLANE, SLAT, WOUND, slat
from shop.building_skin import blot

X0, X1 = DOOR[0], DOOR[1]
MIDDLE, WIDE = (X0 + X1) / 2, X1 - X0 + 0.09
# How far a slat bulges into the room, at shares of its height.
BULGE = np.array([(0, 0.0), (0.5, 0.018), (1, 0.0)])
BLANK, REDONE = 9, 17                   # one slat is new and bare, one was painted again by somebody else


def out_of(k) -> np.ndarray:
    return np.interp(k, BULGE[:, 0], BULGE[:, 1])


def _slat(long: float, seed: int, segments=2) -> Shape:
    """Lying in its own frame: x along, y up from the lower hinge, -z into the room."""
    rng = chance('slat', seed=seed)
    x = np.linspace(-long / 2, long / 2, segments + 1)
    shift = rng.normal(0, 0.005)
    ring_ = [(k * SLAT * 1.08 - 0.005, -b) for k, b in BULGE] + [(SLAT * 1.03, 0.003), (SLAT * 0.5, -0.0125), (-0.005, 0.003)]
    g = np.stack([np.stack([np.full(len(ring_), q + shift), [p[0] for p in ring_], [p[1] + rng.normal(0, 0.0012) for p in ring_]], 1) for q in x])
    s = Shape.grid(g, False, True)
    if (s.face_vectors() * (s.face_centres() - [0, SLAT / 2, -0.006])).sum() < 0:
        s._turn_inside_out()
    return s.smooth(50)


def _pose(shape: Shape, i: int) -> Shape:
    """From a slat's own frame to where it is when the shutter is shut."""
    low, up, into = slat(i, 0.0)
    return shape.transform(np.stack([[1, 0, 0], [0, *up], [0, -into[0], -into[1]]], 1), (MIDDLE, *low))


def _painted() -> list[tuple[Shape, tuple, float]]:
    """What the sign painter did, flat in x and y, with its colour and how far it lies on what is below."""
    def word(text_, wide, high, y, fine=0.7):
        w = ink(text_, high, 'slab', fine=fine)
        w.scale(wide / w.size[0], 1, high / w.size[2])
        return w.aim('-z').move(0, y, 0)

    out = []
    for text_, wide, high, y in (('GOOD', 2.86, 0.66, 2.37), ('AS NEW', 3.02, 0.52, 1.66)):
        out.append((word(text_, wide, high, y - 0.03, 1.3).move(-0.034, 0, 0), ('paint', 'tomato', -0.3), 0.0007))
        out.append((word(text_, wide, high, y), ('paint', 'cream', -0.2), 0.0014))
    a = np.linspace(-1, 1, 14)
    swing = np.column_stack([a * 1.35, 1.2 + 0.055 * np.sin(a * 3.0) - 0.03 * a ** 2])
    w = 0.03 * (1 - np.abs(a) ** 2.4) + 0.003
    flourish = face(np.concatenate([swing - np.column_stack([0 * w, w]), (swing + np.column_stack([0 * w, w]))[::-1]])).aim('-z')
    out.append((flourish, ('paint', 'mustard', -0.3), 0.0014))
    out.append((write('Ressam Nuri', 0.062, 0.007, 2).aim('-z').move(-1.2, 1.03, 0), ('paint', 'cream', -0.3), 0.0014))
    return out


def _lost() -> Shape:
    """What the letters have lost: a line here and there where one slat rubs along the other, and a flake
    off a corner or the end of a serif. Nothing that makes a letter what it is: the name has to be read at
    a glance, by somebody who has never seen it."""
    rng = chance('lost', 5)
    parts = [face(blot(at, w, h, i, 0.16, lean, 7)) for i, (at, w, h, lean) in enumerate((
        ((-1.37, 2.63), 0.1, 0.06, 40), ((1.37, 2.63), 0.09, 0.07, -40), ((0.71, 2.05), 0.08, 0.05, 10), ((-1.5, 1.41), 0.1, 0.05, 20), ((-0.96, 1.42), 0.07, 0.05, 0),
        ((-0.36, 1.915), 0.09, 0.045, -15), ((0.25, 1.41), 0.08, 0.05, 25), ((1.51, 1.91), 0.1, 0.06, -20), ((0.02, 2.71), 0.09, 0.04, 5)))]
    for i in range(COUNT):
        for _ in range(2 if 1.4 < FOOT + (i + 0.5) * SLAT < 2.7 else 0):
            long, x, y = rng.uniform(0.18, 0.75), rng.uniform(-1.4, 1.4), FOOT + (i + rng.choice([0.44, 0.57])) * SLAT + rng.normal(0, 0.003)
            parts.append(face(np.array([(x - long / 2, y), (x, y - 0.0025), (x + long / 2, y + 0.001), (x + long * 0.1, y + 0.002)])))
    return join(parts).aim('-z')


def _on_slats(shape: Shape, over: float, skip=(), shift=None) -> dict[int, Shape]:
    """Cuts a flat drawing at the edges of the slats and bends each piece over its own."""
    cuts = [FOOT + (i + k) * SLAT for i in range(COUNT) for k in (0.0, 0.5)]
    shape = shape.copy().slice('y', [y for y in cuts if shape.low[1] + 0.002 < y < shape.high[1] - 0.002])
    number = np.floor((shape.face_centres()[:, 1] - FOOT) / SLAT).astype(int)
    out = {}
    for i in np.unique(number):
        if i in skip:
            continue
        keep = number == i
        used, corners = np.unique(shape.corners[np.repeat(keep, shape.counts)], return_inverse=True)
        part = Shape(shape.v[used], shape.counts[keep], corners.reshape(-1))
        part.v[:, 1] -= FOOT + i * SLAT
        if shift and i in shift:
            part.v[:, 0] += shift[i]
        part.v[:, 2] = -out_of(np.clip(part.v[:, 1] / SLAT, 0, 1)) - over
        out[int(i)] = showing(part, (0, 0, -1)).smooth(60)
    return out


def curtain(pack: Pack) -> None:
    bones = Skeleton('shutter', up=(0, 0, -1))
    for i in range(COUNT):
        low, up, into = slat(i, 0.0)
        bones.bone(f'slat_{i:02}', (MIDDLE, *low), (MIDDLE, *(low + up * SLAT)), up=(0, *into))
    rng = chance('curtain', 3)
    pieces: dict[int, list[Shape]] = {}
    for i in range(COUNT):
        look = ('sheet', 'zinc', 0.1) if i == BLANK else ('paint', 'blue', -0.1) if i == REDONE else ('paint', 'sanayi_blue', float(rng.uniform(-0.35, -0.05)))
        s = _slat(WIDE, i).project(grain='x', seed=i).material(*look).wear(bare=1.8)
        if i < 5:
            s.paint('dirt', 0.6 - i * 0.1)
        pieces[i] = [s]
    for shape, look, over in _painted():
        for i, p in _on_slats(shape, over, (BLANK, REDONE)).items():
            pieces[i].append(p.project(seed=1).material(*look))
        # Whoever painted that one slat again had no cream, a steadier hand and less of an eye.
        if look[1] in ('cream', 'tomato'):
            for i, p in _on_slats(shape, over, tuple(k for k in range(COUNT) if k != REDONE), {REDONE: 0.021}).items():
                pieces[i].append(p.project(seed=1).material('paint', 'yellow' if look[1] == 'cream' else 'oil_black', -0.1))
    for i, p in _on_slats(_lost(), 0.0021, (BLANK, REDONE)).items():
        pieces[i].append(p.project(seed=1).material('paint', 'sanayi_blue', -0.4))

    rail = join(brick(WIDE, 0.062, 0.034, 0.005, (6, 0, 0), wobble=0.002).move(0, -0.034, 0).material('paint', 'sanayi_blue', -0.2).wear(bare=2.4),
                brick(WIDE - 0.06, 0.012, 0.022, 0.003, (6, 0, 0), wobble=0).move(0, -0.044, 0).material('rubber', 'rubber'))
    grips = [wire([(x - 0.075, 0.0, -0.016), (x - 0.075, 0.0, -0.062), (x + 0.075, 0.0, -0.062), (x + 0.075, 0.0, -0.016)], 0.0085, 6).material('steel', 'steel') for x in (-1.0, 0.86)]
    rope_ = join(wire([(0.86, 0.0, -0.07), (0.865, 0.12, -0.066), (0.875, 0.26, -0.058), (0.90, 0.3, -0.045)], 0.007, 5, 'soft'), ball(0.017, 7, wobble=0).move(0.862, 0.02, -0.072)).material('rope', 'wool_cream')
    pieces[0] += [rail, *grips, rope_]
    done = []
    for i, parts in pieces.items():
        s = _pose(join(parts), i)
        if i < 7:       # somebody's bumper, once
            s.warp(lambda p: p + np.outer(np.exp(-((p[:, 0] + 0.95) ** 2 + ((p[:, 1] - 0.55) / 0.8) ** 2) / 0.09), [0, 0, 0.012]))
        done.append(bones.fix(s, f'slat_{i:02}'))
    door = pack.door('shutter', (MIDDLE, DRUM[0], DRUM[1]), 'x', OPEN, unit='m', slat=SLAT, count=COUNT, foot=FOOT, guide=GUIDE, plane=PLANE,
                     drum=list(DRUM), wound=WOUND)
    pack.add('shutter-curtain', join(done), skin=bones, parent=door)


def drum(pack: Pack) -> None:
    """A pipe and four springs in open cages. The curtain winds itself over them."""
    y, z, r = DRUM
    parts = [bar((MIDDLE - WIDE / 2 - 0.16, y, z), (MIDDLE + WIDE / 2 + 0.2, y, z), 0.026, 10).material('steel', 'iron')]
    for k, x in enumerate((-1.62, -0.6, 0.42)):
        for d in (-0.13, 0.13):
            parts.append(lathe([(0.026, 0), (r - 0.012, 0), (r - 0.012, 0.006), (0.026, 0.006)], sides=12, wobble=0).turn(z=-90).move(x + d, y, z).material('sheet', 'zinc').paint('dirt', 0.4))
        turns = 3.0 if k == 2 else 4.2      # one is broken and held by wire
        coil = helix(0.066, 0.21 if k != 2 else 0.15, turns)
        parts.append(tube(coil, 0.0062, sides=3, step=1, angle=62).turn(z=-90).move(x - 0.105, y, z).material('steel', 'iron').paint('dirt', 0.5))
    parts.append(tube(spline([(0.35, y + 0.05, z - 0.04), (0.31, y - 0.02, z - 0.085), (0.36, y - 0.075, z - 0.02), (0.33, y - 0.03, z + 0.06)]), 0.0022, sides=3, step=1, angle=50).material('steel', 'copper'))
    pack.add('shutter-drum', join(parts), pivot=(MIDDLE, y, z), parent='door:shutter', touch=0.7)


def _channel(x: float, s: int, high: float, z: float, dent=None) -> Shape:
    outline = np.array([(-0.035, 0.032), (-0.035, -0.012), (0.042, -0.012), (0.042, 0.032), (0.035, 0.032), (0.035, -0.004), (-0.028, -0.004), (-0.028, 0.032)])
    g = np.column_stack([-outline[:, 0], outline[:, 1] * s])
    rail = sweep(g, Curve(np.array([(x, 0.0, z), (x, high, z)])), up='x', step=0.5, caps=False)
    if dent:
        rail.warp(lambda p: p + np.outer(np.exp(-((p[:, 1] - dent) / 0.16) ** 2) * 0.02, [s * 0.4, 0, 0.6]))
    return rail


def _guides(x0: float, x1: float, high: float, z: float, look, dent=None) -> Shape:
    parts = []
    for x, s in ((x0 - 0.03, 1), (x1 + 0.03, -1)):
        parts.append(_channel(x, s, high, z, dent if s < 0 else None).material(*look))
        for y in (0.35, high * 0.5, high - 0.35):
            parts.append(brick(0.07, 0.045, 0.045, 0.003).move(x - s * 0.045, y, z + 0.05).material(*look))
            parts.append(screw(0.013).aim('-z').move(x - s * 0.06, y + 0.022, z + 0.0265))
    return join(parts).paint('dirt', between('y', 0, 0.4, 0.5) * 0.7)


def fittings(pack: Pack) -> None:
    y, z, r = DRUM
    parts = [_guides(X0, X1, GUIDE + 0.03, PLANE, ('sheet', 'zinc'), 0.62)]
    for x, s in ((X0 - 0.085, -1), (X1 + 0.085, 1)):
        p = cut_out(rounded([(-0.2, -0.19), (0.2, -0.11), (0.23, 0.12), (-0.2, 0.22)], 0.03, 1), 0.01, 0.002).aim('x').move(x - 0.005, y, z + 0.02)
        foot = brick(0.09, 0.44, 0.012, 0.002).move(x + s * 0.045, y - 0.21, FRONT - 0.012)
        parts.append(join(p, foot).project().material('rust', 'iron'))
        parts += [nut(0.026, 'iron').aim('-z').move(x + s * 0.05, y + d, FRONT - 0.018) for d in (-0.16, 0.16)]
    # Half of the cover. The other half lies on the roof, where it was needed more.
    a = np.radians(np.linspace(-64, 206, 11))
    big = r + 0.115
    xs = np.array([X0 - 0.07, -1.3, -0.75, -0.24])
    ring_ = np.stack([np.sin(a) * big * 0.98 + y, np.cos(a) * -big * 0.92 + z], 1)[::-1]
    rng = chance('cover')
    g = np.stack([np.stack([np.full(len(a), x) + (rng.normal(0, 0.03, len(a)) if x > -0.3 else 0), ring_[:, 0], ring_[:, 1]], 1) for x in xs])
    g[-1, :3] += [0.05, -0.03, 0]
    cover = Shape.grid(g)
    if (cover.face_vectors() * (cover.face_centres() * [0, 1, 1] - [0, y, z])).sum() < 0:
        cover._turn_inside_out()
    inside_ = cover.copy()
    inside_._turn_inside_out()
    inside_.v = (inside_.v - [0, y, z]) * [1, 0.985, 0.985] + [0, y, z]
    parts.append(join(cover.material('paint', 'sanayi_blue', -0.2).wear(bare=1.6).paint('bare', patchy(0.2, 0.35, 4) * 0.7), inside_.material('sheet', 'zinc')).smooth(40).project(grain='x'))
    wheel = cut_out(star(0.14, 0.122, 13), 0.026, 0.0).turn(z=90).move(X1 + 0.2, y, z)
    parts.append(wheel.material('cast', 'iron').wear(bare=1.6))
    # Where the chain is hooked in when the shutter is up, and a bent nail for the days when that isn't enough.
    parts.append(join(brick(0.045, 0.13, 0.008, 0.002).move(X1 + 0.2, 1.27, FRONT - 0.018), wire([(X1 + 0.2, 1.3, FRONT - 0.02), (X1 + 0.2, 1.3, FRONT - 0.06), (X1 + 0.2, 1.335, FRONT - 0.066)], 0.006, 5)).material('steel', 'iron'))
    pack.add('shutter-frame', join(parts))

    x = X1 + 0.187
    line = np.concatenate([[(x, y + 0.136 * np.sin(q), z - 0.136 * np.cos(q)) for q in np.linspace(np.pi, 0, 8)],
                           [(x + 0.004, 2.2, z - 0.128), (x, 1.12, z - 0.1), (x, 0.99, z - 0.07), (x, 0.95, z), (x, 0.99, z + 0.07), (x, 1.12, z + 0.1), (x + 0.003, 2.2, z + 0.128)]])
    pack.add('shutter-chain', chain(Curve(line, True), 0.15, 0.0095, fine=lambda p: p[1] < 3.2).paint('bare', between('y', 0.9, 1.8, 0.4) * 0.8), parent='door:shutter')


def dark(pack: Pack) -> None:
    """The neighbour's. Chalk lines for two words, the first of them drawn, its first letter painted."""
    x0, x1, high = DARK_DOOR
    mid, wide, n = (x0 + x1) / 2, x1 - x0 + 0.08, 24
    rng = chance('dark')
    pitch = (high + 0.12) / n
    parts = []

    def bend(p):        # a lorry leaned on it from outside
        d = np.exp(-((p[:, 0] - 0.55) / 0.5) ** 2 - ((p[:, 1] - 0.85) / 0.42) ** 2)
        return p + np.outer(d, [0, 0, -0.055])

    k = np.linspace(-0.07, 1.07, 4)         # each hooks into the next, or the sky shows between them
    xs = np.linspace(-wide / 2, wide / 2, 6)
    for i in range(n):
        droop = rng.normal(0, 0.004)
        g = np.stack([np.stack([np.full(4, x), 0.03 + (i + k) * pitch + droop * x, -0.015 * np.sin(np.pi * np.clip(k, 0.04, 0.96)) ** 0.8 + 0.004 * np.clip(k, 0, 1) ** 4 + rng.normal(0, 0.0012, 4)], 1) for x in xs])
        s = showing(Shape.grid(g), (0, 0, -1)).smooth(60)
        s.material('rust', 'rust').material('rust', 'rust_light', where=lambda p, n_: noise(p * [1, 2, 1], 0.5, 3, 2) > 0.22)
        s.material('paint', 'green_dark', -0.4, where=lambda p, n_: noise(p * [1, 1.6, 1], 0.62, 9, 2) + (p[:, 1] - 1.3) * 0.22 > 0.12)
        parts.append(s)
    body = join(parts).project(grain='x')

    def onto(shape, over):
        z = lambda y: -0.015 * np.sin(np.pi * np.clip(((y - 0.03) / pitch) % 1, 0.04, 0.96)) ** 0.8
        shape.v = np.column_stack([shape.v[:, 0], shape.v[:, 1], z(shape.v[:, 1]) - over])
        return shape

    size, base = 0.62, 1.42
    letters = outlines('GOOD', size, 'slab', fine=0.8)
    every = np.concatenate([q for group in letters for q in group])
    k_, off = 2.3 / np.ptp(every[:, 0]), (every[:, 0].min() + every[:, 0].max()) / 2
    chalk = []
    for j, group in enumerate(letters):
        for q in group:
            q = np.column_stack([(q[:, 0] - off) * k_, q[:, 1]])
            chalk.append(drawn(np.concatenate([q, q[:1]]) + rng.normal(0, 0.004, (len(q) + 1, 2)), 0.0085, 60 + j, soft=False, step=0.034))
    for y in (base - size / 2 - 0.02, base + size / 2 + 0.02, base - size / 2 - 0.6):
        chalk.append(drawn(np.array([(-1.24, y - base), (0.0, y - base + 0.004), (1.24, y - base - 0.003)]), 0.006, int(y * 100), step=0.16))
    chalk += [drawn(np.array([(x, -size / 2 - 0.13), (x + 0.004, -size / 2 - 0.52)]), 0.006, 90 + i, step=0.035) for i, x in enumerate((-1.05, -0.62, -0.2, 0.22, 0.65, 1.05))]
    chalk = onto(join(chalk).aim('-z').move(0, base, 0), 0.0022).material('plaster', 'chalk', -0.5)
    first = [q for q in letters if q[0][:, 0].min() < every[:, 0].min() + 0.02][0]
    from lib.solids import fill
    flat, tris = fill([np.column_stack([(q[:, 0] - off) * k_, q[:, 1]]) for q in first])
    g = Shape.from_faces(np.column_stack([flat[:, 0], 0 * flat[:, 0], -flat[:, 1]]), tris).aim('-z').move(0, base, 0)
    cuts = [0.03 + (i + f) * pitch for i in range(n) for f in (0.02, 0.5)]
    g.slice('y', [y for y in cuts if g.low[1] + 0.004 < y < g.high[1] - 0.004])
    g = showing(onto(g, 0.0016), (0, 0, -1)).smooth(60).material('paint', 'cream', -0.2)
    runs = [face(np.array([(x - 0.006, 0), (x + 0.006, 0), (x + 0.004, -l), (x - 0.004, -l)])).aim('-z') for x, l in ((-0.93, 0.09), (-0.8, 0.05))]     # it ran, too
    runs = onto(join(runs).move(0, base - size / 2 + 0.02, 0).slice('y', []), 0.0018).material('paint', 'cream', -0.2)
    foot = brick(wide, 0.05, 0.03, 0.004, (6, 0, 0)).material('rust', 'iron')
    leafs = _swept(wide)
    lock = join(brick(0.055, 0.045, 0.022, 0.005).move(0, 0, 0).material('brass', 'brass').paint('dirt', 0.7),
                wire([(-0.018, 0.04, 0), (-0.018, 0.075, 0), (0.018, 0.075, 0), (0.018, 0.04, 0)], 0.0045, 5).material('steel', 'iron'),
                peg((-0.09, 0.062, 0.012), (0.09, 0.062, 0.012), 0.008, 6).material('rust', 'iron')).move(0.05, 0.05, -0.034)
    whole = join(body, g.project(seed=1), chalk, runs.project(seed=1), foot).warp(bend)
    door = pack.door('dark', (mid, high, PLANE), 'x', 0.0, unit='m')
    pack.add('dark_shutter', join(whole, lock).move(mid, 0, PLANE), parent=door, solid=True)

    y, z = high + 0.34, PLANE - 0.16
    a = np.radians(np.linspace(-70, 210, 8))
    gx = np.linspace(x0 - 0.12, x1 + 0.12, 7)
    cover = Shape.grid(np.stack([np.stack([np.full(8, x), y + np.sin(a) * 0.19 + 0.012 * np.sin(x * 3), z - np.cos(a) * 0.17], 1) for x in gx]))
    if (cover.face_vectors() * (cover.face_centres() * [0, 1, 1] - [0, y, z])).sum() < 0:
        cover._turn_inside_out()
    ends = [showing(Shape.from_faces(np.stack([np.full(8, x), y + np.sin(a) * 0.19 + 0.012 * np.sin(x * 3), z - np.cos(a) * 0.17], 1), [np.arange(8)]), (s, 0, 0)) for x, s in ((x0 - 0.12, -1), (x1 + 0.12, 1))]
    cover = join(cover, *ends).smooth(40).project(grain='x').material('rust', 'rust').material('paint', 'green_dark', -0.4, where=lambda p, n_: noise(p, 0.45, 5, 2) > 0.1)
    pack.add('dark_frame', join(cover, _guides(x0, x1, high + 0.1, PLANE, ('rust', 'iron')), leafs.move(mid, 0, PLANE)))


def _swept(wide: float) -> Shape:
    """What the wind pushed under it in all these years: sand, and the leaves of the tree next door."""
    rng = chance('swept')
    n = 14
    x = np.linspace(-wide / 2, wide / 2, n)
    deep = 0.09 + 0.05 * np.sin(x * 3.1) + rng.uniform(-0.02, 0.03, n)
    tall = 0.028 + 0.016 * np.sin(x * 2.3 + 1) + rng.uniform(0, 0.01, n)
    g = np.stack([np.column_stack([x, np.full(n, 0.0), np.full(n, 0.03)]), np.column_stack([x, tall, np.full(n, -0.02)]), np.column_stack([x, tall * 0.6, -deep * 0.6]), np.column_stack([x, np.full(n, -0.004), -deep - 0.03])])
    sand = showing(Shape.grid(g), (0, 1, 0)).smooth(120).material('plaster', 'beige', -0.5)
    leaves = []
    for _ in range(16):
        r = rng.uniform(0.024, 0.042)
        leaf = Shape.from_faces([(0, 0.006, r), (r * 0.6, 0, 0), (0, 0.012, -r * 1.2), (-r * 0.6, 0.004, 0)], [[0, 1, 2], [0, 2, 3]])
        leaves.append(showing(leaf, (0, 1, 0)).turn(y=rng.uniform(0, 360), x=rng.uniform(-25, 25)).move(rng.uniform(-wide / 2, wide / 2), rng.uniform(0.02, 0.045), -rng.uniform(0.02, 0.2)))
    return join(sand, join(leaves).material('paper', 'brown')).project()


def build(pack: Pack) -> None:
    curtain(pack)
    drum(pack)
    fittings(pack)
    dark(pack)
