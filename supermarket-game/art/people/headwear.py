"""What people put on their heads: caps, hats, scarves; what is wound round them is in wound.py. Every piece is built over the head it sits on, with the hair
pressed flat below it. Called with fine=None a function returns only the volume it covers: there hair ends and skin is
left out. Slot 1 is the cloth, slot 2 bands and ribs, slot 3 buttons and trimmings."""
import numpy as np

import wardrobe
from cloth import Dress, button, is_far, join, nothing, onto, sew
from head import EYES
from rot import rx
from volume import Stack, capsule, ellipsoid, gradient, ramp, smin, union


class Shell:
    """A solid round the head and the cuts that give it an edge."""

    def __init__(self, solid, *cuts):
        self.solid, self.cuts = (lambda p: solid(p) - 0.004) if is_far() else solid, cuts        # or cheeks come through the coarse mesh

    def __call__(self, p):
        return np.maximum(self.solid(p), self.beyond(p))

    def beyond(self, p):
        """Positive where the cloth has ended; everywhere else it presses the hair flat, however thick that is."""
        return np.max([c(p) for c in self.cuts], axis=0)


def edge_of(head, front, back, between=()):
    """The line round the head where a hat ends: metres above the eyes in front and at the back, and at places between
    them, given as (share of the way forwards, height). Positive below the line."""
    k, D = head.r['height'], head.D
    at = sorted([(0.0, back), *between, (1.0, front)])
    u, h = zip(*at)
    return lambda p: EYES + k * np.interp((p[:, 2] / D + 0.119) / 0.219, u, h) - p[:, 1]


def hoop(solid, edge, a, up=0.0, lift=0.0):
    """Points on a hat, `up` metres above its edge, at angles from the front."""
    way = np.stack([np.sin(a), 0 * a, np.cos(a)], 1)
    r = np.full(len(a), 0.130)
    for _ in range(80):
        p = way * r[:, None] + [0, 0, -0.010]
        p[:, 1] = up + edge(p)
        r = r - np.clip(solid(p) - lift, -0.02, 0.02) * 0.7
    return p


def spread_out(head, axis=(0, 1.0, 0)):
    """Cloth coordinates for something round: laid over the head from one point, as one lays a scarf."""
    axis = np.asarray(axis, float) / np.linalg.norm(axis)
    c = np.array([0, EYES + 0.03, -0.012])
    x = np.array([1.0, 0, 0])
    y = np.cross(axis, x)

    def uv(p):
        r = np.linalg.norm(p - c, axis=1, keepdims=True)
        d = (p - c) / r
        t = np.arccos(np.clip(d @ axis, -1, 1))
        flat = np.stack([d @ x, d @ y], 1)
        out = t * 0.125 + 1.2 * np.maximum(r[:, 0] - 0.135, 0)          # what hangs down goes on in metres
        return flat / np.maximum(np.linalg.norm(flat, axis=1, keepdims=True), 1e-6) * out[:, None]
    return uv


def half_ring(rows, slot, mat, open_, edge=None):
    """Rows of points from the middle of the front to the middle of the back become a ring."""
    a = rows[int(np.argmax(open_))]
    out = a * [1, 0, 1] + [0, 0.02, 0.010]
    p = wardrobe.smooth_strip(rows, out, slot, mat, open_, edge)
    mid = np.abs(p.v[:, 0]) < 2e-3
    p.v[mid, 0] = 0
    p.n[mid, 0] = 0
    p.n /= np.linalg.norm(p.n, axis=1, keepdims=True)
    return p


def _sewn(head, shell, fine, dress, region=None, seams=(), hem=(0.0050, 0.022), axis=(0, 1.0, 0), wish=None, low=1.36):
    return sew(shell.solid, (-0.02, low, -0.24), (0.24, 1.90, 0.24), 0.0060, fine / 2, cuts=[(c, hem) for c in shell.cuts], seams=seams,
               region=region or (lambda c: np.zeros(len(c), int)), dress=dress, small=0.007, large=0.045, spread=0.015, wish=wish, pieces=1)


def cap(head, fine=380, kind='flat', full=1.0, peak=0.062, low=0.0, bobble=False):
    """kind: 'flat' for a cloth cap that slopes down to its peak, 'peaked' for a skipper's or a postman's with a band and a
    glossy peak (both slot 2), 'wool' for a knitted one with a turned-up rib. full: how generously it is cut. low: pulled down."""
    W, D, top = head.W, head.D, head.y(1.0)
    if kind == 'flat':
        edge = edge_of(head, 0.088 - low, 0.034 - low)
        disc = ellipsoid((0, top - 0.040, 0.010), (0.139 * W * full, 0.040 * full, 0.147 * D * full), rx(-15))
        solid = lambda p: smin(head.base(p) - 0.0095, disc(p), 0.045)
    elif kind == 'peaked':
        edge = edge_of(head, 0.080 - low, 0.040 - low)
        disc = ellipsoid((0, top + 0.002, 0.004), (0.145 * W * full, 0.031, 0.150 * D * full), rx(7))
        solid = lambda p: smin(head.base(p) - 0.0105, disc(p), 0.022)
    else:
        edge = edge_of(head, 0.080 - low, -0.004 - low, [(0.45, 0.034 - low)])
        tip = ellipsoid((0, top, -0.024), (0.064 * W, 0.040 * full, 0.066 * D))
        solid = lambda p: smin(head.base(p) - 0.0110, tip(p), 0.055)
    shell = Shell(solid, edge)
    if fine is None:
        return shell
    uv = spread_out(head)
    if kind == 'wool':
        round_ = lambda p: np.stack([np.arctan2(p[:, 0], p[:, 2] + 0.012) * 0.1375, p[:, 1]], 1)
        parts = [_sewn(head, shell, fine, (Dress(round_, 'knit'),))]
        a = np.linspace(0, np.pi, 7 if is_far() else 12)
        ring = lambda up, lift: hoop(shell.solid, edge, a, up, lift)
        rows = [ring(0.002, -0.004), ring(-0.004, 0.003), ring(0.004, 0.0085), ring(0.022, 0.0100), ring(0.038, 0.0080), ring(0.043, 0.0030), ring(0.041, -0.002)]
        open_ = [0.3, 0.8, 1.0, 1.0, 1.0, 0.9, 0.4]
        if is_far():
            rows, open_ = [rows[i] for i in (1, 3, 5)], [0.8, 1.0, 0.9]
        parts.append(half_ring(rows, 2, 'rib', open_).hold('head').mirrored())
        if bobble:
            parts.append(_bobble((0, top + 0.066 * full, -0.026), 0.038))
        return join(*[p.hold('head') for p in parts])
    if kind == 'peaked':
        band = lambda p: -edge(p) - 0.034
        parts = [_sewn(head, shell, fine, (Dress(uv), Dress(uv, 'cloth', 2)), region=lambda c: (band(c) < 0).astype(int), seams=[band])]
    else:
        parts = [_sewn(head, shell, fine, (Dress(uv),), wish=lambda v, n: 1.0 - 0.3 * np.exp(-0.5 * ((v[:, 1] - top + 0.02) / 0.03) ** 2))]
    parts.append(visor(shell.solid, edge, peak, *((1, 'cloth', 16) if kind == 'flat' else (2, 'leather', 30))))
    if not is_far():
        p = onto(solid, np.array([[0, top, -0.004]]), (0, 1, 0), 0.0, 0.1)[0]
        if kind == 'flat':
            parts.append(button(p, (0, 1, 0.12), 0.0100, 0.0060, slot=1, sides=8))
        else:
            c = onto(solid, np.array([[0, edge(np.array([[0, 0, 0.1]]))[0] + 0.018, 0.0]]), (0, 0, 1), 0.0, 0.2)[0]
            parts.append(button(c, (0, 0.1, 1), 0.0110, 0.0045, slot=3, mat='metal', sides=8))
    return join(*[p.hold('head') for p in parts])


def visor(solid, edge, long, slot, mat, down, half=64, thick=0.0045):
    """The peak of a cap: longest in front, gone at the temples. down: how steeply it falls, in degrees."""
    a = np.radians(half) * np.linspace(0, 1, 4 if is_far() else 7)
    root = hoop(solid, edge, a, 0.003, -0.003)
    long = long * np.maximum(np.cos(a * 90 / half), 0) ** 0.62
    out = np.stack([np.sin(a) * 0.62, 0 * a, np.cos(a)], 1)
    out /= np.linalg.norm(out, axis=1, keepdims=True)
    t = np.radians(down)
    at = lambda u, h: root + out * (np.cos(t) * long * u)[:, None] - np.array([0, 1.0, 0]) * (np.sin(t) * long * (0.75 * u + 0.25 * u * u) - h)[:, None]
    rows = [at(0, thick), at(0.55, thick), at(0.985, thick), at(1.0, thick * 0.4), at(0.97, 0.0), at(0.0, 0.0)]
    open_ = [0.8, 1.0, 1.0, 0.8, 0.45, 0.25]
    if is_far():
        rows, open_ = [rows[0], rows[2], rows[5]], [0.8, 1.0, 0.3]
    p = wardrobe.smooth_strip(rows, np.array([0, 1.0, 0.0]), slot, mat, open_, None if is_far() else [0, 0, 160, 0, 60, 0])
    mid = np.abs(p.v[:, 0]) < 1e-6
    p.n[mid, 0] = 0
    return p.hold('head').mirrored()


def _bobble(at, r):
    from items import rod
    at = np.array(at, float)
    a = np.radians([-80, -54, -27, 0, 27, 54, 80])
    return rod([at + [0, r * np.sin(x), 0] for x in a], list(r * np.cos(a)), 11, mat='knit', slot=3)


def hat(head, fine=320, tall=0.108, top=0.76, dent=1.0, brim=(0.054, 0.046, 0.048), rise=(-12, 14, 12), band=0.026, low=0.0, tilt=0.0, roll=0.0):
    """A hat with a brim. tall: height of the crown; top: how much of its width is left above; dent: 1 for a felt hat pinched
    in front, 0 for a round crown. brim: width in front, beside and behind; rise: degrees up (+) or down (-) at the same
    three places; roll: how much the rim curls up, metres. band: width of the ribbon in slot 2."""
    W, D, k = head.W, head.D, head.r['height']
    front, back = 0.082 - low + tilt / 2, 0.050 - low - tilt / 2
    edge = edge_of(head, front, back)
    y0 = EYES + k * (front + back) / 2
    rows = [(y0 - 0.03, 0.1235 * W, 0.1215 * D, -0.009), (y0, 0.1235 * W, 0.1215 * D, -0.009), (y0 + 0.40 * tall, 0.1235 * W * (0.45 + 0.55 * top) / 0.868, 0.1200 * D * (0.5 + 0.5 * top) / 0.88, -0.009),
            (y0 + (0.52 + 0.22 * dent) * tall, 0.1235 * W * (0.12 + 0.88 * top) * 1.08, 0.1200 * D * (0.2 + 0.8 * top) * 1.05, -0.010)]
    crown = Stack(rows, dome=(0.02, (0.50 - 0.22 * dent) * tall, 2.05 + 0.55 * dent))
    peak = y0 + 1.02 * tall

    def solid(p):
        q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
        d = np.minimum(crown(p), head.base(p) - 0.004)
        if dent:
            d = d + dent * 0.026 * np.exp(-0.5 * ((q[:, 0] - 0.070 * W) / 0.022) ** 2 - 0.5 * ((p[:, 1] - peak + 0.020) / 0.026) ** 2 - 0.5 * ((p[:, 2] - 0.068) / 0.030) ** 2)
            d = d + dent * 0.024 * np.exp(-0.5 * (p[:, 0] / 0.020) ** 2) * ramp(p[:, 1], peak - 0.036, peak - 0.004) * ramp(p[:, 2], 0.100, 0.045) * ramp(p[:, 2], -0.115, -0.060)
        return d
    shell = Shell(solid, edge)
    if fine is None:
        return shell
    parts = [_sewn(head, shell, fine, (Dress(spread_out(head)),), hem=None if brim else (0.005, 0.02), wish=lambda v, n: 1.0 - 0.35 * ramp(v[:, 1], peak - 0.05, peak - 0.01))]
    a = np.linspace(0, np.pi, 11 if is_far() else 15)
    c = np.cos(a)
    mix = lambda v: v[1] + np.where(c > 0, (v[0] - v[1]) * c ** 2, (v[2] - v[1]) * c ** 2)
    wide, up = mix(brim), np.radians(mix(rise))
    out = np.stack([np.sin(a), 0 * a, c], 1)
    root = hoop(shell.solid, edge, a, 0.0, 0.0)
    at = lambda u, h: root + out * (np.cos(up) * wide * u)[:, None] + np.array([0, 1.0, 0]) * (np.sin(up) * wide * u * (0.5 + 0.5 * u) + h + roll * u ** 5)[:, None]
    rows = [at(-0.05, 0.0045), at(0.55, 0.0050), at(0.97, 0.0052), at(1.0, 0.0026), at(0.97, 0.0), at(0.5, 0.0), at(-0.12, -0.002)]
    open_ = [0.7, 1.0, 1.0, 0.9, 0.7, 0.5, 0.25]
    if is_far():
        rows, open_ = [at(-0.05, 0.0075), at(0.97, 0.0070), at(-0.12, -0.0040)], [0.7, 1.0, 0.3]
    sharp = None if is_far() else [0, 0, 140, 0, 90, 0, 0]
    if not band and not is_far():               # no ribbon hides the seam: the brim turns up and lies on the crown
        rows, open_, sharp = [hoop(shell.solid, edge, a, 0.0110, 0.0002), hoop(shell.solid, edge, a, 0.0085, 0.0022), at(0.05, 0.0050), *rows[1:]], [0.9, 1.0, 0.9, *open_[1:]], [0, 0, *sharp]
    p = wardrobe.smooth_strip(rows, np.array([0, 1.0, 0]), 1, 'cloth', open_, sharp)
    p.n[np.abs(p.v[:, 0]) < 1e-6, 0] = 0
    parts.append(p.hold('head').mirrored())
    if band:
        ring = lambda u, l: hoop(shell.solid, edge, a, u, l)
        rows = [ring(0.003, 0.0030), ring(band, 0.0030), ring(band + 0.0015, -0.001)]
        parts.append(half_ring(rows[:2] if is_far() else rows, 2, 'cloth', [0.8, 1.0, 0.5][:2 if is_far() else 3]).hold('head').mirrored())
    return join(*[p.hold('head') for p in parts])


def headscarf(head, fine=480, tied='chin', bulge=0.016, tails=0.060, folds=1.0, back=0.055):
    """A square of cloth folded into a triangle. tied: 'chin' for the wind, 'nape' for work, 'top' for
    a lot of work, with a bow above the forehead. tails: how long its ends or loops are, metres. bulge: hair that is pinned up
    under it, metres. back: how far it is pushed back from the forehead, so that some hair looks out, metres."""
    W, D, k = head.W, head.D, head.r['height']
    chin = head.chin - head.r['chin_drop']
    knot = np.array({'chin': [0, chin - 0.008, 0.082 * D], 'nape': [0, EYES - 0.036 * k, -0.118 * D - 0.4 * bulge], 'top': [0, head.y(0.90), 0.100 * D]}[tied])
    full = ellipsoid((0, EYES + 0.012, -0.090 * D), (0.070 * W, 0.066, 0.046 + bulge))
    fall = capsule((0, 1.500, -0.062), (0, 1.330, -0.066), 0.066, 0.086)
    wrap = ellipsoid((0, chin + 0.012, 0.004), (0.104 * W, 0.125, 0.080 * D))          # round jaw and neck, far below the edge

    def solid(p):
        d = smin(head.base(p) - 0.0085, full(p), 0.045)
        if tied == 'chin':
            d = smin(smin(d, wrap(p), 0.030), fall(p), 0.045)
        if folds:
            q = p - knot
            r = np.linalg.norm(q, axis=1)
            turn = np.arctan2(-q[:, 2], q[:, 1] + 1e-3) if tied == 'chin' else np.arctan2(np.abs(q[:, 0]), np.abs(q[:, 1]) + 1e-3)
            r0 = np.hypot(q[:, 1], q[:, 2]) if tied == 'chin' else r            # near the middle of the fan no fold has room
            fold = folds * (0.0115 if tied != 'top' else 0.006) * ramp(r0, 0.012, 0.050) * np.exp(-np.maximum(r - 0.05, 0) / 0.100) * wardrobe.ridge(turn * 1.9 + 0.2)
            d = d - fold * (1 - ramp(p[:, 1] + 0.5 * p[:, 2], EYES - 0.02, EYES + 0.06) * (tied == 'chin'))
        return d
    if tied == 'chin':
        face = ellipsoid((0, EYES - 0.0200 * k + back / 2, 0.125 * D), (0.0965 * W, 0.1225 * k + back / 2, 0.118 * D))
        low = lambda p: chin - 0.017 - 0.036 * ramp(-p[:, 2], -0.05, 0.10) - 0.026 * np.exp(-0.5 * (p[:, 0] / 0.030) ** 2) * ramp(-p[:, 2], 0.03, 0.09) - p[:, 1]
        jaw = lambda x: chin - 0.002 + 0.55 * x + 3 * x * x
        cuts = [lambda p: -np.maximum(face(p), jaw(np.abs(p[:, 0]) / W) - p[:, 1]), low]
    else:
        cuts = [edge_of(head, 0.092 - 0.3 * back, -0.052, [(0.30, 0.000), (0.52, 0.046), (0.70, 0.066)])]
    shell = Shell(solid, *cuts)
    if fine is None:
        return shell
    parts = [_sewn(head, shell, fine, (Dress(spread_out(head, (0, 0.8, -0.6))),), hem=(0.0050, 0.014), low=1.28)]
    way = np.array({'chin': [0, -0.10, 1.0], 'nape': [0, 0.0, -1.0], 'top': [0, 0.30, 1.0]}[tied])
    if tied == 'top':           # two loops that stand up like ears
        b = wardrobe.bow(solid, knot + way * 0.01, way, tails, 0.90 * tails, slot=1, lift=0.004, fat=0.62)
        b.v += b.v[:, :1] * [-0.25, 0, 0] + np.abs(b.v[:, :1]) * [0, 0.85, 0]
    else:
        b = wardrobe.bow(solid, knot + way * 0.01, way, 0.030, 0.036, slot=1, tails=tails, lift=0.004, fat=0.55, loops=False)
    parts.append(b)
    for p in parts:
        w = ramp(p.v[:, 1], 1.372, 1.425)
        p.hold('neck')
        import weights
        p.w[:, weights.J['neck']] = 1 - w
        p.w[:, weights.J['head']] = w
    return join(*parts)

