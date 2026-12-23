"""The doors of the back room: one to the yard, with pressed glass, and one of boards behind which the stairs go up to the flat."""
from furniture.common import *
from kit import *
from shop_door import _frame

PAINT = "wood_paint_milk"


def _leaf(door, x0, x1, z0, z1, y0, y1, rails, f):
    """Stiles and rails; what lies between them is up to the door."""
    stile = 0.105
    for s in ((x0, x0 + stile), (x1 - stile, x1)):
        door.add(block(s, (y0, y1), (z0, z1), PAINT, 1, 0.004 if f else 0, name="stile"))
    for r in rails:
        # they reach into the stiles, or daylight would shine through the soft edge between them
        door.add(block((x0 + stile - 0.006, x1 - stile + 0.006), (y0, y1), r, PAINT, 1, 0.003 if f else 0, ["bottom", "top"], hide="left right", name="rail"))
    return x0 + stile, x1 - stile


@piece("back_door", group="building", size=(1.0, 2.1, 0.14), tris=(2600, 620), overhang=0.12, stands="opening")
def back_door(p):
    """To the yard. The bins, the boiler and the cat use it. The street of the house is behind it, so the yard is in front (-y)."""
    f, w, h, d = p.near, p.w, p.h, p.deep
    jamb, head = 0.066, 0.066
    p.add(_frame(w, h, d, jamb, head))
    x0, x1, z0, z1 = -w / 2 + jamb + 0.003, w / 2 - jamb - 0.003, 0.014, h - head - 0.003
    y0, y1 = -0.012, 0.034
    door = p.moving("door", (x1 - 0.004, y1 + 0.004, 0), (0, 0, -1), (0, 100))
    lock, low, bar = (0.86, 0.98), 0.22, 1.50
    a, b = _leaf(door, x0, x1, z0, z1, y0, y1, ((z0, low), lock, (z1 - 0.105, z1)), f)
    mid, ceil = (y0 + y1) / 2, z1 - 0.105
    door.add(block((a, b), (mid - 0.015, mid + 0.015), (bar - 0.012, bar + 0.012), PAINT, 1, 0.005 if f else 0, hide="left right", name="bar"),
             block((-0.012, 0.012), (mid - 0.015, mid + 0.015), (lock[1], bar - 0.012), PAINT, 1, 0.005 if f else 0, hide="top bottom", name="bar"),
             block((-0.012, 0.012), (mid - 0.015, mid + 0.015), (bar + 0.012, ceil), PAINT, 1, 0.005 if f else 0, hide="top bottom", name="bar"))
    # four panes of pressed glass; one is plain, since a football
    for x in ((a, -0.012), (0.012, b)):
        for z in ((lock[1], bar - 0.012), (bar + 0.012, ceil)):
            mat = "glass_clear" if x[0] > 0 and z[0] < 1.2 else "glass_frost"
            q = [(x[0], z[0]), (x[1], z[0]), (x[1], z[1]), (x[0], z[1])]
            door.add([decal([(u, mid + s * 0.0025, v) for u, v in q], "front" if s < 0 else "back", mat, flags=GLASS, name="glass") for s in (-1, 1)])
    # boards below
    for s, way in ((y0 + 0.010, 0), (y1 - 0.010, 180)):
        q = tongue_groove((a, b), (low, lock[0]), 6, (s, s + 0.012), PAINT, 1, name="boards", back=False) if way == 0 else \
            tongue_groove((a, b), (low, lock[0]), 6, (-s, -s + 0.012), PAINT, 1, name="boards", back=False).turn("z", 180)
        door.add(q)
    # a bolt that needs a shove, and a thumb latch polished by it
    if f:
        door.add([plate(rect((x0 + 0.020, x0 + 0.075), (0.880, 0.965), 0.006, 1), 0.003, "y", -y1 - 0.003, "iron_old", hide=("back",), name="lock").turn("z", 180).at(2 * (x0 + 0.0475), 0, 0)])
    hx = x0 + 0.052
    for s in (-1, 1):
        face = y0 if s < 0 else y1
        door.add(ball(0.024, (hx, face + s * 0.045, 1.02), 12 if f else 7, 6 if f else 3, "ceramic", name="knob"),
                 tube([(hx, face, 1.02), (hx, face + s * 0.030, 1.02)], 0.009, 8 if f else 4, "brass", name="neck"))
    door.add(tube([(x0 + 0.018, y1 + 0.012, 1.600), (x0 + 0.018, y1 + 0.012, 1.780)], 0.0065, 7 if f else 4, "iron_old", name="bolt"))
    if f:
        door.add([block((x0 + 0.004, x0 + 0.034), (y1, y1 + 0.020), (z, z + 0.018), "iron_old", 0, 0.002, name="guide") for z in (1.615, 1.745)],
                 ball(0.008, (x0 + 0.018, y1 + 0.022, 1.690), 7, 4, "iron_old", name="thumb"))
        p.add([hinge((x1 + 0.0015, y1, z), 0.09, 0.024, "brass", "back") for z in (0.25, 1.05, 1.80)])
    p.colours({"paint": "bottle"})
    p.closeup(at=(-0.20, y1, 1.15), distance=1.2, yaw=156, pitch=8)
    p.view("from inside", at=(0, 0, h / 2), distance=4.4, yaw=160, pitch=6)


@piece("stairs_door", group="building", size=(1.0, 2.1, 0.14), tris=(2000, 460), overhang=0.12, stands="opening")
def stairs_door(p):
    """To the stairs. It was never quite as long as its frame, so in the evening one sees whether Dot is still up.

    Boards on the side of the stairs (-y), and seen from the back room (+y) the ledges and the brace that hold them.
    """
    f, w, h, d = p.near, p.w, p.h, p.deep
    jamb, head = 0.066, 0.066
    p.add(_frame(w, h, d, jamb, head))
    x0, x1, z0, z1 = -w / 2 + jamb + 0.003, w / 2 - jamb - 0.003, 0.034, h - head - 0.003
    y0, y1 = -0.012, 0.014
    door = p.moving("door", (x1 - 0.004, y1 + 0.022, 0), (0, 0, -1), (0, 100))
    n = 7
    for k in range(n):
        a, b = x0 + (x1 - x0) * k / n, x0 + (x1 - x0) * (k + 1) / n
        door.add(block((a + 0.0012, b - 0.0012), (y0, y1), (z0 + (0.004 if k == 4 else 0), z1), PAINT, 1, 0.004 if f else 0.003, ["back-left", "back-right", "front-left", "front-right"], hide="" if f else "bottom", grain="z", name="board"))
    # ledges and a brace towards the room
    t = 0.022
    for z in (0.20, 1.02, 1.78):
        door.add(block((x0 + 0.020, x1 - 0.020), (y1 - 0.001, y1 + t), (z, z + 0.120), PAINT, 1, 0.004 if f else 0, hide="front", grain="x", name="ledge"))
    for z in (0.32, 1.14):
        run = [(x1 - 0.060, z), (x1 - 0.170, z), (x0 + 0.060, z + (0.70 if z < 1 else 0.64)), (x0 + 0.170, z + (0.70 if z < 1 else 0.64))]
        q = [run[0], run[3], run[2], run[1]]
        area = sum(q[i - 1][0] * q[i][1] - q[i][0] * q[i - 1][1] for i in range(4))
        door.add(prism(q if area > 0 else q[::-1], (y1 - 0.001, y1 + t), "y", PAINT, 1, hide=("end0",), name="brace"))
    # what shines through under it while there is light in the flat
    p.add(decal([(x0, 0.0, 0.0115), (x1, 0.0, 0.0115), (x1, 0.0, z0 + 0.003), (x0, 0.0, z0 + 0.003)][::-1], "back", "lamp_glass", flags=LAMP, name="light"))
    hx = x0 + 0.050
    door.add(plate(rect((hx - 0.016, hx + 0.016), (0.985, 1.115), 0.010, 2), 0.004, "y", -(y1 + t) - 0.003, "iron_old", hide=("back",), name="plate").turn("z", 180).at(2 * hx, 0, 0),
             tube([(hx, y1 + t + 0.004, 1.095), (hx, y1 + t + 0.036, 1.085), (hx, y1 + t + 0.040, 1.045), (hx, y1 + t + 0.004, 1.005)], 0.0058, 7 if f else 4, "iron_old", caps=False, name="pull"),
             block((hx - 0.055, hx + 0.050), (y1 + t + 0.002, y1 + t + 0.010), (1.150, 1.170), "iron_old", 0, 0.002 if f else 0, name="latch"))
    if f:
        p.add([hinge((x1 + 0.0015, y1 + t, z), 0.09, 0.024, "iron_old", "back") for z in (0.26, 1.08, 1.84)])
        # a horseshoe nailed on the wrong way up. The luck has run out, says Dot, and it has a hole in it anyway
        shoe = [(0.190 + 0.030 * math.cos(math.radians(a)) * 1.25, 1.600 + 0.036 * math.sin(math.radians(a)) * 1.25) for a in range(200, -21, -20)]
        door.add(tube([(u, y1 + 0.004, v) for u, v in shoe], 0.0072, 6, "iron_old", name="shoe"))
    p.colours({"paint": "milk"})
    p.closeup(at=(-0.25, y1, 1.10), distance=1.2, yaw=156, pitch=8)
    p.view("from the room", at=(0, 0, h / 2), distance=4.4, yaw=160, pitch=6)
