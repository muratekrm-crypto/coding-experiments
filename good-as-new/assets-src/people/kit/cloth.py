"""Clothes: thick, cut a little too big, with folds where the body bends.

A piece of clothing is a `Lump` round the flesh of a `Frame`: solids that melt together, folds drawn
into them, and hollows where an arm, a leg or a neck comes out, so that every edge shows how thick the
cloth is. What lies under something else is left away (`under`).
"""
import numpy as np

from hands.sculpt import CM, egg, healed, limb, melted, pick, roomy
from lib import Lump, Shape, Solid, join, lathe, slab, slice_of
from lib.shape import rotation, unit
from people.kit.clay import Clay, clay, stroke
from people.kit.frame import SIDES, Frame, hold
from people.kit.stock import kept

def span(a, b, t):
    return np.asarray(a, float) * (1 - t) + np.asarray(b, float) * t


# --- folds ---------------------------------------------------------------------------------------------------

def crease(lump_: Lump, a, b, at, r, deep, width, start, end, front=(0, 0, -1), slant=0.0) -> None:
    """A crease across a sleeve or a leg that runs from `a` to `b`, part of the way round it: `at` is
    where, 0 to 1, `start` and `end` are degrees, 0 in front, going to his left."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    way = unit(b - a)
    top = unit(np.asarray(front, float) - way * (way @ np.asarray(front, float)))
    side = np.cross(way, top)
    turn = np.radians(np.linspace(start, end, 6))
    points = [span(a, b, at) + (top * np.cos(k) + side * np.sin(k)) * r + way * slant * np.sin((k - turn[0]) / (turn[-1] - turn[0]) * np.pi) for k in turn]
    stroke(lump_, points, deep, width, (0.3, 0.3), bank=0.4, soft=True)


def pull(lump_: Lump, *points, deep=0.8, width=3.0, ends=(0.15, 0.5)) -> None:
    """A long soft fold from one place to another: cloth that hangs, or is pulled."""
    stroke(lump_, points, deep, width, ends, bank=0.4, soft=True)


# --- from clay to cloth ----------------------------------------------------------------------------------------

class Filled:
    """How deep a place lies in a piece of clothing with somebody in it, metres, looked up in a coarse grid."""

    def __init__(self, whole: Clay, hollows, pitch=0.014):
        one = clay(whole.blend, whole.material)
        one.steps = [step for i, step in enumerate(whole.steps) if i not in hollows and step[0] != 'press']
        low, high = whole.bounds
        self.low, self.pitch = low - 0.02, pitch
        axes = [np.arange(a, b + pitch, pitch) for a, b in zip(self.low, high + 0.02)]
        p = np.stack(np.meshgrid(*axes, indexing='ij'), -1)
        self.grid = one._value(p.reshape(-1, 3)).reshape(p.shape[:3]).astype(np.float32)

    def __call__(self, p) -> np.ndarray:
        q = np.clip((p - self.low) / self.pitch, 0, np.array(self.grid.shape) - 1.001)
        i = q.astype(int)
        s, out = q - i, 0.0
        for corner in np.ndindex(2, 2, 2):
            share = np.prod(np.where(corner, s, 1 - s), axis=1)
            out = out + share * self.grid[tuple((i + corner).T)]
        return out


def made(whole: Clay, tris: int, detail: float, seed: int, weigh, hollows=()) -> Shape:
    """One skin over it. `hollows` are the steps that made room for whoever wears it."""
    shape = weigh(healed(whole.shape(tris, detail=detail, uneven=0.0009, seed=seed)).smooth(100))
    shape.filled = Filled(whole, set(hollows))
    return shape


def under(shape: Shape, *outer: Shape, by=0.7) -> Shape:
    """Leaves away what lies more than `by` cm below something else that is worn over it, so nothing shows through.
    Near the edges of that it stays: one can look in there."""
    p = shape.face_centres()
    seen = np.ones(len(p), bool)
    for one in outer:
        low, high = one.v[:, 1].min() + 0.055, one.v[:, 1].max() - 0.04
        seen &= (one.filled(p) > -by * CM) | (p[:, 1] < low) | (p[:, 1] > high)
    left = pick(shape, seen)
    used = np.unique(shape.corners[np.repeat(seen, shape.counts)])
    left.bones, left.weights, left.filled = list(shape.bones), shape.weights[used], shape.filled
    return left


def both_shapes(*shapes: Shape) -> Shape:
    """Several pieces as one, to sew something on that lies over all of them."""
    return join(list(shapes))


def both(a: Solid, b: Solid) -> Solid:
    """Only where two solids are at once."""
    return Solid(lambda p: np.maximum(a.f(p), b.f(p)), np.maximum(a.low, b.low), np.minimum(a.high, b.high))


# --- trousers and skirts ----------------------------------------------------------------------------------------

@kept
def trousers(f: Frame, loose=1.2, hem=2.6, narrow=0.0, craft='weave', colour='cloth_a', tris=1500, detail=0.0046, top=None, seed=1, pressed=False, rolled=False) -> Shape:
    """`hem` is how far above the ground they end, `narrow` takes cloth away at the ankle. `pressed` has
    somebody ironed a line down the front."""
    b, (r0, r1, r2) = f.body, f.body.leg
    t, hollows, rings = clay(0.02, (craft, colour)), [], []
    for one in f.torso(loose * 0.8)[:1 if top is None else 3]:                                                       # overalls go up to the ribs
        t.add(roomy(one), r=0.03)
    t.add(egg(f.hips + [0, 6, 0], (b.waist[0] + loose * 0.6, 9, b.waist[1] + loose * 0.6)), r=0.03)
    for s, w in SIDES.items():
        h, k, a = f.hip[s], f.knee[s], f.ankle[s]
        end = a + unit(a - k) * (a[1] - hem)
        out = r2 + loose * 1.35 + 1.0 - narrow
        t.add(limb(h + [w * 0.4, -1, 0.3], k, r0 + loose * 0.9, r1 + loose), r=0.022)
        t.add(limb(k, end, r1 + loose, out), r=0.02)
        t.add(egg(span(k, end, 0.28) + [0, 0, 1.6], (r1 * 0.9 + loose, 11.0, r1 * 0.95 + loose)), r=0.02)              # the calf
        t.add(egg(k + [0, 0.5, -0.7], (r1 * 0.9 + loose, 5.5, r1 * 0.9 + loose)), r=0.02)                             # and the knee it has learnt
        t.add(egg(h + [w * 0.6, -3.5, 5.0], (r0 * 0.85 + loose, 7.5, r0 * 0.75 + loose)), r=0.03)
    for s, w in SIDES.items():                                                                                       # between the legs
        h, k, a = f.hip[s], f.knee[s], f.ankle[s]
        end = a + unit(a - k) * (a[1] - hem)
        out = r2 + loose * 1.35 + 1.0 - narrow
        # out of the groin, across the lap
        for y, d in ((1.0, 0.9), (-3.5, 0.9), (-8.5, 0.6)):
            pull(t, h + [-w * 5.5, y - 1.0, -r0], h + [w * 1.0, y + 1.6, -r0 - 1], h + [w * 6.5, y + 4.5, -r0 * 0.6], deep=d, width=3.2)
        # under the seat
        pull(t, h + [-w * 5.0, -8.5, r0], h + [w * 1.0, -8.0, r0 + 3], h + [w * 7.0, -5.5, r0 * 0.6], deep=0.9, width=3.0, ends=(0.3, 0.3))
        # the back of the knee and beside it: here it folds a thousand times a day
        for at, d, one, two in ((0.95, 0.8, 85, 275),):
            crease(t, h, k, at, r1 + loose, d, 4.0, one, two)
        for at, d, one, two in ((0.10, 0.8, 85, 275),):
            crease(t, k, end, at, r1 + loose, d, 4.0, one, two)
        # too long: it stands on the shoe and gives way
        full = 1.0 if not rolled else 0.4
        for at, d, one, two, lean in ((0.60, 0.5, -150 * w, 20 * w, 1.6), (0.73, 0.8, -60 * w, 130 * w, -1.6), (0.83, 0.9, 100 * w, 300 * w, 1.4),
                                      (0.90, 0.7, -110 * w, 75 * w, 1.0)):
            crease(t, k, end, at, out, d * full, 3.0, one, two, slant=lean)
        pull(t, k + [w * 4.0, -4, -r1], span(k, end, 0.4) + [w * 2.0, 0, -r1], span(k, end, 0.7) + [-w * 1.0, 0, -r1], deep=0.6, width=3.4)
        stroke(t, [h + [w * (r0 + 1), 2, 0.5], span(h, k, 0.5) + [w * (r0 + 1), 0, 0.5], k + [w * (r1 + 1), 0, 0.8], span(k, end, 0.95) + [w * out, 0, 0.6]],
               0.22, 0.9, (0.05, 0.05), bank=0.5)
        if pressed:
            stroke(t, [h + [w * 1, -6, -r0 - 1], span(h, k, 0.55) + [w * 0.4, 0, -r0], k + [0, 0, -r1 - 1.5], span(k, end, 0.5) + [0, 0, -r1], end + [0, 2, -out]],
                   -0.5, 1.6, (0.1, 0.05))
        # the hem: cut level, hollow, the shoe comes out of it
        t.cut(slab(0.30, 0.2, 0.30).move((end[0] + w * 1.6) * CM, hem * CM - 0.2, end[2] * CM), r=0.004)
        hollows.append(len(t.steps))
        t.cut(limb(end + [0, -4, 0], end + unit(k - end) * 6.0, out - 1.4, out - 2.2), r=0.003)
        if not rolled:
            rings.append(_hem(f, s, end, out, hem, craft, colour))
    # Two legs that touch would melt into one.
    crotch = f.hips[1] - 11.0 - loose
    t.cut(slice_of(np.array([(0, crotch), (0.55, crotch - 6), (1.0, hem - 4), (-1.0, hem - 4), (-0.55, crotch - 6)]) * CM, 0.6, 0.0).turn(x=90).move(0, 0, -0.3), r=0.004)
    if top is not None:
        t.cut(slab(0.8, 0.4, 0.8).move(0, top * CM, 0), r=0.003)
    legs = made(t, tris, detail, seed, lambda shape: f.dress(shape, arms=False), hollows)
    whole = join([legs, *rings])
    whole.filled = legs.filled
    return whole


def _hem(f: Frame, s: str, end, r: float, y: float, craft: str, colour: str) -> Shape:
    """Turned in and sewn: a level edge that is thicker than the rest."""
    ring = lathe([(r - 0.9, 0.0), (r + 0.18, -0.05), (r + 0.32, 0.9), (r - 0.05, 1.9)], 0, 14, steps=1, wobble=0.12)
    return hold(ring.scale(CM).smooth(70).material(craft, colour).move(end[0] * CM, y * CM, end[2] * CM), **{f'shin_{s}': 1.0})


def turn_up(f: Frame, s: str, r: float, at: float, colour: str, craft='weave') -> Shape:
    """A rolled hem, with the paler inside of the cloth out."""
    a, k = f.ankle[s], f.knee[s]
    ring = lathe([(r - 1.2, -1.8), (r + 0.1, -2.3), (r + 0.7, -1.2), (r + 0.6, 1.3), (r + 0.2, 2.1), (r - 0.6, 1.8)], 0, 16, steps=1, wobble=0.18)
    ring.scale(CM).material(craft, colour).aim(k - a)
    way = unit(k - a)
    return hold(ring.move(*((a + way * (at - a[1])) * CM)), **{f'shin_{s}': 1.0})


@kept
def skirt(f: Frame, hem=28.0, wide=5.0, loose=1.4, craft='felt', colour='cloth_b', tris=1100, detail=0.005, pleats=9, seed=2) -> Shape:
    """Hangs from the hips. `wide` is how much further it is at the hem."""
    b = f.body
    t, hollows = clay(0.03, (craft, colour)), []
    low = np.array([0, hem, 1.6])
    seat = f.torso(loose)[0]
    t.add(roomy(seat), egg(f.hips + [0, 6, 0], (b.waist[0] + loose, 9, b.waist[1] + loose)), r=0.03)
    half = (b.seat[0] + wide - 1.0, b.seat[1] + wide - 1.0)
    rows = []
    for x in np.linspace(-1, 1, 5):                                                   # a bell out of rods, wider than deep
        top = f.hips + [x * (b.seat[0] - 5.5), -2, 0.6]
        rows.append(limb(top, low + [x * (half[0] - 9.0), 4, 0], b.seat[1] * 0.93 + loose, half[1] * (1 - 0.10 * x * x)))
    t.add(*rows, r=0.03)
    rng = np.random.default_rng(seed)
    for i in range(pleats):
        a = (i + rng.uniform(-0.22, 0.22)) / pleats * 2 * np.pi
        x, z = np.sin(a), -np.cos(a)
        start = rng.uniform(0.1, 0.45)
        top = f.hips * [0, 1, 1] + [x * b.seat[0], -2 - 14 * start, z * b.seat[1]]
        end = low + [x * half[0], 0, z * half[1]]
        pull(t, top, span(top, end, 0.5) + [x, 0, z], end, deep=rng.uniform(0.9, 1.7), width=rng.uniform(4.0, 5.4), ends=(0.4, 0.0))
    t.cut(slab(1.0, 0.3, 1.0).move(0, hem * CM - 0.3, 0), r=0.004)
    hollow = [limb(low + [x * (half[0] - 9.6), -5, 0], low + [x * (half[0] - 11), 9, 0], half[1] * (1 - 0.10 * x * x) - 1.3, half[1] * 0.8) for x in np.linspace(-1, 1, 5)]
    for h in hollow:
        hollows.append(len(t.steps))
        t.cut(h, r=0.002)
    return made(t, tris, detail, seed, lambda shape: f.dress(shape, arms=False, apart=26.0), hollows)


# --- what is worn above the belt ----------------------------------------------------------------------------------

@kept
def top(f: Frame, more=1.6, hem=None, flare=0.0, sleeves=1.95, room=1.3, neck='round', deep=0.0, front=None, craft='knit', colour='cloth_b', tris=2200,
        detail=0.0044, seed=4, limp=1.0, thick=1.2, puff=0.0, over=1.4) -> Shape:
    """Pullover, shirt, cardigan, jacket, coat: it depends on the numbers.

    more     cm of cloth and air round the body        room     the same round the arms
    hem      height of the lower edge, cm              flare    how much wider it is there
    sleeves  0 none, 1 to the elbow, 2 to the wrist    limp     how many folds it throws
    neck     'round' or 'v'; `deep` cm lower in front
    over     how loose the trousers or the skirt below it are, or None if it is tucked into them
    front    None: closed. Or half the gap at the neck, the chest, the belt and the hem, cm
    """
    b = f.body
    hem = f.hips[1] - 5.0 if hem is None else hem
    t, hollows = clay(0.03, (craft, colour)), []
    for one in f.torso(more):
        t.add(roomy(one), r=0.035)
    t.add(f.yoke(more * 0.55), r=0.03)
    long = hem < f.hips[1] - 9
    if over is not None and hem < f.hips[1] + 4:
        t.add(*[roomy(one) for one in f.seat(over + 1.8)], r=0.03)
    if long:                                                                          # a coat: it hangs from the seat
        low = np.array([0, hem, 1.4])
        half = (b.seat[0] + more + flare, b.seat[1] + more + flare)
        for x in np.linspace(-1, 1, 5):
            t.add(limb(f.hips + [x * (b.seat[0] - 6.0), -1, 0.6], low + [x * (half[0] - 9.0), 0, 0], b.seat[1] * 0.92 + more, half[1] * (1 - 0.12 * x * x)), r=0.03)
    for s, w in SIDES.items():
        if sleeves <= 0:
            t.cut(limb(f.shoulder[s] + [w * 1.0, 3, 0], f.elbow[s], b.sleeve[0] + 1.2), r=0.006)
            continue
        t.add(f.upper_arm(s, room), r=0.03)
        t.add(egg(f.shoulder[s] + [-w * 0.4, -0.6, 0], b.sleeve[0] + room + 0.2 + puff), r=0.025)
        if sleeves > 1:
            t.add(f.lower_arm(s, room, room + 0.6, sleeves - 1 + 0.05), r=0.02)
            t.add(egg(f.elbow[s] + [0, 0, 0.8], b.sleeve[1] + room + 0.3), r=0.02)
    _folds(t, f, more, hem, sleeves, room, limp, long, flare)
    for s, w in SIDES.items():
        if sleeves <= 0:
            continue
        a, c = (f.elbow[s], f.wrist[s]) if sleeves > 1 else (f.shoulder[s], f.elbow[s])
        way, end = unit(c - a), span(a, c, sleeves - 1 if sleeves > 1 else sleeves)
        r = (b.sleeve[1] + (b.sleeve[2] - b.sleeve[1]) * (sleeves - 1) if sleeves > 1 else b.sleeve[0] + (b.sleeve[1] - b.sleeve[0]) * sleeves) + room + 0.3
        t.cut(slab(0.17, 0.12, 0.17, 0.01).aim(way).move(*(end * CM)), r=0.004)
        hollows.append(len(t.steps))
        t.cut(limb(end + way * 6, end - way * 3.5, r + 0.3, r - 0.9), r=0.003)
    t.cut(slab(1.2, 0.8, 1.2).move(0, hem * CM - 0.8, 0), r=0.005)
    inside = _hollow(f, more - thick, hem, flare, long)
    hollows.append(len(t.steps))
    t.cut(inside, r=0.003)
    _neckline(t, f, more, neck, deep)
    if front is not None:
        t.cut(_gap(f, front, hem, more), r=0.007)
    if long or hem < f.hips[1] - 2:
        return made(t, tris, detail, seed, lambda shape: _gives(f, f.dress(shape, arms=sleeves > 0, apart=24.0 if long else 14.0)), hollows)
    return made(t, tris, detail, seed, lambda shape: _gives(f, f.dress(shape, arms=sleeves > 0, legs=False)), hollows)


# How arms are lifted, degrees of his right one about the axes of the room.
LIFTS = ((85, 0, 0), (70, 40, 0), (120, 0, 15), (0, 0, 75), (45, 0, 60), (-40, 0, 0))
# Metres that a lining lies below what it lines.
LINED = 0.0004


def _gives(f: Frame, shape: Shape) -> Shape:
    """Where a lifted arm folds cloth over, one looks through a small hole into the coat. The pull is spread a little
    there, and what still folds has a `lining`: the same faces from the other side."""
    names = list(shape.bones)
    w, rest, normal = shape.weights.copy(), shape.v / CM, shape.face_normals()
    of = np.repeat(np.arange(len(shape.counts)), shape.counts)
    a, b = shape.corners, shape.corners[shape._next_corner()]
    beside = np.bincount(a, minlength=len(rest))[:, None]
    def folded() -> np.ndarray:
        bad = np.zeros(len(shape.counts), bool)
        for s, side in SIDES.items():
            much = w[:, [i for i, name in enumerate(names) if name in (f'arm_{s}', f'elbow_{s}', f'fore_{s}', f'roll_{s}')]].sum(1)
            if not much.any():
                continue
            at, share = f.shoulder[s], np.bincount(of, much[shape.corners]) / shape.counts
            for turn in LIFTS:
                r = rotation(*np.array(turn) * [1, side, side])
                now = Shape.copy(shape)
                now.v = rest * (1 - much[:, None]) + ((rest - at) @ r.T + at) * much[:, None]
                meant = normal * (1 - share[:, None]) + normal @ r.T * share[:, None]
                bad |= (now.face_normals() * meant).sum(1) < 0
        return bad
    for _ in range(5):
        near = np.unique(shape.corners[folded()[of]])
        around = np.zeros_like(w)
        np.add.at(around, a, w[b])
        w[near] = w[near] * 0.5 + (around / beside)[near] * 0.5
    shape = hold(shape, **{name: w[:, i] for i, name in enumerate(names)})
    bad = folded()
    if bad.any():
        shape.lining = pick(shape, bad)
        shape.lining.bones, shape.lining.weights = list(shape.bones), shape.weights[np.unique(shape.corners[bad[of]])]
        shape.lining.v -= np.asarray(shape.lining.point_normals()) * LINED
        shape.lining._turn_inside_out()
        shape.lining.paint('open', 1.8)
    return shape


def lined(shape: Shape) -> list[Shape]:
    """All there is to sew together: only the outside is what other things lie on."""
    return [shape, *([shape.lining] if hasattr(shape, 'lining') else [])]


def _hollow(f: Frame, more: float, hem: float, flare: float, long: bool) -> Solid:
    """Air between the hem and the legs."""
    b, parts = f.body, list(f.torso(more)[:2])
    deep = 9.0
    if not long and hem < f.hips[1] + 4:
        parts = f.seat(more + 0.2)
    if long:
        low = np.array([0, hem, 1.4])
        half = (b.seat[0] + more + flare, b.seat[1] + more + flare)
        parts = [limb(low + [x * (half[0] - 9.0), -4, 0], low + [x * (half[0] - 10.0), deep + 9, 0], half[1] * (1 - 0.12 * x * x), half[1] * 0.8) for x in np.linspace(-1, 1, 5)]
    air = melted(*parts, r=2.0)
    return both(air, slab(1.4, 0.8, 1.4).move(0, (hem + deep) * CM - 0.8, 0))


def _neckline(t: Lump, f: Frame, more: float, neck: str, deep: float) -> None:
    r = 4.4 * f.body.head + 1.0
    base = f.nape + [0, -4.5, 0.2]
    way = unit(f.skull - f.nape)
    t.cut(limb(base + way * 1.5, base + way * 26, r, r + 5.0), r=0.005)
    if neck == 'v' or deep:
        d = deep or 12.0
        y = f.nape[1]
        outline = np.array([(r * 0.92, y + 6), (r * 0.80, y - 4), (0.5, y - 5 - d), (-0.5, y - 5 - d), (-r * 0.80, y - 4), (-r * 0.92, y + 6)])
        if neck == 'round':
            outline = np.array([(r * 0.95, y + 6), (r * 0.86, y - 3 - d * 0.5), (r * 0.5, y - 5 - d), (-r * 0.5, y - 5 - d), (-r * 0.86, y - 3 - d * 0.5), (-r * 0.95, y + 6)])
        t.cut(slice_of(outline * CM, 0.36, 0.004).turn(x=90).move(0, 0, -0.35 + f.nape[2] * CM), r=0.006)


def _gap(f: Frame, front, hem: float, more: float) -> Solid:
    """What an open front leaves free, seen from the front."""
    a, c, d, e = front
    y0, y1, y2 = f.nape[1], f.chest[1] - 4, f.waist[1]
    right = [(a, y0 + 8), (a, y0 - 3), (c, y1), (d, y2), (e, max(hem, y2 - 60)), (e, hem - 8)]
    outline = np.array(right + [(-x * 0.9 - 0.2, y) for x, y in right[::-1]])
    return slice_of(outline * CM, 0.40, 0.004).turn(x=90).move(0, 0, -0.40 + 0.01)


def _folds(t: Lump, f: Frame, more, hem, sleeves, room, limp, long, flare) -> None:
    b = f.body
    if limp <= 0:
        return
    for s, w in SIDES.items():
        a, e, h = f.shoulder[s], f.elbow[s], f.wrist[s]
        if sleeves > 0:
            r = b.sleeve[1] + room
            # The inside of the elbow is in front, where the hand goes when it is lifted.
            for at, d, wd, one, two in ((0.93, 0.9, 2.8, -100, 100), (0.79, 0.8, 3.0, -115 * w, 60 * w), (0.62, 0.6, 3.2, -30 * w, 120 * w), (0.42, 0.55, 3.4, -140 * w, 10 * w)):
                if at < sleeves:
                    crease(t, a, e, at, r, d * limp, wd, one, two, slant=-1.6)
        if sleeves > 1.4:
            for at, d, wd, one, two in ((0.08, 0.9, 2.6, -100, 100), (0.24, 0.7, 2.8, -60 * w, 125 * w), (0.44, 0.7, 2.8, -130 * w, 50 * w),
                                        (0.62, 0.8, 2.6, -20 * w, 170 * w), (0.78, 0.9, 2.4, -170 * w, 20 * w)):
                if at < sleeves - 1.08:
                    crease(t, e, h, at, r - 0.6, d * limp, wd, one, two, slant=1.5)
        # out of the armpit, over chest and back
        c, z = f.chest, b.chest[1] + more
        x = b.shoulders
        for one, two, d in (((x * 0.80, -4, -z * 0.55), (x * 0.36, -14, -z), 0.8), ((x * 0.86, -7, -z * 0.3), (x * 0.52, -24, -z), 0.7),
                            ((x * 0.84, -4, z * 0.6), (x * 0.30, -11, z), 0.8), ((x * 0.88, -8, z * 0.4), (x * 0.45, -23, z), 0.7)):
            one, two = (c + np.array(p) * [w, 1, 1] + [0, 4, 0] for p in (one, two))
            pull(t, one, span(one, two, 0.5) + [0, -1.2, 0], two, deep=d * limp, width=3.4, ends=(0.1, 0.6))
        # where it bags above the belt
        y0 = f.waist[1]
        for y, d in ((3.0, 0.7), (-4.0, 0.8), (-10.5, 0.7)):
            if y0 + y > hem + 3:
                k = b.waist[0] + more
                pull(t, (w * 2.0, y0 + y - 2.4, -b.waist[1] - b.belly - more), (w * k * 0.7, y0 + y - 0.4, -b.waist[1] * 0.8 - more), (w * k, y0 + y + 0.6, 0.5),
                     (w * k * 0.8, y0 + y - 0.6, b.waist[1] * 0.8), deep=d * limp, width=3.4, ends=(0.35, 0.35))
        if long:
            low, k = hem + 1, b.seat[0] + more + flare
            for x, z, d in ((0.35, -1, 1.0), (0.80, -0.72, 1.2), (0.98, 0.25, 0.9), (0.62, 0.9, 1.2), (0.2, 1, 0.9)):
                high = f.hips + [w * x * (b.seat[0] + 1), -2 - 6 * abs(x - 0.5), z * (b.seat[1] + more)]
                pull(t, high, (w * x * k, (high[1] + low) / 2, z * (b.seat[1] + more + flare * 0.5)), (w * x * k, low, z * (b.seat[1] + more + flare)),
                     deep=d * limp * 1.1, width=4.6, ends=(0.5, 0.0))
    for y, d in ((2.0, 0.7), (-5.0, 0.8)):                                             # across the small of the back
        y += f.waist[1]
        if y > hem + 3:
            pull(t, (-b.waist[0] * 0.7, y + 1.0, b.waist[1] + more), (-2, y - 1.2, b.waist[1] + more + 2), (4, y - 0.8, b.waist[1] + more + 2),
                 (b.waist[0] * 0.75, y + 1.2, b.waist[1] + more), deep=d * limp, width=3.6, ends=(0.3, 0.3))
