"""Cheap ways of making things, for packs that hold hundreds of them.

The rest of the library spends triangles where you look closely: a real spiral on a bolt, soft edges
on a box. A car has 268 bolts and a shop has a thousand things, so these get along with a tenth.
From arm's length you can't tell; for the one bolt that fills the screen take `bolt`.
"""
import numpy as np

from .chance import chance, noise
from .curves import Curve, area, path, rounded, spline
from .lettering import outlines
from .pack import Pack
from .shape import Shape, join, vec
from .solids import _lift, ball, box, fill, inset, lathe, plate, skin_along, tidy, tube

BARE = ('steel', 'iron')


# --- fasteners: seat at the origin, head up, thread down ------------------------------------------------

def six(flats: float, round_=False) -> np.ndarray:
    a = np.radians(np.arange(6) * 60)
    p = np.stack([np.cos(a), np.sin(a)], 1) * flats / np.sqrt(3)
    return rounded(p, flats * 0.07, 1) if round_ else p


def prism(outline, rows, bottom=True) -> Shape:
    """An outline at several (size, height), listed from the bottom up, closed at both ends."""
    p = np.stack([np.stack([outline[:, 0] * k, np.full(len(outline), y), -outline[:, 1] * k], 1) for k, y in rows], 1)
    ids = np.arange(len(outline))
    ends = [Shape.from_faces(p[:, -1], [ids]), Shape.from_faces(p[:, 0], [ids[::-1]])]
    return join(Shape.grid(p, True, False), *ends[:1 + bottom])


def threaded(size: float, length: float, sides=6, start=0.0, turns=None) -> Shape:
    """A rod going down from y = `start`: a plain shank, then a few grooves you can count."""
    r = size / 2
    turns = turns or (3 if length > 0.029 else 2)
    deep = min(length * 0.82, turns * size * 0.62)
    y = np.linspace(-length, deep - length, turns * 2 + 1)
    line = [(0, y[0]), *[(r * (0.78 if i % 2 == 0 else 1.0), h) for i, h in enumerate(y)], (r, 0)]
    return lathe(line, sides=sides, wobble=0).smooth(80).move(0, start, 0)


def stud(size: float, tall: float) -> Shape:
    """What a nut goes on, standing on y = 0."""
    r, e = size / 2, size * 0.32
    line = [(r, 0), (r, tall - e * 4), (r * 0.8, tall - e * 3), (r, tall - e * 2), (r * 0.8, tall - e), (r * 0.9, tall), (0, tall)]
    return lathe(line, sides=6, wobble=0).smooth(80)


def _washer(r: float, size: float, bore: float) -> Shape:
    return lathe([(r, 0), (r, size * 0.12), (bore, size * 0.21)], sides=9, wobble=0).smooth(30)


def hexed(size=0.008, length=0.0, colour='steel', washer=True) -> Shape:
    """A bolt with a six-sided head, a third too big. Seat at the origin, thread downwards."""
    flats, tall = size * 1.6 * 1.33, size * 0.88
    foot = size * 0.17 if washer else 0
    parts = [prism(six(flats), [(1, foot), (1, foot + tall * 0.76), (0.85, foot + tall)], bottom=False).project()]
    if washer:
        parts.append(_washer(flats * 0.68, size, flats * 0.46))
    if length:
        parts.append(threaded(size, length))
    turn = chance('hexed', size, length, colour).uniform(0, 60)
    return join(parts).material('steel', colour).turn(y=turn)


def nutted(size=0.008, colour='steel', washer=True) -> Shape:
    """A nut on a washer, open in the middle, so that the stud looks through."""
    flats, tall, r = size * 1.6 * 1.33, size * 1.0, size / 2 * 1.03
    foot = size * 0.17 if washer else 0
    o = six(flats)
    round_ = o / np.linalg.norm(o, axis=1)[:, None] * r
    rows = [(o * 0.9, foot), (o, foot + tall * 0.14), (o, foot + tall * 0.8), (o * 0.86, foot + tall), (round_, foot + tall * 0.95),
            (round_, foot + tall * 0.4)]
    p = np.stack([np.stack([q[:, 0], np.full(len(q), y), -q[:, 1]], 1) for q, y in rows], 1)
    parts = [Shape.grid(p, True, False).project()]
    if washer:
        parts.append(_washer(flats * 0.7, size, flats * 0.4))
    return join(parts).material('steel', colour).turn(y=chance('nutted', size, colour).uniform(0, 60))


def slotted(size=0.005, length=0.0, colour='zinc', cross=False) -> Shape:
    """A screw with a round head and a slot, for thin things."""
    wide = size * 1.27
    head = lathe([(wide, 0), (wide, size * 0.35), (wide * 0.72, size * 0.66), (0, size * 0.72)], sides=10, wobble=0).material('steel', colour)
    blades = [box(wide * 1.36, size * 0.46, size * 0.3, r=0, wobble=0).turn(y=a) for a in ((0, 90) if cross else (0,))]
    head = join(head, *[b.move(0, size * 0.28, 0).material('rubber', 'black', clean=True) for b in blades])
    if length:
        head = join(head, threaded(size, length, 6).material('steel', colour))
    return head.turn(y=chance('slotted', size, length).uniform(0, 180))


def clipped(r: float, width=0.011, colour='zinc') -> Shape:
    """A worm-drive clip round a hose that runs along Y; its screw is towards +X."""
    e = 0.0016
    band = lathe([(r - 0.0004, 0), (r + e, 0), (r + e, width), (r - 0.0004, width)], sides=16, wobble=0).smooth(30).move(0, -width / 2, 0)
    house = box(0.0095, width * 1.15, 0.0125, r=0, wobble=0).centre().bevel(0.0016, steps=1).move(r + 0.0052, 0, 0)
    screw = prism(six(0.0098), [(1, 0), (1, 0.004), (0.8, 0.0052)], bottom=False).aim('z').move(r + 0.0058, 0, 0.0062)
    slot = box(0.0095, 0.0006, 0.0018, r=0, wobble=0).turn(y=25).aim('z').move(r + 0.0058, 0, 0.0112).material('rubber', 'black', clean=True)
    tail = box(0.0014, width * 0.8, 0.011, r=0, wobble=0).centre().turn(y=-16).move(r + 0.0034, 0, -0.011)
    return join(join(band, house, screw, tail).project().material('steel', colour), slot)


# --- rods and lines ---------------------------------------------------------------------------------------

def bar(a, b, r: float, sides=None, r2=None) -> Shape:
    """A straight round rod between two points."""
    a, b = vec(a), vec(b)
    length = float(np.linalg.norm(b - a))
    e = min(0.0015, r * 0.3, length * 0.2)
    r2 = r if r2 is None else r2
    return lathe([(0, 0), (r - e, 0), (r, e), (r2, length - e), (r2 - e, length), (0, length)], sides=sides or 12, wobble=0).aim(b - a).move(a)


def peg(a, b, r: float, sides=6) -> Shape:
    """A bar without anything done to its ends, for things too thin or too hidden to show them."""
    a, b = vec(a), vec(b)
    return lathe([(0, 0), (r, 0), (r, float(np.linalg.norm(b - a)))], sides=sides, wobble=0).aim(b - a).move(a)


def wire(points, r: float, sides=5, bend=None, angle=32.0, wobble=0.0) -> Shape:
    """Bent wire, rod or cable. Straight runs with bends, or a soft line if `bend` is 'soft'."""
    line = points if isinstance(points, Curve) else spline(points) if bend == 'soft' else path(points, r * 1.6 if bend is None else bend)
    if wobble:
        line.wobble(wobble)
    return tube(line, r, sides=sides, step=line.length, angle=angle)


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


def crust(curve: Curve, r: float, seed=1) -> Shape:
    """What dried water leaves behind: pale crumbs along a line."""
    rng = chance('crust', curve.length, seed=seed)
    bits = []
    for i in range(int(curve.length / r * 1.1) + 1):
        size = r * rng.uniform(0.3, 1.0)
        at = curve.at(rng.uniform(0, 1)) + rng.normal(size=3) * r * 0.35
        bits.append(ball(size, sides=5, wobble=0).scale(1, rng.uniform(0.5, 0.9), rng.uniform(0.7, 1.3)).turn(*rng.uniform(0, 360, 3)).move(at))
    return join(bits).material('plaster', 'white', clean=True)


# --- flat and square things -------------------------------------------------------------------------------

def showing(shape: Shape, way) -> Shape:
    """Thin sheets have one side; this turns it towards `way`."""
    if (shape.face_vectors().sum(0) * way).sum() < 0:
        shape._turn_inside_out()
    return shape


def brick(x: float, y: float, z: float, r=None, cuts=(0, 0, 0), wobble=None, seed=None, open_=()) -> Shape:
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


# --- what tools leave on a casting ------------------------------------------------------------------------

def holes(places, r: float, aim) -> Shape:
    """Threaded holes as you see them: dark, with a bright rim. They lie on a face that looks to `aim`."""
    eye = lathe([(r * 1.3, 0.0002), (r, 0.0009), (0, 0.0007)], sides=7, wobble=0).smooth(20)
    eye.material('steel', 'steel').material('rubber', 'black', clean=True, where=lambda p, n: np.hypot(p[:, 0], p[:, 2]) < r * 0.9)
    return join(*[eye.copy().aim(aim).move(p) for p in places])


def faced(outline, y: float, cut_out=(), colour=BARE) -> Shape:
    """What a cutter leaves on a casting: flat, with an edge as sharp as its path. A skin laid on at height y."""
    skin = plate(outline, 0.0016, list(cut_out), edge=0, wobble=0).move(0, y - 0.0008, 0)
    keep = skin.face_normals()[:, 1] > -0.5
    used, corners = np.unique(skin.corners[np.repeat(keep, skin.counts)], return_inverse=True)
    return Shape(skin.v[used], skin.counts[keep], corners.reshape(-1)).smooth(30).project().material(*colour)


def bore(r: float, deep: float, colour='soot', sides=12) -> Shape:
    """The mouth of a passage, looking up from y = 0: a machined rim and a wall that gets lost in the dark."""
    rim = lathe([(r * 1.16, 0.0002), (r * 1.1, 0.0011), (r, 0.0009), (r * 0.98, -deep)], sides=sides, wobble=0).smooth(40)
    return rim.material('steel', 'iron').material('cast', colour, clean=True, where=lambda p, n: p[:, 1] < 0)


def seen(side: str, points) -> np.ndarray:
    """Turns places as they are in the car into a flat drawing for a plate that looks to `side`: (x, y)
    for the front and back, (z, y) for the flanks. A third number, a radius, stays."""
    p = np.array(points, float)
    if side in ('-z', 'x'):
        p[:, 0] = -p[:, 0]
        if p.shape[1] == 2:
            p = p[::-1]
    return p


def upright(thing, side: str, at: float):
    """Stands a plate or dish up so that it looks to `side`, its foot at `at` on that axis."""
    by = {'x': (at, 0, 0), '-x': (at, 0, 0), 'z': (0, 0, at), '-z': (0, 0, at)}[side]
    return thing.aim(side, 'y').move(*by)


# --- putting things into a pack ---------------------------------------------------------------------------

class Kit:
    """Puts parts into a pack that are modelled where they sit, measured from the engine."""

    def __init__(self, pack: Pack, at=(0, 0, 0)):
        self.pack, self.at = pack, vec(at)

    def add(self, name: str, shape: Shape | None = None, pivot=(0, 0, 0), parent=None, **options):
        if shape is not None:
            shape = shape.copy().move(self.at)
            return self.pack.add(name, shape, pivot=vec(pivot) + self.at, parent=parent, **options)
        return self.pack.add(name, None, at=vec(pivot) + self.at, parent=parent, **options)

    def bolt(self, id: str, shape: Shape | None, at, aim, parent, **options):
        """A fastener made round the origin, its seat at `at`, coming out towards `aim`."""
        return self.pack.add(f'bolt:{id}', shape, at=vec(at) + self.at, aim=aim, parent=parent, **options)

    def bolts(self, id: str, shape: Shape, places, aim, parent, **options) -> None:
        """The same one several times, numbered from 1, each turned its own way."""
        rng = chance('bolts', id)
        for i, p in enumerate(places):
            self.bolt(f'{id}_{i + 1}', shape.copy().turn(y=rng.uniform(0, 360)), p, aim, parent, **options)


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
