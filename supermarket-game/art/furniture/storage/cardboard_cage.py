from furniture.common import castor, shell
from furniture.storage.family import *
from kit import *
from kit.shapes import bend


@piece("cardboard_cage", group="furniture", spec="furniture/storage:cardboard_cage", tris=(2500, 450), loops=0)
def cardboard_cage(p):
    """Where cartons go when they are flat. The front is low, so that one can drop them in from above, and an oak grip sits where one pushes.

    `cards` is the foot of the first flat carton, which leans against the back; each next one stands 10.5 mm further to the front, up to 40.
    """
    w, h, d = p.w, p.h, p.deep
    r, wire, floor = 0.0125, 0.0019, 0.140
    x, y0, y1 = w / 2 - r, -d / 2 + r + 0.002, d / 2 - 0.0195
    crest = h - 0.0195
    low, high = 0.56, 1.02                     # where the side rail starts in front and ends behind
    n = 3 if p.near else 1

    def rod(a, b, ways=None):
        """A wire of the grid. From afar it is a flat line that looks to the front, or to both `ways` along x."""
        if p.near:
            return tube([a, b], wire, 4, "steel", caps=False, name="wire")
        return [strip([a, b], 2.2 * wire, (q, 0, 0), "steel", name="wire") for q in ways] if ways else strip([a, b], 2.2 * wire, (0, -1, 0), "steel", name="wire")

    def pipe(points, **kw):
        return tube(points, r, 8 if p.near else 4, STEEL, FRAME, **kw)
    # the back: one bent pipe, with a grip
    p.add(pipe(bend([(-x, y1, 0.105), (-x, y1, crest), (x, y1, crest), (x, y1, 0.105)], 0.085, n), name="back"))
    grip = [(r, 0), (0.0175, 0.004), (0.0190, 0.06), (0.0195, 0.16), (0.0190, 0.26), (0.0175, 0.316), (r, 0.32)] if p.near else [(0.0180, 0), (0.0180, 0.32)]
    p.add(shell(grip, 10, "wood_oak", axis="x", at=(-0.16, y1, crest), grain="along", far_segs=4, name="grip"))
    # the sides: up in front, then rising to the back
    for s in (-1, 1):
        p.add(pipe(bend([(s * x, y0, 0.105), (s * x, y0, low), (s * x, y1, high)], 0.075, n), name="side"))
        for k in range(5):
            y = y0 + (y1 - y0) * (k + 1) / 6
            p.add(rod((s * x, y, 0.118), (s * x, y, low + (high - low) * (y - y0) / (y1 - y0)), (1, -1)))
        for z in (0.25, 0.37, 0.49, 0.61, 0.74, 0.88):
            y = y0 if z < low else y0 + (y1 - y0) * (z - low) / (high - low)
            p.add(rod((s * (x - 0.0036), y, z), (s * (x - 0.0036), y1, z), (1, -1)))
    for y, top, rows in ((y1 - 0.002, crest, 7), (y0, low - 0.075, 3)):
        for k in range(9):
            u = -x + 2 * x * (k + 0.5) / 9
            p.add(rod((u, y - 0.0019, 0.118), (u, y - 0.0019, top)))
        for k in range(rows):
            v = 0.118 + (top - 0.118) * (k + 0.5) / rows
            p.add(rod((-x, y + 0.0019, v), (x, y + 0.0019, v)))
    p.add(pipe([(-x, y0, low - 0.075), (x, y0, low - 0.075)], caps=False, name="front"))
    # the floor: a pressed tray in a frame
    p.add(block((-x, x), (y0 - 0.010, y0 + 0.010), (0.100, 0.128), STEEL, FRAME, 0.003, ["front-top", "front-bottom"], hide="left right", name="base"),
          block((-x, x), (y1 - 0.010, y1 + 0.010), (0.100, 0.128), STEEL, FRAME, 0.003, ["back-top", "back-bottom"], hide="left right", name="base"))
    for s in (-1, 1):
        p.add(block((s * x - 0.010, s * x + 0.010), (y0 + 0.010, y1 - 0.010), (0.100, 0.128), STEEL, FRAME, hide="front back", name="base"))
    p.add(block((-x + 0.010, x - 0.010), (y0 + 0.010, y1 - 0.010), (floor - 0.026, floor - 0.012), "steel", hide="left right front back", name="tray"))
    if p.near:
        for k in range(5):                     # ribs that let the cartons dry
            p.add(block((-x + 0.012, x - 0.012), (y0 + 0.055 + 0.080 * k - 0.007, y0 + 0.055 + 0.080 * k + 0.007), (floor - 0.012, floor), "wood_pine", 0, 0.002, ["top"], grain="x", hide="bottom", name="slat"))
    else:
        p.add(block((-x + 0.012, x - 0.012), (y0 + 0.02, y1 - 0.02), (floor - 0.012, floor), "wood_pine", grain="x", hide="bottom", name="slat"))
    for sx, sy, turn in ((-1, -1, 12), (1, -1, -34), (-1, 1, 5), (1, 1, 20)):
        p.add(castor((sx * (x - 0.050), sy * (d / 2 - 0.075), 0.100), 0.040, turn, brake=(sx, sy) == (1, -1)))
    # a piece of the first carton, wired to the grid
    z, y = 0.335, y0 - 0.0062
    q = [(-0.150, -0.066), (0.158, -0.070), (0.150, 0.064), (0.020, 0.066), (-0.156, 0.061)] if p.near else [(-0.152, -0.068), (0.154, -0.068), (0.150, 0.064), (-0.156, 0.062)]
    sign = [prism([(u - 0.13, v + z) for u, v in q], (y - 0.004, y), "y", "card", grain="x", name="sign")]
    if p.near:
        sign += [letters("FLAT, PLEASE!", -0.13, z + 0.014, y - 0.004, 0.034, "enamel_ink", face="hand", fine=0.04),
                 letters("jumping on them helps", -0.125, z - 0.034, y - 0.004, 0.0165, "enamel_ink", face="hand", fine=0.05)]
        for u in (-0.255, -0.002):
            sign.append(tube([(u, y + 0.004, z + 0.075), (u, y - 0.0052, z + 0.066), (u + 0.001, y - 0.0052, z + 0.045), (u, y + 0.002, z + 0.040)], 0.0011, 4, "brass", name="twist"))
    p.add([s.turn("y", -1.6, (-0.13, 0, z)) for s in sign])
    p.socket("cards", (0, y1 - 0.0145, floor))
    p.colours({"frame": "steel"})
    p.closeup(at=(-0.10, -d / 2, 0.36), distance=1.0, yaw=-24, pitch=20)
    p.view("wheel", at=(0.42, -d / 2, 0.12), distance=0.62, yaw=30, pitch=12)
    p.view("grip", at=(0.0, d / 2, 1.2), distance=1.3, yaw=22, pitch=30)
