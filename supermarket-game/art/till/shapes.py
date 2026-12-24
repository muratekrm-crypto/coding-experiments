"""What is printed on money and papers: outlines in the plane (x, z) that look to the front, laid down flat afterwards."""
import math

from kit import *
from kit.mesh import Part
from kit.shapes import _next_tone


def lying(part, z=0.0):
    """A print that looks to the front, now on its back at height z: its top points away from whoever reads it."""
    return part.turn("x", -90).at(0, 0, z)


def shape(points, slot, mat, at=(0.0, 0.0), size=1.0, lift=0.0, dim=1.0, name="print"):
    """One flat area of any outline, corners (x, z), scaled by `size` and moved to `at`. In triangles, so that it can be cut."""
    from mathutils import Vector
    from mathutils.geometry import tessellate_polygon
    P = [(at[0] + x * size, at[1] + z * size) for x, z in points]
    part = Part(name)
    part.sheet = True
    part.tone = _next_tone()
    for tri in tessellate_polygon([[Vector((x, z, 0)) for x, z in P]]):
        a, b, c = (P[k] for k in tuple(tri))
        area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if abs(area) < 1e-10:
            continue
        if area < 0:
            b, c = c, b
        part.face([(x, -lift, z) for x, z in (a, b, c)], [a, b, c], mat, slot=slot, rank=1, sg=0, patch=0, dim=dim, tag="print")
    return part


def box(x, z):
    """Corners of a rectangle from two spans."""
    return [(x[0], z[0]), (x[1], z[0]), (x[1], z[1]), (x[0], z[1])]


def arc(cx, cz, r, a, b, n):
    """n + 1 points on a circle, from angle a to b in degrees; 0 is to the right, 90 up."""
    return [(cx + r * math.cos(math.radians(a + (b - a) * k / n)), cz + r * math.sin(math.radians(a + (b - a) * k / n))) for k in range(n + 1)]


def round_(cx, cz, r, n=10):
    return arc(cx, cz, r, 0, 360 - 360 / n, n - 1)


def waves(x, z, count, high, sag=0.35):
    """A strip of water: flat below, with crests above. x from, to; z of its lower edge; `high` up to the crests."""
    w = (x[1] - x[0]) / count
    top = []
    for k in range(count):
        a = x[0] + w * k
        top += [(a, z + high * sag), (a + w * 0.36, z + high * 0.62), (a + w * 0.72, z + high), (a + w * 0.80, z + high * 0.72)]
    top.append((x[1], z + high * sag))
    return [(x[0], z), (x[1], z), *reversed(top)]


def folded_once(parts, rise, at=0.0, fine=1e-9):
    """Something that was folded in a purse, across its length at y = `at`, and lies open again: the crease touches the
    ground, both ends stand up by `rise` metres for each metre of length."""
    out = []
    for q in parts:
        q = q.copy()
        q.cut_faces(range(len(q.f)), (0.0, 1.0, 0.0), at)
        q = q.warp(lambda x, y, z: (x, y, z + rise * abs(y - at)))
        for f in q.f:
            f.n = None
        out.append(q)
    return out


__all__ = ["arc", "box", "folded_once", "lying", "round_", "shape", "waves"]
