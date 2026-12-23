from furniture.common import *
from kit import *
from kit.shapes import bend

W, D, H = 0.420, 0.300, 0.200              # of one basket at its rim; it narrows to SLIM of that at the floor
SLIM = 0.86
R = 0.055
COLOUR = 1


@piece("basket_stack", group="furniture", spec="furniture/display:basket_stack", size=(0.489, 0.70, 0.362), tris=(4500, 850))
def basket_stack(p):
    """Seven wire baskets on a little trolley by the door. The top one still holds somebody's list; the third grip from below was turned anew in oak."""
    f = p.near
    floor, step, count = 0.078, 0.046, 7
    rim = [floor + H + step * k for k in range(count)]
    thin = 0.0016

    def line(k):
        """Outline of a basket k (0 at the rim, 1 at the floor)."""
        s = 1 - (1 - SLIM) * k
        x, y = W / 2 * s, D / 2 * s
        return [(-x, -y, R), (x, -y, R), (x, y, R), (-x, y, R)]

    for k, z in enumerate(rim):                # rims with their coat of paint
        q = [(0.002, z - 0.0045), (0, z), (0.002, z + 0.0045), (0.0075, z + 0.0035)] if f else [(0.001, z - 0.0045), (0.001, z + 0.0045)] + [(0.0075, z + 0.0045)] * (k == count - 1)
        part = ring(line(0), q, "enamel_milk", COLOUR, segs=4, ranks=[1, 1, 1] if f else None, name=f"rim_{k}")
        for face in part.f if f else ():
            face.sg = 7
        p.add(part)
        if 0 < k and f:                        # and the first wire below
            p.add(ring(line(0.11), [(0, z - 0.0235), (0, z - 0.0200)], "steel", segs=3, name="wire"))
    p.add(_uprights(rim[0], H, thin, floor, True))
    for z in rim[1:] if f else ():
        p.add(_uprights(z - 0.004, step - 0.006, thin, None, False))
    if f:
        for t in (0.35, 0.65, 1.0):
            p.add(ring(line(t), [(0, rim[0] - H * t - 0.0016), (0, rim[0] - H * t + 0.0016)], "steel", segs=3, name="wire"))
        p.add(_inside(rim[-1], thin))
    else:
        z = rim[-1] - H
        s = 1 - (1 - SLIM) * 0.12
        for (x, y), way in _places():
            p.add(strip([(x * s, y * s, rim[0]), (x * s, y * s, rim[-1])], thin * 2.4, way, "steel", name="wire"),
                  strip([(x * s, y * s, rim[-1]), (x * SLIM, y * SLIM, floor)], thin * 2.4, tuple(-q for q in way), "steel", name="wire"))
        for v in rim[1:]:
            p.add(ring(line(0.11), [(0, v - 0.0235), (0, v - 0.0200)], "steel", segs=1, name="wire"))
        for t in (0.35, 0.65):
            p.add(ring(line(t), [(0, rim[0] - H * t - 0.0019), (0, rim[0] - H * t + 0.0019)], "steel", segs=1, name="wire"))
        for (x, y), way in _places():
            if way[1] < 0 or way[0] < 0:
                a, b = (x * SLIM, y * SLIM, z), (x * SLIM if way[1] else -x * SLIM, -y * SLIM if way[1] else y * SLIM, z)
                p.add(strip([a, b], thin * 2.4, (0, 0, 1), "steel", name="wire"))

    # handles: folded down over the long sides, those of the top basket up and leaning on each other
    for k, z in enumerate(rim[:-1]):
        for s in (-1, 1):
            p.add(_grip((0, s * (D / 2 + 0.012), z + 0.003), "wood_oak" if (k, s) == (2, -1) else None))
            if f:
                p.add(wire([(-W / 2 - 0.003, s * 0.080, z + 0.007), (-W / 2 + 0.030, s * (D / 2 + 0.009), z + 0.005), (-0.062, s * (D / 2 + 0.012), z + 0.003)], 0.0024, name="bail"),
                      wire([(0.062, s * (D / 2 + 0.012), z + 0.003), (W / 2 - 0.030, s * (D / 2 + 0.009), z + 0.005), (W / 2 + 0.003, s * 0.080, z + 0.007)], 0.0024, name="bail"))
    z, top = rim[-1], p.h - 0.0095
    for s in (-1, 1):
        a = [(-W / 2 - 0.002, s * 0.055, z - 0.010), (-W / 2 - 0.002, s * 0.050, z + 0.020), (-0.140, s * 0.0135, top), (0.140, s * 0.0135, top), (W / 2 + 0.002, s * 0.050, z + 0.020), (W / 2 + 0.002, s * 0.055, z - 0.010)]
        p.add(wire(bend(a, [0.012, 0.03, 0.03, 0.012], 2) if f else a[1:5], 0.0026, 5, far_sides=3, name="bail"))
        p.add(_grip((0, s * 0.0135, top), None, 0.0095))
        if f:
            for x in (-1, 1):
                p.add(ball(0.0055, (x * (W / 2 + 0.002), s * 0.055, z - 0.010), 6, 3, "steel", name="eye"))

    _trolley(p, floor)
    if not f:
        p.add(decal([(-0.040, -0.075, 0), (0.025, -0.046, 0), (-0.022, 0.060, 0), (-0.086, 0.030, 0)], "top", "paper", name="list").at(0.060, -0.013, rim[-1] - H + 0.006))
    else:
        p.add(_shopping_list(0.030, -0.020, rim[-1] - H + 0.004))
    p.colours({"baskets": "tomato"})
    p.closeup(at=(0, -0.02, rim[-1]), distance=0.85, yaw=-20, pitch=52)
    p.view("handles", at=(0.02, -D / 2, rim[3]), distance=0.62, yaw=30, pitch=14)
    p.view("trolley", at=(0.10, -0.2, 0.09), distance=0.75, yaw=30, pitch=10)


def _places():
    """Where upright wires leave the rim: (x, y, way) with way the side they are on."""
    out = []
    for k in range(7):
        x = (W / 2 - R) * (k / 3 - 1)
        out += [((x, -D / 2), (0, -1, 0)), ((x, D / 2), (0, 1, 0))]
    for k in range(5):
        y = (D / 2 - R) * (k / 2 - 1)
        out += [((-W / 2, y), (-1, 0, 0)), ((W / 2, y), (1, 0, 0))]
    return out


def _uprights(z, long, r, floor, solid):
    """Wires from the rim at z downwards; with a floor they run on below the basket to the other side."""
    out = []
    s = 1 - (1 - SLIM) * long / H
    for (x, y), way in _places():
        a, b = (x, y, z), (x * s, y * s, z - long)
        if solid and near():
            out.append(wire([a, b], r))
        else:
            out.append(strip([b, a], r * 2.4, way, "steel", name="wire"))
    return out


def _inside(z, r):
    """What one sees looking into the top basket: wires on its far walls and its floor."""
    out = []
    for (x, y), way in _places():
        out.append(strip([(x * 0.985, y * 0.985, z), (x * SLIM * 0.985, y * SLIM * 0.985, z - H)], r * 2, tuple(-q for q in way), "steel", name="wire"))
        if way[1] < 0 or way[0] < 0:
            q = [(x * SLIM, y * SLIM, z - H), (x * SLIM if way[1] else -x * SLIM, -y * SLIM if way[1] else y * SLIM, z - H)]
            out.append(wire(q, r))
    for t in (0.30, 0.62):
        s = 1 - (1 - SLIM) * t
        x, y, v = W / 2 * s * 0.98, D / 2 * s * 0.98, z - H * t
        out += [strip([(-x + R, y, v), (x - R, y, v)], r * 2, (0, -1, 0), "steel", name="wire"), strip([(-x, -y + R, v), (-x, y - R, v)], r * 2, (1, 0, 0), "steel", name="wire"),
                strip([(x, -y + R, v), (x, y - R, v)], r * 2, (-1, 0, 0), "steel", name="wire"), strip([(-x + R, -y, v), (x - R, -y, v)], r * 2, (0, 1, 0), "steel", name="wire")]
    return out


def _grip(at, mat=None, r=0.0088):
    a = 0.060
    prof = [(0.003, -a), (r * 0.9, -a + 0.002), (r, 0), (r * 0.9, a - 0.002), (0.003, a)] if near() else [(r, -a), (r, a)]
    return shell(prof, 8, mat or "enamel_milk", 0 if mat else COLOUR, axis="x", at=at, ranks=[0, 1, 1, 0] if near() else None, grain="along", far_segs=4, name="grip")


def _trolley(p, floor):
    """Two runners, two cross bars, four small wheels."""
    f = p.near
    z, x, y = floor - 0.014, 0.236, 0.170
    q = [(-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    c = bend([(0, -y, z)] + q[1:] + q[:1] + [(0, -y, z)], 0.042 if f else 0.026, 3)[:-1]
    p.add(tube(c, 0.0085, 8 if f else 4, "steel_dark", closed=True, name="trolley"))
    for u in (-0.10, 0.10):
        p.add(wire([(u, -y, z), (u, y, z)], 0.0050, 6, "steel_dark", far_sides=3, name="trolley"))
    for sx, sy, turn in ((-1, -1, 25), (1, -1, -50), (-1, 1, 8), (1, 1, 100)):
        p.add(castor((sx * 0.205, sy * 0.150, z - 0.004), 0.024, turn, plain=True))


def _shopping_list(x, y, z):
    """A slip torn from a pad, folded once. Somebody will remember it at home."""
    g = []
    for j, (v, up) in enumerate(((-0.055, 0.004), (-0.020, 0.0010), (0.004, 0.0062), (0.030, 0.0015), (0.058, 0.0030))):
        g.append([(u, v, up + (0.004 if abs(u) > 0.03 and j in (0, 4) else 0)) for u in (-0.036, 0, 0.036)])
    out = [surface(g, "paper", name="list")]
    for text, v, size in (("peas, 2 tins", 0.040, 0.0088), ("tea", 0.018, 0.0088), ("sugar", -0.003, 0.0088), ("something nice", -0.034, 0.0092)):
        out.append(letters(text, -0.030, 0, 0, size, "enamel_navy", face="hand", fine=0.06, align="left").turn("x", -90).at(0, v, 0.0072 - abs(v) * 0.05))
    return [q.turn("z", 24).at(x, y, z) for q in out]
