"""What one sees at the end of the street: boats, the crane on the quay, the lighthouse tender under its sheet. Nobody comes closer than forty metres, so shapes count and screws do not."""
import math

from furniture.common import shell
from kit import *


def hull(long, wide, deep, sheer, mat, slot, band=None, stern=0.62, full=2.4):
    """A hull with its bow at +x and its keel on z = 0. Returns parts, and the half width and the height of the rail at any share of the length."""
    f = near()
    n = 13 if f else 9

    def beam(s):
        t = 2 * s - 1
        return 0.03 + (wide / 2 - 0.03) * ((1 - max(0, t) ** full) if t > 0 else 1 - (1 - stern) * (-t) ** 2.2)

    rail = lambda s: deep + sheer * (max(0, s - 0.35) / 0.65) ** 2 + 0.25 * sheer * max(0, 0.35 - s) / 0.35
    x = lambda s: -long / 2 + long * s
    levels = [(0.0, 0.0), (0.12, 0.45), (0.45, 0.86), (0.8, 0.98), (1.0, 1.0)]
    parts = []
    for side in (-1, 1):
        rows = []
        for z, b in levels:
            row = []
            for k in range(n):
                s = k / (n - 1)
                lift = 0.35 * deep * max(0, s - 0.75) / 0.25 * (1 - z)
                row.append((x(s) - (0.06 * long * (1 - z) if s > 0.98 else 0), side * beam(s) * b, z * rail(s) + lift * (1 - z)))
            rows.append(row if side == -1 else row[::-1])
        low, high = rows[:4], rows[3:]
        parts.append(surface(low, mat, slot, name="hull"))
        parts.append(surface(high, band or mat, 0 if band else slot, name="band"))
    b = beam(0)
    parts.append(prism([(b * w, z * rail(0)) for z, w in levels] + [(-b * w, z * rail(0)) for z, w in levels[:0:-1]], (x(0), x(0) + 0.04), "x", mat, slot, name="stern"))
    for q in parts:
        q.sheet = True
    return parts, beam, rail, x


@piece("cutter", group="street", size=(9.03, 7.72, 3.00), tris=(3200, 1500), overhang=True)
def cutter(p):
    """A small fishing boat with its wheelhouse aft. The water comes to 0.55 above its keel. Slot 1 is the hull, slot 2 the house."""
    f = p.near
    parts, beam, rail, x = hull(9.0, 2.9, 1.35, 0.75, "wood_paint_milk", 1, "wood_paint_milk")
    p.add(parts)
    n = 9
    deck = [[(x(k / (n - 1)), -beam(k / (n - 1)) * 0.97, rail(k / (n - 1)) - 0.32) for k in range(n)], [(x(k / (n - 1)), beam(k / (n - 1)) * 0.97, rail(k / (n - 1)) - 0.32) for k in range(n)]]
    d = surface(deck, "wood_pine", name="deck")
    d.sheet = True
    p.add(d)
    for side in (-1, 1):
        p.add(tube([(x(k / (n - 1)), side * beam(k / (n - 1)), rail(k / (n - 1))) for k in range(n)], [0.055] * (n - 1) + [0.03], 5, "wood_oak", name="rail"))
        for s in (0.2, 0.42, 0.63):
            p.add(tube(ring_path((x(s), side * (beam(s) + 0.07), 1.02), 0.2, 9, "xz"), 0.07, 5, "rubber", closed=True, name="tyre"))
    # the house
    zd = 1.12
    p.add(block((-3.1, -1.1), (-0.85, 0.85), (zd, zd + 1.75), "wood_paint_milk", 2, 0.03 if f else 0, hide="bottom", name="house"))
    p.add(block((-3.3, -0.8), (-1.0, 1.0), (zd + 1.75, zd + 1.85), "wood_paint_teal", 0, 0.02 if f else 0, name="roof"))
    for y in (-0.56, 0, 0.56):
        p.add(block((-1.1, -1.085), (y - 0.22, y + 0.22), (zd + 0.95, zd + 1.5), "enamel_navy", name="window"))
    for x0 in (-2.75, -1.85):
        for y in (-0.862, 0.862):
            p.add(block((x0, x0 + 0.6), (min(y, y * 0.99), max(y, y * 0.99)), (zd + 0.95, zd + 1.5), "enamel_navy", name="window"))
    # mast, boom, lines
    p.add(tube([(0.55, 0, 1.0), (0.55, 0, 7.6)], [0.085, 0.05], 7, "wood_oak", name="mast"), ball(0.08, (0.55, 0, 7.64), 6, 4, "wood_paint_milk", name="top"))
    p.add(tube([(0.55, 0, 2.6), (-1.9, 0.1, 4.3)], [0.06, 0.045], 6, "wood_oak", name="boom"))
    p.add(tube([(0.55, 0, 7.3), (-1.9, 0.1, 4.3)], 0.014, 3, "rubber", name="line"))
    for a, b in (((0.55, 0, 7.4), (4.35, 0, 2.05)), ((0.55, 0, 7.4), (-4.4, 0, 1.6)), ((0.55, 0, 7.1), (0.35, -1.38, 1.4)), ((0.55, 0, 7.1), (0.35, 1.38, 1.4)), ((0.55, 0, 7.1), (0.9, -1.36, 1.45)), ((0.55, 0, 7.1), (0.9, 1.36, 1.45))):
        p.add(tube([a, b], 0.012, 3, "rubber", name="stay"))
    # the winch, a heap of net on the fore deck, a lamp
    p.add(shell([(0.0, -0.45), (0.2, -0.45), (0.2, -0.4), (0.1, -0.38), (0.1, 0.38), (0.2, 0.4), (0.2, 0.45), (0.0, 0.45)], 10, "steel_dark", axis="y", at=(1.35, 0, 1.5), name="winch"))
    p.add(shell([(0.62, 0), (0.55, 0.22), (0.3, 0.42), (0, 0.46)], 9, "leaf_dark", at=(2.55, 0.1, 1.15), name="net"))
    p.add(ball(0.17, (2.1, -0.5, 1.4), 8, 5, "enamel_tomato", name="float"), ball(0.15, (2.35, -0.6, 1.38), 8, 5, "plastic_apricot", name="float"))
    p.add(tube([(-2.4, 0.3, zd + 1.85), (-2.4, 0.3, zd + 2.9)], 0.07, 6, "steel_dark", name="funnel"))
    p.colours({"hull": "sea", "house": "milk"})
    p.closeup(at=(-1.5, -1.0, 2.0), distance=6)


@piece("sloop", group="street", size=(7.40, 10.20, 2.20), tris=(1500, 900), overhang=True)
def sloop(p):
    """A sailing boat nobody has taken out this year. The water comes to 0.5 above its keel. Slot 1 is the hull."""
    parts, beam, rail, x = hull(7.4, 2.2, 1.05, 0.45, "wood_paint_milk", 1, "wood_paint_teal", stern=0.7)
    p.add(parts)
    n = 9
    d = surface([[(x(k / (n - 1)), -beam(k / (n - 1)) * 0.98, rail(k / (n - 1)) - 0.06) for k in range(n)], [(x(k / (n - 1)), beam(k / (n - 1)) * 0.98, rail(k / (n - 1)) - 0.06) for k in range(n)]], "wood_pine", name="deck")
    d.sheet = True
    p.add(d)
    p.add(prism([(-1.0, 0.95), (1.5, 1.05), (1.25, 1.42), (-1.0, 1.48)], (-0.62, 0.62), "y", "wood_paint_milk", bevel=0.05 if p.near else 0, name="cabin"))
    for x0 in (-0.6, 0.15):
        p.add(block((x0, x0 + 0.5), (-0.632, 0.632), (1.16, 1.33), "enamel_navy", name="window"))
    p.add(tube([(0.7, 0, 1.0), (0.7, 0, 10.2)], [0.065, 0.035], 6, "steel", name="mast"))
    p.add(tube([(0.7, 0, 2.1), (-2.6, 0, 2.15)], 0.045, 6, "steel", name="boom"))
    sail = [(0.55, 0, 2.27), (-0.5, 0.02, 2.33), (-1.5, -0.02, 2.31), (-2.5, 0, 2.26)]
    p.add(tube(sail, [0.13, 0.17, 0.15, 0.08], 8, "canvas", name="sail"))
    for k in range(4):
        a = 0.2 - 0.75 * k
        p.add(tube(ring_path((a, 0, 2.31), 0.17, 8, "yz"), 0.014, 3, "enamel_navy", closed=True, name="tie"))
    for b in ((3.6, 0, 1.5), (-3.65, 0, 1.2), (0.5, -1.06, 1.15), (0.5, 1.06, 1.15)):
        p.add(tube([(0.7, 0, 9.9), b], 0.01, 3, "steel_dark", name="stay"))
    p.add(tube([(0.7, -0.62, 6.1), (0.7, 0.62, 6.1)], 0.02, 4, "steel", name="spreader"))
    p.colours({"hull": "milk"})


@piece("tender", group="street", size=(5.40, 2.007, 1.95), tris=(1200, 700), overhang=True)
def tender(p):
    """The boat that used to bring oil and mail to the lighthouse, on blocks under a sheet. Slot 1 is its hull."""
    parts, beam, rail, x = hull(5.4, 1.75, 0.8, 0.35, "wood_paint_milk", 1, stern=0.72)
    p.add([q.at(0, 0, 0.45) for q in parts])
    n = 9
    rows = []
    for t, up in ((-1.1, -0.34), (-1.0, 0.06), (-0.5, 0.3), (0, 0.46), (0.5, 0.3), (1.0, 0.06), (1.1, -0.34)):
        rows.append([(x(0.02 + 0.93 * k / (n - 1)), t * (beam(0.02 + 0.93 * k / (n - 1)) + 0.05), 0.45 + rail(k / (n - 1)) + up * (1 + 0.16 * math.sin(k * 2.2 + t * 3)) - (0.14 * abs(math.sin(k * 1.57)) if abs(t) > 1.05 else 0)) for k in range(n)])
    s = surface(rows, "canvas", 2, name="sheet")
    s.sheet = True
    p.add(s)
    for k in range(4):
        u = 0.14 + 0.24 * k
        b, z = beam(u) + 0.075, 0.45 + rail(u)
        p.add(tube([(x(u), -b, z - 0.3), (x(u), -b * 0.98, z + 0.07), (x(u), -b * 0.5, z + 0.35), (x(u), 0, z + 0.53), (x(u), b * 0.5, z + 0.35), (x(u), b * 0.98, z + 0.07), (x(u), b, z - 0.3)], 0.014, 4, "straw", name="line"))
    for u in (-1.6, 1.1):
        p.add(block((u - 0.13, u + 0.13), (-0.9, 0.9), (0, 0.26), "wood_pine", bevel=0.015 if p.near else 0, name="beam"))
        for side in (-1, 1):
            p.add(block((-0.1, 0.1), (-0.09, 0.09), (0, 0.62), "wood_pine", name="prop").turn("x", side * 22).at(u, side * 0.78, 0.22))
    p.colours({"hull": "teal", "sheet": "oat"})


@piece("harbour_crane", group="street", size=(9.17, 10.99, 4.70), tris=(3600, 1700), overhang=True)
def harbour_crane(p):
    """Stands on its rails and points at the ships that do not come. Its jib looks to -x. Slot 1 is the paint, the rest is rust."""
    f = p.near
    parts = []
    add = lambda *q: parts.extend(q)
    steel = "wood_paint_milk"
    t = lambda a, b, r, sides=4, mat=steel, name="bar": tube([a, b], r, sides, mat, 1 if mat == steel else 0, name=name)
    foot, top = 2.1, 1.35
    for sx in (-1, 1):
        for sy in (-1, 1):
            add(block((sx * foot - 0.13, sx * foot + 0.13), (sy * foot - 0.13, sy * foot + 0.13), (0.3, 3.9), steel, 1, name="leg").warp(lambda x, y, z, sx=sx, sy=sy: (x + (top - foot) * sx * (z - 0.3) / 3.6, y + (top - foot) * sy * (z - 0.3) / 3.6, z)))
            add(block((sx * foot - 0.22, sx * foot + 0.22), (sy * foot - 0.25, sy * foot + 0.25), (0.0, 0.34), "rust", name="wheel"))
        add(t((sx * 1.95, -1.95, 1.0), (sx * 1.4, 1.4, 3.7), 0.05), t((sx * 1.95, 1.95, 1.0), (sx * 1.4, -1.4, 3.7), 0.05))
    add(block((-1.6, 1.6), (-1.6, 1.6), (3.85, 4.1), steel, 1, name="deck"))
    add(shell([(1.0, 4.1), (1.0, 4.4), (0.9, 4.42), (0, 4.42)], 14, "rust", far_segs=10, name="ring"))
    # the house with its driver's window, and the weight behind
    add(block((-0.9, 1.7), (-0.95, 0.95), (4.42, 6.5), steel, 1, 0.05 if f else 0, name="house"))
    add(block((-1.1, 1.85), (-1.05, 1.05), (6.5, 6.62), "rust", name="roof"))
    add(block((1.7, 2.35), (-0.8, 0.8), (4.6, 5.7), "rust", bevel=0.05 if f else 0, name="weight"))
    add(block((-0.93, -0.9), (-0.8, 0.1), (5.2, 6.2), "enamel_navy", name="window"), block((-0.7, 0.2), (-0.97, -0.95), (5.2, 6.2), "enamel_navy", name="window"))
    # the jib: four chords with lattice, thin at the tip
    a, b = (-0.8, 4.9), (-6.6, 10.9)
    n = 7
    prev = None
    for k in range(n + 1):
        s = k / n
        x, z = a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s
        w = 0.42 * (1 - s) + 0.1
        u = (0.72, 0.0, 0.69)
        c = [(x - u[0] * w, -w, z - u[2] * w), (x - u[0] * w, w, z - u[2] * w), (x + u[0] * w, -w, z + u[2] * w), (x + u[0] * w, w, z + u[2] * w)]
        if prev:
            for i in range(4):
                add(t(prev[i], c[i], 0.038, 4, name="chord"))
            for i, j in ((0, 1), (1, 3), (3, 2), (2, 0)):
                add(t(prev[i] if k % 2 else prev[j], c[j] if k % 2 else c[i], 0.02, 3, name="lattice"))
        prev = c
    add(t((0.9, 0, 6.6), (0.4, 0, 8.7), 0.06), t((0.4, 0, 8.7), (-6.5, 0, 10.95), 0.018, 3, "rubber", "line"), t((0.4, 0, 8.7), (1.6, 0, 6.6), 0.018, 3, "rubber", "line"))
    add(t((-6.6, 0, 10.9), (-6.6, 0, 5.2), 0.016, 3, "rubber", "rope"))
    add(shell([(0, 0.24), (0.2, 0.2), (0.22, -0.05), (0.1, -0.2), (0, -0.22)], 8, "rust", at=(-6.6, 0, 5.1), name="block"))
    add(tube([(-6.6, 0, 4.9), (-6.6, 0, 4.72), (-6.74, 0, 4.6), (-6.62, 0, 4.48), (-6.48, 0, 4.58)], 0.04, 5, "rust", name="hook"))
    p.add([q.at(2.235, 0, 0) for q in parts])
    p.colours({"paint": "teal"})
