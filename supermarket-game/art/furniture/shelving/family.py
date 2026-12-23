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
        return prism([(y - 0.0145, top - 0.040), (y, top - 0.040), (y, top - 0.002), (y - 0.009, top - 0.002)], x, "x", "enamel_paper",
                     hide=("s1", "end0", "end1"), name=name)
    t = 0.0020
    line = [(y - 0.0128, top - 0.0300), (y - 0.0128, top - 0.0372), (y - 0.0072, top - 0.0372), (y - 0.0024, top - 0.0044),
            (y - 0.0080, top - 0.0044), (y - 0.0088, top - 0.0100)]
    return folded(line, (x[0] + 0.0015, x[1] - 0.0015), t, "x", 0.0012, 1, "enamel_paper", hide=("out2",), name=name)


def rail_socket(p, k, x, y, top, heading=0.0):
    """Where tags sit on a rail: middle of its face."""
    p.socket(f"rail_{k}", (x, y - 0.0068, top - 0.021), heading, 8.0)


def tenons(x, ys, tops, way):
    """Ends of the boards that show on the outside of a side: oak in paint."""
    out = []
    if not near():
        return out
    d = 0.0006 if way == "right" else -0.0006
    for top in tops:
        for y in ys:
            a, b, c, e = y - 0.024, y + 0.024, top - 0.031, top - 0.005
            pts = [(x + d, a, c), (x + d, b, c), (x + d, b, e), (x + d, a, e)]
            q = decal(pts, way, "wood_oak", uv=[(v[2], v[1]) for v in pts], name="tenon")
            out.append(q)
    return out


def makers_plate(at, name="EIDE & SON", line="Ternsea   No. 7"):
    """The carpenter's enamel plate."""
    if not near():
        return None
    return nameplate(name, at, 0.15, 0.040, "enamel_bottle", "enamel_paper", line=line, text_height=0.0125, fine=0.035)
