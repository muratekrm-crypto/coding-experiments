"""The carton everything arrives in. Drawn at one size and stretched to the size each product needs (src/shared/packing.ts)."""
import math

from kit import *
from kit.mesh import dot, newell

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


#: How far the corners of a short flap bend away from where a hand presses it, and how wide the edge is torn.
SPRING, TORN = 0.021, 0.0075


def pressed(half, reach, way):
    """A short flap, lying flat like flap(). Once it hangs outside, hands hold the carton there and have bent it: flat where
    they lie, a little towards the carrier (way: which end of x that is), and springing off at both ends, with two soft folds
    between. Its edge is torn, so that the pale paper inside shows."""
    if not near():
        return flap(half, reach, False)
    g = 0.0015
    x0, y1 = 0.030 * way, reach - g
    end = half - g
    #: columns across the flap; the narrow ones are the folds
    cols = [-end, -0.108, x0 - 0.066, x0 - 0.059, x0 - 0.030, x0 + 0.006, x0 + 0.040, x0 + 0.056, x0 + 0.063, 0.118 if way > 0 else 0.112, end]
    folds = (2, 7)

    def ease(t):
        t = min(1.0, max(0.0, t))
        return t * t * (3 - 2 * t)

    def lie(x, y):
        off = abs(x - x0)
        far = ease((off - 0.048) / 0.070)
        curl = 0.0035 * math.sin(x * 61 + 1.3) * (y / reach) ** 2
        return -(SPRING * (0.80 + 0.20 * math.sin(x * 23 + way)) * far + curl) * (0.25 + 0.75 * y / reach) * (y / reach)

    def ragged(k):
        return TORN * (0.62 + 0.38 * math.sin(k * 2.4 + 0.9 * way) + 0.30 * math.sin(k * 5.3 + 2))

    def sheet(rows, up, mat, dim=1.0):
        """rows[k][c]: y of a point; up: 1 for the print side, -1 for the side that looks up once it is open."""
        z = 0.0 if up > 0 else -T
        pts = [[(x, y, z + lie(x, y)) for x, y in zip(cols, row)] for row in rows]
        order = pts if up > 0 else [r[::-1] for r in pts]
        uv = [[(y, x) for x, y, _ in r] for r in order]
        q = surface(order, mat, uv=uv, name="flap", tag="top" if up > 0 else "bottom")
        n = len(cols) - 1
        for i, f in enumerate(q.f):
            c = i % n if up > 0 else n - 1 - i % n
            f.dim = dim * (0.80 if c in folds else 1.0)
        return q

    line = lambda y: [y] * len(cols)
    torn = [y1 - max(0.0015, ragged(k)) for k in range(len(cols))]
    out = [sheet([line(0), line(reach * 0.5), line(y1)], 1, "card"), sheet([line(0), line(reach * 0.5), torn], -1, "card"), sheet([torn, line(y1)], -1, "paper", 0.86)]
    edge = [(x, y1) for x in cols]
    border = [[(cols[0], 0), (cols[0], reach * 0.5), (cols[0], y1)], edge, [(cols[-1], y1), (cols[-1], reach * 0.5), (cols[-1], 0)]]
    for part, looks in zip(border, ((-1, 0, 0), (0, 1, 0), (1, 0, 0))):
        low = [(x, y, lie(x, y) - T) for x, y in part]
        high = [(x, y, lie(x, y)) for x, y in part]
        rim = Part("rim")
        rim.sheet = True
        for k in range(len(part) - 1):
            d = 0.012
            ids = [low[k], low[k + 1], high[k + 1], high[k]]
            if dot(newell(ids), looks) < 0:
                ids = ids[::-1]
            rim.face(ids, [(0, 0), (d, 0), (d, T), (0, T)], "card", rank=0, tag="rim", dim=0.94)
        out.append(rim)
        for k in range(len(part) - 1):
            a, b = [tuple((p + q) / 2 for p, q in zip(low[i], high[i])) for i in (k, k + 1)]
            out.append(flutes(a, b, (0, 0, 1), looks))
    return out


#: The share of the carton's print that says what is in it: name, number, size. Beside its picture and above its small print.
WORDS = ((0.505, 0.980), (0.105, 0.730))
#: All of it, smaller, for the flap that hangs down before the side and covers that.
WHOLE = ((0.020, 0.980), (0.060, 0.960))


def long_flap(half, reach, way, words):
    """A long flap, lying flat like flap(): it has bowed a little since it was opened, and one corner (way: which end of x)
    got bent. Half of the tape is still on it. words: which way up its inside says what is in the carton, for somebody who
    stands in front: 1 while it stands up behind the goods, -1 while it hangs down before them, with the picture."""
    if not near():
        out = flap(half, reach, True)
        out.append(_inside_words(reach, words, lambda x, y: 0.0))
        return out
    g = 0.0015
    end, y1 = half - g, reach - g
    cols = [-end, -end + 0.034, -0.096, 0.0, 0.096, end - 0.034, end]
    rows = [0.0, reach * 0.36, reach * 0.74, y1]

    def lie(x, y):
        bow = 0.0032 * math.sin(math.pi * y / reach * 0.9) * (0.7 + 0.3 * math.cos(x * 13 + way))
        bent = max(0.0, (way * x - (half - 0.046)) / 0.046) * max(0.0, (y - reach * 0.60) / (reach * 0.40))
        # No deeper than the board, or it would sink through the short flap below when the carton is closed.
        return bow - 0.0052 * bent

    def sheet(z, up, ys, mat, slot=0, lift=0.0):
        pts = [[(x, y, z + lift + lie(x, y)) for x in cols] for y in ys]
        order = pts if up > 0 else [q[::-1] for q in pts]
        return surface(order, mat, slot, uv=[[(y, x) for x, y, _ in q] for q in order], name="flap", tag="top" if up > 0 else "bottom")
    out = [sheet(0.0, 1, rows, "card"), sheet(-T, -1, rows, "card"), sheet(0.0, 1, [reach - TAPE / 2, y1], "paper", 1, lift=0.0006)]
    border = [[(cols[0], y) for y in rows], [(x, y1) for x in cols], [(cols[-1], y) for y in rows[::-1]]]
    for part, looks in zip(border, ((-1, 0, 0), (0, 1, 0), (1, 0, 0))):
        rim = Part("rim")
        rim.sheet = True
        low, high = [[(x, y, lie(x, y) - t) for x, y in part] for t in (T, 0.0)]
        for k in range(len(part) - 1):
            ids = [low[k], low[k + 1], high[k + 1], high[k]]
            if dot(newell(ids), looks) < 0:
                ids = ids[::-1]
            rim.face(ids, [(0, 0), (0.012, 0), (0.012, T), (0, T)], "card", rank=0, tag="rim", dim=0.94)
            a, b = [tuple((v + w) / 2 for v, w in zip(low[i], high[i])) for i in (k, k + 1)]
            out.append(flutes(a, b, (0, 0, 1), looks))
        out.append(rim)
    out.append(_inside_words(reach, words, lie))
    return out


def _inside_words(reach, words, lie):
    """What is in it, printed once more on the inside of a flap."""
    (u0, u1), (v0, v1) = WORDS if words > 0 else WHOLE
    low, high = reach * 0.20, reach * 0.66
    wide = high * 2 * (u1 - u0) / (v1 - v0)
    ys = [low, reach * 0.36, reach * 0.74, low + high] if near() else [low, low + high]
    xs = [-wide / 2, 0.0, wide / 2] if near() else [-wide / 2, wide / 2]
    # Seen from below, x runs to the left; the flap that hangs down shows its crease above.
    line = xs[::-1] if words > 0 else xs
    rows, uv = [], []
    for y in ys if words > 0 else ys[::-1]:
        rows.append([(x, y, -T - 0.0005 + lie(x, y)) for x in line])
        k = (y - low) / high
        uv.append([(u0 + (u1 - u0) * i / (len(line) - 1), v0 + (v1 - v0) * (k if words > 0 else 1 - k)) for i in range(len(line))])
    return surface(rows, "card", uv=uv, flags=LABEL, name="words", tag="bottom")


def crushed(walls, w, d):
    """Somebody has put it down on one corner: the lower right one in front has given way."""
    at = 0.052

    def low(tag):
        return [k for k, f in enumerate(walls.f) if f.tag == tag and sum(walls.v[i][2] for i in f.i) / len(f.i) < at * 2.6]
    walls.cut_faces(low("front"), (1, 0, 0), w - at)
    walls.cut_faces(low("right"), (0, 1, 0), -d + at)
    for tag in ("front", "right", "round"):
        walls.cut_faces([k for k, f in enumerate(walls.f) if f.tag == tag], (0, 0, 1), at * 0.9)

    def push(x, y, z):
        k = max(0.0, 1 - (w - x) / at) * max(0.0, 1 - (y + d) / at) * max(0.0, 1 - z / (at * 0.9))
        return x - 0.010 * k, y + 0.012 * k, z + 0.004 * k
    return walls.warp(push)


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
    sides; the one in front slides into the board while the flap before it says the same. Slot 1 is the paper tape."""
    w, h, d = p.w / 2, p.h, p.deep / 2
    top = h - T                           # the walls end here, the long flaps lie on them
    walls = prism(rect((-w, w), (-d, d), 0.0035, 1), (0, top), "z", "card", bevel=(0.003, 0), round_segs=1,
                  tags=["front", "right", "back", "left"], end_tags=("bottom", "rim"), name="walls").without("rim")
    for way, half in (("back", w), ("left", d), ("right", d)):
        r = half * PRINT
        walls = print_area(walls, way, (-r, r), (h * 0.46 - r / 2, h * 0.46 + r / 2))
    r, y, z = w * PRINT, -d - 0.0006, h * 0.46
    front = [(-r, y, z - r / 2), (r, y, z - r / 2), (r, y, z + r / 2), (-r, y, z + r / 2)]
    p.moving("print_front", axis=(0, 1, 0), limits=(0, T / 2), kind="slide").add(
        decal(front, "front", "card", uv=[(0, 0), (1, 0), (1, 1), (0, 1)], flags=LABEL, name="print"))
    if p.near:
        walls = crushed(walls, w, d)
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
        m = p.moving(f"flap_{name}", (math.sin(a) * (out - T / 2), -math.cos(a) * (out - T / 2), top), (math.cos(a), math.sin(a), 0), (0, 270),
                     shade_at=205)
        # The carrier stands in front: for the flap on the left that is where x ends, for the other one where it begins.
        parts = long_flap(half, d, -1 if name == "back" else 1, 1 if name == "back" else -1) if level == h else pressed(half, d, 1 if name == "left" else -1)
        m.add([q.at(0, -out, level).turn("z", turn) for q in parts])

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
