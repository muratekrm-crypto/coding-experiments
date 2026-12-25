"""Small helpers for the inside of the Keklik: skins with a known outside, stitches, piping, cracks
that open in old plastic, and paint that lies on whatever is under it.

Close to the eye the triangles go into outlines and seams. Whatever is flat stays flat.
"""
import numpy as np

from lib import *
from lib.lean import face
from lib.shape import unit
from lib.solids import tidy


def skin(rows, towards=None, away=None, loop_a=False, loop_b=False, angle=50) -> Shape:
    """A sheet over rows of points that shows its face `towards` a place, or `away` from one."""
    s = Shape.grid(np.asarray(rows, float), loop_a, loop_b)
    way = np.asarray(towards if towards is not None else away, float) - s.face_centres()
    if ((s.face_vectors() * way).sum() < 0) == (towards is not None):
        s._turn_inside_out()
    return s.smooth(angle).project(seed=2)


def leaf(points, towards) -> Shape:
    """One flat piece that shows its face to a place."""
    s = Shape.from_faces(np.asarray(points, float), [np.arange(len(points))])
    if s.face_vectors()[0] @ (np.asarray(towards, float) - s.v.mean(0)) < 0:
        s._turn_inside_out()
    return s.project(seed=1)


def loft(sections, ends=True, angle=50) -> Shape:
    """A closed form through closed outlines in space, all with as many points."""
    q = np.asarray(sections, float)
    body = Shape.grid(q, False, True)
    if (body.face_vectors() * (body.face_centres() - q.reshape(-1, 3).mean(0))).sum() < 0:
        body._turn_inside_out()
    parts, k = [body], np.arange(q.shape[1])
    if ends:
        for i, j in ((0, -1), (-1, 0)):
            cap = Shape.from_faces(q[i], [k])
            if cap.face_vectors()[0] @ (q[i].mean(0) - q[j].mean(0)) < 0:
                cap._turn_inside_out()
            parts.append(cap)
    return tidy(join(parts)).smooth(angle).project(seed=2)


def stitches(points, normals, pitch=0.013, wide=0.0034, colour='wool_cream', lean=0.0, high=0.45, long=0.80) -> Shape:
    """A row of thread, a third too thick: every stitch as wide in its middle as at both ends, where it goes
    into the cloth. `lean` turns them in the seam, as a hand does that sews over an edge."""
    p, n = np.asarray(points, float), unit(np.asarray(normals, float))
    way = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    count = max(1, int(way[-1] / pitch))
    rng = chance('stitches', count, pitch, way[-1])
    at = (np.arange(count) + 0.5 + rng.normal(0, 0.06, count)) / count * way[-1]
    pick = lambda q, s: np.stack([np.interp(s, way, q[:, i]) for i in range(3)], 1)
    mid, up = pick(p, at), unit(pick(n, at))
    ahead = unit(pick(p, np.minimum(at + 0.002, way[-1])) - pick(p, np.maximum(at - 0.002, 0)))
    side = unit(np.cross(up, ahead))
    a = np.radians(lean + rng.normal(0, 4, count))[:, None]
    ahead, side = ahead * np.cos(a) + side * np.sin(a), side * np.cos(a) - ahead * np.sin(a)
    half = pitch * long / 2 * (1 + rng.normal(0, 0.06, count))[:, None]
    ring_ = [(-1, 0), (-0.78, 1), (0.78, 1), (1, 0), (0.78, -1), (-0.78, -1)]
    v = np.stack([mid + ahead * half * x + side * wide / 2 * y + up * wide * (high if y else -0.15) for x, y in ring_], 1)
    k = np.arange(count) * 6
    faces = np.concatenate([np.stack([k + i for i in f], 1) for f in ((0, 1, 5), (1, 2, 5), (2, 4, 5), (2, 3, 4))])
    s = Shape.from_faces(v.reshape(-1, 3), faces)
    if (s.face_vectors() * np.tile(up, (4, 1))).sum() < 0:
        s._turn_inside_out()
    # Round to the eye, though it is flat.
    s.hint = np.stack([unit(up + ahead * 0.8 * x * (y == 0) + side * 0.9 * y) for x, y in ring_], 1).reshape(-1, 3)
    return s.smooth(180).project(seed=5).material('rope', colour).wear(bare=0)


def piping(points, r: float, colour, sides=5, closed=False, step=0.05, angle=24) -> Shape:
    """A cord sewn into a seam."""
    line = Curve(np.asarray(points, float), closed)
    return tube(line, r, sides=sides, step=step, angle=angle).material(*colour)


class Skin:
    """Any surface given as a function of flat drawings: `f(q) -> places`, one row per point. Things that
    are drawn flat are laid onto it: `up` is which way the outside looks there."""

    def __init__(self, f, up):
        self.f, self.up = f, np.asarray(up, float)

    def lift(self, q) -> tuple[np.ndarray, np.ndarray]:
        q, e = np.asarray(q, float), 1e-4
        p = self.f(q)
        n = unit(np.cross(self.f(q + [e, 0]) - p, self.f(q + [0, e]) - p))
        return p, np.where((n @ self.up)[:, None] < 0, -n, n)

    def drape(self, shape: Shape, a=0.0, b=0.0, out=0.0) -> Shape:
        """Lays something flat (lying on y = 0, to be read from above) down with its middle at (a, b)."""
        q = np.stack([shape.v[:, 0] + a, -shape.v[:, 2] + b], 1)
        p, n = self.lift(q)
        shape.v = p + n * (shape.v[:, 1] + out)[:, None]
        shape.hint = np.where((shape.hint * shape.hint).sum(1)[:, None] > 0.5, n, shape.hint)
        # Where the drawing runs the other way round than its outside, everything on it would be inside out.
        e = 1e-4
        if (np.cross(self.f(q[:1] + [e, 0]) - self.f(q[:1]), self.f(q[:1] + [0, e]) - self.f(q[:1]))[0] * n[0]).sum() < 0:
            shape._turn_inside_out()
        return shape


def crack(points, wide: float, seed=1, inside=('sponge', 'mustard'), dark=('rubber', 'soot')) -> Shape:
    """A split in old vinyl, lying flat: it gapes in the middle, its edges have curled up and gone pale,
    and the foam looks out."""
    rng = chance('crack', len(points), wide, seed=seed)
    p = np.asarray(points, float)
    way = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    t = np.linspace(0, 1, max(6, int(way[-1] / 0.010)))
    q = np.stack([np.interp(t * way[-1], way, p[:, i]) for i in range(2)], 1)
    ahead = unit(np.gradient(q, axis=0))
    side = np.stack([-ahead[:, 1], ahead[:, 0]], 1)
    q = q + side * (rng.normal(0, 0.30, len(t)) * wide * np.sin(np.pi * t))[:, None]
    open_ = np.sin(np.pi * np.clip(t, 0, 1)) ** 0.7 * wide / 2 * rng.uniform(0.65, 1.2, len(t))
    line = lambda k, y: np.column_stack([(q + side * (open_ * k)[:, None])[:, 0], np.full(len(t), y), -(q + side * (open_ * k)[:, None])[:, 1]])
    lips = [skin(np.stack([line(s * 2.3, 0.0), line(s * 1.35, wide * 0.24), line(s * 0.95, wide * 0.20), line(s * 0.80, 0.0002)]), towards=(0, 9, 0), angle=70).material('vinyl', 'grey_dark', -0.5)
            for s in (-1, 1)]
    bed = skin(np.stack([line(-0.86, 0.0004), line(-0.45, 0.0005), line(0.45, 0.0005), line(0.86, 0.0004)]), towards=(0, 9, 0))
    bed.material(*dark).material(*inside, where=lambda c, n: _inner(c, q))
    return join(*lips, bed).wear(bare=0.6)


def _inner(c, q) -> np.ndarray:
    d = np.sqrt(((c[:, None, [0, 2]] * [1, -1] - q[None]) ** 2).sum(2)).min(1)
    return d < np.quantile(d, 0.45)


def eye(r: float, sides=14, back=False) -> Shape:
    """Blue glass against the evil eye, lying on its back: four drops of glass, one on the other. One that hangs
    has the same on its `back`: it turns."""
    k = r / 0.02
    rows = [([(r * 0.92, 0.0 if back else -0.0016 * k), (r, 0.0014 * k), (r * 0.80, 0.0042 * k), (0, 0.0050 * k)], 'blue'),
            ([(r * 0.62, 0.0046 * k), (r * 0.54, 0.0060 * k), (0, 0.0064 * k)], 'white'),
            ([(r * 0.42, 0.0060 * k), (r * 0.36, 0.0072 * k), (0, 0.0075 * k)], 'blue_pale'),
            ([(r * 0.21, 0.0072 * k), (r * 0.17, 0.0083 * k), (0, 0.0086 * k)], 'oil_black')]
    one = join([lathe(p, 0, max(8, sides if i == 0 else round(sides * (0.72 - 0.12 * i))), wobble=0).smooth(70).material('lens', c, 0.3, clean=True) for i, (p, c) in enumerate(rows)])
    return join(one, one.copy().turn(z=180)) if back else one


def flat(outline, colour, y=0.0, craft='paper', **more) -> Shape:
    """Print, paint or paper: only what one sees of it from above."""
    return face(outline, y).wear(bare=0).material(craft, colour, **more)


def strip(a: float, b: float, r0: float, r1: float, colour, y=0.0, step=12, craft='paper') -> Shape:
    """A piece of a ring on a dial, between two angles clockwise from the top."""
    t = np.radians(np.linspace(a, b, max(2, int(abs(b - a) / step) + 1)))
    way = np.stack([np.sin(t), 0 * t, -np.cos(t)], 1)
    return skin(np.stack([way * r0, way * r1]) + [0, y, 0], towards=(0, 9, 0)).wear(bare=0).material(craft, colour)


def tick(a: float, r0: float, r1: float, wide: float, colour='ink', y=0.0) -> Shape:
    """A mark on a dial, `a` degrees clockwise from the top."""
    s = Shape.from_faces([(-wide / 2, y, -r0), (wide / 2, y, -r0), (wide / 2 * 0.85, y, -r1), (-wide / 2 * 0.85, y, -r1)], [(3, 2, 1, 0)])
    return s.project().wear(bare=0).material('paper', colour).turn(y=-a)


def stack(*rows, steps=2, ends=True, angle=40) -> Shape:
    """A form lying on y = 0 out of rounded rectangles, one over the other: (wide, deep, corner, height)."""
    q = []
    for w, h, r, y in rows:
        p = rounded([(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)], r, steps)
        q.append(np.column_stack([p[:, 0], np.full(len(p), y), -p[:, 1]]))
    return loft(q, ends, angle)
