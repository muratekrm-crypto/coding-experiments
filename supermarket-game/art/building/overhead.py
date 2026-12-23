"""What hangs high in the house: the hatch to the flat with its ladder."""
from furniture.common import *
from kit import *


@piece("roof_hatch", group="building", size=(0.86, 0.22, 0.86), tris=(900, 220), stands="ceiling", loops=0.3)
def roof_hatch(p):
    """Two boards in a frame. Dot lets a basket down through it, and that is how the post goes up. The ring is polished by its hook."""
    f, top = p.near, p.h
    p.add([frame_side.at(0, 0, top) for frame_side in _frame_of(0.43, 0.060, 0.020, f)])
    q = tongue_groove((-0.366, 0.366), (-0.366, 0.366), 4, (0.0, 0.014), "wood_paint_milk", 1, groove=0.010, name="boards", back=True)
    p.add(q.turn("x", 90).at(0, 0, top - 0.0145))
    if f:
        for x in (-0.24, 0.24):                    # two ledges
            p.add(block((x - 0.032, x + 0.032), (-0.340, 0.340), (top - 0.022, top - 0.007), "wood_paint_milk", 1, 0.004, ["bottom"], hide="top", grain="y", name="ledge"))
    p.add([hinge_.at(0, 0, 0) for hinge_ in ([block((x - 0.012, x + 0.012), (0.300, 0.400), (top - 0.0285, top - 0.020), "iron_old", 0, 0.002, hide="top", name="strap") for x in (-0.24, 0.24)] if f else [])])
    # ring and cord with a cotton reel at its end, low enough for a tall customer
    y = -0.270
    p.add(tube([(0.030 * math.cos(2 * math.pi * k / 10), y, top - 0.052 + 0.030 * math.sin(2 * math.pi * k / 10)) for k in range(10)], 0.0042, 5 if f else 3, "brass", closed=True, name="ring"))
    p.add(shell([(0.016, top - 0.024), (0.016, top - 0.018), (0.013, top - 0.008)], 10, "brass", at=(0, y, 0), far_segs=5, name="eye"))
    p.add(wire([(0, y, top - 0.080), (0.002, y, 0.040)], 0.0020, 4, "fabric_oat", name="cord"),
          shell([(0.0, 0.0), (0.014, 0.0), (0.015, 0.006), (0.008, 0.011), (0.008, 0.031), (0.015, 0.036), (0.014, 0.042), (0.0, 0.042)], 10, "wood_oak", at=(0.002, y, 0), far_segs=5, name="reel"))
    p.colours({"paint": "milk"})
    p.closeup(at=(0, y, top - 0.06), distance=0.9, yaw=-24, pitch=-28)


def _frame_of(half, wide, thick, f):
    """Four boards around the opening, mitred, below the plaster."""
    out = []
    for k in range(4):
        q = [(-half, half), (half, half), (half - wide, half - wide), (-half + wide, half - wide)]
        out.append(prism(q[::-1], (-thick, 0.0), "z", "wood_paint_milk", 1, bevel=(0.004, 0) if f else 0, hide=("end1",), name="frame").turn("z", 90 * k))
    return out


@piece("wall_ladder", group="building", size=(2.36, 0.46, 0.105), tris=(1300, 320), stands="hung", loops=0.3)
def wall_ladder(p):
    """It hangs over the racks on two iron arms. The third rung is newer than the others."""
    f, back = p.near, p.d.wall
    y0, y1 = back - 0.074, back - 0.026
    for z0, z1 in ((0.040, 0.094), (0.400, 0.454)):
        p.add(block((-1.18, 1.18), (y0, y1), (z0, z1), "wood_pine", 0, 0.007 if f else 0, grain="x", name="rail"))
    for k in range(8):
        x = -1.03 + k * 0.294
        p.add(tube([(x, (y0 + y1) / 2, 0.090), (x, (y0 + y1) / 2, 0.404)], 0.0155, 8 if f else 5, "wood_oak" if k == 2 else "wood_pine", caps=False, name="rung"))
        if f and k in (0, 4, 7):
            p.add(tube([(x, (y0 + y1) / 2, 0.455), (x, (y0 + y1) / 2, 0.4565)], 0.006, 6, "wood_oak", name="wedge"))
    for x in (-0.78, 0.76):
        p.add(tube(bend([(x, back, 0.020), (x, back - 0.080, 0.020), (x, back - 0.0985, 0.060)], 0.02, 2) if f else [(x, back, 0.020), (x, back - 0.080, 0.020), (x, back - 0.0985, 0.060)], 0.0065, 6 if f else 4, "iron_old", name="arm"),
              block((x - 0.020, x + 0.020), (back - 0.005, back), (0.0, 0.120), "iron_old", 0, 0.002 if f else 0, hide="back", name="shoe"))
        if f:
            p.add(screws([(x, back - 0.005, 0.105)], "front", 0.0055, "steel"))
    # a tin of paint has dripped on it, in the mint of the shelves
    if f:
        for x, s in ((0.46, 0.017), (0.52, 0.010), (0.435, 0.007)):
            p.add(flake((x, y0 - 0.0004, 0.426), s, "front", "enamel_mint", int(s * 1000)))
    p.closeup(at=(-0.6, y0, 0.24), distance=1.1, yaw=24, pitch=-10)


@piece("lamp_rose", group="building", size=(0.18, 0.016, 0.18), tris=(230, 80), stands="ceiling", shaded=False, loops=0)
def lamp_rose(p):
    """A turned disc of oak under every lamp: the joist is never where the light is wanted."""
    f, top = p.near, p.h
    p.add(shell([(0.0, 0.0), (0.070, 0.0), (0.077, 0.003), (0.079, 0.007), (0.086, 0.009), (0.090, 0.013), (0.090, top)] if f else [(0.0, 0.0), (0.077, 0.001), (0.090, 0.011), (0.090, top)], 20, "wood_beam", far_segs=10, name="rose"))


@piece("sign_batten", group="building", size=(0.92, 0.034, 0.09), tris=(260, 60), stands="ceiling", shaded=False, loops=0)
def sign_batten(p):
    """A lath screwed to two joists, for what hangs from two hooks."""
    f, top = p.near, p.h
    p.add(block((-0.46, 0.46), (-0.045, 0.045), (0.0, top), "wood_beam", 0, 0.008 if f else 0, ["bottom"], hide="top", grain="x", name="batten"))
    if f:
        for x in (-0.42, 0.42):
            for y in (-0.022, 0.022):
                p.add(shell([(0.0, -0.0016), (0.0040, -0.0012), (0.0065, 0.0)], 8, "brass", at=(x, y, 0), name="screw"))
