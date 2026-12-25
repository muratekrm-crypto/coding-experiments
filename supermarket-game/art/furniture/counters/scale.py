"""The scale: a brass pan, and a fan with a needle that everybody can read. Dotterel, up to 3 kg.

Built in its own coordinates, the fan to -y. Moving part `needle`: 40 degrees for a kilo, 0 to 120.
"""
from furniture.common import *
from kit import *

PIVOT = (0.0, 0.088, 0.168)                   # where the needle turns
REACH = 0.138                                 # radius of the printed face
HALF = 60                                     # degrees from the middle to 0 and to 3 kg
BACK = 13                                     # the fan leans back


def scale(s):
    body = "enamel_milk"
    outline = rect((-0.128, 0.128), (-0.120, 0.125), 0.034, 3)
    prof, ranks = nose(0.06, 0.010, 0.074, 0.016, 2)
    s.add(ring(outline, prof, body, ranks=ranks, name="scale_body"),
          block((-0.072, 0.072), (-0.064, 0.069), (0.070, 0.074), body, hide="bottom left right front back", name="scale_lid"))
    if s.near:
        s.add(ring(outline, [(-0.0012, 0.028), (-0.0012, 0.036)], "enamel_coral", name="scale_line"))
        for x in (-1, 1):
            for y in (-0.095, 0.10):
                s.add(shell([(0.014, 0), (0.014, 0.011)], 8, "rubber", at=(x * 0.10, y, 0), name="scale_foot"))
        s.add([q for q in nameplate("DOTTEREL", (0, -0.1214, 0.0495), 0.076, 0.0185, "brass", "enamel_ink", text_height=0.0085, thick=0.0012, fine=0.05, border=False, screws_mat=None)])
    # stem and pan
    s.add(shell([(0.020, 0.072), (0.017, 0.080), (0.017, 0.104)], 12, "chrome", at=(0, -0.022, 0), ranks=[0, 1], name="stem"))
    if not s.near:
        s.add(shell([(0.017, 0.102), (0.080, 0.105), (0.1275, 0.134), (0.078, 0.1095), (0, 0.108)], 20, "brass", at=(0, -0.022, 0), far_segs=16, name="pan"))
    else:
        s.add(shell([(0.017, 0.102), (0.080, 0.105), (0.114, 0.118), (0.124, 0.130), (0.127, 0.1315), (0.1275, 0.134), (0.123, 0.1345), (0.110, 0.1215), (0.078, 0.1095), (0, 0.108)],
                    20, "brass", at=(0, -0.022, 0), ranks=[1, 1, 1, 0, 0, 0, 1, 1, 1], name="pan"))
    s.socket("scale", (0, -0.022, 0.110))

    def lean(q):
        return q.turn("x", -BACK, (0, 0.10, 0.08))
    cz = PIVOT[2]

    def fan(r, half, foot, low):
        """Outline in (x, z): an arc over the pivot that runs down into a neck."""
        n = 12
        arc = [(r * math.sin(math.radians(a)), cz + r * math.cos(math.radians(a))) for a in [half - 2 * half * k / n for k in range(n + 1)]]
        return [(-foot, low, 0.0), (foot, low, 0.0)] + arc
    case = fan(REACH + 0.018, 66, 0.052, 0.070)
    y0 = PIVOT[1]
    s.add(lean(prism(case, (y0 - 0.004, y0 + 0.040), "y", body, bevel=(0.006, 0.0), grain="x", end_tags=("back", "front"), name="fan")))
    rim = ring([(x, z, 0) for x, z, *_ in case], [(-0.001, 0.0), (-0.001, 0.009), (0.004, 0.010), (0.007, 0.004)] if s.near else [(-0.001, 0.009), (0.008, 0.007)], "chrome",
               ranks=[1, 0, 1] if s.near else None, name="fan_rim")
    s.add(lean(rim.turn("x", 90).at(0, y0 - 0.003, 0)))
    face = [(x, y0 - 0.0046, z) for x, z, *_ in fan(REACH + 0.009, 65, 0.044, 0.090)]
    s.add(lean(decal(face, "front", "enamel_paper", name="face")))
    y = y0 - 0.0052

    def ray(a, r):
        a = math.radians(a)
        return (r * math.sin(a), y, cz + r * math.cos(a))
    marks = 30
    for k in range(marks + 1):
        a = -HALF + 2 * HALF * k / marks
        whole, half = k % 10 == 0, k % 5 == 0
        if not (s.near or half):
            continue
        r0 = REACH - (0.026 if whole else 0.019 if half else 0.012)
        w = 0.0020 if whole else 0.0012
        p, q = ray(a, r0), ray(a, REACH)
        c, d = math.cos(math.radians(a)) * w / 2, math.sin(math.radians(a)) * w / 2
        s.add(lean(decal([(p[0] - c, y, p[2] + d), (p[0] + c, y, p[2] - d), (q[0] + c, y, q[2] - d), (q[0] - c, y, q[2] + d)], "front", "enamel_ink", name="mark")))
    for k in range(4):
        a = -HALF + 40 * k
        q = ray(a, REACH - 0.043)
        s.add(lean(letters(str(k), q[0], q[2], y, 0.0225, "enamel_ink", fine=0.03)))
    s.add(lean(letters("kg", 0, cz + 0.058, y, 0.011, "enamel_tomato", fine=0.04)))
    s.add([lean(q.turn("z", 180)) for q in nameplate("HONEST WEIGHT", (0, -(y0 + 0.040), 0.235), 0.150, 0.046, "enamel_tomato", "enamel_milk", text_height=0.0145,
                                                     text_width=0.118, thick=0.002, fine=0.045 if s.near else 0.15)])
    # the needle, red, with a counterweight
    turn_y = lean(block((0, 0.001), (0, 0.001), (0, 0.001)).at(0, y0 - 0.007, cz))
    axis = (0.0, math.cos(math.radians(BACK)), -math.sin(math.radians(BACK)))
    m = s.moving("needle", turn_y.v[0], axis, (0, 120))
    long = REACH - 0.004
    needle = plate([(-0.0085, cz - 0.028), (0.0085, cz - 0.028), (0.0050, cz), (0.0016, cz + long), (-0.0016, cz + long), (-0.0050, cz)], 0.0020, "y", y0 - 0.0085, "enamel_tomato",
                   name="needle")
    m.add(lean(needle.turn("y", -HALF, (0, 0, cz))))
    s.add(lean(facing(shell([(0.0125, 0), (0.0125, 0.0055), (0.0095, 0.008), (0, 0.0088)], 12, "brass", ranks=[1, 0, 1], name="hub")).at(0, y0 - 0.0045, cz)))
