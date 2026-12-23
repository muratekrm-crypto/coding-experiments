"""Modelling tools for faces, hands and thick cloth, on top of the library's `Lump`.

Everything here works in centimetres, because that is how one thinks about a nose. A `Lump` keeps
metres, so `egg`, `limb` and the brushes convert.
"""
import numpy as np

from lib import Curve, Lump, Shape, Solid, blob, join, rod, spline, style
from lib.shape import rotation, unit
from lib.solids import tidy

CM = 0.01


def egg(at, r, turn=(0, 0, 0)) -> Solid:
    """An egg with three radii, turned about its own middle."""
    r = np.ones(3) * r
    return blob((0, 0, 0), *(r * CM)).turn(*turn).move(*(np.asarray(at, float) * CM))


def limb(a, b, r, r2=None) -> Solid:
    """A round-ended rod."""
    return rod(np.asarray(a, float) * CM, np.asarray(b, float) * CM, r * CM, None if r2 is None else r2 * CM)


def roomy(solid: Solid, by=1.0) -> Solid:
    """The same solid with `by` cm of air round it, for clay that brushes push up beyond where it began."""
    return Solid(solid.f, solid.low - by * CM, solid.high + by * CM)


def line(points, closed=False) -> Curve:
    return spline(np.asarray(points, float) * CM, closed)


def bead(points, r, closed=False) -> Solid:
    """A round bead along a soft line; `r` is one radius or one per point, blended between."""
    return _Bead(line(points, closed), np.asarray(r, float) * CM * np.ones(len(points))).solid()


class _Bead:
    """Distance to a line whose thickness changes along it."""

    def __init__(self, curve: Curve, radii):
        t = curve.stations(angle=14)
        self.p = curve.at(t)
        if curve.closed:
            self.p = np.concatenate([self.p, self.p[:1]])
            t = np.append(t, 1.0)
        self.t = t
        self.r = np.interp(t, np.linspace(0, 1, len(radii)), radii)

    def nearest(self, q):
        """Distance to the middle of the line, and how far along it that is."""
        best, where = np.full(len(q), np.inf), np.zeros(len(q))
        for a, b, ta, tb in zip(self.p, self.p[1:], self.t, self.t[1:]):
            d = b - a
            s = np.clip((q - a) @ d / max(d @ d, 1e-18), 0, 1)
            away = np.linalg.norm(q - a - s[:, None] * d, axis=1)
            near = away < best
            best[near] = away[near]
            where[near] = (ta + (tb - ta) * s)[near]
        return best, where

    def solid(self) -> Solid:
        big = self.r.max()

        def f(q):
            d, t = self.nearest(q)
            return d - np.interp(t, self.t, self.r)
        return Solid(f, self.p.min(0) - big, self.p.max(0) + big)


# --- brushes: they move the surface that is already there ---------------------------------------------

def _step(lump: Lump, f, low, high) -> None:
    lump.steps.append(('press', Solid(f, low, high), 0, None))


def swell(lump: Lump, at, r, by, turn=(0, 0, 0)) -> Lump:
    """Pushes the surface out by `by` cm inside a soft egg; below zero it's a thumb pressed in."""
    at, r = np.asarray(at, float) * CM, np.ones(3) * r * CM
    m = rotation(*turn)

    def f(p):
        d2 = ((((p - at) @ m) / r) ** 2).sum(1)
        return -by * CM * np.clip(1 - d2, 0, 1) ** 2
    reach = np.abs(m) @ r
    _step(lump, f, at - reach, at + reach)
    return lump


def onto(lump: Lump, points, near=2.5) -> np.ndarray:
    """The places on the skin nearest to some points, so a line can be drawn without measuring."""
    p = np.asarray(points, float) * CM
    e = np.concatenate([np.eye(3), -np.eye(3)]) * 0.0015
    start = p.copy()
    for _ in range(5):
        around = lump._value((p[:, None] + e[None]).reshape(-1, 3)).reshape(-1, 6)
        slope = (around[:, :3] - around[:, 3:]) / 0.003
        d = around.mean(1)
        p = p - slope * (d / np.maximum((slope ** 2).sum(1), 0.25))[:, None]
        gone = p - start
        far = np.linalg.norm(gone, axis=1, keepdims=True)
        p = start + gone * np.minimum(1, near * CM / np.maximum(far, 1e-9))
    return p / CM


def stroke(lump: Lump, points, deep, width, ends=(0.25, 0.25), bank=0.0, soft=False, stick=True) -> Lump:
    """A line drawn with a modelling tool: `deep` cm into the clay and `width` cm wide, fading out
    towards both ends. `bank` pushes up the clay beside it. A negative `deep` raises a fold.
    The points only have to be near the skin."""
    if stick:
        soft_line = line(points).at(np.linspace(0, 1, max(len(points) * 2, 5))) / CM
        points = onto(lump, soft_line)
    curve = line(points)
    bead_ = _Bead(curve, np.ones(2))
    half = width * CM / 2
    reach = half * (2 if bank else 1)

    def f(p):
        d, t = bead_.nearest(p)
        fade = np.ones(len(p))
        for end, at in ((ends[0], t), (ends[1], 1 - t)):
            if end > 0:
                s = np.clip(at / end, 0, 1)
                fade = fade * s * s * (3 - 2 * s)
        x = d / half
        inside = np.clip(1 - x, 0, 1)
        shape = np.clip(1 - x * x, 0, 1) ** 2 if soft else inside * inside * (1 + 0.6 * x)
        push = shape
        if bank:
            push = push - bank * np.clip(1 - ((x - 1.15) / 0.75) ** 2, 0, 1) ** 2
        return deep * CM * fade * push
    _step(lump, f, bead_.p.min(0) - reach, bead_.p.max(0) + reach)
    return lump


def dabs(lump: Lump, places, r, by, seed) -> Lump:
    """Marks of thumbs that pressed the clay together: shallow, each its own way round."""
    rng = np.random.default_rng(seed)
    for at in places:
        k = rng.uniform(0.75, 1.3, 3) * r
        swell(lump, at, k, by * rng.uniform(0.5, 1.2) * rng.choice([-1, 1], p=[0.7, 0.3]), rng.uniform(-90, 90, 3))
    return lump


def melted(*solids: Solid, r=0.4) -> Solid:
    """Several solids run together, as one solid."""
    k = r * CM * 1.6

    def f(p):
        d = np.full(len(p), 1.0)
        for s in solids:
            away = np.linalg.norm(np.maximum(np.maximum(s.low - p, p - s.high), 0), axis=1)
            near = away < k + 0.03
            d[~near] = np.minimum(d[~near], away[~near])
            a, b = d[near], s.f(p[near])
            h = np.maximum(k - np.abs(a - b), 0) / k
            d[near] = np.minimum(a, b) - h * h * k / 4
        return d
    return Solid(f, np.min([s.low for s in solids], 0), np.max([s.high for s in solids], 0))


def yarn(points, r, taper=(0.5, 0.12), sides=5, step=None) -> Shape:
    """One thick thread of wool, thinner at both ends. `r` in cm, `step` rings of `sides` points."""
    curve = line(points)
    n = step or max(4, int(curve.length / (r * CM) / 2.2))
    t = np.linspace(0, 1, n)
    pos, side, up, _ = curve.frames(t)
    k = np.interp(t, [0, 0.3, 0.65, 1], [taper[0], 1, 0.85, taper[1]]) * r * CM
    a = np.arange(sides) / sides * 2 * np.pi
    ring = np.cos(a)[None, :, None] * side[:, None] + np.sin(a)[None, :, None] * up[:, None]
    p = pos[:, None] + ring * k[:, None, None]
    shape = Shape.grid(p, False, True)
    ends = np.arange(sides)
    caps = Shape.from_faces(np.concatenate([p[0], p[-1]]), [ends, ends[::-1] + sides])
    return tidy(join(shape, caps)).smooth(100)


def tint(shape: Shape, field, name: str, colour: str, shine=0.0, clean=False) -> Shape:
    """Another colour wherever `field(points in cm)` is above zero, with a clean soft-edged outline:
    triangles are cut along the border instead of leaving a jagged one."""
    if (shape.counts != 3).any():
        raise ValueError('tint needs triangles')
    f = np.asarray(field(shape.v / CM), float)
    f = np.where(np.abs(f) < 1e-6, 1e-6, f)
    tri, uv = shape.corners.reshape(-1, 3), shape.uv.reshape(-1, 3, 2)
    up = f[tri] > 0
    count = up.sum(1)
    mixed = np.flatnonzero((count == 1) | (count == 2))
    lone = np.argmax(up[mixed] == (count[mixed] == 1)[:, None], 1)
    order = (lone[:, None] + np.arange(3)) % 3
    t3, u3 = np.take_along_axis(tri[mixed], order, 1), np.take_along_axis(uv[mixed], order[..., None], 1)
    ends = np.concatenate([t3[:, [0, 1]], t3[:, [0, 2]]])
    keys, where = np.unique(np.sort(ends, 1), axis=0, return_inverse=True)
    where = where.reshape(-1)
    share = np.clip(f[keys[:, 0]] / (f[keys[:, 0]] - f[keys[:, 1]]), 0.06, 0.94)[:, None]

    def between(values):
        return np.concatenate([values, values[keys[:, 0]] * (1 - share) + values[keys[:, 1]] * share])
    n, m = len(shape.v), len(mixed)
    first, second = n + where[:m], n + where[m:]
    k = np.where(ends[:, 0] == keys[where, 0], share[where, 0], 1 - share[where, 0])[:, None]
    ua, ub = u3[:, 0] * (1 - k[:m]) + u3[:, 1] * k[:m], u3[:, 0] * (1 - k[m:]) + u3[:, 2] * k[m:]
    whole = np.flatnonzero((count == 0) | (count == 3))
    tris = np.concatenate([tri[whole], np.stack([t3[:, 0], first, second], 1), np.stack([first, t3[:, 1], t3[:, 2]], 1),
                           np.stack([first, t3[:, 2], second], 1)])
    uvs = np.concatenate([uv[whole], np.stack([u3[:, 0], ua, ub], 1), np.stack([ua, u3[:, 1], u3[:, 2]], 1),
                          np.stack([ua, u3[:, 2], ub], 1)])
    of = np.concatenate([whole, mixed, mixed, mixed])
    lone_up = count[mixed] == 1
    inside = np.concatenate([count[whole] == 3, lone_up, ~lone_up, ~lone_up])
    new = Shape(between(shape.v), np.full(len(tris), 3), tris.reshape(-1), uvs.reshape(-1, 2))
    new.surface, new.crease = shape.surface[of], shape.crease[of]
    new.surface[inside] = style.surface(name, colour, shine, clean * style.CLEAN)
    hint = between(shape.hint)
    size = np.linalg.norm(hint, axis=1, keepdims=True)
    new.hint = np.where(size > 0.5, hint / np.maximum(size, 1e-9), 0)
    new.point = {key: between(value[:, None])[:, 0] for key, value in shape.point.items()}
    if shape.weights is not None:
        new.bones, new.weights = list(shape.bones), between(shape.weights)
    return new


def pick(shape: Shape, faces) -> Shape:
    """Only some of its faces."""
    corners = shape.corners[np.repeat(faces, shape.counts)]
    used, corners = np.unique(corners, return_inverse=True)
    new = Shape(shape.v[used], shape.counts[faces], corners.reshape(-1), shape.uv[np.repeat(faces, shape.counts)])
    new.surface, new.crease, new.hint = shape.surface[faces], shape.crease[faces], shape.hint[used]
    new.point = {k: a[used] for k, a in shape.point.items()}
    return new


def without_crumbs(shape: Shape, least=0.05) -> Shape:
    """Drops pieces that hang together with less than a share of all faces."""
    piece = np.arange(len(shape.v))
    a, b = shape.corners, shape.corners[shape._next_corner()]
    while True:
        low = np.minimum(piece[a], piece[b])
        new = piece.copy()
        np.minimum.at(new, a, low)
        np.minimum.at(new, b, low)
        new = new[new]
        if (new == piece).all():
            break
        piece = new
    of = piece[shape.corners[np.concatenate([[0], np.cumsum(shape.counts)[:-1]])]]
    names, where, count = np.unique(of, return_inverse=True, return_counts=True)
    return pick(shape, (count >= least * len(of))[where])


def healed(shape: Shape, rounds=12) -> Shape:
    """Where deep lines cross, a few triangles come out folded over and catch the light like a tear.
    Pulls the shortest side of each of those together until all of them look the way the clay does."""
    for _ in range(rounds):
        a, b = shape.corners, shape.corners[shape._next_corner()]
        clay = np.add.reduceat(shape.hint[a], shape.starts, axis=0)
        known = np.linalg.norm(clay, axis=1) > 0.5
        bad = np.where(known & ((shape.face_normals() * unit(clay + 1e-9)).sum(1) < 0.2))[0]
        long, moved = np.linalg.norm(shape.v[b] - shape.v[a], axis=1), set()
        for first, count in zip(shape.starts[bad], shape.counts[bad]):
            side = first + long[first:first + count].argmin()
            if moved.isdisjoint((a[side], b[side])):
                shape.v[[a[side], b[side]]] = (shape.v[a[side]] + shape.v[b[side]]) / 2
                moved |= {a[side], b[side]}
        if not moved:
            break
        shape = tidy(shape)
        # Two faces left lying on each other are a flap with nothing in it.
        _, same, many = np.unique(np.sort(shape.corners.reshape(-1, 3), axis=1), axis=0, return_inverse=True, return_counts=True)
        shape = pick(shape, many[same.reshape(-1)] == 1)
    return shape
