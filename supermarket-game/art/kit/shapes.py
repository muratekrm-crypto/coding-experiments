"""Building blocks. Every function returns a Part (see mesh.py).

Places are given as spans: block(x=(-.5, .5), y=(-.25, .25), z=(0, .03)). A single number
for x or y is centred, a single number for z starts at 0.

Distance: while the far version of a piece is built (piece.py), bevels are left out and
round things get fewer sides by themselves.
"""
from __future__ import annotations

import math

from .mesh import CLOTH, Part, cross, dot, join, newell, sub, triangulate, unit


class Detail:
    """What is being built right now. Set by piece.py."""
    level = 0            # 0 near, 1 far
    count = 0


def near():
    return Detail.level == 0


def steps(segs):
    return segs if near() else 0


def _next_tone():
    Detail.count += 1
    return Detail.count


def span(v, centred=True):
    if isinstance(v, (int, float)):
        return (-v / 2, v / 2) if centred else (0.0, float(v))
    a, b = v
    return (float(min(a, b)), float(max(a, b)))


# outlines: 2D polygons, counter-clockwise, corners (x, y) or (x, y, radius) or (x, y, radius, steps)

def _corners(outline, segs):
    P, R, S = [], [], []
    for c in outline:
        P.append((float(c[0]), float(c[1])))
        r = float(c[2]) if len(c) > 2 and c[2] else 0.0
        s = int(c[3]) if len(c) > 3 else segs
        if not near():
            s = 0 if r < 0.03 else max(1, s // 2)
        if s == 0:
            r = 0.0
        R.append(r)
        S.append(s if r > 0 else 0)
    a = sum(P[k - 1][0] * P[k][1] - P[k][0] * P[k - 1][1] for k in range(len(P)))
    if a < 0:
        raise ValueError("outline must run counter-clockwise")
    return P, R, S


def _ring(P, R, S, D):
    """Points of an outline moved inwards by D[k] on side k (from corner k to k + 1)."""
    n = len(P)
    out = []
    for k in range(n):
        p0, p, p1 = P[k - 1], P[k], P[(k + 1) % n]
        ax, ay = p[0] - p0[0], p[1] - p0[1]
        bx, by = p1[0] - p[0], p1[1] - p[1]
        la, lb = math.hypot(ax, ay), math.hypot(bx, by)
        ax, ay, bx, by = ax / la, ay / la, bx / lb, by / lb
        d0, d1 = D[k - 1], D[k]
        turn = math.atan2(ax * by - ay * bx, ax * bx + ay * by)
        # corner of the moved lines
        if abs(turn) < 1e-6:
            cx, cy = p[0] - ay * d0, p[1] + ax * d0
        else:
            s = math.sin(turn)
            t = (d1 - d0 * math.cos(turn)) / s
            cx = p[0] - ay * d0 - ax * t
            cy = p[1] + ax * d0 - ay * t
        if S[k] == 0:
            out.append((cx, cy))
            continue
        r = R[k] - (d0 + d1) / 2 if turn > 0 else R[k] + (d0 + d1) / 2
        r = max(0.0, r)
        tl = r * math.tan(abs(turn) / 2)
        sx, sy = cx - ax * tl, cy - ay * tl
        sg = 1 if turn > 0 else -1
        ox, oy = sx - ay * r * sg, sy + ax * r * sg
        for j in range(S[k] + 1):
            a = turn * j / S[k]
            vx, vy = sx - ox, sy - oy
            c, s_ = math.cos(a), math.sin(a)
            out.append((ox + vx * c - vy * s_, oy + vx * s_ + vy * c))
    return out


def _kinds(P, S):
    """For every ring edge: (side number or -1 for a rounded corner)."""
    kinds = []
    for k in range(len(P)):
        kinds.extend([-1 - k] * S[k])
        kinds.append(k)
    return kinds


AXES = {"x": lambda a, b, c: (c, a, b), "y": lambda a, b, c: (a, -c, b), "z": lambda a, b, c: (a, b, c)}


def prism(outline, along, axis="z", mat="wood_paint_milk", slot=0, bevel=0.0, segs=1, round_segs=2, hide=(),
          tags=None, end_tags=("end0", "end1"), grain="along", end_mat=None, flat=True, name="prism"):
    """An outline pulled along an axis, with rounded corners and bevelled ends.

    outline  corners in (y, z) for axis x, in (x, z) for axis y, in (x, y) for axis z
    along    span on the axis
    bevel    of the ends: one number, (end0, end1), or per end a list with one number per side
             (end0 is the end at the smaller coordinate; for axis y it is the back, see below)
    hide     tags of faces that something covers: they are left out but remembered
    grain    'along' the axis, or 'x' / 'y' of the outline plane for plates cut from a sheet

    Axis y runs towards the viewer: end0 is the back, end1 the front.
    """
    P, R, S = _corners(outline, round_segs)
    n = len(P)
    a, b = span(along, axis != "z")
    if axis == "y":
        a, b = -b, -a
    put = AXES[axis]
    be = bevel if isinstance(bevel, (tuple, list)) else (bevel, bevel)
    segs = steps(segs)
    ends = []
    for e in be:
        d = [float(x) for x in e] if isinstance(e, (tuple, list)) else [float(e)] * n
        ends.append(d if segs and max(d) > 0 else None)
    hide = {hide} if isinstance(hide, str) else set(hide)
    tags = tags or [f"s{k}" for k in range(n)]
    kinds = _kinds(P, S)
    rings = []                                    # (coordinate on the axis, points, bevel zone)
    for which in (0, 1):
        d = ends[which]
        zs = []
        if d is None:
            zs.append((a if which == 0 else b, _ring(P, R, S, [0.0] * n)))
        else:
            m = max(d)
            for j in range(segs + 1):
                t = math.pi / 2 * j / segs
                off = m * (1 - math.sin(t))
                k = 1 - math.cos(t)
                zs.append(((a + off) if which == 0 else (b - off), _ring(P, R, S, [x * k for x in d])))
        if which == 0:
            zs.reverse()
            rings += [(z, r, 0) for z, r in zs]
        else:
            rings += [(z, r, 1) for z, r in zs]
    base = _ring(P, R, S, [0.0] * n)
    per = [0.0]
    for k in range(len(base)):
        q, r = base[k], base[(k + 1) % len(base)]
        per.append(per[-1] + math.hypot(r[0] - q[0], r[1] - q[1]))
    part = Part(name)
    part.tone = _next_tone()
    m = len(base)

    for ri in range(len(rings) - 1):
        z0, r0, w0 = rings[ri]
        z1, r1, w1 = rings[ri + 1]
        middle = w0 != w1
        for k in range(m):
            k2 = (k + 1) % m
            kd = kinds[k]
            tag = tags[kd] if kd >= 0 else "round"
            hid = kd >= 0 and tag in hide
            if kd < 0:
                c = -1 - kd
                hid = tags[c - 1] in hide and tags[c] in hide
            if not middle and kd >= 0:
                dd = ends[w0]
                plain = dd is not None and dd[kd] <= 0
            else:
                plain = middle
            pts = [put(*r0[k], z0), put(*r0[k2], z0), put(*r1[k2], z1), put(*r1[k], z1)]
            if grain == "along":
                uv = [(z0, per[k]), (z0, per[k + 1]), (z1, per[k + 1]), (z1, per[k])]
            else:
                uv = [(per[k], z0), (per[k + 1], z0), (per[k + 1], z1), (per[k], z1)]
            main = kd >= 0 and plain
            part.face(pts, uv, mat, slot=slot, hidden=hid, rank=1 if main else 0,
                      sg=kd if main and flat else -1 if not main else 0, patch=kd if main else 100 + kd % 7, tag=tag)

    for which in (0, 1):
        z, r, _ = rings[0] if which == 0 else rings[-1]
        ring, last = [], None
        for q in r:
            if last is None or abs(q[0] - last[0]) + abs(q[1] - last[1]) > 1e-7:
                ring.append(q)
                last = q
        if len(ring) > 1 and abs(ring[0][0] - ring[-1][0]) + abs(ring[0][1] - ring[-1][1]) <= 1e-7:
            ring.pop()
        tag = end_tags[which]
        flat3 = [(q[0], q[1], 0.0) for q in ring]
        pieces = [list(range(len(ring)))] if _convex(ring) else triangulate(flat3, (0.0, 0.0, 1.0))
        for tri in pieces:
            pl = [ring[k] for k in tri]
            if which == 0:
                pl = pl[::-1]
            uv = [(q[0], q[1]) if grain != "y" else (q[1], -q[0]) for q in pl]
            part.face([put(*q, z) for q in pl], uv, end_mat or mat, slot=slot, hidden=tag in hide,
                      rank=1, sg=200 + which, patch=200 + which, tag=tag)
    return part


def _convex(ring):
    n = len(ring)
    for k in range(n):
        a, b, c = ring[k - 1], ring[k], ring[(k + 1) % n]
        if (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) < -1e-12:
            return False
    return True


FACES = ("left", "right", "front", "back", "bottom", "top")


def block(x, y, z, mat="wood_paint_milk", slot=0, bevel=0.0, edges=None, segs=None, touch=False, grain=None, hide=(),
          name="block"):
    """A box with bevelled edges.

    bevel  size of the bevel (style.md 1.2: furniture 10 to 15 mm, small props 3 to 5 mm)
    edges  which edges get it: None for all, or a list like ['front'] (the four edges of the front)
           and ['front-top'] (one edge)
    touch  True for edges a hand would touch: two steps instead of one
    grain  axis of the grain; the longest side if left out
    hide   faces covered by something else: 'left right front back bottom top'
    """
    x, y, z = span(x), span(y), span(z, False)
    size = {"x": x[1] - x[0], "y": y[1] - y[0], "z": z[1] - z[0]}
    grain = grain or max("xyz", key=lambda k: size[k])
    hide = set(hide.split()) if isinstance(hide, str) else set(hide)
    segs = segs or (2 if touch else 1)
    bevel = min(bevel, min(size.values()) / 2 * 0.98)

    def has(a, b):
        if bevel <= 0 or (a in hide and b in hide):
            return False
        if (a in hide) != (b in hide):
            return False
        if edges is None:
            return True
        want = edges.split() if isinstance(edges, str) else edges
        return a in want or b in want or f"{a}-{b}" in want or f"{b}-{a}" in want

    # sides of the outline, counter-clockwise from its lower left corner: lower, right, upper, left
    if grain == "x":
        sides, o, along, ends = ("bottom", "back", "top", "front"), (y, z), x, ("left", "right")
    elif grain == "y":
        sides, o, along, ends = ("bottom", "right", "top", "left"), (x, z), y, ("back", "front")
    else:
        sides, o, along, ends = ("front", "right", "back", "left"), (x, y), z, ("bottom", "top")
    (a0, a1), (b0, b1) = o
    pts = [(a0, b0), (a1, b0), (a1, b1), (a0, b1)]
    outline = [(px, py, bevel if has(sides[k - 1], sides[k]) else 0.0, segs) for k, (px, py) in enumerate(pts)]
    bev = [[bevel if has(e, s) else 0.0 for s in sides] for e in ends]
    return prism(outline, along, grain, mat, slot, bev, segs, segs, hide, list(sides), ends, "along", name=name)


def board(length, depth, thick, mat="wood_oak", slot=0, at=(0, 0, 0), axis="x", edge="round", bevel=0.01, hide=(),
          back_edge=None, name="board"):
    """A board lying flat with a shaped front edge. Origin: middle of its lower back edge... see at.

    length  along x (or y with axis='y')
    depth   span from back to front, as (front y, back y) or a number centred on 0
    edge    'round' (bullnose), 'routed' (a step and a quarter round), 'square'
    """
    y = span(depth)
    z0, z1 = 0.0, float(thick)
    r = min(bevel, thick * 0.49)
    if edge == "routed" and near():
        s = min(0.004, thick * 0.18)
        front = [(y[0] + r + s, z1), (y[0] + r + s, z1 - s), (y[0], z1 - s, r, 2), (y[0], z0, r * 0.6, 1)]
    elif edge == "square" or not near():
        front = [(y[0], z1), (y[0], z0)]
    else:
        front = [(y[0], z1, r, 2), (y[0], z0, r, 2)]
    back = [(y[1], z0), (y[1], z1)] if back_edge is None else [(y[1], z0, r, 1), (y[1], z1, r, 1)]
    outline = [front[-1]] + back + front[:-1]
    tags = ["bottom"] + ["back"] + ["top"] + (["step", "nose", "front"] if len(front) == 4 else ["front"])
    p = prism(outline, length, "x", mat, slot, 0.0, hide=hide, tags=tags, end_tags=("left", "right"), name=name)
    if axis == "y":
        p = p.turn("z", 90)
    return p.at(*at)


def plate(outline, thick, axis="y", at=0.0, mat="steel", slot=0, bevel=0.0, segs=1, round_segs=3, hide=(), grain="x",
          name="plate"):
    """A flat piece cut from a sheet: signs, kick plates, brackets. Lies behind `at` on its axis (y: front at `at`)."""
    along = (at, at + thick) if axis == "y" else (at - thick, at)
    return prism(outline, along, axis, mat, slot, (0.0, bevel), segs, round_segs, hide,
                 end_tags=("back", "front"), grain=grain, name=name)


def rect(x, y, r=0.0, segs=3):
    """Outline of a rectangle, corners rounded by r."""
    x, y = span(x), span(y, False) if isinstance(y, (int, float)) else span(y)
    return [(x[0], y[0], r, segs), (x[1], y[0], r, segs), (x[1], y[1], r, segs), (x[0], y[1], r, segs)]


def disc(cx, cy, r, segs=16):
    segs = segs if near() else max(6, segs // 2)
    return [(cx + r * math.cos(2 * math.pi * k / segs), cy + r * math.sin(2 * math.pi * k / segs)) for k in range(segs)]


# turned things

def full_turn(arc):
    return abs(arc - 360) < 1e-6

def _fuller(many, few):
    """How much wider a circle with fewer corners must be to cover the same area."""
    return math.sqrt(many * math.sin(2 * math.pi / many) / (few * math.sin(2 * math.pi / few)))


def lathe(profile, segs=16, mat="wood_oak", slot=0, axis="z", at=(0, 0, 0), start=90.0, arc=360.0, mats=None, tags=None,
          ranks=None, grain="round", far_segs=None, counts=None, ribs=(), rib=0.35, name="turned"):
    """A profile turned round its axis.

    profile  points (radius, height[, how]) from bottom to top on the outside; go inwards and down for
             a hollow. Radius 0 closes the shape. `how` is 's' for a hard edge, or a normal
             (outwards, up) for this point, or a pair of normals (for the band before, for the band after).
             Given normals make few triangles look like a rolled rim.
    mats, tags, ranks   one per band between two profile points (optional). Rank 1 marks the bands
             that keep their own shading, 0 the bevels between them.
    counts   points per ring, if some rings need fewer: each either the full number or half of it
    ribs     bands that look fluted, like the edge of a lid; rib is how deep
    grain    'round' for turned and brushed things, 'along' for things made from a stick
    """
    if not near():
        few = far_segs or max(6, segs // 2)
        if full_turn(arc) and few < segs:                # fewer corners cut into the circle: a little wider keeps the outline
            k = _fuller(segs, few)
            profile = [(p[0] * k, *p[1:]) for p in profile]
        segs, counts = few, None
    n = len(profile)
    R = max(p[0] for p in profile)
    full = full_turn(arc)
    ang = [math.radians(start + arc * k / segs) for k in range(segs + 1)]
    ln = [0.0]
    for k in range(1, n):
        ln.append(ln[-1] + math.hypot(profile[k][0] - profile[k - 1][0], profile[k][1] - profile[k - 1][1]))
    part = Part(name)
    part.tone = _next_tone()

    # normals follow from the profile, so that eight sides look as round as twenty
    own = []
    for b in range(n - 1):
        dr, dz = profile[b + 1][0] - profile[b][0], profile[b + 1][1] - profile[b][1]
        l = math.hypot(dr, dz) or 1.0
        own.append((dz / l, -dr / l))
    rk = ranks or [1 if ln[b + 1] - ln[b] > 0.25 * R else 0 for b in range(n - 1)]

    def how(k, after):
        """Normal (outwards, up) at profile point k for the band after or before it."""
        o = profile[k][2] if len(profile[k]) > 2 else None
        me = k if after else k - 1
        if o is not None and o != "s":
            if isinstance(o[0], (tuple, list)):
                o = o[1 if after else 0]
            l = math.hypot(*o)
            return (o[0] / l, o[1] / l)
        if k in (0, n - 1) or o == "s":
            return own[me]
        p, q = own[k - 1], own[k]
        c = p[0] * q[0] + p[1] * q[1]
        if c < 0.26 or (rk[k - 1] and rk[k] and c < 0.64):
            return own[me]
        if rk[k - 1] != rk[k]:
            return p if rk[k - 1] else q
        w0, w1 = ln[k] - ln[k - 1], ln[k + 1] - ln[k]
        x, y = p[0] * w0 + q[0] * w1, p[1] * w0 + q[1] * w1
        l = math.hypot(x, y)
        return (x / l, y / l)

    def spot(k, a):
        return (profile[k][0] * math.cos(a), profile[k][0] * math.sin(a), profile[k][1])

    sg = 0
    for b in range(n - 1):
        (r0, z0), (r1, z1) = profile[b][:2], profile[b + 1][:2]
        o = profile[b][2] if len(profile[b]) > 2 else None
        if b and (o == "s" or (o and isinstance(o[0], (tuple, list)))):
            sg += 1
        if r0 < 1e-9 and r1 < 1e-9:
            continue
        m = mats[b] if mats and mats[b] else mat
        tag = tags[b] if tags else f"b{b}"
        rank = rk[b]
        n0, n1 = how(b, True), how(b + 1, False)
        c0 = counts[b] if counts else segs
        c1 = counts[b + 1] if counts else segs
        flat = abs(z1 - z0) < 1e-9
        if flat and min(r0, r1) < 1e-9 and full:         # one flat cap instead of a fan
            k, c = (b, c0) if r0 > r1 else (b + 1, c1)
            ring = [spot(k, ang[j * segs // c]) for j in range(c)]
            pts = ring if r0 > r1 else ring[::-1]
            part.face(pts, [(q[0], q[1]) for q in pts], m, slot=slot, rank=1, sg=sg, patch=b, tag=tag)
            continue
        cols = min(c0, c1)
        step = segs // cols
        for j in range(cols):
            js = [j * step, (j + 1) * step]
            low = [js[0], js[0] + step // 2, js[1]] if c0 > cols else js
            high = [js[0], js[0] + step // 2, js[1]] if c1 > cols else js
            corner = [(b, k) for k in low] + [(b + 1, k) for k in reversed(high)]
            pts = [spot(k, ang[i]) for k, i in corner]
            uv = [((ang[i] - ang[0]) * R, ln[k]) for k, i in corner]
            if grain == "along":
                uv = [(q[1], -q[0]) for q in uv]
            ns = []
            for k, i in corner:
                c = n0 if k == b else n1
                a = ang[i]
                if b in ribs:
                    a += rib if i == js[1] else -rib
                ns.append((c[0] * math.cos(a), c[0] * math.sin(a), c[1]))
            part.face(pts, uv, m, n=ns, slot=slot, rank=rank, sg=sg, patch=1000 + b * 64 + j, tag=tag)
    if not full:
        part.sheet = True
    if axis == "y":            # the top of the profile looks to the viewer
        part = part.turn("x", 90)
    elif axis == "x":
        part = part.turn("y", 90)
    return part.at(*at)


def ball(r, at=(0, 0, 0), segs=10, rings=5, mat="brass", slot=0, name="ball"):
    if not near():
        segs, rings = 6, 3
    prof = [(r * math.sin(math.pi * k / rings), -r * math.cos(math.pi * k / rings)) for k in range(rings + 1)]
    prof[0], prof[-1] = (0.0, -r), (0.0, r)
    return lathe(prof, segs, mat, slot, at=at, ranks=[1] * rings, far_segs=segs, name=name)


# things that follow a line

def bend(points, radius, segs=3):
    """A line through points with rounded corners."""
    if not near():
        segs = 1
    pts = [tuple(map(float, p)) for p in points]
    out = [pts[0]]
    for k in range(1, len(pts) - 1):
        p, a, b = pts[k], pts[k - 1], pts[k + 1]
        r = radius[k - 1] if isinstance(radius, (tuple, list)) else radius
        u, w = unit(sub(a, p)), unit(sub(b, p))
        half = math.acos(max(-1, min(1, dot(u, w)))) / 2
        if r <= 0 or half > math.pi / 2 - 1e-3:
            out.append(p)
            continue
        t = min(r / math.tan(half), 0.49 * math.dist(p, a), 0.49 * math.dist(p, b))
        r = t * math.tan(half)
        mid = unit(tuple(x + y for x, y in zip(u, w)))
        c = tuple(x + m * r / math.sin(half) for x, m in zip(p, mid))
        s = sub(tuple(x + q * t for x, q in zip(p, u)), c)
        e = sub(tuple(x + q * t for x, q in zip(p, w)), c)
        tot = math.pi - 2 * half
        for j in range(segs + 1):
            f = j / segs
            k0, k1 = math.sin((1 - f) * tot) / math.sin(tot), math.sin(f * tot) / math.sin(tot)
            out.append(tuple(cc + k0 * a_ + k1 * b_ for cc, a_, b_ in zip(c, s, e)))
    out.append(pts[-1])
    return out


def helix(r, height, turns, segs=10, at=(0, 0, 0)):
    n = int(turns * segs)
    return [(at[0] + r * math.cos(2 * math.pi * k / segs), at[1] + r * math.sin(2 * math.pi * k / segs),
             at[2] + height * k / n) for k in range(n + 1)]


def _frames(path, closed, up=None):
    n = len(path)
    tang = []
    for k in range(n):
        if closed:
            a, b = path[k - 1], path[(k + 1) % n]
        else:
            a, b = path[max(0, k - 1)], path[min(n - 1, k + 1)]
        if 0 < k < n - 1 or closed:
            u, w = unit(sub(path[k], a)), unit(sub(b, path[k]))
            t = unit(tuple(x + y for x, y in zip(u, w)))
        else:
            t = unit(sub(b, a))
        tang.append(t)
    t = tang[0]
    if up is None:
        up = (0.0, 0.0, 1.0) if abs(t[2]) < 0.9 else (0.0, -1.0, 0.0)
    side = unit(cross(t, up))
    frames = []
    for k in range(n):
        t = tang[k]
        d = dot(side, t)
        side = unit(tuple(s - d * q for s, q in zip(side, t)))
        frames.append((t, side, cross(t, side)))
    return frames


def tube(path, r, sides=8, mat="steel", slot=0, closed=False, caps=True, up=None, flags=0, twist=0.0, lobes=0,
         far_sides=4, name="tube"):
    """A round bar or pipe along a line. r may be one number or one per point. lobes > 0 makes a rope."""
    if not near() and far_sides < sides:
        k = _fuller(sides, far_sides)
        sides, r = far_sides, [q * k for q in r] if isinstance(r, (tuple, list)) else r * k
    path = [tuple(map(float, p)) for p in path]
    n = len(path)
    fr = _frames(path, closed, up)
    rr = list(r) if isinstance(r, (tuple, list)) else [r] * n
    ln = [0.0]
    for k in range(1, n + (1 if closed else 0)):
        ln.append(ln[-1] + math.dist(path[k % n], path[k - 1]))
    # mitre: widen the ring at a bend so the bar keeps its thickness
    rings, norms = [], []
    for k in range(n):
        t, s, u = fr[k]
        ring, nrm = [], []
        wide = 1.0
        axis = None
        if closed or 0 < k < n - 1:
            a = unit(sub(path[k], path[k - 1]))
            wide = 1.0 / max(0.5, dot(a, t))
            b = unit(sub(path[(k + 1) % n], path[k]))
            axis = unit(tuple(x - y for x, y in zip(b, a)))
        for j in range(sides):
            ph = 2 * math.pi * (j + 0.5) / sides + twist * ln[k]
            c, q = math.cos(ph), math.sin(ph)
            d = tuple(c * x + q * y for x, y in zip(s, u))
            rad = rr[k] * (1 + (0.16 * math.cos(lobes * 2 * math.pi * j / sides) if lobes else 0))
            o = tuple(rad * x for x in d)
            if axis and wide > 1.001 and axis != (0.0, 0.0, 0.0):
                e = dot(o, axis) * (wide - 1)
                o = tuple(x + e * y for x, y in zip(o, axis))
            ring.append(tuple(x + y for x, y in zip(path[k], o)))
            nrm.append(d)
        rings.append(ring)
        norms.append(nrm)
    part = Part(name)
    part.tone = _next_tone()
    per = 2 * math.pi * (sum(rr) / n) / sides
    for k in range(n if closed else n - 1):
        k2 = (k + 1) % n
        for j in range(sides):
            j2 = (j + 1) % sides
            pts = [rings[k][j], rings[k][j2], rings[k2][j2], rings[k2][j]]
            nn = [norms[k][j], norms[k][j2], norms[k2][j2], norms[k2][j]]
            uv = [(ln[k], j * per), (ln[k], (j + 1) * per), (ln[k + 1], (j + 1) * per), (ln[k + 1], j * per)]
            part.face(pts, uv, mat, n=None if lobes else nn, slot=slot, flags=flags, rank=1, sg=0,
                      patch=1000 + k * 32 + j, tag="side")
    if not closed:
        for k, sgn in ((0, -1), (n - 1, 1)):
            ring = rings[k] if sgn > 0 else rings[k][::-1]
            hid = not caps
            part.face(ring, [(q[0], q[1]) for q in ring], mat, hidden=hid, slot=slot, flags=flags, rank=1,
                      sg=10 + k % 2, patch=10 + (sgn > 0), tag="cap")
    return part


def rope(path, r, mat="wool", slot=0, sides=9, name="rope"):
    """Three strands, twisted. About 10 / r triangles a metre: 1,000 for a rope 2 cm thick, so show short pieces."""
    if not near():
        return tube(path, r, 4, mat, slot, name=name)
    fine, step = [tuple(map(float, path[0]))], r * 1.8
    for a, b in zip(path, path[1:]):
        n = max(1, math.ceil(math.dist(a, b) / step))
        fine += [tuple(p + (q - p) * k / n for p, q in zip(a, b)) for k in range(1, n + 1)]
    return tube(fine, r, sides, mat, slot, twist=2 * math.pi / (r * 14), lobes=3, name=name)


def cable(a, b, sag, r=0.004, segs=8, mat="rubber", slot=0, sides=6, name="cable"):
    """A cable hanging between two points."""
    segs = segs if near() else 3
    pts = []
    for k in range(segs + 1):
        t = k / segs
        pts.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t - sag * 4 * t * (1 - t)))
    return tube(pts, r, sides, mat, slot, name=name)


def folded(line, along, thick=0.0024, axis="x", radius=0.0, segs=2, mat="steel", slot=0, hide=(), bevel=0.0, name="folded"):
    """Sheet metal bent along a line in the outline plane, pulled along an axis.

    line  corner points of the inner side of the sheet; the sheet lies to the right of the direction
          of travel. radius rounds the bends.
    """
    pts = [tuple(map(float, p[:2])) for p in line]
    n = len(pts)
    off = []
    for k in range(n):
        ds = []
        if k:
            ds.append(unit((pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1], 0)))
        if k < n - 1:
            ds.append(unit((pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1], 0)))
        if len(ds) == 1:
            nx, ny = ds[0][1], -ds[0][0]
            off.append((pts[k][0] + nx * thick, pts[k][1] + ny * thick, 1))
        else:
            n1, n2 = (ds[0][1], -ds[0][0]), (ds[1][1], -ds[1][0])
            mx, my = n1[0] + n2[0], n1[1] + n2[1]
            q = 2 * thick / (mx * mx + my * my)
            off.append((pts[k][0] + mx * q, pts[k][1] + my * q, ds[0][0] * ds[1][1] - ds[0][1] * ds[1][0]))
    a, b = [], []
    for k in range(n):
        r = radius if 0 < k < n - 1 else 0.0
        left = off[k][2] > 0                      # bends to the left: the line is the inside of the bend
        a.append((pts[k][0], pts[k][1], r if left else r + thick, segs) if r else pts[k])
        b.append((off[k][0], off[k][1], r + thick if left else r, segs) if r else off[k][:2])
    outline = b + a[::-1]
    area = sum(outline[k - 1][0] * outline[k][1] - outline[k][0] * outline[k - 1][1] for k in range(len(outline)))
    tags = [f"out{k}" for k in range(n - 1)] + ["rim1"] + [f"in{k}" for k in reversed(range(n - 1))] + ["rim0"]
    if area < 0:
        outline = outline[::-1]
        m = len(tags)
        tags = [tags[(m - 2 - k) % m] for k in range(m)]
    return prism(outline, along, axis, mat, slot, bevel, 1, segs, hide, tags, name=name)


def frame(x, z, section, axis="y", mat="wood_paint_milk", slot=0, name="frame", hide=()):
    """A rectangular frame with mitred corners.

    x, z     inner opening as spans
    section  outline of the bar: (out, forward) with out = 0 at the opening growing outwards and
             forward growing towards the viewer; corners may carry a radius
    """
    x, z = span(x), span(z, False)
    P, R, S = _corners(section, 1)
    prof = _ring(P, R, S, [0.0] * len(P))
    kinds = _kinds(P, S)
    m = len(prof)
    per = [0.0]
    for k in range(m):
        q, r = prof[k], prof[(k + 1) % m]
        per.append(per[-1] + math.hypot(r[0] - q[0], r[1] - q[1]))
    corners = [(x[0], z[0], -1, -1), (x[1], z[0], 1, -1), (x[1], z[1], 1, 1), (x[0], z[1], -1, 1)]
    hide = set(hide.split()) if isinstance(hide, str) else set(hide)
    part = Part(name)
    part.tone = _next_tone()
    for c in range(4):
        ax, az, sx, sz = corners[c]
        bx, bz, tx, tz = corners[(c + 1) % 4]
        for k in range(m):
            k2 = (k + 1) % m
            (o0, f0), (o1, f1) = prof[k], prof[k2]
            p = [(ax + sx * o0, -f0, az + sz * o0), (ax + sx * o1, -f1, az + sz * o1),
                 (bx + tx * o1, -f1, bz + tz * o1), (bx + tx * o0, -f0, bz + tz * o0)]
            along = 0 if c % 2 == 0 else 2
            uv = [(p[0][along], per[k]), (p[1][along], per[k + 1]), (p[2][along], per[k + 1]), (p[3][along], per[k])]
            kd = kinds[k]
            part.face(p[::-1], uv[::-1], mat, slot=slot, hidden=f"s{kd}" in hide, rank=1 if kd >= 0 else 0,
                      sg=c * 32 + kd if kd >= 0 else 1000 + c, patch=c * 32 + max(kd, 0), tag=f"s{kd}")
    if axis == "x":
        part = part.turn("z", 90)
    return part


# many at once

def row(make, places):
    """make(k) or a Part, set at each place (x, y, z)."""
    out = []
    for k, q in enumerate(places):
        p = make(k) if callable(make) else make
        out.append(p.at(*q))
    return out


def slats(x, z, count, gap, y, mat="wood_pine", slot=0, bevel=0.006, upright=True, hide=(), name="slats"):
    """Boards side by side with gaps, filling the span x by z. gap may be 0 for boards that touch."""
    x, z, y = span(x), span(z, False), span(y)
    out = []
    a, b = x if upright else z
    w = (b - a - gap * (count - 1)) / count
    for k in range(count):
        s = (a + k * (w + gap), a + k * (w + gap) + w)
        out.append(block(s if upright else x, y, z if upright else s, mat, slot, bevel, ["front"], hide=hide,
                         grain="z" if upright else "x", name=f"{name}{k}"))
    return out


def tongue_groove(x, z, count, y, mat="wood_paint_milk", slot=0, groove=0.008, depth=0.006, name="matchboard", back=True):
    """Matchboard: one sheet with V-grooves, front at y[0]. Far away it is flat."""
    x, z, y = span(x), span(z, False), span(y)
    w = (x[1] - x[0]) / count
    if not near():
        return block(x, y, z, mat, slot, grain="z", hide="" if back else "back", name=name)
    line = [(x[0], y[0])]
    for k in range(1, count):
        c = x[0] + k * w
        line += [(c - groove / 2, y[0]), (c, y[0] + depth), (c + groove / 2, y[0])]
    line.append((x[1], y[0]))
    outline = line + [(x[1], y[1]), (x[0], y[1])]
    tags = []
    for k in range(count):
        tags += ["front"] + (["groove", "groove"] if k < count - 1 else [])
    return prism(outline, z, "z", mat, slot, tags=tags + ["right", "back", "left"], end_tags=("bottom", "top"),
                 hide=() if back else ("back",), name=name)


def grid(x, z, nx, nz, r, y=0.0, mat="steel", slot=0, sides=4, rim=None, name="grid"):
    """Welded wire grid in the plane y: nx upright wires in front of nz level wires, with a thicker rim."""
    x, z = span(x), span(z, False)
    out = []
    if not near():
        nx, nz = max(2, nx // 2), max(2, nz // 2)
    for k in range(nx):
        q = x[0] + (x[1] - x[0]) * (k + 0.5) / nx
        out.append(tube([(q, y - r, z[0]), (q, y - r, z[1])], r, sides, mat, slot, caps=False, name=f"{name}_v{k}"))
    for k in range(nz):
        q = z[0] + (z[1] - z[0]) * (k + 0.5) / nz
        out.append(tube([(x[0], y + r, q), (x[1], y + r, q)], r, sides, mat, slot, caps=False, name=f"{name}_h{k}"))
    if rim:
        c = bend([(0, y, z[0]), (x[1], y, z[0]), (x[1], y, z[1]), (x[0], y, z[1]), (x[0], y, z[0]), (0, y, z[0])],
                 rim * 3, 2)
        out.append(tube(c[:-1], rim, max(6, sides), mat, slot, closed=True, name=f"{name}_rim"))
    return out


def basket(x, y, z, wires=(8, 6, 4), r=0.0022, rim=0.004, taper=0.9, mat="steel", slot=0, name="basket"):
    """An open wire basket. taper is the size of the floor relative to the rim."""
    x, y, z = span(x), span(y), span(z, False)
    cx, cy = (x[0] + x[1]) / 2, (y[0] + y[1]) / 2
    hx, hy = (x[1] - x[0]) / 2, (y[1] - y[0]) / 2
    nx, ny, nz = wires if near() else tuple(max(2, w // 2) for w in wires)
    out = []
    corner = min(hx, hy) * 0.3                         # the upright wires keep to the straight sides of the rim

    def ring(h, k):
        s = taper + (1 - taper) * (h - z[0]) / (z[1] - z[0])
        q = bend([(cx, cy - hy * s, h), (cx + hx * s, cy - hy * s, h), (cx + hx * s, cy + hy * s, h),
                  (cx - hx * s, cy + hy * s, h), (cx - hx * s, cy - hy * s, h), (cx, cy - hy * s, h)], corner, 2)
        return tube(q[:-1], k, 6 if k > r else 4, mat, slot, closed=True, name=f"{name}_ring")

    out.append(ring(z[1], rim))
    for k in range(nz):
        out.append(ring(z[0] + (z[1] - z[0]) * k / nz, r))
    for k in range(nx):
        t = (1 - corner / hx) * (2 * k / (nx - 1) - 1)
        b = taper
        out.append(tube([(cx + hx * t, cy - hy, z[1]), (cx + hx * t * b, cy - hy * b, z[0]),
                         (cx + hx * t * b, cy + hy * b, z[0]), (cx + hx * t, cy + hy, z[1])], r, 4, mat, slot, caps=False,
                        name=f"{name}_u"))
    for k in range(ny):
        t = (1 - corner / hy) * (2 * k / (ny - 1) - 1)
        b = taper
        out.append(tube([(cx - hx, cy + hy * t, z[1]), (cx - hx * b, cy + hy * t * b, z[0]),
                         (cx + hx * b, cy + hy * t * b, z[0]), (cx + hx, cy + hy * t, z[1])], r, 4, mat, slot, caps=False,
                        name=f"{name}_w"))
    return out


# free surfaces

def decal(points, way, mat, slot=0, uv=None, flags=0, dim=1.0, name="decal", tag="decal"):
    """One flat polygon that looks to `way`, for prints, holes and gaps: lay it half a millimetre above the ground.

    way  a direction, or 'front back left right top bottom'. dim darkens it (0.15 for a hole).
    """
    way = {"front": (0, -1, 0), "back": (0, 1, 0), "left": (-1, 0, 0), "right": (1, 0, 0), "top": (0, 0, 1), "bottom": (0, 0, -1)}.get(way, way)
    pts = [tuple(p) for p in points]
    a, b = ((0, 2) if abs(way[1]) > 0.7 else (1, 2) if abs(way[0]) > 0.7 else (0, 1))
    uv = list(uv) if uv else [(p[a], p[b]) for p in pts]
    if dot(newell(pts), way) < 0:
        pts.reverse(); uv.reverse()
    q = Part(name)
    q.sheet = True
    q.tone = _next_tone()
    q.face(pts, uv, mat, slot=slot, flags=flags, rank=1, dim=dim, tag=tag)
    return q


def surface(points, mat="paper", slot=0, normals=None, uv=None, flags=0, wrap=False, back=None, thick=0.0,
            name="surface", tag="front"):
    """A surface through a grid of points, points[row][column], seen from the side where columns run
    to the right and rows run up.

    back   None: one-sided. 'same' or a material: a second side, thick apart.
    normals, uv  the same grid shape; normals from a finer surface make few triangles look round.
    """
    rows, cols = len(points), len(points[0])
    part = Part(name)
    part.tone = _next_tone()
    part.sheet = back is None
    if uv is None:
        uv = []
        acc = [0.0] * cols
        for r in range(rows):
            line, d = [], 0.0
            for c in range(cols):
                if c:
                    d += math.dist(points[r][c], points[r][c - 1])
                if r:
                    acc[c] += math.dist(points[r][c], points[r - 1][c])
                line.append((d, acc[c]))
            uv.append(line)
    if normals is None:
        normals = []
        for r in range(rows):
            line = []
            for c in range(cols):
                a = sub(points[r][min(cols - 1, c + 1)], points[r][max(0, c - 1)])
                b = sub(points[min(rows - 1, r + 1)][c], points[max(0, r - 1)][c])
                line.append(unit(cross(a, b)))
            normals.append(line)
    last = cols if wrap else cols - 1
    for r in range(rows - 1):
        for c in range(last):
            c2 = (c + 1) % cols
            ids = ((r, c), (r, c2), (r + 1, c2), (r + 1, c))
            part.face([points[a][b] for a, b in ids], [uv[a][b] for a, b in ids], mat, n=[normals[a][b] for a, b in ids],
                      slot=slot, flags=flags, rank=1, sg=0, patch=1000 + r * cols + c, tag=tag)
    if back is not None:
        m2 = mat if back == "same" else back
        bp = [[tuple(p - q * thick for p, q in zip(points[r][c], normals[r][c])) for c in range(cols)] for r in range(rows)]
        for r in range(rows - 1):
            for c in range(last):
                c2 = (c + 1) % cols
                ids = ((r, c), (r + 1, c), (r + 1, c2), (r, c2))
                part.face([bp[a][b] for a, b in ids], [uv[a][b] for a, b in ids], m2,
                          n=[tuple(-q for q in normals[a][b]) for a, b in ids], slot=slot, flags=flags & ~1, rank=1, sg=1,
                          patch=5000 + r * cols + c, tag="back")
        if thick > 0 and not wrap:
            rim = [(0, c) for c in range(cols)] + [(r, cols - 1) for r in range(1, rows)] \
                + [(rows - 1, c) for c in range(cols - 2, -1, -1)] + [(r, 0) for r in range(rows - 2, 0, -1)]
            for k in range(len(rim)):
                (a, b), (c, d) = rim[k], rim[(k + 1) % len(rim)]
                part.face([bp[a][b], bp[c][d], points[c][d], points[a][b]], [(0, 0), (0.01, 0), (0.01, thick), (0, thick)],
                          m2, slot=slot, flags=flags & ~1, rank=0, sg=2, patch=9000 + k, tag="rim")
    return part


def cloth(x, edge_y, z, over, drop, waves=5, depth=0.012, thick=0.003, mat="cotton", slot=0, sway=True, name="cloth"):
    """A cloth lying on a surface and hanging over its front edge.

    x       span; edge_y the edge it hangs over (front, towards -y); z height of the surface
    over    how far it lies on the surface behind the edge; drop how far it hangs
    waves   folds along the hem, depth their size
    """
    x = span(x)
    cols = waves * 4 + 1 if near() else 5
    lay = [(over, 0.0), (0.012, 0.0)]
    hang = [0.0, 0.25, 0.6, 1.0] if near() else [0.0, 1.0]
    pts = []
    for h in reversed(hang):
        line = []
        for c in range(cols):
            t = c / (cols - 1)
            w = math.sin(2 * math.pi * waves * t) * depth * h if near() else 0.0
            lift = 0.012 * (1 - h) if h < 0.01 else 0.0
            line.append((x[0] + (x[1] - x[0]) * t, edge_y - 0.004 - depth * h - w, z - 0.006 - (drop - 0.006) * h + lift * 0))
        pts.append(line)
    for d, _ in reversed(lay):
        pts.append([(x[0] + (x[1] - x[0]) * c / (cols - 1), edge_y + d, z + thick) for c in range(cols)])
    return surface(pts, mat, slot, flags=CLOTH if sway else 0, back="same", thick=thick, name=name)


def hull_area(part):
    return sum(math.sqrt(dot(a, a)) / 2 for a in (newell([part.v[i] for i in f.i]) for f in part.f))


__all__ = ["block", "board", "plate", "prism", "rect", "disc", "lathe", "ball", "bend", "helix", "tube", "rope", "cable",
           "folded", "frame", "row", "slats", "tongue_groove", "grid", "basket", "surface", "decal", "cloth", "join", "near", "span"]
