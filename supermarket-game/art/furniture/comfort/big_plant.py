"""A rubber fig in a glazed pot: the kind that outlives three owners. Tall and narrow, so that one can pass it."""
import random

from furniture.common import *
from kit import *

POT = 1                                        # colour slot


@piece("big_plant", group="furniture", spec="furniture/comfort:big_plant", size=(0.50, 1.70, 0.50), tris=(4100, 1160), loops=0.1)
def big_plant(p):
    """One leaf has gone yellow, one is new and still rolled up in red; a label with the wrong name sticks in the soil, and the stem is tied to a stick."""
    f = p.near
    # pot and saucer
    pot = [(0.098, 0.026), (0.112, 0.030), (0.128, 0.120), (0.141, 0.215), (0.145, 0.238), (0.156, 0.242), (0.160, 0.252), (0.160, 0.276), (0.154, 0.286), (0.146, 0.286), (0.141, 0.278), (0.139, 0.250)] if f else \
        [(0.098, 0.026), (0.128, 0.120), (0.145, 0.240), (0.160, 0.250), (0.158, 0.286), (0.142, 0.286), (0.139, 0.250)]
    p.add(shell(pot, 28, "ceramic", POT, far_segs=12, ranks=[0, 1, 1, 0, 0, 0, 1, 0, 0, 0, 0] if f else None, name="pot"))
    p.add(shell([(0, 0), (0.128, 0), (0.150, 0.006), (0.170, 0.030), (0.166, 0.034), (0.145, 0.018), (0, 0.016)] if f else [(0, 0), (0.135, 0), (0.170, 0.032), (0.140, 0.018), (0, 0.018)], 28, "ceramic", POT, far_segs=12,
                ranks=[1, 0, 0, 0, 0, 1] if f else None, name="saucer"))
    if f:
        for z, w in ((0.166, 0.0052), (0.178, 0.0022)):      # two lines round the pot, drawn on the wheel
            r = 0.128 + (0.141 - 0.128) * (z - 0.120) / 0.095 + 0.0005
            p.add(shell([(r, z), (r + w * 0.137, z + w)], 28, "enamel_milk", name="line"))
    rng = random.Random(7)
    p.add(shell([(0.1405, 0.250), (0.112, 0.257), (0.060, 0.252), (0, 0.259)] if f else [(0.1405, 0.252), (0, 0.258)], 16, "soil", far_segs=8, ranks=[0, 0, 0] if f else None, name="soil"))

    # a stem that grew towards the window, and its younger brother
    def curve(points, n):
        return spline(points, [0.0] * len(points), n if f else 2 * n)[0]
    main = [(0.010, 0.006, 0.245), (0.016, 0.004, 0.500), (-0.006, -0.008, 0.800), (-0.024, -0.020, 1.100), (-0.012, -0.026, 1.400), (0.012, -0.030, 1.590)]
    side = [(-0.034, 0.030, 0.245), (-0.062, 0.050, 0.420), (-0.074, 0.062, 0.640), (-0.066, 0.066, 0.860)]
    fine, b = curve(main, 3), curve(side, 2)
    a = fine if f else fine[::3]
    p.add(tube(a, [0.0135 - 0.0095 * k / (len(a) - 1) for k in range(len(a))], 7 if f else 4, "wood_walnut", name="stem").without("cap"),
          tube(b, [0.0095 - 0.0060 * k / (len(b) - 1) for k in range(len(b))], 6 if f else 3, "wood_walnut", far_sides=3, name="stem").without("cap"))
    for q in p.parts[-2:]:
        q.sheet = True
    leaves = []
    # leaves climb round the stems: big below, small and steep above
    n1, n2 = 23, 11
    for i in range(n1 + n2):
        first = i < n1
        k, n, line = (i, n1, fine) if first else (i - n1, n2, b)
        t = (0.20 + 0.76 * (k / (n - 1)) ** 0.92) if first else 0.34 + 0.62 * k / (n - 1)
        x, y, z = _on(line, t)
        turn = 137.5 * i + (20 if first else 95) + rng.uniform(-9, 9)
        size_ = ((0.262 - 0.075 * abs(t - 0.42) - 0.06 * t) if first else 0.215 - 0.03 * t) * rng.uniform(0.93, 1.05)
        up = 8 + 46 * t ** 2 + rng.uniform(-7, 7)
        yellow = i == 3
        # nothing may reach beyond the footprint: a leaf that would, stands steeper
        reach = 0.243
        while max(abs(x + math.cos(math.radians(turn)) * (0.035 + size_) * math.cos(math.radians(up - 12))), abs(y + math.sin(math.radians(turn)) * (0.035 + size_) * math.cos(math.radians(up - 12)))) > reach and up < 80:
            up += 2
        leaves += _leaf((x, y, z), turn, up, size_, "enamel_mustard" if yellow else "leaf_dark", 0.35 if yellow else 0.10 + 0.12 * rng.random())
    # the longest ones reach just as far as the footprint, to every side
    far_ = [[max(way * v[k] for q in leaves for v in q.v) for way in (-1, 1)] for k in (0, 1)]

    def reach_out(x, y, z):
        return tuple(c + math.copysign((0.2485 - e[c > 0]) * (abs(c) / e[c > 0]) ** 2, c) for c, e in zip((x, y), far_)) + (z,)
    p.add([q.warp(reach_out) for q in leaves])
    x, y, z = main[-1]
    if f:                                      # the new one, still rolled
        p.add(tube([(x, y, z - 0.01), (x + 0.004, y - 0.003, z + 0.050), (x + 0.012, y - 0.006, z + 0.1085)], [0.0045, 0.0062, 0.0010], 6, "enamel_coral", name="sheath"))
        p.add(tube([(0.052, 0.040, 0.235), (0.030, 0.026, 0.985)], 0.0048, 6, "wood_pine", name="stick"))
        for z in (0.560, 0.840):               # tied with what was at hand
            c = _on(main, (z - 0.245) / 1.345)
            s = (0.052 - 0.022 * (z - 0.235) / 0.75, 0.040 - 0.014 * (z - 0.235) / 0.75)
            ring_ = [((c[0] + s[0]) / 2 + 0.030 * math.cos(math.radians(e)), (c[1] + s[1]) / 2 + 0.024 * math.sin(math.radians(e)), z + 0.004 * math.sin(math.radians(2 * e))) for e in range(0, 360, 45)]
            p.add(tube(ring_, 0.0020, 4, "enamel_tomato", closed=True, name="wool"))
        p.add(block((-0.0085, 0.0085), (-0.0010, 0.0010), (0.240, 0.345), "wood_pine", name="label").turn("y", 8).at(0.030, -0.095, 0))
        p.add(block((-0.031, 0.031), (-0.0032, -0.0010), (0.330, 0.368), "enamel_paper", name="label").turn("y", 8).at(0.030, -0.095, 0))
        p.add(letters("TOMATO", 0, 0.349, -0.0032, 0.0135, "enamel_ink", face="hand", fine=0.06).turn("y", 8).at(0.030, -0.095, 0))
    else:
        p.add(tube([(x, y, z - 0.01), (x + 0.012, y - 0.006, z + 0.1085)], [0.0055, 0.0020], 3, "enamel_coral", name="sheath"))
    p.colours({"pot": "mustard"})
    p.closeup(at=(0.02, -0.10, 0.36), distance=1.0, yaw=18, pitch=22)
    p.view("leaves", at=(0, 0, 1.25), distance=1.35, yaw=-30, pitch=14)


def _on(points, t):
    """The point at share t of a line of points, evenly by height."""
    z = points[0][2] + (points[-1][2] - points[0][2]) * t
    for a, b in zip(points, points[1:]):
        if z <= b[2] + 1e-9:
            k = (z - a[2]) / (b[2] - a[2])
            return tuple(p + (q - p) * k for p, q in zip(a, b))
    return points[-1]


def _leaf(at, turn, up, long, mat, droop):
    """A thick oval leaf with a fold along its middle and a point, on a short stalk. up: how steep it leaves the stem; droop: how far it bends over."""
    f = near()
    stalk = 0.035
    rows = 6 if f else 3
    shape = [0.05, 0.66, 0.95, 1.0, 0.88, 0.56, 0.04] if f else [0.05, 0.98, 0.92, 0.04]
    half = long * 0.33
    a = math.radians(up)
    x, z = stalk * math.cos(a), stalk * math.sin(a)
    grid_ = []
    for k in range(rows + 1):
        w = half * shape[k]
        fold = w * 0.26
        c, s = math.cos(a), math.sin(a)
        ripple = 0.007 * long / 0.2 * math.sin(k * 1.9 + turn) if f else 0
        # across: left edge, middle, right edge; the edges stand higher than the middle rib
        grid_.append([(x - s * (fold + ripple), -w, z + c * (fold + ripple)), (x, 0, z), (x - s * (fold - ripple), w, z + c * (fold - ripple))])
        a -= droop * (2.6 if f else 2.86) / rows * (0.5 + k / rows)
        x, z = x + long / rows * math.cos(a), z + long / rows * math.sin(a)
    q = [surface(grid_, mat, name="leaf"), surface([g[::-1] for g in grid_], mat, name="leaf")]
    if f:
        rib = [(g[1][0], 0, g[1][2] + 0.0008) for g in grid_[:-1]]
        q.append(brush([(0.004, 0, 0.002)] + rib, [0.0040] + [0.0034 - 0.0005 * k for k in range(len(rib))], (-math.sin(math.radians(up)), 0, math.cos(math.radians(up))), "enamel_butter" if mat != "enamel_mustard" else "card", between=1, name="rib"))
        q.append(wire([(0, 0, 0), grid_[0][1]], 0.0024, 4, "leaf_dark", name="stalk"))
    return [e.turn("z", turn).at(*at) for e in q]
