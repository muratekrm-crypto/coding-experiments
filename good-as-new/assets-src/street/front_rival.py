"""Doktor Cengiz, "computer diagnosis", straight across from our gate, so that one looks at him all day.

Everything at the height of a customer is white, straight and clean, as if from another street. Above the
sign begins the house he rents it in, and the woman on the first floor dries her washing over his cross.
"""
import numpy as np

from lib import *
from lib.lean import bar, brick, cut_out, face, limb, peg, showing, wire
from lib.shape import vec
from shop.building_parts import cord, strip
from shop.building_skin import Spot, crack, fallen, smear

from street.front_house import aerial, balcony, body, chimney, cold_box, dish, drape, flowerpot, gutter, roof_edge, slab_roof, sun_heater, tank, lit, washing, window
from street.front_plan import THERE, letters, quad, raised, sheet_of

X0, X1 = -3.6, 4.4
ROOM = (-3.4, 4.2, 20.02, 28.6, 3.05)
DOOR = (-0.4, 1.2, 2.45)
PANES = ((-3.05, -0.72), (1.52, 4.05))
SILL, HEAD, FASCIA, FLOOR, ROOF = 0.62, 2.45, (2.72, 3.5), 3.72, 6.75
WHITE, FRAME = ('tile', 'white', -0.1), ('sheet', 'aluminium')


def shop_front(pack: Pack) -> None:
    holes = [(a, b, SILL, HEAD) for a, b in PANES]
    core = THERE.wall(X0, X1, 0, FLOOR, gates=(DOOR,), holes=holes, look=('plaster', 'grey_cool'), step=2.0, deep=0.22, sides=('tile', 'white'), seed=6)
    tiles = []
    rng = chance('tiles', 6)
    w, h = 0.25, 0.155
    rows = int(FASCIA[0] / h)
    for j in range(rows + 1):
        y = j * h
        for i in range(int((X1 - X0) / w) + 1):
            a, b, c, d = X0 + i * w, min(X0 + (i + 1) * w, X1), y, min(y + h, FASCIA[0])
            m = ((a + b) / 2, (c + d) / 2)
            if DOOR[0] - 0.03 < m[0] < DOOR[1] + 0.03 and m[1] < DOOR[2] or any(p < m[0] < q and SILL < m[1] < HEAD for p, q in PANES) or b - a < 0.05 or d - c < 0.05:
                continue
            for p, q in [*PANES, DOOR[:2]]:
                low = SILL if (p, q) != DOOR[:2] else 0.0
                if low < m[1] < HEAD:
                    a = max(a, q) if a < q < b else a
                    b = min(b, p) if a < p < b else b
            if b - a < 0.05:
                continue
            tiles.append((a, b, c, d))
    g = 0.005
    faces = []
    for a, b, c, d in tiles:            # one flat square each, tipped by a hair, so that light runs over them
        tip = rng.normal(0, 0.0012, 4)
        faces.append(quad(*[(x, y, THERE.z - 0.010 - t) for (x, y), t in zip([(b - g, c + g), (a + g, c + g), (a + g, d - g), (b - g, d - g)], tip)]))
    skin_ = showing(join(*faces), (0, 0, -1)).material(*WHITE)
    skin_.material('tile', 'turquoise', where=lambda p, n: (p[:, 1] > 5 * h) & (p[:, 1] < 6 * h))
    pack.add('rival-front', join(core, skin_).wear(dirt=0.25))

    frames, rail = [], 0.05
    for a, b in PANES:
        m, w_, h_ = (a + b) / 2, b - a, HEAD - SILL
        q = [((-w_ / 2, 0), (w_ / 2, 0)), ((-w_ / 2, h_), (w_ / 2, h_)), ((-w_ / 2, 0), (-w_ / 2, h_)), ((w_ / 2, 0), (w_ / 2, h_)), ((w_ * 0.12, 0), (w_ * 0.12, h_))]
        frames.append(THERE.lay(join(*[strip(p, r, rail, 0.05, 0.05) for p, r in q]), m, SILL, -0.12))
    for x in DOOR[:2]:
        frames.append(THERE.block(x - 0.03 * (1 if x < 0 else -1) - 0.03, x - 0.03 * (1 if x < 0 else -1) + 0.03, 0, DOOR[2], -0.14, -0.06, 0.006, wobble=0))
    frames.append(THERE.block(DOOR[0], DOOR[1], DOOR[2] - 0.06, DOOR[2] + 0.01, -0.14, -0.06, 0.006, wobble=0))
    pack.add('rival-frames', join(*frames).material(*FRAME).wear(dirt=0.2))
    panes = [showing(quad((a, SILL, THERE.z + 0.1), (b, SILL, THERE.z + 0.1), (b, HEAD, THERE.z + 0.1), (a, HEAD, THERE.z + 0.1)), (0, 0, -1)) for a, b in PANES]
    pack.add('rival-panes', join(*panes).material('lens', 'blue_pale').wear(dirt=0.1), draw='glass', tint=0.05, clean=1.0, allow=('floating',))
    # On the glass, at the height of the eyes: what a visit costs before anything has been touched.
    films = [THERE.lay(join(letters('OTO', 0.10, 0.34, 'plate').move(0, 0, -0.20), letters('KLİNİK', 0.17, 0.80, 'plate'), letters('RANDEVU İLE', 0.07, 0.62, 'plate').move(0, 0, 0.16)).material('paint', 'turquoise', clean=True), 3.35, 1.62, -0.095),
             THERE.lay(join(face(rect(0.42, 0.56, 0.0), 0).material('paper', 'white', clean=True), letters('RAPOR', 0.07, 0.30, 'plate').move(0, 0.002, -0.17).material('paint', 'navy'), *[face(rect(0.30 - 0.06 * (i % 2), 0.013, 0), 0.002).move(-0.02 * (i % 2), 0, -0.06 + i * 0.045).material('paint', 'grey_cool') for i in range(4)],
                             letters('%100', 0.10, 0.27, 'plate').move(0, 0.002, 0.20).material('paint', 'turquoise')), -1.05, 1.42, -0.094)]
    pack.add('rival-films', join(*films), allow=('floating',))

    # The door, on a closer that sighs.
    x0, x1, high = DOOR[0] + 0.06, DOOR[1] - 0.06, DOOR[2] - 0.07
    z = THERE.z + 0.1
    leaf = pack.door('rival', (x1, 0.01, z), 'y', -78)
    wood = [brick(0.09, high - 0.02, 0.045, 0.006, wobble=0).move(x, 0.012, z) for x in (x0 + 0.05, x1 - 0.05)] + [brick(x1 - x0 - 0.18, t, 0.04, 0.006, wobble=0).move((x0 + x1) / 2, y, z) for y, t in ((0.012, 0.2), (1.0, 0.09), (high - 0.10, 0.09))]
    pull = wire([(x0 + 0.08, 0.86, z - 0.02), (x0 + 0.08, 0.86, z - 0.09), (x0 + 0.08, 1.36, z - 0.09), (x0 + 0.08, 1.36, z - 0.02)], 0.014, 6)
    plate_ = THERE.lay(join(cut_out(rect(0.32, 0.11, 0.01), 0.006).material('paint', 'white', clean=True), letters('AÇIK', 0.06, 0.2, 'plate').move(0, 0.0065, 0).material('paint', 'green', clean=True)), (x0 + x1) / 2, 1.55, -0.07)
    leaf.add('rival-door', join(join(*wood).material(*FRAME), pull.material('chrome', 'chrome'), plate_).wear(dirt=0.15), at=(-x1, -0.01, -z), allow=('floating',))
    leaf.add('rival-door_pane', join(*[showing(quad((x0 + 0.09, a, z), (x1 - 0.09, a, z), (x1 - 0.09, b, z), (x0 + 0.09, b, z)), (0, 0, -1)) for a, b in ((0.21, 1.0), (1.09, high - 0.10))]).material('lens', 'blue_pale'), at=(-x1, -0.01, -z), draw='glass', tint=0.05, clean=1.0, allow=('floating',))


def fascia(pack: Pack) -> None:
    y0, y1 = FASCIA
    box_x = (X0 + 0.02, X1 - 0.02)
    case = THERE.block(*box_x, y0, y1, 0.0, 0.2, 0.02, (4, 0, 0), open_=(THERE.back,), wobble=0.003).material('enamel', 'white', clean=True)
    line = THERE.block(X0 + 0.05, X1 - 0.05, y0 + 0.07, y0 + 0.10, 0.19, 0.207, 0.003, open_=(THERE.back,), wobble=0).material('enamel', 'turquoise', clean=True)
    name = raised('DOKTOR CENGİZ', 0.33, 4.9, 0.045, ('enamel', 'turquoise', 0.2), ('sheet', 'aluminium'), 'plate')
    under = letters('BİLGİSAYARLI TEŞHİS', 0.105, 2.9, 'plate', 0.4).material('enamel', 'navy')
    pack.add('rival-fascia', join(case, line, THERE.lay(name, 0.4, 3.21, 0.2), THERE.lay(under, 0.4, 2.905, 0.203)).wear(dirt=0.12), allow=('floating',))

    # A cross like a chemist's. Whoever knows spanners sees at once what it is, and what it isn't.
    a, l = 0.19, 0.60
    jaw = [(l * 0.86, a), (l * 1.0, a * 1.55), (l * 1.36, a * 1.35), (l * 1.50, a * 0.62), (l * 1.13, a * 0.55), (l * 1.13, -a * 0.55), (l * 1.50, -a * 0.62), (l * 1.36, -a * 1.35), (l * 1.0, -a * 1.55), (l * 0.86, -a)]
    outline = np.array([(-l, -a), (-a, -a), (-a, -l), (a, -l), (a, -a), *jaw[::-1], (a, a), (a, l), (-a, l), (-a, a), (-l, a)])
    at = (-2.55, 4.26)
    back = cut_out(np.array([q * (1 + 0.09 / np.linalg.norm(q)) for q in outline]), 0.07, 0.01).material('enamel', 'white', clean=True)
    irons = [THERE.block(at[0] + dx - 0.02, at[0] + dx + 0.02, at[1] - 0.02, at[1] + 0.02, 0.0, 0.17, 0.004).material('steel', 'iron') for dx in (-0.35, 0.35)]
    lead = cord([(at[0] - 0.5, at[1], THERE.z - 0.16), (at[0] - 0.62, at[1] - 0.3, THERE.z - 0.1), (at[0] - 0.6, FASCIA[1] + 0.02, THERE.z - 0.1)], 0.01, 'grey_dark', 4)
    pack.add('rival-cross', join(THERE.lay(back, *at, 0.16), *irons, lead).wear(dirt=0.15), allow=('floating',))
    n = len(outline)
    tubes = [peg((*outline[i], 0), (*outline[(i + 1) % n], 0), 0.021, 6) for i in range(n)]
    tubes += [peg((-l * 0.72, 0, 0), (l * 0.72, 0, 0), 0.015, 6), peg((0, -l * 0.72, 0), (0, l * 0.72, 0), 0.015, 6)]
    glow = join(*tubes).turn(x=-90).move(0, 0.255 - 0.16, 0)
    pack.add('lamp:neon', THERE.lay(glow.material('glow', 'glow_green', glow=True), *at, 0.16), allow=('floating',))


def inside_(pack: Pack) -> None:
    """The room behind the panes: what a waiting room looks like to somebody who once saw one."""
    x0, x1, z0, z1, h = ROOM
    walls = [showing(quad((x0, 0, z1), (x1, 0, z1), (x1, h, z1), (x0, h, z1)), (0, 0, -1)), showing(quad((x0, 0, z0), (x0, 0, z1), (x0, h, z1), (x0, h, z0)), (1, 0, 0)), showing(quad((x1, 0, z0), (x1, 0, z1), (x1, h, z1), (x1, h, z0)), (-1, 0, 0))]
    room = join(*walls).slice('y', [1.2]).material('plaster', 'white').material('paint', 'blue_pale', where=lambda p, n: p[:, 1] < 1.2)
    floor = showing(sheet_of((x0, 0.004, z0 - 0.2), (x1, 0.004, z0 - 0.2), (x0, 0.004, z1), (x1, 0.004, z1), 9, 8, (0, 1, 0)), (0, 1, 0)).smooth(0)
    i = np.arange(72)
    floor.material('tile', 'chalk', clean=True).material('tile', 'grey_cool', clean=True, where=lambda p, n: (i // 8 + i % 8) % 2 == 0)
    roof = showing(quad((x0, h, z0), (x1, h, z0), (x1, h, z1), (x0, h, z1)), (0, -1, 0)).material('paint', 'white')
    # `touch`: the bake would take the wall that shines after dark for a lid on this one, and blacken it.
    pack.add('rival-room', join(room, floor, roof).wear(dirt=0.1), touch=0)
    fittings = [brick(1.3, 0.05, 0.16, 0.008, open_=('y',), wobble=0).move(x, h - 0.055, z) for x, z in ((-1.6, 22.4), (2.2, 22.4), (0.4, 25.6))]
    pack.add('rival-fittings', join(*fittings).material('paint', 'white', clean=True))
    pack.add('lamp:rival', join(*[peg((x - 0.6, h - 0.085, z), (x + 0.6, h - 0.085, z), 0.026, 7) for x, z in ((-1.6, 22.4), (2.2, 22.4), (0.4, 25.6))]).material('glow', 'glow_cool', glow=True), allow=('floating',))
    # After dark his back wall shines, cold, and everything he never uses stands before it as a shadow.
    lit_wall = showing(quad((x0, 0, z1 - 0.006), (x1, 0, z1 - 0.006), (x1, h, z1 - 0.006), (x0, h, z1 - 0.006)), (0, 0, -1))
    pack.add('glow:rival', lit_wall.material('glow', 'glow_cool', glow=True), allow=('floating',))

    # The desk, and on it the computer. It wears its cover because he hasn't found out where one switches it on.
    x, z = 2.2, 24.66
    desk = [brick(1.7, 0.045, 0.8, 0.01).move(x, 0.72, z).material('wood', 'pine'), brick(1.6, 0.7, 0.04, 0.008).move(x, 0.02, z - 0.34).material('paint', 'white', clean=True), brick(0.42, 0.7, 0.66, 0.01).move(x + 0.58, 0.02, z + 0.02).material('paint', 'white', clean=True), brick(0.05, 0.7, 0.66, 0.008).move(x - 0.78, 0.02, z + 0.02).material('paint', 'white', clean=True)]
    cover = lathe([(0.36, 0), (0.33, 0.06), (0.30, 0.2), (0.285, 0.36), (0.22, 0.43), (0, 0.45)], sides=16, wobble=0)
    cover.warp(lambda p: np.column_stack([np.sign(p[:, 0]) * np.abs(p[:, 0]) ** 0.72 * 0.75, p[:, 1], np.sign(p[:, 2]) * np.abs(p[:, 2]) ** 0.72 * 0.68]) + np.outer(0.012 * np.sin(np.arctan2(p[:, 2], p[:, 0]) * 9) * np.clip(1 - p[:, 1] / 0.3, 0, 1), [1, 0, 1]))
    cover = cover.smooth(50).project().material('weave', 'wool_cream').material('weave', 'blue_pale', where=lambda p, n: p[:, 1] < 0.055)
    doily = lathe([(0.15, -0.02), (0.13, 0.012), (0, 0.016)], sides=14, wobble=0).move(0, 0.452, 0).material('knit', 'white')
    vase = lathe([(0, 0), (0.03, 0), (0.042, 0.05), (0.02, 0.1), (0.028, 0.13), (0, 0.12)], sides=9, wobble=0).move(0.0, 0.468, 0).material('porcelain', 'turquoise')
    keys = join(brick(0.42, 0.03, 0.16, 0.006, wobble=0).turn(x=3)).move(x - 0.1, 0.766, z - 0.26).material('weave', 'wool_cream')
    chair = join(limb([(x - 0.15, 0.46, z + 0.62), (x - 0.15, 0.8, z + 0.86), (x - 0.15, 1.16, z + 0.9)], ((0.24, 0.03), (0.25, 0.06), (0.2, 0.03)), 8).material('vinyl', 'navy'), brick(0.5, 0.08, 0.48, 0.03).move(x - 0.15, 0.42, z + 0.66).material('vinyl', 'navy'), bar((x - 0.15, 0.05, z + 0.68), (x - 0.15, 0.44, z + 0.68), 0.03, 7).material('chrome', 'chrome'),
                 *[bar((x - 0.15, 0.06, z + 0.68), (x - 0.15 + 0.26 * np.cos(a), 0.04, z + 0.68 + 0.26 * np.sin(a)), 0.016, 5).material('chrome', 'chrome') for a in np.arange(5) * 1.2566])
    pack.add('rival-desk', join(*desk, join(cover, doily, vase).move(x - 0.15, 0.765, z + 0.1), keys, chair).wear(dirt=0.1), solid=True)

    # Rubber plant. It has never needed water, and one leaf still has its price on it.
    pot = lathe([(0, 0), (0.17, 0), (0.21, 0.36), (0.225, 0.36), (0.225, 0.40), (0.19, 0.4), (0, 0.37)], sides=12, wobble=0.002).material('paint', 'white', clean=True)
    stem = [wire([(0, 0.36, 0), (0.02, 0.9, 0.02), (-0.03, 1.5, 0), (0.0, 1.82, 0.03)], 0.014, 5, 'soft'), wire([(0.02, 0.6, 0), (0.16, 0.95, 0.06), (0.2, 1.3, 0.05)], 0.011, 5, 'soft')]
    one = np.array([(0, 0, 0), (0.055, 0.02, 0.08), (0.075, 0.02, 0.17), (0.05, 0, 0.27), (0, -0.03, 0.35), (-0.05, 0, 0.27), (-0.075, 0.02, 0.17), (-0.055, 0.02, 0.08), (0, -0.012, 0.17)])
    fan = [[8, i, (i + 1) % 8] for i in range(8)]
    leaves = []
    for i in range(17):
        t, a = i / 16, i * 137.5
        foot = vec(0.02 - 0.05 * t, 0.62 + 1.2 * t, 0.02) if i % 4 else vec(0.1 + 0.1 * t, 0.85 + 0.45 * t, 0.05)
        leaf_ = showing(Shape.from_faces(one * (1.15 - 0.35 * t), fan), (0, 1, 0))
        leaves.append(join(leaf_, showing(leaf_.copy(), (0, -1, 0)).move(0, -0.002, 0)).turn(x=-18 - 38 * t + 10 * (i % 3)).turn(y=a).move(foot))
    price = cut_out(rect(0.06, 0.09, 0.0), 0.003, 0.0).turn(x=78).move(0.12, 1.05, -0.24).material('paper', 'yellow', clean=True)
    plant = join(pot, join(*stem).material('bakelite', 'brown'), join(*leaves).smooth(50).project().material('bakelite', 'green_dark', 0.3), price)
    pack.add('rival-plant', plant.wear(dirt=0.05), at=(-2.45, 0.004, 21.1), solid='round', allow=('floating',))

    # A couch for examinations, with a patient, and a chart to read out.
    couch = [brick(1.75, 0.1, 0.62, 0.035).move(0, 0.56, 0).material('vinyl', 'white'), brick(0.4, 0.07, 0.56, 0.03).move(-0.66, 0.65, 0).turn(z=0).material('vinyl', 'white')] + [bar((sx * 0.76, 0, sz * 0.26), (sx * 0.72, 0.57, sz * 0.24), 0.018, 6).material('chrome', 'chrome') for sx in (-1, 1) for sz in (-1, 1)]
    patient = join(lathe([(0, 0), (0.09, 0), (0.1, 0.04), (0.07, 0.08), (0.07, 0.15), (0.11, 0.17), (0.11, 0.21), (0, 0.22)], sides=10, wobble=0).material('cast', 'aluminium'), bar((0.05, 0.1, 0), (0.2, 0.09, 0.02), 0.025, 7).material('brass', 'brass'), brick(0.5, 0.012, 0.42, 0.004).move(0, -0.012, 0).material('weave', 'blue_pale')).move(0.2, 0.674, 0)
    pack.add('rival-couch', join(*couch, patient).wear(dirt=0.1), at=(-2.15, 0.004, 25.4), turn=(0, 96, 0), solid=True, allow=('floating',))
    rows = [('K', 0.17, 0.12), ('E K', 0.115, 0.26), ('L İ K', 0.08, 0.36), ('G Ü M', 0.055, 0.40), ('T I K I R', 0.038, 0.42)]
    chart = [cut_out(rect(0.62, 0.95, 0.01), 0.012, 0.003).material('paper', 'white', clean=True)]
    y = -0.33
    for words, size, wide in rows:
        chart.append(letters(words, size, wide, 'plate', 0.5).move(0, 0.0128, y).material('paint', 'oil_black'))
        y += size * 0.7 + 0.085
    framed = [join(cut_out(rect(w, h_, 0.0), 0.025, 0.004).material('wood', 'walnut'), face(rect(w - 0.07, h_ - 0.07, 0), 0.0262).material('lens', 'paper'), face(rect(w * 0.5, 0.02, 0), 0.027).move(0, 0, -0.03).material('paint', 'navy'), face(disc(0.035, 9), 0.027).move(w * 0.25, 0, h_ * 0.25).material('paint', 'red')) for w, h_ in ((0.5, 0.36), (0.36, 0.48), (0.44, 0.34), (0.32, 0.42))]
    back = [s.aim('-z', 'y').move(x_, y_, z1 - 0.004) for s, x_, y_ in zip(framed, (3.55, 3.0, 2.45, 2.98), (1.9, 1.75, 2.02, 2.36))]
    pack.add('rival-pictures', join(join(*chart).aim('-z', 'y').move(-1.35, 1.75, z1 - 0.004), *back).wear(dirt=0.05), allow=('floating',))
    seats = []
    for i in range(3):                  # nobody ever waits
        seats += [brick(0.42, 0.035, 0.4, 0.012).move(-0.5 + i * 0.5, 0.42, 0), brick(0.42, 0.36, 0.03, 0.012).turn(x=-9).move(-0.5 + i * 0.5, 0.5, 0.2)]
    row_ = join(join(*seats).material('bakelite', 'orange'), bar((-0.75, 0.4, 0.05), (0.75, 0.4, 0.05), 0.02, 6).material('chrome', 'chrome'), *[bar((x_, 0, 0.05), (x_, 0.4, 0.05), 0.018, 6).material('chrome', 'chrome') for x_ in (-0.6, 0.6)])
    pack.add('rival-seats', row_.wear(dirt=0.05), at=(0.5, 0.004, 27.95), solid=True)


def upstairs(pack: Pack) -> None:
    """The first floor. Nobody told it about the ground floor."""
    front = THERE
    look = ('plaster', 'plaster_old')
    w = [window(front, 2.75, 4.75, 1.0, 1.25, ('wood_painted', 'brown'), behind=[drape(-0.5, -0.02, 0.0, 1.2, ('lens', 'cream', -0.6), 0.008, 4, 1), drape(0.16, 0.5, 0.0, 1.2, ('lens', 'cream', -0.6), 0.008, 3, 2)], seed=11, lintel=('plaster', 'chalk')),
         window(front, 1.12, 4.75, 0.95, 1.25, ('wood_painted', 'brown'), behind=[drape(-0.47, 0.47, 0.55, 1.2, ('lens', 'white', -0.6), 0.008, 7, 3, 0.05)], rails=(0.68,), seed=12, lintel=('plaster', 'chalk'))]
    door = window(front, -0.95, 3.82, 0.95, 2.1, ('wood_painted', 'brown'), behind=[drape(-0.4, 0.40, 0.75, 2.0, ('lens', 'pink', -0.6), 0.008, 6, 5)], rails=(0.33,), sill=None, wide=0.07, seed=13, lintel=('plaster', 'chalk'))
    lit(pack, 'rival_home', front, (2.75, 4.75, 1.0, 1.25), (-0.95, 3.82, 0.95, 2.1))
    spots = [Spot(smear((-2.95, 5.75), 0.7, 1.1, 31), ('plaster', 'beige', -0.2), 0.005, step=0.5), Spot(fallen((3.75, 4.35), 0.55, 0.7, 32), ('concrete', 'brick', -0.3), -0.016, 0.012), Spot(fallen((0.15, 6.4), 0.6, 0.3, 33), ('concrete', 'brick', -0.3), -0.016, 0.012),
             crack([(2.0, 6.7), (1.86, 5.9), (2.0, 5.2), (1.9, 4.2)], 0.02, 34)]
    wall = front.wall(X0, X1, FLOOR, ROOF, holes=[w[0][0], w[1][0], door[0]], spots=spots, look=look, step=1.1, top=[(X0, ROOF), (0.4, ROOF - 0.03), (X1, ROOF + 0.02)], seed=15)
    wall.paint('dirt', lambda p, n: np.clip(0.8 * np.clip((p[:, 1] - 6.0) / 0.7, 0, 1) * (0.55 + 0.45 * np.sin(p[:, 0] * 7) * np.sin(p[:, 0] * 2.3)) + 0.15, 0, 0.85))
    pack.add('rival-upstairs', join(wall, body(front, X0, X1, ROOF, 9.2, ('plaster', 'plaster_old', -0.2)), roof_edge(front, X0 - 0.05, X1 + 0.05, ROOF - 0.02, seed=3), slab_roof(front, X0, X1, ROOF - 0.25, 9.2), *[s for _, s in w], door[1]))
    pack.add('rival-balcony', join(balcony(front, -1.75, 0.35, FLOOR + 0.1, 0.95, ('paint', 'green_dark', -0.3), kind=0, seed=2), flowerpot((0.12, FLOOR + 0.1, 19.05), 0.10, 'green', seed=2), flowerpot((-0.12, FLOOR + 0.1, 19.0), 0.085, 'olive', ('sheet', 'zinc'), seed=3, high=0.4), flowerpot((-1.55, FLOOR + 0.1, 19.0), 0.11, 'green', ('paint', 'white', -0.4), seed=4, high=0.5)), allow=('floating',))
    pack.add('rival-washing', washing((0.45, 5.62, 18.9), (3.95, 5.55, 19.0), [(0.10, '0.7x0.95', ('weave', 'mustard'), 1), (0.30, 'shirt', ('weave', 'white'), 1.0), (0.47, 'pants', ('knit', 'pink'), 1.3), (0.62, 'vest', ('knit', 'chalk'), 1.0), (0.78, 'trousers', ('weave', 'navy'), 1.0), (0.915, 'sock', ('knit', 'tomato'), 1.0), (0.955, 'sock', ('knit', 'sanayi_blue'), 1.0)], 0.12, 4)
             + join(*[bar((x, 5.62 - 0.07 * (x > 1), 19.82), (x, 5.62 - 0.07 * (x > 1), 18.86), 0.018, 5) for x in (0.45, 3.95)]).material('steel', 'iron', -0.3), swings=True, allow=('floating',))
    things = [cold_box(front, 4.0 - 0.15, 5.05, 1), gutter(front, X0 + 0.18, FASCIA[1] + 0.02, ROOF - 0.1, kink=0.0)]
    pack.add('rival-hung', join(*things), allow=('floating',))
    pack.add('rival-roof', join(tank((2.6, ROOF - 0.25, 22.4), 0.52, 1.5, turn=8, seed=1), sun_heater((-1.6, ROOF - 0.25, 22.0), 190, 1), aerial((0.6, ROOF - 0.25, 20.9), 2.5, 35, 1), dish((-3.0, ROOF - 0.25, 20.8), 200), chimney((3.9, ROOF - 0.25, 21.6), 0.4, 1.15, seed=2)), allow=('floating',))


def build(pack: Pack) -> None:
    shop_front(pack)
    fascia(pack)
    inside_(pack)
    upstairs(pack)
