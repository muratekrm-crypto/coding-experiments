"""What lies in the drawer: a heap of coins for each trough, a pile of notes for each bed under its spring leaf.

A heap stands where the socket `cash_5` and its like are, a pile too. Troughs are 53 by 90 mm, beds 84 by 150.
"""
import math

from kit import *
from till.coins import METALS, OUTLINES, THICK, body, number
from till.notes import INKS, PAPER, SIZES, note

# where the coins of a heap lie: across and along in shares of the room there is, layers up, leaning (degrees), turned
HEAP = (
    (-0.9, -1.0, 0.0, (1, 0), 14), (0.9, -0.72, 0.15, (0, 1), -30), (-0.7, 0.35, 0.15, (-1, 0), 48), (0.8, 0.9, 0.2, (-2, 1), 5),
    (-0.2, -0.45, 1.35, (2, 2), -16), (0.5, 0.40, 1.45, (-2, -2), 22), (-0.9, 0.97, 1.4, (-4, 1), -8),
    (0.8, -0.90, 2.55, (3, -3), 9), (-0.5, 0.12, 2.85, (-2, 2), -12), (0.0, -0.75, 4.05, (3, 1), 7), (0.3, 0.80, 3.95, (-4, -1), 15),
)


def _heap(p, value):
    r = OUTLINES[value][1]
    across, along = 0.0265 - 0.001 - r, 0.041 - r
    for k, (x, y, z, (a, b), turn) in enumerate(HEAP):
        one = body(value, (True, False))
        if p.near and k > 3:
            one.append(number(value))
        for q in one:
            p.add(q.turn("z", turn).turn("x", a).turn("y", b).at(x * across, y * along, 0.0006 + z * THICK + r * math.sin(math.radians(max(abs(a), abs(b)))) * 0.45))
    metal, ground = METALS[value]
    p.colours({"metal": metal, "ground": ground, **({"ring": "ice"} if value == 200 else {})})
    p.closeup(at=(0, 0, 0.01), distance=0.22, yaw=5, pitch=58)


def _pile(p, value):
    w, h = SIZES[value][0] / 1000, SIZES[value][1] / 1000
    high = 0.0082
    p.add(block((-w / 2, w / 2), (-h / 2, h / 2), (0, high), PAPER, hide="bottom", name="pile"))
    if p.near:                                                          # nobody counts notes so that their edges meet
        for x, y, z, turn in ((0.0012, -0.0016, 0.0020, 1.6), (-0.0016, 0.0010, 0.0045, -2.2), (0.0008, 0.0018, 0.0064, 1.1)):
            p.add(block((-w / 2, w / 2), (-h / 2, h / 2), (z, z + 0.0008), PAPER, name="sheet").turn("z", turn).at(x, y, 0))
    for q in note(value, p.near):
        if q.name != "back":
            p.add(q.turn("z", -1.2).at(0.0006, -0.0008, high))
    main, tint, dark = INKS[value]
    p.colours({"ink": main, "tint": tint, "dark": dark})
    p.closeup(at=(0, 0, 0.01), distance=0.30, yaw=0, pitch=60)


HEAPED = dict(size=(0.0505, 0.022, 0.081), tris=(3300, 560), stands="free", shaded=False, scale=0.1, loops=0, reach=0.02)
PILED = dict(tris=(1600, 760), stands="free", shaded=False, scale=0.1, loops=0, reach=1e-5)


def _piled(value):
    return dict(PILED, size=(SIZES[value][0] / 1000 + 0.004, 0.0095, SIZES[value][1] / 1000 + 0.004))


@piece("heap_5", group="till", **HEAPED)
def heap_5(p):
    _heap(p, 5)


@piece("heap_10", group="till", **HEAPED)
def heap_10(p):
    _heap(p, 10)


@piece("heap_20", group="till", **HEAPED)
def heap_20(p):
    _heap(p, 20)


@piece("heap_50", group="till", **HEAPED)
def heap_50(p):
    _heap(p, 50)


@piece("heap_100", group="till", **HEAPED)
def heap_100(p):
    _heap(p, 100)


@piece("heap_200", group="till", **HEAPED)
def heap_200(p):
    _heap(p, 200)


@piece("pile_500", group="till", **_piled(500))
def pile_500(p):
    _pile(p, 500)


@piece("pile_1000", group="till", **_piled(1000))
def pile_1000(p):
    _pile(p, 1000)


@piece("pile_2000", group="till", **_piled(2000))
def pile_2000(p):
    _pile(p, 2000)


@piece("pile_5000", group="till", **_piled(5000))
def pile_5000(p):
    _pile(p, 5000)
