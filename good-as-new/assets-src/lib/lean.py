"""Cheap ways of making things, for packs that hold hundreds of them.

The rest of the library spends triangles where you look closely: a real spiral on a bolt, soft edges
on a box. A car has 268 bolts and a shop has a thousand things, so these get along with a tenth.
From arm's length you can't tell; for the one bolt that fills the screen take `bolt`.
"""
import numpy as np

from .chance import chance, noise
from .curves import Curve, area, path, rounded, spline
from .finish import corner_normals
from .lettering import outlines, text
from .masks import Mask
from .ops import simplify, tree, triangles
from .pack import Pack
from .shape import Shape, aiming, direction, join, unit, vec
from .solids import _lift, ball, box, fill, inset, lathe, plate, skin_along, tidy, tube
from .style import CLEAN, halfway, soaking, surface, surfaces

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
    return lathe([(size * 0.42, 0), (r, 0), (r, size * 0.12), (bore, size * 0.21)], sides=12, wobble=0).smooth(30)


def hexed(size=0.008, length=0.0, colour='steel', washer=True) -> Shape:
    """A bolt with a six-sided head, a third too big. Seat at the origin, thread downwards."""
    flats, tall = size * 1.6 * 1.33, size * 0.88
    foot = size * 0.17 if washer else 0
    parts = [prism(six(flats), [(1, foot), (1, foot + tall * 0.76), (0.85, foot + tall)], bottom=not washer).project()]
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
            (round_, foot)]
    p = np.stack([np.stack([q[:, 0], np.full(len(q), y), -q[:, 1]], 1) for q, y in rows], 1)
    parts = [Shape.grid(p, True, True).project()]
    if washer:
        parts.append(_washer(flats * 0.7, size, flats * 0.4))
    return join(parts).material('steel', colour).turn(y=chance('nutted', size, colour).uniform(0, 60))


def slotted(size=0.005, length=0.0, colour='zinc', cross=False) -> Shape:
    """A screw with a round head and a slot, for thin things."""
    wide = size * 1.27
    head = lathe([(0, 0), (wide, 0), (wide, size * 0.35), (wide * 0.72, size * 0.66), (0, size * 0.72)], sides=10, wobble=0).material('steel', colour)
    blades = [box(wide * 1.36, size * 0.46, size * 0.3, r=0, wobble=0).turn(y=a) for a in ((0, 90) if cross else (0,))]
    head = join(head, *[b.move(0, size * 0.28, 0).material('rubber', 'black', clean=True) for b in blades])
    if length:
        head = join(head, threaded(size, length, 6).material('steel', colour))
    return head.turn(y=chance('slotted', size, length).uniform(0, 180))


def clipped(r: float, width=0.011, colour='zinc') -> Shape:
    """A worm-drive clip round a hose that runs along Y; its screw is towards +X."""
    e = 0.0016
    band = lathe([(r - 0.0004, 0), (r + e, 0), (r + e, width), (r - 0.0004, width)], sides=22, closed=True, wobble=0).smooth(30).move(0, -width / 2, 0)
    house = box(0.0095, width * 1.15, 0.0125, r=0, wobble=0).centre().bevel(0.0016, steps=1).move(r + 0.0052, 0, 0)
    screw = prism(six(0.0098), [(1, 0), (1, 0.004), (0.8, 0.0052)]).aim('z').move(r + 0.0058, 0, 0.0062)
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


def water_hose(line: Curve, r: float, wall=0.0045, sides=16, step=None, lip=0.013) -> Shape:
    """Rubber over canvas: even rings from end to end, so that it bends without folds, and at both ends
    a cut edge and as much of the inside as one sees when it is off."""
    n = max(8, int(round(line.length / (step or r * 0.42))))
    t = np.linspace(0, 1, n + 1)
    pos, side, above, ahead = line.frames(t)
    a = np.arange(sides) / sides * 2 * np.pi
    around_ = np.cos(a)[None, :, None] * side[:, None] + np.sin(a)[None, :, None] * above[:, None]
    # It has kept the shape of the stubs it was pushed on, a little wider there than between the clips.
    fat = 1 + 0.045 * (np.clip(1 - t * line.length / (r * 1.7), 0, 1) ** 0.5 + np.clip(1 - (1 - t) * line.length / (r * 1.7), 0, 1) ** 0.5)
    skin = pos[:, None] + around_ * (r * fat)[:, None, None]
    parts = [Shape.grid(skin, False, True)]
    if (parts[0].face_normals() * (parts[0].face_centres() - np.repeat((pos[1:] + pos[:-1]) / 2, sides, 0))).sum() < 0:
        parts[0]._turn_inside_out()
    dark = []
    for i, way in ((0, 1), (-1, -1)):
        d, ring_ = ahead[i] * way, around_[i]
        rows = [pos[i] + ring_ * r * fat[i], pos[i] - d * 0.0008 + ring_ * (r * fat[i] - 0.0012), pos[i] - d * 0.0008 + ring_ * (r - wall + 0.0004), pos[i] + d * lip + ring_ * (r - wall)]
        end = Shape.grid(np.stack(rows), False, True)
        if (end.face_normals()[sides:2 * sides] @ d).mean() > 0:
            end._turn_inside_out()
        parts.append(end)
        dark.append(showing(Shape.from_faces(rows[-1], [np.arange(sides)]), -d))
    return join(tidy(join(parts), 1e-6).smooth(50).project().material('rubber', 'hose'), join(dark).project().material('rubber', 'black', clean=True))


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
    if (shape.face_vectors().sum(0) * direction(way)).sum() < 0:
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


# --- what goes wrong with things --------------------------------------------------------------------------

def laid(on: Shape, points, out, lift=0.0003, far=0.06, deep=None) -> tuple[np.ndarray, np.ndarray]:
    """Drops points onto the skin of a shape, against `out` (one direction, or one per point): where
    they come to lie, `lift` above it, and which way it looks there. One that misses stays level with
    the last that didn't."""
    cast = tree(on).ray_cast
    p = np.asarray(points, float).reshape(-1, 3)
    out = unit(np.broadcast_to(direction(out) if isinstance(out, str) else np.asarray(out, float), p.shape))
    at, looks = np.empty_like(p), np.empty_like(p)
    known = None
    for i, (q, o) in enumerate(zip(p, out)):
        hit, normal, _, _ = cast((q + o * far).tolist(), (-o).tolist(), far * 2)
        low = hit is not None and deep is not None and known is not None and (np.array(hit) - q) @ o < known - deep
        if hit is not None and not low:
            normal = np.array(normal)
            normal = normal if normal @ o > 0 else -normal
            known = float((np.array(hit) - q) @ o)
            at[i], looks[i] = np.array(hit) + normal * lift, unit(normal + o * 0.15)
        else:
            at[i], looks[i] = q + o * ((known or 0.0) + lift), o
    return at, looks


def cast_on(on: Shape, words: str, size: float, at, out, up='y', colour=None, high=None, fine=0.2) -> Shape:
    """Letters that came out of the mould with the part: raised, and following its skin. `at` is their
    middle, `out` where they look."""
    letters = text(words, size, high or size * 0.11, 'plate', style='flat', fine=fine)
    turn = aiming(out, up)
    flat = letters.v * (1, 0, 1)
    where, looks = laid(on, vec(at) + flat @ turn.T, out, -0.0003)
    letters.v = where + looks * letters.v[:, 1:2]
    return letters.material(*(colour or ('cast', 'aluminium')))


def crack(on: Shape, points, out, wide=0.0011, skin=None, hair='chalk', high=0.6, seed=1, step=2.6) -> Shape:
    """A crack in something hard: a dark gap that wanders between two edges, with a pale hair along one
    of them. `points` are where it goes, dropped onto `on` against `out`. It is widest at its first
    point. `skin` is what the thing is made of, for the broken edges. `out` may be one direction for
    each of `points`, for a crack that goes round an edge."""
    rng = chance('crack', wide, len(points), seed=seed)
    line = Curve(np.asarray(points, float))
    n = max(4, int(line.length / (wide * step)))
    t = np.linspace(0, 1, n)
    p, ahead = line.at(t), line.tangent(t)
    ways = _spread(out, t)
    zigzag = rng.uniform(-1, 1, n) * wide * np.where((np.arange(n) == 0) | (np.arange(n) == n - 1), 0.2, 1.1)
    p = p + np.cross(ahead, ways) * zigzag[:, None]
    at, looks = laid(on, p, ways, 0)
    ahead = unit(np.gradient(at, axis=0))
    side = unit(np.cross(ahead, looks))
    open_ = wide * np.clip(1.25 * (1 - t) ** 0.6 + 0.12, 0, 1) * rng.uniform(0.75, 1.2, n)
    across = np.array([-2.6, -1.25, -0.62, 0.0, 0.62, 1.0, 2.4])
    rise = np.array([0.0, high, high * 0.75, 0.12, high * 0.75, high, 0.0]) * wide
    q = at[:, None] + side[:, None] * (open_[:, None] * across)[..., None] + looks[:, None] * (0.00016 + rise * (open_ / wide)[:, None])[..., None]
    strip = Shape.grid(q)
    if (strip.face_normals() * np.repeat(looks[:-1], 6, 0)).sum() < 0:
        strip._turn_inside_out()
    which = np.tile(np.arange(6), n - 1)
    strip.project().smooth(20).wear(bare=0, dirt=0).material(*(skin or ('cast', 'iron')))
    strip.material('plaster', hair, where=lambda *_: which == 1)
    return strip.material('rubber', 'black', -0.5, clean=True, where=lambda *_: (which == 2) | (which == 3))


def _spread(out, t: np.ndarray) -> np.ndarray:
    """One direction for all, or several spread evenly along a line."""
    given = np.asarray(direction(out) if isinstance(out, str) else out, float)
    if given.ndim == 1:
        return np.broadcast_to(unit(given), (len(t), 3))
    return unit(np.stack([np.interp(t, np.linspace(0, 1, len(given)), given[:, k]) for k in range(3)], 1))


def smear(on: Shape, points, out, wide: float, colour, seed=1, lift=0.0004, ends=(1.0, 0.25), rough=0.18, step=0.9, far=0.05, drop=0.0) -> Shape:
    """A run, a scorch or a line that burnt itself in: a flat stripe with an uneven hem that follows
    `points` over the skin of a shape. `ends` is how wide it begins and ends, `drop` how fat the bead
    at its end is. `colour` is (craft, colour, shine)."""
    rng = chance('smear', wide, len(points), seed=seed)
    line = Curve(np.asarray(points, float))
    n = int(np.clip(line.length / (wide * step), 4, 60))
    t = np.linspace(0, 1, n)
    # Where the skin ends the run ends too, instead of hanging on in the air.
    ways, cast = _spread(out, t), tree(on).ray_cast
    held = [cast((q + o * far).tolist(), (-o).tolist(), far * 2)[0] is not None for q, o in zip(line.at(t), ways)]
    t *= next((t[i] for i in range(n // 2, n) if not held[i]), 1.0)
    p, ahead, ways = line.at(t), line.tangent(t), _spread(out, t)
    slow = np.interp(t, np.linspace(0, 1, 7), rng.normal(0, rough, 7))
    half = wide / 2 * np.interp(t, [0, 1], ends) * (1 + slow + rng.normal(0, rough * 0.3, n))
    half[-1] *= 0.3
    side = unit(np.cross(ahead, ways)) * half[:, None]
    q = np.stack([p + side * s for s in (-1, 0, 1)], 1)
    where, looks = laid(on, q.reshape(-1, 3), np.repeat(ways, 3, 0), lift, far)
    rise = np.zeros((n, 3))
    rise[:, 1] = lift * 0.8 + drop * np.exp(-((t - 0.93) * line.length / (wide * 0.7)) ** 2)
    strip = Shape.grid((where + looks * rise.reshape(-1, 1)).reshape(n, 3, 3))
    if (strip.face_normals() * np.repeat(looks.reshape(n, 3, 3)[:-1, 1], 2, 0)).sum() < 0:
        strip._turn_inside_out()
    return strip.project(seed=seed).smooth(70).material(*colour, clean=True).wear(bare=0, dirt=0)


class Stain(Mask):
    """How strong something is on a skin, 0..1, and the box it doesn't leave."""

    def __init__(self, f, low, high):
        super().__init__(f)
        self.low, self.high = np.asarray(low), np.asarray(high)

    def __call__(self, points, normals) -> np.ndarray:
        some = [super(Stain, self).__call__(points[i:i + 4096], normals[i:i + 4096]) for i in range(0, len(points), 4096)]
        return np.concatenate(some) if some else np.zeros(0)

    def __mul__(self, other) -> 'Stain':
        return Stain(super().__mul__(other).f, self.low, self.high)

    def __add__(self, other) -> 'Stain':
        return Stain(super().__add__(other).f, np.minimum(self.low, other.low), np.maximum(self.high, other.high))


def _ease(x: np.ndarray) -> np.ndarray:
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def ran(points, wide: float, out=None, ends=(1.0, 0.7), seed=1, rough=0.35, fade=0.8) -> Stain:
    """Where something has run: strongest where it starts, thinner on its way, in streaks, and gone at
    the end of `points`. `out` keeps it on the side that looks there: one direction, or one for each point."""
    line = Curve(np.asarray(points, float))
    t = np.linspace(0, 1, 90)
    q, ahead, ways = line.at(t), line.tangent(t), None if out is None else _spread(out, t)
    salt = int(chance('ran', wide, len(points), seed=seed).integers(1 << 30))

    def f(p, n):
        apart = p[:, None] - q[None]
        far = (apart * apart).sum(2)
        j = far.argmin(1)
        half = wide / 2 * np.interp(t[j], [0, 1], ends) * (1 + rough * noise(p, wide * 0.45, salt))
        # Across the run it changes quickly, along it slowly.
        flat = p - ahead[j] * ((p * ahead[j]).sum(1) * 0.86)[:, None]
        streaks = 1 + 0.6 * noise(flat, wide * 0.17, salt + 1) * (0.35 + 0.65 * t[j])
        k = _ease(1.5 * (1 - np.sqrt(far[np.arange(len(p)), j]) / half)) * (1 - t[j]) ** fade * streaks
        return np.clip(k, 0, 1) * (1 if ways is None else _ease((n * ways[j]).sum(1) / 0.4))
    room = wide * 0.75
    return Stain(f, q.min(0) - room, q.max(0) + room)


def spread(at, r: float, out=None, along=None, stretch=1.0, seed=1, rough=0.35, core=0.3) -> Stain:
    """Where something has crept outwards from one place: full up to `core` of the way, then less and
    less. `stretch` times as far `along` a direction."""
    at = vec(at)
    way = None if out is None else direction(out)
    salt = int(chance('spread', r, seed=seed).integers(1 << 30))

    def f(p, n):
        d = p - at
        if along is not None:
            axis = direction(along)
            d = d - np.outer(d @ axis, axis) * (1 - 1 / stretch)
        far = np.linalg.norm(d, axis=1) / (r * (1 + rough * noise(p, r * 0.5, salt, 2)))
        return _ease((1 - far) / (1 - core)) * (1 if way is None else _ease((n @ way) / 0.4))
    room = r * 1.4 * max(stretch, 1)
    return Stain(f, at - room, at + room)


def soak(on: Shape, where: Stain, step=0.003, lift=0.00025, hue=None, much=1.0, seed=1, facing=None, **masks) -> Shape:
    """The skin of a part once more, a hair above it, as far as a stain reaches: with its own bends, its
    own craft and colour and its own picture, so nobody sees where it begins. What makes the stain are the
    masks, each times how strong it is: `dirt` (black and dull; on top of things it is dust), `wet` (darker,
    and it shines), `bare`, `open` (how much light it takes away). `hue`, (colour, shine), is what
    its colour goes over into, `much` times as fast as it gets stronger. Only faces that look towards
    `facing`, if somebody can see only those. Belongs into `state(…, stain=)`."""
    corners, faces = triangles(on)
    normals, lifts = corner_normals(on), on.point_normals()
    p = on.v[on.corners[corners]]
    keep = ((p.min(1) <= where.high) & (p.max(1) >= where.low)).all(1)
    if facing is not None:
        keep &= np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]) @ direction(facing) > 0
    corners, faces, p = corners[keep], faces[keep], p[keep]
    # Everything a corner has, side by side: place, normal, way out, picture, and what is painted on it.
    keys = list(on.point)
    soup = np.concatenate([p, normals[corners], lifts[on.corners[corners]], on.uv[corners],
                           np.stack([on.point[k][on.corners[corners]] for k in keys], 2)], 2)
    at = lambda c: where(c[:, :3], unit(c[:, 3:6]))
    for _ in range(9):
        soup, faces, more = _halved(soup, faces, step, at)
        if len(soup):
            strong = where(soup[:, :, :3].reshape(-1, 3), unit(soup[:, :, 3:6].reshape(-1, 3))).reshape(-1, 3)
            # What is far from it needs no more corners. What is long may still hide some of it.
            size = np.linalg.norm(soup[:, :, :3] - np.roll(soup[:, :, :3], 1, 1), axis=2).max(1)
            some = (strong.max(1) > 0.02) | (size > step * 2.2)
            soup, faces, strong = soup[some], faces[some], strong[some]
        if not more:
            break
    if not len(soup):
        raise ValueError('nothing of the part lies where the stain is')
    some = strong.max(1) > 0.02
    soup, faces, strong = soup[some], faces[some], strong[some]
    flat = soup.reshape(-1, soup.shape[2])
    key = np.round(np.concatenate([flat[:, :3] * 1e6, unit(flat[:, 3:6]) * 200], 1)).astype(np.int64)
    _, first, same = np.unique(key, axis=0, return_index=True, return_inverse=True)
    rows = flat[first]
    skin = Shape(rows[:, :3] + rows[:, 6:9] * lift, np.full(len(faces), 3), same.reshape(-1), flat[:, 9:11])
    skin.hint, skin.crease, skin.surface = unit(rows[:, 3:6]), np.full(len(faces), 180.0), on.surface[faces].copy()
    skin.point = {k: rows[:, 11 + i].copy() for i, k in enumerate(keys)}
    strong = strong.reshape(-1)[first]
    for k, most in masks.items():
        skin.paint(k, (lambda *_: 1 - strong * most) if k == 'open' else (lambda *_: strong * most), 'mul' if k == 'open' else 'max')
    salt = int(chance('soak', step, seed=seed).integers(1 << 30))
    skin.point['hue'] = np.clip(strong * much + 0.16 * noise(rows[:, :3], step * 2.6, salt, 2) * (strong > 0.02), 0, 1)
    for one in np.unique(skin.surface):
        craft, colour, shine, flags = surfaces[one]
        steps = [(colour, shine)]
        if hue is not None:                                                                                 # and a first breath of it, or it would begin with an edge
            half = halfway(colour, hue[0])
            steps += [(halfway(colour, half), shine * 0.75 + hue[1] * 0.25), (half, (shine + hue[1]) / 2), hue]
        skin.surface[skin.surface == one] = soaking(*[surface(craft, *step_, flags & ~CLEAN) for step_ in steps])    # what is clean can't be stained
    return skin


def _halved(soup: np.ndarray, faces: np.ndarray, step: float, strong) -> tuple[np.ndarray, np.ndarray, bool]:
    """Every triangle once cut through at the middle of its sides that are longer than `step`, if much
    happens along them, or than five of it. Whether a side is cut is a matter of that side alone, so both
    triangles at it do the same and nothing gapes."""
    ends = np.roll(soup, -1, 1)
    long = np.linalg.norm(soup[:, :, :3] - ends[:, :, :3], axis=2)                                 # from corner i to i + 1
    side, some = long > step * 5, long > step
    a, b, m = strong(soup[some]), strong(ends[some]), strong((soup[some] + ends[some]) / 2)
    side[some] |= (np.abs(a - b) > 0.24) | (np.abs(m - (a + b) / 2) > 0.13)
    out, of = [soup[~side.any(1)]], [faces[~side.any(1)]]
    middle = (soup + ends) / 2
    for turn in range(3):                                                                          # turned so that the first side is one of them
        s = np.roll(side, -turn, 1)
        a, b, c = (soup[:, (turn + i) % 3] for i in range(3))
        ab, bc, ca = (middle[:, (turn + i) % 3] for i in range(3))
        for cut, pieces in (((True, False, False), ((a, ab, c), (ab, b, c))), ((True, True, False), ((a, ab, c), (ab, bc, c), (ab, b, bc))),
                            ((True, True, True), ((a, ab, ca), (ab, b, bc), (bc, c, ca), (ab, bc, ca)))):
            if all(cut) and turn:
                continue
            mine = (s == cut).all(1)
            for piece in pieces:
                out.append(np.stack([x[mine] for x in piece], 1))
                of.append(faces[mine])
    return np.concatenate(out), np.concatenate(of), bool(side.any())


def crumbs(on: Shape, at, out, reach: float, count: int, size: float, colours, down=None, far=0.0, seed=1, high=0.45, dense=1.5, room=0.02) -> Shape:
    """What has dried or broken off: crumbs that lie close together and big where it comes from, `at`, and
    get smaller and rarer outwards, and up to `far` metres `down`. `at` may be several points, then it comes
    from the whole line. `colours` go from the middle outwards, each (craft, colour, shine)."""
    rng = chance('crumbs', reach, count, size, seed=seed)
    source = np.asarray(at, float).reshape(-1, 3)
    t = rng.uniform(0, 1, count)
    line = np.stack([np.interp(t, np.linspace(0, 1, len(source)), source[:, k]) for k in range(3)], 1) if len(source) > 1 else np.repeat(source, count, 0)
    ways = np.stack([_spread(out, np.array([x]))[0] for x in t])
    cast = tree(on).ray_cast
    r, a = rng.uniform(0, 1, count) ** dense, rng.uniform(0, 2 * np.pi, count)
    fall = rng.uniform(0, 1, count) ** 1.6 * (down is not None)
    parts: dict[int, list] = {}
    for i in range(count):
        turn = aiming(ways[i])
        p = line[i] + turn @ vec(np.cos(a[i]) * r[i], 0, np.sin(a[i]) * r[i]) * reach * (1 - 0.55 * fall[i])
        if down is not None:
            p = p + direction(down) * far * fall[i]
        hit, normal, _, _ = cast((p + ways[i] * room).tolist(), (-ways[i]).tolist(), room * 2)
        if hit is None:
            continue
        normal = np.array(normal) * (1 if np.array(normal) @ ways[i] > 0 else -1)
        away = max(r[i], fall[i])
        big = size * (1 - 0.72 * away) * rng.uniform(0.4, 1.0)
        flat = aiming(normal)
        k = 5 if big < size * 0.6 else 6
        q = np.arange(k) / k * 2 * np.pi + rng.uniform(0, 1)
        hem = np.stack([np.cos(q), np.full(k, -0.12), np.sin(q)], 1) * (big * rng.uniform(0.7, 1.3, k))[:, None]
        top = vec(rng.uniform(-0.2, 0.2), high * rng.uniform(0.6, 1.2), rng.uniform(-0.2, 0.2)) * big
        points = np.concatenate([hem, top[None]]) @ flat.T + np.array(hit)
        which = int(np.clip(away * len(colours) + rng.normal(0, 0.45), 0, len(colours) - 1))
        parts.setdefault(which, []).append(showing(Shape.from_faces(points, [[(j + 1) % k, j, k] for j in range(k)]), normal))
    return join(*[join(some).project(seed=seed + which).smooth(100).material(*colours[which]).wear(bare=0, dirt=0) for which, some in sorted(parts.items())])


def hairline(on: Shape, points, out, wide: float, colour, seed=1, ends=(1.0, 0.2), step=1.6, wander=1.4, lift=0.0002) -> Shape:
    """A crack one only sees as a line: dark, thin, thicker where it starts, with kinks instead of bends."""
    rng = chance('hairline', wide, len(points), seed=seed)
    line = Curve(np.asarray(points, float))
    n = max(5, int(line.length / (wide * step)))
    t = np.linspace(0, 1, n)
    p, ahead, ways = line.at(t), line.tangent(t), _spread(out, t)
    side = unit(np.cross(ahead, ways))
    kinks = np.interp(t, np.linspace(0, 1, max(4, n // 4)), rng.uniform(-1, 1, max(4, n // 4))) + rng.uniform(-0.3, 0.3, n)
    p = p + side * (kinks * wide * wander * np.clip(np.minimum(t, 1 - t) * 8, 0, 1))[:, None]
    half = wide / 2 * np.interp(t, [0, 1], ends) * rng.uniform(0.7, 1.25, n)
    q = np.stack([p + side * (half * s)[:, None] for s in (-1, 1)], 1)
    where, _ = laid(on, q.reshape(-1, 3), np.repeat(ways, 2, 0), lift)
    strip = Shape.grid(where.reshape(n, 2, 3))
    if (strip.face_normals() * ways[:-1]).sum() < 0:
        strip._turn_inside_out()
    return strip.project(seed=seed).material(*colour).wear(bare=0, dirt=0)


def dribble(on: Shape, points, out, wide: float, high: float, colour, seed=1, ends=(1.0, 0.7), bulb=1.35, across=7) -> Shape:
    """Something thick that has run and set: tar, cream, tin. Round across, with a fat drop at its end."""
    rng = chance('dribble', wide, len(points), seed=seed)
    line = Curve(np.asarray(points, float))
    long = line.length
    n = int(np.clip(long / (wide * 0.22), 9, 60))
    t = np.linspace(0, 1, n)
    slow = 1 + 0.10 * np.interp(t, np.linspace(0, 1, 6), rng.uniform(-1, 1, 6))
    drop = wide * ends[1] * bulb / 2
    half = wide / 2 * np.interp(t, [0, 0.25, 1], [ends[0], (ends[0] + ends[1]) / 2, ends[1]]) * slow
    fat = np.exp(-((t * long - (long - drop)) / (drop * 1.5)) ** 2)
    half = half + (drop - half) * fat
    # It ends round.
    half *= np.sqrt(np.clip(1 - np.clip((t * long - (long - drop)) / drop, 0, 1) ** 2, 0.0004, 1))
    p, ways = line.at(t), _spread(out, t)
    side = unit(np.cross(line.tangent(t), ways))
    s = np.sin(np.linspace(-np.pi / 2, np.pi / 2, across))
    q = p[:, None] + side[:, None] * (half[:, None] * s)[..., None]
    where, looks = laid(on, q.reshape(-1, 3), np.repeat(ways, across, 0), -0.0001)
    rise = high * (0.75 + 0.6 * fat)[:, None] * np.sqrt(np.clip(1 - s * s, 0, 1))[None] * np.clip(half / (wide * 0.3), 0, 1)[:, None]
    strip = Shape.grid((where + looks * rise.reshape(-1, 1)).reshape(n, across, 3))
    if (strip.face_normals() * np.repeat(ways[:-1], across - 1, 0)).sum() < 0:
        strip._turn_inside_out()
    return strip.project(seed=seed).smooth(180).material(*colour, clean=True).wear(bare=0, dirt=0)


def torn_apart(shape: Shape, axis: str, at: float, gap=0.003, rough=0.004, seed=1) -> tuple[Shape, Shape]:
    """A flat thing in two pieces, broken across `axis` along an uneven line."""
    rng = chance('torn', at, seed=seed)
    k = 'xyz'.index(axis)
    a, b = [i for i in range(3) if i != k]
    big = max(float(shape.size.max()), 0.1)
    wide = [i for i in (a, b) if shape.size[i] == max(shape.size[a], shape.size[b])][0]
    run = np.linspace(shape.low[wide] - 0.01, shape.high[wide] + 0.01, 9)
    edge = at + rng.uniform(-rough, rough, 9)
    out = []
    for s in (-1, 1):
        flat = [(x, e + s * gap / 2) for x, e in zip(run, edge)] + [(run[-1], at + s * big), (run[0], at + s * big)]
        # The outline lies in (wide, axis); the third direction is how thick the tool is.
        tool = plate([(p[0], p[1]) for p in flat], big, edge=0, wobble=0).move(0, -big / 2, 0)
        third = 3 - wide - k
        m = np.zeros((3, 3))
        m[wide, 0], m[third, 1], m[k, 2] = 1, 1, -1
        if np.linalg.det(m) < 0:
            m[third, 1] = -1
        tool.transform(m, np.eye(3)[third] * shape.middle[third])
        parts = []
        for one in loose_parts(shape):
            q = one.v[:, k]
            if ((q - at) * s).min() > rough + gap:                       # all of it on this side
                parts.append(one)
            elif ((q - at) * s).max() > rough + gap:
                parts.append(one.keep(tool))
        out.append(join(parts))
    return out[0], out[1]


def loose_parts(shape: Shape) -> list[Shape]:
    """The bodies a shape was joined from, each on its own."""
    welded = np.unique(np.round(shape.v, 6), axis=0, return_inverse=True)[1].reshape(-1)
    group = np.arange(welded.max() + 1)

    def root(i):
        while group[i] != i:
            group[i] = group[group[i]]
            i = group[i]
        return i
    first = np.concatenate([[0], np.cumsum(shape.counts)[:-1]])
    for f, n in zip(first, shape.counts):
        ids = welded[shape.corners[f:f + n]]
        for i in ids[1:]:
            group[root(i)] = root(ids[0])
    of_face = np.array([root(i) for i in welded[shape.corners[first]]])
    return [some_faces(shape, of_face == g) for g in np.unique(of_face)]


def some_faces(shape: Shape, keep: np.ndarray) -> Shape:
    """Only the faces of a shape where `keep` is true, with everything they are made of."""
    mine = np.repeat(keep, shape.counts)
    used, corners = np.unique(shape.corners[mine], return_inverse=True)
    new = Shape(shape.v[used], shape.counts[keep], corners.reshape(-1), shape.uv[mine])
    new.surface, new.crease, new.hint = shape.surface[keep], shape.crease[keep], shape.hint[used]
    new.point = {k: a[used] for k, a in shape.point.items()}
    return new


def blot(on: Shape, at, out, size: float, colour, seed=1, lift=0.00035, points=26, rough=0.22, stretch=(1.0, 1.0), up=None) -> Shape:
    """A stain with an uneven hem on the skin of a shape: a scorch, a dried drop, a smear of grease.
    `stretch` is across and along `up`. `colour` is (craft, colour, shine)."""
    rng = chance('blot', size, points, seed=seed)
    turn = aiming(out, up)
    a = (np.arange(points) + rng.uniform(-0.2, 0.2, points)) / points * 2 * np.pi
    # Bays and tongues, not teeth: a few long waves round the hem, and very little that is short.
    waves = sum(np.cos(a * k + rng.uniform(0, 2 * np.pi)) * rng.uniform(0.5, 1.0) / k ** 0.5 for k in range(2, 6))
    hem = size * np.maximum(1 + rough * 0.75 * waves + rng.normal(0, rough * 0.18, points), 0.25)
    rings = [vec(at)[None]]
    for k in (0.55, 1.0):
        flat = np.stack([np.cos(a) * hem * k * stretch[0], np.zeros(points), -np.sin(a) * hem * k * stretch[1]], 1)
        rings.append(vec(at) + flat @ turn.T)
    where, looks = laid(on, np.concatenate(rings), out, lift)
    faces = [[0, 1 + i, 1 + (i + 1) % points] for i in range(points)]
    faces += [[1 + i, 1 + points + i, 1 + points + (i + 1) % points, 1 + (i + 1) % points] for i in range(points)]
    # Its hem lies closer than its middle, so that it doesn't look like a sticker.
    where[1 + points:] -= looks[1 + points:] * lift * 0.6
    return showing(Shape.from_faces(where, faces), out).project(seed=seed).smooth(60).material(*colour, clean=True).wear(bare=0, dirt=0)


def rays(on: Shape, at, axis, reach, count: int, colour, r0=0.0, seed=1, lift=0.0005, wide=0.055, thick=0.0) -> Shape:
    """What something that turns has thrown off: streaks that start in the middle, broad and thick,
    and thin out in drops. `reach` is (shortest, longest). They lie on `on`, seen along `axis`."""
    rng = chance('rays', count, seed=seed)
    turn = aiming(axis)
    parts = []
    for i in range(count):
        a = (i + rng.uniform(-0.35, 0.35)) / count * 2 * np.pi
        far = rng.uniform(*reach) * (1.15 if i % 3 == 0 else 0.85)
        lean = rng.uniform(0.10, 0.26)                                   # it flies on in the direction it turned
        r = np.linspace(r0, far, 6)
        b = a + lean * ((r - r0) / max(far - r0, 1e-6)) ** 1.4
        w = np.array([1.0, 0.95, 0.6, 0.34, 0.42, 0.05]) * reach[1] * wide * rng.uniform(0.7, 1.35)
        way = np.stack([np.cos(b), 0 * b, -np.sin(b)], 1)
        side = np.stack([np.sin(b), 0 * b, np.cos(b)], 1)
        q = np.stack([way * r[:, None] + side * (w * s)[:, None] for s in (-1, -0.35, 0.35, 1)], 1).reshape(-1, 3)
        p, looks = laid(on, vec(at) + q @ turn.T, axis, lift, deep=0.006)
        k = np.tile([0.0, 1.0, 1.0, 0.0], 6) * np.repeat([1, 1, 0.8, 0.5, 0.7, 0.1], 4)
        p = (p + looks * (k * thick)[:, None]).reshape(6, 4, 3)
        parts.append(showing(Shape.grid(p), turn @ [0, 1, 0]))
        if rng.random() < 0.7:                                                 # and a drop of its own further out
            drop = turn @ (way[-1] * far * rng.uniform(1.08, 1.3))
            parts.append(blot(on, vec(at) + drop, axis, reach[1] * wide * rng.uniform(0.35, 0.7), colour, seed * 31 + i, lift, 6, 0.1))
    return join(parts).project(seed=seed).smooth(60).material(*colour, clean=True).wear(bare=0, dirt=0)


def rubber_ring(r0: float, r1: float, tall: float, sides=30, groove=0.0, cracks=0, gone=(), colour=('rubber', 'rubber'), seed=1) -> Shape:
    """A seal lying round Y, its working face up at y = `tall`. New it is full and round. `groove`
    is how deep its seat has pressed into it, `cracks` how many splits run across it, `gone`
    the stretches (from, to in degrees) that have crumbled away."""
    rng = chance('ring', r0, r1, sides, seed=seed)
    middle, half = (r0 + r1) / 2, (r1 - r0) / 2
    section = np.array([(-1, 0.0), (-1, 0.72), (-0.72, 0.97), (-0.3, 1.0), (0, 1.0), (0.3, 1.0), (0.72, 0.97), (1, 0.72), (1, 0.0)])
    a = [i * 360 / sides for i in range(sides)]
    split = sorted((i + rng.uniform(0.2, 0.8)) * 360 / max(cracks, 1) for i in range(cracks))
    a = np.array(sorted([*a, *(s + d for s in split for d in (-1.6, 0, 1.6))])) % 360
    a = np.unique(np.round(a, 3))
    depth = np.zeros(len(a))
    for s in split:
        depth = np.maximum(depth, np.clip(1 - np.abs((a - s + 180) % 360 - 180) / 1.5, 0, 1) * rng.uniform(0.45, 1))
    lost = np.zeros(len(a), bool)
    for lo, hi in gone:
        lost |= (a - lo) % 360 <= (hi - lo) % 360
    old = (cracks > 0) * noise(np.stack([np.cos(np.radians(a)), np.sin(np.radians(a)), 0 * a], 1), 0.35, seed)
    x = section[None, :, 0] * np.ones((len(a), 1))
    y = section[None, :, 1] * np.ones((len(a), 1))
    y -= groove / tall * np.exp(-(x / 0.42) ** 2) + (0.10 * old + 0.62 * depth)[:, None] * (y > 0.5)
    r = middle + half * x * (1 + (0.09 * old - 0.16 * depth)[:, None])
    p = np.stack([np.cos(np.radians(a))[:, None] * r, y * tall, -np.sin(np.radians(a))[:, None] * r], -1)
    rows = np.arange(len(a))
    parts = []
    keep = ~(lost | np.roll(lost, -1))
    ids = np.arange(p.shape[0] * p.shape[1]).reshape(p.shape[:2])
    faces, dark = [], []
    for i in rows[keep]:
        j = (i + 1) % len(a)
        for k in range(p.shape[1]):
            m = (k + 1) % p.shape[1]
            faces.append([ids[i, k], ids[j, k], ids[j, m], ids[i, m]])
            dark.append(depth[i] + depth[j] > 0.35 and 1 <= k < p.shape[1] - 2)
    for i in rows:                                                                 # where a piece has gone, one sees how it broke
        if keep[i] != keep[i - 1]:
            faces.append(list(ids[i] if keep[i] else ids[i][::-1]))
            dark.append(False)
    used, corners = np.unique(np.concatenate(faces), return_inverse=True)
    shape = Shape(p.reshape(-1, 3)[used], [len(f) for f in faces], corners.reshape(-1))
    inward = middle * unit(shape.face_centres() * [1, 0, 1]) + [0, tall / 2, 0]
    if (shape.face_normals() * (shape.face_centres() - inward)).sum() < 0:
        shape._turn_inside_out()
    parts.append(shape.project(seed=seed).smooth(50).material(*colour).material('rubber', 'black', -0.6, clean=True, where=lambda *_: np.array(dark)))
    return join(parts)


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

    def state(self, what: str, slot: str, shape: Shape | None, name=None, stain: Shape | None = None, **options):
        """`state`, for shapes modelled where they sit in the engine."""
        shape, stain = (one if one is None else one.copy().move(self.at) for one in (shape, stain))
        return state(self.pack, what, slot, shape, name, stain, **options)

    def bolts(self, id: str, shape: Shape, places, aim, parent, **options) -> None:
        """The same one several times, numbered from 1, each turned its own way."""
        rng = chance('bolts', id)
        for i, p in enumerate(places):
            self.bolt(f'{id}_{i + 1}', shape.copy().turn(y=rng.uniform(0, 360)), p, aim, parent, **options)


def fitted(pack: Pack, slot: str) -> Shape:
    """A copy of what sits in a slot, in the coordinates of the pack: something to lay a crack or a run on."""
    node = pack.find(f'slot:{slot}')
    skin = node.shape.copy()
    skin.v, skin.hint = node.place(skin.v), skin.hint @ node.turn.T
    return skin


def state(pack: Pack, what: str, slot: str, shape: Shape | None, name=None, stain: Shape | None = None, **options) -> None:
    """How a part looks when it is `new`, `worn`, `broken` or anything else: a child of its slot, made
    where it sits. `name` tells two of the same state apart. `stain` is what has soaked into the part's own
    skin (`soak`). States of one part lie in the same place, so they must not shade each other, nor a part
    that doesn't have them."""
    parent = pack.find(f'slot:{slot}')
    options = {'touch': 0, 'casts': False, 'allow': ('name', 'floating'), 'pivot': parent.at, 'parent': parent, **options}
    if shape is not None:
        # Under plaster there is brick, and under a glaze plaster. Neither has any business in an engine.
        brittle = np.isin(shape.surface, [i for i, (craft, *_) in enumerate(surfaces) if craft in ('plaster', 'porcelain')])
        shape.point['auto_bare'][shape.corners[brittle[shape.face_of_corner]]] = 0
        pack.add(f'is:{what}:{name or slot}', shape, **options)
    if stain is not None:
        pack.add(f'is:{what}:{name or slot}_stain', stain, over=parent, **options)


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


# --- the same from further away ---------------------------------------------------------------------------

def prints_apart(pack: Pack, least=30) -> None:
    """Gives what is printed on a part (paint that never gets dirty) a node of its own, `print_…`. In a simpler copy
    of the whole part its letters would be the first to lose a leg, and they are what one reads."""
    ink = [i for i, (craft, _, _, flags) in enumerate(surfaces) if craft == 'paint' and flags & 2]
    shared = {node.same_as for node in pack.nodes}
    for node in list(pack.meshes):
        if node in shared or node.name.startswith(('is:', 'bolt:')):
            continue
        letters = np.isin(node.shape.surface, ink)
        if letters.sum() < least or letters.all():
            continue
        print_ = some_faces(node.shape, letters)
        print_.v = node.place(print_.v)
        print_.hint = print_.hint @ node.turn.T
        node.shape = some_faces(node.shape, ~letters)
        pack.add(f"print_{node.name.split(':')[-1]}", print_, pivot=print_.middle, parent=node, allow=('floating', 'hidden'))


def coarser(pack: Pack, names='*', off=(0.0008, 0.002, 0.006), above=150, least=24) -> None:
    """Simplified copies by how far they may be off, in metres, and not by how many triangles they
    have: a mesh gets as few as it needs for each step. Meshes under `above` triangles stay as they are:
    batched, they cost nothing. The first step is there so that a crowded picture doesn't fall straight from
    everything to what is meant for the other side of the shop. Letters (`cast_`, `print_`) know only the last one:
    until then they are read, or too small to be drawn at all."""
    import fnmatch
    for node in pack.meshes:
        if node.shares or node.shape.tris <= above or not fnmatch.fnmatch(node.name, names):
            continue
        shape, shares, high = node.shape, [], 1.0
        for allowed in off[-1:] if node.name.startswith(('cast_', 'print_')) else off:
            low, best = max(least / shape.tris, 0.004), high
            hi = high
            for _ in range(10):
                share = float(np.sqrt(low * hi))
                if _miss(shape, share) <= allowed:
                    best = hi = share
                else:
                    low = share
                if hi / low < 1.05:
                    break
            shares.append(best)
            high = best
        # A copy that saves next to nothing is only weight.
        node.shares = tuple(s for i, s in enumerate(shares) if s < 0.85 and (i == 0 or s < shares[i - 1] * 0.85))


def _miss(shape: Shape, share: float) -> float:
    """How far a simplified copy is off at its worst, both ways."""
    small = simplify(shape, share)
    if not small.tris:
        return 1.0
    there, back = tree(small).find_nearest, tree(shape).find_nearest
    step, other = max(1, len(shape.v) // 500), max(1, len(small.v) // 300)
    a = max(there(p)[3] for p in shape.v[::step].tolist())
    return max(a, max(back(p)[3] for p in small.v[::other].tolist()))
