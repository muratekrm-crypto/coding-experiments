"""The high shelf itself: a plank, and the iron it lies on. The plank stretches with `long`, so it has nothing on it that would show it."""
from furniture.common import *
from kit import *

DEEP = 0.38


@piece("keep_plank", group="building", size=(1.0, 0.028, 0.38), tris=(140, 30), stands="free", loops=0.03)
def keep_plank(p):
    """Two boards of oak side by side, waxed once, dusted never. It stands on z = 0, and what is on it on z = 0.028."""
    f, t = p.near, 0.028
    for a, b, s in ((-DEEP / 2, 0.018, 1), (0.021, DEEP / 2, 0)):
        p.add(block((-0.5, 0.5), (a, b), (0, t), "wood_oak", bevel=0.004 if f else 0, edges="front top" if s and f else None, name="plank"))
    p.colours({})


@piece("keep_bracket", group="building", size=(0.029, 0.200, 0.222), tris=(480, 140), stands="hung", loops=0.03)
def keep_bracket(p):
    """Cast iron with one curl, as the smith on the quay made them by the dozen. The board lies on it, its back is the wall."""
    f = p.near
    y, h = 0.111, 0.200
    b = y - 0.222
    p.add(block((-0.0145, 0.0145), (b, y), (h - 0.0065, h), "wood_paint_milk", 1, bevel=0.0015 if f else 0, name="arm"),
          block((-0.0145, 0.0145), (y - 0.0065, y), (0, h - 0.0065), "wood_paint_milk", 1, bevel=0.0015 if f else 0, hide="top", name="leg"))
    line = [(y - 0.006, 0.020), (y - 0.040, 0.052), (y - 0.084, 0.118), (y - 0.150, 0.166), (b + 0.026, h - 0.010)]
    p.add(casting(line, [0.011, 0.012, 0.013, 0.012, 0.009], (-0.0055, 0.0055), "x", "wood_paint_milk", 1, between=3, bevel=0.0018, name="brace"))
    curl = [(y - 0.052 + r * math.cos(a), 0.146 + r * math.sin(a)) for a, r in [(math.radians(-150 + 48 * k), 0.034 - 0.0028 * k) for k in range(9)]]
    p.add(casting(curl, [0.009 - 0.0036 * k / len(curl) for k in range(len(curl))], (-0.0045, 0.0045), "x", "wood_paint_milk", 1, between=2, bevel=0, name="curl"))
    if f:
        p.add(screws([(0, y - 0.0066, 0.010), (0, y - 0.0066, 0.100)], "front", 0.0052, "wood_paint_milk"))
    p.colours({"iron": "bottle"})
