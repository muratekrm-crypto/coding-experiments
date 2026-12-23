"""The corner behind the counter: what somebody had to reach without letting the till out of sight."""
from building.keepsakes.print import *
from furniture.common import *
from kit import *


@piece("keep_phone", group="building", size=(0.255, 0.407, 0.110), tris=(2000, 360), stands="hung", loops=0.03)
def keep_phone(p):
    """Heavy, black, screwed to the wall the year the line came up the hill. The lower edge is where the cord hangs lowest.

    Parts that move: `dial` turns with a finger, `earpiece` is lifted off, or trembles when it rings."""
    f, back = p.near, p.d.wall
    z0 = 0.118                                          # lower edge of the case
    ink = "plastic_ink"
    # an oak board, then the case, which leans back at the top
    p.add(block((-0.098, 0.098), (back - 0.014, back), (z0 - 0.016, z0 + 0.262), "wood_walnut", bevel=0.004 if f else 0, hide="back", name="board"))
    y = back - 0.014
    front = y - 0.076
    side = [(y, z0), (front + 0.006, z0), (front, z0 + 0.010), (front, z0 + 0.128), (front + 0.030, z0 + 0.226), (y, z0 + 0.232)]
    p.add(prism(side[::-1], (-0.082, 0.082), "x", ink, bevel=0.007 if f else 0, segs=2, name="case"))
    # the plate of the dial with its numbers, and a stop for the finger
    m = (0.0, front, z0 + 0.072)
    r = 0.0585
    p.add(shell([(r, 0.0), (r, 0.005), (r - 0.004, 0.0075), (0.0, 0.0075)] if f else [(r, 0.0), (r, 0.0075), (0.0, 0.0075)], 20, "enamel_milk", far_segs=10, name="plate").turn("x", 90).at(*m))
    face = front - 0.0075
    if f:
        for k in range(10):
            a = math.radians(62 + 29.5 * k)
            p.add(letters(str((k + 1) % 10), 0.0515 * math.cos(a), m[2] + 0.0515 * math.sin(a), face - 0.0005, 0.0092, "enamel_ink", face="grotesk", fine=0.13))
        a = math.radians(-6)
        p.add(tube([(0.057 * math.cos(a), face + 0.002, m[2] + 0.057 * math.sin(a)), (0.054 * math.cos(a), face - 0.009, m[2] + 0.054 * math.sin(a)), (0.032 * math.cos(a), face - 0.011, m[2] + 0.032 * math.sin(a))], 0.0019, 5, "steel", name="stop"))
    dial = p.moving("dial", (0, face, m[2]), (0, -1, 0), (0, 320))
    wheel = 0.0445
    dial.add(shell([(wheel, 0.0005), (wheel, 0.0035), (wheel - 0.002, 0.0045), (0.0, 0.0045)] if f else [(wheel, 0.0), (wheel, 0.0045), (0.0, 0.0045)], 20, "steel", far_segs=10, name="wheel").turn("x", 90).at(0, face, m[2]))
    n = 7 if f else 4
    dial.add([decal([(0.0335 * math.cos(a) + 0.0068 * math.cos(2 * math.pi * i / n), face - 0.0050, m[2] + 0.0335 * math.sin(a) + 0.0068 * math.sin(2 * math.pi * i / n)) for i in range(n)], "front", "enamel_milk", dim=0.86, name="hole") for a in [math.radians(62 + 29.5 * k) for k in (range(10) if f else range(0, 10, 2))]])
    dial.add(decal([(0.0205 * math.cos(2 * math.pi * i / 14), face - 0.0050, m[2] + 0.0205 * math.sin(2 * math.pi * i / 14)) for i in range(14 if f else 0)], "front", "label_matt", name="card") if f else None)
    if f:
        dial.add(letters("Quill 3", 0, m[2], face - 0.0054, 0.0086, "enamel_ink", face="caprasimo", fine=0.10, width=0.034))
    # two horns carry the earpiece
    top = z0 + 0.232
    hz = top + 0.030
    hy = y - 0.040
    for s in (-1, 1):
        q = [(hy - 0.024, top - 0.006), (hy + 0.024, top - 0.006), (hy + 0.022, top + 0.026), (hy + 0.014, top + 0.030), (hy + 0.010, top + 0.014), (hy - 0.010, top + 0.014), (hy - 0.014, top + 0.030), (hy - 0.022, top + 0.026)]
        p.add(prism(q, (s * 0.040 - 0.009, s * 0.040 + 0.009), "x", "steel", bevel=0.002 if f else 0, name="horn"))
    ear = p.moving("earpiece", (0, hy, hz), (0, 0, 1), (-20, 20), shades=False)
    grip = [(-0.098, hy, hz + 0.008), (-0.070, hy, hz + 0.019), (0.0, hy, hz + 0.022), (0.070, hy, hz + 0.019), (0.098, hy, hz + 0.008)]
    line, wide = spline(grip, [0.0145, 0.0118, 0.0108, 0.0118, 0.0145], 2)
    ear.add(tube(line, wide, 9 if f else 5, ink, name="grip"))
    for s in (-1, 1):
        cup = [(0.0, 0.026), (0.016, 0.022), (0.024, 0.008), (0.0265, -0.006), (0.0265, -0.014), (0.0, -0.017)] if f else [(0.0, 0.026), (0.021, 0.014), (0.0265, -0.014), (0.0, -0.017)]
        ear.add(lathe(cup[::-1], 14, ink, far_segs=7, name="cup").turn("y", s * 14).at(s * 0.103, hy, hz + 0.002))
        if f:
            ear.add(shell([(0.0270, -0.010), (0.0278, -0.0085), (0.0270, -0.007)], 14, "brass", name="band").turn("y", s * 14).at(s * 0.103, hy, hz + 0.002))
    # the cord: out of the case below, down, and up to the mouth, twisted from forty years of walking to and fro with it
    a, b = (-0.045, y - 0.030, z0 + 0.004), (-0.113, hy, hz - 0.012)
    path = [a, (-0.043, y - 0.030, z0 - 0.050), (-0.062, y - 0.030, z0 - 0.098), (-0.100, y - 0.030, z0 - 0.094), (-0.116, y - 0.032, z0 - 0.020), (-0.113, y - 0.036, z0 + 0.110), b]
    if f:
        line, _ = spline(path, [1] * len(path), 11)
        out = []
        for k, q in enumerate(line):
            c, d = line[max(0, k - 1)], line[min(len(line) - 1, k + 1)]
            t = unit(tuple(v - u for u, v in zip(c, d)))
            u = unit((t[2], 0, -t[0]))
            w = tuple(u[(i + 1) % 3] * t[(i + 2) % 3] - u[(i + 2) % 3] * t[(i + 1) % 3] for i in range(3))
            # it has been stretched near the ends
            e = 0.0066 * min(1.0, k / 6, (len(line) - 1 - k) / 9)
            g = 2 * math.pi * k / 4.2
            out.append(tuple(q[i] + e * (u[i] * math.cos(g) + w[i] * math.sin(g)) for i in range(3)))
        p.add(tube(out, 0.0024, 4, "rubber", caps=False, name="cord"))
    else:
        p.add(tube(path, 0.0052, 3, "rubber", caps=False, name="cord"))
    if f:
        p.add(screws([(s * 0.089, back - 0.0145, z0 + z) for s in (-1, 1) for z in (-0.006, 0.252)], "front", 0.0045, "brass"))
    p.colours({})


@piece("keep_pad", group="building", size=(0.262, 0.262, 0.026), tris=(800, 320), stands="hung", loops=0.03)
def keep_pad(p):
    """A pad on its nail, the pencil on a string so that nobody walks off with it. On the next nail the glasses she looks for."""
    f, back = p.near, p.d.wall
    x, w, top = -0.070, 0.112, 0.282
    p.add(block((x - w / 2, x + w / 2), (back - 0.011, back), (top - 0.158, top - 0.006), "paper", bevel=0.0012 if f else 0, hide="back", name="pad"),
          block((x - w / 2 - 0.002, x + w / 2 + 0.002), (back - 0.013, back), (top - 0.024, top), "enamel_tomato", bevel=0.0015 if f else 0, hide="back", name="binding"))
    y = back - 0.0118
    # the last sheet does not lie flat any more
    z1 = top - 0.158
    if f:
        p.add(surface([[(x + u * w / 2, y - lift - 0.004 * max(0, u) * (lift > 0.002), z) for u in (-1, 0, 1)] for z, lift in ((z1 + 0.003, 0.009), (z1 + 0.024, 0.004), (z1 + 0.055, 0.001), (top - 0.024, 0.0002))], "label_paper", name="sheet"))
    else:
        p.add(surface([[(x + u * w / 2, y - lift, z) for u in (-1, 1)] for z, lift in ((z1 + 0.003, 0.010), (top - 0.024, 0.0002))], "label_paper", name="sheet"))
    if f:
        p.add(letters("eggs", x - 0.020, top - 0.050, y - 0.0014, 0.018, "paint_sign", face="hand", fine=0.07),
              letters("for Edda", x + 0.002, top - 0.078, y - 0.0016, 0.018, "paint_sign", face="hand", fine=0.07),
              strip([(x + 0.018, y - 0.0016, top - 0.046), (x + 0.025, y - 0.0016, top - 0.055), (x + 0.042, y - 0.0016, top - 0.034)], 0.0026, (0, -1, 0), "plastic_tomato", name="tick"))
        p.add(screw((x, back - 0.013, top - 0.010), "front", 0.005, "brass"))
    # pencil on its string
    px = x + w / 2 + 0.006
    p.add(wire([(x + 0.030, back - 0.0145, top - 0.010), (px, back - 0.012, top - 0.060), (px + 0.004, back - 0.009, top - 0.142)], 0.0011, 3, "wool", name="string"))
    z = top - 0.140
    p.add(tube([(px + 0.0045, back - 0.0075, z + 0.004), (px + 0.0075, back - 0.0065, z - 0.082)], 0.0046, 6 if f else 4, "enamel_mustard", name="pencil"))
    p.add(shell([(0.0, -0.018), (0.0046, 0.0)], 6, "wood_pine", name="point").turn("y", -2).at(px + 0.0075, back - 0.0065, z - 0.082))
    # glasses on a cord
    g, low = 0.082, 0.052
    p.add(screw((g, back - 0.001, 0.272), "front", 0.0055, "brass") if f else None)
    cord = [(g - 0.030, back - 0.005, low + 0.014), (g - 0.026, back - 0.004, low + 0.080), (g - 0.004, back - 0.006, 0.274), (g + 0.004, back - 0.006, 0.274), (g + 0.020, back - 0.004, low + 0.090), (g + 0.034, back - 0.005, low + 0.017)]
    p.add(wire(cord, 0.0014, 4 if f else 3, "wool", 1, name="cord"))
    for s in (-1, 1):
        c = (g + 0.002 + s * 0.026, back - 0.007, low - 0.010 + s * 0.0015)
        p.add(tube([(c[0] + 0.0205 * math.cos(t), c[1], c[2] + 0.0175 * math.sin(t)) for t in [2 * math.pi * k / 12 for k in range(12)]], 0.0026, 5 if f else 4, "leather", closed=True, name="rim"))
        p.add(decal([(c[0] + 0.0190 * math.cos(t), c[1], c[2] + 0.0160 * math.sin(t)) for t in [2 * math.pi * k / 12 for k in range(12)]], "front", "glass_clear", flags=GLASS, name="lens"))
    p.add(tube([(g - 0.004, back - 0.008, low - 0.008), (g + 0.002, back - 0.0095, low - 0.003), (g + 0.008, back - 0.008, low - 0.007)], 0.0024, 4 if f else 3, "leather", name="bridge"))
    p.colours({"cord": "teal"})


@piece("keep_numbers", group="building", size=(0.190, 0.166, 0.002), tris=(280, 240), stands="hung", loops=0.0)
def keep_numbers(p):
    """Four numbers written straight on the wall, because the pad was full. The ice comes out of a cupboard now."""
    f, y = p.near, p.d.wall - 0.0012
    for text, x, z, h, turn, width in (("Edda 17", -0.020, 0.158, 0.026, 2.0, 0.142), ("Dr Demir 5", 0.006, 0.112, 0.022, -1.5, 0.172), ("ice 12", -0.034, 0.066, 0.026, 1.0, 0.108), ("Tibbet 9", 0.010, 0.018, 0.024, 3.0, 0.150)):
        q = letters(text, 0, 0, y, h, "paint_sign", 1, face="hand", fine=0.05 if f else 0.02, width=width)
        p.add(q.turn("y", -turn).at(x, 0, z))
        if text.startswith("ice"):
            p.add([brush([(-width / 2 - 0.010 + e, y - 0.0003 - 0.0002 * i, d), (0.0, y - 0.0003 - 0.0002 * i, d + 0.004), (width / 2 + 0.008 - e, y - 0.0003 - 0.0002 * i, d - 0.003)], [0.0024, 0.0034, 0.0020], (0, -1, 0), "paint_sign", 1, between=2 if f else 1, name="line").at(x, 0, z) for i, (e, d) in enumerate(((0, 0.002), (0.012, -0.004)))])
    p.colours({"pencil": "soot"})


@piece("keep_certificate", group="building", size=(0.250, 0.320, 0.024), tris=(900, 230), stands="hung", loops=0.03)
def keep_certificate(p):
    """For honest weight. The seal is worth more to her than the frame."""
    f, back = p.near, p.d.wall
    a, b, h = 0.107, 0.018, 0.302
    p.add(frame((-a, a), (b, h), [(0.0, 0.0), (0.018, 0.0), (0.018, 0.016), (0.010, 0.0225, 0.003), (0.0, 0.0165)] if f else [(0, 0), (0.018, 0), (0.018, 0.018), (0, 0.020)], "y", "wood_walnut", name="frame").at(0, back, 0))
    y = back - 0.0140
    pr = Print()
    pr.box((-a - 0.001, a + 0.001), (b - 0.001, h + 0.001), "label_matt")
    pr.box((-0.093, 0.093), (0.032, 0.288), "litho_old", 1).box((-0.0895, 0.0895), (0.0355, 0.2845), "label_matt")
    # a balance that hangs level
    beam, m = 0.236, "litho_old"
    pr.box((-0.044, 0.044), (beam - 0.0018, beam + 0.0018), m, 1)
    pr.many([[(-0.003, beam - 0.052), (0.003, beam - 0.052), (0.0016, beam + 0.012), (-0.0016, beam + 0.012)], [(-0.016, beam - 0.057), (0.016, beam - 0.057), (0.012, beam - 0.052), (-0.012, beam - 0.052)]], m, 1)
    n = 6 if f else 3
    pr.many([[(s * 0.042 + 0.0165 * math.cos(math.pi + math.pi * k / n), beam - 0.027 + 0.011 * math.sin(math.pi + math.pi * k / n)) for k in range(n + 1)] for s in (-1, 1)], m, 1)
    if f:
        pr.many([[(s * 0.042 + 0.0005, beam), (s * 0.042 - 0.0005, beam), (s * 0.042 + e - 0.0005, beam - 0.027), (s * 0.042 + e + 0.0005, beam - 0.027)] for s in (-1, 1) for e in (-0.015, 0.015)], m, 1)
    pr.text("Honest", 0, 0.152, 0.0265, "enamel_ink", 0, fine=0.06, both=True)
    pr.text("Weight", 0, 0.115, 0.0265, "enamel_ink", 0, fine=0.06, both=True)
    pr.text("D. Quill, 1952", -0.022, 0.072, 0.0110, "paint_sign", 0, face="hand", fine=0.08, width=0.098)
    # seal on two ends of ribbon
    pr.many([[(0.050, 0.040), (0.058, 0.044), (0.064, 0.036), (0.066, 0.064), (0.054, 0.064)], [(0.067, 0.036), (0.074, 0.043), (0.081, 0.039), (0.077, 0.064), (0.065, 0.064)]], "enamel_navy")
    t = 18 if f else 9
    pr.shape([(0.0655 + (0.0175 if k % 2 else 0.0150) * math.cos(2 * math.pi * k / t), 0.068 + (0.0175 if k % 2 else 0.0150) * math.sin(2 * math.pi * k / t)) for k in range(t)], "enamel_tomato")
    p.add(pr.flat(y))
    p.colours({"lines": "brass"})


@piece("keep_crate", group="building", size=(0.440, 0.330, 0.300), tris=(1100, 330), stands="wall", loops=0.03)
def keep_crate(p):
    """A crate for apples, turned over so that somebody small could see across the counter. Two places are worn. The cushion came later."""
    f = p.near
    w, d, h = 0.430, 0.300, 0.270
    y0, y1 = 0.150 - d, 0.150
    t = 0.010
    # corner posts inside, the ends, slats round it
    for s in (-1, 1):
        p.add(block((s * (w / 2 - t) - 0.007, s * (w / 2 - t) + 0.007), (y0 + t, y1 - t), (0.0, h - t), "wood_pine", bevel=0.002 if f else 0, hide="top", name="end"))
    for k, (a, b) in enumerate(((0.000, 0.074), (0.092, 0.166), (0.184, h - t))):
        lean = (0.0, 0.5, -0.4)[k]
        for y, way in ((y0, 1), (y1 - t, 0)):
            p.add(block((-w / 2, w / 2), (y, y + t), (a, b), "wood_pine", bevel=0.002 if f else 0, hide="" if way else "back", name="slat").turn("y", lean))
    p.add(decal([(-w / 2 + 0.020, y0 + 0.055, 0.004), (w / 2 - 0.020, y0 + 0.055, 0.004), (w / 2 - 0.020, y0 + 0.055, h - 0.012), (-w / 2 + 0.020, y0 + 0.055, h - 0.012)], "front", "wood_walnut", dim=0.25, name="dark"))
    for k in range(3):
        a = y0 + 0.004 + k * (d - 0.004) / 3
        p.add(block((-w / 2 - 0.004, w / 2 + 0.004), (a, a + (d - 0.004) / 3 - 0.007), (h - t, h), "wood_pine", bevel=0.0025 if f else 0, hide="bottom", name="top"))
    # where two small feet stood
    p.add([blob(x, y0 + 0.051, 0.036, 0.043, h + 0.0006, "wood_oak", 11, s, dim=0.96, name="worn") for x, s in ((-0.064, 1), (0.056, 4))])
    if f:
        # the word stands on its head since then
        p.add(letters("APPLES", 0, 0, y0 - 0.0008, 0.046, "paint_umber", face="grotesk", fine=0.03, width=0.250).turn("y", 180).at(0.004, 0, 0.129))
    # the cushion, sewn from what was left of a curtain, still with the hollow of somebody sitting on it
    cx, cy = 0.006, 0.050
    n, m = (11, 7) if f else (7, 5)

    def pillow(top):
        rows = []
        for i in range(m):
            row = []
            for j in range(n):
                u, v = (math.sin(math.pi / 2 * (-1 + 2 * q / (c - 1))) for q, c in ((j, n), (i, m)))
                puff = max(0.0, (1 - u ** 4) * (1 - v ** 4)) ** 0.42
                dip = 0.36 * math.exp(-((u * 1.7) ** 2 + (v * 1.6) ** 2))
                x, y = cx + 0.178 * u * (1 - 0.055 * v * v), cy + 0.092 * v * (1 - 0.07 * u * u)
                row.append((x, y, h + 0.026 + 0.040 * puff * (1 - dip) if top else h + 0.026 - 0.026 * puff))
            rows.append(row)
        return rows
    p.add(surface(pillow(True), "cloth_flower", name="cushion"), surface([r[::-1] for r in pillow(False)], "cloth_flower", name="cushion"))
    if f:
        for e in (-1, 1):
            p.add(tube([(cx + e * 0.166, cy - 0.080, h + 0.028), (cx + e * 0.182, cy - 0.098, h + 0.012), (cx + e * 0.172, cy - 0.118, h + 0.004)], 0.0030, 4, "wool", name="tie"))
    p.colours({})


@piece("keep_marks", group="building", size=(0.050, 1.220, 0.002), tris=(460, 400), stands="hung", loops=0.0)
def keep_marks(p):
    """On the frame of the door: how tall somebody was, on six Saturdays. And far below, once, how tall the cat was."""
    f, y = p.near, p.d.wall - 0.0012
    for k, (z, age, day, year) in enumerate(((0.915, 7, "6 Spring", 55), (0.978, 8, "13 Spring", 56), (1.033, 9, "6 Summer", 57), (1.097, 10, "6 Spring", 58), (1.150, 11, "13 Autumn", 59), (1.206, 12, "6 Spring", 60))):
        turn = (1.5, -2.0, 0.8, -1.0, 2.4, -0.6)[k]
        q = [strip([(-0.024, y, 0), (0.024 - 0.003 * (k % 3), y, 0)], 0.0019, (0, -1, 0), "paint_sign", 1, name="line").turn("y", turn)]
        q.append(letters(str(age), -0.014 + 0.002 * (k % 2), 0.0115, y, 0.0165, "paint_sign", 1, face="hand", fine=0.05 if f else 0.03))
        q.append(letters(day, 0.001, -0.0095, y, 0.0105, "paint_sign", 1, face="hand", fine=0.08 if f else 0.045, width=0.046))
        q.append(letters(f"’{year}", 0.0125, 0.0105, y, 0.0110, "paint_sign", 1, face="hand", fine=0.08 if f else 0.04))
        p.add([a.at(0, 0, z) for a in q])
    p.add(strip([(-0.022, y, 0.002), (0.020, y, 0.0035)], 0.0019, (0, -1, 0), "paint_sign", 1, name="line"))
    p.add(letters("Herring", 0.0, 0.0140, y, 0.0125, "paint_sign", 1, face="hand", fine=0.08 if f else 0.03, width=0.043))
    p.colours({"pencil": "soot"})


@piece("keep_chart", group="building", size=(1.250, 0.850, 0.026), tris=(2000, 360), stands="hung", loops=0.0)
def keep_chart(p):
    """The bay as her father sailed it, printed in three colours of which the sun has left one and a half. The pencil is his."""
    f, back = p.near, p.d.wall
    a, b, h = 0.580, 0.045, 0.805
    p.add(frame((-a, a), (b, h), [(0.0, 0.0), (0.045, 0.0), (0.045, 0.014, 0.003), (0.030, 0.026, 0.004), (0.012, 0.022, 0.003), (0.0, 0.015)] if f else [(0, 0), (0.045, 0), (0.045, 0.014), (0.024, 0.026), (0, 0.015)], "y", "wood_walnut", name="frame").at(0, back, 0))
    pr = Print()
    paper, land, water, faint = ("label_matt", 1), ("litho_old", 0), ("label_matt", 2), ("label_matt", 3)
    # it lay folded in a drawer for years
    across, up = [-a - 0.001, -a / 2, 0.0, a / 2, a + 0.001], [b - 0.001, (b + h) / 2, h + 0.001]
    pr.layer += 1
    for i in range(4):
        for j in range(2):
            pr._put([(across[i], up[j]), (across[i + 1], up[j]), (across[i + 1], up[j + 1]), (across[i], up[j + 1])], *paper, 0.95 if (i + j) % 2 else 1.0, "sheet")
    # the coast, from the headland with the light round the bay to the south
    points = [(a, 0.640), (0.500, 0.600), (0.430, 0.530), (0.345, 0.505), (0.330, 0.560), (0.285, 0.640), (0.200, 0.690), (0.090, 0.700), (0.040, 0.728), (0.000, 0.700), (-0.110, 0.672), (-0.200, 0.590), (-0.225, 0.480), (-0.300, 0.420), (-0.330, 0.320), (-0.420, 0.240), (-0.440, 0.140), (-0.500, b)]
    coast = [(q[0], q[2]) for q in spline([(x, 0, z) for x, z in points], [1] * len(points), 2)[0]] if f else points

    def off(d):
        """The line of the coast, so far out at sea."""
        out = []
        for k, (x, z) in enumerate(points):
            (x0, z0), (x1, z1) = points[max(0, k - 2)], points[min(len(points) - 1, k + 2)]
            n = math.hypot(x1 - x0, z1 - z0)
            out.append((min(a, max(-a, x - d * (z1 - z0) / n)), max(b, z + d * (x1 - x0) / n)))
        return out
    pr.shape(off(0.055) + [(-a, b), (-a, h), (a, h)], *water, name="shallow")
    pr.shape(coast + [(-a, b), (-a, h), (a, h)], *land, name="land")
    if f:
        line = spline([(x, 0, z) for x, z in off(0.120)], [1] * len(points), 2)[0]
        dash = [((q[0], q[2]), (r[0], r[2])) for q, r in zip(line, line[1:])]
        pr.many([_stroke(q, r, 0.0016) for q, r in dash if math.dist(q, r) > 0.004], *faint, name="depth")
        pr.many([_stroke(q, r, 0.0022) for q, r in zip(coast, coast[1:])], *faint, dim=0.7, name="shore")
        # soundings
        for text, x, z in (("4", -0.128, 0.545), ("7", -0.060, 0.600), ("6", 0.130, 0.625), ("5", 0.250, 0.560), ("11", 0.010, 0.500), ("9", -0.170, 0.400), ("14", 0.205, 0.470), ("23", 0.400, 0.420), ("18", -0.205, 0.285), ("31", 0.330, 0.330), ("27", -0.262, 0.120), ("46", 0.480, 0.300)):
            pr.text(text, x, z, 0.0165, *faint, face="grotesk", fine=0.13)
            pr.layer -= 1
    # a rose
    c, r = (-0.080, 0.205), 0.098
    pr.ring(*c, r, 0.0030, *faint, 24)
    for turn, long, wide in ((45, 0.062, 0.015), (0, 0.092, 0.020)):
        for half, mat in ((1, faint), (-1, paper if f else faint)):
            pr.many([[(c[0] + math.cos(t) * m + math.sin(t) * w, c[1] + math.sin(t) * m - math.cos(t) * w) for m, w in ((0.0, 0.0), (wide, half * wide), (long, 0.0))] for t in [math.radians(turn + 90 * k) for k in range(4)]], *mat, dim=1.0 if half > 0 else 0.86, name="rose")
    pr.text("N", c[0], c[1] + r + 0.018, 0.024, *faint, face="caprasimo", fine=0.09)
    # the town, the light, the way of the ferry
    pr.many([[(x, z), (x + s, z), (x + s, z + 0.016), (x, z + 0.016)] for x, z, s in ((-0.075, 0.702, 0.022), (-0.045, 0.712, 0.016), (-0.022, 0.728, 0.020), (0.010, 0.744, 0.024), (0.066, 0.728, 0.020), (0.094, 0.716, 0.024))], *faint, dim=0.75, name="town")
    pr.text("Ternsea", 0.010, 0.778, 0.026, *faint, face="caprasimo", fine=0.08)
    pr.rays(0.352, 0.522, 0.010, 0.030, 8, "enamel_coral", 0, share=0.34, name="light")
    way = [(0.038, 0.690), (0.060, 0.560), (0.140, 0.430), (0.300, 0.370), (0.440, 0.375), (a, 0.400)]
    if f:
        q = spline([(x, 0, z) for x, z in way], [1] * len(way), 6)[0]
        pr.many([_stroke((s[0], s[2]), (t[0], t[2]), 0.0024) for s, t in list(zip(q, q[1:]))[::2]], *faint, dim=0.8, name="ferry")
    pr.text("TERNSEA BAY", 0.300, 0.190, 0.046, *faint, face="caprasimo", fine=0.05, width=0.400, both=True)
    pr.text("Depths in fathoms", 0.300, 0.140, 0.0175, *faint, face="grotesk", fine=0.11)
    pr.many([[(x0, 0.112), (x1, 0.112), (x1, 0.118), (x0, 0.118)] for x0, x1 in ((0.180, 0.240), (0.300, 0.360))], *faint, name="scale")
    # her father's pencil
    if f:
        marks = ((-0.030, 0.405, "herring"), (0.205, 0.292, "mackerel"), (-0.285, 0.205, None), (0.090, 0.335, "nothing, twice"))
        s = 0.013
        pr.many([_stroke((x - s, z - s * w), (x + s, z + s * w), 0.0030) for x, z, _ in marks for w in (1, -1)], "paint_sign", name="pencil")
        pr.ring(-0.030, 0.405, 0.029, 0.0026, "paint_sign", 0, 16, 0.86)
        for x, z, text in marks:
            if text:
                pr.text(text, x + 0.012, z - 0.044, 0.0240, "paint_sign", face="hand", fine=0.045)
        pr.many([_stroke((0.034, 0.688), (-0.012, 0.560), 0.0020), _stroke((-0.012, 0.560), (-0.028, 0.436), 0.0020)], "paint_sign", name="pencil")
        pr.text("E.Q. 1938", -0.460, 0.700, 0.0360, "paint_sign", face="hand", fine=0.06)
    p.add(pr.flat(back - 0.0045))
    if f:
        # the wire and the nail it hangs on
        p.add(tube([(0.0, back, h + 0.041), (0.0, back - 0.012, h + 0.043)], 0.0030, 6, "brass", name="nail"))
    p.colours({"paper": "paper", "water": "sky", "print": "steel"})


def _stroke(a, b, wide):
    """A line on paper as a polygon."""
    n = math.dist(a, b)
    x, z = (b[1] - a[1]) / n * wide / 2, (a[0] - b[0]) / n * wide / 2
    return [(a[0] + x, a[1] + z), (b[0] + x, b[1] + z), (b[0] - x, b[1] - z), (a[0] - x, a[1] - z)]
