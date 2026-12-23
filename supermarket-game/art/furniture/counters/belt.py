"""What lies in the top of Dot's counter: belt, scanner, money dish. In the coordinates of the counter: customers at -y."""
from furniture.common import *
from kit import *

LINE = 0.14                                    # y of the middle of belt and scanner
WIDE = 0.34
START, END = -1.090, -0.170                    # where the belt comes out and goes down again
STEP = 0.1                                     # the marks on the belt repeat every 10 cm: that far it slides, and begins again
GLASS_X = (-0.050, 0.250)


def belt(p, top):
    """The belt is a moving part that slides along x by STEP. What it hides under the cover at its start comes out in time."""
    y0, y1, z = LINE - WIDE / 2, LINE + WIDE / 2, top + 0.005
    m = p.moving("belt", (START, LINE, z), (1, 0, 0), (0, STEP), kind="slide")
    a, b = START - STEP, END
    m.add(decal([(a, y0, z), (b, y0, z), (b, y1, z), (a, y1, z)], "top", "belt", name="belt"))
    if p.near:
        n = round((b - a) / STEP)
        for k in range(n):
            x = a + STEP * k
            for y in (y0 + 0.022, y1 - 0.022):
                m.add(decal([(x + 0.015, y - 0.0032, z + 0.0006), (x + 0.080, y - 0.0026, z + 0.0006), (x + 0.0815, y + 0.0030, z + 0.0006), (x + 0.0145, y + 0.0032, z + 0.0006)],
                            "top", "enamel_butter", name="dash"))
    p.socket("belt_start", (START, LINE, z), 90)
    p.socket("belt_end", (END, LINE, z), 90)

    # rails with waves painted by hand; somewhere among them swims a fish
    for side, (ya, yb) in enumerate(((y0 - 0.030, y0), (y1, y1 + 0.030))):
        s0, s1 = START - 0.02, END + 0.01
        prof = [(ya, top - 0.002), (yb, top - 0.002), (yb, top + 0.018, 0.005, 2), (ya, top + 0.018, 0.005, 2)]
        p.add(prism(prof, (s0, s1), "x", "enamel_milk", hide=("s0", "end0", "end1"), name="belt_rail"))
        if p.near:
            _waves(p, (START + 0.004, END - 0.004), (ya + 0.0062, yb - 0.0062), top + 0.0186, side)
    # oak over the start, rounded towards the belt
    c0, c1 = START - 0.115, START
    line = [(c0, top - 0.001), (c1 - 0.004, top + 0.0065), (c1, top + 0.012, 0.004, 1), (c1 - 0.004, top + 0.026, 0.012, 3), (c0, top + 0.026, 0.012, 3)]
    p.add(prism(line, (y0 - 0.034, y1 + 0.034), "y", "wood_oak", 2, bevel=0.005, hide=("s0",), grain="along", name="belt_cover"))


def _waves(p, x, y, z, side):
    n = 23
    w = (x[1] - x[0]) / n
    d = (y[1] - y[0])
    fish = 15 if side == 0 else 6
    for k in range(n):
        a = x[0] + w * k
        if k == fish:                          # its body and its tail
            c, m = a + w * 0.52, (y[0] + y[1]) / 2
            p.add(decal([(c - 0.013, m, z), (c - 0.003, m - d * 0.42, z), (c + 0.008, m - d * 0.2, z), (c + 0.012, m, z), (c + 0.007, m + d * 0.24, z), (c - 0.004, m + d * 0.40, z)], "top",
                        "enamel_tomato", name="fish"),
                  decal([(c + 0.010, m, z), (c + 0.018, m - d * 0.42, z), (c + 0.0165, m + d * 0.36, z)], "top", "enamel_tomato", name="fish_tail"))
            continue
        h = 1 + 0.10 * math.sin(k * 2.1 + side)                 # no two strokes are alike
        base, peak = y[0], y[0] + d * 0.95 * min(1, h)
        p.add(decal([(a + 0.001, base, z), (a + w - 0.001, base, z), (a + w * 0.86, base + d * 0.34, z), (a + w * 0.80, peak, z), (a + w * 0.50, base + d * 0.70 * h, z), (a + w * 0.20, base + d * 0.30, z)],
                    "top", "enamel_teal" if k % 2 else "enamel_sky", name="wave"))


def scanner(p, top):
    """A square of thick glass, below it a star of amber light that can turn. In the corner a coin somebody once glued there."""
    x0, x1 = END - 0.004, 0.292
    y0, y1 = LINE - 0.198, LINE + 0.198
    g0, g1 = GLASS_X
    h0, h1 = LINE - 0.150, LINE + 0.150
    z = top + 0.014
    # frame of steel, wider towards the belt, with a comb where the belt goes down
    out = rect((x0, x1), (y0, y1), 0.012, 2)
    prof, ranks = nose(0.022, top - 0.002, z, 0.006, 2)
    case = "enamel_milk"
    p.add(ring(out, prof[2:] if p.near else prof[1:], case, ranks=ranks[2:] if p.near else ranks[1:], name="scanner_edge"))
    i = 0.022
    for a, b, c, d in ((x0 + i, g0, y0 + i, y1 - i), (g1, x1 - i, y0 + i, y1 - i), (g0, g1, y0 + i, h0), (g0, g1, h1, y1 - i)):
        p.add(decal([(a, c, z), (b, c, z), (b, d, z), (a, d, z)], "top", case, name="scanner_top"))
    if p.near:
        for k in range(9):
            y = LINE - 0.144 + 0.036 * k
            p.add(decal([(x0 + 0.012, y - 0.004, z + 0.0005), (x0 + 0.046, y - 0.004, z + 0.0005), (x0 + 0.050, y, z + 0.0005), (x0 + 0.046, y + 0.004, z + 0.0005), (x0 + 0.012, y + 0.004, z + 0.0005)],
                        "top", "enamel_ink", dim=0.5, name="comb"))
        p.add(screws([(x1 - 0.026, y, z) for y in (y0 + 0.018, y1 - 0.018)] + [(x0 + 0.075, y, z) for y in (y0 + 0.018, y1 - 0.018)], "up", 0.0055, "steel"))
    if p.near:                                 # a hundred thousand tins have come this way, and they left their marks where the belt ends
        for y, a, b in ((LINE - 0.108, 0.011, 0.019), (LINE - 0.062, 0.006, 0.010), (LINE - 0.018, 0.013, 0.026), (LINE + 0.040, 0.008, 0.013), (LINE + 0.062, 0.012, 0.018), (LINE + 0.118, 0.006, 0.012)):
            p.add(blob(x0 + 0.0065 + a * 0.45, y, a * 0.55, b * 0.5, z + 0.0004, "steel", 7, int(y * 900), name="chip"))
        # a bright bezel holds the glass
        t = 0.007
        p.add(ring(rect((g0 - t, g1 + t), (h0 - t, h1 + t), 0.006, 2), [(0, z), (0.0015, z + 0.0022), (0.0055, z + 0.0022), (t, z - 0.002)], "chrome", ranks=[0, 1, 0], name="bezel"))
    # a black well
    low = z - 0.075
    well = block((g0, g1), (h0, h1), (low, z), "enamel_ink", hide="top", name="well").flip()
    well.sheet = True
    p.add(well)
    cx = (g0 + g1) / 2
    light = p.moving("scan", (cx, LINE, low), (0, 0, 1), (0, 360))
    rays = 8 if p.near else 4
    zl = low + 0.030
    for k in range(rays):
        a = math.pi * k / rays + 0.12
        c, s = math.cos(a), math.sin(a)
        r, w = 0.128, 0.0042 if k % 2 else 0.0065
        light.add(decal([(cx - c * r, LINE - s * r, zl + 0.0004 * k), (cx - s * w, LINE + c * w, zl + 0.0004 * k), (cx + c * r, LINE + s * r, zl + 0.0004 * k), (cx + s * w, LINE - c * w, zl + 0.0004 * k)],
                        "top", "glow_amber", flags=LAMP, name="ray"))
    light.add(shell([(0.030, 0), (0.024, 0.010), (0, 0.013)], 12, "glow_amber", at=(cx, LINE, zl), name="eye").paint(flags=LAMP))
    p.add(decal([(g0, h0, z - 0.002), (g1, h0, z - 0.002), (g1, h1, z - 0.002), (g0, h1, z - 0.002)], "top", "glass_clear", flags=GLASS, name="scanner_glass"))
    if p.near:
        p.add(shell([(0.0135, 0), (0.0135, 0.0018), (0.0125, 0.0022), (0, 0.0022)], 14, "brass", at=(g1 - 0.026, h1 - 0.024, z - 0.0052), ranks=[1, 0, 1], name="glued_coin"))
    p.socket("scanner", (cx, LINE, z), 180)


def dish(s, top=0.0):
    """The money dish: a brass rim round green felt. Its front to -y."""
    w, d = 0.140, 0.095
    out = rect((-w, w), (-d, d), 0.045, 4)
    s.add(ring(out, [(0, 0), (0, 0.006), (0.0025, 0.0095), (0.006, 0.0105), (0.009, 0.0085), (0.013, 0.0030)] if s.near else [(0, 0), (0, 0.010), (0.013, 0.003)], "brass",
               ranks=[1, 0, 0, 0, 1] if s.near else [1, 1], name="dish_rim"))
    i = 0.013
    s.add(plate(rect((-w + i, w - i), (-d + i, d - i), 0.032, 4), 0.003, "z", 0.0032, "felt_bottle", hide=("s0", "s1", "s2", "s3", "back"), name="dish_felt"))
    s.socket("tray", (0, 0, 0.0036))
