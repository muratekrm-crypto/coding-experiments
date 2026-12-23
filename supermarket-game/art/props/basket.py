from furniture.common import *
from kit import *
from kit.shapes import bend

W, D, H = 0.420, 0.300, 0.200              # as in furniture/display/basket_stack.py, where they wait by the door
SLIM = 0.86                                # the floor against the rim
R = 0.055
THIN = 0.0016
COLOUR = 1
PIVOT, LONG = H - 0.012, 0.150             # the handles turn here, and are so long


@piece("basket", group="carried", size=(0.435, 0.3475, 0.300), tris=(2800, 860))
def basket(p):
    """One of Dot's wire baskets, as it hangs on an arm. Value 0 of its handles is up; they fold outwards over the long sides."""
    f = p.near

    def line(k):
        """Outline of the basket k (0 at the rim, 1 at the floor)."""
        s = 1 - (1 - SLIM) * k
        x, y = W / 2 * s, D / 2 * s
        return [(-x, -y, R), (x, -y, R), (x, y, R), (-x, y, R)]

    rim = [(0.0005, H - 0.0045), (0, H - 0.0010), (0.0020, H), (0.0065, H), (0.0075, H - 0.0045)] if f else [(0, H - 0.0045), (0.0010, H), (0.0070, H), (0.0070, H - 0.0045)]
    part = ring(line(0), rim, "enamel_milk", COLOUR, segs=4, ranks=[1] * len(rim) if f else None, closed=True, name="rim")
    for face in part.f if f else ():
        face.sg = 7
    p.add(part)

    for t in (0.11, 0.35, 0.65):                # round the sides
        p.add(_hoop(line(t), H * (1 - t)))
    for k in range(7):                                                  # and from rim to rim under the floor
        _bow(p, (W / 2 - R) * (k / 3 - 1), across=True)
    for k in range(5):
        _bow(p, (D / 2 - R) * (k / 2 - 1), across=False)
    p.add(_hoop([(x * 0.985, y * 0.985, r) for x, y, r in line(1)], THIN * 3.2, 1.5))

    for name, s, limits in (("front", -1, (0, 88)), ("back", 1, (-88, 0))):
        m = p.moving(name, (0, s * 0.012, PIVOT), (1, 0, 0), limits)
        x, y, top = W / 2 + 0.002, s * 0.012, PIVOT + LONG
        path = [(-x, y, PIVOT), (-x, y, PIVOT + 0.055), (-0.140, y, top), (0.140, y, top), (x, y, PIVOT + 0.055), (x, y, PIVOT)]
        m.add(wire(bend(path, [0.02, 0.03, 0.03, 0.02], 2), 0.0026, 5, far_sides=3, name="bail"))
        a, r = 0.060, 0.0095
        profile = [(0.003, -a), (r * 0.9, -a + 0.002), (r, 0), (r * 0.9, a - 0.002), (0.003, a)] if f else [(r, -a), (r, a)]
        m.add(shell(profile, 8, "enamel_milk", COLOUR, axis="x", at=(0, y, top), ranks=[0, 1, 1, 0] if f else None, grain="along", far_segs=6, name="grip"))
        if f:
            for side in (-1, 1):
                m.add(ball(0.0050, (side * x, y, PIVOT), 6, 3, "steel", name="eye"))
    y, z = -D / 2 * (1 - (1 - SLIM) * 0.5) - 0.0050, H * 0.5              # a tag of enamel, wired to the front
    p.add(plate(rect((-0.062, 0.062), (z - 0.013, z + 0.013), 0.005, 3), 0.0025, "y", y, "enamel_milk", bevel=0.0010 if f else 0, name="tag"))
    p.add(letters("please bring me back", 0, z, y, 0.0080, "enamel_ink", width=0.106, fine=0.08))

    p.socket("hang", (0, 0, PIVOT + LONG - 0.0095))
    p.socket("inside", (0, 0, THIN * 4))
    p.colours({"basket": "tomato"})
    p.closeup(at=(0.05, -0.10, 0.17), distance=0.62, yaw=24, pitch=32)
    p.view("folded", at=(0, 0, 0.12), distance=0.95, yaw=-30, pitch=30, pose={"front": 88, "back": -88})
    p.view("inside", at=(0, 0, 0.05), distance=0.75, yaw=15, pitch=68)


def _hoop(outline, z, thick=1.0):
    """A wire round the basket."""
    r = THIN * thick
    if near():
        return ring(outline, [(0, z - r), (-r, z), (0, z + r), (r, z)], "steel", segs=4, closed=True, name="hoop")
    return ring(outline, [(r, z - r * 0.9), (-r, z), (r, z + r * 0.9)], "steel", segs=4, closed=True, name="hoop")


def _bow(p, at, across):
    """One wire that runs down a side, under the floor and up again."""
    half = (D if across else W) / 2 - 0.0035
    low = THIN if across else THIN * 3
    points = [(-half, H - 0.003), (-half * SLIM, low), (half * SLIM, low), (half, H - 0.003)]
    path = [(at * (1 if z > 0.1 else SLIM), q, z) if across else (q, at * (1 if z > 0.1 else SLIM), z) for q, z in points]
    p.add(wire(bend(path, 0.022, 2) if near() else path, THIN, 4, far_sides=3, name="wire"))
