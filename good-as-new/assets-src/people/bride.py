"""The bride, 26, who sells tickets at the bus station: a big mouth that has learnt to be understood through a hole the
size of a saucer, and a nose that comes through it first. Shoulders that lean on a counter eight hours a day. Her hair
has cost four hours and doesn't belong to her yet. Under all that white are the red trainers she can stand in.

The skirt and the veil hang on nets (`kit/drape.py`): the game lets them fall. `veil`, `note_1` to `note_6` and the
black gloves come and go; `holes_1` to `holes_6` are what a note leaves behind.
"""
import numpy as np

from hands.sculpt import CM, bead, egg, limb, yarn
from lib import Pack, Shape, join, lathe, text
from lib import style as crafts
from lib.ops import tree
from lib.shape import unit
from people import bride_gown as gown
from people.kit import cloth, hair, trims
from people.kit.clay import clay, stroke
from people.kit.drape import Net
from people.kit.frame import SIDES, Body, ease, hold
from people.kit.head import Face
from people.kit.limbs import OURS, SLIM
from people.kit.person import Person
from people.kit.skin import softened
from people.kit.stock import kept
from people.near import Near, add_brows, brow

PACK = 'bride'
LIMIT = 62_000

BODY = Body(tall=164, head=1.36, legs=0.445, neck=11.8, shoulders=15.8, slope=0.0, hips=7.2, chest=(13.4, 9.6), waist=(11.4, 9.2), seat=(14.0, 11.2), bust=3.0, stoop=4.0,
            arm=(24.0, 22.6), sleeve=(4.5, 3.8, 2.9), leg=(8.0, 5.8, 4.3), foot=0.97, hand=0.97)
FACE = Face(age=26, skull=(7.6, 8.5, 9.3), long=0.1, jaw=5.7, chin=(2.0, 1.7, 1.9), chin_at=(-0.1, 0.1, -0.4), cheekbone=1.1, cheeks=(1.15, 1.0), thumbs=0.16, ridge=(0.3, 0.25), brow_high=(0.20, 0.75), tilt=(-0.15, 0.05),
            nose=1.08, nose_long=0.25, nose_wide=0.72, hump=1.2, tip=0.92, droop=0.2, wings=(0.86, 0.8), bent=0.12, eye=2.08, eyes=((3.75, 0.0, -6.55), (-3.7, 0.1, -6.57)), open=(29.0, 27.0), below=(-24.0, -25.0),
            slant=-5.0, bags=(0.0, 0.05), hoods=(0.1, 0.05), iris=('olive', 'oak'), lash='hair_black', ear=(0.86, 0.84), ear_out=(24.0, 28.0), lobe=1.1, folds=0.05, crow=0.0, forehead=0.0, frown=0.0, jowl=0.0,
            lips=1.0, lip='tomato', wide=1.16, corner=(0.35, 0.65), red=0.4, flush=0.9, neck=(3.5, 4.0), cords=0.3, seed=26)
SLOTS = dict(skin='skin_2', hair='hair_red', cloth_a='white', cloth_b='white', extra='wool_cream')

COLUMNS, ROWS = 14, 4
CAUGHT = 5                                                        # so often is the felt taken up with a stitch and a rose
VEIL = (0.0, 11.2, 9.6)                                           # the comb, under the coil of her hair, in the head's own cm


class SKULL(Near):
    third = 'mustard'
    tapers = 0.7
    own = {'smile': dict(corner=(1.5, 1.8)), 'wide': dict(w=4.1, corner=(0.8, 1.0)), 'half': dict(corner=(-0.2, 1.9)), 'pressed': dict(corner=(-0.2, -0.45)),
           'small': dict(w=2.1, up=0.42, down=0.85, lips=0.85, top=0.5)}

    def more(self, h):
        for w in (1, -1):
            h.add(egg((w * 4.9, self.low(-4.4), -6.6), (2.1, 1.7, 1.9)), r=0.018)

    def mouth(self, kind: str) -> Shape:
        """A gap between her front teeth, wide enough for a ticket."""
        shape = super().mouth(kind)
        teeth = shape.surface == crafts.surface('clay', self.face.teeth[0])
        mine = np.unique(shape.corners[np.repeat(teeth, shape.counts)])
        x, y = (shape.v[mine, i] / CM for i in (0, 1))
        upper = y > np.median(y) if kind in ('teeth', 'ciyk') and len(mine) else np.ones(len(mine), bool)
        at = {'half': -0.35}.get(kind, 0.0)
        between = upper & (np.abs(x - at) < 0.2)
        shape.v[mine[between], 2] += 0.9 * CM
        shape.point['open'][mine[between]] = 0.1
        aside = upper & (np.abs(x - at) >= 0.2) & (np.abs(x - at) < 0.7)
        shape.v[mine[aside], 0] += np.sign(x[aside] - at) * 0.10 * CM
        return shape


# --- cloth that falls -----------------------------------------------------------------------------------------------

def skirt_net(f) -> Net:
    top, low = f.waist[1] + 0.6, 1.4
    w, d = f.body.waist[0] + 1.9, f.body.waist[1] + 1.9
    def place(a, t, out):
        a, t, out = (np.asarray(one, float) for one in (a, t, out))
        k, fall = 2 * np.pi * a, np.clip(t, 0, 1.2) ** 0.66
        x, z = np.sin(k), -np.cos(k)
        behind = 0.5 + 0.5 * z                                    # longer behind, as such a thing is
        across, deep = w + (36.5 - w) * fall + out, d + (33.0 + 6.0 * behind - d) * fall + out
        return np.stack([x * across, top + (low - top) * t, z * deep + f.waist[2] + 1.0 * t], -1)
    return Net('skirt', COLUMNS, ROWS, place, by={'hips': 0.35, 'waist': 0.65}, starch=(0.16, 0.10, 0.065, 0.05))


def veil_net(f) -> Net:
    """From the comb over the back of her head to her elbows, and further."""
    y0, z0 = f.head_place(VEIL)[1:]
    end = f.waist[1] - 22.0
    def place(a, t, out):
        a, t, out = (np.asarray(one, float) for one in (a, t, out))
        u = a * 2 - 1
        half = 9.4 + 17.2 * np.clip(t, 0, 1.2) ** 0.8
        round_ = 1 - 0.55 * u * u
        z = z0 + (6.0 * np.sin(np.clip(t, 0, 1) ** 0.6 * np.pi * 0.62) + 2.0 * t) * round_ - 5.2 * u * u * (1 - t) + out
        return np.stack([-u * half, y0 + (end - y0) * t - 1.4 * u * u * (1 - t), z], -1)
    return Net('veil', 5, 4, place, by={'comb': 1.0}, starch=(0.05, 0.015, 0.006, 0.004), round=False, hinge='comb')


def folds(a, s):
    """Fourteen big ones, none like another, and they open downwards."""
    wave = np.cos(2 * np.pi * 14 * a + 0.8 * np.sin(2 * np.pi * 3 * a))
    return s ** 0.75 * (2.3 * np.sign(wave) * np.abs(wave) ** 0.8 + 1.4 * np.cos(2 * np.pi * 5 * a + 1.1)) + (1 - s) * 0.35 * np.cos(2 * np.pi * 28 * a)


def taken_up(a):
    """How far down the felt comes: five times it is caught up, and between them it hangs."""
    return 0.845 - 0.165 * (1 - np.abs(np.sin(np.pi * CAUGHT * (np.asarray(a) + 0.5 / CAUGHT)))) ** 1.6


def skirt(net: Net, rng) -> tuple[Shape, Shape]:
    """What is solid of it, and the tulle."""
    felt_out = lambda a, s: 1.9 + folds(a, np.asarray(s, float)) + 2.4 * np.asarray(s, float) ** 2
    felt = net.layer(70, 6, (0.0, taken_up), felt_out, hem=((0.5, 0.35), (0.1, 0.95), (-3.5, 1.0))).material('felt', 'white').wear(0, 0.3)
    felt.uv = felt.uv * gown.FINE
    satin = net.layer(36, 3, (0.45, 0.955), lambda a, s: -1.9 + 0.8 * folds(a, 0.45 + 0.5 * np.asarray(s, float)) * np.asarray(s, float) ** 0.5, hem=((0.3, 0.3), (-4.0, 0.6))).material('weave', 'white').wear(0, 0.5)
    on_felt = lambda a, t: float(felt_out(a, np.clip(t / taken_up(a), 0, 1)))
    parts = [felt, satin]
    hem = np.linspace(0, 1, 49)
    above = lambda a, t: on_felt(a, t) + 0.15
    parts.append(net.stitches([(a, taken_up(a) - 0.030) for a in hem], above))
    for i in range(CAUGHT):                                       # and up to the belt from where it is caught
        a = (i + 0.5) / CAUGHT
        parts.append(net.stitches([(a + 0.004 * np.sin(k * 1.7), t) for k, t in enumerate(np.linspace(0.07, taken_up(a) - 0.06, 14))], above))
        p, out = net.place(a, taken_up(a) - 0.015, on_felt(a, taken_up(a)) + 0.8), net.place(a, 0.5, 5.0) - net.place(a, 0.5, 0.0)
        parts.append(net.on(rose(3.5, 'white' if i % 2 else 'wool_cream', rng).aim(unit(out)).move(*(p * CM)), a, taken_up(a) - 0.015))
    beyond = lambda a, s, t0, t1, far, much, many, turn: -2.4 + (far + 1.4) * ease((t0 + (t1 - t0) * s - 0.70) / 0.26) + much * ease((s - 0.25) / 0.7) * np.sin(2 * np.pi * many * a + turn + 0.7 * np.sin(2 * np.pi * 5 * a))
    one = net.layer(96, 3, (0.52, 0.990), lambda a, s: beyond(a, s, 0.52, 0.990, 1.6, 1.25, 27, 0.0), edge=1.1)
    two = net.layer(84, 3, (0.50, 0.925), lambda a, s: beyond(a, s, 0.50, 0.925, 4.0, 1.40, 23, 1.3), edge=1.0)
    return join(parts), join(one, two).material('weave', 'white').wear(None, 0.4)


def both(face: Shape, thick=0.0006) -> Shape:
    """What is thin has a back as well."""
    back = face.copy()
    back.v -= np.asarray(face.point_normals()) * thick
    back._turn_inside_out()
    return join(face, back)


def rose(r: float, colour: str, rng, craft='felt', n=13) -> Shape:
    """Wound out of a strip, opening upwards (+Y)."""
    k = np.linspace(0, 1, n)
    turn, out = k * 2 * np.pi * 2.2 + rng.uniform(0, 6), r * (0.10 + 0.72 * k ** 0.8) * (1 + 0.10 * np.sin(k * 41))
    ring = np.stack([np.cos(turn), np.zeros(n), np.sin(turn)], 1)
    rows = [ring * (out * (0.55 + 0.75 * h) + lift)[:, None] + np.outer(r * (0.95 - 0.45 * k) * (h - 0.35), [0, 1, 0]) for h, lift in ((0, 0), (0.95, 0.02 * r), (0.72, 0.16 * r * k))]
    return both(Shape.grid(np.array(rows) * CM).smooth(60).material(craft, colour), 0.0005).wear(0, 0.5)


def bow(net: Net, colour: str, front=False) -> Shape:
    """On the small of her back, tied by somebody who was in a hurry and then said: beautiful. And a small one in front:
    the red ribbon a father ties round his daughter on this day, and he has needed three goes at it."""
    parts, size, a0, w0, t0, lies = [], *((0.55, 0.0, -1, -0.012, 3.7) if front else (1.0, 0.5, 1, 0.035, 1.6))
    at = lambda a, t, out: net.place(np.array(a0 - w0 * a * size), np.array(t0 + (t - 0.035) * size), np.array(lies + (out - 1.6) * size))
    for w in (1, -1):
        loop = [at(0, 0.035, 2.4), at(w * 0.075, 0.020, 2.6), at(w * 0.15, 0.045, 3.0), at(w * 0.158, 0.055, 5.2), at(w * 0.085, 0.030, 6.4), at(0, 0.035, 4.4)]
        parts.append(_ribbon(loop, np.array((0.9, 2.2, 3.2, 3.3, 2.5, 0.8)) * size, w, upright=True))
        tail = [at(0, 0.05, 2.8), at(w * 0.03, 0.18, 3.4), at(w * 0.05, 0.36, 3.6), at(w * 0.062, 0.52 + 0.05 * w, 4.0)]
        parts.append(_ribbon(tail, np.array((0.9, 1.9, 2.4, 2.9)) * size, w))
    knot = clay(0.004, ('weave', colour)).add(egg(at(0, 0.035, 4.0), np.array((1.9, 1.8, 1.6)) * size)).shape(60, detail=0.004)
    whole = join([one.material('weave', colour) for one in parts] + [knot]).wear(0, 0.5)
    p = whole.v / CM
    top, low = net.place(np.array(a0), np.array(0.0), np.array(0.0))[1], net.place(np.array(a0), np.array(1.0), np.array(0.0))[1]
    return net.hung(whole, a0 - w0 * p[:, 0] / 120.0, (p[:, 1] - top) / (low - top))


def _ribbon(points, half, side: int, upright=False) -> Shape:
    """It lies in the plane of the cloth behind it, or stands `upright` on its edge as the loops of a bow do."""
    from lib.curves import spline
    curve = spline(np.array(points))
    t = np.linspace(0, 1, 11)
    q, wide = curve.at(t), np.interp(t, np.linspace(0, 1, len(half)), half)
    up = np.array([0.18 * side, 1.0, 0.0])
    way = unit(np.gradient(q, axis=0))
    across = unit(unit(up) - way * (way @ unit(up))[:, None]) if upright else unit(np.cross(way, np.array([0, 0, 1.0])))
    across = np.where((across @ up)[:, None] < 0, -across, across)
    rows = np.array([q - across * wide[:, None], q + np.array([0, 0, 0.5]), q + across * wide[:, None]])
    return both(Shape.grid(rows * CM).smooth(70))


def veil(net: Net) -> Shape:
    wave = lambda a, s: s ** 0.6 * (0.9 * np.sin(2 * np.pi * 5.5 * a) + 0.5 * np.sin(2 * np.pi * 9 * a + 1)) + (1 - s) * 0.7 * np.sin(2 * np.pi * 11 * a)
    long = net.layer(35, 9, (0.0, lambda a: 1.0 - 0.10 * (2 * a - 1) ** 4), wave, edge=1.0)
    short = net.layer(28, 4, (0.0, lambda a: 0.40 - 0.06 * (2 * a - 1) ** 4), lambda a, s: 1.4 + 2.4 * s ** 0.7 + 1.2 * wave(a + 0.03, s), edge=0.8, across=(0.06, 0.94))
    return join(long, short).material('weave', 'white').wear(None, 0.3)


def in_hand() -> Shape:
    """The same veil when it has come off: gathered in a fist, a tuft above the thumb and all the rest below. Origin in the palm."""
    parts = []
    for long, half, off, seed in ((58.0, 13.0, 0.4, 0.0), (44.0, 10.0, -0.9, 2.0)):
        t, u = np.meshgrid(np.linspace(-0.12, 1, 13), np.linspace(-1, 1, 26), indexing='ij')
        fall = np.abs(t) ** 0.75
        wide = 1.1 + half * fall
        fold = (0.5 + 2.6 * fall) * np.sin(u * 9.0 + seed + 1.6 * t)
        y = np.where(t < 0, -t * 62.0, -t * long * (1 - 0.13 * u * u)) + 0.8 * np.sin(6 * u + seed) * fall
        parts.append(Shape.grid(np.stack([off + fold, y, u * wide], -1) * CM).smooth(180))
    return join(parts).material('weave', 'white').wear(None, 0.3)


def comb(f, hair_: Shape, rng) -> Shape:
    """Five roses, what pearls look like when they come by the metre, and one flower more that somebody found room for
    over her ear. All of it is stuck into her hair, as deep as it goes."""
    find = tree(hair_)
    def stuck(at, way, deep: float) -> tuple[np.ndarray, np.ndarray]:
        """Where one gets to in her hair on the way from `at` along `way`, and which way is out."""
        way = unit(np.asarray(way, float))
        hits = [find.ray_cast(tuple((np.asarray(at, float) + side - way * 6.0) * CM), tuple(way))[0] for side in np.array([(0, 0, 0), (0, 0.7, 0), (0, -0.7, 0)])]
        far = np.median([(np.array(hit) / CM - at) @ way for hit in hits if hit is not None] or [0.0])
        return np.asarray(at, float) + way * (far + deep), -way
    def round_her(degrees, up, y=0.0):
        k = np.radians(degrees)
        out = np.array([np.sin(k), 0, np.cos(k)])
        return np.array([0, VEIL[1] + up, 3.0]) + out * 8.0, -out + [0, y, 0]
    parts = []
    for i, r in enumerate((1.25, 1.55, 1.8, 1.5, 1.2)):
        at, out = stuck(*round_her((i - 2) * 25, -0.4 * abs(i - 2)), 0.15 * r)
        parts.append(rose(r, ('white', 'wool_cream', 'white', 'white', 'wool_cream')[i], rng).aim(unit(out + [0, 0.35, 0])).move(*(at * CM)))
    for i in range(12):
        at, out = stuck(*round_her(-74 + i * 13.4, -1.9), 0.10)
        parts.append(_pearl(0.36, plain=True).move(*(at * CM)))
    for i, r in enumerate((0.40, 0.46, 0.52, 0.58, 0.62, 0.58, 0.52, 0.46, 0.40)):      # in front the same by the metre, on a wire
        at, out = stuck(*round_her(180 + (i - 4) * 14.0, 0.6 + 1.0 * np.cos(np.radians((i - 4) * 14.0)), -0.15), 0.18)
        parts.append(_half(r).aim(out).move(*(at * CM)))
    at, out = stuck((-7.6, 7.6, -1.9), (0.9, -0.15, 0.45), 0.15)
    parts.append(gown.flower(1.9, 0.4).aim(out).move(*(at * CM)))
    parts.append(gown.flower(1.15, 0.9, 'wool_cream').aim(out).move(*((at + out * 0.42) * CM)))
    up = unit(np.cross(out, [0.2, 0.3, 1.0]))
    for way, long in ((up * 0.9 + np.cross(out, up) * 0.8, 2.9), (-up * 0.7 + np.cross(out, up) * 0.9, 2.5), (up * 0.2 - np.cross(out, up), 2.6)):
        tip = at + unit(way) * long
        parts.append(_leaf(at + out * 0.12, stuck(tip, -out, -0.12)[0], 0.75))
    return hold(f.in_head(join(parts)), comb=1.0)


def _half(r: float) -> Shape:
    """What one sees of a pearl that sits in something. Opens upwards (+Y)."""
    shape = lathe([(r, -r * 0.25), (r * 0.95, r * 0.35), (r * 0.55, r * 0.85), (0, r)], 0, 7, steps=1, wobble=0).scale(CM).smooth(180).material('porcelain', 'cream', 0.4)
    if (shape.face_normals() * shape.face_centres()).sum() < 0:
        shape._turn_inside_out()
    return shape.wear(0, 0)


def _pearl(r: float, plain=False) -> Shape:
    profile = [(0, -r), (r, 0), (0, r)] if plain else [(0, -r), (r * 0.8, -r * 0.6), (r, 0), (r * 0.8, r * 0.6), (0, r)]
    return lathe(profile, 0, 6, steps=1, wobble=0).scale(CM).smooth(180).material('porcelain', 'cream')


# --- hair ---------------------------------------------------------------------------------------------------------------

def tower(head, skin, rng) -> tuple[Shape, Shape]:
    """Parted, waved, swept up, and on top of it ten curls as big as tea glasses, pinned and lacquered: a heap that somebody
    else is proud of. The colour was her idea, too. One curl has already gone its own way. The heap, and all of it."""
    knot, round_ = np.array([0.0, 14.6, 3.0]), np.array([6.0, 5.6, 5.8])
    core = [egg(knot, round_)]
    line, wisps = hair.line_at(7.7, 7.2, 1.2, 0.2, -3.4), lambda p: 0.32 * np.sin(p[:, 0] * 2.3 + 0.8 * np.sin(p[:, 0] * 0.9)) * ease((-p[:, 2] - 2.0) / 3.0)
    h = hair.coat(head, lambda p: line(p) + wisps(p), 0.9, 0.9, 1.2, extra=core, fade=1.6)
    parting = np.array([(-2.9, 7.0, -8.4), (-2.6, 9.6, -7.2), (-2.2, 11.6, -4.8)])
    waves = (((-2.0, 9.6, -7.0), (1.4, 9.4, -6.8), (4.6, 8.4, -5.2), (7.0, 6.2, -2.4), (7.8, 4.0, 0.0)), (0.5, 1.15, 1.35, 1.2, 0.6)), (((-3.4, 9.4, -6.6), (-5.2, 8.8, -4.6), (-7.0, 7.0, -2.4), (-7.8, 4.6, 0.0)), (0.5, 1.15, 1.2, 0.6))
    for points, wide in waves:
        h.add(bead([skin.on(p, 0.35 + 0.3 * w) for p, w in zip(points, wide)], wide), r=0.006)
    for d in np.r_[np.linspace(-176, -40, 13), np.linspace(-28, 176, 19)]:     # up into it from all round
        start = hair._around(d, 7.4 if abs(d) < 50 else 2.6 if abs(d) < 120 else -1.8, 9)
        way = skin.on(start * 0.5 + knot * 0.5 + [0, 1.0, 0], 0.7)
        stroke(h, [skin.on(start, 0.5), way, knot * 0.6 + way * 0.4 - [0, 1.5, 0]], 0.34, 0.95, (0.08, 0.1), bank=0.5)
    for points, wide in waves:                                    # and along each wave
        for up in (-0.5, 0.0, 0.5):
            stroke(h, [skin.on(np.array(p) + [0, up * w, 0], 0.45 + 1.2 * w) for p, w in zip(points, wide)], 0.30, 0.8, (0.1, 0.1), bank=0.3)
    h.cut(bead([skin.on(p, 0.35) for p in parting], [0.50, 0.46, 0.2]), r=0.006)
    wool = h.shape(1000, detail=0.0030, uneven=0.0003, seed=26)
    parts = [cloth.pick(wool, head.whole(wool.face_centres()) > -0.0025)]
    for i, (azimuth, high, r) in enumerate(((-66, 12, 2.3), (-22, 16, 2.5), (22, 10, 2.4), (64, 15, 2.3), (112, 8, 2.2), (-114, 10, 2.2), (-42, 56, 2.2), (38, 52, 2.4), (160, 50, 2.2), (-130, 54, 2.1))):
        a, h_ = np.radians(azimuth), np.radians(high)
        out = np.array([np.sin(a) * np.cos(h_), np.sin(h_), -np.cos(a) * np.cos(h_)])
        parts.append(snail(knot + out * round_, unit(out / round_), r, 1 if i % 3 else -1, i * 1.9))
    heap = join(parts)
    for w, x, z, y0, y1, r in ((1, 7.9, -3.5, 5.2, -7.0, 0.85), (1, 8.9, -0.7, 4.0, -4.4, 0.75), (-1, 7.9, -3.6, 5.4, -5.8, 0.80), (-1, 8.9, -0.6, 3.8, -8.2, 0.80)):
        parts.append(ringlet((w * x, y0, z), (w * (x + 0.7), y1, z - 0.2), r, w, turns=(y0 - y1) / 2.75))
    parts.append(ringlet((-2.4, 10.4, -5.2), (-5.0, 12.4, -11.2), 0.95, 1, turns=1.8, thick=0.46, sides=3))
    shape = join(parts).wear(0, 0.4).material('hair', 'hair', 0.35)
    return heap, hold(shape, head=1.0)


def snail(at, out, r: float, way: int, begins: float) -> Shape:
    """A curl that has been rolled up to the head and pinned there: one looks into it from outside."""
    side = unit(np.cross(out, [0.1, 1.0, 0.2]))
    up = np.cross(out, side)
    t = np.linspace(0, 1, 15)
    k, wide = begins + way * t * 2 * np.pi * 1.5, r * (1 - 0.80 * t ** 0.9)
    line = at + np.outer(np.interp(t, [0, 0.2, 1], [-0.5, 0.35, 0.9]), out) + np.cos(k)[:, None] * side * wide[:, None] + np.sin(k)[:, None] * up * wide[:, None]
    return yarn(line, 0.95, (0.7, 0.75), 3, len(t)).smooth(180)


def ringlet(a, b, r: float, way: int, turns=4.3, thick=0.92, sides=4) -> Shape:
    """Round an iron, and it still thinks it is there: one thick strand, each turn lying on the last, and only the end of
    it opens. A thin one with long turns is a wire that somebody has bent."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    down = unit(b - a)
    side = unit(np.cross(down, [0.1, 0.2, 1.0]))
    front = np.cross(side, down)
    t = np.linspace(0, 1, int(turns * 8.5) + 1)
    k, wide = (t + 0.06 * np.sin(np.pi * t)) * turns * 2 * np.pi * way, r * np.interp(t, [0, 0.10, 0.40, 0.8, 1], [0.2, 0.9, 1.0, 1.0, 0.55])
    line = a + np.outer(t ** 1.12, b - a) + np.cos(k)[:, None] * front * wide[:, None] + np.sin(k)[:, None] * side * wide[:, None]
    return yarn(line, thick, (0.75, 0.28), sides, len(t)).smooth(180).material('hair', 'hair')


def mole(head, skin) -> Shape:
    """One, above the corner of her mouth."""
    at, off = (skin.on((3.8, head.low(-6.2), -9.0), much) for much in (0.0, 1.0))
    dot = lathe([(0.27, -0.06), (0.20, 0.10), (0, 0.15)], 0, 8, steps=1, wobble=0.05).scale(CM).smooth(180).material('clay', 'bakelite_brown', 0.2)
    if dot.face_normals()[:, 1].mean() < 0:
        dot._turn_inside_out()
    return head.weigh(dot.aim(unit(off - at)).move(*(at * CM)).wear(0, 0))


def earrings(head) -> Shape:
    """Gold from three aunts, on both sides the same number."""
    parts = []
    for i, w in enumerate((1, -1)):
        lobe = np.array([w * (head.face.skull[0] + 0.9), -4.5, 0.6])
        for k in range(3):
            coin = lathe([(0, -0.09), (0.66, -0.09), (0.66, 0.09), (0, 0.09)], 0, 8, steps=1, wobble=0).scale(CM).smooth(40).material('brass', 'brass', 0.5)
            parts.append(coin.turn(z=90 - w * 8, y=20 * (k - 1)).move(*((lobe + [0, -0.6 - 1.25 * k, 0.05 * k]) * CM)))
    return hold(join(parts).wear(0, 0), head=1.0)


# --- hands ----------------------------------------------------------------------------------------------------------------

# Where fingers have been that have held on: four from under the edge of her hand up onto its back. On a right hand, cm
# from the wrist: how far to the fingertips at that edge and at their own tips, how far across they reach, half as wide.
FINGERS = ((-8.4, -10.6, 0.3, 0.60), (-6.9, -7.9, -0.5, 0.68), (-5.4, -5.1, -0.1, 0.68), (-3.9, -2.4, 1.0, 0.62))
THUMB = ((-3.3, 3.4, -9.9), (-2.45, 3.4, -6.4), (-1.0, 3.4, -2.9))    # it lay over the web of hers, and points up her arm
EDGE = ((2.6, -2.8), (5.6, -1.6), (5.8, 1.2), (3.6, 3.2))         # the way round it: across, and up from the palm


def _hand_on(limb_, made: Shape) -> Shape:
    """Your hand on hers, in one coat of old oil: four fingers, a thumb from the other side, and below them the palm that
    they belong to. It lies on the wool, so that its edges are those of fingers and not of a knitting pattern."""
    from lib.curves import spline
    on = trims.Cloth(made)
    def down(q):
        """From a place outside her hand to the wool, straight at the middle of it."""
        a, b = (limb_.place(one) for one in (q, (np.clip(q[0], -2.4, 2.4), 0.0, q[2])))
        hit = on.tree.ray_cast(tuple(a * CM), tuple(unit(b - a)))[0]
        return on.at(np.array(hit) / CM if hit is not None else a)
    def laid(q) -> Shape:
        """`q`: rows of places outside her hand; they come down onto it."""
        off = np.full(q.shape[:2], 0.09)
        met = [[down(one) for one in row] for row in q]
        p, n = (np.array([[one[k] for one in row] for row in met]) for k in (0, 1))
        for _ in range(4):                                        # and lie over what is between them, too
            lies = p + n * off[..., None]
            for a, b in ((np.s_[:-1, :-1], np.s_[1:, 1:]), (np.s_[:-1, 1:], np.s_[1:, :-1]), (np.s_[:-1], np.s_[1:]), (np.s_[:, :-1], np.s_[:, 1:])):
                middle = (lies[a] + lies[b]) / 2
                hits = [on.at(m) for m in middle.reshape(-1, 3)]
                under = np.array([0.05 - (m - h) @ up for m, (h, up) in zip(middle.reshape(-1, 3), hits)]).clip(0, 0.3).reshape(middle.shape[:2])
                off[a], off[b] = np.maximum(off[a], 0.09 + under), np.maximum(off[b], 0.09 + under)
        patch = Shape.grid((p + n * off[..., None]) * CM).smooth(120)
        if np.mean((patch.face_normals() * [on.at(c / CM)[1] for c in patch.face_centres()]).sum(1)) < 0:
            patch._turn_inside_out()
        return patch

    parts, k = [], np.array([0, 0.20, 0.40, 0.58, 0.74, 0.87, 0.95, 1.0])
    round_ = np.array([1.35, 1.32, 1.22, 0.98, 1.06, 1.06, 0.80, 0.25])   # at the edge they run into the palm; then a bend, and a tip
    for z0, z1, reach, half in FINGERS:
        path = spline(np.array([*[(x, y, 0.0) for x, y in EDGE], (reach, 3.4, 0.0)])).at(k)
        path[:, 2] = z0 + (z1 - z0) * k ** 1.8
        parts.append(laid(path[:, None] + np.array([-1.0, 0, 1.0])[None, :, None] * np.array([0.08, 0, 1.0]) * (half * round_)[:, None, None]))
    path = spline(np.array(THUMB)).at(k)
    across = unit(np.cross(np.gradient(path, axis=0), [0, 1.0, 0]))
    fat = np.array([0.62, 0.90, 1.05, 1.10, 1.06, 0.94, 0.70, 0.25]) * 0.92
    parts.append(laid(path[:, None] + np.array([-1.0, 0, 1.0])[None, :, None] * across[:, None] * fat[:, None, None]))
    turn = np.linspace(0, 2 * np.pi, 17)
    edge = 1 + 0.07 * np.sin(2 * turn + 1) + 0.04 * np.sin(5 * turn)
    ring = np.stack([0.4 + 4.4 * np.cos(turn) * edge, np.full(17, 0.0), -6.2 + 5.0 * np.sin(turn) * edge], 1)
    parts.append(laid(np.array([[0.4, -3.4, -6.4]]) + (ring - [0.4, 0, -6.4]) * np.array([0.01, 0.55, 1.0])[:, None, None]))
    return on.sew(join(parts).material('felt', 'oil_black').wear(0, 0))


@kept
def _in_wool(limb_, tris: int) -> Shape:
    """Her hand without nails: a glove as she fills it."""
    made = limb_.hand.skin(tris, 0.15, wrinkles=False)
    made.transform(limb_.m @ np.diag(limb_.flip) * limb_.scale, limb_.at * CM)
    names = [f'{OURS[b]}_{limb_.side}' for b in made.bones]
    ours = list(dict.fromkeys(names))
    made.weights = np.stack([made.weights[:, [i for i, n in enumerate(names) if n == o]].sum(1) for o in ours], 1)
    made.bones = ours
    return made.material('felt', 'white')


def glove(f, limb_, black: bool) -> Shape:
    s, made = limb_.side, _in_wool(limb_, 1000)
    parts = [made]
    if black:
        print_ = _hand_on(limb_, made)
        far = tree(print_)
        covered = np.array([(far.find_nearest(p)[3] or 1.0) < 0.30 * CM for p in made.v])
        made.v = made.v - made.point_normals() * (covered * 0.16 * CM)[:, None]      # so that nothing white comes through it
        parts.append(print_)
    for x0, x1 in ((-2.6, -1.9), (-0.6, -0.4), (1.5, 1.2)) if not black else ():       # three seams, as on every glove since there are gloves
        line = [limb_.place((x0 * (1 - k) + x1 * k, 1.55 - 0.45 * abs(2 * k - 1) ** 2, -8.0 + 5.4 * k)) for k in np.linspace(0, 1, 4)]
        parts.append(hold(yarn(line, 0.15, (0.6, 0.6), 3, 5).material('rope', 'wool_cream'), **{f'hand_{s}': 1.0}))
    return join([*parts, _gauntlet(f, s)]).wear(0, 0.4)


def _tube(f, s: str, rows, sides=14, pleats=0.0) -> Shape:
    """Round her forearm: (from the elbow, 0, to the wrist, 1; how wide) for each ring."""
    e, w = f.elbow[s], f.wrist[s]
    way = unit(w - e)
    side = unit(np.cross(way, (0.1, 1, 0.2)))
    top = np.cross(side, way)
    k = np.arange(sides) / sides * 2 * np.pi
    ring = np.cos(k)[:, None] * top * 0.95 + np.sin(k)[:, None] * side
    fold = np.where(np.arange(sides) % 2, 1.0, -1.0)[:, None] * pleats
    shape = Shape.grid(np.array([e + (w - e) * t + ring * (r + fold * deep) for t, r, deep in rows])[:, ::-1] * CM, False, True).smooth(75)
    high = ((shape.v / CM - e) @ way) / np.linalg.norm(w - e)
    lower, hand = ease((high - 0.35) / 0.35), 0.6 * ease((high - 0.90) / 0.14)
    return hold(shape, **{f'fore_{s}': 1 - lower, f'roll_{s}': lower - hand, f'hand_{s}': hand})


def _gauntlet(f, s: str) -> Shape:
    """It goes up into the sleeve, and its edge is rolled over once."""
    return _tube(f, s, ((0.55, 3.0, 0), (0.92, 2.75, 0), (1.0, 2.9, 0), (1.07, 2.95, 0), (1.06, 2.5, 0))).material('felt', 'white')


# --- money ------------------------------------------------------------------------------------------------------------------

# x and height above her waist, how it hangs (degrees), its colour and what it is worth
NOTES = ((5.6, 24.5, -8, 'plaster_green', '20'), (-6.4, 25.5, 10, 'pink', '10'), (-5.4, 13.6, -5, 'blue_pale', '100'), (6.8, 13.0, 7, 'paper_yellow', '50'), (11.5, -10.5, -12, 'pink', '10'), (-8.0, -12.5, 6, 'plaster_green', '20'))


def note(on, x, y, lean, colour, worth) -> Shape:
    """Folded once in somebody's purse, and it hasn't forgotten that: it stands off to the crease and comes back below it.
    The pin takes up a little of it, and the corner that nobody has pinned turns up."""
    k = np.radians(lean)
    turn = np.array([[np.cos(k), -np.sin(k)], [np.sin(k), np.cos(k)]])
    w, tall, crease = 3.1, 9.6, 0.42
    curls = 1 if lean > 0 else -1
    def at(u, v, off):
        gather = np.clip(1 - v / crease, 0, 1)
        q = turn @ [u * w * (1 - 0.16 * gather), -v * tall]
        p, n = on.at(on.front(x + q[0], y + q[1]))
        stands = 0.30 + 1.55 * (v / crease if v < crease else 1 - 0.75 * (v - crease) / (1 - crease))
        lifts = 3.0 * np.clip((curls * u + 2.2 * v - 2.1) / 1.1, 0, 1) ** 1.4
        return p + n * (max(stands, 0.25) + 0.75 * gather * max(0.0, 1 - abs(u) * 1.7) + lifts + off)
    grid = np.array([[at(u, v, 0) for u in (1, 0.5, 0, -0.5, -1)] for v in (-0.06, 0.06, 0.24, crease, 0.66, 0.84, 1)])
    face = Shape.grid(grid * CM)
    if face.face_normals()[:, 2].mean() > 0:
        face._turn_inside_out()
    back = face.copy().move(0, 0, 0.0006)
    back._turn_inside_out()
    parts = [face.smooth(24).material('paper', colour), back.smooth(24).material('paper', 'paper')]
    # Somebody with a serious face and good shoulders, in an oval.
    for r0, r1, v0, off, what in ((0.56, 0.17, 0.62, 0.12, 'paper'), (0.18, 0.08, 0.575, 0.22, 'ink'), (0.33, 0.07, 0.70, 0.22, 'ink')):
        one = Shape.from_faces(np.array([at(r0 * np.cos(t) - 0.1 * curls, v0 + r1 * np.sin(t), off) for t in np.radians(np.arange(10) * 36)]) * CM, [list(range(10))])
        if one.face_normals()[0][2] > 0:
            one._turn_inside_out()
        parts.append(one.material('paper', what))
    number = text(worth, 0.019, style='flat', fine=0.35).aim('z')
    number.v = np.array([at(-px / CM / w, 0.25 - py / CM / tall, 0.22) for px, py, _ in number.v]) * CM
    parts.append(number.material('paper', 'ink'))
    # In beside the fold, under it, and out again.
    needle = [at(0.78, 0.10, 0.45), at(-0.70, 0.03, 0.40)]
    parts.append(yarn([needle[0], (needle[0] + needle[1]) / 2, needle[1]], 0.13, (1, 0.5), 3, 3).material('chrome', 'steel'))
    parts.append(_pearl(0.50).material('porcelain', 'red').move(*(needle[0] * CM)))
    return on.sew(join(parts), stiff=False).wear(0, 0.2)


def holes(on, x, y) -> Shape:
    """Two small holes, and round each the felt stands up a little: that is what is left of a hundred."""
    parts = []
    for dx, dy in ((0.52, 0.1), (-0.52, -0.12)):
        p, n = on.at(on.front(x + dx, y + dy))
        ring = lathe([(0.62, -0.02), (0.36, 0.16), (0.20, 0.10)], 0, 7, steps=1, wobble=0.06).scale(CM).smooth(80).material('felt', 'white')
        dot = lathe([(0.24, 0.10), (0, 0.06)], 0, 7, steps=1, wobble=0).scale(CM).material('felt', 'grey_dark')
        for one in (ring, dot):
            if one.face_normals()[:, 1].mean() < 0:
                one._turn_inside_out()
        parts.append(join(ring, dot).aim(n).move(*(p * CM)))
    return on.sew(join(parts)).wear(0, 0)


# --- flowers -----------------------------------------------------------------------------------------------------------------

def bouquet() -> Shape:
    """Out of the station's own flower bed, at half past six. The origin lies in the palm, the flowers are above the thumb."""
    rng = np.random.default_rng(5)
    parts = []
    heads = [((0, 15.5, 0), 3.6, 'sun'), ((4.2, 13.4, 1.4), 2.6, 'tomato'), ((-3.6, 14.0, 2.4), 2.7, 'pink'), ((1.0, 13.0, -4.2), 2.6, 'tomato'), ((-2.6, 12.6, -3.6), 2.3, 'daisy'), ((2.4, 15.6, -2.4), 2.1, 'daisy'),
             ((1.8, 13.2, 4.6), 2.3, 'daisy'), ((-5.4, 11.6, -0.8), 2.2, 'purple'), ((5.6, 11.2, -2.2), 2.1, 'purple')]
    for at, r, kind in heads:
        at = np.array(at, float)
        parts.append(yarn([(at[0] * -0.22, -9.0 + rng.uniform(-1.5, 1), at[2] * -0.22), (at[0] * 0.08, 0, at[2] * 0.08), at * [0.5, 0.6, 0.5], at - [0, 0.6, 0]], 0.30, (0.9, 0.9), 4, 5).material('bakelite', 'green_dark'))
        out = unit(at - [0, 6.0, 0])
        if kind in ('sun', 'daisy'):
            flower = _petals(r, 11 if kind == 'sun' else 9, 'mustard' if kind == 'sun' else 'white', 'brown' if kind == 'sun' else 'mustard')
        else:
            flower = rose(r, kind, rng)
        parts.append(flower.aim(out).move(*(at * CM)))
    for i in range(9):
        k, lean = i * 0.70 + 0.2, rng.uniform(4.6, 7.0)
        tip = np.array([np.cos(k) * lean, rng.uniform(9.0, 14.0), np.sin(k) * lean])
        parts.append(_leaf(tip * [0.35, 0.45, 0.35], tip, 1.5))
    paper = np.array([[np.array([np.cos(k) * r, y + 0.7 * np.sin(3 * k + 1), np.sin(k) * r]) for k in np.linspace(0, 2 * np.pi, 15)[:-1]] for r, y in ((1.7, -3.4), (1.9, 2.0), (3.4, 6.4), (6.4, 9.6))])
    parts.append(both(Shape.grid(paper * CM, False, True).smooth(60).material('paper', 'cream')))
    for w in (1, -1):
        parts.append(_ribbon([(0, 3.4, -2.2), (w * 2.0, 4.6, -3.2), (w * 3.4, 3.4, -3.2), (w * 1.6, 2.6, -2.8), (0, 3.2, -2.3)], (0.4, 0.8, 0.9, 0.7, 0.4), w).material('weave', 'tomato'))
        parts.append(_ribbon([(0, 3.2, -2.3), (w * 1.0, 0.2, -3.0), (w * 1.4, -4.6, -2.8), (w * 2.3, -9.4 - w, -2.2)], (0.5, 0.7, 0.8, 0.9), w).material('weave', 'tomato'))
    return join(parts).wear(0, 0.3)


def _petals(r: float, count: int, colour: str, middle: str) -> Shape:
    parts = []
    for i in range(count):
        k = 2 * np.pi * i / count
        way, side = np.array([np.cos(k), 0, np.sin(k)]), np.array([-np.sin(k), 0, np.cos(k)])
        p = [way * r * 0.25, way * r * 0.75 + side * r * 0.24 + [0, 0.22 * r, 0], way * r * 1.12 + [0, 0.12 * r + 0.2 * (i % 2), 0], way * r * 0.75 - side * r * 0.24 + [0, 0.22 * r, 0]]
        parts.append(both(Shape.from_faces(np.array(p) * CM, [[0, 1, 2, 3]])))
    centre = lathe([(r * 0.44, 0.0), (r * 0.36, r * 0.22), (0, r * 0.28)], 0, 9, steps=1, wobble=0).scale(CM).smooth(80)
    if centre.face_normals()[:, 1].mean() < 0:
        centre._turn_inside_out()
    return join(join(parts).smooth(50).material('felt', colour), centre.material('felt', middle))


def _leaf(a, b, half: float) -> Shape:
    a, b = np.asarray(a, float), np.asarray(b, float)
    side = unit(np.cross(b - a, [0, 1, 0])) * half
    p = np.array([a, (a + b) / 2 + side + [0, 0.5, 0], b, (a + b) / 2 - side + [0, 0.5, 0], (a + b) / 2])
    return both(Shape.from_faces(p * CM, [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]]).smooth(60).material('felt', 'green_dark'))


# --- all of her --------------------------------------------------------------------------------------------------------------

def stockings(f) -> Shape:
    parts = []
    for s in SIDES:
        h, k, a = f.hip[s], f.knee[s], f.ankle[s]
        r0, r1, r2 = f.body.leg
        leg = clay(0.012, ('weave', 'white'))
        leg.add(limb(h * 0.55 + k * 0.45, k, r0 * 0.86, r1), limb(k, a - [0, 1.0, 0], r1 * 0.98, r2 * 0.78), egg(k * 0.68 + a * 0.32 + [0, 0, 1.3], (r1 * 0.92, 9.0, r1 * 0.92)), r=0.014)
        shape = leg.shape(210, detail=0.005, uneven=0.0003).wear(0, 0)
        shape.point['auto_dirt'][:] = 0.1                         # white, and nobody has seen them yet
        parts.append(hold(shape, **f._leg(shape.v / CM, s)))
    return join(parts)


def soles(f) -> Shape:
    """Every friend has written her name under them. Whose is worn off first is the next one."""
    parts = []
    rng = np.random.default_rng(7)
    for s, w in SIDES.items():
        a = f.ankle[s]
        for i, long in enumerate((3.4, 2.6, 4.0)):
            z = -12.0 + i * 4.6
            line = [(a[0] - long / 2 + long * k, 0.10, a[2] + z + 0.55 * np.sin(k * 21 + i) * (1 - 0.3 * k)) for k in np.linspace(0, 1, 6)]
            parts.append(f.shod(yarn(line, 0.16 * rng.uniform(0.8, 1.1), (1, 0.7), 3, 6).material('paper', ('carbon_blue', 'ink', 'red')[i % 3]), s))
    return join(parts).wear(0, 0)


def build(pack: Pack) -> None:
    pack.slots(**SLOTS)
    rng = np.random.default_rng(26)
    p = Person(pack, BODY, FACE, SLIM, seed=26, face_tris=6500, mouth_tris=800, made=SKULL)
    f, n = p.frame, p.frame.nape[1]
    comb_at = f.head_place(VEIL)
    p.bones.bone('comb', comb_at * CM, (comb_at + [0, 2.0, 0]) * CM, 'head', (0, 0, -1))
    below, behind = skirt_net(f), veil_net(f)
    below.bones(p.bones)
    behind.bones(p.bones)

    p.put_face(brows=(False, False))
    how = dict(hairs=46, r=0.082, long=5.1, hair=1.25, wild=0.18, arch=0.30, high=0.44, colour='hair_brown', stray='hair_brown')
    add_brows(p, {f'brow.{s}': brow(p.head, p.skin, s, p.rng, **how) for s in SIDES})
    heap, curls = tower(p.head, p.skin, rng)
    p.on_head('hair', curls, threads=0.25)
    p.on_head('earrings', earrings(p.head), least=12)
    p.on_head('mole', mole(p.head, p.skin), lods=(0.5, 0.01), least=2)

    waist = f.waist[1]
    top, rounds = gown.bodice(f, waist - 4.0)
    on, bare = trims.Cloth(top), softened(gown.bosom(f), FACE.age)
    p.wear('bodice', top, bare, gown.stitches(on, rounds), gown.lace(rounds, on), gown.garland(rounds, on), *[gown.sleeve(f, s, rng) for s in SIDES],
           *[trims.cuff(f, s, at=(0.80, 0.93), r=3.3, ribs=0, craft='weave', colour='wool_cream', deep=0.5) for s in SIDES],
           trims.hem_band(f, on, waist + 0.9, half=1.7, colour='tomato', craft='weave', thick=1.0), lods=(0.35, 0.044), sheets=True)
    solid, tulle = skirt(below, rng)
    p.add('skirt', join(solid, bow(below, 'white'), bow(below, 'tomato', front=True)), sheets=True, lods=(0.35, 0.042), drape=below.told)
    p.add('tulle', tulle, draw='glass', net=0.42, lods=(0.6, 0.045))
    p.add('stockings', stockings(f), least=10)
    for s, one in zip(SIDES, p.shoes('oxford', 'tomato', socks=None, sole='white', laces='white', craft='weave')):
        p.add(f'shoe.{s}', one)
    p.add('soles', soles(f), least=2)
    p.add('comb', comb(f, heap, rng), sheets=True, lods=(0.35, 0.03), least=20)
    p.add('veil', veil(behind), draw='glass', net=0.30, lods=(0.6, 0.045), drape=behind.told)
    for s in SIDES:
        p.add(f'glove.{s}', glove(f, p.limbs[s], False), lods=(0.35, 0.04))
        p.add(f'glove.{s}.black', glove(f, p.limbs[s], True), sheets=True, lods=(0.5, 0.04))
    # Two on her heart, two at the belt, two where the skirt begins.
    whole = trims.Cloth(cloth.both_shapes(top, solid))
    for i, (x, y, lean, colour, worth) in enumerate(NOTES, 1):
        p.add(f'note_{i}', note(whole, x, waist + y, lean, colour, worth), sheets=True, least=8)
        p.add(f'holes_{i}', holes(whole, x, waist + y), sheets=True, least=2)
    p.sometimes('veil', *[f'note_{i}' for i in range(1, 7)], *[f'holes_{i}' for i in range(1, 7)], *[f'glove.{s}.black' for s in SIDES])
    pack.add('veil.held', in_hand(), draw='glass', net=0.42, lods=(0.6, 0.25), allow=('floating',))
    pack.add('bouquet', bouquet(), lods=(0.4, 0.15), allow=('floating',))
    p.finish()
