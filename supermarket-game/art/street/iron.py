"""Cast iron that a harbour town puts on its pavements: lamp posts, a hydrant, bollards with their chain, a letter box, covers over drains."""
import math

from kit import *
from kit.mesh import LAMP
from furniture.common import ring, shell

IRON = "enamel_bottle"


@piece("street_lamp", group="street", size=(0.633, 4.16, 0.50), tris=(1700, 800))
def street_lamp(p):
    """Once gas, now a bulb. The bar carried the lamplighter's ladder. Slot 1 is the paint."""
    lamp_post(p)


@piece("street_lamp_broken", group="street", size=(0.633, 4.16, 0.50), tris=(1700, 800))
def street_lamp_broken(p):
    """The same after a winter with gulls and boys: one pane has gone but for its corners, another has a crack."""
    lamp_post(p, is_broken=True)


def lamp_post(p, is_broken=False):
    f = p.near
    p.add(shell([(0.17, 0), (0.17, 0.05), (0.15, 0.08), (0.145, 0.55), (0.165, 0.58), (0.165, 0.62), (0.12, 0.68), (0.085, 0.78), (0.095, 0.8), (0.095, 0.83), (0.07, 0.87)], 12, IRON, 1, far_segs=8, ranks=[1, 0, 1, 0, 1, 0, 0, 0, 1, 0], name="foot"))
    p.add(shell([(0.066, 0.86), (0.05, 2.9), (0.07, 2.92), (0.075, 2.96), (0.05, 3.0), (0.036, 3.05), (0.036, 3.28), (0.06, 3.31), (0.075, 3.38)], 12, IRON, 1, far_segs=8, ribs=(0,) if f else (), name="post"))
    p.add(tube([(-0.29, 0, 3.1), (0.29, 0, 3.1)], 0.017, 8 if f else 5, IRON, 1, name="bar"))
    for x in (-0.29, 0.29):
        p.add(ball(0.028, (x, 0, 3.1), 8 if f else 6, 5 if f else 4, IRON, 1))
    if f:
        for s in (-1, 1):
            p.add(tube(bend([(s * 0.05, 0, 2.94), (s * 0.17, 0, 2.97), (s * 0.2, 0, 3.09)], 0.06), 0.009, 5, IRON, 1, name="scroll"))
    # the lantern: four panes that lean outwards, in a frame, under a roof with a little chimney
    z0, z1, a, b = 3.4, 3.86, 0.105, 0.175
    for k in range(4):
        turn = 90 * k
        if is_broken and k == 3:
            # Shards stay where the putty held them.
            for shard in (((-a, -a, z0), (0.02, -a, z0), (-a - 0.03, -a - 0.03, z0 + 0.2)), ((b, -b, z1), (b - 0.12, -b, z1), (b - 0.022, -b + 0.022, z1 - 0.14))):
                q = Part("shard")
                q.sheet = True
                q.face(list(shard), [(c[0], c[2]) for c in shard], "lamp_glass")
                p.add(q.turn("z", turn))
        else:
            glass = surface([[(-a, -a, z0), (a, -a, z0)], [(-b, -b, z1), (b, -b, z1)]], "lamp_glass", flags=LAMP, name="pane")
            p.add(glass.turn("z", turn))
        p.add(tube([(a, -a, z0 - 0.02), (b, -b, z1 + 0.01)], 0.0125, 5 if f else 3, IRON, 1, name="edge").turn("z", turn))
        for r, z in ((a, z0), (b, z1)):
            p.add(tube([(-r, -r, z), (r, -r, z)], 0.012, 5 if f else 3, IRON, 1, name="rail").turn("z", turn))
        if f:
            p.add(tube([(0, -a - 0.002, z0), (0, -b - 0.002, z1)], 0.006, 4, IRON, 1, name="bar").turn("z", turn))
    p.add(shell([(0.075, 3.37), (0.125, 3.385), (0.125, 3.4)], 8, IRON, 1, far_segs=8, name="cup"))
    p.add(shell([(0.27, 3.855), (0.272, 3.875), (0.19, 3.94), (0.1, 3.99), (0.085, 4.0), (0.085, 4.05), (0.11, 4.06), (0.11, 4.075), (0.05, 4.11), (0.02, 4.13), (0.0, 4.16)], 8, IRON, 1, start=22.5, far_segs=8, name="roof"))
    p.add(shell([(0.0, 3.856), (0.268, 3.856)][::-1], 8, "enamel_milk", start=22.5, far_segs=8, name="inside"))
    if f:
        p.add(flake((0.1, -0.146, 0.31), 0.04, mat="rust", seed=3), flake((-0.04, -0.147, 0.17), 0.055, mat="rust", seed=5))
    p.socket("lamp", (0, 0, 3.66))
    p.colours({"paint": "bottle"})
    p.closeup(at=(0, 0, 3.6), distance=1.6, yaw=30, pitch=-6)


@piece("hydrant", group="street", size=(0.33, 0.715, 0.30), tris=(900, 480))
def hydrant(p):
    """Red for the brigade, cream for the main under the street: three inches, and somebody still tests it. Slot 1 is the paint."""
    f = p.near
    red, cream = "enamel_tomato", "enamel_oat"
    body = [(0.13, 0), (0.13, 0.035), (0.095, 0.05), (0.09, 0.42), (0.115, 0.435), (0.115, 0.47), (0.1, 0.48), (0.098, 0.54), (0.075, 0.61), (0.035, 0.645), (0.03, 0.67)]
    ranks = [1, 0, 1, 0, 1, 0, 1, 0, 0, 0]
    for i, j, mat, slot in ((0, 6, red, 1), (6, 10, cream, 0)):
        p.add(shell(body[i:j + 1], 14, mat, slot, far_segs=10, ranks=ranks[i:j], name="body").at(0, 0.0176, 0))
    p.add(prism([(0.026 * math.cos(k * math.tau / 5), 0.026 * math.sin(k * math.tau / 5)) for k in range(5)], (0.665, 0.715), "z", red, 1, bevel=0.004 if f else 0, name="nut"))
    for turn in (0, 90, 270):
        for mouth, mat, slot, ranks in (([(0.05, 0.08), (0.05, 0.12), (0.062, 0.125)], red, 1, [1, 0]), ([(0.062, 0.125), (0.062, 0.155), (0.03, 0.165), (0, 0.165)], cream, 0, [1, 0, 1])):
            p.add(shell(mouth, 10, mat, slot, far_segs=10, ranks=ranks, name="mouth").turn("x", 90).turn("z", turn).at(0, 0.0176, 0.35))
    if f:
        p.add(cable((0.10, -0.12, 0.32), (0.045, -0.105, 0.2), 0.03, 0.005, 6, "steel_dark"))
        p.add(screws([(0.112 * math.cos(k * math.tau / 6), 0.112 * math.sin(k * math.tau / 6), 0.036) for k in range(6)], "up", 0.012, "steel_dark"))
        p.add(flake((0.02, -0.092, 0.14), 0.026, mat="rust", seed=2))
        p.add(flake((-0.035, -0.087, 0.075), 0.018, mat="rust", seed=5))
    p.colours({"paint": "tomato"})
    p.closeup(at=(0, 0, 0.4), distance=0.9)


@piece("letter_box", group="street", size=(0.50, 1.46, 0.50), tris=(1300, 400))
def letter_box(p):
    """A pillar for letters. The flap over its mouth says when it is emptied; nobody has done so for a while. Slot 1 is the paint."""
    f = p.near
    p.add(shell([(0.235, 0), (0.235, 0.12), (0.21, 0.15), (0.205, 1.17), (0.225, 1.19), (0.248, 1.21), (0.25, 1.25), (0.235, 1.29), (0.19, 1.36), (0.1, 1.41), (0.045, 1.43), (0.04, 1.45), (0, 1.46)], 24, "enamel_tomato", 1, far_segs=16, ranks=[1, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1], name="pillar"))
    p.add(block((-0.13, 0.13), (-0.222, -0.19), (1.03, 1.12), "enamel_tomato", 1, 0.008 if f else 0, name="mouth"))
    p.add(block((-0.105, 0.105), (-0.2235, -0.2), (1.055, 1.088), "enamel_ink", name="slot"))
    if f:
        p.add(block((-0.085, 0.085), (-0.214, -0.18), (0.72, 0.93), "enamel_milk", bevel=0.004, name="plate"))
        p.add(letters("LETTERS", 0, 0.885, -0.2145, 0.026, "enamel_ink", fine=0.03))
        for k, w in enumerate((0.12, 0.09, 0.12, 0.07)):
            p.add(block((-0.06, -0.06 + w), (-0.2146, -0.2), (0.84 - k * 0.026, 0.847 - k * 0.026), "enamel_ink", name="line"))
        p.add(tube([(x, -math.sqrt(max(0, 0.2075**2 - x * x)), z) for x, z in ((-0.15, 0.3), (-0.15, 0.67), (0.0, 0.67), (0.15, 0.67), (0.15, 0.3), (0, 0.3), (-0.15, 0.3))], 0.005, 4, "enamel_tomato", 1, name="door"))
        p.add(knob((0.115, -0.178, 0.5), 0.016, "brass"))
        p.add(flake((-0.1, -0.214, 0.07), 0.07, mat="rust", seed=4), flake((0.09, -0.19, 0.24), 0.035, mat="rust", seed=9))
    p.colours({"paint": "tomato"})
    p.closeup(at=(0, -0.2, 0.95), distance=1.0)


@piece("bollard", group="street", size=(0.25, 0.92, 0.25), tris=(460, 230))
def bollard(p):
    """An old ship's gun, buried mouth upwards, as harbours do."""
    p.add(shell([(0.125, 0), (0.115, 0.3), (0.095, 0.62), (0.112, 0.64), (0.112, 0.69), (0.09, 0.71), (0.085, 0.78), (0.1, 0.8), (0.098, 0.84), (0.07, 0.9), (0, 0.92)], 14, "enamel_ink", 1, far_segs=12, ranks=[1, 1, 0, 1, 0, 1, 0, 1, 0, 0], name="gun"))
    if p.near:
        p.add(flake((0.02, -0.107, 0.42), 0.05, mat="rust", seed=6))
        for x in (-1, 1):
            p.add(tube(ring_path((x * 0.118, 0, 0.665), 0.02, 8, "yz"), 0.005, 5, "steel_dark", closed=True, name="eye"))
    p.colours({"paint": "ink"})


@piece("chain", group="street", size=(1.779, 0.34, 0.051), tris=(1200, 780), stands="hung")
def chain(p):
    """Sags between two bollards that stand two metres apart; its ends are 0.665 above the ground."""
    n = 18
    half, drop = 0.87, 0.3
    at = lambda t: (half * (2 * t - 1), 0, 0.33 - drop * (1 - (2 * t - 1) ** 2))
    corners, sides = (8, 4) if p.near else (7, 3)
    for k in range(n):
        a, b = at((k - 0.12) / n), at((k + 1.12) / n)
        m = tuple((u + v) / 2 for u, v in zip(a, b))
        long = math.dist(a, b) / 2
        link = tube([(long * math.cos(t * math.tau / corners), 0.021 * math.sin(t * math.tau / corners), 0) for t in range(corners)], 0.0066, sides, "rust", closed=True, name="link")
        link = link.turn("x", 90 * (k % 2)).turn("y", -math.degrees(math.atan2(b[2] - a[2], b[0] - a[0])))
        p.add(link.at(*m))


@piece("drain", group="street", size=(0.52, 0.03, 0.42), tris=(420, 40))
def drain(p):
    """Lies in the gutter with its bars across the kerb."""
    p.add(ring([(-0.26, -0.21), (0.26, -0.21), (0.26, 0.21), (-0.26, 0.21)], [(0, 0), (0, 0.022), (0.006, 0.028), (0.045, 0.028), (0.05, 0.0)], "steel_dark", name="rim") if p.near else block((-0.26, 0.26), (-0.21, 0.21), (0, 0.028), "steel_dark", hide="bottom", name="rim"))
    if p.near:
        p.add(decal([(-0.21, -0.16, 0.002), (0.21, -0.16, 0.002), (0.21, 0.16, 0.002), (-0.21, 0.16, 0.002)], (0, 0, 1), "enamel_ink", dim=0.25, name="hole"))
        for k in range(7):
            x = -0.18 + 0.06 * k
            p.add(block((x - 0.013, x + 0.013), (-0.165, 0.165), (0.004, 0.026), "steel_dark", hide="front back bottom", name="bar"))
    else:
        p.add(decal([(-0.2, -0.15, 0.0295), (0.2, -0.15, 0.0295), (0.2, 0.15, 0.0295), (-0.2, 0.15, 0.0295)], (0, 0, 1), "enamel_ink", dim=0.6, name="hole"))


@piece("cover", group="street", size=(0.62, 0.02, 0.62), tris=(460, 180))
def cover(p):
    """The lid of the sewer, with the town's anchor in the middle."""
    p.add(shell([(0.31, 0), (0.31, 0.012), (0.3, 0.018), (0.262, 0.018), (0.258, 0.012), (0.25, 0.016), (0, 0.016)], 24, "iron_old", far_segs=16, ranks=[1, 0, 1, 0, 0, 1], name="lid"))
    if p.near:
        for k in range(12):
            a = k * math.tau / 12
            p.add(block((-0.018, 0.018), (0.12, 0.235), (0.014, 0.02), "iron_old", hide="bottom", name="rib").turn("z", math.degrees(a)))
        p.add(block((-0.009, 0.009), (-0.075, 0.06), (0.014, 0.021), "iron_old", hide="bottom"), block((-0.04, 0.04), (0.025, 0.04), (0.014, 0.021), "iron_old", hide="bottom"))
        p.add(tube([(-0.06, -0.03, 0.017), (-0.045, -0.062, 0.017), (0, -0.078, 0.017), (0.045, -0.062, 0.017), (0.06, -0.03, 0.017)], 0.008, 4, "iron_old", name="fluke"))



@piece("bus_shelter", group="street", size=(2.46, 2.301, 1.10), tris=(1700, 640), overhang=True)
def bus_shelter(p):
    """Built for eight people in the rain. Planks up to the waist, glass above, or what the last winter has left of it. Slot 1 is the wood, slot 2 the board with the name."""
    f = p.near
    wood = "wood_paint_milk"
    x0, x1, y0, y1 = -1.12, 1.12, -0.42, 0.42
    low, sill, high = 0.08, 0.96, 2.06
    # six posts of old pipe; the front stays open but for one short wing on the side of the sea
    for x in (x0, x1):
        for y in (y0, y1):
            p.add(tube([(x, y, 0), (x, y, high)], 0.034, 7 if f else 5, IRON, 1, name="post"))
            if f:
                p.add(block((x - 0.06, x + 0.06), (y - 0.06, y + 0.06), (0, 0.018), IRON, 1, name="plate"))
    for x in (-0.373, 0.373):
        p.add(block((x - 0.022, x + 0.022), (y1 - 0.022, y1 + 0.022), (low, high), wood, 1, 0.004 if f else 0, name="stile"))

    def wall(length, count):
        """Planks in the plane y = 0, with one that has come off its nail."""
        out = []
        wide = length / count
        for k in range(count):
            a = -length / 2 + k * wide
            q = block((a + 0.004, a + wide - 0.004), (-0.011, 0.011), (low, sill - 0.03), wood, 1, name="plank")
            if k == count - 3:
                q = q.turn("y", 2.4).at(0, 0, -0.03)
            out.append(q)
        out.append(block((-length / 2, length / 2), (-0.034, 0.034), (sill - 0.035, sill), wood, 1, 0.006 if f else 0, name="sill"))
        out.append(block((-length / 2, length / 2), (-0.02, 0.02), (high - 0.05, high), wood, 1, name="head"))
        return out

    def pane(a, b, state):
        """Whole, cracked away, or only its corners."""
        z0, z1 = sill, high - 0.05
        shapes = {
            "whole": [[(a, z0), (b, z0), (b, z1), (a, z1)]],
            "half": [[(a, z0), (b, z0), (b, z0 + 0.34), (b - 0.2, z0 + 0.52), (a + 0.32, z0 + 0.4), (a + 0.21, z0 + 0.71), (a, z0 + 0.6)]],
            "gone": [[(a, z1 - 0.24), (a + 0.17, z1), (a, z1)], [(b - 0.26, z0), (b, z0), (b, z0 + 0.19)]],
        }[state]
        out = []
        for s in shapes:
            q = Part("glass")
            q.sheet = True
            q.face([(x, 0, z) for x, z in s], s, "lamp_glass")
            out.append(q)
            back = Part("glass")
            back.sheet = True
            back.face([(x, 0.002, z) for x, z in s[::-1]], s[::-1], "lamp_glass")
            out.append(back)
        return out

    p.add([q.at(0, y1, 0) for q in wall(x1 - x0, 14 if f else 7)])
    for (a, b), state in zip(((x0, -0.373), (-0.373, 0.373), (0.373, x1)), ("half", "gone", "gone")):
        p.add([q.at(0, y1, 0) for q in pane(a, b, state)])
    side = wall(y1 - y0, 6 if f else 3) + pane(y0, y1, "half")
    p.add([q.turn("z", 90).at(x1, 0, 0) for q in side])

    # the bench is one plank on two brackets
    p.add(block((x0 + 0.1, x1 - 0.1), (0.1, 0.4), (0.44, 0.475), wood, 1, 0.006 if f else 0, name="bench"))
    for x in (-0.75, 0.75):
        p.add(block((x - 0.02, x + 0.02), (0.14, 0.42), (0.36, 0.44), IRON, 1, name="bracket"))

    # the roof: a sheet of tin in waves, bent over the frame, with rust where the waves are lowest
    n = 28 if f else 12
    rows = 3
    def sheet(lift):
        out = []
        for j in range(rows):
            t = 2 * j / (rows - 1) - 1
            y = 0.55 * t
            crown = 2.1 + 0.19 * (1 - t * t)
            out.append([(1.23 * (2 * i / n - 1), y, crown + lift + (0.011 * math.cos(math.pi * i) if f else 0)) for i in range(n + 1)])
        return out
    p.add(surface(sheet(0.0), "steel", back="same", thick=0.006, name="tin"))
    for x in (x0, 0, x1):
        p.add(tube([(x, 0.5 * t, 2.068 + 0.17 * (1 - t * t)) for t in (-1, 0, 1)], 0.016, 5 if f else 3, IRON, 1, name="rib"))

    # the name over the entrance
    p.add(block((-1.14, 1.14), (-0.5, -0.475), (1.89, 2.09), wood, 2, 0.006 if f else 0, name="board"))
    p.add(letters("HARBOUR BUS", 0, 1.99, -0.5015, 0.115, "enamel_milk", face="caprasimo", fine=0.045 if f else 0.06))
    # a poster somebody has begun to tear off
    if f:
        q = Part("poster")
        q.sheet = True
        s = [(-0.95, 0.4), (-0.6, 0.4), (-0.6, 0.86), (-0.68, 0.8), (-0.77, 0.88), (-0.86, 0.79), (-0.95, 0.84)]
        q.face([(x, y1 - 0.0135, z) for x, z in s], s, "paper")
        p.add(q)
        p.add(letters("LAST BUS", -0.775, 0.7, y1 - 0.0145, 0.045, "enamel_tomato", fine=0.09))
        for k, at in enumerate(((x0, y0 - 0.035, 0.5), (x1, y0 - 0.035, 1.3), (x1, y0 - 0.035, 0.2))):
            p.add(flake(at, 0.05, mat="rust", seed=k + 11))
    p.colours({"wood": "bottle", "board": "tomato"})
    p.closeup(at=(0, 0, 1.3), distance=2.2)
