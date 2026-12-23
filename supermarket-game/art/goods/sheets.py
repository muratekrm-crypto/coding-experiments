"""What packages are made of: paper that has been folded, filled and handled, tin and card drawn over a rounded outline,
and print that lies on them."""
import math

from kit import *
from kit.mesh import Part, cross, sub, unit
from kit.shapes import _next_tone


def mix(a, b, t):
    return a + (b - a) * t


def uneven(x, y, seed, size):
    """A quiet unevenness between -1 and 1, the same every time. size: metres from one uneven to the next."""
    a, b = x / size * math.pi, y / size * math.pi
    s = seed * 1.7
    return (math.sin(a * 1.0 + b * 0.7 + s) + 0.8 * math.sin(a * -0.6 + b * 1.3 + 2.1 * s) + 0.6 * math.sin(a * 1.9 - b * 0.4 + 3.3 * s)) / 2.0


def crumpled(points, mat, slot=0, hard=0.55, slots=None, name="wall", tag="front", flags=0, uv=None):
    """A sheet through a grid of points like kit.surface, but every facet keeps a share of its own light, as paper does.

    hard   0 is soft like cloth, 1 has every edge of the grid as a crease
    slots  colour slot per row of facets, for bands that are printed on
    """
    rows, cols = len(points), len(points[0])
    part = surface(points, mat, slot, name=name, tag=tag, flags=flags, uv=uv)
    for k, f in enumerate(part.f):
        own = _normal([part.v[i] for i in f.i])
        f.n = [unit(tuple(mix(q, p, hard) for p, q in zip(own, n))) for n in f.n]
        if slots:
            row = (f.patch - 1000) // cols
            f.slot = slots[row] if row < len(slots) and slots[row] is not None else slot
    assert rows > 1
    return part


def _normal(pts):
    return unit(cross(sub(pts[2], pts[0]), sub(pts[-1], pts[1]) if len(pts) > 3 else sub(pts[1], pts[0])))


def reverse(points):
    """The same grid seen from its other side."""
    return [list(reversed(row)) for row in points]


def moved(points, by):
    """The grid moved by `by` metres along its own normals: the inside of a wall."""
    rows, cols = len(points), len(points[0])
    out = []
    for r in range(rows):
        line = []
        for c in range(cols):
            a = sub(points[r][min(cols - 1, c + 1)], points[r][max(0, c - 1)])
            b = sub(points[min(rows - 1, r + 1)][c], points[max(0, r - 1)][c])
            n = unit(cross(a, b))
            line.append(tuple(p + q * by for p, q in zip(points[r][c], n)))
        out.append(line)
    return out


def onto(part, points, lift=0.0010):
    """Lays something flat (made at y = 0, looking to the front) on a wall that looks to the front.

    points  the grid of the wall: every row at one height, x growing with the columns
    """
    def depth(x, z):
        r = 0
        while r < len(points) - 2 and z > points[r + 1][0][2]:
            r += 1
        lo, hi = points[r], points[r + 1]
        t = (z - lo[0][2]) / (hi[0][2] - lo[0][2])
        def at(line):
            c = 0
            while c < len(line) - 2 and x > line[c + 1][0]:
                c += 1
            s = (x - line[c][0]) / max(1e-9, line[c + 1][0] - line[c][0])
            return mix(line[c][1], line[c + 1][1], s)
        return mix(at(lo), at(hi), t)
    q = part.at(0, 0, 0)
    q.v = [(x, y + depth(x, z) - lift, z) for x, y, z in q.v]
    for f in q.f:
        f.n = None
    return q


def print_shape(outline, slot, mat, lift=0.0, name="print"):
    """A printed area, flat at y = 0: corners (x, z) counter-clockwise."""
    q = decal([(x, -lift, z) for x, z in outline], "front", mat, slot, name=name)
    return q


def rounded(w, h, r, segs, cx=0.0, cy=0.0):
    """Points of a rectangle with round corners, counter-clockwise from the lower left; segs steps in every corner."""
    out = []
    for sx, sy, start in ((-1, -1, 180), (1, -1, 270), (1, 1, 0), (-1, 1, 90)):
        x, y = cx + sx * (w / 2 - r), cy + sy * (h / 2 - r)
        for k in range(segs + 1):
            a = math.radians(start + 90 * k / segs)
            out.append((x + r * math.cos(a), y + r * math.sin(a)))
    return out


def loft(rings, mat, tags=None, mats=None, ranks=None, groups=None, slot=0, slots=None, sheet=False, name="loft"):
    """Closed rings of equal length, from the bottom up or from the back to the front, joined band by band.

    Seen from outside the points of a ring run to the right when its next ring lies above it.
    ranks  1 marks bands that keep their own light, 0 the bevels between them (see kit/mesh.py)
    groups two bands of different groups meet in a hard edge; -1 joins all
    """
    part = Part(name)
    part.sheet = sheet
    part.tone = _next_tone()
    n = len(rings[0])
    for b in range(len(rings) - 1):
        lo, hi = rings[b], rings[b + 1]
        for k in range(n):
            j = (k + 1) % n
            pts = [lo[k], lo[j], hi[j], hi[k]]
            part.face(pts, [(k * 0.01, b * 0.01), ((k + 1) * 0.01, b * 0.01), ((k + 1) * 0.01, (b + 1) * 0.01), (k * 0.01, (b + 1) * 0.01)],
                      mats[b] if mats and mats[b] else mat, slot=slots[b] if slots else slot, rank=ranks[b] if ranks else 1,
                      sg=groups[b] if groups else -1, patch=1000 + b * 64 + k, tag=tags[b] if tags else f"b{b}")
    return part


def cap(ring, mat, slot=0, tag="cap", up=True, name="cap", sg=0):
    """Closes a ring with one flat face. up: seen from the side where the ring runs counter-clockwise."""
    pts = list(ring) if up else list(reversed(ring))
    part = Part(name)
    part.sheet = True
    part.tone = _next_tone()
    part.face(pts, [(p[0], p[1]) for p in pts], mat, slot=slot, rank=1, sg=sg, patch=0, tag=tag)
    return part


__all__ = ["cap", "crumpled", "loft", "mix", "moved", "onto", "print_shape", "reverse", "rounded", "uneven"]
