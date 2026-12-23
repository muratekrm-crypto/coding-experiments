"""Sign-writing on boards: letters of gold leaf paint with a dark shade, laid over stiles and boards, broken by the grooves, rubbed thin by coats.

Everything here is ink on a surface: flat shapes in (x, z), cut where the surface steps back.
"""
from furniture.common import *
from kit import *
from kit.letters import _area, _inside, _outline_mesh, _thin

GOLD, SHADE = "paint_gold", "paint_umber"


def outline(text, height, face="caprasimo", fine=0.02, grow=0.0):
    """Outlines of a line of text that begins at x = 0, the middle of its capitals at z = 0. Returns outer loops with their holes, and the width."""
    _, _, c0, c1 = measure("H", face)
    x0, x1, _, _ = measure(text, face)
    s = height / (c1 - c0)
    loops = []
    for l in _outline_mesh(text, face):
        t = _thin(l, fine * (c1 - c0))
        if len(t) >= 3 and abs(_area(t)) > 1e-5:
            t = [((x - x0) * s, (z - (c0 + c1) / 2) * s) for x, z in t]
            loops.append(_grow(t, grow) if grow else t)
    groups = [[l] for l in loops if _area(l) > 0]
    for h in (l for l in loops if _area(l) < 0):
        for g in groups:
            if _inside(h[0], g[0]):
                g.append(h)
                break
    return groups, (x1 - x0) * s


def _grow(loop, by):
    """A little bolder: every corner goes outwards. Holes run the other way round and get smaller."""
    out = []
    n = len(loop)
    for k in range(n):
        (ax, az), (bx, bz), (cx, cz) = loop[k - 1], loop[k], loop[(k + 1) % n]
        u, v = unit((bx - ax, bz - az, 0)), unit((cx - bx, cz - bz, 0))
        nx, nz = u[1] + v[1], -u[0] - v[0]
        q = max(0.5, nx * nx + nz * nz) / 2
        out.append((bx + nx * by / q, bz + nz * by / q))
    return out


def triangles(groups, at=(0.0, 0.0)):
    from mathutils import Vector
    from mathutils.geometry import tessellate_polygon
    out = []
    for g in groups:
        P = [p for l in g for p in l]
        for t in tessellate_polygon([[Vector((p[0], p[1], 0)) for p in l] for l in g]):
            a = [(P[k][0] + at[0], P[k][1] + at[1]) for k in tuple(t)]
            if abs(_area(a)) > 1.5e-7:
                out.append(a if _area(a) > 0 else a[::-1])
    return out


def on_boards(shapes, zones, lift, mat, slot=0, name="writing"):
    """Flat convex shapes in (x, z) laid on a stepped front. zones: (x0, x1, y) for every flat strip; what falls between them is lost in a groove."""
    part = Part(name)
    part.sheet, part.tone = True, 3
    for shape in shapes:
        lo, hi = min(p[0] for p in shape), max(p[0] for p in shape)
        for x0, x1, y in zones:
            if hi <= x0 or lo >= x1:
                continue
            q = _tidy(_clip(_clip(shape, x0, 1), x1, -1))
            if len(q) >= 3 and abs(_area(q)) > 8e-7:
                part.face([(x, y - lift, z) for x, z in q], q, mat, slot=slot, rank=1, sg=0, patch=0, tag="face")
    return part


def _clip(shape, x, way):
    out = []
    for k in range(len(shape)):
        a, b = shape[k - 1], shape[k]
        da, db = (a[0] - x) * way, (b[0] - x) * way
        if (da >= 0) != (db >= 0):
            t = da / (da - db)
            out.append((x, a[1] + (b[1] - a[1]) * t))
        if db >= 0:
            out.append(b)
    return out


def _tidy(shape):
    """Without points that lie on top of their neighbour or in the middle of a straight edge."""
    q = [p for k, p in enumerate(shape) if math.dist(p, shape[k - 1]) > 2e-4]
    n = len(q)
    return [q[k] for k in range(n) if abs(_area([q[k - 1], q[k], q[(k + 1) % n]])) > 1e-7] if n > 3 else q


def sliver(x, z, long, wide, turn=0.0, bow=0.0):
    """A stroke that is thin at both ends, as two or three convex pieces: a scratch, a splinter, a swash of the brush."""
    c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
    up = [(-0.5, 0.0), (-0.22, 0.42), (0.16, 0.5), (0.5, 0.0)]
    pts = [(u * long, v * wide + bow * (1 - 4 * u * u)) for u, v in up], [(u * long, -v * wide * 0.8 + bow * (1 - 4 * u * u)) for u, v in up]
    out = []
    for k in range(3):
        q = [pts[1][k], pts[1][k + 1], pts[0][k + 1], pts[0][k]]
        q = [(x + a * c - b * s, z + a * s + b * c) for a, b in q]
        clean = [p for i, p in enumerate(q) if math.dist(p, q[i - 1]) > 1e-6]
        if len(clean) >= 3:
            out.append(clean)
    return out


def patch(x, z, rx, rz, seed, n=9):
    """A rubbed place: an uneven round with long ends, as triangles round its middle."""
    ring_ = []
    for k in range(n):
        a = 2 * math.pi * k / n
        w = 1 + 0.26 * math.sin(k * 2.6 + seed * 1.7) + 0.14 * math.sin(k * 4.9 + seed * 0.6)
        ring_.append((x + rx * w * math.cos(a), z + rz * w * math.sin(a)))
    return [[(x, z), ring_[k], ring_[(k + 1) % n]] for k in range(n)]
