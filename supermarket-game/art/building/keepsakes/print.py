"""Print on old tins and paper: flat shapes one above the other, on a flat front or round a drum.

A `Print` is drawn in metres on a sheet: u to the right, v up, 0 in the middle of the front. `flat` lays it on a surface that
looks to the front, `round_` wraps it round a turned thing with as many sides as that has, so that it lies on them exactly."""
import functools

from furniture.common import *
from kit import *
from kit.mesh import triangulate
from kit.shapes import _convex

LAYER = 0.00035                                # each colour lies so far above the one before


def grown(by):
    """The whole piece larger than it was drawn. What is looked at from below and from afar has to be, as the goods are."""
    def wrap(fn):
        @functools.wraps(fn)
        def draw(p):
            fn(p)
            p.parts = [q.scale(by) for q in p.parts]
        return draw
    return wrap


def heavier(part, by):
    """Letters with thicker strokes: every edge of a flat part moves out by so many metres. For what has to be read from a step away."""
    key = lambda v: (round(v[0], 6), round(v[2], 6))
    edges = {}
    for f in part.f:
        ring_ = [key(part.v[i]) for i in f.i]
        for a, b in zip(ring_, ring_[1:] + ring_[:1]):
            edges[(a, b)] = 1
    out = {}
    for a, b in edges:
        if (b, a) in edges or a == b:
            continue
        n = math.dist(a, b)
        side = ((b[1] - a[1]) / n, (a[0] - b[0]) / n)
        for end in (a, b):
            out.setdefault(end, []).append(side)
    moved = []
    for v in part.v:
        sides = out.get(key(v))
        if not sides:
            moved.append(v)
            continue
        x, z = sum(q[0] for q in sides), sum(q[1] for q in sides)
        n = math.hypot(x, z) or 1.0
        moved.append((v[0] + x / n * by, v[1], v[2] + z / n * by))
    part.v = moved
    return part


class Print:
    def __init__(self):
        self.shapes = []                       # (convex polygon, material, slot, layer, dim)
        self.layer = 0

    def shape(self, points, mat, slot=0, dim=1.0, name="print"):
        """Counter-clockwise or not, convex or not. A new layer."""
        self.layer += 1
        self._put([tuple(map(float, q[:2])) for q in points], mat, slot, dim, name)
        return self

    def _put(self, q, mat, slot, dim, name):
        if sum(q[k - 1][0] * q[k][1] - q[k][0] * q[k - 1][1] for k in range(len(q))) < 0:
            q = q[::-1]
        for tri in [range(len(q))] if _convex(q) else triangulate([(a, b, 0.0) for a, b in q], (0.0, 0.0, 1.0)):
            self.shapes.append(([q[k] for k in tri], mat, slot, self.layer, dim, name))

    def box(self, u, v, mat, slot=0, **kw):
        return self.shape([(u[0], v[0]), (u[1], v[0]), (u[1], v[1]), (u[0], v[1])], mat, slot, **kw)

    def disc(self, u, v, r, mat, slot=0, n=14, tall=1.0, **kw):
        n = n if near() else max(6, n // 2)
        return self.shape([(u + r * math.cos(2 * math.pi * (k + 0.5) / n), v + r * tall * math.sin(2 * math.pi * (k + 0.5) / n)) for k in range(n)], mat, slot, **kw)

    def many(self, polygons, mat, slot=0, dim=1.0, name="print"):
        """Shapes that do not cover each other: one layer for all."""
        self.layer += 1
        for q in polygons:
            self._put([tuple(map(float, c[:2])) for c in q], mat, slot, dim, name)
        return self

    def rays(self, u, v, r0, r1, n, mat, slot=0, start=0.0, share=0.5, arc_=360.0, clip=None, **kw):
        """Beams round a point, as the sun on a box of matches has them."""
        out = []
        for k in range(n):
            a, b = (math.radians(start + arc_ * (k + s * share / 2) / n) for s in (-1, 1))
            q = [(u + r * math.cos(t), v + r * math.sin(t)) for r, t in ((r0, a), (r1, a), (r1, b), (r0, b))]
            if clip:
                q = _cut(q, clip)
            if len(q) > 2:
                out.append(q)
        return self.many(out, mat, slot, **kw)

    def ring(self, u, v, r, wide, mat, slot=0, n=16, tall=1.0, **kw):
        n = n if near() else max(7, n // 2)
        p = [(math.cos(2 * math.pi * k / n), math.sin(2 * math.pi * k / n)) for k in range(n + 1)]
        return self.many([[(u + r_ * a, v + r_ * tall * b) for r_, (a, b) in ((r, p[k]), (r, p[k + 1]), (r - wide, p[k + 1]), (r - wide, p[k]))] for k in range(n)], mat, slot, **kw)

    def text(self, words, u, v, height, mat, slot=0, face="caprasimo", fine=0.05, width=None, both=False, bold=0.0, name="text"):
        """both: also from afar, where most lines are only a stripe or nothing. bold: metres by which the strokes grow on every side."""
        if not near() and not both:
            return self
        self.layer += 1
        part = letters(words, u, v, 0.0, height, "enamel_ink", face=face, fine=fine, width=width)
        if bold:
            heavier(part, bold)
        for f in part.f:
            q = [part.v[i] for i in f.i]
            self.shapes.append(([(a, c) for a, _, c in q], mat, slot, self.layer, 1.0, name))
        return self

    def flat(self, y, u=0.0, v=0.0, lift=0.0006, name="print"):
        """On a surface at this y that looks to the front."""
        out = Part(name)
        out.sheet = True
        for q, mat, slot, layer, dim, tag in self.shapes:
            h = y - lift - layer * LAYER
            out.face([(u + a, h, v + b) for a, b in q], [(a, b) for a, b in q], mat, slot=slot, rank=1, dim=dim, tag=tag)
        return out

    def round_(self, r, sides, far_sides, z=0.0, turn=0.0, lift=0.0006, name="print"):
        """Round a drum made by `lathe` or `shell` of this radius with so many sides. turn: degrees to the right."""
        from kit.shapes import _fuller
        if not near():
            r, sides = r * _fuller(sides, far_sides), far_sides
        wide = 2 * math.pi / sides
        first = math.pi % wide                 # a turned thing has a corner at the back
        out = Part(name)
        out.sheet = True
        for q, mat, slot, layer, dim, tag in self.shapes:
            angles = [a / r + math.radians(turn) for a, _ in q]
            for k in range(math.floor(min(angles) / wide - 1), math.ceil(max(angles) / wide + 1) + 1):
                lo, hi = first + k * wide, first + (k + 1) * wide
                piece_ = _cut([(a, b) for a, (_, b) in zip(angles, q)], ((lo, hi), (-9, 9)))
                if len(piece_) < 3:
                    continue
                pts, ns = [], []
                R = r + lift + layer * LAYER
                for a, b in piece_:
                    t = (a - lo) / wide
                    p0, p1 = [(R * math.sin(w), -R * math.cos(w)) for w in (lo, hi)]
                    pts.append((p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t, z + b))
                    ns.append((math.sin(a), -math.cos(a), 0.0))
                out.face(pts, [(a * r, b) for a, b in piece_], mat, n=ns, slot=slot, rank=1, dim=dim, tag=tag)
        return out


def _cut(q, box):
    """What of a convex polygon lies in a rectangle."""
    for axis in (0, 1):
        for bound, sign in ((box[axis][0], 1), (box[axis][1], -1)):
            out = []
            for k in range(len(q)):
                a, b = q[k - 1], q[k]
                da, db = sign * (a[axis] - bound), sign * (b[axis] - bound)
                if (da > 1e-9) != (db > 1e-9) and abs(da - db) > 1e-12:
                    t = da / (da - db)
                    out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
                if db > 1e-9:
                    out.append(b)
            q = out
            if len(q) < 3:
                return []
    clean = [p for k, p in enumerate(q) if math.dist(p, q[k - 1]) > 1e-6]
    if len(clean) < 3 or abs(sum(clean[k - 1][0] * clean[k][1] - clean[k][0] * clean[k - 1][1] for k in range(len(clean)))) < 2e-9:
        return []
    return clean


def stripes(u, v, count, share=0.5, lean=0.0):
    """Upright stripes over a rectangle, as polygons."""
    step = (u[1] - u[0]) / count
    return [[(u[0] + (k + 0.5 - share / 2) * step, v[0]), (u[0] + (k + 0.5 + share / 2) * step, v[0]), (u[0] + (k + 0.5 + share / 2) * step + lean, v[1]), (u[0] + (k + 0.5 - share / 2) * step + lean, v[1])] for k in range(count)]


def drum(r, h, mat, slot=0, sides=18, far=9, rim=0.0, at=(0, 0, 0), name="drum"):
    """A tin with rolled rims and a flat top let in. rim: how far they stand out of the wall the print lies on."""
    if not near():
        return shell([(r, 0.0), (r, h), (0.0, h - 0.002)], sides, mat, slot, at=at, far_segs=far, name=name)
    return shell([(r - 0.003, 0.0), (r + rim, 0.0015), (r + rim, 0.005), (r, 0.007), (r, h - 0.007), (r + rim, h - 0.005), (r + rim, h), (r - 0.003, h), (r - 0.004, h - 0.005), (0.0, h - 0.005)],
                 sides, mat, slot, at=at, far_segs=far, ranks=[0, 0, 0, 1, 0, 0, 0, 0, 1], name=name)


def lid(r, h, mat, slot=0, sides=18, far=9, dome=0.0, at=(0, 0, 0), name="lid"):
    """Pressed on from above: at is the middle of its lower edge."""
    if not near():
        return shell([(r, 0.0), (r, h), (0.0, h + dome)], sides, mat, slot, at=at, far_segs=far, name=name)
    top = [(r * 0.7, h + dome * 0.62), (r * 0.36, h + dome * 0.92), (0.0, h + dome)] if dome else [(0.0, h)]
    return shell([(r - 0.002, 0.0), (r, 0.001), (r, h - 0.004), (r - 0.004, h), *top], sides, mat, slot, at=at, far_segs=far, ranks=[0, 1, 0] + [1] * len(top), name=name)


def box_tin(w, d, h, mat, slot=0, r=0.012, at=(0, 0, 0), top=True, name="box"):
    """A square tin with round corners."""
    x, y, z = at
    return prism(rect((x - w / 2, x + w / 2), (y - d / 2, y + d / 2), r, 3), (z, z + h), "z", mat, slot, bevel=(0, 0.004 if near() else 0), hide=("end0",) if top else ("end0", "end1"), name=name)


__all__ = ["Print", "grown", "heavier", "LAYER", "stripes", "drum", "lid", "box_tin"]
