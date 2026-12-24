"""Six keys with pictures for goods that go on the scale: a casting of the same makers, set down in front of the belt.

The pictures are the goods themselves, small, half sunk into the key: src/game/till/scale.ts puts them there. A key is built
upright and looks to the front; the point `key_1` and its like on the desk say where it sits.
"""
import math

from furniture.common import ring
from kit import *
from till.shapes import shape

COUNT, STEP = 6, 0.064
WIDE, DEEP, FRONT = 0.408, 0.090, 0.017
SLOPE = 26
KEY = (0.058, 0.070, 0.009)
FIELD = (-0.0165, 0.0315)                     # where the picture is, from below to above
LAMP_AT = (-0.0312, -0.0190)


def _on_slope(part):
    """From flat, its front edge at y = 0, to the slope of the desk."""
    return part.turn("x", SLOPE).at(0, -DEEP / 2, FRONT)


@piece("picture_keys", group="till", size=(WIDE, 0.0570, DEEP), tris=(900, 260), stands="floor", loops=0, scale=0.3)
def picture_keys(p):
    """The desk they sit in. Dotterel, like the scale."""
    y0, y1 = -DEEP / 2, DEEP / 2
    top = FRONT + DEEP * math.tan(math.radians(SLOPE))
    back = [(y1, top, 0.006, 2)] if p.near else [(y1, top - 0.0080), (y1 - 0.0045, top - 0.0036)]
    side = [(y0, 0), (y1, 0), *back, (y0, FRONT, 0.005, 2)]
    p.add(prism(side, (-WIDE / 2, WIDE / 2), "x", "enamel_teal", bevel=(0.004, 0.004), segs=2, name="desk"))
    long = DEEP / math.cos(math.radians(SLOPE))
    mid = long / 2 - 0.001
    if p.near:
        w, d = COUNT * STEP / 2 + 0.003, KEY[1] / 2 + 0.003
        edge = [(0, -0.001), (0.0005, 0.0014), (0.0022, 0.0018), (0.0030, 0.0004)]
        rim = ring(rect((-w, w), (mid - d, mid + d), 0.006, 2), edge, "chrome", ranks=[0, 1, 0], name="rim")
        p.add(_on_slope(rim))
        for k in range(1, COUNT):                                        # a dark line where two keys meet
            x = (k - COUNT / 2) * STEP
            p.add(_on_slope(decal([(x - 0.0014, mid - d + 0.003, 0.0006), (x + 0.0014, mid - d + 0.003, 0.0006), (x + 0.0014, mid + d - 0.003, 0.0006), (x - 0.0014, mid + d - 0.003, 0.0006)],
                                  "top", "enamel_ink", dim=0.5, name="gap")))
        p.add(nameplate("DOTTEREL", (0, y0 - 0.0002, FRONT * 0.50), 0.052, 0.0105, "brass", "enamel_ink", text_height=0.0052, thick=0.0008, fine=0.08, border=False, screws_mat=None))
    for k in range(COUNT):
        at = _on_slope(block((0, 0.001), (0, 0.001), (0, 0.001)).at((k - (COUNT - 1) / 2) * STEP, mid, 0)).v[0]
        p.socket(f"key_{k + 1}", at, 0, 90 - SLOPE)
    p.closeup(at=(0.05, 0, 0.03), distance=0.42, yaw=12, pitch=42)


def _key(p, number):
    w, h, t = KEY
    face = t / 2
    p.add(plate(rect((-w / 2, w / 2), (-h / 2, h / 2), 0.007, 3), t, "y", -face, "enamel_milk", bevel=0.0026, segs=2, name="cap"))
    # behind the picture, and the lamp under the number
    lift = 0.0004
    p.add(shape(rounded((-0.0245, 0.0245), FIELD, 0.004), 1, "enamel_sky", lift=face + lift, name="field"))
    p.add(shape(rounded((-0.0245, 0.0245), LAMP_AT, 0.0045), 0, "glow_amber", lift=face + lift, name="lamp").paint(flags=LAMP))
    p.add(letters(str(number), 0, sum(LAMP_AT) / 2, -face - lift - 0.0003, 0.0098, "enamel_ink", fine=0.04))
    p.socket("picture", (0, -face - lift, sum(FIELD) / 2))
    p.socket("lamp", (0, -face - lift, sum(LAMP_AT) / 2))
    p.colours({"ground": "sky"})
    p.closeup(at=(0, -face, 0), distance=0.22, yaw=18, pitch=12)


def rounded(x, z, r, n=3):
    """Corners of a rectangle with round ones, counter-clockwise."""
    out = []
    for cx, cz, a in ((x[1] - r, z[0] + r, -90), (x[1] - r, z[1] - r, 0), (x[0] + r, z[1] - r, 90), (x[0] + r, z[0] + r, 180)):
        out += [(cx + r * math.cos(math.radians(a + 90 * k / n)), cz + r * math.sin(math.radians(a + 90 * k / n))) for k in range(n + 1)]
    return out


HOW = dict(size=KEY, tris=(420, 120), stands="free", shaded=False, scale=0.3, loops=0)


@piece("picture_key_1", group="till", **HOW)
def picture_key_1(p):
    _key(p, 1)


@piece("picture_key_2", group="till", **HOW)
def picture_key_2(p):
    _key(p, 2)


@piece("picture_key_3", group="till", **HOW)
def picture_key_3(p):
    _key(p, 3)


@piece("picture_key_4", group="till", **HOW)
def picture_key_4(p):
    _key(p, 4)


@piece("picture_key_5", group="till", **HOW)
def picture_key_5(p):
    _key(p, 5)


@piece("picture_key_6", group="till", **HOW)
def picture_key_6(p):
    _key(p, 6)
