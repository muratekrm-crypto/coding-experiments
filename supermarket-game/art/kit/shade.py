"""Shade that is baked into the points of a piece.

openness  1 where the whole sky over a surface is free, towards 0 in corners and behind boards.
loops     extra cuts in large flat surfaces where the openness bends. The kit looks for them with
          rays and spends a share of the triangle budget on those that matter most.
"""
from __future__ import annotations

import math

import numpy as np

from .mesh import GLASS, corner_normals, cross, dot, face_normals, newell, unit


def hemisphere(n):
    """n directions around +z, denser towards it (cosine weighted), the same on every run."""
    out = []
    for k in range(n):
        u = (k + 0.5) / n
        b, f, i = 0.0, 0.5, k + 1
        while i:
            b += f * (i & 1)
            i >>= 1
            f /= 2
        r = math.sqrt(u)
        a = 2 * math.pi * b
        out.append((r * math.cos(a), r * math.sin(a), math.sqrt(1 - u)))
    return out


class Occluder:
    """Everything that throws shade on a piece: its own parts and the planes of the building it touches."""

    def __init__(self, parts, reach, planes=(), lift=0.0015, ghosts=True, glass=False):
        from mathutils import Vector
        from mathutils.bvhtree import BVHTree
        self.V = Vector
        self.reach = reach
        self.lift = lift
        verts, polys, self.two = [], [], []
        self.weight = []

        def add(pts, two, weight):
            b = len(verts)
            verts.extend(pts)
            polys.append(tuple(range(b, b + len(pts))))
            self.two.append(two)
            self.weight.append(weight)

        for p in parts:
            for f in p.f:
                if f.flags & GLASS and not glass:
                    continue
                add([p.v[i] for i in f.i], p.sheet, 1.0)
            if ghosts:
                for g in p.ghosts:
                    add(g, p.sheet, 1.0)
        self.building = len(polys)               # faces from here on belong to the building
        s = 50.0
        for axis, at in planes:
            k = "xyz".index(axis)
            q = [(-s, -s), (s, -s), (s, s), (-s, s)]
            add([p[:k] + (at,) + p[k:] for p in q], True, 0.6 if axis == "z" else 0.7)
        self.tree = BVHTree.FromPolygons(verts, polys, all_triangles=False, epsilon=0.0)
        self._dirs = {}
        self.rays = 0

    def dirs(self, n, count):
        key = (round(n[0], 3), round(n[1], 3), round(n[2], 3), count)
        d = self._dirs.get(key)
        if d is None:
            t = unit(cross(n, (0.0, 0.0, 1.0) if abs(n[2]) < 0.9 else (1.0, 0.0, 0.0)))
            b = cross(n, t)
            d = self._dirs[key] = [self.V(tuple(x * t[k] + y * b[k] + z * n[k] for k in range(3)))
                                   for x, y, z in hemisphere(count)]
        return d

    def at(self, p, n, count=64):
        """Openness at a point, or None when the point lies inside something solid."""
        o = self.V((p[0] + n[0] * self.lift, p[1] + n[1] * self.lift, p[2] + n[2] * self.lift))
        cast, reach, two, weight = self.tree.ray_cast, self.reach, self.two, self.weight
        shade = 0.0
        inside = 0
        for d in self.dirs(n, count):
            _, hn, hi, dist = cast(o, d, reach)
            if hi is None:
                continue
            if not two[hi] and hn.dot(d) > 1e-4:
                inside += 1
            q = 1 - dist / reach
            shade += weight[hi] * q
        self.rays += count
        if inside > count * 0.4:
            return None
        return max(0.0, 1 - shade / count)


def surroundings(d):
    """Floor, wall or opening a piece stands in, as planes (axis, place)."""
    w, h, dp = d.size
    out = []
    if d.stands in ("floor", "wall", "opening"):
        out.append(("z", 0.0))
    if d.wall is not None:
        out.append(("y", d.wall))
    if d.stands == "opening":
        out += [("x", -w / 2), ("x", w / 2), ("z", h)]
    if d.stands == "ceiling":
        out.append(("z", h))
    return out


class _Patch:
    """One flat surface of one part, measured in its own plane."""

    def __init__(self, part, faces, normal):
        self.part, self.normal = part, normal
        f0 = part.f[faces[0]]
        best, ax = 0.0, (1.0, 0.0, 0.0)
        for fi in faces:
            f = part.f[fi]
            for k in range(len(f.i)):
                a, b = part.v[f.i[k - 1]], part.v[f.i[k]]
                l = math.dist(a, b)
                if l > best + 1e-6:
                    best, ax = l, unit((b[0] - a[0], b[1] - a[1], b[2] - a[2]))
        if max(ax, key=abs) < 0:
            ax = (-ax[0], -ax[1], -ax[2])
        self.u, self.w = ax, cross(normal, ax)
        self.d = dot(normal, part.v[f0.i[0]])
        self.poly = [[(dot(self.u, part.v[i]), dot(self.w, part.v[i])) for i in part.f[fi].i] for fi in faces]
        us = [p[0] for q in self.poly for p in q]
        ws = [p[1] for q in self.poly for p in q]
        self.box = (min(us), max(us), min(ws), max(ws))
        # lines that are there already, such as the grooves of a matchboard
        self.lines = [sorted({round(x, 4) for x in us}), sorted({round(x, 4) for x in ws})] if len(faces) > 1 else [[], []]

    def has(self, u, w):
        for q in self.poly:
            if all((q[k][0] - q[k - 1][0]) * (w - q[k - 1][1]) - (q[k][1] - q[k - 1][1]) * (u - q[k - 1][0]) > -1e-9
                   for k in range(len(q))):
                return True
        return False

    def point(self, u, w):
        return tuple(self.u[k] * u + self.w[k] * w + self.normal[k] * self.d for k in range(3))


def _profiles(patch, occ, across, step, rays):
    """Openness along one axis of a patch, on a few lines."""
    u0, u1, w0, w1 = patch.box
    if across:
        u0, u1, w0, w1 = w0, w1, u0, u1
    length, other = u1 - u0, w1 - w0
    n = max(5, min(36, int(length / step) + 1))
    eps = min(0.004, length * 0.05)
    pos = [u0 + eps + (length - 2 * eps) * k / (n - 1) for k in range(n)]
    fr = [0.5] if other < 0.09 else [0.05, 0.5, 0.95] if other < 0.3 else [0.03, 0.27, 0.5, 0.73, 0.97]

    def val(s, t):
        u, w = (t, s) if across else (s, t)
        if not patch.has(u, w):
            return None
        return occ.at(patch.point(u, w), patch.normal, rays)

    rows = {}
    borders = []
    for k, q in enumerate(fr):
        t = w0 + other * q
        line = [val(s, t) for s in pos]
        rows[k] = line
        for j in range(n - 1):
            if (line[j] is None) != (line[j + 1] is None):
                a, b = pos[j], pos[j + 1]
                va = line[j] is None
                for _ in range(6):
                    m = (a + b) / 2
                    if (val(m, t) is None) == va:
                        a = m
                    else:
                        b = m
                free = b if va else a
                borders.append(free + (0.0012 if va else -0.0012))
    extra = []
    for b in sorted(borders):
        if not extra or b - extra[-1] > 0.004:
            extra.append(b)
    if extra:
        for e in extra:
            pos.append(e)
            for k, q in enumerate(fr):
                rows[k].append(val(e, w0 + other * q))
        order = sorted(range(len(pos)), key=lambda k: pos[k])
        pos = [pos[k] for k in order]
        for k in rows:
            rows[k] = [rows[k][j] for j in order]
    F = np.array([[np.nan if x is None else x for x in rows[k]] for k in range(len(fr))])
    return np.array(pos), F, (u0, u1)


def add_loops(parts, occ, budget, tol=0.07, smallest=0.12, step=0.025, rays=28, limit=6):
    """Cuts loops into flat surfaces, best first, until the shade is right within tol or the budget is spent.

    parts   list of parts (changed in place). Returns the number of triangles added.
    """
    axes = []
    for pi, part in enumerate(parts):
        ns, areas = face_normals(part)
        groups = {}
        for fi, f in enumerate(part.f):
            if f.rank == 1 and f.n is None and not f.flags & GLASS and not isinstance(f.dim, list):
                n = ns[fi]
                plane = (f.tag, *(round(x, 3) for x in n), round(dot(n, part.v[f.i[0]]), 4))
                groups.setdefault(plane, []).append(fi)
        for number, faces in enumerate(groups.values()):
            for fi in faces:
                part.f[fi].patch = 100000 + number         # stays with a face when it is cut
        for key, faces in groups.items():
            n = ns[faces[0]]
            key = part.f[faces[0]].patch
            if sum(areas[k] for k in faces) < smallest * 0.03:
                continue
            pt = _Patch(part, faces, n)
            u0, u1, w0, w1 = pt.box
            for across, length, other in ((False, u1 - u0, w1 - w0), (True, w1 - w0, u1 - u0)):
                if length < smallest or other < 0.02:
                    continue
                pos, F, ext = _profiles(pt, occ, across, step, rays)
                if np.isnan(F).all():
                    continue
                axes.append({"part": pi, "key": key, "patch": pt, "across": across, "pos": pos, "F": F,
                             "ext": ext, "cuts": [], "other": other, "lines": pt.lines[1 if across else 0]})
    twin = {}
    for a in axes:
        twin[(a["part"], a["key"], a["across"])] = a

    def worst(a):
        pos, F = a["pos"], a["F"]
        there = [int(np.argmin(np.abs(pos - x))) for x in a["lines"]]
        knots = sorted({0, len(pos) - 1, *a["cuts"], *there})
        err = np.zeros(len(pos))
        for row in F:
            ok = ~np.isnan(row)
            if ok.sum() < 2:
                continue
            ks = [k for k in knots if ok[k]]
            first, last = np.flatnonzero(ok)[[0, -1]]
            ks = sorted(set(ks) | {int(first), int(last)})
            e = np.abs(row - np.interp(pos, pos[ks], row[ks]))
            e[~ok] = 0
            err = np.maximum(err, e)
            for m in (first, last):          # the shade starts here: needs a cut of its own
                if m not in (0, len(pos) - 1) and m not in a["cuts"]:
                    err[m] = max(err[m], 0.35 * abs(1 - row[m]) + tol)
        gap = 0.012
        for k in knots:
            err[np.abs(pos - pos[k]) < gap] = 0
        for edge in a["ext"]:
            err[np.abs(pos - edge) < gap] = 0
        k = int(np.argmax(err))
        return float(err[k]), k

    for a in axes:
        a["best"] = worst(a)
    spent = 0
    while axes:
        def gain(a):
            return a["best"][0] * min(1.0, 0.45 + a["other"]) if len(a["cuts"]) < limit * 3 else 0
        a = max(axes, key=gain)
        if a["best"][0] < tol or gain(a) <= 0:
            break
        t = twin.get((a["part"], a["key"], not a["across"]))
        cost = 2 * (1 + (len(t["cuts"]) + max(0, len(t["lines"]) - 2) if t else 0)) + 2
        if spent + cost > budget:
            a["best"] = (0.0, 0)
            continue
        spent += cost
        a["cuts"].append(a["best"][1])
        a["best"] = worst(a)
    for a in axes:
        part = parts[a["part"]]
        axis = a["patch"].w if a["across"] else a["patch"].u
        for k in sorted(a["cuts"]):
            faces = [fi for fi, f in enumerate(part.f) if f.patch == a["key"] and f.rank == 1]
            part.cut_faces(faces, axis, float(a["pos"][k]))
    return spent


def openness(part, occ, rays=96, inset=0.006, floor=0.12):
    """Openness for every corner of a part. Corners that share a point and a normal share the value."""
    norms = corner_normals(part)
    groups = {}
    for fi, f in enumerate(part.f):
        c = [sum(part.v[i][k] for i in f.i) / len(f.i) for k in range(3)]
        for k, i in enumerate(f.i):
            n = norms[fi][k]
            key = (i, round(n[0], 2), round(n[1], 2), round(n[2], 2))
            groups.setdefault(key, []).append((fi, k, c, n))
    out = [[1.0] * len(f.i) for f in part.f]
    for (i, *_), users in groups.items():
        p = part.v[i]
        vals = []
        for fi, k, c, n in users[:6]:
            d = (c[0] - p[0], c[1] - p[1], c[2] - p[2])
            l = math.sqrt(dot(d, d))
            t = min(inset / l, 0.3) if l > 0 else 0
            v = occ.at((p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t), n, rays)
            if v is not None:
                vals.append(v)
        val = sum(vals) / len(vals) if vals else floor
        val = max(floor, val)
        for fi, k, _, _ in users:
            dim = part.f[fi].dim
            out[fi][k] = val * (dim[k] if isinstance(dim, list) else dim)
    return norms, out
