from furniture.common import copy_of, matchboard, ring_stain
from furniture.shelving.family import *
from kit import *


@piece("wall_shelf", group="shelving", spec="furniture/shelving:wall_shelf", stands="wall")
@piece("wall_shelf_b", group="shelving", spec="furniture/shelving:wall_shelf", stands="wall")
@piece("wall_shelf_c", group="shelving", spec="furniture/shelving:wall_shelf", stands="wall")
def wall_shelf(p):
    """Dot's wall shelf: five boards, forty-one years old. The middle board is newer than the others; in another copy the lowest, and a third still shows where a tin stood."""
    odd = (2, None, 0)[copy_of(p)]
    w, h, d = p.w, p.h, p.deep
    levels = p.spec["levels"]
    tops = [l["y"] for l in levels]
    front = -levels[0]["front"]                        # where the goods end and the rail begins
    wall = d / 2
    back = levels[0]["d"] + front                      # front of the matchboard
    head = tops[-1] + levels[-1]["h"]                  # lower edge of the head
    inside = (-w / 2 + SIDE, w / 2 - SIDE)
    crown = h - 0.034

    left = side((-w / 2, -w / 2 + SIDE), (-d / 2, wall), (FOOT, crown), name="side_left")
    right = side((w / 2 - SIDE, w / 2), (-d / 2, wall), (FOOT, crown), name="side_right")
    p.add(left, right)
    p.add(tenons(-w / 2, (-0.12, 0.12), tops, "left"), tenons(w / 2, (-0.12, 0.12), tops, "right"))

    p.add(matchboard(inside, (tops[0] - 0.034, crown), 6, (back, back + 0.018), PAINT, FRAME, name="back"))
    for k, top in enumerate(tops):
        newer = k == odd
        p.add(shelf_board(inside, front, back + 0.004, top, ("wood_oak" if odd else "wood_pine") if newer else WOOD, 0 if newer else BOARDS, f"board_{k}"))
        p.add(price_rail(inside, front, top, f"rail_{k}"))
        rail_socket(p, k, 0, front, top)

    if copy_of(p) == 1:
        p.add(ring_stain((0.235, 0.055, tops[2]), 0.048), ring_stain((0.310, 0.010, tops[2]), 0.048, 0.0016))
    # skirting under the lowest board, set back so that toes fit under it
    p.add(block(inside, (-d / 2 + 0.055, -d / 2 + 0.075), (FOOT + 0.006, tops[0] - 0.034), PAINT, FRAME, hide="left right top back", name="skirt"))
    # head and crown
    a, b = inside
    rise = 0.024                                       # its lower edge is a shallow arch
    arch = [(a + (b - a) * t, head + rise * (1 - (2 * t - 1) ** 2)) for t in ((0, 0.12, 0.28, 0.5, 0.72, 0.88, 1) if p.near else (0, 1))]
    p.add(prism(arch + [(b, crown), (a, crown)], (front + 0.012, front + 0.030), "y", PAINT, FRAME, bevel=(0, 0.004), grain="x",
                tags=["arch"] * (len(arch) - 1) + ["right", "top", "left"], hide=("right", "top", "left"), end_tags=("back", "front"), name="head"))
    p.add(board(w, (-d / 2, wall), h - crown, PAINT, FRAME, at=(0, 0, crown), edge="routed", bevel=0.014, hide=("back",), name="crown"))
    p.add(makers_plate((0.36, front + 0.012, (head + crown) / 2 + 0.001)))

    for x in (-1, 1):
        for y in (-1, 1):
            p.add(foot((x * (w / 2 - 0.021), y * (d / 2 - 0.045)), 0.019 if y < 0 else 0.015, FOOT + 0.002, segs=10 if y < 0 else 6))
    p.colours({"frame": "mint", "boards": "pine"})
    p.closeup(at=(0.30, -d / 2, tops[2] + 0.03), distance=0.95, yaw=-34, pitch=22)
    p.view("foot", at=(0.38, -d / 2, 0.13), distance=0.72, yaw=26, pitch=10)
    p.view("head", at=(0.28, -d / 2, h - 0.08), distance=0.85, yaw=-20, pitch=-14)
