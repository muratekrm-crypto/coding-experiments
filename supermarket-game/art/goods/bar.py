"""Flat things that stand in a tray: chocolate in foil and paper, bars in film, and a small bag of chews.

All three have the measure of one package, `bar`. Which product wears which is said in src/render/goods/shapes.ts."""
import math

from kit import *

from goods.sheets import crumpled, mix, uneven


@piece("bar", group="goods", kind="goods", spec="packages:bar", scale=0.1)
def bar(p):
    """Chocolate: a paper sleeve that is a little shorter than the bar, and at both ends the foil, folded like a parcel."""
    W, H, D = p.w, p.h, p.deep
    f = p.near
    paper, foil = W - 0.0110, 0.0012
    r = 0.0030
    if f:
        d = D / 2
        outline = [(-d, 0, r), (d, 0, r), (d, H, r), (-d, H, r)]
        sleeve = prism(outline, paper, "x", "label_paper", round_segs=2, tags=["bottom", "back", "top", "front"], end_tags=("left", "right"),
                       hide=("left", "right"), name="sleeve")
        for at in (-W * 0.24, 0.0, W * 0.24):
            sleeve.cut_faces([k for k, q in enumerate(sleeve.f) if q.tag == "front" and q.rank == 1], (1, 0, 0), at)
        # what lies below shows through: the paper sinks a hair between the ribs of the chocolate
        sleeve = sleeve.warp(lambda x, y, z: (x, y + (0.0007 if y < 0 and abs(abs(x) - W * 0.24) < 1e-4 or y < 0 and abs(x) < 1e-4 else 0), z))
        p.add(_printed(p, sleeve), _seam(paper, D, H))
        _ends(p, W, H, D, paper, foil)
    else:
        b = block(paper, D, H, "label_paper", name="sleeve", hide="left right")
        p.add(_printed(p, b), _seam(paper, D, H))
        for s in (-1, 1):
            x = s * (paper / 2 + (W - paper) / 4)
            p.add(block((x - (W - paper) / 4, x + (W - paper) / 4), D - 0.002, (0.001, H - 0.001), "foil", hide="left" if s > 0 else "right", name="foil"))
    p.colours({}, "crackers")
    p.closeup(at=(W * 0.34, -D / 2, H * 0.7), distance=0.17, yaw=38, pitch=26)


def _seam(paper, D, H):
    """On top the sleeve is glued: the unprinted edge of the paper lies there, and catches the light from above."""
    z = H + 0.0002
    return decal([(-paper / 2, D * 0.06, z), (paper / 2, D * 0.06, z), (paper / 2, D * 0.36, z), (-paper / 2, D * 0.36, z)], "top", "paper", name="seam")


def _printed(p, q):
    """Front and back carry the picture, the narrow sides its edges."""
    q = label_area(q, p.spec, where=lambda c, n: abs(n[1]) > 0.5, mat="label_paper")
    q = label_area(q, p.spec, where=lambda c, n: abs(n[1]) <= 0.5 and n[2] > 0.5, edge="top", mat="label_paper")
    return label_area(q, p.spec, where=lambda c, n: abs(n[1]) <= 0.5 and n[2] < -0.5, edge="bottom", mat="label_paper")


def _ends(p, W, H, D, paper, foil):
    """Foil: two facets towards the middle of the end, crumpled where it was folded, and a triangle tucked over."""
    for s in (-1, 1):
        x0, x1 = s * (paper / 2 - 0.0015), s * W / 2
        d, h = D / 2 - foil, H / 2 - foil
        n = 5
        mids = []
        for k in range(n + 1):
            z = H / 2 - h + 2 * h * k / n
            mids.append((mix(x0, x1, 0.55 + 0.22 * uneven(k * 1.0, 0, 3 + s, 1.3)), z))
        for side in (-1, 1):
            grid = [[(x0, side * d, z), (x, side * d * 0.94, z), (x1 - s * 0.0012 * (k % 2), side * d * 0.16, z)] for k, (x, z) in enumerate(mids)]
            if side * s > 0:
                grid = [row for row in grid]
            else:
                grid = [list(reversed(row)) for row in grid]
            grid = grid if (side < 0) == (s > 0) else grid
            p.add(crumpled(_facing(grid, (s * 0.5, side, 0)), "foil", hard=0.85, name="foil"))
        for z, up in ((H / 2 + h, 1), (H / 2 - h, -1)):
            p.add(decal([(x0, -d, z), (x1, -d * 0.16, z), (x1, d * 0.16, z), (x0, d, z)], (0, 0, up), "foil", name="fold"))
        p.add(decal([(x1 + s * 0.0001, -d * 0.16, H / 2 - h), (x1 + s * 0.0001, d * 0.16, H / 2 - h), (x1 + s * 0.0001, d * 0.16, H / 2 + h), (x1 + s * 0.0001, -d * 0.16, H / 2 + h)],
                    (s, 0, 0), "foil", name="nose"))


def _facing(grid, way):
    """The grid, its columns turned round if it looks away from `way`."""
    from kit.mesh import cross, dot, sub
    a, b, c = grid[0][0], grid[0][1], grid[1][0]
    n = cross(sub(b, a), sub(c, a))
    return grid if dot(n, way) > 0 else [list(reversed(row)) for row in grid]


@piece("bar_film", group="goods", kind="goods", spec="packages:bar", scale=0.1)
def bar_film(p):
    """A bar in printed film: full in the middle, pressed flat at both ends, cut with a zigzag."""
    W, H, D = p.w, p.h, p.deep
    f = p.near
    seal = 0.0105
    us = [-1, -0.86, -0.6, -0.2, 0.2, 0.6, 0.86, 1] if f else [-1, -0.9, 0.9, 1]
    vs = [0, 0.05, 0.20, 0.5, 0.80, 0.95, 1] if f else [0, 0.14, 0.86, 1]
    half = W / 2 - seal

    def skin(u, v, side):
        full = max(0.0, 1 - abs(u) ** 5) ** 0.6 if f else float(abs(u) < 1)
        up = max(0.0, 1 - abs(2 * v - 1) ** 3.2) ** 0.5 if f else float(0 < v < 1)
        high = mix(1.0, 0.972, full)
        pull = 0.0011 * math.cos(v * math.pi * 7) * math.exp(-(1 - abs(u)) * 11) * up if f else 0
        # the ribs of what is in it
        rib = 0.0008 * math.cos(u * math.pi * 5) * full * up if f else 0
        return (half * u, side * (0.0006 + (D / 2 - 0.0014) * full * up + pull + rib), H / 2 + (v - 0.5) * H * high)
    for side, columns in ((-1, us), (1, [-u for u in (us if f else us)])):
        rows = [[skin(u, v, side) for u in columns] for v in vs]
        p.add(label_area(surface(rows, "label_film", name="front" if side < 0 else "back"), p.spec, mat="label_film"))
    teeth = 8 if f else 1
    for s in (-1, 1):
        a, b = s * half, s * W / 2
        cut = [(b - s * (0.0022 if k % 2 else 0) if f else b, H * k / (2 * teeth)) for k in range(2 * teeth + 1)]
        for side in (-1, 1):
            outline = [(a, 0), *cut, (a, H)]
            p.add(label_area(decal([(x, side * 0.0007, z) for x, z in outline], (0, side, 0), "label_film", name="seal"), p.spec, mat="label_film"))
    p.colours({}, "crisps")
    p.closeup(at=(W * 0.30, -D / 2, H * 0.6), distance=0.18, yaw=34, pitch=24)


@piece("bar_bag", group="goods", kind="goods", spec="packages:bar", scale=0.1)
def bar_bag(p):
    """A small bag of chews: one feels every single one through the paper. The top is folded over once."""
    W, H, D = p.w, p.h, p.deep
    f = p.near
    lumps = [(-0.62, 0.30), (-0.20, 0.24), (0.24, 0.30), (0.64, 0.25), (-0.44, 0.62), (0.02, 0.58), (0.46, 0.63)]
    us = [-1, -0.88, -0.66, -0.44, -0.20, 0.02, 0.24, 0.46, 0.66, 0.88, 1] if f else [-1, -0.7, 0, 0.7, 1]
    vs = [0, 0.09, 0.27, 0.45, 0.62, 0.79, 0.88] if f else [0, 0.2, 0.6, 0.88]

    def skin(u, v, side):
        t = min(1, v / 0.88)
        full = max(0.0, 1 - abs(u) ** 4) ** 0.6 * max(0.0, 1 - abs(2 * t ** 0.85 - 1) ** 3) ** 0.55
        lump = max(math.exp(-((u - a) / 0.17) ** 2 - ((v - b) / 0.15) ** 2) for a, b in lumps) if f else 0.55
        return (W / 2 * u * mix(1, 0.985, full), side * (0.0007 + (D / 2 - 0.0036) * full * 0.86 + 0.0028 * lump * full), H * v)
    for side, columns in ((-1, us), (1, [-1, -0.6, 0, 0.6, 1] if f else [-1, 0, 1])):
        rows = [[skin(u if side < 0 else -u, v, side) for u in columns] for v in (vs if side < 0 or not f else [0, 0.12, 0.45, 0.76, 0.88])]
        q = crumpled(rows, "label_varnish", hard=0.25, name="front" if side < 0 else "back")
        p.add(label_area(q, p.spec, mat="label_varnish"))
    # the fold: a strip that lies over the front, and its round back
    top = H - 0.0002
    low = H * 0.86
    line = [(0.0030, low), (0.0030, top - 0.0016), (0.0014, top), (-0.0020, top), (-0.0036, top - 0.0016), (-0.0036, low)]
    strip = [[(x, y, z) for x in (-W / 2, W / 2)] for y, z in reversed(line)] if f else [[(x, y, z) for x in (-W / 2, W / 2)] for y, z in ((-0.0036, low), (-0.0036, top), (0.0030, top), (0.0030, low))]
    p.add(label_area(surface(strip, "label_varnish", name="fold"), p.spec, mat="label_varnish"))
    if f:
        for x in (-W * 0.30, W * 0.30):
            p.add(tube([(x - 0.0055, -0.0040, H * 0.925), (x + 0.0055, -0.0040, H * 0.925)], 0.0006, 3, "steel", name="staple"))
    p.colours({}, "crackers")
    p.closeup(at=(W * 0.1, -D / 2, H * 0.7), distance=0.2, yaw=28, pitch=26)


