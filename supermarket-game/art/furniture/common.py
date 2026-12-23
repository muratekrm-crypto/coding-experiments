"""Joints and helpers that all of Dot's furniture shares. The shelves have their own in shelving/family.py."""
import math

from kit import *
from kit.mesh import dot, rotation, unit
from kit.shapes import _corners, _next_tone, _ring  # outlines as the kit works them out


def ring(outline, profile, mat, slot=0, segs=3, ranks=None, mats=None, tags=None, closed=False, name="ring"):
    """A profile led round an outline: edges of table tops, plinths, rims, trims.

    outline  corners (x, y) or (x, y, radius), counter-clockwise from above
    profile  points (inwards, z), from the bottom up on the outside and then in over the top, like the profile of `lathe`
    closed   joins the last point of the profile to the first
    """
    P, R, S = _corners(outline, segs)
    n = len(P)
    loops = [([(x, y, z) for x, y in _ring(P, R, S, [d] * n)], z) for d, z in profile]
    base = loops[0][0]
    m = len(base)
    along = [0.0]
    for k in range(m):
        along.append(along[-1] + math.dist(base[k], base[(k + 1) % m]))
    part = Part(name)
    part.tone = _next_tone()
    part.sheet = not closed
    across = 0.0
    count = len(loops) if closed else len(loops) - 1
    for b in range(count):
        a, c = loops[b][0], loops[(b + 1) % len(loops)][0]
        (d0, z0), (d1, z1) = profile[b], profile[(b + 1) % len(profile)]
        wide = math.hypot(d1 - d0, z1 - z0)
        rank = ranks[b] if ranks else 1
        for k in range(m):
            k2 = (k + 1) % m
            uv = [(along[k], across), (along[k + 1], across), (along[k + 1], across + wide), (along[k], across + wide)]
            part.face([a[k], a[k2], c[k2], c[k]], uv, (mats[b] if mats and mats[b] else mat), slot=slot, rank=rank, sg=b if rank else -1,
                      patch=b * 64 + min(k, 63), tag=tags[b] if tags else f"b{b}")
        across += wide
    return part


def nose(width, z0, z1, r, steps_=3):
    """Profile of a rounded edge for `ring`: out from below, round, and in over the top by `width`. Returns profile, ranks."""
    if not near():
        return [(width, z0), (0, z0), (0, z1 - r * 0.8), (r * 0.29, z1 - r * 0.25), (r, z1), (width, z1)], [1, 1, 0, 0, 1]
    pts, ranks = [(width, z0)], []
    low = r * 0.6
    for k in range(3):
        a = math.pi / 2 * k / 2
        pts.append((low * (1 - math.sin(a)), z0 + low * (1 - math.cos(a))))
        ranks.append(1 if k == 0 else 0)
    for k in range(steps_ + 1):
        a = math.pi / 2 * k / steps_
        pts.append((r * (1 - math.cos(a)), z1 - r + r * math.sin(a)))
        ranks.append(1 if k == 0 else 0)
    pts.append((width, z1))
    ranks.append(1)
    return pts, ranks


def smooth(part, tag, group=900):
    """Faces with this tag are one curved surface: no edge between one and the next."""
    for f in part.f:
        if f.tag == tag:
            f.sg = group
    return part


def full(n):
    """Corner steps of an outline that must look round from afar too: the kit halves them there."""
    return n if near() else 2 * n


def matchboard(x, z, count, y, mat="wood_paint_milk", slot=0, groove=0.009, back=False, name="panel"):
    """Matchboard whose grooves stay visible from afar: there they are painted lines."""
    out = [tongue_groove(x, z, count, y, mat, slot, groove=groove, back=back, name=name)]
    if not near():
        w = (x[1] - x[0]) / count
        for k in range(1, count):
            c = x[0] + w * k
            out.append(decal([(c - groove * 0.42, y[0] - 0.0030, z[0]), (c + groove * 0.42, y[0] - 0.0030, z[0]), (c + groove * 0.42, y[0] - 0.0030, z[1]), (c - groove * 0.42, y[0] - 0.0030, z[1])], "front",
                             mat, slot, dim=0.42, name="line"))
    return out


def panelling(length, z, panels, boards, mat="wood_paint_milk", slot=1, high=0.075, low=0.085, stile=0.070):
    """Framed panels of matchboard, seen from the front, from x = 0 to length, the frame at y = 0."""
    t = 0.022
    z0, z1 = z
    out = [block((0, length), (0, t), (z1 - high, z1), mat, slot, 0.005, ["front-bottom"], hide="left right back top", grain="x", name="rail_high"),
           block((0, length), (0, t), (z0, z0 + low), mat, slot, 0.005, ["front-top"], hide="left right back", grain="x", name="rail_low")]
    step = (length - stile) / panels
    for k in range(panels + 1):
        a = step * k
        out.append(block((a, a + stile), (0, t), (z0 + low, z1 - high), mat, slot, 0.005, ["front-left", "front-right"], hide="bottom top back", name="stile"))
        if k < panels:
            out += matchboard((a + stile, a + step), (z0 + low, z1 - high), boards, (0.013, 0.023), mat, slot)
    return out


def shell(*a, **k):
    """A turned thing that stands on something or is let into it: `lathe`, open at the ends one cannot see."""
    q = lathe(*a, **k)
    q.sheet = True
    return q


def cuts(part, axis, places):
    """Loops across all faces at these places, for parts that are bent afterwards."""
    n = tuple(1.0 if a == axis else 0.0 for a in "xyz")
    for q in places:
        part.cut_faces(range(len(part.f)), n, q)
    return part


class Set:
    """An assembly built in its own coordinates (front to -y) and set down on a piece: turned about z, then moved."""

    def __init__(self, p, at, turn, prefix=""):
        self.p, self.t, self.turn, self.prefix = p, tuple(at), turn, prefix
        self.m = rotation("z", turn)
        self.near = p.near

    def go(self, q):
        return tuple(float(c) for c in self.m @ q + self.t)

    def way(self, d):
        return tuple(float(c) for c in self.m @ d)

    def place(self, part):
        return part.transform(self.m, self.t)

    def _all(self, parts, to, slot):
        for q in parts:
            if q is None:
                continue
            if isinstance(q, (list, tuple)):
                self._all(q, to, slot)
            else:
                to.add(self.place(q), slot=slot)

    def add(self, *parts, slot=None):
        self._all(parts, self.p, slot)

    def moving(self, name, pivot=(0, 0, 0), axis=(0, 0, 1), limits=(0, 90), kind="turn", parent=None, shade_at=0):
        m = self.p.moving(self.prefix + name, self.go(pivot), self.way(axis), limits, kind, self.prefix + parent if parent else None, shade_at)
        return _Moving(self, m)

    def socket(self, name, at, heading=0.0, pitch=0.0):
        self.p.socket(name, self.go(at), heading + self.turn, pitch)


class _Moving:
    def __init__(self, set_, m):
        self.set, self.m = set_, m

    def add(self, *parts, slot=None):
        self.set._all(parts, self.m, slot)
        return self


def sweep(path, profile, mat, slot=0, name="sweep"):
    """A band led along a path on the floor plan: path runs to the right as one looks at the band. profile: (outwards, z) from below."""
    n = len(path)
    side = []
    for k in range(n):
        a, b = path[max(0, k - 1)], path[min(n - 1, k + 1)]
        t = unit((b[0] - a[0], b[1] - a[1], 0))
        side.append((t[1], -t[0]))
    q = surface([[(x + u * out, y + v * out, z) for (x, y), (u, v) in zip(path, side)] for out, z in profile], mat, slot, name=name)
    return q


def arc(cx, cy, r, a, b, n):
    """Points of an arc from angle a to b, both included."""
    return [(cx + r * math.cos(math.radians(a + (b - a) * k / n)), cy + r * math.sin(math.radians(a + (b - a) * k / n))) for k in range(n + 1)]


def copy_of(p):
    """Which copy of a kind this is: 0 for `name`, 1 for `name_b`, 2 for `name_c`. What comes in rows has copies with other scars, or all would tell the same story."""
    return ("", "b", "c").index(p.name[-1]) if p.name[-2] == "_" else 0


def ring_stain(at, r, wide=0.0024):
    """Where a tin stood for years on a painted board. Nothing from afar."""
    x, y, z = at
    if not near():
        return []
    q = [(r + wide * (0.5 + 0.35 * math.sin(k * 2.2)), 25 + 24 * k) for k in range(13)]
    return [surface([[(x + (u + e) * math.cos(math.radians(a)), y + (u + e) * math.sin(math.radians(a)), z + 0.0007) for u, a in q] for e in (wide, 0)], "paint_umber", name="stain")]


def spline(points, widths, between=3):
    """A smooth line through points, and the width at each of its points. widths: one per point."""
    between = between if near() else max(1, between // 2)
    n, line, wide = len(points), [], []
    for k in range(n - 1):
        p = [points[max(0, min(n - 1, k + j))] for j in (-1, 0, 1, 2)]
        for i in range(between):
            t = i / between
            a = (-0.5 * t + t * t - 0.5 * t ** 3, 1 - 2.5 * t * t + 1.5 * t ** 3, 0.5 * t + 2 * t * t - 1.5 * t ** 3, -0.5 * t * t + 0.5 * t ** 3)
            line.append(tuple(sum(w * q[c] for w, q in zip(a, p)) for c in range(len(points[0]))))
            wide.append(widths[k] + (widths[k + 1] - widths[k]) * t)
    return line + [points[-1]], wide + [widths[-1]]


def brush(points, widths, up, mat, slot=0, between=3, name="stroke"):
    """One stroke of a brush or a piece of chalk through these points: a smooth line that swells and thins. widths: one per point."""
    line, wide = spline(points, widths, between)
    return strip(line, wide, up, mat, slot, name=name)


def casting(points, widths, along, axis, mat, slot=0, between=3, bevel=0.003, name="casting"):
    """A bar of cast iron or bent wood: a smooth line of changing width in the outline plane of `prism`, pulled along an axis."""
    line, wide = spline(points, widths, between)
    n, left, right = len(line), [], []
    for k in range(n):
        a, b = line[max(0, k - 1)], line[min(n - 1, k + 1)]
        t = unit((b[0] - a[0], b[1] - a[1], 0))
        w = wide[k] / 2
        left.append((line[k][0] - t[1] * w, line[k][1] + t[0] * w))
        right.append((line[k][0] + t[1] * w, line[k][1] - t[0] * w))
    q = prism(right + left[::-1], along, axis, mat, slot, bevel=bevel if near() else 0, tags=["side"] * (n - 1) + ["tip"] + ["other"] * (n - 1) + ["tip"], name=name)
    return smooth(smooth(q, "side", 900), "other", 901)


def strip(line, width, up, mat, slot=0, name="strip"):
    """A flat painted line of constant width along a path on a plane whose normal is `up`. width may be one number per point."""
    out = Part(name)
    out.sheet = True
    out.tone = _next_tone()
    n = len(line)
    left, right, ln, thick = [], [], [0.0], []
    for k in range(n):
        a, b = line[max(0, k - 1)], line[min(n - 1, k + 1)]
        t = unit(tuple(q - p for p, q in zip(a, b)))
        s = (t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0])
        w = width[k] if isinstance(width, (tuple, list)) else width
        left.append(tuple(p - q * w / 2 for p, q in zip(line[k], s)))
        right.append(tuple(p + q * w / 2 for p, q in zip(line[k], s)))
        thick.append(w)
        if k:
            ln.append(ln[-1] + math.dist(line[k], line[k - 1]))
    for k in range(n - 1):
        out.face([right[k], right[k + 1], left[k + 1], left[k]], [(ln[k], 0), (ln[k + 1], 0), (ln[k + 1], thick[k + 1]), (ln[k], thick[k])], mat,
                 slot=slot, rank=1, sg=0, patch=0, tag="strip")
    return out


def wire(path, r, sides=4, mat="steel", slot=0, name="wire", **kw):
    """A thin rod whose ends are lost in something: no caps, and nobody misses them."""
    q = tube(path, r, sides, mat, slot, name=name, **kw).without("cap")
    q.sheet = True
    return q


def castor(at, r, heading=0.0, brake=False, plain=False):
    """plain: for wheels as small as an egg. A wheel in a fork under something heavy. at: middle of its plate, looking down from there; r: of the wheel; heading: where it was last pushed."""
    x, y, z = at
    f, wide, trail = near(), r * 0.32, r * 0.42
    out = [shell([(r * 0.35, -wide), (r * 0.94, -wide), (r, -wide * 0.5), (r, wide * 0.5), (r * 0.94, wide), (r * 0.35, wide)] if f else [(0, -wide), (r, -wide), (r, wide), (0, wide)],
                 10 if plain else 12, "rubber", axis="x", at=(0, trail, r), ranks=[1, 0, 1, 0, 1] if f else None, far_segs=6, start=0, name="wheel")]
    if f and not plain:
        out.append(shell([(0, -wide * 1.15), (r * 0.36, -wide * 1.15), (r * 0.36, wide * 1.15), (0, wide * 1.15)], 8, "steel", axis="x", at=(0, trail, r), name="hub"))
    top = z - 0.003
    t, k = 0.0025, wide * 1.55
    if not f:
        out.append(block((-k, k), (trail - r * 0.3, trail + r * 0.3), (r * 1.2, z), "steel", hide="top bottom", name="fork"))
        return [q.turn("z", heading).at(x, y, 0) for q in out]
    for s in (-1, 1):
        q = [(trail - r * 0.22, r * 0.72), (trail + r * 0.22, r * 0.72), (r * 0.42, top), (-r * 0.42, top)]
        out.append(prism(q, (s * k - t / 2, s * k + t / 2), "x", "steel", tags=["low", "edge", "top", "edge"], hide=("top",), name="fork"))
    if not plain:
        out.append(shell([(0, r * 0.955 + r), (r * 0.44, r * 0.955 + r), (r * 0.44, top)], 10, "steel", name="turn") if top > r * 2.0 else None)
        out += screws([(k + t / 2, trail, r)], "right", 0.006, "steel") + screws([(-k - t / 2, trail, r)], "left", 0.006, "steel")
    out.append(block((-r * 0.55, r * 0.55), (-r * 0.55, r * 0.55), (top, z), "steel", hide="" if plain else "top", name="plate"))
    if brake:
        out.append(prism([(trail + r * 0.75, r * 1.55), (trail + r * 1.35, r * 1.30), (trail + r * 1.38, r * 1.38), (trail + r * 0.75, r * 1.72)], (-k, k), "x", "enamel_tomato", name="brake"))
    return [q.turn("z", heading).at(x, y, 0) for q in out if q]


def blob(cx, cy, rx, ry, z, mat, n=10, seed=0, slot=0, dim=1.0, name="blob"):
    """An uneven patch lying on a level surface: rubbed paint, worn stone, a stain. Placed by hand; seed only bends its edge."""
    if not near():
        return None
    pts = []
    for k in range(n):
        a = 2 * math.pi * k / n
        w = 1 + 0.10 * math.sin(k * 2.4 + seed * 1.7) + 0.06 * math.sin(k * 5.1 + seed)
        pts.append((cx + rx * w * math.cos(a), cy + ry * w * math.sin(a), z))
    return decal(pts, "top", mat, slot, dim=dim, name=name)


__all__ = ["ring", "nose", "cuts", "shell", "castor", "wire", "full", "smooth", "matchboard", "panelling", "sweep", "arc", "Set", "strip", "brush", "spline", "copy_of", "ring_stain", "casting", "blob", "math", "dot", "unit", "_corners", "_ring", "Part"]
