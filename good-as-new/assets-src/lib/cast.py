"""Cast and kneaded things: solids that melt into each other.

    block = lump(0.004)
    block.add(slab(.2, .03, .1))
    block.add(rod((0, 0, 0), (0, .06, 0), .02))
    block.cut(rod((0, -.1, 0), (0, .1, 0), .009), r=.001)
    shape = block.shape(tris=3000).material('cast', 'iron')

Castings, clay faces, hands, seats and dough all come from here: add simple solids, say how softly
they run together, and get one skin with true normals. A solid is a function that gives the distance
to its surface; `lump.shape` samples them all on a grid.
"""
import numpy as np

from .chance import chance, noise
from .curves import Curve
from .ops import simplify
from .shape import Shape, aiming, rotation, unit, vec


class Solid:
    """Something with an inside. `f(points)` is the distance to its surface, negative inside."""

    def __init__(self, f, low, high):
        self.f, self.low, self.high = f, vec(low), vec(high)

    def move(self, *by) -> 'Solid':
        by = vec(*by)
        return Solid(lambda p: self.f(p - by), self.low + by, self.high + by)

    def turn(self, x=0.0, y=0.0, z=0.0) -> 'Solid':
        return self._turned(rotation(x, y, z))

    def aim(self, towards, up=None) -> 'Solid':
        return self._turned(aiming(towards, up))

    def _turned(self, m) -> 'Solid':
        corners = np.array([[(self.low, self.high)[i][0], (self.low, self.high)[j][1], (self.low, self.high)[k][2]]
                            for i in (0, 1) for j in (0, 1) for k in (0, 1)]) @ m.T
        return Solid(lambda p: self.f(p @ m), corners.min(0), corners.max(0))

    def flip(self, axis='x') -> 'Solid':
        s = np.array([-1.0 if a == axis else 1.0 for a in 'xyz'])
        a, b = self.low * s, self.high * s
        return Solid(lambda p: self.f(p * s), np.minimum(a, b), np.maximum(a, b))


# --- simple solids -----------------------------------------------------------------------------------

def blob(at, r, tall=None, deep=None) -> Solid:
    """A ball, or an egg with three radii (across, tall, deep)."""
    k = vec(r, tall or r, deep or tall or r)
    at = vec(at)

    def f(p):
        q = (p - at) / k
        a, b = np.linalg.norm(q, axis=1), np.linalg.norm(q / k, axis=1)
        return np.where(b > 1e-9, a * (a - 1) / np.maximum(b, 1e-9), -k.min())
    return Solid(f, at - k, at + k)


def rod(a, b, r: float, r2=None, flat=False) -> Solid:
    """From one point to another with round ends, thinner or thicker at the second. `flat` cuts the
    ends off square."""
    a, b = vec(a), vec(b)
    r2 = r if r2 is None else r2
    axis = b - a
    length = np.linalg.norm(axis)
    way = axis / length
    big = max(r, r2)

    def f(p):
        q = p - a
        t = q @ way
        off = np.linalg.norm(q - np.outer(t, way), axis=1)
        s = np.clip(t / length, 0, 1)
        side = off - (r + (r2 - r) * s)
        if flat:
            ends = np.maximum(-t, t - length)
            return np.minimum(np.maximum(side, ends), 0) + np.hypot(np.maximum(side, 0), np.maximum(ends, 0))
        beyond = t - np.clip(t, 0, length)
        return np.hypot(off, beyond) - (r + (r2 - r) * s)
    return Solid(f, np.minimum(a, b) - big, np.maximum(a, b) + big)


def slab(x: float, y: float, z: float, r=0.002) -> Solid:
    """A box standing on y = 0 with rounded edges."""
    half = vec(x, y, z) / 2
    r = min(r, half.min() * 0.99)
    middle = vec(0, y / 2, 0)

    def f(p):
        q = np.abs(p - middle) - (half - r)
        return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
    return Solid(f, middle - half, middle + half)


def slice_of(outline, thick: float, r=0.001) -> Solid:
    """A flat outline (as for `plate`) of some thickness, standing on y = 0."""
    c = np.asarray(outline, float)

    def f(p):
        flat = _to_outline(np.stack([p[:, 0], -p[:, 2]], 1), c) + r
        up = np.abs(p[:, 1] - thick / 2) - thick / 2 + r
        return np.minimum(np.maximum(flat, up), 0) + np.hypot(np.maximum(flat, 0), np.maximum(up, 0)) - r
    return Solid(f, (c[:, 0].min(), 0, -c[:, 1].max()), (c[:, 0].max(), thick, -c[:, 1].min()))


def turned(profile, r=0.0) -> Solid:
    """A profile of (radius, height) turned round Y, listed from the bottom up along the outside."""
    c = np.asarray(profile, float)
    if c[0, 0] > 0:
        c = np.concatenate([[[0, c[0, 1]]], c])
    if c[-1, 0] > 0:
        c = np.concatenate([c, [[0, c[-1, 1]]]])
    big = c[:, 0].max()
    # Closed on the far side of the axis, so the axis itself doesn't count as a surface.
    c = np.concatenate([c, (c * [-1, 1])[::-1]])
    return Solid(lambda p: _to_outline(np.stack([np.hypot(p[:, 0], p[:, 2]), p[:, 1]], 1), c) - r,
                 (-big - r, c[:, 1].min() - r, -big - r), (big + r, c[:, 1].max() + r, big + r))


def rope(curve: Curve, r, r2=None) -> Solid:
    """A round bead along a curve: ribs, lips, sausages. May get thinner towards the end."""
    p = curve.at(curve.stations(angle=16))
    k = np.linspace(r, r if r2 is None else r2, len(p))
    rods = [rod(a, b, ra, rb) for a, b, ra, rb in zip(p, p[1:], k, k[1:])]
    big = max(k)

    def f(q):
        d = np.full(len(q), np.inf)
        for one in rods:
            d = np.minimum(d, one.f(q))
        return d
    return Solid(f, p.min(0) - big, p.max(0) + big)


def _to_outline(p: np.ndarray, c: np.ndarray) -> np.ndarray:
    d, odd = np.full(len(p), np.inf), np.zeros(len(p), bool)
    for a, b in zip(c, np.roll(c, -1, 0)):
        e, w = b - a, p - a
        length = e @ e
        if length < 1e-18:
            continue
        t = np.clip(w @ e / length, 0, 1)
        d = np.minimum(d, ((w - np.outer(t, e)) ** 2).sum(1))
        if a[1] != b[1]:
            odd ^= ((a[1] > p[:, 1]) != (b[1] > p[:, 1])) & (p[:, 0] < (b[0] - a[0]) * (p[:, 1] - a[1]) / (b[1] - a[1]) + a[0])
    return np.sqrt(d) * np.where(odd, -1, 1)


# --- melting them together ------------------------------------------------------------------------------

def lump(blend=0.003, material=None) -> 'Lump':
    return Lump(blend, material)


class Lump:
    """Solids that run together. `blend` is the usual radius of the seams and `material` (name, colour)
    what it's made of; each step may have its own of both."""

    def __init__(self, blend=0.003, material=None):
        self.blend, self.material = blend, material
        self.steps: list[tuple[str, Solid, float, tuple | None]] = []

    def add(self, *solids: Solid, r=None, material=None) -> 'Lump':
        """Puts solids on. `material` (name, colour) covers what each of them brings."""
        self.steps += [('add', s, self.blend if r is None else r, material) for s in solids]
        return self

    def cut(self, *solids: Solid, r=0.001, material=None) -> 'Lump':
        """Takes solids away; `r` rounds the edges. `material` covers the cut, such as a machined face."""
        self.steps += [('cut', s, r, material) for s in solids]
        return self

    def press(self, *lines: Curve, deep=0.0008, width=0.002) -> 'Lump':
        """Draws lines into the surface, like a modelling tool: wrinkles, lips, seams of a casting. A line
        only has to run near the surface. Below zero, `deep` raises a ridge instead."""
        for line in lines:
            bead = rope(line, width / 2)

            def f(p, bead=bead):
                t = np.clip(-bead.f(p) / (width / 2), 0, 1)
                return deep * t * t * (3 - 2 * t)
            self.steps.append(('press', Solid(f, bead.low, bead.high), 0, None))
        return self

    def both(self, axis='x') -> 'Lump':
        """Mirrors everything so far: the other half of a face or an axle."""
        self.steps += [(kind, s.flip(axis), r, m) for kind, s, r, m in list(self.steps)]
        return self

    @property
    def bounds(self) -> tuple[np.ndarray, np.ndarray]:
        added = [s for kind, s, _, _ in self.steps if kind == 'add']
        if not added:
            raise ValueError('nothing was added to this lump')
        return np.min([s.low for s in added], 0), np.max([s.high for s in added], 0)

    def _value(self, p: np.ndarray, which=False):
        """Distance at each point; with `which`, also the last step that shaped it."""
        d = np.full(len(p), 1.0)
        owner = np.full(len(p), -1)
        for i, (kind, s, r, _) in enumerate(self.steps):
            away = np.linalg.norm(np.maximum(np.maximum(s.low - p, p - s.high), 0), axis=1)
            close = away < r * 2 + 0.002
            near = np.flatnonzero(close)
            if kind == 'add':  # far off, the way to its bounds is enough to know there's nothing here
                d[~close] = np.minimum(d[~close], away[~close])
            if not len(near):
                continue
            a, b = d[near], s.f(p[near])
            if kind == 'press':
                d[near] += b
                continue
            if kind == 'cut':
                a, b = -a, b
            if which:
                owner[near[b < a]] = i
            if r > 0:
                h = np.maximum(r * 1.6 - np.abs(a - b), 0) / (r * 1.6)
                m = np.minimum(a, b) - h * h * r * 0.4
            else:
                m = np.minimum(a, b)
            d[near] = -m if kind == 'cut' else m
        return (d, owner) if which else d

    def shape(self, tris=2000, detail=None, uneven=None, seed=None) -> Shape:
        """One skin over everything. `detail` is the size of the grid it's found on, `tris` how many
        triangles are left. `uneven` is how far hands and moulds leave the surface off."""
        low, high = self.bounds
        size = float((high - low).max())
        uneven = size * 0.004 if uneven is None else uneven
        salt = int(chance('lump', size, len(self.steps), seed=seed).integers(1 << 30))
        detail = detail or max(size / 110, 0.0006)

        def value(p):
            d = self._value(p)
            return d + noise(p, size * 0.22, salt, 2) * uneven if uneven > 0 else d
        shape = _skin(value, low - detail * 2.5 - uneven, high + detail * 2.5 + uneven, detail)
        if tris and tris < shape.tris:
            shape = simplify(shape, tris / shape.tris)
        # Simplifying moved the points; put them back on the true surface and take its normal.
        for _ in range(2):
            n = _slope(value, shape.v, detail)
            shape.v -= n * np.clip(value(shape.v), -detail, detail)[:, None]
        shape.hint = _slope(value, shape.v, detail * 0.8)
        owner = self._value(shape.face_centres(), True)[1]
        shape.crease[:] = 80
        shape.project(seed=salt)
        if self.material is not None:
            shape.material(*self.material)
        for i, (_, _, _, m) in enumerate(self.steps):
            if m is not None and (owner == i).any():
                shape.material(*m, where=lambda c, n, i=i: owner == i)
        return shape


def _slope(value, p: np.ndarray, e: float) -> np.ndarray:
    return unit(np.stack([value(p + d) - value(p - d) for d in np.eye(3) * e], 1))


def _skin(value, low, high, cell: float) -> Shape:
    """The surface where a function is zero, as a net of quads (surface nets)."""
    n = np.ceil((high - low) / cell).astype(int) + 1
    if n.prod() > 12e6:
        raise ValueError(f'detail={cell:.4g} is too fine for something this big ({n.prod() / 1e6:.0f} million points)')
    # Most of the box is nowhere near the surface: look at the middles of coarse blocks first, and
    # work out single points only in blocks the surface may pass through.
    k = 8
    blocks = np.indices(-(-n // k)).reshape(3, -1).T
    half = (k - 1) * cell / 2
    rough = value(low + blocks * k * cell + half)
    d = np.empty((*(-(-n // k) * k),))
    d.reshape(*(q for m in -(-n // k) for q in (m, k)))[:] = rough.reshape(-(-n // k))[:, None, :, None, :, None]
    near = blocks[np.abs(rough) < half * 1.733 * 1.25 + cell * 2]
    inner = np.indices((k, k, k)).reshape(3, -1).T
    at = (near[:, None] * k + inner[None]).reshape(-1, 3)
    d[at[:, 0], at[:, 1], at[:, 2]] = value(low + at * cell)
    d = d[:n[0], :n[1], :n[2]]
    inside_ = d < 0
    corner = [d[i:n[0] - 1 + i, j:n[1] - 1 + j, m:n[2] - 1 + m] for i in (0, 1) for j in (0, 1) for m in (0, 1)]
    count = sum((c < 0).astype(np.int8) for c in corner)
    active = (count > 0) & (count < 8)
    ids = np.full(active.shape, -1, np.int64)
    where = np.argwhere(active)
    ids[active] = np.arange(len(where))
    values = np.stack([c[active] for c in corner], 1)
    offsets = np.array([(i, j, m) for i in (0, 1) for j in (0, 1) for m in (0, 1)], float)
    total, crossings = np.zeros((len(where), 3)), np.zeros(len(where))
    for a in range(8):
        for b in range(a + 1, 8):
            if np.abs(offsets[a] - offsets[b]).sum() != 1:
                continue
            crosses = (values[:, a] < 0) != (values[:, b] < 0)
            t = values[crosses, a] / (values[crosses, a] - values[crosses, b])
            total[crosses] += offsets[a] + (offsets[b] - offsets[a]) * t[:, None]
            crossings[crosses] += 1
    points = low + (where + total / crossings[:, None]) * cell
    quads = []
    for axis in range(3):
        b, c = (axis + 1) % 3, (axis + 2) % 3
        lo = [slice(1, n[q] - 1) for q in range(3)]
        lo[axis] = slice(0, n[axis] - 1)
        hi = list(lo)
        hi[axis] = slice(1, n[axis])
        first, second = inside_[tuple(lo)], inside_[tuple(hi)]
        for outwards, at in ((True, first & ~second), (False, ~first & second)):
            g = np.argwhere(at)
            g[:, b] += 1
            g[:, c] += 1
            around = []
            for db, dc in ((-1, -1), (0, -1), (0, 0), (-1, 0)):
                h = g.copy()
                h[:, b] += db
                h[:, c] += dc
                around.append(ids[h[:, 0], h[:, 1], h[:, 2]])
            quads.append(np.stack(around if outwards else around[::-1], 1))
    faces = np.concatenate(quads)
    faces = faces[(faces >= 0).all(1)]
    return Shape(points, np.full(len(faces), 4), faces.reshape(-1))

