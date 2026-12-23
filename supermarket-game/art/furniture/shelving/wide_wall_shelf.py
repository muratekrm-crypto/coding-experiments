from furniture.common import copy_of, matchboard, ring_stain, shell, strip
from furniture.shelving.family import *
from kit import *


@piece("wide_wall_shelf", group="shelving", spec="furniture/shelving:wide_wall_shelf", stands="wall", tris=(2500, 450), loops=0.25)
@piece("wide_wall_shelf_b", group="shelving", spec="furniture/shelving:wide_wall_shelf", stands="wall", tris=(2500, 450), loops=0.25)
def wide_wall_shelf(p):
    """Two metres in one go. A board of this length splits one day: the third one did, and Eide's son let an oak key into it."""
    w, h, d = p.w, p.h, p.deep
    levels = p.spec["levels"]
    tops = [l["y"] for l in levels]
    front = -levels[0]["front"]
    wall = d / 2
    back = levels[0]["d"] + front
    head = tops[-1] + levels[-1]["h"]
    a, b = inside = (-w / 2 + SIDE, w / 2 - SIDE)
    crown = h - 0.034
    base = tops[0] - 0.034

    p.add(side((-w / 2, a), (-d / 2, wall), (FOOT, crown), name="side_left"), side((b, w / 2), (-d / 2, wall), (FOOT, crown), name="side_right"))
    p.add(tenons(-w / 2, (-0.12, 0.12), tops, "left"), tenons(w / 2, (-0.12, 0.12), tops, "right"))
    # the back in two fields, with a smooth post between them that carries the boards
    post = 0.045
    p.add(matchboard((a, -post), (base, crown), 6, (back, back + 0.018), PAINT, FRAME, name="back"), matchboard((post, b), (base, crown), 6, (back, back + 0.018), PAINT, FRAME, name="back"))
    for low, high in zip(tops, [t - 0.034 for t in tops[1:]] + [crown]):
        p.add(block((-post, post), (back - 0.0005, back + 0.018), (low, high), PAINT, FRAME, 0.0035, ["front-left", "front-right"], hide="back top bottom", name="post"))
    for k, top in enumerate(tops):
        p.add(shelf_board(inside, front, back + 0.004, top, name=f"board_{k}"))
        for i, x in enumerate(((a, -0.0006), (0.0006, b)) if p.near else (inside,)):
            p.add(price_rail(x, front, top, f"rail_{k}"))
        rail_socket(p, k, 0, front, top)
    if copy_of(p) == 1:
        p.add(ring_stain((0.46, 0.060, tops[1]), 0.048), ring_stain((-0.71, 0.020, tops[2]), 0.040))
    elif p.near:                               # the split, and the key that holds it
        x, y, z = -0.42, 0.030, tops[2] + 0.0007
        p.add(strip([(x - 0.30, y + 0.010, z), (x - 0.16, y + 0.004, z), (x, y, z), (x + 0.12, y - 0.003, z), (x + 0.21, y - 0.001, z)], 0.0022, (0, 0, 1), "wood_walnut", name="split"))
        k = 0.036
        p.add(decal([(x - k, y - 0.024, z + 0.0004), (x, y - 0.009, z + 0.0004), (x + k, y - 0.024, z + 0.0004), (x + k, y + 0.024, z + 0.0004), (x, y + 0.009, z + 0.0004), (x - k, y + 0.024, z + 0.0004)],
                    "top", "wood_oak", uv=[(y_, x_) for x_, y_ in ((-k, -0.024), (0, -0.009), (k, -0.024), (k, 0.024), (0, 0.009), (-k, 0.024))], name="key"))
    p.add(block(inside, (-d / 2 + 0.055, -d / 2 + 0.075), (FOOT + 0.006, base), PAINT, FRAME, hide="left right top back", name="skirt"))
    # the head: two shallow arches, a turned button where they meet, a line of gold that follows them
    rise = 0.024
    y = front + 0.012
    arches, n = [], 6 if p.near else 1
    for x0, x1 in ((a, -0.030), (0.030, b)):
        arches += [(x0 + (x1 - x0) * i / n, head + rise * (1 - (2 * i / n - 1) ** 2)) for i in range(n + 1)]
    p.add(prism(arches + [(b, crown), (a, crown)], (y, y + 0.018), "y", PAINT, FRAME, bevel=(0, 0.0035), grain="x", tags=["arch"] * (len(arches) - 1) + ["right", "top", "left"],
                hide=("right", "top", "left"), end_tags=("back", "front"), name="head"))
    p.add(board(w, (-d / 2, wall), h - crown, PAINT, FRAME, at=(0, 0, crown), edge="routed", bevel=0.014, hide=("back",), name="crown"))
    if p.near:
        p.add(shell([(0.017, 0), (0.017, 0.004), (0.012, 0.0065), (0.008, 0.005), (0, 0.0075)], 12, PAINT, FRAME, ranks=[1, 0, 0, 0], name="button").turn("x", 90).at(0, y, (head + crown) / 2))
        for x0, x1 in ((a, -0.030), (0.030, b)):
            m = 8
            line = [(x0 + (x1 - x0) * (0.045 + 0.91 * i / m), y - 0.0007, head + 0.0125 + rise * (1 - (2 * (0.045 + 0.91 * i / m) - 1) ** 2)) for i in range(m + 1)]
            p.add(strip(line, 0.0032, (0, -1, 0), "paint_gold", name="gold"))
    p.add(makers_plate((0.86, y, (head + crown) / 2 + 0.004)))
    for x in (-(w / 2 - 0.021), 0, w / 2 - 0.021):
        for s in (-1, 1):
            p.add(foot((x, s * (d / 2 - 0.045)), 0.019 if s < 0 else 0.015, FOOT + 0.002, segs=8 if s < 0 else 5))
    p.colours({"frame": "mint", "boards": "pine"})
    p.closeup(at=(-0.40, -d / 2, tops[2] + 0.03), distance=0.95, yaw=-22, pitch=28)
    p.view("head", at=(0.0, -d / 2, h - 0.08), distance=1.1, yaw=-18, pitch=-10)
