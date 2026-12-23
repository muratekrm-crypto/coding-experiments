"""Sculpting with volumes. A volume is a function from points (N, 3) to signed distances (N,), negative inside."""
import numpy as np
from scipy.interpolate import PchipInterpolator


def _v(x):
    return np.asarray(x, dtype=float)


def sphere(c, r):
    c = _v(c)
    return lambda p: np.sqrt(np.sum((p - c) ** 2, 1)) - r


def ellipsoid(c, r, turn=None):
    c, r = _v(c), _v(r)

    def f(p):
        q = p - c
        if turn is not None:
            q = q @ turn
        k0 = np.sqrt(np.sum((q / r) ** 2, 1))
        k1 = np.sqrt(np.sum((q / (r * r)) ** 2, 1))
        return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
    return f


def capsule(a, b, ra, rb=None):
    a, b = _v(a), _v(b)
    rb = ra if rb is None else rb
    ab = b - a
    n = ab @ ab

    def f(p):
        q = p - a
        t = np.clip(q @ ab / n, 0, 1)
        return np.sqrt(np.sum((q - t[:, None] * ab) ** 2, 1)) - (ra + (rb - ra) * t)
    return f


def box(c, half, r=0.0, turn=None):
    c, half = _v(c), _v(half) - r

    def f(p):
        q = p - c
        if turn is not None:
            q = q @ turn
        d = np.abs(q) - half
        return np.sqrt(np.sum(np.maximum(d, 0) ** 2, 1)) + np.minimum(d.max(1), 0) - r
    return f


def plane(c, n):
    """Everything on the side the normal points away from."""
    n = _v(n) / np.linalg.norm(n)
    c = _v(c)
    return lambda p: (p - c) @ n


def path(points, radii, k=0.0, flat=None):
    """A round rod along points. radii per point; flat (per point) squeezes it along a direction."""
    pts = _v(points)
    rad = np.broadcast_to(_v(radii), (len(pts),))
    parts = [capsule(pts[i], pts[i + 1], rad[i], rad[i + 1]) for i in range(len(pts) - 1)]
    if flat is None:
        return union(k, *parts)
    n, s = _v(flat[0]) / np.linalg.norm(flat[0]), flat[1]

    def squeeze(p):
        d = p @ n
        m = float(np.mean(pts @ n))
        return p + ((d - m) * (1 / s - 1))[:, None] * n
    g = union(k, *parts)
    return lambda p: g(squeeze(p)) * s


def curve(points, per=8):
    """A smooth line through points, for path()."""
    pts = _v(points)
    t = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1) ** 0.5)])
    from scipy.interpolate import CubicSpline
    s = CubicSpline(t, pts, bc_type='natural')
    return s(np.linspace(0, t[-1], per * (len(pts) - 1) + 1))


class Stack:
    """A trunk or limb described by cross-sections along an axis: rows of
    (place on the axis, half width, half depth, middle z, power, middle x). Ends are rounded off, or closed
    by a dome when `dome` gives (height below the first row, height above the last row, power)."""

    def __init__(self, rows, origin=(0, 0, 0), frame=None, sign=1.0, dome=None):
        rows = np.array([list(r) + [0.0, 2.0, 0.0][len(r) - 3:] for r in sorted(rows)], float)
        self.t0, self.t1 = rows[0, 0], rows[-1, 0]
        self.fit = [PchipInterpolator(rows[:, 0], rows[:, k]) for k in range(1, 6)]
        self.origin = _v(origin)
        self.frame = np.eye(3) if frame is None else _v(frame)
        self.sign = sign
        self.dome = dome

    def at(self, t):
        t = np.clip(t, self.t0, self.t1)
        return [f(t) for f in self.fit]

    def __call__(self, p, ease=0.0):
        q = (p - self.origin) @ self.frame
        t = q[:, 1] * self.sign
        a, b, cz, n, cx = self.at(t)
        a, b = a + ease, b + ease
        dx, dz = q[:, 0] - cx, q[:, 2] - cz
        rho = np.maximum(((np.abs(dx) / a) ** n + (np.abs(dz) / b) ** n) ** (1 / n), 1e-6)
        r = np.sqrt(dx * dx + dz * dz)
        small = np.minimum(a, b)
        if self.dome:
            low, high, m = self.dome
            u = np.maximum((t - self.t1) / high, (self.t0 - t) / low)
            u = np.maximum(u, 0)
            full = np.maximum((rho ** m + u ** m) ** (1 / m), 1e-6)
            over = np.maximum(np.maximum(t - self.t1, self.t0 - t), 0)
            far = np.sqrt(r * r + over * over)
            return np.where(full < 0.3, (full - 1) * small, far - far / full)
        d = np.where(rho < 0.3, (rho - 1) * small, r - r / rho)
        over = np.maximum(np.maximum(t - self.t1, self.t0 - t), 0)
        end = np.sqrt(np.maximum(d + small, 0) ** 2 + over ** 2) - small
        return np.where(over > 0, end, d)


class Blade:
    """A ridge that stands out of a surface, like the bridge of a nose: places down its line (y), how far
    out its middle runs (z), and its radius. Everything behind the line is filled."""

    def __init__(self, rows, deep=0.04):
        rows = np.array(sorted(map(tuple, rows)), float)
        self.y0, self.y1 = rows[0, 0], rows[-1, 0]
        self.z = PchipInterpolator(rows[:, 0], rows[:, 1])
        self.r = PchipInterpolator(rows[:, 0], rows[:, 2])
        self.deep = deep

    def __call__(self, p):
        y = np.clip(p[:, 1], self.y0, self.y1)
        z, r = self.z(y), self.r(y)
        dz = p[:, 2] - z
        dz = np.where(dz > 0, dz, np.minimum(dz + self.deep, 0))
        dy = p[:, 1] - y
        slope = 1 / np.sqrt(1 + self.z(y, 1) ** 2)
        return (np.sqrt(p[:, 0] ** 2 + (dz * slope) ** 2 + dy ** 2) - r)


class Globe:
    """A round shape remembered by its distance from a middle point in every direction, and then smoothed like clay
    under a thumb. Left and right are the same. soft: width of the thumb in degrees."""

    def __init__(self, f, centre, soft=5.0, step=3.0, far=0.30):
        from scipy.ndimage import spline_filter
        self.c, self.step = _v(centre), step
        # a runs round the axis from ear to ear (0 front, 90 up), b towards the left ear, where nobody sees the pole
        a, b = np.radians(np.arange(0, 360, step)), np.radians(np.arange(0, 90 + step / 2, step))
        B, A = np.meshgrid(b, a, indexing='ij')
        d = np.stack([np.sin(B), np.cos(B) * np.sin(A), np.cos(B) * np.cos(A)], -1).reshape(-1, 3)
        lo, hi = np.zeros(len(d)), np.full(len(d), far)
        for _ in range(30):
            m = (lo + hi) / 2
            v = f(self.c + d * m[:, None])
            lo, hi = np.where(v < 0, m, lo), np.where(v < 0, hi, m)
        r = (lo + hi) / 2
        w = np.maximum(np.cos(B).ravel(), 0.02)
        w[B.ravel() < 1e-6] *= 0.5                       # the middle counts once, not once per side
        k = 1 / np.radians(soft) ** 2
        out = np.empty(len(d))
        for i in range(0, len(d), 400):
            e = np.exp((d[i:i + 400] @ d.T - 1) * k) + np.exp((d[i:i + 400] @ (d * [-1, 1, 1]).T - 1) * k)
            out[i:i + 400] = (e * w) @ r / (e @ w)
        R = out.reshape(B.shape)
        n, half = R.shape[1], R.shape[1] // 2
        p = self.pad = 4
        R = np.concatenate([R[p:0:-1], R, np.roll(R, half, 1)[-2:-2 - p:-1]])
        R = np.concatenate([R[:, -p:], R, R[:, :p + 1]], 1)
        db, da = np.gradient(R, np.radians(step))
        cb = np.maximum(np.abs(np.cos(np.radians((np.arange(len(R)) - p) * step))), 0.15)[:, None]
        self.even = 1 / np.sqrt(1 + (db ** 2 + (da / cb) ** 2) / R ** 2)
        self.r = spline_filter(R, 3, mode='nearest')

    def __call__(self, p):
        from scipy.ndimage import map_coordinates
        q = p - self.c
        r = np.maximum(np.sqrt(np.sum(q * q, 1)), 1e-9)
        b = np.degrees(np.arcsin(np.clip(np.abs(q[:, 0]) / r, 0, 1)))
        a = np.degrees(np.arctan2(q[:, 1], q[:, 2])) % 360
        at = np.stack([b, a]) / self.step + self.pad
        return (r - map_coordinates(self.r, at, order=3, mode='nearest', prefilter=False)) * map_coordinates(self.even, at, order=1, mode='nearest')


def smin(a, b, k):
    """The nearer of two, melted together where they differ by less than k (one number, or one per point)."""
    if np.ndim(k) == 0 and k <= 0:
        return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def union(k, *fs):
    def f(p):
        d = fs[0](p)
        for g in fs[1:]:
            d = smin(d, g(p), k)
        return d
    return f


def both(k, f):
    """A volume and its mirror image."""
    m = np.array([-1.0, 1.0, 1.0])
    return lambda p: smin(f(p), f(p * m), k)


def cut(k, f, *tools):
    def g(p):
        d = f(p)
        for t in tools:
            d = -smin(-d, t(p), k)
        return d
    return g


def meet(k, *fs):
    def f(p):
        d = -fs[0](p)
        for g in fs[1:]:
            d = smin(d, -g(p), k)
        return -d
    return f


def grow(f, amount):
    """amount may be a number or a function of the points."""
    if callable(amount):
        return lambda p: f(p) - amount(p)
    return lambda p: f(p) - amount


def moved(f, by):
    by = _v(by)
    return lambda p: f(p - by)


def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def ramp(x, a, b):
    """0 at a, 1 at b, soft at both ends."""
    return smooth((x - a) / (b - a))


def bell(p, c, s):
    """A soft spot of height 1. s may be one size or three."""
    return np.exp(-0.5 * np.sum(((p - _v(c)) / _v(s)) ** 2, 1))


def along(points, p):
    """Distance to a polyline and the place along it, 0 to 1."""
    pts = _v(points)
    seg = np.diff(pts, axis=0)
    n = np.linalg.norm(seg, axis=1)
    start = np.concatenate([[0], np.cumsum(n)])
    best = np.full(len(p), 1e9)
    where = np.zeros(len(p))
    for i in range(len(seg)):
        q = p - pts[i]
        t = np.clip(q @ seg[i] / (n[i] ** 2), 0, 1)
        d = np.sqrt(np.sum((q - t[:, None] * seg[i]) ** 2, 1))
        w = d < best
        best[w] = d[w]
        where[w] = (start[i] + t[w] * n[i]) / start[-1]
    return best, where


def groove(points, width, depth):
    """How much a carved line takes away: use with grow(f, lambda p: -line(p))."""
    def f(p):
        d, t = along(points, p)
        return depth * np.exp(-0.5 * (d / width) ** 2) * np.sin(np.pi * np.clip(t, 0, 1)) ** 1.4
    return f


def gradient(f, p, h=1e-4):
    """Unit normal direction and its length, by four samples."""
    e = np.array([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], float)
    n = len(p)
    q = (p[None] + h * e[:, None]).reshape(-1, 3)
    d = f(q).reshape(4, n)
    g = np.einsum('kn,ka->na', d, e) / (4 * h)
    m = np.linalg.norm(g, axis=1)
    return g / np.maximum(m, 1e-9)[:, None], m


def settle(f, p, others=(), steps=6, limit=0.02):
    """Moves points onto the surface, and onto the zero lines of `others` at the same time."""
    p = np.array(p, float)
    for _ in range(steps):
        for g in (f, *others):
            n, m = gradient(g, p)
            d = g(p) / np.maximum(m, 0.25)
            p -= n * np.clip(d, -limit, limit)[:, None]
    return p
