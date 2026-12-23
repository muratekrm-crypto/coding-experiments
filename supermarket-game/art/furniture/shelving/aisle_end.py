import math

from furniture.common import copy_of, matchboard, panelling, smooth
from furniture.shelving.family import *
from kit import *


@piece("aisle_end", group="shelving", spec="furniture/shelving:aisle_end", tris=(2500, 450), loops=0.3)
@piece("aisle_end_b", group="shelving", spec="furniture/shelving:aisle_end", tris=(2500, 450), loops=0.3)
def aisle_end(p):
    """Closes a row and turns to whoever comes round it: its sides are cut out between the boards, so that one sees the goods from the aisle.
    A trolley takes this corner too tightly every day: on that side Eide screwed on a brass guard."""
    w, h, d = p.w, p.h, p.deep
    levels = p.spec["levels"]
    tops = [l["y"] for l in levels]
    front = -levels[0]["front"]
    back = levels[0]["d"] + front
    inside = (-w / 2 + SIDE, w / 2 - SIDE)
    crown = h - 0.036
    base = tops[0] - 0.034

    # the sides: full depth at every board, a hollow curve between them
    y0, y1, cut = -d / 2, d / 2, 0.062
    n = 7 if p.near else 3
    edge = [(y0, FOOT)]
    ends = [t for t in tops[1:]] + [crown]
    names = ["edge"]                          # of the outline edges, from below
    for j, (low, high) in enumerate(zip(tops, ends)):
        a, b = low + 0.022, high - 0.062
        names += [f"curve_{j}"] * n + ["edge"]
        for i in range(n + 1):
            t = i / n
            edge.append((y0 + cut * math.sin(math.pi * t) ** 0.62, a + (b - a) * t))
    edge.append((y0, crown))
    outline = [(y0, FOOT), (y1, FOOT), (y1, crown)] + edge[:0:-1]
    tags = ["bottom", "back", "top"] + names[::-1]
    for s in (-1, 1):
        x = (w / 2 - SIDE, w / 2) if s > 0 else (-w / 2, -w / 2 + SIDE)
        q = prism(outline, x, "x", PAINT, FRAME, bevel=0.0035, tags=tags, end_tags=("left", "right"), grain="y", name="side")
        for j in range(len(tops)):
            smooth(q, f"curve_{j}", 900 + j)
        p.add(q)
    p.add(tenons(-w / 2, (-0.10, 0.12), tops, "left"), tenons(w / 2, (-0.10, 0.12), tops, "right"))

    p.add(matchboard(inside, (base, crown), 6, (back, back + 0.012), PAINT, FRAME, name="back"))
    for k, top in enumerate(tops):
        newer = k == 1 and copy_of(p) == 0
        p.add(shelf_board(inside, front, back + 0.004, top, "wood_oak" if newer else WOOD, 0 if newer else BOARDS, f"board_{k}"))
        p.add(price_rail(inside, front, top, f"rail_{k}"))
        rail_socket(p, k, 0, front, top)
    p.add(block(inside, (y0 + 0.055, y0 + 0.075), (FOOT + 0.006, base), PAINT, FRAME, hide="left right top back", name="skirt"))
    p.add(block(inside, (front + 0.016, front + 0.034), (tops[-1] + levels[-1]["h"], crown), PAINT, FRAME, hide="left right top", name="head"))
    # behind: a panelled wall, for ends that stand free
    p.add([q.turn("z", 180).at(w / 2 - SIDE, y1 - 0.004, 0) for q in panelling(w - 2 * SIDE, (FOOT + 0.006, crown), 2, 4)])
    p.add(board(w, (y0, y1), h - crown, WOOD, BOARDS, at=(0, 0, crown), edge="round", bevel=0.012, back_edge="round", name="crown"))
    # the guard
    x, t, z0, z1 = w / 2, 0.0014, 0.058, 0.100
    if p.near:
        g = [(x - SIDE - 0.001, y0 - t), (x + t, y0 - t, 0.004, 2), (x + t, y0 + 0.040), (x, y0 + 0.040), (x, y0), (x - SIDE - 0.001, y0)]
        p.add(prism(g, (z0, tops[0] + 0.018), "z", "brass", name="guard"))
        p.add(screws([(x + t, y0 + 0.028, z) for z in (z0 + 0.012, tops[0] + 0.006)], "right", 0.0034, "brass"))
        p.add(screws([(x - SIDE / 2, y0 - t, z) for z in (z0 + 0.012, tops[0] + 0.006)], "front", 0.0042, "brass"))
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.add(foot((sx * (w / 2 - 0.021), sy * (d / 2 - 0.045)), 0.019, FOOT + 0.002, segs=8 if sy < 0 else 6))
    plate_ = makers_plate((0, 0, 0))
    if plate_:
        p.add([q.turn("z", 180).at(0, y1 - 0.004, crown - 0.036) for q in plate_ if q])
    p.socket("sign", (0, 0, h))
    p.colours({"frame": "mint", "boards": "pine"})
    p.closeup(at=(w / 2, y0, 0.60), distance=1.25, yaw=52, pitch=18)
    p.view("foot", at=(0.42, y0, 0.13), distance=0.72, yaw=32, pitch=14)
    p.view("behind", at=(0, 0, 0.65), distance=3.4, yaw=152, pitch=14)
