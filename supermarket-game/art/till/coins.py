"""Six coins, told apart by size, metal and edge before one reads them: a large number on one side, something of the harbour
on the other. A third larger and thicker than coins are, so that a palm full of them can be counted at a glance.

Slot 1 is the metal, slot 2 the ground the number stands on, slot 3 the ring of the two florins.
"""
import math

from kit import *
from till.shapes import arc, lying, round_, shape

THICK = 0.0032
METAL = "coin"
RIM = 0.0021
DEEP = 0.0006

COPPER, BRASS, SILVER = ("oak", "clay"), ("brass", "walnut"), ("ice", "steel")


def _round(r, n=22):
    return [(r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n)) for k in range(n)]


def _scalloped(r, lobes=8):
    """Eight waves round the edge."""
    out = []
    for k in range(lobes):
        for part, out_ in ((0.0, 0.92), (0.33, 1.0), (0.67, 1.0)):
            a = 2 * math.pi * (k + part) / lobes
            out.append((r * out_ * math.cos(a), r * out_ * math.sin(a)))
    return out


def _seven(r):
    """Seven sides that are a little round, so that it still rolls."""
    out = []
    for k in range(7):
        for part, out_ in ((-0.38, 0.985), (0.0, 0.94), (0.38, 0.985)):
            a = math.radians(90) + 2 * math.pi * (k + 0.5 + part) / 7
            out.append((r * out_ * math.cos(a), r * out_ * math.sin(a)))
    return out


OUTLINES = {5: (_round, 0.0130), 10: (_round, 0.0148), 20: (_scalloped, 0.0158), 50: (_seven, 0.0172), 100: (_round, 0.0172), 200: (_round, 0.0196)}
METALS = {5: COPPER, 10: COPPER, 20: BRASS, 50: BRASS, 100: SILVER, 200: BRASS}


def body(value, sides=(True, True)):
    """The blank with its rims. sides: whether top and underside are worked out; what lies in a heap needs only one."""
    make, r = OUTLINES[value]
    line = make(r) if near() else _round(r * 0.99, 12)

    def ring_(inset, z):
        k = 1 - inset / r
        return [(x * k, y * k, z) for x, y in line]

    t = THICK
    if not near():
        parts = [_bands([ring_(0, 0), ring_(0, t)], [1], [0]), _lid(ring_(0, t), 1), _lid(ring_(RIM * 1.6, t + 0.0003), 2)]
        return parts + ([_lid(ring_(0, 0), 1, False)] if sides[1] else [])
    b = 0.0007
    rings, slots = [ring_(b, 0), ring_(0, b), ring_(0, t - b), ring_(b, t)], [1, 1, 1]
    parts = [_bands(rings, slots, [0, 1, 0])]
    edge = 3 if value == 200 else 1
    wide = RIM + (0.0042 if value == 200 else 0)
    parts.append(_bands([ring_(b, t), ring_(wide, t), ring_(wide + DEEP, t - DEEP)], [edge, 1], [1, 0]))
    parts.append(_lid(ring_(wide + DEEP, t - DEEP), 2))
    if sides[1]:
        parts.append(_bands([ring_(wide + DEEP, DEEP), ring_(wide, 0), ring_(b, 0)], [1, edge], [0, 1]))
        parts.append(_lid(ring_(wide + DEEP, DEEP), 2, False))
    return parts


def _bands(rings, slots, ranks):
    from kit.mesh import Part
    from kit.shapes import _next_tone
    part = Part("coin")
    part.sheet = True
    part.tone = _next_tone()
    n = len(rings[0])
    for b in range(len(rings) - 1):
        for k in range(n):
            j = (k + 1) % n
            pts = [rings[b][k], rings[b][j], rings[b + 1][j], rings[b + 1][k]]
            part.face(pts, [(p[0], p[1] + p[2]) for p in pts], METAL, slot=slots[b], rank=ranks[b], sg=b if ranks[b] else -1, patch=b * 64 + k, tag=f"b{b}")
    return part


def _lid(points, slot, up=True):
    return decal(points, "top" if up else "bottom", METAL, slot, name="field")


def number(value, slot=1):
    """Its value on the ground, as large as it can be."""
    text = str(value if value < 100 else value // 100)
    r = OUTLINES[value][1] - RIM - (0.0042 if value == 200 else 0)
    high = r * (1.28 if len(text) == 1 else 1.0)
    return lying(letters(text, 0, 0, 0, high, METAL, slot, fine=0.035, width=None if len(text) == 1 else r * 1.5), THICK - DEEP * 0.4)


def motif(value):
    """What is on the other side, from the plane of its middle, one unit to the rim."""
    m = lambda points, slot=1, dim=1.0: (points, slot, dim)
    if value == 5:                              # a sprat
        body_ = [(-0.72, 0.02), (-0.50, 0.24), (-0.15, 0.34), (0.20, 0.24), (0.42, 0.06), (0.74, 0.32), (0.66, 0), (0.74, -0.32), (0.42, -0.06), (0.20, -0.24), (-0.15, -0.32), (-0.50, -0.20)]
        return [m(body_), m(round_(-0.46, 0.07, 0.06, 6), 2), m([(-0.24, 0.25), (-0.17, 0.27), (-0.10, 0), (-0.17, -0.27), (-0.24, -0.25), (-0.18, 0)], 2),
                m([(-0.05, 0.62), (0.22, 0.56), (0.05, 0.42)]), m([(-0.05, -0.62), (0.22, -0.56), (0.05, -0.42)])]
    if value == 10:                             # a cockle
        fan = [(0.14, -0.62), (0.22, -0.46)]
        for k in range(6):
            a, b = math.radians(-12 + 34 * k), math.radians(-12 + 34 * (k + 0.5))
            fan += [(0.74 * math.cos(a), -0.14 + 0.74 * math.sin(a)), (0.80 * math.cos(b), -0.14 + 0.80 * math.sin(b))]
        fan += [(0.74 * math.cos(math.radians(192)), -0.14 + 0.74 * math.sin(math.radians(192))), (-0.22, -0.46), (-0.14, -0.62)]
        ribs = []
        for k in range(1, 6):
            a = math.radians(-12 + 34 * k)
            c, s = math.cos(a), math.sin(a)
            ribs.append(m([(0.10 * c - 0.012 * s, -0.42 + 0.10 * s), (0.70 * c - 0.034 * s, -0.14 + 0.70 * s + 0.034 * c), (0.70 * c + 0.034 * s, -0.14 + 0.70 * s - 0.034 * c), (0.10 * c + 0.012 * s, -0.42 + 0.10 * s)], 2))
        return [m(fan), *ribs]
    if value == 20:                             # an anchor
        return [m([(-0.075, -0.60), (0.075, -0.60), (0.075, 0.40), (-0.075, 0.40)]), m([(-0.34, 0.22), (0.34, 0.22), (0.34, 0.36), (-0.34, 0.36)]),
                m(arc(0, 0.54, 0.19, 0, 330, 9)), m(round_(0, 0.54, 0.085, 7), 2),
                m([*arc(0, -0.04, 0.66, 202, 338, 7), *arc(0, 0.06, 0.52, 330, 210, 6)]),
                m([(-0.78, -0.16), (-0.44, -0.16), (-0.62, 0.10)]), m([(0.44, -0.16), (0.78, -0.16), (0.62, 0.10)])]
    if value == 50:                             # a gull that has seen a sandwich
        bird = [(-0.82, 0.40), (-0.58, 0.52), (-0.34, 0.52), (-0.16, 0.36), (0.10, 0.18), (0.44, 0.06), (0.84, 0.10), (0.56, -0.10), (0.30, -0.24), (0.02, -0.30), (-0.26, -0.22), (-0.44, 0.02), (-0.52, 0.28)]
        return [m(bird), m(round_(-0.42, 0.41, 0.045, 6), 2), m([(-0.12, 0.10), (0.16, 0.06), (0.52, 0.0), (0.24, -0.12), (0.0, -0.12)], 2),
                m([(-0.10, -0.28), (-0.04, -0.28), (-0.04, -0.62), (0.08, -0.68), (-0.16, -0.68), (-0.10, -0.62)]),
                m([(0.12, -0.27), (0.18, -0.25), (0.18, -0.62), (0.30, -0.68), (0.06, -0.68), (0.12, -0.62)])]
    if value == 100:                            # the light at the end of the mole
        rays = []
        for s in (-1, 1):
            rays += [m([(s * 0.22, 0.52), (s * 0.80, 0.70), (s * 0.84, 0.54)]), m([(s * 0.22, 0.46), (s * 0.86, 0.40), (s * 0.84, 0.24)])]
        return [m([(-0.27, -0.66), (0.27, -0.66), (0.15, 0.30), (-0.15, 0.30)]), m([(-0.24, 0.30), (0.24, 0.30), (0.24, 0.38), (-0.24, 0.38)]),
                m([(-0.13, 0.38), (0.13, 0.38), (0.13, 0.58), (-0.13, 0.58)]), m([(-0.20, 0.58), (0.20, 0.58), (0, 0.80)]),
                m([(-0.231, -0.36), (0.231, -0.36), (0.203, -0.14), (-0.203, -0.14)], 2), m([(-0.177, 0.08), (0.177, 0.08), (0.158, 0.22), (-0.158, 0.22)], 2), *rays]
    hull = [(-0.66, -0.26), (0.70, -0.26), (0.50, -0.56), (-0.48, -0.56)]                     # the ferry of old days, under sail
    return [m(hull), m([(-0.04, -0.20), (0.04, -0.20), (0.04, 0.84), (-0.04, 0.84)]), m([(0.10, -0.14), (0.62, -0.14), (0.10, 0.72)]), m([(-0.10, -0.14), (-0.56, -0.14), (-0.10, 0.56)])]


def _coin(p, value):
    p.add(body(value))
    p.add(number(value))
    if p.near:
        r = (OUTLINES[value][1] - RIM - (0.0042 if value == 200 else 0)) * 0.95
        for points, slot, dim in motif(value):
            q = lying(shape(points, slot, METAL, size=r, dim=dim, lift=0.0002 if slot == 1 else 0.0004))
            p.add(q.turn("y", 180).at(0, 0, DEEP * 0.4))                # over to the underside
    metal, ground = METALS[value]
    p.colours({"metal": metal, "ground": ground, **({"ring": "ice"} if value == 200 else {})})
    p.closeup(at=(0, 0, 0.002), distance=0.11, yaw=10, pitch=62)
    p.view("other side", at=(0, 0, 0.002), distance=0.11, yaw=10, pitch=-62)


def _size(value):
    r = OUTLINES[value][1]
    return (2 * r, THICK, 2 * r)


HOW = dict(tris=(620, 90), stands="free", shaded=False, scale=0.1, loops=0)


@piece("coin_5", group="till", size=_size(5), **HOW)
def coin_5(p):
    _coin(p, 5)


@piece("coin_10", group="till", size=_size(10), **HOW)
def coin_10(p):
    _coin(p, 10)


@piece("coin_20", group="till", size=_size(20), **HOW)
def coin_20(p):
    _coin(p, 20)


@piece("coin_50", group="till", size=_size(50), **HOW)
def coin_50(p):
    _coin(p, 50)


@piece("coin_100", group="till", size=_size(100), **HOW)
def coin_100(p):
    _coin(p, 100)


@piece("coin_200", group="till", size=_size(200), **HOW)
def coin_200(p):
    _coin(p, 200)
