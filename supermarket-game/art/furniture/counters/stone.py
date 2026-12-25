"""The top of a counter with things on it. Everything that stands there has a soft dark line round its foot, so the stone
has rings of points round every foot; the large flat fields between them need none."""
from furniture.common import *
from kit import *
from kit.shapes import near

# metres from a foot, and how much of the light is left there: gone after four centimetres
LINE = ((0.0, 0.28), (0.015, 0.58), (0.045, 1.0))
FAR_LINE = ((0.0, 0.35), (0.045, 1.0))


class Foot:
    """What stands on the stone, by its outline seen from above: `at` and `turn` as for Set. `high`: its line is that much wider
    and darker, 0 to 1. `gap`: one sees a little way under it, so there is stone below."""

    def __init__(self, outline, at, turn=0.0, high=1.0, gap=False):
        P, R, S = _corners(outline, 3)
        a = math.radians(turn)
        c, s = math.cos(a), math.sin(a)
        self.points = [(at[0] + x * c - y * s, at[1] + x * s + y * c) for x, y in _ring(P, R, S, [0.0] * len(P))]
        self.high, self.gap = high, gap

    def ring(self, d):
        """The outline, d metres further out. Sharp corners get two points."""
        out, n = [], len(self.points)
        for k in range(n):
            (ax, ay), (x, y), (bx, by) = self.points[k - 1], self.points[k], self.points[(k + 1) % n]
            first, last = math.atan2(ax - x, y - ay), math.atan2(x - bx, by - y)
            turns = (last - first) % (2 * math.pi)
            for t in (0.5,) if d == 0 or turns < 1.2 or not near() else (0.2, 0.8):
                r = d / math.cos(turns / 2) if t == 0.5 else d * 1.04
                out.append((x + r * math.cos(first + turns * t), y + r * math.sin(first + turns * t)))
        return out

    def away(self, x, y):
        """Metres from the outline, below 0 inside of it."""
        best, inside, n = 1e9, True, len(self.points)
        for k in range(n):
            (ax, ay), (bx, by) = self.points[k - 1], self.points[k]
            ex, ey = bx - ax, by - ay
            t = max(0.0, min(1.0, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)))
            best = min(best, math.hypot(x - ax - t * ex, y - ay - t * ey))
            inside = inside and ex * (y - ay) - ey * (x - ax) >= -1e-9
        return -best if inside else best

    def light(self, x, y):
        """How much of the light its line leaves there."""
        d = max(0.0, self.away(x, y)) / (0.5 + 0.5 * self.high)
        rows = LINE if near() else FAR_LINE
        for (d0, v0), (d1, v1) in zip(rows, rows[1:]):
            if d < d1:
                return 1 - (1 - v0 - (v1 - v0) * (d - d0) / (d1 - d0)) * (0.6 + 0.4 * self.high)
        return 1.0


def stone(outline, feet, z, mat, tone, points=(), name="terrazzo"):
    """One field of the top. `points`: more places at which it can bend."""
    from mathutils import Vector
    from mathutils.geometry import delaunay_2d_cdt
    P, R, S = _corners(outline, 3)
    edge = _ring(P, R, S, [0.0] * len(P))
    verts, edges = [], []

    def loop(pts):
        first = len(verts)
        verts.extend(Vector(p) for p in pts)
        edges.extend((first + k, first + (k + 1) % len(pts)) for k in range(len(pts)))
    loop(edge)
    xs, ys = [p[0] for p in edge], [p[1] for p in edge]
    for foot in feet:
        if not (min(xs) - 0.05 < max(p[0] for p in foot.points) and max(xs) + 0.05 > min(p[0] for p in foot.points)
                and min(ys) - 0.05 < max(p[1] for p in foot.points) and max(ys) + 0.05 > min(p[1] for p in foot.points)):
            continue
        for d, _ in LINE if near() else FAR_LINE:
            loop(foot.ring(d * (0.5 + 0.5 * foot.high)))
    verts.extend(Vector(p) for p in points if all(foot.away(*p) > 0.045 for foot in feet))
    out, _, faces, *_ = delaunay_2d_cdt(verts, edges, [], 0, 1e-4, False)

    def holds(x, y):
        hit = False
        for k in range(len(edge)):
            (ax, ay), (bx, by) = edge[k - 1], edge[k]
            if (ay > y) != (by > y) and x < ax + (y - ay) / (by - ay) * (bx - ax):
                hit = not hit
        return hit
    part = Part(name)
    part.sheet, part.tone = True, tone
    for f in faces:
        x, y = sum(out[i][0] for i in f) / 3, sum(out[i][1] for i in f) / 3
        if not holds(x, y) or any(not foot.gap and foot.away(x, y) < -1e-5 for foot in feet):
            continue
        pts = [(out[i][0], out[i][1]) for i in f]
        light = [math.prod(foot.light(*p) for foot in feet) for p in pts]
        if (pts[1][0] - pts[0][0]) * (pts[2][1] - pts[0][1]) - (pts[1][1] - pts[0][1]) * (pts[2][0] - pts[0][0]) < 0:
            pts.reverse()
            light.reverse()
        part.face([(x, y, z) for x, y in pts], pts, mat, rank=1, sg=0, patch=0, tag="top", dim=light)
    return part
