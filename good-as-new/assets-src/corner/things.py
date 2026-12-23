"""Everything that stands, hangs, leans or lies in the corner of the shop.

Each function makes one thing round the origin: standing on y = 0 with its front towards +Z, or, if
it hangs on a wall, lying on y = 0 with its top towards -Z, so that a wall can be drawn like a page.
The room holds more than a hundred of them, so they are cut from fewer faces than the parts of a car.
"""
import numpy as np

from lib import *
from lib.curves import area
from lib.lettering import outlines
from lib.ops import tree
from lib.shape import vec as vec_
from lib.solids import _lift, fill, inset, skin_along, tidy


def showing(shape: Shape, way) -> Shape:
    """Thin sheets have one side; this turns it towards `way`."""
    if (shape.face_vectors().sum(0) * way).sum() < 0:
        shape._turn_inside_out()
    return shape


# --- cheap ways of making ---------------------------------------------------------------------------------


def block(x: float, y: float, z: float, r=None, cuts=(0, 0, 0), wobble=None, seed=None, open_=()) -> Shape:
    """A box whose edges are taken off once: 44 triangles, where the library's soft box needs 150.
    `cuts` adds rows of points along an axis, so that a long one isn't straight. `open_` leaves out
    sides nobody will see, such as '-y'."""
    size = np.array([x, y, z], float)
    r = min(0.008, size.min() * 0.16) if r is None else min(r, size.min() * 0.45)
    lines = [np.linspace(-s / 2 + r, s / 2 - r, c + 2) for s, c in zip(size, cuts)]
    parts = []

    def add(p, out):
        g = Shape.grid(p)
        parts.append(showing(g, out))

    for a in range(3):
        b, c = (a + 1) % 3, (a + 2) % 3
        for s in (-1, 1):
            if ('-' if s < 0 else '') + 'xyz'[a] in open_:
                continue
            q = np.empty((len(lines[b]), len(lines[c]), 3))
            q[..., a], q[..., b], q[..., c] = s * size[a] / 2, lines[b][:, None], lines[c][None, :]
            out = np.zeros(3)
            out[a] = s
            add(q, out)
        for sb in (-1, 1):
            for sc in (-1, 1):
                q = np.empty((len(lines[a]), 2, 3))
                q[..., a] = lines[a][:, None]
                q[:, 0, b], q[:, 0, c] = sb * size[b] / 2, sc * (size[c] / 2 - r)
                q[:, 1, b], q[:, 1, c] = sb * (size[b] / 2 - r), sc * size[c] / 2
                out = np.zeros(3)
                out[b], out[c] = sb, sc
                add(q, out)
    h = size / 2
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1):
                s = np.array([sx, sy, sz])
                q = np.stack([s * (h - r * (1 - np.eye(3)[k])) for k in range(3)])
                parts.append(Shape.from_faces(q, [[0, 1, 2] if sx * sy * sz > 0 else [0, 2, 1]]))
    shape = tidy(join(parts), 1e-6).move(0, y / 2, 0).project(seed=seed)
    if wobble == 0:
        return shape
    return shape.wobble(wobble, seed=seed)


def cut_out(outline, thick: float, r=None, holes=(), back=True, seed=None) -> Shape:
    """A flat piece with its rims taken off once, lying on y = 0."""
    outer = np.asarray(outline, float)
    outer = outer if area(outer) > 0 else outer[::-1]
    contours = [outer] + [h if area(h) < 0 else h[::-1] for h in (np.asarray(q, float) for q in holes)]
    r = min(thick * 0.35, 0.003) if r is None else r
    rims = [(0, 0.0), (0, thick - r), (r, thick)] if r > 0 else [(0, 0.0), (0, thick)]
    parts = [Shape.grid(np.stack([_lift(inset(c, d), y) for d, y in rims], 1), True, False) for c in contours]
    top = [inset(c, rims[-1][0]) for c in contours]
    flat, tris = _filled(top)
    parts.append(Shape.from_faces(_lift(flat, thick), tris))
    if back:
        flat, tris = _filled(contours)
        parts.append(Shape.from_faces(_lift(flat, 0.0), [t[::-1] for t in tris]))
    return tidy(join(parts)).project(seed=seed)


def _filled(contours):
    return fill(contours) if len(contours) > 1 or len(contours[0]) > 4 else (contours[0], [np.arange(len(contours[0]))])


def face(outline, y=0.0) -> Shape:
    """Only the upper side of something as thin as paint or paper."""
    q = np.asarray(outline, float)
    q = q if area(q) > 0 else q[::-1]
    flat, tris = _filled([q])
    return Shape.from_faces(_lift(flat, y), tris).project(seed=1)


def ink(words: str, size: float, font='plate', fine=0.4, y=0.0, **options) -> Shape:
    """Printed or painted letters without a rim: a third of the triangles of `text`."""
    parts = []
    for contours in outlines(words, size, font, fine=fine, **options):
        flat, tris = fill(contours)
        parts.append(Shape.from_faces(_lift(flat, y), tris))
    return join(parts).project(seed=1).wear(bare=0)


def stroke(points, wide: float, ends=0.35) -> np.ndarray:
    """The outline of a line drawn by hand: chalk, a brush, a pencil."""
    line = spline([(p[0], 0, -p[1]) for p in points])
    t = np.linspace(0, 1, max(3, min(14, int(line.length / wide / 2.5))))
    q, d = line.at(t)[:, [0, 2]] * [1, -1], line.tangent(t)[:, [0, 2]] * [1, -1]
    w = wide / 2 * np.interp(t, [0, 0.08, 0.9, 1], [ends, 1, 0.9, ends])
    w = w * (1 + 0.25 * noise(np.column_stack([q, 0 * t]), wide * 4))
    side = np.stack([-d[:, 1], d[:, 0]], 1) * w[:, None]
    return np.concatenate([q - side, (q + side)[::-1]])


def jagged(at, w: float, h: float, seed: int, rough=0.13, points=17) -> np.ndarray:
    """The outline of something that broke off or ran out."""
    rng = chance('jagged', w, h, seed=seed)
    a = (np.arange(points) + rng.uniform(-0.3, 0.3, points)) / points * 2 * np.pi
    k = 1 + rng.normal(0, rough, points)
    return np.stack([np.cos(a) * w / 2 * k, np.sin(a) * h / 2 * k], 1) + np.asarray(at, float)


def turned_(profile, sides=14, r=0.0, **options) -> Shape:
    """A lathe with as few faces as the eye forgives."""
    return lathe(profile, r, sides, steps=1, **{'wobble': 0, **options})


def wire(points, r: float, sides=5, bend=None, angle=32.0, wobble=0.0) -> Shape:
    """Bent wire, rod or cable. Straight runs with bends, or a soft line if `bend` is 'soft'."""
    line = points if isinstance(points, Curve) else spline(points) if bend == 'soft' else path(points, r * 1.6 if bend is None else bend)
    if wobble:
        line.wobble(wobble)
    return tube(line, r, sides=sides, step=line.length, angle=angle)


def cord(points, r=0.006, colour='black', sides=5) -> Shape:
    return wire(points, r, sides, 'soft', 24, wobble=0.004).material('rubber', colour)


def screw(r: float) -> Shape:
    """A slotted head, a third too big."""
    head = turned_([(r, 0), (r * 0.95, r * 0.4), (r * 0.4, r * 0.62), (0, r * 0.64)], 7)
    slot = face(rect(r * 1.6, r * 0.28, 0.0), r * 0.655)
    return join(head.material('steel', 'steel'), slot.material('steel', 'soot')).turn(y=37)


def v_belt(line: Curve, wide: float, thick: float, round_, angle=30.0) -> Shape:
    """A closed belt, wider on its back. `round_` is the axis the loop goes round."""
    p, a = line.at(np.linspace(0, 1, 40, endpoint=False)), vec_(round_)
    turn = (np.cross(p - p.mean(0), np.roll(p, -1, 0) - p.mean(0)).sum(0) @ a)
    k = 1 if turn > 0 else -1
    q = np.array([(-thick / 2, -wide * 0.3), (thick / 2, -wide / 2), (thick / 2, wide / 2), (-thick / 2, wide * 0.3)]) * [k, 1]
    return sweep(q, line, up=round_, step=9, angle=angle).smooth(40).material('rubber', 'belt')


def hex_head(r: float) -> Shape:
    return turned_([(r, 0), (r, r * 0.55), (r * 0.8, r * 0.72), (0, r * 0.72)], 6).smooth(30).material('steel', 'zinc')


def ball_of_points(r: float, sides=8) -> Shape:
    return ball(r, sides, wobble=0)


def links(line: Curve, long: float, r: float, seed=1) -> Shape:
    """A chain of few, thick links."""
    rng = chance('links', long, seed=seed)
    pitch = long - 3.1 * r
    count = int(round(line.length / pitch))
    w, h = long * 0.3 - r / 2, long * 0.5 - r
    q = np.array([(w, -h * 0.6), (w, h * 0.6), (0, h), (-w, h * 0.6), (-w, -h * 0.6), (0, -h)])
    one = tube(Curve(np.column_stack([q[:, 0], q[:, 1], 0 * q[:, 0]]), True), r, sides=3, step=9, angle=75)
    parts = [line.place(one.copy(), (i + 0.5) / count, 90 * (i % 2) + rng.uniform(-14, 14)) for i in range(count)]
    return join(parts).material('steel', 'zinc').smooth(75)


def limb(points, sizes, sides=8, colour=None) -> Shape:
    """A handle or a sleeve: an oval that swells and narrows along a line."""
    line = spline(points)
    t = np.linspace(0, 1, len(sizes))
    pos, side, above, fwd = line.frames(t)
    a = np.arange(sides) / sides * 2 * np.pi
    sections = np.stack([np.stack([np.cos(a) * s[0], np.sin(a) * s[1]], 1) for s in ((q, q) if np.isscalar(q) else q for q in sizes)])
    shape = skin_along(sections, pos, side, above, fwd, False, edge=min(min(np.atleast_1d(s)) for s in sizes) * 0.4)
    return shape.material(*colour) if colour else shape


class Thing:
    """A thing of several parts: what is see-through or can be taken off has to be a node of its own."""

    def __init__(self, shape: Shape, **parts):
        self.shape, self.parts = shape, parts     # name: shape, or (shape, options)

    def turn(self, **by) -> 'Thing':
        self.shape.turn(**by)
        for part in self.parts.values():
            (part[0] if isinstance(part, tuple) else part).turn(**by)
        return self


def put(pack: Pack, name: str, thing, parent, at=(0, 0, 0), turn=(0, 0, 0), **options):
    """Adds a thing and what hangs on it."""
    if isinstance(thing, Shape):
        return pack.add(name, thing, at=at, turn=turn, parent=parent, **options)
    node = pack.add(name, thing.shape, at=at, turn=turn, parent=parent, **options)
    for part, shape in thing.parts.items():
        shape, more = shape if isinstance(shape, tuple) else (shape, {})
        node.add(f'{name}-{part}', shape, **more)
    return node


# --- the bench ----------------------------------------------------------------------------------------------
# Built with its back to the wall at z = 0 and its front towards +Z, 3 m long, 0.86 m high.

BENCH_LONG, BENCH_DEEP, BENCH_HIGH = 3.0, 0.65, 0.86


def bench_top() -> Shape:
    """Three thick planks. The front one is hollow where the vice has been hammered at, notched by
    saws, and has a burnt ring from a hot pot."""
    parts = []
    for i, (deep, z, colour, more) in enumerate(((0.21, 0.11, 'oak', 0.0), (0.19, 0.315, 'walnut', 0.004), (0.235, 0.53, 'oak', -0.002))):
        p = block(BENCH_LONG + (0, -0.02, 0.03)[i], 0.075, deep, 0.011, (13, 0, 2), wobble=0.006, seed=20 + i, open_=('-y', ) if i < 2 else
                  ())
        p.move((0, 0.004, -0.006)[i], BENCH_HIGH - 0.075 + more, z).material('wood', colour)
        parts.append(p)
    top = join(parts)
    hollow = lambda p: p - np.outer(
        0.012 * np.exp(-((p[:, 0] - 0.55) / 0.34)**2) * np.clip((p[:, 2] - 0.3) / 0.3, 0, 1) * (p[:, 1] > BENCH_HIGH - 0.02), [0, 1, 0])
    top.warp(hollow)
    top.paint('dirt', patchy(0.35, 0.55, 2) * 0.75).paint('wet', patchy(0.3, 0.32, 5) * 0.8)
    top.paint('bare', near((0.55, BENCH_HIGH, 0.6), 0.55) * 0.9)
    front = BENCH_DEEP - 0.002
    cuts = [
        face([(x, -front - 0.001), (x + 0.007, -front - 0.001), (x + 0.005 + lean, -front + deep), (x + lean, -front + deep)],
             BENCH_HIGH - 0.0005)
        for x, deep, lean in ((-0.9, 0.03, 0.004), (-0.86, 0.018, 0.0), (0.05, 0.045, -0.006), (0.11, 0.02, 0.002), (0.93, 0.035, 0.0))
    ]
    ring_ = cut_out(disc(0.075, 14), 0.0012, 0, [disc(0.062, 14)], back=False).move(-0.52, BENCH_HIGH + 0.0015, 0.2)
    return join(top, join(*cuts, ring_).material('wood', 'black').wear(bare=0))


def bench_frame() -> Shape:
    long, high = BENCH_LONG, BENCH_HIGH - 0.075
    parts = []
    for i, x in enumerate((-1.42, -0.42, 0.5, 1.42)):
        for z in (0.06, 0.57):
            parts.append(block(0.1, high, 0.1, 0.012, (0, 2, 0), seed=i, open_=('-y', 'y')).move(x, 0, z))
        parts.append(block(0.07, 0.09, 0.44, 0.01, seed=i).move(x, 0.16, 0.315))
    parts.append(block(long - 0.1, 0.13, 0.045, 0.01, (6, 0, 0)).move(0, high - 0.13, 0.085))
    parts.append(block(0.96, 0.13, 0.045, 0.01, (2, 0, 0)).move(0.96, high - 0.13, 0.585))
    boards = [
        block(long - 0.06, 0.026, 0.135, 0.006, (3, 0, 0), wobble=0.005, seed=40 + i).move(0.01 * i, 0.25, 0.1 + i * 0.147)
        for i in range(4)
    ]
    # A split leg, held together for thirty years by six turns of wire.
    band = [
        turned_([(0.077, 0), (0.077, 0.006), (0.07, 0.006), (0.07, 0)], 4,
                closed=True).turn(y=45 + k, x=k).move(0.5, 0.42 + 0.011 * i, 0.57) for i, k in enumerate((1, -1.5, 0.5))
    ]
    split = face([(0.478, 0.3), (0.488, 0.42), (0.482, 0.56), (0.474, 0.43)], 0).aim('z').move(0, 0, 0.6205)
    wood = join(*parts, *boards).material('wood', 'walnut')
    return join(wood.paint('dirt',
                           between('y', -1, 0.25, 0.3) * 0.7),
                join(band).material('steel', 'zinc'), split.material('wood', 'black'))


def drawer(wide: float, handle: str, seed: int, colour='green_dark') -> Shape:
    """Its front at z = 0, its box behind. Every handle has been replaced at another time."""
    high, deep = 0.19, 0.42
    front = block(wide, high, 0.026, 0.005, (2, 1, 0), seed=seed).move(0, 0, -0.013).material('wood_painted', colour)
    front.paint('bare',
                near((0, high / 2, 0.01), 0.13) * patchy(0.03, 0.55, seed) * 0.6).paint('dirt',
                                                                                        near((0.05, high * 0.6, 0.01), 0.2) * 0.6)
    sides = [block(0.014, high - 0.05, deep, 0.002, open_=('-y', )).move(s * (wide / 2 - 0.02), 0.012, -deep / 2 - 0.02) for s in (-1, 1)]
    sides += [
        block(wide - 0.05, high - 0.06, 0.014, 0.002, open_=('-y', )).move(0, 0.012, -deep - 0.01),
        face(rect(wide - 0.05, deep, 0), 0.026).move(0, 0, -deep / 2 - 0.02)
    ]
    parts = [front, join(sides).material('wood', 'pine')]
    y = high * 0.52
    if handle == 'cup':
        a = np.linspace(0, np.pi, 7)
        rows = np.stack([
            np.stack([np.cos(a) * 0.056 * k, np.sin(a) * 0.034 * k, np.full(7, d)], 1)
            for k, d in ((1.0, 0.0), (0.92, 0.018), (0.6, 0.032), (0.05, 0.036))
        ])
        shell = Shape.grid(rows)
        showing(shell, (0, 1, 1))
        parts.append(shell.smooth(80).thicken(0.0025).move(0, y - 0.012, 0).material('cast', 'brass'))
        parts += [screw(0.007).aim('z').move(x, y + 0.012, 0.001) for x in (-0.068, 0.068)]
        parts.append(block(0.16, 0.02, 0.003, 0.001).move(0, y + 0.0, 0.0005).material('brass', 'brass'))
    elif handle == 'knob':
        parts.append(
            turned_([(0.012, 0), (0.01, 0.014), (0.022, 0.024), (0.024, 0.034), (0.014, 0.042), (0, 0.043)],
                    10).aim('z').move(0.02, y, -0.001).material('porcelain', 'cream'))
    elif handle == 'loop':
        parts.append(
            wire([(-0.05, y + 0.02, -0.005), (-0.05, y + 0.015, 0.02), (-0.03, y - 0.03, 0.034), (0.03, y - 0.034, 0.034),
                  (0.052, y + 0.012, 0.02), (0.052, y + 0.02, -0.005)], 0.0045, 5, 'soft').material('steel', 'zinc'))
    elif handle == 'strap':
        strap = sweep(rect(0.03, 0.006, 0.0),
                      spline([(-0.07, y, 0.002), (-0.045, y, 0.012), (0, y - 0.004, 0.034), (0.045, y, 0.012), (0.07, y, 0.002)]), up='y',
                      step=0.05, caps=False)
        parts += [strap.material('vinyl', 'brown'), *[screw(0.009).aim('z').move(x, y, 0.004) for x in (-0.066, 0.066)]]
    label = face(rect(0.07, 0.036, 0.0), 0).aim('z').turn(z=(-1.5, 2.5, 0.8, -3)[seed % 4]).move(-wide * 0.3, high * 0.7,
                                                                                                 0.0012).material('paper', 'paper')
    return join(*parts, label)


def vice() -> Thing:
    """The heart of the bench: cast body on a turning foot, jaws towards +Z. Older than the shop."""
    v = lump(0.012, ('cast', 'sanayi_blue'))
    v.add(slab(0.115, 0.05, 0.16, 0.012).move(0, 0.045, -0.055), r=0.016)
    v.add(rod((0, 0.09, -0.13), (0, 0.09, 0.03), 0.048, 0.05), r=0.02)
    v.add(slab(0.17, 0.062, 0.05, 0.01).move(0, 0.118, 0.0), r=0.02)
    v.add(slab(0.075, 0.03, 0.075, 0.006).move(0, 0.135, -0.115), r=0.014)     # the little anvil at the back
    v.cut(slab(0.5, 0.06, 0.028, 0.002).move(0, 0.142, 0.036), r=0.003)
    body = v.shape(620)
    s = lump(0.012, ('cast', 'sanayi_blue'))
    s.add(slab(0.17, 0.066, 0.045, 0.01).move(0, 0.115, 0.095))
    s.add(slab(0.075, 0.085, 0.06, 0.012).move(0, 0.05, 0.115), r=0.02).add(rod((0, 0.09, 0.09), (0, 0.082, 0.15), 0.045, 0.03), r=0.02)
    slide = s.shape(460)
    foot = turned_([(0.0, 0), (0.105, 0), (0.105, 0.016), (0.07, 0.024), (0.062, 0.05), (0, 0.05)],
                   14).move(0, 0, -0.055).material('cast', 'sanayi_blue')
    bolts = [hex_head(0.015).move(np.cos(a) * 0.087, 0.0165, -0.055 + np.sin(a) * 0.087) for a in (0.6, 2.4, 3.9, 5.6)]
    jaws = [block(0.158, 0.034, 0.012, 0.002).move(0, 0.148, z).material('steel', 'steel') for z in (0.031, 0.067)]
    bar = block(0.05, 0.044, 0.17, 0.004).move(0, 0.062, 0.03).material('steel', 'steel')
    neck = turned_([(0.017, 0), (0.017, 0.05), (0.027, 0.055), (0.027, 0.09), (0.019, 0.096), (0, 0.097)],
                   10).aim('z').move(0, 0.084, 0.142).material('steel', 'steel')
    handle = join(tube(Curve(np.array([(-0.1, 0, 0), (0.13, 0, 0)])), 0.0085, sides=7, step=1),
                  ball(0.0145, 8, wobble=0).move(-0.1, -0.0145, 0),
                  ball(0.0145, 8, wobble=0).move(0.13, -0.0145, 0))
    handle.material('steel', 'steel').turn(z=62).move(0, 0.084, 0.213).wear(bare=0.4)
    for part in (body, slide):
        part.paint('bare', (near((0, 0.17, 0.03), 0.1) + near((0, 0.17, -0.115), 0.06)) * patchy(0.03, 0.8, 2)).wear(bare=1.8)
    return Thing(join(foot, body, *bolts, jaws[0]), jaw=join(slide, jaws[1], bar, neck, handle))


# --- the tool board --------------------------------------------------------------------------------------------
# Tools lie on y = 0 with their top towards -Z. Each comes with the outline somebody painted round it.


def spanner(long: float, size: float) -> tuple[Shape, list]:
    """Open at one end, a ring at the other. `size` is half the width of its head."""
    h = long / 2
    jaw = [(-0.42, -0.86), (0.42, -0.86), (0.95, -0.3), (1.0, 0.35), (0.66, 0.98), (0.5, 0.9), (0.5, 0.05), (-0.5, 0.05), (-0.5, 0.9),
           (-0.66, 0.98), (-1.0, 0.35), (-0.95, -0.3)]
    q = np.array(jaw) * size
    c, s_ = np.cos(0.26), np.sin(0.26)
    q = np.stack([q[:, 0] * c - q[:, 1] * s_, q[:, 0] * s_ + q[:, 1] * c], 1) + [0, h - size * 0.9]
    top = cut_out(q, size * 0.42, size * 0.09, back=False)
    shaft = cut_out([(-size * 0.4, -h + size), (size * 0.4, -h + size), (size * 0.34, h - size * 1.6), (-size * 0.34, h - size * 1.6)],
                    size * 0.3, size * 0.1, back=False)
    eye = cut_out(disc(size * 0.84, 12, (0, -h + size * 0.84)), size * 0.5, size * 0.12, [disc(size * 0.5, 6, (0, -h + size * 0.84))],
                  back=False)
    shape = join(top, shaft, eye).material('steel', 'steel').wear(bare=0.6)
    return shape, [
        q,
        np.array([(-size * 0.4, -h + size * 0.5), (size * 0.4, -h + size * 0.5), (size * 0.36, h - size), (-size * 0.36, h - size)]),
        disc(size * 0.84, 12, (0, -h + size * 0.84))
    ]


def _handle(long, wide, colour, material='wood', at=0.0, sides=8) -> Shape:
    """Turned and then held for years: thicker where the palm sits."""
    y = np.linspace(at, at - long, 5)
    return limb([(0, wide * 0.42, -q) for q in y], [(wide * k, wide * k * 0.8) for k in (0.4, 0.5, 0.43, 0.56, 0.46)], sides,
                (material, colour))


def hammer(head=0.115, r=0.0165, long=0.31, club=False) -> tuple[Shape, list]:
    top = long / 2 - r
    parts = [_handle(long - 0.012, 0.036 if not club else 0.042, 'pine', at=long / 2)]
    if club:
        parts.append(block(head, 0.055, 0.075, 0.01, (1, 0, 0)).move(0, -0.005, -top + 0.012).material('wood', 'oak').wear(bare=0.4))
        outline = [np.array([(-head / 2, top - 0.05), (head / 2, top - 0.05), (head / 2, top + 0.026), (-head / 2, top + 0.026)])]
    else:
        k = turned_([(0, 0), (r * 0.9, 0), (r * 1.06, 0.004), (r * 1.06, 0.022), (r * 0.72, 0.032), (r * 0.95, 0.045), (r * 0.95, 0.066),
                     (r * 0.6, 0.078), (r * 0.86, 0.088), (r * 0.8, head - 0.012), (r * 0.4, head - 0.003), (0, head)], 10)
        parts.append(
            k.turn(z=-90).move(-head / 2, r * 0.95,
                               -top).material('steel', 'iron').paint('bare',
                                                                     near((-head / 2, r, -top), 0.03) + near((head / 2, r, -top), 0.03)))
        outline = [np.array([(-head / 2, top - r), (head / 2, top - r * 0.9), (head / 2, top + r * 0.9), (-head / 2, top + r)])]
    w = 0.019 if not club else 0.022
    return join(parts), outline + [np.array([(-w, -long / 2), (w, -long / 2), (w * 0.75, top), (-w * 0.75, top)])]


def pliers(colour='tomato', long=0.2) -> tuple[Shape, list]:
    k = long / 0.2
    half = np.array([(0.004, 0.0), (0.011, 0.012), (0.012, 0.03), (0.0075, 0.062), (0.0005, 0.064), (0.0005, 0.016), (-0.007, 0.006),
                     (-0.013, -0.008), (-0.02, -0.03), (-0.0245, -0.075), (-0.021, -0.13), (-0.0125, -0.13), (-0.0155, -0.075),
                     (-0.0105, -0.034), (-0.002, -0.012)]) * k + [0, 0.035 * k]
    one = cut_out(half, 0.011 * k, 0.002, back=False).material('steel', 'iron')
    grip = lambda s: limb([(s * q[0] * k, 0.006 * k, -(q[1] + 0.035) * k) for q in
                           ((-0.0155, -0.036), (-0.0205, -0.07), (-0.0175, -0.137))], [(0.0075 * k, 0.0085 * k)] * 3, 6, ('vinyl', colour))
    two = one.copy().flip('x').move(0, 0.0004, 0)
    pin = turned_([(0.0085 * k, 0), (0.0075 * k, 0.0025), (0, 0.003)], 8).move(0, 0.011 * k, -0.035 * k).material('steel', 'steel')
    q = half.copy()
    return join(one, two, grip(1), grip(-1), pin), [q, q * [-1, 1]]


def pipe_wrench() -> tuple[Shape, list]:
    body = np.array([(-0.014, -0.15), (0.014, -0.15), (0.012, 0.03), (0.022, 0.05), (0.022, 0.085), (0.012, 0.095), (-0.02, 0.095),
                     (-0.024, 0.085), (-0.012, 0.05), (-0.013, 0.02)])
    hook = np.array([(0.004, 0.03), (0.016, 0.03), (0.017, 0.12), (0.008, 0.142), (-0.022, 0.15), (-0.04, 0.142), (-0.042, 0.13),
                     (-0.036, 0.121), (0.0, 0.117)])
    one = cut_out(body, 0.018, 0.004, back=False).material('paint', 'tomato')
    two = cut_out(hook, 0.024, 0.003, back=False).material('steel', 'iron')
    wheel = cut_out(star(0.0165, 0.0145, 7), 0.016, 0.002).turn(x=90).move(0.0, 0.017, -0.062).material('steel', 'steel')
    teeth = [
        block(0.028, 0.02, 0.004, 0.001).turn(y=4).move(-0.026, 0.002, -0.1 - (0.0, 0.0165)[i]).material('steel', 'steel') for i in range(2)
    ]
    return join(one, two, wheel, *teeth), [body, hook]


def hacksaw() -> tuple[Shape, list]:
    frame = wire([(-0.15, 0.012, 0.055), (-0.15, 0.012, -0.045), (0.135, 0.012, -0.045), (0.135, 0.012, 0.055)], 0.0085, 6,
                 0.03).material('paint', 'mustard')
    blade = block(0.29, 0.003, 0.014, 0.0008).move(-0.008, 0.0105, 0.049).material('steel', 'iron')
    grip = cut_out([(0.118, -0.062), (0.17, -0.09), (0.192, -0.075), (0.178, -0.035), (0.186, 0.012), (0.17, 0.028), (0.148, 0.02),
                    (0.148, -0.025), (0.136, -0.045)], 0.024, 0.006, back=False).material('wood', 'walnut')
    nut_ = turned_([(0.009, 0), (0.007, 0.022), (0, 0.022)], 6).turn(z=90).move(-0.15, 0.012, 0.049).material('steel', 'steel')
    return join(frame, blade, grip, nut_), [
        np.array([(-0.165, -0.06), (0.19, -0.09), (0.2, 0.02), (0.15, 0.035), (0.13, 0.058), (-0.15, 0.058), (-0.165, 0.04)])
    ]


def hand_drill() -> tuple[Shape, list]:
    """Turned by a crank: the electric one came later, and broke sooner."""
    shaft = wire([(0, 0.022, -0.145), (0, 0.022, 0.09)], 0.0065, 6).material('steel', 'iron')
    knob = turned_([(0, 0), (0.012, 0), (0.02, 0.014), (0.021, 0.032), (0.012, 0.044), (0, 0.045)],
                   9).turn(x=-90).move(0, 0.022, -0.115).material('wood', 'walnut')
    chuck = turned_([(0, 0), (0.007, 0), (0.0155, 0.014), (0.0165, 0.045), (0.009, 0.05), (0, 0.05)],
                    9).turn(x=-90).move(0, 0.022, 0.14).material('steel', 'steel')
    bit = turned_([(0, 0), (0.0035, 0.004), (0.0035, 0.06), (0, 0.06)], 5).turn(x=-90).move(0, 0.022, 0.19).material('steel', 'soot')
    wheel = cut_out(star(0.052, 0.046, 20), 0.007, 0).move(0, 0.032, 0.012).material('cast', 'tomato')
    hub = turned_([(0.013, 0), (0.011, 0.012), (0, 0.013)], 7).move(0, 0.038, 0.012).material('steel', 'steel')
    crank = block(0.012, 0.006, 0.085, 0.002).turn(y=-38).move(0.027, 0.046, -0.022).material('steel', 'iron')
    pin = turned_([(0.006, 0), (0.0125, 0.008), (0.0125, 0.03), (0.007, 0.036), (0, 0.036)], 8).move(0.052, 0.049,
                                                                                                     -0.053).material('wood', 'pine')
    side = block(0.014, 0.012, 0.07, 0.003).move(0, 0.016, 0.01).material('cast', 'iron')
    return join(shaft, knob, chuck, bit, wheel, hub, crank, pin, side), [
        np.array([(-0.012, -0.19), (0.012, -0.19), (0.019, -0.09), (0.019, 0.16), (-0.019, 0.16), (-0.019, -0.09)]),
        disc(0.054, 16, (0, -0.012))
    ]


def g_clamp() -> tuple[Shape, list]:
    frame = np.array([(-0.05, 0.075), (0.045, 0.075), (0.06, 0.06), (0.06, -0.055), (0.045, -0.07), (-0.05, -0.07), (-0.05, -0.045),
                      (0.028, -0.045), (0.034, -0.038), (0.034, 0.042), (0.028, 0.05), (-0.022, 0.05), (-0.05, 0.056)])
    body = cut_out(frame, 0.018, 0.004, back=False).material('cast', 'grey_cool')
    screw_ = wire([(-0.036, 0.009, 0.115), (-0.036, 0.009, -0.03)], 0.0075, 6).material('steel', 'steel')
    foot = turned_([(0.014, 0), (0.011, 0.01), (0, 0.01)], 8).turn(x=-90).move(-0.036, 0.009, -0.026).material('steel', 'iron')
    tommy = wire([(-0.075, 0.009, 0.108), (0.0, 0.009, 0.103)], 0.0045, 5).material('steel', 'steel')
    return join(body, screw_, foot, tommy), [frame, np.array([(-0.046, -0.12), (-0.026, -0.12), (-0.026, 0.03), (-0.046, 0.03)])]


def snips() -> tuple[Shape, list]:
    blade = np.array([(0, 0.0), (0.012, 0.006), (0.013, 0.05), (0.002, 0.085), (-0.002, 0.03), (-0.008, -0.005), (-0.018, -0.06),
                      (-0.026, -0.105), (-0.02, -0.128), (-0.007, -0.128), (-0.006, -0.118), (-0.015, -0.112), (-0.01, -0.06)])
    one = cut_out(blade, 0.008, 0.002, back=False).material('steel', 'iron')
    pin = turned_([(0.009, 0), (0.007, 0.004), (0, 0.004)], 6).move(0, 0.0155, -0.004).material('steel', 'steel')
    return join(one, one.copy().flip('x').move(0, 0.0075, 0), pin), [blade, blade * [-1, 1]]


def wheel_brace() -> tuple[Shape, list]:
    parts = [wire([(-0.19, 0.012, 0), (0.19, 0.012, 0)], 0.0095, 6), wire([(0, 0.02, -0.19), (0, 0.02, 0.19)], 0.0095, 6)]
    socket = turned_([(0.011, 0), (0.0185, 0.012), (0.0185, 0.034), (0.013, 0.034), (0.012, 0.02), (0, 0.02)], 7)
    for way, y in (((1, 0, 0), 0.012), ((-1, 0, 0), 0.012), ((0, 0, 1), 0.02), ((0, 0, -1), 0.02)):
        parts.append(socket.copy().aim(way).move(way[0] * 0.17, y, way[2] * 0.17))
    a = 0.019
    return join(parts).material('chrome', 'chrome', -0.5).wear(bare=0.2).turn(y=38), [
        _turned(np.array([(-0.205, -a), (0.205, -a), (0.205, a), (-0.205, a)]), k) for k in (38, 128)
    ]


def _turned(q, degrees):
    a = np.radians(degrees)
    return np.stack([q[:, 0] * np.cos(a) - q[:, 1] * np.sin(a), q[:, 0] * np.sin(a) + q[:, 1] * np.cos(a)], 1)


def wire_brush() -> tuple[Shape, list]:
    back = np.array([(-0.014, -0.13), (0.014, -0.13), (0.013, -0.02), (0.021, 0.01), (0.021, 0.12), (-0.021, 0.12), (-0.021, 0.01),
                     (-0.013, -0.02)])
    wood = cut_out(back, 0.02, 0.005, back=False).material('wood', 'pine')
    rng = chance('bristles')
    tufts = [
        turned_([(0.0032, 0), (0.0042, 0.026), (0, 0.027)], 4).turn(y=45, x=rng.uniform(-9, 9), z=rng.uniform(-9, 9)).move(x, 0.019, -z)
        for x in (-0.0125, -0.0042, 0.0042, 0.0125)
        for z in np.arange(0.014, 0.116, 0.0112)
    ]
    return join(wood, join(tufts).material('hair', 'brass')), [back]


def file_tool(long=0.27, colour='pine', wide=0.022) -> tuple[Shape, list]:
    blade = cut_out([(-wide / 2, -long * 0.1), (wide / 2, -long * 0.1), (wide * 0.4, long * 0.6), (-wide * 0.4, long * 0.6)], 0.007, 0.001,
                    back=False).move(0, 0.008, 0).material('steel', 'iron')
    return join(blade, _handle(long * 0.38, 0.032, colour, at=-long * 0.06, sides=7)), [
        np.array([(-wide * 0.6, -long * 0.42), (wide * 0.6, -long * 0.42), (wide * 0.5, long * 0.6), (-wide * 0.5, long * 0.6)])
    ]


def driver(long=0.22, colour='tomato', grip=0.014) -> Shape:
    """A screwdriver, point down, standing in its rack: 0 is where the grip sits."""
    handle = turned_([(grip * 0.5, 0), (grip, 0.008), (grip * 0.82, 0.03), (grip * 1.05, 0.055), (grip * 1.0, long * 0.42),
                      (grip * 0.6, long * 0.46), (0, long * 0.462)], 7).smooth(38).material('bakelite', colour)
    return join(handle, turned_([(0, -long * 0.52), (0.0045, -long * 0.5), (0.0035, 0.002)], 5).material('steel', 'steel'))


def tool_board(wide=2.5, high=0.92) -> Shape:
    """Hardboard full of holes on battens, painted cream before the shop had a telephone."""
    board = cut_out(rounded([(-wide / 2, 0), (wide / 2, 0), (wide / 2, high - 0.05), (wide / 2 - 0.09, high), (-wide / 2, high)], 0), 0.012,
                    0.002, back=False)
    parts = [board.move(0, 0.022, 0).dense(0.32).material('wood_painted', 'cream')]
    parts[0].paint('dirt', (patchy(0.3, 0.5, 4) * 0.55)).paint(
        'bare',
        near((wide / 2 - 0.1, 0.03, -0.05), 0.2) * patchy(0.05, 0.6, 3)).warp(lambda p: p + np.outer(0.006 * noise(p, 0.8, 4), [0, 1, 0]))
    rng = chance('pegholes')
    dots = [
        disc(0.0058, 5, (x + rng.uniform(-0.001, 0.001), y))
        for x in np.arange(-wide / 2 + 0.05, wide / 2 - 0.03, 0.1)
        for y in np.arange(0.06, high - 0.04, 0.1)
        if not (x > wide / 2 - 0.12 and y > high - 0.08)
    ]
    parts.append(
        join([face(d, 0) for d in dots
              ]).warp(lambda p: p + np.outer(0.0352 + 0.006 * noise(p + [0, 0.034, 0], 0.8, 4), [0, 1, 0])).material('wood',
                                                                                                                     'black').wear(bare=0))
    battens = [
        block(0.05, 0.026, high - 0.02, 0.003, open_=('-y', )).move(x, -0.002, -high / 2) for x in (-wide / 2 + 0.03, wide / 2 - 0.03)
    ]
    battens += [block(wide, 0.026, 0.04, 0.003, (3, 0, 0), open_=('-y', )).move(0, -0.002, -z) for z in (0.02, )]
    screws = [screw(0.011).move(x, 0.034, -y) for x in (-wide / 2 + 0.03, -0.38, 0.45, wide / 2 - 0.03) for y in (0.03, high * 0.5)]
    return join(*parts, join(battens).material('wood', 'pine'), *screws)


def shadow(outlines_, y: float, grow=0.007) -> Shape:
    """The painted outline of a tool, so that at night one glance tells what hasn't come home."""
    parts = []
    for i, q in enumerate(outlines_):
        q = np.asarray(q, float)
        q = q if area(q) > 0 else q[::-1]
        parts.append(face(inset(q, -grow), y + 0.0006 * i))
    return join(parts).material('paint', 'sanayi_blue').wear(bare=0.0, dirt=0.4)


# --- tins, jars, bottles ---------------------------------------------------------------------------------------


def _quince(size: float, y=0.0) -> list[Shape]:
    """The town's fruit, on everything the town makes."""
    body = np.array([(0, -0.5), (0.3, -0.45), (0.47, -0.15), (0.42, 0.15), (0.2, 0.34), (0.1, 0.48), (-0.1, 0.48), (-0.2, 0.34),
                     (-0.44, 0.14), (-0.46, -0.16), (-0.28, -0.46)]) * size
    leaf = np.array([(0.04, 0.46), (0.2, 0.7), (0.46, 0.66), (0.24, 0.48)]) * size
    return [face(body, y).material('paint', 'yellow'), face(leaf, y + 0.0002).material('paint', 'green')]


def _hedgehog(size: float, y=0.0) -> list[Shape]:
    """Spikes up, nose forward: it holds on to whatever it has got."""
    a = np.linspace(0.15, np.pi + 0.1, 13)
    spikes = np.array([(np.cos(q) * r - 0.1, np.sin(q) * r - 0.22) for q, r in zip(a, np.resize((0.4, 0.55), 13))]) * size
    nose = np.array([(0.18, -0.24), (0.66, -0.2), (0.68, -0.13), (0.3, 0.08), (0.18, 0.06)]) * size
    feet = [face(rect(0.12 * size, 0.07 * size, 0.0) + np.array([x, -0.27]) * size, y).material('paint', 'brown') for x in (-0.28, 0.2)]
    return [
        *feet,
        face(spikes, y + 0.0002).material('paint', 'oil_black'),
        face(nose, y + 0.0004).material('paint', 'brown'),
        face(disc(size * 0.04, 5, (size * 0.34, -size * 0.06)), y + 0.0006).material('paint', 'white')
    ]


def _bolt_of_light(size: float, y=0.0) -> list[Shape]:
    return [
        face(np.array([(0.1, 0.55), (-0.3, -0.05), (-0.04, -0.05), (-0.14, -0.55), (0.3, 0.1), (0.04, 0.1)]) * size,
             y).material('paint', 'yellow')
    ]


def _fitted(letters: Shape, wide: float) -> Shape:
    k = min(1.0, wide / letters.size[0])
    return letters.scale(k, 1, k)


def oil_tin(w=0.17, d=0.075, h=0.235, colour='mustard', band='tomato', words=('AYVA', 'MOTOR YAĞI'), logo=None, dent=None, cap='tomato',
            seed=0) -> Shape:
    """A flat can with a folded rim, a wire handle and a cap in one corner."""
    body = block(w, h, d, 0.011, (2, 2, 0), seed=seed).move(0, 0, 0).material('enamel', colour)
    z = d / 2
    stripe = face(rect(w - 0.022, h * 0.24, 0.0), 0).aim('z').move(0, h * 0.27, z + 0.0008).material('paint', band)
    parts = [
        body, stripe,
        _fitted(ink(words[0], h * 0.125, 'slab', y=0.0014), w - 0.035).aim('z').move(0, h * 0.27, z).material('paint', 'cream', clean=True)
    ]
    if len(words) > 1:
        parts.append(
            _fitted(ink(words[1], h * 0.055, 'plate', fine=0.3),
                    w - 0.035).aim('z').move(0, h * 0.1, z + 0.001).material('paint', 'oil_black', clean=True))
    if logo:
        parts += [p.aim('z').move(0, h * 0.62, z + 0.001) for p in logo(h * 0.33)]
    whole = join(parts)
    whole.warp(lambda p: p + np.outer(0.0035 * (1 - (p[:, 0] / w * 2)**2) * np.sin(np.clip(p[:, 1] / h, 0, 1) * np.pi) * np.sign(p[:, 2]),
                                      [0, 0, 1]))
    if dent:
        whole.dent(*dent)
    rims = [
        cut_out(rounded(rect(w + 0.004, d + 0.004, 0.0), 0.012, 1), 0.007, 0.002, [rounded(rect(w - 0.008, d - 0.008, 0.0), 0.008, 1)],
                back=False).move(0, y, 0) for y in (h - 0.004, )
    ]
    rims.append(cut_out(rounded(rect(w + 0.004, d + 0.004, 0.0), 0.012, 1), 0.006, 0.002, back=False))
    lid = turned_([(0.017, 0), (0.017, 0.013), (0.013, 0.017), (0, 0.017)], 9).move(w * 0.29, h, 0).material('sheet', cap)
    grip = wire([(-w * 0.34, h, 0), (-w * 0.32, h + 0.024, 0), (w * 0.02, h + 0.024, 0), (w * 0.05, h, 0)], 0.0045, 5,
                0.01).material('steel', 'steel')
    return join(whole, join(rims).material('sheet', 'zinc'), lid, grip)


def _label(r: float, half: float, low: float, high: float) -> Shape:
    """Paper round a tin or a bottle, its middle towards +Z."""
    a = np.linspace(-half, half, 7)
    return Shape.grid(np.stack([np.stack([np.sin(a) * r, np.full(7, y), np.cos(a) * r], 1) for y in (high, low)]))


def round_tin(r=0.055, h=0.12, colour='sanayi_blue', words='GRES', size=0.024, band='cream', text_colour='oil_black', lid=True, ribs=False,
              seed=0, sides=14) -> Shape:
    line = [(0, 0.002), (r - 0.003, 0.002), (r + 0.002, 0.0), (r + 0.002, 0.005), (r, 0.007), *([(r, h * 0.45), (r + 0.003, h * 0.48),
                                                                                                 (r, h * 0.51)] if ribs else []),
            (r, h - 0.007), (r + 0.002, h - 0.005), (r + 0.002, h)]
    line += [(r - 0.004, h), (r - 0.005, h - 0.005), (0, h - 0.005)] if lid else [(r - 0.002, h), (r - 0.003, h * 0.35), (0, h * 0.35)]
    body = turned_(line, sides, wobble=0.0012, seed=seed).material('enamel', colour)
    body.material('sheet', 'zinc', where=lambda p, n: (p[:, 1] > h - 0.0075) | (p[:, 1] < 0.0065))
    parts = [body]
    if words:
        parts.append(_label(r + 0.0009, 1.15, h * 0.3, h * 0.72).material('paper', band))
        parts.append(wrap(ink(words, size, 'slab', fine=0.3), r + 0.0016).move(0, h * 0.51, 0).material('paint', text_colour, clean=True))
    return join(parts)


def oil_can() -> Shape:
    """Pressed with the thumb: click-clack. The spout has been soldered twice."""
    body = turned_([(0, 0.0), (0.052, 0.0), (0.056, 0.004), (0.054, 0.02), (0.02, 0.092), (0.014, 0.098), (0.014, 0.112), (0, 0.112)],
                   13).material('sheet', 'copper')
    beak = tube(spline([(0, 0.108, 0), (0.004, 0.15, 0), (0.05, 0.215, 0), (0.115, 0.25, 0)]), 0.0062, sides=6, step=1,
                angle=22).taper(0.6, 'x').material('brass', 'brass')
    blob_ = ball(0.0095, 7, wobble=0).move(0.016, 0.163, 0).material('steel', 'zinc')
    return join(body, beak, blob_).paint('wet', near((0.06, 0.03, 0), 0.06) * 0.8).wear(bare=1.5)


def funnel(r=0.07, colour='zinc') -> Shape:
    line = [(0.008, 0), (0.011, 0.055), (r * 0.94, 0.12), (r, 0.121), (r, 0.142), (r - 0.003, 0.142), (r - 0.004, 0.123), (0.009, 0.058),
            (0.0065, 0.0)]
    lug_ = wire([(r - 0.001, 0.136, 0), (r + 0.024, 0.138, 0.004), (r + 0.024, 0.112, 0.004), (r - 0.008, 0.108, 0)], 0.003,
                4).material('steel', 'zinc')
    return join(turned_(line, 14, closed=True, wobble=0.002).material('sheet', colour).paint('wet', patchy(0.03, 0.4, 3) * 0.7), lug_)


def jar(kind='screws', r=0.036, h=0.085, seed=0) -> Thing:
    """A jam jar. Its lid is nailed under a board, so one hand is enough to take it down."""
    glass = turned_([(0, 0.0), (r * 0.9, 0.0), (r, 0.007), (r, h * 0.8), (r * 0.8, h * 0.9), (r * 0.8, h)],
                    12).material('lens', 'blue_pale')
    lid = turned_([(r * 0.88, 0), (r * 0.9, 0.013), (r * 0.84, 0.016), (0, 0.016)],
                  12).move(0, h - 0.011, 0).material('enamel', ('tomato', 'mustard', 'green', 'cream', 'sanayi_blue')[seed % 5])
    rng = chance('jar', r, seed=seed)
    fill_ = h * (0.62, 0.4, 0.55, 0.28, 0.5)[seed % 5]
    colour = {
        'screws': ('steel', 'zinc'), 'nuts': ('brass', 'brass'), 'washers': ('steel', 'steel'), 'fuses': ('porcelain', 'cream'),
        'springs': ('steel', 'iron')
    }[kind]
    heap = [
        turned_([(0, 0.004), (r * 0.9, 0.006), (r * 0.91, fill_ * 0.8), (r * 0.5, fill_), (0, fill_ * 1.04)], 9, wobble=0.003,
                seed=seed).smooth(20).material(*colour).paint('dirt', 0.55)
    ]
    for i in range(9):
        a, q = rng.uniform(0, 6.28), rng.uniform(0.2, 0.66) * r
        if kind == 'screws':
            bit = turned_([(0.0062, 0), (0.0045, 0.003), (0.002, 0.0035), (0.0012, 0.02)], 4)
        elif kind == 'fuses':
            bit = turned_([(0.0035, 0), (0.0035, 0.018), (0, 0.018)], 5)
        else:
            bit = turned_([(0.008, 0), (0.008, 0.005), (0, 0.005)], 6 if kind == 'nuts' else 5)
        heap.append(
            bit.turn(x=rng.uniform(20, 150), y=rng.uniform(0, 360)).move(np.cos(a) * q, fill_ * (0.98 - 0.14 * q / r),
                                                                         np.sin(a) * q).material(*colour))
    return Thing(join(heap), glass=(glass, {'draw': 'glass'}), lid=lid)


def mug_of_tools() -> Shape:
    """A dented tea tin with what has no place of its own."""
    parts = [round_tin(0.043, 0.105, 'tomato', None, lid=False, ribs=True, sides=11, seed=3)]
    parts.append(driver(0.2, 'mustard', 0.012).turn(z=-9, x=6).move(-0.012, 0.115, 0.004))
    parts.append(
        turned_([(0.0042, 0), (0.0042, 0.16), (0.001, 0.172), (0, 0.173)],
                6).smooth(30).material('wood_painted', 'yellow').turn(z=-14, x=-7).move(0.004, 0.012, 0.006))
    brush = join(
        turned_([(0.003, 0), (0.0055, 0.09), (0.004, 0.125)], 6).material('wood_painted', 'green'),
        turned_([(0.008, 0.125), (0.009, 0.145)], 6).material('sheet', 'zinc'),
        turned_([(0.0085, 0.145), (0.012, 0.165), (0.006, 0.19), (0, 0.192)], 7).material('hair', 'hair_brown'))
    parts.append(brush.turn(z=10, x=-12).move(-0.012, 0.01, 0.008))
    parts.append(wire([(0.016, 0.02, 0.0), (0.028, 0.17, 0.0), (0.045, 0.18, 0.0)], 0.0028, 4).material('steel', 'iron'))
    return join(parts)


def distilled_water() -> Thing:
    """Battery water: a brown bottle with a rag for a cork."""
    glass = turned_([(0, 0), (0.038, 0), (0.042, 0.005), (0.042, 0.115), (0.036, 0.138), (0.015, 0.165), (0.014, 0.195), (0.0175, 0.197),
                     (0.0175, 0.207), (0.012, 0.208)], 12).material('lens', 'bakelite_brown', 0.2)
    label = _label(0.043, 0.9, 0.03, 0.095).material('paper', 'paper_yellow')
    words = wrap(ink('SAF SU', 0.015, 'brush', fine=0.3), 0.0436).move(0, 0.066, 0).material('paper', 'ink')
    cork = limb([(0, 0.19, 0), (0.002, 0.215, 0), (0.014, 0.236, 0.006)], [0.0125, 0.017, 0.006], 6).material('weave', 'rag_grey')
    return Thing(join(glass, label, words, cork))


# --- breakfast, tea, and the rest of the day ----------------------------------------------------------------------


def newspaper() -> Shape:
    """Yesterday's, folded in half, serving as a tablecloth."""
    w, d = 0.34, 0.25
    x = np.linspace(-w / 2, w / 2, 9)
    parts = []
    for k, (dx, dz, y, turn) in enumerate(((0.004, -0.004, 0.0, 1.8), (0, 0, 0.0016, 0))):
        z = np.linspace(-d / 2, d / 2, 7)
        g = np.stack(np.meshgrid(x, [0.0], z, indexing='ij'), -1)[:, 0]
        lift = 0.0035 * np.abs(np.sin(g[..., 0] * 17 + 1)) * (np.abs(g[..., 2]) / d * 2)**2 + 0.018 * np.clip(
            (g[..., 0] + g[..., 2] * 0.7 - 0.17) / 0.09, 0, 1)**1.6
        g[..., 1] = lift
        s = Shape.grid(g)
        showing(s, (0, 1, 0))
        parts.append(s.turn(y=turn).move(dx, y, dz).material('paper', 'paper' if k else 'paper_yellow'))
    y = 0.0022
    print_ = [
        ink('AYVA BAYRAMI', 0.022, 'slab', fine=0.3).move(-0.03, y, -0.095),
        ink('BAŞLADI', 0.015, 'slab', fine=0.3).move(-0.083, y, -0.068)
    ]
    rng = chance('columns')
    for c in range(3):
        for r_ in range(7):
            if c == 1 and r_ < 4:
                continue
            long = 0.07 * rng.uniform(0.75, 1.0)
            left = -0.155 + c * 0.082
            print_.append(
                face([(left, 0.04 - r_ * 0.0165), (left + long, 0.04 - r_ * 0.0165), (left + long, 0.0455 - r_ * 0.0165),
                      (left, 0.0455 - r_ * 0.0165)], y))
    print_ = join(print_).warp(lambda p: p + np.outer(0.0035 * np.abs(np.sin(p[:, 0] * 17 + 1)) * (np.abs(p[:, 2]) / d * 2)**2, [0, 1, 0]))
    photo = face([(-0.07, -0.022), (0.003, -0.022), (0.003, 0.046), (-0.07, 0.046)], y + 0.0004).material('paper', 'grey_warm')
    fruit = [p.move(-0.034, y + 0.0008, -0.011).material('paper', 'grey_dark').wear(bare=0) for p in _quince(0.05)]
    shape = join(*parts, print_.material('paper', 'ink').wear(bare=0), photo, *fruit)
    return shape.paint('wet', near((0.05, 0, 0.03), 0.07) * 0.6)


def simit() -> Shape:
    """A ring of bread with sesame, bitten in two places; he has stopped to listen to something."""
    r, th = 0.062, 0.0165
    t_ = np.linspace(np.radians(35), np.radians(268), 15)
    line = Curve(np.stack([np.cos(t_) * r, 0.0145 + 0 * t_, -np.sin(t_) * r], 1))
    a = np.arange(8) / 8 * 2 * np.pi
    rope_ = sweep(
        np.stack([np.cos(a), np.sin(a) * 0.88], 1) * th, line, size=lambda t: 1 + 0.09 * np.sin(t * 34), step=0.02, angle=15,
        edge=0.002).material('clay', 'rust_light', -0.3)
    rope_.material(
        'sponge', 'cream', where=lambda p, n:
        (np.abs(n[:, 1]) < 0.35) & ((np.hypot(p[:, 0] - line.p[0, 0], p[:, 2] - line.p[0, 2]) < 0.012) |
                                    (np.hypot(p[:, 0] - line.p[-1, 0], p[:, 2] - line.p[-1, 2]) < 0.012)))
    rng = chance('sesame')
    seeds = []
    for i in range(46):
        q, b = rng.uniform(0.03, 0.97), rng.uniform(0.2, np.pi - 0.2)
        p, side, up, _ = [v[0] for v in line.frames([q])]
        n = side * np.cos(b) + up * np.sin(b) * 0.88
        s = 0.0042
        seeds.append(
            Shape.from_faces(np.array([(0, 0.0011, 0), (s, 0, 0), (0, 0, -s * 0.55), (-s, 0, 0), (0, 0, s * 0.55)]),
                             [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 1]]).turn(y=rng.uniform(0, 180)).aim(n).move(p + n * th * 1.03))
    crumbs = [ball(rng.uniform(0.0018, 0.004), 5, wobble=0).move(rng.uniform(-0.02, 0.1), 0, rng.uniform(0.02, 0.085)) for _ in range(7)]
    return join(rope_.wear(bare=0, dirt=0.15), join(seeds).material('paper', 'paper_yellow'), join(crumbs).material('clay', 'beige'))


def tea_glass(full=0.7) -> Thing:
    """Thin-waisted, on a saucer with a gold line; the spoon lies across, the sugar waits."""
    line = [(0.0, 0.004), (0.0165, 0.004), (0.021, 0.012), (0.0155, 0.036), (0.0145, 0.042), (0.017, 0.056), (0.0225, 0.077),
            (0.021, 0.077), (0.0155, 0.056), (0.013, 0.042), (0.014, 0.036), (0.0185, 0.013), (0.0, 0.009)]
    glass = turned_(line, 12).smooth(80).material('lens', 'white')
    top = 0.009 + 0.066 * full
    tea = turned_([(0, 0.0095), (0.0175, 0.0135), (0.013, 0.037), (0.0125, 0.042), (0.0142, min(top, 0.055)), (0, min(top, 0.055))],
                  12).smooth(70).material('resin', 'tea')
    saucer = turned_([(0, 0.0015), (0.02, 0.0), (0.026, 0.002), (0.045, 0.0095), (0.0465, 0.0115), (0.043, 0.0115), (0.026, 0.0055),
                      (0, 0.0045)], 16).smooth(60).material('porcelain', 'white')
    line_ = cut_out(disc(0.0425, 16), 0.0006, 0, [disc(0.0395, 16)], back=False).move(0, 0.0104, 0).material('enamel', 'tomato')
    spoon = join(wire([(-0.034, 0.0128, 0.024), (0.03, 0.0136, 0.029)], 0.0017, 4),
                 ball(0.0068, 7, wobble=0).scale(1.35, 0.42, 1).move(-0.039, 0.0105, 0.0236)).material('steel', 'chrome')
    return Thing(join(saucer, line_, spoon), glass=(glass, {'draw': 'glass'}), tea=tea)


def sugar(seed=0) -> Shape:
    return block(0.0145, 0.0115, 0.0145, 0.0022, seed=seed).material('paper', 'white').wear(bare=0, dirt=0.3)


def tea_tray() -> Shape:
    """The tea man's tray hangs from three chains, so it can't spill. Here it has been left standing."""
    pan = turned_([(0, 0.0015), (0.13, 0.0), (0.138, 0.003), (0.143, 0.021), (0.147, 0.022), (0.145, 0.0245), (0.14, 0.024),
                   (0.133, 0.0045), (0, 0.0035)], 20, wobble=0.001).smooth(48).material('sheet', 'aluminium')
    # Its three wires have folded down to one side.
    arms = [
        spline([(np.cos(a) * 0.141, 0.0225, np.sin(a) * 0.141), *mid, (0.198, 0.006, 0.078)])
        for a, mid in ((0.2, [(0.166, 0.03, 0.05)]), (2.3, [(-0.02, 0.062, 0.118), (0.12, 0.042, 0.102)]),
                       (4.4, [(0.06, 0.068, -0.06), (0.158, 0.036, 0.02)]))
    ]
    wires = [tube(c, 0.0028, sides=4, step=1, angle=22) for c in arms]
    hoop = tube(Curve(circle(0.02).p, True), 0.0036, sides=5, step=1, angle=40).turn(x=8).move(0.2, 0.0062, 0.092)
    return join(pan, join(*wires, hoop).material('steel', 'zinc')).wear(bare=1.4)


def stool() -> Shape:
    """Moulded plastic with a woven pattern: the seat of the whole street. One foot has been bitten."""
    half, high = 0.165, 0.44
    top = cut_out(rounded(rect(half * 2, half * 2, 0.0), 0.04, 2), 0.026, 0.008, back=False).move(0, high - 0.026, 0)
    weave = [
        face(rect(0.034, 0.013, 0.0), 0).turn(y=90 * ((i + j) % 2)).move((i - 3) * 0.041, high + 0.0008, (j - 3) * 0.041)
        for i in range(7)
        for j in range(7)
    ]
    legs = []
    for sx in (-1, 1):
        for sz in (-1, 1):
            q = np.array([(0, 0), (0.062, 0), (0.062, 0.011), (0.011, 0.011), (0.011, 0.062), (0, 0.062)]) * [-sx, sz]
            legs.append(
                sweep(q, Curve(np.array([(sx * (half + 0.028), 0, sz * (half + 0.028)), (sx * half, high - 0.012, sz * half)])),
                      up=(0, 0, 1), size=lambda t: 0.75 + 0.3 * t, step=1, caps=True, edge=0))
    skirts = [block(half * 2 - 0.1, 0.055, 0.01, 0.003, open_=('y', )).move(0, high - 0.075, s * (half + 0.002)) for s in (-1, 1)]
    skirts += [k.copy().turn(y=90) for k in skirts]
    ring_ = [block(half * 2 - 0.02, 0.022, 0.01, 0.003).move(0, 0.16, s * (half + 0.016)).turn(y=k) for s in (-1, 1) for k in (0, 90)]
    return join(
        join(top, *legs, *skirts, *ring_).material('bakelite', 'sanayi_blue', -0.3),
        join(weave).material('bakelite', 'navy', -0.4)).wear(bare=0.2, dirt=1.2)


def lunch_tins() -> Shape:
    """Three enamel bowls in a frame, from home, still warm at noon."""
    parts = []
    for i, colour in enumerate(('tomato', 'cream', 'turquoise')):
        parts.append(
            turned_([(0, 0.0), (0.05, 0.0), (0.058, 0.008), (0.06, 0.05), (0.064, 0.052), (0.064, 0.057), (0, 0.057)], 14, seed=i,
                    wobble=0.0008).move(0, i * 0.056, 0).material('enamel', colour))
    parts.append(
        turned_([(0.063, 0), (0.062, 0.007), (0.04, 0.02), (0.012, 0.024), (0.009, 0.034), (0.0135, 0.041), (0, 0.045)],
                14).move(0, 0.168, 0).material('enamel', 'turquoise'))
    frame = [cut_out(rect(0.014, 0.226, 0.0), 0.003, 0).aim((s, 0, 0)).move(s * 0.066, 0.114, 0) for s in (-1, 1)]
    frame += [
        wire([(-0.0675, 0.222, 0), (-0.05, 0.25, 0), (0.05, 0.25, 0), (0.0675, 0.222, 0)], 0.0045, 5).material('steel', 'steel'),
        limb([(-0.034, 0.25, 0), (0, 0.251, 0), (0.034, 0.25, 0)], [0.008, 0.011, 0.008], 6).material('wood', 'pine')
    ]
    frame.append(block(0.15, 0.004, 0.014, 0).move(0, -0.003, 0))
    return join(*parts, *[f if (f.surface >= 0).all() else f.material('steel', 'steel') for f in frame]).move(0, 0.003, 0)


def radio() -> Thing:
    """It has two stations and, since it fell, a third between them. The aerial is a coat hanger."""
    w, h, d = 0.3, 0.185, 0.115
    outline = rounded([(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)], [0.01, 0.01, 0.05, 0.05], 3)
    case = cut_out(outline, d, 0.012, back=False).aim('z').move(0, 0, -d / 2).material('wood', 'walnut', 0.5)
    front = d / 2
    cloth = face(rounded(rect(0.135, 0.115, 0.0), 0.02, 2), 0).aim('z').move(-0.06, 0.1, front + 0.0012).material('weave', 'beige')
    bars = [
        block(0.007, 0.115, 0.006, 0.002, open_=('-z', )).move(-0.06 + (i - 1.5) * 0.031, 0.042,
                                                               front + 0.003).material('wood', 'walnut', 0.5) for i in range(4)
    ]
    dial = face(rounded(rect(0.1, 0.052, 0.0), 0.008, 1), 0).aim('z').move(0.078, 0.128,
                                                                           front + 0.001).material('lens', 'paper_yellow', glow=True)
    marks = [
        face(rect(0.0024, 0.018 if i % 3 else 0.028, 0.0), 0).aim('z').move(0.038 + i * 0.0114, 0.128, front + 0.0016) for i in range(8)
    ]
    needle = face(rect(0.0032, 0.044, 0.0), 0).aim('z').move(0.09, 0.128, front + 0.0022).material('paint', 'tomato')
    knobs = [
        turned_([(0.019, 0), (0.017, 0.016), (0.012, 0.02), (0, 0.02)], 10).smooth(40).aim('z').move(x, 0.058,
                                                                                                     front).material('bakelite', c)
        for x, c in ((0.05, 'cream'), (0.106, 'bakelite_brown'))
    ]
    tape = [face(rect(0.02, 0.075, 0.0), 0).aim('z').turn(z=-62).move(-0.118, 0.158, front + 0.0016).material('paper', 'paper_yellow', 0.6)]
    aerial = wire([(-0.09, h - 0.01, -0.03), (-0.1, h + 0.1, -0.035), (-0.17, h + 0.2, -0.04), (0.03, h + 0.215, -0.04),
                   (-0.07, h + 0.29, -0.04), (-0.072, h + 0.33, -0.04), (-0.045, h + 0.35, -0.04), (-0.03, h + 0.325, -0.04)], 0.0026, 4,
                  0.012).material('steel', 'zinc')
    return Thing(join(case, cloth, *bars, dial, join(marks).material('paint', 'ink'), needle, *knobs, *tape, aerial).wear(bare=1.2))


def spike_of_bills() -> Shape:
    """Every unpaid bill of eleven years, on one nail."""
    rng = chance('bills')
    parts = [
        turned_([(0.034, 0), (0.034, 0.008), (0.028, 0.012), (0, 0.012)], 10).material('wood', 'walnut'),
        turned_([(0.0022, 0.01), (0.0022, 0.15), (0, 0.162)], 4).material('steel', 'steel')
    ]
    for i in range(9):
        w, d = rng.uniform(0.055, 0.09), rng.uniform(0.07, 0.11)
        s = Shape.grid(np.stack(np.meshgrid(np.linspace(-w / 2, w / 2, 4), [0.0], np.linspace(d / 2, -d / 2, 4), indexing='ij'), -1)[:, 0])
        showing(s, (0, 1, 0))
        k = rng.uniform(1, 5)
        s.warp(lambda p: p + np.outer(k * (p[:, 0]**2 + p[:, 2]**2), [0, 1 if i > 2 else 0.4, 0]))
        parts.append(
            s.turn(y=rng.uniform(0, 360)).move(rng.uniform(-0.01, 0.01), 0.014 + i * 0.0085,
                                               rng.uniform(-0.01,
                                                           0.01)).material('paper',
                                                                           ('paper', 'paper_yellow', 'pink', 'blue_pale', 'paper')[i % 5]))
    return join(parts)


def bench_lamp() -> Thing:
    """Clamped to the bench, its elbow stiffened with a splint and wire."""
    a, b, c, d = (0, 0.03, 0), (0.05, 0.36, 0), (0.05, 0.36, 0.0), (-0.16, 0.6, 0.16)
    arm = [wire([a, b], 0.009, 6), wire([c, d], 0.008, 6)]
    joints = [turned_([(0.017, 0), (0.017, 0.024), (0, 0.024)], 8).turn(x=90).move(p[0], p[1], p[2] - 0.012)
              for p in (b, )] + [ball(0.016, 7, wobble=0).move(d[0], d[1] - 0.016, d[2])]
    clamp = cut_out([(-0.03, -0.05), (0.03, -0.05), (0.03, 0.035), (-0.012, 0.035), (-0.012, 0.022), (0.017, 0.022), (0.017, -0.036),
                     (-0.03, -0.036)], 0.03, 0.003).aim('z').move(0, 0.0, -0.015)
    hood = turned_([(0.018, 0.10), (0.03, 0.095), (0.036, 0.07), (0.085, 0.0), (0.0825, 0.0), (0.033, 0.066), (0.014, 0.08)][::-1],
                   14).smooth(40)
    splint = wire([(-0.045, 0.462, 0.066), (-0.125, 0.555, 0.128)], 0.006, 4).material('wood', 'pine')
    bands = [
        wire([(q[0] - 0.014, q[1], q[2]), (q[0] + 0.012, q[1] + 0.004, q[2] + 0.01)], 0.0125, 6).material('steel', 'copper')
        for q in ((-0.062, 0.486, 0.084), (-0.108, 0.538, 0.122))
    ]
    tilt = dict(x=24, z=-14)
    hood.turn(**tilt).move(-0.185, 0.5, 0.185)
    bulb = ball(0.028, 10, wobble=0).turn(**tilt).move(-0.18, 0.505, 0.178).material('glow', 'glow_warm', glow=True)
    lead = cord([(-0.178, 0.6, 0.158), (-0.1, 0.52, 0.09), (0.06, 0.34, -0.03), (0.02, 0.12, -0.05), (0.04, 0.012, -0.12)], 0.0045)
    return Thing(join(join(*arm, *joints, clamp, hood).material('paint', 'olive'), splint, *bands, lead).wear(bare=1.5), bulb=bulb)


def alternator_in_pieces() -> list[tuple[str, Shape, tuple, float]]:
    """A job begun: every part laid on the cloth in the order it came off."""
    house = lathe([(0.014, 0), (0.046, 0), (0.052, 0.008), (0.052, 0.03), (0.047, 0.03), (0.044, 0.01), (0.014, 0.008)], 0, 14, closed=True,
                  wobble=0).material('cast', 'aluminium')
    ears = [
        cut_out(lug((0, 0, 0.014), (0.0, 0.026, 0.02)), 0.014,
                0.002).move(0, 0.006, 0).turn(y=k).move(np.sin(np.radians(k)) * -0.062, 0,
                                                        np.cos(np.radians(k)) * -0.062).material('cast', 'aluminium') for k in (0, 165)
    ]
    shell = join(house, *ears)
    rotor = [
        turned_([(0, 0), (0.006, 0), (0.006, 0.024), (0.03, 0.028), (0.033, 0.034), (0.033, 0.062), (0.03, 0.068), (0.012, 0.07),
                 (0.012, 0.092), (0, 0.092)], 12).material('cast', 'iron')
    ]
    rotor += [
        cut_out([(-0.006, 0), (0.006, 0), (0.0025, 0.03), (-0.0025, 0.03)], 0.004, 0).aim(
            (np.cos(a), 0, np.sin(a))).move(np.cos(a) * 0.0325, 0.032,
                                            np.sin(a) * 0.0325).material('steel', 'steel') for a in np.arange(6) / 6 * 6.283
    ]
    rotor.append(turned_([(0.013, 0.076), (0.013, 0.088)], 10).material('brass', 'copper'))
    coil = lathe([(0.036, 0), (0.048, 0.0), (0.049, 0.02), (0.036, 0.02)], 0, 14, closed=True, wobble=0.0015).material('brass', 'copper')
    wheel = lathe([(0.008, 0), (0.03, 0), (0.033, 0.003), (0.024, 0.009), (0.033, 0.015), (0.03, 0.018), (0.008, 0.018)], 0, 12,
                  closed=True, wobble=0).material('steel', 'steel')
    fan = join(
        [cut_out([(0.012, -0.007), (0.043, -0.012), (0.043, 0.006), (0.012, 0.007)], 0.002, 0).turn(z=16).turn(y=k * 60)
         for k in range(6)] + [turned_([(0.016, 0), (0.016, 0.004), (0, 0.004)], 8)]).material('sheet', 'zinc').stand()
    brushes = join(
        block(0.03, 0.013, 0.018, 0.002).material('bakelite', 'bakelite_brown'),
        block(0.006, 0.007, 0.012, 0.001).move(-0.007, 0.003, 0.014).material('gasket', 'charcoal'),
        block(0.006, 0.007, 0.012, 0.001).move(0.007, 0.003, 0.014).material('gasket', 'charcoal'))
    fixings = join([hex_head(0.007).move(i * 0.022, 0, (-1)**i * 0.003) for i in range(3)] + [
        turned_([(0.007, 0), (0.0025, 0.003), (0.0025, 0.045), (0, 0.046)], 5).turn(z=88).move(0.02 + 0.05, 0.007, 0.02 +
                                                                                               i * 0.013).material('steel', 'zinc')
        for i in range(2)
    ])
    return [('housing', shell, (-0.15, -0.02), 20), ('rotor', join(rotor).turn(z=84).stand(), (0.02, -0.055), 25),
            ('winding', coil, (-0.045, 0.045), 0), ('fan', fan, (0.09, 0.055), 14), ('pulley', wheel, (0.17, 0.03), 0),
            ('brushes', brushes, (0.035, 0.085), -20), ('screws', fixings, (0.12, -0.085), 12)]


# --- on and round the shelf ----------------------------------------------------------------------------------------


def headlamp(r=0.09, kind='ribbed', seed=0) -> Thing:
    """An eye without a car. It lies back on its bowl and looks into the room."""
    bowl = [(0, 0), (r * 0.22, 0.0), (r * 0.3, r * 0.12), (r * 0.72, r * 0.42), (r * 0.94, r * 0.78), (r * 0.97, r * 0.9)]
    tail = turned_([(0, 0), (r * 0.2, 0), (r * 0.2, r * 0.25), (0, r * 0.25)], 8).move(0, -r * 0.2, 0).material('bakelite', 'black')
    back = turned_(bowl, 16, seed=seed).smooth(60).material('sheet', ('iron', 'zinc', 'rust', 'zinc', 'iron')[seed % 5])
    rim = lathe([(r * 0.86, r * 0.86), (r * 1.0, r * 0.84), (r * 1.06, r * 0.94), (r * 1.0, r * 1.06), (r * 0.86, r * 1.02)], 0, 18,
                closed=True, wobble=0).smooth(70).material('chrome', 'chrome')
    if seed % 3 == 1:
        rim.material('rust', 'rust', where=lambda p, n: noise(p, 0.05, seed) > 0.12)
    if kind == 'empty':
        inner = turned_([(r * 0.92, r * 0.92), (r * 0.7, r * 0.45), (r * 0.25, r * 0.16), (0, r * 0.14)], 16)
        showing(inner, (0, 1, 0)).smooth(80).material('chrome', 'steel', -0.3)
        bulb = join(
            turned_([(r * 0.12, r * 0.1), (r * 0.12, r * 0.3), (0, r * 0.3)], 7).material('brass', 'brass'),
            ball(r * 0.17, 8, wobble=0).move(0, r * 0.3, 0).material('lens', 'white'))
        return Thing(join(back, tail, rim, inner, bulb))
    glass = [
        turned_([(r * 0.9, r * 0.93), (r * 0.72, r * 1.1), (r * 0.4, r * 1.2), (0, r * 1.24)],
                16).smooth(80).material('lens', 'paper_yellow' if kind == 'yellow' else 'chalk')
    ]
    if kind == 'ribbed':
        for x in np.linspace(-0.6, 0.6, 7) * r:
            z = np.sqrt((r * 0.86)**2 - x * x)
            q = np.linspace(-z, z, 5)
            line = np.stack([np.full(5, x), r * (1.245 - 0.31 * ((x * x + q * q) / (r * r * 0.81))**1.0), q], 1)
            w = r * 0.035
            g = Shape.grid(np.stack([line + [-w, -r * 0.02, 0], line + [0, r * 0.012, 0], line + [w, -r * 0.02, 0]]))
            showing(g, (0, 1, 0))
            glass.append(g.material('lens', 'white'))
    if kind == 'cracked':
        for q in ([(0.0, 0.05), (0.3, 0.3), (0.42, 0.72)], [(0.0, 0.05), (-0.35, 0.2), (-0.8, 0.12)], [(0, 0.05), (0.15, -0.35),
                                                                                                       (0.05, -0.8)], [(0.3, 0.3),
                                                                                                                       (0.7, 0.22)]):
            s = face(stroke(np.array(q) * r, 0.0035, 0.4), 0)
            s.warp(lambda p: np.column_stack([p[:, 0], r * (1.25 - 0.31 * ((p[:, 0]**2 + p[:, 2]**2) / (r * r * 0.81))), p[:, 2]]))
            glass.append(s.material('lens', 'white', 0.3))
    return Thing(join(back, tail, rim, *glass))


def headlamp_square(w=0.2, h=0.135) -> Shape:
    outer = rounded(rect(w, h, 0.0), 0.028, 2)
    bowl = [cut_out(outer, 0.045, 0.014).aim('y').material('bakelite', 'black')]
    rim = cut_out(outer * 1.05, 0.014, 0.004, [rounded(rect(w - 0.022, h - 0.022, 0.0), 0.02, 2)]).move(0, 0.038,
                                                                                                        0).material('chrome', 'chrome')
    lens = cut_out(rounded(rect(w - 0.012, h - 0.012, 0.0), 0.022, 2), 0.012, 0.004, back=False).move(0, 0.038, 0).material('lens', 'chalk')
    ribs = [face(rect(0.004, h - 0.045, 0.0), 0.0506).move(x, 0, 0) for x in np.linspace(-0.07, 0.07, 6)]
    return join(*bowl, rim, lens, join(ribs).material('lens', 'white')).wear(bare=0.4)


def crate(w=0.34, d=0.24, h=0.17, seed=0, colour='pine', words=None) -> Shape:
    """Fruit box: thin slats on corner posts. One slat has gone to light the stove."""
    parts = []
    for i, y in enumerate((0.004, h - 0.068)):
        for s in (-1, 1):
            if not (i == 1 and s == 1 and seed % 2):
                parts.append(
                    block(w, 0.06, 0.009, 0.002, (2, 0, 0), seed=seed + i, wobble=0.002).turn(z=0.5 * s * i).move(0, y, s * (d / 2)))
        for s in (-1, 1):
            parts.append(block(0.009, 0.06, d - 0.012, 0.002, seed=seed + i).move(s * (w / 2 - 0.008), y, 0))
    parts += [
        block(0.022, h, 0.022, 0.003, open_=('-y', )).move(sx * (w / 2 - 0.024), 0.002, sz * (d / 2 - 0.018))
        for sx in (-1, 1)
        for sz in (-1, 1)
    ]
    parts += [block(w - 0.02, 0.007, d / 3 - 0.008, 0.0015, open_=('-y', )).move(0, 0.002, (i - 1) * d / 3) for i in range(3)]
    shape = join(parts).material('wood', colour)
    if words:
        shape = join(shape,
                     ink(words, 0.036, 'slab', fine=0.3).aim('z').move(0, 0.034, d / 2 + 0.0062).material('paint', 'tomato').wear(bare=0))
    return shape


def broken_parts(w=0.32, d=0.22) -> Shape:
    """What fills the box: nobody can say what for, and nobody may throw it away."""
    piston = join(
        turned_([(0.0, 0.0), (0.036, 0), (0.036, 0.012), (0.034, 0.013), (0.034, 0.017), (0.036, 0.018), (0.036, 0.024), (0.034, 0.025),
                 (0.034, 0.029), (0.036, 0.03), (0.036, 0.07), (0, 0.07)], 10).material('cast', 'aluminium').paint('dirt', 0.4),
        turned_([(0.012, 0), (0.012, 0.074), (0, 0.074)], 8).turn(x=90).move(0, 0.045, -0.037).material('steel', 'soot'))
    rod_ = join(cut_out(lug((0, 0, 0.018), (0, 0.11, 0.013)), 0.012, 0.003, [disc(0.0065, 8, (0, 0.11))]),
                lathe([(0.02, 0), (0.031, 0), (0.031, 0.02), (0.02, 0.02)], 0, 12, closed=True,
                      wobble=0).move(0, -0.003, 0.004)).material('cast', 'iron')
    cog = join(cut_out(star(0.055, 0.044, 12), 0.018, 0, [disc(0.014, 8)]), turned_([(0.026, 0.0), (0.024, 0.028), (0.015, 0.028)],
                                                                                    10)).material('steel', 'iron')
    valve = [
        turned_([(0, 0), (0.019, 0), (0.019, 0.003), (0.005, 0.014), (0.0042, 0.1), (0, 0.101)],
                8).material('steel', 'rust_light' if i else 'steel') for i in range(2)
    ]
    coil = tube(helix(0.017, 0.065, 4), 0.0034, sides=3, step=1, angle=50).material('steel', 'iron')
    knob = join(
        turned_([(0.006, 0), (0.006, 0.05), (0.018, 0.058), (0.021, 0.074), (0.012, 0.086), (0, 0.087)], 9).material('bakelite', 'cream'))
    heap = face(rect(w - 0.03, d - 0.03, 0.0), 0.03).dense(0.06).crumple(0.02, 0.05, seed=3).material('cast', 'soot').paint('dirt', 0.8)
    return join(heap,
                piston.turn(x=28, z=-18).move(-0.085, 0.075, 0.02),
                rod_.turn(x=66, y=-24).move(0.03, 0.14, 0.02),
                cog.turn(x=62, z=8).move(0.095, 0.085, 0.045), valve[0].turn(z=-62, y=30).move(0.0, 0.09, 0.075),
                valve[1].turn(z=38, x=20).move(0.03, 0.08, -0.05),
                coil.turn(z=-58, y=-20).move(-0.02, 0.095, -0.06),
                knob.turn(z=24, x=-12).move(0.115, 0.07, -0.05))


def shelf(long=1.95, deep=0.27) -> tuple[Shape, Shape]:
    """Two boards on forged brackets. The upper one bends under forty years of 'could be useful'."""
    boards = [
        block(long, 0.032, deep, 0.006, (8, 0, 1), wobble=0.004, seed=3).move(0, 0, deep / 2 + 0.004).sag(0.006,
                                                                                                          'x').material('wood', 'pine'),
        block(long - 0.24, 0.032, deep - 0.05, 0.006, (8, 0, 1), wobble=0.004,
              seed=8).move(-0.1, 0.42, deep / 2 - 0.018).sag(0.02, 'x').material('wood', 'oak')
    ]
    irons = []
    for x, y, d in ((-0.8, 0, deep), (0.0, 0, deep), (0.8, 0, deep), (-0.82, 0.42, deep - 0.05), (0.62, 0.42, deep - 0.05)):
        s = 0.009 if y and x < 0 else 0.013 if y else 0
        irons.append(
            sweep(rect(0.03, 0.007, 0.0), path([(x, y - 0.2, 0.004), (x, y - 0.004 - s, 0.004), (x, y - 0.004 - s, d - 0.015)], 0.012),
                  up=(1, 0, 0), step=1, angle=40, edge=0))
        irons.append(wire([(x, y - 0.17, 0.006), (x, y - 0.1, 0.075), (x, y - 0.012 - s, d - 0.05)], 0.007, 5, 'soft'))
        irons += [screw(0.011).aim('z').move(x, y - q, 0.007) for q in (0.06, 0.18)]
    return join(boards).paint('dirt', patchy(0.2, 0.5, 5) * 0.6), join(irons).material('steel', 'iron')


def calendar() -> Shape:
    """From the oil company, as every year. The days that are over have been struck out with a grease pencil."""
    w, h = 0.27, 0.43
    # Its points lie between the days, so that no day darkens the page.
    rows = (0.215, 0.1705, 0.1395, 0.1085, 0.0465, 0.012, -0.215)
    back = Shape.grid(np.array([[(x, 0.0, z) for z in rows] for x in (-w / 2, -0.0515, 0.0515, w / 2)]))
    showing(back, (0, 1, 0))
    picture = face(rect(w - 0.03, 0.2, 0.0), 0.0006).move(0, 0, -0.095).material('paper', 'turquoise')
    fruit = [p.move(0.004, 0.0012, -0.085).wear(bare=0) for p in _quince(0.13)]
    parts = [
        back.material('paper', 'paper'), picture, *fruit,
        ink('AYVA YAĞ', 0.026, 'slab', fine=0.4, y=0.0012).move(0, 0, -0.178).material('paper', 'cream'),
        ink('EYLÜL', 0.024, 'slab', fine=0.4, y=0.0008).move(0, 0, 0.03).material('paper', 'tomato')
    ]
    boxes, marks = [], []
    for day in range(30):
        i = day + 2
        x, z = (i % 7 - 3) * 0.034, 0.062 + (i // 7) * 0.031
        boxes.append(face(rect(0.022, 0.018, 0.0), 0.0008).move(x, 0, z).material('paper', 'pink' if i % 7 == 6 else 'chalk'))
        if day < 12 and day != 8:
            marks.append(face(stroke([(x - 0.0085, -z - 0.006), (x + 0.0085, -z + 0.006)], 0.0032), 0.0014))
    parts += [join(boxes), join(marks).material('paper', 'ink')]
    shape = join(parts).warp(lambda p: p + np.outer(0.05 * np.clip((p[:, 2] - 0.12) / 0.095, 0, 1)**2 *
                                                    (0.55 + p[:, 0] / w) + 0.004, [0, 1, 0]))
    bar = block(w + 0.01, 0.008, 0.016, 0.002).move(0, 0.001, -h / 2).material('sheet', 'zinc')
    loop = wire([(-0.03, 0.006, -h / 2), (0, 0.006, -h / 2 - 0.035), (0.03, 0.006, -h / 2)], 0.002, 4).material('rope', 'wool_cream')
    return join(shape.wear(bare=0, dirt=0.2), bar, loop, nail().move(0, 0, -h / 2 - 0.031))


def nail(long=0.035) -> Shape:
    return turned_([(0.0032, -0.004), (0.0032, long), (0.0075, long), (0.0075, long + 0.002), (0, long + 0.002)],
                   5).turn(x=-7).material('steel', 'iron')


def mirror() -> Shape:
    """For shaving in the morning and for black ears at night. The corner went the day the lift was brought in."""
    w, h = 0.27, 0.36
    frame = cut_out(rect(w, h, 0.0), 0.022, 0.006, [rect(w - 0.056, h - 0.056, 0.0)]).material('wood_painted', 'turquoise')
    glass = face(rect(w - 0.05, h - 0.05, 0.0), 0.011).material('chrome', 'chrome', 1.0).wear(bare=0, dirt=0.25)
    lines = [
        face(stroke(np.array(q), 0.0026, 0.3), 0.0116)
        for q in ([(0.11, 0.035), (0.05, 0.075), (0.02, 0.153)], [(0.05, 0.075), (0.109, 0.12)], [(0.11, 0.035), (0.02,
                                                                                                                  -0.02), (-0.03, -0.09)])
    ]
    photo = join(
        face(rect(0.062, 0.085, 0.0), 0).material('paper', 'white'),
        face(rect(0.052, 0.062, 0.0), 0.0004).move(0, 0, -0.006).material('paper', 'beige'),
        face(
            np.array([(-0.018, -0.024), (0.018, -0.024), (0.014, -0.002), (0.008, 0.002), (0.009, 0.014), (0.0, 0.021), (-0.009, 0.014),
                      (-0.008, 0.002), (-0.014, -0.002)]), 0.0008).move(0, 0, -0.006).material('paper', 'brown'))
    hook = join(
        wire([(-0.07, 0.012, -h / 2 + 0.01), (0, 0.012, -h / 2 - 0.06), (0.07, 0.012, -h / 2 + 0.01)], 0.0022, 4).material('steel', 'zinc'),
        nail().move(0, 0, -h / 2 - 0.056))
    return join(frame, glass,
                join(lines).material('paint', 'grey_dark'),
                photo.wear(bare=0).turn(x=-4, y=9).move(-0.08, 0.0245, 0.125), hook)


def basin() -> Shape:
    """A stone sink that has seen more oil than water, on two irons."""
    w, d, h = 0.46, 0.34, 0.17
    q = lambda k, r: rounded(rect(w * k[0], d * k[1], 0.0), r, 2)
    rows = [(q((0.9, 0.84), 0.05), 0.0), (q((1.0, 1.0), 0.05), 0.045), (q((1.0, 1.0), 0.05), h - 0.012), (q((0.97, 0.97), 0.045), h),
            (q((0.86, 0.84), 0.04), h), (q((0.83, 0.8), 0.04), h - 0.012), (q((0.7, 0.66), 0.04), 0.045), (q((0.2, 0.2), 0.02), 0.03)]
    body = Shape.grid(np.stack([_lift(o, y) for o, y in rows], 1), True, False)
    ends = [
        Shape.from_faces(_lift(rows[0][0], 0), [np.arange(len(rows[0][0]))[::-1]]),
        Shape.from_faces(_lift(rows[-1][0], 0.03), [np.arange(len(rows[0][0]))])
    ]
    body = tidy(join(body, *ends)).project().material('tile', 'white').paint('dirt',
                                                                             near((0, 0.03, 0.02), 0.2) * patchy(0.05, 0.8, 3) * 0.9).paint(
                                                                                 'bare', near((0.2, h, 0.16), 0.05))
    irons = [
        cut_out([(-0.17, -0.03), (0.13, -0.004), (0.13, 0.002), (-0.17, 0.002)], 0.008, 0).aim((1, 0, 0), up='y').move(x, -0.001, 0)
        for x in (-0.15, 0.15)
    ]
    hole = turned_([(0.024, 0.0), (0.021, 0.004), (0.012, 0.002), (0, -0.002)], 9).move(0, 0.031, 0).material('brass', 'brass')
    trap = wire([(0, 0.0, 0), (0, -0.16, 0), (0, -0.25, 0.03), (0, -0.25, -0.07), (0, -0.16, -0.09), (0, -0.5, -0.1)], 0.021, 8, 0.05,
                30).material('rubber', 'grey_cool')
    return join(body, join(irons).material('steel', 'rust'), hole, trap)


def tap() -> Shape:
    """Brass, dripping, its handle replaced by a nut on a bolt."""
    spout = tube(path([(0, 0, 0), (0, 0, 0.06), (0, 0.022, 0.095), (0, 0.008, 0.135), (0, -0.03, 0.145)], 0.018), 0.0105, sides=8, step=1,
                 angle=28)
    bodies = [
        turned_([(0.02, 0), (0.02, 0.01), (0.014, 0.014), (0, 0.014)], 8).aim('z'),
        turned_([(0.016, 0), (0.016, 0.026), (0.01, 0.034), (0.006, 0.055), (0, 0.055)], 8).move(0, 0.008, 0.05)
    ]
    grip = join(block(0.075, 0.011, 0.014, 0.003).turn(y=24).move(0, 0.058, 0.05).material('steel', 'iron'))
    drop = ball(0.0045, 6, wobble=0).move(0, -0.041, 0.1455).material('lens', 'white', 1.0)
    return join(join(spout, *bodies).material('brass', 'brass').wear(bare=1.6), grip, drop)


def soap() -> Shape:
    dish_ = turned_([(0, 0.002), (0.04, 0.002), (0.052, 0.014), (0.05, 0.015), (0.038, 0.005), (0, 0.005)],
                    10).scale(1.2, 1, 0.8).material('sheet', 'zinc')
    bar = limb([(-0.034, 0.016, 0), (0, 0.0165, 0.002), (0.034, 0.0155, 0)], [(0.016, 0.009), (0.022, 0.012), (0.017, 0.009)],
               8).material('paper', 'green', 0.6).paint('dirt',
                                                        patchy(0.012, 0.5, 2) * 0.6)
    return join(dish_, bar)


def towel(long=0.46) -> Shape:
    """Hung up by one corner after a thousand hands."""
    u, v = np.meshgrid(np.linspace(0, 1, 13), np.linspace(0, 1, 8), indexing='ij')
    spread = 0.035 + 0.13 * v**0.8
    x = (u - 0.5) * 2 * spread * (1 + 0.08 * np.sin(v * 5))
    y = 0.02 + 0.022 * np.cos(u * 21 + v * 1.4) * (0.45 + v * 0.6) + 0.014 * (1 - v)
    z = v * long * (1 - 0.3 * np.abs(u - 0.42)**1.3)
    p = np.stack([x, y, z], -1)
    front = Shape.grid(p)
    showing(front, (0, 1, 0))
    shape = front.smooth(80).project().thicken(0.006).material('weave', 'cream').paint('dirt', patchy(0.07, 0.55, 6) * 0.75).wear(bare=0)
    shape.material('weave', 'tomato', where=lambda q, n: (np.abs(q[:, 2] - long * 0.74) < 0.022))
    return join(shape, nail().move(0, 0, 0.002))


def coat() -> Shape:
    """A heavy jacket on a nail by its loop; it has kept the shape of the shoulders."""
    a = np.linspace(0, 2 * np.pi, 19)[:-1]
    #        height below nail, half width, depth, how deep the folds are
    rows = [(0.035, 0.045, 0.03, 0.0), (0.075, 0.075, 0.048, 0.1), (0.115, 0.15, 0.06, 0.1), (0.17, 0.2, 0.075, 0.1),
            (0.3, 0.205, 0.085, 0.15), (0.46, 0.2, 0.08, 0.2), (0.62, 0.21, 0.082, 0.24), (0.78, 0.228, 0.09, 0.28),
            (0.8, 0.224, 0.086, 0.28)]
    ring_ = []
    for h, w, d, f in rows:
        k = 1 + f * np.cos(a * 5 + h * 2.2) * 0.8
        ring_.append(
            np.stack([
                np.cos(a) * w * (1 + 0.12 * f * np.cos(a * 7)) + 0.012 * np.sin(h * 6), 0.012 + np.maximum(0,
                                                                                                           np.sin(a) * d * k + d * 0.62),
                np.full(len(a), h) + 0.012 * np.sin(a * 2 + 1) * (h > 0.7)
            ], 1))
    body = Shape.grid(np.stack(ring_), False, True)
    if (body.face_vectors() * (body.face_centres() - [0, 0.04, 0.4])).sum() < 0:
        body._turn_inside_out()
    parts = [body.smooth(75).project(grain='z')]
    for s in (-1, 1):
        parts.append(
            limb([(s * 0.13, 0.055, 0.135), (s * 0.205, 0.062, 0.2), (s * 0.238, 0.066, 0.36), (s * 0.222, 0.085, 0.52),
                  (s * 0.236, 0.075, 0.67)], [(0.045, 0.052), (0.062, 0.06), (0.052, 0.05), (0.056, 0.048), (0.05, 0.042), (0.052, 0.046)],
                 9))
    collar = [
        cut_out(np.array([(0.004, -0.045), (0.085, -0.1), (0.105, -0.17), (0.04, -0.15), (0.0, -0.21)]) * [s, 1], 0.012, 0.004,
                back=False).turn(x=-6).move(0, 0.083, 0.0) for s in (-1, 1)
    ]
    dark = [face(stroke([(0.0, -0.22), (0.006, -0.48), (-0.004, -0.77)], 0.008), 0.0)]
    cloth = join(*parts).material('felt', 'felt_brown').paint('dirt', between('z', 0.6, 2, 0.4) * 0.5)
    lapel = join(collar).material('vinyl', 'brown')
    find = tree(cloth).ray_cast

    def drape(shape, off):
        shape.v = np.array([[p[0], (find((p[0], 1, p[2]), (0, -1, 0))[0] or (0, 0.05, 0))[1] + off + p[1], p[2]] for p in shape.v.tolist()])
        return shape

    opening = drape(join(dark).dense(0.05), 0.0015).material('felt', 'black')
    buttons = [
        turned_([(0.0135, 0), (0.012, 0.005), (0, 0.004)], 7).move(0.024, (find((0.024, 1, h), (0, -1, 0))[0])[1],
                                                                   h).material('bakelite', 'bakelite_brown') for h in (0.3, 0.42, 0.66)
    ]
    pocket = drape(cut_out([(-0.15, -0.55), (-0.055, -0.565), (-0.055, -0.6), (-0.15, -0.59)], 0.006, 0.002, back=False).dense(0.04),
                   0.0).material('felt', 'felt_brown')
    loop = wire([(-0.02, 0.05, 0.05), (0, 0.028, 0.0), (0.02, 0.05, 0.05)], 0.004, 4).material('rope', 'black')
    return join(cloth, lapel, opening, *buttons, pocket, loop, nail(0.05).move(0, 0, 0.004)).wear(bare=0.2)


def cage() -> Thing:
    """The canary flew off in the spring. The door has been left open for it, and the seed is fresh."""
    r, h = 0.125, 0.2
    base = turned_([(0, 0), (r + 0.004, 0), (r + 0.01, 0.008), (r + 0.01, 0.03), (r + 0.003, 0.034), (r - 0.002, 0.012), (0, 0.01)],
                   16).smooth(40).material('paint', 'mustard')
    bars = []
    for i in range(16):
        a = (i + 0.5) / 16 * 2 * np.pi
        low = 0.03 if i not in (3, 4) else 0.165
        q = [(np.cos(a) * r, low, np.sin(a) * r), (np.cos(a) * r, h, np.sin(a) * r),
             (np.cos(a) * r * 0.72, h + 0.075, np.sin(a) * r * 0.72), (np.cos(a) * 0.012, h + 0.115, np.sin(a) * 0.012)]
        bars.append(tube(Curve(np.array(q)), 0.0021, sides=3, step=1, angle=60))
    rings = [tube(Curve(circle(r).p, True), 0.0026, sides=3, step=1, angle=26).move(0, y, 0) for y in (0.115, h)]
    top = [
        ball(0.013, 7, wobble=0).move(0, h + 0.108, 0),
        tube(Curve(circle(0.022).p, True), 0.003, sides=4, step=1, angle=32).turn(x=90).move(0, h + 0.15, 0)
    ]
    a = (4.0) / 16 * 2 * np.pi
    door = [wire([(0, 0.035, 0), (0, 0.16, 0), (0.085, 0.16, 0), (0.085, 0.035, 0),
                  (0, 0.035, 0)], 0.0024, 3, 0)] + [wire([(x, 0.035, 0), (x, 0.16, 0)], 0.0019, 3) for x in (0.028, 0.057)]
    leaf = join(door).turn(y=-70).move(np.cos(a + 0.36) * r, 0, np.sin(a + 0.36) * r)
    perch = wire([(-r * 0.95, 0.105, 0.012), (r * 0.95, 0.1, -0.02)], 0.0048, 5).material('wood', 'pine')
    swing = join(wire([(-0.03, 0.2, 0), (-0.03, 0.262, 0), (0, 0.305, 0), (0.03, 0.262, 0), (0.03, 0.2, 0)], 0.0018, 3),
                 wire([(-0.038, 0.198, 0), (0.038, 0.202, 0)], 0.004, 4).material('wood', 'pine')).turn(y=28, x=7)
    swing.surface[swing.surface < 0] = perch.surface[0]
    cup = turned_([(0, 0), (0.017, 0), (0.021, 0.026), (0.019, 0.026), (0.015, 0.016), (0, 0.018)],
                  9).move(-0.07, 0.01, 0.05).material('porcelain', 'white')
    seed = [
        ball(0.0022, 4, wobble=0).move(np.cos(q) * w, 0.01,
                                       np.sin(q) * w).material('sponge', 'paper_yellow')
        for q, w in ((0.4, 0.04), (1.7, 0.07), (2.6, 0.05), (4.4, 0.08), (5.3, 0.03))
    ]
    feather = cut_out([(0, 0), (0.007, 0.012), (0.008, 0.034), (0.0, 0.052), (-0.006, 0.032), (-0.005, 0.012)], 0.0015,
                      0).turn(z=9, y=40).move(0.055, 0.012, -0.03).material('hair', 'yellow')
    frame = join(*bars, *rings, *top, leaf).material('brass', 'brass').smooth(80)
    return Thing(join(base, frame, perch, swing, cup, *seed, feather))


def clock() -> Shape:
    """Stopped at ten past two. Sabri says it's right twice a day, which is more than some."""
    r = 0.15
    body = turned_([(0, 0), (r, 0), (r + 0.006, 0.01), (r + 0.004, 0.038), (r - 0.012, 0.047), (r - 0.018, 0.034), (0, 0.034)],
                   22).smooth(40)
    body.material('enamel', 'tomato')
    body.material('enamel', 'cream', where=lambda p, n: (np.hypot(p[:, 0], p[:, 2]) < r - 0.02) & (p[:, 1] > 0.03))
    marks = [
        face(rect(0.006 if i % 3 else 0.011, 0.017 if i % 3 else 0.028, 0.0), 0).move(0, 0.0348, -(r - 0.04)).turn(y=-30 * i)
        for i in range(12)
    ]
    hands = [
        face([(-0.007, -0.02), (0.007, -0.02), (0.004, 0.068), (-0.004, 0.068)], 0.037).turn(y=-65),
        face([(-0.005, -0.024), (0.005, -0.024), (0.0025, 0.1), (-0.0025, 0.1)], 0.0385).turn(y=-61)
    ]
    return join(body, join(*marks, *hands, face(disc(0.009, 8), 0.0395)).material('paint', 'oil_black').wear(bare=0))


def framed() -> Shape:
    """Two men and a car nobody has seen since."""
    w, h = 0.24, 0.18
    frame = cut_out(rect(w, h, 0.0), 0.0095, 0.003, [rect(w - 0.04, h - 0.04, 0.0)]).material('wood', 'walnut', 0.4)
    sky = face(rect(w - 0.041, h - 0.041, 0.0), 0.0055).material('paper', 'beige')
    ground = face([(-w / 2 + 0.0215, -h / 2 + 0.0215), (w / 2 - 0.0215, -h / 2 + 0.0215), (w / 2 - 0.0215, -0.03),
                   (-w / 2 + 0.0215, -0.026)], 0.0056).material('paper', 'grey_warm')
    car = face([(-0.062, -0.045), (0.07, -0.045), (0.072, -0.018), (0.04, -0.012), (0.022, 0.014), (-0.022, 0.014), (-0.034, -0.01),
                (-0.066, -0.016)], 0.0062).material('paper', 'grey_dark')
    wheels = [face(disc(0.011, 9, (x, -0.045)), 0.0065).material('paper', 'ink') for x in (-0.042, 0.046)]
    # The tall one with his arm on the roof, the short one with his cap.
    man = np.array([(-0.012, -0.066), (-0.002, -0.066), (0.0, -0.034), (0.003, -0.066), (0.013, -0.066), (0.015, -0.002), (0.009, 0.006),
                    (-0.009, 0.006), (-0.015, -0.002)])
    men = []
    for x, k, colour in ((-0.08, 1.1, 'charcoal'), (0.084, 0.86, 'brown')):
        men += [
            face(man * k + [x, 0], 0.0068).material('paper', colour),
            face(disc(0.0085, 8, (x, 0.0145 * k)), 0.007).material('paper', 'pine')
        ]
    men.append(face(stroke([(-0.072, 0.0), (-0.052, 0.004), (-0.034, -0.006)], 0.007, 1), 0.0072).material('paper', 'charcoal'))
    men.append(face([(0.073, 0.0145), (0.099, 0.0145), (0.093, 0.0225), (0.077, 0.0225)], 0.0074).material('paper', 'ink'))
    return join(frame, join(sky, ground, car, *wheels, *men).wear(bare=0, dirt=0.15))


def fuse_board() -> Shape:
    """Porcelain fuses and a knife switch on a slab of bakelite. One of the fuses is a nail."""
    slab_ = cut_out(rounded(rect(0.3, 0.42, 0.0), 0.02, 1), 0.026, 0.005, back=False).material('wood_painted', 'grey_dark')
    meter = join(
        turned_([(0.072, 0), (0.072, 0.055), (0.062, 0.066), (0, 0.066)], 12).material('bakelite', 'black'),
        turned_([(0.052, 0.066), (0.048, 0.074), (0, 0.076)], 10).smooth(60).material('lens', 'chalk'),
        face(rect(0.056, 0.016, 0.0), 0.0775).move(0, 0, -0.01).material('paint', 'oil_black'),
        face(rect(0.012, 0.016, 0.0), 0.0779).move(0.022, 0, -0.01).material('paint', 'tomato')).move(-0.055, 0.024, -0.11)
    fuses = []
    for i in range(4):
        x, z = -0.105 + i * 0.055, 0.045
        fuses.append(block(0.042, 0.022, 0.08, 0.005, open_=('-y', )).move(x, 0.025, z).material('porcelain', 'cream'))
        if i != 2:
            fuses.append(
                turned_([(0.017, 0), (0.017, 0.012), (0.011, 0.03), (0, 0.031)],
                        8).move(x, 0.046, z).material('porcelain', 'white' if i else 'cream'))
        else:
            fuses.append(
                join(*[block(0.012, 0.012, 0.006, 0.001).move(x, 0.046, z + d) for d in (-0.024, 0.024)],
                     wire([(x, 0.061, z - 0.034), (x, 0.0605, z + 0.034)], 0.0028, 4)).material('steel', 'iron'))
    knife = join(
        block(0.06, 0.012, 0.13, 0.003).move(0.1, 0.025, -0.1).material('porcelain', 'white'),
        block(0.01, 0.045, 0.006, 0).move(0.1, 0.033, -0.145).material('brass', 'copper'),
        block(0.01, 0.03, 0.012, 0).move(0.1, 0.033, -0.055).material('brass', 'copper'),
        block(0.008, 0.01, 0.12, 0).turn(x=-14).move(0.1, 0.062, -0.1).material('brass', 'copper'),
        turned_([(0.008, 0), (0.012, 0.015), (0.011, 0.045), (0, 0.05)], 7).turn(x=-90).move(0.1, 0.083,
                                                                                             -0.155).material('bakelite', 'black'))
    warn = join(
        face([(-0.03, -0.026), (0.03, -0.026), (0, 0.026)], 0.0268).material('paint', 'yellow'),
        *[p.move(0, 0.0272, 0.004).material('paint', 'oil_black') for p in _bolt_of_light(0.03)]).move(0.1, 0, 0.04)
    note = join(
        face(rect(0.09, 0.04, 0.0), 0.0268).material('paper', 'paper'),
        ink('ELLEME!', 0.013, 'brush', fine=0.3, y=0.0273).material('paper', 'tomato')).turn(y=4).move(-0.02, 0, 0.15)
    return join(slab_, meter, *fuses, knife, warn, note, *[screw(0.009).move(x, 0.026, z) for x in (-0.13, 0.13) for z in (-0.19, 0.19)])


def switch() -> Shape:
    base = turned_([(0.036, 0), (0.036, 0.012), (0.026, 0.02), (0, 0.021)], 12).material('bakelite', 'bakelite_brown')
    lever = block(0.012, 0.03, 0.01, 0.003).turn(x=26).move(0, 0.016, 0).material('bakelite', 'cream')
    return join(base, lever)


def socket() -> Shape:
    base = cut_out(rounded(rect(0.085, 0.085, 0.0), 0.02, 2), 0.026, 0.006, back=False).material('bakelite', 'cream').paint('dirt', 0.35)
    well = face(disc(0.026, 12), 0.0264).material('bakelite', 'bakelite_brown')
    return join(base, well, *[face(disc(0.0045, 6, (x, 0)), 0.0268).material('bakelite', 'black') for x in (-0.011, 0.011)])


def plug() -> Shape:
    return turned_([(0.023, 0), (0.023, 0.012), (0.014, 0.028), (0.009, 0.05), (0, 0.05)], 9).material('bakelite', 'black')


def sheet_of_paper(w, h, colour='paper') -> Shape:
    s = Shape.grid(np.stack(np.meshgrid(np.linspace(-w / 2, w / 2, 4), [0.0], np.linspace(h / 2, -h / 2, 5), indexing='ij'), -1)[:, 0])
    showing(s, (0, 1, 0))
    return s.project().material('paper', colour).wear(bare=0, dirt=0.3)


def drawing(kind: int) -> Shape:
    """The apprentice draws on anything: receipts, boxes, the back of a gasket."""
    pen, w = [], 0.0042
    if kind == 0:     # a car with ears
        lines = [[(-0.07, -0.02), (-0.07, 0.0), (-0.035, 0.005), (-0.02, 0.03), (0.025, 0.03), (0.04, 0.005), (0.075, 0.0), (0.075, -0.02)],
                 [(-0.07, -0.02), (0.075, -0.02)], [(-0.02, 0.03), (-0.032, 0.056), (-0.012, 0.058), (-0.008, 0.03)],
                 [(0.015, 0.03), (0.02, 0.058), (0.038, 0.054), (0.026, 0.03)]]
        rounds = [(-0.04, -0.026), (0.045, -0.026)]
        base = sheet_of_paper(0.2, 0.15, 'paper')
    elif kind == 1:     # an owl on tyres
        lines = [[(-0.03, 0.035), (-0.034, 0.0), (-0.015, -0.02), (0.015, -0.02), (0.034, 0.0), (0.03, 0.035), (0.0, 0.024),
                  (-0.03, 0.035)], [(-0.04, -0.03), (0.04, -0.03)], [(-0.044, -0.045), (0.043, -0.044)], [(-0.04, -0.06), (0.04, -0.06)]]
        rounds = [(-0.014, 0.01), (0.014, 0.01)]
        base = sheet_of_paper(0.13, 0.17, 'paper_yellow')
    else:     # a list of noises
        lines = [[(-0.05, 0.05 - 0.022 * i), (-0.02, 0.054 - 0.022 * i), (0.0, 0.049 - 0.022 * i),
                  (0.05 - 0.013 * (i % 3), 0.052 - 0.022 * i)] for i in range(5)] + [[(-0.05, -0.062), (0.04, -0.058)]]
        rounds = []
        base = sheet_of_paper(0.14, 0.18, 'blue_pale')
    pen = [face(stroke(q, w), 0.0008) for q in lines]
    pen += [cut_out(disc(0.013, 9, q), 0.0009, 0, [disc(0.009, 9, q)], back=False) for q in rounds]
    shape = join(base, join(pen).material('paper', 'ink').wear(bare=0))
    h = -shape.low[2]
    return join(shape.warp(lambda p: p + np.outer(0.001 + 0.7 * np.clip(p[:, 2] + h * 0.2, 0, 1)**2 * (1 + p[:, 0] * 6), [0, 1, 0])),
                turned_([(0.0065, 0.001), (0.0065, 0.004), (0, 0.005)], 6).move(0, 0, -h + 0.014).material('paint', 'tomato'))


# --- what stands on the floor --------------------------------------------------------------------------------------


def tyre_worn(r=0.3, width=0.165, rim=0.185, seed=0, sides=18) -> Shape:
    """Bald, three grooves left. Lies on y = 0."""
    h, g = width, 0.007
    wall = r - rim
    line = [(rim, h * 0.12), (rim + wall * 0.3, 0.0), (r - wall * 0.2, h * 0.04), (r - 0.004, h * 0.16), (r, h * 0.36), (r - g, h * 0.38),
            (r - g, h * 0.42), (r + 0.001, h * 0.44), (r + 0.001, h * 0.56), (r - g, h * 0.58), (r - g, h * 0.62), (r, h * 0.64),
            (r - 0.004, h * 0.84), (r - wall * 0.2, h * 0.96), (rim + wall * 0.3, h), (rim, h * 0.88)]
    body = lathe(line, 0, sides, closed=True, wobble=0.004, seed=seed).smooth(48).material('rubber', 'rubber')
    return body.paint('dirt', patchy(0.12, 0.6, seed) * 0.5)


def wheel_rim(r=0.185, width=0.15) -> Shape:
    line = [(0.03, 0.022), (0.07, 0.027), (0.085, 0.047), (0.12, 0.042), (0.15, 0.012), (r - 0.004, 0.0), (r + 0.012, 0.0),
            (r + 0.012, 0.006), (r - 0.002, 0.012), (r - 0.018, 0.04), (r - 0.018, 0.11), (r + 0.012, width), (r + 0.004, width + 0.003),
            (r - 0.026, 0.108), (r - 0.026, 0.034), (0.15, 0.026), (0.12, 0.054), (0.085, 0.06), (0.07, 0.04), (0.03, 0.034)]
    return turned_(line, 15, closed=True).smooth(50).material('paint', 'cream').wear(bare=2)


def cushion_knitted() -> Shape:
    """Melek Hanım's: in colours that argue."""
    s = cushion(0.37, 0.37, 0.12, piping=0, points=4, seed=3).material('knit', 'tomato')
    for k, colour in ((0.05, 'mustard'), (0.095, 'turquoise'), (0.14, 'purple')):
        s.material('knit', colour, where=lambda p, n, k=k: np.maximum(np.abs(p[:, 0]), np.abs(p[:, 2])) < 0.185 - k)
    return s.wear(bare=0)


def oil_drum() -> Shape:
    """Two hundred litres, with a barrel pump and a puddle that has been spreading since spring."""
    r, h = 0.285, 0.86
    line = [(0, 0.012), (r - 0.012, 0.012), (r - 0.004, 0.0), (r + 0.004, 0.004), (r, 0.022), (r, h * 0.31), (r + 0.011, h * 0.33),
            (r, h * 0.35), (r, h * 0.64), (r + 0.011, h * 0.66), (r, h * 0.68), (r, h - 0.022), (r + 0.004, h - 0.004), (r - 0.004, h),
            (r - 0.012, h - 0.014), (0, h - 0.016)]
    body = lathe(line, 0, 20, wobble=0.003).smooth(50).material('paint', 'sanayi_blue')
    body.material('paint', 'mustard', where=lambda p, n:
                  (p[:, 1] > h * 0.35) & (p[:, 1] < h * 0.64) & (np.hypot(p[:, 0], p[:, 2]) > r * 0.9))
    body.dent((0.2, h * 0.5, 0.2), 0.16, 0.028).paint('dirt', patchy(0.2, 0.5, 4) * 0.6)
    words = wrap(join(ink('AYVA', 0.09, 'slab', fine=0.4),
                      ink('MOTOR YAĞI · 200 L', 0.03, 'plate', fine=0.3).move(0, 0, 0.085)),
                 r + 0.002).move(0, h * 0.51, 0).material('paint', 'oil_black', clean=True)
    drip = [
        face(stroke(q, w, 0.6), 0)
        for q, w in (([(0.02, 0), (0.024, -0.14), (0.018, -0.33)], 0.016), ([(0.05, 0), (0.05, -0.09), (0.055, -0.16)], 0.01))
    ]
    drip = wrap(join(drip), r + 0.0045).turn(y=78).move(0, h - 0.02, 0).material('resin', 'oil_old')
    top = h - 0.016
    pump = [
        turned_([(0.03, 0), (0.03, 0.02), (0.019, 0.026), (0.019, 0.3), (0.028, 0.305), (0.028, 0.335), (0.008, 0.34), (0.008, 0.42),
                 (0, 0.42)], 10).move(0.1, top, 0.09).material('paint', 'tomato'),
        wire([(0.1, top + 0.25, 0.09), (0.16, top + 0.25, 0.15), (0.232, top + 0.24, 0.225), (0.236, top + 0.18, 0.23)], 0.0125, 7,
             0.03).material('steel', 'zinc'),
        wire([(0.06, top + 0.415, 0.05), (0.14, top + 0.415, 0.13)], 0.0095, 6).material('steel', 'iron')
    ]
    bung = hex_head(0.03).move(-0.14, top, -0.08)
    return join(body, words, drip, *pump, bung)


def measuring_jug() -> Shape:
    body = turned_([(0, 0.002), (0.05, 0.0), (0.054, 0.004), (0.05, 0.1), (0.032, 0.14), (0.034, 0.165), (0.032, 0.165), (0.029, 0.14),
                    (0.0, 0.1)], 13, wobble=0.001).material('sheet', 'zinc')
    lip = tube(spline([(0.028, 0.15, 0), (0.06, 0.18, 0), (0.105, 0.2, 0)]), 0.013, sides=7, step=1,
               angle=30).taper(0.7, 'x').material('sheet', 'zinc')
    grip = sweep(rect(0.016, 0.004, 0.0), spline([(-0.031, 0.158, 0), (-0.075, 0.155, 0), (-0.09, 0.1, 0), (-0.05, 0.05, 0)]), up='z',
                 step=1, angle=30, edge=0).material('sheet', 'zinc')
    return join(body, lip, grip).paint('wet', patchy(0.04, 0.6, 2)).wear(bare=1.4)


def compressor() -> Shape:
    """On two wheels and one wooden leg. When it runs, the old man whispers."""
    r, long = 0.17, 0.78
    tank = turned_([(0, 0), (r * 0.6, 0.014), (r * 0.93, 0.06), (r, 0.1), (r, long - 0.1), (r * 0.93, long - 0.06), (r * 0.6, long - 0.014),
                    (0, long)], 18).smooth(60).turn(z=-90).move(-long / 2, 0, 0).dense(0.3)
    tank.dent((0.18, 0.05, 0.165), 0.11, 0.016)
    y0 = 0.335
    parts = [
        tank.move(0, y0, 0).material('paint', 'orange').paint('dirt',
                                                              patchy(0.16, 0.5, 5) * 0.6),
        weld_line(r, -long / 2 + 0.1, y0),
        weld_line(r, long / 2 - 0.1, y0)
    ]
    bed = cut_out(rect(0.56, 0.2, 0.0), 0.01, 0.002).move(0, y0 + r + 0.018, 0).material('paint', 'orange')
    feet = [block(0.03, 0.05, 0.16, 0.003, open_=('-y', 'y')).move(x, y0 + r - 0.026, 0).material('paint', 'orange') for x in (-0.22, 0.22)]
    top = y0 + r + 0.028
    # The pump: a finned cylinder on a round case, with a head.
    case = turned_([(0, 0), (0.062, 0), (0.066, 0.02), (0.066, 0.1), (0.055, 0.115), (0, 0.115)],
                   10).turn(x=90).move(-0.15, top + 0.068, -0.055).material('cast', 'iron')
    fins_ = []
    for i in range(4):
        fins_ += [(0.041, i * 0.025), (0.041, i * 0.025 + 0.012), (0.058, i * 0.025 + 0.013), (0.058, i * 0.025 + 0.023)]
    barrel = turned_([(0, 0), *fins_, (0.045, 0.1), (0.045, 0.106), (0.059, 0.108), (0.059, 0.134), (0.05, 0.14), (0, 0.14)],
                     10).move(-0.15, top + 0.125, 0).material('cast', 'aluminium')
    motor = turned_([(0, 0), (0.03, 0.0), (0.062, 0.02), (0.07, 0.03), (0.07, 0.17), (0.06, 0.182), (0.06, 0.2), (0, 0.202)],
                    14).turn(x=90).move(0.13, top + 0.08, -0.105).material('paint', 'green_dark')
    ribs = [
        block(0.007, 0.012, 0.13, 0.002, open_=('-y', )).move(0, 0.068, 0).turn(z=k).move(0.13, top + 0.08,
                                                                                          -0.005).material('paint', 'green_dark')
        for k in (-70, -42, -14, 14, 42, 70)
    ]
    legs = block(0.12, 0.022, 0.1, 0.003).move(0.13, top - 0.002, 0).material('paint', 'green_dark')
    wheel = lathe([(0.012, 0), (0.024, 0), (0.024, 0.008), (0.088, 0.008), (0.092, 0.0), (0.105, 0.0), (0.105, 0.024), (0.012, 0.024)], 0,
                  14, closed=True, wobble=0).turn(x=90).move(-0.15, top + 0.09, 0.068).material('cast', 'iron')
    small = turned_([(0, 0), (0.036, 0), (0.028, 0.012), (0.036, 0.024), (0, 0.024)], 12).turn(x=90).move(0.13, top + 0.08,
                                                                                                          0.112).material('cast', 'iron')
    belt_ = v_belt(Curve(belt_line([(-0.15, top + 0.09, 0.104), (0.13, top + 0.08, 0.034)]).p + [0, 0, 0.08], True), 0.014, 0.011,
                   (0, 0, 1))
    # Only half a guard: the other half is a piece of chicken wire.
    guard = [
        tube(Curve(belt_line([(-0.15, top + 0.09, 0.125), (0.13, top + 0.08, 0.055)]).p + [0, 0, z], True), 0.0045, sides=3, step=0.4,
             angle=30) for z in (0.055, 0.115)
    ]
    mesh = [
        wire([(x, top + 0.09 - h_, 0.116), (x + 0.03, top + 0.09 + h_, 0.116)], 0.0022, 3)
        for x, h_ in ((-0.24, 0.07), (-0.19, 0.108), (-0.13, 0.115), (-0.07, 0.1), (-0.01, 0.085), (0.05, 0.07), (0.11, 0.056))
    ]
    pipe_ = wire([(-0.15, top + 0.25, 0), (-0.15, top + 0.285, 0), (-0.03, top + 0.285, -0.05), (-0.03, y0 + r - 0.01, -0.05)], 0.0095, 6,
                 0.03).material('brass', 'copper')
    gauge = [
        turned_([(0.032, 0), (0.032, 0.018), (0.027, 0.018), (0.026, 0.014), (0, 0.014)], 12).aim(
            (0.3, 0.25, 1)).move(0.33, y0 + r + 0.05, 0.02).material('brass', 'brass'),
        face(disc(0.026, 12), 0.0145).aim((0.3, 0.25, 1)).move(0.33, y0 + r + 0.05, 0.02).material('paper', 'white'),
        face([(-0.002, 0), (0.002, 0), (0.0, 0.021)], 0.0155).turn(y=50).aim((0.3, 0.25, 1)).move(0.33, y0 + r + 0.05,
                                                                                                  0.02).material('paint', 'tomato'),
        wire([(0.33, y0 + r - 0.012, 0.0), (0.33, y0 + r + 0.05, 0.015)], 0.008, 6).material('brass', 'brass')
    ]
    tyres = [
        join(
            lathe([(0.05, 0), (0.075, -0.004), (0.095, 0.006), (0.098, 0.024), (0.095, 0.042), (0.075, 0.052), (0.05, 0.048)], 0, 12,
                  closed=True, wobble=0).smooth(50).material('rubber', 'rubber'),
            turned_([(0, 0.004), (0.052, 0.008), (0.052, 0.04), (0.02, 0.045), (0, 0.055)],
                    12).material('paint', 'cream')).turn(x=90 * s).move(-0.25, 0.098, s * 0.17) for s in (-1, 1)
    ]
    axle = wire([(-0.25, 0.098, -0.19), (-0.25, 0.098, 0.19)], 0.011, 6).material('steel', 'iron')
    struts = [
        cut_out([(-0.03, 0), (0.03, 0), (0.05, 0.12), (-0.05, 0.12)], 0.01, 0).aim('z').move(-0.25, 0.09, z).material('paint', 'orange')
        for z in (-0.1, 0.09)
    ]
    peg = block(0.075, 0.18, 0.07, 0.008).turn(z=2).move(0.27, 0, 0).material('wood', 'pine')
    handle = wire([(0.36, y0 + 0.02, -0.12), (0.5, y0 + 0.13, -0.12), (0.5, y0 + 0.13, 0.12), (0.36, y0 + 0.02, 0.12)], 0.0115, 6,
                  0.03).material('paint', 'orange')
    return join(*parts, bed, *feet, case, barrel, motor, *ribs, legs, wheel, small, belt_,
                join(*guard, *mesh).material('steel', 'zinc'), pipe_, *gauge, *tyres, axle, *struts, peg, handle).wear(bare=1.5)


def weld_line(r: float, x: float, y: float) -> Shape:
    return lathe([(r - 0.001, 0), (r + 0.005, 0.005), (r - 0.001, 0.011)], 0, 18,
                 wobble=0.0006).turn(z=-90).move(x, y, 0).material('cast', 'rust')


def trolley_jack() -> Shape:
    """Low, long and heavy, its handle thrown back like an arm."""
    side = np.array([(-0.3, 0.035), (0.27, 0.03), (0.3, 0.05), (0.29, 0.095), (0.1, 0.13), (-0.22, 0.12), (-0.31, 0.075)])
    parts = [cut_out(side, 0.012, 0.002).aim('z').move(0, 0, s * 0.098 - 0.006) for s in (-1, 1)]
    parts.append(block(0.2, 0.012, 0.2, 0.002).move(0.15, 0.06, 0))
    red = join(parts).material('paint', 'tomato')
    arm = [
        limb([(0.15, 0.095, z), (-0.05, 0.15, z), (-0.245, 0.19, z)], [(0.012, 0.026), (0.012, 0.03), (0.012, 0.02)], 6)
        for z in (-0.045, 0.045)
    ]
    arm = join(*arm, block(0.03, 0.02, 0.1, 0.003).move(-0.12, 0.15, 0)).material('paint', 'grey_dark')
    saddle = join(
        turned_([(0, 0), (0.03, 0), (0.036, 0.012), (0.054, 0.018), (0.054, 0.034), (0.046, 0.034), (0.044, 0.026), (0, 0.024)], 12),
        *[block(0.016, 0.012, 0.012, 0.002).move(0.048, 0.032, 0).turn(y=k * 90 + 45) for k in range(4)]).move(-0.255, 0.19,
                                                                                                               0).material('cast', 'iron')
    ram = turned_([(0, 0), (0.034, 0), (0.034, 0.17), (0.022, 0.175), (0.022, 0.24), (0, 0.24)],
                  10).turn(z=82).move(0.27, 0.075, 0).material('steel', 'steel')
    big = [
        turned_([(0, 0), (0.05, 0), (0.054, 0.006), (0.054, 0.03), (0.05, 0.036), (0.016, 0.037), (0, 0.04)],
                12).turn(x=90 * s).move(-0.245, 0.054, s * 0.106).material('cast', 'iron') for s in (-1, 1)
    ]
    small = [
        join(
            turned_([(0, 0), (0.034, 0), (0.034, 0.024), (0, 0.024)], 10).turn(x=90).move(0, 0.034, -0.012).material('cast', 'iron'),
            block(0.02, 0.05, 0.044, 0.003).move(0.0, 0.05, 0).material('paint', 'grey_dark')).move(0.29, 0, s * 0.112) for s in (-1, 1)
    ]
    a, b = np.array([0.24, 0.1, 0]), np.array([0.62, 0.86, 0.03])
    way = b - a
    handle = [
        wire([a, a + way * 0.55], 0.018, 7).material('paint', 'tomato'),
        wire([a + way * 0.5, b], 0.0145, 7).material('steel', 'zinc'),
        wire([a + way * 0.84, b + way * 0.012], 0.021, 8).material('rubber', 'black'),
        wire([a + way * 0.97 + [0, 0, -0.1], a + way * 0.97 + [0, 0, 0.1]], 0.011, 6).material('steel', 'zinc')
    ]
    yoke = block(0.06, 0.05, 0.11, 0.006).move(0.24, 0.075, 0).material('cast', 'iron')
    return join(red, arm, saddle, ram, *big, *small, *handle, yoke).paint('wet', near((0.2, 0.1, 0), 0.1) * 0.7).wear(bare=1.6)


def broom() -> Shape:
    """Grass broom, worn slanted, because he always sweeps towards the drain."""
    parts = [wire([(0, 0.24, 0), (0.012, 0.8, 0.008), (0, 1.36, 0)], 0.0125, 6, 'soft').material('wood', 'pine').wear(bare=1.4)]
    rng = chance('broom')
    for i in range(19):
        u, v = rng.uniform(-1, 1), rng.uniform(-1, 1)
        foot = np.array([u * 0.15, max(0.0, 0.035 + u * 0.034 + rng.uniform(-0.012, 0.012)), v * 0.034 + 0.02 * u])
        neck, head = np.array([u * 0.062, 0.2, v * 0.022]), np.array([u * 0.024, 0.335, v * 0.018])
        parts.append(
            limb([foot, neck, head], [(0.017, 0.01), (0.016, 0.011), (0.006, 0.006)],
                 4).material('rope', ('paper_yellow', 'mustard', 'beige')[i % 3]))
    for y, w, d in ((0.2, 0.083, 0.036), (0.245, 0.064, 0.032), (0.3, 0.045, 0.029)):
        parts.append(lathe([(1, -0.0055), (1.06, 0), (1, 0.0055)], 0, 12, wobble=0).scale(w, 1, d).move(0, y, 0).material('rope', 'tomato'))
    return join(parts)


def dustpan() -> Shape:
    """Cut from an oil tin; you can still read half a word."""
    pan = np.array([[(-0.135, 0.045, 0.1), (-0.13, 0.002, 0.1), (0.13, 0.002, 0.1), (0.135, 0.045, 0.1)],
                    [(-0.125, 0.06, -0.09), (-0.12, 0.004, -0.085), (0.12, 0.004, -0.085), (0.125, 0.06, -0.09)]])
    sheet = Shape.grid(pan)
    showing(sheet, (0, 1, 0))
    back = Shape.from_faces(np.array([(-0.125, 0.06, -0.09), (-0.12, 0.004, -0.085), (0.12, 0.004, -0.085), (0.125, 0.06, -0.09)]),
                            [[0, 1, 2, 3]])
    body = join(sheet, back).project().thicken(0.003).material('sheet', 'zinc')
    word = ink('AYV', 0.075, 'slab', fine=0.4,
               y=0.0045).move(0.01, 0, 0.01).material('paint', 'mustard').wear(bare=1).paint('bare', patchy(0.04, 0.5, 3))
    grip = wire([(0, 0.04, -0.085), (0, 0.055, -0.13), (0, 0.075, -0.27)], 0.0115, 6, 0.03).material('wood', 'pine')
    return join(body, word, grip)


def ladder(high=2.1, foot=0.44, top=0.32) -> Shape:
    """Home-made. Every rung is from a different ladder."""
    parts = []
    for s in (-1, 1):
        rail = block(0.045, high, 0.065, 0.006, (0, 6, 0), wobble=0.006, seed=s + 3)
        rail.warp(lambda p, s=s: p + np.outer(s * (foot + (top - foot) * p[:, 1] / high) / 2, [1, 0, 0]))
        parts.append(rail.material('wood', 'pine'))
    rng = chance('rungs')
    for i in range(7):
        y = 0.24 + i * 0.275 + rng.uniform(-0.012, 0.012)
        w = foot + (top - foot) * y / high
        if i == 3:
            r = wire([(-w / 2 - 0.02, y + 0.02, 0), (w / 2 + 0.02, y + 0.014, 0)], 0.0135, 6).material('steel', 'zinc')
        elif i % 2:
            r = wire([(-w / 2 - 0.03, y + 0.02, 0), (0, y + 0.016, 0), (w / 2 + 0.03, y + 0.02, 0)], 0.017, 6).material('wood', 'oak')
        else:
            r = block(w + 0.05, 0.046, 0.024, 0.005,
                      seed=i).turn(z=rng.uniform(-1.2, 1.2)).move(0, y, 0.038).material('wood', ('oak', 'walnut', 'pine', 'oak')[i // 2])
            r = join(r, *[screw(0.0085).aim('z').move(sx * (w / 2 - 0.0), y + 0.022, 0.05) for sx in (-1, 1)])
        parts.append(r.paint('bare', near((0, y + 0.045, 0.03), 0.13) * 0.8))
    splash = join([
        face(jagged((0, 0), 0.03, 0.05, k, 0.2, 9), 0).aim('z').move(-0.19, y, 0.0335) for k, y in ((1, 0.72), (2, 1.02), (4, 0.38))
    ]).material('paint', 'turquoise')
    return join(*parts, splash)


def stove() -> Thing:
    """The bucket stove: cold since April, and used as a shelf. Its pipe is in the room's own drawing."""
    parts = []
    for a in (0.8, 2.35, 3.95, 5.5):
        parts.append(
            limb([(np.cos(a) * 0.2, 0.14, np.sin(a) * 0.2), (np.cos(a) * 0.225, 0.07, np.sin(a) * 0.225),
                  (np.cos(a) * 0.255, 0.0, np.sin(a) * 0.255)], [(0.02, 0.014), (0.014, 0.012), (0.02, 0.011)], 6).material('cast', 'iron'))
    body = turned_([(0, 0.13), (0.215, 0.13), (0.225, 0.14), (0.225, 0.165), (0.205, 0.175), (0.2, 0.2), (0.205, 0.44), (0.2, 0.62),
                    (0.215, 0.632), (0.228, 0.64), (0.228, 0.665), (0.21, 0.675), (0, 0.678)], 20, wobble=0.002).smooth(48)
    body.material('enamel', 'brown').material('cast', 'iron', where=lambda p, n: (p[:, 1] > 0.628) | (p[:, 1] < 0.178))
    rings = [
        lathe([(r0, 0.676), (r0 + 0.009, 0.684), (r0 + 0.018, 0.676)], 0, 16, wobble=0).material('cast', 'iron') for r0 in (0.07, 0.125)
    ]
    door = cut_out(rounded(rect(0.17, 0.15, 0.0), 0.025, 2), 0.018, 0.004)
    door = join(
        door.material('cast', 'iron'),
        *[face(stadium(0.075, 0.011), 0.0185).move(0, 0, z).material('resin', 'soot') for z in (-0.028, 0.0, 0.028)],
        turned_([(0.005, 0), (0.005, 0.02), (0.012, 0.025), (0.011, 0.045), (0, 0.047)], 7).move(0.066, 0.016,
                                                                                                 0).material('brass', 'brass'))
    frame = cut_out(rounded(rect(0.2, 0.18, 0.0), 0.03, 2), 0.02, 0.004,
                    [rounded(rect(0.16, 0.14, 0.0), 0.02, 2)]).aim('z').move(0, 0.4, 0.192).material('cast', 'iron')
    dark = face(rect(0.165, 0.145, 0.0), 0).aim('z').move(0, 0.4, 0.2045).material('resin', 'soot')
    ajar = door.move(0.088, 0, 0).aim('z').turn(y=-48).move(-0.088, 0.4, 0.213)
    ash = join(
        block(0.18, 0.06, 0.04, 0.005).move(0, 0.225, 0.19),
        turned_([(0.004, 0), (0.004, 0.012), (0.011, 0.017), (0, 0.024)], 6).aim('z').move(0, 0.255, 0.21)).material('cast', 'iron')
    collar = turned_([(0.062, 0), (0.062, 0.03), (0.0, 0.03)], 12).move(0, 0.672, -0.135).material('sheet', 'iron')
    burnt = body.paint('dirt', near((0, 0.52, 0.2), 0.17) * 0.8)
    return Thing(join(burnt, *parts, *rings, frame, dark, ajar, ash, collar))


def stove_pipe(points, r=0.056) -> Shape:
    """Tin pipe in lengths pushed into each other, with folded elbows."""
    p = [np.asarray(q, float) for q in points]
    parts = []
    for i, (a, b) in enumerate(zip(p, p[1:])):
        d = (b - a) / np.linalg.norm(b - a)
        start = a + d * (r * 1.7 if i else 0)
        stop = b - d * (r * 1.7 if i < len(p) - 2 else 0)
        long = np.linalg.norm(stop - start)
        count = max(1, int(round(long / 0.62)))
        for k in range(count):
            piece = turned_([(r, 0), (r, long / count - 0.03), (r * 1.06, long / count - 0.022), (r * 1.06, long / count)], 12,
                            wobble=0.0012, seed=i * 5 + k)
            parts.append(piece.aim(d).move(start + d * long / count * k))
        if i < len(p) - 2:
            e = (p[i + 2] - b) / np.linalg.norm(p[i + 2] - b)
            corner = path([b - d * r * 1.75, b, b + e * r * 1.75], r * 1.3)
            t_ = np.linspace(0, 1, 6)
            pos, side, up, fwd = corner.frames(t_)
            sections = np.stack([disc(r * (1.09 if k % 2 else 1.02), 12) for k in range(6)])
            parts.append(skin_along(sections, pos, side, up, fwd, False, caps=False).smooth(25))
    return join(parts).smooth(45).material('sheet', 'iron').paint('dirt', patchy(0.15, 0.5, 6) * 0.7)


def teapots() -> Shape:
    """One pot on the other: water below, tea above. Its lid is a jam-jar lid."""

    def pot(r, h, colour):
        body = turned_([(0, 0.0), (r * 0.8, 0.0), (r, h * 0.3), (r * 0.96, h * 0.6), (r * 0.7, h * 0.92), (r * 0.66, h),
                        (r * 0.6, h * 0.98), (0, h * 0.97)], 12).smooth(55).material('enamel', colour)
        beak = tube(spline([(r * 0.85, h * 0.35, 0), (r * 1.35, h * 0.5, 0), (r * 1.6, h * 0.92, 0)]), r * 0.16, sides=6, step=1,
                    angle=24).taper(0.65, 'x').material('enamel', colour)
        grip = wire([(-r * 0.75, h * 0.86, 0), (-r * 1.45, h * 0.85, 0), (-r * 1.5, h * 0.4, 0), (-r * 0.92, h * 0.28, 0)], 0.0065, 5,
                    0.02).material('bakelite', 'black')
        return join(body, beak, grip)

    low, high = pot(0.092, 0.13, 'tomato'), pot(0.064, 0.095, 'tomato').turn(y=14).move(0, 0.128, 0)
    lid = join(
        turned_([(0.043, 0), (0.044, 0.009), (0.03, 0.013), (0, 0.013)], 10).material('enamel', 'mustard'),
        turned_([(0.004, 0), (0.011, 0.009), (0, 0.018)], 7).move(0, 0.012, 0).material('bakelite', 'black')).move(0, 0.221, 0)
    return join(low, high, lid).paint('dirt', between('y', -1, 0.03, 0.03) * 0.8)


def extinguisher() -> Shape:
    """Repainted every year by the man at number six. Nobody knows whether there is anything in it."""
    body = turned_([(0, 0), (0.07, 0), (0.076, 0.008), (0.076, 0.36), (0.06, 0.41), (0.024, 0.43), (0.022, 0.455), (0, 0.455)],
                   12).smooth(50).material('enamel', 'tomato')
    label = _label(0.077, 0.8, 0.17, 0.29).material('paper', 'cream')
    words = wrap(ink('YANGIN', 0.026, 'slab', fine=0.3), 0.0778).move(0, 0.235, 0).material('paint', 'tomato')
    head = join(
        block(0.034, 0.036, 0.034, 0.004).move(0, 0.45, 0),
        block(0.022, 0.009, 0.12, 0.002).turn(x=-12).move(0, 0.487, 0.04),
        block(0.022, 0.008, 0.1, 0.002).turn(x=14).move(0, 0.455, 0.045)).material('steel', 'zinc')
    tube_ = wire([(0.014, 0.468, 0), (0.09, 0.46, 0.01), (0.1, 0.3, 0.02), (0.086, 0.16, 0.02)], 0.0095, 6,
                 'soft').material('rubber', 'black')
    horn = turned_([(0.01, 0), (0.024, -0.075), (0.0, -0.07)][::-1], 8).move(0.086, 0.165, 0.02).material('bakelite', 'black')
    strap = [
        lathe([(0.0765, y), (0.0795, y), (0.0795, y + 0.02), (0.0765, y + 0.02)], 0, 12, closed=True, wobble=0).material('steel', 'zinc')
        for y in (0.12, 0.33)
    ]
    back = [block(0.05, 0.02, 0.03, 0.002).move(0, y, -0.088).material('steel', 'zinc') for y in (0.12, 0.33)]
    return join(body, label, words, head, tube_, horn, *strap, *back)


def gazoz_crate() -> Thing:
    """Two full, four empty, one missing: the boy from the tea house keeps count."""
    box_ = crate(0.33, 0.23, 0.15, 4, 'pine', 'KIPIR')
    bottle = turned_([(0, 0.0), (0.03, 0.0), (0.032, 0.006), (0.032, 0.1), (0.026, 0.13), (0.0125, 0.175), (0.0115, 0.21), (0.0145, 0.212),
                      (0.0145, 0.222), (0, 0.222)], 7).smooth(60)
    glass, caps = [], []
    for i, (x, z) in enumerate(((-0.11, -0.055), (-0.035, -0.055), (0.04, -0.055), (0.115, -0.055), (-0.11, 0.045), (0.04, 0.045))):
        k = dict(x=(2, -3, 1, 4, -2, 3)[i], z=(-3, 2, 4, -2, 1, -4)[i])
        glass.append(bottle.copy().turn(**k).move(x, 0.012, z).material('lens', 'green' if i != 3 else 'brown', 0.3))
        if i in (0, 4):
            caps.append(turned_([(0.0155, 0.212), (0.016, 0.224), (0, 0.226)], 9).turn(**k).move(x, 0.012, z).material('sheet', 'mustard'))
    return Thing(join(box_, *caps), bottles=(join(glass), {'draw': 'glass'}))


def cone() -> Shape:
    foot = cut_out(rounded(rect(0.26, 0.26, 0.0), 0.03, 1), 0.022, 0.006, back=False).material('rubber', 'orange')
    body = turned_([(0.098, 0.018), (0.07, 0.15), (0.0665, 0.152), (0.045, 0.27), (0.042, 0.272), (0.02, 0.4), (0.013, 0.4)],
                   12).smooth(50).material('rubber', 'orange')
    body.material('rubber', 'cream', where=lambda p, n: (p[:, 1] > 0.151) & (p[:, 1] < 0.2715))
    return join(foot, body.warp(lambda p: p + np.outer(0.05 * (p[:, 1] / 0.4)**2, [1, 0, 0.3]))).paint('dirt', patchy(0.08, 0.6, 5) * 0.8)


def bucket() -> Shape:
    """Cut from an inner tube and a rim, as they are sold on the market; mended round the handle."""
    body = turned_([(0, 0.0), (0.085, 0.0), (0.094, 0.01), (0.122, 0.2), (0.128, 0.202), (0.128, 0.214), (0.118, 0.214), (0.09, 0.02),
                    (0, 0.016)], 15, wobble=0.004).smooth(45).material('rubber', 'rubber')
    water = face(disc(0.108, 15), 0.13).material('resin', 'oil_old')
    handle = wire([(-0.125, 0.2, 0), (-0.13, 0.25, 0.05), (0, 0.27, 0.115), (0.13, 0.25, 0.05), (0.125, 0.2, 0)], 0.005, 5,
                  'soft').material('steel', 'zinc')
    rag_ = limb([(0.075, 0.13, 0.03), (0.108, 0.215, 0.04), (0.128, 0.216, 0.047), (0.142, 0.1, 0.05), (0.135, 0.035, 0.055)],
                [(0.03, 0.012), (0.034, 0.009), (0.036, 0.009), (0.045, 0.01), (0.05, 0.007)], 7).material('weave', 'rag_grey')
    return join(body, water, handle, rag_)


def cardboard() -> Shape:
    """A box laid flat to lie on: it has the print of a back, in oil."""
    outline = [(-0.36, -0.55), (0.36, -0.53), (0.37, 0.2), (0.35, 0.52), (-0.02, 0.5), (-0.03, 0.42), (-0.05, 0.51), (-0.35, 0.53),
               (-0.37, 0.22)]
    s = cut_out(outline, 0.006, 0).dense(0.12)
    s.warp(lambda p: p + np.outer(
        0.045 * np.clip((np.abs(p[:, 2]) - 0.34) / 0.2, 0, 1)**1.5 *
        (np.sin(p[:, 0] * 9 + 1) * 0.5 + 0.5) + 0.0025 * noise(p, 0.12, 4) + 0.002, [0, 1, 0]))
    s.material('cardboard', 'card')
    back = near((0.02, 0, -0.1), 0.24) + near((0.03, 0, 0.16), 0.17) + near((-0.12, 0, -0.16), 0.13) + near((0.16, 0, -0.17), 0.13)
    s.paint('dirt', back * patchy(0.09, 0.75, 3) * 0.85).paint('wet', back * patchy(0.07, 0.5, 5) * 0.8)
    folds = [face(stroke([(-0.36, z), (0, z + 0.003), (0.36, z - 0.002)], 0.008, 1), 0.0095) for z in (0.24, -0.3)]
    words = join(
        ink('KİRPİ CIVATA', 0.05, 'plate', fine=0.4, y=0.0105).turn(y=90).move(-0.27, 0, 0.0),
        *[p.turn(y=90).move(0.27, 0.0105, 0.02) for p in _hedgehog(0.11)])
    return join(s, join(folds).material('cardboard', 'brown').wear(bare=0), words.material('paint', 'ink').wear(bare=0))


def exhaust() -> Shape:
    """Kept 'because the back half is still good'."""
    line = path([(-1.25, 0.06, 0.0), (-0.72, 0.06, 0.02), (-0.5, 0.13, 0.1), (0.1, 0.13, 0.1), (0.28, 0.06, 0.0), (1.15, 0.06, 0.0)], 0.09)
    pipe_ = tube(line, 0.024, sides=8, step=0.8, angle=24).material('rust', 'rust')
    box_ = sweep(np.stack(
        [np.cos(q := np.arange(12) / 12 * 2 * np.pi) * 0.105, np.sin(q) * 0.066], 1), Curve(np.array([(0.42, 0.066, 0), (0.95, 0.066, 0)])),
                 step=0.3, edge=0.014).material('sheet', 'zinc').dense(0.13).dent((0.7, 0.1, 0.09), 0.09, 0.014)
    box_.material('rust', 'rust', where=lambda p, n: noise(p, 0.16, 5) > 0.15)
    seams_ = [
        lathe([(1.0, 0), (1.06, 0.006), (1.0, 0.012)], 0, 12,
              wobble=0).scale(0.105, 1, 0.066).turn(z=-90, x=0).turn(x=90).move(x, 0.066, 0).material('steel', 'iron') for x in (0.44, 0.92)
    ]
    flange_ = cut_out(lug((0, 0, 0.038), (-0.055, 0, 0.018), (0.055, 0, 0.018)), 0.012, 0.002,
                      [disc(0.02, 8)]).aim('-x').move(-1.25, 0.06, 0).material('steel', 'iron')
    return join(pipe_, box_, *seams_, flange_)


def hanging_belts() -> list[Shape]:
    """Fan belts on nails, each for a car that has long been scrap. Lying with their tops towards -Z."""
    out = []
    for i, (long, wide, th, colour) in enumerate(((0.4, 0.08, 0.012, 'belt'), (0.52, 0.1, 0.014, 'belt'), (0.33, 0.13, 0.011, 'charcoal'),
                                                  (0.46, 0.07, 0.016, 'belt'), (0.28, 0.1, 0.012, 'belt'))):
        p = [(0, 0, 0), (wide * 0.32, 0, 0.05), (wide * 0.5, 0, long * 0.55), (wide * 0.36, 0, long * 0.93), (0, 0, long),
             (-wide * 0.42, 0, long * 0.92), (-wide * 0.5, 0, long * 0.5), (-wide * 0.3, 0, 0.05)]
        c = spline(p, True).move(0, 0.014 + 0.004 * (i % 2), -0.004)
        out.append(join(v_belt(c, 0.014 + 0.002 * (i % 3), th, (0, 1, 0), 22).material('rubber', colour), nail(0.045)))
    return out


def gaskets() -> Shape:
    """Head gaskets as templates: hang them on the wall and you can always cut another."""
    holes = [disc(0.034, 9, (x, 0))
             for x in (-0.12, -0.04, 0.04, 0.12)] + [disc(0.006, 5, (x, y))
                                                     for x in (-0.08, 0.0, 0.08)
                                                     for y in (-0.042, 0.042)] + [disc(0.006, 5, (0.168, 0))]
    big = cut_out(rounded([(-0.18, -0.055), (0.18, -0.055), (0.185, 0.055), (-0.18, 0.055)], 0.012), 0.0025, 0, holes,
                  back=False).turn(y=84).move(0.0, 0.008, 0.165).material('gasket', 'pine')
    ring_ = cut_out(
        lug((0, 0, 0.05), (0.058, 0.03, 0.016), (-0.058, 0.03, 0.016), (0, -0.064, 0.016))[::2], 0.002, 0,
        [disc(0.034, 9)] + [disc(0.006, 5, q) for q in ((0.058, 0.03), (-0.058, 0.03), (0, -0.064))],
        back=False).turn(y=180).move(0.012, 0.014, 0.075).material('gasket', 'grey_warm')
    return join(big, ring_, nail(0.045))


def inspection_lamp() -> Thing:
    """The lamp of the pit: a cage, a hook, a handle bound with tape."""
    grip = turned_([(0, 0), (0.014, 0), (0.0185, 0.012), (0.016, 0.06), (0.019, 0.105), (0.026, 0.11), (0.026, 0.122), (0, 0.122)],
                   9).material('rubber', 'black')
    bars = [
        wire([(np.cos(a) * 0.026, 0.12, np.sin(a) * 0.026), (np.cos(a) * 0.04, 0.155, np.sin(a) * 0.04),
              (np.cos(a) * 0.04, 0.215, np.sin(a) * 0.04), (0, 0.262, 0)], 0.0022, 3) for a in np.arange(6) / 6 * 6.283
    ]
    ring_ = tube(Curve(circle(0.04).p, True), 0.0026, sides=3, step=1, angle=32).move(0, 0.185, 0)
    hook = wire([(0, 0.258, 0), (0, 0.29, 0), (0.02, 0.31, 0), (0.036, 0.294, 0), (0.034, 0.28, 0)], 0.0036, 4, 0.01)
    bulb = turned_([(0.012, 0.12), (0.016, 0.14), (0.027, 0.17), (0.026, 0.19), (0.014, 0.21), (0, 0.213)],
                   9).smooth(70).material('lens', 'glow_warm')
    return Thing(join(grip, join(*bars, ring_, hook).material('steel', 'zinc'), bulb))


def tube_light(long=1.25) -> Thing:
    """Two tubes; one has been dark since spring, but it hums."""
    pan = cut_out(rect(long, 0.13, 0.0), 0.03, 0.008).move(0, 0.03, 0)
    ridge = block(long * 0.97, 0.05, 0.05, 0.008).move(0, 0.052, 0)
    caps = [block(0.03, 0.055, 0.11, 0.005).move(s * (long / 2 - 0.03), -0.012, 0) for s in (-1, 1)]
    body = join(pan, ridge, *caps).material('paint', 'cream').paint('dirt', 0.35)
    one = turned_([(0, 0), (0.0145, 0), (0.0145, long - 0.075), (0, long - 0.075)], 8).turn(z=-90).move(-(long - 0.075) / 2, 0.012, 0)
    lit, dead = one.copy().move(0, 0, 0.033).material('glow', 'glow_cool', glow=True), one.move(0, 0, -0.033).material('lens', 'chalk')
    dead.paint('dirt', (near((-(long / 2 - 0.05), 0.012, -0.033), 0.12) + near((long / 2 - 0.05, 0.012, -0.033), 0.09)))
    return Thing(join(body, dead), lit=lit)


def bare_bulb() -> Thing:
    holder = turned_([(0, 0.128), (0.006, 0.126), (0.011, 0.115), (0.0195, 0.105), (0.0205, 0.062), (0.017, 0.06), (0, 0.06)][::-1],
                     9).material('bakelite', 'bakelite_black')
    glass = turned_([(0, -0.028), (0.02, -0.022), (0.034, 0.0), (0.034, 0.012), (0.022, 0.042), (0.014, 0.062), (0, 0.062)],
                    12).smooth(80).material('glow', 'glow_warm', glow=True)
    return Thing(holder, glass=glass)


def backgammon() -> Shape:
    """Folded up between two afternoons. Vahit can't see the dice, Sabri can't hear them."""
    half = [
        cut_out(rounded(rect(0.4, 0.21, 0.0), 0.008, 1), 0.036, 0.003).move(0, y, 0).material('wood', c, 0.3)
        for y, c in ((0, 'walnut'), (0.0375, 'walnut'))
    ]
    line = cut_out(rect(0.36, 0.17, 0.0), 0.0012, 0, [rect(0.346, 0.156, 0.0)], back=False).move(0, 0.0735, 0).material('wood', 'pine')
    star_ = face(star(0.055, 0.022, 8), 0.0745).material('wood', 'pine')
    clasp = [
        turned_([(0.007, 0), (0.007, 0.006), (0, 0.007)], 6).aim('z').move(x, 0.038, 0.105).material('brass', 'brass')
        for x in (-0.11, 0.11)
    ]
    return join(*half, line, star_, *clasp)


def dice() -> Shape:
    a = block(0.012, 0.012, 0.012, 0.002)
    pips = [face(disc(0.0013, 5, q), 0.0123) for q in ((0, 0), (-0.003, -0.003), (0.003, 0.003))]
    one = join(a.material('bakelite', 'cream'), join(pips).material('paint', 'black').wear(bare=0))
    return join(one, one.copy().turn(y=35).move(0.027, 0, 0.012))


def plant_in_tin() -> Shape:
    """Basil in an olive tin. It gets the last of the tea water and is the healthiest thing in here."""
    tin = round_tin(0.085, 0.17, 'mustard', 'ZEYTİN', 0.03, 'cream', 'green_dark', lid=False, ribs=True, seed=5, sides=14)
    earth = face(jagged((0, 0), 0.158, 0.158, 5, 0.02, 12), 0.15).material('sponge', 'walnut')
    rng = chance('basil')
    leaf = np.array([(0, 0), (0.014, 0.016), (0.013, 0.034), (0, 0.05), (-0.013, 0.034), (-0.014, 0.016)])
    parts = []
    for i in range(7):
        a, r, h = i * 2.4 + rng.uniform(-0.3, 0.3), rng.uniform(0.01, 0.055), rng.uniform(0.08, 0.19)
        foot, head = np.array([np.cos(a) * r * 0.6, 0.15,
                               np.sin(a) * r * 0.6]), np.array([np.cos(a) * r * 2.1, 0.15 + h,
                                                                np.sin(a) * r * 2.1])
        parts.append(wire([foot, head], 0.003, 3).material('sponge', 'olive'))
        for k in range(8):
            t_ = 0.35 + 0.65 * (k // 2) / 3
            at = foot + (head - foot) * t_
            b = a + k * 1.57 + (k // 2) * 0.8
            s = Shape.from_faces(_lift(leaf * rng.uniform(0.8, 1.3), 0), [[0, 1, 5], [1, 2, 4, 5], [2, 3, 4]])
            s.v[[1, 2, 4, 5], 1] += 0.004
            s = join(s, _under(s)).smooth(60)
            parts.append(
                s.turn(x=rng.uniform(5, 38)).turn(y=np.degrees(b)).move(at).material('sponge', 'green' if (i + k) % 3 else 'coolant'))
    return join(tin, earth, *parts).wear(bare=0.6)


def _under(shape: Shape) -> Shape:
    return showing(shape.copy(), (0, -1, 0)).move(0, -0.0008, 0)


def jerry_can() -> Shape:
    outline = rounded([(-0.17, 0), (0.17, 0), (0.17, 0.33), (0.11, 0.41), (-0.17, 0.41)], [0.03, 0.03, 0.03, 0.03, 0.03], 2)
    body = cut_out(outline, 0.14, 0.02).aim('z').move(0, 0, -0.07).material('paint', 'olive')
    press = [
        face(stroke(q, 0.018, 0.8), 0).aim('z').move(0, 0, 0.0706) for q in ([(-0.12, 0.05), (0.12, 0.34)], [(-0.12, 0.34), (0.12, 0.05)])
    ]
    grips = [
        limb([(-0.13, 0.41, z), (-0.1, 0.445, z), (0.02, 0.445, z), (0.05, 0.41, z)], [0.008, 0.01, 0.01, 0.008],
             6).material('paint', 'olive') for z in (-0.042, 0, 0.042)
    ]
    neck = join(
        turned_([(0.027, 0), (0.027, 0.03), (0.033, 0.034), (0.033, 0.052), (0, 0.055)], 9).aim(
            (0.75, 1, 0)).move(0.135, 0.368, 0)).material('steel', 'zinc')
    return join(body, join(press).material('paint', 'green_dark'), *grips, neck).paint('dirt', patchy(0.12, 0.5, 4) * 0.7).wear(bare=1.8)


def gearbox() -> Shape:
    """Waiting on the lower shelf for a customer who emigrated."""
    g = lump(0.02, ('cast', 'aluminium'))
    g.add(turned([(0, 0), (0.13, 0), (0.135, 0.02), (0.085, 0.12), (0, 0.12)]).turn(z=-90).move(-0.24, 0.13, 0))
    g.add(slab(0.24, 0.17, 0.15, 0.03).move(0.0, 0.035, 0)).add(rod((0.1, 0.12, 0), (0.29, 0.115, 0), 0.055, 0.035), r=0.03)
    body = g.shape(380)
    ribs = [block(0.012, 0.16, 0.012, 0.003).move(x, 0.045, 0.076).material('cast', 'aluminium') for x in (-0.07, -0.01, 0.05)]
    lever = join(
        wire([(0.03, 0.2, 0), (0.02, 0.33, 0.01), (0.05, 0.41, 0.01)], 0.008, 6, 'soft').material('steel', 'steel'),
        ball(0.021, 9, wobble=0).move(0.05, 0.4, 0.01).material('bakelite', 'black'))
    bolts = [hex_head(0.0125).aim('-x').move(-0.239, 0.13 + np.sin(a) * 0.115, np.cos(a) * 0.115) for a in (0.5, 2.0, 3.6, 5.2)]
    return join(body, *ribs, lever, *bolts).paint('dirt', patchy(0.1, 0.65, 4) * 0.85).paint('wet', near((0, 0.05, 0.08), 0.13) * 0.7)


def axle_stand() -> Shape:
    legs = [
        cut_out([(-0.018, 0), (0.018, 0), (0.014, 0.28), (-0.014, 0.28)], 0.006,
                0).aim('z').turn(x=-21).move(0, 0, 0.12).turn(y=k * 90 + 45) for k in range(4)
    ]
    base = [block(0.17, 0.022, 0.012, 0.002).move(0, 0.0, 0.085).turn(y=k * 90) for k in range(4)]
    tube_ = turned_([(0.028, 0.2), (0.028, 0.29), (0.02, 0.29), (0.02, 0.38), (0, 0.38)], 9)
    top = cut_out([(-0.055, 0.0), (0.055, 0.0), (0.055, 0.045), (0.038, 0.045), (0.026, 0.02), (-0.026, 0.02), (-0.038, 0.045),
                   (-0.055, 0.045)], 0.05, 0.004).aim('z').move(0, 0.375, -0.025)
    pin = wire([(-0.05, 0.27, 0), (0.05, 0.27, 0), (0.06, 0.24, 0)], 0.006, 5).material('steel', 'steel')
    return join(join(*legs, *base, tube_).material('paint', 'mustard'), top.material('cast', 'iron'), pin).wear(bare=1.6)


def air_hose() -> Shape:
    """Coiled over half a wheel rim, its end lying ready."""
    rng = chance('coil')
    parts = []
    for i in range(4):
        r = 0.135 + 0.012 * (i % 2)
        a = np.linspace(-0.3, 2 * np.pi - 0.3, 24)
        line = np.stack(
            [np.cos(a) * r * 0.93, 0.03 + i * 0.019 + 0.004 * np.sin(a * 2 + i), 0.04 + np.sin(a) * r * rng.uniform(1.15, 1.35) + 0.06], 1)
        parts.append(tube(Curve(line, True), 0.0095, sides=6, step=1, angle=22))
    parts.append(wire([(0.09, 0.05, -0.02), (0.15, 0.06, 0.12), (0.13, 0.05, 0.36), (0.17, 0.045, 0.52)], 0.0095, 6, 'soft'))
    gun = join(limb([(0.17, 0.045, 0.5), (0.175, 0.045, 0.56), (0.18, 0.045, 0.62)], [0.014, 0.017, 0.013], 7),
               wire([(0.18, 0.045, 0.61), (0.13, 0.045, 0.66)], 0.006, 5)).material('cast', 'aluminium')
    hook = [block(0.1, 0.095, 0.012, 0.003).move(0, 0.0, -0.045), block(0.1, 0.012, 0.05, 0.003).move(0, 0.095, -0.055)]
    return join(join(parts).material('rubber', 'tomato', -0.2), gun, *[h.material('sheet', 'zinc') for h in hook])


def shoes() -> Shape:
    """His good ones, put away in the morning under the bench with a newspaper in them."""

    def one(s):
        rows = []
        for z, w, h in ((0.139, 0.006, 0.004), (0.135, 0.022, 0.028), (0.115, 0.044, 0.045), (0.05, 0.05, 0.06), (-0.02, 0.039, 0.078),
                        (-0.08, 0.04, 0.092), (-0.125, 0.034, 0.09), (-0.135, 0.02, 0.08)):
            a = np.linspace(0, np.pi, 7)
            top = np.stack([np.cos(a) * w + s * 0.012 * (z > 0), 0.012 + np.sin(a)**0.7 * h, np.full(7, z)], 1)
            rows.append(top)
        g = Shape.grid(np.stack(rows))
        showing(g, (0, 1, 0))
        sole = cut_out([(-0.03, -0.14), (0.03, -0.14), (0.042, -0.05), (0.052, 0.05), (0.045, 0.12), (0.0, 0.142), (-0.045, 0.12),
                        (-0.052, 0.05), (-0.042, -0.05)], 0.014, 0.003).turn(y=180).move(s * 0.004, 0, 0)
        paper = limb([(0, 0.08, -0.07), (0.004, 0.115, -0.075), (0, 0.125, -0.085)], [0.026, 0.03, 0.012], 6).material('paper', 'paper')
        laces = [block(0.05, 0.004, 0.006, 0).move(0, 0.069 + 0.007 * i, 0.03 - 0.022 * i).material('rope', 'cream') for i in range(3)]
        return join(g.smooth(70).material('vinyl', 'bakelite_brown', 0.5), sole.material('rubber', 'black'), paper, *laces)

    return join(one(1).turn(y=8).move(-0.065, 0, 0), one(-1).turn(y=-5).move(0.06, 0, 0.018))


def office_door(w=0.98, h=2.05) -> Shape:
    """To the back room: panelled, its glass replaced by plywood and a calendar page."""
    leaf = cut_out([(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)], 0.04, 0.004, back=False).material('wood_painted', 'plaster_green')
    panels = [
        cut_out(rect(w - 0.3, ph, 0.0), 0.012, 0.005, back=False).move(0, 0.039, -y).material('wood_painted', 'plaster_green')
        for y, ph in ((0.42, 0.5), (0.95, 0.32))
    ]
    glass = face(rect(w - 0.28, 0.66, 0.0), 0.0408).move(0, 0, -1.56).material('lens', 'paper_yellow')
    bars = [
        block(0.03, 0.02, 0.68, 0.004, open_=('-y', )).move(0, 0.035, -1.56),
        block(w - 0.26, 0.02, 0.03, 0.004, open_=('-y', )).move(0, 0.035, -1.56)
    ]
    frame = [block(0.09, 0.06, h + 0.09, 0.006, (0, 0, 4), open_=('-y', )).move(s * (w / 2 + 0.045), 0, -(h + 0.09) / 2)
             for s in (-1, 1)] + [block(w + 0.18, 0.06, 0.09, 0.006, open_=('-y', )).move(0, 0, -h - 0.045)]
    knob = join(
        turned_([(0.022, 0), (0.02, 0.008), (0.009, 0.012), (0.009, 0.04), (0.027, 0.052), (0.024, 0.075), (0, 0.08)],
                10).move(w / 2 - 0.08, 0.038, -1.02).material('brass', 'brass'))
    words = ink('BÜRO', 0.075, 'brush', fine=0.5, y=0.0525).move(-0.02, 0, -0.95).material('paint', 'sanayi_blue')
    shape = join(leaf, *panels, glass, *[b.material('wood_painted', 'plaster_green') for b in bars + frame], knob, words)
    return shape.paint('dirt', near((w / 2 - 0.1, 0.04, -1.05), 0.26) * 0.8)


def key_board() -> Shape:
    board = cut_out(rounded(rect(0.34, 0.2, 0.0), 0.01, 1), 0.016, 0.004, back=False).material('wood', 'oak')
    parts = [board, ink('ANAHTAR', 0.022, 'plate', fine=0.3, y=0.0165).move(0, 0, -0.07).material('paint', 'cream')]
    for i in range(5):
        x = -0.12 + i * 0.06
        parts.append(wire([(x, 0.012, -0.02), (x, 0.034, -0.02), (x, 0.036, -0.032)], 0.0028, 4).material('brass', 'brass'))
        if i in (0, 1, 3):
            ring_ = tube(Curve(circle(0.011).p, True), 0.0016, sides=3, step=1, angle=50).move(x, 0.026, -0.009)
            key = cut_out(
                np.array([(-0.0035, 0.0), (0.0035, 0.0), (0.0035, 0.034), (0.011, 0.038), (0.012, 0.05), (0, 0.058), (-0.012, 0.05),
                          (-0.011, 0.038), (-0.0035, 0.034), (-0.0035, 0.018), (-0.009, 0.018), (-0.009, 0.006),
                          (-0.0035, 0.006)]) + [0, -0.054], 0.003, 0, back=False).turn(y=(4, -8, 0, 10)[i]).move(x, 0.024, 0.0)
            parts += [
                join(ring_, key).material('steel', 'steel'),
                cut_out(rounded(rect(0.026, 0.044, 0.0), 0.005, 1), 0.003, 0,
                        back=False).turn(y=-14 + 9 * i).move(x + 0.012, 0.02, 0.034).material(('bakelite', 'cardboard', 'bakelite')[i % 3],
                                                                                              ('tomato', 'card', 'turquoise')[i % 3])
            ]
    return join(parts)


def pipe_run(points, r=0.017, colour=('steel', 'zinc'), elbows=True) -> Shape:
    """Screwed water pipe: straight lengths with thick elbows."""
    p = [np.asarray(q, float) for q in points]
    parts = [tube(Curve(np.array([a, b])), r, sides=7, step=1.4) for a, b in zip(p, p[1:])]
    if elbows:
        for a, b, c in zip(p, p[1:], p[2:]):
            d, e = (a - b) / np.linalg.norm(a - b), (c - b) / np.linalg.norm(c - b)
            parts.append(tube(path([b + d * r * 3, b, b + e * r * 3], r * 1.6), r * 1.4, sides=8, step=1, angle=32))
    return join(parts).material(*colour)
