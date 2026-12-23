"""The morning on which the shop was opened, in three browns: bunting, tins piled up in the window, and Dot with the broom she still uses."""
from furniture.common import *
from kit import *

LIGHT, MID, DARK = 1, 2, 3                     # colour slots: the three inks of the print
K = 1.15                                       # as much larger than life as the goods are: one looks at it from a step away


@piece("opening_photo", group="building", size=(0.391, 0.3105, 0.0276), tris=(620, 220), stands="hung", loops=0.2)
def opening_photo(p):
    """Framed, with a wide mount. Sockets: `name` on the fascia in the picture, `caption` on the mount below it."""
    f, back = p.near, p.d.wall / K
    # a flat oak frame, its inner edge a little lower
    p.add(frame((-0.150, 0.150), (0.020, 0.250), [(0.0, 0.0), (0.020, 0.0), (0.020, 0.0235, 0.004), (0.006, 0.0235, 0.002), (0.0, 0.0195)] if f else [(0, 0), (0.020, 0), (0.020, 0.0235), (0, 0.021)], "y", "wood_oak", name="frame").at(0, back, 0))
    y = back - 0.0168                                      # in front of the hook it hangs on
    p.add(decal([(-0.151, y, 0.019), (0.151, y, 0.019), (0.151, y, 0.251), (-0.151, y, 0.251)], "front", "label_paper", dim=0.92, name="mount"))
    x0, z0, layer = 0.0, 0.072, [y - 0.0004]

    def shape(points, slot, mat="paper", name="print"):
        """Metres from the middle of the lower edge of the print; counter-clockwise. Each lies a hair above the one before."""
        layer[0] -= 0.00006
        p.add(decal([(x0 + u, layer[0], z0 + v) for u, v in points], "front", mat, slot, name=name))

    def box(u0, u1, v0, v1, slot, **kw):
        shape([(u0, v0), (u1, v0), (u1, v1), (u0, v1)], slot, **kw)

    def round_(u, v, r, slot, n=10, tall=1.0, **kw):
        n = n if f else 6
        shape([(u + r * math.cos(2 * math.pi * k / n + 0.3), v + r * tall * math.sin(2 * math.pi * k / n + 0.3)) for k in range(n)], slot, **kw)

    # a line around the print, the wall of the house, the pavement
    box(-0.1275, 0.1275, -0.0025, 0.1605, DARK)
    box(-0.125, 0.125, 0.0, 0.158, LIGHT)
    box(-0.125, 0.125, 0.0, 0.026, MID)
    # the front: fascia, a window with a pile of tins in it, a door that stands open
    box(-0.112, 0.092, 0.024, 0.1275, DARK)
    box(-0.116, 0.096, 0.1245, 0.1295, MID)
    box(-0.102, 0.026, 0.047, 0.1085, LIGHT)
    for row in range(3):
        for k in range(3 - row):
            u = -0.0875 + (k + row / 2) * 0.0145
            box(u - 0.0062, u + 0.0062, 0.047 + row * 0.0135, 0.059 + row * 0.0135, MID if (k + row) % 2 else DARK)
    box(-0.0440, -0.0420, 0.047, 0.1085, DARK)
    box(0.038, 0.080, 0.026, 0.100, MID)
    box(0.064, 0.080, 0.026, 0.100, DARK)
    box(0.0665, 0.0775, 0.056, 0.095, LIGHT)
    # bunting from one edge to the other
    n = 11
    line = [(-0.125 + 0.25 * k / n, 0.150 - 0.011 * math.sin(math.pi * k / n)) for k in range(n + 1)]
    for k in range(n):
        (a, b), (c, d) = line[k], line[k + 1]
        shape([(a + 0.002, b), ((a + c) / 2, (b + d) / 2 - 0.0165), (c - 0.002, d)], DARK if k % 2 else MID)
    if f:
        for (a, b), (c, d) in zip(line, line[1:]):
            shape([(a, b - 0.0004), (c, d - 0.0004), (c, d + 0.0006), (a, b + 0.0006)], DARK)

    # Dot: boots, a dress, the first of forty-one years of aprons, sleeves rolled up
    u = -0.010
    for s in (-1, 1):
        box(u + s * 0.0055 - 0.0032, u + s * 0.0055 + 0.0032, 0.008, 0.024, DARK)
    shape([(u - 0.0185, 0.021), (u + 0.0185, 0.021), (u + 0.0088, 0.062), (u - 0.0088, 0.062)], MID)
    shape([(u - 0.0088, 0.061), (u + 0.0088, 0.061), (u + 0.0125, 0.0865), (u - 0.0125, 0.0865)], MID)
    shape([(u - 0.0125, 0.027), (u + 0.0125, 0.027), (u + 0.0074, 0.066), (u - 0.0074, 0.066)], 0, mat="label_paper")
    shape([(u - 0.0056, 0.066), (u + 0.0056, 0.066), (u + 0.0064, 0.080), (u - 0.0064, 0.080)], 0, mat="label_paper")
    # one hand on the hip, the other around the broom
    shape([(u - 0.0105, 0.0865), (u - 0.0225, 0.0725), (u - 0.0190, 0.0695), (u - 0.0085, 0.0790)], MID)
    shape([(u - 0.0225, 0.0725), (u - 0.0095, 0.0600), (u - 0.0080, 0.0635), (u - 0.0185, 0.0735)], LIGHT)
    shape([(u + 0.0270, 0.012), (u + 0.0292, 0.012), (u + 0.0262, 0.112), (u + 0.0240, 0.112)], LIGHT)
    shape([(u + 0.0205, 0.004), (u + 0.0365, 0.004), (u + 0.0315, 0.019), (u + 0.0250, 0.019)], LIGHT)
    shape([(u + 0.0085, 0.0790), (u + 0.0185, 0.0695), (u + 0.0220, 0.0725), (u + 0.0105, 0.0865)], MID)
    shape([(u + 0.0185, 0.0695), (u + 0.0275, 0.0800), (u + 0.0248, 0.0828), (u + 0.0172, 0.0735)], LIGHT)
    # hair with a bun, and the face
    box(u - 0.0026, u + 0.0026, 0.084, 0.091, LIGHT)
    round_(u, 0.0985, 0.0102, DARK, 12)
    round_(u + 0.0092, 0.1045, 0.0052, DARK, 8)
    round_(u - 0.0008, 0.0952, 0.0074, LIGHT, 12, tall=1.08)

    # larger as a whole, its back still on the wall
    p.parts = [q.scale(K) for q in p.parts]
    p.socket("name", ((x0 - 0.010) * K, (layer[0] - 0.0002) * K, (z0 + 0.1122) * K))
    p.socket("caption", (0.0, (y - 0.0004) * K, 0.0382 * K))
    p.colours({"light": "oat", "mid": "clay", "dark": "cocoa"})
    p.closeup(at=(0, back * K, 0.135 * K), distance=0.70, yaw=-16, pitch=6)
