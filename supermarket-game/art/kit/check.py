"""The checker. Every build runs it; a piece with an error is not packed.

Messages say what is wrong, where, and in which part, so that one can fix them without a picture.
"""
from __future__ import annotations

import math

import numpy as np

from . import specs
from .mesh import LABEL, dot, newell, unit
from .shade import Occluder, surroundings

SIZE_TOLERANCE = 0.005


def _mm(p):
    return "(" + ", ".join(f"{c * 1000:.0f}" for c in p) + ") mm"


def check(built):
    """List of errors, empty if all is well."""
    d = built.d
    out = []
    out += budget(built)
    out += size(built)
    out += solids(built)
    out += triangles(built)
    if built.d.labels:
        out += labels(built)
    out += slots(built)
    out += levels(built)
    out += moving(built)
    if len(built.lods) > 1:
        out += silhouettes(built)
    return [f"{d.name}: {e}" for e in out]


def _all_parts(built):
    for q in built.parts:
        yield "", q
    for name, m in built.moving_near.items():
        for q in m.parts:
            yield f"{name}/", q


def _whole(built, lod):
    """Points and triangles of one version with moving parts at rest."""
    P, T, base = [], [], 0
    for mesh, pivot in [(built.lods[lod], (0, 0, 0))] + [(m["lods"][lod], m["pivot"]) for m in built.moving.values()]:
        P.append(mesh.p + np.array(pivot))
        T.append(mesh.index.reshape(-1, 3) + base)
        base += len(mesh.p)
    return np.concatenate(P), np.concatenate(T)


def budget(built):
    out = []
    counts = []
    for k in range(len(built.lods)):
        n = built.lods[k].triangles + sum(m["lods"][k].triangles for m in built.moving.values())
        counts.append(n)
        name = ("near", "far")[k] if k < 2 else f"version {k}"
        if n > built.d.tris[k]:
            parts = ""
            if k == 0:
                big = sorted(((q.triangles(), where + q.name) for where, q in _all_parts(built)), reverse=True)[:4]
                parts = "; the largest parts: " + ", ".join(f"{b} {a}" for a, b in big)
            out.append(f"{n} triangles in the {name} version, {built.d.tris[k]} allowed{parts}")
        if n == 0:
            out.append(f"the {name} version is empty")
    if len(counts) > 1 and counts[1] >= counts[0] > 0:
        out.append(f"the far version has {counts[1]} triangles, not fewer than the near one with {counts[0]}")
    return out


def size(built):
    d = built.d
    w, h, dp = d.size
    P, _ = _whole(built, 0)
    if not len(P):
        return []
    lo, hi = P.min(0), P.max(0)
    out = []
    t = SIZE_TOLERANCE
    names = ("width", "depth", "height")
    want = (w, dp, h)
    if d.stands in ("floor", "wall") or d.kind == "goods":
        if lo[2] < -0.001:
            low = [(min(v[2] for v in q.v), where + q.name) for where, q in _all_parts(built)]
            under = sorted(x for x in low if x[0] < -0.001)
            out.append("under the floor: " + ", ".join(f"{n} by {-z * 1000:.1f} mm" for z, n in under[:4]))
        elif lo[2] > 0.001:
            out.append(f"origin: the lowest point is {lo[2] * 1000:.1f} mm above the floor, it should stand on it")
    for k in range(3):
        got = hi[k] - lo[k]
        extra = d.overhang if k == 1 else 0.0
        if got < want[k] - t or got > want[k] + t + extra:
            out.append(f"size: {names[k]} is {got * 1000:.0f} mm, the spec says {want[k] * 1000:.0f} mm")
    if not d.overhang:
        for k in (0, 1):
            c = (hi[k] + lo[k]) / 2
            if k == 1 and d.stands == "hung":
                c = hi[1] - d.wall
            if abs(c) > t:
                out.append(f"origin: the {'back' if k == 1 and d.stands == 'hung' else 'middle'} is {c * 1000:.0f} mm off in {'xy'[k]}, it should be at the {'wall' if k == 1 and d.stands == 'hung' else 'middle of the footprint'}")
    elif abs(hi[0] + lo[0]) / 2 > t:
        out.append(f"origin: the middle is {(hi[0] + lo[0]) * 500:.0f} mm off in x, it should be the middle of the footprint")
    return out


def _edges_of(poly):
    return [(poly[k - 1], poly[k]) for k in range(len(poly))]


def _on(p, a, b, eps=2e-6):
    ab = [y - x for x, y in zip(a, b)]
    l2 = dot(ab, ab)
    if l2 < 1e-18:
        return False
    t = sum((q - x) * y for q, x, y in zip(p, a, ab)) / l2
    if t < -1e-6 or t > 1 + 1e-6:
        return False
    return math.dist(p, [x + y * t for x, y in zip(a, ab)]) < eps


def _seen(occ, p, n, cover, back):
    """Can a face that was left out be seen at this point? No, if something lies close before it, if the point is inside
    something, or if no straight line leads from it into the open. Floor and walls end every line: nobody looks from there."""
    o = occ.V([x - y * back for x, y in zip(p, n)])
    _, hn, hi, dist = occ.tree.ray_cast(o, occ.V(n), 9.0)
    if hi is not None and (dist < back + cover or (not occ.two[hi] and hn.dot(occ.V(n)) > 0)):
        return False
    o = occ.V([x + y * back * 0.3 for x, y in zip(p, n)])
    free = sum(occ.tree.ray_cast(o, v, 9.0)[2] is None for v in occ.dirs(n, 64))
    return free > 3


def solids(built):
    """Closed parts must be closed and the right way out; faces left out must really be covered."""
    out = []
    d = built.d
    around = surroundings(d) or [("z", 0.0)]
    occ = Occluder([q for _, q in _all_parts(built)], 9.0, around, ghosts=False)
    for where, q in _all_parts(built):
        name = where + q.name
        if q.sheet:
            continue
        ghost_edges = [e for g in q.ghosts for e in _edges_of(g)]
        open_ = []
        for (a, b), users in q.edges().items():
            if len(users) == 1:
                mid = tuple((x + y) / 2 for x, y in zip(q.v[a], q.v[b]))
                if not any(_on(mid, *e) for e in ghost_edges):
                    open_.append(mid)
            elif len(users) > 2:
                out.append(f"part '{name}': {len(users)} faces share one edge near {_mm(q.v[a])}")
                break
            else:
                (f1, k1), (f2, k2) = users
                if q.f[f1].i[k1] == q.f[f2].i[k2]:
                    out.append(f"part '{name}': neighbouring faces look to opposite sides near {_mm(q.v[a])}")
                    break
        if open_:
            out.append(f"part '{name}': {len(open_)} open edges, the first near {_mm(open_[0])}; close it, name the face in hide=, "
                       "or set sheet = True if it is meant to be thin")
            continue
        vol = 0.0
        for poly in [[q.v[i] for i in f.i] for f in q.f] + q.ghosts:
            n = newell(poly)
            c = [sum(p[k] for p in poly) / len(poly) for k in range(3)]
            vol += dot(n, c) / 6
        if vol < 0:
            out.append(f"part '{name}' is inside out: its faces look inwards")
        for g in q.ghosts:
            n = unit(newell(g))
            c = [sum(p[k] for p in g) / len(g) for k in range(3)]
            tests = [c] + [[x + (y - x) * 0.6 for x, y in zip(c, p)] for p in g]
            if sum(_seen(occ, p, n, 0.009 * d.scale, 0.001 * d.scale) for p in tests) > len(tests) / 2:
                out.append(f"part '{name}': a face that was left out can be seen near {_mm(c)}, nothing covers it")
                break
    return out


def triangles(built):
    out = []
    small = 1e-9 * min(1.0, built.d.scale) ** 2
    meshes = []
    for k, mesh in enumerate(built.lods):
        meshes.append((("near", "far")[k] if k < 2 else str(k), mesh))
        for name, m in built.moving.items():
            meshes.append((f"{meshes[-1][0].split(' ')[0]} {name}", m["lods"][k]))
    for name, m in meshes:
        if not m.triangles:
            continue
        t = m.index.reshape(-1, 3)
        a, b, c = m.p[t[:, 0]], m.p[t[:, 1]], m.p[t[:, 2]]
        g = np.cross(b - a, c - a)
        area = np.linalg.norm(g, axis=1) / 2
        bad = np.flatnonzero(area < small)
        if len(bad):
            out.append(f"{name} version: {len(bad)} triangles without area, the first near {_mm(a[bad[0]])}")
        if not np.isfinite(m.p).all() or not np.isfinite(m.n).all() or not np.isfinite(m.uv).all():
            out.append(f"{name} version: numbers that are not numbers")
            continue
        l = np.linalg.norm(m.n, axis=1)
        if (np.abs(l - 1) > 0.02).any():
            i = int(np.argmax(np.abs(l - 1)))
            out.append(f"{name} version: {int((np.abs(l - 1) > 0.02).sum())} missing normals, the first near {_mm(m.p[i])}")
        gn = g / np.maximum(area[:, None] * 2, 1e-18)
        avg = m.n[t].sum(1)
        flip = np.flatnonzero((np.einsum("ij,ij->i", gn, avg) < -0.05) & (area >= small))
        if len(flip):
            out.append(f"{name} version: {len(flip)} triangles whose normals point the wrong way, the first near {_mm(a[flip[0]])}")
        if m.o.min() < 0 or m.o.max() > 1.0001:
            out.append(f"{name} version: openness outside 0 to 1")
    return out


def labels(built):
    out = []
    d = built.d
    w, h, dp = d.size
    lies = h < 0.2 * min(w, dp)                          # a flat carton: its print looks up, its head to the back
    area = (d.spec or {}).get("label")
    # u of the middle of the front
    centre = 0.5 if not area or area["map"] != "panels" else w / (w + dp) / 2
    for k in range(len(built.lods)):
        name = ("near", "far")[k] if k < 2 else str(k)
        corners, prints = [], []
        # Also what is printed on moving parts, where they are at rest.
        for m, pivot in [(built.lods[k], (0, 0, 0))] + [(q["lods"][k], q["pivot"]) for q in built.moving.values()]:
            t = m.index.reshape(-1, 3)
            t = t[(m.flags[t[:, 0]] & LABEL) > 0]
            corners.append((m.p + np.array(pivot))[t])
            prints.append(m.uv[t])
        corners, prints = np.concatenate(corners), np.concatenate(prints)
        if not len(corners):
            out.append(f"{name} version: no label area; use label_area or label_flat")
            continue
        a, b, c = (corners[:, i] for i in range(3))
        ua, ub, uc = (prints[:, i] for i in range(3))
        n = np.cross(b - a, c - a)
        size_ = np.linalg.norm(n, axis=1)
        du, dv = ub - ua, uc - ua
        turn = du[:, 0] * dv[:, 1] - du[:, 1] * dv[:, 0]
        wrong = size_[turn < -1e-12].sum() / size_.sum()
        if wrong > 0.02:
            out.append(f"{name} version: the label is mirrored on {wrong * 100:.0f} % of its area")
        uv = np.concatenate([ua, ub, uc])
        if uv.min() < -0.01 or uv.max() > 1.01:
            out.append(f"{name} version: label coordinates run from {uv.min():.2f} to {uv.max():.2f}, they belong between 0 and 1")
        if np.ptp(uv[:, 1]) < 0.9 or np.ptp(uv[:, 0]) < 0.6:
            out.append(f"{name} version: only {np.ptp(uv[:, 0]) * 100:.0f} x {np.ptp(uv[:, 1]) * 100:.0f} % of the label is shown")
        # the triangles in the middle of the front: do they face the viewer, upright, in the right size?
        across = np.stack([ua[:, 0], ub[:, 0], uc[:, 0]])
        mid = np.flatnonzero((across.min(0) < centre + 0.01) & (across.max(0) > centre - 0.01) & (turn > 1e-9))
        front = [i for i in mid if (n[i, 2] if lies else -n[i, 1]) > 0.7 * size_[i]]
        if not front:
            if len(mid):
                out.append(f"{name} version: heading: the middle of the label does not look {'up' if lies else 'to the front (-y)'}")
            continue
        e1, e2, q = (b - a)[front], (c - a)[front], (size_[front] / turn[front])[:, None] / size_[front].sum()
        right = ((dv[front, 1:] * e1 - du[front, 1:] * e2) * q).sum(0)        # metres per whole picture
        up = ((du[front, :1] * e2 - dv[front, :1] * e1) * q).sum(0)
        if up[1 if lies else 2] < 0:
            out.append(f"{name} version: the label stands on its head")
        elif area:
            want, high = area["around"], area["to"] - area["from"]
            if abs(right[0] / want - 1) > 0.12 or abs(up[2] / high - 1) > 0.12:
                out.append(f"{name} version: the picture lies over {right[0] * 1000:.0f} x {up[2] * 1000:.0f} mm, packages.json says {want * 1000:.0f} x {high * 1000:.0f} mm")
            x = np.concatenate([p[front][:, 0] for p in (a, b, c)])
            u = np.concatenate([p[front][:, 0] for p in (ua, ub, uc)])
            off = float(np.interp(centre, *(q[np.argsort(u)] for q in (u, x))))
            if abs(off) > 0.05 * w:
                out.append(f"{name} version: the middle of the front of the picture lies {off * 1000:.0f} mm off the middle of the package")
    return out


def slots(built):
    used = set()
    for m in [built.lods[0]] + [m["lods"][0] for m in built.moving.values()]:
        used |= set(np.unique(m.slot[m.index]).tolist())
    used.discard(0)
    table = (built.d.spec or {}).get("colours")
    named = [c["part"] for c in built.colours]
    want = [c["part"] for c in table] if table is not None else named
    out = [f"colour slot {k + 1} ({part}) is named but on no part" for k, part in enumerate(want) if k + 1 not in used]
    out += [f"colour slot {k} is used but has no name; see p.colours" for k in sorted(used) if k > len(want)]
    if named != want:
        out.append(f"the colour slots are called {', '.join(named) or 'nothing'}, the table says {', '.join(want)}")
    if any(k > 3 for k in used) or len(want) > 3:
        out.append("colour slots run from 1 to 3")
    for c in built.colours:
        if c["ink"] not in specs.table("palette"):
            out.append(f"no ink called '{c['ink']}' for the slot '{c['part']}'")
    return out


def levels(built):
    """The space for goods must be free and open to the side it faces, and the boards must lie where the table says."""
    spec = built.d.spec or {}
    out = []
    if "levels" not in spec:
        return out
    # a closed door is in nobody's way: it opens before a hand goes in
    occ = Occluder([q for where, q in _all_parts(built) if not where.startswith(("door", "handle"))], 10.0, glass=True)
    V, cast = occ.V, occ.tree.ray_cast
    for k, l in enumerate(spec["levels"]):
        a = math.radians(90 * l["side"])

        def put(x, y, z):
            """Level coordinates (right, up, towards the person) in Blender space."""
            return V((x * math.cos(a) + z * math.sin(a), x * math.sin(a) - z * math.cos(a), y))
        inwards = put(0, 0, -1)
        for x in (-0.49, -0.25, 0, 0.25, 0.49):
            for y in (0.02, 0.5, 0.97):
                o = put(l["w"] * x, l["y"] + l["h"] * y, l["front"] + 0.3)
                hit, _, i, dist = cast(o, inwards, 0.3 + l["d"] - 0.003)
                if i is not None:
                    out.append(f"level {k + 1}: something stands in the space for goods, {(dist - 0.3) * 1000:.0f} mm behind the front edge, near {_mm(hit)}")
                    break
            else:
                continue
            break
        for x in (-0.45, 0, 0.45):
            for z in (0.05, 0.5, 0.95):
                o = put(l["w"] * x, l["y"] + l["h"] * 0.5, l["front"] - l["d"] * z)
                hit, _, i, _ = cast(o, V((0, 0, -1)), 5.0)
                if i is None or abs(hit[2] - l["y"]) > 0.0025:
                    out.append(f"level {k + 1}: the board is at {hit[2] * 1000:.0f} mm, the table says {l['y'] * 1000:.0f} mm" if i is not None
                               else f"level {k + 1}: there is no board under the goods")
                    break
            else:
                continue
            break
    return out


def moving(built):
    out = []
    P, _ = _whole(built, 0)
    lo, hi = P.min(0) - 0.02, P.max(0) + 0.02
    for name, m in built.moving.items():
        if not m["lods"][0].triangles:
            out.append(f"moving part '{name}' is empty")
            continue
        if (np.array(m["pivot"]) < lo).any() or (np.array(m["pivot"]) > hi).any():
            out.append(f"moving part '{name}' turns about a point outside the piece, {_mm(m['pivot'])}")
        if not m["limits"][0] <= 0 <= m["limits"][1]:
            out.append(f"moving part '{name}': rest (0) lies outside its limits {m['limits']}")
        if m["parent"] and m["parent"] not in built.moving:
            out.append(f"moving part '{name}' hangs on '{m['parent']}', which does not exist")
    return out


def _mask(P, T, right, up, box, n):
    from PIL import Image, ImageDraw
    x, y = P @ np.array(right), P @ np.array(up)
    x0, y0, s = box
    im = Image.new("1", (n, n))
    dr = ImageDraw.Draw(im)
    X, Y = (x - x0) / s * (n - 1), (y - y0) / s * (n - 1)
    for a, b, c in T:
        dr.polygon([(X[a], Y[a]), (X[b], Y[b]), (X[c], Y[c])], fill=1, outline=1)
    return np.array(im)


def _grown(mask):
    """The mask and all pixels next to it."""
    m = np.pad(mask, 1)
    return (m[1:-1, 1:-1] | m[:-2, 1:-1] | m[2:, 1:-1] | m[1:-1, :-2] | m[1:-1, 2:])


def silhouettes(built):
    """The far version must have the outline of the near one, seen from the front, the side, a corner and above.

    Compared about as large as it is on the screen when the versions change; one pixel along an edge does not count."""
    out = []
    limit, pixels = 0.05, 160 if built.d.scale >= 0.3 else 80
    P0, T0 = _whole(built, 0)
    P1, T1 = _whole(built, 1)
    c, s = math.cos(math.radians(35)), math.sin(math.radians(35))
    for name, right, up in (("the front", (1, 0, 0), (0, 0, 1)), ("the side", (0, 1, 0), (0, 0, 1)),
                            ("a corner", (c, s, 0), (0.2 * s, -0.2 * c, 0.98)), ("above", (1, 0, 0), (0, 1, 0))):
        both = np.concatenate([P0, P1])
        x, y = both @ np.array(right), both @ np.array(up)
        size_ = max(np.ptp(x), np.ptp(y)) * 1.02
        box = (x.min() - size_ * 0.01, y.min() - size_ * 0.01, size_)
        a, b = _mask(P0, T0, right, up, box, pixels), _mask(P1, T1, right, up, box, pixels)
        diff = ((a & ~_grown(b)) | (b & ~_grown(a))).sum() / max(1, a.sum())
        if diff > limit:
            out.append(f"far version: its outline from {name} differs by {diff * 100:.0f} % from the near one")
    return out


__all__ = ["check"]
