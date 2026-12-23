"""Hair, beards and moustaches: thick locks that follow the skull, melted together like modelling clay.
Every style is built for the head it sits on, so it fits every head. A lock is thin where it leaves the skin and
grows full later; that, an uneven line and a few loose ends are what keeps hair from looking like a cap."""
import numpy as np

from cloth import Dress, Part, is_far, join, nothing, sew
from head import EYES
from items import rod
from volume import along, capsule, curve, ellipsoid, gradient, groove, path, ramp, settle, smin, union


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

    def grain(self, p):
        """Cloth coordinates of hair: across and along the nearest lock."""
        best, uv = np.full(len(p), 1e9), np.zeros((len(p), 2))
        for k, (line, r) in enumerate(self.lines):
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
        return uv


def _mirror(f):
    return lambda p: f(np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1))


def _finish(head, f, lo, hi, fine, small=0.0065, large=0.035, wish=None, sink=0.0035, step=0.0055, half=True, joint='head', spread=0.012, slot=1, grain=None):
    uv = grain or (lambda q: np.stack([q[:, 2], q[:, 1]], 1))
    if is_far():
        fine_hair = f
        f = lambda p: fine_hair(p) - 0.003          # or the thin edge sinks into the coarse skull
    p = sew(f, lo, hi, step, fine / 2 if half else fine, cuts=[(lambda q: -sink - head.volume(q), None)], half=half,
            region=lambda c: np.zeros(len(c), int), dress=(Dress(uv, 'hair', slot),),
            around=lambda q: np.minimum(f(q), head.volume(q)), small=small, large=large, wish=wish, spread=spread, pieces=4)
    return p.hold(joint)


def strand(points, thick, thin=0.0009, sides=3, rings=7, slot=1):
    """A loose end: thickest near its root, thin at the tip."""
    if is_far():
        return nothing()
    line = curve(points, 8)
    line = line[np.round(np.linspace(0, len(line) - 1, rings)).astype(int)]
    p = rod(line, [thick * 0.8, thick, thick * 0.85, thick * 0.5, thin], sides, mat='hair', slot=slot, caps=False)
    s = np.repeat(np.arange(len(p.v) // sides), sides) * 0.012
    p.uv = np.stack([np.tile(np.arange(sides), len(p.v) // sides) * 0.006, s], 1)
    return p.hold('head')


BOX = ((-0.02, 1.36, -0.25), (0.24, 1.92, 0.22))


def bun(head, fine=900, size=1.0, up=62, parting=26, loose=1.0):
    """Swept over from a parting and up from all sides into a bun coiled like a cinnamon roll, with a few ends that got away."""
    s = Scalp(head)
    k = parting
    locks = [s.comb(q) for q in (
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
    f.bun = (c + way * r * 0.18, r, way)
    if fine is None:
        return f
    round_ = (lambda v, n: np.where(np.linalg.norm(v - f.bun[0], axis=1) < 1.15 * r, 0.6, 1.0)) if is_far() else None
    p = _finish(head, f, (-0.17, 1.36, -0.25), (0.17, 1.94, 0.22), fine, half=False, grain=s.grain, wish=round_)
    if not loose:
        return p
    q = s.at
    ends = [
        # the curl before the right ear
        ([q(-56, 36, .003), q(-67, 24, .011), q(-74, 7, .012), q(-73, -11, .008), q(-66, -27, .007), q(-68, -40, .012), q(-76, -45, .020)], 0.0062, 4, 9),
        # a shorter one on the left
        ([q(60, 33, .003), q(70, 19, .012), q(75, 4, .012), q(72, -9, .011), q(66, -17, .015)], 0.0050, 4, 7),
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
    # they lie against the head and only their ends turn outwards, low, behind the ears: anything higher reads as horns
    wings = union(0.0065, *[s.lock([(m * w, u + d, o) for w, u, o in l], r, 4) for m, l, r in (
        (1, [(74, 16, -0.005), (88, 16, 0.006), (104, 14, 0.013), (121, 9, 0.022 * k)], [0.009, 0.0185, 0.0195, 0.0070]),
        (1, [(77, 4, -0.004), (93, 5, 0.007), (108, 2, 0.015), (123, -5, 0.027 * k)], [0.009, 0.0185, 0.0190, 0.0060]),
        (1, [(93, -6, 0.000), (107, -9, 0.009), (120, -15, 0.017), (131, -23, 0.027 * k)], [0.009, 0.0180, 0.0165, 0.0055]),
        (-1, [(73, 17, -0.005), (87, 18, 0.006), (103, 17, 0.013), (118, 14, 0.024 * k)], [0.009, 0.0185, 0.0190, 0.0065]),
        (-1, [(77, 5, -0.004), (92, 5, 0.007), (108, 3, 0.014), (125, 0, 0.022 * k)], [0.009, 0.0185, 0.0190, 0.0065]),
        (-1, [(92, -5, 0.000), (106, -8, 0.009), (118, -14, 0.018), (128, -20, 0.030 * k)], [0.009, 0.0180, 0.0170, 0.0055]),
        (1, [(76, 8, 0.0), (77, -6, 0.002), (78, -17, 0.000)], [0.011, 0.009, 0.004]),
        (-1, [(76, 8, 0.0), (77, -6, 0.002), (78, -17, 0.000)], [0.011, 0.009, 0.004]))])
    h = high - 24
    band = [s.comb([(w, u + h, b, t) for w, u, b, t in l], 2) for l in (
        [(98, 14, 12, 7), (124, 16, 14, 8), (152, 17, 14, 8), (180, 15, 15, 8), (208, 17, 14, 8), (236, 16, 14, 8), (262, 14, 12, 7)],
        [(100, 0, 13, 8), (126, 0, 15, 10), (154, 1, 15, 10), (182, 0, 15, 10), (208, 1, 15, 10), (234, 0, 15, 10), (260, 0, 13, 8)],
        [(110, -15, 11, 7), (132, -17, 14, 9), (156, -18, 14, 9), (180, -18, 14, 9), (204, -18, 14, 9), (228, -17, 14, 9), (250, -15, 11, 7)])]
    # nothing here has seen a comb: from the middle everything falls down and outwards, no two tufts alike
    tufts = [s.lock([(w, u + h, o) for w, u, o in l], [r * 0.7, r, r * 0.92, r * 0.30], 3) for l, r in (
        ([(181, 21, -0.002), (179, 9, 0.009), (174, -4, 0.014), (166, -17, 0.022 * k)], 0.0175),
        ([(159, 21, -0.002), (152, 10, 0.010), (143, -2, 0.017), (134, -13, 0.028 * k)], 0.0180),
        ([(202, 22, -0.002), (210, 11, 0.010), (220, 0, 0.018), (229, -10, 0.031 * k)], 0.0175),
        ([(134, 20, -0.001), (126, 11, 0.012), (118, 3, 0.020), (111, -3, 0.031 * k)], 0.0165),
        ([(227, 20, -0.001), (235, 11, 0.012), (243, 2, 0.020), (250, -6, 0.030 * k)], 0.0165),
        ([(189, -9, 0.003), (194, -21, 0.008), (202, -32, 0.018 * k)], 0.0150),
        ([(171, -12, 0.003), (165, -24, 0.008), (157, -36, 0.015 * k)], 0.0155),
        ([(145, -11, 0.003), (138, -22, 0.008), (128, -30, 0.019 * k)], 0.0145),
        ([(215, -11, 0.003), (222, -23, 0.008), (232, -33, 0.017 * k)], 0.0150))]
    back = union(0.0070, *band, *tufts)

    def f(p):
        return smin(wings(p), back(p), 0.0065)
    if fine is None:
        return f
    return _finish(head, f, (-0.24, 1.36, -0.25), (0.24, 1.92, 0.22), fine, half=False, grain=s.grain)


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


STYLES = {'bun': bun, 'wreath': wreath}
COVERS = {'bun'}            # styles that hide the skin of the skull


def volume_of(head, style, **more):
    """Only the volume of a style, to leave out the skin under it and to place things in it."""
    return STYLES[style](head, None, **more)
