"""The corner of the back room where tea is made: a stone sink with a drainer, a gas ring with the kettle, a shelf and a mirror.

It fills a niche in the wall, so its front is flush with the room: 0.96 m wide, 0.31 m deep. The tiles behind it belong to the building."""
from furniture.common import *
from kit import *

KETTLE, CURTAIN = 1, 2                         # colour slots


@piece("scullery", group="building", size=(0.96, 1.702, 0.31), tris=(5200, 1000), stands="wall", loops=0.25)
def scullery(p):
    f = p.near
    w, front, back = 0.48, -0.155, 0.155
    # the sink: thick white stoneware, round at the rim, one corner knocked off by a milk churn
    x0, x1, z0, z1, t = -w + 0.004, 0.100, 0.690, 0.900, 0.032
    ware = "ceramic"
    b = 0.010 if f else 0.006
    p.add(block((x0, x1), (front + 0.004, front + 0.004 + t), (z0, z1), ware, 0, b, segs=2 if f else 1, hide="", name="apron"),
          block((x0, x0 + t), (front + 0.004 + t, back), (z0, z1), ware, 0, b if f else 0, ["top"], hide="front back", name="side"),
          block((x1 - t, x1), (front + 0.004 + t, back), (z0, z1), ware, 0, b if f else 0, ["top"], hide="front back", name="side"),
          block((x0 + t, x1 - t), (back - t, back), (z0, z1), ware, 0, b if f else 0, ["top"], hide="left right back", name="rear"),
          block((x0 + t, x1 - t), (front + 0.004 + t, back - t), (z0, z0 + 0.035), ware, 0, hide="left right front back", name="ground"))
    if f:
        cx, cy = (x0 + x1) / 2, 0.012
        p.add(shell([(0.0, z0 + 0.0365), (0.020, z0 + 0.0365), (0.030, z0 + 0.0385), (0.032, z0 + 0.0352)][::-1], 12, "brass", at=(cx, cy, 0), name="drain"),
              flake((x0 + 0.030, front + 0.0034, z1 - 0.010), 0.013, "front", "card", 3))
    # it stands on two painted posts; a curtain hides the bucket, and everybody knows it
    for x in (x0 + 0.030, x1 - 0.030):
        p.add(block((x - 0.022, x + 0.022), (front + 0.024, front + 0.068), (0.0, z0), "wood_paint_milk", 0, 0.004 if f else 0, hide="top bottom", name="post"))
    n, m = (25, 5) if f else (9, 2)
    top, low = z0 - 0.030, 0.045
    grid = []
    for r in range(m):
        s = r / (m - 1)
        line = []
        for k in range(n):
            u = k / (n - 1)
            deep = 0.012 * (1.15 - 0.45 * s) * math.sin(u * math.pi * 11 + 0.4 * math.sin(u * 9)) if f else 0
            line.append((x0 + 0.012 + u * (w * 2 - 0.028), front + 0.020 + deep, low + (top - low) * s + (0.010 * math.sin(u * 14) * (1 - s) if f else 0)))
        grid.append(line)
    p.add(surface(grid, "cloth_check", CURTAIN, back="same", thick=0.002, name="curtain"))
    p.add(wire([(-w + 0.002, front + 0.020, top + 0.004), (w - 0.002, front + 0.020, top + 0.004)], 0.0024, 4, "steel", name="rail"))
    # the drainer: oak, with grooves, scrubbed pale
    d0, d1 = x1 + 0.002, w - 0.002
    p.add(block((d0, d1), (front + 0.006, back), (z1 - 0.040, z1 - 0.006), "wood_pine", 0, 0.005 if f else 0, ["front"], hide="back", grain="x", name="drainer"))
    if f:
        for k in range(5):
            y = front + 0.045 + 0.018 * k
            p.add(decal([(d0 + 0.010, y, z1 - 0.0055), (d0 + 0.110, y, z1 - 0.0055), (d0 + 0.110, y + 0.005, z1 - 0.0055), (d0 + 0.010, y + 0.005, z1 - 0.0055)], "top", "wood_pine", dim=0.45, name="groove"))
    # tap: brass, from the wall
    cx = (x0 + x1) / 2 + 0.02
    pipe = [(cx, back, 1.640), (cx, back - 0.012, 1.632), (cx, back - 0.012, 1.120), (cx, back - 0.026, 1.085), (cx, back - 0.120, 1.082), (cx, back - 0.150, 1.066), (cx, back - 0.154, 1.030)]
    p.add(tube(bend(pipe, 0.012, 2) if f else pipe, 0.0088, 8 if f else 4, "brass", name="pipe"))
    if f:
        p.add(shell([(0.0135, 1.022), (0.0135, 1.040), (0.0095, 1.046)], 10, "brass", at=(cx, back - 0.154, 0), name="mouth"),
              shell([(0.011, 1.080), (0.011, 1.100), (0.006, 1.108), (0.006, 1.122), (0.0, 1.124)], 10, "brass", at=(cx, back - 0.096, 0), name="spindle"),
              tube([(cx - 0.026, back - 0.096, 1.119), (cx + 0.026, back - 0.096, 1.119)], 0.0048, 7, "ceramic", name="cross"))
        for z in (1.30, 1.55):
            p.add(tube(ring_path((cx, back - 0.012, z), 0.0115, 10, "xy"), 0.0030, 5, "brass", closed=True, name="clip"))
        # soap in its dish, worn to a sliver
        p.add(shell([(0.0, z1 + 0.002), (0.034, z1 + 0.003), (0.044, z1 + 0.014), (0.041, z1 + 0.014), (0.030, z1 + 0.006), (0.0, z1 + 0.005)], 14, "enamel_mint", at=(x1 - 0.060 + 0.012, back - 0.050, 0), name="dish").scale(1),
              ball(0.020, (0, 0, 0), 10, 5, "enamel_butter", name="soap").scale(1.1, 0.75, 0.38).at(x1 - 0.048, back - 0.050, z1 + 0.012))
    _kettle(p, 0.300, 0.030, z1 - 0.006)
    # mirror with a bevelled rim
    mx, mz, mr = -0.330, 1.235, 0.098
    disc_ = shell([(mr + 0.010, 0.0), (mr + 0.010, 0.010), (mr + 0.004, 0.014), (mr, 0.0115)] if f else [(mr + 0.010, 0.0), (mr, 0.012)], 24, "brass", far_segs=12, name="rim")
    glass = shell([(mr, 0.0115), (mr - 0.010, 0.0122), (0.0, 0.0122)] if f else [(mr, 0.0115), (0.0, 0.0118)], 24, "mirror", far_segs=12, name="glass")
    p.add([q.turn("x", 90).at(mx, back, mz) for q in (disc_, glass)])
    # the shelf
    s = 1.470
    p.add(block((-w + 0.002, w - 0.002), (back - 0.190, back), (s, s + 0.024), "wood_oak", 0, 0.004 if f else 0, ["front"], hide="back", grain="x", name="shelf"))
    if f:
        p.add([bracket((x, back - 0.001, s), 0.150, 0.120, 0.020, 0.0035, "iron_old") for x in (-0.300, 0.300)])
        edge = [(-w + 0.004 + 0.04 * k, back - 0.1912, s + 0.004 - (0.030 if k % 2 else 0.0)) for k in range(24)]
        # paper lace along its edge, cut by somebody with patience
        for a, b_, c in zip(edge[::2], edge[1::2], edge[2::2]):
            p.add(decal([a, b_, c], "front", "label_paper", name="lace"))
    # tea caddy, cups, a jam jar with a sprig
    p.add(block((-0.400, -0.290), (back - 0.150, back - 0.045), (s + 0.024, s + 0.165), "enamel_mustard", 0, 0.006 if f else 0, name="caddy"),
          block((-0.404, -0.286), (back - 0.154, back - 0.041), (s + 0.165, s + 0.190), "enamel_mustard", 0, 0.005 if f else 0, name="lid"))
    if f:
        p.add(letters("TEA", -0.345, s + 0.095, back - 0.150, 0.030, "enamel_ink", face="caprasimo", fine=0.03))
    # Three cups: the one of every day with a chip, a very small one with a boat, and one that nobody ever dared to use: its label still hangs on it.
    y, z0 = back - 0.095, s + 0.0242
    for k, (x, mat, size, turn) in enumerate(((-0.235, "enamel_sky", 1, -40), (-0.145, "enamel_milk", 0.66, 62), (-0.050, "enamel_coral", 0.94, 48))):
        cup = [(0.022, 0.0), (0.030, 0.004), (0.037, 0.030), (0.039, 0.068), (0.0365, 0.068), (0.034, 0.030), (0.0, 0.008)] if f else [(0.026, 0.0), (0.038, 0.034), (0.039, 0.068), (0.0, 0.050)]
        p.add(shell([(r * size, z * size) for r, z in cup], 14, mat, at=(x, y, z0), far_segs=7, name="cup"))
        if f:
            a = math.radians(turn)
            handle = [(x + r * size * math.sin(a), y - r * size * math.cos(a), z0 + z * size) for r, z in ((0.036, 0.054), (0.056, 0.052), (0.060, 0.034), (0.050, 0.018), (0.033, 0.018))]
            p.add(tube(spline(handle, [1] * 5, 2)[0], 0.0040 * size, 5, mat, caps=False, name="handle"))
    if f:
        on = lambda x, r, a, z: (x + r * math.sin(a), y - r * math.cos(a), z0 + z)
        p.add(decal([on(-0.235, 0.0396, 0.20, 0.0684), on(-0.235, 0.0393, 0.36, 0.053), on(-0.235, 0.0394, 0.54, 0.057), on(-0.235, 0.0396, 0.68, 0.0684)], "front", "iron_old", name="chip"),
              decal([on(-0.145, 0.0262, -0.52, 0.0225), on(-0.145, 0.0255, -0.30, 0.0150), on(-0.145, 0.0255, 0.30, 0.0150), on(-0.145, 0.0262, 0.52, 0.0225)], "front", "enamel_ink", name="hull"),
              decal([on(-0.145, 0.0264, -0.38, 0.0250), on(-0.145, 0.0264, 0.06, 0.0250), on(-0.145, 0.0268, 0.06, 0.0400)], "front", "enamel_coral", name="sail"))
        # over the edge of the shelf, on a thread
        a = math.radians(48)
        hook = (-0.050 + 0.054 * math.sin(a), y - 0.054 * math.cos(a), z0 + 0.032)
        x, edge = hook[0] + 0.004, back - 0.1925
        p.add(wire([hook, (x, edge, s + 0.0250), (x, edge - 0.001, s - 0.030)], 0.0007, 3, "enamel_ink", name="thread"),
              decal([(x - 0.013, edge - 0.002, s - 0.062), (x + 0.013, edge - 0.002, s - 0.064), (x + 0.013, edge - 0.002, s - 0.036), (x, edge - 0.002, s - 0.028), (x - 0.013, edge - 0.002, s - 0.036)], "front", "card", name="tag"))
    jar = [(0.030, 0.0), (0.034, 0.004), (0.034, 0.082), (0.028, 0.092), (0.029, 0.104)] if f else [(0.032, 0.0), (0.034, 0.080), (0.029, 0.104)]
    p.add(shell(jar, 14, "glass_clear", at=(0.075, back - 0.090, s + 0.0242), far_segs=7, name="jar").paint(flags=GLASS))
    if f:
        for k, (dx, dy, h) in enumerate(((-0.030, 0.010, 0.190), (0.020, -0.020, 0.215), (0.045, 0.012, 0.165))):
            p.add(wire([(0.075 - dx * 0.2, back - 0.090, s + 0.030), (0.075 + dx * 0.4, back - 0.090 + dy * 0.5, s + 0.110), (0.075 + dx, back - 0.090 + dy, s + h)], 0.0016, 3, "leaf_dark", name="stem"))
            for i in range(5):
                a, z = i * 2.4 + k, s + 0.105 + (h - 0.100) * (i + 1) / 5
                t_ = (z - s - 0.030) / (h - 0.030)
                x, y = 0.075 + dx * t_, back - 0.090 + dy * t_
                q = [(x, y, z), (x + 0.011 * math.cos(a + 0.6), y + 0.011 * math.sin(a + 0.6), z + 0.008), (x + 0.026 * math.cos(a), y + 0.026 * math.sin(a), z + 0.012), (x + 0.011 * math.cos(a - 0.6), y + 0.011 * math.sin(a - 0.6), z + 0.008)]
                p.add(decal(q[::-1], "top", "leaf_dark", name="leaf"), decal(q, "bottom", "leaf_dark", name="leaf"))
    # a towel on its nail
    n, m = (9, 6) if f else (3, 2)
    grid = [[(0.395 + (u - 0.5) * (0.105 - 0.075 * (r / (m - 1)) ** 2), back - 0.026 - (0.0045 * math.sin(u * 9 + 0.5) if f else 0), 1.000 + 0.380 * r / (m - 1)) for u in [k / (n - 1) for k in range(n)]] for r in range(m)]
    p.add(surface(grid, "cloth_stripe", 0, back="same", thick=0.003, name="towel"))
    if f:
        p.add(tube([(0.395, back, 1.374), (0.395, back - 0.038, 1.382)], 0.0026, 6, "iron_old", name="nail"))
    p.colours({"kettle": "tomato", "curtain": "paper"})
    p.closeup(at=(0.05, 0, 1.12), distance=1.25, yaw=-22, pitch=12)
    p.view("shelf", at=(-0.18, back - 0.09, 1.58), distance=0.75, yaw=-20, pitch=10)
    p.view("sink", at=(-0.18, 0, 0.93), distance=0.9, yaw=16, pitch=38)


def _kettle(p, x, y, z):
    """Enamel over iron. The ring under it hisses a little even when it is off."""
    f = p.near
    p.add(shell([(0.075, z), (0.075, z + 0.010), (0.060, z + 0.022), (0.052, z + 0.022), (0.052, z + 0.010), (0.0, z + 0.010)] if f else [(0.075, z), (0.060, z + 0.022), (0.0, z + 0.016)], 16, "iron_old", at=(x, y, 0), far_segs=8, name="ring"))
    z += 0.026
    if f:
        p.add([block((-0.066, 0.066), (-0.004, 0.004), (z - 0.008, z), "iron_old", 0, name="grate").turn("z", a).at(x, y, 0) for a in (20, 80, 140)])
        p.add(tube(spline([(x + 0.070, y - 0.020, z - 0.016), (x + 0.115, y - 0.028, z - 0.016), (x + 0.140, y + 0.040, z - 0.017), (x + 0.150, y + 0.110, z + 0.030)], [1] * 4, 2)[0], 0.0055, 6, "rubber", name="hose"))
    body = [(0.0, 0.0), (0.074, 0.0), (0.084, 0.006), (0.090, 0.026), (0.086, 0.062), (0.070, 0.094), (0.048, 0.110), (0.046, 0.116), (0.040, 0.120), (0.020, 0.126), (0.0, 0.128)] if f else [(0.076, 0.0), (0.090, 0.026), (0.070, 0.094), (0.0, 0.126)]
    p.add(shell(body, 22, "enamel_milk", KETTLE, at=(x, y, z), far_segs=9, name="kettle"))
    p.add(shell([(0.004, 0.126), (0.007, 0.132), (0.012, 0.140), (0.009, 0.150), (0.0, 0.152)], 10, "wood_oak", at=(x, y, z), far_segs=4, name="knob"))
    a = math.radians(205)
    dx, dy = math.cos(a), math.sin(a)
    spout = [(0.074, 0.044), (0.106, 0.060), (0.124, 0.090), (0.140, 0.112)]
    p.add(tube([(x + dx * r, y + dy * r, z + h) for r, h in spout], [0.020, 0.015, 0.011, 0.0105] if f else 0.013, 9 if f else 4, "enamel_milk", KETTLE, name="spout"))
    arch = [(-0.066, 0.098), (-0.072, 0.150), (-0.045, 0.188), (0.0, 0.200), (0.045, 0.188), (0.072, 0.150), (0.066, 0.098)]
    line = [(x - dx * u, y - dy * u, z + h) for u, h in arch]
    p.add(tube(spline(line, [1] * 7, 1)[0] if f else line[::2], 0.0040, 6 if f else 3, "iron_old", caps=False, name="handle"),
          tube(line[2:5], 0.0088, 8 if f else 4, "wood_oak", name="grip"))
    if f:
        p.add(flake((x - 0.030, y - 0.0835, z + 0.036), 0.007, "front", "iron_old", 2))
