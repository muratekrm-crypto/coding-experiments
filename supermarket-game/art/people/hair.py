"""Hair, beards and moustaches: thick locks that follow the skull, melted together like modelling clay.
Every style is built for the head it sits on, so it fits every head. A lock is thin where it leaves the skin and
grows full later; that, an uneven line and a few loose ends are what keeps hair from looking like a cap."""
from contextlib import contextmanager

import numpy as np
from scipy.spatial import cKDTree

from cache import by_word
from cloth import Dress, Part, is_far, join, nothing, sew
from head import EYES
from items import rod
from mesher import Gone
from volume import Stack, curve, ellipsoid, gradient, groove, path, ramp, smin, union


_hat = {'on': None}


@contextmanager
def below(cover):
    """While this lasts, hair is made for a head with a hat on it: `cover` is the volume where the hat lies."""
    before, _hat['on'] = _hat['on'], cover
    try:
        yield
    finally:
        _hat['on'] = before


class Scalp:
    """Places on a head by compass: `way` round the head (0 front, 90 left, 180 back, -90 right), `up` above the horizon."""

    def __init__(self, head):
        self.head = head
        self.c = np.array([0.0, EYES + 0.030 * head.r['height'], -0.012])
        self.lines = []             # middle lines of all locks with their radii: the grain follows them

    def at(self, way, up, off=0.0):
        way, up, off = np.broadcast_arrays(np.asarray(way, float), np.asarray(up, float), np.asarray(off, float))
        a, e = np.radians(way.ravel()), np.radians(up.ravel())
        d = np.stack([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)], 1)
        lo, hi = np.zeros(len(d)), np.full(len(d), 0.30)
        for _ in range(28):
            m = (lo + hi) / 2
            v = self.head.base(self.c + d * m[:, None])
            lo, hi = np.where(v < 0, m, lo), np.where(v < 0, hi, m)
        return (self.c + d * (lo + off.ravel())[:, None]).reshape(way.shape + (3,))

    def compass(self, p):
        q = p - self.c
        r = np.linalg.norm(q, axis=1)
        return np.degrees(np.arctan2(q[:, 0], q[:, 2])), np.degrees(np.arcsin(np.clip(q[:, 1] / np.maximum(r, 1e-6), -1, 1))), r

    def lock(self, stops, radii, per=4):
        """A round lock through (way, up, offset) stops, for tufts that stand off."""
        s = np.array(stops, float)
        pts = curve(self.at(s[:, 0], s[:, 1], s[:, 2]), per)
        r = np.interp(np.linspace(0, 1, len(pts)), np.linspace(0, 1, len(radii)), radii)
        self.lines.append((pts, r))
        return path(pts, r)

    def comb(self, stops, per=3):
        """A flat lock that lies on the skull: stops of (way, up, half width, height), the last two in millimetres."""
        s = np.array(stops, float)
        b, h = s[:, 2] / 1000, s[:, 3] / 1000
        r = (b * b + h * h) / (2 * h)
        pts = curve(self.at(s[:, 0], s[:, 1], h - r), per)
        r = np.interp(np.linspace(0, 1, len(pts)), np.linspace(0, 1, len(r)), r)
        self.lines.append((pts, r))
        return path(pts, r)

    def cap(self, thin, thick, line, soft=0.0025, grow=0.040, rough=1.0):
        """A layer of hair above a hairline given as (way, up) corners: thin at the line, thicker further in."""
        w, u = zip(*line)

        def f(p):
            way, up, r = self.compass(p)
            wild = rough * (1.5 * np.sin(way * 0.31 + 0.7) + 1.1 * np.sin(way * 0.73 + 2.1))
            inside = (up - np.interp(way, w, u) - wild) * np.pi / 180 * r
            t = thin + (thick - thin) * ramp(inside, 0, grow)
            return -smin(-(self.head.base(p) - t), inside, soft)
        return f

    def nearest(self, p):
        """Which lock a place belongs to."""
        return np.argmin([self._along(k, p)[0] for k in range(len(self.lines))], axis=0)

    def strands(self, slot):
        """One dress per lock, whose hair runs along it. A triangle lies in one lock whole: strands that bend from
        one lock into the next within a triangle look like crumpled foil."""
        return tuple(Dress(lambda p, k=k: self._along(k, p)[1], 'hair', slot) for k in range(len(self.lines)))

    def _along(self, k, p):
        """How far places are from the surface of lock k, and their cloth coordinates: across it and along it."""
        line, r = self.lines[k]
        best, uv = np.full(len(p), 1e9), np.zeros((len(p), 2))
        seg = np.diff(line, axis=0)
        n = np.linalg.norm(seg, axis=1)
        start = np.concatenate([[0], np.cumsum(n)])
        for i in range(len(seg)):
            q = p - line[i]
            t = np.clip(q @ seg[i] / n[i] ** 2, 0, 1)
            d = q - t[:, None] * seg[i]
            e = np.linalg.norm(d, axis=1) - (r[i] + (r[i + 1] - r[i]) * t)
            on = e < best
            side = np.cross(seg[i] / n[i], (line[i] + line[i + 1]) / 2 - self.c)
            side /= max(np.linalg.norm(side), 1e-9)
            best[on] = e[on]
            uv[on] = np.stack([d[on] @ side + 0.047 * k, start[i] + t[on] * n[i]], 1)
        return best, uv


def _parted(parting, back=-0.045):
    """Grain of hair that falls to both sides of a parting, `parting` metres left of the middle, and behind from the whorl."""
    def uv(p):
        x, z = p[:, 0] - parting, p[:, 2] - back
        return np.stack([np.where(z > 0, z, 0.075 * np.arctan2(z, np.abs(x) + 1e-6)), p[:, 1] - 0.5 * np.abs(x)], 1)
    return uv


def _mirror(f):
    return lambda p: f(np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1))


def _finish(head, f, lo, hi, fine, small=0.0065, large=0.035, wish=None, sink=0.0035, step=0.0055, half=True, joint='head', spread=0.012, slot=1, grain=None, seams=(), mat='hair'):
    if isinstance(grain, Scalp):
        region, dress = grain.nearest, grain.strands(slot)
    else:
        region, dress = (lambda c: np.zeros(len(c), int)), (Dress(grain or (lambda q: np.stack([q[:, 2], q[:, 1]], 1)), mat, slot),)
    if is_far():
        fine_hair = f
        f = lambda p: fine_hair(p) - 0.003          # or the thin edge sinks into the coarse skull
    cuts, near = [(lambda q: -sink - head.volume(q), None)], [f, head.volume]
    hat = _hat['on']
    if hat:
        free = f
        f = lambda p: np.maximum(free(p), hat.solid(p) + 0.001 - 0.7 * np.maximum(hat.beyond(p), 0))         # pressed flat at the edge
        cuts.append((lambda q: -hat.beyond(q) - (0.020 if is_far() else 0.007), None))                                               # under which it goes on a little
        near.append(hat)
        fine *= 0.6
    try:
        p = sew(f, lo, hi, step, fine / 2 if half else fine, cuts=cuts, seams=seams, half=half, region=region, dress=dress,
                around=lambda q: np.min([g(q) for g in near], axis=0), small=small, large=large, wish=wish, spread=spread, pieces=4)
    except Gone:
        return nothing()            # all of it is under the scarf
    return p.hold(joint)


def strand(points, thick, thin=0.0009, sides=3, rings=7, slot=1):
    """A loose end that stands off: thickest near its root, thin at the tip."""
    if is_far():
        return nothing()
    line = curve(points, 8)
    if _hat['on'] and _hat['on'].beyond(line).min() < 0.003:
        return nothing()
    line = line[np.round(np.linspace(0, len(line) - 1, rings)).astype(int)]
    p = rod(line, [thick * 0.8, thick, thick * 0.85, thick * 0.5, thin], sides, mat='hair', slot=slot, caps=False)
    s = np.repeat(np.arange(len(p.v) // sides), sides) * 0.012
    p.uv = np.stack([np.tile(np.arange(sides), len(p.v) // sides) * 0.006, s], 1)
    return p.hold('head')


BOX = ((-0.02, 1.36, -0.25), (0.24, 1.92, 0.22))


def bun(head, fine=900, size=1.0, up=62, parting=26, loose=1.0, full=1.0):
    """Swept over from a parting and up from all sides into a bun coiled like a cinnamon roll, with a few ends that got away."""
    s = Scalp(head)
    k = parting
    locks = [s.comb([(a, b, c, h * (1 + (full - 1) * min(1, h / 8))) for a, b, c, h in q]) for q in (
        # over the forehead to the right, back above the ear, up into the bun
        [(k - 1, 57, 7, 1.5), (k - 18, 57, 17, 8), (-14, 54, 21, 12), (-38, 45, 22, 13), (-64, 33, 20, 11), (-94, 28, 20, 9), (-130, 38, 20, 9), (-164, 55, 17, 8)],
        [(k - 1, 70, 7, 2), (-4, 72, 20, 10), (-44, 66, 22, 12), (-88, 54, 21, 10), (-134, 54, 20, 9), (-170, 62, 16, 8)],
        [(k + 3, 84, 8, 3), (-60, 82, 22, 9), (-140, 72, 21, 9), (-176, 66, 16, 8)],
        # the smaller half on the left
        [(k + 2, 58, 7, 1.5), (k + 14, 50, 17, 8), (60, 37, 19, 11), (84, 27, 19, 9), (116, 30, 19, 8), (146, 45, 19, 8), (170, 58, 16, 7)],
        [(k + 2, 72, 7, 2), (52, 66, 20, 9), (96, 52, 21, 9), (140, 55, 20, 8), (172, 64, 16, 8)],
        # from the temples past the top of the ears
        [(-72, 12, 6, 1.2), (-80, 15, 11, 5), (-98, 15, 15, 7), (-124, 24, 17, 8), (-152, 44, 16, 7), (-174, 60, 13, 6)],
        [(73, 13, 6, 1.2), (81, 14, 11, 5), (99, 13, 15, 7), (124, 23, 17, 8), (152, 44, 16, 7), (174, 60, 13, 6)],
        # behind the ears
        [(-101, -22, 6, 1.5), (-109, -9, 13, 7), (-124, 8, 16, 10), (-146, 32, 15, 11), (-170, 56, 12, 9)],
        [(101, -20, 6, 1.5), (110, -8, 13, 7), (126, 9, 16, 10), (147, 32, 15, 11), (170, 56, 12, 9)],
        # the nape: locks of different strength, so that their valleys show
        [(-124, -36, 6, 1.5), (-131, -20, 13, 7), (-143, 2, 16, 11), (-158, 30, 14, 11), (-176, 56, 11, 9)],
        [(121, -34, 6, 1.5), (130, -20, 15, 8), (144, 2, 18, 12), (160, 30, 15, 12), (177, 56, 12, 9)],
        [(-153, -41, 6, 1.5), (-157, -24, 14, 8), (-164, -2, 18, 12), (-171, 28, 15, 12), (-179, 56, 12, 9)],
        [(150, -38, 6, 1.5), (157, -22, 12, 6), (166, 0, 14, 10), (174, 28, 13, 10), (179, 56, 11, 8)],
        [(178, -40, 6, 1.5), (179, -24, 14, 8), (181, 0, 16, 12), (182, 30, 14, 11), (180, 56, 12, 8)])]
    line = [(-180, -37), (-160, -39), (-128, -36), (-110, -28), (-101, -16), (-94, -4), (-88, 0), (-82, -5), (-77, -9), (-73, 0), (-67, 14), (-58, 28), (-42, 40), (-20, 46),
            (0, 48), (k, 52), (k + 14, 46), (54, 33), (66, 15), (73, 1), (77, -8), (82, -4), (88, 1), (94, -3), (101, -15), (110, -27), (124, -35), (152, -39), (180, -37)]
    cap = s.cap(0.0024, 0.0055, line)
    top_ = s.at(180, up, 0.0)
    way = (top_ - s.c) / np.linalg.norm(top_ - s.c)
    r = 0.056 * size
    c = top_ + way * r * 0.40 + np.array([0, 0.004, 0])
    x = np.array([1.0, 0, 0])
    y = np.cross(way, x)
    t = np.linspace(0, 1, 34)
    a = np.radians(205) + 2 * np.pi * 1.80 * t
    wide = r * (0.58 - 0.52 * t ** 1.1)
    coil = c + (np.cos(a) * wide)[:, None] * x + (np.sin(a) * wide)[:, None] * y + (r * (-0.26 + 0.95 * t ** 0.85))[:, None] * way
    thick = r * np.interp(t, [0, 0.10, 0.5, 1], [0.26, 0.43, 0.40, 0.27])
    s.lines.append((coil, thick))
    roll = path(coil, thick)
    core = ellipsoid(c + way * r * 0.10, np.array([0.52, 0.46, 0.52]) * r)
    under = union(0.0045, *locks)

    def f(p):
        d = smin(under(p), cap(p), 0.006)
        return smin(d, np.minimum(roll(p), core(p)), 0.0035)
    f.holds = dict(bun=(c + way * r * 0.18, r, way))
    if fine is None:
        return f
    round_ = (lambda v, n: np.where(np.linalg.norm(v - f.holds['bun'][0], axis=1) < 1.15 * r, 0.6, 1.0)) if is_far() else None
    p = _finish(head, f, (-0.17, 1.36, -0.25), (0.17, 1.94, 0.22), fine, half=False, grain=s, wish=round_)
    if not loose:
        return p
    q = s.at
    ends = [
        # the nape
        ([q(-163, -30, .004), q(-164, -41, .008) + [0, -0.004, -0.006], q(-161, -48, .006) + [0.002, -0.018, -0.016]], 0.0044, 3, 5),
        ([q(157, -30, .004), q(155, -41, .007) + [0, -0.002, -0.004], q(150, -46, .008) + [0.006, -0.010, -0.014]], 0.0040, 3, 5),
        # out of the bun
        ([coil[2] - x * 0.0, coil[0] - way * 0.004 + (coil[0] - coil[3]) * 0.6, coil[0] + (coil[0] - coil[3]) * 1.7 + way * 0.012], 0.0050, 4, 4)]
    return join(p, *[strand(np.array(l), w * loose, sides=n, rings=m) for l, w, n, m in ends])


def wreath(head, fine=420, tuft=1.0, high=24):
    """What is left round the back when the top has gone: a tousled band that thins out upwards, and a wing over each ear."""
    s = Scalp(head)
    k = tuft
    d = high - 24
    # they lie against the head, below the brows, and only their ends turn outwards behind the ears: anything else reads as horns
    wings = union(0.0065, *[s.lock([(m * w, u + d, o) for w, u, o in l], r, 4) for m, l, r in (
        (1, [(75, 9, -0.006), (89, 9, 0.001), (105, 7, 0.005), (122, 2, 0.011 * k)], [0.008, 0.0165, 0.0175, 0.0065]),
        (1, [(78, -2, -0.005), (94, -2, 0.002), (109, -5, 0.007), (124, -12, 0.015 * k)], [0.008, 0.0165, 0.0175, 0.0060]),
        (1, [(95, -13, -0.002), (108, -16, 0.004), (121, -22, 0.009), (132, -30, 0.018 * k)], [0.008, 0.0165, 0.0155, 0.0055]),
        (-1, [(74, 10, -0.006), (88, 11, 0.001), (104, 10, 0.005), (119, 6, 0.012 * k)], [0.008, 0.0165, 0.0170, 0.0060]),
        (-1, [(78, -1, -0.005), (93, -2, 0.002), (109, -4, 0.006), (126, -8, 0.013 * k)], [0.008, 0.0165, 0.0170, 0.0060]),
        (-1, [(94, -12, -0.002), (107, -15, 0.004), (119, -21, 0.010), (129, -27, 0.019 * k)], [0.008, 0.0165, 0.0155, 0.0055]),
        (1, [(77, 3, -0.001), (78, -9, 0.001), (79, -19, -0.001)], [0.010, 0.008, 0.004]),
        (-1, [(77, 3, -0.001), (78, -9, 0.001), (79, -19, -0.001)], [0.010, 0.008, 0.004]))])
    h = high - 24
    # Behind, broad locks fall side by side from one line and part a little on the way down. A shorter row lies over them, and only
    # its tips stand off. All of them fall the same way: tufts that cross each other look like a crumpled cloth.
    side = lambda way: np.sign(way - 180)
    long_ = [s.comb([(w, 12 + h, 9, 4), (w + 2 * side(w), 2 + h, 14, 9), (w + 5 * side(w), -12 + h, 15, 11), (w + 8 * side(w), -23 + h, 13, 10), (w + 10 * side(w), -32 + e + h, 8, 4)], 3)
             for w, e in ((104, 12), (127, 5), (149, 1), (170, -2), (192, 0), (213, 2), (234, 6), (256, 13))]
    over = [s.lock([(w, 17 + h, -0.004), (w + 3 * side(w), 6 + h, 0.002), (w + 7 * side(w), -6 + h, 0.006), (w + 12 * side(w), -17 + e + h, 0.013 * k)], [0.0100, 0.0165, 0.0165, 0.0075], 3)
            for w, e in ((116, 5), (138, 1), (160, -3), (182, 0), (203, -2), (224, 2), (246, 6))]
    back = union(0.0050, *long_, *over)

    def f(p):
        return smin(wings(p), back(p), 0.0065)
    if fine is None:
        return f
    return _finish(head, f, (-0.24, 1.36, -0.25), (0.24, 1.92, 0.22), fine, half=False, grain=s)


def moustache(head, fine=150, wide=1.0, thick=1.0, droop=0.0, kind='brush'):
    """Two brushes under the nose."""
    y = head.mouth_at
    m = head.r['mouth']
    top_ = min(y + 0.017, head.nose_tip[1] - 0.012)
    stops = {'brush': [(0.002, 0.004), (0.014, 0.003), (0.030, -0.004), (0.043, -0.014 - droop)],
             'walrus': [(0.002, 0.003), (0.016, -0.001), (0.034, -0.014), (0.044, -0.036 - droop)],
             'curl': [(0.002, 0.002), (0.018, -0.002), (0.038, -0.004), (0.054, 0.008)]}[kind]
    pts = np.array([head.face(x * wide, top_ + dy) for x, dy in stops])
    n, _ = gradient(head.volume, pts)
    pts = pts + n * np.array([0.0035, 0.0045, 0.0035, 0.0020])[:, None] * thick
    line = curve(pts, 4)
    r = np.interp(np.linspace(0, 1, len(line)), [0, 0.3, 0.65, 1], np.array([0.0095, 0.0115, 0.0100, 0.0030]) * thick)
    bush = path(line, r)
    cuts = [groove(line[1:] + n[1] * 0.009 * thick + np.array([0, d, 0]), 0.0022, 0.0030) for d in (-0.0045, 0.0045)]

    def half(p):
        d = bush(p)
        for c in cuts:
            d = d + c(p)
        return d
    f = _mirror(half)
    p = _finish(head, f, (-0.02, y - 0.06, 0.04), (0.09, y + 0.05, 0.20), fine, small=0.004, large=0.02, step=0.0032, spread=0.008, sink=0.002)
    return p


def short(head, fine=620, parting=32, full=1.0, line=0.0):
    """A short cut: swept over from a parting, cropped at the sides, tapering into the nape. line: how far the hairline has
    gone back, degrees."""
    s = Scalp(head)
    k = parting
    locks = [s.comb([(a, b, c, h * (full if h > 5 else 1)) for a, b, c, h in q]) for q in (
        # from the parting over the top to the right: a wave over the forehead, then flatter and flatter
        [(k - 2, 49 + line, 7, 2), (k - 16, 53 + line, 15, 14), (-6, 51 + line, 18, 23), (-30, 43 + line, 17, 21), (-52, 33 + line / 2, 14, 14), (-67, 21, 10, 6), (-78, 8, 7, 2)],
        [(k - 1, 64, 7, 2), (4, 69, 16, 16), (-36, 63, 18, 20), (-70, 46, 17, 14), (-86, 29, 13, 8), (-94, 13, 8, 3)],
        [(k, 82, 8, 3), (-60, 86, 17, 14), (-112, 70, 18, 15), (-116, 48, 16, 11), (-116, 26, 13, 7), (-113, 6, 9, 2)],
        # the smaller half
        [(k + 3, 49 + line, 7, 2), (k + 15, 43 + line / 2, 13, 12), (60, 33, 14, 13), (75, 20, 11, 8), (83, 8, 7, 2.5)],
        [(k + 4, 65, 7, 2), (58, 60, 15, 13), (86, 46, 15, 13), (98, 29, 13, 8), (103, 12, 8, 2.5)],
        [(k + 8, 84, 8, 3), (112, 74, 16, 14), (126, 54, 15, 11), (128, 31, 13, 7), (126, 8, 9, 2)],
        # down from the whorl
        [(178, 78, 13, 6), (178, 58, 16, 13), (180, 36, 15, 11), (181, 12, 13, 8), (181, -12, 10, 5), (181, -30, 7, 1.5)],
        [(158, 75, 13, 6), (150, 52, 15, 13), (150, 28, 14, 9), (151, 4, 12, 6), (152, -21, 8, 2)],
        [(-158, 75, 13, 6), (-150, 52, 15, 13), (-149, 28, 14, 9), (-150, 4, 12, 6), (-151, -21, 8, 2)])]
    up = lambda *q: [(a, b + line * max(0, np.cos(np.radians(a)))) for a, b in q]
    cap = s.cap(0.0020, 0.0052, up((-180, -37), (-156, -37), (-130, -34), (-112, -26), (-102, -14), (-95, -2), (-89, 2), (-83, -3), (-79, -14), (-73, -12), (-68, 8), (-60, 22), (-44, 33), (-20, 40),
                                   (0, 41), (k, 42), (k + 12, 38), (54, 29), (64, 14), (72, -10), (78, -14), (83, -3), (89, 2), (95, -1), (102, -14), (112, -26), (130, -34), (156, -38), (180, -37)))
    under = union(0.0028, *locks)
    f = lambda p: smin(under(p), cap(p), 0.005)
    return f if fine is None else _finish(head, f, (-0.17, 1.36, -0.25), (0.17, 1.94, 0.22), fine, half=False, grain=_parted(0.115 * np.sin(np.radians(parting))))


def mop(head, fine=640, wild=1.0, long=1.0, full=1.0):
    """Hair that has been slept on: tufts from one whorl in all directions, a ragged fringe, and one that stands up."""
    s = Scalp(head)
    locks = []
    for i in range(15):
        w = -180 + 24 * i + 7 * np.sin(2.3 * i + 0.4)
        a, j = abs(w), np.sin(3.7 * i + 1.0)
        end = np.interp(a, [0, 40, 62, 80, 108, 130, 180], [24, 24, 12, 0, -14, -30, -36]) * 1.0 + 4 * j
        end = 40 - (40 - end) * long
        turn = wild * (13 if i % 2 else -9) * (1 + 0.4 * j)
        mid = 0.5 * (62 + end)
        lift = 0.010 * full
        locks.append(s.lock([(w * 0.55 + 70 * np.sign(w) * (a > 70), 74, 0.001), (w * 0.94, 60, lift), (w, mid, lift * 1.25), (w + 0.5 * turn, end + 12, lift * (0.95 + 0.4 * wild * (i % 3 == 1))), (w + turn, end, 0.003 + 0.006 * wild * (i % 3 == 1))],
                            [0.012, 0.0185, 0.0200, 0.0150, 0.0035], 3))
    # over the top, across the whorl
    for w, a, b in ((-20, 78, 58), (62, 80, 56), (-78, 80, 58)):
        locks.append(s.lock([(w + 180, a, 0.004), (w, 86, 0.014 * full), (w, 0.5 * (a + b), 0.013 * full), (w + 10 * wild, b, 0.008 * full)], [0.014, 0.0205, 0.0195, 0.0100], 3))
    # the one that stands up
    locks.append(s.lock([(150, 70, 0.006), (168, 76, 0.017 * wild + 0.003), (205, 80, 0.032 * wild)], [0.0105, 0.0090, 0.0028], 3))
    # Thick enough that one never looks into a hole between two tufts.
    cap = s.cap(0.0030, 0.0105 * full, [(-180, -36), (-152, -36), (-126, -30), (-108, -18), (-98, -6), (-90, -1), (-82, -4), (-76, -8), (-70, 6), (-60, 22), (-40, 34), (0, 40), (40, 34),
                                        (60, 22), (70, 6), (76, -8), (82, -4), (90, -1), (98, -6), (108, -18), (126, -30), (152, -36), (180, -36)], rough=2.0)
    under = union(0.0045, *locks)
    f = lambda p: smin(under(p), cap(p), 0.009)
    return f if fine is None else _finish(head, f, (-0.19, 1.36, -0.26), (0.19, 1.94, 0.23), fine, half=False, grain=s)


def bob(head, fine=720, long=0.0, parting=0.030, fringe=0.0, full=1.0, flip=0.0, strands=1.0):
    """Straight hair that hangs to the jaw, parted `parting` metres left of the middle. long: metres longer (or shorter);
    fringe: 1 cuts it straight above the brows; flip: metres that the ends turn outwards."""
    W, D, k = head.W, head.D, head.r['height']
    end = head.chin + 0.030 - long
    back = -0.045
    side = 0.1130 * W + 0.0150 * full
    rows = [(end, side - 0.005 + flip, 0.082 * D + flip, back - 0.004), (end + 0.030, side + 0.002 + 0.35 * flip, 0.088 * D, back - 0.002), (EYES - 0.030, side + 0.002, 0.090 * D, back - 0.002), (EYES + 0.050, side - 0.012, 0.088 * D, back)]
    curtain = Stack(rows)

    def flow(p):
        """Which lock a hair belongs to; it stays the same all along the hair. They come from the parting in front and from the
        whorl at the back, where both sides meet at 0."""
        x, z = p[:, 0] - parting, p[:, 2] - back
        q = np.where(z > 0, z, 0.075 * np.arctan2(z, np.abs(x) + 1e-6)) + 0.1178
        return (q + 0.010 * np.sin(q * 41) * np.where(x < 0, 1, -0.6) * np.minimum(q / 0.03, 1)) / 0.0500

    def closed(p):
        """1 where a fringe has covered the parting: hair of both sides lies there as one sheet."""
        return fringe * ramp(p[:, 2], 0.020, 0.060)

    def solid(p):
        q = flow(p)
        comb = strands * 0.0050 * (np.abs(np.sin(np.pi * q)) ** 0.7 - 0.72) * (1 - closed(p) * np.exp(-0.5 * ((p[:, 0] - parting) / 0.024) ** 2))
        dent = 0.0060 * np.exp(-0.5 * ((p[:, 0] - parting) / 0.0060) ** 2) * ramp(p[:, 2], -0.030, 0.0) * ramp(p[:, 1], EYES + 0.07, EYES + 0.11)
        top = head.base(p) - 0.0145 * full * (0.75 + 0.25 * ramp(EYES + 0.13 * k - p[:, 1], 0, 0.06)) + dent * (1 - closed(p))
        d = smin(top, curtain(p), 0.030)
        ends = end + 0.0060 * np.abs(np.cos(np.pi * q)) - p[:, 1]
        return -smin(-(d - comb * ramp(p[:, 1], EYES + 0.165 * k, EYES + 0.120 * k)), -ends, 0.006)
    # what is left free of the face: an egg, open downwards; its top is the hairline or the fringe
    crown = 0.104 * k * (1 - fringe) + 0.050 * k * fringe
    egg = ellipsoid((parting * 0.35 * (1 - fringe), EYES - 0.030, 0.130 * D), (0.0880 * W, 0.030 + crown, 0.100 * D))
    chin = lambda p: np.maximum(np.maximum(np.abs(p[:, 0]) - 0.0800 * W, 0.030 * D - p[:, 2]), p[:, 1] - EYES + 0.030)
    brows = lambda p: np.maximum(np.maximum(np.abs(p[:, 0]) - 0.0780 * W, 0.045 - p[:, 2]), p[:, 1] - EYES - 0.050 * k)

    def f(p):
        free = np.minimum(egg(p), chin(p))
        if fringe:
            free = np.minimum(free, brows(p))
        return -smin(-solid(p), free, 0.008)
    if fine is None:
        return f
    valleys = lambda p: np.sin(np.pi * flow(p)) * np.clip((p[:, 0] - parting) / 0.004, -1, 1) + 2 * closed(p)
    grain = lambda p: np.stack([0.05 * flow(p), p[:, 1] + 0.5 * np.abs(p[:, 0])], 1)
    return _finish(head, f, (-0.19, end - 0.02, -0.25), (0.19, 1.92, 0.22), fine, half=False, grain=grain, seams=() if is_far() else (valleys,))


def curls(head, fine=800, size=1.0, full=1.0, line=0.0):
    """Curls as they come off the curlers: short fat rolls on a layer of short hair, whose strands go round them. size: of the
    rolls; full: how far they stand off. line: degrees the hairline has gone back. `fine` is for the hair below; the rolls
    are as round as they have to be."""
    s = Scalp(head)
    way, low = zip(*[(-180, -30), (-140, -30), (-112, -20), (-98, -4), (-88, 6), (-76, 2), (-66, 18), (-40, 40 + line), (0, 46 + line), (40, 40 + line), (66, 18), (76, 2), (88, 6), (98, -4), (112, -20), (140, -30), (180, -30)])
    cap = s.cap(0.0030, 0.0040 + (0.0200 if is_far() else 0.0090) * full, list(zip(way, low)))
    if fine is None:
        return cap
    if is_far():
        lumps = lambda p: cap(p) - 0.0040 * np.sin(p[:, 0] * 130) * np.sin(p[:, 1] * 130 + 1) * np.sin(p[:, 2] * 130)
        return _finish(head, lumps, (-0.19, 1.36, -0.26), (0.19, 1.94, 0.23), fine, half=False)
    n = int(round(56 / size ** 1.7))
    hat, rolls = _hat['on'], []
    places = [((i * 137.508 + 180) % 360 - 180, np.degrees(np.arcsin(1 - 2 * (i + 0.5) / n))) for i in range(n)]
    # one row lies along the forehead
    front = [(w, np.interp(w, way, low) + 4 + 2 * np.sin(2.1 * w)) for w in np.array([-61, -38, -14, 11, 36, 60]) * (1 if size < 1.2 else 1.1)]
    places = [(w, up) for w, up in places if up - np.interp(w, way, low) > (18 if abs(w) < 70 else 5)] + front
    for i, (w, up) in enumerate(places):
        near = min(1, (up - np.interp(w, way, low)) / 24)
        r = 0.0395 * size * (1 + 0.08 * np.sin(2.4 * i)) * (0.70 + 0.30 * near)
        c = s.at(w, up, 0.010 * full * near - 0.46 * r + 0.003 * np.sin(5.1 * i + 1))
        if hat and hat.beyond(c[None])[0] < 0.4 * r:
            continue
        rolls.append((c, r, _axes(c - s.c, 0.75 * np.sin(1.9 * i + 0.6) if near > 0.4 else 0.35 * np.sin(1.9 * i)), i))
    parts = [_finish(head, cap, (-0.17, 1.36, -0.25), (0.17, 1.92, 0.22), fine, half=False)]
    for c, r, axes, i in rolls:
        p = _roll(c, r, axes, 0.031 * i)
        # What lies deep in its neighbours or in the hair below is left out.
        deep = np.minimum(np.min([_inside(p.v, *o) for o in rolls if o[3] != i], axis=0), cap(p.v) + 0.001)
        p.t = p.t[(deep[p.t] > -0.0012).any(1)]
        parts.append(p.compact() if len(p.t) else nothing())
    return join(*parts).hold('head')


#: Half the length and half the width of a roll, against half its height.
ROLL = np.array([1.26, 0.98, 1.0])


def _axes(out, lean):
    """Along a roll, across it, and out of the head. It lies level when lean is 0."""
    z = out / np.linalg.norm(out)
    x = np.cross([0.0, 1.0, 0.0], z)
    x = x / np.linalg.norm(x) if np.linalg.norm(x) > 1e-6 else np.array([1.0, 0.0, 0.0])
    y = np.cross(z, x)
    return np.stack([np.cos(lean) * x + np.sin(lean) * y, np.cos(lean) * y - np.sin(lean) * x, z])


def _inside(p, c, r, axes, _):
    """How far places are from the surface of a roll, about."""
    return (np.linalg.norm((p - c) @ axes.T / ROLL, axis=1) - r) * 0.98


def _roll(c, r, axes, at, sides=9, rings=(0.0, 0.47, 0.90, 1.28)):
    """The outer half of a curl."""
    n = [np.array([[0.0, 0.0, 1.0]])]
    for k, a in enumerate(rings[1:]):
        w = 2 * np.pi * (np.arange(sides) + 0.5 * k) / sides
        n.append(np.stack([np.sin(a) * np.cos(w), np.sin(a) * np.sin(w), np.full(sides, np.cos(a))], 1))
    u = np.concatenate(n)
    j, i = np.arange(sides), (np.arange(sides) + 1) % sides
    t = [np.stack([0 * j, 1 + j, 1 + i], 1)]
    for k in range(len(rings) - 2):
        a, b = 1 + k * sides, 1 + (k + 1) * sides
        t += [np.stack([a + j, b + j, a + i], 1), np.stack([a + i, b + j, b + i], 1)]
    v = u * ROLL * r
    n = u / ROLL
    # The strands go round the long axis: across them runs the way along the roll, along them the way round.
    uv = np.stack([v[:, 0] + at, np.arctan2(u[:, 1], np.maximum(u[:, 2], 0.05)) * r], 1)
    p = Part(c + v @ axes, np.concatenate(t), n / np.linalg.norm(n, axis=1, keepdims=True) @ axes, uv, 'hair', 1)
    p.open[:] = 0.42 + 0.58 * np.clip(1.15 * u[:, 2], 0, 1)
    return p


def beard(head, fine=360, long=0.0, full=1.0, kind='full', lip='brush'):
    """A beard of one piece with carved strands. kind: 'full' from ear to ear, 'chin' for the chin alone. long: metres that hang
    below the chin. lip: the moustache that goes with it, or None."""
    W, m, chin = head.W, head.mouth_at, head.chin - head.r['chin_drop']
    x, y = zip(*{'full': [(0, m + 0.012), (0.018, m + 0.011), (0.032, m + 0.004), (0.056, m + 0.012), (0.082, m + 0.036), (0.100, EYES - 0.020), (0.114, EYES + 0.022), (0.140, EYES + 0.024)],
                 'chin': [(0, m - 0.012), (0.024, m - 0.010), (0.036, m - 0.020), (0.050, m - 0.060), (0.140, m - 0.090)]}[kind])
    x = np.array(x) * W
    front = head.face(0.0, chin + 0.014, head.base)[2]
    behind = 0.004 if kind == 'full' else front - 0.062
    edge = 0.0070 if is_far() else 0.0018           # large triangles would let the cheek through where it is thin
    body_ = ellipsoid((0, chin + 0.010 - 0.45 * long, front - 0.022), ((0.056 if kind == 'full' else 0.034) * W * (0.6 + 0.4 * full), 0.030 + 0.62 * long, 0.034 * full))

    def f(p):
        a = np.abs(p[:, 0])
        inside = np.interp(a, x, y) - p[:, 1]
        hole = np.sqrt((p[:, 0] / 0.0250) ** 2 + ((p[:, 1] - m + 0.0035) / 0.0100) ** 2)
        inside = np.minimum(inside, (hole - 1) * 0.010 + 10 * np.maximum(0.03 - p[:, 2], 0))
        fan = np.arctan2(p[:, 0], m + 0.10 - p[:, 1])
        tufts = np.abs(np.sin(fan * 15 + 0.6 * np.sin(fan * 9 + 60 * p[:, 1])))
        back = p[:, 2] - behind - (0.55 * np.maximum(m + 0.012 - p[:, 1], 0) if kind == 'full' else 0.6 * np.maximum(chin + 0.02 - p[:, 1], 0))
        inside = np.minimum(inside, back - 0.007 * tufts * ramp(a, 0.05 * W, 0.08 * W))         # it ends before the ear, along the jaw, thin and in tufts
        t = edge + (0.0123 - edge) * full * ramp(inside, 0, 0.024) * ramp(back, -0.012, 0.050) * (1 - 0.45 * ramp(a, 0.075 * W, 0.110 * W))
        d = head.base(p) - t
        d = smin(d, np.maximum(body_(p), -inside), 0.026)
        d = d - 0.0022 * (tufts - 0.6) * ramp(inside, 0.004, 0.018)
        return -smin(-d, inside, 0.0030)
    if kind == 'full':
        under = lambda p: np.maximum(f(p), chin - 0.016 - long * 1.2 - p[:, 1])
    else:
        under = f
    parts = [_finish(head, under, (-0.02, chin - 0.05 - long * 1.2, -0.02), (0.15, EYES + 0.04, 0.19), fine, small=0.0055, large=0.026, step=0.0042, grain=lambda p: np.stack([0.09 * np.arctan2(p[:, 0], m + 0.10 - p[:, 1]), p[:, 1]], 1))]
    if lip:
        parts.append(moustache(head, 130, kind=lip))
    return join(*parts)


def _braid(at, way, bend, long, thick, slot=1, turns=2.6):
    """Three strands, one over the other, from `at` in the direction `way`; `bend` is added to that on the way down."""
    n = 6 if is_far() else round(5 * turns) + 2
    t = np.linspace(0, 1, n)
    way = np.asarray(way, float) / np.linalg.norm(way)
    line = np.asarray(at, float) + long * (t[:, None] * way + (t ** 1.7)[:, None] * np.asarray(bend, float))
    if is_far():
        return rod(line, [thick * 1.3, thick * 1.55, thick * 0.8], 5, mat='hair', slot=slot), line
    go = np.gradient(line, axis=0)
    go /= np.linalg.norm(go, axis=1, keepdims=True)
    side = np.cross(go, [0, 0, 1.0])
    side /= np.linalg.norm(side, axis=1, keepdims=True)
    out = np.cross(side, go)
    size = thick * np.interp(t, [0, 0.12, 0.6, 1], [0.70, 1.0, 0.92, 0.62])
    parts = []
    for k in range(3):
        a = 2 * np.pi * (turns * t + k / 3)
        p = line + (np.sin(a) * size * 0.95)[:, None] * side + (np.sin(2 * a) * size * 0.45)[:, None] * out
        q = rod(p, size * 0.80, 5, mat='hair', slot=slot)
        q.uv = np.stack([np.tile(np.arange(5) * 0.010, n) + 0.05 * k, np.repeat(t * long, 5)], 1)
        parts.append(q)
    return join(*parts), line


def _fringe(s, ways):
    """Tufts over the forehead that lie side by side, so close that only shallow furrows are left between them."""
    return union(0.0095, *[s.lock([(w, up, off) for (w, up), off in zip(q, (0.002, 0.0065, 0.0060, 0.0030))], [0.010, 0.0150, 0.0142, 0.0042], 3) for q in ways])


def plaits(head, fine=620, long=0.150, thick=0.0165, out=1.0, bend=(0.25, -0.75, 0.05), full=1.0, up=-6, fringe=0.0):
    """Parted in the middle and plaited behind the ears. out: how far the plaits stand off, 0 for plaits that hang; they go
    with the head, so they must not be longer than the neck. fringe: millimetres of hair over the forehead."""
    s = Scalp(head)
    half = [[(2, 47, 6, 1.5), (16, 46, 15, 8), (42, 38, 20, 11), (68, 24, 20, 11), (90, 10, 17, 9), (108, up + 3, 12, 9)],
            [(2, 62, 6, 2), (26, 60, 19, 10), (62, 46, 22, 11), (90, 27, 20, 10), (108, up + 5, 13, 9)],
            [(4, 80, 7, 3), (66, 71, 20, 10), (98, 49, 21, 10), (112, 25, 18, 10), (113, up + 4, 13, 9)],
            [(176, 76, 7, 3), (140, 60, 20, 9), (126, 35, 19, 9), (117, up + 6, 14, 9)],
            [(177, 48, 7, 2.5), (150, 40, 19, 9), (131, 18, 18, 9), (117, up + 1, 13, 9)],
            [(177, 20, 7, 2.5), (152, 14, 18, 9), (132, 0, 17, 9), (117, up - 2, 13, 9)],
            [(177, -8, 7, 2.5), (154, -12, 16, 8), (134, -13, 15, 9), (116, up - 5, 12, 9)],
            [(176, -33, 6, 1.5), (156, -30, 13, 6), (134, -23, 13, 8), (115, up - 8, 11, 8)]]
    locks = [s.comb([(m * a, b, c, h * (1 + (full - 1) * min(1, h / 8))) for a, b, c, h in q]) for q in half for m in (1, -1)]
    if fringe:
        locks.append(_fringe(s, [[(w, 62), (w * 1.04, 48), (w * 1.08, 34), (w * 1.12 + 3, 34 - fringe)] for w in (-34, -17, 1, 18, 35)]))
    line = [(-180, -37), (-160, -39), (-128, -34), (-110, -24), (-101, -14), (-94, -3), (-88, 1), (-82, -4), (-77, -8), (-73, 1), (-67, 14), (-58, 27), (-42, 37), (-20, 41), (0, 43),
            (20, 41), (42, 37), (58, 27), (67, 14), (73, 1), (77, -8), (82, -4), (88, 1), (94, -3), (101, -14), (110, -24), (128, -34), (160, -39), (180, -37)]
    cap = s.cap(0.0024, 0.0055, line)
    under = union(0.0045, *locks)
    f = lambda p: smin(under(p), cap(p), 0.006)
    root = s.at(114, up, 0.010)
    way = np.array([0.55 + 0.45 * out, 0.20 * out - 0.55 * (1 - out), -0.18])
    f.holds = dict(plaits=[])
    braids = []
    for m in (1, -1):
        k = np.array([m, 1.0, 1.0])
        q, l = _braid(root * k, way * k, np.array(bend) * k * (0.4 + 0.6 * out) if out else np.array(bend) * k * 0.4, long, thick)
        braids.append(q)
        g = l[-1] - l[-2]
        g /= np.linalg.norm(g)
        end = l[-1] + g * thick * 0.4
        f.holds['plaits'].append((end, g))
        braids.append(rod([end, end + g * thick * 0.9, end + g * thick * 2.2, end + g * thick * 3.0], [thick * 0.62, thick * 1.05, thick * 0.80, thick * 0.12], 5, mat='hair', slot=1))
    if fine is None:
        return f
    p = _finish(head, f, (-0.17, 1.36, -0.25), (0.17, 1.94, 0.22), fine, half=False, grain=s)
    return join(p, *[q.hold('head') for q in braids])


def tail(head, fine=620, up=34, long=0.215, thick=0.030, full=1.0, fringe=22, swing=0.0):
    """Combed back and up into one tail that falls behind. up: how high it sits, degrees. fringe: how far hair hangs over the
    forehead, degrees; 0 for none. swing: metres its end hangs to the left."""
    s = Scalp(head)
    half = [[(10, 48, 7, 1.5), (30, 47, 17, 7), (58, 38, 20, 9), (90, 30, 20, 9), (130, 32, 18, 8), (166, up, 13, 7)],
            [(8, 64, 8, 2), (50, 64, 21, 8), (96, 52, 21, 8), (140, 45, 19, 8), (168, up + 3, 13, 7)],
            [(20, 82, 10, 3), (130, 74, 21, 8), (164, 56, 19, 8), (174, up + 5, 13, 7)],
            [(73, 13, 6, 1.2), (81, 14, 11, 5), (99, 13, 15, 7), (126, 19, 17, 8), (156, 28, 15, 7), (172, up - 2, 12, 6)],
            [(101, -20, 6, 1.5), (110, -8, 13, 7), (128, 6, 16, 9), (152, 20, 15, 9), (172, up - 5, 12, 8)],
            [(124, -35, 6, 1.5), (132, -20, 14, 7), (147, 0, 16, 10), (164, 20, 14, 10), (177, up - 6, 11, 8)],
            [(154, -40, 6, 1.5), (160, -22, 13, 7), (169, 0, 15, 11), (177, 22, 12, 10), (180, up - 6, 11, 8)]]
    locks = [s.comb([(m * a, b, c, h * (1 + (full - 1) * min(1, h / 8))) for a, b, c, h in q]) for q in half for m in (1, -1)]
    if fringe:
        locks.append(_fringe(s, [[(w, 66), (w * 1.04, 52), (w * 1.08, 38), (w * 1.12 + 2, 44 - fringe)] for w in (-40, -21, -2, 17, 37)]))
    line = [(-180, -37), (-160, -39), (-128, -36), (-110, -28), (-101, -16), (-94, -4), (-88, 0), (-82, -5), (-77, -9), (-73, 0), (-67, 14), (-58, 28), (-42, 39), (-20, 44), (0, 46),
            (20, 44), (42, 39), (58, 28), (67, 14), (73, 0), (77, -9), (82, -5), (88, 0), (94, -4), (101, -16), (110, -28), (128, -36), (160, -39), (180, -37)]
    cap = s.cap(0.0024, 0.0050, line)
    root = s.at(180, up, 0.0)
    k = long / 0.2
    stops = np.array([root, root + [0, 0.012, -0.034], root + [swing * 0.2, 0.004, -0.066], root + [swing * 0.6, -0.070 * k, -0.082], root + [swing, -0.140 * k, -0.072], root + [swing * 1.25, -0.205 * k, -0.082]])
    fall = curve(stops, 5)
    r = np.interp(np.linspace(0, 1, len(fall)), [0, 0.13, 0.30, 0.55, 0.80, 1], np.array([0.62, 0.52, 0.86, 1.0, 0.80, 0.12]) * thick)
    s.lines.append((fall, r))
    grooves = [groove(fall + np.array([d, 0, -0.9]) * r[:, None] * 0.95, 0.0032, 0.0050) for d in (-0.5, 0.0, 0.5)]
    hang = path(fall, r)
    under = union(0.0045, *locks)

    def f(p):
        d = hang(p)
        for g in grooves:
            d = d + g(p)
        return smin(smin(under(p), cap(p), 0.006), d, 0.004)
    f.holds = dict(tail=(root + [0, 0.010, -0.026], thick * 0.60))
    return f if fine is None else _finish(head, f, (-0.17, 1.30, -0.36), (0.17, 1.94, 0.22), fine, half=False, grain=s)


def crop(head, fine=420, line=0.0, thick=0.0075, knots=0.0, burns=0.0):
    """Cut close all over. line: how far the hairline has gone back, degrees, most of it beside the forehead. knots: how high
    the small knots of tight curls stand, metres. burns: how far it goes down before the ears, degrees."""
    s = Scalp(head)
    b = burns
    half = [(0, 46), (18, 45), (36, 41), (52, 31), (64, 16), (71, 2 - b), (76, -4 - b), (81, -4 - b), (86, 0), (92, 0), (98, -9), (106, -21), (120, -31), (144, -37), (180, -37)]
    back = lambda a: line * (0.45 + 0.75 * np.exp(-0.5 * ((a - 34) / 17) ** 2)) * (1 if a < 60 else max(0, 1 - (a - 60) / 14))
    cap = s.cap(0.0016, thick, [(-a, u + back(a)) for a, u in half[:0:-1]] + [(a, u + back(a)) for a, u in half], grow=0.026, rough=0.7)
    if fine is None:
        return cap
    q = 330.0
    bumps = lambda p: np.sin(p[:, 0] * q + 0.6 * np.sin(p[:, 1] * 90)) * np.sin(p[:, 1] * q + 1.0) * np.sin(p[:, 2] * q + 0.7 * np.sin(p[:, 0] * 70))
    f = cap if is_far() or not knots else (lambda p: cap(p) - knots * bumps(p))
    return _finish(head, f, (-0.17, 1.36, -0.25), (0.17, 1.92, 0.22), fine, half=False, small=0.0060)


def cloud(head, fine=720, size=1.0, line=0.0, long=1.0, knobs=1.0):
    """Tight curls that have been left to grow: one round cloud of soft knobs that stands off all round. size: how far.
    long: how much of it falls behind and beside the neck."""
    s = Scalp(head)
    low = 1 - long
    half = [(0, 43 + line), (20, 41 + line), (40, 34 + line), (56, 20), (67, 5), (76, -7), (84, -11 + 8 * low), (96, -20 + 12 * low), (112, -30 + 12 * low), (140, -38 + 10 * low), (180, -40 + 10 * low)]
    cap = s.cap(0.0035 + 0.0055 * size, 0.0720 * size, [(-a, u) for a, u in half[:0:-1]] + half, soft=0.014, grow=0.060, rough=0.4)
    if fine is None:
        return cap
    # Knobs sit where a sunflower has its seeds, seen from the middle of the skull, and meet in valleys.
    many = round(84 * (0.45 + 0.55 * size))
    k = np.arange(many) + 0.5
    up, turn = 1 - 2 * k / many, np.pi * (1 + 5 ** 0.5) * k
    seeds = cKDTree(np.stack([np.sqrt(1 - up * up) * np.cos(turn), up, np.sqrt(1 - up * up) * np.sin(turn)], 1))
    wide = 2 * np.sqrt(np.pi / many) * 0.72
    mid = np.array([0, EYES + 0.045, -0.015])

    def f(p):
        q = p - mid
        d, _ = seeds.query(q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9))
        return cap(p) + 0.0190 * knobs * (0.35 + 0.65 * size) * (np.minimum((d / wide) ** 2, 1.3) - 0.45)
    wool = lambda p: np.stack([np.arctan2(p[:, 0], p[:, 2]) * 0.14, p[:, 1]], 1)
    return _finish(head, f, (-0.26, 1.31, -0.31), (0.26, 2.00, 0.25), fine, half=False, small=0.0085, large=0.030, step=0.0065, grain=wool)


STYLES = {'bun': bun, 'wreath': wreath, 'short': short, 'mop': mop, 'bob': bob, 'curls': curls, 'plaits': plaits, 'tail': tail, 'crop': crop, 'cloud': cloud}
COVERS = {'bun', 'short', 'mop', 'bob', 'curls', 'plaits', 'tail', 'crop', 'cloud'}            # styles that hide the skin of the skull
BEARDS = {'full', 'chin'}                                   # everything else is a moustache
OVER_EARS = {'bob'}


@by_word
def maker(style):
    return STYLES[style]


def volume_of(head, style, **more):
    """Only the volume of a style, to leave out the skin under it and to place things in it."""
    return maker(style)(head, None, **more)
