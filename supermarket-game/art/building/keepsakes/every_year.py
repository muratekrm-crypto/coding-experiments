"""One photograph for every year, on the morning of the first day: the same door, the same broom, forty-one times. The first hangs large on
the other wall. She put each of them up herself, in whatever frame the market had that spring, and the nail for the next one is in already.

Three rows of fourteen, hung in three pieces side by side. The last place is a piece of its own: one day a picture hangs there. From the door one sees a wall of small frames with one place empty. From two
steps away one sees a shop, and somebody who gets older, and for eight years somebody small on a crate beside her."""
from building.keepsakes.print import *
from furniture.common import *
from kit import *

WIDE, HIGH = 0.185, 0.240                      # from one place to the next
A, H = 0.0680, 0.1720                          # half as wide and as high as a frame without its bars
BAR = 0.0115
LIGHT, MID, DARK = ("paper", 1), ("paper", 2), ("paper", 3)
TEAL, RED, WHITE = ("wood_paint_teal", 0), ("plastic_tomato", 0), ("label_matt", 0)
ROWS = (1935, 1949, 1963)
CHILD = range(17, 25)
COLOUR = 28                                    # from this year on there was a film for it
FRAMES = ("wood_walnut", "wood_walnut", "wood_oak", "wood_walnut", "paint_umber", "wood_oak", "wood_pine", "wood_paint_milk", "wood_walnut", "paint_gold", "wood_oak")


def somebody(pr, u, foot, tall, dress, hair, bow=0.0, bun=True, apron=True, sits=False):
    """Boots, a dress, an apron, a head: `tall` metres on the paper. bow: how far the head is before the feet."""
    k = tall / 0.082
    q = lambda *points: [(u + a * k + bow * max(0.0, b - 0.02) / 0.06, foot + b * k) for a, b in points]
    if near():
        pr.many([q((s * 0.005 - 0.003, 0), (s * 0.005 + 0.003, 0), (s * 0.005 + 0.003, 0.012), (s * 0.005 - 0.003, 0.012)) for s in (-1, 1)], *DARK)
    low = 0.010 if not sits else 0.016
    if near():
        pr.shape(q((-0.0155, low), (0.0155, low), (0.0080, 0.034), (0.0110, 0.058), (-0.0110, 0.058), (-0.0080, 0.034)), *dress)
    else:
        pr.shape(q((-0.0155, low), (0.0155, low), (0.0090, 0.060), (-0.0090, 0.060)), *dress)
    if apron:
        pr.shape(q((-0.0100, low + 0.004), (0.0100, low + 0.004), (0.0056, 0.036), (0.0056, 0.049), (-0.0056, 0.049), (-0.0056, 0.036)) if near() else q((-0.0100, low + 0.004), (0.0100, low + 0.004), (0.0052, 0.049), (-0.0052, 0.049)), *WHITE)
    if near():
        ring_ = lambda a, b, r, n: q(*[(a + r * math.cos(2 * math.pi * (i + 0.5) / n), b + r * math.sin(2 * math.pi * (i + 0.5) / n)) for i in range(n)])
        if bun:
            pr.shape(ring_(0.0072, 0.0790, 0.0042, 5), *hair)
        pr.shape(ring_(0.0, 0.0700, 0.0092, 7), *hair)
        pr.shape(ring_(-0.0006, 0.0672, 0.0066, 6), *LIGHT)
    else:
        pr.shape(q((-0.0085, 0.060), (0.0085, 0.060), (0.0085, 0.079), (-0.0085, 0.079)), *hair)


def broom(pr, u, foot, tall, lean=0.004):
    if near():
        pr.many([[(u - 0.0011, foot + 0.012), (u + 0.0011, foot + 0.012), (u + 0.0011 - lean, foot + tall), (u - 0.0011 - lean, foot + tall)],
                 [(u - 0.0070, foot), (u + 0.0070, foot), (u + 0.0030, foot + 0.013), (u - 0.0030, foot + 0.013)]], *LIGHT)


def crate(pr, u, foot, w=0.026, h=0.0125):
    pr.box((u - w / 2, u + w / 2), (foot, foot + h), *LIGHT, dim=0.8)
    if near():
        pr.box((u - w / 2, u + w / 2), (foot + h * 0.42, foot + h * 0.56), *DARK)


def year(pr, n):
    """What stood before the camera in year n, 0 to 40, in metres from the middle of the lower edge of the print."""
    f = near()
    w, h = 0.0520, 0.1240
    coloured = n >= COLOUR
    war, snow = 4 <= n <= 9, n in (12, 26, 36)
    front = TEAL if coloured else DARK
    pr.box((-w, w), (0, h), *(("wallpaper_old", 0) if coloured else LIGHT), dim=0.72 if n in (6, 13, 21) else 0.9)
    pr.box((-w, w), (0, 0.022), *(WHITE if snow else MID), dim=0.95)
    # the front of the shop, now and then not quite in the middle of the picture
    a = 0.004 * math.sin(n * 2.1)
    x0, x1, top = -0.045 + a, 0.047 + a, 0.106
    pr.box((x0, x1), (0.020, top), *front)
    glass = (x0 + 0.006, x0 + 0.054)
    pr.box(glass, (0.040, 0.086), *(MID if war else LIGHT), dim=0.6 if war else 1.0)
    pr.box((x1 - 0.031, x1 - 0.007), (0.021, 0.086), *(DARK if coloured else MID))
    if f:
        # the name over it, too small to read, and an awning on fine days
        pr.box((x0 + 0.010, x1 - 0.010), (0.0935, 0.0995), *(WHITE if coloured else LIGHT), dim=0.9)
        pr.box((x1 - 0.027, x1 - 0.011), (0.050, 0.082), *LIGHT, dim=0.85)
        if war:
            g0, g1 = glass
            pr.many([[(g0, 0.040), (g0 + 0.003, 0.040), (g1, 0.086), (g1 - 0.003, 0.086)], [(g1 - 0.003, 0.040), (g1, 0.040), (g0 + 0.003, 0.086), (g0, 0.086)]], *WHITE)
        elif n % 3 == 1 or n > 30:
            stripes = [[(x0 + 0.004 + 0.0105 * k, 0.076), (x0 + 0.0093 + 0.0105 * k, 0.076), (x0 + 0.0093 + 0.0105 * k, 0.090), (x0 + 0.004 + 0.0105 * k, 0.090)] for k in range(5)]
            pr.many(stripes, *(RED if coloured else DARK))
        elif n % 3 == 2:                       # what was piled up in the window that spring
            pr.many([[(glass[0] + 0.004 + (0.0085 + 0.0006 * (n % 5)) * (k + r / 2), 0.040 + 0.009 * r), (glass[0] + 0.0115 + (0.0085 + 0.0006 * (n % 5)) * (k + r / 2), 0.040 + 0.009 * r), (glass[0] + 0.0115 + (0.0085 + 0.0006 * (n % 5)) * (k + r / 2), 0.048 + 0.009 * r), (glass[0] + 0.004 + (0.0085 + 0.0006 * (n % 5)) * (k + r / 2), 0.048 + 0.009 * r)] for r in range(2) for k in range(3 - r)], *(RED if coloured else MID))
    if n in (0, 10) and f:                     # opened; and the lamps on the street were lit again
        pr.many([[(-w + 0.013 * k + 0.001, 0.1165), (-w + 0.013 * k + 0.012, 0.1165), (-w + 0.013 * k + 0.0065, 0.107)] for k in range(8)], *DARK)
    if snow and f:
        pr.many([[(u - 0.0011, v - 0.0011), (u + 0.0011, v - 0.0011), (u + 0.0011, v + 0.0011), (u - 0.0011, v + 0.0011)] for u, v in [(0.046 * math.sin(k * 2.4 + n), 0.036 + 0.0098 * k) for k in range(8)]], *WHITE)
    # Dot, who shrinks a little and goes grey. In year 19 she held the camera herself, and in 33 she was in hospital, and the broom stood there alone
    foot, u = 0.008, -0.006 + 0.007 * math.sin(n * 1.3 + 1)
    hair = DARK if n < 24 else MID if n < 31 else WHITE
    tall = 0.082 - 0.0006 * max(0, n - 22)
    dress = MID if n % 4 != 2 else DARK
    if coloured:
        dress = (("denim", 0), ("plastic_apricot", 0), ("denim", 0), ("fabric_cocoa", 0))[n % 4]
    if n == 33:
        broom(pr, x1 - 0.034, foot + 0.010, 0.075, lean=-0.010)
        return
    small = None
    if n in CHILD:
        small = 0.043 + 0.0040 * (n - CHILD[0])
        s = u + 0.029 if u < 0 else u - 0.029
        on = n < CHILD[0] + 5
        if on:
            crate(pr, s, foot)
        somebody(pr, s, foot + (0.0125 if on else -0.001), small, LIGHT if n % 2 else DARK, DARK, bun=False, apron=n > CHILD[0] + 2)
    if n == 19:
        return
    if n == 2:                                 # her father, in the only hat he had
        somebody(pr, u + 0.027, foot + 0.002, 0.090, DARK, DARK, bun=False, apron=False)
        if f:
            pr.many([[(u + 0.0155, 0.0855), (u + 0.0385, 0.0855), (u + 0.0385, 0.0875), (u + 0.0155, 0.0875)], [(u + 0.0205, 0.0875), (u + 0.0335, 0.0875), (u + 0.0320, 0.0950), (u + 0.0220, 0.0950)]], *DARK)
    if n == 40:                                # the last one she stood for, sitting down
        crate(pr, u, foot, 0.030, 0.0145)
        somebody(pr, u, foot + 0.001, tall * 0.94, dress, hair, sits=True)
        broom(pr, u + 0.021, foot, 0.078)
        return
    somebody(pr, u, foot, tall, dress, hair, bow=-0.0006 * max(0, n - 30))
    if n == 13:                                # it rained again
        pr.shape([(u - 0.004 + 0.027 * math.cos(math.pi * k / 6), 0.0905 + 0.017 * math.sin(math.pi * k / 6)) for k in range(7)], *DARK)
    elif n not in CHILD or n % 2:
        broom(pr, u - 0.019 if u > -0.004 or small else u + 0.020, foot - 0.001, 0.070)
    if n in (15, 16, 29, 30, 31) and f:        # a dog that belonged to nobody, and later one that did
        s = u + 0.027
        coat = LIGHT if n < 20 else DARK
        pr.many([[(s - 0.010, 0.012), (s + 0.008, 0.012), (s + 0.009, 0.0215), (s - 0.010, 0.0215)], [(s - 0.010, 0.006), (s - 0.007, 0.006), (s - 0.007, 0.012), (s - 0.010, 0.012)], [(s + 0.005, 0.006), (s + 0.008, 0.006), (s + 0.008, 0.012), (s + 0.005, 0.012)],
                 [(s + 0.006, 0.0190), (s + 0.0165, 0.0200), (s + 0.0140, 0.0285), (s + 0.0065, 0.0275)], [(s - 0.010, 0.0205), (s - 0.0145, 0.0290), (s - 0.0155, 0.0275), (s - 0.0105, 0.0170)]], *coat)
    if n == 23 and f:                          # somebody walked into the picture
        pr.shape([(w - 0.020, 0), (w, 0), (w, 0.112), (w - 0.006, 0.112), (w - 0.013, 0.100), (w - 0.012, 0.088), (w - 0.021, 0.076)], *DARK, dim=0.6)


def hung(p, n, x, z):
    """One picture, its back on the wall, its middle at x and z."""
    f, back = p.near, p.d.wall
    a, h, y0, y1 = A, H / 2 + 0.002, back, back - 0.0125
    q = Part("frame")
    q.sheet = True
    mat = FRAMES[(n * 5 + n // 7) % len(FRAMES)]
    inner, outer = [(-a, -h), (a, -h), (a, h), (-a, h)], [(-a - BAR, -h - BAR), (a + BAR, -h - BAR), (a + BAR, h + BAR), (-a - BAR, h + BAR)]
    for k in range(4):
        i, j = k, (k + 1) % 4
        grain = (lambda u, v: (u, v)) if k % 2 == 0 else (lambda u, v: (v, u))
        for pts in ([(outer[i], y1), (outer[j], y1), (inner[j], y1), (inner[i], y1)], [(outer[j], y1), (outer[i], y1), (outer[i], y0), (outer[j], y0)])[:2 if f or k < 2 else 1]:
            q.face([(u, y, v) for (u, v), y in pts], [grain(u + n, v + y) for (u, v), y in pts], mat, rank=1, sg=0, tag="face")
    pr = Print()
    pr.box((-a - 0.002, a + 0.002), (-h - 0.002, h + 0.002), *WHITE, dim=0.94)
    picture = Print()
    year(picture, n)
    pr.shapes += [([(1.16 * u, 1.16 * (v - 0.0620) + 0.001) for u, v in s], m, slot, layer + 1, dim, name) for s, m, slot, layer, dim, name in picture.shapes]
    # no two springs had the same size of frame
    k = 0.985 + 0.040 * math.sin(n * 2.9 + 0.4)
    turn = 0.9 * math.sin(n * 3.7 + 0.5) + (2.6 if n == 31 else 0)
    # so thin that a year with much in it does not stand out of its frame
    print_ = pr.flat(0.0, lift=0.0).scale(1, 0.25, 1)
    p.add([one.scale(k, 1, k).turn("y", turn).at(x, 0, z) for one in (q, print_.at(0, y1 + 0.0008 + 0.25 * LAYER * max(one[3] for one in pr.shapes), 0))])


def years(p, first, columns):
    f, back = p.near, p.d.wall
    wide = columns * WIDE
    for row in range(3):
        for k in range(columns):
            n = row * 14 + first + k
            x, z = -wide / 2 + WIDE * (k + 0.5), 0.5830 - HIGH * row
            if n < 41:                         # the last place is that of keep_next_spring
                hung(p, n, x, z)
    p.colours({"light": "oat", "mid": "clay", "dark": "cocoa"})
    p.closeup(at=(0, back, 0.35), distance=1.1, yaw=-14, pitch=4)


@piece("keep_years_a", group="building", size=(0.905, 0.685, 0.0125), tris=(1300, 480), stands="hung", loops=0.0)
def keep_years_a(p):
    """The first five springs of each row."""
    years(p, 0, 5)


@piece("keep_years_b", group="building", size=(0.905, 0.685, 0.0125), tris=(1300, 480), stands="hung", loops=0.0)
def keep_years_b(p):
    """The five in the middle. In the second row somebody stands on a crate and grows."""
    years(p, 5, 5)


@piece("keep_years_c", group="building", size=(0.720, 0.685, 0.0125), tris=(1100, 380), stands="hung", loops=0.0)
def keep_years_c(p):
    """The last four, and three below them."""
    years(p, 10, 4)


@piece("keep_next_spring", group="building", size=(0.112, 0.105, 0.0165), tris=(120, 70), stands="hung", loops=0.0)
def keep_next_spring(p):
    """The nail for the photograph that has not been taken, and whose it is. The socket `picture` is where its frame hangs from: the middle of
    the upper edge of one like the others, 2 A + 2 BAR wide, its back on the wall."""
    f, back = p.near, p.d.wall
    p.add(tube([(0, back, 0.0980), (0, back - 0.0155, 0.1015)], 0.0026, 6 if f else 3, "iron_old", name="nail"))
    p.add(letters("yours", 0, 0.0372, back - 0.0004, 0.0400, "paint_sign", face="hand", fine=0.05 if f else 0.022, width=0.112))
    p.socket("picture", (0.0, back, 0.1000))
    p.colours({})
