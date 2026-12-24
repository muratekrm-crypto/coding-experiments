"""The back room, where forty years of mornings began: what stands on the sill over the yard, a shelf whose jars hang by their lids, what
hangs on pegs, and a rug made of old aprons."""
from building.keepsakes.by_the_window import leaf
from building.keepsakes.print import *
from furniture.common import *
from kit import *


@piece("keep_sill", group="building", size=(0.982, 0.268, 0.197), tris=(3400, 900), stands="floor", loops=0.03)
def keep_sill(p):
    """A cutting in a jam jar, the mug with the marmalade spoon in it, glasses on the crossword, and the small wireless that gets one station."""
    f = p.near
    # the cutting: water, roots, and a leaf that did not make it
    x, y = -0.420, 0.010
    p.add(shell([(0.030, 0), (0.035, 0.005), (0.035, 0.088), (0.029, 0.100), (0.031, 0.104), (0.031, 0.110), (0.027, 0.110)] if f else [(0.035, 0), (0.035, 0.092), (0.030, 0.110), (0, 0.108)], 14, "glass_pressed", far_segs=9, at=(x, y, 0), name="jar"))
    p.add(wire([(x + 0.004, y, 0.070), (x - 0.004, y, 0.128), (x + 0.010, y - 0.004, 0.190)], 0.0028, 5 if f else 3, "leaf_dark", name="stem"))
    for i, (turn, up, long) in enumerate(((20, 45, 0.085), (150, 40, 0.080), (260, 55, 0.075), (80, 62, 0.070), (205, 70, 0.066), (320, 74, 0.060))):
        p.add(leaf((x + 0.002 * i - 0.004, y - 0.0005 * i, 0.120 + 0.013 * i), turn, up, long, 0.046, ("enamel_mint", "leaf_dark", "leaf_dark", "enamel_mint", "leaf_dark", "enamel_mint")[i], 0.9, 3 if f else 2))
    # the mug
    x, y = -0.255, -0.022
    r = 0.041
    p.add(shell([(r - 0.006, 0), (r - 0.001, 0.004), (r, 0.084), (r - 0.0015, 0.087), (r - 0.004, 0.084), (r - 0.005, 0.066), (0, 0.066)] if f else [(r - 0.003, 0), (r, 0.087), (r - 0.004, 0.084), (0, 0.066)], 14, "ceramic", mats=[None] * 5 + ["wood_walnut"] if f else [None, None, "wood_walnut"], far_segs=10, at=(x, y, 0), name="mug"))
    for z in (0.020, 0.036, 0.052, 0.068):
        p.add(shell([(r + 0.0005, z - 0.0045), (r + 0.0005, z + 0.0045)], 14, "enamel_navy", far_segs=10, at=(x, y, 0), name="band"))
    p.add(tube(bend([(x + r - 0.002, y - 0.004, 0.070), (x + r + 0.030, y - 0.010, 0.068), (x + r + 0.026, y - 0.010, 0.024), (x + r - 0.002, y - 0.004, 0.018)], 0.013), 0.005, 6 if f else 4, "ceramic", name="ear"))
    p.add(tube([(x - 0.010, y + 0.012, 0.060), (x - 0.034, y + 0.032, 0.146)], [0.0026, 0.0036], 5 if f else 3, "steel", name="spoon"))
    # where it stood on the other mornings
    p.add(ring_stain((x + 0.080, y - 0.028, 0), 0.036), ring_stain((x + 0.016, y + 0.040, 0), 0.036))
    # the crossword, folded to a quarter, its pencil and her glasses on it
    x, y = -0.035, -0.012
    paper = [block((-0.092, 0.092), (-0.068, 0.068), (0, 0.007), "newsprint", 0, 0.002 if f else 0, name="paper")]
    n = 9
    s, x0, y0, z = 0.0118, -0.082, -0.050, 0.0076
    black = {(0, 3), (1, 1), (1, 5), (1, 7), (2, 3), (3, 0), (3, 4), (3, 6), (4, 2), (4, 6), (5, 2), (5, 4), (5, 8), (6, 5), (7, 1), (7, 3), (7, 7), (8, 5)}
    flat_ = lambda a, b, c, d, h: [(a, c, h), (b, c, h), (b, d, h), (a, d, h)]
    paper.append(decal(flat_(x0 - 0.0015, x0 + n * s + 0.0015, y0 - 0.0015, y0 + n * s + 0.0015, z), "top", "label_matt", name="grid"))
    if f:
        for k in range(n + 1):
            paper.append(decal(flat_(x0 + k * s - 0.0004, x0 + k * s + 0.0004, y0, y0 + n * s, z + 0.0004), "top", "paint_sign", name="line"))
            paper.append(decal(flat_(x0, x0 + n * s, y0 + k * s - 0.0004, y0 + k * s + 0.0004, z + 0.0004), "top", "paint_sign", name="line"))
        for i, j in black:
            paper.append(decal(flat_(x0 + j * s, x0 + (j + 1) * s, y0 + i * s, y0 + (i + 1) * s, z + 0.0006), "top", "paint_sign", name="square"))
        # one word is in: DOVER would fit, she wrote TWINE
        paper += [letters(c, 0, 0, 0, 0.0072, "enamel_navy", face="hand", fine=0.12).turn("x", -90).at(x0 + (4 + 0) * s + s * k + 0.5 * s, y0 + 8.5 * s - 0.0, z + 0.0008) for k, c in enumerate("TW") if (8, 4 + k) not in black]
        for k in range(9):
            paper.append(decal(flat_(0.034, 0.084 - 0.012 * (k % 4 == 3), 0.050 - 0.0115 * k, 0.0535 - 0.0115 * k, z), "top", "paint_sign", dim=1.0, name="clue"))
    p.add([a.turn("z", -9).at(x, y, 0) for a in paper])
    pencil = [tube([(-0.070, 0, 0), (0.052, 0, 0)], 0.0036, 6 if f else 4, "enamel_mustard", name="pencil"), shell([(0.0036, 0), (0.0012, 0.012), (0, 0.016)], 6, "wood_pine", far_segs=4, name="tip").turn("y", 90).at(0.052, 0, 0)]
    p.add([a.turn("z", 52).at(0.092, 0.030, 0.0040) for a in pencil])
    g = []
    for s in (-1, 1):
        ring_ = [(s * 0.030 + 0.0225 * math.cos(2 * math.pi * k / 12), 0.0, 0.0215 + 0.0195 * math.sin(2 * math.pi * k / 12)) for k in range(12)]
        g.append(tube(ring_ if f else ring_[::2], 0.0021, 5 if f else 3, "wood_walnut", closed=True, name="glasses"))
        g.append(tube([(s * 0.052, 0, 0.026), (s * 0.055, 0.060, 0.018), (s * 0.050 - 0.004, 0.098, 0.002)], 0.0019, 4 if f else 3, "wood_walnut", name="arm"))
    g.append(tube([(-0.010, 0, 0.028), (0, -0.002, 0.031), (0.010, 0, 0.028)], 0.002, 4 if f else 3, "wood_walnut", name="bridge"))
    p.add([a.turn("z", 20).at(x - 0.026, y - 0.032, 0.0085) for a in g])
    # the wireless: bakelite, a cloth front, a dial
    x, y, w, h, d = 0.325, 0.018, 0.128, 0.172, 0.056
    body = [(-w, 0.008), (w, 0.008), (w, h, 0.045, 4), (-w, h, 0.045, 4)]
    q = [prism(body, (-d, d), "y", "leather", 0, bevel=(0, 0.010) if f else 0, segs=2 if f else 1, round_segs=4 if f else 2, name="case")]
    q.append(plate([(-w + 0.018, 0.074), (w - 0.018, 0.074), (w - 0.018, h - 0.016, 0.030, 3), (-w + 0.018, h - 0.016, 0.030, 3)], 0.001, "y", -d - 0.0012, "cloth_cord", 1, name="front"))
    if f:
        q += [block((-w + 0.030 + k * 0.0425, -w + 0.036 + k * 0.0425), (-d - 0.005, -d - 0.001), (0.074, h - 0.018 - 0.012 * (k in (0, 4))), "leather", 0, 0.0015, name="rib") for k in range(5)]
        q[-5:] = [a.at(0.010, 0, 0) for a in q[-5:]]
    q.append(plate([(-0.062, 0.026), (0.062, 0.026), (0.062, 0.062), (-0.062, 0.062)], 0.0015, "y", -d - 0.0016, "enamel_butter", name="dial"))
    if f:
        q += [decal([(a - 0.0006, -d - 0.0022, 0.046), (a + 0.0006, -d - 0.0022, 0.046), (a + 0.0006, -d - 0.0022, 0.046 + 0.004 + 0.004 * (k % 3 == 0)), (a - 0.0006, -d - 0.0022, 0.046 + 0.004 + 0.004 * (k % 3 == 0))], "front", "paint_sign", name="mark") for k, a in enumerate([-0.054 + 0.009 * i for i in range(13)])]
        q.append(letters("HARBOUR RADIO", 0, 0.034, -d - 0.0022, 0.0062, "paint_sign", face="grotesk", fine=0.10, width=0.066))
    q.append(block((0.0170, 0.0190), (-d - 0.0035, -d - 0.0020), (0.028, 0.060), "enamel_tomato", name="needle"))
    for s in (-1, 1):
        q.append(shell([(0.0150, 0), (0.0145, 0.012), (0.012, 0.014), (0, 0.014)], 12, "enamel_oat", ribs=(0,) if f else (), rib=0.3, far_segs=8, axis="z", name="knob").turn("x", 90).at(s * 0.092, -d - 0.0005, 0.044))
    q += [block((s * 0.095 - 0.014, s * 0.095 + 0.014), (-d + 0.010, d - 0.010), (0, 0.009), "rubber", name="foot") for s in (-1, 1)]
    q.append(wire([(0.110, d - 0.004, h - 0.030), (0.150, d - 0.002, h + 0.060), (0.165, d - 0.004, h + 0.096)], 0.0012 if f else 0.002, 3, "steel", name="aerial"))
    p.add([a.turn("z", -14).at(x, y, 0) for a in q])
    p.parts = [q.at(-0.007, -0.005, 0) for q in p.parts]
    p.colours({"cloth": "sand"})
    p.closeup(at=(-0.1, 0, 0.06), distance=0.55)


@piece("keep_screws", group="building", size=(1.240, 0.390, 0.200), tris=(5200, 1400), stands="hung", loops=0.03)
def keep_screws(p):
    """A shelf made of one board. The lids are screwed to its lower side and the jars hang in them: screws, corks, buttons, string, keys to doors
    that are gone. On top stand the cigar boxes, and what is in them is written on them."""
    f = p.near
    low = 0.150
    board_ = 0.192
    p.add(board(1.24, (-0.100, 0.100), 0.024, "wood_paint_milk", 1, at=(0, 0, low + board_ - 0.150 + 0.0), edge="round", bevel=0.008, name="shelf"))
    z = low + board_ - 0.150                                          # under side of the board
    for x in (-0.560, 0.560):
        # irons: a bar on the wall, one under the board, a brace
        p.add([block((x - 0.012, x + 0.012), (0.094, 0.100), (z - 0.190, z), "iron_old", bevel=0.0015 if f else 0, name="iron"), block((x - 0.012, x + 0.012), (-0.080, 0.094), (z - 0.006, z), "iron_old", bevel=0.0015 if f else 0, name="iron"),
               tube(bend([(x, 0.092, z - 0.170), (x, 0.010, z - 0.060), (x, -0.060, z - 0.004)], 0.05), 0.0048, 5 if f else 3, "iron_old", name="brace")])
    r = 0.043
    fills = ("steel", "cork", "enamel_tomato", "brass", "canvas", "iron_old", "enamel_sky", "wood_pine")
    for k in range(8):
        x = -0.455 + 0.130 * k
        h = 0.122
        top = z - 0.0005
        p.add(shell([(r + 0.004, -0.020), (r + 0.004, -0.001), (r + 0.001, 0.0)] if f else [(r + 0.004, -0.020), (r + 0.004, 0.0)], 12, ("steel", "enamel_butter", "steel", "enamel_bottle", "steel", "steel", "enamel_tomato", "steel")[k], far_segs=9, at=(x, -0.012, top), name="lid"))
        if k == 5:                                                     # this jar is on the bench in somebody else's workshop
            continue
        p.add(shell([(0.0, -h), (r - 0.006, -h), (r, -h + 0.008), (r, -0.020)] if f else [(0, -h), (r, -h + 0.004), (r, -0.020)], 12, "glass_pressed", 0, far_segs=9, at=(x, -0.012, top), name="jar"))
        # what is in it shows as a heap behind the glass
        full = (0.62, 0.80, 0.45, 0.30, 0.86, 0, 0.55, 0.70)[k] * (h - 0.030)
        p.add(shell([(r + 0.0006, -h + 0.010), (r + 0.0006, -h + 0.010 + full)], 12, fills[k], far_segs=9, ribs=(0,) if f and k in (0, 3, 7) else (), rib=0.12, at=(x, -0.012, top), name="heap"))
        if f:
            for i in range(4):
                a = -145 + i * 34 + 13 * k
                c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
                zz = -h + 0.018 + full * ((i * 0.37) % 0.9)
                if k in (1, 2, 6):
                    p.add(shell([(0.0085, 0.0014), (0, 0.0014)], 7, ("", "wood_pine", ("enamel_butter", "enamel_bottle", "enamel_milk")[i % 3], "", "", "", ("enamel_milk", "enamel_navy", "enamel_mustard")[i % 3])[k], name="one").turn("x", 90).turn("z", a + 90).at(x + (r + 0.0008) * c, -0.012 + (r + 0.0008) * s, top + zz))
    # cigar boxes
    zt = z + 0.024
    def box_(x, w, d, h, turn, body, slot, text, ink, up=0.0):
        q = [block((-w / 2, w / 2), (-d / 2, d / 2), (0, h), body, slot, 0.0022 if f else 0, name="box")]
        q.append(plate([(-w / 2 + 0.010, 0.010), (w / 2 - 0.010, 0.010), (w / 2 - 0.010, h - 0.012), (-w / 2 + 0.010, h - 0.012)], 0.0006, "y", -d / 2 - 0.0008, "label_matt", name="label"))
        q.append(letters(text, 0, h / 2 - 0.001, -d / 2 - 0.0014, min(0.026, h * 0.42), ink, face="hand", fine=0.10, width=w * 0.72))
        p.add([a.turn("z", turn).at(x, 0.004, zt + up) for a in q])
    box_(-0.460, 0.230, 0.150, 0.066, 2, "wood_walnut", 0, "Keys, no doors", "paint_sign")
    box_(-0.450, 0.215, 0.145, 0.052, -5, "enamel_coral", 0, "Doors, no keys", "paint_sign", 0.0665)
    box_(-0.195, 0.205, 0.150, 0.074, -3, "enamel_teal", 0, "String, long", "paint_sign")
    box_(0.040, 0.205, 0.150, 0.074, 4, "enamel_mustard", 0, "String, short", "paint_sign")
    box_(0.470, 0.220, 0.150, 0.062, 5, "wood_oak", 0, "Fuses, good", "paint_sign")
    # a torch, and an oil can with a long spout
    p.add(shell([(0.030, 0), (0.034, 0.004), (0.034, 0.055), (0.026, 0.070), (0.006, 0.085), (0.0045, 0.150), (0.0022, 0.176), (0, 0.176)] if f else [(0.034, 0), (0.034, 0.058), (0.006, 0.085), (0.002, 0.176)], 14, "tinplate", far_segs=8, at=(0.240, 0.010, zt), name="oil"), shell([(0.0345, 0.012), (0.0345, 0.044)], 14, "enamel_tomato", far_segs=8, at=(0.240, 0.010, zt), name="band"))
    p.colours({"shelf": "teal"})
    p.closeup(at=(-0.2, 0, 0.16), distance=0.6)


@piece("broom_pegs", group="building", size=(1.550, 1.651, 0.146), tris=(4200, 1200), stands="hung", loops=0.03)
def broom_pegs(p):
    """A rail with pegs, and what hangs on it: the straw hat for the yard, a beater for the rug, a hand brush with its pan, the long broom, and
    a peg that is empty because its broom has gone upstairs."""
    f = p.near
    zr = 1.570
    back = 0.075
    p.add(block((-0.75, 0.75), (back - 0.020, back), (zr - 0.045, zr + 0.045), "wood_paint_milk", 1, 0.007 if f else 0, name="rail"))
    xs = (-0.620, -0.310, -0.020, 0.270, 0.590)
    for x in xs:
        p.add(shell([(0.0135, 0.0), (0.0105, 0.012), (0.0095, 0.050), (0.0150, 0.060), (0.0165, 0.068), (0.012, 0.076), (0, 0.078)] if f else [(0.012, 0), (0.010, 0.050), (0.016, 0.066), (0, 0.078)], 9, "wood_paint_milk", 1, far_segs=6, name="peg").turn("x", 82).at(x, back - 0.020, zr))
    # the straw hat, seen from its crown, with a band
    x = xs[0]
    hat = [(0.178, 0.000), (0.180, 0.004), (0.150, 0.012), (0.092, 0.010), (0.088, 0.018), (0.083, 0.066), (0.066, 0.086), (0.0, 0.092)]
    p.add([a.turn("x", 78).turn("y", 7).at(x, back - 0.038, zr - 0.075) for a in (shell(hat if f else [(0.180, 0.002), (0.092, 0.010), (0.083, 0.070), (0, 0.092)], 26, "straw", far_segs=14, name="hat"), shell([(0.0905, 0.012), (0.0895, 0.038)] if f else [(0.092, 0.012), (0.090, 0.038)], 26, "cotton", 2, far_segs=14, name="band"))])
    # the beater: cane bent into a knot of three
    x = xs[1]
    y = back - 0.050
    loop = [(x + 0.105 * math.sin(3 * t) * math.cos(t) * 1.0, y - 0.006 * math.sin(6 * t), zr - 0.470 + 0.125 * math.sin(3 * t) * math.sin(t)) for t in [math.pi * k / (30 if f else 12) for k in range(30 if f else 12)]]
    p.add(tube(loop, 0.0068, 6 if f else 4, "wood_pine", closed=True, name="cane"))
    ring_ = [(x + 0.122 * math.cos(2 * math.pi * k / (20 if f else 10)), y + 0.002, zr - 0.465 + 0.150 * math.sin(2 * math.pi * k / (20 if f else 10))) for k in range(20 if f else 10)]
    p.add(tube(ring_, 0.0072, 6 if f else 4, "wood_pine", closed=True, name="cane"))
    p.add(tube([(x, y, zr - 0.310), (x, y, zr - 0.020)], 0.0092, 6 if f else 4, "wood_pine", name="grip"), shell([(0.0115, 0), (0.0115, 0.060)], 8, "enamel_tomato", far_segs=5, at=(x, y, zr - 0.305), name="wrap"),
          tube([(x, y, zr - 0.024), (x - 0.012, y - 0.004, zr + 0.004), (x, y - 0.010, zr + 0.014), (x + 0.012, y - 0.004, zr + 0.004)], 0.0028, 4 if f else 3, "canvas", closed=True, name="loop"))
    # pan and brush on one peg
    x = xs[2]
    y = back - 0.046
    pan = [(-0.110, -0.360), (0.110, -0.360), (0.085, -0.190), (-0.085, -0.190)]
    p.add(prism([(x + a, zr + b) for a, b in pan], (-(back - 0.004), -(back - 0.008)), "y", "enamel_mint", 0, name="pan"))
    p.add([surface([[(x + a1, back - 0.008, zr + b1), (x + a2, back - 0.008, zr + b2)], [(x + a1 * 1.04, back - 0.046, zr + b1), (x + a2 * 1.04, back - 0.046, zr + b2)]], "enamel_mint", 0, back="same", thick=0.0018, name="side") for (a1, b1), (a2, b2) in (((0.085, -0.190), (-0.085, -0.190)), ((0.110, -0.360), (0.085, -0.190)), ((-0.085, -0.190), (-0.110, -0.360)))])
    p.add(tube([(x, back - 0.024, zr - 0.192), (x, back - 0.030, zr - 0.090), (x, back - 0.036, zr - 0.030)], [0.011, 0.012, 0.009], 7 if f else 4, "enamel_mint", 0, name="handle"), tube([(x, back - 0.036, zr - 0.034), (x - 0.013, back - 0.042, zr - 0.004), (x, back - 0.048, zr + 0.013), (x + 0.013, back - 0.042, zr - 0.004)], 0.0026, 4 if f else 3, "steel", closed=True, name="eye"))
    brush = [block((x - 0.070, x + 0.070), (y - 0.036, y - 0.014), (zr - 0.330, zr - 0.292), "wood_oak", 0, 0.005 if f else 0, name="brush"), block((x - 0.066, x + 0.066), (y - 0.034, y - 0.016), (zr - 0.392, zr - 0.330), "felt", 3, name="hair"), tube([(x, y - 0.025, zr - 0.294), (x, y - 0.026, zr - 0.120)], [0.011, 0.009], 7 if f else 4, "wood_oak", name="grip")]
    p.add([a.turn("y", 4, (x, 0, zr)) for a in brush])
    # the long broom, head up as one hangs a broom
    x = xs[3]
    y = back - 0.050
    p.add(tube([(x, y, 0.020), (x + 0.004, y, zr - 0.090)], 0.0125, 8 if f else 5, "wood_pine", name="stick"))
    p.add(block((x - 0.150, x + 0.150), (y - 0.026, y + 0.022), (zr - 0.095, zr - 0.052), "wood_paint_milk", 1, 0.008 if f else 0, name="head"))
    n = 18 if f else 6
    for k in range(n):
        a = -0.142 + 0.284 * k / n
        b = -0.142 + 0.284 * (k + 1) / n
        s = 0.07
        p.add(prism([(x + a, zr - 0.053), (x + b, zr - 0.053), (x + b * (1 + s), zr + 0.048 + 0.006 * math.sin(k * 2.1)), (x + a * (1 + s), zr + 0.048 + 0.006 * math.sin(k * 2.1 + 1))], (-(y + 0.016), -(y - 0.021)), "y", "wood_walnut" if k % 3 else "leather", 0, name="hair"))
    # the last peg is for the other broom. Under it a drawing of it in chalk, so that it comes back
    x = xs[4]
    chalk = lambda pts, w: strip([(x + a, back - 0.0012, zr + b) for a, b in pts], w, (0, -1, 0), "chalk", name="chalk")
    p.add(chalk([(-0.012, -0.075), (-0.013, -0.60), (-0.011, -1.10), (-0.002, -1.545)], 0.0055), chalk([(0.013, -0.075), (0.011, -0.55), (0.013, -1.05), (0.004, -1.545)], 0.0055))
    p.add(chalk([(-0.118, -0.062), (-0.02, -0.066), (0.05, -0.064), (0.119, -0.068)], 0.0055))
    if f:
        p.add(letters("UPSTAIRS", 0, 0, 0, 0.034, "chalk", face="hand", fine=0.06, width=0.190).turn("y", 90).at(x + 0.052, back - 0.0012, 1.130))
    p.parts = [q.at(0.025, 0, 0) for q in p.parts]
    p.colours({"rail": "bottle", "band": "tomato", "hair": "soot"})


@piece("keep_rug", group="building", size=(1.348, 0.0135, 0.768), tris=(1800, 450), stands="floor", loops=0.0)
def keep_rug(p):
    """Aprons, shirts, one curtain and a flag, cut into strips and plaited by the winter evenings of many years. It lies where one stands to wash up."""
    f = p.near
    w, d = 0.680, 0.390
    colours = (("cloth_check", 0), ("cotton", 1), ("wool", 2), ("cotton", 3), ("cloth_stripe", 0), ("wool", 1), ("cotton", 2), ("cotton", 0))
    # an oval of plaits, one inside the other. Each ring is a low round ridge
    n = 18 if f else 14
    rings = len(colours)
    step = 0.0425
    out = []
    def at(r_, k, z):
        a = 2 * math.pi * k / n
        # a stadium that is rounder further out
        half = w - d
        c, s = math.cos(a), math.sin(a)
        e = 0.012 * math.sin(3 * a + 1) * (r_ / d)
        return ((half if c > 0 else -half) * min(1, abs(c) * 2.4) + (r_ + e) * c, (r_ + e) * s, z)
    for j, (mat, slot) in enumerate(colours):
        r0, r1 = d - 0.012 - step * (j + 1), d - 0.012 - step * j
        rows = [[at(r0 + 0.001, k, 0.006) for k in range(n)], [at((r0 + r1) / 2, k, 0.0135) for k in range(n)], [at(r1 - 0.001, k, 0.006) for k in range(n)]]
        if not f:
            rows = [[(x, y, 0.0125) for x, y, _ in q] for q in (rows[0], rows[2])]
        out.append(surface(rows[::-1], mat, slot, wrap=True, name="plait"))
    edge = surface([[at(d - 0.006, k, 0.0005) for k in range(n)], [at(d - 0.013, k, 0.007) for k in range(n)]], "cotton", 1, wrap=True, name="edge")
    r = d - 0.012 - step * rings
    middle = prism([at(r + 0.002, k, 0)[:2] for k in range(n)], (0.004, 0.009), "z", "cloth_check", 0, name="middle", hide=("end0",))
    p.add(out, edge, middle)
    p.parts = [q.at(-0.010, 0.006, 0) for q in p.parts]
    p.colours({"one": "bottle", "two": "mustard", "three": "tomato"})
