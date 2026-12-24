"""The washing line across the yard: Monday's towels, an apron, and the socks of somebody whose knees are cold."""
from furniture.common import *
from kit import *

LONG, HIGH = 4.60, 2.10                         # of the piece; the rope goes on to both sides in the game's own cable


def hung(x0, x1, rope, long, mat, slot=0, wave=0.018, folds=2.6, tail=None, over=0.045, seed=0.0, name="cloth"):
    """A cloth between two pegs: it hangs through a little at the top, swings in soft folds below, and has two sides."""
    n, m = (13, 7) if near() else (6, 3)
    rows = []
    for r in range(m):
        t = 1 - r / (m - 1)                      # 1 at the lower edge
        line = []
        for k in range(n):
            u = k / (n - 1)
            x = x0 + (x1 - x0) * (0.5 + (u - 0.5) * (1 - 0.055 * t * (1 - t) * 4 - 0.02 * t))
            top = rope(x) - 0.020 * math.sin(math.pi * u)
            low = long * (1 + (0.02 * math.sin(u * 5 + seed) if t == 1 else 0)) if tail is None else tail(u) * long
            y = wave * (0.25 + 0.75 * t) * math.sin(u * math.pi * 2 * folds / 2 + seed + 0.8 * t) + 0.035 * t * t * math.sin(seed * 1.7)
            line.append((x, y, top - low * t))
        rows.append(line)
    q = [surface(rows, mat, slot, back="same", thick=0.0022, name=name)]
    if over:                                     # the hem that lies over the rope
        top = rows[-1]
        q.append(surface([[(x, y - 0.008, z - over) for x, y, z in top], [(x, y - 0.0062, z + 0.002) for x, y, z in top]], mat, slot, name="hem"))
    return q


def pegs(places, rope):
    q = []
    for k, x in enumerate(places):
        z = rope(x)
        for s in (-1, 1):
            q.append(block((-0.0055, 0.0055), (s * 0.0075 - 0.003, s * 0.0075 + 0.003), (-0.058, 0.026), "wood_pine", name="peg").turn("y", (5, -7, 3, 9)[k % 4]).at(x, 0, z))
    return q


@piece("yard_washing", group="building", size=(LONG, HIGH, 0.082), tris=(2800, 620), stands="free", loops=0.02)
def yard_washing(p):
    """A rope, a prop of ash, two towels, an apron, a flour sack that has become a towel, and one pair of socks."""
    f = p.near
    # 0 is the lowest point of the prop. The rope is higher at the prop and at its ends.
    prop = -1.42
    rope = lambda x: 1.930 + 0.045 * ((x - 0.85) / 2.3) ** 2 + 0.115 * math.exp(-abs(x - prop) / 0.42)
    n = 24 if f else 9
    p.add(wire([(-LONG / 2 + LONG * k / n, 0, rope(-LONG / 2 + LONG * k / n)) for k in range(n + 1)], 0.0042, 4 if f else 3, "canvas", 0, name="rope"))
    # the prop, forked at the top
    lean = 0.075
    p.add(tube([(prop + lean, 0.035, 0), (prop + 0.012, 0.006, 1.900)], [0.021, 0.017], 7 if f else 4, "wood_pine", name="prop"),
          [tube([(prop + 0.012, 0.006, 1.885), (prop + s * 0.034, 0, 2.095)], [0.0125, 0.008], 5 if f else 3, "wood_pine", name="fork") for s in (-1, 1)])
    # a towel with a border
    p.add(hung(-0.98, -0.52, rope, 0.62, "cloth_band", 0, seed=0.4))
    p.add(hung(-0.40, 0.10, rope, 0.55, "cloth_check", 1, seed=2.0, folds=2.2))
    # the apron: bib, waist, skirt, and strings that hang
    x, w = 0.62, 0.70
    n, m = (17, 11) if f else (7, 6)
    levels = [(0.0, 0.135), (0.10, 0.140), (0.22, 0.155), (0.30, 0.215), (0.36, 0.300), (0.46, 0.335), (0.90, 0.345)] if f else [(0.0, 0.135), (0.22, 0.155), (0.36, 0.300), (0.90, 0.345)]
    rows = []
    for d, half in levels[::-1]:
        t = d / 0.90
        rows.append([(x + half * u, (0.004 + 0.024 * t) * math.sin(u * 7.5 + 0.5 + t) + 0.02 * t, rope(x) - d - 0.012 * (1 - u * u) * (d == 0) + 0.010 * math.sin(u * 4) * (d > 0.8)) for u in [-1 + 2 * k / (n - 1) for k in range(n)]])
    p.add(surface(rows, "cotton", 2, back="same", thick=0.0022, name="apron"))
    if f:
        # its pocket, in the same cloth, and one string that the wind has wound round the rope
        pocket = [[(x + 0.115 * u, (0.004 + 0.024 * d / 0.9) * math.sin(0.333 * u * 7.5 + 0.5 + d / 0.9) + 0.02 * d / 0.9 - 0.0065, rope(x) - d) for u in (-1, -0.5, 0, 0.5, 1)] for d in (0.66, 0.58, 0.50)]
        p.add(surface(pocket, "cotton", 2, name="pocket"))
        p.add(surface([[(a, b - 0.0008, c - 0.008) for a, b, c in pocket[-1]], pocket[-1]], "cotton", 0, name="edge"))
    for s in (-1, 1):
        p.add(tube([(x + s * 0.212, 0.006, rope(x) - 0.302), (x + s * 0.262, 0.010, rope(x) - 0.42), (x + s * 0.246, 0.014, rope(x) - 0.66), (x + s * 0.262, 0.012, rope(x) - 0.80)], 0.0045, 4 if f else 3, "cotton", 2, name="string"))
    # the sack
    p.add(hung(1.12, 1.58, rope, 0.66, "canvas", 0, seed=4.1, folds=1.6, wave=0.014))
    if f:
        mark = letters("FLOUR", 0, 0, 0, 0.066, "paint_sign", face="grotesk", fine=0.05, width=0.300)
        p.add([bent(mark, 1.12, 1.58, rope, 0.66, 0.60, 4.1, 1.6, 0.014)])
    # the socks: tomato at the heel, where they were darned
    for k, (cx, s) in enumerate(((1.76, 1), (1.90, 1))):
        z = rope(cx)
        path = [(cx, 0, z + 0.004), (cx + 0.004, 0.004, z - 0.12), (cx + 0.004, 0.008, z - 0.27), (cx + 0.020, 0.008, z - 0.325), (cx + 0.066, 0.004, z - 0.352), (cx + 0.112, 0.0, z - 0.360)]
        radii = [0.040, 0.039, 0.035, 0.041, 0.036, 0.022]
        leg = tube([(a, b, c) for a, b, c in path], radii, 9 if f else 5, "wool_rib", 3, name="sock")
        p.add(leg.scale(1, 0.45, 1))
        p.add(ball(0.030, (cx + 0.004, 0.004, z - 0.318), 8, 5, "wool", 1, name="heel").scale(1, 0.62, 1))
    p.add(pegs((-0.965, -0.535, -0.385, 0.085, 0.50, 0.74, 1.135, 1.565, 1.76, 1.90) if f else (), rope))
    p.parts = [q.at(0, -0.014, 0) for q in p.parts]
    p.colours({"check": "tomato", "apron": "bottle", "wool": "mustard"})


def bent(part, x0, x1, rope, long, down, seed, folds, wave):
    """Print that follows a hanging cloth."""
    t = down
    for i, (x, y, z) in enumerate(part.v):
        u = 0.5 + x / (x1 - x0)
        d = t * long - z
        s = d / long
        yy = wave * (0.25 + 0.75 * s) * math.sin(u * math.pi * 2 * folds / 2 + seed + 0.8 * s) + 0.035 * s * s * math.sin(seed * 1.7)
        part.v[i] = (x0 + (x1 - x0) * u, yy - 0.0040, rope(x0 + (x1 - x0) * u) - 0.02 * math.sin(math.pi * u) * (1 - s) - d)
    return part
