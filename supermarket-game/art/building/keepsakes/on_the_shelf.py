"""What stands on the high shelf: tins of four decades, and things nobody could throw away. One shape for each group, because
they were put back together. They stand on z = 0 with their backs to the wall at y = +0.12; what hangs from the board hangs below."""
from building.keepsakes.print import *
from furniture.common import *
from kit import *

WALL = 0.12


@piece("keep_tea", group="building", size=(0.920, 0.350, 0.222), tris=(1700, 300), stands="free", loops=0.03)
@grown(1.15)
def keep_tea(p):
    """Four canisters for loose tea, as they stood on every counter before there were bags. Number three is gone, see `keep_trace`."""
    f = p.near
    for k, x in enumerate((-0.305, -0.122, 0.300)):
        number = (1, 2, 4)[k]
        q = []
        w, d, h = 0.176, 0.160, 0.246
        q.append(box_tin(w, d, h, "enamel_teal", 1, 0.022, top=False, name="can"))
        # shoulders, neck and lid
        q.append(ring(rect((-w / 2 + 0.001, w / 2 - 0.001), (-d / 2 + 0.001, d / 2 - 0.001), 0.022, full(2)), [(0, h - 0.0045), (0.004, h), (0.034, h + 0.016), (0.079, h + 0.017)] if f else [(0, h), (0.079, h + 0.017)], "enamel_teal", 1, segs=2, name="shoulder"))
        q.append(lid(0.058, 0.034, "brass", 0, 16, 9, 0.014, (0, 0, h + 0.010)))
        pr = Print()
        pr.many(stripes((-w / 2 + 0.024, w / 2 - 0.024), (0.010, h - 0.010), 7 if f else 4, 0.30), "paint_gold", 2)
        pr.disc(0, 0.128, 0.060, "paint_gold", 2, 18, 1.28).disc(0, 0.128, 0.0555, "label_matt", 3, 18, 1.28)
        pr.text(str(number), 0, 0.140, 0.062, "enamel_teal", 1, both=True)
        pr.text("Fennimore", 0, 0.088, 0.0110, "enamel_teal", 1, width=0.076, fine=0.09)
        q.append(pr.flat(-d / 2))
        turn = (3, -2, 17)[k]
        p.add([a.turn("z", turn).at(x, (0.0, -0.006, 0.0)[k], 0) for a in q])
    p.colours({"can": "teal", "gold": "mustard", "label": "paper"})


@piece("keep_trace", group="building", size=(0.232, 0.357, 0.004), tris=(90, 50), stands="hung", loops=0.0)
@grown(1.15)
def keep_trace(p):
    """Where canister number three stood for thirty years. The board is too high to see the dust on it, but the wall behind it stayed pale."""
    f, y = p.near, p.d.wall / 1.15 - 0.0003
    w, h = 0.176, 0.246

    def outline(by):
        """Shoulders, neck and lid as they were, so much larger."""
        a, b = w / 2 + by, 0.060 + by
        side = [(a, 0.0), (a, h - 0.010 + by * 0.5), (a - 0.010, h + by * 0.7), (b, h + 0.012 + by), (b, h + 0.046 + by * 0.6), (b - 0.012, h + 0.052 + by)]
        return side + [(-u, v) for u, v in reversed(side)]
    pr = Print()
    for k, by in enumerate((0.0125, 0.0085, 0.0045, 0.0) if f else (0.0085, 0.0)):
        last = by == 0.0
        pr.shape(outline(by), "paper", 2 if last else 1, dim=1.0 if last else (0.985, 0.95, 0.91)[k] if f else 0.95)
    p.add(pr.flat(y, lift=0.0))
    p.colours({"wall": "oat", "pale": "milk"})


@piece("keep_vob", group="building", size=(0.315, 0.418, 0.330), tris=(1500, 440), stands="free", loops=0.03)
@grown(1.12)
def keep_vob(p):
    """Garden peas from before the pod had learned to be modern. Empty, all three: two one on the other, and the third rolled away and was left."""
    r, h = 0.070, 0.186
    for k, (x, y, z, turn) in enumerate(((-0.0705, 0.067, 0.0, 16), (-0.0645, 0.071, h + 0.0005, -22), (0.0345, -0.060, r, 0))):
        pr = Print()
        circle = 2 * math.pi * r * 1.04
        pr.box((-circle / 2, circle / 2), (0.018, 0.060), "enamel_bottle", 2)
        # one pod from one side to the other
        n = 7 if p.near else 5
        low = [(-0.098 + 0.196 * i / n, 0.116 - 0.030 * math.sin(math.pi * i / n)) for i in range(n + 1)]
        up = [(-0.098 + 0.196 * i / n, 0.116 + 0.030 * math.sin(math.pi * i / n) + 0.008 * i / n) for i in range(n + 1)]
        pr.many([[low[i], low[i + 1], up[i + 1], up[i]] for i in range(n)], "enamel_bottle", 2)
        pr.many([[(-0.062 + 0.031 * i + e * math.cos(t), 0.118 + e * math.sin(t)) for t in [2 * math.pi * (j + 0.5) / 8 for j in range(8)]] for i, e in enumerate((0.0125, 0.0155, 0.0165, 0.0155, 0.0125))], "leaf_dark", 3)
        pr.text("VOB", 0, 0.0385, 0.027, "label_matt", 0, face="grotesk", fine=0.08, both=True)
        q = [drum(r, h, "litho_old", 1, 12, 8, 0.0022), pr.round_(r, 12, 8)]
        if k == 2:
            # on its side, the name turned up a little, one end towards the door
            q.append(shell([(0.0, 0.0), (r - 0.003, 0.0)], 12, "litho_old", 1, far_segs=8, name="bottom"))
            q = [a.turn("z", 28).at(0, 0, -h / 2).turn("y", 90).turn("z", 12) for a in q]
        p.add([a.turn("z", turn).at(x, y, z) for a in q])
    p.colours({"tin": "oat", "band": "bottle", "peas": "leaf"})


@piece("keep_biscuits", group="building", size=(0.362, 0.415, 0.281), tris=(1500, 330), stands="free", loops=0.03)
@grown(1.25)
def keep_biscuits(p):
    """The tin from which one bought biscuits by weight, its lid no longer straight; on it, sweets that nobody would buy."""
    f = p.near
    w, d, h = 0.264, 0.196, 0.236
    q = [box_tin(w, d, h, "litho_old", 1, 0.008, top=False)]

    def checks(wide, count):
        pr = Print()
        a, b = wide / 2 - 0.006, h - 0.020
        step, rise = 2 * a / count, (b - 0.006) / 4
        up = [(-a + (k + 0.28) * step, -a + (k + 0.72) * step) for k in range(count)]
        across = [(0.006 + (k + 0.28) * rise, 0.006 + (k + 0.72) * rise) for k in range(4)]
        pr.many([[(u0, 0.006), (u1, 0.006), (u1, b), (u0, b)] for u0, u1 in up], "litho_old", 2)
        pr.many([[(-a, v0), (a, v0), (a, v1), (-a, v1)] for v0, v1 in across], "litho_old", 2)
        if f:
            pr.many([[(u0, v0), (u1, v0), (u1, v1), (u0, v1)] for u0, u1 in up for v0, v1 in across], "litho_old", 3)
        return pr
    pr = checks(w, 5)
    # the medallion is a biscuit
    pr.disc(0, 0.126, 0.080, "paint_umber", 0, 20).disc(0, 0.126, 0.072, "wood_pine", 0, 20)
    if f:
        pr.many([[(0.054 * math.cos(t) + 0.005 * math.cos(t + s), 0.126 + 0.054 * math.sin(t) + 0.005 * math.sin(t + s)) for s in (0, 1.57, 3.14, 4.71)] for t in [2 * math.pi * k / 10 for k in range(10)]], "paint_umber")
    pr.box((-0.104, 0.104), (0.102, 0.148), "paint_umber")
    pr.text("Dunkerby", 0, 0.125, 0.030, "label_matt", 0, width=0.178, fine=0.06, both=True)
    q += [pr.flat(-d / 2), checks(d, 4).flat(-w / 2).turn("z", 90)]
    q.append(prism(rect((-w / 2 - 0.004, w / 2 + 0.004), (-d / 2 - 0.004, d / 2 + 0.004), 0.010, 3), (h - 0.022, h + 0.010), "z", "litho_old", 3, bevel=(0, 0.004), hide=("end0",), name="lid").turn("y", -1.6))
    p.add([a_.turn("z", -5).at(0.002, 0, 0) for a_ in q])
    # a flat round tin, sunbeams on its side
    r, z = 0.078, h + 0.0150
    pr = Print()
    pr.rays(0, 0.018, 0.021, 0.090, 14, "paint_gold", 0, start=0, arc_=180 * 14 / 13, clip=((-0.1, 0.1), (0.018, 0.058)))
    pr.disc(0, 0.020, 0.018, "paint_gold", 0, 12)
    pr.text("Perlman", 0, 0.036, 0.0150, "label_matt", 0, fine=0.08)
    p.add([a_.turn("z", 21).at(0.030, 0.004, z) for a_ in (drum(r, 0.064, "enamel_navy", 0, 16, 9, 0.002), pr.round_(r, 16, 9), lid(r + 0.003, 0.018, "enamel_navy", 0, 16, 9, 0, (0, 0, 0.0635)))])
    p.colours({"ground": "paper", "check": "coral", "cross": "tomato"})


@piece("keep_jug", group="building", size=(0.519, 0.713, 0.290), tris=(1100, 260), stands="free", loops=0.03)
def keep_jug(p):
    """Milk was sold from the can with these: a jug, and two measures that hang from the board on their own hooks."""
    f = p.near
    k = 1.62
    prof = [(0.060, 0.0), (0.066, 0.005), (0.083, 0.050), (0.089, 0.095), (0.081, 0.150), (0.061, 0.200), (0.056, 0.232), (0.062, 0.252), (0.065, 0.264), (0.061, 0.265), (0.050, 0.235), (0.0, 0.180)] if f else [(0.062, 0.0), (0.088, 0.080), (0.081, 0.150), (0.057, 0.215), (0.062, 0.252), (0.065, 0.264), (0.0, 0.235)]

    def lip(a, b, c):
        """The rim is drawn out to the right for pouring."""
        up = max(0.0, (c - 0.205) / 0.057)
        away = max(0.0, a / 0.064) ** 3
        return a + 0.032 * up * away, b * (1 - 0.35 * up * away), c + 0.012 * up * away
    mats = ["enamel_navy", *["enamel_milk"] * 6, "enamel_navy", "enamel_navy", None, None] if f else [*["enamel_milk"] * 4, "enamel_navy", None]
    jug = [shell(prof, 18, "enamel_milk", mats=mats, far_segs=10, name="jug").warp(lip)]
    handle = [(-0.052, 0, 0.236), (-0.090, 0, 0.246), (-0.126, 0, 0.206), (-0.124, 0, 0.140), (-0.082, 0, 0.092)]
    jug.append(tube(spline(handle, [1] * 5, 2)[0] if f else handle, 0.0085, 7 if f else 4, "enamel_navy", caps=False, name="handle"))
    if f:
        jug += [flake((0.030, -0.0815, 0.060), 0.009, "front", "iron_old", 3), flake((-0.040, -0.0660, 0.032), 0.005, "front", "iron_old", 1)]
    p.add([q.scale(k, k, k).turn("z", -14).at(-0.0445, 0.0, 0) for q in jug])
    # the measures: tin cups on long handles
    for a, r, cup, low in ((0.140, 0.044, 0.074, -0.265), (0.225, 0.032, 0.054, -0.222)):
        y, z = -0.060, low + cup - 0.010
        # one sees them from below, so they have a bottom and hardly an inside
        q = [shell([(0.0, 0.0), (r * 0.94, 0.0), (r, 0.003), (r, cup), (0.0, cup - 0.008)] if f else [(0.0, 0.0), (r, 0.0), (r, cup), (0.0, cup - 0.008)], 14, "tin", at=(a, y, low), far_segs=8, name="cup")]
        # the strap ends in a bend over the hook; it hangs with its cup to the wall
        q.append(prism([(-0.0040, z - 0.030), (0.0, z - 0.030), (0.0, -0.058), (0.010, -0.046), (0.020, -0.054), (0.023, -0.050), (0.010, -0.0415), (-0.0040, -0.054)] if f else [(-0.004, z - 0.030), (0.001, z - 0.030), (0.001, -0.046), (-0.004, -0.046)],
                       (a - 0.008, a + 0.008), "x", "tin", name="strap").at(0, y - r, 0))
        if f:
            q.append(tube([(a, y - r + 0.014, -0.022), (a, y - r + 0.014, -0.036), (a, y - r + 0.010, -0.0455), (a, y - r - 0.004, -0.0445), (a, y - r - 0.009, -0.034)], 0.0024, 5, "brass", name="hook"))
        p.add(q)
    p.colours({})


@piece("keep_lantern", group="building", size=(0.208, 0.489, 0.208), tris=(1300, 330), stands="free", loops=0.03)
@grown(1.3)
def keep_lantern(p):
    """Off a boat that came home without it. There is still a finger of candle inside."""
    f = p.near
    p.add(shell([(0.074, 0.0), (0.080, 0.006), (0.080, 0.018), (0.070, 0.030), (0.066, 0.058), (0.062, 0.062), (0.0, 0.062)] if f else [(0.079, 0.0), (0.079, 0.018), (0.066, 0.034), (0.066, 0.060), (0.0, 0.062)], 18, "brass", far_segs=9, name="foot"),
          shell([(0.064, 0.196), (0.070, 0.200), (0.070, 0.212), (0.046, 0.242), (0.030, 0.250), (0.030, 0.272), (0.042, 0.278), (0.040, 0.288), (0.0, 0.302)] if f else [(0.0, 0.196), (0.070, 0.198), (0.070, 0.212), (0.031, 0.250), (0.031, 0.274), (0.040, 0.284), (0.0, 0.302)], 18, "brass", far_segs=9, name="cap"),
          shell([(0.058, 0.062), (0.061, 0.080), (0.061, 0.180), (0.058, 0.196)] if f else [(0.060, 0.062), (0.060, 0.196)], 16, "glass_clear", far_segs=9, name="glass").paint(flags=GLASS),
          shell([(0.016, 0.062), (0.0165, 0.104), (0.012, 0.108), (0.0, 0.106)], 10, "enamel_butter", far_segs=5, name="candle"))
    if f:
        p.add(shell([(0.0, 0.196), (0.064, 0.196)][::-1], 18, "brass", name="under").flip())
        p.add(wire([(0, 0, 0.105), (0.001, 0, 0.113), (0.004, 0, 0.118)], 0.0012, 4, "enamel_ink", name="wick"))
    for z in (0.104, 0.152) if f else (0.128,):
        p.add(tube(ring_path((0, 0, z), 0.0675, 16, "xy"), 0.0030, 5 if f else 3, "brass", closed=True, name="guard"))
    for k in range(4):
        a = math.radians(45 + 90 * k)
        c, s = math.cos(a), math.sin(a)
        p.add(tube([(0.068 * c, 0.068 * s, 0.052), (0.068 * c, 0.068 * s, 0.206)], 0.0034, 5 if f else 3, "brass", caps=False, name="guard"))
    # its bail lies over to one side
    line = [(0.071 * math.cos(math.pi * k / 6), -0.030 * math.sin(math.pi * k / 6), 0.206 + 0.166 * math.sin(math.pi * k / 6)) for k in range(7)]
    p.add(tube(line if f else [line[k] for k in (0, 1, 2, 3, 4, 5, 6)], 0.0040, 6 if f else 3, "brass", name="bail"))
    p.colours({})


@piece("keep_oil", group="building", size=(0.456, 0.413, 0.230), tris=(1500, 340), stands="free", loops=0.03)
@grown(1.2)
def keep_oil(p):
    """Oil from a warmer coast, coffee from before the war on the label was lost, and matches for all the lamps of the street."""
    f = p.near
    # Olio Fronda: one branch, tall and slim
    w, d, h = 0.150, 0.098, 0.300
    q = [box_tin(w, d, h, "litho_old", 1, 0.008)]
    pr = Print()
    pr.box((-w / 2 + 0.007, w / 2 - 0.007), (0.008, h - 0.008), "label_matt")
    stem = [(-0.020, 0.040), (0.012, 0.120), (0.004, 0.200), (0.030, 0.262)]
    line, _ = spline(stem, [1] * 4, 3)
    pr.many([[(a - 0.0022, b), (a + 0.0022, b), (c + 0.0022, e), (c - 0.0022, e)] for (a, b), (c, e) in zip(line, line[1:])], "litho_old", 1)
    leaves = []
    for k in range(8 if f else 5):
        t = (k + 0.7) / (8 if f else 5)
        a, b = line[min(len(line) - 1, round(t * (len(line) - 1)))]
        s = 1 if k % 2 else -1
        dx, dy = s * 0.040, 0.026
        leaves.append([(a, b), (a + dx * 0.45 + 0.006 * s, b + dy * 0.45 - 0.011), (a + dx, b + dy), (a + dx * 0.45 - 0.006 * s, b + dy * 0.45 + 0.011)])
    pr.many(leaves, "litho_old", 1)
    pr.disc(-0.022, 0.092, 0.0115, "litho_old", 2, 10, 1.25)
    pr.text("Fronda", 0, 0.024, 0.0165, "litho_old", 1, fine=0.07)
    q.append(pr.flat(-d / 2))
    q += [shell([(0.020, h), (0.020, h + 0.006), (0.014, h + 0.010), (0.014, h + 0.028), (0.017, h + 0.030), (0.017, h + 0.042), (0.0, h + 0.044)] if f else [(0.016, h), (0.016, h + 0.043), (0.0, h + 0.044)], 12, "brass", at=(-0.044, 0, 0), far_segs=6, name="cap"),
          tube([(0.002, 0, h - 0.002), (0.006, 0, h + 0.030), (0.052, 0, h + 0.030), (0.056, 0, h - 0.002)], 0.0045, 6 if f else 3, "tin", name="grip")]
    p.add([a.turn("z", 9).at(-0.109, 0, 0) for a in q])
    # Brasko: rings from dark to light
    r, h = 0.092, 0.214
    pr = Print()
    for k, (e, slot, mat) in enumerate(((0.082, 0, "paint_umber"), (0.064, 3, "litho_old"), (0.046, 0, "enamel_butter"), (0.028, 0, "paint_umber"))):
        pr.disc(0, 0.112, e, mat, slot, 18)
    pr.box((-0.090, 0.090), (0.092, 0.132), "paint_umber")
    pr.text("BRASKO", 0, 0.112, 0.024, "label_matt", 0, both=True, fine=0.06)
    p.add([a.turn("z", -7).at(0.096, 0, 0) for a in (drum(r, h, "litho_old", 1, 16, 9, 0.002), pr.round_(r, 16, 9), lid(r + 0.003, 0.026, "paint_umber", 0, 16, 9, 0, (0, 0, h - 0.004)))])
    # Gull & Co: a crate of matches, lying on the coffee because there was no other place
    w, d, h = 0.150, 0.092, 0.072
    pr = Print()
    a, b = w / 2 - 0.006, h - 0.006
    pr.shape([(-0.062, 0.050), (-0.030, 0.052), (0.000, 0.036), (0.030, 0.052), (0.062, 0.050), (0.030, 0.041), (0.004, 0.021), (-0.004, 0.021), (-0.030, 0.041)], "enamel_ink")
    pr.box((-a, a), (0.0, 0.010), "enamel_ink")
    z = 0.214 + 0.0235
    p.add([a_.turn("z", 24).at(0.103, 0.004, z) for a_ in (box_tin(w, d, h, "plastic_tomato", 0, 0.002, name="matches"), pr.flat(-d / 2))])
    p.colours({"oil": "moss", "olive": "plum", "rings": "apricot"})


@piece("keep_demijohn", group="building", size=(0.400, 0.500, 0.322), tris=(1400, 300), stands="free", loops=0.03)
def keep_demijohn(p):
    """Vinegar came in it, as much as a man could carry. The willow is older than the glass: it has been mended with twine."""
    f = p.near
    # what one sees of the glass: shoulders and neck
    p.add(shell([(0.134, 0.236), (0.132, 0.268), (0.116, 0.312), (0.086, 0.352), (0.048, 0.384), (0.034, 0.402), (0.031, 0.430), (0.038, 0.434), (0.038, 0.446), (0.030, 0.448)] if f else [(0.134, 0.236), (0.130, 0.275), (0.086, 0.352), (0.036, 0.398), (0.034, 0.447)], 18, "enamel_bottle", far_segs=9, name="glass"),
          shell([(0.024, 0.440), (0.029, 0.476), (0.026, 0.483), (0.0, 0.484)] if f else [(0.026, 0.440), (0.028, 0.483), (0.0, 0.484)], 10, "cork", at=(0.001, 0, 0.016), far_segs=5, name="cork"))
    # the basket: wide withies below, a thick rim, bands of a darker one
    wall = [(0.112, 0.0), (0.122, 0.010), (0.146, 0.080), (0.158, 0.160), (0.152, 0.236), (0.146, 0.262)] if f else [(0.112, 0.0), (0.146, 0.080), (0.158, 0.160), (0.147, 0.250), (0.157, 0.262), (0.146, 0.273), (0.134, 0.262)]
    p.add(shell(wall, 18, "straw", 1, far_segs=9, name="willow"),
          shell([(0.146, 0.262), (0.132, 0.250)], 18, "straw", 1, name="inside") if f else None)
    for r, z, w, slot in ((0.1485, 0.082, 0.0080, 2), (0.1545, 0.196, 0.0080, 2), (0.1455, 0.262, 0.0115, 1), (0.1135, 0.010, 0.0100, 2)) if f else ():
        n = 18
        p.add(tube([(r * math.cos(2 * math.pi * (k + 0.5) / n), r * math.sin(2 * math.pi * (k + 0.5) / n), z) for k in range(n)], w, 4, "straw", slot, closed=True, name="band"))
    # two ears to carry it by
    for s in (-1, 1):
        m = 6 if f else 4
        p.add(tube([(s * (0.146 + 0.046 * math.sin(math.pi * k / m)), 0.050 * math.cos(math.pi * k / m), 0.262 + 0.030 * math.sin(math.pi * k / m)) for k in range(m + 1)], 0.0100 if f else 0.0110, 6 if f else 4, "straw", 2, caps=False, name="ear"))
    if f:
        # the mended place, and what is left of a label tied to the neck
        p.add([tube([(0.157 * math.sin(a), -0.157 * math.cos(a), 0.204), (0.1605 * math.sin(a + 0.05), -0.1605 * math.cos(a + 0.05), 0.158), (0.152 * math.sin(a), -0.152 * math.cos(a), 0.086)], 0.0032, 4, "wool", name="twine") for a in (0.42, 0.50, 0.58)])
        p.add(decal([(-0.052, -0.1210, 0.300), (-0.004, -0.1290, 0.292), (0.000, -0.1130, 0.330), (-0.048, -0.1050, 0.338)], "front", "card", name="tag"))
    p.colours({"willow": "sand", "band": "clay"})


@piece("keep_tray", group="building", size=(0.470, 0.464, 0.088), tris=(420, 130), stands="free", loops=0.03)
def keep_tray(p):
    """The tray for the tea at four, put behind everything else because it is the only thing that fits there. It leans at the wall."""
    f, r = p.near, 0.235
    dish = [(0.0, 0.010), (r - 0.030, 0.010), (r - 0.012, 0.022), (r - 0.003, 0.024), (r, 0.020), (r - 0.012, 0.0), (0.0, 0.0)] if f else [(0.0, 0.010), (r - 0.026, 0.010), (r, 0.022), (r - 0.012, 0.0)]
    q = [shell(dish[::-1], 24, "enamel_bottle", 0, far_segs=14, name="tray")]
    pr = Print()
    pr.ring(0, 0, r - 0.040, 0.007, "enamel_mustard", 0, 24)
    if f:
        # a wreath, worn off where the pot stood
        pr.many([[(m * math.cos(t + e), m * math.sin(t + e)) for m, e in ((0.150, 0.0), (0.168, 0.075), (0.186, 0.0), (0.168, -0.075))] for k in range(14) if k not in (4, 5) for t in [2 * math.pi * k / 14]], "enamel_mustard")
    q.append(pr.flat(0).turn("x", -90).at(0, 0, 0.0108))
    # stands on its rim, the face to the room
    p.add([a.turn("x", 90).turn("x", -8).at(0, 0.013, r * math.cos(math.radians(8))) for a in q])
    p.colours({})


@piece("keep_ball", group="building", size=(0.236, 0.224, 0.236), tris=(420, 110), stands="free", loops=0.03)
def keep_ball(p):
    """Kicked up here one wet afternoon. Nobody ever admitted to it, and by the time the ladder was out it was soft."""
    f, r = p.near, 0.118
    n, m = (12, 9) if f else (8, 5)

    def spot(i, j):
        t, a = math.pi * i / m, 2 * math.pi * j / n
        x, y, z = r * math.sin(t) * math.cos(a), r * math.sin(t) * math.sin(a), -r * math.cos(t)
        # lying on its axis, and flat where it rests
        return x * math.cos(0.9) - z * math.sin(0.9), y, x * math.sin(0.9) + z * math.cos(0.9)

    def rest(x, y, z):
        return x, y, max(z + r * 0.90, 0.0)
    for j in range(n):
        stripe = j * 6 // n
        gore = [[spot(i, j + e) for e in (0, 1)] for i in range(m + 1)]
        p.add(surface([[rest(*q) for q in row] for row in gore], ("enamel_tomato", "label_matt", "enamel_navy")[stripe % 3], normals=[[tuple(c / r for c in q) for q in row] for row in gore], name="ball"))
    p.colours({})
