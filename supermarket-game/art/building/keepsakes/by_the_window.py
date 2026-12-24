"""On the sill and by the door, and the twine over the counter: what people see who come in."""
from building.keepsakes.print import *
from furniture.common import *
from kit import *


def leaf(at, turn, up, long, wide, mat, droop=0.6, k=2):
    """Folded along its middle, seen from both sides. up: how steep it starts, droop: how far it bends over (radians), k: in how many steps."""
    a = math.radians(up)
    if not near():
        k = 2
    mid, x, z = [], 0.0, 0.0
    for i in range(k + 1):
        w = wide * (0.10, 0.95, 0.80, 0.0)[i] if k == 3 else wide * (0.10, 1.05, 0.0)[i]
        mid.append((x, z, w, a))
        x, z = x + long / k * math.cos(a), z + long / k * math.sin(a)
        a -= droop / k
    out = Part("leaf")
    out.sheet = True
    if not near():
        (x1, z1, w, a1), (x2, z2) = mid[1], mid[2][:2]
        w *= 1.0
        for s in (-1, 1):
            q = [(0, 0, 0), (x2, 0, z2), (x1 - 0.25 * w * math.sin(a1), s * w / 2, z1 + 0.25 * w * math.cos(a1))][::s]
            out.face(q, [c[:2] for c in q], mat, rank=1)
            out.face(q[::-1], [c[:2] for c in q[::-1]], mat, rank=1, dim=0.72)
        return out.turn("z", turn).at(*at)
    for i in range(k):
        (x0, z0, w0, a0), (x1, z1, w1, a1) = mid[i], mid[i + 1]
        for s in (-1, 1):
            q = [(x0, 0, z0), (x1, 0, z1), (x1 - 0.25 * w1 * math.sin(a1), s * w1 / 2, z1 + 0.25 * w1 * math.cos(a1)), (x0 - 0.25 * w0 * math.sin(a0), s * w0 / 2, z0 + 0.25 * w0 * math.cos(a0))]
            if w1 == 0:
                q = [q[0], q[1], q[3]]
            q = q if s > 0 else q[::-1]
            uv = [(c[0], c[1]) for c in q]
            out.face(q, uv, mat, rank=1, sg=0)
            out.face(q[::-1], uv[::-1], mat, rank=1, sg=1, dim=0.72)
    return out.turn("z", turn).at(*at)


@piece("keep_plants", group="building", size=(0.566, 0.302, 0.194), tris=(1700, 480), stands="floor", loops=0.03)
def keep_plants(p):
    """Three tins that were too good to throw away. One plant thrives, one manages, and one has been offended since the spring."""
    f = p.near
    tins = ((-0.159, -0.006, 0.066, 0.116, "enamel_butter", 0), (0.041, -0.036, 0.052, 0.094, "litho_old", 1), (0.211, -0.002, 0.058, 0.104, "enamel_sky", 0))
    for k, (x, y, r, h, mat, slot) in enumerate(tins):
        q = [shell([(r - 0.002, 0.0), (r + 0.0015, 0.002), (r, 0.006), (r, h - 0.005), (r + 0.0015, h), (r - 0.003, h), (r - 0.004, h - 0.014), (0.0, h - 0.010)] if f else [(r, 0.0), (r, h), (0.0, h - 0.012)], 14, mat, slot, mats=[None] * 6 + ["soil"] if f else [None, "soil"], far_segs=10, name="tin")]
        pr = Print()
        if k == 0:
            pr.rays(0, 0.030, 0.020, 0.075, 11, "enamel_tomato", 0, start=0, arc_=180 * 11 / 10, clip=((-0.075, 0.075), (0.030, 0.100)))
            pr.disc(0, 0.030, 0.017, "enamel_tomato", 0, 10)
        elif k == 1:
            pr.box((-0.17, 0.17), (0.022, 0.050), "enamel_bottle", 2)
            pr.text("VOB", 0, 0.036, 0.018, "label_matt", 0, face="grotesk", fine=0.08)
        else:
            pr.disc(0, 0.052, 0.030, "enamel_navy", 0, 12).disc(0, 0.052, 0.022, "enamel_sky", 0, 12)
        q.append(pr.round_(r, 14, 8))
        p.add([a.turn("z", (8, -14, 5)[k]).at(x, y, 0) for a in q])
    # the first cannot be stopped
    x, y, r, h = tins[0][:4]
    n = 21
    for i in range(n):
        t = (i + 0.5) / n
        a = i * 137.5
        rr = 0.045 * math.sqrt(t)
        z = h - 0.006 + 0.108 * (1 - t ** 1.6)
        p.add(leaf((x + rr * math.cos(math.radians(a)), y + 0.7 * rr * math.sin(math.radians(a)), z), a, 62 - 62 * t, (0.062 + 0.014 * (i % 3)), 0.036, ("leaf_dark", "leaf_dark", "enamel_bottle")[i % 3], 0.5 + 0.5 * t, 3 if t > 0.75 else 2))
    for (dx, dy, dz) in ((0.022, -0.030, 0.168), (-0.040, -0.020, 0.150), (-0.004, 0.020, 0.176)):
        p.add(wire([(x + dx * 0.3, y + dy * 0.3, h), (x + dx, y + dy, h + dz - 0.010)], 0.0016, 3, "leaf_dark", name="stem"))
        p.add([ball(0.0125 if f else 0.0190, (x + dx + 0.013 * math.cos(b) * f, y + dy + 0.013 * math.sin(b) * f, h + dz - 0.008 + 0.006 * (j % 2)), 6, 4, "plastic_tomato", name="flower") for j, b in enumerate((0.3, 2.4, 4.5) if f else (0,))])
    # the second manages
    x, y, r, h = tins[1][:4]
    for i in range(9):
        a = i * 137.5
        p.add(leaf((x + 0.012 * math.cos(math.radians(a)), y + 0.012 * math.sin(math.radians(a)), h - 0.010), a, 78 - 5 * (i % 4), 0.105 - 0.006 * (i % 5), 0.019, "leaf_dark" if i % 4 else "enamel_mint", 0.55 + 0.1 * (i % 3)))
    # the third has turned away from everybody
    x, y, r, h = tins[2][:4]
    p.add(tube([(x, y, h - 0.014), (x + 0.004, y, h + 0.060), (x + 0.020, y + 0.002, h + 0.100), (x + 0.044, y + 0.004, h + 0.104), (x + 0.058, y + 0.004, h + 0.078)], [0.0036, 0.0032, 0.0028, 0.0022, 0.0016], 5 if f else 3, "leaf_dark", name="stem"))
    for (dx, dz, turn, up, long, mat) in ((0.058, 0.080, 0, -74, 0.060, "leaf_dark"), (0.038, 0.103, -70, -60, 0.058, "leaf_dark"), (0.012, 0.086, 170, -66, 0.056, "enamel_mustard"), (0.004, 0.056, -110, -50, 0.048, "leaf_dark")):
        p.add(leaf((x + dx, y + 0.003, h + dz), turn, up, long, 0.026, mat, 0.35))
    # one leaf has let go
    p.add(leaf((x - 0.075, y - 0.075, 0.004), 200, 4, 0.045, 0.024, "enamel_mustard", 0.1))
    p.colours({"vob": "oat", "band": "bottle"})


@piece("keep_blanket", group="building", size=(0.546, 0.088, 0.260), tris=(740, 170), stands="floor", loops=0.03)
def keep_blanket(p):
    """Folded twice and laid where the radiator warms the sill. Somebody small has been lying on it: it has kept the shape."""
    f = p.near
    w, d = 0.270, 0.122
    n, m = (13, 7) if f else (6, 4)

    def hollow(u, v):
        return math.exp(-((u * 1.55) ** 2 + (v * 1.35) ** 2) ** 1.4)

    def layer(z0, thick, e, turn, mat, dips):
        """One fold: round at the front, soft on top."""
        rows = []
        for i in range(m):
            v = -1 + 2 * i / (m - 1)
            rows.append([(e * w * u, d * e * v, z0 + thick - 0.034 * dips * hollow(u, v) + 0.0035 * math.sin(3.1 * u + 2.2 * v) * dips - 0.004 * (abs(u) ** 6 + abs(v) ** 6)) for u in [-1 + 2 * j / (n - 1) for j in range(n)]])
        top = surface(rows, mat, name="fold")
        r = thick / 2
        edge = []
        k = 4 if f else 2
        corners = rect((-e * w, e * w), (-d * e, d * e), 0.005, 2 if f else 1)
        side = ring(corners, [(0.004 + 0.0 * j, z0 + 0.001) if j == 0 else (-r * 0.55 * math.sin(math.pi * j / k), z0 + thick * 0.5 * (1 - math.cos(math.pi * j / k)) - 0.004 * (j == k)) for j in range(k + 1)], mat, segs=2, ranks=[0] * k, name="fold")
        return [q.turn("z", turn) for q in (top, side)]
    p.add(layer(0.0, 0.030, 0.98, 0.0, "cloth_tartan", 0.0), layer(0.028, 0.030, 0.96, -1.5, "cloth_tartan", 0.35), layer(0.055, 0.034, 0.93, 1.5, "cloth_tartan", 1.0))
    if f:
        # hairs and a corner that was not tucked in
        p.add([strip([(x, y, z), (x + 0.012 * math.cos(a), y + 0.012 * math.sin(a), z + 0.0004), (x + 0.020 * math.cos(a + 0.6), y + 0.020 * math.sin(a + 0.6), z + 0.0004)], 0.0012, (0, 0, 1), "wool", name="hair") for x, y, z, a in ((0.070, 0.020, 0.0725, 0.4), (-0.050, -0.030, 0.0700, 2.0))])
    p.colours({})


@piece("keep_twine", group="building", size=(0.178, 2.206, 0.232), tris=(1500, 640), stands="ceiling", loops=0.03)
def keep_twine(p):
    """A cage of cast iron like a beehive, with the ball of twine in it. It hangs over the edge at which parcels were tied: the end
    lies on the counter in one lazy bend and hangs over the edge, where the last one was cut off. Made for a counter 0.921 m
    high, whose edge is 0.140 m behind the cage."""
    f = p.near
    top = 2.206
    counter = 0.921 - (3.010 - top)                    # the lower side of the beam is at 3.010
    r, z0 = 0.086, top - 0.705
    prof = [(0.046, 0.000), (0.074, 0.018), (0.086, 0.056), (0.082, 0.104), (0.064, 0.148), (0.034, 0.178), (0.012, 0.190)]
    c = 0.030                                          # the cage from the middle of the footprint
    q = []
    for k, (a, z) in enumerate(prof[k] for k in (0, 2, 3, 4)):
        q.append(tube([(a * math.cos(math.pi * i / 6), a * math.sin(math.pi * i / 6), z0 + z) for i in range(12)], 0.0034 if k else 0.0052, 3 if k or not f else 4, "iron_old", closed=True, name="ring"))
    for k in range(6):
        a = 2 * math.pi * (k + 0.5) / 6
        rib = prof if f else [prof[0], prof[2], prof[4], prof[6]]
        q.append(tube([(b * math.cos(a), b * math.sin(a), z0 + z) for b, z in rib], 0.0034, 3, "iron_old", caps=False, name="rib"))
    q.append(shell([(0.0, 0.0), (0.016, 0.002), (0.018, 0.012), (0.010, 0.020), (0.0, 0.022)] if f else [(0.016, 0.0), (0.016, 0.018), (0.0, 0.020)], 10, "iron_old", at=(0, 0, z0 + 0.186), far_segs=5, name="crown"))
    # rod and plate
    q += [tube([(0, 0, z0 + 0.204), (0, 0, top - 0.010)], 0.0038, 6 if f else 3, "iron_old", caps=False, name="rod"),
          shell([(0.030, -0.008), (0.032, -0.003), (0.032, 0.0)] if f else [(0.031, -0.006), (0.031, 0.0)], 12, "iron_old", at=(0, 0, top), far_segs=12, name="plate"),
          shell([(0.0, -0.012), (0.012, -0.010), (0.030, -0.008)] if f else [(0.0, -0.008), (0.031, -0.006)], 12, "iron_old", at=(0, 0, top), far_segs=12, name="plate")]
    # the ball, a third of it used
    m = 7 if f else 5
    q.append(shell([(0.060 * math.sin(math.pi * i / m), -0.060 * math.cos(math.pi * i / m)) for i in range(m + 1)], 12, "straw", 1, at=(0.004, 0, z0 + 0.064), far_segs=10, name="ball"))
    if f:
        for tilt, turn in ((20, 0), (-35, 50)):
            q.append(tube([(0.0605 * math.cos(t), 0.0605 * math.sin(t), 0) for t in [2 * math.pi * i / 14 for i in range(14)]], 0.0018, 3, "straw", 1, closed=True, name="turn").turn("x", tilt).turn("z", turn).at(0.004, 0, z0 + 0.064))
    # the end: a little thicker than twine is, or it would break up into dots three steps away. It comes down slack, lies, and goes over the edge
    w = 0.0024
    on = counter + w
    line = [(0.004, 0.000, z0 + 0.010), (0.003, 0.001, z0 - 0.300), (0.000, 0.003, z0 - 0.800), (-0.003, 0.004, on + 0.300), (-0.002, 0.002, on + 0.070), (0.004, -0.004, on + 0.014), (0.024, -0.010, on),
            (0.052, 0.006, on), (0.058, 0.036, on), (0.036, 0.058, on), (0.004, 0.070, on), (-0.012, 0.092, on), (-0.010, 0.112, on - 0.002), (-0.006, 0.132, on - 0.010), (-0.004, 0.1425, on - 0.040),
            (-0.004, 0.1430, on - 0.085), (0.002, 0.1440, on - 0.118)]
    path = [tuple(v[:3]) for v in spline(line, [1] * len(line), 3 if f else 1)[0]]
    path = path[:9 if f else 3:3] + path[9 if f else 3:]     # hardly a bend in it up there
    q.append(tube(path, w if f else w * 1.25, 4 if f else 3, "wool", 1, name="end"))
    p.add([a.at(0, -c, 0) for a in q])
    p.colours({"twine": "sand"})


@piece("keep_umbrellas", group="building", size=(0.315, 0.823, 0.203), tris=(1300, 360), stands="floor", loops=0.03)
def keep_umbrellas(p):
    """A milk can that stopped being one. Two umbrellas that were forgotten, and a stick that nobody has asked for yet."""
    f = p.near
    can = [(0.078, 0.0), (0.084, 0.006), (0.084, 0.030), (0.081, 0.036), (0.081, 0.300), (0.076, 0.330), (0.060, 0.365), (0.060, 0.420), (0.072, 0.440), (0.068, 0.441), (0.054, 0.418), (0.0, 0.330)] if f else [(0.083, 0.0), (0.081, 0.310), (0.060, 0.365), (0.060, 0.415), (0.071, 0.440), (0.0, 0.340)]
    cx, cy = 0.007, 0.020
    p.add(shell(can, 14, "tin", at=(cx, cy, 0), far_segs=10, name="can"))
    if f:
        p.add([shell([(0.0815, z), (0.0835, z + 0.004), (0.0815, z + 0.008)], 14, "tin", at=(cx, cy, 0), name="hoop") for z in (0.286,)])
    for s in (-1, 1):
        q = [(cx + s * 0.058, cy, 0.352), (cx + s * 0.092, cy, 0.368), (cx + s * 0.094, cy, 0.402), (cx + s * 0.062, cy, 0.410)]
        p.add(tube(q, 0.0048, 5 if f else 3, "tin", caps=False, name="grip"))

    def lean(parts, x, y, a, b):
        """Out of the neck of the can: tilted by a to the right and b to the front."""
        p.add([q.turn("y", a).turn("x", b).at(cx + x, cy + y, 0.250) for q in parts if q])

    def umbrella(mat, slot, long, seed):
        n = 12 if f else 6
        body = shell([(0.012, 0.0), (0.026, 0.120), (0.031, long * 0.45), (0.024, long - 0.050), (0.030, long - 0.030), (0.012, long)] if f else [(0.014, 0.0), (0.031, long * 0.45), (0.026, long - 0.03), (0.012, long)], n, mat, slot, far_segs=6, name="cloth")
        if f:                                          # the cloth lies in folds round the stick
            body = body.warp(lambda x, y, z: (x * (1 + 0.16 * math.cos(6 * math.atan2(y, x) + z * 9 + seed)), y * (1 + 0.16 * math.cos(6 * math.atan2(y, x) + z * 9 + seed)), z))
        out = [body]
        if f:
            out.append(shell([(0.0305, 0.0), (0.0335, 0.004), (0.0335, 0.012), (0.0305, 0.016)], 12, mat, slot, at=(0, 0, long * 0.62), name="band"))
        return out
    crook = lambda z, r, k: [(0, 0, z), (0, 0, z + 0.080)] + [(-r + r * math.cos(a), 0, z + 0.080 + r * math.sin(a)) for a in [math.pi * i / k for i in range(1, k + 1)]] + [(-2 * r, 0, z + 0.062)]
    k = 5 if f else 3
    lean(umbrella("cloth_awning", 0, 0.470, 0.4) + [tube(crook(0.462, 0.028, k), 0.0082, 6 if f else 4, "wood_walnut", name="crook").turn("z", 40)], 0.012, 0.026, 7, 3)
    lean(umbrella("cotton", 1, 0.420, 2.0) + [tube(crook(0.412, 0.024, k), 0.0075, 6 if f else 4, "leather", name="crook").turn("z", 200)], 0.022, -0.016, 9, 8)
    # the stick, with the question on it
    lean([tube([(0, 0, -0.150), (0, 0, 0.560)], [0.0062, 0.0085], 7 if f else 4, "wood_oak", name="stick"),
          tube([(-0.046, 0, 0.552), (-0.020, 0, 0.568), (0.012, 0, 0.568), (0.046, 0, 0.556)], [0.0095, 0.0115, 0.0110, 0.0085], 7 if f else 4, "wood_oak", name="handle"),
          shell([(0.0095, 0.522), (0.0105, 0.526), (0.0105, 0.538), (0.0095, 0.542)], 8, "brass", name="collar") if f else None], -0.026, -0.018, -9, 6)
    tag = (-0.121, -0.092, 0.560)
    p.add(wire([(-0.113, -0.075, 0.735), (tag[0] + 0.006, tag[1], tag[2] + 0.086)], 0.0011 if f else 0.0015, 3, "wool", name="string"))
    card = [prism([(-0.030, 0.0), (0.030, 0.0), (0.030, 0.078), (0.018, 0.092), (-0.018, 0.092), (-0.030, 0.078)], (-0.0009, 0.0009), "y", "label_paper", name="tag")]
    if f:
        card += [letters("Whose?", 0, 0.040, -0.0014, 0.0165, "paint_sign", face="hand", fine=0.07, width=0.052),
                 decal([(0.0045 * math.cos(2 * math.pi * i / 8), -0.0014, 0.080 + 0.0045 * math.sin(2 * math.pi * i / 8)) for i in range(8)], "front", "plastic_tomato", name="eye")]
    p.add([q.turn("y", -5).turn("z", -12).at(*tag) for q in card])
    p.colours({"umbrella": "berry"})


@piece("keep_barometer", group="building", size=(0.300, 0.300, 0.045), tris=(1000, 300), stands="hung", loops=0.03)
def keep_barometer(p):
    """Off a ship, by its weight. Whoever leaves taps it, and she says what it means. `needle` turns: 0 is CHANGE, -90 FAIR, 90 RAIN."""
    f, back = p.near, p.d.wall
    m = 0.150

    def turned(profile, segs, mat, far_segs, **kw):
        return shell(profile, segs, mat, far_segs=far_segs, **kw).turn("x", 90).at(0, back, m)
    p.add(turned([(0.150, 0.0), (0.150, 0.010), (0.143, 0.016), (0.126, 0.018)] if f else [(0.150, 0.0), (0.147, 0.016), (0.120, 0.018)], 26, "wood_walnut", 14, name="wood"),
          turned([(0.124, 0.016), (0.126, 0.036), (0.120, 0.044), (0.112, 0.045), (0.107, 0.038), (0.106, 0.030)] if f else [(0.125, 0.016), (0.123, 0.042), (0.106, 0.032)], 26, "brass", 14, name="rim"),
          turned([(0.107, 0.030), (0.0, 0.030)], 26, "watch_dial", 14, name="face"))
    y = back - 0.0305
    at = lambda r, a: (r * math.sin(math.radians(a)), r * math.cos(math.radians(a)))
    pr = Print()
    for a in range(-135, 136, 15 if f else 45):
        (u0, v0), (u1, v1) = at(0.101, a), at(0.091 if a % 45 else 0.085, a)
        c, s = 0.0011 * math.cos(math.radians(a)) * (1 if a % 45 else 2), -0.0011 * math.sin(math.radians(a)) * (1 if a % 45 else 2)
        pr.shapes.append(([(u0 - c, v0 - s), (u1 - c, v1 - s), (u1 + c, v1 + s), (u0 + c, v0 + s)], "enamel_ink", 0, 1, 1.0, "mark"))
    pr.layer = 1
    for text, a, h, w in (("RAIN", -90, 0.0150, 0.044), ("CHANGE", 0, 0.0130, 0.060), ("FAIR", 90, 0.0150, 0.040)):
        u, v = at(0.058 if a else 0.066, a)
        pr.text(text, u, v, h, "enamel_ink", 0, fine=0.07, width=w, both=True)
    pr.text("Eide & Son", 0, -0.052, 0.0085, "enamel_ink", 0, face="grotesk", fine=0.10)
    p.add(pr.flat(y, 0, m))
    # a hand of brass that one sets by hand, and the needle
    a = -28
    q = strip([(at(-0.030, a)[0], y - 0.003, m + at(-0.030, a)[1]), (at(0.080, a)[0], y - 0.003, m + at(0.080, a)[1])], [0.0050, 0.0020], (0, -1, 0), "brass", name="set")
    p.add(q)
    n = p.moving("needle", (0, y - 0.005, m), (0, -1, 0), (-130, 130), shades=False)
    blade = [(-0.0046, -0.040), (0.0046, -0.040), (0.0030, 0.0), (0.0022, 0.066), (0.0, 0.094), (-0.0022, 0.066), (-0.0030, 0.0)]
    n.add(prism([(u, m + v) for u, v in blade], (y - 0.0060, y - 0.0045), "y", "enamel_tomato", name="needle"))
    n.add(shell([(0.0085, 0.0), (0.0085, 0.004), (0.005, 0.008), (0.0, 0.009)] if f else [(0.0085, 0.0), (0.0, 0.008)], 12, "brass", far_segs=6, name="hub").turn("x", 90).at(0, y - 0.004, m))
    p.colours({})
    p.view("rain", at=(0, 0, m), distance=0.7, yaw=-18, pitch=6, pose={"needle": 80})


@piece("keep_timetable", group="building", size=(0.300, 0.420, 0.020), tris=(900, 200), stands="hung", loops=0.03)
def keep_timetable(p):
    """The ferry as it went in another summer. Nobody took it down, for the first boat still leaves at ten past seven."""
    f, back = p.near, p.d.wall
    a, b, h = 0.137, 0.013, 0.407
    p.add(frame((-a, a), (b, h), [(0.0, 0.0), (0.013, 0.0), (0.013, 0.018, 0.003), (0.0, 0.018)] if f else [(0, 0), (0.013, 0), (0.013, 0.018), (0, 0.018)], "y", "wood_paint_teal", name="frame").at(0, back, 0))
    pr = Print()
    pr.box((-a - 0.001, a + 0.001), (b - 0.001, h + 0.001), "litho_old", 1)
    # sea, sky, and the ferry with its one funnel
    pr.box((-a + 0.008, a - 0.008), (0.232, h - 0.010), "enamel_sky")
    pr.disc(0.082, 0.352, 0.020, "enamel_butter", 0, 14)
    hull = "enamel_navy"
    pr.shape([(-0.088, 0.262), (0.076, 0.262), (0.096, 0.292), (-0.096, 0.292)], hull)
    pr.box((-0.070, 0.050), (0.292, 0.312), "label_matt").box((-0.030, 0.034), (0.312, 0.327), "label_matt")
    pr.shape([(-0.018, 0.327), (0.006, 0.327), (0.002, 0.360), (-0.022, 0.360)], "enamel_tomato")
    if f:
        pr.many([[(u, 0.298), (u + 0.009, 0.298), (u + 0.009, 0.306), (u, 0.306)] for u in [-0.062 + 0.0165 * k for k in range(7)]], hull)
        smoke = [(-0.026 - 0.013 * k + 0.0, 0.366 + 0.0042 * k * (1 if k < 4 else 0.7)) for k in range(6)]
        pr.many([[(u + (0.0062 + 0.0012 * k) * math.cos(t), v + (0.0055 + 0.0008 * k) * math.sin(t)) for t in [2 * math.pi * j / 7 for j in range(7)]] for k, (u, v) in enumerate(smoke[::2])], "label_matt")
    n = 8
    wave = [(-a + 0.008 + (2 * a - 0.016) * k / n, 0.262 + (0.007 if k % 2 else 0.0)) for k in range(n + 1)]
    pr.shape([(-a + 0.008, 0.232), (a - 0.008, 0.232)] + wave[::-1], "enamel_teal")
    pr.text("FERRY", 0, 0.202, 0.036, "enamel_navy", 0, width=0.180, fine=0.05, both=True)
    pr.text("Summer 1961", 0, 0.168, 0.0150, "enamel_tomato", 0, face="caprasimo", fine=0.07, both=False)
    pr.box((-0.0008, 0.0008), (0.036, 0.150), hull)
    for k, (one, two) in enumerate((("7.10", "8.05"), ("9.30", "10.25"), ("12.15", "1.10"), ("4.40", "5.35"), ("7.20", "8.15"))):
        v = 0.140 - 0.0235 * k
        if f:
            pr.text(one, -0.062, v, 0.0145, hull, 0, face="grotesk", fine=0.10)
            pr.text(two, 0.062, v, 0.0145, hull, 0, face="grotesk", fine=0.10)
        else:
            pr.many([[(s * 0.062 - 0.018, v - 0.004), (s * 0.062 + 0.018, v - 0.004), (s * 0.062 + 0.018, v + 0.004), (s * 0.062 - 0.018, v + 0.004)] for s in (-1, 1)], hull)
    # she has marked her boat
    if f:
        pr.ring(-0.062, 0.140 - 0.0235, 0.027, 0.0022, "plastic_tomato", 0, 14, 0.46)
    p.add(pr.flat(back - 0.0045))
    p.colours({"paper": "paper"})
