"""Shape: a mesh as plain numpy arrays, with everything the pack needs to know about it.

Metres, Y up, car nose towards -Z: the game's own axes, everywhere, also in previews.
Methods change the shape and return it, so they can be chained. `copy()` makes another one.
"""
import numpy as np

from . import style
from .chance import chance, noise, noise3

AXES = {'x': 0, 'y': 1, 'z': 2}
SMOOTH = 50.0  # degrees; two neighbouring faces that differ by less are shaded as one surface

# Numbers per point, with their neutral value. The last three scale what `finish` adds by itself.
POINT = {'bare': 0.0, 'dirt': 0.0, 'wet': 0.0, 'open': 1.0, 'auto_bare': 1.0, 'auto_dirt': 1.0, 'hue': 0.0}


def vec(*value) -> np.ndarray:
    if len(value) == 1:
        value = value[0]
    return np.asarray(value, float)


def unit(v: np.ndarray) -> np.ndarray:
    v = np.asarray(v, float)
    length = np.linalg.norm(v, axis=-1, keepdims=True)
    return v / np.where(length > 1e-12, length, 1)


def direction(d) -> np.ndarray:
    """'x', '-z' or any three numbers."""
    if isinstance(d, str):
        out = np.zeros(3)
        out[AXES[d.lstrip('+-')]] = -1 if d[0] == '-' else 1
        return out
    return unit(vec(d))


def rotation(x=0.0, y=0.0, z=0.0) -> np.ndarray:
    """Turns about X, then Y, then Z, in degrees."""
    a, b, c = np.radians([x, y, z])
    rx = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])
    ry = np.array([[np.cos(b), 0, np.sin(b)], [0, 1, 0], [-np.sin(b), 0, np.cos(b)]])
    rz = np.array([[np.cos(c), -np.sin(c), 0], [np.sin(c), np.cos(c), 0], [0, 0, 1]])
    return rz @ ry @ rx


def about(axis, degrees: float) -> np.ndarray:
    k, a = direction(axis), np.radians(degrees)
    cross = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    return np.eye(3) + np.sin(a) * cross + (1 - np.cos(a)) * cross @ cross


def aiming(towards, up=None) -> np.ndarray:
    """Turns +Y towards a direction, and what lay towards -Z (the top of a text) towards `up`."""
    y = direction(towards)
    hint = direction(up) if up is not None else vec(0, 1, 0)
    if abs(y @ hint) > 0.999:
        hint = vec(0, 0, -1) if abs(y[2]) < 0.9 else vec(0, 1, 0)
    top = unit(hint - y * (y @ hint))
    return np.stack([np.cross(y, -top), y, -top], 1)


class Shape:
    def __init__(self, v, counts, corners, uv=None):
        self.v = np.asarray(v, float).reshape(-1, 3)
        self.counts = np.asarray(counts, np.int32)      # corners per face
        self.corners = np.asarray(corners, np.int32)    # point of each corner
        self.uv = np.zeros((len(self.corners), 2)) if uv is None else np.asarray(uv, float)
        self.uv1 = None                                 # unique coordinates, only if asked for
        self.surface = np.full(len(self.counts), -1, np.int32)
        self.crease = np.full(len(self.counts), SMOOTH)
        self.hint = np.zeros_like(self.v)               # the true normal, where the maker knows it
        self.point = {k: np.full(len(self.v), d) for k, d in POINT.items()}
        self.bones: list[str] = []
        self.weights = None                             # points × bones

    # --- making ---------------------------------------------------------------------------------

    @staticmethod
    def from_faces(v, faces, uv=None) -> 'Shape':
        return Shape(v, [len(f) for f in faces], [i for f in faces for i in f], uv)

    @staticmethod
    def grid(p: np.ndarray, loop_a=False, loop_b=False, uv: np.ndarray | None = None) -> 'Shape':
        """Skin over rows × columns of points; it faces a × b. `uv` has one more row or column
        where the grid closes, so a texture can run round it without a jump."""
        a, b = p.shape[:2]
        na, nb = a - (not loop_a), b - (not loop_b)
        i, j = np.meshgrid(np.arange(na), np.arange(nb), indexing='ij')
        quad = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
        corners = np.stack([(r % a) * b + c % b for r, c in quad], -1).reshape(-1)
        if uv is None:
            uv = grid_uv(p, loop_a, loop_b)
        return Shape(p.reshape(-1, 3), np.full(na * nb, 4), corners,
                     np.stack([uv[r, c] for r, c in quad], 2).reshape(-1, 2))

    def copy(self) -> 'Shape':
        new = Shape(self.v.copy(), self.counts.copy(), self.corners.copy(), self.uv.copy())
        new.uv1 = None if self.uv1 is None else self.uv1.copy()
        new.surface, new.crease, new.hint = self.surface.copy(), self.crease.copy(), self.hint.copy()
        new.point = {k: a.copy() for k, a in self.point.items()}
        new.bones = list(self.bones)
        new.weights = None if self.weights is None else self.weights.copy()
        return new

    def __add__(self, other: 'Shape') -> 'Shape':
        return join(self, other)

    # --- measuring ------------------------------------------------------------------------------

    @property
    def starts(self) -> np.ndarray:
        return np.concatenate([[0], np.cumsum(self.counts)[:-1]]).astype(np.int64)

    @property
    def face_of_corner(self) -> np.ndarray:
        return np.repeat(np.arange(len(self.counts)), self.counts)

    @property
    def tris(self) -> int:
        return int((self.counts - 2).sum())

    @property
    def low(self) -> np.ndarray:
        return self.v.min(0)

    @property
    def high(self) -> np.ndarray:
        return self.v.max(0)

    @property
    def size(self) -> np.ndarray:
        return self.high - self.low

    @property
    def middle(self) -> np.ndarray:
        return (self.high + self.low) / 2

    def _next_corner(self) -> np.ndarray:
        n = np.arange(1, len(self.corners) + 1)
        starts = self.starts
        n[starts + self.counts - 1] = starts
        return n

    def face_vectors(self) -> np.ndarray:
        """Normal times twice the area of each face."""
        if not len(self.counts):
            return np.zeros((0, 3))
        p = self.v[self.corners] - np.repeat(self.v[self.corners[self.starts]], self.counts, 0)
        return np.add.reduceat(np.cross(p, p[self._next_corner()]), self.starts, 0)

    def face_normals(self) -> np.ndarray:
        return unit(self.face_vectors())

    def face_centres(self) -> np.ndarray:
        return np.add.reduceat(self.v[self.corners], self.starts, 0) / self.counts[:, None]

    def point_normals(self) -> np.ndarray:
        out = np.zeros_like(self.v)
        np.add.at(out, self.corners, np.repeat(self.face_vectors(), self.counts, 0))
        known = np.einsum('ij,ij->i', self.hint, self.hint) > 0.5
        return np.where(known[:, None], self.hint, unit(out))

    # --- placing --------------------------------------------------------------------------------

    def transform(self, m: np.ndarray, offset=(0, 0, 0)) -> 'Shape':
        m = np.asarray(m, float)
        det = np.linalg.det(m)
        self.v = self.v @ m.T + vec(offset)
        self.hint = unit(self.hint @ np.linalg.inv(m))
        if det < 0:
            self._turn_inside_out()
        return self

    def _turn_inside_out(self) -> None:
        starts, face = self.starts, self.face_of_corner
        order = starts[face] + self.counts[face] - 1 - (np.arange(len(face)) - starts[face])
        self.corners, self.uv = self.corners[order], self.uv[order]
        if self.uv1 is not None:
            self.uv1 = self.uv1[order]

    def move(self, *by) -> 'Shape':
        self.v = self.v + vec(*by)
        return self

    def turn(self, x=0.0, y=0.0, z=0.0, at=(0, 0, 0)) -> 'Shape':
        """Turns about X, then Y, then Z, in degrees, around the point `at`."""
        r, at = rotation(x, y, z), vec(at)
        return self.transform(r, at - r @ at)

    def turn_about(self, axis, degrees: float, at=(0, 0, 0)) -> 'Shape':
        r, at = about(axis, degrees), vec(at)
        return self.transform(r, at - r @ at)

    def aim(self, towards, up=None) -> 'Shape':
        """Points the +Y of the shape towards a direction; the top of plates and texts goes up."""
        return self.transform(aiming(towards, up))

    def scale(self, *by, at=(0, 0, 0)) -> 'Shape':
        by = vec(*by) * np.ones(3)
        at = vec(at)
        self.uv = self.uv * np.abs(np.prod(by)) ** (1 / 3)
        return self.transform(np.diag(by), at - by * at)

    def centre(self, axes='xyz') -> 'Shape':
        return self.move([-self.middle[i] if a in axes else 0 for a, i in AXES.items()])

    def stand(self, y=0.0) -> 'Shape':
        """Puts the lowest point on a height."""
        return self.move(0, y - self.low[1], 0)

    def rest(self, on: 'Shape', sink=0.0002) -> 'Shape':
        """Lowers the shape from above until it lies on another one, `sink` metres deep."""
        from .ops import gap
        self.move(0, on.high[1] - self.low[1] + 0.01, 0)
        return self.move(0, -gap(self, on) - sink, 0)

    def flip(self, axis='x', at=0.0) -> 'Shape':
        """The mirror image."""
        by = np.ones(3)
        by[AXES[axis]] = -1
        offset = np.zeros(3)
        offset[AXES[axis]] = 2 * at
        return self.transform(np.diag(by), offset)

    def mirror(self, axis='x', at=0.0) -> 'Shape':
        """The shape and its mirror image together."""
        return self._become(join(self, self.copy().flip(axis, at)))

    # --- bending ---------------------------------------------------------------------------------

    def warp(self, f) -> 'Shape':
        """Moves every point by `f(points) -> points`. Known normals follow the bend."""
        known = np.einsum('ij,ij->i', self.hint, self.hint) > 0.5
        if known.any():
            p, n = self.v[known], self.hint[known]
            side = unit(np.cross(n, np.where(np.abs(n[:, :1]) < 0.9, [[1.0, 0, 0]], [[0, 1.0, 0]])))
            e = 1e-4
            here = f(p)
            self.hint[known] = unit(np.cross(f(p + side * e) - here, f(p + np.cross(n, side) * e) - here))
        self.v = np.asarray(f(self.v), float)
        return self

    def wobble(self, amount=None, size=None, seed=None) -> 'Shape':
        """Slow, low bumps, so that no line is ruler-straight. `amount` in metres."""
        longest = float(self.size.max())
        amount = longest * 0.004 if amount is None else amount
        size = max(longest * 0.6, 1e-3) if size is None else size
        salt = int(chance('wobble', amount, size, len(self.v), seed=seed).integers(1 << 30))
        return self.warp(lambda p: p + noise3(p, size, salt) * amount)

    def dent(self, at, r: float, depth: float, towards=None) -> 'Shape':
        """Knocks a hollow with a slightly raised rim that gets rubbed. Needs points there: see `dense`."""
        at = vec(at)
        if towards is None:
            towards = -unit(self.point_normals()[np.argsort(((self.v - at) ** 2).sum(1))[:6]].sum(0))
        way = direction(towards)

        def push(p):
            d = np.linalg.norm(p - at, axis=1) / r
            hollow = np.clip(1 - d * d, 0, 1) ** 1.3  # sheet metal folds at the edge of a dent
            rim = np.exp(-((d - 1.1) / 0.18) ** 2) * 0.12
            return p + way * ((hollow - rim) * depth)[:, None]

        d = np.linalg.norm(self.v - at, axis=1) / r
        self.point['bare'] = np.maximum(self.point['bare'], 0.25 * np.exp(-((d - 0.95) / 0.2) ** 2))
        return self.warp(push)

    def sag(self, amount: float, axis=None) -> 'Shape':
        """The middle hangs down, the ends stay."""
        a = AXES[axis] if axis else (0 if self.size[0] >= self.size[2] else 2)
        low, span = self.low[a], max(self.size[a], 1e-9)

        def hang(p):
            t = np.clip((p[:, a] - low) / span, 0, 1) * 2 - 1
            return p - np.outer((1 - t * t) * amount, [0, 1, 0])
        return self.warp(hang)

    def taper(self, end: float, axis='y', start=1.0) -> 'Shape':
        """Narrows (or widens) from `start` at the low end of the axis to `end` at the high end."""
        a, middle = AXES[axis], self.middle
        low, span = self.low[a], max(self.size[a], 1e-9)

        def f(p):
            t = np.clip((p[:, a] - low) / span, 0, 1)
            k = (start + (end - start) * t)[:, None] * np.ones(3)
            k[:, a] = 1
            return middle + (p - middle) * k
        return self.warp(f)

    def twist(self, degrees: float, axis='y') -> 'Shape':
        a, middle = AXES[axis], self.middle
        b, c = (a + 1) % 3, (a + 2) % 3
        low, span = self.low[a], max(self.size[a], 1e-9)

        def f(p):
            t = np.radians(degrees) * ((p[:, a] - low) / span - 0.5)
            q = p.copy()
            x, y = p[:, b] - middle[b], p[:, c] - middle[c]
            q[:, b] = middle[b] + x * np.cos(t) - y * np.sin(t)
            q[:, c] = middle[c] + x * np.sin(t) + y * np.cos(t)
            return q
        return self.warp(f)

    def bend(self, degrees: float, along='x', towards='y', at=0.0, r=0.01) -> 'Shape':
        """Folds like sheet metal: everything beyond `at` on the axis `along` turns towards another
        axis around a bend of inner radius `r`. Cuts the rows of points it needs by itself."""
        a, b = AXES[along.lstrip('-')], direction(towards)
        s = -1.0 if along[0] == '-' else 1.0
        angle = np.radians(degrees)
        run = r * angle
        steps = max(2, int(np.ceil(degrees / 22)))
        self.slice(along.lstrip('-'), [at + s * run * i / steps for i in range(steps + 1)])
        ahead = np.zeros(3)
        ahead[a] = s
        high = float((self.v @ b).max())  # the inside of the bend keeps its length

        def f(p):
            t = (p[:, a] - at) * s
            h = p @ b - high
            part = np.clip(t / max(run, 1e-9), 0, 1) * angle
            rest = np.maximum(t - run, 0)
            radius = r - h
            along_new = np.where(t <= 0, t, radius * np.sin(part) + rest * np.cos(part))
            up_new = np.where(t <= 0, h, r - radius * np.cos(part) + rest * np.sin(part))
            return p + np.outer(along_new - t, ahead) + np.outer(up_new - h, b)
        return self.warp(f)

    def press(self, y=0.0, bulge=0.5, reach=None) -> 'Shape':
        """Sets the shape down on a height: what would go through is flattened and swells sideways."""
        lowest, middle = self.low[1], self.middle
        depth = max(0.0, y - lowest)
        reach = reach or max(depth * 4, 1e-6)

        def f(p):
            q = p.copy()
            t = np.clip(1 - (p[:, 1] - lowest) / reach, 0, 1)
            out = unit((p - middle) * [1, 0, 1])
            q += out * (t * t * depth * bulge)[:, None]
            q[:, 1] = np.maximum(q[:, 1], y)
            return q
        self.hint[self.v[:, 1] < y] = 0
        return self.warp(f)

    def crumple(self, amount: float, size: float, seed=None) -> 'Shape':
        """Sharp little ridges, for foil, paper and thin card."""
        salt = int(chance('crumple', amount, size, seed=seed).integers(1 << 30))
        n = self.point_normals()
        ridge = 1 - 2 * np.abs(noise(self.v, size, salt, 2))
        self.hint[:] = 0
        self.v = self.v + n * (ridge * amount)[:, None]
        return self

    # --- surface ---------------------------------------------------------------------------------

    def material(self, name: str, colour: str, shine=0.0, *, glow=False, clean=False, strokes=False,
                 where=None) -> 'Shape':
        """Names what the faces are made of. `shine` -1..1 is duller or shinier than usual.
        `where` picks faces: a mask, or any function of (centres, normals)."""
        s = style.surface(name, colour, shine, glow * style.GLOW | clean * style.CLEAN | strokes * style.STROKES)
        if where is None:
            self.surface[:] = s
        else:
            self.surface[np.asarray(where(self.face_centres(), self.face_normals()), float) > 0.5] = s
        return self

    def paint(self, what: str, value, mode='max') -> 'Shape':
        """Adds bare metal ('bare'), 'dirt', oil ('wet') or closes corners ('open') by hand.
        `value` is a number, a mask, or a function of (points, normals) giving 0..1."""
        if what not in POINT:
            raise ValueError(f"paint knows {', '.join(POINT)}, not '{what}'")
        new = value(self.v, self.point_normals()) if callable(value) else np.full(len(self.v), float(value))
        old = self.point[what]
        self.point[what] = {'max': np.maximum, 'min': np.minimum, 'add': np.add, 'mul': np.multiply,
                            'set': lambda _, n: n}[mode](old, new)
        return self

    def wear(self, bare=None, dirt=None) -> 'Shape':
        """How much of the automatic wear this shape gets: 0 none, 1 usual, 2 a lot."""
        if bare is not None:
            self.point['auto_bare'][:] = bare
        if dirt is not None:
            self.point['auto_dirt'][:] = dirt
        return self

    def smooth(self, degrees: float) -> 'Shape':
        """Edges sharper than this show as edges. 0 gives flat faces, 180 none at all."""
        self.crease[:] = degrees
        return self

    def project(self, grain=None, seed=None) -> 'Shape':
        """New detail coordinates in metres, seen from six sides. V runs along the grain, which is
        the longest side unless you name an axis."""
        order = np.argsort(self.size)[::-1]
        g = AXES[grain] if grain else order[0]
        second = next(a for a in order if a != g)
        third = 3 - g - second
        n = np.abs(self.face_normals())
        # A little bias keeps rounded edges on the bigger side instead of flickering between two.
        side = np.argmax(n * (1 + 0.02 * np.eye(3)[np.argsort(self.size)[0]]), 1)
        u_axis, v_axis = np.empty(len(side), int), np.empty(len(side), int)
        for s, u, v in ((g, third, second), (second, third, g), (third, second, g)):
            u_axis[side == s], v_axis[side == s] = u, v
        p, f = self.v[self.corners], self.face_of_corner
        at = np.arange(len(f))
        shift = chance('grain', self.size, seed=seed).random(2) * 0.5
        self.uv = np.stack([p[at, u_axis[f]], p[at, v_axis[f]]], 1) + shift
        return self

    # --- the operations that need Blender live in ops.py; these are their short forms -------------

    def cut(self, tool: 'Shape', r=0.0) -> 'Shape':
        """Takes the other shape away. `r` rounds the edges this leaves."""
        from .ops import boolean
        return self._become(boolean(self, tool, 'cut', r))

    def fuse(self, tool: 'Shape', r=0.0) -> 'Shape':
        """Makes one skin of two closed shapes. `r` rounds the seam."""
        from .ops import boolean
        return self._become(boolean(self, tool, 'fuse', r))

    def keep(self, tool: 'Shape', r=0.0) -> 'Shape':
        """Keeps only what lies inside the other shape."""
        from .ops import boolean
        return self._become(boolean(self, tool, 'keep', r))

    def bevel(self, r: float, angle=30.0, steps=2) -> 'Shape':
        """Rounds every edge sharper than `angle`."""
        from .ops import bevel
        return self._become(bevel(self, r, angle, steps))

    def subdivide(self, times=1, smooth=True) -> 'Shape':
        from .ops import subdivide
        return self._become(subdivide(self, times, smooth))

    def slice(self, axis: str, places) -> 'Shape':
        """Adds rows of points where planes cross the shape, without changing how it looks."""
        from .ops import slice_at
        return self._become(slice_at(self, AXES[axis], places))

    def dense(self, step: float) -> 'Shape':
        """Adds points until none is further than about `step` from the next, for dents and masks."""
        for axis, a in AXES.items():
            count = int(np.ceil(self.size[a] / step))
            if count > 1:
                self.slice(axis, self.low[a] + self.size[a] * np.arange(1, count) / count)
        return self

    def thicken(self, thickness: float) -> 'Shape':
        """Gives an open skin a back side, inwards."""
        from .ops import thicken
        return self._become(thicken(self, thickness))

    def simplify(self, share: float) -> 'Shape':
        """Fewer triangles: `share` of what there is."""
        from .ops import simplify
        return self._become(simplify(self, share))

    def chip(self, count: int, size: float, seed=None, where=None) -> 'Shape':
        """Knocks crumbs off the outer edges and leaves them bare."""
        from .ops import chip
        return self._become(chip(self, count, size, seed, where))

    def unwrap(self, margin=0.01) -> 'Shape':
        """Gives every face its own place in 0..1 (`uv1`), for baked light or painted pictures."""
        from .ops import unwrap
        return self._become(unwrap(self, margin))

    def _become(self, other: 'Shape') -> 'Shape':
        self.__dict__.update(other.__dict__)
        return self


def grid_uv(p: np.ndarray, loop_a: bool, loop_b: bool) -> np.ndarray:
    """Metres along both directions of a grid: U across (b), V along (a)."""
    q = np.concatenate([p, p[:1]], 0) if loop_a else p
    q = np.concatenate([q, q[:, :1]], 1) if loop_b else q
    along = np.linalg.norm(np.diff(q, axis=0), axis=2).mean(1)
    across = np.linalg.norm(np.diff(q, axis=1), axis=2)
    # The widest row sets the width, so a cone doesn't squeeze its texture to nothing.
    across = across[np.argmax(across.sum(1))]
    v = np.concatenate([[0], np.cumsum(along)])
    u = np.concatenate([[0], np.cumsum(across)])
    return np.stack(np.broadcast_arrays(u[None, :], v[:, None]), -1)


def join(*shapes) -> Shape:
    """One shape out of many. Nothing is welded."""
    flat = [s for item in shapes for s in (item if isinstance(item, (list, tuple)) else [item])]
    if not flat:
        raise ValueError('join needs at least one shape')
    offsets = np.cumsum([0] + [len(s.v) for s in flat[:-1]])
    new = Shape(np.concatenate([s.v for s in flat]), np.concatenate([s.counts for s in flat]),
                np.concatenate([s.corners + o for s, o in zip(flat, offsets)]),
                np.concatenate([s.uv for s in flat]))
    new.surface = np.concatenate([s.surface for s in flat])
    new.crease = np.concatenate([s.crease for s in flat])
    new.hint = np.concatenate([s.hint for s in flat])
    new.point = {k: np.concatenate([s.point[k] for s in flat]) for k in POINT}
    if all(s.uv1 is not None for s in flat):
        new.uv1 = np.concatenate([s.uv1 for s in flat])
    if any(s.weights is not None for s in flat):
        new.bones = list(dict.fromkeys(b for s in flat for b in s.bones))
        new.weights = np.zeros((len(new.v), len(new.bones)))
        for s, o in zip(flat, offsets):
            for i, b in enumerate(s.bones):
                new.weights[o:o + len(s.v), new.bones.index(b)] = s.weights[:, i]
    return new
