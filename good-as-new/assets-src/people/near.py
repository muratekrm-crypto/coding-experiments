"""Heads for people one talks to from forty centimetres away. The kit makes the clay; what is here was done to
it afterwards by somebody with a small brush and a lot of patience: an iris in strokes, a light in the eye,
freckles, sun and years, ears that can be pricked.
Centimetres of the head's own, as in the kit.
"""
import hashlib
import inspect

import numpy as np

from hands.sculpt import CM, egg, pick
from lib import Shape, join, lathe
from lib.shape import unit
from people.kit import cloth
from people.kit.clay import bead, clay
from people.kit.frame import SIDES, ease, hold
from people.kit.hair import lower_edge
from people.kit.head import Face, Head, flushed

STAIN = 0.08                                                     # sun or years, in the channel for oil; `puppet-skin.ts` makes a colour of it


class Near(Head):
    """A head with a face of its own. Its maker overrides `more` (clay on top of the numbers), `stains` (how much sun or
    age there is at a place, 0 to 1) and `blood` (how much redder than usual)."""

    third = 'grey_dark'                                           # single strokes in the iris
    pupil = 0.40
    spark = (17.0, 17.0, 0.20)                                    # the light in the eye: to his right, up, how big
    stain: tuple | None = None                                    # what sun or years mix into the skin, and how much of it
    over = 0.05                                                   # and what it covers in the channel for oil: up to 0.42 shaven chins and warm cheeks too
    listens = False                                               # his ears have bones of their own

    def __init__(self, face: Face, *more, **how):
        super().__init__(face, *more, **how)
        self.numbers = (*self.numbers, hashlib.sha1((inspect.getsource(Near) + inspect.getsource(type(self))).encode()).hexdigest())

    # --- for whoever makes a face ---------------------------------------------------------------------------------

    def more(self, h) -> None:
        """Clay that no number stands for."""

    def stains(self, p) -> np.ndarray:
        return np.zeros(len(p))

    def blood(self, p) -> np.ndarray:
        return np.zeros(len(p))

    # --- clay -----------------------------------------------------------------------------------------------------

    def _hollows(self, h) -> None:
        super()._hollows(h)
        self.more(h)

    # --- ears that move ------------------------------------------------------------------------------------------

    def bones(self, skeleton, frame) -> None:
        for s, w in SIDES.items() if self.listens else ():
            at = frame.head_place((w * (self.face.skull[0] - 0.6), 0.4, 1.6))
            skeleton.bone(f'ear_{s}', at * CM, (at + [0, 2.0, 0]) * CM, 'head', (0, 0, -1))

    def weigh(self, shape: Shape) -> Shape:
        shape = super().weigh(shape)
        if not self.listens:
            return shape
        p = shape.v / CM
        rest = {name: shape.weights[:, i].copy() for i, name in enumerate(shape.bones)}
        for s, w in SIDES.items():
            # Behind the cheekbone, and further out than the skull is there.
            out = w * p[:, 0] - self.face.skull[0] * np.sqrt(np.clip(1 - ((p[:, 1] - 3.0) / 14.0) ** 2, 0, 1))
            mine = ease((out + 0.3) / 1.5) * ease((p[:, 2] + 3.0) / 1.6) * ease((p[:, 1] + 11.0) / 2.0)
            rest = {name: part * (1 - mine) for name, part in rest.items()}
            rest[f'ear_{s}'] = mine
        return hold(shape, **rest)

    # --- colours ----------------------------------------------------------------------------------------------------

    def _coloured(self, shape: Shape, made, owner) -> Shape:
        shape = super()._coloured(shape, made, owner)
        p = shape.v / CM
        wet = shape.point['wet']
        wet = np.maximum(wet, flushed(np.clip(self.blood(p), 0, 1)))
        shape.point['wet'] = np.where((wet < self.over) & (self.stains(p) > 0.5), STAIN, wet)
        return shape

    # --- eyes -------------------------------------------------------------------------------------------------------

    def eyeball(self, side: str, sides=36) -> Shape:
        """An iris painted in strokes round a pupil that is not quite round, and the window that is in every living eye."""
        f = self.face
        e, k = f.eye, f.eye / 1.72
        rings = np.array([0, self.pupil, 0.55, 0.78, 0.97, 1.07]) * k
        a = np.concatenate([np.arcsin(rings / e), np.radians([54, 78, 115, 180])])
        bulge = 0.07 * np.clip(1 - (a / np.arcsin(1.10 * k / e)) ** 2, 0, 1)
        r = (e + bulge) * CM
        shape = lathe(np.stack([np.sin(a) * r, np.cos(a) * r], 1)[::-1], 0, sides, wobble=0).smooth(180)
        c = shape.face_centres()
        off = np.degrees(np.arctan2(np.hypot(c[:, 0], c[:, 2]), c[:, 1]))
        ring = np.searchsorted(np.degrees(a[1:6]), off)            # 0 pupil, 1 to 3 iris, 4 its edge, 5 the white
        sector = np.floor((np.degrees(np.arctan2(c[:, 0], c[:, 2])) % 360) / 360 * sides).astype(int)
        rng = np.random.default_rng(f.seed * 2 + (side == 'l'))
        luck = rng.random((3, sides))
        shape.material('porcelain', 'white')
        colours = [('black', ring == 0), (f.ring, ring == 4)]
        for j, usual in ((1, f.iris[1]), (2, f.iris[0]), (3, f.iris[0])):
            mine = luck[j - 1][sector % sides]
            colours += [(usual, ring == j), (f.iris[1], (ring == j) & (mine < (0.0, 0.42, 0.18)[j - 1])), (self.third, (ring == j) & (mine > (0.93, 0.88, 0.62)[j - 1]))]
        for colour, where in colours:
            shape.material('porcelain', colour, where=lambda p, n, where=where: where)
        shape.aim('-z')
        right, up, big = self.spark
        way = np.array([np.sin(np.radians(right)), np.sin(np.radians(up)), -np.cos(np.radians(np.hypot(right, up)))])
        way /= np.linalg.norm(way)
        spot = lathe([(0, 0.0006), (big * k * CM * 0.7, 0.0005), (big * k * CM, 0)][::-1], 0, 8, steps=1, wobble=0).smooth(180).material('porcelain', 'white')
        whole = join(shape, spot.aim(way).move(*(way * (e + 0.09) * CM))).wear(0, 0)
        whole.paint('open', lambda p, n: 1 - 0.45 * np.clip((p[:, 1] / CM - 0.2) / 1.2, 0, 1), 'min')
        return whole.move(*(self.eyes[side] * CM))


def spots(p, seed: int, count: int, box, r=(0.25, 0.5), fall=1.0) -> np.ndarray:
    """1 inside of freckles and age spots strewn over a box ((x0, x1), (y0, y1), (z0, z1)): only as many as it says, and
    never two of a size."""
    rng = np.random.default_rng(seed)
    at = np.stack([rng.uniform(*side, count) for side in box], 1)
    size = rng.uniform(*r, count)
    out = np.zeros(len(p))
    for q, s in zip(at, size):
        out = np.maximum(out, (np.linalg.norm((p - q) / [1, 1, 3.0], axis=1) < s * 2 ** fall).astype(float))
    return out


# --- hair, one by one ---------------------------------------------------------------------------------------------------

def bristles(lines, out, r, high=0.5) -> Shape:
    """Many hairs at once: `lines` is hairs × points × xyz from root to tip, `out` where the light is meant to see them
    from at each of those points, `r` half the width of each. A hair is a little roof with a point: one never sees it from
    below. All of them take the light as the whole tuft would, and that is what makes them soft."""
    p, out = np.asarray(lines, float), unit(np.asarray(out, float))
    n, k = p.shape[:2]
    way = unit(np.gradient(p, axis=1))
    side = unit(np.cross(way, out))
    up = np.cross(side, way)
    w = (np.asarray(r)[:, None] * np.interp(np.linspace(0, 1, k)[:-1], [0, 0.35, 0.7, 1], [0.3, 1, 0.85, 0.4]))[..., None]
    a, s, u, o = p[:, :-1], side[:, :-1], up[:, :-1], out[:, :-1]
    rings = np.stack([a - s * w, a + u * w * high, a + s * w], 2).reshape(n, -1, 3)
    light = np.stack([unit(o - s * 0.45), o, unit(o + s * 0.45)], 2).reshape(n, -1, 3)
    m = 3 * (k - 1) + 1
    one = [f for j in range(k - 2) for i in (0, 1) for f in [[3 * j + i, 3 * j + i + 1, 3 * j + i + 4, 3 * j + i + 3]]] + [[3 * (k - 2) + i, 3 * (k - 2) + i + 1, m - 1] for i in (0, 1)]
    counts, corners = np.tile([len(f) for f in one], n), np.concatenate([np.array([i for f in one for i in f]) + m * j for j in range(n)])
    long = np.concatenate([np.zeros((n, 1)), np.cumsum(np.linalg.norm(np.diff(p, axis=1), axis=2), 1)], 1)
    across = np.concatenate([np.tile([-1.0, 0.0, 1.0], k - 1), [0.0]])[None] * np.asarray(r)[:, None]
    along = np.concatenate([np.repeat(long[:, :-1], 3, 1), long[:, -1:]], 1)
    uv = np.stack([across + np.arange(n)[:, None] * 0.37, along + np.arange(n)[:, None] * 0.61], -1).reshape(-1, 2) * CM
    shape = Shape(np.concatenate([rings, p[:, -1:]], 1).reshape(-1, 3) * CM, counts, corners, uv[corners])
    if (shape.face_normals() * out[:, 0][np.repeat(np.arange(n), len(one))]).sum() < 0:
        shape._turn_inside_out()
    shape.hint = np.concatenate([light, out[:, -1:]], 1).reshape(-1, 3)
    shape.smooth(180)
    shape.point['open'][:] = 2.4                                  # one shades the other, but it is not soot
    return shape


def coloured_hairs(shape: Shape, each: np.ndarray, colours) -> Shape:
    """`each` says for every hair which of `colours` it has."""
    of = np.repeat(each, len(shape.counts) // len(each))
    for i, colour in enumerate(colours):
        shape.material('hair', colour, where=lambda *_: of == i)
    return shape


def brow(head: Head, skin, side: str, rng, hairs=44, r=0.085, long=5.0, hair=1.7, wild=0.5, near=0.6, arch=0.5, high=0.55, colour='hair', stray='white') -> Shape:
    """A brow of single hairs on a soft core: up beside the nose, outwards over the eye, down at the temple. `high` is
    half its height, `hair` how long one of them is, `wild` how little it cares."""
    w, i = SIDES[side], list(SIDES).index(side)
    f = head.face
    y0 = 2.35 + f.brow_high[i]
    middle = lambda k: y0 + arch * np.sin(k * 2.7) - 0.95 * k * k + f.tilt[i] * (1 - 1.6 * k)
    thick = lambda k: high * np.interp(k, [0, 0.15, 0.45, 0.75, 1], [0.7, 1.0, 1.0, 0.75, 0.3])
    core = clay(0.005, ('hair', colour)).add(bead([skin.front(w * (near + 0.35 + (long - 0.5) * k), middle(k) + 0.12 * high, -0.04) for k in np.linspace(0, 0.92, 5)], np.array([thick(k) for k in np.linspace(0, 0.92, 5)]) * 0.42))
    core = core.shape(56, detail=0.0016, uneven=0.0002)
    under = np.array([np.dot(p - np.array(q), n) < -0.0004 or n[1] < -0.35 for p, (q, n, *_) in ((p, skin.find.find_nearest(p)) for p in core.v)])
    core = pick(core, ~np.logical_and.reduceat(under[core.corners], core.starts))
    lines, out = [], []
    order = rng.permutation(hairs)
    for n in order:
        k, v = (n + rng.random()) / hairs, rng.uniform(-1.0, 0.7)
        x, y = near + long * k, middle(k) + v * thick(k)
        # They close towards the middle like the feathers of an arrow, but for the ones that never do.
        way = np.interp(k, [0, 0.12, 0.35, 0.7, 1], [78, 55, 22, -12, -38]) - 16 * v + rng.normal(0, 13) * wild
        much = hair * np.interp(k, [0, 0.2, 0.7, 1], [0.75, 1, 1, 0.7]) * rng.uniform(0.75, 1.2)
        curl = np.radians(way) - np.radians(rng.uniform(10, 34)) * np.array([0, 0.5, 1.0])
        steps = np.array([0, 0.45, 1.0]) * much
        xs, ys = x + np.cos(curl) * steps, y + np.sin(curl) * steps
        lift = 0.10 + (0.16 + 0.30 * high) * rng.random()
        stands = np.array([0.02, lift, lift * 0.7 + wild * rng.random() ** 2 * 0.8])
        q = []
        for a, b, off in zip(xs, ys, stands):
            b = max(b, middle(np.clip((a - near) / long, 0, 1.15)) - thick(np.clip((a - near) / long, 0, 1)) - 0.10)       # nothing hangs over the eye
            z = min(skin.front(w * a, b + more)[2] for more in (0, 0.2, 0.4))
            q.append((w * a, b, z - off))
        lines.append(q)
        out.append([unit(skin.on(p) - skin.on(p, -1.0) + np.array([0, (p[1] - middle(k)) * 0.8 + 0.25, -0.5])) for p in np.array(q)])
    many = coloured_hairs(bristles(lines, out, r * rng.uniform(0.8, 1.2, hairs)), (rng.random(hairs) < 0.3).astype(int), (colour, stray))
    shape = join(core, many).wear(0, 0.3)
    # The outer end stays nearly where it is: a head is narrower there.
    hang = 1 - 0.7 * ease((w * shape.v[:, 0] / CM - near - 0.4 * long) / (0.55 * long))
    return unfolded(hold(shape, head=1 - hang, **{f'brow_{side}': hang}))


def add_brows(p, how: dict) -> None:
    """Both of them on a `Person`: `how` is his `on_face`."""
    for side in SIDES:
        shape = p.frame.in_head(how[f'brow.{side}'])
        p.add(f'brow.{side}', shape, edge=lower_edge(shape, side))


def moustache(head: Head, skin, rng, hairs=(26, 30), r=0.080, wide=4.3, drop=0.6, full=1.3, gap=0.02, colour='hair', stained=None) -> Shape:
    """Hair by hair, combed to both sides: short ones below, and over them long ones from under the nose. `stained` tells
    how yellow it is at (x, y): 0 not at all, 1 like old paper."""
    top, s = min(head.low(-7.0), head.under_nose + 0.45), wide / 3.6
    lines, out, short, soft = [], [], [], []
    middle = np.array([0, top - 1.0, 0])
    def there(w, k, t, off):
        """Where the hair that begins at `k` between the middle and the corner is, `t` of its way down."""
        begins, ends = np.array([gap + 2.3 * k * s, -0.05 - 0.45 * k * k]), np.array([gap + (0.10 + 4.2 * k ** 0.9) * s, -1.9 * (0.55 + 0.45 * full) - drop * k ** 1.5])
        turn = np.array([gap + (0.06 + 3.1 * k) * s, -0.75 - 0.55 * k])
        x, y = begins * (1 - t) ** 2 + turn * 2 * t * (1 - t) + ends * t * t if t < 1 else ends + (ends - turn) * (t - 1)
        # Straight off his face and hardly to the side, or every hair would have a knee where the cheek turns away.
        return skin.front(w * x, top + y) + unit(np.array([w * x * 0.05, 0.10, -1.0])) * off * np.interp(t, [0, 0.25, 0.6, 1], [0.12, 0.72, 0.80, 0.42]) * full
    parts = []
    for w in (1, -1):
        parts.append(clay(0.005, ('hair', colour)).add(bead([there(w, k, 0.42, 0.05) for k in (0.10, 0.36, 0.62, 0.84)], np.array([0.22, 0.38, 0.30, 0.10]) * full)).shape(70, detail=0.0018, uneven=0.0002))
        for coat, many in enumerate(hairs):
            for i in rng.permutation(many):
                k = np.clip((i + rng.uniform(-0.2, 1.2)) / many, 0, 1) ** 1.15
                a, b = (rng.uniform(0.25, 0.5), rng.uniform(0.92, 1.12)) if coat == 0 else (rng.uniform(-0.02, 0.10), rng.uniform(0.72, 1.06))
                bow, off = rng.normal(0, 0.035), (0.72 + 0.22 * rng.random()) if coat == 0 else (0.92 + 0.38 * rng.random())
                q = np.array([there(w, np.clip(k + bow * t, 0, 1.03), t, off) for t in np.linspace(a, b, 4)]) + rng.uniform(-0.05, 0.05, (4, 3)) * [1, 1, 0.5]
                (short if coat == 0 else lines).append(q)
                (soft if coat == 0 else out).append([unit(np.array([(p[0] - middle[0]) * 0.13, (p[1] - middle[1]) * 0.42 + 0.25, -1.0])) for p in q])
    for some, light, k in ((short, soft, [0, 1, 3]), (lines, out, [0, 1, 2, 3])):
        some, light, n = np.array(some)[:, k], np.array(light)[:, k], len(some)
        shape = bristles(some, light, r * rng.uniform(0.8, 1.2, n))
        if stained is not None:
            # It runs out hair by hair, and tips have had more of it than roots.
            much = np.array([stained(*q[len(k) // 2][:2]) for q in some]) + rng.normal(0, 0.22, n)
            of, last = np.repeat(np.arange(n), len(shape.counts) // n), np.tile(np.arange(len(shape.counts) // n) >= len(shape.counts) // n - 2, n)
            level = much[of] + np.where(last, 0.12, -0.04)
            shape.material('hair', colour)
            for name, least in (('wool_cream', 0.28), ('paper_yellow', 0.62), ('mustard', 1.15)):
                shape.material('hair', name, where=lambda *_: level > least)
        else:
            shape.material('hair', colour)
        parts.append(shape)
    shape = join(parts).wear(0, 0.3)
    x = shape.v[:, 0] / CM
    cheeks = {f'cheek_{side}': 0.35 * ease((w * x - 1.0) / 3.0) for side, w in SIDES.items()}
    return unfolded(hold(shape, head=1 - sum(cheeks.values()), **cheeks))


def finer(shape: Shape, by=1.7) -> Shape:
    """Knitting and weaving that is right from three metres is a basket from forty centimetres: here are more stitches."""
    shape.uv = shape.uv * by
    return shape


def in_sleeves(shape: Shape, coat: Shape, by: float) -> Shape:
    """`cloth.under` for a sleeve in a sleeve. A lifted arm folds both of them, and the inner one would look out through
    the fold: down to where the forearm begins there is only one."""
    left = cloth.under(shape, coat, by=by)
    upper = [i for i, name in enumerate(left.bones) if name.startswith(('arm_', 'elbow_'))]
    of_face = np.repeat(np.arange(len(left.counts)), left.counts)
    share = np.bincount(of_face, left.weights[:, upper].sum(1)[left.corners]) / left.counts
    stays = (share < 0.06) | (coat.filled(left.face_centres()) > -0.3 * CM)
    bare = pick(left, stays)
    used = np.unique(left.corners[stays[of_face]])
    bare.bones, bare.weights, bare.filled = list(left.bones), left.weights[used], left.filled
    return bare


def strands(shape: Shape) -> np.ndarray:
    """Which thread of a brow or a moustache each face belongs to, as numbers from 0."""
    of_face = np.repeat(np.arange(len(shape.counts)), shape.counts)
    label = np.arange(len(shape.v))
    while True:
        low = np.full(len(shape.counts), len(shape.v))
        np.minimum.at(low, of_face, label[shape.corners])
        new = label.copy()
        np.minimum.at(new, shape.corners, low[of_face])
        if (new == label).all():
            return np.unique(label[shape.corners[shape.starts]], return_inverse=True)[1].reshape(-1)
        label = new


def brown(shape: Shape, where=None) -> Shape:
    """Hands and arms that have been in the sun as long as the face: the same colour, in the same way."""
    wet = shape.point['wet']
    sun = np.ones(len(wet), bool) if where is None else where(shape.v / CM)
    shape.point['wet'] = np.where(sun & (wet < 0.25), STAIN, wet)
    return shape


def drawn_in(shape: Shape, axis, above: float, by=0.10, over=4.0) -> Shape:
    """What is worn under something else: smaller from `above` upwards (cm), so it doesn't come through when somebody
    moves. `axis` is the middle of the body there."""
    k = 1 - by * ease((shape.v[:, 1] / CM - above) / over)
    for i in (0, 2):
        shape.v[:, i] = axis[i] * CM + (shape.v[:, i] - axis[i] * CM) * k
    return shape


def rolled(f, s: str, at=(-0.50, -0.24), r=7.0, thick=0.8, craft='weave', colour='cloth_b') -> Shape:
    """A short sleeve turned up at its end. It begins inside the sleeve, so one can't look in from above."""
    a, b = (f.elbow[s] + (f.shoulder[s] - f.elbow[s]) * -t for t in at)
    way = unit(b - a)
    side = unit(np.cross(way, (0.1, 1, 0.2)))
    top = np.cross(side, way)
    k = np.arange(14) / 14 * 2 * np.pi
    rows = []
    for x, more in ((-0.12, -2.2), (0.02, 0.2), (0.10, thick), (0.90, thick * 0.9), (1.0, 0.3), (0.92, -0.7), (0.3, -1.6)):
        ring = (r + more + 0.14 * np.sin(k * 2 + x * 3))[:, None] * (np.cos(k)[:, None] * top * 0.96 + np.sin(k)[:, None] * side)
        rows.append(a + (b - a) * (x + 0.05 * np.sin(k + 1)[:, None]) + ring)
    shape = Shape.grid(np.array(rows)[:, ::-1] * CM, False, True).smooth(75).material(craft, colour).wear(0, 0.6)
    return hold(shape, **f._arm(shape.v / CM, s))


def one_piece(shape: Shape, f, s: str) -> None:
    """A hand and the bare arm it hangs on are two pieces, and the end of the hand would lie round the arm like the
    edge of a glove. So it gets thinner there and goes into it."""
    piece = strands(shape)
    arm = piece[np.argmax(shape.face_centres()[:, 1])]
    hand = np.setdiff1d(shape.corners[np.repeat(piece != arm, shape.counts)], shape.corners[np.repeat(piece == arm, shape.counts)])
    p, a, way = shape.v[hand] / CM, f.wrist[s], f.elbow[s] - f.wrist[s]
    t = (p - a) @ way / (way @ way)
    on = a + t[:, None] * way
    shape.v[hand] = (on + (p - on) * (1 - 0.34 * ease((t - 0.04) / 0.20))[:, None]) * CM


def parted(shape: Shape, first: np.ndarray) -> tuple[Shape, Shape]:
    """One garment in two pieces, by faces: a sleeve that isn't there while a jacket is worn over it."""
    out = []
    for chosen in (first, ~first):
        part = pick(shape, chosen)
        used = np.unique(shape.corners[np.repeat(chosen, shape.counts)])
        part.bones, part.weights = list(shape.bones), shape.weights[used]
        out.append(part)
    return out[0], out[1]


def unfolded(shape: Shape) -> Shape:
    """Without the crumb of a face that was left folded back over its neighbour when clay was thinned out."""
    a, b = shape.corners, shape.corners[shape._next_corner()]
    _, same = np.unique(np.round(shape.v, 6), axis=0, return_inverse=True)
    a, b = same.reshape(-1)[a], same.reshape(-1)[b]
    way = a * (len(shape.v) + 1) + b
    owner = np.repeat(np.arange(len(shape.counts)), shape.counts)
    area, bad = np.linalg.norm(shape.face_vectors(), axis=1), np.zeros(len(shape.counts), bool)
    order = np.argsort(way, kind='stable')
    for i, j in zip(order, order[1:]):
        if way[i] == way[j] and a[i] != b[i]:
            bad[min(owner[i], owner[j], key=lambda one: area[one])] = True
    if not bad.any():
        return shape
    used = np.unique(shape.corners[np.repeat(~bad, shape.counts)])
    out = pick(shape, ~bad)
    if shape.weights is not None:
        out.bones, out.weights = list(shape.bones), shape.weights[used]
    return out
