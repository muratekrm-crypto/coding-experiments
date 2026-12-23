"""Lines: flat outlines (points × 2, counter-clockwise, seen from above) and curves in space."""
import numpy as np

from .chance import chance, noise3
from .shape import Shape, aiming, about, direction, rotation, unit, vec


# --- flat outlines ---------------------------------------------------------------------------------

def rounded(points, r=0.0, steps=None) -> np.ndarray:
    """A closed outline with its corners rounded. `r` is one radius or one per corner."""
    p = np.asarray([q[:2] for q in points], float)
    if area(p) < 0:
        p = p[::-1]
        r = r[::-1] if isinstance(r, (list, tuple)) else r
    radii = np.full(len(p), float(r)) if np.isscalar(r) else np.asarray(r, float)
    out = []
    for i, q in enumerate(p):
        out.extend(_corner(p[i - 1], q, p[(i + 1) % len(p)], radii[i], steps))
    return np.array(out)


def _corner(before, at, after, r, steps=None):
    """The points that replace a sharp corner. Works in the plane and in space."""
    a, b = before - at, after - at
    la, lb = np.linalg.norm(a), np.linalg.norm(b)
    if r <= 0 or la < 1e-9 or lb < 1e-9:
        return [at]
    a, b = a / la, b / lb
    inner = np.arccos(np.clip(a @ b, -1, 1))
    turn = np.pi - inner
    if turn < 0.05:
        return [at]
    back = min(r / np.tan(inner / 2), la * 0.49, lb * 0.49)
    r = back * np.tan(inner / 2)
    middle = at + unit(a + b) * (r / np.sin(inner / 2))
    start, end = at + a * back - middle, at + b * back - middle
    # Two steps round a small square corner, more round one that you can see the shape of.
    n = steps or max(1, int(np.ceil(np.degrees(turn) / 46)), round(around(r) * 0.7 * turn / (2 * np.pi)))
    t = np.linspace(0, 1, n + 1)[:, None]
    return list(middle + (np.sin((1 - t) * turn) * start + np.sin(t * turn) * end) / np.sin(turn))


def area(p: np.ndarray) -> float:
    x, y = p[:, 0], p[:, 1]
    return float((x * np.roll(y, -1) - y * np.roll(x, -1)).sum() / 2)


def rect(w: float, h: float, r=None) -> np.ndarray:
    """A rectangle around the middle, corners rounded by default."""
    r = min(w, h) * 0.12 if r is None else r
    return rounded([(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)], r)


def disc(r: float, sides=None, at=(0, 0)) -> np.ndarray:
    a = np.arange(sides or around(r)) / (sides or around(r)) * 2 * np.pi
    return np.stack([np.cos(a), np.sin(a)], 1) * r + at


def stadium(length: float, w: float) -> np.ndarray:
    """A long hole with round ends, lying along x."""
    return rounded([(-length / 2, -w / 2), (length / 2, -w / 2), (length / 2, w / 2), (-length / 2, w / 2)],
                   w / 2 * 0.999, 4)


def lug(*circles) -> np.ndarray:
    """A band pulled tight round circles (x, y, r): flanges, gaskets, brackets with eyes."""
    points = np.concatenate([disc(r, max(12, around(r)), (x, y)) for x, y, r in circles])
    order = points[np.lexsort((points[:, 1], points[:, 0]))]

    def half(ps):
        hull = []
        for p in ps:
            while len(hull) > 1 and np.cross([*(hull[-1] - hull[-2]), 0], [*(p - hull[-1]), 0])[2] <= 1e-12:
                hull.pop()
            hull.append(p)
        return hull[:-1]
    return np.array(half(order) + half(order[::-1]))


def star(r: float, inner: float, points: int, at=(0, 0)) -> np.ndarray:
    """A toothed or wavy round outline."""
    a = np.arange(points * 2) / (points * 2) * 2 * np.pi
    return np.stack([np.cos(a), np.sin(a)], 1) * np.where(np.arange(points * 2) % 2, inner, r)[:, None] + at


def around(r: float) -> int:
    """How many sides a round thing of this size needs."""
    r = abs(r)
    miss = 0.00012 + 0.002 * r  # how far the flat sides may stay inside the true circle
    return int(np.clip(round(np.pi * np.sqrt(r / (2 * miss)) / 2) * 2, 6, 64))


# --- curves in space -------------------------------------------------------------------------------

class Curve:
    """A line through space, kept as many short steps. Places along it are given from 0 to 1."""

    def __init__(self, points, closed=False):
        p = np.asarray(points, float)
        if p.shape[1] == 2:
            p = np.column_stack([p[:, 0], np.zeros(len(p)), -p[:, 1]])
        keep = np.ones(len(p), bool)
        keep[1:] = np.linalg.norm(np.diff(p, axis=0), axis=1) > 1e-7
        p = p[keep]
        if closed and np.linalg.norm(p[0] - p[-1]) < 1e-7:
            p = p[:-1]
        self.p, self.closed = p, closed

    def _line(self):
        p = np.concatenate([self.p, self.p[:1]]) if self.closed else self.p
        return p, np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])

    @property
    def length(self) -> float:
        return float(self._line()[1][-1])

    def at(self, t) -> np.ndarray:
        p, s = self._line()
        where = np.clip(np.asarray(t, float), 0, 1) * s[-1]
        return np.stack([np.interp(where, s, p[:, i]) for i in range(3)], -1)

    def tangent(self, t) -> np.ndarray:
        e = 0.004
        t = np.asarray(t, float)
        a, b = (t - e, t + e) if not self.closed else ((t - e) % 1, (t + e) % 1)
        return unit(self.at(b) - self.at(a))

    def stations(self, step=None, angle=14.0) -> np.ndarray:
        """Places close together in bends and far apart where it runs straight."""
        p, s = self._line()
        step = step or max(s[-1] / 5, 1e-6)
        d = unit(np.diff(p, axis=0))
        if self.closed:
            turn = np.arccos(np.clip((d * np.roll(d, 1, 0)).sum(1), -1, 1))
            turn = np.concatenate([turn, turn[:1]])
        else:
            turn = np.zeros(len(p))
            turn[1:-1] = np.arccos(np.clip((d[1:] * d[:-1]).sum(1), -1, 1))
        # Half of the turn at a point belongs to the step before it, half to the one after.
        cost = (turn[1:] + turn[:-1]) / 2 / np.radians(angle) + np.diff(s) / step
        total = np.concatenate([[0], np.cumsum(cost)])
        count = max(3 if self.closed else 1, int(np.ceil(total[-1] - 0.01)))
        t = np.interp(np.linspace(0, total[-1], count + 1), total, s) / s[-1]
        return t[:-1] if self.closed else t

    def frames(self, t, up=None) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
        """Position, side, up and forward at each place. Without `up` it turns as little as possible."""
        t = np.asarray(t, float)
        pos, fwd = self.at(t), self.tangent(t)
        if up is not None:
            u = direction(up)
            side = unit(np.cross(fwd, u))
            return pos, side, np.cross(side, fwd), fwd
        ups = np.empty_like(pos)
        first = vec(0, 1, 0) if abs(fwd[0][1]) < 0.9 else vec(0, 0, -1)
        ups[0] = unit(first - fwd[0] * (first @ fwd[0]))
        for i in range(1, len(t)):
            ups[i] = _carry(ups[i - 1], pos[i - 1], pos[i], fwd[i - 1], fwd[i])
        if self.closed:
            last = _carry(ups[-1], pos[-1], pos[0], fwd[-1], fwd[0])
            off = np.arctan2(np.cross(last, ups[0]) @ fwd[0], last @ ups[0])
            for i in range(len(t)):
                ups[i] = about(fwd[i], np.degrees(off) * t[i]) @ ups[i]
        return pos, np.cross(fwd, ups), ups, fwd

    def place(self, shape: Shape, t: float, roll=0.0, up=None) -> Shape:
        """Threads a shape onto the curve: its +Y runs along the curve."""
        m = aiming(self.tangent(t), up)
        return shape.turn(y=roll).transform(m).move(self.at(t))

    def part(self, a: float, b: float) -> 'Curve':
        t = np.concatenate([[a], np.linspace(a, b, max(8, int(200 * (b - a)))), [b]])
        return Curve(self.at(t))

    def copy(self) -> 'Curve':
        return Curve(self.p.copy(), self.closed)

    def move(self, *by) -> 'Curve':
        self.p = self.p + vec(*by)
        return self

    def turn(self, x=0.0, y=0.0, z=0.0) -> 'Curve':
        self.p = self.p @ rotation(x, y, z).T
        return self

    def flip(self, axis='x') -> 'Curve':
        self.p = self.p * [-1 if a == axis else 1 for a in 'xyz']
        return self

    def back(self) -> 'Curve':
        """The same line, walked the other way."""
        self.p = self.p[::-1].copy()
        return self

    def wobble(self, amount: float, size=None, seed=None) -> 'Curve':
        size = size or self.length / 4
        salt = int(chance('curve', amount, size, len(self.p), seed=seed).integers(1 << 30))
        fade = np.ones(len(self.p))
        if not self.closed:  # the ends are fixed to something
            s = self._line()[1] / self.length
            fade = np.clip(np.minimum(s, 1 - s) * 5, 0, 1)
        self.p = self.p + noise3(self.p, size, salt) * amount * fade[:, None]
        return self


def _carry(up, p0, p1, f0, f1):
    """Moves a direction along a curve without turning it (double reflection)."""
    v1 = p1 - p0
    c1 = v1 @ v1
    if c1 < 1e-18:
        return up
    u = up - v1 * (2 / c1 * (v1 @ up))
    f = f0 - v1 * (2 / c1 * (v1 @ f0))
    v2 = f1 - f
    c2 = v2 @ v2
    if c2 > 1e-18:
        u = u - v2 * (2 / c2 * (v2 @ u))
    return unit(u - f1 * (u @ f1))


def path(points, bend=0.0, closed=False) -> Curve:
    """Straight runs with round bends, like a brake pipe. `bend` is one radius or one per point."""
    p = [vec(q) if len(q) == 3 else vec(q[0], 0, -q[1]) for q in points]
    radii = [bend] * len(p) if np.isscalar(bend) else list(bend)
    out = []
    for i, q in enumerate(p):
        if not closed and i in (0, len(p) - 1):
            out.append(q)
        else:
            out.extend(_corner(p[i - 1], q, p[(i + 1) % len(p)], radii[i], 12 if radii[i] > 0 else None))
    return Curve(np.array(out), closed)


def spline(points, closed=False, pull=0.5) -> Curve:
    """A soft line through all points, like a hose. `pull` 0 is tight, 0.5 usual, 1 loose."""
    p = np.array([vec(q) if len(q) == 3 else vec(q[0], 0, -q[1]) for q in points])
    if len(p) == 2 and not closed:
        return Curve(np.linspace(p[0], p[1], 24))
    if closed:
        q = np.concatenate([p[-1:], p, p[:2]])
    else:
        q = np.concatenate([[2 * p[0] - p[1]], p, [2 * p[-1] - p[-2]]])
    out = []
    for i in range(1, len(q) - 2):
        gap = [max(np.linalg.norm(q[i + k + 1] - q[i + k]), 1e-9) ** 0.5 for k in (-1, 0, 1)]
        t0, t1, t2, t3 = np.cumsum([0, *gap])
        m1 = ((q[i] - q[i - 1]) / (t1 - t0) - (q[i + 1] - q[i - 1]) / (t2 - t0) + (q[i + 1] - q[i]) / (t2 - t1))
        m2 = ((q[i + 1] - q[i]) / (t2 - t1) - (q[i + 2] - q[i]) / (t3 - t1) + (q[i + 2] - q[i + 1]) / (t3 - t2))
        m1, m2 = m1 * (t2 - t1) * pull * 2, m2 * (t2 - t1) * pull * 2
        t = np.linspace(0, 1, 24, endpoint=False)[:, None]
        out.append((2 * t ** 3 - 3 * t ** 2 + 1) * q[i] + (t ** 3 - 2 * t ** 2 + t) * m1
                   + (3 * t ** 2 - 2 * t ** 3) * q[i + 1] + (t ** 3 - t ** 2) * m2)
    if not closed:
        out.append(p[-1:])
    return Curve(np.concatenate(out), closed)


def circle(r: float, start=0.0, end=360.0) -> Curve:
    """Lies flat, counter-clockwise seen from above. Angles in degrees make an arc of it."""
    whole = abs(end - start) >= 360
    a = np.radians(np.linspace(start, end, 97 if whole else max(9, int(abs(end - start) / 4))))
    return Curve(np.stack([np.cos(a) * r, 0 * a, -np.sin(a) * r], 1), whole)


def helix(r: float, height: float, turns: float) -> Curve:
    a = np.linspace(0, turns * 2 * np.pi, int(turns * 40) + 2)
    return Curve(np.stack([np.cos(a) * r, a / a[-1] * height, -np.sin(a) * r], 1))


def hang(a, b, sag: float) -> Curve:
    """A rope or cable between two points; `sag` is how far the middle hangs down."""
    a, b = vec(a), vec(b)
    t = np.linspace(0, 1, 41)
    k = 2.0
    drop = (np.cosh(k) - np.cosh(k * (2 * t - 1))) / (np.cosh(k) - 1)
    return Curve(a + (b - a) * t[:, None] - np.outer(drop * sag, [0, 1, 0]))


def belt_line(pulleys, slack=0.0) -> Curve:
    """The line a belt takes round pulleys (x, y, r), listed counter-clockwise, in the plane z = 0
    as seen from +Z. A negative radius means the belt passes with its back to that pulley.
    `slack` lets the free runs hang inwards by so many metres."""
    c = np.array([[x, y] for x, y, _ in pulleys], float)
    r = np.array([q[2] for q in pulleys], float)
    count = len(c)
    leave, arrive = np.empty((count, 2)), np.empty((count, 2))
    heading = np.empty(count)
    for i in range(count):
        j = (i + 1) % count
        d, dr = c[j] - c[i], r[j] - r[i]
        run = d @ d - dr * dr
        if run <= 0:
            raise ValueError(f'pulleys {i} and {j} overlap, no belt fits round them')
        h = np.arctan2(d[1], d[0]) - np.arctan2(dr, np.sqrt(run))
        n = np.array([-np.sin(h), np.cos(h)])
        leave[i], arrive[j], heading[i] = c[i] - n * r[i], c[j] - n * r[j], h
    out = []
    for i in range(count):
        before, after = heading[i - 1], heading[i]
        turn = (after - before) % (2 * np.pi) if r[i] > 0 else -((before - after) % (2 * np.pi))
        a = before + np.linspace(0, turn, max(3, int(abs(turn) / 0.08))) - np.pi / 2
        out.append(c[i] + np.stack([np.cos(a), np.sin(a)], 1) * r[i])
        j = (i + 1) % count
        t = np.linspace(0, 1, 14)[1:-1, None]
        n = np.array([-np.sin(after), np.cos(after)])
        out.append(leave[i] + (arrive[j] - leave[i]) * t + n * (4 * t * (1 - t) * slack))
    flat = np.concatenate(out)
    return Curve(np.column_stack([flat, np.zeros(len(flat))]), True)
