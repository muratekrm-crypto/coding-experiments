"""The till: a walnut box with the drawer, a cast body with keys, and number wheels behind a window. Klink & Lund, 1938.

Built in its own coordinates, the front with the keys to -y. The counter sets it down.
Names that others use: moving parts `drawer` (metres), `crank`, `total`, `wheel_100`, `wheel_10`, `wheel_1` (florins), `wheel_d`,
`wheel_c` (cents): a wheel at 36 degrees times n shows n.
"""
from furniture.common import *
from kit import *

COINS = (5, 10, 20, 50, 100, 200)
NOTES = (500, 1000, 2000, 5000)
OPEN = 0.27                                   # how far the drawer runs
BODY = "enamel_teal"
SLOPE = math.degrees(math.atan2(0.092, 0.172))
KEYS = (-0.162, 0.141)                        # where the slope with the keys begins: y, z


def on_slope(part):
    """From a key pad lying flat, its front edge at y = 0, to its place on the slope."""
    return part.turn("x", SLOPE).at(0, KEYS[0], KEYS[1])


def till(s):
    _box(s)
    _body(s)
    _keys(s)
    _wheels(s)
    _drawer(s)
    _crank(s)
    _paper(s)


def _box(s):
    t, w, y0, y1, h = 0.014, 0.200, -0.170, 0.172, 0.112
    wood = "wood_walnut"
    s.add(block((-w, -w + t), (y0, y1), (0, h), wood, bevel=0.003, edges="front-left back-left", hide="bottom top", grain="y", name="box_side"),
          block((w - t, w), (y0, y1), (0, h), wood, bevel=0.003, edges="front-right back-right", hide="bottom top", grain="y", name="box_side"),
          block((-w + t, w - t), (y1 - t, y1), (0, h), wood, hide="bottom top left right front", name="box_back"),
          block((-w + t, w - t), (y0, y0 + 0.012), (0, 0.007), wood, hide="bottom left right back", name="box_sill"),
          block((-w + t, w - t), (y0, y0 + 0.016), (0.079, h), wood, bevel=0.003, edges="front-bottom", hide="top left right", grain="x", name="box_brow"))
    edge, ranks = nose(0.03, h, h + 0.013, 0.006, 2)
    s.add(ring(rect((-w - 0.006, w + 0.006), (y0 - 0.006, y1 + 0.006), 0.012, 2), edge, wood, ranks=ranks, name="box_lid"))


def _cheek(y, z, grow=0.0):
    """Outline of the body from the side, in (y, z)."""
    g = grow
    return [(y[0] - g, z), (y[1] + g, z), (y[1] + g, 0.335 + g, 0.045 + g, 4), (0.052 - g * 0.6, 0.335 + g, 0.022 + g, 3), (0.012 - g * 0.7, 0.236 + g),
            (y[0] - g, 0.142 + g, 0.012, 2)]


def _body(s):
    z = 0.125
    y = (-0.164, 0.160)
    tags = ["bottom", "back", "top", "window", "slope", "front"]
    s.add(prism(_cheek(y, z), (-0.168, 0.168), "x", BODY, tags=tags, hide=("bottom", "end0", "end1"), name="till_body"))
    for k in (-1, 1):
        x = (0.166, 0.190) if k > 0 else (-0.190, -0.166)
        b = (0.0, 0.006) if k > 0 else (0.006, 0.0)
        s.add(prism(_cheek(y, z, 0.007), x, "x", BODY, tags=tags, bevel=b, segs=2, hide=("bottom",), name="cheek"))
    if s.near:
        # a brass line round the foot of the casting, and the plates
        s.add(ring(rect((-0.1925, 0.1925), (-0.1735, 0.1695), 0.004, 1), [(0, z - 0.0005), (0, z + 0.005), (0.004, z + 0.0065)], "brass", ranks=[1, 0], name="foot_line"))
    s.add([q.turn("z", 180) for q in nameplate("THANK YOU", (0, -0.1605, 0.235), 0.215, 0.092, "enamel_milk", "enamel_tomato", line="and mind the step",
                                                text_height=0.026, text_width=0.176, thick=0.002, fine=0.03 if s.near else 0.08) if q])


def _keys(s):
    """Digits, the long red bar that rings up, six keys for kinds of goods, and three for the end of a sale."""
    top = 0.0135

    def key(x, v, w, d, mat, word=None, height=0.0145, ink="enamel_ink", up=0.0, face="grotesk"):
        k = block((x - w / 2, x + w / 2), (v - d / 2, v + d / 2), (0, top + up), mat, bevel=0.0032, edges="top", hide="bottom", name="key")
        out = [on_slope(k)]
        if word and s.near:
            t = letters(word, x, 0, 0, height, ink, face=face, fine=0.045 if height > 0.01 else 0.07).turn("x", -90).at(0, v, top + up)
            out.append(on_slope(t))
        return out
    for r, line in enumerate((("0", "00", None), ("1", "2", "3"), ("4", "5", "6"), ("7", "8", "9"))):
        for c, word in enumerate(line):
            if word:
                wide = c == 1 and r == 0
                s.add(key(-0.133 + 0.035 * c + (0.0175 if wide else 0), 0.060 + 0.034 * r, 0.064 if wide else 0.029, 0.028, "enamel_milk", word))
    kinds = (("TINS", "enamel_butter"), ("TEA", "enamel_butter"), ("SWEETS", "enamel_coral"), ("BREAD", "enamel_butter"), ("GREENS", "enamel_mint"),
             ("ODDS", "enamel_sky"))
    for k, (word, mat) in enumerate(kinds):
        s.add(key(0.006 + 0.060 * (k % 2), 0.150 - 0.052 * (k // 2), 0.052, 0.044, mat, word, 0.0072))
    for k, (word, mat, ink) in enumerate((("NO SALE", "enamel_ink", "enamel_paper"), ("CARD", "enamel_sky", "enamel_ink"), ("CASH", "enamel_mustard", "enamel_ink"))):
        s.add(key(0.131, 0.150 - 0.052 * k, 0.042, 0.044, mat, word, 0.0076, ink))

    def finger(name, x, v):
        """Where one presses a key."""
        s.socket(name, on_slope(block((0, 0.001), (0, 0.001), (0, 0.001)).at(x, v, top)).v[0], 0, 90 - SLOPE)
    for k in range(6):
        finger(f"key_{k + 1}", 0.006 + 0.060 * (k % 2), 0.150 - 0.052 * (k // 2))
    for k in range(10):
        finger(f"digit_{k}", -0.133 + 0.035 * ((k - 1) % 3 if k else 0), 0.060 + 0.034 * ((k + 2) // 3))
    finger("no_sale", 0.131, 0.150)
    n = (0.0, -math.sin(math.radians(SLOPE)), math.cos(math.radians(SLOPE)))
    bar = s.moving("total", on_slope(block((0, 0.001), (0, 0.001), (0, 0.001)).at(-0.098, 0.022, 0)).v[0], tuple(-q for q in n), (0, 0.006), kind="slide")
    bar.add(key(-0.098, 0.022, 0.099, 0.030, "enamel_tomato", "TOTAL", 0.0125, "enamel_milk", 0.003))


WINDOW = (0.0, 0.0300, 0.2870)                # middle of the glass
LEAN = 21.0
WHEELS = (("wheel_100", -0.062), ("wheel_10", -0.034), ("wheel_1", -0.006), ("wheel_d", 0.034), ("wheel_c", 0.062))


def _wheels(s):
    """Five wheels with ten numbers each. Florins black, cents red."""
    def lean(q):
        return q.turn("x", -LEAN).at(*WINDOW)
    deep = 0.005
    w, h = 0.166, 0.044
    edge = [(0, -0.002), (0.011, -0.002), (0.011, 0.003, 0.002, 1), (0.003, 0.005, 0.002, 1), (0, 0.001)] if s.near else [(0, -0.002), (0.011, -0.002), (0.011, 0.004), (0, 0.004)]
    s.add(lean(frame((-w / 2, w / 2), (-h / 2, h / 2), edge, mat="chrome", hide=("s0",), name="window")))
    s.add(lean(decal([(-w / 2, -0.0006, -h / 2), (w / 2, -0.0006, -h / 2), (w / 2, -0.0006, h / 2), (-w / 2, -0.0006, h / 2)], "front", "enamel_ink", dim=0.4, name="window_dark")))
    s.socket("display", lean(block((0, 0.001), (0, 0.001), (0, 0.001)).at(0, -0.006, 0)).v[0], 0, LEAN)
    r = 0.0465
    flat = r * math.cos(math.pi / 10)
    high = 2 * r * math.sin(math.pi / 10)
    out = 0.0034                               # how far the wheels bulge out of the window
    c = (0.0, flat - out, 0.0)
    pivot = lean(block((0, 0.001), (0, 0.001), (0, 0.001)).at(*c)).v[0]
    for name, x in WHEELS:
        m = s.moving(name, (x, pivot[1], pivot[2]), (1, 0, 0), (0, 360))
        ww = 0.0255
        cents = x > 0.01
        for d in range(10):
            q = [(-ww / 2, -flat, -high / 2), (ww / 2, -flat, -high / 2), (ww / 2, -flat, high / 2), (-ww / 2, -flat, high / 2)]
            parts = [decal(q, "front", "enamel_milk", name="wheel")]
            parts.append(letters(str(d), 0, 0, -flat, 0.0205, "enamel_tomato" if cents else "enamel_ink", face="grotesk", fine=0.05 if s.near else 0.11))
            m.add([lean(part.turn("x", -36 * d).at(x, c[1], 0)) for part in parts])
    if s.near:                                 # the point between florins and cents
        s.add(lean(decal([(0.012, -0.004, -0.0125), (0.0165, -0.004, -0.0125), (0.0165, -0.004, -0.008), (0.012, -0.004, -0.008)], "front", "enamel_milk", name="point")))


def _drawer(s):
    """Coins in front, notes behind, each with its own place. Everything is felt, brass and pine; the numbers are enamel."""
    m = s.moving("drawer", (0, -0.17, 0.06), (0, -1, 0), (0, OPEN), kind="slide", shade_at=OPEN)
    x = 0.180
    front = block((-0.1845, 0.1845), (-0.190, -0.170), (0.010, 0.0765), "wood_walnut", bevel=0.005, touch=True, edges="front", grain="x", hide="back", name="drawer_front")
    m.add(front)
    m.add(block((-x, -x + 0.006), (-0.170, 0.150), (0.014, 0.076), "wood_pine", hide="front", grain="y", name="drawer_side"),
          block((x - 0.006, x), (-0.170, 0.150), (0.014, 0.076), "wood_pine", hide="front", grain="y", name="drawer_side"),
          block((-x + 0.006, x - 0.006), (0.144, 0.150), (0.014, 0.076), "wood_pine", hide="left right", name="drawer_back"),
          block((-x + 0.006, x - 0.006), (-0.170, 0.144), (0.014, 0.020), "wood_pine", hide="front left right back", name="drawer_floor"))
    inner = x - 0.006
    if not s.near:
        m.add(block((-inner, inner), (-0.170, 0.140), (0.020, 0.050), "felt_bottle", hide="left right bottom front back", name="felt"))
        return
    # cup pull and lock
    m.add(_cup(0, -0.190, 0.044))
    m.add(facing(shell([(0.0095, 0), (0.0085, 0.002), (0.0045, 0.003), (0.0045, 0.0015), (0, 0.0015)], 12, "brass", ranks=[0, 1, 0, 1], name="lock")).at(0.128, -0.190, 0.047))
    # coins: one long trough of felt with six partitions, their numbers on the strip behind them
    y0, y1, y2, y3 = -0.166, -0.074, -0.050, 0.100
    trough = [(y0, 0.064), (y0 + 0.006, 0.047), (y0 + 0.020, 0.0365), (y0 + 0.050, 0.035), (y1 - 0.014, 0.040), (y1, 0.058)]
    m.add(surface([[(xx, y, z) for xx in (-inner, inner)] for y, z in trough], "felt_bottle", name="cups"))
    step = 2 * inner / 6
    for k in range(1, 6):
        m.add(block((-inner + step * k - 0.0025, -inner + step * k + 0.0025), (y0, y1), (0.025, 0.0685), "wood_pine", bevel=0.002, edges="top-left top-right",
                    hide="front back bottom", grain="y", name="partition"))
    a, b = (y1, 0.0575), (y2 - 0.002, 0.0715)
    m.add(prism([(y1, 0.030), (y2, 0.030), (y2, 0.0715), b, a], (-inner, inner), "x", "enamel_paper", hide=("s0", "end0", "end1"), name="coin_strip"))
    rise = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
    cx = [-inner + step * (k + 0.5) for k in range(6)]
    for value, xx in zip(COINS, cx):
        word, colour = (str(value), "enamel_ink") if value < 100 else (str(value // 100), "enamel_tomato")
        m.add(letters(word, xx, 0, 0, 0.0135, colour, face="grotesk", fine=0.05).turn("x", rise - 90).at(0, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2))
        s.socket(f"cash_{value}", (xx, y0 + 0.048, 0.036))
    # notes: four beds of felt, on each a spring leaf with an enamel tab
    wide = 2 * inner / 4
    m.add(block((-inner, inner), (y2, 0.140), (0.020, 0.032), "felt_bottle", hide="left right bottom front back", name="felt"))
    for k in range(1, 4):
        m.add(block((-inner + wide * k - 0.0025, -inner + wide * k + 0.0025), (y2, 0.110), (0.032, 0.0685), "wood_pine", bevel=0.002, edges="top-left top-right",
                    hide="front bottom", grain="y", name="partition"))
    m.add(tube([(-inner, y3 + 0.004, 0.066), (inner, y3 + 0.004, 0.066)], 0.0032, 6, "steel", caps=False, name="clip_rod"))
    for k, value in enumerate(NOTES):
        xx = -inner + wide * (k + 0.5)
        s.socket(f"cash_{value}", (xx, (y2 + y3) / 2, 0.033))
        leaf = [(y3 + 0.002, 0.0700), (y3 - 0.030, 0.0640), (y3 - 0.062, 0.0500)]
        m.add(surface([[(xx - 0.007, y, z), (xx + 0.007, y, z)] for y, z in reversed(leaf)], "chrome", back="same", thick=0.0012, name="clip"))
        tab = block((-0.019, 0.019), (-0.0125, 0.0125), (0, 0.004), "enamel_tomato", bevel=0.0015, edges="top", hide="bottom", name="tab")
        m.add([q.turn("x", 22).at(xx, y3 - 0.070, 0.0445) for q in (tab, letters(str(value // 100), 0, 0, 0, 0.0135, "enamel_milk", face="grotesk", fine=0.05).turn("x", -90).at(0, 0, 0.004))])
    s.socket("drawer", (0, -0.100, 0.075))


def _cup(x, y, z):
    """A cast brass cup one pulls with four fingers from below."""
    pts = []
    for r in range(4):
        a = math.pi / 2 * r / 3
        row = []
        for c in range(7):
            b = math.pi * c / 6
            row.append((x - 0.040 * math.cos(b), y - 0.022 * math.sin(b) * math.cos(a) - 0.001, z + 0.016 * math.sin(a) * (0.35 + 0.65 * math.sin(b)) - 0.004))
        pts.append(row)
    return [surface(pts, "brass", back="same", thick=0.002, name="cup"),
            plate(rect((x - 0.046, x + 0.046), (z - 0.004, z + 0.017), 0.006, 2), 0.0015, "y", y - 0.0015, "brass", hide=("back",), name="cup_plate")]


def _crank(s):
    """Half a turn for every sale, forty-one years long. The knob is worn to the shape of a hand."""
    x, y, z = 0.1905, 0.040, 0.195
    s.add(shell([(0.024, -0.002), (0.024, 0.004), (0.017, 0.009), (0.017, 0.013), (0, 0.013)], 14, "brass", axis="x", at=(x, y, z), ranks=[1, 0, 1, 1], name="boss"))
    m = s.moving("crank", (x + 0.013, y, z), (1, 0, 0), (0, 360))
    a = math.radians(24)
    tip = (y - 0.082 * math.sin(a), z + 0.082 * math.cos(a))
    m.add(tube([(x + 0.017, y, z), (x + 0.017, *tip)], [0.0085, 0.0062], 8, "chrome", name="crank_arm"))
    m.add(shell([(0, 0), (0.006, 0), (0.006, 0.006, "s"), (0.0105, 0.009), (0.0125, 0.024), (0.0105, 0.040), (0.007, 0.046), (0, 0.048)], 10, "wood_walnut", axis="x",
                at=(x + 0.017, *tip), ranks=[1, 1, 0, 1, 1, 0, 1], name="crank_knob"))


def _paper(s):
    """Where receipts come out: src/game/till/receipt.ts prints them."""
    x, y, z = -0.115, 0.118, 0.335
    if s.near:
        s.add(block((x - 0.036, x + 0.036), (y - 0.010, y + 0.012), (z - 0.001, z + 0.007), "chrome", bevel=0.002, edges="top", hide="bottom", name="paper_slot"))
        s.add(decal([(x - 0.031, y - 0.002, z + 0.0074), (x + 0.031, y - 0.002, z + 0.0074), (x + 0.031, y + 0.002, z + 0.0074), (x - 0.031, y + 0.002, z + 0.0074)], "top",
                    "enamel_ink", dim=0.2, name="paper_gap"))
    s.socket("receipt", (x, y, z + 0.007), 0, 60)
