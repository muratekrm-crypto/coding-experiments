"""The back room: what was put away and never thrown away. And beside the door to the stairs, the shoes in which she stood behind the counter."""
from building.keepsakes.print import *
from furniture.common import *
from kit import *
from kit.mesh import cross, sub


def loft(rows, mat, slot=0, name="loft"):
    """Closed rings of points one above the other, seen from outside, smooth all the way round."""
    n = len(rows[0])
    normals = []
    for r in range(len(rows)):
        up, down = rows[min(len(rows) - 1, r + 1)], rows[max(0, r - 1)]
        normals.append([unit(cross(sub(rows[r][(c + 1) % n], rows[r][c - 1]), sub(up[c], down[c]))) for c in range(n)])
    return surface(rows, mat, slot, normals=normals, wrap=True, name=name)


@piece("keep_sign", group="building", size=(1.820, 0.455, 0.181), tris=(1200, 340), stands="wall", loops=0.03)
def keep_sign(p):
    """The first sign of the shop, taken down when its last word was no longer true. The one above it was painted by a steadier hand."""
    f = p.near
    w, h, t = 0.905, 0.452, 0.030
    q = []
    # three boards, a moulding round them
    for k in range(3):
        a, b = k * h / 3 + (0.0015 if k else 0), (k + 1) * h / 3 - (0.0015 if k < 2 else 0)
        q.append(block((-w + 0.012, w - 0.012), (0.0, t), (a + 0.004 * (k == 0), b - 0.004 * (k == 2)), "wood_paint_milk", 1, bevel=0.0015 if f else 0, name="board"))
    q.append(frame((-w + 0.030, w - 0.030), (0.030, h - 0.030), [(0.0, 0.0), (0.026, -0.0302), (0.035, -0.0302), (0.035, 0.012, 0.003), (0.026, 0.016, 0.003), (0.012, 0.012, 0.003), (0.0, 0.006)] if f else [(0.0, 0.0), (0.035, -0.030), (0.035, 0.014), (0.012, 0.013)], "y", "wood_paint_milk", 2, name="moulding"))
    if not f:
        q[-1].sheet = True
    y = -0.0006
    pr = Print()
    v = 0.168
    pr.text("E. QUILL &", -0.330, v, 0.150, "paint_gold", 0, width=0.960, fine=0.020 if f else 0.05, both=True)
    # what was painted over still shows
    pr.shape([(0.196, 0.086), (0.420, 0.078), (0.648, 0.084), (0.840, 0.080), (0.852, 0.170), (0.842, 0.252), (0.600, 0.246), (0.380, 0.254), (0.202, 0.248)], "wood_paint_milk", 3, dim=0.60)
    pr.text("SON", 0.522, v, 0.150, "wood_paint_milk", 1, width=0.400, fine=0.03 if f else 0.06, both=True)
    pr.text("DAUGHTER", 0.500, 0.325, 0.098, "label_matt", 0, width=0.640, fine=0.03 if f else 0.06, both=True)
    q.append(pr.flat(y))
    if f:
        # gold that came off with the weather
        for x, z, r, s in ((-0.745, 0.118, 0.016, 1), (-0.300, 0.214, 0.013, 3), (0.060, 0.120, 0.012, 5)):
            q.append(blob(0, 0, r, r * 0.6, 0, "wood_paint_milk", 9, s, 1).turn("x", 90).at(x, -0.0030, z))
        q += screws([(s * 0.870, -0.0125, z) for s in (-1, 1) for z in (0.016, h - 0.016)], "front", 0.006, "iron_old")
    # it leans on the wall, on two offcuts that keep it off the floor
    lean = math.degrees(math.asin(0.128 / h))
    p.add([a.turn("x", -lean).at(0, -0.0680, 0.0135) for a in q])
    p.add([block((x - 0.040, x + 0.040), (-0.090, -0.016), (0.0, 0.0125), "wood_pine", name="offcut") for x in (-0.660, 0.640)])
    p.colours({"board": "bottle", "edge": "walnut", "patch": "teal"})


@piece("keep_cartons", group="building", size=(1.241, 0.373, 0.284), tris=(500, 240), stands="free", loops=0.03)
def keep_cartons(p):
    """Three cartons that somebody has sorted for forty years."""
    f = p.near
    for k, (x, w, d, h, turn, text) in enumerate(((-0.415, 0.400, 0.270, 0.290, 2, "KEEP."), (0.010, 0.350, 0.250, 0.240, -4, "KEEP?"), (0.420, 0.390, 0.260, 0.305, 3, "ASK ME."))):
        q = [block((-w / 2, w / 2), (-d / 2, d / 2), (0, h), "kraft", bevel=0.003 if f else 0, hide="bottom" + (" top" if k == 1 else ""), name="carton")]
        q[0].sheet = k == 1
        y = -d / 2 - 0.0008
        if k == 1:                                     # the flaps of this one never stay down
            q.append(decal([(-w / 2 + 0.003, -d / 2 + 0.003, h - 0.012), (w / 2 - 0.003, -d / 2 + 0.003, h - 0.012), (w / 2 - 0.003, d / 2 - 0.003, h - 0.012), (-w / 2 + 0.003, d / 2 - 0.003, h - 0.012)], "top", "card", dim=0.4, name="inside"))
            for s, up in ((1, 38), (-1, 52)):
                flap = block((0.0, w / 2 - 0.006), (-d / 2 + 0.004, d / 2 - 0.004), (-0.002, 0.002), "kraft", name="flap").turn("y", -up)
                q.append((flap if s < 0 else flap.scale(-1, 1, 1)).at(s * w / 2, 0, h - 0.001) if s > 0 else flap.at(-w / 2, 0, h - 0.001))
        else:
            q.append(decal([(-w / 2 + 0.004, -0.024, h + 0.0006), (w / 2 - 0.004, -0.024, h + 0.0006), (w / 2 - 0.004, 0.024, h + 0.0006), (-w / 2 + 0.004, 0.024, h + 0.0006)], "top", "card", name="tape"))
            q.append(decal([(-0.024, y, h - 0.055), (0.024, y, h - 0.055), (0.024, y, h - 0.002), (-0.024, y, h - 0.002)], "front", "card", name="tape"))
        q.append(letters(text, 0.004, h * 0.46, y - 0.0004, 0.088, "paint_sign", face="hand", fine=0.04 if f else 0.018, width=(0.300, 0.255, 0.320)[k]).turn("y", (-2, 3, -1)[k]))
        if k == 0 and f:
            q.append(strip([(-0.150, y - 0.0004, 0.072), (0.010, y - 0.0004, 0.066), (0.155, y - 0.0004, 0.078)], 0.0085, (0, -1, 0), "paint_sign", name="under"))
        p.add([a.turn("z", turn).at(x, 0, 0) for a in q])
    p.colours({})


@piece("keep_ledgers", group="building", size=(0.418, 0.305, 0.200), tris=(600, 180), stands="free", loops=0.03)
def keep_ledgers(p):
    """Every year a book, every book in the same red and blue. One is not where it belongs."""
    f = p.near
    x = -0.206
    for k, year in enumerate((66, 67, 68, 69, 70, None, 72, 73, 74, 75)):
        if year is None:
            x += 0.046
            continue
        t = 0.034 + 0.005 * ((k * 3) % 4)
        h = 0.272 + 0.010 * ((k * 5) % 4)
        d = 0.190
        slot = (1, 1, 2, 1, 2, 0, 1, 1, 2, 1)[k]
        q = [prism([(0, -d / 2 + 0.006), (0.006, -d / 2), (t - 0.006, -d / 2), (t, -d / 2 + 0.006), (t, d / 2), (0, d / 2)] if f else [(0, -d / 2), (t, -d / 2), (t, d / 2), (0, d / 2)], (0, h), "z", "leather", slot, hide=("end0",), name="book")]
        if f:
            q.append(decal([(0.004, -d / 2 + 0.010, h + 0.0006), (t - 0.004, -d / 2 + 0.010, h + 0.0006), (t - 0.004, d / 2 - 0.004, h + 0.0006), (0.004, d / 2 - 0.004, h + 0.0006)], "top", "paper", name="pages"))
        q.append(decal([(0.0055, -d / 2 - 0.0006, h - 0.105), (t - 0.0055, -d / 2 - 0.0006, h - 0.105), (t - 0.0055, -d / 2 - 0.0006, h - 0.045), (0.0055, -d / 2 - 0.0006, h - 0.045)], "front", "label_matt", name="label"))
        if f:
            q.append(letters(f"'{year}", 0, 0, -d / 2 - 0.0010, 0.0185, "paint_sign", face="hand", fine=0.07, width=0.046).turn("y", 90).at(t / 2, 0, h - 0.075))
            q.append(decal([(0.005, -d / 2 - 0.0006, 0.040), (t - 0.005, -d / 2 - 0.0006, 0.040), (t - 0.005, -d / 2 - 0.0006, 0.044), (0.005, -d / 2 - 0.0006, 0.044)], "front", "paint_gold", name="line"))
        if year == 72:                                  # it has leant into the gap
            q = [a.turn("y", -7) for a in q]
            x -= 0.004
        p.add([a.at(x, 0.004 * math.sin(k * 2.3), 0) for a in q])
        x += t + 0.0012
    p.colours({"red": "berry", "blue": "navy"})


@piece("keep_lighthouse", group="building", size=(0.340, 0.440, 0.022), tris=(340, 120), stands="hung", loops=0.03)
def keep_lighthouse(p):
    """A photograph of a dark night with one lamp in it. Somebody has coloured the lamp by hand, and written two words below it."""
    f, back = p.near, p.d.wall
    a, b, h = 0.152, 0.018, 0.422
    p.add(frame((-a, a), (b, h), [(0.0, 0.0), (0.018, 0.0), (0.018, 0.018, 0.003), (0.006, 0.021, 0.002), (0.0, 0.016)] if f else [(0, 0), (0.018, 0), (0.018, 0.020), (0, 0.018)], "y", "wood_oak", name="frame").at(0, back, 0))
    pr = Print()
    pr.box((-a - 0.001, a + 0.001), (b - 0.001, h + 0.001), "label_matt")
    k, lift = 2.06, 0.018
    at = lambda points: [(x * k, z * k * 0.98 + lift - 0.012) for x, z in points]
    u, v = (-0.064, 0.064), (0.046, 0.194)
    pr.shape(at([(u[0], v[0]), (u[1], v[0]), (u[1], v[1]), (u[0], v[1])]), "paper", 1)
    lamp = (-0.014, 0.150)
    for z0, z1, x in ((0.172, 0.134, u[0]), (0.190, 0.126, u[1])):
        pr.shape(at([lamp, (x, z0), (x, z1)]), "label_paper", 0, dim=0.80)
    pr.shape(at([(u[0], v[0]), (u[1], v[0]), (u[1], 0.062), (0.030, 0.070), (0.006, 0.088), (-0.034, 0.090), (-0.050, 0.076), (u[0], 0.066)]), "paint_sign")
    pr.shape(at([(-0.032, 0.084), (0.004, 0.084), (-0.004, 0.142), (-0.024, 0.142)]), "label_matt")
    pr.shape(at([(-0.0288, 0.103), (0.0008, 0.103), (-0.0018, 0.122), (-0.0262, 0.122)]), "paper", 3, dim=0.8)
    pr.shape(at([(-0.026, 0.141), (-0.002, 0.141), (-0.002, 0.145), (-0.026, 0.145)]), "paint_sign")
    pr.shape(at([(-0.024, 0.161), (-0.004, 0.161), (-0.014, 0.173)]), "paint_sign")
    pr.shape(at([(-0.022, 0.145), (-0.006, 0.145), (-0.006, 0.161), (-0.022, 0.161)]), "paper", 2)
    pr.text("Still burning", 0, 0.058, 0.0330, "paint_sign", 0, face="hand", fine=0.028, width=0.250, both=True, bold=0.0007)
    if f:
        pr.many([at([(x, z), (x + s, z), (x + s, z + 0.0014), (x, z + 0.0014)]) for x, z, s in ((0.022, 0.054, 0.026), (0.036, 0.059, 0.016), (-0.058, 0.056, 0.020), (0.010, 0.050, 0.034))], "label_paper", dim=0.7)
    p.add(pr.flat(back - 0.0045))
    p.colours({"night": "navy", "lamp": "mustard", "band": "tomato"})


@piece("keep_shoes", group="building", size=(0.220, 0.076, 0.257), tris=(700, 460), stands="wall", loops=0.03)
def keep_shoes(p):
    """She has changed into her slippers. Forty-one years of standing have pressed them flat on the outside."""
    f = p.near
    n = 16 if f else 10
    long = 0.246

    def outline(grow, side):
        """The sole, toe to the front. side: -1 for the left shoe."""
        out = []
        for i in range(n):
            a = 2 * math.pi * (i + 0.5) / n - math.pi / 2
            y = 0.5 * long * math.sin(a)
            t = (y / long) + 0.5                       # 0 at the toe, 1 at the heel
            w = 0.041 * (1 - 0.30 * math.exp(-((t - 0.60) / 0.16) ** 2) - 0.14 * t)
            x = w * math.cos(a) * (1 + 0.16 * abs(math.cos(a)) * abs(math.sin(a))) + side * 0.008 * math.cos(math.pi * t)
            out.append((x * grow, y * (1 + (grow - 1) * 0.35)))
        return out

    def shoe(side):
        sole = outline(1.0, side)
        q = [prism(sole, (0.012, 0.019), "z", "leather", 2, hide=("end1",), name="sole"),
             prism([v for v in rect((-0.030, 0.030), (0.062, 0.121), 0.018, 2)], (0.0, 0.0125), "z", "leather", 2, name="heel")]
        # the upper: from the sole in to the opening, high at the heel and low over the toes
        hole = [(x * 0.70, 0.044 + (y + 0.0) * 0.60) for x, y in sole]
        rows = []
        for g, (z, bulge) in enumerate(((0.018, 1.00), (0.034, 1.05), (0.052, 0.92), (None, None))):
            row = []
            for (x, y), (hx, hy) in zip(sole, hole):
                back_ = (y / long) + 0.5
                top = 0.046 + 0.030 * back_ ** 1.6
                if z is None:
                    row.append((hx, hy, top))
                else:
                    k = (z - 0.018) / 0.060
                    row.append((x * bulge + (hx - x) * 0.45 * k, y * (1 + (bulge - 1) * 0.4) + (hy - y) * 0.75 * k, 0.018 + (z - 0.018) * (0.55 + 0.75 * back_ if z > 0.02 else 1)))
            rows.append(row)
        q.append(loft(rows, "leather", 1, name="upper"))
        # inside
        q.append(decal([(x * 0.98, y, 0.030 + 0.014 * ((y / long) + 0.5)) for x, y in hole], "top", "cloth_cord", dim=0.55, name="insole"))
        q.append(loft([[(x * 0.98, y, 0.030 + 0.014 * ((y / long) + 0.5)) for x, y in hole][::-1], [(x, y, z - 0.001) for x, y, z in rows[-1]][::-1]], "leather", 1, name="lining"))
        # a strap with a button, open
        q.append(strip([(-side * 0.031, -0.004, 0.058), (-side * 0.012, -0.010, 0.071), (side * 0.020, -0.012, 0.070), (side * 0.036, -0.016, 0.056)], 0.013, (0, -0.25, 1), "leather", 1, name="strap"))
        q.append(ball(0.0052, (side * 0.036, -0.018, 0.050), 6, 4, "brass", name="button"))
        return [a for a in q if a]
    p.add([a.turn("z", 4).at(-0.069, 0.006, 0) for a in shoe(-1)])
    p.add([a.turn("z", -13).at(0.055, -0.007, 0) for a in shoe(1)])
    p.colours({"leather": "plum", "sole": "walnut"})
