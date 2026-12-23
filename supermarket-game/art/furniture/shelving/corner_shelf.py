from furniture.common import arc, matchboard, strip, sweep
from furniture.shelving.family import *
from kit import *

R = 0.120                                      # of the two front corners


@piece("corner_shelf", group="shelving", spec="furniture/shelving:corner_shelf", stands="wall", tris=(2500, 450), loops=0.2)
def corner_shelf(p):
    """The last half metre of a row, where the wall ends and people turn the corner: round boards on carved brackets, no edge to catch a coat.
    The rod that keeps the goods from falling was bent by hand, and one of its posts is a brass nail."""
    w, h, d = p.w, p.h, p.deep
    levels = p.spec["levels"]
    tops = [l["y"] for l in levels]
    front = -levels[0]["front"]
    back = levels[0]["d"] + front
    wall = d / 2
    crown = h - 0.034
    base = tops[0] - 0.034
    x = w / 2 - 0.0145                         # half of a board; its rail makes it as wide as the piece
    stile = 0.044
    n = 5 if p.near else 2

    def round_front(grow=0.0, y=back + 0.004, r=R):
        """Outline of a board: straight at the wall, two round corners in front."""
        return arc(-x + r, front + r, r + grow, 180, 270, n) + arc(x - r, front + r, r + grow, 270, 360, n) + [(x + grow, y), (-x - grow, y)]
    m = 2 * n + 1                              # edges that show
    tags = ["edge"] * (m + 1) + ["back", "edge"]
    for s in (-1, 1):
        q = (x - stile, x) if s > 0 else (-x, -x + stile)
        p.add(block(q, (back - 0.004, wall), (FOOT, crown), PAINT, FRAME, 0.004, ["front-left", "front-right"], hide="back bottom top", name="stile"))
    p.add(matchboard((-x + stile, x - stile), (base, crown), 4, (back, back + 0.016), PAINT, FRAME, name="back"))
    path = [(-x, back - 0.004)] + arc(-x + R, front + R, R, 180, 270, n) + arc(x - R, front + R, R, 270, 360, n) + [(x, back - 0.004)]
    for k, top in enumerate(tops):
        p.add(prism(round_front(), (top - 0.034, top), "z", WOOD, BOARDS, tags=tags, hide=("edge", "back"), end_tags=("bottom", "top"), name=f"board_{k}"))
        rail = [(0.0, top - 0.040), (0.0132, top - 0.0372), (0.0098, top - 0.0060), (0.0030, top - 0.0004)] if p.near else [(0.0, top - 0.040), (0.0132, top - 0.0372), (0.0050, top)]
        p.add(sweep(path, rail, "enamel_paper", name=f"rail_{k}"))
        rail_socket(p, k, 0, front, top)
        for s in (-1, 1) if k else ():
            z = top + 0.044
            if not p.near:
                p.add(strip([(s * (x - 0.007), back + 0.004, z), (s * (x - 0.007), front + R, z), (s * (x - 0.050), front + 0.034, z)], 0.0080, (s, 0, 0), "brass", name="rod"))
            else:
                line = [(s * (x - 0.007), back + 0.004)] + [(-s * u, v) for u, v in arc(-x + R, front + R, R - 0.007, 180, 244, 4)]
                p.add(tube([(u, v, z) for u, v in line], 0.0028, 5, "brass", caps=False, name="rod"))
                e = line[-1]
                p.add(tube([(*e, top), (*e, z + 0.003)], 0.0028 if (k, s) != (2, 1) else 0.0016, 5, "brass", name="post"), ball(0.0062, (*e, z + 0.003), 6, 3, "brass", name="bead"))
        if k:
            for s in (-1, 1):
                p.add(_bracket(s * (x - 0.022), back - 0.004, top - 0.034))
    # the base goes round as well, set back for the toes
    low = [(-x + 0.045, front + 0.050, R - 0.030, 3), (x - 0.045, front + 0.050, R - 0.030, 3), (x - 0.045, back), (-x + 0.045, back)]
    p.add(prism(low, (FOOT + 0.006, base), "z", PAINT, FRAME, hide=("end0", "end1", "s2"), name="skirt"))
    top_edge = [(0.0085, crown), (0.0120, crown + 0.006), (0.0145, crown + 0.0120), (0.0145, crown + 0.026), (0.0065, h)] if p.near else [(0.0085, crown), (0.0145, h)]
    line = [(-x, wall)] + path[1:-1] + [(x, wall)]
    p.add(sweep(line, top_edge, PAINT, FRAME, name="crown"))
    p.add(prism(round_front(top_edge[-1][0], wall), (h - 0.012, h), "z", PAINT, FRAME, tags=tags, hide=("edge", "back", "bottom"), end_tags=("bottom", "top"), name="crown"),
          prism(round_front(0.0085, wall), (crown, crown + 0.012), "z", PAINT, FRAME, tags=tags, hide=("edge", "back", "top"), end_tags=("bottom", "top"), name="crown"))
    for s in (-1, 1):
        if p.near:
            p.add(_bracket(s * (x - 0.022), back - 0.004, crown))
        p.add(foot((s * (x - 0.022), wall - 0.030), 0.015, FOOT + 0.002, segs=6), foot((s * 0.105, front + 0.085), 0.019, FOOT + 0.007, segs=6))
    plate_ = makers_plate((0, back - 0.0005, crown - 0.036), line="Ternsea   No. 9")
    if plate_:
        p.add(plate_)
    p.colours({"frame": "mint", "boards": "pine"})
    p.closeup(at=(0.12, front, tops[2] + 0.02), distance=0.85, yaw=34, pitch=24)
    p.view("below", at=(0.0, front, h - 0.25), distance=1.0, yaw=28, pitch=-18)


def _bracket(x, y, z):
    """A carved bracket under a board: a scroll that runs out in a small round."""
    t, deep, high = 0.010, 0.170, 0.105
    if near():
        curve = [(y - deep, z), (y - deep, z - 0.012), (y - deep + 0.022, z - 0.022), (y - 0.105, z - 0.029), (y - 0.066, z - 0.050), (y - 0.044, z - 0.080), (y - 0.022, z - high), (y, z - high)]
    else:
        curve = [(y - deep, z), (y - 0.080, z - 0.044), (y - 0.010, z - high), (y, z - high)]
    outline = curve + [(y, z)]
    return prism(outline, (x - t, x + t), "x", PAINT, FRAME, tags=["edge"] * (len(outline) - 2) + ["back", "top"], hide=("back", "top"), name="bracket")
