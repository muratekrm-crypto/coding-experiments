"""Aunt Dot's geraniums, on the sill of the flat. She waters them at noon, and whoever stands below the window then knows it."""
import random

from furniture.common import *
from kit import *

FLOWER = 2                                     # colour slots: 1 is the box


@piece("flower_box", group="building", size=(0.912, 0.42, 0.244), tris=(3600, 700), stands="floor", loops=0.1)
def flower_box(p):
    f = p.near
    rng = random.Random(5)
    w, d, h = 0.455, 0.085, 0.165
    # five boards, held by a nailed batten at both ends
    p.add(block((-w, w), (-d, -d + 0.018), (0.018, h), "wood_paint_milk", 1, 0.005 if f else 0, ["front", "top"], hide="", grain="x", name="front"),
          block((-w, w), (d - 0.018, d), (0.018, h), "wood_paint_milk", 1, 0.004 if f else 0, ["top"], grain="x", name="back"),
          block((-w, w), (-d + 0.018, d - 0.018), (0.018, h - 0.030), "soil", 0, hide="front back bottom", name="soil"))
    for s in (-1, 1):
        x = s * (w - 0.009)
        p.add(block((x - 0.009, x + 0.009), (-d + 0.018, d - 0.018), (0.018, h), "wood_paint_milk", 1, 0.003 if f else 0, ["top"], hide="front back", grain="y", name="end"),
              block((s * 0.33 - 0.022, s * 0.33 + 0.022), (-d, d), (0.0, 0.0185), "wood_paint_milk", 1, 0.003 if f else 0, ["bottom", "front"], hide="top", grain="y", name="foot"))

    def leaf(x, y, z, r, tip, side, turn, mat="leaf_dark"):
        """Round, folded a little along its middle, seen from both sides. tip: how far it leans to the street, side: to the left or right, in radians."""
        n = 7 if f else 4
        points = []
        for k in range(n):
            a, b = r * math.cos(2 * math.pi * k / n + turn), r * math.sin(2 * math.pi * k / n + turn)
            c = 0.2 * abs(b)
            a, c = a * math.cos(side) + c * math.sin(side), c * math.cos(side) - a * math.sin(side)
            b, c = b * math.cos(tip) - c * math.sin(tip), c * math.cos(tip) + b * math.sin(tip)
            points.append((x + a, max(-0.121, min(0.121, y + b)), z + c))
        for k in range(1, n - 1):
            q = [points[0], points[k], points[k + 1]]
            p.add(decal(q, "top", mat, name="leaf"))
            if f:
                p.add(decal(q[::-1], "bottom", mat, dim=0.6, name="under"))
    count = 96 if f else 56
    for i in range(count):
        x = -0.42 + 0.84 * ((i * 0.618) % 1.0)
        # Rows from the back, where they stand high, to the front, where they hang over the edge of the box.
        t = (i % 8) / 7
        y = 0.092 - 0.190 * t
        z = h + 0.105 - 0.125 * t * t + rng.uniform(-0.016, 0.016)
        r = rng.uniform(0.026, 0.037) * (1 if f else 1.25)
        leaf(x, y, z, r, 0.35 + 0.85 * t + rng.uniform(-0.2, 0.2), rng.uniform(-0.4, 0.4), rng.uniform(0, 6.28), ("enamel_bottle", "leaf_dark", "leaf_dark")[(i * 5) % 3] if f else "leaf_dark")
    # umbels on straight stems, some still in bud, and one that has dropped its petals
    stems = [(-0.39, -0.055, 0.365), (-0.30, 0.020, 0.395), (-0.17, -0.070, 0.345), (-0.05, 0.010, 0.400), (0.08, -0.060, 0.372), (0.21, 0.025, 0.388), (0.31, -0.065, 0.350), (0.39, -0.010, 0.380)]
    for k, (x, y, z) in enumerate(stems):
        p.add(wire([(x * 0.98, y * 0.4, h - 0.030), (x, y, z - 0.012)], 0.0022, 4 if f else 3, "enamel_mint", name="stem"))
        size = 0.030 if k != 4 else 0.015
        n = (11 if k != 4 else 5) if f else 1
        if not f:
            p.add(ball(size, (x, y, z - 0.006), 6, 3, "enamel_tomato", FLOWER, name="flower"))
            continue
        for i in range(n):                     # a ball of small flowers
            a, up = i * 2.39996, 1 - 1.25 * (i + 0.5) / n
            side = math.sqrt(max(0, 1 - up * up))
            p.add(ball(size * 0.46, (x + size * 0.72 * side * math.cos(a), y + size * 0.72 * side * math.sin(a), z - 0.010 + size * 0.62 * up), 5, 3, "enamel_tomato", FLOWER, name="flower"))
    p.colours({"box": "teal", "flower": "tomato"})
    p.closeup(at=(-0.2, -0.05, 0.26), distance=0.8, yaw=-24, pitch=12)
