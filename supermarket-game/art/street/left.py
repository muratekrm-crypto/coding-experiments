"""Things people left in the street: a bench, a bicycle that somebody has taken the wheels of, a dustbin with a cat, a paper bag."""
import math

from furniture.common import shell
from kit import *


@piece("street_bench", group="street", size=(1.60, 0.833, 0.60), tris=(1500, 700))
def street_bench(p):
    """Slats on two feet of cast iron. One slat is newer than the others. Slot 1 is the paint of the wood."""
    f = p.near
    for x in (-0.66, 0.66):
        p.add(tube(bend([(x, -0.24, 0.0), (x, -0.19, 0.4), (x, 0.2, 0.41), (x, 0.28, 0.82)], 0.05), 0.024, 8, "enamel_ink", name="iron").at(0, -0.01, 0.006))
        p.add(tube(bend([(x, 0.26, 0.0), (x, 0.17, 0.3), (x, 0.2, 0.42)], 0.05), 0.022, 8, "enamel_ink", name="iron").at(0, -0.01, 0.006))
        p.add(tube(bend([(x, -0.2, 0.4), (x, -0.26, 0.62), (x, -0.05, 0.63), (x, 0.24, 0.6)], 0.07), 0.018, 8, "enamel_ink", name="arm"))
        p.add(block((x - 0.03, x + 0.03), (-0.3, -0.2), (0, 0.016), "enamel_ink"), block((x - 0.03, x + 0.03), (0.2, 0.3), (0, 0.016), "enamel_ink"))
    for k in range(5):
        y = -0.205 + 0.088 * k
        p.add(board(1.6, 0.074, 0.03, "wood_paint_milk" if k != 3 else "wood_pine", 1 if k != 3 else 0, at=(0, y - 0.01, 0.468), edge="round" if f else "square", name="seat"))
    for k in range(3):
        z = 0.56 + 0.115 * k
        y = 0.2 + (z - 0.43) * 0.19
        p.add(block((-0.8, 0.8), (-0.014, 0.014), (-0.042, 0.042), "wood_paint_milk", 1, 0.006 if f else 0, name="back").turn("x", -11).at(0, y - 0.01, z))
    p.colours({"wood": "bottle"})
    p.closeup(at=(0.5, -0.1, 0.5), distance=1.0)


@piece("bicycle", group="street", size=(1.325, 0.862, 0.49), tris=(2300, 1600))
def bicycle(p):
    """Its owner locked the frame. The wheels were not locked. It stands on its fork and lies against the wall behind it. Slot 1 is the frame."""
    f = p.near
    n = 8 if f else 6
    t = lambda a, r, mat="enamel_teal", slot=1, name="tube", **k: tube(a, r, n, mat, slot, name=name, **k)
    parts = []
    crank, seat, head0, head1, rear, front = (0.02, 0, 0.27), (-0.16, 0, 0.74), (0.47, 0, 0.56), (0.45, 0, 0.72), (-0.42, 0, 0.3), (0.6, 0, 0.012)
    parts += [t([crank, seat], 0.016), t([crank, head0], 0.017), t([seat, head1], 0.0155), t([head0, head1], 0.02, name="head")]
    for y in (-0.05, 0.05):
        parts += [t([(crank[0], y * 0.5, crank[2]), (rear[0], y, rear[2])], 0.009), t([(seat[0], y * 0.3, seat[2] - 0.03), (rear[0], y, rear[2])], 0.008)]
        parts.append(tube(bend([(0.475, y, 0.53), (0.49, y, 0.4), (0.545, y, 0.12), (front[0], y, front[2] + 0.01)], 0.08), 0.0105, n, "enamel_teal", 1, name="fork"))
        if f:
            parts.append(block((rear[0] - 0.03, rear[0] + 0.02), (y - 0.003, y + 0.003), (rear[2] - 0.03, rear[2] + 0.025), "steel", name="end"))
    parts.append(block((0.462, 0.488), (-0.055, 0.055), (0.52, 0.545), "enamel_teal", 1, 0.004 if f else 0, name="crown"))
    # handlebar, turned to the side as they fall
    bar = [tube(bend([(-0.09, -0.23, 0), (0.03, -0.2, 0.02), (0.05, 0, 0.0), (0.03, 0.2, 0.02), (-0.09, 0.23, 0)], 0.06), 0.011, n, "chrome", name="bar")]
    for y in (-1, 1):
        bar.append(tube([(-0.17, y * 0.232, -0.012), (-0.07, y * 0.23, 0.002)], 0.016, n, "rubber", name="grip"))
    if True:
        bar.append(ball(0.022, (0.045, 0.09, 0.03), 8, 5, "chrome", name="bell"))
    parts += [q.turn("z", 24).at(0.45, 0, 0.83) for q in bar]
    parts.append(tube([(0.453, 0, 0.72), (0.45, 0, 0.83)], 0.011, n, "chrome", name="stem"))
    parts.append(tube([(-0.16, 0, 0.74), (-0.19, 0, 0.84)], 0.0125, n, "chrome", name="post"))
    saddle = [(-0.31, -0.075, 0.03), (-0.28, -0.088, 0.03), (-0.17, -0.06, 0.03), (-0.04, -0.018, 0.02), (-0.03, 0, 0.018), (-0.04, 0.018, 0.02), (-0.17, 0.06, 0.03), (-0.28, 0.088, 0.03), (-0.31, 0.075, 0.03)]
    parts.append(prism([(x, y) for x, y, _ in saddle], (0.85, 0.895), "z", "leather", bevel=(0, 0.018) if f else 0, segs=2 if f else 1, name="saddle"))
    # chain wheel, cranks, one pedal: the other has gone after the wheels
    parts.append(shell([(0.09, -0.004), (0.095, 0), (0.09, 0.004), (0.02, 0.006), (0, 0.006)], 18, "steel", axis="y", far_segs=14, at=(crank[0], -0.045, crank[2]), name="wheel"))
    parts += [tube([(0.02, -0.06, 0.27), (0.12, -0.065, 0.14)], 0.009, n, "chrome", name="crank"), tube([(0.02, 0.05, 0.27), (-0.08, 0.055, 0.4)], 0.009, n, "chrome", name="crank")]
    parts.append(block((0.09, 0.15), (-0.15, -0.075), (0.125, 0.15), "rubber", bevel=0.004 if f else 0, name="pedal"))
    parts.append(surface([[(-0.62, -0.03, 0.29), (-0.62, 0.03, 0.29)], [(-0.55, -0.032, 0.52), (-0.55, 0.032, 0.52)], [(-0.38, -0.03, 0.63), (-0.38, 0.03, 0.63)], [(-0.18, -0.028, 0.6), (-0.18, 0.028, 0.6)]], "enamel_teal", 1, back="same", thick=0.003, name="guard"))
    parts.append(tube([(-0.42, -0.052, 0.335), (0.02, -0.052, 0.362)], 0.0045, 4, "rust", name="chain"))
    parts.append(tube(bend([(-0.42, -0.052, 0.265), (-0.2, -0.05, 0.16), (0.02, -0.052, 0.178)], 0.08), 0.0045, 4, "rust", name="chain"))
    parts.append(tube(ring_path((-0.17, 0.0, 0.5), 0.075, 12, "yz"), 0.011, 6, "rubber", closed=True, name="lock"))
    if f:
        parts.append(flake((0.2, -0.017, 0.4), 0.03, mat="rust", seed=8))
    parts.append(block((-0.6, -0.27), (-0.055, 0.055), (0.655, 0.667), "steel_dark", name="carrier"))
    # what it leans on: the back fork end touches the ground because the frame has sunk back
    parts = [q.turn("y", -13.5).turn("x", -9) for q in parts if q]
    low = min(v[2] for q in parts for v in q.v)
    p.add([q.at(0.077, -0.093, -low) for q in parts])
    p.colours({"frame": "teal"})
    p.closeup(at=(0.2, 0, 0.5), distance=1.2)


@piece("dustbin", group="street", size=(0.524, 0.714, 0.492), tris=(1000, 420))
def dustbin(p):
    """Zinc with ribs, dented by the cart. Its lid sits a little askew."""
    f = p.near
    p.add(shell([(0.19, 0), (0.195, 0.02), (0.225, 0.58), (0.236, 0.6), (0.236, 0.615), (0.226, 0.62)], 20, "steel", far_segs=12, ribs=(1,) if f else (), rib=0.5, ranks=[0, 1, 0, 1, 0], name="bin"))
    lid = [shell([(0.243, 0), (0.246, 0.03), (0.2, 0.055), (0.05, 0.075), (0, 0.077)], 20, "steel", far_segs=12, ranks=[1, 0, 1, 1], name="lid")]
    if True:
        lid.append(tube(bend([(-0.055, 0, 0.07), (-0.05, 0, 0.105), (0.05, 0, 0.105), (0.055, 0, 0.07)], 0.02), 0.008, 6, "steel_dark", name="grip"))
    for s in (-1, 1):
        p.add(tube(bend([(s * 0.225, -0.06, 0.47), (s * 0.255, -0.05, 0.43), (s * 0.255, 0.05, 0.43), (s * 0.225, 0.06, 0.47)], 0.02), 0.007, 6, "steel_dark", name="handle"))
    if f:
        p.add(flake((0.05, -0.2, 0.1), 0.05, mat="rust", seed=1))
    p.add([q.turn("y", 4).at(0.008, 0, 0.6) for q in lid])


@piece("cat", group="street", size=(0.217, 0.388, 0.40), tris=(1500, 700), overhang=True)
def cat(p):
    """Sits with its tail along the edge and watches the shop. Slot 1 is the fur, slot 2 its bib and feet."""
    f = p.near
    s = 12 if f else 8
    fur = "felt"
    # body: egg-shaped, leaning back a little
    p.add(shell([(0.0, 0.0), (0.075, 0.004), (0.098, 0.05), (0.094, 0.11), (0.07, 0.19), (0.05, 0.245), (0.03, 0.27), (0, 0.275)], s, fur, 1, name="body").warp(lambda x, y, z: (x * 0.92, y * 1.12 + 0.03 - z * 0.22, z)))
    head = [shell([(0, -0.052), (0.04, -0.04), (0.058, -0.005), (0.05, 0.03), (0.028, 0.048), (0, 0.052)], s, fur, 1, name="head").warp(lambda x, y, z: (x * 1.02, y * 0.95, z))]
    head.append(ball(0.026, (0, -0.047, -0.015), 8 if f else 5, 5 if f else 3, fur, 2, name="muzzle"))
    for x in (-1, 1):
        ear = surface([[(x * 0.034 - 0.02, -0.012, 0.036), (x * 0.034 + 0.02, -0.012, 0.036)], [(x * 0.042 - 0.002, 0.0, 0.083), (x * 0.042 + 0.002, 0.0, 0.083)]], fur, 1, back="same", thick=0.012, name="ear")
        head.append(ear)
        if f:
            head.append(ball(0.0095, (x * 0.024, -0.0465, 0.01), 6, 4, "enamel_mustard", name="eye"))
            head.append(block((x * 0.024 - 0.0018, x * 0.024 + 0.0018), (-0.0572, -0.045), (0.004, 0.017), "enamel_ink", name="pupil"))
    if f:
        head.append(ball(0.006, (0, -0.0725, -0.007), 6, 3, "plastic_tomato", name="nose"))
    p.add([q.turn("z", -16).at(0, -0.045, 0.305) for q in head])
    for x in (-0.032, 0.032):
        p.add(tube([(x, -0.035, 0.16), (x, -0.062, 0.08), (x, -0.066, 0.02)], [0.03, 0.02, 0.018], s // 2 + 1, fur, 1, name="leg"))
        p.add(ball(0.024, (x, -0.082, 0.024), 7, 4, fur, 2, name="paw"))
        p.add(ball(0.05, (x * 1.9, 0.02, 0.05), 8, 5, fur, 1, name="haunch"))
    p.add(ball(0.035, (0, -0.052, 0.185), 8 if f else 5, 5, fur, 2, name="bib"))
    m = p.moving("tail", (0.02, 0.115, 0.02), (0, 0, 1), (-40, 40))
    m.add(tube([(0.02, 0.1, 0.022), (0.06, 0.15, 0.02), (0.05, 0.21, 0.02), (0.0, 0.25, 0.03), (-0.03, 0.27, 0.06)], [0.02, 0.019, 0.018, 0.016, 0.01], s // 2 + 1, fur, 1, name="tail"))
    p.colours({"fur": "soot", "bib": "milk"})
    p.closeup(at=(0, -0.05, 0.28), distance=0.55)


@piece("paper_bag", group="street", size=(0.19, 0.155, 0.117), tris=(160, 100), overhang=True)
def paper_bag(p):
    """Empty and crumpled. The wind carries it a step at a time."""
    rows = [[(-0.085, 0, 0.0), (-0.03, -0.052, 0.004), (0.045, -0.045, 0.0), (0.085, 0.01, 0.006), (0.03, 0.055, 0.0), (-0.05, 0.045, 0.004)],
            [(-0.095, -0.005, 0.07), (-0.02, -0.062, 0.075), (0.05, -0.038, 0.065), (0.095, 0.005, 0.08), (0.035, 0.05, 0.07), (-0.045, 0.052, 0.068)],
            [(-0.088, 0.004, 0.105), (-0.034, -0.045, 0.108), (0.045, -0.052, 0.1), (0.083, 0.0, 0.112), (0.04, 0.045, 0.104), (-0.03, 0.044, 0.11)],
            [(-0.075, 0.01, 0.145), (-0.03, -0.035, 0.15), (0.05, -0.045, 0.128), (0.075, 0.0, 0.15), (0.03, 0.035, 0.145), (-0.03, 0.03, 0.155)]]
    if not p.near:
        del rows[2]
    bag = surface([r + r[:1] for r in rows], "paper", 1, back="same", thick=0.002, name="bag")
    bag.sheet = True
    p.add(bag)
    p.colours({"paper": "sand"})


@piece("gull", group="street", size=(0.80, 0.329, 0.448), tris=(700, 220), overhang=True)
def gull(p):
    """Stands on one leg where it can be seen, or sails with its wings spread."""
    f = p.near
    s = 10 if f else 5
    p.add(shell([(0, -0.17), (0.03, -0.15), (0.068, -0.06), (0.07, 0.02), (0.045, 0.1), (0.032, 0.125), (0, 0.13)], s, "cotton", mats=["cotton"] * 6, name="body").turn("x", 74).at(0, -0.01, 0.2))
    p.add(ball(0.044, (0, -0.13, 0.285), s, 6 if f else 4, "cotton", name="head"), tube([(0, -0.09, 0.22), (0, -0.125, 0.28)], [0.05, 0.036], s, "cotton", name="neck"))
    p.add(tube([(0, -0.165, 0.282), (0, -0.205, 0.278), (0, -0.216, 0.266)], [0.013, 0.009, 0.003], 5, "enamel_mustard", name="beak"))
    if f:
        for x in (-1, 1):
            p.add(ball(0.0065, (x * 0.034, -0.153, 0.296), 5, 3, "enamel_ink", name="eye"))
    p.add(tube([(0.012, 0.0, 0.15), (0.012, 0.005, 0.004)], 0.006, 4, "enamel_mustard", name="leg"))
    p.add(block((-0.012, 0.036), (-0.04, 0.012), (0, 0.006), "enamel_mustard", name="foot"))
    p.add(surface([[(-0.035, 0.12, 0.185), (0.035, 0.12, 0.185)], [(-0.04, 0.23, 0.17), (0.04, 0.23, 0.17)]], "cotton", back="same", thick=0.008, name="tail"))
    for x in (-1, 1):
        m = p.moving("left" if x < 0 else "right", (x * 0.05, 0, 0.235), (0, 1, 0), (-90, 90), shade_at=0)
        rows = []
        for y0, y1, y2, z in ((-0.055, -0.075, -0.02, 0.0), (0.075, 0.06, 0.075, -0.004)):
            rows.append([(x * a, y, 0.235 + z + b) for a, y, b in ((0.045, y0, 0), (0.2, y1, 0.035), (0.4, y2, 0.01))])
        if x < 0:
            rows = [r[::-1] for r in rows]
        m.add(surface(rows, "cotton", 1, back="same", thick=0.008, name="wing"))
    p.colours({"wings": "steel"})


@piece("crab_pots", group="street", size=(0.875, 0.668, 0.72), tris=(2200, 1700))
def crab_pots(p):
    """Three pots of hazel and net, one on top of two, with a coil of rope and a float."""
    f = p.near

    def pot(x, y, z, turn, k):
        out = []
        w, d, h = 0.26, 0.17, 0.34
        out.append(block((-w, w), (-d, d), (0, 0.022), "wood_pine", 0, name="base"))
        arcs = (-w + 0.02, 0, w - 0.02)
        for a in arcs:
            out.append(tube([(a, -d, 0.01), (a, -d * 0.98, h * 0.55), (a, -d * 0.5, h * 0.95), (a, d * 0.5, h * 0.95), (a, d * 0.98, h * 0.55), (a, d, 0.01)], 0.01, 5 if f else 3, "wood_oak", name="hoop"))
        n = 9
        ring_ = [(-d, 0.02), (-d * 0.98, h * 0.55), (-d * 0.5, h * 0.95), (d * 0.5, h * 0.95), (d * 0.98, h * 0.55), (d, 0.02)]
        for i in range(n):
            a = -w + 0.02 + (2 * w - 0.04) * i / (n - 1)
            if i not in (0, n - 1, (n - 1) // 2):
                out.append(tube([(a, y_, z_) for y_, z_ in ring_], 0.0032, 3, "enamel_teal" if k != 1 else "enamel_tomato", 1, name="net"))
        for y_, z_ in ring_[1:5]:
            out.append(tube([(-w, y_, z_), (w, y_, z_)], 0.004, 3, "enamel_teal" if k != 1 else "enamel_tomato", 1, name="net"))
        return [q.turn("z", turn).at(x, y, z) for q in out]

    p.add(pot(-0.166, 0.162, 0, 4, 0), pot(-0.106, -0.158, 0, -5, 1), pot(-0.146, 0.012, 0.335, 11, 2))
    for k in range(4):
        p.add(tube(ring_path((0.294, 0.122 + 0.01 * k, 0.018 + 0.03 * k), 0.13 - 0.012 * (k % 2), 14 if f else 7, "xy"), 0.016, 6 if f else 3, "straw", closed=True, name="rope"))
    p.add(ball(0.09, (0.314, -0.158, 0.09), 14 if f else 7, 8 if f else 5, "enamel_tomato", 2, name="float"))
    p.colours({"net": "teal", "float": "apricot"})


@piece("barrel", group="street", size=(0.58, 0.80, 0.58), tris=(800, 310))
def barrel(p):
    """For herrings. Empty. Staves from two oaks, held by hoops that have begun to rust. Slots 1 and 2 are the staves."""
    f = p.near
    rows = [(0.228, 0.0), (0.262, 0.12), (0.287, 0.3), (0.29, 0.4), (0.287, 0.5), (0.262, 0.68), (0.228, 0.8)] if f else [(0.228, 0.0), (0.28, 0.24), (0.29, 0.4), (0.28, 0.56), (0.228, 0.8)]
    count = 16 if f else 12
    for k in range(count):
        a, b, m = (math.tau * (k + q) / count for q in (0, 1, 0.5))
        points = [[(r * math.cos(t), r * math.sin(t), z) for t in (a, b)] for r, z in rows]
        lean = [(-1 if i == 0 else 1 if i == len(rows) - 1 else 0) for i in range(len(rows))]
        normals = [[(math.cos(m) * math.sqrt(1 - (0.3 * n) ** 2), math.sin(m) * math.sqrt(1 - (0.3 * n) ** 2), 0.3 * n) for n in (l, l)] for l in lean]
        uv = [[(z + 0.37 * k, r * t) for t in (a, b)] for r, z in rows]
        p.add(surface(points, "wood_oak", 1 if k % 5 in (0, 2, 3) else 2, normals=normals, uv=uv, name="stave"))
    p.add(shell([(0.228, 0.8), (0.21, 0.8), (0.21, 0.755), (0, 0.755)], count, "wood_oak", 1, start=0, far_segs=count, grain="along", ranks=[1, 1, 1], name="head"))
    for z, r in ((0.075, 0.2505), (0.235, 0.2795), (0.565, 0.2795), (0.725, 0.2505)) if f else ((0.09, 0.2555), (0.71, 0.2555)):
        p.add(shell([(r - 0.004, z - 0.024), (r + 0.007, z - 0.024), (r + 0.007, z + 0.024), (r - 0.004, z + 0.024)], count, "rust", start=0, far_segs=count, ranks=[0, 1, 0], name="hoop"))
    p.colours({"light": "sand", "dark": "walnut"})
    p.closeup(at=(0, 0, 0.45), distance=1.1)


