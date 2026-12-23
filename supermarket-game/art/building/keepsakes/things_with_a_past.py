"""The rest of the high shelf: what was never for sale. The boat, the baskets, the jar of buttons, the bunting of the opening
day and the weights of a scale that is long gone. They stand on z = 0, their backs towards the wall."""
from building.keepsakes.print import *
from furniture.common import *
from kit import *


@piece("keep_boat", group="building", size=(0.691, 0.588, 0.202), tris=(1500, 340), stands="free", loops=0.03)
@grown(1.2)
def keep_boat(p):
    """A harbour boat somebody carved in one winter. The mast broke later and was mended with two matches and black thread."""
    f = p.near
    n = 12 if f else 6
    L, low = 0.270, 0.034                              # half the length; the keel stands so far above the board

    def rail(t):
        return low + 0.108 + 0.052 * max(0.0, t) ** 2.0 + 0.016 * max(0.0, -t) ** 2

    def wide(t):
        return 0.078 * (1 - max(0.0, t + 0.05) ** 2.6 / 1.05 ** 2.6) * (0.78 + 0.22 * min(1.0, 1.4 * (t + 1))) + 0.0015

    def at(t, h):
        """A point of the starboard side: h from 0 at the keel to 1 at the rail."""
        b, z0, z1 = wide(t), low + 0.030 * max(0.0, t) ** 3, rail(t)
        rake = -0.013 + 0.028 * h * max(0.0, t) ** 4 - 0.010 * (1 - h) * max(0.0, -t) ** 4 * -1
        return (L * t + rake, -b * (math.sin(math.pi / 2 * h ** 0.62) if h > 0 else 0.0), z0 + (z1 - z0) * h)
    T = [-1 + 2 * (k / n) ** 0.92 for k in range(n + 1)]
    line = 0.42                                         # of the water
    under, over = ((0.0, 0.16, line) if f else (0.0, line)), ((line, 0.86, 1.0) if f else (line, 1.0))
    for hs, mat, slot in ((under, "wood_paint_milk", 1), (over, "wood_paint_milk", 2)):
        side = [[at(t, h) for t in T] for h in hs]
        p.add(surface(side, mat, slot, name="hull"), surface([[(x, -y, z) for x, y, z in row[::-1]] for row in side], mat, slot, name="hull"))
    if f:
        p.add([strip([at(t, line + 0.012 / 0.108) for t in ts], 0.0045, (0, -1, 0.35), "enamel_milk", name="waterline").warp(lambda x, y, z: (x, y - 0.0012, z)) for ts in (T[:-1],)])
    # stern
    q = [at(-1, h) for h in (0.0, 0.16, line, 0.86, 1.0)] if f else [at(-1, h) for h in (0.0, line, 1.0)]
    p.add(decal(q + [(x, -y, z) for x, y, z in q[:0:-1]], "left", "wood_paint_milk", 2, name="stern"))
    # deck, and a rail of oak round it
    d = 0.010
    inner = [(at(t, 1)[0], at(t, 1)[1], rail(t) - d) for t in T]
    p.add(surface([[(x, y, z) for x, y, z in inner], [(x, -y, z) for x, y, z in inner]], "wood_pine", name="deck"))
    edge = [at(t, 1) for t in T]
    p.add([tube([(x, s * y, z) for x, y, z in edge], 0.0052, 5 if f else 3, "wood_oak", caps=f, name="rail") for s in (1, -1)])
    p.add(tube([at(-1, 1), (at(-1, 1)[0], -at(-1, 1)[1], at(-1, 1)[2])], 0.0052, 5 if f else 3, "wood_oak", name="rail"))
    top = rail(0) - d
    # wheelhouse
    a, b = -0.190, -0.080
    p.add(block((a, b), (-0.040, 0.040), (top - 0.004, top + 0.086), "wood_paint_milk", 0, bevel=0.003 if f else 0, hide="bottom top", name="house"),
          block((a - 0.010, b + 0.014), (-0.050, 0.050), (top + 0.084, top + 0.095), "wood_paint_milk", 3, bevel=0.003 if f else 0, name="roof"))
    for u in (-0.166, -0.120):
        p.add(decal([(u - 0.015, -0.0408, top + 0.042), (u + 0.015, -0.0408, top + 0.042), (u + 0.015, -0.0408, top + 0.071), (u - 0.015, -0.0408, top + 0.071)], "front", "enamel_ink", name="window"))
    p.add(decal([(b + 0.0008, y, z) for y, z in ((-0.028, top + 0.042), (0.028, top + 0.042), (0.028, top + 0.071), (-0.028, top + 0.071))], "right", "enamel_ink", name="window"))
    # the mast leans from where it broke
    m, foot_, crack, tip = 0.022, top - 0.006, top + 0.150, 0.490
    p.add(tube([(m, 0, foot_), (m, 0, crack)], [0.0066, 0.0058], 7 if f else 4, "wood_oak", caps=False, name="mast"),
          tube([(m + 0.0005, 0, crack - 0.004), (m - 0.017, 0, tip)], [0.0056, 0.0032], 7 if f else 4, "wood_oak", name="mast"))
    if f:
        p.add([tube([(m + e, -0.0065, crack - 0.026), (m + e - 0.003, -0.0065, crack + 0.028)], 0.0019, 4, "wood_pine", name="match") for e in (-0.0045, 0.0045)])
        p.add([shell([(0.0092, 0.0), (0.0102, 0.004), (0.0092, 0.009)], 8, "rubber", at=(m - 0.001, 0, crack + z), name="thread") for z in (-0.021, 0.013)])
    else:
        p.add(shell([(0.0094, 0.0), (0.0094, 0.034)], 5, "rubber", at=(m - 0.001, 0, crack - 0.021), name="thread"))
    # boom with the sail rolled round it, brown as the sails of the harbour were
    boom = [(m - 0.004, 0, top + 0.120), (-0.090, 0, top + 0.126), (-0.212, 0, top + 0.136)]
    p.add(tube([(m - 0.004, 0, top + 0.120), (-0.040, 0, top + 0.127), (-0.110, 0, top + 0.131), (-0.180, 0, top + 0.136), (-0.226, 0, top + 0.137)] if f else boom, [0.010, 0.0165, 0.0150, 0.0125, 0.0055] if f else [0.012, 0.0165, 0.007], 8 if f else 4, "cloth_cord", name="sail"))
    if f:
        p.add([tube(ring_path((u, 0, top + z), r, 8, "yz"), 0.0014, 4, "wool", closed=True, name="tie") for u, z, r in ((-0.050, 0.1275, 0.0168), (-0.110, 0.131, 0.0155), (-0.168, 0.1352, 0.0136))])
    # stays, one of them slack since then
    peak = (m - 0.016, 0, tip - 0.010)
    bow, stern_ = at(1, 1), at(-1, 1)
    p.add(wire([peak, ((peak[0] + bow[0]) / 2 - 0.006, 0, (peak[2] + bow[2]) / 2 - 0.008), (bow[0] - 0.004, 0, bow[2])], 0.0011 if f else 0.0016, 3, "enamel_ink", name="stay"),
          wire([peak, (stern_[0] + 0.004, 0, stern_[2])], 0.0011 if f else 0.0016, 3, "enamel_ink", name="stay"))
    # a flag no bigger than a stamp
    p.add(surface([[(peak[0] - 0.004, 0.0, peak[2] - 0.022), (peak[0] - 0.026, -0.004, peak[2] - 0.026), (peak[0] - 0.048, 0.003, peak[2] - 0.018)], [(peak[0] - 0.002, 0.0, peak[2] + 0.006), (peak[0] - 0.024, -0.004, peak[2] + 0.002), (peak[0] - 0.048, 0.003, peak[2] + 0.004)]], "cotton", 1, back="same", thick=0.0008, name="flag"))
    # its number, by the hand of a child
    if f:
        p.add(letters("DOT", 0.168, 0.130, 0.0, 0.028, "enamel_milk", face="hand", fine=0.05).warp(lambda x, y, z: (x, at(min(0.99, (x - 0.012) / L), min(1.0, (z - low) / (rail(x / L) - low)))[1] - 0.0016, z)))
    # it stands on two saddles
    for u in (-0.140, 0.120):
        p.add(prism([(-0.060, 0.0), (0.060, 0.0), (0.056, 0.014), (0.050, 0.054), (0.026, 0.038), (-0.026, 0.038), (-0.050, 0.054), (-0.056, 0.014)], (u - 0.007, u + 0.007), "x", "wood_walnut", bevel=0.002 if f else 0, hide=("low",), name="saddle"))
    p.colours({"under": "tomato", "hull": "navy", "roof": "teal"})


@piece("keep_baskets", group="building", size=(0.598, 0.516, 0.296), tris=(1200, 300), stands="free", loops=0.03)
@grown(1.3)
def keep_baskets(p):
    """Willow baskets in which orders went up the hill. Nobody has unstacked them for years: they have settled askew."""
    f = p.near
    segs, far = 16, 9
    for k in range(4):
        z, turn, lean = 0.052 * k, (3, -3, 2, 5)[k], (0, 1.2, -1.0, 2.6)[k]
        q = []
        w = 0.092
        prof = [(0.076, 0.0), (0.084, 0.010), (0.098, 0.080), (0.104, 0.142)]
        if k:                                          # of the lower ones one sees only the edge of the next
            prof = [(0.078, 0.052), (0.086, 0.090), (0.104, 0.142)]
        q.append(shell(prof if f else [prof[0], prof[-1]], segs, "straw", 1 if k % 2 else 0, far_segs=far, name="willow"))
        if f:
            q.append(tube([(0.1045 * math.cos(2 * math.pi * i / segs), 0.1045 * math.sin(2 * math.pi * i / segs), 0.142) for i in range(segs)], 0.0070, 5, "straw", 2, closed=True, name="rim"))
        else:
            q.append(shell([(0.104, 0.136), (0.1115, 0.142), (0.104, 0.149)], segs, "straw", 2, far_segs=far, name="rim"))
        if k == 3:                                     # nobody looks down into it: a floor just under the rim will do
            q.append(shell([(0.0, 0.118), (0.0995, 0.142)] if f else [(0.0, 0.070), (0.104, 0.142)], segs, "straw", 1, far_segs=far, name="inside").flip())
        q = [a.scale(2.02, 1.02, 1.0) for a in q]
        # the bows lie over to one side, the top one stands
        m = 9 if f else 5
        h = 0.092 if k == 3 else 0.030
        bow = [(0.0, 0.112 * math.cos(math.pi * i / m), 0.142 + h * math.sin(math.pi * i / m)) for i in range(m + 1)]
        if k == 3:
            bow = [(0.196 * math.cos(math.pi * i / m), 0.0, 0.142 + h * math.sin(math.pi * i / m)) for i in range(m + 1)]
            q.append(tube(bow, 0.0078, 6 if f else 4, "straw", 2, caps=False, name="bow"))
        p.add([a.turn("y", lean).turn("z", turn).at((0, 0.004, -0.003, 0.002)[k], 0, z) for a in q])
    p.colours({"other": "sand", "rim": "clay"})


@piece("keep_jars", group="building", size=(0.436, 0.288, 0.185), tris=(1340, 440), stands="free", loops=0.03)
@grown(1.1)
def keep_jars(p):
    """Jars for sweets, from Perlman's. One holds all the buttons that customers ever lost, the other the pegs."""
    f = p.near
    r = 0.080
    for k, (x, y) in enumerate(((-0.118, 0.0), (0.120, 0.008))):
        glass_ = [(r - 0.006, 0.0), (r, 0.008), (r, 0.180), (r - 0.022, 0.206), (r - 0.022, 0.224)] if f else [(r, 0.0), (r, 0.180), (r - 0.022, 0.206), (r - 0.022, 0.224)]
        q = [shell(glass_, 16, "glass_clear", far_segs=9, name="glass").paint(flags=GLASS)]
        q.append(lid(r - 0.012, 0.032, "plastic_tomato", 0, 16, 9, 0.010, (0, 0, 0.219)))
        if k == 0:
            fill = 0.142
            q.append(shell([(r - 0.007, 0.004), (r - 0.007, fill - 0.014), (0.0, fill)], 16, "enamel_oat", 0, far_segs=9, name="buttons"))
            pr = Print()
            inks = (("ceramic", 1), ("ceramic", 2), ("ceramic", 3), ("ceramic", 0), ("enamel_ink", 0), ("ceramic", 0))
            groups = {}
            nx, nz = (13, 5) if f else (7, 3)
            for i in range(nz):
                for j in range(nx):
                    u = (j + 0.5 * (i % 2) + 0.24 * math.sin(i * 5.3 + j * 2.9)) / nx - 0.5
                    v = (0.016 if f else 0.026) + (fill - (0.036 if f else 0.052)) * (i + 0.18 * math.sin(j * 4.1 + i)) / (nz - 1)
                    e = (0.0142 if f else 0.021) * (0.82 + 0.28 * math.sin(i * 3.7 + j * 1.9))
                    groups.setdefault((i * 5 + j * 7 + (i * j) % 3) % 6, []).append([(u * 2 * math.pi * (r - 0.007) + e * math.cos(t), v + e * math.sin(t)) for t in [2 * math.pi * (s + 0.5) / 5 for s in range(5)]])
            for g, polys in groups.items():
                pr.many(polys, *inks[g])
                pr.layer -= 1
            q.append(pr.round_(r - 0.007, 16, 9))
        else:
            for i in range(13 if f else 6):
                a, e = i * 2.39996, (0.052 if i % 3 else 0.026)
                b = a + 1.9 + 0.5 * math.sin(i * 3.1)
                z0 = 0.012 + 0.0068 * i * (1 if f else 1.85)
                q.append(block((-0.0052, 0.0052), (-0.0036, 0.0036), (0, 0.084), "wood_pine", name="peg").turn("y", 58 - 3 * (i % 5)).turn("z", math.degrees(b)).at(e * math.cos(a) * 0.5 - 0.036 * math.cos(b), e * math.sin(a) * 0.5 - 0.036 * math.sin(b), z0))
        # a label with a wavy edge, half of it gone from the second
        pr = Print()
        if k == 0:
            pr.box((-0.050, 0.050), (0.150, 0.184), "label_matt")
            pr.text("Perlman", 0, 0.167, 0.020, "enamel_navy", 0, width=0.086, fine=0.07, both=True)
        else:
            pr.shape([(-0.050, 0.150), (-0.004, 0.150), (0.004, 0.158), (-0.002, 0.167), (0.008, 0.175), (0.004, 0.184), (-0.050, 0.184)], "label_matt")
            if f:
                pr.text("Per", -0.027, 0.167, 0.020, "enamel_navy", 0, fine=0.07)
        q.append(pr.round_(r, 16, 9, lift=0.0010))
        p.add([a.turn("z", (12, -16)[k]).at(x, y, 0) for a in q])
    p.colours({"a": "sea", "b": "berry", "c": "mustard"})


@piece("keep_bunting", group="building", size=(0.436, 0.506, 0.291), tris=(800, 190), stands="free", loops=0.03)
@grown(1.2)
def keep_bunting(p):
    """The bunting of the first day, the same as in the photograph, never quite put away."""
    f = p.near
    s = Set(p, (-0.013, -0.016, 0), 0)
    w, d, h, t = 0.330, 0.180, 0.125, 0.004
    wall = [block((-w / 2, w / 2), (-d / 2, -d / 2 + t), (0, h)), block((-w / 2, w / 2), (d / 2 - t, d / 2), (0, h)),
            block((-w / 2, -w / 2 + t), (-d / 2 + t, d / 2 - t), (0, h), hide="front back"), block((w / 2 - t, w / 2), (-d / 2 + t, d / 2 - t), (0, h), hide="front back")]
    for q in wall:
        for face in q.f:
            face.mat = "enamel_navy"
        q.name = "box"
        q.sheet = True
    s.add(wall)
    # the lid leans on the wall behind the box, and says what it is
    lean = [block((-w / 2 - 0.008, w / 2 + 0.008), (-0.010, 0.010), (0, 0.216), "kraft", bevel=0.002 if f else 0, name="lid")]
    if f:
        lean.append(letters("Opening day", 0, 0.180, -0.0106, 0.030, "enamel_ink", face="hand", fine=0.05, width=0.25))
    s.add([q.turn("x", -6).at(0.012, d / 2 + 0.012, 0.0) for q in lean])
    s.add(shell([(0.146, h - 0.040), (0.112, h - 0.006), (0.060, h + 0.016), (0.0, h + 0.024)], 9, "cotton", 1, far_segs=6, name="heap").scale(1.0, 0.52, 1.0))

    def garland(path, flags, size, drop, first):
        line, _ = spline(path, [1] * len(path), 3)
        s.add(wire(line, 0.0022 if f else 0.0030, 4 if f else 3, "wool", name="string"))
        far = [0.0]
        for a, b in zip(line, line[1:]):
            far.append(far[-1] + math.dist(a, b))

        def along(s):
            for i in range(len(line) - 1):
                if far[i + 1] >= s:
                    u = (s - far[i]) / (far[i + 1] - far[i])
                    return tuple(q + (r - q) * u for q, r in zip(line[i], line[i + 1]))
            return line[-1]
        for k, e in enumerate(flags):
            a, b = along(e), along(e + size)
            steep = (b[2] - a[2]) / size                # on a line that goes down a flag lies over to one side
            lo, hi = (a, b) if a[0] <= b[0] else (b, a)
            tip = ((a[0] + b[0]) / 2 - 0.052 * steep * (1 if a[0] <= b[0] else -1), (a[1] + b[1]) / 2 - 0.004, (a[2] + b[2]) / 2 - drop * (1 - 0.45 * abs(steep)))
            o = tuple((q + r + e) / 3 for q, r, e in zip(a, b, tip))
            o = (o[0], o[1] - 0.008, o[2])
            q = Part("flag")
            q.sheet = True
            for pts in ([lo, tip, o], [tip, hi, o], [hi, lo, o]) if f else ([lo, tip, hi],):
                q.face(pts, [(v[0], v[2]) for v in pts], "cotton", slot=(1, 2, 3, 0)[(k + first) % 4], rank=1, sg=0)
            s.add(q)
    # one end has slipped over the edge of the board and hangs in front of it
    e = -0.098
    garland([(0.130, -0.030, h + 0.002), (0.172, -0.050, h + 0.008), (0.184, -0.092, 0.070), (0.190, e, 0.006), (0.140, e, -0.052), (0.020, e, -0.086), (-0.100, e, -0.056), (-0.158, e, 0.006), (-0.166, -0.080, 0.008)], (0.192, 0.293, 0.394, 0.495), 0.092, 0.140, 0)
    p.colours({"a": "tomato", "b": "mustard", "c": "teal"})


@piece("keep_weights", group="building", size=(0.528, 0.156, 0.149), tris=(1000, 340), stands="free", loops=0.03)
@grown(1.2)
def keep_weights(p):
    """The scale was taken by the inspector, the weights stayed. One hole is empty."""
    f = p.near
    s_ = Set(p, (0, 0.008, 0), 0)
    # the block
    s_.add(prism(rect((-0.215, 0.085), (-0.050, 0.050), 0.006, 2), (0, 0.040), "z", "wood_walnut", bevel=(0, 0.004) if f else 0, hide=("end0",), name="wood"))
    x = -0.182
    for k, r in enumerate((0.027, 0.0225, 0.0185, 0.0150, 0.0120, 0.0095)):
        if k == 2:
            s_.add(decal([(x + r * math.cos(2 * math.pi * i / 10), r * math.sin(2 * math.pi * i / 10), 0.0406) for i in range(10)], "top", "enamel_ink", name="hole"))
        else:
            h = r * 2.0
            prof = [(r, 0.0), (r, h), (r * 0.86, h + r * 0.14), (r * 0.31, h + r * 0.30), (r * 0.54, h + r * 0.94), (0.0, h + r * 1.34)] if f else [(r, 0.0), (r, h), (r * 0.44, h + r * 0.24), (0.0, h + r * 1.34)]
            s_.add(shell(prof, 11, "brass", at=(x, 0, 0.0400), far_segs=6, name="brass"))
        x += r + (0.0225, 0.0185, 0.0150, 0.0120, 0.0095, 0)[k] + 0.0075
    # two of iron with rings
    for u, v, s, turn in ((0.140, 0.008, 1.0, 14), (0.192, -0.040, 0.62, -20)):
        w, h = 0.040 * s, 0.092 * s
        q = [prism(rect((-w, w), (-w, w), 0.010 * s, 2), (0, h), "z", "iron_old", bevel=(0, 0.008 * s) if f else 0, hide=("end0",), name="iron")]
        q.append(tube([(0.026 * s * math.cos(t), 0, h + 0.028 * s * math.sin(t) - 0.002) for t in [math.pi * i / (6 if f else 3) for i in range((6 if f else 3) + 1)]], 0.0060 * s, 6 if f else 4, "iron_old", caps=False, name="ring"))
        if f:
            q.append(letters("2 kg" if s == 1 else "1", 0, h * 0.46, -w - 0.0006, 0.023 * s if s == 1 else 0.024, "paint_gold", face="grotesk", fine=0.06))
        s_.add([a.turn("z", turn).at(u, v, 0) for a in q])
    p.colours({})
