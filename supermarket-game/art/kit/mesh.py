"""Polygon meshes for the kit: small, exact, deterministic.

A Part is a list of points and a list of faces with any number of corners. Neighbouring
faces share points, so a cut through one face also gives its neighbours the new point and
no seam can open. Triangles are made at the very end.

Coordinates are Blender's: x to the right, the front looks to -y, z is up. Metres.
"""
from __future__ import annotations

import math

import numpy as np

LABEL, LAMP, GLASS, CLOTH = 1, 2, 4, 8

SOFT = math.cos(math.radians(75.0))    # edges flatter than this are shaded as one surface
SOFT_MAIN = math.cos(math.radians(50.0))


class Face:
    """One polygon, counter-clockwise seen from outside.

    rank: 1 for a main surface, 0 for a bevel. Main surfaces keep their own normal, bevels
          take over the normals of the main surfaces they join. That is what makes even a
          one-step bevel look round.
    sg:   smoothing group; -1 joins every group, two different groups meet in a hard edge.
    patch: faces cut from the same flat surface keep one number.
    dim:  multiplies the baked openness: below 1 for holes and gaps that are only drawn. A list has one for every
          corner: the line round the foot of something. Such faces are cut already, and get no loops.
    """

    __slots__ = ("i", "uv", "mat", "slot", "flags", "rank", "sg", "patch", "n", "tag", "dim")

    def __init__(self, i, uv, mat, slot=0, flags=0, rank=1, sg=0, patch=0, n=None, tag="", dim=1.0):
        self.i = i
        self.uv = uv
        self.mat = mat
        self.slot = slot
        self.flags = flags
        self.rank = rank
        self.sg = sg
        self.patch = patch
        self.n = n
        self.tag = tag
        self.dim = dim

    def copy(self):
        return Face(list(self.i), list(self.uv), self.mat, self.slot, self.flags, self.rank,
                    self.sg, self.patch, None if self.n is None else list(self.n), self.tag, self.dim)

    def like(self, i, uv, n=None):
        return Face(i, uv, self.mat, self.slot, self.flags, self.rank, self.sg, self.patch, n, self.tag, self.dim)


def newell(pts):
    """Area vector of a polygon (length is twice the area)."""
    x = y = z = 0.0
    ax, ay, az = pts[-1]
    for bx, by, bz in pts:
        x += (ay - by) * (az + bz)
        y += (az - bz) * (ax + bx)
        z += (ax - bx) * (ay + by)
        ax, ay, az = bx, by, bz
    return x, y, z


def unit(v):
    x, y, z = v
    l = math.sqrt(x * x + y * y + z * z)
    if l < 1e-20:
        return (0.0, 0.0, 0.0)
    return (x / l, y / l, z / l)


def dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def sub(a, b):
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def lerp(a, b, t):
    return tuple(p + (q - p) * t for p, q in zip(a, b))


def rotation(axis, degrees):
    a = math.radians(degrees)
    c, s = math.cos(a), math.sin(a)
    if axis == "x":
        return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
    if axis == "y":
        return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
    if axis == "z":
        return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
    x, y, z = unit(axis)
    k = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + s * k + (1 - c) * (k @ k)


class Part:
    """A piece of geometry with materials. All methods return a new part."""

    def __init__(self, name="part"):
        self.name = name
        self.v: list[tuple] = []
        self.f: list[Face] = []
        self.ghosts: list[list[tuple]] = []   # faces left out because something covers them
        self.sheet = False                    # open edges are meant to be there
        self.tone = 0                         # shifts the detail coordinates, so that no two boards share a grain
        self._weld: dict = {}

    # building

    def point(self, p, weld=True):
        p = (float(p[0]), float(p[1]), float(p[2]))
        if not weld:
            self.v.append(p)
            return len(self.v) - 1
        k = (round(p[0] * 1e6), round(p[1] * 1e6), round(p[2] * 1e6))
        i = self._weld.get(k)
        if i is None:
            i = len(self.v)
            self._weld[k] = i
            self.v.append(p)
        return i

    def face(self, pts, uv, mat, n=None, hidden=False, **kw):
        """Adds a polygon; repeated points are dropped, collapsed polygons are ignored."""
        idx, uvs, ns = [], [], []
        for k, p in enumerate(pts):
            i = self.point(p)
            if idx and idx[-1] == i:
                continue
            idx.append(i)
            uvs.append((float(uv[k][0]), float(uv[k][1])))
            if n is not None:
                ns.append(tuple(float(c) for c in n[k]))
        if len(idx) > 1 and idx[0] == idx[-1]:
            idx.pop(); uvs.pop()
            if n is not None:
                ns.pop()
        if len(set(idx)) < 3:
            return None
        if hidden:
            self.ghosts.append([self.v[i] for i in idx])
            return None
        f = Face(idx, uvs, mat, n=ns if n is not None else None, **kw)
        self.f.append(f)
        return f

    # placing

    def copy(self, name=None):
        p = Part(name or self.name)
        p.v = list(self.v)
        p.f = [f.copy() for f in self.f]
        p.ghosts = [list(g) for g in self.ghosts]
        p.sheet = self.sheet
        p.tone = self.tone
        p._weld = dict(self._weld)
        return p

    def transform(self, m, t=(0, 0, 0)):
        """Applies the 3 x 3 matrix m, then moves by t."""
        m = np.asarray(m, float)
        t = np.asarray(t, float)
        p = Part(self.name)
        p.sheet, p.tone = self.sheet, self.tone

        def go(pts):
            return [tuple(r) for r in (np.asarray(pts, float).reshape(-1, 3) @ m.T + t).tolist()]

        p.v = go(self.v)
        p.ghosts = [go(g) for g in self.ghosts]
        flip = np.linalg.det(m) < 0
        nm = np.linalg.inv(m).T
        for f in self.f:
            g = f.copy()
            if g.n is not None:
                g.n = [unit(r) for r in (np.asarray(g.n) @ nm.T).tolist()]
            if flip:
                g.i.reverse(); g.uv.reverse()
                if g.n is not None:
                    g.n.reverse()
            p.f.append(g)
        if flip:
            p.ghosts = [list(reversed(g)) for g in p.ghosts]
        p._weld = {(round(a * 1e6), round(b * 1e6), round(c * 1e6)): i for i, (a, b, c) in enumerate(p.v)}
        return p

    def at(self, x=0.0, y=0.0, z=0.0):
        return self.transform(np.eye(3), (x, y, z))

    def turn(self, axis, degrees, about=(0, 0, 0)):
        m = rotation(axis, degrees)
        a = np.asarray(about, float)
        return self.transform(m, a - m @ a)

    def scale(self, sx, sy=None, sz=None):
        sy = sx if sy is None else sy
        sz = sx if sz is None else sz
        return self.transform(np.diag([sx, sy, sz]))

    def mirror(self, axis="x", at=0.0):
        """Mirrored copy. Not for parts with lettering or labels."""
        k = "xyz".index(axis)
        m = np.eye(3); m[k, k] = -1
        t = [0, 0, 0]; t[k] = 2 * at
        return self.transform(m, t)

    def warp(self, fn):
        """Moves every point: fn(x, y, z) returns the new place. For dents, bulges, sag."""
        p = self.copy()
        e = 1e-4

        def bent(q, n):
            """Two directions in the surface, carried along, span the new surface."""
            a = unit(cross(n, (0.0, 0.0, 1.0) if abs(n[2]) < 0.9 else (1.0, 0.0, 0.0)))
            b = cross(n, a)
            moved = [sub(fn(*[c + e * k for c, k in zip(q, t)]), fn(*[c - e * k for c, k in zip(q, t)])) for t in (a, b)]
            return unit(cross(*moved))
        for f in p.f:
            if f.n is not None:
                f.n = [bent(self.v[i], n) for i, n in zip(f.i, f.n)]
        p.v = [tuple(float(c) for c in fn(*q)) for q in self.v]
        p.ghosts = [[tuple(float(c) for c in fn(*q)) for q in g] for g in self.ghosts]
        p._weld = {(round(a * 1e6), round(b * 1e6), round(c * 1e6)): i for i, (a, b, c) in enumerate(p.v)}
        return p

    def named(self, name):
        self.name = name
        return self

    # looks

    def _chosen(self, tag, where):
        for f in self.f:
            if tag is not None and f.tag not in ((tag,) if isinstance(tag, str) else tag):
                continue
            if where is not None:
                pts = [self.v[i] for i in f.i]
                c = tuple(sum(q[k] for q in pts) / len(pts) for k in range(3))
                if not where(c, unit(newell(pts))):
                    continue
            yield f

    def paint(self, mat=None, slot=None, tag=None, where=None, flags=None):
        """Another material or colour slot for some faces, chosen by tag or by where(centre, normal)."""
        p = self.copy()
        for f in p._chosen(tag, where):
            if mat is not None:
                f.mat = mat
            if slot is not None:
                f.slot = slot
            if flags is not None:
                f.flags = flags
        return p

    def flip(self):
        """Turned inside out: for the inner side of boxes and bowls."""
        p = self.copy()
        for f in p.f:
            f.i.reverse()
            f.uv.reverse()
            if f.n is not None:
                f.n = [(-a, -b, -c) for a, b, c in reversed(f.n)]
        return p

    def only(self, *tags):
        """Just the faces with these tags; the rest is dropped and not missed by the checker."""
        p = self.copy()
        p.f = [f for f in p.f if f.tag in tags]
        p.sheet = True
        return p.compact()

    def without(self, *tags):
        p = self.copy()
        p.f = [f for f in p.f if f.tag not in tags]
        p.sheet = True
        return p.compact()

    def shift_grain(self, u, v):
        p = self.copy()
        for f in p.f:
            if not f.flags & LABEL:
                f.uv = [(a + u, b + v) for a, b in f.uv]
        return p

    # measuring

    def bounds(self):
        if not self.v:
            return np.zeros(3), np.zeros(3)
        a = np.asarray(self.v)
        return a.min(0), a.max(0)

    def triangles(self):
        return sum(len(f.i) - 2 for f in self.f)

    # cutting

    def edges(self):
        """edge (low, high) -> list of (face, corner)."""
        e = {}
        for fi, f in enumerate(self.f):
            n = len(f.i)
            for k in range(n):
                a, b = f.i[k], f.i[(k + 1) % n]
                e.setdefault((a, b) if a < b else (b, a), []).append((fi, k))
        return e

    def cut_faces(self, chosen, normal, offset):
        """Cuts the chosen (convex) faces along the plane dot(normal, p) = offset, in place.

        Faces next to them receive the new points but stay whole.
        """
        chosen = set(chosen)
        eps = 1e-6
        side = {}

        def s(i):
            d = side.get(i)
            if d is None:
                d = side[i] = dot(normal, self.v[i]) - offset
            return d

        split = {}
        for fi in sorted(chosen):
            f = self.f[fi]
            n = len(f.i)
            for k in range(n):
                a, b = f.i[k], f.i[(k + 1) % n]
                da, db = s(a), s(b)
                if (da > eps and db < -eps) or (da < -eps and db > eps):
                    key = (a, b) if a < b else (b, a)
                    if key not in split:
                        lo, hi = key
                        t = s(lo) / (s(lo) - s(hi))
                        split[key] = (self.point(lerp(self.v[lo], self.v[hi], t), weld=False), t)
        if split:
            for f in self.f:
                n = len(f.i)
                i2, uv2, n2 = [], [], []
                touched = False
                for k in range(n):
                    a, b = f.i[k], f.i[(k + 1) % n]
                    i2.append(a); uv2.append(f.uv[k])
                    if f.n is not None:
                        n2.append(f.n[k])
                    key = (a, b) if a < b else (b, a)
                    hit = split.get(key)
                    if hit:
                        touched = True
                        m, t = hit
                        t = t if a == key[0] else 1 - t
                        i2.append(m); uv2.append(lerp(f.uv[k], f.uv[(k + 1) % n], t))
                        if f.n is not None:
                            n2.append(unit(lerp(f.n[k], f.n[(k + 1) % n], t)))
                if touched:
                    f.i, f.uv = i2, uv2
                    if f.n is not None:
                        f.n = n2
        for i, _ in split.values():
            side[i] = 0.0
        out = []
        for fi in sorted(chosen):
            f = self.f[fi]
            on = [k for k in range(len(f.i)) if abs(s(f.i[k])) <= eps]
            if len(on) < 2:
                continue
            a, b = on[0], on[-1]
            if len(on) > 2:      # an edge lies in the plane, or points on straight edges
                pos = any(s(i) > eps for i in f.i)
                neg = any(s(i) < -eps for i in f.i)
                if not (pos and neg):
                    continue
                best = max(((p, q) for p in on for q in on if p < q),
                           key=lambda pq: sum((x - y) ** 2 for x, y in zip(self.v[f.i[pq[0]]], self.v[f.i[pq[1]]])))
                a, b = best
            if b - a < 2 or len(f.i) - (b - a) < 2:
                continue
            one = list(range(a, b + 1))
            two = list(range(b, len(f.i))) + list(range(0, a + 1))
            g = f.like([f.i[k] for k in two], [f.uv[k] for k in two],
                       None if f.n is None else [f.n[k] for k in two])
            h = f.like([f.i[k] for k in one], [f.uv[k] for k in one],
                       None if f.n is None else [f.n[k] for k in one])
            self.f[fi] = h
            out.append(g)
        self.f.extend(out)
        return len(out)

    def slice(self, point, normal, mat=None, slot=None, keep="below", cap=True, patch=9000):
        """Cuts the part with a plane and keeps one side; the cut is closed with a new face.

        For chipped corners, mitres and notches in convex parts.
        """
        n = unit(normal)
        if keep == "above":
            n = (-n[0], -n[1], -n[2])
        d = dot(n, point)
        p = self.copy()
        p.cut_faces(range(len(p.f)), n, d)
        keepf, gone = [], []
        for f in p.f:
            m = max((dot(n, p.v[i]) - d for i in f.i), key=abs)
            (gone if m > 1e-6 else keepf).append(f)
        if not gone:
            return p
        p.f = keepf
        p.ghosts = [g for g in p.ghosts if min(dot(n, q) - d for q in g) < 1e-6]
        nxt = {}
        e = p.edges()
        for (a, b), users in e.items():
            if len(users) == 1 and abs(dot(n, p.v[a]) - d) < 2e-6 and abs(dot(n, p.v[b]) - d) < 2e-6:
                fi, k = users[0]
                f = p.f[fi]
                s0, s1 = f.i[k], f.i[(k + 1) % len(f.i)]
                nxt[s1] = s0
        p._weld = {(round(a * 1e6), round(b * 1e6), round(c * 1e6)): i for i, (a, b, c) in enumerate(p.v)}
        if cap and nxt:
            start = min(nxt)
            loop, cur = [start], nxt[start]
            while cur != start and cur in nxt and len(loop) < 999:
                loop.append(cur)
                cur = nxt[cur]
            if cur == start and len(loop) >= 3:
                u = unit(cross(n, (0.0, 0.0, 1.0) if abs(n[2]) < 0.9 else (1.0, 0.0, 0.0)))
                w = cross(n, u)
                src = keepf[0] if keepf else gone[0]
                p.f.append(Face(loop, [(dot(u, p.v[i]), dot(w, p.v[i])) for i in loop],
                                mat or src.mat, src.slot if slot is None else slot, 0, 1, patch, patch, None, "cut"))
        return p.compact()

    def compact(self):
        """Drops points no face uses."""
        used = sorted({i for f in self.f for i in f.i})
        m = {o: k for k, o in enumerate(used)}
        self.v = [self.v[i] for i in used]
        for f in self.f:
            f.i = [m[i] for i in f.i]
        self._weld = {(round(a * 1e6), round(b * 1e6), round(c * 1e6)): i for i, (a, b, c) in enumerate(self.v)}
        return self


def join(parts, name=None):
    """Several parts as one. Points are not welded across parts."""
    out = Part(name or (parts[0].name if parts else "part"))
    patch = sg = 0
    for q in parts:
        base = len(out.v)
        out.v.extend(q.v)
        out.ghosts.extend(q.ghosts)
        out.sheet = out.sheet or q.sheet
        mp = ms = 0
        for f in q.f:
            g = f.copy()
            g.i = [i + base for i in g.i]
            mp, ms = max(mp, g.patch), max(ms, g.sg)
            g.patch += patch
            if g.sg >= 0:
                g.sg += sg
            out.f.append(g)
        patch += mp + 1
        sg += ms + 1
    return out


# normals

def face_normals(part):
    ns, areas = [], []
    for f in part.f:
        a = newell([part.v[i] for i in f.i])
        l = math.sqrt(dot(a, a))
        areas.append(l / 2)
        ns.append((a[0] / l, a[1] / l, a[2] / l) if l > 1e-16 else (0.0, 0.0, 0.0))
    return ns, areas


def corner_normals(part):
    """One normal per corner of every face, by the ranks and groups described at Face."""
    ns, areas = face_normals(part)
    around = {}
    for fi, f in enumerate(part.f):
        n = len(f.i)
        for k in range(n):
            around.setdefault(f.i[k], []).append((fi, k))
    out = [[None] * len(f.i) for f in part.f]
    for i, users in around.items():
        m = len(users)
        # neighbours at this point: two faces that share an edge leaving it
        spokes = {}
        for u, (fi, k) in enumerate(users):
            f = part.f[fi]
            c = len(f.i)
            spokes.setdefault(f.i[(k + 1) % c], []).append(u)
            spokes.setdefault(f.i[(k - 1) % c], []).append(u)
        link = [[] for _ in range(m)]
        for us in spokes.values():
            for a in range(len(us)):
                for b in range(a + 1, len(us)):
                    ua, ub = us[a], us[b]
                    if ua == ub:
                        continue
                    fa, fb = part.f[users[ua][0]], part.f[users[ub][0]]
                    if fa.sg != fb.sg and fa.sg >= 0 and fb.sg >= 0:
                        continue
                    if dot(ns[users[ua][0]], ns[users[ub][0]]) < SOFT:
                        continue
                    link[ua].append(ub)
                    link[ub].append(ua)
        for u, (fi, k) in enumerate(users):
            f = part.f[fi]
            if f.n is not None:
                out[fi][k] = f.n[k]
                continue
            seen, stack = {u}, [u]
            while stack:
                for w in link[stack.pop()]:
                    if w not in seen:
                        seen.add(w)
                        stack.append(w)
            reach = sorted(seen)
            mains = [w for w in reach if part.f[users[w][0]].rank == 1]
            if f.rank == 1:
                mains = [w for w in mains if part.f[users[w][0]].sg == f.sg
                         and dot(ns[users[w][0]], ns[fi]) > SOFT_MAIN]
            use = mains or reach
            x = y = z = 0.0
            for w in use:
                gi, gk = users[w]
                g = part.f[gi]
                if g.n is not None and mains:
                    wn = g.n[gk]
                else:
                    wn = ns[gi]
                p = part.v[i]
                c = len(g.i)
                e1 = unit(sub(part.v[g.i[(gk + 1) % c]], p))
                e2 = unit(sub(part.v[g.i[(gk - 1) % c]], p))
                ang = math.acos(max(-1.0, min(1.0, dot(e1, e2))))
                wt = max(areas[gi], 1e-12) * max(ang, 1e-3)
                x += wn[0] * wt; y += wn[1] * wt; z += wn[2] * wt
            r = unit((x, y, z))
            out[fi][k] = r if r != (0.0, 0.0, 0.0) else ns[fi]
    return out


def corner_edges(part):
    """How convex every corner is, 0 to 1: bevels between main surfaces carry wear and catch light."""
    ns, _ = face_normals(part)
    convex = {}
    main = {}
    for (a, b), users in part.edges().items():
        if len(users) != 2:
            continue
        (f1, k1), (f2, _) = users
        c = max(-1.0, min(1.0, dot(ns[f1], ns[f2])))
        ang = math.acos(c)
        g = part.f[f1]
        # on which side of face 1 does face 2 fall?
        far = max((part.v[i] for i in part.f[f2].i), key=lambda q: abs(dot(ns[f1], sub(q, part.v[a]))))
        if dot(ns[f1], sub(far, part.v[a])) > 0:
            ang = -ang
        if g.rank == 1 and part.f[f2].rank == 1:
            ang = 0.0
        for i in (a, b):
            if abs(ang) > abs(convex.get(i, 0.0)):
                convex[i] = ang
    for f in part.f:
        if f.rank == 1:
            for i in f.i:
                main[i] = True
    out = []
    for f in part.f:
        if f.rank == 1:
            out.append([0.0] * len(f.i))
            continue
        vals = [max(0.0, min(1.0, convex.get(i, 0.0) / (math.pi / 5))) for i in f.i]
        inner = [i not in main for i in f.i]
        if any(inner):
            vals = [x if inside else x * 0.15 for x, inside in zip(vals, inner)]
        else:
            vals = [x * 0.7 for x in vals]
        out.append(vals)
    return out


# triangles

def triangulate(pts, normal, shade=None):
    """Corner triples for one polygon.

    Handles points in the middle of straight edges without making empty triangles, and
    splits quads along the diagonal that keeps the baked shade smooth.
    """
    n = len(pts)
    if n == 3:
        return [(0, 1, 2)]
    if n == 4:
        def flat(a, b, c):
            return dot(cross(sub(pts[b], pts[a]), sub(pts[c], pts[a])), normal)
        one = min(flat(0, 1, 2), flat(0, 2, 3))
        two = min(flat(0, 1, 3), flat(1, 2, 3))
        big = max(one, two)
        ok1, ok2 = one > big * 0.02, two > big * 0.02
        if ok1 and ok2:
            if shade is not None and abs(abs(shade[0] - shade[2]) - abs(shade[1] - shade[3])) > 0.02:
                first = abs(shade[0] - shade[2]) < abs(shade[1] - shade[3])
            else:
                d1, d2 = sub(pts[0], pts[2]), sub(pts[1], pts[3])
                first = dot(d1, d1) <= dot(d2, d2) + 1e-12
        else:
            first = ok1
        return [(0, 1, 2), (0, 2, 3)] if first else [(0, 1, 3), (1, 2, 3)]
    u = unit(cross(normal, (0.0, 0.0, 1.0) if abs(normal[2]) < 0.9 else (1.0, 0.0, 0.0)))
    w = cross(normal, u)
    q = [(dot(u, p), dot(w, p)) for p in pts]

    def area(a, b, c):
        return (q[b][0] - q[a][0]) * (q[c][1] - q[a][1]) - (q[b][1] - q[a][1]) * (q[c][0] - q[a][0])

    def worst(a, b, c):
        """Height over longest side: 0 for an empty triangle."""
        s = max((q[a][0] - q[b][0]) ** 2 + (q[a][1] - q[b][1]) ** 2, (q[b][0] - q[c][0]) ** 2 + (q[b][1] - q[c][1]) ** 2,
                (q[c][0] - q[a][0]) ** 2 + (q[c][1] - q[a][1]) ** 2)
        return area(a, b, c) / s if s > 0 else 0.0

    # ears, best shape first
    ring = list(range(n))
    out = []
    while len(ring) > 3:
        best, bk = None, None
        m = len(ring)
        for k in range(m):
            a, b, c = ring[k - 1], ring[k], ring[(k + 1) % m]
            h = worst(a, b, c)
            if h <= 1e-6:
                continue
            ok = True
            for o in ring:
                if o in (a, b, c):
                    continue
                if area(a, b, o) > 1e-12 and area(b, c, o) > 1e-12 and area(c, a, o) > -1e-12:
                    ok = False
                    break
            if not ok:
                continue
            # what stays must not become a line
            rest = ring[:k] + ring[k + 1:]
            left = sum(q[rest[j - 1]][0] * q[rest[j]][1] - q[rest[j]][0] * q[rest[j - 1]][1] for j in range(len(rest)))
            if left <= abs(h) * 1e-6:
                continue
            strip = 0.0
            if len(rest) == 3 and worst(*rest) <= 1e-6:
                strip = -10.0
            score = min(h, 0.6) + strip
            if best is None or score > best + 1e-9:
                best, bk = score, k
        if bk is None:
            bk = max(range(m), key=lambda k: worst(ring[k - 1], ring[k], ring[(k + 1) % m]))
        m = len(ring)
        out.append((ring[bk - 1], ring[bk], ring[(bk + 1) % m]))
        ring.pop(bk)
    out.append(tuple(ring))
    return out
