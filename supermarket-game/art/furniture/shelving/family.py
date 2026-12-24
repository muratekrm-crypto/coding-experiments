"""What Dot's shelves have in common: painted sides with a routed edge, boards housed in the sides, matchboard backs,
enamelled price rails, turned feet. Every piece of shelving is made from these parts, so that they stand together as one family.
"""
from kit import *

SIDE = 0.03                 # thickness of a side
BOARD = 0.04                # a board with its rail
FOOT = 0.05
FRAME, BOARDS = 1, 2        # colour slots, in the order of `colours` in the table
PAINT = "wood_paint_milk"
WOOD = "wood_pine"


def side(x, y, z, front=True, back=False, name="side"):
    """An upright side: x, y, z are spans. Its front edge (and back edge, if it is seen) is routed."""
    (x0, x1), (y0, y1), (z0, z1) = x, y, z
    s, r = 0.0035, 0.010

    def edge(y, way):
        """From the right face round the edge to the left face, or the other way round."""
        if not near():
            return [(x0, y), (x1, y)]
        k = r + 0.0015
        return [(x0, y + way * k), (x0 + s, y + way * k), (x0 + s, y, r, 2), (x1 - s, y, r, 2), (x1 - s, y + way * k), (x1, y + way * k)]
    f = edge(y0, 1) if front else [(x0, y0), (x1, y0)]
    b = edge(y1, -1) if back else [(x0, y1), (x1, y1)]
    outline = f + b[::-1]
    tags = (["edge"] * (len(f) - 1)) + ["right"] + (["edge"] * (len(b) - 1) if back else ["back"]) + ["left"]
    return prism(outline, z, "z", PAINT, FRAME, tags=tags, end_tags=("bottom", "top"), hide=() if back else ("back",), name=name)


def shelf_board(x, front, back, top, mat=WOOD, slot=BOARDS, name="board"):
    """A board between two sides, 40 mm with its rail. front, back: y of its edges. Its ends sit in grooves."""
    return board(x, (front, back), 0.034, mat, slot, at=(0, 0, top - 0.034), bevel=0.006, hide=("left", "right", "back"), name=name)


def price_rail(x, y, top, name="rail"):
    """Enamelled channel in front of a board, leaning back a little so that tags look up at the customer. y: front of the board."""
    if not near():
        return prism([(y - 0.0145, top - 0.040), (y, top - 0.040), (y, top - 0.002), (y - 0.009, top - 0.002)], x, "x", "plastic_cream",
                     hide=("s1", "end0", "end1"), name=name)
    t = 0.0020
    line = [(y - 0.0128, top - 0.0300), (y - 0.0128, top - 0.0372), (y - 0.0072, top - 0.0372), (y - 0.0024, top - 0.0044),
            (y - 0.0080, top - 0.0044), (y - 0.0088, top - 0.0100)]
    return folded(line, (x[0] + 0.0015, x[1] - 0.0015), t, "x", 0.0012, 1, "plastic_cream", hide=("out2",), name=name)


def rail_socket(p, k, x, y, top, heading=0.0):
    """Where tags sit on a rail: middle of its face."""
    p.socket(f"rail_{k}", (x, y - 0.0068, top - 0.021), heading, 8.0)


def tenons(x, ys, tops, way):
    """Where the boards go through a side. They were planed flush and painted with the rest, but wood that lies across the
    other moves with the weather: after forty years a hair of shade shows round each end."""
    if not near():
        return []
    d, t = (0.0006 if way == "right" else -0.0006), 0.0009
    out = []
    for top in tops:
        for y in ys:
            a, b, c, e = y - 0.024, y + 0.024, top - 0.031, top - 0.005
            for u0, u1, v0, v1 in ((a, b, c, c + t), (a, b, e - t, e), (a, a + t, c, e), (b - t, b, c, e)):
                out.append(decal([(x + d, u0, v0), (x + d, u1, v0), (x + d, u1, v1), (x + d, u0, v1)], way, PAINT, FRAME, dim=0.66, name="tenon"))
    return out


def crown_planks(w, y0, y1, z0, z1, count, ends="square", r=0.012):
    """The top of a shelf one can look down on: planks side by side, each from another tree, with a fine groove between them.
    y0 and y1 are its edges, which are round; with ends='round' so are the front half of its ends, and y1 is cut square, because
    another top goes on there."""
    if not near():
        return [board(w, (y0, y1), z1 - z0, WOOD, BOARDS, at=(0, 0, z0), edge="square", name="crown")]
    out, wide, g = [], (y1 - y0) / count, 0.0022

    def groove(x, y):
        """Dust and polish have made a dark line of it."""
        out.append(decal([(x[0], y[0], z1 + 0.0005), (x[1], y[0], z1 + 0.0005), (x[1], y[1], z1 + 0.0005), (x[0], y[1], z1 + 0.0005)], "top", "wood_walnut", dim=0.62, name="groove"))
    for k in range(count):
        a, b = y0 + wide * k, y0 + wide * (k + 1)
        if ends == "round":
            sides = ["left-top", "right-top", "left-bottom", "right-bottom"]
            edges = sides + ["front-top", "front-bottom", "front-left", "front-right"] if k == 0 else sides
            q = block((-w / 2, w / 2), (a, b), (z0, z1), WOOD, BOARDS, r, edges, touch=True, grain="x", name="crown")
        elif k == 0:
            q = prism([(a, z1, r, 2), (a, z0, r, 2), (b, z0), (b, z1)], (-w / 2, w / 2), "x", WOOD, BOARDS, end_tags=("left", "right"), name="crown")
        elif k == count - 1:
            q = prism([(a, z1), (a, z0), (b, z0, r, 2), (b, z1, r, 2)], (-w / 2, w / 2), "x", WOOD, BOARDS, end_tags=("left", "right"), name="crown")
        else:
            q = prism([(a, z1), (a, z0), (b, z0), (b, z1)], (-w / 2, w / 2), "x", WOOD, BOARDS, end_tags=("left", "right"), name="crown")
        # no two trees are alike
        for f in q.f:
            f.dim *= (1.0, 0.86, 0.95, 0.82, 0.97)[k % 5]
        out.append(q)
        inset = r * 0.7 if ends == "round" else 0.0
        if k:
            groove((-w / 2 + inset, w / 2 - inset), (a - g / 2, a + g / 2))
    # where the next top goes on
    if ends == "round":
        groove((-w / 2 + r * 0.7, w / 2 - r * 0.7), (y1 - g / 2, y1))
    else:
        for s in (-1, 1):
            groove(tuple(sorted((s * w / 2, s * (w / 2 - g / 2)))), (y0 + r * 0.7, y1 - r * 0.7))
    return out


def makers_plate(at, name="EIDE & SON", line="Ternsea   No. 7"):
    """The carpenter's enamel plate."""
    if not near():
        return None
    return nameplate(name, at, 0.15, 0.040, "enamel_bottle", "enamel_paper", line=line, text_height=0.0125, fine=0.035)
