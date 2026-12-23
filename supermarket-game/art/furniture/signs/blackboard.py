"""A folding board for the doorstep or the end of a row. Both slates are label areas (0.43 x 0.59 m, u and v from 0 to 1) for whatever is written
there; without writing it is a board that was wiped in the evening, with the drawing on top left alone."""
from furniture.common import *
from kit import *

FRAME = 1                                      # colour slot


@piece("blackboard", group="furniture", spec="furniture/signs:blackboard", size=(0.50, 1.15, 0.50), tris=(2500, 450), loops=0.35)
def blackboard(p):
    f = p.near
    lean = math.degrees(math.asin((0.250 - 0.034) / 1.15))
    front, back = _leaf(p, 1), _leaf(p, -1)
    for parts, turn in ((front, 0), (back, 180)):
        p.add([q.turn("x", -lean).at(0, -0.2395, 0.0019).turn("z", turn) for q in parts if q])
    if not f:
        for x in (-0.205, 0.205):
            p.add(wire([(x, -0.150, 0.300), (x, 0, 0.257), (x, 0.150, 0.300)], 0.0035, 3, "fabric_oat", name="string"))
    if f:                                      # the string that keeps the legs from sliding apart: knotted once where it broke
        for x in (-0.205, 0.205):
            pts = [(x, -0.150, 0.300), (x, -0.075, 0.268), (x, 0, 0.257), (x, 0.075, 0.268), (x, 0.150, 0.300)]
            p.add(wire(pts, 0.0021, 5, "fabric_oat", name="string"))
        p.add(ball(0.0062, (0.205, 0.040, 0.2615), 6, 4, "fabric_oat", name="knot"), wire([(0.205, 0.040, 0.262), (0.210, 0.050, 0.245)], 0.0014, 4, "fabric_oat", name="end"))
        for x in (-0.150, 0.150):
            p.add([q.at(x, 0, 1.1205) for q in _hinge()])
    p.colours({"frame": "oak"})
    p.closeup(at=(0, -0.10, 0.93), distance=0.85, yaw=-20, pitch=14)
    p.view("tray", at=(0.08, -0.19, 0.30), distance=0.62, yaw=24, pitch=26)
    p.view("side", at=(0, 0, 0.62), distance=2.4, yaw=78, pitch=8)


def _leaf(p, side):
    """One half, upright and facing the front; its foot at the origin."""
    f, w, h, t = near(), 0.250, 1.1525, 0.013
    s = 0.034                                  # width of the stiles
    out = []
    for x in (-1, 1):                          # stiles run down as legs, with a rounded foot
        a, b = sorted((x * w, x * (w - s)))
        out.append(prism([(a, 0, 0.008), (b, 0, 0.008), (b, h), (a, h)], (-t, t), "y", "wood_paint_milk", FRAME, bevel=0.004 if f else 0, grain="y", tags=["foot", "side", "top", "side"], name="stile"))
    slate = (0.315, 0.905)
    for z0, z1 in ((slate[1], h), (0.265, slate[0]), (0.105, 0.135)):
        out.append(block((-w + s, w - s), (-t * 0.75, t * 0.75), (z0, z1), "wood_paint_milk", FRAME, 0.0035 if f else 0, ["front-top", "front-bottom"], grain="x", hide="left right", name="rail"))
    # the slate, painted with something from a tin; wiped, but never quite clean
    x1, y = w - s, -t * 0.35
    q = plate(rect((-x1, x1), slate, 0), 0.006, "y", y, "slate", name="slate")
    out.append(label_flat(q, "front", (-x1, x1), slate, where=lambda c, n: n[1] < -0.9, mat="slate"))
    if not f:
        for x, z in ((-0.02, 0.530), (0.0, 0.628), (-0.045, 0.710)):
            out.append(strip([(x - 0.110, y - 0.0005, z), (x + 0.010, y - 0.0005, z + 0.018), (x + 0.125, y - 0.0005, z - 0.012)], [0.001, 0.011, 0.001], (0, -1, 0), "hair_steel", name="haze"))
        out.append(block((-0.120, 0.190), (-t - 0.030, -t * 0.7), (0.300, 0.316), "wood_paint_milk", FRAME, hide="back", name="tray"))
        out += _drawing(-t * 0.75 - 0.0004, 1.010, side)
        return out
    # what the cloth left: broad sweeps, each a few pale threads of chalk
    for k, (x, z, r, a0, a1) in enumerate(((-0.02, 0.450, 0.150, 26, 128), (0.03, 0.545, 0.165, 48, 146), (-0.045, 0.640, 0.130, 18, 112))):
        for j, (off, wide, cut0, cut1) in enumerate(((0, 0.0040, 0, 0), (0.0085, 0.0016, 9, 16), (0.016, 0.0052, 3, 7), (0.0265, 0.0014, 22, 3), (0.034, 0.0030, 6, 24))):
            u, v = a0 + cut0, a1 - cut1
            line = [(x + (r + off) * 1.05 * math.cos(math.radians(u + (v - u) * i / 6)), y - 0.0004, z + (r + off) * 0.55 * math.sin(math.radians(u + (v - u) * i / 6))) for i in range(7)]
            out.append(strip(line[::-1], [0.0004] + [wide * 0.7] * 4 + [wide * 0.4, 0.0004], (0, -1, 0), "hair_steel", name="haze"))
    # a line round it that gives way at the corners
    m, c = 0.014, 0.024
    x0, z0, z1 = x1 - m, slate[0] + m, slate[1] - m
    line = arc(x0, z0, c, 180, 90, 4) + arc(x0, z1, c, 270, 180, 4) + arc(-x0, z1, c, 360, 270, 4) + arc(-x0, z0, c, 90, 0, 4)
    out.append(strip([(u, y - 0.0005, v) for u, v in line + line[:1]], 0.0030, (0, -1, 0), "chalk", name="line"))
    out += _drawing(-t * 0.75 - 0.0004, 1.010, side)
    # a tray with chalk
    out += [block((-0.120, 0.190), (-t - 0.030, -t * 0.7), (0.300, 0.307), "wood_paint_milk", FRAME, 0.002, ["front-bottom"], hide="back", grain="x", name="tray"),
            block((-0.120, 0.190), (-t - 0.030, -t - 0.024), (0.307, 0.318), "wood_paint_milk", FRAME, 0.002, ["front-top", "back-top"], hide="bottom", grain="x", name="tray")]
    if side > 0:
        for x, long, turn, mat in ((-0.075, 0.052, 8, "chalk"), (-0.020, 0.021, -30, "enamel_butter"), (0.012, 0.034, 5, "enamel_coral")):
            out.append(tube([(-long / 2, 0, 0), (long / 2, 0, 0)], 0.0046, 7, mat, name="stick").turn("z", turn).at(x, -t - 0.011, 0.3114))
        out.append(block((0.075, 0.155), (-t - 0.022, -t * 0.8), (0.307, 0.331), "felt_bottle", 0, 0.004, ["top-front", "top-left", "top-right"], hide="bottom back", name="felt"))
        out.append(block((0.072, 0.158), (-t - 0.023, -t * 0.8), (0.331, 0.343), "wood_pine", 0, 0.004, ["top-front", "top-left", "top-right"], hide="back", name="felt"))
    else:
        out.append(tube([(-0.014, 0, 0), (0.014, 0, 0)], 0.0046, 7, "chalk", name="stick").turn("z", 20).at(0.130, -t - 0.011, 0.3114))
    return out


def _drawing(y, z, side):
    """Chalk on the head rail: a gull that has been drawn once and gone over many times. On the other side it carries something."""
    out = [decal([(-0.180, y, z - 0.055), (0.180, y, z - 0.055), (0.180, y, z + 0.060), (-0.180, y, z + 0.060)], "front", "slate", name="field")]
    y -= 0.0005

    def stroke(points, widths):
        return brush([(u, y, z + v) for u, v in points], widths, (0, -1, 0), "chalk", name="gull")
    out += [stroke([(-0.128, -0.004), (-0.098, 0.030), (-0.058, 0.036), (-0.022, 0.012), (0.006, -0.012)], [0.0012, 0.0055, 0.0075, 0.0080, 0.0050]),
            stroke([(0.002, -0.012), (0.022, 0.014), (0.058, 0.044), (0.098, 0.044), (0.132, 0.016)], [0.0050, 0.0080, 0.0075, 0.0055, 0.0012])]
    if not near():
        return out
    out += [stroke([(-0.030, -0.018), (-0.008, -0.016), (0.018, -0.018), (0.040, -0.006), (0.054, -0.008)], [0.0010, 0.0090, 0.0130, 0.0085, 0.0010]),
            stroke([(-0.104, 0.016), (-0.074, 0.024), (-0.042, 0.012)], [0.0008, 0.0024, 0.0008]), stroke([(0.044, 0.018), (0.074, 0.032), (0.104, 0.024)], [0.0008, 0.0024, 0.0008])]
    for u, v, l in ((-0.150, -0.030, 0.036), (-0.105, -0.043, 0.050), (0.092, -0.038, 0.056), (0.150, -0.024, 0.030)):      # the sea
        out.append(stroke([(u - l / 2, v), (u - l / 4, v + 0.004), (u, v), (u + l / 4, v + 0.004), (u + l / 2, v)], [0.0008, 0.0026, 0.0030, 0.0026, 0.0008]))
    if side < 0:
        out.append(decal([(0.050, y, z - 0.034), (0.062, y, z - 0.034), (0.062, y, z - 0.020), (0.050, y, z - 0.020)], "front", "enamel_butter", name="parcel"))
    return out


def _hinge():
    """A brass hinge over the ridge, seen from both sides. Its pin lies 20 mm above the origin."""
    out = [tube([(-0.026, 0, 0.0200), (0.026, 0, 0.0200)], 0.0055, 8, "brass", name="hinge")]
    for s in (-1, 1):
        q = [block((-0.024, 0.024), (-0.0022, 0.0002), (-0.044, 0.002), "brass", 0, 0.001, ["front-bottom"], hide="back", name="leaf")] + screws([(x, -0.0022, -0.026) for x in (-0.013, 0.013)], "front", 0.0036)
        out += [e.turn("x", -10.8).at(0, -0.0365, 0.0145).turn("z", 0 if s > 0 else 180) for e in q]
        out.append(surface([[(x, s * -0.0372, 0.0160) for x in (-0.024, 0.024)][::s], [(x, s * -0.0040, 0.0240) for x in (-0.024, 0.024)][::s]], "brass", name="leaf"))
    return out
