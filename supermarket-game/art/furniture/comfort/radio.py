"""Dot's radio, a Sanderling. It has stood next to the till since the year they put the orange lamps up and has never been off for a whole day.

Moving parts: `pointer` (0 to 270 degrees over the dial), `tune` (the big knob, turns with it), `volume` (0 to 270), `keys_on` (pressed: 4 mm).
Socket `speaker`: where the sound comes out. The dial glows with the piece. Dot marked the one station that matters with a corner of a paper bag.
"""
from furniture.common import *
from kit import *

W, H, D = 0.150, 0.186, 0.060                  # half the width, height of the case, half its depth
DIAL = (0.0760, 0.1040)                        # x, z
R = 0.0520
SWEEP = 135                                    # the pointer goes this far to both sides of straight up


def front(q, y):
    """Drawn lying down (x, z as y, towards the viewer as z), put upright with its face to -y."""
    return q.turn("x", 90).at(0, y, 0)


def on_dial(a, r):
    a = math.radians(a)
    return DIAL[0] + r * math.sin(a), DIAL[1] + r * math.cos(a)


@piece("radio", group="furniture", size=(0.300, 0.3634, 0.1336), tris=(3700, 520), stands="free", loops=0.25)
def radio(p):
    s = Set(p, (0, 0.007, 0), 0)                # the knobs stand out in front
    cream, orange = "plastic_cream", "plastic_apricot"
    z0 = 0.006
    case = rect((-W, W), (z0, H), 0.046, 5)
    prof = [(0.018, -D + 0.005), (0.016, -D), (0.010, -D + 0.0008), (0.003, -D + 0.006), (0, -D + 0.015), (0, D - 0.015), (0.003, D - 0.006), (0.010, D - 0.0008), (0.0155, D), (0.0175, D - 0.0045)]
    if not p.near:
        prof = [(0.018, -D), (0, -D + 0.008), (0, D - 0.008), (0.0175, D)]
    s.add(front(ring(case, prof, cream, ranks=[0, 0, 0, 0, 1, 0, 0, 0, 0] if p.near else [1, 1, 1], segs=5, name="case"), 0))
    inner = rect((-W + 0.017, W - 0.017), (z0 + 0.017, H - 0.017), 0.030, 5)
    y = -D + 0.0045
    s.add(plate(inner, 0.002, "y", y, orange, hide=("back",) + tuple(f"s{k}" for k in range(4)), name="face"))
    for x in (-0.105, 0.105):
        for d in (-0.035, 0.035):
            s.add(shell([(0.010, 0), (0.0115, 0.002), (0.0115, 0.008)], 8, "rubber", at=(x, d, 0), name="foot"))
    _speaker(s, y, cream)
    _dial(s, y, cream, orange)
    _keys(s, y, cream)
    _top(s, cream, orange)
    _back(s, cream, orange)
    p.colours({})
    p.closeup(at=(0.0, -0.06, 0.10), distance=0.62, yaw=-16, pitch=14)
    p.view("back", at=(0, 0, 0.13), distance=1.05, yaw=155, pitch=16)


def _speaker(p, y, cream):
    """Brown cloth behind four bars, a little darker where fingers have pushed it straight."""
    x, z = (-0.126, 0.012), (0.052, 0.163)
    out = rect(x, z, 0.022, 4)
    if p.near:
        p.add(front(ring(out, [(-0.0005, 0), (-0.0005, 0.0025), (0.002, 0.004), (0.0045, 0.0035), (0.0062, 0.0004)], cream, ranks=[1, 0, 0, 1], segs=4, name="cloth_rim"), y))
    p.socket("speaker", (sum(x) / 2, y - 0.006, sum(z) / 2), 0, 0)
    field = rect((x[0] + 0.005, x[1] - 0.005), (z[0] + 0.005, z[1] - 0.005), 0.018, 4)
    p.add(plate(field, 0.0006, "y", y - 0.0008, "fabric_cocoa", hide=("back", "s0", "s1", "s2", "s3"), name="cloth"))
    if not p.near:
        return
    for k in range(4):
        h = 0.0735 + 0.0227 * k
        p.add(block((x[0] + 0.006, x[1] - 0.006), (y - 0.0052, y - 0.0012), (h - 0.0024, h + 0.0024), cream, bevel=0.0018, edges="front", hide="left right back", name="bar"))
    # the bird of the maker, running
    bx, bz, f = x[0] + 0.031, z[0] + 0.027, y - 0.0062
    body = [(-0.0135, 0.0010), (-0.0060, -0.0040), (0.0035, -0.0040), (0.0090, 0.0010), (0.0120, 0.0055), (0.0215, 0.0040), (0.0130, 0.0095), (0.0085, 0.0105), (0.0045, 0.0060), (-0.0050, 0.0050)]
    p.add(plate([(bx + u, bz + v) for u, v in body], 0.0012, "y", f - 0.0012, "brass", name="bird"))
    for u, k in ((-0.001, -0.005), (0.004, 0.004)):
        p.add(strip([(bx + u, f - 0.0008, bz - 0.0035), (bx + u + k * 0.6, f - 0.0008, bz - 0.009), (bx + u + k, f - 0.0008, bz - 0.0145)], 0.0011, (0, -1, 0), "brass", name="leg"))


def _dial(p, y, cream, orange):
    n = 28
    c = DIAL
    p.add(facing(shell([(R + 0.0062, 0), (R + 0.0062, 0.0050), (R + 0.0042, 0.0072), (R + 0.0008, 0.0066), (R - 0.0012, 0.0010)] if p.near else [(R + 0.006, 0), (R + 0.004, 0.007), (R - 0.001, 0.001)],
                       n, "chrome", ranks=[1, 0, 0, 1] if p.near else [1, 1], name="dial_rim")).at(c[0], y, c[1]))
    glow = facing(shell([(R - 0.001, 0.0012), (0, 0.0012)], n, "glow_amber", name="dial")).at(c[0], y, c[1])
    p.add(glow.paint(flags=LAMP))
    f = y - 0.0017
    if p.near:
        for k in range(28):
            a = -SWEEP + 2 * SWEEP * k / 27
            big = k % 3 == 0
            q0, q1 = on_dial(a, R - (0.0100 if big else 0.0070)), on_dial(a, R - 0.0036)
            p.add(strip([(q0[0], f, q0[1]), (q1[0], f, q1[1])], 0.0013 if big else 0.0008, (0, -1, 0), "enamel_ink", name="mark"))
        for k, word in enumerate(("88", "92", "96", "100", "104", "108")):
            q = on_dial(-SWEEP + 54 * k, R - 0.0170)
            p.add(letters(word, q[0], q[1], f, 0.0074, "enamel_ink", face="grotesk", fine=0.05))
        p.add(letters("FM", c[0], c[1] - 0.0330, f, 0.0070, "enamel_tomato", fine=0.05))
        # 97.4: a corner torn from a paper bag, and an arrow in pencil
        u = on_dial(27, R + 0.0085)
        note = [(-0.011, -0.0040), (0.010, -0.0062), (0.0125, 0.0045), (0.0040, 0.0062), (0.0010, 0.0050), (-0.0095, 0.0066)]
        t = math.radians(-27)
        spin = lambda q: (u[0] + q[0] * math.cos(t) - q[1] * math.sin(t), y - 0.0078, u[1] + q[0] * math.sin(t) + q[1] * math.cos(t))
        p.add(decal([spin(q) for q in note], "front", "card", name="note"))
        dart = [(-0.0030, 0.0026), (0.0, -0.0042), (0.0034, 0.0030), (0.0, 0.0010)]
        p.add(decal([(q[0], q[1] - 0.0003, q[2]) for q in map(spin, dart)], "front", "enamel_ink", name="arrow"))
    o = (c[0], f - 0.0012, c[1])
    m = p.moving("pointer", o, (0, 1, 0), (0, 2 * SWEEP))
    tip = plate([(-0.0016, 0.010), (0.0016, 0.010), (0.0009, R - 0.0042), (-0.0009, R - 0.0042)], 0.0009, "y", o[1] - 0.0009, "enamel_tomato", name="pointer")
    m.add(tip.at(c[0], 0, c[1]).turn("y", -SWEEP, o))
    p.add(facing(shell([(0.0235, 0.001), (0.0235, 0.0045), (0.0205, 0.0050)], n - 6, cream, ranks=[1, 1], name="dial_hub")).at(c[0], y, c[1]))
    k_ = p.moving("tune", o, (0, 1, 0), (0, 2 * SWEEP))
    k_.add(_knob(0.0195, 0.0150, orange, p.near).at(c[0], y - 0.0030, c[1]))
    v = (-0.1050, 0.0340)
    p.add(facing(shell([(0.0125, 0), (0.0125, 0.0012), (0, 0.0012)], 14, cream, ranks=[1, 1], name="volume_plate")).at(v[0], y, v[1]))
    m = p.moving("volume", (v[0], y, v[1]), (0, 1, 0), (0, 2 * SWEEP))
    m.add(_knob(0.0098, 0.0110, cream, p.near).at(v[0], y - 0.0008, v[1]))


def _knob(r, deep, mat, fine):
    """A turned knob with a grip across it and a line that shows where it stands."""
    if not fine:
        return _Several([facing(shell([(r, 0), (r * 0.9, deep), (0, deep)], 12, mat, name="knob"))])
    body = facing(shell([(r, 0), (r, deep * 0.30), (r * 0.93, deep * 0.42), (r * 0.80, deep * 0.46), (0, deep * 0.46)], 18, mat, ranks=[1, 0, 0, 1], name="knob"))
    grip = block((-r * 0.24, r * 0.24), (-deep, -deep * 0.44), (-r * 0.80, r * 0.80), mat, bevel=r * 0.10, edges="front", hide="back", name="grip")
    line = decal([(-r * 0.045, -deep - 0.0002, r * 0.22), (r * 0.045, -deep - 0.0002, r * 0.22), (r * 0.045, -deep - 0.0002, r * 0.66), (-r * 0.045, -deep - 0.0002, r * 0.66)], "front", "enamel_ink", name="line")
    return _Several([body, grip, line])


class _Several(list):
    """A few parts that move together."""
    def at(self, *a):
        return _Several([q.at(*a) for q in self])


def _keys(p, y, cream):
    """Two keys under the cloth, the red one for on. Next to them the name."""
    z = 0.0340
    for name, x, mat, on in (("keys_on", -0.0700, "enamel_tomato", 0.0030), ("keys_wave", -0.0480, cream, 0.0)):
        m = p.moving(name, (x, y - 0.006, z), (0, 1, 0), (0, 0.004), kind="slide")
        m.add(block((x - 0.0095, x + 0.0095), (y - 0.0075, y + 0.001), (z - 0.0065, z + 0.0065), mat, bevel=0.0022, edges="front", hide="back", name=name))
    if p.near:
        p.add(letters("Sanderling", 0.0320, z + 0.0015, y - 0.0021, 0.0118, cream, face="caprasimo", fine=0.03))


def _top(p, cream, orange):
    z = H
    p.add(folded([(-0.088, z - 0.008), (-0.088, z + 0.020), (0.088, z + 0.020), (0.088, z - 0.008)], (-0.015, 0.013), 0.0070, "y", 0.0160 if p.near else 0.0, 4, orange,
                 bevel=0.0022 if p.near else 0, name="handle"))
    # the rod, and on it the clothes peg that keeps the storm out of the evening concert
    a, b = (-0.118, 0.036, z - 0.006), (-0.040, 0.041, 0.360)
    mid = tuple(u + (v - u) * 0.56 for u, v in zip(a, b))
    if p.near:
        p.add(ball(0.0085, (a[0], a[1], z - 0.001), 10, 5, "chrome", name="joint"))
    p.add(tube([a, mid], 0.0024, 6, "chrome", caps=False, name="rod"), tube([mid, b], 0.0016, 6, "chrome", name="rod"))
    if p.near:
        p.add(ball(0.0034, b, 8, 4, "chrome", name="tip"))
        g = tuple(u + (v - u) * 0.74 for u, v in zip(a, b))
        lean_ = math.degrees(math.atan2(b[0] - a[0], b[2] - a[2]))
        for s in (-1, 1):                      # two legs, open below
            leg = prism([(-0.030, s * 0.0012), (0.012, s * 0.0008), (0.034, s * 0.0052), (0.034, s * 0.0092), (0.006, s * 0.0068), (-0.026, s * 0.0062)][::s], (-0.0045, 0.0045), "z", "wood_pine", bevel=0.0008, name="peg")
            p.add(leg.turn("y", lean_ - 12).at(*g))
        coil = shell([(0.0062, -0.0058), (0.0062, 0.0058)], 8, "steel", name="peg_spring")
        p.add(coil.turn("y", lean_ - 12).at(*g))
    else:
        g = tuple(u + (v - u) * 0.74 for u, v in zip(a, b))
        p.add(block((-0.030, 0.034), (-0.004, 0.004), (-0.004, 0.004), "wood_pine").turn("y", 14).at(*g))


def _back(p, cream, orange):
    """The customers see this side all day: it is as tidy as the front."""
    y = D - 0.0045
    inner = rect((-W + 0.017, W - 0.017), (0.023, H - 0.017), 0.030, 5)
    p.add(plate(inner, 0.002, "y", y - 0.002, orange, hide=("front",) + tuple(f"s{k}" for k in range(4)), name="back"))
    if not p.near:
        return
    for k in range(6):
        z = 0.080 + 0.0125 * k
        half = 0.086 - 0.0045 * abs(k - 2.5) ** 1.5
        p.add(plate(rect((-half, half), (z - 0.0026, z + 0.0026), 0.0025, 2), 0.0004, "y", y, "enamel_ink", hide=("front",), name="slot"))
    p.add([q.turn("z", 180) for q in nameplate("SANDERLING", (0, -(y + 0.0002), 0.050), 0.088, 0.026, cream, "enamel_ink", text_height=0.0088, thick=0.0012, line="keep dry   keep on", screws_mat=None)])
    p.add(screws([(sx * 0.114, y, z) for sx in (-1, 1) for z in (0.050, 0.146)], "back", 0.0040, "chrome"))
