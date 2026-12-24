"""Four notes, upright, each a small poster in three inks: the light on the mole, a gull, the number 2 tram, Dot's harbour.

The larger the sum, the larger the paper. The number stands at the top left, and again upside down at the lower right, so that
both sides of a counter can read it. Slot 1 is the ink of the note, slot 2 its tint, slot 3 the dark ink. Measures in millimetres.
"""
import math

from kit import *
from till.shapes import arc, box, folded_once, lying, round_, shape, waves

PAPER = "banknote"
MAIN, TINT, DARK = 1, 2, 3
THICK = 0.0005
SIZES = {500: (62, 118), 1000: (66, 124), 2000: (70, 130), 5000: (74, 136)}
INKS = {500: ("teal", "mint", "ink"), 1000: ("tomato", "blush", "ink"), 2000: ("sea", "sky", "ink"), 5000: ("plum", "apricot", "ink")}
WORDS = {500: "five florins", 1000: "ten florins", 2000: "twenty florins", 5000: "fifty florins"}
EDGE = 4.0
FOOT = 19.0                                   # below the picture: words and the number for the other side


class Sheet:
    """Collects prints; each new layer lies a hair above the last."""

    def __init__(self, value):
        self.w, self.h = SIZES[value]
        self.parts = []
        self.lift = 0.00015

    def lay(self, points, slot, dim=1.0, up=1):
        self.lift += 0.00006 * up
        self.parts.append(shape(points, slot, PAPER, size=0.001, lift=self.lift, dim=dim))

    def write(self, text, x, z, high, slot, turned=False, width=None, face="caprasimo", fine=0.04, align="left"):
        self.lift += 0.00006
        q = letters(text, 0, 0, -self.lift, high / 1000, PAPER, slot, face=face, fine=fine, width=width / 1000 if width else None, align=align)
        if turned:
            q = q.turn("y", 180)
        self.parts.append(q.at(x / 1000, 0, z / 1000))


def picture(s, value):
    """The field and what is in it. Returns nothing; everything lands on the sheet."""
    x = (-s.w / 2 + EDGE, s.w / 2 - EDGE)
    z = (-s.h / 2 + FOOT, s.h / 2 - EDGE)
    {500: _light, 1000: _gull, 2000: _tram, 5000: _harbour}[value](s, x, z)


def _light(s, x, z):
    s.lay(box(x, z), TINT)
    cx, base, top = x[1] - 17.5, z[0] + 17, z[1] - 22
    for a, b in ((158, 172), (186, 200)):                               # two beams over the sea
        far = [arc(cx, top + 4.5, 60, a, b, 1)][0]
        cut = [(max(x[0], px), min(z[1], max(z[0], pz))) for px, pz in far]
        s.lay([(cx, top + 4.5), *cut], 0, up=0.5)
    s.lay([(cx - 7.2, base), (cx + 7.2, base), (cx + 4.6, top), (cx - 4.6, top)], 0)
    for a, b in ((0.16, 0.34), (0.52, 0.68), (0.84, 0.97)):
        l = lambda t: 7.2 + (4.6 - 7.2) * t
        za, zb = base + (top - base) * a, base + (top - base) * b
        s.lay([(cx - l(a), za), (cx + l(a), za), (cx + l(b), zb), (cx - l(b), zb)], MAIN, up=0.5)
    s.lay(box((cx - 7.4, cx + 7.4), (top, top + 2)), DARK)
    s.lay(box((cx - 3.8, cx + 3.8), (top + 2, top + 7.2)), 0)
    s.lay([(cx - 5.4, top + 7.2), (cx + 5.4, top + 7.2), (cx, top + 12.5)], MAIN)
    s.lay([(cx - 13, z[0] + 9), (x[1], z[0] + 9), (x[1], base + 1), (cx - 9, base + 1)], DARK)
    s.lay(waves(x, z[0], 5, 14), MAIN)
    s.lay(waves((x[0], x[1]), z[0], 4, 7.5), 0)
    s.lay(waves((x[0], x[1]), z[0], 6, 4), MAIN)


def _gull(s, x, z):
    s.lay(box(x, z), MAIN)
    s.lay(round_(x[0] + 15, z[0] + 42, 9.5, 14), TINT)                  # an evening sun
    cx, p = x[1] - 19, z[0] + 24
    s.lay(box((cx - 5, cx + 5), (z[0], p)), DARK)
    s.lay(box((cx - 6.5, cx + 6.5), (p, p + 2.5)), DARK, up=0)
    for dx in (-2.2, 2.0):
        s.lay(box((cx + dx - 0.7, cx + dx + 0.7), (p + 2.5, p + 9)), TINT, up=0)
    o = p + 9
    bird = [(-13.5, 18.5), (-10, 22), (-5.5, 21.5), (-3, 17), (3, 11.5), (12, 6.5), (20.5, 4.6), (13, 1.8), (6, -0.4), (-1, -1.2), (-6.5, 1.8), (-9.5, 8), (-9.6, 14.5)]
    s.lay([(cx + a, o + b) for a, b in bird], 0)
    s.lay([(cx + a, o + b) for a, b in [(-3.5, 10.5), (3, 9.6), (12, 5.6), (20.5, 4.6), (12, 2.6), (4, 2.0), (-2, 5)]], TINT)
    s.lay([(cx + a, o + b) for a, b in [(9.5, 6.9), (20.5, 4.6), (10.5, 2.9)]], DARK)
    s.lay([(cx + a, o + b) for a, b in [(-13.0, 19.4), (-20.5, 16.6), (-19.5, 15.4), (-12.0, 16.4)]], TINT)
    s.lay(round_(cx - 9.2, o + 18.8, 1.0, 6), DARK)
    s.lay(waves(x, z[0], 5, 9), TINT)
    s.lay(waves(x, z[0], 7, 4.5), 0)


def _tram(s, x, z):
    s.lay(box(x, z), TINT)
    ground = z[0] + 12
    s.lay(box(x, (z[0], ground)), DARK)
    for k, (a, b) in enumerate(((-15, -9.5), (15, 9.5))):               # rails that meet far away
        s.lay([(a - 1.3, z[0]), (a + 1.3, z[0]), (b + 0.6, ground), (b - 0.6, ground)], 0, up=0 if k else 1)
    top = ground + 52
    s.lay([(x[0], z[1] - 24.6), (x[0], z[1] - 25.6), (0, top + 9), (x[1], z[1] - 20.6), (x[1], z[1] - 19.6), (0, top + 10)], DARK)
    s.lay([(-5, top + 1), (-3.8, top + 1), (0.6, top + 9.3), (-0.6, top + 9.3)], DARK, up=0)
    s.lay([(5, top + 1), (3.8, top + 1), (-0.6, top + 9.3), (0.6, top + 9.3)], DARK, up=0)
    w = 18.5
    s.lay([(-w, ground + 3), (w, ground + 3), (w, top - 9), *[(px, pz) for px, pz in arc(w - 9, top - 9, 9, 0, 90, 3)], *[(px, pz) for px, pz in arc(-w + 9, top - 9, 9, 90, 180, 3)], (-w, top - 9)], MAIN)
    s.lay(box((-w, w), (ground + 21, ground + 24)), 0)
    for a, b in ((-w + 2, -6.4), (-5.2, 5.2), (6.4, w - 2)):
        s.lay(box((a, b), (ground + 26, top - 13)), DARK, up=0.2)
        s.lay([(a + 1.5, ground + 28), (a + 3.8, ground + 28), (b - 0.8, top - 15), (b - 3.0, top - 15)] if b - a < 12 else [(a + 1.5, ground + 28), (a + 4, ground + 28), (b - 1.5, top - 15), (b - 4, top - 15)], TINT, up=0.2)
    s.lay(box((-6.5, 6.5), (top - 10.5, top - 2.5)), 0)
    s.write("2", 0, top - 6.5, 6.2, DARK, align="center")
    s.lay(round_(0, ground + 12.5, 4.2, 12), 0)
    s.lay(round_(0, ground + 12.5, 2.4, 10), TINT)
    s.lay(box((-w - 1.5, w + 1.5), (ground + 2, ground + 6)), DARK)


def _harbour(s, x, z):
    s.lay(box(x, z), TINT)
    sea = z[0] + 33
    m = x[0] + 23                                                       # half a sun, as over our door
    s.lay(arc(m, sea, 14, 0, 180, 12), 0)
    for k in range(5):
        a = math.radians(18 + 36 * k)
        c, d = math.cos(a), math.sin(a)
        s.lay([(m + 16.5 * c + 1.1 * d, sea + 16.5 * d - 1.1 * c), (m + 23 * c + 1.9 * d, sea + 23 * d - 1.9 * c), (m + 23 * c - 1.9 * d, sea + 23 * d + 1.9 * c), (m + 16.5 * c - 1.1 * d, sea + 16.5 * d + 1.1 * c)], 0, up=0)
    houses = ((-1, 10, 22, MAIN), (9, 9.5, 29, DARK), (18.5, 10.5, 24, MAIN))
    for left, wide, high, ink in houses:
        a = x[1] - 29 + left
        s.lay([(a, sea), (a + wide, sea), (a + wide, sea + high), (a + wide / 2, sea + high + 6), (a, sea + high)], ink, up=0.5)
        for r in range(2):
            for c in range(2):
                wx, wz = a + wide * (0.18 + 0.40 * c), sea + high - 7 - 9 * r
                s.lay(box((wx, wx + wide * 0.24), (wz, wz + 4.4)), 0, up=0.1)
    s.lay(box(x, (z[0], sea)), MAIN)
    for k, (a, b, c) in enumerate(((0.10, 0.52, 28.0), (0.04, 0.38, 24.0), (0.20, 0.60, 20.0))):      # the sun on the water
        w = x[1] - x[0]
        s.lay(box((x[0] + w * a, x[0] + w * b), (z[0] + c, z[0] + c + 1.5)), TINT, up=0 if k else 1)
    bx, bz = x[1] - 22, z[0] + 10                                       # a fishing boat comes in
    s.lay([(bx - 16, bz + 10), (bx + 17, bz + 12), (bx + 11, bz), (bx - 12, bz)], 0)
    s.lay([(bx - 14.7, bz + 7), (bx + 14.8, bz + 7.6), (bx + 13.2, bz + 4.4), (bx - 13.4, bz + 4.4)], DARK)
    s.lay(box((bx - 7, bx + 3), (bz + 10.4, bz + 18)), 0)
    s.lay(box((bx - 5.2, bx + 1.2), (bz + 12.6, bz + 16)), DARK)
    s.lay(box((bx + 5, bx + 6.4), (bz + 11, bz + 29)), DARK, up=0)
    s.lay([(bx + 6.4, bz + 29), (bx + 13.6, bz + 26.2), (bx + 6.4, bz + 23.4)], 0)
    s.lay(waves(x, z[0], 6, 8), DARK)
    s.lay(waves(x, z[0], 5, 4), TINT)


def note(value, near_=True):
    """All parts of a note that lies flat, its top away from the reader."""
    s = Sheet(value)
    w, h = s.w / 1000, s.h / 1000
    sheet = [lying(shape(box((-w / 2, w / 2), (-h / 2, h / 2)), 0, PAPER, name="sheet"), THICK), lying(shape(box((-w / 2, w / 2), (-h / 2, h / 2)), 0, PAPER, name="back"), 0).turn("y", 180)]
    picture(s, value)
    text = str(value // 100)
    big = 21.0
    light = value in (1000,)
    s.write(text, -s.w / 2 + EDGE + 3.0, s.h / 2 - EDGE - 14.5, big, 0 if light else MAIN)
    s.write(text, s.w / 2 - EDGE, -s.h / 2 + 10.5, 11.5, MAIN, turned=True)
    if near_:
        s.write("BANK OF TERNSEA", -s.w / 2 + EDGE, -s.h / 2 + 13.6, 2.6, DARK, face="grotesk", fine=0.09, width=s.w * 0.52)
        s.write(WORDS[value], -s.w / 2 + EDGE, -s.h / 2 + 7.0, 4.6, MAIN, fine=0.07, width=s.w * 0.52)
    return sheet + [lying(q, THICK) for q in s.parts]


def _note(p, value):
    p.add(folded_once(note(value, p.near), 0.045))
    main, tint, dark = INKS[value]
    p.colours({"ink": main, "tint": tint, "dark": dark})
    p.closeup(at=(0, 0, 0.002), distance=0.29, yaw=0, pitch=74)


def _size(value):
    w, h = SIZES[value]
    return (w / 1000, 0.0045, h / 1000)


HOW = dict(tris=(1500, 700), stands="free", shaded=False, scale=0.1, loops=0, reach=1e-5)       # prints do not shade each other


@piece("note_500", group="till", size=_size(500), **HOW)
def note_500(p):
    _note(p, 500)


@piece("note_1000", group="till", size=_size(1000), **HOW)
def note_1000(p):
    _note(p, 1000)


@piece("note_2000", group="till", size=_size(2000), **HOW)
def note_2000(p):
    _note(p, 2000)


@piece("note_5000", group="till", size=_size(5000), **HOW)
def note_5000(p):
    _note(p, 5000)
