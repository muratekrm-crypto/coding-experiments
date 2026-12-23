"""The carton everything arrives in. Drawn at one size and stretched to the size each product needs (src/shared/packing.ts)."""
import math

from kit import *

W, H, D = 0.42, 0.32, 0.30
T = 0.006                                # board thickness, as in src/shared/packing.ts
PRINT = 0.80                             # share of a side the print is wide; its height is half its width
TAPE = 0.052


def flutes(p0, p1, up, way, width=T):
    """The cut edge of corrugated board: small dark waves on the edge face between two points.

    up: direction across the edge (towards the outside of the board); way: where the edge looks.
    """
    n = max(4, round(math.dist(p0, p1) / 0.0125))
    out = []

    def at(t, q):
        return tuple(a + (b - a) * t + u * (q - 0.5) * width + w * 0.0004 for a, b, u, w in zip(p0, p1, up, way))
    for k in range(n):
        lo, hi = (0.16, 0.84) if k % 2 else (0.84, 0.16)
        out.append(decal([at((k + 0.10) / n, lo), at((k + 0.90) / n, lo), at((k + 0.5) / n, hi)], way, "wood_walnut", dim=0.6))
    return join(out, "flutes")


def print_area(part, way, a, b):
    """The middle of a side carries the print, twice as wide as high, u and v from 0 to 1."""
    k = 0 if way in ("front", "back") else 1
    axis = ((1, 0, 0), (0, 1, 0))[k]
    for ax, at in ((axis, a[0]), (axis, a[1]), ((0, 0, 1), b[0]), ((0, 0, 1), b[1])):
        part.cut_faces([i for i, f in enumerate(part.f) if f.tag == way and f.rank == 1], ax, at)
    return label_flat(part, way, a, b, tag=way, mat="card", where=lambda c, n: a[0] < c[k] < a[1] and b[0] < c[2] < b[1])


def flap(half, reach, tape):
    """A flap lying flat, outside up, its crease along x at y = 0, reaching towards +y."""
    g = 0.0015
    x, y = (-half + g, half - g), (0, reach - g)
    out = [block(x, y, (-T, 0), "card", bevel=0.0012, edges="top", grain="y", name="flap")]
    if near():
        m = -T / 2
        out += [flutes((x[0], y[1], m), (x[1], y[1], m), (0, 0, 1), (0, 1, 0)),
                flutes((x[0], y[0], m), (x[0], y[1], m), (0, 0, 1), (-1, 0, 0)), flutes((x[1], y[0], m), (x[1], y[1], m), (0, 0, 1), (1, 0, 0))]
    if tape:                              # half of the paper tape stays on each long flap when it is cut
        out.append(block(x, (reach - TAPE / 2, reach - g), (0, 0.0005), "paper", 1, hide="bottom", name="tape"))
    return out


@piece("carton", group="goods", kind="goods", size=(W, H, D), tris=(1000, 210), scale=0.5, reach=0.30, shaded=True, label=True)
def carton(p):
    """Closed at rest; the four flaps are moving parts, the short ones lie below the long ones. The print is on all four
    sides. Slot 1 is the paper tape."""
    w, h, d = p.w / 2, p.h, p.deep / 2
    top = h - T                           # the walls end here, the long flaps lie on them
    walls = prism(rect((-w, w), (-d, d), 0.0035, 1), (0, top), "z", "card", bevel=(0.003, 0), round_segs=1,
                  tags=["front", "right", "back", "left"], end_tags=("bottom", "rim"), name="walls").without("rim")
    for way, half in (("front", w), ("back", w), ("left", d), ("right", d)):
        r = half * PRINT
        walls = print_area(walls, way, (-r, r), (h * 0.46 - r / 2, h * 0.46 + r / 2))
    i, j = w - T, d - T
    inside = prism(rect((-i, i), (-j, j)), (T, top), "z", "card", end_tags=("floor", "open"), name="inside").without("open").flip()
    rim = Part("rim")
    rim.sheet = True
    o, q = [(-w, -d), (w, -d), (w, d), (-w, d)], [(-i, -j), (i, -j), (i, j), (-i, j)]
    for k in range(4):
        a, b, c, e = o[k], o[(k + 1) % 4], q[(k + 1) % 4], q[k]
        rim.face([(*v, top) for v in (a, b, c, e)], [(0, 0), (0.4, 0), (0.4, T), (0, T)], "card", rank=1, tag="rim")
    p.add(walls, inside, rim)

    for name, turn, out, half, level in (("front", 0, d, w, h), ("back", 180, d, w, h), ("left", -90, w, d - T, top), ("right", 90, w, d - T, top)):
        a = math.radians(turn)
        m = p.moving(f"flap_{name}", (math.sin(a) * (out - T / 2), -math.cos(a) * (out - T / 2), top), (math.cos(a), math.sin(a), 0), (0, 235),
                     shade_at=205)
        m.add([q.at(0, -out, level).turn("z", turn) for q in flap(half, d, level == h)])

    for s in (-1, 1):
        ends = [plate(rect((-TAPE / 2, TAPE / 2), (top - 0.055, top)), 0.0006, "y", -0.0006, "paper", 1, hide=("back",), name="tape_end")]
        if p.near:                        # holes to carry it by
            e = [(0.024 * math.cos(math.pi * k / 6) + (0.014 if k in (0, 1, 2, 10, 11) else -0.014 if 4 <= k <= 8 else 0),
                  h * 0.755 + 0.0125 * math.sin(math.pi * k / 6)) for k in range(12)]
            ends.append(decal([(x, -0.0006, z) for x, z in e], "front", "wood_walnut", dim=0.2, name="hand_hole"))
        p.add([q.at(0, -w, 0).turn("z", 90 * s) for q in ends])
    p.socket("hold_l", (-w, 0, h * 0.4), -90)
    p.socket("hold_r", (w, 0, h * 0.4), 90)
    p.colours({"tape": "paper"}, "print")
    p.closeup(at=(w * 0.5, -d, h), distance=0.60, yaw=30, pitch=28)
    wide = dict(flap_front=218, flap_back=222, flap_left=205, flap_right=212)
    p.view("open", at=(0, 0, h * 0.7), distance=1.6, yaw=30, pitch=34, pose=wide)
    p.view("cut edge", at=(w * 0.8, -d * 1.1, h * 0.95), distance=0.6, yaw=30, pitch=30, pose=wide)


@piece("carton_flat", group="goods", kind="goods", size=(W + D, 2 * T, H + D), tris=(420, 70), scale=0.5, reach=0.1, shaded=True, label=True)
def carton_flat(p):
    """The same carton stamped flat: two layers, slits between the flaps, creases, half of the tape."""
    w, h, d = p.w / 2, p.h, p.deep / 2
    fold, mid = d - D / 2, -w + W         # creases of the flaps; fold between the wide and the narrow side
    n = 0.004
    if p.near:
        line = [(-w, -d), (mid - n, -d), (mid - n, -fold), (mid + n, -fold), (mid + n, -d), (w, -d),
                (w, d), (mid + n, d), (mid + n, fold), (mid - n, fold), (mid - n, d), (-w, d)]
    else:
        line = [(-w, -d), (w, -d), (w, d), (-w, d)]
    sheet = prism(line, (0, h), "z", "card", bevel=(0, 0.0012), grain="y", end_tags=("bottom", "top"), hide=("bottom",), name="flat")
    p.add(sheet)

    def strip(x, y, mat="card", slot=0, dim=1.0, up=0.0005, **kw):
        return decal([(x[0], y[0], h + up), (x[1], y[0], h + up), (x[1], y[1], h + up), (x[0], y[1], h + up)], "top", mat, slot, dim=dim, **kw)
    for a, b in ((-w, mid - n), (mid + n, w)):
        c, r = (a + b) / 2, (b - a) / 2 * PRINT
        p.add(strip((c - r, c + r), (-r / 2, r / 2), up=0.0003, uv=[(0, 0), (1, 0), (1, 1), (0, 1)], flags=LABEL))
        for s in (-1, 1):
            p.add(strip((a, b), (s * fold - 0.0016, s * fold + 0.0016), dim=0.55))
    p.add(strip((mid - 0.0014, mid + 0.0014), (-fold, fold), dim=0.55))
    p.add(strip((-w, mid - n), (d - TAPE / 2, d - 0.001), "paper", 1, up=0.0008))
    if p.near:
        for z in (T / 2, 3 * T / 2):
            p.add(flutes((-w, -d, z), (mid - n, -d, z), (0, 0, 1), (0, -1, 0)), flutes((mid + n, -d, z), (w, -d, z), (0, 0, 1), (0, -1, 0)))
        p.add(block((-w - 0.0002, w + 0.0002), (-d - 0.0004, d + 0.0004), (T - 0.0004, T + 0.0004), "card", hide="top bottom", name="gap"))
    p.colours({"tape": "paper"}, "print")
    p.closeup(at=(mid, -d, h), distance=0.5, yaw=-20, pitch=30)
