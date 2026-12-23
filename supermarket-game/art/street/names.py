"""Names over shut doors: painted by hand, bleached by thirty summers, a letter gone here and there. One can almost read them."""
import math

from furniture.counters.writing import outline, patch, sliver, triangles
from kit import *


def flat(shapes, y, mat, slot, name="writing"):
    q = Part(name)
    q.sheet, q.tone = True, 5
    for s in shapes:
        q.face([(x, -y, z) for x, z in s], s, mat, slot=slot, rank=1, sg=0, patch=0, tag="face")
    return q


def painted(p, text, height, face="caprasimo", x=0.0, z=0.0, gone="", rubbed=(), fine=0.05, shade=True, mat="wood_paint_milk"):
    """A line of letters in slot 1 with a shade in slot 3; `gone` lists places of letters that have left only their shade. Rubbed places show the board, slot 2."""
    words, wide = outline(text, height, face, fine if p.near else fine * 2)
    at = (x - wide / 2, z)
    d = height * 0.055
    if shade:
        at = (at[0] - d / 2, at[1])
        p.add(flat(triangles(words, (at[0] + d, at[1] - d)), 0.0015, mat, 3, "shade"))
    # letters come from left to right, one group of outlines for each piece of ink
    order = sorted(range(len(words)), key=lambda k: min(q[0] for q in words[k][0]))
    keep = [words[k] for i, k in enumerate(order) if str(i) not in gone.split()]
    p.add(flat(triangles(keep, at), 0.003, mat, 1, "letters"))
    for k, (u, v, rx, rz) in enumerate(rubbed):
        p.add(flat(patch(x + u * wide / 2, z + v * height, rx * height, rz * height, k + len(text)), 0.0045, mat, 2, "rubbed"))
        if p.near:
            p.add(flat(sliver(x + u * wide / 2 + rx * height, z + v * height, rx * height * 2.6, rz * height * 0.4, 6 - 5 * k, 0.01), 0.0045, mat, 2, "scratch"))
    return wide


@piece("sign_kettle", group="street", size=(2.863, 0.311, 0.003), tris=(1500, 700), stands="hung", overhang=True)
def sign_kettle(p):
    """Cream on green: letters, board, shade."""
    painted(p, "THE KETTLE", 0.29, z=0.17, rubbed=((-0.52, 0.2, 0.5, 0.16), (0.3, -0.25, 0.42, 0.2), (0.78, 0.18, 0.3, 0.22)))
    p.colours({"letters": "oat", "board": "bottle", "shade": "ink"})


@piece("sign_fish", group="street", size=(2.814, 0.247, 0.002), tris=(1500, 700), stands="hung", overhang=True)
def sign_fish(p):
    painted(p, "WET FISH DAILY", 0.24, "grotesk", z=0.17, gone="9", rubbed=((-0.66, 0.1, 0.5, 0.2), (0.12, -0.2, 0.6, 0.16), (0.6, 0.25, 0.4, 0.2)), shade=False)
    p.colours({"letters": "sea", "board": "milk"})


@piece("sign_bazaar", group="street", size=(6.027, 0.348, 0.003), tris=(1700, 800), stands="hung", overhang=True)
def sign_bazaar(p):
    painted(p, "BELLWEATHER’S BAZAAR", 0.29, z=0.2, gone="4", rubbed=((-0.75, 0.15, 0.6, 0.2), (-0.2, -0.2, 0.5, 0.25), (0.42, 0.12, 0.7, 0.18), (0.84, -0.2, 0.35, 0.22)))
    p.colours({"letters": "brass", "board": "berry", "shade": "ink"})


@piece("sign_barber", group="street", size=(1.60, 0.255, 0.003), tris=(900, 450), stands="hung", overhang=True)
def sign_barber(p):
    painted(p, "BARBER", 0.24, z=0.15, rubbed=((-0.3, 0.2, 0.5, 0.2), (0.6, -0.2, 0.4, 0.2)))
    p.colours({"letters": "oat", "board": "navy", "shade": "ink"})


@piece("sign_post", group="street", size=(2.576, 0.278, 0.002), tris=(1600, 900), stands="hung", overhang=True)
def sign_post(p):
    """Cut into the stone over the door; the lead has gone from some of the letters."""
    painted(p, "POST OFFICE", 0.25, z=0.17, gone="7", rubbed=((-0.35, -0.3, 0.3, 0.12),), mat="stone")
    p.colours({"letters": "soot", "stone": "oat", "shade": "clay"})


@piece("sign_seaview", group="street", size=(4.983, 0.29, 0.003), tris=(1900, 900), stands="hung", overhang=True)
def sign_seaview(p):
    painted(p, "SEAVIEW GUEST HOUSE", 0.26, z=0.2, rubbed=((-0.6, 0.15, 0.5, 0.2), (0.05, -0.2, 0.7, 0.2), (0.7, 0.1, 0.5, 0.2)))
    p.colours({"letters": "sea", "board": "mint", "shade": "steel"})


@piece("sign_net_loft", group="street", size=(2.838, 0.286, 0.002), tris=(1200, 600), stands="hung", overhang=True)
def sign_net_loft(p):
    painted(p, "NETS & ROPE", 0.27, z=0.18, rubbed=((-0.4, 0.2, 0.5, 0.2), (0.5, -0.1, 0.6, 0.2)), shade=False)
    p.colours({"letters": "oat", "board": "soot"})


@piece("sign_tea", group="street", size=(5.513, 2.13, 0.003), tris=(2600, 1300), stands="hung", overhang=True)
def sign_tea(p):
    """A whole wall that once sold tea to the ferry. Rain has taken half of it."""
    painted(p, "FENNIMORE", 0.56, x=-0.068, z=1.98, rubbed=((-0.72, 0.2, 0.7, 0.2), (-0.1, -0.3, 0.8, 0.16), (0.55, 0.15, 0.6, 0.25), (0.86, -0.25, 0.4, 0.3)), shade=False, mat="plaster")
    painted(p, "BREAKFAST TEA", 0.36, x=-0.07, z=1.28, gone="4", rubbed=((-0.5, 0.0, 0.8, 0.3), (0.3, 0.3, 0.9, 0.2), (0.8, -0.2, 0.6, 0.3)), shade=False, mat="plaster")
    painted(p, "the first boat drinks it", 0.2, "hand", x=-0.068, z=0.72, rubbed=((-0.2, 0.0, 1.2, 0.5), (0.6, 0.1, 1.0, 0.4)), shade=False, mat="plaster", fine=0.07)
    for z in (0.36, 2.44):
        p.add(flat([[(-2.218, z - 0.025), (-0.468, z - 0.025), (-0.468, z + 0.025), (-2.218, z + 0.025)], [(0.032, z - 0.025), (2.082, z - 0.025), (2.082, z + 0.025), (0.032, z + 0.025)]], 0.002, "plaster", 1, "line"))
    p.colours({"letters": "clay", "wall": "sky"})


@piece("sign_meridian", group="street", size=(0.31, 6.70, 1.30), tris=(2200, 900), stands="wall", overhang=True)
def sign_meridian(p):
    """The fin of the cinema stands out from its wall and can be read from both sides. Its tubes are dark. Slot 1 is the fin, slot 2 the letters."""
    f = p.near
    p.add(block((-0.13, 0.13), (-0.65, 0.65), (0.0, 6.2), "wood_paint_milk", 1, 0.04 if f else 0, name="fin"))
    for k, y in enumerate((-0.35, 0.0, 0.35)):
        p.add(block((-0.155 + 0.0 * k, 0.155), (y - 0.03, y + 0.03), (6.1, 6.7 - 0.18 * abs(k - 1)), "wood_paint_milk", 2, 0.01 if f else 0, name="comb"))
    text = "MERIDIAN"
    for k, c in enumerate(text):
        z = 5.72 - 0.73 * k
        for side in (-1, 1):
            words, wide = outline(c, 0.46, "caprasimo", 0.05 if f else 0.09)
            q = flat(triangles(words, (-wide / 2, 0)), 0.0, "wood_paint_milk", 2, "letter")
            q = q.turn("z", 90 * side).at(side * 0.1345, 0, z)
            if k == 5:
                q = q.turn("x", 0).warp(lambda x, y, zz, z=z: (x, y + 0.03 + 0.16 * (zz - z), zz - 0.09 + 0.14 * y))
            p.add(q)
    p.colours({"fin": "teal", "letters": "butter"})


@piece("sign_coming", group="street", size=(6.60, 0.428, 0.02), tris=(1200, 650), stands="hung", overhang=True)
def sign_coming(p):
    """The rail over the doors still says what was to come. Some letters have come down."""
    for z in (0.02, 0.42):
        p.add(block((-3.3, 3.3), (-0.02, 0), (z - 0.014, z + 0.014), "steel_dark", name="rail"))
    at = -2.9
    for c, turn, has in (("C", 0, 1), ("O", 0, 1), ("M", 0, 0), ("I", 0, 1), ("N", -9, 1), ("G", 0, 1), (" ", 0, 0), ("S", 0, 1), ("O", 0, 0), ("O", 0, 1), ("N", 0, 1), (" ", 0, 0), (" ", 0, 0), ("7", 14, 1)):
        if c != " " and has:
            words, wide = outline(c, 0.27, "grotesk", 0.034 if p.near else 0.07)
            p.add(flat(triangles(words, (-wide / 2, 0)), 0.0, "enamel_ink", 1, "letter").turn("y", turn).at(at, -0.016, 0.22 - 0.035 * (turn != 0)))
        at += 0.43
    p.colours({"letters": "ink"})


@piece("stop_sign", group="street", size=(0.52, 2.60, 0.104), tris=(1300, 420), overhang=True)
def stop_sign(p):
    """The bus comes when the lamp burns again. Until then the timetable says NO SERVICE in seven languages, or would, if one could still read it."""
    f = p.near
    p.add(tube([(0, 0, 0), (0, 0, 2.56)], 0.032, 8 if f else 6, "enamel_bottle", 1, name="post"), ball(0.04, (0, 0, 2.56), 8, 5, "enamel_bottle", 1, name="top"))
    p.add(prism([(0.26 * math.cos(k * math.tau / 20), 2.24 + 0.26 * math.sin(k * math.tau / 20)) for k in range(20)], (-0.055, -0.035), "y", "enamel_milk", name="disc"))
    p.add(block((-0.26, 0.26), (-0.062, -0.05), (2.17, 2.31), "enamel_tomato", 2, name="band"))
    p.add(letters("BUS", 0, 2.24, -0.0635, 0.085, "enamel_milk", fine=0.04))
    p.add(block((-0.17, 0.17), (-0.06, -0.03), (1.18, 1.66), "enamel_milk", bevel=0.006 if f else 0, name="case"))
    p.add(block((-0.145, 0.145), (-0.064, -0.05), (1.21, 1.63), "paper", name="table"))
    if f:
        p.add(letters("NO SERVICE", 0, 1.575, -0.0655, 0.028, "enamel_tomato", fine=0.05))
        for k in range(9):
            w = 0.11 + 0.024 * math.sin(k * 2.4)
            p.add(decal([(-0.12, -0.0655, 1.51 - 0.03 * k), (-0.12 + w * 1.6, -0.0655, 1.51 - 0.03 * k), (-0.12 + w * 1.6, -0.0655, 1.518 - 0.03 * k), (-0.12, -0.0655, 1.518 - 0.03 * k)], (0, -1, 0), "hair_steel", name="line"))
        p.add(flake((0.0, -0.033, 0.12), 0.045, mat="rust", seed=3))
    p.colours({"post": "bottle", "band": "tomato"})


@piece("barber_pole", group="street", size=(0.146, 0.935, 0.225), tris=(700, 460), stands="wall", overhang=True)
def barber_pole(p):
    n = 14
    p.add(shell_([(0.055, 0.13), (0.055, 0.79)], n, "cloth_awning"))
    p.add(ball(0.075, (0, -0.15, 0.86), 10, 6, "brass", name="top"))
    p.add(tube([(0, 0, 0.12), (0, -0.15, 0.12)], 0.016, 6, "steel_dark", name="arm"), tube([(0, 0, 0.8), (0, -0.15, 0.8)], 0.016, 6, "steel_dark", name="arm"))
    p.add(ball(0.06, (0, -0.15, 0.06), 10, 6, "brass", name="foot"))
    for k in range(3):
        pts = [(0.058 * math.cos(a), -0.15 + 0.058 * math.sin(a), 0.14 + 0.64 * t) for t in [i / 14 for i in range(15)] for a in [t * 7.5 + k * math.tau / 3]]
        p.add(tube(pts, 0.016, 4, "enamel_tomato" if k else "enamel_navy", name="stripe"))


def shell_(profile, n, mat):
    q = lathe(profile, n, "enamel_milk", at=(0, -0.15, 0), far_segs=10, name="pole")
    q.sheet = True
    return q


@piece("kettle_sign", group="street", size=(0.394, 0.74, 1.00), tris=(1300, 520), stands="wall", overhang=True)
def kettle_sign(p):
    """A kettle of sheet copper as large as a bucket hangs from an iron arm."""
    f = p.near
    p.add(tube([(0, 0, 0.68), (0, -0.96, 0.68)], 0.014, 6, "steel_dark", name="arm"), tube(bend([(0, 0, 0.2), (0, -0.3, 0.32), (0, -0.55, 0.67)], 0.2), 0.011, 6, "steel_dark", name="brace"))
    p.add(block((-0.03, 0.03), (-0.012, 0), (0.14, 0.74), "steel_dark", name="plate"))
    y = -0.66
    for s in (-1, 1):
        p.add(tube([(0, y + s * 0.1, 0.68), (0, y + s * 0.1, 0.5)], 0.006, 4, "steel_dark", name="hook"))
    body = shell_k([(0.0, 0.1), (0.17, 0.1), (0.19, 0.13), (0.2, 0.2), (0.175, 0.33), (0.11, 0.4), (0.1, 0.41), (0.095, 0.43), (0.03, 0.45), (0.025, 0.475), (0, 0.48)], 18 if f else 12)
    p.add(body.at(0, y, -0.1))
    p.add(tube([(0, y - 0.16, 0.1), (0, y - 0.27, 0.17), (0, y - 0.32, 0.26)], [0.045, 0.032, 0.022], 8, "brass", name="spout"))
    p.add(tube(bend([(0, y - 0.13, 0.26), (0, y - 0.13, 0.5), (0, y + 0.13, 0.5), (0, y + 0.13, 0.26)], 0.1), 0.011, 6, "steel_dark", name="handle"))


def shell_k(profile, n):
    q = lathe(profile, n, "brass", ranks=None, far_segs=12, name="kettle")
    q.sheet = True
    return q
