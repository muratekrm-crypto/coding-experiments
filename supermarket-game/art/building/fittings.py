"""Small things that are screwed to the walls and ceilings of the house: switch, holders for the cable, hooks with an apron, a calendar, a cork board."""
from furniture.common import *
from kit import *


@piece("light_switch", group="building", size=(0.078, 0.078, 0.036), tris=(420, 90), stands="hung", loops=0.2)
def light_switch(p):
    """Bakelite with a brass lever. It clicks so that one hears it in the flat."""
    f, back, z = p.near, p.d.wall, 0.039

    def turned(profile, segs, mat, **kw):
        return shell(profile, segs, mat, **kw).turn("x", 90).at(0, back, z)
    p.add(turned([(0.039, 0.0), (0.039, 0.006), (0.036, 0.009), (0.033, 0.0095), (0.031, 0.017), (0.022, 0.0215), (0.008, 0.0225), (0.0, 0.0225)][::-1][::-1] if f else [(0.039, 0.0), (0.036, 0.009), (0.022, 0.021), (0.0, 0.0225)], 20, "plastic_ink", far_segs=8, name="cover"))
    lever = [(0, back - 0.018, z), (0, back - 0.030, z + 0.0075), (0, back - 0.034, z + 0.010)]
    p.moving("lever", (0, back - 0.018, z), (1, 0, 0), (0, 60)).add(tube(lever, [0.0035, 0.0032, 0.0048] if f else 0.004, 8 if f else 3, "brass", name="lever"))
    if f:
        p.add(turned([(0.0062, 0.0224), (0.0082, 0.0236), (0.0062, 0.0246), (0.0045, 0.0240)], 12, "brass", name="collar"))


@piece("cable_holder", group="building", size=(0.020, 0.026, 0.020), tris=(200, 130), stands="ceiling", shaded=False, loops=0)
def cable_holder(p):
    """Porcelain in two halves with a screw through it; the cable runs through its waist."""
    f = p.near
    p.add(shell([(0.0, 0.0), (0.0065, 0.0), (0.0098, 0.0025), (0.0098, 0.0075), (0.0068, 0.0105), (0.0068, 0.0135), (0.0100, 0.0165), (0.0100, 0.026)], 10 if f else 8, "ceramic", far_segs=8, name="porcelain"))
    if f:
        p.add(shell([(0.0, 0.0), (0.0030, 0.0004)], 6, "brass", name="screw").at(0, 0, -0.0006))


@piece("cable_run", group="building", size=(1.0, 0.0066, 0.0076), tris=(60, 50), stands="free", shaded=False, loops=0)
def cable_run(p):
    """One metre of cloth-covered cable along x. Whoever lays it stretches it to the length that is needed."""
    p.add(tube([(-0.5, 0, 0.0038), (0.5, 0, 0.0038)], 0.0038, 10 if p.near else 8, "fabric_oat", far_sides=8, name="cable"))


@piece("coat_hooks", group="building", size=(0.72, 0.92, 0.097), tris=(2300, 900), stands="hung", loops=0.3)
def coat_hooks(p):
    """Four iron hooks on a board. Dot's apron hangs where she left it, with a pencil in the pocket."""
    f, back = p.near, p.d.wall
    y = back - 0.020
    p.add(block((-0.36, 0.36), (y, back), (0.79, 0.90), "wood_paint_milk", 1, 0.006 if f else 0, ["front"], hide="back", grain="x", name="board"))
    if f:
        p.add(screws([(x, y, 0.845) for x in (-0.33, 0.33)], "front", 0.0055, "brass"))
    for k, x in enumerate((-0.255, -0.085, 0.085, 0.255)):
        up = [(x, y, 0.862), (x, y - 0.030, 0.874), (x, y - 0.058, 0.906)]
        low = [(x, y, 0.836), (x, y - 0.022, 0.806), (x, y - 0.050, 0.804), (x, y - 0.062, 0.832)]
        if f:
            p.add(tube(spline(up, [1] * 3, 2)[0], 0.0052, 6, "iron_old", caps=False, name="hook"), tube(spline(low, [1] * 4, 2)[0], 0.0052, 6, "iron_old", caps=False, name="hook"),
                  ball(0.0092, (x, y - 0.060, 0.910), 8, 5, "iron_old", name="knob"), ball(0.0080, (x, y - 0.063, 0.836), 8, 5, "iron_old", name="knob"),
                  plate(rect((x - 0.013, x + 0.013), (0.822, 0.880), 0.010, 2), 0.004, "y", y - 0.004, "iron_old", hide=("back",), name="shoe"))
        else:
            p.add(tube(low, 0.0064, 4, "iron_old", caps=False, name="hook"), tube(up, 0.0064, 4, "iron_old", name="hook"),
                  ball(0.0092, (x, y - 0.060, 0.910), 6, 3, "iron_old", name="knob"), ball(0.0080, (x, y - 0.063, 0.836), 6, 3, "iron_old", name="knob"))
    # the apron: hung by its loop, folds falling together towards the hook
    x0, n, m = 0.085, 13, 9 if f else 7
    grid = []
    for r in range(m):
        t = r / (m - 1)                                       # 0 at the hem
        z = 0.02 + t * 0.735
        half = 0.150 * (1 - t) ** 0.55 + 0.030
        row_ = []
        for k in range(n):
            u = 2 * k / (n - 1) - 1
            fold = 0.019 * math.sin(u * 7.4 + 0.6) * (1 - 0.8 * t) + 0.007 * (1 - t) * math.sin(u * 13 + 2 * t)
            row_.append((x0 + u * half + 0.012 * (1 - t) * math.sin(3 * t + 1), y - 0.040 - fold - 0.010 * (1 - u * u), z + 0.018 * (1 - t) * math.cos(u * 3.1)))
        grid.append(row_)
    p.add(surface(grid, "fabric_oat", 2, back="same", thick=0.003, name="apron"))
    p.add(tube([(x0 - 0.028, y - 0.040, 0.752), (x0 - 0.010, y - 0.050, 0.800), (x0, y - 0.052, 0.816), (x0 + 0.010, y - 0.050, 0.800), (x0 + 0.028, y - 0.040, 0.752)], 0.0045, 5 if f else 3, "fabric_oat", 2, name="loop"))
    if f:
        p.add(tube([(x0 - 0.050, y - 0.066, 0.330), (x0 - 0.047, y - 0.066, 0.440)], 0.0036, 6, "enamel_tomato", name="pencil"))
    heights = (0.250, 0.330, 0.402) if f else (0.250, 0.402)
    p.add(surface([[(x0 - 0.105 + 0.105 * k, y - 0.074 - 0.004 * math.sin(k * 2.2), z) for k in range(3)] for z in heights], "fabric_oat", 2, back="same", thick=0.002, name="pocket"))
    # and a key with a wooden tag, for a door nobody can find
    if f:
        p.add([tube([(-0.255 + s * 0.002, y - 0.058, 0.812), (-0.255 + s * 0.008, y - 0.056, 0.760), (-0.255 + s * 0.001, y - 0.054, 0.720)], 0.0012, 3, "fabric_cocoa", name="string") for s in (-1, 1)])
    p.add(block((-0.275, -0.235), (y - 0.058, y - 0.050), (0.640, 0.722), "wood_pine", 0, 0.004 if f else 0, name="tag"))
    p.colours({"board": "milk", "apron": "oat"})
    p.closeup(at=(0.085, y, 0.62), distance=0.95, yaw=-24, pitch=6)


@piece("wall_calendar", group="building", size=(0.24, 0.36, 0.026), tris=(420, 120), stands="hung", loops=0.2)
def wall_calendar(p):
    """A block to tear off, on a card with a ship. Day and season are written by the game: socket `day` lies on the paper."""
    f, back = p.near, p.d.wall
    p.add(plate(rect((-0.12, 0.12), (0.0, 0.36), 0.008, 2), 0.004, "y", back - 0.004, "card", 0, hide=("back",), name="card").paint(slot=0))
    y = back - 0.0046
    # sky, sea, and a boat on it
    p.add(decal([(-0.108, y, 0.236), (0.108, y, 0.236), (0.108, y, 0.346), (-0.108, y, 0.346)], "front", "enamel_sky", name="sky"),
          decal([(-0.108, y - 0.0003, 0.206), (0.108, y - 0.0003, 0.206), (0.108, y - 0.0003, 0.256), (-0.108, y - 0.0003, 0.256)], "front", "enamel_teal", name="sea"))
    # the boat is what one sees of it from the door
    p.add(decal([(-0.034, y - 0.0006, 0.254), (-0.024, y - 0.0006, 0.240), (0.030, y - 0.0006, 0.240), (0.042, y - 0.0006, 0.256)], "front", "enamel_tomato", name="hull"),
          decal([(0.002, y - 0.0006, 0.260), (0.002, y - 0.0006, 0.330), (-0.030, y - 0.0006, 0.264)][::-1], "front", "enamel_milk", name="sail"),
          decal([(0.006, y - 0.0006, 0.262), (0.036, y - 0.0006, 0.266), (0.006, y - 0.0006, 0.318)], "front", "enamel_milk", name="sail"))
    if f:
        p.add(screws([(0, back - 0.004, 0.351)], "front", 0.004, "brass"))
    # the block, a season thick
    p.add(block((-0.078, 0.078), (back - 0.022, back - 0.004), (0.030, 0.190), "paper", 0, 0.0015 if f else 0, ["front"], hide="back", name="block"),
          block((-0.080, 0.080), (back - 0.024, back - 0.004), (0.182, 0.197), "brass", 0, 0.002 if f else 0, ["front"], hide="back", name="clasp"))
    if f:                                          # the last page was not torn off quite cleanly
        p.add(decal([(-0.078, back - 0.0226, 0.176), (-0.030, back - 0.0226, 0.171), (0.020, back - 0.0226, 0.178), (0.078, back - 0.0226, 0.174), (0.078, back - 0.0226, 0.182), (-0.078, back - 0.0226, 0.182)], "front", "card", name="stub"))
    p.socket("day", (0, back - 0.0225, 0.100))
    p.closeup(at=(0, back, 0.17), distance=0.55, yaw=-22, pitch=8)


@piece("notice_board", group="building", size=(0.90, 0.62, 0.026), tris=(14000, 260), stands="hung", loops=0.2)
def notice_board(p):
    """Cork in an oak frame. What is pinned here is the business of whoever works in the back room, and all of it is true: the
    rent as in src/data/economy.ts, the sea as in src/audio/town.ts, the van as in src/sim/state/orders.ts."""
    f, back = p.near, p.d.wall
    y = back - 0.012
    p.add(block((-0.43, 0.43), (y, back), (0.02, 0.60), "cork", 0, hide="back left right top bottom", name="cork"),
          frame((-0.422, 0.422), (0.028, 0.592), [(0.0, 0.0), (0.028, 0.0), (0.028, 0.026, 0.006), (0.0, 0.026, 0.004)] if f else [(0, 0), (0.028, 0), (0.028, 0.026), (0, 0.026)], "y", "wood_oak", name="frame").at(0, back, 0))

    def sheet(x, z, w, h, turn, mat, slot=0, curl=0.012):
        grid = [[(u * w, -(curl * max(0, -v - 0.1) ** 2 * (1 + 0.6 * u)), v * h) for u in (-0.5, 0, 0.5)] for v in (-0.5, -0.2, 0.15, 0.5)] if f else [[(u * w, 0, v * h) for u in (-0.5, 0.5)] for v in (-0.5, 0.5)]
        p.add(surface(grid, mat, slot, name="sheet").turn("y", turn).at(x, y - 0.0012, z))
        if f:
            p.add(ball(0.0062, (x + 0.004, y - 0.0035, z + h * 0.42), 7, 4, "enamel_tomato" if slot == 0 else "brass", name="pin"))
    papers = [
        # x, z, width, height, turn, material, slot, then the lines: words, how far from the middle, height of the capitals, face
        (-0.262, 0.336, 0.262, 0.306, -2.2, "paper", 0, [
            ("RENT", 0.096, 0.023, "caprasimo"), ("Sunday evening,", 0.050, 0.0145, "hand"), ("after the count.", 0.022, 0.0145, "hand"),
            ("These two rooms: sixty.", -0.018, 0.0145, "hand"), ("More rooms, more rent.", -0.046, 0.0145, "hand"), ("(Not to Bram.)", -0.100, 0.0130, "hand")]),
        (0.032, 0.434, 0.236, 0.230, 2.4, "label_paper", 0, [
            ("For you, dear", 0.062, 0.0185, "hand"), ("Eye height sells.", 0.018, 0.0145, "hand"), ("Nobody buys in the dark.", -0.010, 0.0145, "hand"),
            ("Cat on the sill:", -0.050, 0.0145, "hand"), ("everybody has been.", -0.078, 0.0145, "hand")]),
        (0.300, 0.326, 0.212, 0.276, 1.2, "label_paper", 1, [
            ("TIDES", 0.080, 0.021, "caprasimo"), ("You hear the sea", 0.034, 0.0145, "hand"), ("before seven, and", 0.006, 0.0145, "hand"),
            ("when we have shut.", -0.022, 0.0145, "hand"), ("Noon is for gulls.", -0.078, 0.0145, "hand")]),
        (0.030, 0.170, 0.222, 0.182, -3.0, "label_paper", 2, [
            ("Order by night,", 0.040, 0.0145, "hand"), ("it is here at eight.", 0.012, 0.0145, "hand"), ("Under fifteen, the van", -0.030, 0.0145, "hand"), ("costs one fifty.", -0.058, 0.0145, "hand")]),
    ]
    for x, z, w, h, turn, mat, slot, lines in papers:
        sheet(x, z, w, h, turn, mat, slot)
        if f:
            for words, up, high, face in lines:
                p.add(letters(words, 0, up, 0, high, "paint_sign", face=face, fine=0.014).turn("y", turn).at(x, y - 0.0022, z))
    p.colours({"tides": "ice", "note": "paper"})
    p.closeup(at=(-0.05, y, 0.36), distance=0.8, yaw=-18, pitch=6)
