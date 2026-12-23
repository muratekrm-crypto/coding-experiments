"""Lettering as geometry: printed (flat, a hair above the ground) and raised (embossed plates, enamel signs).

Outlines come from the font files, are thinned to few points, and are closed with triangles.
Type a player has to read from the label or sign atlas is not made here.
"""
from __future__ import annotations

import math
from pathlib import Path

from .mesh import Part, dot, newell, triangulate, unit
from .shapes import near, _next_tone

FONTS = Path(__file__).resolve().parent / "fonts"            # from the Fontsource packages, each with its licence beside it
FACES = {
    "caprasimo": "caprasimo-latin-400-normal.woff2",
    "grotesk": "schibsted-grotesk-latin-700-normal.woff2",
    "courier": "courier-prime-latin-700-normal.woff2",
    "hand": "covered-by-your-grace-latin-400-normal.woff2",
}
_glyphs: dict = {}


def _font(face):
    import bpy
    f = FONTS / FACES.get(face, face)
    if not f.exists():
        raise FileNotFoundError(f"no typeface '{face}'; there are {', '.join(FACES)}, or give the name of a file in {FONTS}")
    return bpy.data.fonts.load(str(f), check_existing=True)          # asked anew each time: a new preview empties Blender


def _outline_mesh(text, face):
    """Closed outlines of a text at size 1: list of loops, outer ones counter-clockwise, holes clockwise."""
    key = (text, face)
    if key in _glyphs:
        return _glyphs[key]
    import bpy
    c = bpy.data.curves.new("letters", "FONT")
    c.font = _font(face)
    c.body = text
    c.resolution_u = 6
    o = bpy.data.objects.new("letters", c)
    bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.update()
    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    m = ev.to_mesh()
    vs = [(v.co.x, v.co.y) for v in m.vertices]
    use, nxt = {}, {}
    for p in m.polygons:
        ids = list(p.vertices)
        if p.normal.z < 0:
            ids.reverse()
        for k in range(len(ids)):
            a, b = ids[k], ids[(k + 1) % len(ids)]
            use[(a, b)] = True
    for a, b in use:
        if (b, a) not in use:
            nxt.setdefault(a, []).append(b)
    loops = []
    while nxt:
        s = min(nxt)
        loop, cur = [], s
        while cur in nxt:
            b = nxt[cur].pop(0)
            if not nxt[cur]:
                del nxt[cur]
            loop.append(cur)
            cur = b
            if cur == s:
                break
        if len(loop) > 2:
            loops.append([vs[k] for k in loop])
    ev.to_mesh_clear()
    bpy.data.objects.remove(o)
    bpy.data.curves.remove(c)
    _glyphs[key] = loops
    return loops


def _thin(loop, tol):
    """Fewest points that stay within tol of the outline (Douglas and Peucker, closed)."""
    n = len(loop)
    a = min(range(n), key=lambda k: loop[k])
    b = max(range(n), key=lambda k: (loop[k][0] - loop[a][0]) ** 2 + (loop[k][1] - loop[a][1]) ** 2)
    keep = {a, b}

    def walk(i, j):
        m = (j - i) % n
        if m < 2:
            return
        p, q = loop[i], loop[j]
        l = math.dist(p, q)
        best, bk = tol, None
        for s in range(1, m):
            r = loop[(i + s) % n]
            if l < 1e-9:
                d = math.dist(p, r)
            else:
                d = abs((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])) / l
            if d > best:
                best, bk = d, (i + s) % n
        if bk is not None:
            keep.add(bk)
            walk(i, bk)
            walk(bk, j)

    walk(a, b)
    walk(b, a)
    return [loop[k] for k in sorted(keep)]


def _area(l):
    return sum(l[k - 1][0] * l[k][1] - l[k][0] * l[k - 1][1] for k in range(len(l))) / 2


def measure(text, face="caprasimo", size=1.0):
    pts = [p for l in _outline_mesh(text, face) for p in l]
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return min(xs) * size, max(xs) * size, min(ys) * size, max(ys) * size


def letters(text, x=0.0, z=0.0, y=0.0, height=0.05, mat="enamel_ink", slot=0, face="caprasimo", raised=0.0, fine=0.012,
            align="center", width=None, flags=0, name=None):
    """A line of text facing the viewer, its ground at y, middle of the capitals at height z.

    height  of the capitals. raised > 0 makes solid letters with a bevelled look, 0 a print.
    fine    how closely curves are followed, as a share of the height. 0.02 is enough for small type.
    width   squeezes or stretches the line to this width.
    """
    from mathutils import Vector
    from mathutils.geometry import tessellate_polygon
    part = Part(name or f"text_{text[:8]}")
    part.sheet = True
    part.tone = _next_tone()
    if not near():
        fine = max(fine * 2.5, 0.045)
    loops = _outline_mesh(text, face)
    _, _, cap0, cap1 = measure("H", face)
    s = height / (cap1 - cap0)
    x0, x1, _, _ = measure(text, face)
    sx = s if width is None else width / (x1 - x0)
    ox = {"center": -(x0 + x1) / 2, "left": -x0, "right": -x1}[align] * sx + x
    oz = z - (cap0 + cap1) / 2 * s
    lift = raised if raised > 0 else 0.0006
    thin = []
    for l in loops:
        t = _thin(l, fine * (cap1 - cap0))
        if len(t) >= 3 and abs(_area(t)) > 1e-5:
            thin.append(t)
    outer = [l for l in thin if _area(l) > 0]
    holes = [l for l in thin if _area(l) < 0]
    groups = [[o] for o in outer]
    for h in holes:
        best = None
        for g in groups:
            if _inside(h[0], g[0]) and (best is None or _area(g[0]) < _area(best[0])):
                best = g
        if best:
            best.append(h)
    for gi, g in enumerate(groups):
        flatp = [p for l in g for p in l]
        tris = tessellate_polygon([[Vector((p[0], p[1], 0)) for p in l] for l in g])
        P = [(ox + p[0] * sx, y - lift, oz + p[1] * s) for p in flatp]
        for t in tris:
            a = [P[k] for k in tuple(t)]
            n = newell(a)
            if abs(n[1]) < (height * 0.004) ** 2:         # slivers on straight strokes
                continue
            if n[1] > 0:
                a = a[::-1]
            part.face(a, [(p[0], p[2]) for p in a], mat, slot=slot, flags=flags, rank=1, sg=0, patch=0, tag="face")
        if raised > 0:
            k0 = 0
            for l in g:
                m = len(l)
                for k in range(m):
                    a, b = P[k0 + k], P[k0 + (k + 1) % m]
                    part.face([(a[0], y, a[2]), (b[0], y, b[2]), b, a], [(0, 0), (0.01, 0), (0.01, lift), (0, lift)], mat,
                              slot=slot, rank=0, sg=1, patch=1 + k0 + k, tag="side")
                k0 += m
    return part


def _inside(p, loop):
    x, y = p
    c = False
    for k in range(len(loop)):
        (x0, y0), (x1, y1) = loop[k - 1], loop[k]
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0:
            c = not c
    return c


__all__ = ["letters", "measure"]
