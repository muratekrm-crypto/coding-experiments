"""Dot's old fridge: one door, round shoulders, a chrome lever that falls shut with a clap. An Auklet, bought the year the pier was rebuilt.

Moving: `door` turns about its left edge, 0 is shut, -105 wide open; `handle` hangs on it and is pulled by up to 24 degrees.
"""
from furniture.common import *
from kit import *

BODY = 1                                       # colour slot
W, FLOOR = 0.740, 0.060                        # of the cabinet; how high it stands
FRONT = -0.165                                 # where the cabinet ends and the door begins


@piece("old_fridge", group="furniture", spec="furniture/cold:old_fridge", size=(W, 1.62, 0.50), tris=(3600, 520), stands="wall", loops=0.25)
def old_fridge(p):
    """The note on the door has been right for eleven years. Low on the left one sees where people followed it."""
    f = p.near
    half, top, back = W / 2, p.h, p.deep / 2
    n = 5 if f else 6
    outline = [(-half, FLOOR, 0.050), (half, FLOOR, 0.050), (half, top, 0.130), (-half, top, 0.130)]

    def upright(profile, mat, slot=0, **kw):
        """A profile (inwards from the outline, metres in front of y = 0) led round the outline of the front."""
        return ring(outline, profile, mat, slot, segs=n, **kw).turn("x", 90)
    e = -FRONT
    shape = [(0, -back), (0, e - 0.012), (0.004, e - 0.003), (0.013, e)] if f else [(0, -back), (0, e)]
    p.add(upright(shape, "enamel_milk", BODY, ranks=[1, 0, 0] if f else None, name="cabinet"))
    p.add(upright([(0.013, e), (0.046, e), (0.053, e - 0.004), (0.055, e - 0.012), (0.055, -0.205)] if f else [(0, e), (0.055, e), (0.055, -0.205)], "enamel_paper", ranks=[1, 0, 0, 1] if f else None, name="liner"))
    inner = [(-half + 0.050, FLOOR + 0.050), (half - 0.050, FLOOR + 0.050), (half - 0.050, top - 0.050), (-half + 0.050, top - 0.050)]
    p.add(decal([(x, 0.205, z) for x, z in inner], "front", "enamel_paper", name="liner_back"))
    # what stands on the floor: a dark plinth with slits, and feet
    p.add(block((-half + 0.045, half - 0.045), (FRONT + 0.020, back - 0.030), (0.014, FLOOR + 0.030), "steel_dark", hide="top back", name="plinth"))
    if f:
        for k in range(9):
            x = -0.20 + 0.05 * k
            p.add(decal([(x - 0.019, FRONT + 0.0195, 0.030), (x + 0.019, FRONT + 0.0195, 0.030), (x + 0.019, FRONT + 0.0195, 0.036), (x - 0.019, FRONT + 0.0195, 0.036)], "front", "enamel_ink", dim=0.3, name="slit"))
    for sx in (-1, 1):
        for sy, y in ((-1, FRONT + 0.050), (1, back - 0.060)):
            p.add(shell([(0.018, 0), (0.021, 0.004), (0.018, 0.012), (0.010, 0.016), (0.010, FLOOR)] if f else [(0.020, 0), (0.014, FLOOR)], 8, "rubber", at=(sx * (half - 0.075), y, 0), name="foot"))

    # inside: ribbed glass on chrome, a drawer, a lamp that has not burnt for a while
    wide = half - 0.0555
    for k, l in enumerate(p.spec["levels"]):
        z = l["y"]
        y0, y1 = -l["front"] - 0.004, 0.2045
        p.add(block((-wide + 0.004, wide - 0.004), (y0 + 0.003, y1), (z - 0.006, z), "glass_clear", hide="left right back" if f else "left right back front", name=f"shelf_{k}").paint(flags=GLASS))
        p.add(prism([(y0, z - 0.012), (y0 + 0.007, z - 0.012), (y0 + 0.007, z - 0.0062), (y0 + 0.0035, z - 0.0062), (y0 + 0.0035, z + 0.0015), (y0, z + 0.0015)] if f else [(y0, z - 0.012), (y0 + 0.006, z - 0.012), (y0 + 0.006, z), (y0, z)],
                    (-wide, wide), "x", "chrome", tags=None, end_tags=("left", "right"), hide=("left", "right"), name="trim"))
        p.socket(f"rail_{k}", (0, y0 - 0.0005, z - 0.005), 0, 0)
        if f:
            for s in (-1, 1):
                p.add(block((s * wide - 0.010, s * wide) if s > 0 else (-wide, -wide + 0.010), (y0 + 0.012, y1 - 0.02), (z - 0.014, z - 0.0062), "enamel_paper", 0, 0.002, ["bottom-left", "bottom-right"], hide=("right" if s > 0 else "left"), grain="y", name="ledge"))
    y = -0.118
    p.add(block((-wide + 0.012, wide - 0.012), (y, 0.200), (FLOOR + 0.062, 0.312), "enamel_milk", BODY, 0.008 if f else 0, ["front-top", "front-left", "front-right", "front-bottom"] if f else None, hide="back bottom", name="drawer"))
    if f:
        p.add(prism([(-0.070, 0.262, 0.010), (0.070, 0.262, 0.010), (0.070, 0.282, 0.010), (-0.070, 0.282, 0.010)], (y - 0.0035, y - 0.0003), "y", "chrome", bevel=(0, 0.002), hide=("end0",), name="pull"),
              decal([(-0.060, y - 0.0040, 0.266), (0.060, y - 0.0040, 0.266), (0.060, y - 0.0040, 0.276), (-0.060, y - 0.0040, 0.276)], "front", "enamel_ink", dim=0.3, name="pull"))
    p.add(shell([(0.034, 0), (0.034, 0.010), (0.024, 0.022), (0, 0.026)] if f else [(0.034, 0), (0, 0.026)], 14, "lamp_glass", far_segs=6, ranks=[1, 0, 0] if f else None, name="lamp").paint(flags=LAMP).turn("x", 90).at(0.0, 0.2045, 1.512))

    _door(p, n, half, top)
    p.colours({"body": "mint"})
    p.closeup(at=(0.16, FRONT - 0.06, 1.12), distance=0.95, yaw=26, pitch=10)
    wide_open = {"door": -100}
    p.view("open", at=(-0.10, 0, 0.82), distance=3.6, yaw=24, pitch=12, pose=wide_open)
    p.view("inside", at=(0.0, 0, 0.95), distance=1.5, yaw=16, pitch=14, pose=wide_open)
    p.view("note", at=(-0.14, FRONT - 0.06, 1.24), distance=0.6, yaw=-8, pitch=6, pose={})


def _door(p, n, half, top):
    f = p.near
    y0, y1 = FRONT - 0.0035, FRONT - 0.0600    # gap for the seal; the face of the door
    door = p.moving("door", pivot=(-half + 0.012, FRONT - 0.018, 0), axis=(0, 0, 1), limits=(-105, 0), shade_at=-100)
    outline = [(-half + 0.002, FLOOR + 0.004, 0.050), (half - 0.002, FLOOR + 0.004, 0.050), (half - 0.002, top - 0.002, 0.129), (-half + 0.002, top - 0.002, 0.129)]
    door.add(prism(outline, (y1, y0), "y", "enamel_milk", BODY, bevel=(0, 0.024 if f else 0.016), segs=4 if f else 1, round_segs=n, grain="x", name="door"))
    # the seal and the inner side, with a trough for eggs and one for bottles
    seal = ring(outline, [(0.018, -FRONT + 0.0036), (0.022, -FRONT + 0.0002), (0.034, -FRONT + 0.0002), (0.038, -FRONT + 0.0036)], "rubber", segs=n, name="seal").turn("x", 90)
    door.add(seal.flip() if f else None)
    a, b = half - 0.075, y0 + 0.0
    if f:
        door.add(prism([(-a, 0.140, 0.040), (a, 0.140, 0.040), (a, top - 0.080, 0.070), (-a, top - 0.080, 0.070)], (b, b + 0.0215), "y", "enamel_paper", bevel=(0.012, 0), segs=2, round_segs=3, hide=("end1",), name="inner"))
        for z, high, deep in ((0.420, 0.070, 0.062), (0.900, 0.045, 0.050), (1.280, 0.045, 0.050)):
            q = [(b + 0.021, z), (b + 0.021 + deep - 0.010, z), (b + 0.021 + deep, z + 0.010), (b + 0.021 + deep, z + high), (b + 0.021 + deep - 0.004, z + high), (b + 0.021 + deep - 0.004, z + 0.012), (b + 0.021 + deep - 0.012, z + 0.004), (b + 0.021, z + 0.004)]
            door.add(prism(q, (-a + 0.045, a - 0.045), "x", "enamel_paper", name="trough"))
            door.add(tube([(-a + 0.050, b + 0.021 + deep - 0.002, z + high + 0.016), (a - 0.050, b + 0.021 + deep - 0.002, z + high + 0.016)], 0.0030, 6, "chrome", name="rod"))
            for x in (-a + 0.055, a - 0.055):
                door.add(wire([(x, b + 0.021 + deep - 0.002, z + high - 0.002), (x, b + 0.021 + deep - 0.002, z + high + 0.016)], 0.0024, 5, "chrome", name="rod"))
    # hinges on the left
    for z in (0.300, 1.330):
        door.add(shell([(0, -0.032), (0.0085, -0.032), (0.0105, -0.029), (0.0105, 0.029), (0.0085, 0.032), (0, 0.032)] if f else [(0.0105, -0.032), (0.0105, 0.032)], 10, "chrome", far_segs=5, ranks=[1, 0, 1, 0, 1] if f else None, at=(-half + 0.0112, FRONT - 0.018, z), name="hinge"))

    # chrome: a wing across the door, the name, the lever
    y = y1 - 0.0004
    z = 1.352
    wing = [(-0.262, z - 0.0040, 0.003), (0.262, z - 0.0040, 0.003), (0.262, z + 0.0040, 0.003), (-0.262, z + 0.0040, 0.003)]
    door.add(prism(wing, (y - 0.0050, y + 0.0002), "y", "chrome", bevel=(0, 0.003), hide=("end0",), name="wing"))
    if f:
        door.add(prism([(-0.225, z - 0.0185, 0.002), (0.225, z - 0.0185, 0.002), (0.225, z - 0.0140, 0.002), (-0.225, z - 0.0140, 0.002)], (y - 0.0040, y + 0.0002), "y", "chrome", bevel=(0, 0.0016), hide=("end0",), name="wing"))
        door.add(letters("Auklet", 0, z + 0.036, y1, 0.040, "enamel_ink", face="caprasimo", raised=0.0035, fine=0.035))
        # a small bird that sits on the wing
        door.add(decal([(0.118, y1 - 0.0008, z + 0.0045), (0.150, y1 - 0.0008, z + 0.0045), (0.158, y1 - 0.0008, z + 0.018), (0.154, y1 - 0.0008, z + 0.033), (0.146, y1 - 0.0008, z + 0.040), (0.136, y1 - 0.0008, z + 0.038), (0.131, y1 - 0.0008, z + 0.030), (0.122, y1 - 0.0008, z + 0.021)], "front", "chrome", name="bird"),
                 decal([(0.154, y1 - 0.0010, z + 0.030), (0.169, y1 - 0.0010, z + 0.030), (0.154, y1 - 0.0010, z + 0.036)], "front", "enamel_tomato", name="beak"))
    else:
        door.add(decal([(-0.072, y1 - 0.0006, z + 0.022), (0.072, y1 - 0.0006, z + 0.022), (0.072, y1 - 0.0006, z + 0.050), (-0.072, y1 - 0.0006, z + 0.050)], "front", "enamel_ink", name="text"))
    x, z = 0.268, 1.075
    if f:
        door.add(prism([(x - 0.026, z - 0.085, 0.024), (x + 0.026, z - 0.085, 0.024), (x + 0.026, z + 0.055, 0.024), (x - 0.026, z + 0.055, 0.024)], (y1 - 0.0065, y1 + 0.0002), "y", "chrome", bevel=(0, 0.005), segs=2, round_segs=4, hide=("end0",), name="plate"))
        door.add(screws([(x, y1 - 0.0065, z - 0.072), (x, y1 - 0.0065, z + 0.042)], "front", 0.0050, "chrome"))
    else:
        door.add(block((x - 0.025, x + 0.025), (y1 - 0.006, y1), (z - 0.084, z + 0.054), "chrome", hide="back", name="plate"))
    lever = p.moving("handle", pivot=(x, y1 - 0.012, z), axis=(0, 0, 1), limits=(0, 24), parent="door", shade_at=0)
    if f:
        lever.add(shell([(0, -0.026), (0.0105, -0.026), (0.0125, -0.023), (0.0125, 0.023), (0.0105, 0.026), (0, 0.026)], 12, "chrome", at=(x, y1 - 0.0125, z), ranks=[1, 0, 1, 0, 1], name="knuckle"))
    # a flat, tapering lever that sweeps to the left and away from the door, with a black tip
    line, wide = spline([(x + 0.004, y1 - 0.0125), (x - 0.040, y1 - 0.0205), (x - 0.110, y1 - 0.0215), (x - 0.165, y1 - 0.0180)], [0.018, 0.0135, 0.0095, 0.0080], 2)
    m = len(line)
    rows = []
    for k in range(m):
        t = k / (m - 1)
        h = 0.0165 - 0.0050 * t
        w = wide[k] / 2
        (u, v) = line[k]
        rows.append([(u, v - w * 0.45, z - h), (u, v - w, z - h * 0.45), (u, v - w, z + h * 0.45), (u, v - w * 0.45, z + h), (u, v + w, z + h * 0.6), (u, v + w, z - h * 0.6), (u, v - w * 0.45, z - h)] if f else
                    [(u, v - w, z - h), (u, v - w, z + h), (u, v + w, z + h * 0.6), (u, v + w, z - h * 0.6), (u, v - w, z - h)])
    lever.add(surface(rows, "chrome", name="lever"))
    lever.add(prism([(q[1], q[2]) for q in rows[-1][:-1]][::-1], (rows[-1][0][0] - 0.012, rows[-1][0][0]), "x", "plastic_ink", name="tip"))
    if not f:
        return
    # the note, and what it has led to
    nx, nz = -0.185, 1.205
    note = [surface([[(u, -0.0006 - (0.006 if (v < -0.04 and u > 0.03) else 0.0012 if v < -0.04 else 0), v) for u in (-0.058, 0.0, 0.058)] for v in (-0.046, -0.010, 0.046)], "paper", name="note"),
            letters("No hum, no butter!", 0, 0.018, -0.0007, 0.0118, "enamel_navy", face="hand", fine=0.06),
            letters("kick it: low, left", -0.004, -0.008, -0.0007, 0.0100, "enamel_navy", face="hand", fine=0.07),
            decal([(-0.022, -0.0012, 0.036), (0.020, -0.0012, 0.034), (0.022, -0.0012, 0.054), (-0.020, -0.0012, 0.056)], "front", "enamel_butter", name="tape")]
    door.add([q.turn("y", 2.5).at(nx, y1, nz) for q in note])
    for u, v, a, long, wide in ((-0.255, 0.235, 24, 0.070, 0.0070), (-0.205, 0.205, 17, 0.055, 0.0050), (-0.268, 0.188, 30, 0.042, 0.0038), (-0.170, 0.248, 12, 0.034, 0.0030), (-0.150, 0.176, 21, 0.046, 0.0055)):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        door.add(brush([(u - c * long / 2, y1 - 0.0005, v - s * long / 2), (u, y1 - 0.0005, v - s * 0.002), (u + c * long / 2, y1 - 0.0005, v + s * long / 2)], [0.0006, wide, 0.0008], (0, -1, 0), "paint_umber", name="scuff"))
    door.add(_flake(-0.296, y1, 0.140))


def _flake(x, y, z):
    """Where the enamel has jumped off: an uneven island of iron."""
    pts = [(-0.012, -0.002), (-0.006, -0.008), (0.003, -0.006), (0.011, -0.009), (0.014, 0.000), (0.007, 0.006), (0.001, 0.010), (-0.007, 0.006)]
    return decal([(x + u * 1.2, y - 0.0007, z + v * 1.2) for u, v in pts], "front", "steel_dark", name="flake")
