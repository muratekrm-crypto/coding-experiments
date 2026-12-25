"""Paints the fur: some ten thousand strokes of a brush, each laid on the body where it grows and the way it grows, those
nearer to the nose over those behind them. The sheet only collects them, so no cut in it can be seen.

Four grey pictures come out, as for every pattern of the game (art/textures/layers.py): how much of the second ink there
is, the tone of both, and how the surface leans along u and along v."""
import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter
from scipy.spatial import cKDTree

import figure
from figure import EYE, looking
from joints import INDEX, LARGE, REST, TAIL, on_head
from rot import unit
from volume import along, ramp, smooth

N = 512
NOSE = np.array(on_head(0, 0.300, 0.254))
STEEPEST = 0.8                  # as in art/textures/layers.py


# --- the sheet ----------------------------------------------------------------------------------------------------------------

class Sheet:
    """Every texel of the sheet with its place on the body."""

    def __init__(self, v, n, t, uv, label):
        own = np.full((N, N), -1)
        share, best = np.zeros((N, N, 3)), np.full((N, N), -9.0)
        for i, tri in enumerate(uv[t] * N - 0.5):
            lo, hi = np.floor(tri.min(0)).astype(int), np.ceil(tri.max(0)).astype(int)
            x, y = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1))
            a, b, c = tri
            d = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
            if abs(d) < 1e-9:
                continue
            u = ((x - a[0]) * (c[1] - a[1]) - (y - a[1]) * (c[0] - a[0])) / d
            w = ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / d
            s = np.stack([1 - u - w, u, w], -1)
            # a thin corner may lie between the middles of all texels: so up to a texel beside a triangle still counts
            sides = np.array([np.linalg.norm(c - b), np.linalg.norm(a - c), np.linalg.norm(b - a)]) / abs(d)
            y, x = np.clip(y, 0, N - 1), np.clip(x, 0, N - 1)
            by = (s / sides).min(-1)
            ok = (by > -1.0) & (by > best[y, x])
            own[y[ok], x[ok]], share[y[ok], x[ok]], best[y[ok], x[ok]] = i, s[ok], np.minimum(by[ok], 0)
        # a rim around each piece shows what is on its border, for the smaller pictures one sees from afar
        self.near = distance_transform_edt(own < 0, return_distances=False, return_indices=True)
        self.inside = own >= 0
        self.y, self.x = np.nonzero(self.inside)
        self.of = own[self.inside]
        s = share[self.inside]
        corners = t[self.of]
        self.p = np.einsum('nk,nkj->nj', s, v[corners])
        self.n = unit(np.einsum('nk,nkj->nj', s, n[corners]))
        self.label = label[self.of]
        self.mix = lambda a: np.einsum('nk,nk...->n...', s, a[corners])

    def spread(self, values):
        """From a list of values to the sheet."""
        a = np.zeros((N, N))
        a[self.y, self.x] = values
        return a[self.near[0], self.near[1]]


# --- how it grows -------------------------------------------------------------------------------------------------------------

def growth(p, w):
    """The way the hair lies, for points with their weights."""
    out = np.zeros_like(p)
    head = p - (NOSE + [0, 0.004, -0.030])
    head = unit(head * [1.15, 1.0, 1.0]) + np.array([0, -0.20, -0.45])
    trunk = np.stack([p[:, 0] * 2.0, np.full(len(p), -0.30), np.full(len(p), -1.0)], -1)
    # down the chest, and together in its middle
    bib = np.stack([-p[:, 0] * 6, np.full(len(p), -1.0), np.full(len(p), -0.1)], -1)
    chest = ramp(p[:, 2], 0.050, 0.100)[:, None]
    trunk = trunk * (1 - chest) + bib * chest
    for name, i in INDEX.items():
        kind = name.split('_')[0]
        if kind in ('head', 'jaw', 'eye', 'lid', 'under'):
            way = head
        elif kind == 'ear':
            m = 1 if name[-1] == 'l' else -1
            turn = figure.ear_turn(m)
            q = (p - REST[i]) @ turn
            way = (turn @ np.stack([q[:, 0] * 14, np.ones(len(p)) * 0.9, np.zeros(len(p))], 0)).T
        elif kind in ('hips', 'spine', 'chest', 'neck'):
            way = trunk
        elif kind == 'tail':
            way = np.tile([0, -0.25, -1.0], (len(p), 1))
        elif kind == 'blade':
            way = trunk + [0, -0.8, 0]
        elif kind == 'thigh':
            way = np.tile([0, -0.8, -0.75], (len(p), 1))
        elif kind in ('toes', 'tips'):
            way = np.tile([0, -0.4, 1.0], (len(p), 1))
        else:
            way = np.tile([0, -1.0, -0.15], (len(p), 1))
        out += w[:, i:i + 1] * way
    return out


def spots(p, at, sizes):
    q = (p - np.asarray(at)) / sizes
    return np.sqrt(np.sum(q * q, 1)) - 1


def white(p):
    """Above 0 where the fur is white. The muzzle, the bib, and four socks that do not match."""
    H = lambda *a: np.array(on_head(*a))
    # the muzzle, more of it on its left, and a crooked flame up the bridge of the nose
    d = np.minimum(spots(p, H(0.003, 0.278, 0.240), np.array([0.034, 0.0215, 0.040]) * LARGE), spots(p, H(-0.010, 0.279, 0.240), np.array([0.024, 0.0165, 0.034]) * LARGE))
    line = np.stack([H(0.001, 0.300, 0.250), H(0.004, 0.318, 0.240), H(0.0065, 0.336, 0.222)])
    far, t = along(line, p)
    d = np.minimum(d, (far - 0.0075 * (1 - 0.85 * t)) / 0.012 * (p[:, 1] > H(0, 0.29, 0)[1]) + 1.0 * (p[:, 1] <= H(0, 0.29, 0)[1]))
    # throat and bib
    line = np.array([H(0, 0.262, 0.215), H(0, 0.250, 0.190), [0.002, 0.246, 0.150], [0.004, 0.200, 0.146], [0.007, 0.150, 0.125], [0.004, 0.128, 0.090]])
    far, t = along(line, p)
    wide = np.interp(t, [0, 0.2, 0.42, 0.65, 0.85, 1], [0.024, 0.026, 0.040, 0.046, 0.030, 0.012])
    d = np.minimum(d, (far - wide) / 0.030)
    for s, high in (('fore_l', 0.046), ('fore_r', 0.088), ('hind_l', 0.060), ('hind_r', 0.024)):
        m = 1 if s[-1] == 'l' else -1
        on = (p[:, 0] * m > 0) & ((p[:, 2] > 0.02) if s.startswith('fore') else (p[:, 2] < -0.04))
        d = np.where(on, np.minimum(d, (p[:, 1] - high) / 0.03), d)
    return -d


# --- the brush ----------------------------------------------------------------------------------------------------------------

class Brush:
    def __init__(self, sheet, w, seed=11):
        self.s, self.w = sheet, w
        self.rng = np.random.default_rng(seed)
        self.tree = cKDTree(sheet.p)
        count = len(sheet.p)
        self.mask, self.tone, self.high = np.zeros(count), np.full(count, 0.86), np.zeros(count)
        self.mask[:] = (white(sheet.p) > 0) * 0.94

    def places(self, gap):
        """Points of the skin, `gap(p)` metres apart."""
        order = self.rng.permutation(len(self.s.p))
        p = self.s.p[order]
        want = gap(p)
        # each point is kept if no kept one is nearer: tried from the largest gap to the smallest
        kept = np.zeros(len(p), bool)
        out = np.zeros(len(p), bool)
        near = self.tree
        back = np.empty(len(p), int)
        back[order] = np.arange(len(p))
        for i in range(len(p)):
            if out[i]:
                continue
            kept[i] = True
            j = back[near.query_ball_point(p[i], want[i])]
            out[j[j > i]] = True
        return order[kept]

    def stroke(self, root, way, normal, long, wide, white_, tone, lift=1.0, cover=0.92, curl=0.0):
        """One stroke: narrow where it begins, widest after a third, and it ends in a point."""
        s = self.s
        mid = root + way * long * 0.5
        idx = np.array(self.tree.query_ball_point(mid, long * 0.5 + wide), int)
        if not len(idx):
            return
        q = s.p[idx] - root
        side = np.cross(normal, way)
        a = q @ way / long
        b = (q @ side + curl * (a * long) ** 2 / long) / wide
        c = q @ normal
        ok = (a > -0.05) & (a < 1) & (np.abs(c) < 0.35 * long) & (s.n[idx] @ normal > 0.25)
        idx, a, b = idx[ok], np.clip(a[ok], 0, 1), b[ok]
        if not len(idx):
            return
        end = np.clip((a - 0.35) / 0.65, 0, 1)
        half = np.where(a < 0.35, 0.55 + 0.45 * (a / 0.35), np.sqrt(1 - end ** 1.7))
        soft = s.scale_mm / 1000 / wide * 0.8
        inside = np.clip((half - np.abs(b)) / soft + 0.5, 0, 1) * smooth(a / 0.18) * cover
        ridge = 1 - (b / np.maximum(half, 0.05)) ** 2
        t = tone * (1 + 0.16 * (a - 0.45) - 0.10 * np.abs(b))
        self.mask[idx] += (white_ - self.mask[idx]) * inside
        self.tone[idx] += (t - self.tone[idx]) * inside
        self.high[idx] += (lift * (0.35 + 0.65 * a) * (0.4 + 0.6 * np.clip(ridge, 0, 1)) * wide - self.high[idx]) * inside

    def lay(self, i, long, wide, shades, lift=1.0, wild=0.16, dress=None):
        """Strokes with their roots at the texels i, painted from far to near."""
        s, rng = self.s, self.rng
        p, n, w = s.p[i], s.n[i], self.w[i]
        way = growth(p, w)
        far = np.linalg.norm(p - NOSE, axis=1)
        for j in np.argsort(-far, kind='stable'):
            d = way[j] - n[j] * (way[j] @ n[j])
            size = np.linalg.norm(d)
            if size < 0.05:
                continue
            d = d / size
            a = rng.normal(0, wild)
            d = d * np.cos(a) + np.cross(n[j], d) * np.sin(a)
            long_, wide_ = long[j] * rng.uniform(0.75, 1.25), wide[j] * rng.uniform(0.75, 1.25)
            # the root decides the colour, so borders are ragged as in real fur
            is_white = white(p[j:j + 1] - d * long_ * 0.10)[0] + rng.normal(0, 0.05) > 0
            white_, tone = shades(is_white, rng)
            self.stroke(p[j] - d * long_ * 0.30, d, n[j], long_, wide_, white_, tone, lift, curl=rng.normal(0, 0.25))


def of_black(rng):
    """Black fur is many colours: mostly that of ink, some of it brown in the light, some of it nearly blue."""
    x = rng.random()
    if x < 0.12:
        return rng.uniform(0.014, 0.028), rng.uniform(0.92, 1.02)
    if x < 0.38:
        return 0.0, rng.uniform(0.60, 0.74)
    return rng.uniform(0.0, 0.007), rng.uniform(0.74, 0.97)


def of_white(rng):
    x = rng.random()
    return rng.uniform(0.95, 1.0), rng.uniform(0.80, 0.88) if x < 0.3 else rng.uniform(0.92, 1.0)


def shades(is_white, rng):
    return of_white(rng) if is_white else of_black(rng)


def paint(sheet, w, mouth, scale):
    """The four pictures. `mouth`: the points along its line. `scale`: texels per metre."""
    sheet.scale_mm = 1000 / scale
    b = Brush(sheet, w)
    near = lambda p: ramp(p @ [0, 0.55, 1.0], 0.270, 0.345)
    size = lambda p: 1 - 0.50 * near(p) - 0.12 * (1 - ramp(p[:, 1], 0.02, 0.09))
    i = b.places(lambda p: 0.0088 * size(p))
    b.lay(i, 0.036 * size(sheet.p[i]), 0.0052 * size(sheet.p[i]), shades)
    i = b.places(lambda p: 0.0125 * size(p))
    b.lay(i, 0.028 * size(sheet.p[i]), 0.0040 * size(sheet.p[i]), shades, 1.3, 0.24)
    ears(b, sheet)
    face(b, sheet, mouth)
    paws(b, sheet)
    mask, tone, high = (sheet.spread(a) for a in (b.mask, b.tone, b.high))
    texel = 1 / scale
    lean = []
    for axis in (1, 0):
        d = np.gradient(gaussian_filter(high, 0.6), texel, axis=axis)
        lean.append(np.clip(0.5 + d / (2 * STEEPEST), 0, 1))
    return [np.clip(mask, 0, 1), np.clip(tone / 2, 0, 1), lean[0], lean[1]]


def line(b, sheet, points, wide, mask=None, tone=None, soft=0.0008, reach=None):
    """A line drawn with a fine brush."""
    d, t = along(np.asarray(points), sheet.p)
    w = wide * (np.sin(np.pi * np.clip(t, 0.02, 0.98)) ** 0.4 if np.ndim(wide) == 0 else 1)
    on = np.clip((w - d) / soft + 0.5, 0, 1)
    if reach is not None:
        on = on * reach
    if mask is not None:
        b.mask += (mask - b.mask) * on
    if tone is not None:
        b.tone += (tone - b.tone) * on


def face(b, sheet, mouth):
    H = lambda *a: np.array(on_head(*a))
    head = sheet.p[:, 2] > 0.16
    # around the eyes a dark line, and beside the inner corner it runs down a little
    for s in 'lr':
        d = figure.slit(s)(sheet.p)
        on = ramp(d, -0.0034, -0.0012) * head
        b.mask *= 1 - on
        b.tone += (0.70 - b.tone) * on
    line(b, sheet, mouth, 0.00125, 0.0, 0.72)
    line(b, sheet, [H(0, 0.2965, 0.2530), H(-0.0004, 0.290, 0.2535), H(-0.0006, 0.2815, 0.2505)], 0.0010, 0.12, 0.8)
    # where the whiskers grow
    for m in (1, -1):
        for x, y in ((0.013, 0.2900), (0.020, 0.2885), (0.0155, 0.2850), (0.0230, 0.2830), (0.0185, 0.2800)):
            c = H(x * m, y, 0.0)
            d = np.hypot(sheet.p[:, 0] - c[0], sheet.p[:, 1] - c[1])
            on = np.clip((0.0011 - d) / 0.0009 + 0.5, 0, 1) * (sheet.p[:, 2] > H(0, 0, 0.225)[2]) * 0.62
            b.mask += (0.18 - b.mask) * on


def ears(b, sheet):
    """Inside they are nearly bare: rosy in the middle and darker towards the hem. Long pale hair grows from the inner edge and lies over it."""
    from pelt import PIECES, hollow, inside_ear
    from joints import Pose
    from volume import settle
    f = figure.volume(Pose())
    for s, m in (('l', 1), ('r', -1)):
        on = sheet.label == PIECES.index(f'ear_{s}')
        i = np.flatnonzero(on)
        i = i[hollow(s)(sheet.p[i]) < 0.0025]
        deep = ramp(-hollow(s)(sheet.p[i]), 0.0005, 0.0085)
        # and darker down where the ear goes into the head
        deep = deep * ramp(inside_ear(s, sheet.p[i])[:, 1], 0.008, 0.030)
        b.mask[i] = 0.10 + 0.62 * deep
        b.tone[i] = 0.62 + 0.36 * deep
        b.high[i] = 0
        turn = figure.ear_turn(m)
        for k in range(26):
            t = k / 25
            # from the edge towards the other ear, low down first, and across the hollow to the tip
            q = np.array([(-0.0225 + 0.010 * t) * m, 0.002 + 0.034 * t, 0.004])
            way = unit(np.array([(0.75 - 0.45 * t) * m, 0.55 + 0.45 * t, 0]) + [b.rng.normal(0, 0.10), 0, 0])
            root = settle(f, (REST[INDEX[f'ear_{s}']] + turn @ q)[None], (), 8)[0]
            j = i[np.argmin(np.linalg.norm(sheet.p[i] - root, axis=1))]
            n = sheet.n[j]
            d = turn @ way
            d = unit(d - n * (d @ n))
            b.stroke(sheet.p[j], d, n, b.rng.uniform(0.018, 0.028), b.rng.uniform(0.0011, 0.0017), 0.92, 1.0, 1.0, cover=0.55)


def paws(b, sheet):
    """Three short lines between four toes."""
    for s, m in (('l', 1), ('r', -1)):
        for name in ('toes', 'tips'):
            at = REST[INDEX[f'{name}_{s}']]
            for k in (-1, 0, 1):
                x = at[0] + 0.0082 * k
                pts = [[x, 0.024, at[2] + 0.028], [x, 0.012, at[2] + 0.036], [x, 0.004, at[2] + 0.034]]
                line(b, sheet, pts, 0.0011, None, 0.50, 0.0010)


def save(path, pictures, quality=70):
    from PIL import Image
    a, b, c, d = pictures
    whole = np.round(np.block([[a, b], [c, d]]) * 255).astype(np.uint8)
    Image.fromarray(whole).save(path, quality=quality, method=6)
