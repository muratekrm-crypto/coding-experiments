from furniture.common import copy_of, matchboard, ring_stain
from furniture.shelving.family import *
from kit import *


@piece("low_aisle_shelf", group="shelving", spec="furniture/shelving:low_aisle_shelf")
@piece("low_aisle_shelf_b", group="shelving", spec="furniture/shelving:low_aisle_shelf")
@piece("low_aisle_shelf_c", group="shelving", spec="furniture/shelving:low_aisle_shelf")
def low_aisle_shelf(p):
    """Goods on both long sides, chest high, with panelled ends. One can see over it, and it can be walked round.
    One board was replaced once, in every copy another one, or none."""
    odd = (5, None, 1)[copy_of(p)]
    w, h, d = p.w, p.h, p.deep
    levels = [l for l in p.spec["levels"] if l["side"] == 0]
    tops = [l["y"] for l in levels]
    front = -levels[0]["front"]
    middle = -(levels[0]["front"] - levels[0]["d"])    # front of the matchboard between the two sides
    head = tops[-1] + levels[-1]["h"]
    inside = (-w / 2 + SIDE, w / 2 - SIDE)
    crown = h - 0.036
    base = tops[0] - 0.034

    def half(k0):
        """Everything one customer sees; the other side is the same, turned round."""
        out = matchboard(inside, (base, crown), 6, (middle, middle + 0.016), PAINT, FRAME, name="back")
        for k, top in enumerate(tops):
            newer = k0 + k == odd
            out += [shelf_board(inside, front, middle + 0.004, top, "wood_oak" if newer else WOOD, 0 if newer else BOARDS, f"board_{k0 + k}"),
                    price_rail(inside, front, top, f"rail_{k0 + k}")]
        out.append(block(inside, (-d / 2 + 0.055, -d / 2 + 0.075), (FOOT + 0.006, base), PAINT, FRAME, hide="left right top back", name="skirt"))
        out.append(block(inside, (front + 0.016, front + 0.036), (head, crown), PAINT, FRAME, hide="left right top", name="head"))
        return out

    p.add(half(0), [q.turn("z", 180) for q in half(3)])
    for k, top in enumerate(tops):
        rail_socket(p, k, 0, front, top)
        rail_socket(p, k + 3, 0, front, top, 180)
        s = p.sockets[f"rail_{k + 3}"]
        s["at"] = (0.0, -s["at"][1], s["at"][2])

    # panelled ends: two stiles with a routed edge, two rails, matchboard between them
    stile, z0 = 0.085, FOOT
    for way in (-1, 1):
        x = (w / 2 - SIDE, w / 2) if way > 0 else (-w / 2, -w / 2 + SIDE)
        outer = "right" if way > 0 else "left"
        inner = "left" if way > 0 else "right"
        for y in (-1, 1):
            span_y = (-d / 2, -d / 2 + stile) if y < 0 else (d / 2 - stile, d / 2)
            p.add(side(x, span_y, (z0, crown), front=y < 0, back=y > 0, name="stile"))
        b = 0.005
        p.add(block(x, (-d / 2 + stile, d / 2 - stile), (z0, 0.15), PAINT, FRAME, b, [f"top-{outer}"], hide=("front", "back"), grain="y", name="rail_low"))
        p.add(block(x, (-d / 2 + stile, d / 2 - stile), (crown - 0.085, crown), PAINT, FRAME, b, [f"bottom-{outer}"], hide=("front", "back", "top"),
                    grain="y", name="rail_high"))
        t = 0.013
        panel = matchboard((-d / 2 + stile, d / 2 - stile), (0.15, crown - 0.085), 7, (0, 0.010), PAINT, FRAME, back=True)
        p.add([q.turn("z", 90 * way).at(way * (w / 2 - t), 0, 0) for q in panel])
    plate = makers_plate((0, 0, 0))
    if plate:
        p.add([q.turn("z", 90).at(w / 2, 0, crown - 0.0425) for q in plate if q])

    top = board(w, (-d / 2, d / 2), h - crown, WOOD, BOARDS, at=(0, 0, crown), edge="round", bevel=0.012, back_edge="round", name="crown")
    p.add(top)
    if copy_of(p) == 1:
        p.add(ring_stain((-0.21, 0.16, h), 0.043))
    for x in (-1, 1):
        for y in (-1, 1):
            p.add(foot((x * (w / 2 - 0.021), y * (d / 2 - 0.045)), 0.019, FOOT + 0.002, segs=8))
    p.socket("sign", (0, 0, h))
    p.colours({"frame": "mint", "boards": "pine"})
    p.closeup(at=(w / 2, -0.3, 0.98), distance=1.25, yaw=50, pitch=24)
    p.view("foot", at=(0.42, -d / 2, 0.13), distance=0.75, yaw=30, pitch=12)
