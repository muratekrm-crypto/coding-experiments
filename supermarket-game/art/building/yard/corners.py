"""What stands along the walls of the yard: a bench with a garden in pots, the butt under the gutter, crates that came back empty."""
from building.keepsakes.by_the_window import leaf
from furniture.common import *
from kit import *


def settle(p, dx, dy):
    """Moves everything so that the middle of the footprint is the origin."""
    p.parts = [q.at(dx, dy, 0) for q in p.parts]


def pot(x, y, r, h, z=0.0, turn=0, mat="brick", slot=0):
    """Terracotta: a rim as wide as a thumb, soil a finger below it."""
    f = near()
    prof = [(r * 0.70, 0.0), (r * 0.92, h - 0.030), (r * 0.93, h - 0.030), (r, h - 0.027), (r, h - 0.002), (r - 0.003, h), (r - 0.010, h), (r - 0.012, h - 0.016), (0.0, h - 0.012)] if f else [(r * 0.70, 0.0), (r, h), (0.0, h - 0.010)]
    return shell(prof, 11, mat, slot, mats=[None] * (len(prof) - 2) + ["soil"], far_segs=7, at=(x, y, z), name="pot")


def geranium(x, y, z, k, flower="plastic_tomato", spread=0.075, n=15, seed=0):
    """Round leaves on short stalks, and heads of flowers above them."""
    f = near()
    q = []
    for i in range(n if f else n * 2 // 3):
        t = (i + 0.5) / (n if f else n * 2 // 3)
        a = i * 137.5 + seed
        r = spread * math.sqrt(t)
        q.append(leaf((x + r * math.cos(math.radians(a)) * 0.6, y + r * math.sin(math.radians(a)) * 0.6, z + k * (1 - 0.75 * t)), a, 48 - 50 * t, 0.070 + 0.012 * (i % 3), 0.058 if f else 0.070, ("leaf_dark", "enamel_bottle", "leaf_dark")[i % 3], 0.7, 2))
    for j in range(4):
        a = seed + 100 + j * 97
        c = (x + spread * 0.55 * math.cos(a), y + spread * 0.5 * math.sin(a), z + k + 0.045 + 0.022 * (j % 3))
        q.append(wire([(x, y, z), c], 0.0018, 3, "leaf_dark", name="stem"))
        for b in range(5 if f else 1):
            q.append(ball(0.0135 if f else 0.026, (c[0] + 0.017 * math.cos(b * 1.26) * f, c[1] + 0.017 * math.sin(b * 1.26) * f, c[2] + 0.008 * (b % 2)), 5, 3, flower, name="flower"))
    return q


@piece("yard_bench", group="building", size=(1.723, 1.398, 0.389), tris=(4400, 1500), stands="wall", loops=0.05)
def yard_bench(p):
    """A shelf that came out of the shop, on two crates. One end is for pots, the other for sitting: the mug says which."""
    f = p.near
    # the board still has the paint of the shelves on it, and the marks of what it carried
    p.add(board(1.44, (-0.215, 0.105), 0.032, "wood_paint_milk", 1, at=(0.06, 0, 0.420), edge="round", bevel=0.010, name="seat"))
    for x in (-0.42, 0.54):
        q = []
        for s in (-1, 1):
            q += [block((s * 0.150 - 0.007, s * 0.150 + 0.007), (-0.160, 0.085), (0.012 + 0.137 * k, 0.012 + 0.137 * k + 0.110), "wood_pine", 0, 0.002 if f else 0, name="slat") for k in range(3)]
        q += [block((-0.158, 0.158), (-0.175, -0.161), (0.012 + 0.137 * k, 0.012 + 0.137 * k + 0.110), "wood_pine", 0, 0.002 if f else 0, name="slat") for k in range(3)]
        q += [block((s * 0.137 - 0.009, s * 0.137 + 0.009), (-0.160, -0.140), (0, 0.418), "wood_pine", name="post") for s in (-1, 1)]
        q.append(decal([(-0.143, -0.150, 0.010), (0.143, -0.150, 0.010), (0.143, -0.150, 0.415), (-0.143, -0.150, 0.415)], "front", "wood_walnut", dim=0.35, name="dark"))
        q.append(letters("PEARS" if x < 0 else "PLUMS", 0, 0.205, -0.1756, 0.062, "paint_sign", face="grotesk", fine=0.05, width=0.215))
        p.add([a.turn("z", 2 if x < 0 else -3).at(x, 0, 0) for a in q])
    top = 0.452
    p.add(pot(-0.52, -0.030, 0.092, 0.150, top), geranium(-0.52, -0.030, top + 0.140, 0.080, seed=20))
    p.add(pot(-0.29, -0.055, 0.074, 0.120, top), geranium(-0.29, -0.055, top + 0.110, 0.055, "plastic_apricot", 0.058, 12, 70))
    # chives in a tin
    p.add(shell([(0.050, 0), (0.050, 0.108), (0.047, 0.108), (0.046, 0.096), (0, 0.098)], 12, "enamel_butter", mats=[None] * 3 + ["soil"], far_segs=8, at=(-0.115, -0.050, top), name="tin"))
    for i in range(14 if f else 11):
        a = i * 137.5
        r = 0.006 + 0.026 * (i / 14)
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        p.add(strip([(-0.115 + r * c, -0.050 + r * s, top + 0.092), (-0.115 + 1.5 * r * c, -0.050 + 1.5 * r * s, top + 0.180), (-0.115 + 2.6 * r * c, -0.050 + 2.6 * r * s, top + 0.215 + 0.012 * (i % 4))], [0.0038, 0.0032, 0.0012], (0.25 * c, -1, 0), "leaf_dark", name="blade"))
    # the mug, and yesterday's paper folded to the crossword
    p.add(shell([(0.032, 0), (0.038, 0.004), (0.039, 0.080), (0.0375, 0.082), (0.036, 0.080), (0.035, 0.066), (0, 0.066)], 14, "ceramic", mats=[None] * 5 + ["wood_walnut"], far_segs=9, at=(0.40, -0.075, top), name="mug"),
          shell([(0.0394, 0.030), (0.0394, 0.052)], 14, "enamel_sky", far_segs=9, at=(0.40, -0.075, top), name="band"),
          tube(bend([(0.437, -0.075, top + 0.064), (0.468, -0.079, top + 0.062), (0.464, -0.079, top + 0.022), (0.436, -0.075, top + 0.018)], 0.012), 0.0048, 5, "ceramic", name="ear"))
    p.add(block((-0.105, 0.105), (-0.072, 0.072), (0, 0.011), "newsprint", 0, 0.003 if f else 0, name="paper").turn("z", 12).at(0.62, -0.050, top))
    # behind it the tomato in the old wash tub, tied to three canes
    x, y = -0.700, 0.030
    tub = [(0.105, 0.0), (0.132, 0.250), (0.137, 0.256), (0.137, 0.264), (0.129, 0.262), (0.126, 0.236), (0, 0.242)]
    p.add(shell(tub if f else [(0.105, 0), (0.135, 0.262), (0, 0.24)], 16, "steel", mats=[None] * 5 + ["soil"] if f else [None, "soil"], far_segs=9, at=(x, y, 0), name="tub"))
    tip = (x + 0.006, y + 0.015, 1.375)
    for a in (90, 210, 330):
        b = (x + 0.082 * math.cos(math.radians(a)), y + 0.082 * math.sin(math.radians(a)), 0.225)
        p.add(tube([b, tuple(q + 0.02 * (q - r) for q, r in zip(tip, b))], 0.0052, 5 if f else 3, "straw", name="cane"))
    p.add(wire([(x + 0.02, y, 0.23), (x - 0.02, y - 0.02, 0.60), (x + 0.02, y - 0.01, 0.95), (x + 0.004, y, 1.24)], 0.0055, 5 if f else 3, "leaf_dark", name="stem"))
    for i in range(26):
        t = i / 25
        a = i * 137.5 + 30
        z = 0.36 + 0.90 * t
        long = 0.155 - 0.080 * t
        p.add(leaf((x + 0.012 * math.cos(a), y - 0.01, z), a, 28 - 12 * (i % 3), long, 0.075 - 0.03 * t, ("leaf_dark", "leaf_dark", "enamel_bottle")[i % 3], 0.95, 2))
    for (dx, dy, z, r, mat) in ((0.052, -0.085, 0.52, 0.026, "plastic_tomato"), (-0.030, -0.095, 0.60, 0.022, "plastic_apricot"), (0.075, -0.060, 0.68, 0.028, "plastic_tomato"), (0.012, -0.090, 0.80, 0.024, "plastic_tomato"), (-0.050, -0.070, 0.90, 0.018, "enamel_mint")):
        p.add(ball(r, (x + dx, y + dy, z), 9, 6, mat, name="tomato").scale(1, 1, 1))
    # the can, on its way to them
    c = (0.715, -0.030)
    can = [(0.076, 0), (0.078, 0.004), (0.078, 0.160), (0.070, 0.176), (0.070, 0.182), (0.066, 0.180), (0.064, 0.150), (0, 0.150)]
    q = [shell(can if f else [(0.077, 0), (0.077, 0.170), (0.066, 0.180), (0, 0.15)], 14, "steel", far_segs=9, name="can"),
         tube([(-0.070, 0, 0.040), (-0.150, 0, 0.130), (-0.196, 0, 0.196)], [0.016, 0.0115, 0.0095], 7 if f else 4, "steel", name="spout"),
         shell([(0.010, 0), (0.030, 0.026), (0, 0.032)], 10, "brass", far_segs=6, name="rose").turn("y", -48).at(-0.194, 0, 0.194),
         tube(bend([(0.070, 0, 0.040), (0.140, 0, 0.090), (0.115, 0, 0.215), (0.0, 0, 0.240), (-0.055, 0, 0.176)], 0.05), 0.0058, 6 if f else 3, "steel", name="handle")]
    p.add([a.turn("z", 128).at(*c, 0) for a in q])
    settle(p, -0.011, 0.024)
    p.colours({"board": "mint"})


@piece("yard_butt", group="building", size=(0.637, 2.655, 0.796), tris=(1760, 420), stands="wall", loops=0.05)
def yard_butt(p):
    """The butt under the gutter. The lid was the end of a cheese box."""
    f = p.near
    y = 0.030
    r = lambda z: 0.262 + 0.050 * math.sin(math.pi * min(1, max(0, z / 0.86)))
    levels = [0.0, 0.10, 0.27, 0.43, 0.59, 0.76, 0.86] if f else [0.0, 0.43, 0.86]
    n = 18
    # staves: dark joints between them, laid on as thin lines
    prof = [(r(z), z) for z in levels] + [(r(0.86) - 0.022, 0.86), (r(0.80) - 0.022, 0.805), (0, 0.805)]
    p.add(shell(prof, n, "wood_beam", 0, mats=[None] * (len(prof) - 2) + ["glass_brown"], far_segs=10, grain="along", at=(0, y, 0.06), name="staves"))
    if f:
        for k in range(n):
            a = 2 * math.pi * k / n + math.pi / 2
            c, s = math.cos(a), math.sin(a)
            p.add(strip([((r(z) + 0.0007) * c, y + (r(z) + 0.0007) * s, 0.06 + z) for z in levels], 0.0042, (c, s, 0), "enamel_ink", name="joint"))
    for z, wide in ((0.075, 0.034), (0.255, 0.028), (0.605, 0.028), (0.785, 0.034)):
        p.add(shell([(r(z - wide / 2) + 0.002, z - wide / 2), (r(z - wide / 2) + 0.0055, z - wide / 2 + 0.002), (r(z + wide / 2) + 0.0055, z + wide / 2 - 0.002), (r(z + wide / 2) + 0.002, z + wide / 2)] if f else [(r(z) + 0.004, z - wide / 2), (r(z) + 0.004, z + wide / 2)], n, "rust", far_segs=10, at=(0, y, 0.06), name="hoop"))
    # two bricks under it
    p.add([block((x - 0.055, x + 0.055), (y - 0.20, y + 0.20), (0, 0.061), "brick", 0, 0.006 if f else 0, name="brick") for x in (-0.15, 0.15)])
    # the lid, pushed aside for the pipe
    p.add([block((-0.262 + 0.131 * k + 0.001, -0.262 + 0.131 * (k + 1) - 0.001), (-w, w), (0, 0.020), "wood_pine", 0, 0.003 if f else 0, grain="y", name="lid") .turn("z", 24).at(-0.030, y - 0.075, 0.922) for k, w in enumerate((0.150, 0.262, 0.262, 0.150))])
    if f:
        p.add(tube(bend([(-0.075, y - 0.075, 0.940), (-0.075, y - 0.075, 0.985), (0.030, y - 0.040, 0.985), (0.030, y - 0.040, 0.940)], 0.02), 0.0065, 5, "canvas", name="loop"))
    # the pipe comes down the wall and turns into it
    back = 0.350 - 0.050
    way = bend([(0.150, back, 2.655), (0.150, back, 1.180), (0.120, y + 0.150, 1.010), (0.120, y + 0.150, 0.880)], 0.07)
    p.add(tube(way, 0.036, 9 if f else 5, "iron_old", 1, name="pipe"))
    p.add([shell([(0.038, -0.030), (0.0455, -0.026), (0.0455, 0.026), (0.038, 0.030)], 9, "iron_old", 1, far_segs=5, at=(0.150, back, z), name="collar") for z in (2.10, 1.36)])
    # a tap that drips, and what grows below it
    p.add(tube([(0, y - r(0.2) + 0.005, 0.26), (0, y - r(0.2) - 0.055, 0.26), (0, y - r(0.2) - 0.062, 0.232)], 0.0095, 7 if f else 4, "brass", name="tap"), block((-0.026, 0.026), (y - r(0.2) - 0.040, y - r(0.2) - 0.032), (0.268, 0.292), "brass", name="key"))
    for i in range(9 if f else 4):
        a = -170 + i * 19 if f else -170 + i * 45
        p.add(leaf((0.05 * math.cos(math.radians(a)) + 0.015, y - r(0.2) - 0.060 + 0.02 * math.sin(math.radians(a)), 0.002), a, 62 - 6 * (i % 3), 0.105 + 0.02 * (i % 3), 0.022, "leaf_dark", 0.7, 2))
    settle(p, 0.010, 0.052)
    p.colours({"pipe": "bottle"})


@piece("yard_crates", group="building", size=(0.969, 1.028, 0.377), tris=(4600, 1500), stands="wall", loops=0.04)
def yard_crates(p):
    """Crates that should have gone back years ago. One is a cupboard for flowerpots, one holds the milk bottles for tomorrow."""
    f = p.near

    def crate(text, turned=False, slot=0, fill=True):
        """0.46 wide, 0.32 deep, 0.29 high. Open at the top, or lying on its side with the opening to the front."""
        w, d, h = 0.230, 0.160, 0.290
        q = []
        for k in range(3):
            a = 0.004 + 0.096 * k
            for s in (-1, 1):
                q.append(block((-w, w), (s * d - 0.0055, s * d + 0.0055), (a, a + 0.084), "wood_pine", slot, 0.002 if f else 0, name="slat"))
            q += [block((s * (w - 0.006) - 0.006, s * (w - 0.006) + 0.006), (-d + 0.006, d - 0.006), (a, a + 0.084), "wood_pine", slot, 0.002 if f else 0, name="end") for s in (-1, 1)]
        q += [block((s * 0.206 - 0.011, s * 0.206 + 0.011), (t * 0.141 - 0.011, t * 0.141 + 0.011), (0, h + 0.004), "wood_pine", slot, name="post") for s in (-1, 1) for t in (-1, 1)]
        q.append(block((-w + 0.012, w - 0.012), (-d + 0.006, d - 0.006), (0.0, 0.012), "wood_pine", slot, name="ground"))
        if text:
            q.append(letters(text, 0, 0.145, -d - 0.0062, 0.070, "paint_sign", face="grotesk", fine=0.05, width=0.300))
        return q

    p.add([a.turn("z", 3).at(-0.235, 0.020, 0) for a in crate("APPLES")])
    p.add([a.turn("z", -4).at(0.255, 0.030, 0) for a in crate("PEARS")])
    p.add([a.turn("z", -6).at(-0.215, 0.025, 0.296) for a in crate("APPLES")])
    # one on its side: pots in pots
    side = [a.turn("x", 90).at(0, 0.145, 0.160) for a in crate(None)]
    p.add([a.turn("z", 5).at(-0.200, 0.020, 0.594) for a in side])
    for (x, r, z) in ((-0.30, 0.062, 0.0), (-0.30, 0.060, 0.050), (-0.30, 0.058, 0.098), (-0.150, 0.070, 0.0), (-0.150, 0.068, 0.056)):
        p.add(pot(x, -0.02, r, 0.100, 0.612 + z))
    # on top a pot upside down, and one with a cutting
    p.add(pot(0, 0, 0.066, 0.110).turn("x", 180).at(-0.33, 0.02, 1.028))
    # milk bottles, rinsed, in the pear crate
    for i in range(4):
        for j in range(2):
            if (i, j) == (2, 0):
                continue
            prof = [(0.036, 0.0), (0.038, 0.006), (0.038, 0.130), (0.020, 0.178), (0.019, 0.200), (0.0225, 0.206), (0.0225, 0.218), (0.016, 0.218)]
            p.add(shell(prof if f else [(0.038, 0), (0.038, 0.13), (0.021, 0.18), (0.021, 0.218), (0.0, 0.215)], 10, "ceramic" if (i, j) == (0, 1) else "glass_pressed", far_segs=6, at=(0.115 + 0.092 * i, -0.040 + 0.110 * j, 0.110), name="bottle"))
    settle(p, -0.011, -0.025)
    p.colours({})


@piece("yard_bike", group="building", size=(1.772, 1.028, 0.561), tris=(4600, 1800), stands="free", loops=0.02)
def yard_bike(p):
    """The delivery bicycle: a small wheel in front so that the basket is low, and a plate in the frame with the name on it. It leans on the
    wall behind it with its handlebar, as it did every evening. Slot 1 is the frame, slot 2 the letters."""
    f = p.near
    n = 8 if f else 6
    q = []
    t = lambda a, r, mat="enamel_bottle", slot=1, name="tube", **k: tube(a, r, n, mat, slot, name=name, **k)
    crank, seat, head0, head1, rear, front = (-0.10, 0, 0.29), (-0.27, 0, 0.80), (0.40, 0, 0.62), (0.375, 0, 0.84), (-0.54, 0, 0.335), (0.545, 0, 0.245)
    q += [t([crank, seat], 0.016), t([crank, head0], 0.018), t([seat[:2] + (0.76,), head1[:2] + (0.80,)], 0.016), t([head0, head1], 0.021, name="head")]
    for y in (-0.06, 0.06):
        q += [t([(crank[0], y * 0.6, crank[2]), (rear[0], y, rear[2])], 0.0095), t([(seat[0] - 0.01, y * 0.35, seat[2] - 0.05), (rear[0], y, rear[2])], 0.0085)]
        q.append(tube(bend([(0.405, y, 0.600), (0.425, y, 0.50), (front[0], y, front[2])], 0.08), 0.0115, n, "enamel_bottle", 1, name="fork"))
    # wheels: tyre, rim, spokes, hub
    for (x, _, z), r in ((rear, 0.330), (front, 0.240)):
        m = 24 if f else 16
        ring_ = [(x + (r - 0.017) * math.cos(2 * math.pi * k / m), 0, z + (r - 0.017) * math.sin(2 * math.pi * k / m)) for k in range(m)]
        q.append(tube(ring_, 0.0175, 6 if f else 5, "rubber", closed=True, name="tyre"))
        if f:
            q.append(tube([(x + (r - 0.041) * math.cos(2 * math.pi * k / m), 0, z + (r - 0.041) * math.sin(2 * math.pi * k / m)) for k in range(m)], 0.0085, 4, "steel", closed=True, name="rim"))
        spokes = 14
        for k in range(spokes):
            a = 2 * math.pi * (k + 0.5) / spokes
            b = a + (0.5 if k % 2 else -0.5)
            q.append(wire([(x + 0.022 * math.cos(b), 0.016 * (-1) ** (k // 2), z + 0.022 * math.sin(b)), (x + (r - 0.042) * math.cos(a), 0, z + (r - 0.042) * math.sin(a))], 0.0017 if f else 0.0026, 3, "steel", name="spoke"))
        q.append(tube([(x, -0.068, z), (x, 0.068, z)], 0.0165, n, "steel", name="hub"))
    # guards
    for (x, _, z), r, a0, a1 in ((rear, 0.352, 20, 200), (front, 0.262, 35, 165)):
        m = 12 if f else 8
        line = [(x + r * math.cos(math.radians(a0 + (a1 - a0) * k / m)), z + r * math.sin(math.radians(a0 + (a1 - a0) * k / m))) for k in range(m + 1)]
        q.append(surface([[(a, y, c + dz) for a, c in line[::-1]] for y, dz in ((-0.031, -0.010), (-0.018, 0.003), (0.018, 0.003), (0.031, -0.010))], "enamel_bottle", 1, back="same", thick=0.002, name="guard"))
    # the plate in the frame, on both sides
    plate_ = [(-0.235, 0.735), (0.345, 0.775), (0.372, 0.655), (-0.075, 0.345), (-0.115, 0.360)]
    q.append(prism(plate_[::-1], (-0.004, 0.004), "y", "enamel_bottle", 1, name="plate"))
    for s in (1, -1):
        word = [letters("E. QUILL", 0, 0.052, 0, 0.066, "paint_gold", 2, face="caprasimo", fine=0.03 if f else 0.06, width=0.400), letters("& DAUGHTER", 0, -0.030, 0, 0.036, "paint_gold", 2, face="caprasimo", fine=0.05 if f else 0.09, width=0.300)]
        for w in word:
            w = w.turn("y", -3.5)
            if s < 0:
                w = w.turn("z", 180)
            q.append(w.at(0.085 if s > 0 else 0.085, -0.0052 * s, 0.665))
    # chain wheel, guard, cranks
    q.append(shell([(0.088, -0.004), (0.093, 0), (0.088, 0.004), (0.02, 0.006), (0, 0.006)], 16, "steel", axis="y", far_segs=9, at=(crank[0], -0.052, crank[2]), name="wheel"))
    q += [tube([(crank[0], -0.068, crank[2]), (crank[0] + 0.145, -0.072, crank[2] - 0.075)], 0.0085, n, "steel", name="crank"), tube([(crank[0], 0.058, crank[2]), (crank[0] - 0.145, 0.062, crank[2] + 0.075)], 0.0085, n, "steel", name="crank")]
    q += [block((crank[0] + s * 0.145 - 0.034, crank[0] + s * 0.145 + 0.034), ((-0.150, -0.078) if s > 0 else (0.068, 0.140)), (crank[2] - s * 0.075 - 0.011, crank[2] - s * 0.075 + 0.011), "rubber", bevel=0.003 if f else 0, name="pedal") for s in (1, -1)]
    q += [tube([(rear[0], -0.056, rear[2] + s * 0.035), (crank[0], -0.054, crank[2] + s * 0.088)], 0.0042, 3, "iron_old", name="chain") for s in (-1, 1)]
    # saddle, spread by forty years, on springs
    q += [tube([(-0.27, 0, 0.78), (-0.285, 0, 0.90)], 0.012, n, "steel", name="post")]
    saddle = [(-0.425, -0.090), (-0.385, -0.106), (-0.270, -0.070), (-0.150, -0.022), (-0.135, 0), (-0.150, 0.022), (-0.270, 0.070), (-0.385, 0.106), (-0.425, 0.090)]
    q.append(prism(saddle, (0.925, 0.968), "z", "leather", bevel=(0, 0.018) if f else 0, segs=2 if f else 1, name="saddle"))
    if f:
        q += [spring((-0.385, y, 0.880), 0.016, 0.048, 3, 0.0028, segs=6) for y in (-0.055, 0.055)]
        q.append(tube([(-0.385, -0.055, 0.880), (-0.285, 0, 0.895), (-0.385, 0.055, 0.880)], 0.005, 4, "steel", name="rail"))
    # handlebar with a bell and a bag of canvas that has kept its shape
    q.append(tube([(0.372, 0, 0.84), (0.366, 0, 0.965)], 0.0115, n, "steel", name="stem"))
    q.append(tube(bend([(0.215, -0.265, 0.975), (0.330, -0.245, 0.990), (0.366, 0, 0.965), (0.330, 0.245, 0.990), (0.215, 0.265, 0.975)], 0.08), 0.011, n, "steel", name="bar"))
    q += [tube([(0.145, s * 0.267, 0.966), (0.250, s * 0.260, 0.980)], 0.0165, n, "rubber", name="grip") for s in (-1, 1)]
    q.append(ball(0.024, (0.345, -0.115, 1.005), 10, 6, "brass", name="bell"))
    # the carrier over the small wheel, and the basket in it
    q += [tube([(0.395, y, 0.80), (0.850, y, 0.560)], 0.0065, 4, "enamel_bottle", 1, name="stay") for y in (-0.15, 0.15)]
    q += [tube([(0.545, y, 0.245), (0.640, y * 1.6, 0.545)], 0.0065, 4, "enamel_bottle", 1, name="stay") for y in (-0.066, 0.066)]
    x0, x1, y0, z0, z1, flare = 0.455, 0.845, 0.170, 0.548, 0.820, 0.022
    rows = 5 if f else 2
    outline = [(x0, -y0), (x1, -y0), (x1, y0), (x0, y0)]
    for (a, b), (c, d) in zip(outline, outline[1:] + outline[:1]):
        cx, cy = (x0 + x1) / 2, 0
        m = 7 if f else 2
        grid = []
        for r in range(rows):
            h = r / (rows - 1)
            k = 1 + flare / 0.17 * h
            grid.append([(cx + (a + (c - a) * i / (m - 1) - cx) * k, (b + (d - b) * i / (m - 1)) * k, z0 + (z1 - z0) * h) for i in range(m)])
        q.append(surface(grid, "straw", 0, back="same", thick=0.012, name="wicker"))
        k = 1 + flare / 0.17
        q.append(tube([(cx + (a - cx) * k, b * k, z1), (cx + (c - cx) * k, d * k, z1)], 0.0125, 6 if f else 4, "straw", name="rim"))
        if f:
            for h in (0.30, 0.62):
                k = 1 + flare / 0.17 * h
                q.append(tube([(cx + (a - cx) * k, b * k, z0 + (z1 - z0) * h), (cx + (c - cx) * k, d * k, z0 + (z1 - z0) * h)], 0.0072, 4, "straw", name="band"))
    q.append(decal([(x0 + 0.004, -y0 + 0.004, z0 + 0.004), (x1 - 0.004, -y0 + 0.004, z0 + 0.004), (x1 - 0.004, y0 - 0.004, z0 + 0.004), (x0 + 0.004, y0 - 0.004, z0 + 0.004)], "top", "straw", dim=0.5, name="ground"))
    # a blanket for whoever rides in it: he is too large now
    top = [[(x0 + 0.03 + 0.33 * i / 5, -0.135 + 0.27 * j / 4, z0 + 0.075 + 0.018 * math.sin(i * 1.7 + j) + 0.02 * math.exp(-((i - 2.5) ** 2 + (j - 2) ** 2) / 3) * -1) for i in range(6)] for j in range(5)]
    q.append(surface(top, "cloth_tartan", 0, name="blanket"))
    # it leans: the back is where the wall is
    lean = [a.turn("x", -8) for a in q if a]
    low = min(v[2] for a in lean for v in a.v)
    p.add([a.at(0.005, -0.134, -low) for a in lean])
    p.colours({"frame": "bottle", "letters": "brass"})
    p.closeup(at=(0.4, 0, 0.7), distance=1.2)


@piece("yard_ball", group="building", size=(0.212, 0.212, 0.212), tris=(500, 170), stands="floor", loops=0.0)
def yard_ball(p):
    """A leather football, laced, and soft since the summer before last. It lies where everything in this yard ends up: on the drain."""
    f = p.near
    r = 0.106
    p.add(ball(r, (0, 0, r), 16, 9, "leather", name="ball") if f else lathe([(r * math.sin(math.pi * k / 6), -r * math.cos(math.pi * k / 6)) for k in range(7)], 16, "leather", at=(0, 0, r), far_segs=16, name="ball"))
    if f:
        q = r + 0.0006
        for turn, tip in ((0, 0), (0, 58), (0, -58), (90, 24), (90, 90)):
            n = 18
            ring_ = [(math.cos(2 * math.pi * k / n), math.sin(2 * math.pi * k / n)) for k in range(n + 1)]
            seam = surface([[(q * c, q * s, h) for c, s in ring_] for h in (-0.0014, 0.0014)], "enamel_ink", name="seam")
            p.add(seam.turn("x", tip if tip else 0).turn("z", turn).at(0, 0, r))
        p.add([block((-0.014, 0.014), (-0.0022, 0.0022), (0, 0.0022), "cotton", name="lace").at(0, 0.010 * (k - 1.5), 0).turn("x", 32).at(0, -0.052, r + 0.091) for k in range(4)])
    p.colours({})
