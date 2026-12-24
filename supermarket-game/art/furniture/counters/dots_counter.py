"""Dot's counter. Customers stand in front (-y), whoever serves stands behind it at x = 0.1 and looks to -y:
queue and belt are on the right hand (-x), the scanner in the middle, bag and till on the left (+x)."""
from furniture.common import *
from furniture.counters.belt import LINE, belt, dish, scanner
from furniture.counters.imprinter import imprinter
from furniture.counters.scale import scale
from furniture.counters.till import _cup, till
from furniture.counters.writing import GOLD, SHADE, on_boards, outline, patch, sliver, triangles
from furniture.shelving.family import FRAME, PAINT, makers_plate
from kit import *

TOP = 0.92
OAK = 2                                        # colour slot of everything one rests a hand on
EDGE = 0.045                                   # width of the oak round the terrazzo
UNDER = TOP - 0.065
BODY_X, FRONT, BACK = 1.21, -0.46, 0.44
CORNER = 0.32                                  # the rounded end, where the coats go past
BAG = ((0.345, 0.635), (0.07, 0.33), 0.68)       # the well for the paper bag: x, y, its floor
TILL = (0.990, -0.215, TOP + 0.0005), 180 + 20
WORN = (0.17, -0.47)                           # here hands give and take


@piece("dots_counter", group="furniture", spec="furniture/counters:dots_counter", tris=(16300, 3500), loops=0.12)
def dots_counter(p):
    _top(p)
    _front(p)
    _behind(p)
    belt(p, TOP)
    scanner(p, TOP)
    dish(Set(p, (0.335, -0.150, TOP + 0.0005), 184))
    till(Set(p, *TILL))
    imprinter(Set(p, (-0.115, -0.185, TOP + 0.0005), 183))
    scale(Set(p, (-0.49, -0.205, TOP + 0.0005), 180 - 27))
    _small_things(p)
    p.socket("customer", (0.2, -0.85, 1.5), 180)
    p.socket("cashier", (0.1, 0.85, 1.5), 0)
    p.socket("radio", (0.515, -0.325, TOP + 0.0005), 180 + 23)
    p.socket("rack", (-0.62, -0.435, TOP + 0.0005), 0)
    p.colours({"front": "mint", "top": "oak"})
    p.closeup(at=(0.05, -0.05, TOP), distance=1.5, yaw=172, pitch=42)
    p.view("behind", at=(0, 0, 0.55), distance=5.0, yaw=150, pitch=18, pose={"drawer": 0.27})


def _dip(x, y, z):
    """Forty-one years of money have worn a hollow into stone and oak."""
    if z < TOP - 0.045:
        return x, y, z
    d = ((x - WORN[0]) / 0.30) ** 2 + ((y - WORN[1]) / 0.16) ** 2
    return x, y, z - 0.0075 * math.exp(-1.6 * d) * min(1.0, (z - TOP + 0.045) / 0.045)


def _top(p):
    w, d = p.w / 2, p.deep / 2
    corners = [(-w, -d, 0.36, full(8)), (w, -d, 0.07, full(3)), (w, d, 0.04, 2), (-w, d, 0.12, 4)]
    prof, ranks = nose(EDGE, UNDER, TOP, 0.022, 3)
    rim = ring(corners, prof, "wood_oak", OAK, ranks=ranks, name="top_edge")
    if p.near:
        cuts(rim, "x", [WORN[0] + q for q in (-0.36, -0.24, -0.14, -0.05, 0.05, 0.14, 0.24, 0.36)])
        rim = rim.warp(_dip)
    p.add(rim)
    # terrazzo in fields, brass between them
    i, z = EDGE, TOP + 0.0006
    grain = 7

    def field(outline, name="terrazzo", sheet=None):
        q = Part(name)
        q.sheet, q.tone = True, grain
        P, R, S = _corners(outline, 3)
        pts = _ring(P, R, S, [0.0] * len(P))
        q.face([(x, y, z) for x, y in pts], pts, "terrazzo_fine", rank=1, sg=0, patch=0, tag="top")
        return q
    line = LINE - 0.198                        # where the stone in front ends and belt and scanner begin
    far = LINE + 0.198
    a, b = -0.30, 0.64
    p.add(field([(-w + i, -d + i, 0.36 - i, full(8)), (a, -d + i), (a, line), (-w + i, line)]))
    p.add(field([(b, -d + i), (w - i, -d + i, 0.025, 2), (w - i, line), (b, line)]))
    if p.near:
        xs = [a + (b - a) * k / 10 for k in range(11)]
        ys = [-d + i, -0.40, -0.33, -0.24, -0.14, line]
        grid_ = surface([[(x, y, z) for x in xs] for y in ys], "terrazzo_fine", uv=[[(x, y) for x in xs] for y in ys], name="terrazzo_worn").warp(_dip)
        grid_.tone = grain
        p.add(grid_)
    else:
        p.add(field([(a, -d + i), (b, -d + i), (b, line), (a, line)]))
    p.add(field([(-w + i, far), (w - i, far), (w - i, d - i), (-w + i, d - i, 0.08, 3)]))
    (x0, x1), (y0, y1), _ = BAG
    r = 0.024
    p.add(field([(0.290, line), (x0 - 0.01, line), (x0 - 0.01, far), (0.290, far)]),
          field([(x0 - 0.01, line), (x1 + 0.01, line), (x1 + 0.01, y0 - 0.01), (x0 - 0.01, y0 - 0.01)]),
          field([(x1 + 0.01, line), (w - i, line), (w - i, far), (x1 + 0.01, far)]))
    if p.near:
        zb, t = TOP + 0.0014, 0.0045
        for u, v in (((a, line), (a, -d + i + 0.001)), ((b, line), (b, -d + i + 0.001)), ((-w + i, far), (-0.174, far)), ((0.292, far), (x0 - r, far)), ((x1 + r, far), (w - i, far)),
                     ((0.292, line), (w - i, line)), ((-w + i, line), (-0.174, line))):
            p.add(strip([(*u, zb), (*v, zb)], t, (0, 0, 1), "brass", name="divider"))
        inner = [(-w, -d, 0.36, 8), (w, -d, 0.07, 3), (w, d, 0.04, 2), (-w, d, 0.12, 4)]
        seam = ring(inner, [(i - t / 2, zb), (i + t / 2, zb)], "brass", name="divider")
        cuts(seam, "x", [WORN[0] + q for q in (-0.36, -0.24, -0.14, -0.05, 0.05, 0.14, 0.24, 0.36)])
        p.add(seam.warp(_dip))
        # a coin of 1935 the terrazzo man let into the stone near the round end
        p.add(shell([(0.0175, 0), (0.0165, 0.0010), (0.0130, 0.0010), (0.0125, 0.0006), (0, 0.0006)], 16, "brass", at=(-0.93, -0.27, TOP + 0.0005), ranks=[0, 1, 0, 1], name="coin_in_stone"))
        p.add(letters("1935", -0.93, 0, 0, 0.0085, "steel_dark", face="grotesk", fine=0.05).turn("x", -90).at(0, -0.27, TOP + 0.0012))
    # the opening for the bag
    prof = [(-r, TOP - 0.004), (-r, TOP + 0.003), (-r + 0.007, TOP + 0.010), (-0.007, TOP + 0.010), (0.0, TOP + 0.003), (0.0, UNDER)] if p.near else \
        [(-r, TOP), (-r, TOP + 0.010), (0.0, TOP + 0.010), (0.0, UNDER)]
    p.add(ring(rect((x0, x1), (y0, y1), 0.03, 3), prof, "wood_oak", OAK, ranks=[1, 0, 1, 0, 1] if p.near else None, name="well_rim"))


def _front(p):
    z = (0.10, UNDER)
    bend_x, bend_y = -BODY_X + CORNER, FRONT + CORNER
    p.add([q.at(bend_x, FRONT, 0) for q in panelling(BODY_X - bend_x, z, 4, 5)])
    side = BACK - FRONT
    p.add([q.turn("z", 90).at(BODY_X, FRONT, 0) for q in panelling(side, z, 2, 5)])
    p.add([q.turn("z", -90).at(-BODY_X, BACK, 0) for q in panelling(BACK - bend_y, z, 1, 6)])
    # the round end, reeded, so that nobody tears a pocket on it
    reeds, r = 10, CORNER
    for k in range(reeds):
        cols = 5 if p.near else 2
        rows = [z[0], 0.30, 0.60, z[1]] if p.near else z
        line = []
        for c in range(cols):
            t = c / (cols - 1)
            a = math.radians(180 + 90 * (k + 0.03 + 0.94 * t) / reeds)
            rr = r - 0.007 + 0.009 * math.sin(math.pi * t) if p.near else r - 0.002
            line.append((bend_x + rr * math.cos(a), bend_y + rr * math.sin(a)))
        p.add(surface([[(x, y, h) for x, y in line] for h in rows], PAINT, FRAME, name="reed"))
        if not p.near and k:                   # from afar a line between two reeds
            a, b = math.radians(180 + 90 * (k - 0.09) / reeds), math.radians(180 + 90 * (k + 0.09) / reeds)
            q = [(bend_x + (r - 0.0005) * math.cos(t), bend_y + (r - 0.0005) * math.sin(t)) for t in (a, b)]
            p.add(decal([(*q[0], z[0]), (*q[1], z[0]), (*q[1], z[1]), (*q[0], z[1])], (math.cos(a), math.sin(a), 0), PAINT, FRAME, dim=0.42, name="line"))
    _knocks(p, (bend_x, bend_y), r, reeds)
    _name_of_the_shop(p, bend_x)
    # a dark foot set back for the toes, and a brass band against brooms and boots: far enough out for its chords to clear the reeds
    foot_ = [(-BODY_X + 0.055, FRONT + 0.055, CORNER - 0.055, 5), (BODY_X - 0.055, FRONT + 0.055), (BODY_X - 0.055, BACK - 0.055), (-BODY_X + 0.055, BACK - 0.055)]
    p.add(ring(foot_, [(0, 0), (0, 0.104)], "enamel_ink", name="plinth"))
    band = [(-BODY_X, FRONT, CORNER, full(10)), (BODY_X, FRONT), (BODY_X, BACK), (-BODY_X, BACK)]
    p.add(ring(band, [(0.03, 0.098), (-0.0045, 0.098), (-0.0045, 0.143), (0.0005, 0.146)] if p.near else [(-0.003, 0.098), (-0.003, 0.145)], "brass",
               ranks=[1, 1, 0] if p.near else None, name="kick_band"))
    p.add(nameplate("PLEASE PAY HERE", (0.17, FRONT, UNDER - 0.0385), 0.37, 0.058, "enamel_bottle", "enamel_paper", text_height=0.0235, thick=0.0028, fine=0.03))
    if p.near:
        p.add([q.turn("z", 90).at(BODY_X, 0.20, UNDER - 0.037) for q in makers_plate((0, 0, 0), line="Ternsea   No. 1") if q])
        # two hooks under the edge for the bags of customers
        for x in (-0.36, 0.71):
            p.add(plate(rect((x - 0.013, x + 0.013), (UNDER - 0.062, UNDER - 0.018), 0.006, 2), 0.002, "y", FRONT - 0.002, "brass", hide=("back",), name="hook_plate"),
                  hook((x, FRONT - 0.002, UNDER - 0.042), 0.022, 0.0036))


def _knocks(p, c, r, reeds):
    """Forty years of baskets and prams that all came round this corner at the same height, most of them from the queue:
    three uneven places that run across the reeds, bare wood in the paint, and splinters round them."""
    def low_high(t, spots):
        """What is worn at t (counted in reeds round the corner): heights from, to."""
        for a, b, z0, z1, seed in spots:
            if a < t < b:
                u = (t - a) / (b - a)
                edge = math.sin(math.pi * u) ** 0.45
                m = z0 + (z1 - z0) * (0.5 + 0.16 * math.sin(seed + 4.0 * u))
                lo = m - (m - z0) * edge * (0.74 + 0.26 * math.sin(9.0 * u + seed * 2.0))
                hi = m + (z1 - m) * edge * (0.72 + 0.28 * math.sin(12.0 * u + seed))
                return lo, hi
        return None
    spots = ((5.05, 9.30, 0.575, 0.735, 1.0), (2.35, 4.75, 0.615, 0.690, 2.6), (6.30, 8.10, 0.752, 0.790, 4.2))
    cols = (0.10, 0.24, 0.38, 0.52, 0.66, 0.80, 0.90) if p.near else (0.10, 0.50, 0.90)

    def at(t, z, lift=0.0009):
        u = t - math.floor(t)
        a = math.radians(180 + 90 * t / reeds)
        rr = r - 0.007 + 0.009 * math.sin(math.pi * max(0.0, min(1.0, (u - 0.03) / 0.94))) + lift if p.near else r - 0.002 + lift
        return c[0] + rr * math.cos(a), c[1] + rr * math.sin(a), z
    for spot in spots:
        for k in range(reeds):
            low, high = [], []
            for u in cols:
                q = low_high(k + u, (spot,))
                if q:
                    crest = 0.86 + 0.14 * math.sin(math.pi * u)            # the hollows between the reeds keep their paint longer
                    m, h = (q[0] + q[1]) / 2, (q[1] - q[0]) / 2 * crest
                    i = k * 7 + round(u * 7)
                    jag = 0.0065 * math.sin(i * 2.4 + spot[4]) if p.near else 0.0
                    low.append((k + u, m - h - jag))
                    high.append((k + u, m + h + 0.0055 * math.sin(i * 3.7 + spot[4]) * (jag != 0)))
            if len(low) > 1:
                flat = [[(math.pi / 2 * r * t / reeds, z) for t, z in line] for line in (low, high)]
                p.add(surface([[at(*q) for q in line] for line in (low, high)], "wood_oak", uv=flat, name="knock"))
    if p.near:                                 # splinters: one strip of paint gone here and there
        for t, z, long, wide in ((4.86, 0.602, 0.034, 0.16), (5.42, 0.752, 0.022, 0.20), (6.60, 0.556, 0.030, 0.14), (7.35, 0.548, 0.046, 0.18), (8.55, 0.744, 0.030, 0.15), (9.48, 0.640, 0.052, 0.20),
                                 (9.30, 0.708, 0.018, 0.14), (3.45, 0.702, 0.020, 0.16), (1.62, 0.655, 0.040, 0.16), (2.58, 0.596, 0.026, 0.18), (5.55, 0.548, 0.016, 0.12), (7.60, 0.806, 0.018, 0.14)):
            p.add(surface([[at(t - wide * 0.12, z - long / 2), at(t + wide * 0.12, z - long / 2)], [at(t - wide / 2, z + long * 0.08), at(t + wide / 2, z - long * 0.04)],
                           [at(t + wide * 0.02, z + long / 2), at(t + wide * 0.14, z + long / 2)]], "wood_oak", name="splinter"))


def _name_of_the_shop(p, x0):
    """D. QUILL . PROVISIONS, painted across stiles and boards in 1935 by somebody who knew how. Whoever waits leans on it."""
    panels, boards, stile = 4, 5, 0.070
    step = (BODY_X - x0 - stile) / panels
    zones = []
    for k in range(panels + 1):
        a = x0 + step * k
        zones.append((a + 0.0055, a + stile - 0.0055, FRONT))
        if k < panels:
            if not p.near:
                zones.append((a + stile, a + step, FRONT + 0.013))
                continue
            w = (step - stile) / boards
            for j in range(boards):
                zones.append((a + stile + w * j + (0.0005 if j == 0 else 0.0048), a + stile + w * (j + 1) - (0.0005 if j == boards - 1 else 0.0048), FRONT + 0.013))
    zones.sort()
    z, left, wide = 0.612, -0.795, 1.910
    words = (("D", 1.30, 0.034), (".", 1.30, 0.44), ("Q", 1.30, 0.085), ("UILL", 1.0, 0.48), ("*", 1.0, 0.48), ("P", 1.30, 0.068), ("ROVISIONS", 1.0, 0.0))      # text, size, air behind it
    fine = 0.030 if p.near else 0.07
    bead = 0.29
    cap = wide / sum((2 * bead if text == "*" else outline(text, big, fine=0.2)[1]) + gap for text, big, gap in words)
    gold, shade, x = [], [], 0.0
    for text, big, gap in words:
        if text == "*":
            d = bead * cap / 2
            for ink, e, off in ((gold, d, 0.0), (shade, d + 0.0045, 0.0048)):
                m = x + d + off, z - off
                ink.append([(m[0] - e, m[1]), (m[0], m[1] - e * 1.25), (m[0] + e, m[1]), (m[0], m[1] + e * 1.25)])
            x += (2 * bead + gap) * cap
            continue
        groups, w = outline(text, cap * big, fine=fine)
        gold += triangles(groups, (x, z))
        fat, _ = outline(text, cap * big, fine=fine * 1.3, grow=0.0028)
        shade += triangles(fat, (x + 0.0048, z - 0.0048))
        x += w + gap * cap
    # a stroke under it, thick in the middle of each half, with a bead between
    for sx in (-1, 1):
        gold += sliver(x / 2 + sx * (x * 0.235), z - 0.123, x * 0.42, 0.0100, 0, 0.004)
        shade += sliver(x / 2 + sx * (x * 0.235) + 0.004, z - 0.1270, x * 0.43, 0.0125, 0, 0.004)
    gold += [[(x / 2 - 0.013, z - 0.121), (x / 2, z - 0.133), (x / 2 + 0.013, z - 0.121), (x / 2, z - 0.109)]]
    move = lambda shapes: [[(a + left, b) for a, b in q] for q in shapes]
    k = 1.0 if p.near else 2.2                 # from afar the layers need more air between them
    p.add(on_boards(move(shade), zones, 0.0006 * k, SHADE), on_boards(move(gold), zones, 0.0011 * k, GOLD))
    # rubbed away: by elbows and hips in front of the till, by baskets where the queue stands
    gone = patch(0.318, 0.640, 0.040, 0.012, 1) + patch(0.150, 0.585, 0.026, 0.009, 2) + patch(-0.372, 0.592, 0.034, 0.010, 3) + patch(-0.705, 0.572, 0.028, 0.011, 5) + patch(0.870, 0.560, 0.030, 0.008, 7)
    if p.near:
        gone += patch(0.345, 0.622, 0.018, 0.006, 4) + patch(-0.590, 0.640, 0.020, 0.006, 6) + patch(0.560, 0.650, 0.019, 0.007, 8)
        for a, b, long, wide_, turn in ((0.205, 0.622, 0.085, 0.0040, 4), (0.310, 0.600, 0.060, 0.0030, -7), (0.090, 0.640, 0.050, 0.0034, 10), (-0.370, 0.588, 0.085, 0.0040, -3), (-0.500, 0.628, 0.060, 0.0030, 6),
                                        (-0.740, 0.620, 0.060, 0.0036, -12), (-0.330, 0.566, 0.044, 0.0028, 3), (0.640, 0.628, 0.055, 0.0030, 8), (0.800, 0.602, 0.040, 0.0032, -5), (1.010, 0.640, 0.045, 0.0030, 14)):
            gone += sliver(a, b, long, wide_, turn)
    p.add(on_boards(gone, zones, 0.0016 * k, PAINT, FRAME, name="rubbed"))
    if p.near:
        _shoes(p)


def _shoes(p):
    """Toes that found the plinth while their owners waited: dull streaks on the black, dark ones on the lower rail."""
    y = FRONT + 0.055
    for x, z, long, turn in ((0.12, 0.052, 0.085, 7), (0.21, 0.071, 0.060, -5), (0.30, 0.044, 0.095, 3), (0.055, 0.080, 0.045, 12), (-0.42, 0.060, 0.080, -8), (-0.33, 0.047, 0.055, 6),
                             (-0.62, 0.072, 0.070, 2), (0.68, 0.055, 0.060, 9), (0.42, 0.078, 0.040, -14)):
        p.add(on_boards(sliver(x, z, long, 0.0085, turn, 0.003), ((-0.88, 1.15, y),), 0.0007, SHADE, name="scuff"))
    for x, z, long, turn in ((0.16, 0.163, 0.060, 5), (0.26, 0.170, 0.036, -9), (-0.46, 0.158, 0.048, 8), (-0.37, 0.167, 0.030, -4), (0.60, 0.161, 0.034, 11)):
        p.add(on_boards(sliver(x, z, long, 0.0042, turn, 0.002), ((-0.88, 1.20, FRONT),), 0.0007, SHADE, name="scuff"))


def _behind(p):
    """What only the shopkeeper sees: door to the motor, a shelf for the knees and for odds and ends, the bag, two drawers."""
    y = BACK
    z0, z1 = 0.145, UNDER

    def face(parts, x):
        """Parts made for the front, from x = 0 to the right, seen from behind: x is their right end as seen from the front."""
        return [q.turn("z", 180).at(x, y, 0) for q in parts]
    parts = ((-BODY_X, -1.18), (-0.39, -0.36), (0.315, 0.345), (0.635, 0.665), (1.18, BODY_X))
    for a, b in parts:
        inner = -0.33 if a > -1 and b < 1 else y - 0.02
        p.add(block((a, b), (inner, y), (z0, z1), PAINT, FRAME, 0.004, ["back-left", "back-right"], hide="top bottom front", name="upright"))
    p.add(block((-1.18, 1.18), (y - 0.018, y - 0.002), (z1 - 0.045, z1), PAINT, FRAME, hide="left right top", grain="x", name="rail_back"))
    p.add(decal([(-0.36, -0.33, 0.147), (1.18, -0.33, 0.147), (1.18, y, 0.147), (-0.36, y, 0.147)], "top", "wood_pine", name="floor"))
    p.add(decal([(-0.36, -0.33, 0.147), (0.70, -0.33, 0.147), (0.70, -0.33, z1), (-0.36, -0.33, z1)], "back", PAINT, 1, name="inside"))
    # door to the motor of the belt, with slots to breathe
    door = panelling(0.79, (z0, z1 - 0.045), 1, 7)
    p.add(face(door, -0.39))
    if p.near:
        p.add(knob((-0.435, y, 0.55), 0.016, "brass", "back"))
        for k in range(5):
            z = 0.60 + 0.026 * k
            p.add(decal([(-0.92, y - 0.0124, z), (-0.65, y - 0.0124, z), (-0.65, y - 0.0124, z + 0.010), (-0.92, y - 0.0124, z + 0.010)], "back", "enamel_ink", dim=0.25, name="slot"))
    # shelf for the knees
    p.add(board(0.675, (-(y - 0.10), 0.33), 0.024, "wood_pine", at=(0.0, 0, 0.50), bevel=0.006, hide=("left", "right", "back"), name="knee_shelf").turn("z", 180).at(-0.0225, 0, 0))
    if p.near:
        _odds(p, 0.524)
    # the place of the bag
    (x0, x1), (ya, yb), zb = BAG
    p.add(block((x0, x1), (ya, y - 0.004), (zb - 0.022, zb), "wood_oak", OAK, 0.005, ["back-top"], hide="left right", grain="x", name="bag_floor"))
    p.add(block((x0, x1), (ya - 0.014, ya), (zb, UNDER + 0.002), PAINT, FRAME, hide="left right bottom top front", name="bag_wall"))
    p.add(face(panelling(x1 - x0, (z0, zb - 0.022), 1, 3), x1))
    if p.near:
        for x, way in ((x0, "right"), (x1, "left")):
            p.add(hook((x, 0.20, UNDER - 0.012), 0.026, 0.0035, way=way))
    p.socket("bag", ((x0 + x1) / 2, (ya + yb) / 2, zb), 180)
    # two drawers and a cupboard; the upper drawer has never run straight since it fell on the stairs in 1952
    for k, (a, b, turn, out) in enumerate(((0.655, 0.800, 1.1, 0.010), (0.495, 0.645, 0.0, 0.0))):
        w = (0.669, 1.176)
        q = block((w[0], w[1]), (y - 0.020 + out, y + 0.002 + out), (a, b), PAINT, FRAME, 0.005, "back", hide="front", grain="x", name="drawer_askew" if k == 0 else "drawer_below")
        cup = [c.turn("z", 180).at(0.923, y + 0.002 + out, (a + b) / 2) for c in _cup(0, 0, 0)] if p.near else []
        p.add([c.turn("y", turn, (0.923, y, (a + b) / 2)) for c in [q, *cup]])
    p.add(face(panelling(0.515, (z0, 0.4945), 1, 5), 1.18))
    if p.near:
        p.add(knob((0.71, y, 0.42), 0.016, "brass", "back"))


def _odds(p, z):
    """Under the counter: rolls for the till, a tin of string, folded bags."""
    for x, y in ((-0.27, 0.24), (-0.205, 0.215), (-0.24, 0.165)):
        p.add(shell([(0.0275, 0), (0.0275, 0.057, "s"), (0.008, 0.057, "s"), (0.008, 0.02)], 9, "paper", at=(x, y, z), ranks=[1, 1, 1], name="till_roll"))
    p.add(shell([(0.052, 0), (0.052, 0.082), (0.050, 0.086), (0.044, 0.086), (0.042, 0.074), (0, 0.074)], 16, "enamel_sky", at=(-0.02, 0.21, z), ranks=[1, 0, 0, 1, 1], name="string_tin"),
          ball(0.036, (-0.02, 0.21, z + 0.078), 10, 5, "wool", name="string"))
    p.add(block((0.11, 0.30), (0.06, 0.30), (z, z + 0.050), "card", bevel=0.003, edges="top", hide="bottom", grain="y", name="flat_bags").turn("z", 4, (0.2, 0.2, 0)))
    for k in range(3):
        p.add(decal([(0.112, 0.3008, z + 0.010 + 0.014 * k), (0.298, 0.3008, z + 0.010 + 0.014 * k), (0.298, 0.3008, z + 0.0125 + 0.014 * k), (0.112, 0.3008, z + 0.0125 + 0.014 * k)], "back",
                    "card", dim=0.45, name="fold").turn("z", 4, (0.2, 0.2, 0)))


def _small_things(p):
    z = TOP + 0.0005
    # the bell: a brass dome and a button
    bx, by = -0.205, -0.385
    p.add(shell([(0.034, 0), (0.035, 0.006), (0.030, 0.011)], 14, "enamel_ink", at=(bx, by, z), ranks=[0, 1], name="bell_foot"),
          shell([(0.0310, 0.012), (0.0318, 0.015), (0.0285, 0.028), (0.0190, 0.0385), (0.006, 0.042), (0.006, 0.047)], 16, "brass", far_segs=6, at=(bx, by, z), ranks=[0, 1, 1, 1, 1], name="bell_dome"))
    m = p.moving("bell", (bx, by, z + 0.055), (0, 0, -1), (0, 0.005), kind="slide")
    m.add(shell([(0.0035, 0.043), (0.0035, 0.052), (0.0080, 0.053), (0.0080, 0.056), (0, 0.059)], 10, "brass", at=(bx, by, z), ranks=[1, 1, 1, 0], name="bell_button"))
    p.socket("bell", (bx, by, z + 0.059))
    # a jar with pencils, and room for the pen that writes: `counter_pen` of the till, its point down and a little to the front
    jx, jy = 0.045, -0.375
    p.socket("pen", (jx, jy + 0.014, z + 0.098), 0, -77)
    p.add(shell([(0.026, 0), (0.030, 0.004), (0.030, 0.066), (0.0315, 0.070), (0.0285, 0.070), (0.027, 0.012), (0, 0.012)], 14, "ceramic", at=(jx, jy, z), ranks=[0, 1, 0, 0, 1, 1], name="jar"))
    if p.near:
        p.add(shell([(0.0303, 0.026), (0.0303, 0.040)], 14, "enamel_teal", at=(jx, jy, z), name="jar_band"))
        for dx, dy, lean_, way, long, mat in ((0.008, 0.004, 13, 20, 0.128, "enamel_mustard"), (-0.010, 0.006, 15, 160, 0.118, "enamel_tomato"), (0.002, -0.010, 12, 265, 0.135, "enamel_bottle")):
            q = [tube([(0, 0, 0.0), (0, 0, long - 0.014)], 0.0038, 6, mat, name="pencil"), shell([(0.0038, long - 0.014), (0.0013, long - 0.003)], 6, "wood_pine", ranks=[1], name="pencil_wood"),
                 shell([(0.0013, long - 0.003), (0, long)], 6, "enamel_ink", ranks=[1], name="pencil_lead")]
            p.add([c.turn("y", lean_).turn("z", way).at(jx + dx, jy + dy, z + 0.013) for c in q])
    _photo(p)


def _photo(p):
    """The shop on its first day, 1935: Dot, twenty-two, in the door."""
    s = Set(p, *TILL)
    x, y, z = 0.070, 0.085, 0.3352
    w, h = 0.128, 0.0935

    def lean(q):
        return q.turn("x", -11).at(x, y, z + 0.0005)
    s.add(lean(block((-w / 2, w / 2), (0.0, 0.010), (0, h), "wood_walnut", bevel=0.003, edges="front", name="photo_frame")))
    a, b, c, d = -w / 2 + 0.010, w / 2 - 0.010, 0.010, h - 0.010

    def ink(pts, mat, lift=1, dim=1.0):
        s.add(lean(decal([(u, -0.0006 * lift, v) for u, v in pts], "front", mat, dim=dim, name="photo")))
    ink([(a, c), (b, c), (b, d), (a, d)], "paper")
    if p.near:
        bx = lambda u0, u1, v0, v1: [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
        ink(bx(a + 0.004, b - 0.004, c + 0.004, c + 0.014), "wood_oak", 2)                                            # the street
        ink([(a + 0.012, c + 0.012), (b - 0.022, c + 0.012), (b - 0.022, d - 0.022), (0.5 * (a + b) - 0.005, d - 0.006), (a + 0.012, d - 0.022)], "leather", 2)      # the house and its gable
        ink(bx(a + 0.019, a + 0.056, c + 0.022, c + 0.043), "paper", 3)                                              # window
        ink(bx(a + 0.0365, a + 0.0378, c + 0.022, c + 0.043), "leather", 4)
        ink(bx(a + 0.062, a + 0.079, c + 0.012, c + 0.045), "enamel_ink", 3)                                         # door
        for k in range(6):                                                                                             # awning
            u = a + 0.0165 + 0.0072 * k
            ink([(u, c + 0.041), (u + 0.0072, c + 0.041), (u + 0.0068, c + 0.050), (u + 0.0012, c + 0.050)], "paper" if k % 2 else "wood_walnut", 5)
        ink(bx(a + 0.0675, a + 0.0745, c + 0.012, c + 0.028), "paper", 5)                                              # Dot in her apron
        ink([(a + 0.0685, c + 0.029), (a + 0.0735, c + 0.029), (a + 0.0745, c + 0.0325), (a + 0.071, c + 0.0355), (a + 0.0675, c + 0.0325)], "wood_oak", 5)
        s.add(lean(letters("1935", b - 0.0115, d - 0.0125, -0.0006, 0.0062, "leather", face="hand", fine=0.06)))
