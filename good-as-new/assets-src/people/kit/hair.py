"""Hair out of wool: a thick coat that follows the skull, combed with a tool, and threads where it ends,
so that no outline is a clean line. Brows, moustaches and beards are threads on the finished skin.
Centimetres of the head's own (see head.py).
"""
import numpy as np

from hands.sculpt import CM, egg, melted, yarn, pick
from lib import Shape, Solid, join
from lib.ops import tree
from people.kit.clay import Clay, bead, clay, stroke
from people.kit.frame import SIDES, ease, hold
from people.kit.head import Head
from people.kit.stock import kept


class Skin:
    """Finds places on the finished skin of a head, to plant things on it."""

    def __init__(self, shape: Shape):
        self.find, self.numbers = tree(shape), shape.v

    def front(self, x, y, off=0.0) -> np.ndarray:
        hit, n, _, _ = self.find.ray_cast((x * CM, y * CM, -0.4), (0, 0, 1))
        if hit is None:                                                      # beside the jaw: the nearest skin will do
            return self.on((x, y, -7.0), off)
        return np.array(hit) / CM + np.array(n) * off

    def on(self, p, off=0.0) -> np.ndarray:
        hit, n, _, _ = self.find.find_nearest(np.asarray(p, float) * CM)
        return np.array(hit) / CM + np.array(n) * off


# --- brows ------------------------------------------------------------------------------------------------------

@kept
def brow(head: Head, skin: Skin, side: str, rng, thick=0.30, bushy=0.6, high=0.0, long=5.0, arch=0.5, colour='hair', stray='hair_grey', threads=11, near=0.8) -> Shape:
    """Threads that lie over each other like tiles. `near` is where it begins beside the nose."""
    w, i = SIDES[side], list(SIDES).index(side)
    f = head.face
    y0 = 2.35 + f.brow_high[i] + high
    parts = []
    line = lambda k: y0 + arch * np.sin(k * 2.7) - 0.95 * k * k + f.tilt[i] * (1 - 1.6 * k)
    middle = [skin.front(w * (near + long * k), line(k), 0.10) for k in np.linspace(0, 0.94, 5)]
    core = clay(0.005, ('hair', colour)).add(bead(middle, np.array([0.55, 0.8, 0.85, 0.65, 0.3]) * thick * 1.7))
    parts.append(core.shape(60, detail=0.0016, uneven=0.0002))
    for n in range(threads):
        k = n / (threads - 1)
        a = skin.front(w * (near + long * k * 0.92), line(k) + rng.uniform(-0.2, 0.2) * bushy, 0.05)
        way = np.array([w * (0.45 + 1.1 * k), 0.95 * (1 - k * 1.3) + rng.uniform(-0.3, 0.3) * bushy, (-0.55 + rng.uniform(-0.2, 0.1)) * bushy - 0.15])
        b = a + way * rng.uniform(0.7, 0.95)
        c = a + way * rng.uniform(1.5, 2.0) * (1 - 0.25 * k * k) + np.array([w * 0.2 * (1 - 1.4 * k * k), -0.35 - 0.35 * k, 0.45 + 0.6 * k * k])
        for q in (b, c):
            # Not below the brow: over the edge of the socket one would see the tip, and not what it hangs on.
            q[1] = max(q[1], line(np.clip((w * q[0] - near) / long, 0, 1.15)) - 0.12)
        for q, off in ((a, 0.05), (b, 0.12), (c, 0.12)):         # nor behind the bone above it, for the same reason
            q[2] = min(q[2], *(skin.front(q[0], q[1] + higher)[2] - off for higher in (0, 0.2, 0.4, 0.6)))
        parts.append(yarn([a, b, c], thick * rng.uniform(0.85, 1.15), (0.85, 0.15), 3, 4).material('hair', colour if rng.random() < 0.78 else stray))
    shape = join(parts).wear(0, 0.4)
    # Nothing of it goes on below the skin: it would come out again under the bone, as a speck beside the eye.
    gone = np.zeros(len(shape.v), bool)
    for i, p in enumerate(shape.v):
        hit, n, _, _ = skin.find.find_nearest(p)
        gone[i] = n[1] < -0.35 or np.dot(p - np.array(hit), n) < -0.0004
    starts = np.concatenate([[0], np.cumsum(shape.counts)[:-1]])
    shape = pick(shape, ~np.logical_and.reduceat(gone[shape.corners], starts))
    # The outer end stays nearly where it is: a head is narrower there, and a brow that went up all of one piece
    # would stand beside it in the air.
    hang = 1 - 0.7 * ease((w * shape.v[:, 0] / CM - near - 0.4 * long) / (0.55 * long))
    return hold(shape, head=1 - hang, **{f'brow_{side}': hang})


def lower_edge(shape: Shape, side: str) -> list[float]:
    """Five points along the lower edge of a brow and how much it follows its bone there: x, y, z, share. The game
    stops it with them at the edge of the eye socket."""
    share = shape.weights[:, shape.bones.index(f'brow_{side}')]
    x = shape.v[:, 0]
    bounds = np.linspace(x.min(), x.max(), 6)
    out = []
    for a, b in zip(bounds, bounds[1:]):
        rows = np.flatnonzero((x >= a) & (x <= b))
        i = rows[np.argsort(shape.v[rows, 1])[len(rows) // 12]]      # a hair or two may stick out below it
        out += [*(round(float(c), 4) for c in shape.v[i]), round(float(share[i]), 2)]
    return out


# --- moustaches and beards -----------------------------------------------------------------------------------------

@kept
def moustache(head: Head, skin: Skin, rng, wide=3.6, thick=0.42, drop=1.6, full=1.0, colour='hair', stray='hair_grey', sides=9, gap=0.15) -> Shape:
    """Thread by thread, combed to both sides. `drop` cm that the ends hang, below zero they turn up. It is trimmed over
    the lip: one has to see whether he has his mouth open."""
    top = min(max(head.low(-7.0), head.line + 2.0), head.under_nose + 0.45)
    lip = head.line + 0.62
    trimmed = lambda x, y: max(y, lip - 6.0 * ease((abs(x) - 2.5 * head.face.wide) / 1.6) - top)
    parts = []
    for w in (1, -1):
        middle = [skin.front(w * x * wide / 3.6, top + trimmed(x * wide / 3.6, -y), 0.25 * full) for x, y in ((0.15, 0.35), (1.5, 0.55), (2.8, 1.0 + drop * 0.25), (3.7, 1.5 + drop * 0.8))]
        core = clay(0.005, ('hair', colour)).add(bead(middle, np.array([0.6, 0.8, 0.6, 0.2]) * (0.55 + 0.45 * full)))
        parts.append(core.shape(80, detail=0.0018, uneven=0.0002))
        for coat, count in ((0, sides), (1, sides - 1)):
            if coat == 1 and full < 0.5:
                break
            for i in range(count):
                k = np.clip((i + rng.uniform(-0.3, 0.3)) / (count - 1), 0, 1)
                s = wide / 3.6
                pts = np.array([(gap + 1.6 * k * s, 0.0 + 0.1 * k, 0.1), (gap + (0.2 + 2.4 * k) * s, -0.35 - 0.1 * k, 0.75 * full), (gap + (0.4 + 3.0 * k ** 0.9) * s, -1.2 - 0.3 * k - drop * 0.3 * k, 0.8 * full),
                                (gap + (0.5 + 3.8 * k ** 0.85) * s, -1.9 * (0.55 + 0.45 * full) - drop * k ** 1.5, 0.3 * full)])
                pts[1:, :2] += rng.uniform(-0.14, 0.14, (3, 2))
                line_ = [skin.front(w * x, top + trimmed(x, y), off * (1 + 0.35 * coat)) for x, y, off in pts]
                parts.append(yarn(line_, thick * rng.uniform(0.85, 1.1) * (1 - 0.1 * coat), (0.7, 0.16), 3, 5).material('hair', colour if rng.random() < 0.82 else stray))
    shape = join(parts).wear(0, 0.45)
    p = shape.v / CM
    cheeks = {f'cheek_{s}': 0.35 * ease((w * p[:, 0] - 1.0) / 3.0) for s, w in SIDES.items()}
    return hold(shape, head=1 - sum(cheeks.values()), **cheeks)


@kept
def beard(head: Head, skin: Skin, rng, long=2.0, full=1.0, high=-4.0, chin_only=False, colour='hair', stray='hair_grey', locks=30) -> Shape:
    """Round the jaw and over the chin, but never over the piece that is swapped."""
    f, low = head.face, head.low
    b = clay(0.012, ('hair', colour))
    chin = np.array([0, low(-13.4), -7.7]) + f.chin_at
    grown = 0.5 + 0.7 * full
    b.add(egg(chin + [0, -long * 0.5, 0.2], np.array(f.chin) + [grown + 0.6, grown + long * 0.5, grown * 0.9]), r=0.015)
    if not chin_only:
        for w in (1, -1):
            b.add(bead([chin + [w * 1.0, 0.2, 0.6], (w * (f.jaw - 0.9), low(-10.8), -3.6), (w * (f.jaw + 0.95), low(-7.4), -0.9), (w * 7.0, high + 1.0, 0.2)],
                       np.array([1.9, 1.9, 1.55, 0.8]) * (0.75 + 0.45 * full)), r=0.015)
    # What is swapped has to come out of it untouched.
    b.cut(_in_front(head, 0.35), r=0.004)
    for i in range(16):
        x = rng.uniform(-6, 6)
        a = skin.front(x, low(-10.5) - 0.8 * np.cos(x * 0.4) + rng.uniform(-1, 1), grown)
        stroke(b, [a, a + [x * 0.05, -1.8, 0.3], a + [x * 0.05, -3.6 - long, 1.2]], 0.35, 0.8, (0.3, 0.2), bank=0.5)
    wool = b.shape(600, detail=0.0026, uneven=0.0008, seed=f.seed)
    parts = [pick(wool, head.whole(wool.face_centres()) > -0.0025)]                # as with hair: not what lies in the chin
    for i in range(locks):
        t = rng.uniform(-1, 1)
        if chin_only:
            t *= 0.45
        x = t * (f.jaw + 1.4)
        root = chin * (1 - abs(t) ** 1.4) + np.array([np.sign(t) * (f.jaw + 1.5), low(-7.2), -0.8]) * abs(t) ** 1.4
        a = root + np.array([0.1 * x, -1.2 * grown, -0.9 * (1 - abs(t))])
        way = np.array([x * 0.03 + rng.uniform(-0.25, 0.25), -1.0, -0.15 + rng.uniform(-0.25, 0.25)])
        far = (0.9 + long * 0.8 * (1 - 0.6 * abs(t))) * rng.uniform(0.7, 1.2)
        parts.append(yarn([a, a + way * far * 0.6, a + way * far + [0, 0, 0.3]], 0.42 * rng.uniform(0.8, 1.2), (0.9, 0.15), 3, 4).material('hair', colour if rng.random() < 0.75 else stray))
    return head.weigh(join(parts).wear(0, 0.4))


def _in_front(head: Head, more: float) -> Solid:
    """Everything before the mouth piece, `more` cm wider than it."""
    low, high = head.outline.min(0) - more - 1, head.outline.max(0) + more + 1
    def f(p):
        return np.maximum(-head._in_plug(p) - more * CM, p[:, 2] + 0.050)
    return Solid(f, np.append(low, -20) * CM, np.append(high, -5.0) * CM)


def _flesh(head: Head, more: float) -> Solid:
    low, high = head.base.bounds
    return Solid(lambda p: head.whole(p) - more * CM, low, high)


# --- hair -------------------------------------------------------------------------------------------------------------

def line_at(front, temple, side, behind, nape):
    """How low the hair comes, cm, all round: over the forehead, at the temples, before the ears, behind them
    and in the neck."""
    def f(p):
        a = np.degrees(np.arctan2(np.abs(p[:, 0]), -(p[:, 2] - 0.6)))
        return np.interp(a, [0, 22, 48, 74, 88, 104, 125, 180], [front, front + 0.2, temple, side + 1.0, side, behind + 1.2, behind, nape])
    return f


def coat(head: Head, border, top=1.2, sides=0.9, back=1.3, lift=(0, 0, 0), extra=(), colour='hair', fade=1.6, ceiling=None) -> Clay:
    """The coat of wool on the skull, ending along `border` and thinner towards it over `fade` cm: hair grows out
    of a head, it doesn't lie on it. `ceiling` is where it stops above, for those who have a bald crown."""
    a, tall, c = head.face.skull
    whole = melted(egg(np.array([0, 4.3, 1.4]) + np.array(lift) + [0, (top - 0.4) * 0.3, (back - 0.5) * 0.4], (a + sides, tall + top * 0.8, c + (back + 0.6) * 0.55)), *extra, r=1.6)
    def f(p):
        q = p / CM
        inside = q[:, 1] - border(q)
        if ceiling is not None:
            inside = np.minimum(inside, ceiling(q) - q[:, 1])
        edge = -inside * CM * 0.75
        d = whole.f(p) + (1 - ease(inside / fade)) * (sides + 0.05) * CM
        h = np.maximum(0.007 - np.abs(d - edge), 0) / 0.007
        return np.maximum(d, edge) + h * h * 0.0018
    h = clay(0.006, ('hair', colour))
    h.add(Solid(f, whole.low, whole.high))
    for one in extra:
        h.add(one, r=0.01)
    return h


def comb(h, lines, deep=0.4, width=1.0) -> None:
    for points in lines:
        stroke(h, points, deep, width, (0.12, 0.2), bank=0.5)


def tuft(skin: Skin, root, way, long, r, rng, colour='hair', stray='hair_grey', lift=0.35, end=0.15) -> Shape:
    """A lock that lies on the head and gets away from it at its end."""
    way = np.asarray(way, float)
    a = skin.on(root, 0.25)
    b = skin.on(a + way * long * 0.5, 0.5 + rng.uniform(0, 0.25) + lift * 0.4)
    c = skin.on(a + way * long, end + rng.uniform(0, 0.5) + lift) + rng.uniform(-0.3, 0.3, 3)
    return yarn([a, b, c], r * rng.uniform(0.75, 1.2), (0.85, 0.14), 3, 4).material('hair', colour if rng.random() < 0.88 else stray)


def _around(degrees, y, r=10.0):
    a = np.radians(degrees)
    return np.array([r * np.sin(a), y, 0.6 - r * np.cos(a)])


@kept
def hair(head: Head, skin: Skin, style: str, rng, colour='hair', stray='hair_grey', tris=820) -> Shape:
    """`back` combed and set, `side` with a parting, `short` as clippers leave it, `wreath` round a bald head, `mop`,
    `up` wound up on the crown and `knot` in the neck, both with a tie, `bob` to the chin, `waves` of a woman who has
    them set on Fridays, `thin` a few threads laid across, `boy` that nobody combs."""
    a, tall, c = head.face.skull
    crown = 4.3 + tall
    parts = []
    put = lambda *args, **more: parts.append(tuft(skin, *args, rng, colour, stray, **more))
    seed = head.face.seed
    if style in ('back', 'side', 'short', 'boy', 'thin'):
        border = {'back': line_at(8.6, 8.2, -2.0, 0.2, -4.6), 'side': line_at(8.0, 8.4, -1.4, 0.4, -4.4), 'short': line_at(8.9, 9.6, 0.4, 1.4, -2.6),
                  'boy': line_at(7.2, 7.4, 0.2, 0.2, -5.0), 'thin': line_at(12.6, 10.6, -0.6, 0.8, -4.0)}[style]
        top, sides, rear = {'back': (1.7, 0.9, 1.5), 'side': (1.6, 0.8, 1.2), 'short': (0.6, 0.45, 0.5), 'boy': (1.9, 1.1, 1.4), 'thin': (0.35, 0.8, 1.0)}[style]
        extra = []
        if style == 'back':
            extra = [bead([(5.6, 8.6, -5.4), (3.0, 10.4, -7.2), (0, 10.9, -7.8), (-3.0, 10.4, -7.2), (-5.6, 8.6, -5.4)], [1.0, 1.7, 1.9, 1.7, 1.0])]
        if style == 'side':
            extra = [bead([(5.4, 9.6, -5.0), (2.0, 11.4, -6.6), (-1.6, 10.9, -7.4), (-5.0, 8.8, -6.0)], [0.9, 1.7, 1.8, 1.1])]
        h = coat(head, border, top, sides, rear, extra=extra, colour=colour)
        if style == 'back':
            comb(h, [[(x * 0.8, 9.2, -9.0), (x, crown + 0.6 - abs(x) * 0.25, -3.0), (x * 1.05, crown + 0.4 - abs(x) * 0.35, 3.0), (x * 0.9, 6.5, 10.5), (x * 0.7, 0.5, 11.6)] for x in np.linspace(-6.4, 6.4, 9)], 0.5, 1.25)
            comb(h, [[(w * 7.6, 6.2 - i, -5.4), (w * 9.0, 5.0 - i * 1.3, 0.5), (w * 7.0, 2.6 - i * 1.4, 7.5)] for w in (1, -1) for i in (0, 1.4)], 0.4, 1.0)
        elif style == 'side':
            stroke(h, [(4.6, 8.9, -7.4), (4.9, 11.6, -3.0), (4.4, 12.4, 3.0)], 0.9, 0.8, (0.05, 0.5), bank=0.7)
            comb(h, [[(4.4, 9.8 + i * 0.2, -7.0 + i * 2.6), (0.5, crown + 0.6, -6.5 + i * 2.7), (-4.8, 10.2, -5.6 + i * 2.8), (-7.6, 6.0, -3.4 + i * 2.8)] for i in range(5)], 0.45, 1.2)
        elif style == 'short':
            for i in range(26):
                p = skin.on(_around(rng.uniform(-170, 170), rng.uniform(3, 13)))
                stroke(h, [p, p + [rng.uniform(-0.5, 0.5), -0.6, 1.2]], 0.16, 0.8, (0.3, 0.3), bank=0.4)
        for i in range(12):                                                     # the edge over the forehead
            x = (i / 11 * 2 - 1) * 5.6
            root = (x, border(np.array([[x, 9, -8.0]]))[0] + 0.7, -9.0)
            if style == 'side':
                put((x + 1.2, root[1] + 0.7, -9), (-0.95, 0.12, 0.2), rng.uniform(2.6, 3.6), 0.5, lift=0.9)
            elif style == 'boy':
                put((x, root[1] + 1.6, -8), (rng.uniform(-0.5, 0.2), -0.9, -0.2), rng.uniform(2.4, 4.2), 0.55, lift=1.0, end=0.6)
        if style != 'short':                                                    # in the neck, out of the coat and not below it
            for w in (1, -1):
                for i in range(6):
                    root = _around(w * (128 + 43 * i / 5), 0.0)
                    root[1] = border(root[None])[0] + 2.0
                    put(root, (-w * 0.2, -1.0, 0.15), rng.uniform(2.0, 3.2), 0.55)
        if style == 'boy':
            for i in range(12):
                put(_around(rng.uniform(-180, 180), rng.uniform(8, 13), 6), (rng.uniform(-0.7, 0.7), rng.uniform(-0.2, 0.7), rng.uniform(-0.4, 0.8)), rng.uniform(2.2, 3.4), 0.6, lift=1.2, end=0.9)
        if style == 'thin':
            for i in range(9):
                z = -5.6 + i * 1.3
                line_ = [skin.on((x, 13.5, z + rng.uniform(-0.3, 0.3)), 0.3) for x in (6.6, 3.6, 0.2, -3.6, -6.8)]
                parts.append(yarn(line_, 0.28, (0.7, 0.3), 3, 7).material('hair', colour))
    elif style == 'wreath':
        h = coat(head, line_at(30, 22, 10.0, 0.8, -3.8), 0.0, 1.0, 1.3, colour=colour, fade=2.6, ceiling=line_at(4, 5, 5.6, 7.4, 9.4))
        for w in (1, -1):
            for coat_ in (0, 1):
                for i in range(10):
                    k = (i + 0.5 * coat_) / 9.5
                    put(_around(w * (120 + 60 * k), 5.6 - 3.0 * coat_ - 1.6 * k), (w * 0.1 * (1 - k) - w * 0.2 * k, -0.95, 0.35), rng.uniform(2.4, 4.0), 0.55, lift=0.35)
    elif style == 'mop':
        h = coat(head, line_at(8.4, 8.4, 0.8, -0.6, -4.6), 2.2, 1.5, 1.8, colour=colour)
        for i in range(46):                                                     # curls, wound round a pencil
            y = rng.uniform(1.0, 14.6)
            d = rng.uniform(52, 180) if y < 8.5 else rng.uniform(-180, 180)
            p = skin.on(_around(d * rng.choice((1, -1)), y, 9 if y < 11 else 5), 1.3 + 0.5 * (y > 9))
            h.add(egg(p, np.array([1.5, 1.35, 1.5]) * rng.uniform(0.8, 1.25)), r=0.004)
            stroke(h, [p + [0.9, 0.3, -1.6], p + [0, 1.1, -1.5], p + [-0.9, 0.0, -1.5], p + [0.1, -0.5, -1.7]], 0.25, 0.7, (0.2, 0.2), stick=True)
        for i in range(14):
            put(_around(rng.uniform(-180, 180), rng.uniform(4, 13), 9), (rng.uniform(-0.8, 0.8), rng.uniform(-0.6, 0.5), rng.uniform(-0.4, 0.4)), 1.8, 0.5, lift=1.8, end=1.6)
        tris = int(tris * 1.7)
    elif style in ('up', 'knot'):
        # On the crown it belongs to the outline from every side, in the neck only from behind and beside.
        high = style == 'up'
        knot = np.array([1.0, 15.4, 5.0] if high else [0.6, 11.6, 9.4])
        extra = [egg(knot - [0.2, 2.6, -0.3], (2.3, 1.8, 2.3))] if high else [egg(knot, (3.3, 3.1, 3.0), (-30, 0, 12)), egg(knot + [1.6, 2.0, 0.8], (1.9, 2.2, 1.7), (0, 0, -30)), egg(knot + [-1.9, 1.6, 0.6], (1.8, 1.9, 1.7), (0, 0, 26))]
        h = coat(head, line_at(8.7, 8.2, 1.2, 0.6, -3.6), 0.9, 0.7, 0.9, extra=extra, colour=colour)
        if high:                                                                # a ball with a strand laid round it
            t = np.linspace(0, 1, 16)
            turn, out = t * 9.0 + 2.4, 2.9 - 1.5 * t ** 1.5
            h.add(egg(knot + [0, 0.5, 0], (3.3, 2.9, 3.3)), r=0.002)
            h.add(bead(knot + np.stack([np.cos(turn) * out, -1.0 + 2.6 * t + 0.5 * np.sin(turn), np.sin(turn) * out], 1), np.linspace(1.8, 1.5, 16)), r=0.0015)
        for d in np.linspace(-175, 175, 20):
            start = _around(d, 8.6 if abs(d) < 60 else 2.0 if abs(d) < 120 else -1.8, 9)
            mid = skin.on(start * 0.5 + knot * 0.5 + [0, 2, 0], 0.7)
            stroke(h, [skin.on(start, 0.5), mid, knot * 0.75 + mid * 0.25], 0.36, 0.95, (0.1, 0.1), bank=0.5)
        for i in range(10):
            k = rng.uniform(0, 1)
            put(_around(rng.choice((1, -1)) * (132 + 42 * k), -0.6 - 0.8 * k), (rng.uniform(-0.3, 0.3), -0.9, -0.1), rng.uniform(1.8, 3.6), 0.3, lift=0.7, end=0.6)
        for i in range(7):                                                      # what the tie does not hold
            way = np.array([rng.uniform(-1, 1), rng.uniform(0.2, 1), rng.uniform(-0.2, 1)])
            parts.append(yarn([knot + way * 1.5, knot + way * 3.6, knot + way * 4.6 + [0, -1.4, 0.4]], 0.42, (0.9, 0.15), 3, 4).material('hair', colour))
        tie = knot - [0, 1.6, -0.9] if high else knot
        parts.append(yarn([tie + np.array([np.cos(t) * 2.5, -1.5 + 0.6 * np.sin(t), np.sin(t) * 2.4 - 0.9]) for t in np.linspace(0, 6.6, 9)], 0.3, (1, 1), 4, 14).material('bakelite', 'black'))
        parts.append(yarn([tie + [2.4, -1.4, -0.9], tie + [4.3, -0.6, -1.6], tie + [5.6, 0.7, -1.4]], 0.24, (1, 0.8), 4, 4).material('bakelite', 'black'))
        tris = int(tris * (1.6 if high else 1.25))
    elif style in ('bob', 'waves'):
        long = -9.5 if style == 'bob' else -5.5
        fall = [bead([(w * 6.4, 8.5, -4.0), (w * 8.6, 3.0, -1.6), (w * 8.4, -3.0, 0.0), (w * 7.6, long, 0.4)], [1.6, 2.1, 2.3, 1.7]) for w in (1, -1)]
        fall.append(bead([(5.6, long + 1.0, 5.0), (3.0, long + 0.4, 8.4), (0, long, 9.4), (-3.0, long + 0.4, 8.4), (-5.6, long + 1.0, 5.0)], 3.0))
        fall.append(egg((0, -2.5, 6.4), (7.8, 6.0, 5.4)))
        h = coat(head, line_at(8.8, 7.4, 1.0, 0.0, -5.0), 1.7, 1.4, 1.9, extra=fall, colour=colour)
        h.cut(_flesh(head, 0.05), r=0.002)
        if style == 'waves':
            for i in range(5):
                y = 11.5 - i * 3.4
                for w in (1, -1):
                    pts = [_around(w * d, y + 1.2 * np.sin(d / 16 + i * 1.8), 10.5) for d in np.linspace(34 + i * 10, 176, 9)]
                    stroke(h, pts, 1.0, 2.2, (0.12, 0.1), bank=0.6)
        else:
            comb(h, [[(x * 0.5, crown + 1.0, -4), (x * 1.5, 9.5, -2.0 + abs(x) * 0.3), (x * 1.9, 1, 0.6), (x * 1.75, long, 1.2)] for x in (-5, -3.8, 3.8, 5)], 0.6, 1.4)
        for d in np.linspace(-176, 176, 22):
            if abs(d) < 74:
                continue
            p = _around(d, long + 1.4, 8.6)
            parts.append(yarn([p + [0, 1.2, 0], p + [0, -0.9, 0], p + [rng.uniform(-0.4, 0.4), -2.2, -0.5 * np.sign(p[2])]], 0.62, (0.9, 0.2), 3, 4).material('hair', colour))
        for i in range(9):                                                      # combed back, or a fringe
            x = (i / 8 * 2 - 1) * 5.4
            if style == 'waves':
                put((x, 9.4, -8.6), (x * 0.12, 0.35, 0.8), rng.uniform(2.2, 3.4), 0.55, lift=1.0, end=0.4)
            else:
                put((x * 0.96, 9.9 - 0.05 * x * x, -8.6), (x * 0.03 - 0.12, -1.0, -0.1), rng.uniform(3.0, 4.2), 0.95, lift=0.8, end=0.35)
        tris = int(tris * 1.6)
    else:
        raise ValueError(f'no hair "{style}"')
    h.cut(_flesh(head, -0.35), r=0.001)
    wool = h.shape(int(tris * 1.45), detail=0.0032, uneven=0.0006, seed=seed)
    wool = pick(wool, head.whole(wool.face_centres()) > -0.0025)                # the side that lies in the skull
    whole = join([wool] + parts).wear(0, 0.4)
    shape = head.weigh(whole)
    # Hair does not follow the brows and the cheeks below it.
    if shape.weights is not None:
        names = list(shape.bones)
        keep = {n: shape.weights[:, i] for i, n in enumerate(names) if n in ('head', 'neck', 'chest')}
        rest = 1 - sum(keep.values())
        keep['head'] = keep.get('head', 0) + rest
        shape = hold(shape, **keep)
    return shape
