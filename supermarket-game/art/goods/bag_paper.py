"""Dot's paper bag. It stands in the well of the counter while it is filled, and goes home on somebody's arm.

Three stages, all on the same foot and with the same handles and sockets: `shopping_bag` is open and still drawn in at the
sides, `shopping_bag_half` has gained a belly, `shopping_bag_full` is stretched and creased. What is
in them are real goods: src/render/people/contents.ts knows where they lie.
"""
import math

from kit import *
from kit.shapes import bend

from goods.sheets import crumpled, mix, moved, onto, print_shape, reverse, uneven

W, D = 0.255, 0.165                        # of the foot
H = 0.272                                  # of the paper
TOP = 0.360                                # of the handles
CORD = 0.0030
KRAFT, PRINT = "kraft", 1
GRIP = 0.052                               # half the width of a handle
BANDS = (0.018, 0.030, 0.035, 0.040)       # heights of the printed stripes: a broad one and a narrow one


def _bag(p, full):
    """full: 0 empty, 1 as much as it can take."""
    near_ = p.near
    zs = [0, *BANDS, 0.074, 0.112, 0.150, 0.190, 0.232, H] if near_ else [0, BANDS[0], BANDS[3], 0.150, H]
    us = [0, 0.14, 0.32, 0.5, 0.68, 0.86, 1] if near_ else [0, 0.5, 1]
    ss = [0, 0.25, 0.5, 0.75, 1] if near_ else [0, 0.5, 1]
    drawn = mix(0.034, -0.006, min(1, full * 1.15))                     # how far the crease of the sides goes in
    mouth = mix(0.86, 1.06, full)                                       # the opening against the foot

    def half(z):
        v = z / H
        belly = math.sin(math.pi * min(1, v * 1.02)) ** 0.8 if v > 0 else 0
        w = W / 2 - 0.0025 * v - 0.003 * full * v + 0.0035 * belly * full
        d = D / 2 * mix(1, mouth, v ** 1.3) + 0.0075 * belly * full
        return w, d

    def rough(a, z, seed):
        """Dents: none on the foot and along the edges, more where goods press."""
        v = z / H
        if v < 0.08 or not near_:
            return 0.0
        much = mix(0.0016, 0.0034, full) * min(1, v * 3) * math.sin(math.pi * min(1, max(0, a))) ** 0.6
        return much * uneven(a * 0.25, z, seed, 0.052)

    def front(s):
        rows = []
        for z in zs:
            w, d = half(z)
            line = []
            for u in us:
                out = d + 0.0075 * full * math.sin(math.pi * u) * math.sin(math.pi * min(1, z / H)) + rough(u, z, 1 if s < 0 else 4)
                x = w * (2 * u - 1)
                line.append((x, -out, z) if s < 0 else (-x, out, z))
            rows.append(line)
        return rows

    def side(s):
        rows = []
        for z in zs:
            w, d = half(z)
            v = z / H
            crease = drawn * (min(1, v * 2.2) ** 0.8 if near_ else v)
            line = []
            for u in ss:
                x = w - crease * (1 - abs(2 * u - 1)) + rough(u, z, 7 if s > 0 else 9)
                y = d * (2 * u - 1)
                line.append((x, y, z) if s > 0 else (-x, -y, z))
            rows.append(line)
        return rows

    colours = [PRINT if a in (BANDS[0], BANDS[2]) and near_ or a == BANDS[0] else 0 for a in zs[:-1]]
    walls = {"front": front(-1), "right": side(1), "back": front(1), "left": side(-1)}
    thick = 0.0018 if near_ else 0.0042                                 # from afar the facets are large and cut the corners
    for name, grid in walls.items():
        p.add(crumpled(grid, KRAFT, slots=colours, hard=0.5 if name in ("front", "back") else 0.7, name=name, tag=name))
        inner = reverse(moved(grid, -thick))
        p.add(crumpled(inner, KRAFT, hard=0.4, name=f"in_{name}", tag="inside"))
        if near_:                                                       # the edge is folded over: twice as thick
            a, b = grid[-1], moved(grid, -thick)[-1]
            p.add(surface([a, b], KRAFT, normals=[[(0, 0, 1)] * len(a)] * 2, name="edge", tag="edge"))
    foot = [(-W / 2, -D / 2), (W / 2, -D / 2), (W / 2, D / 2), (-W / 2, D / 2)]
    p.add(decal([(x, y, 0.0) for x, y in foot], "bottom", KRAFT, name="foot"))
    p.add(decal([(x, y, 0.0012) for x, y in foot], "top", KRAFT, name="floor", dim=0.9))

    _printed(p, walls["front"], walls["back"])
    _handles(p, half(H)[1])
    p.socket("hang", (0, 0, TOP - CORD * 2.2))
    p.socket("inside", (0, 0, 0.0015))
    p.colours({"print": "tomato"})


def _printed(p, front, back):
    def lay(*parts):
        p.add([onto(q, front, 0.0007 if p.near else 0.0024) for q in parts])
    # half a sun, and rays between two circles; from afar they are one
    cz, r0, r1, n = 0.150, 0.030, 0.062, 9
    r = r0 if p.near else 0.052
    for quarter in (0, 1):                                              # in two halves: the wall has a fold down its middle
        arc = [math.pi / 2 * (quarter + k / (5 if p.near else 2)) for k in range(6 if p.near else 3)]
        lay(print_shape([(0, cz), *((r * math.cos(a), cz + r * math.sin(a)) for a in arc)], PRINT, KRAFT, name="sun"))
    if p.near:
        for k in range(n):
            a = math.pi * (k + 0.5) / n
            wide0, wide1 = 0.075, 0.095
            lay(print_shape([((r0 + 0.007) * math.cos(a - wide0), cz + (r0 + 0.007) * math.sin(a - wide0)),
                             (r1 * math.cos(a - wide1), cz + r1 * math.sin(a - wide1)),
                             (r1 * math.cos(a + wide1), cz + r1 * math.sin(a + wide1)),
                             ((r0 + 0.007) * math.cos(a + wide0), cz + (r0 + 0.007) * math.sin(a + wide0))], PRINT, KRAFT, name="ray"))
    lay(letters("Thank you", 0, 0.111, 0, 0.0245, KRAFT, PRINT, width=0.178, fine=0.02))
    if p.near:
        lay(letters("and mind the step", 0, 0.077, 0, 0.0092, KRAFT, PRINT, width=0.118, fine=0.05))
        q = letters("good for a second trip", 0, 0.110, 0, 0.0105, KRAFT, PRINT, width=0.178, fine=0.05)
        turned = [[(-x, -y, z) for x, y, z in row] for row in back]
        p.add(onto(q, turned, 0.0007).turn("z", 180))


def _handles(p, d):
    """Two cords. Value 0 is up, both in one hand; they fall outwards over the edge."""
    for name, s, limits in (("front", -1, (0, 165)), ("back", 1, (-165, 0))):
        y = s * (d - 0.0050)
        m = p.moving(name, (0, y, H - 0.004), (1, 0, 0), limits)
        far = TOP - CORD
        meet = s * CORD * 1.05
        path = [(-GRIP, y, H - 0.022), (-GRIP, y, H - 0.002), (-GRIP * 0.92, meet, far), (GRIP * 0.92, meet, far), (GRIP, y, H - 0.002), (GRIP, y, H - 0.022)]
        line = bend(path, [0.012, 0.024, 0.024, 0.012], 3) if p.near else [path[1], path[2], path[3], path[4]]
        m.add(tube(line, CORD, 6, "cotton", far_sides=3, name="cord", caps=False))


SIZE = dict(tris=(2200, 340), stands="floor", loops=0)


@piece("shopping_bag", group="carried", size=(W, TOP, D), **SIZE)
def shopping_bag(p):
    """Open, with little in it: the sides are still drawn in along their crease."""
    _bag(p, 0.0)
    p.closeup(at=(0.05, -0.09, 0.17), distance=0.5, yaw=24, pitch=22)
    p.view("handles down", at=(0, 0, 0.15), distance=0.95, yaw=-30, pitch=35, pose={"front": 150, "back": -150})
    p.view("inside", at=(0, 0, 0.10), distance=0.8, yaw=15, pitch=65)


@piece("shopping_bag_half", group="carried", size=(W + 0.001, TOP, D + 0.019), **SIZE)
def shopping_bag_half(p):
    _bag(p, 0.55)
    p.closeup(at=(0.05, -0.09, 0.17), distance=0.5, yaw=24, pitch=22)


@piece("shopping_bag_full", group="carried", size=(W + 0.016, TOP, D + 0.039), **SIZE)
def shopping_bag_full(p):
    _bag(p, 1.0)
    p.closeup(at=(0.05, -0.09, 0.17), distance=0.5, yaw=24, pitch=22)
    p.view("back", at=(0, 0, 0.15), distance=0.95, yaw=200, pitch=20)
