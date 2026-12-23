"""What the storeroom has in common: posts of slotted angle, beams bolted to them, pine planks, flat braces. Bolted together on a Sunday
from a kit called Gannet, so nothing is turned or routed here; the paint is the hard kind that goes on in a factory."""
import math

from furniture.common import strip
from kit import *

STEEL = "enamel_milk"       # painted; its colour comes from the slot
FRAME = 1
LEG = 0.0225                # of the angle, across the front: cartons slide past it
FLANGE = 0.040              # of the angle, along the side
T = 0.0025


def post(x, y, z, sx, sy):
    """An angle at the outer corner (x, y); it opens towards -sx and -sy."""
    q = [(0, 0), (-sx * LEG, 0), (-sx * LEG, -sy * T), (-sx * T, -sy * T), (-sx * T, -sy * FLANGE), (0, -sy * FLANGE)]
    if sx * sy < 0:
        q = q[::-1]
    out = [prism([(x + a, y + b) for a, b in q], z, "z", STEEL, FRAME, end_tags=("bottom", "top"), hide=("bottom",), name="post")]
    # its slots: from afar they run together into a grey line
    way = "right" if sx > 0 else "left"
    e, u, tall = 0.0006, 0.0042, 0.020
    if near():
        n = round((z[1] - z[0]) / 0.05) - 1
        rows = [z[0] + 0.05 * (k + 1) for k in range(n)]
    else:
        rows, tall, u = [(z[0] + z[1]) / 2], z[1] - z[0] - 0.05, 0.003
    look = dict(mat="steel_dark", dim=0.35) if near() else dict(mat=STEEL, slot=FRAME, dim=0.55)
    for c in rows:
        a, b = c - tall / 2, c + tall / 2
        k = y - sy * FLANGE * 0.55
        q = [(x + sx * e, k - u, a), (x + sx * e, k + u, a), (x + sx * e, k + u, b), (x + sx * e, k - u, b)]
        out.append(decal(q if sx > 0 else q[::-1], way, **look, name="slot"))
        if sy < 0:
            k = x - sx * LEG * 0.52
            out.append(decal([(k - u, y - e, a), (k + u, y - e, a), (k + u, y - e, b), (k - u, y - e, b)], "front", **look, name="slot"))
    return out


def brace(a, b, y, width=0.020, way="y", name="brace"):
    """A flat bar from a to b, given on the plane across `way`; y: its two faces."""
    dx, dz = b[0] - a[0], b[1] - a[1]
    n = math.hypot(dx, dz)
    u, v = -dz / n * width / 2, dx / n * width / 2
    q = [(a[0] + u, a[1] + v), (a[0] - u, a[1] - v), (b[0] - u, b[1] - v), (b[0] + u, b[1] + v)]
    if _area(q) < 0:
        q = q[::-1]
    return prism(q, y, way, STEEL, FRAME, name=name)


def _area(q):
    return sum(q[k - 1][0] * q[k][1] - q[k][0] * q[k - 1][1] for k in range(len(q))) / 2


def rack(p, beam, fields, odd):
    """The frame both racks share. beam: height of the front beams; fields: braced fields behind; odd: (level, plank) that was replaced once."""
    w, h, d = p.w, p.h, p.deep
    tops = [l["y"] for l in p.spec["levels"]]
    x1, y0, y1 = w / 2, -d / 2, d / 2
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.add(post(sx * x1, sy * y1, (0.006 if p.near else 0.0, h), sx, sy))
            if p.near:
                p.add(block((-x1, -x1 + 0.046) if sx < 0 else (x1 - 0.046, x1), (-y1, -y1 + 0.046) if sy < 0 else (y1 - 0.046, y1), (0, 0.006), "rubber", hide="bottom", name="pad"))
        # one long diagonal a side, inside the posts
        k = x1 - T - 0.0085
        z = [0.10, (h + 0.06) / 2, h - 0.05]
        for j in (0, 1):
            a, b = (y1 - 0.022, z[j]), (y0 + 0.022, z[j + 1])
            if j:
                a, b = (y0 + 0.022, z[j]), (y1 - 0.022, z[j + 1])
            p.add(brace(a, b, (k - 0.003, k) if sx > 0 else (-k, -k + 0.003), 0.018, "x"))
    back = y1 - T - 0.0005
    step = (w - 0.03) / fields
    for f in range(fields):
        a, b = -x1 + 0.015 + step * f, -x1 + 0.015 + step * (f + 1)
        z0, z1 = tops[0] - 0.033, tops[-1] - 0.033
        p.add(brace((a, z0), (b, z1), (back - 0.0025, back)), brace((a, z1), (b, z0), (back - 0.005, back - 0.0025)))
        if p.near:
            p.add(screw(((a + b) / 2, back - 0.005, (z0 + z1) / 2), "front", 0.0085, "steel"))
    deep = (y0 + 0.0035, y0 + 0.0265)
    inner = x1 - T - 0.0002
    planks = [(-0.223, -0.077), (-0.072, 0.074), (0.079, 0.225)]
    for k, top in enumerate(tops):
        # beams: a lip in front that the planks lie behind, so nothing slides out
        q = [(deep[0], top - beam), (deep[1], top - beam), (deep[1], top - 0.0185), (deep[1] - 0.003, top - 0.0185), (deep[1] - 0.003, top, 0.003, 2), (deep[0], top, 0.004, 2)]
        p.add(prism(q, (-inner, inner), "x", STEEL, FRAME, tags=["bottom", "inside", "lip", "lip", "top", "front"], end_tags=("left", "right"), hide=("left", "right"), name=f"beam_{k}"))
        p.add(block((-inner, inner), (back - 0.026, back - 0.0055), (top - 0.018 - 0.030, top - 0.018), STEEL, FRAME, hide="left right", name=f"beam_{k}"))
        for j, (a, b) in enumerate(planks):
            new = (k, j) == odd
            mat = "wood_oak" if new else "wood_pine"
            p.add(block((-x1 + 0.006, x1 - 0.006), (a, b), (top - 0.018, top), mat, 0, 0.0025, ["top-front", "top-back"], grain="x", name=f"plank_{k}"))
        if w > 1.5:                            # a bar under the middle of long planks
            p.add(block((-0.016, 0.016), (deep[1], back - 0.026), (top - 0.018 - 0.022, top - 0.018), STEEL, FRAME, hide="front back top", name=f"beam_{k}"))
        if p.near:
            p.add(screws([(s * (x1 - LEG * 0.52), y0, top - beam * 0.42) for s in (-1, 1)], "front", 0.0068, "steel"))


def tape(text, at, length, height, degrees=0.0, size=0.0145, seed=0):
    """A strip of paper tape with something written on it by hand. at: its middle."""
    x, y, z = at
    a, b, c = length / 2, height / 2, 0.0035
    jag = [(a, -b), (a - c, -b * 0.4), (a + c * 0.6, b * 0.1), (a - c * 0.5, b * 0.6), (a, b)]
    pts = jag + [(-u, v) for u, v in reversed(jag)] if near() else [(a, -b), (a, b), (-a, b), (-a, -b)]
    out = [decal([(u, -0.0006, v) for u, v in pts], "front", "label_paper", name="tape")]
    if near():
        out.append(letters(text, 0, -0.0005, -0.0009, size, "enamel_ink", face="hand", fine=0.045))
    return [q.turn("y", degrees).at(x, y, z) for q in out]


__all__ = ["STEEL", "FRAME", "LEG", "T", "post", "brace", "rack", "tape", "strip"]
