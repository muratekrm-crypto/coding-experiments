"""The old master's corner: from here he sees the engine, the door and whoever works.

Everything is within reach of one arm, and everything has been mended by him, except the cushion,
which is hers.
"""
from shop.things_parts import *
from shop.things_bench import tag
from shop.building_plan import RIGHT_WALL



def coat() -> Shape:
    """A heavy jacket on a nail by its loop; it has kept the shape of the shoulders."""
    a = np.linspace(0, 2 * np.pi, 19)[:-1]
    #        height below nail, half width, depth, how deep the folds are
    rows = [(0.035, 0.045, 0.03, 0.0), (0.075, 0.075, 0.048, 0.1), (0.115, 0.15, 0.06, 0.1), (0.17, 0.2, 0.075, 0.1),
            (0.3, 0.205, 0.085, 0.15), (0.46, 0.2, 0.08, 0.2), (0.62, 0.21, 0.082, 0.24), (0.78, 0.228, 0.09, 0.28),
            (0.8, 0.224, 0.086, 0.28)]
    ring_ = []
    for h, w, d, f in rows:
        k = 1 + f * np.cos(a * 5 + h * 2.2) * 0.8
        ring_.append(
            np.stack([
                np.cos(a) * w * (1 + 0.12 * f * np.cos(a * 7)) + 0.012 * np.sin(h * 6), 0.012 + np.maximum(0,
                                                                                                           np.sin(a) * d * k + d * 0.62),
                np.full(len(a), h) + 0.012 * np.sin(a * 2 + 1) * (h > 0.7)
            ], 1))
    body = Shape.grid(np.stack(ring_), False, True)
    if (body.face_vectors() * (body.face_centres() - [0, 0.04, 0.4])).sum() < 0:
        body._turn_inside_out()
    parts = [body.smooth(75).project(grain='z')]
    for s in (-1, 1):
        parts.append(
            limb([(s * 0.13, 0.055, 0.135), (s * 0.205, 0.062, 0.2), (s * 0.238, 0.066, 0.36), (s * 0.222, 0.085, 0.52),
                  (s * 0.236, 0.075, 0.67)], [(0.045, 0.052), (0.062, 0.06), (0.052, 0.05), (0.056, 0.048), (0.05, 0.042), (0.052, 0.046)],
                 9))
    collar = [
        cut_out(np.array([(0.004, -0.045), (0.085, -0.1), (0.105, -0.17), (0.04, -0.15), (0.0, -0.21)]) * [s, 1], 0.012, 0.004,
                back=False).turn(x=-6).move(0, 0.083, 0.0) for s in (-1, 1)
    ]
    dark = [face(stroke([(0.0, -0.22), (0.006, -0.48), (-0.004, -0.77)], 0.008), 0.0)]
    cloth = join(*parts).material('felt', 'felt_brown').paint('dirt', between('z', 0.6, 2, 0.4) * 0.5)
    lapel = join(collar).material('vinyl', 'brown')
    find = tree(cloth).ray_cast

    def drape(shape, off):
        shape.v = np.array([[p[0], (find((p[0], 1, p[2]), (0, -1, 0))[0] or (0, 0.05, 0))[1] + off + p[1], p[2]] for p in shape.v.tolist()])
        return shape

    opening = drape(join(dark).dense(0.05), 0.0015).material('felt', 'charcoal')
    buttons = [
        spun([(0.0135, 0), (0.012, 0.005), (0, 0.004)], 7).move(0.024, (find((0.024, 1, h), (0, -1, 0))[0])[1],
                                                                   h).material('bakelite', 'bakelite_brown') for h in (0.3, 0.42, 0.66)
    ]
    pocket = drape(cut_out([(-0.15, -0.55), (-0.055, -0.565), (-0.055, -0.6), (-0.15, -0.59)], 0.006, 0.002, back=False).dense(0.04),
                   0.0).material('felt', 'felt_brown')
    loop = wire([(-0.02, 0.05, 0.05), (0, 0.028, 0.0), (0.02, 0.05, 0.05)], 0.004, 4).material('rope', 'charcoal')
    return join(cloth, lapel, opening, *buttons, pocket, loop, nail(0.05).move(0, 0, 0.004)).wear(bare=0.2)


def tea_glass(full=0.7) -> Thing:
    """Thin-waisted, on a saucer with a gold line; the spoon lies across, the sugar waits."""
    line = [(0.0, 0.004), (0.0165, 0.004), (0.021, 0.012), (0.0155, 0.036), (0.0145, 0.042), (0.017, 0.056), (0.0225, 0.077),
            (0.021, 0.077), (0.0155, 0.056), (0.013, 0.042), (0.014, 0.036), (0.0185, 0.013), (0.0, 0.009)]
    glass = spun(line, 18).smooth(80).material('lens', 'white')
    top = 0.009 + 0.066 * full
    tea = spun([(0, 0.0095), (0.0175, 0.0135), (0.013, 0.037), (0.0125, 0.042), (0.0142, min(top, 0.055)), (0, min(top, 0.055))],
                  18).smooth(70).material('resin', 'tea')
    saucer = spun([(0, 0.0015), (0.02, 0.0), (0.026, 0.002), (0.045, 0.0095), (0.0465, 0.0115), (0.043, 0.0115), (0.026, 0.0055),
                      (0, 0.0045)], 16).smooth(60).material('porcelain', 'white')
    line_ = cut_out(disc(0.0425, 16), 0.0006, 0, [disc(0.0395, 16)], back=False).move(0, 0.0109, 0).material('enamel', 'tomato')
    spoon = join(wire([(-0.034, 0.0128, 0.024), (0.03, 0.0136, 0.029)], 0.0017, 4),
                 ball(0.0068, 7, wobble=0).scale(1.35, 0.42, 1).move(-0.039, 0.0105, 0.0236)).material('steel', 'chrome')
    return Thing(join(saucer, line_, spoon), glass=(glass, {'draw': 'glass'}), tea=tea)


def sugar(seed=0) -> Shape:
    return brick(0.0145, 0.0115, 0.0145, 0.0022, seed=seed).material('paper', 'white').wear(bare=0, dirt=0.3)


def stool() -> Shape:
    """Moulded plastic with a woven pattern: the seat of the whole street. One foot has been bitten."""
    half, high = 0.165, 0.44
    top = cut_out(rounded(rect(half * 2, half * 2, 0.0), 0.04, 2), 0.026, 0.008, back=False).move(0, high - 0.026, 0)
    weave = [
        face(rect(0.034, 0.013, 0.0), 0).turn(y=90 * ((i + j) % 2)).move((i - 3) * 0.041, high + 0.0008, (j - 3) * 0.041)
        for i in range(7)
        for j in range(7)
    ]
    legs = []
    for sx in (-1, 1):
        for sz in (-1, 1):
            q = np.array([(0, 0), (0.062, 0), (0.062, 0.011), (0.011, 0.011), (0.011, 0.062), (0, 0.062)]) * [-sx, sz]
            legs.append(
                sweep(q, Curve(np.array([(sx * (half + 0.028), 0, sz * (half + 0.028)), (sx * half, high - 0.012, sz * half)])),
                      up=(0, 0, 1), size=lambda t: 0.75 + 0.3 * t, step=1, caps=True, edge=0))
    skirts = [brick(half * 2 - 0.1, 0.055, 0.01, 0.003, open_=('y', )).move(0, high - 0.075, s * (half + 0.002)) for s in (-1, 1)]
    skirts += [k.copy().turn(y=90) for k in skirts]
    ring_ = [brick(half * 2 - 0.02, 0.022, 0.01, 0.003).move(0, 0.16, s * (half + 0.016)).turn(y=k) for s in (-1, 1) for k in (0, 90)]
    return join(
        join(top, *legs, *skirts, *ring_).material('bakelite', 'sanayi_blue', -0.3),
        join(weave).material('bakelite', 'navy', -0.4)).wear(bare=0.2, dirt=1.2)


def backgammon() -> Shape:
    """Folded up between two afternoons. Vahit can't see the dice, Sabri can't hear them."""
    half = [
        cut_out(rounded(rect(0.4, 0.21, 0.0), 0.008, 1), 0.036, 0.003).move(0, y, 0).material('wood', c, 0.3)
        for y, c in ((0, 'walnut'), (0.0375, 'walnut'))
    ]
    line = cut_out(rect(0.36, 0.17, 0.0), 0.0012, 0, [rect(0.346, 0.156, 0.0)], back=False).move(0, 0.0735, 0).material('wood', 'pine')
    star_ = face(star(0.055, 0.022, 8), 0.0745).material('wood', 'pine')
    clasp = [
        spun([(0.007, 0), (0.007, 0.006), (0, 0.007)], 6).aim('z').move(x, 0.038, 0.105).material('brass', 'brass')
        for x in (-0.11, 0.11)
    ]
    return join(*half, line, star_, *clasp)


def dice() -> Shape:
    a = brick(0.012, 0.012, 0.012, 0.002)
    pips = [face(disc(0.0013, 5, q), 0.0123) for q in ((0, 0), (-0.003, -0.003), (0.003, 0.003))]
    one = join(a.material('bakelite', 'cream'), join(pips).material('paint', 'oil_black').wear(bare=0))
    return join(one, one.copy().turn(y=35).move(0.027, 0, 0.012))


def straw_seat(half: float, high: float, seed=1) -> Shape:
    """Ropes of straw run round the frame from the edge to the middle, so four triangles meet there. It has taken his shape."""
    count, sides = 6, []
    for side in range(4):
        rows = [[(x * (half - 0.012), high - low - 0.002 * (1 - x * x), half + out) for x in np.linspace(-1, 1, 5)]
                for low, out in ((0.03, -0.005), (0.021, 0.002), (0.012, -0.002), (0.004, 0.002))]
        for k in range(count * 2 + 1):
            d = half * (1 - k / (count * 2)) + 0.0006
            dip = -0.02 * max(0, 1 - d / half)**0.8 + (0.0036 if k % 2 else -0.0014)
            rows.append([(x * d, high + dip - 0.0025 * (1 - x * x) * d / half, d) for x in np.linspace(-1, 1, 5)])
        s = Shape.grid((np.array(rows) @ rotation(y=90 * side).T)).smooth(65).material('rope', 'pine')
        band = np.repeat(np.arange(len(rows) - 1), 4)
        s.material('rope', 'beige', where=lambda c, n, b=band, k=side: np.isin(b // 2, (3 + k % 2, 6)))
        sides.append(s)
    whole = join(sides)
    if whole.face_normals()[:, 1].mean() < 0:
        whole._turn_inside_out()
    return whole


def chair(seat=0.25) -> Shape:
    """Low, with a straw seat: made for a tea house, and carried here on somebody's head. One back leg is
    held by eleven turns of wire, and one rung is the handle of a hammer."""
    half, parts = 0.19, []
    legs = {(-1, -1): seat + 0.035, (1, -1): seat + 0.03, (-1, 1): 0.68, (1, 1): 0.665}
    foot, head = {}, {}
    for (x, z), tall in legs.items():
        foot[x, z] = np.array([x * (half + 0.02), 0, z * (half + 0.012) + (0.02 if z > 0 else 0)])
        head[x, z] = np.array([x * (half - 0.004), tall, z * (half - 0.004) + (0.07 if z > 0 else 0)])
        knee = np.array([x * (half - 0.004), seat, z * (half - 0.004)])
        line = spline([foot[x, z], (foot[x, z] + knee) / 2 + [0.003 * x, 0, 0], knee, head[x, z]] if z > 0 else [foot[x, z], (foot[x, z] + head[x, z]) / 2, head[x, z]])
        parts.append(sweep(disc(0.018, 7), line, size=lambda t: 0.88 + 0.24 * np.sin(np.clip(t * 1.1, 0, 1) * np.pi) - 0.14 * (t > 0.96), step=0.09, edge=0.005))

    def on(x, z, y):
        a, b = foot[x, z], np.array([x * (half - 0.004), seat, z * (half - 0.004)]) if y <= seat else head[x, z]
        if y > seat:
            a = np.array([x * (half - 0.004), seat, z * (half - 0.004)])
        return a + (b - a) * (y - a[1]) / (b[1] - a[1])

    for a, b, y, r in (((-1, -1), (1, -1), 0.09, 0.0095), ((-1, 1), (1, 1), 0.12, 0.009), ((-1, -1), (-1, 1), 0.075, 0.009), ((1, -1), (1, 1), 0.105, 0.0095),
                       ((-1, -1), (-1, 1), 0.16, 0.009)):
        p, q = on(*a, y), on(*b, y + 0.004)
        parts.append(tube(spline([p, (p + q) / 2 - [0, 0.002, 0], q]), r, sides=6, step=0.2))
    wood = join(parts).material('wood', 'walnut')
    wood.paint('bare', between('y', 0.085, 0.11, 0.02) * near((0, 0.09, -0.2), 0.16) * 0.9)
    p, q = on(1, -1, 0.17), on(1, 1, 0.172)
    new = limb([p, (p * 2 + q) / 3, (p + q) / 2, (p + q * 2) / 3, q], [(0.013, 0.01), (0.016, 0.012), (0.014, 0.011), (0.0165, 0.012), (0.012, 0.01)], 7, ('wood', 'pine'))
    slats = []
    for y, h, bow in ((0.42, 0.04, 0.012), (0.545, 0.055, 0.016)):
        a, b = on(-1, 1, y), on(1, 1, y)
        slats.append(sweep(rounded(rect(0.011, h, 0), 0.004, 1), spline([a, (a + b) / 2 + [0, 0.004, bow], b]), up='y', step=0.1, edge=0.002))
    slats = join(slats).material('wood', 'walnut').paint('bare', near((0, 0.57, 0.25), 0.13) * 0.9)
    a, b = on(-1, 1, 0.292), on(-1, 1, 0.336)
    turns = np.linspace(0, 1, 11 * 6 + 1)
    way = (b - a) / np.linalg.norm(b - a)
    side, front = np.array([1.0, 0, 0]), np.cross(way, [1.0, 0, 0])
    coil = a + np.outer(turns, b - a) + 0.021 * (np.outer(np.cos(turns * 11 * 2 * np.pi), side) + np.outer(np.sin(turns * 11 * 2 * np.pi), front))
    wound = tube(Curve(coil), 0.0024, sides=3, step=1, angle=70)
    twist = wire([coil[-1], coil[-1] + [0.012, 0.004, 0.006], coil[-1] + [0.02, -0.006, 0.01]], 0.003, 4)
    return join(wood, new, slats, straw_seat(half, seat), join(wound, twist).material('brass', 'copper'))


def cushion_of_hers() -> Shape:
    """Knitted by Melek from what was left over: colours that argue, and a tassel at every corner. Sat flat on the left."""
    s = cushion(0.37, 0.36, 0.085, piping=0, points=9, seed=3).material('knit', 'tomato')
    for i, colour in enumerate(('turquoise', 'mustard', 'purple', 'wool_cream', 'green', 'tomato', 'turquoise', 'pink')):
        low = -0.185 + i * 0.0465
        s.material('knit', colour, where=lambda p, n, a=low: p[:, 0] + 0.012 * np.sin(p[:, 2] * 60) > a)
    s.warp(lambda p: p - np.outer(np.clip(p[:, 1], 0, None) * 0.45 * np.exp(-((p[:, 0] + 0.05)**2 + (p[:, 2] - 0.02)**2) / 0.016), [0, 1, 0]))
    tassels = []
    for i, (x, z) in enumerate(((1, 1), (1, -1), (-1, 1), (-1, -1))):
        c = ('mustard', 'turquoise', 'pink', 'mustard')[i]
        a = np.array([x * 0.176, 0.04, z * 0.171])
        way = np.array([x * 0.7, 0, z * 0.7])
        tassels.append(limb([a, a + way * 0.02 - [0, 0.004, 0], a + way * 0.032 - [0, 0.014, 0], a + way * 0.055 - [0, 0.034, 0]],
                            [0.006, 0.011, 0.007, (0.014, 0.01)], 6, ('knit', c)))
    return join(s, *tassels).wear(bare=0)


def table() -> Shape:
    """A low table he made from what the tiler left: six tiles in a frame. The short leg stands on a folded matchbox."""
    high, w, d = 0.47, 0.5, 0.4
    parts = [brick(w, 0.045, 0.03, 0.006, (3, 0, 0), wobble=0.002, seed=i).move(0, high - 0.045, s * (d / 2 - 0.015)) for i, s in enumerate((-1, 1))]
    parts += [brick(0.03, 0.045, d - 0.06, 0.006, (0, 0, 2), wobble=0.002, seed=i).move(s * (w / 2 - 0.015), high - 0.045, 0) for i, s in enumerate((-1, 1))]
    for i, (x, z) in enumerate(((1, 1), (1, -1), (-1, -1), (-1, 1))):
        short = 0.012 if i == 3 else 0
        leg = brick(0.036, high - 0.03 - short, 0.036, 0.006, (0, 2, 0), seed=i, open_=('y',)).taper(0.8, 'y').turn(x=z * 1.5, z=-x * 2.0)
        parts.append(leg.move(x * (w / 2 - 0.034), short, z * (d / 2 - 0.034)))
    parts.append(brick(w - 0.09, 0.016, d - 0.09, 0.004, (2, 0, 2), wobble=0.003).move(0, 0.13, 0))
    wood = join(parts).material('wood_painted', 'green_dark').wear(bare=1.7)
    tiles = []
    for i in range(3):
        for j in range(2):
            colour = (('turquoise', 'cream'), ('tile_blue', 'turquoise'), ('turquoise', 'turquoise'))[i][j]
            tiles.append(brick(0.142, 0.012, 0.164, 0.003, seed=i * 2 + j).turn(y=(0.8, -0.6, 0.3)[i]).move((i - 1) * 0.1462, high - 0.0135 + 0.001 * ((i + j) % 2), (j - 0.5) * 0.168).material('tile', colour))
    bed = brick(w - 0.05, 0.012, d - 0.05, 0).move(0, high - 0.026, 0).material('plaster', 'grey_warm')
    flower = [face(np.array([(np.cos(a) * r, np.sin(a) * r) for a, r in zip(np.arange(16) / 16 * 2 * np.pi, np.resize((0.034, 0.05, 0.034, 0.015), 16))]), 0).move(0, high - 0.0003, -0.084).material('tile', 'tomato'),
              face(disc(0.011, 8), 0.0005).move(0, high - 0.0003, -0.084).material('tile', 'mustard')]
    flower = [f.move(-0.1462, 0.0012, 0.168) for f in flower]
    box_ = brick(0.055, 0.0125, 0.036, 0.002).move(-(w / 2 - 0.024), 0, d / 2 - 0.02).turn(y=0).material('cardboard', 'mustard')
    return join(wood, bed, *tiles, *flower, box_).paint('wet', near((0.08, high, 0.05), 0.05) * patchy(0.03, 0.5, 3) * 0.6)


def chalk_stick() -> Shape:
    """What he says he writes, since he can't hear the answer. Half a stick, ground slanted."""
    s = spun([(0, 0), (0.0055, 0.0008), (0.0062, 0.004), (0.006, 0.042), (0.0035, 0.047), (0, 0.0475)], 10, wobble=0.0004).turn(z=90).stand()
    crumbs = [ball(r, 5, wobble=0).move(x, 0, z) for r, x, z in ((0.0014, 0.01, 0.012), (0.001, -0.03, 0.014), (0.0017, -0.052, -0.006))]
    return join(s, *crumbs).material('plaster', 'chalk').wear(bare=0, dirt=0.4)


def scribbler() -> Thing:
    """His machine: it writes down what an engine says. A drawer for a box, the arm of a sewing machine, the
    key of a cash register, and a till roll that feeds over a rolling pin. The first of its kind, and it works."""
    w, h, d = 0.25, 0.085, 0.16
    case = brick(w, h, d, 0.006, (3, 1, 2), wobble=0.002, seed=4).move(0, 0.013, 0).material('wood', 'walnut', 0.3)
    case.paint('bare', near((-0.1, h, 0.08), 0.05))
    corners = [brick(0.018, 0.03, 0.018, 0.002).move(x * (w / 2 - 0.006), 0.0125 + y, z * (d / 2 - 0.006)) for x in (-1, 1) for z in (-1, 1) for y in (0.0, h - 0.029)]
    feet = [spun([(0, 0), (0.013, 0), (0.015, 0.012), (0.011, 0.014), (0, 0.014)], 9).move(x, 0, z).material('rubber', 'rubber') for x in (-0.095, 0.095) for z in (-0.055, 0.055)]
    top = h + 0.013
    # The roll stands between two cheeks at the back.
    cheeks = [cut_out([(-0.03, 0), (0.03, 0), (0.026, 0.05), (0.012, 0.075), (-0.012, 0.075), (-0.026, 0.05)], 0.006, 0.0015).aim('x').turn(x=0).move(x, top, -0.042) for x in (-0.108, -0.036)]
    axle = wire([(-0.118, top + 0.055, -0.042), (-0.024, top + 0.055, -0.042)], 0.0045, 6).material('brass', 'brass')
    roll = join(spun([(0.0, 0), (0.034, 0), (0.0345, 0.056), (0, 0.056)], 18, wobble=0.0006).material('paper', 'paper'),
                spun([(0.0105, 0.0564), (0.0, 0.0564)], 9).material('cardboard', 'card'), spun([(0.0105, 0.0), (0.0, 0.0004)][::-1], 9).turn(x=180).material('cardboard', 'card'))
    roll.turn(z=-90).move(-0.099, top + 0.055, -0.042)
    pin = spun([(0, 0), (0.008, 0), (0.008, 0.008), (0.016, 0.011), (0.016, 0.071), (0.008, 0.074), (0.008, 0.082), (0, 0.082)], 12).turn(z=-90).move(-0.112, top + 0.026, 0.036).material('wood', 'pine')
    post = [brick(0.01, 0.034, 0.02, 0.002).move(x, top - 0.001, 0.036).material('brass', 'brass') for x in (-0.115, -0.027)]
    # The paper: over the pin, down in front, and curling on.
    side = spline([(0, top + 0.089, -0.04), (0, top + 0.068, 0.0), (0, top + 0.0445, 0.034), (0, top + 0.026, 0.0565), (0, top + 0.001, 0.0885), (0, 0.055, 0.097), (0, 0.012, 0.11), (0, 0.0045, 0.145), (0, 0.02, 0.182), (0, 0.045, 0.186)])
    t = np.linspace(0, 1, 24)
    line = side.at(t)
    strip = Shape.grid(np.stack([line + [x, 0, 0] for x in (-0.099, -0.071, -0.043)]))
    showing(strip, (0, 1, 0.4))
    strip = strip.smooth(70).project().thicken(0.0008).material('paper', 'paper')
    beat = []
    for i in range(46):
        k = 0.36 + i / 45 * 0.6
        q, way = side.at([k])[0], side.tangent([k])[0]
        up = np.cross(way, [1, 0, 0])
        up = up if up[1] + up[2] * 0.4 > 0 else -up
        jump = (0.0012, -0.0015, 0.0135 if i % 12 != 6 else 0.004, -0.009)[i % 4]
        beat.append(q + up * 0.0013 + [-0.071 + jump, 0, 0])
    pen = ribbon(beat, 0.0014).material('paper', 'carbon_blue')
    # The arm of the sewing machine, gold flowers and all.
    arm = lump(0.01, ('enamel', 'oil_black'))
    arm.add(slab(0.07, 0.02, 0.05, 0.008).move(0.07, 0, 0)).add(rod((0.075, 0.01, 0), (0.07, 0.085, 0), 0.02, 0.016), r=0.02)
    arm.add(rod((0.07, 0.085, 0), (-0.045, 0.092, 0.0), 0.017, 0.012), r=0.02).add(rod((-0.045, 0.1, 0), (-0.045, 0.06, 0), 0.013, 0.011), r=0.01)
    arm = arm.shape(420).move(0.02, top, 0.03)
    gold = [ribbon([(0.02 + x, top + 0.0945 + y, 0.03 + z) for x, y, z in ((0.03, 0.006, 0.017), (0.0, 0.0065, 0.0165), (-0.03, 0.0045, 0.0145))], 0.002),
            *[ribbon([(0.088 + 0.006 * np.cos(a) , top + 0.05 + 0.011 * np.sin(a), 0.0505 - 0.02 * (0.2 + 0.3 * (np.sin(a) + 1)) * 0.12) for a in np.linspace(k, k + 2.2, 5)], 0.0018) for k in (0.3, 3.4)]]
    gold = [g.material('brass', 'brass') for g in gold]
    wheel = join(lathe([(0.026, 0), (0.034, 0.003), (0.034, 0.01), (0.026, 0.013)], 0, 16, closed=True, wobble=0),
                 spun([(0, 0), (0.0095, 0), (0.0095, 0.013), (0.0, 0.016)], 9), *[brick(0.0185, 0.007, 0.007, 0.001).move(0.0175, 0.003, 0).turn(y=k * 120) for k in range(3)])
    wheel.material('chrome', 'chrome').turn(z=-90).move(0.108, top + 0.083, 0.03)
    needle = join(wire([(-0.025, top + 0.066, 0.03), (-0.025, top + 0.035, 0.034)], 0.0022, 5).material('steel', 'steel'),
                  spun([(0.006, 0), (0.006, 0.012), (0.0035, 0.016), (0, 0.016)], 7).move(-0.025, top + 0.05, 0.032).material('brass', 'brass'))
    needle.move(-0.046, 0, 0)
    reach = wire([(-0.025, top + 0.061, 0.03), (-0.071, top + 0.064, 0.032)], 0.0032, 5).material('steel', 'steel')
    # The switch: 1 lira 50 means on.
    key = join(spun([(0, 0), (0.0135, 0), (0.0145, 0.004), (0.013, 0.007), (0, 0.0062)], 14).smooth(40).material('bakelite', 'cream'),
               write('150', 0.0085, 0.0013, 3).move(0, 0.0074, 0).material('paint', 'ink'))
    stem = wire([(0.093, 0.05, 0.078), (0.093, 0.052, 0.1), (0.093, 0.066, 0.108)], 0.0032, 5).material('steel', 'zinc')
    slot = face(rect(0.012, 0.034, 0.0), 0).aim('z').move(0.093, 0.055, 0.0808).material('wood', 'soot')
    name = join(face(rect(0.07, 0.022, 0.0), 0).material('enamel', 'cream'), write('YAZAR', 0.012, 0.0017, 2).move(0, 0.0004, 0).material('paint', 'tomato')).aim('z').move(0.02, 0.06, 0.081)
    lead = wire([(0.12, 0.03, -0.03), (0.16, 0.012, -0.03), (0.17, 0.007, 0.03), (0.155, 0.007, 0.07)], 0.0042, 5, 'soft').material('rubber', 'wire_red')
    clip = join(cut_out([(-0.007, -0.02), (0.007, -0.02), (0.006, 0.01), (0.009, 0.032), (-0.009, 0.032), (-0.006, 0.01)], 0.007, 0.002), spun([(0.0045, 0), (0.0045, 0.012), (0, 0.012)], 6).move(0, 0, 0)).material('steel', 'zinc')
    clip.turn(y=20).move(0.149, 0.0012, 0.092)
    body = join(case, join(*corners).material('brass', 'brass'), *feet, join(*cheeks).material('wood', 'oak'), axle, *post, arm, *gold, stem, slot, name, lead, clip)
    return Thing(body, roll=roll, drum=pin, paper=join(strip, pen), wheel=wheel, needle=join(needle, reach), key=key.turn(x=35).move(0.093, 0.066, 0.108))


def ribbon(points, wide: float) -> Shape:
    """A line drawn on something round: flat, and looking the way the points bulge."""
    p = np.asarray(points, float)
    way = np.gradient(p, axis=0)
    way /= np.maximum(np.linalg.norm(way, axis=1, keepdims=True), 1e-9)
    out = np.tile([0.0, 1.0, 0.45], (len(p), 1))
    side = np.cross(way, out)
    side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-9)
    s = Shape.grid(np.stack([p - side * wide / 2, p + side * wide / 2]))
    return showing(s, (0, 1, 0.45)).project().wear(bare=0)


def scarf() -> Shape:
    """Hers too. It hangs over the same nail, because she put it there and he goes without."""
    parts = []
    for x, long, w in ((-0.03, 0.62, 0.06), (0.035, 0.5, 0.055)):
        z = np.linspace(0, long, 12)
        u = np.linspace(-1, 1, 6)
        g = np.array([[(x + a * w * min(1, 0.45 + q * 2) + 0.012 * np.sin(q * 6), 0.105 * min(1, q * 7) + 0.012 + 0.008 * np.cos(a * 4 + q * 5) - 0.02 * abs(a), q) for q in z] for a in u])
        s = Shape.grid(g)
        showing(s, (0, 1, 0))
        s = s.smooth(75).project().thicken(0.007).material('knit', 'mustard')
        for low, colour in ((0.12, 'turquoise'), (0.2, 'tomato'), (0.26, 'purple'), (0.36, 'mustard'), (0.44, 'green'), (0.52, 'pink')):
            s.material('knit', colour, where=lambda p, n, a=low: p[:, 2] > a)
        parts.append(s)
        for i in range(5):
            a = np.array([x + (i - 2) * w * 0.42 + 0.012 * np.sin(long * 6), 0.108 + 0.008 * np.cos((i - 2) * 1.7 + long * 5), long - 0.004])
            parts.append(limb([a, a + [0.002 * (i - 2), -0.004, 0.05]], [0.005, 0.0035], 4, ('knit', 'mustard')))
    return join(parts).wear(bare=0)


def build(things: Pack, small: Pack) -> None:
    region = things.add('sabri')
    x, z, k = 1.95, 0.6, 42
    y = float(ground(x, z)[0])
    seat = small.add('sit:sabri', None, at=(x, y + 0.28, z), turn=(0, k, 0))
    seat.add('sabri_chair', chair(), at=(0, -0.28, 0), solid=True)
    seat.add('take:cushion', cushion_of_hers(), at=(0.0, -0.043, -0.005), turn=(0, 7, 0))

    tx, tz, tk = 2.5, 0.92, -8
    ty = float(ground(tx, tz)[0])
    stood(things, 'sabri-table', table(), region, tx, tz, -90 + tk, solid=True)
    place = Spot((tx, ty + 0.4705, tz), -90 + tk)
    place.put(small, 'scribbler', scribbler(), None, 0.095, 0.0, -0.06, -12)
    place.put(small, 'take:tea_glass', tea_glass(0.45), None, -0.16, 0.0005, 0.08, 20)
    small.add('take:sugar', join(sugar(1).turn(y=20), sugar(2).turn(y=-15).move(0.013, 0, 0.012)), at=place.at(-0.128, 0.0105, 0.1))
    place.put(small, 'take:chalk', chalk_stick(), None, -0.06, 0.0005, 0.155, 24)
    place.put(small, 'take:backgammon', backgammon(), None, 0.0, -0.324, 0.0, 3)
    place.put(small, 'take:dice', dice(), None, -0.02, -0.249, 0.05, 20)

    sx, sz = 2.5, 1.412
    seat = small.add('sit:guest', None, at=(sx, float(ground(sx, sz)[0]) + 0.44, sz), turn=(0, 58, 0))
    seat.add('guest_stool', stool(), at=(0, -0.44, 0), solid=True)
    hung(things, 'sabri-coat', coat(), region, RIGHT_WALL, 1.2, 1.76, 0.009, 2)
    hung(things, 'sabri-scarf', scarf(), region, RIGHT_WALL, 1.2, 1.765, 0.04, -3)
