"""The end of the street and what lies behind it: the arch, the back row of the town, hills like those of a
model railway, and on them the giant quince of concrete that nobody will say what it cost.

The camera of the game sees 120 metres. So the hills stand 60 to 80 metres away and are built the smaller,
the further off they pretend to be: a tree up there is a pin with a crumb of sponge.
"""
import numpy as np

from lib import *
from lib.chance import noise
from lib.lean import peg, showing, wire
from lib.shape import vec
from shop.building_parts import strip

from street.front_ground import height
from street.front_plan import ARCH, END, letters, low_ball, quad, raised

LOW, HIGH = np.array([-37.0, -3.5]), np.array([33.0, 28.0])     # what the plots cover
MIDDLE, REACH = np.array([-2.0, 12.0]), np.array([80.0, 70.0])
QUINCE = (-18.3, 66.0)


def _smooth(x) -> np.ndarray:
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def land(x, z) -> np.ndarray:
    """How high the country is."""
    x, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(z, float))
    p = np.stack([x, 0 * x, z], -1).reshape(-1, 3)
    n = lambda size, seed: noise(p, size, seed).reshape(x.shape)
    d = np.hypot(np.maximum(np.maximum(LOW[0] - x, x - HIGH[0]), 0), np.maximum(np.maximum(LOW[1] - z, z - HIGH[1]), 0))
    r = np.hypot((x - MIDDLE[0]) / REACH[0], (z - MIDDLE[1]) / REACH[1])
    first = 3.6 * _smooth((d - 11) / 14) * (0.75 + 0.8 * n(19, 1))
    ridge = 8.6 * _smooth((r - 0.58) / 0.36) * (0.86 + 0.55 * n(34, 2) + 0.2 * n(12, 3))
    # The two valleys the road comes from and goes to.
    pass_ = 1 - 0.72 * np.exp(-((z - 12) / 9) ** 2) * _smooth((np.abs(x + 2) - 31) / 12)
    return -0.14 + (first + ridge + 0.35 * n(6, 4) * _smooth((d - 9) / 8)) * pass_


def _on(x, z, lift=0.0) -> np.ndarray:
    return vec(x, float(land(x, z)) + lift, z)


def hills(pack: Pack) -> None:
    turns = 104
    a = (np.arange(turns) + 0.37) / turns * 2 * np.pi     # none of them along an axis
    way = np.stack([np.cos(a), np.sin(a)], 1)
    box_ = np.minimum(*[np.where(way[:, i] > 0, (HIGH[i] - MIDDLE[i]) / way[:, i], (LOW[i] - MIDDLE[i]) / way[:, i]) for i in (0, 1)])
    rim = 1 / np.hypot(way[:, 0] / REACH[0], way[:, 1] / REACH[1])
    rows = np.array([0, 0.18, 0.32, 0.43, 0.53, 0.62, 0.70, 0.77, 0.83, 0.885, 0.935, 0.975, 1.02])
    g = []
    for i, k in enumerate(rows):
        r = box_ + (rim - box_) * k
        q = MIDDLE + way * r[:, None]
        g.append(np.column_stack([q[:, 0], land(q[:, 0], q[:, 1]), q[:, 1]]))
    s = showing(Shape.grid(np.stack(g), False, True), (0, 1, 0)).smooth(180).project(seed=1)
    n_faces = len(s.counts)
    row, column = np.divmod(np.arange(n_faces), turns)
    # Fields: each a few cells wide, each with its own crop.
    rng = chance('fields', 3)
    crop = rng.integers(0, 7, (len(rows), turns))
    for i in range(len(rows)):
        run = 0
        while run < turns:
            w = int(rng.integers(2, 6))
            crop[i, run:run + w] = crop[i, run]
            run += w
    crop[2::2] = np.where(rng.random(crop[2::2].shape) < 0.6, crop[1:-1:2][:len(crop[2::2])], crop[2::2])
    kind = crop[row, column]
    colours = (('felt', 'olive'), ('felt', 'green'), ('felt', 'mustard', -0.2), ('felt', 'plaster_green'), ('felt', 'beige'), ('felt', 'olive'), ('sponge', 'green_dark'))
    for k, look in enumerate(colours):
        s.material(*look, where=lambda *_, k=k: kind == k)
    s.material('plaster', 'beige', -0.3, where=lambda p, n: row == 0)
    s.material('plaster', 'cream', -0.3, where=lambda p, n: n[:, 1] < 0.62)                    # where it is too steep for a goat
    pack.add('far-hills', s.wear(bare=0), allow=('floating',), lods=())

    # The road, both ways out: up into the hills behind the arch, round the corner at the other end.
    roads = []
    for line, w0, w1 in (([(ARCH, 12.3), (-44, 12.4), (-52, 13.6), (-59, 17), (-64, 23), (-69, 27), (-75, 27)], 3.5, 0.8),
                         ([(END, 12.3), (37, 12.4), (42, 14.5), (44.5, 20), (44, 28), (47, 38), (54, 46), (60, 49)], 3.5, 0.8)):
        c = spline([(x, 0, z) for x, z in line])
        t = np.linspace(0, 1, 26)
        p, d = c.at(t), c.tangent(t)
        side = np.column_stack([-d[:, 2], 0 * t, d[:, 0]]) * np.linspace(w0, w1, len(t))[:, None]
        strips = []
        for k in (-1, 0, 1):
            q = p + side * k
            y = land(q[:, 0], q[:, 2]) + 0.16
            y = np.where(t < 0.12, np.interp(t, [0, 0.12], [float(height(line[0][0], 12.3)) - 0.012, 0.02]), y)
            strips.append(np.column_stack([q[:, 0], y, q[:, 2]]))
        roads.append(showing(Shape.grid(np.stack(strips, 1)), (0, 1, 0)).smooth(60))
    pack.add('far-roads', join(*roads).project(seed=1).material('asphalt', 'grey_dark', -0.2), allow=('floating',))

    # Its name in limed stones, as over every town that has a hill.
    word = letters('DEMİRKUYU', 1.9, 12.5, 'plate', 0.3).dense(1.4)
    at, turn = np.array([-31.0, 62.5]), 192.0
    c, s_ = np.cos(np.radians(turn)), np.sin(np.radians(turn))

    def onto(p):
        x, z = p[:, 0] * c + p[:, 2] * s_, -p[:, 0] * s_ + p[:, 2] * c * 1.5
        x, z = x + at[0], z + at[1]
        return np.column_stack([x, land(x, z) + 0.12, z])
    pack.add('far-name', showing(word.warp(onto), (0, 1, 0)).material('plaster', 'white', clean=True), allow=('floating',))


def planting(pack: Pack) -> None:
    rng = chance('planting', 7)
    pins, crumbs, dark, thin = [], [], [], []
    ball_, small = low_ball(1.0, 5, 3), low_ball(1.0, 4, 3)
    cone = lathe([(0.0, 0.0), (0.22, 0.12), (0.2, 0.5), (0, 1.15)], sides=5, wobble=0)
    count = 0
    while count < 150:
        a = rng.uniform(0, 2 * np.pi)
        # Most of them where one looks: above the scrapyard, down the road, behind our own roof a few.
        if rng.random() < 0.55:
            a = np.radians(rng.normal(108, 26))
        r = rng.uniform(0.5, 0.96)
        x, z = MIDDLE + np.array([np.cos(a), np.sin(a)]) * REACH * r
        if LOW[0] - 6 < x < HIGH[0] + 6 and LOW[1] - 6 < z < 46 or np.hypot(x - QUINCE[0], z - QUINCE[1]) < 5 or (np.abs(z - 14) < 6 and abs(x) > 34):
            continue
        y = float(land(x, z))
        size = rng.uniform(0.75, 1.35) * (1.25 - 0.62 * r)
        count += 1
        if count % 4 == 0:
            thin.append(cone.copy().scale(size * 1.3, size * 3.2, size * 1.3).move(x, y - 0.1, z))
            continue
        pins.append(peg((x, y - 0.2, z), (x, y + size * 0.9, z), 0.10 * size, 3))
        (crumbs if count % 3 else dark).append((ball_ if r < 0.8 else small).copy().scale(size * rng.uniform(0.85, 1.15), size * 0.9, size).turn(y=float(rng.uniform(0, 90))).move(x, y + size * 1.4, z))
    s = join(join(*pins).project().material('wood', 'walnut'), join(*crumbs).smooth(180).project(seed=2).material('sponge', 'olive'), join(*dark).smooth(180).project(seed=3).material('sponge', 'green'), join(*thin).smooth(120).project(seed=4).material('sponge', 'green_dark'))
    pack.add('far-trees', s, allow=('floating',))


def _house(x, z, w, d, h, turn, wall, roof, seed, gable=True, grow=1.0, home=None) -> Shape:
    """A house for a model railway: four walls, a roof with a rim, windows that are painted on, no two alike.
    `home` collects a second pane for the windows where somebody lights a lamp in the evening."""
    rng = chance('house', seed)
    c = np.array([(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)])
    ground = land(x + c[:, 0], z + c[:, 1])
    y, sunk = float(np.median(ground)) - 0.3 * grow, float(np.ptp(ground)) + 0.3
    walls = showing(Shape.grid(np.stack([np.column_stack([c[:, 0], np.full(4, a), c[:, 1]]) for a in (-sunk, h)]), False, True), (0, 0, 0))
    if (walls.face_vectors() * (walls.face_centres() - [0, h / 2, 0])).sum() < 0:
        walls._turn_inside_out()
    parts = [walls.material(*wall)]
    o = 0.18 * grow
    if gable:
        e = h + w * 0.28
        parts += [showing(quad((s * (w / 2 + o), h - 0.1, -d / 2 - o), (s * (w / 2 + o), h - 0.1, d / 2 + o), (0, e, d / 2 + o), (0, e, -d / 2 - o)), (s, 1, 0)).material(*roof) for s in (-1, 1)]
        parts += [showing(Shape.from_faces([(-w / 2, h, s * d / 2), (w / 2, h, s * d / 2), (0, e - 0.06, s * d / 2)], [[0, 1, 2]]), (0, 0, s)).material(*wall) for s in (-1, 1)]
    else:
        parts += [showing(quad((-w / 2, h, -d / 2), (w / 2, h, -d / 2), (w / 2, h, d / 2), (-w / 2, h, d / 2)), (0, 1, 0)).material('concrete', 'concrete')]
        parts.append(lathe([(0, 0), (0.3 * grow, 0), (0.3 * grow, 0.8 * grow), (0, 0.85 * grow)], sides=7, wobble=0).move(w * 0.2, h + 0.3 * grow, 0).material('sheet', 'zinc'))
        parts.append(showing(quad((-w * 0.35, h + 0.1, d * 0.1), (-w * 0.05, h + 0.1, d * 0.1), (-w * 0.05, h + 0.9 * grow, d * 0.35), (-w * 0.35, h + 0.9 * grow, d * 0.35)), (0, 1, -1)).material('lens', 'navy'))
    ww, wh = 0.75 * grow, 1.05 * grow
    glass, blind, lamps = [], [], []
    for side, (long, off) in enumerate(((w, d / 2), (w, d / 2), (d, w / 2), (d, w / 2))):
        s = 1 if side % 2 else -1
        n, rows = max(1, int(long / (1.9 * grow))), max(1, int(h / (2.6 * grow)))
        for i in range(n):
            for j in range(rows):
                if rng.random() < 0.16:
                    continue
                a = (i + 0.5) / n * long - long / 2 + rng.uniform(-0.12, 0.12) * grow
                b = 0.95 * grow + j * h / rows + rng.uniform(-0.1, 0.1) * grow
                kx, ky = ww * rng.uniform(0.75, 1.2) / 2, wh * rng.uniform(0.7, 1.15)
                q = [(a - kx, b), (a + kx, b), (a + kx, b + ky), (a - kx, b + ky)]
                pane = lambda out: showing(quad(*([(u, v, s * out) for u, v in q] if side < 2 else [(s * out, v, u) for u, v in q])), (0, 0, s) if side < 2 else (s, 0, 0))
                closed = rng.random() < 0.3
                (blind if closed else glass).append(pane(off + 0.03))
                if home is not None and not closed and (i * 3 + j * 5 + seed) % 4 == 0:
                    lamps.append(pane(off + 0.07))
    if glass:
        parts.append(join(*glass).material('lens', 'ink'))
    if blind:
        parts.append(join(*blind).material('wood_painted', ('green', 'sanayi_blue', 'brown', 'turquoise')[seed % 4]))
    if lamps:
        home.append(join(*lamps).turn(y=turn).move(x, y, z))
    return join(*parts).turn(y=turn).move(x, y, z)


def town(pack: Pack) -> None:
    """The back row: what looks over the roofs of the street, half as detailed as they are."""
    tile_, tin = ('concrete', 'brick', -0.2), ('rust', 'rust_light')
    near_ = [(-26.8, 45.5, 7, 6.5, 6.2, 12, ('plaster', 'plaster_old'), tile_, True), (-13.2, 47.5, 5.5, 5, 3.6, -6, ('plaster', 'pink', -0.4), tile_, True), (-4.6, 46.5, 6.5, 7, 5.4, 4, ('plaster', 'chalk'), tile_, True), (5.5, 44.0, 7.5, 6, 7.4, -9, ('plaster', 'plaster_blue'), tile_, False),
             (15.5, 42.0, 6.5, 7, 5.6, 14, ('plaster', 'cream'), tile_, True), (26.0, 43.5, 7, 6, 8.8, -4, ('plaster', 'mustard', -0.5), tile_, False), (-36.5, 42.0, 7, 7, 5.6, 25, ('plaster', 'plaster_green'), tile_, True),
             (-46.0, 30.0, 6, 7, 6.0, 40, ('plaster', 'cream'), tile_, True), (-47.0, -1.0, 6.5, 6, 7.4, -20, ('plaster', 'plaster_blue'), tile_, False), (50.0, 5.0, 6, 7, 5.8, 20, ('plaster', 'plaster_old'), tile_, True), (52.5, 27.0, 6, 6, 5.2, 60, ('plaster', 'chalk'), tile_, True),
             (-26.0, -17.0, 7, 6, 7.6, 5, ('plaster', 'pink', -0.4), tile_, False), (-12.0, -19.0, 8, 6, 5.6, -8, ('plaster', 'cream'), tile_, True), (3.0, -20.0, 7, 6, 8.4, 3, ('plaster', 'plaster_green'), tile_, False), (17.0, -18.0, 8, 6, 5.8, 9, ('plaster', 'plaster_old'), tile_, True), (30.0, -16.0, 6, 6, 7.0, -12, ('plaster', 'chalk'), tin, True)]
    home = []
    pack.add('far-town', join(*[_house(*h[:8], i, h[8], home=home) for i, h in enumerate(near_)]).paint('dirt', 0.25), allow=('floating',))
    small = []
    rng = chance('village', 2)
    for i, (x, z) in enumerate(((-8.5, 63.5), (-5.5, 65.5), (-11.0, 66.0), (-7.0, 68.5), (-2.8, 63.0), (3.5, 66.0), (6.8, 68.0), (9.2, 65.0), (-57, 44), (-60, 46.5), (-55.5, 48), (-66, 5), (-64, -2), (60, 18), (63, 12), (20, 66), (-20, -43), (8, -46))):
        small.append(_house(x, z, float(rng.uniform(1.5, 2.2)), float(rng.uniform(1.4, 2.0)), float(rng.uniform(1.1, 1.8)), float(rng.uniform(-40, 40)), ('plaster', ('chalk', 'cream', 'plaster_old')[i % 3]), tile_, 40 + i, True, 0.42, home))
    # The mosque of the village up there; its minaret is the one thing in the picture that is quite straight.
    m = _on(-10.4, 69.0)
    mosque = join(lathe([(1.0, 0), (1.0, 0.8), (0.95, 0.85), (0.8, 1.25), (0.45, 1.6), (0, 1.75)], sides=10, wobble=0).smooth(50), lathe([(0.16, 0), (0.15, 2.9), (0.24, 2.95), (0.24, 3.1), (0.12, 3.12), (0.11, 3.7), (0, 4.4)], sides=7, wobble=0).move(1.3, 0, 0)).move(m - [0, 0.2, 0]).project().material('plaster', 'white').material('sheet', 'zinc', where=lambda p, n: (p[:, 1] > m[1] + 0.75) & (p[:, 0] < m[0] + 1.02) | (p[:, 1] > m[1] + 3.5))
    # A water tower, because somebody once meant to have industry.
    t = _on(-19.6, 47.0)
    tower = join(*[peg(t + [np.cos(a) * 1.25, -0.4, np.sin(a) * 1.25], t + [np.cos(a) * 0.85, 7.6, np.sin(a) * 0.85], 0.09, 4) for a in np.arange(5) * 1.2566], *[peg(t + [np.cos(a) * 1.1, 3.4, np.sin(a) * 1.1], t + [np.cos(a + 1.2566) * 0.95, 6.0, np.sin(a + 1.2566) * 0.95], 0.05, 3) for a in np.arange(5) * 1.2566]).material('rust', 'rust')
    drum = lathe([(0, 0), (1.35, 0.35), (1.5, 0.6), (1.5, 2.2), (1.3, 2.5), (0, 3.15)], sides=12, wobble=0.01).smooth(45).project(seed=3).move(t + [0, 7.4, 0]).material('paint', 'plaster_blue', -0.4).material('rust', 'rust', where=lambda p, n: (noise(p, 1.2, 4) > 0.12) & (p[:, 1] < t[1] + 9.2))
    pack.add('glow:town', join(*home).material('glow', 'glow_warm', glow=True), allow=('floating',))
    pack.add('far-village', join(*small, mosque, tower, drum), allow=('floating',))


def railway(pack: Pack) -> None:
    """Out of one tunnel, over six arches, into the next. A train does come, says everybody."""
    z = lambda x: 54.0 + 0.006 * (x + 14) ** 2
    y = 6.9
    x = np.linspace(-41, -1.5, 34)
    c = np.column_stack([x, np.full(len(x), y), z(x)])
    bed = [showing(Shape.grid(np.stack([c + [0, 0, -0.45], c + [0, 0, 0.45]], 1)), (0, 1, 0)).material('concrete', 'grey_warm'), showing(Shape.grid(np.stack([c + [0, 0, -0.45], c + [0, -0.42, -0.45]], 1)), (0, 0, -1)).material('concrete', 'chalk')]
    piers = []
    for a in np.arange(-38.5, -3, 2.6):
        g = float(land(a, z(a)))
        if y - g > 0.9:
            piers.append(showing(quad((a - 0.26, g - 0.3, z(a) - 0.4), (a + 0.26, g - 0.3, z(a) - 0.4), (a + 0.2, y - 0.4, z(a) - 0.4), (a - 0.2, y - 0.4, z(a) - 0.4)), (0, 0, -1)))
            for s in (-1, 1):           # the haunches of an arch
                t = np.linspace(0, np.pi / 2, 5)
                rim = np.stack([a + s * (0.2 + 1.1 * (1 - np.cos(t))), y - 0.4 - 1.1 * (1 - np.sin(t))], 1)
                piers.append(showing(Shape.from_faces([(a + s * 0.2, y - 0.4, z(a) - 0.41), *[(u, v, z(a) - 0.41) for u, v in rim]], [np.arange(6)]), (0, 0, -1)))
            piers.append(showing(quad((a + 0.26, g - 0.3, z(a) - 0.4), (a + 0.26, g - 0.3, z(a) + 0.4), (a + 0.2, y - 0.4, z(a) + 0.4), (a + 0.2, y - 0.4, z(a) - 0.4)), (1, 0, 0)))
    train = []
    for i, (long, colour) in enumerate(((1.5, 'tomato'), (1.9, 'green_dark'), (1.9, 'cream'), (1.9, 'green_dark'))):
        a = -24.0 + i * 2.05
        d = np.degrees(np.arctan2(-(z(a + 0.5) - z(a - 0.5)), 1.0))
        w = [showing(quad((-long / 2, 0.1, -0.3), (long / 2, 0.1, -0.3), (long / 2, 0.85, -0.3), (-long / 2, 0.85, -0.3)), (0, 0, -1)), showing(quad((-long / 2, 0.85, -0.32), (long / 2, 0.85, -0.32), (long / 2, 0.97, 0), (-long / 2, 0.97, 0)), (0, 1, -1)), *[showing(quad((s * long / 2, 0.1, -0.3), (s * long / 2, 0.1, 0.3), (s * long / 2, 0.9, 0.3), (s * long / 2, 0.9, -0.3)), (s, 0, 0)) for s in (-1, 1)]]
        body_ = join(*w).material('enamel', colour)
        glass = join(*[showing(quad((u, 0.5, -0.31), (u + 0.22, 0.5, -0.31), (u + 0.22, 0.75, -0.31), (u, 0.75, -0.31)), (0, 0, -1)) for u in np.arange(-long / 2 + 0.12, long / 2 - 0.25, 0.36)]).material('lens', 'glow_warm' if i else 'ink')
        train.append(join(body_, glass).turn(y=float(d)).move(a, y + 0.02, z(a)))
    portals = []
    for a, s in ((-40.6, 1), (-1.9, -1)):
        portals.append(join(quadbox(a - 0.9 * s, y - 1.2, z(a), 1.8, 3.2, 2.4).material('concrete', 'grey_warm'), low_ball(2.6, 9, 5).scale(1.3, 0.9, 1).wobble(0.6, 1.5, 3).move(a - 2.0 * s, y - 0.4, z(a) + 0.4).smooth(180).project().material('felt', 'olive'),
                            showing(quad((a + 0.02 * s, y, z(a) - 0.5), (a + 0.02 * s, y, z(a) + 0.5), (a + 0.02 * s, y + 1.35, z(a) + 0.35), (a + 0.02 * s, y + 1.35, z(a) - 0.35)), (s, 0, 0)).material('rubber', 'soot')))
    pack.add('far-railway', join(*bed, join(*piers).material('concrete', 'chalk'), *portals), allow=('floating',))
    pack.add('node:train', join(*train), pivot=(-24.0, y, float(z(-24.0))), allow=('floating',))


def quadbox(x, y, z, w, h, d) -> Shape:
    s = [quad((x - w / 2, y, z - d / 2), (x + w / 2, y, z - d / 2), (x + w / 2, y + h, z - d / 2), (x - w / 2, y + h, z - d / 2)), quad((x - w / 2, y + h, z - d / 2), (x + w / 2, y + h, z - d / 2), (x + w / 2, y + h, z + d / 2), (x - w / 2, y + h, z + d / 2)),
         quad((x - w / 2, y, z - d / 2), (x - w / 2, y, z + d / 2), (x - w / 2, y + h, z + d / 2), (x - w / 2, y + h, z - d / 2)), quad((x + w / 2, y, z - d / 2), (x + w / 2, y, z + d / 2), (x + w / 2, y + h, z + d / 2), (x + w / 2, y + h, z - d / 2))]
    return join(*[showing(q, v) for q, v in zip(s, ((0, 0, -1), (0, 1, 0), (-1, 0, 0), (1, 0, 0)))])


def quince(pack: Pack) -> None:
    """Fourteen metres of concrete, says the mayor's plate. From here it is as big as a real one."""
    at = _on(*QUINCE)
    fruit = lathe([(0.12, 0.10), (0.5, 0.0), (1.02, 0.34), (1.24, 0.95), (1.12, 1.6), (0.78, 2.08), (0.5, 2.42), (0.42, 2.62), (0.2, 2.6), (0, 2.5)], sides=16, wobble=0).smooth(180)
    fruit.warp(lambda p: p * np.column_stack([1 + 0.07 * np.cos(np.arctan2(p[:, 2], p[:, 0]) * 5), np.ones(len(p)), 1 + 0.07 * np.cos(np.arctan2(p[:, 2], p[:, 0]) * 5)])).turn(z=-7)
    fruit.project(seed=2).material('concrete', 'yellow').material('concrete', 'concrete', where=lambda p, n: noise(p, 0.9, 5) > 0.26)
    leaf = showing(Shape.from_faces([(0, 0, 0), (0.35, 0.12, 0.5), (0.1, 0.3, 1.25), (-0.35, 0.1, 0.6)], [[0, 1, 2, 3]]), (0, 1, 0))
    leaf = join(leaf, showing(leaf.copy(), (0, -1, 0)).move(0, -0.02, 0)).turn(y=150).move(0.3, 2.65, 0).material('concrete', 'green')
    stem = wire([(0.3, 2.5, 0), (0.33, 2.85, 0), (0.48, 3.1, 0.02)], 0.09, 5).material('concrete', 'brown')
    base = [lathe([(1.9, -0.5), (1.9, 0.22), (1.5, 0.24), (1.5, 0.5), (0, 0.5)], sides=10, wobble=0).smooth(20).material('concrete', 'chalk')]
    base += [peg((s * 1.75, 0.2, -0.6), (s * 1.75, 1.7, -0.6), 0.04, 3).material('steel', 'iron') for s in (-1, 1)]
    pack.add('far-quince', join(*base, join(fruit, leaf, stem).move(0, 0.45, 0)).move(at), allow=('floating',))


def arch(pack: Pack) -> None:
    """One drives into the estate below it. Every winter it loses a letter; without its K the town is called
    "sleep, iron"."""
    x, z0, z1 = ARCH, 8.35, 16.25
    mid = (z0 + z1) / 2
    blue = ('paint', 'sanayi_blue', -0.3)
    posts = []
    for z in (z0, z1):
        g = np.array([(1.0, 0), (1.0, 0.5), (0.8, 0.62), (0.72, 4.75)])
        posts.append(join(*[showing(Shape.grid(np.stack([np.array([(x - 0.42 * k, y, z - 0.42 * k), (x + 0.42 * k, y, z - 0.42 * k), (x + 0.42 * k, y, z + 0.42 * k), (x - 0.42 * k, y, z + 0.42 * k)]) for k, y in g]), False, True), (0, 0, 0))]))
        if (posts[-1].face_vectors() * (posts[-1].face_centres() - [x, 2, z])).sum() < 0:
            posts[-1]._turn_inside_out()
    legs = join(*posts).slice('y', [1.3, 1.7]).project(seed=1).material('concrete', 'chalk').material('paint', 'sanayi_blue', -0.4, where=lambda p, n: (p[:, 1] > 0.5) & (p[:, 1] < 1.3) | (p[:, 1] > 1.3) & (p[:, 1] < 1.7) & (np.floor(p[:, 1] * 5) % 2 == 0))
    boards = []
    for s in (1, -1):
        q = quad((x + s * 0.2, 4.55, z0 - 0.55), (x + s * 0.2, 4.55, z1 + 0.55), (x + s * 0.2, 6.35, z1 + 0.55), (x + s * 0.2, 6.35, z0 - 0.55)).dense(1.6)
        boards.append(showing(q, (s, 0, 0)))
    boards += [showing(quad((x - 0.2, y, z0 - 0.55), (x + 0.2, y, z0 - 0.55), (x + 0.2, y, z1 + 0.55), (x - 0.2, y, z1 + 0.55)), (0, d, 0)) for y, d in ((4.55, -1), (6.35, 1))] + [showing(quad((x - 0.2, 4.55, z), (x + 0.2, 4.55, z), (x + 0.2, 6.35, z), (x - 0.2, 6.35, z)), (0, 0, d)) for z, d in ((z0 - 0.55, -1), (z1 + 0.55, 1))]
    panel = join(*boards).project(seed=2).material(*blue).paint('dirt', lambda p, n: np.clip(0.2 + 0.4 * noise(p * [1, 0.2, 1], 0.7, 5), 0, 0.7))
    crest = [strip((-4.4, 0), (-2.2, 0.62), 0.09, 0.05, 0.05), strip((-2.2, 0.62), (2.2, 0.62), 0.09, 0.05, 0.05), strip((2.2, 0.62), (4.4, 0), 0.09, 0.05, 0.05), *[strip((a, 0.0), (a + 0.5, 0.6), 0.05, 0.04, 0.04) for a in (-2.1, -1.1, 0.0, 1.0)]]
    crown = join(*crest).aim('x', 'y').move(x + 0.02, 6.35, mid).material(*blue)

    # Seen from the street. `gone` letters left their screws and a cleaner patch.
    parts = []
    for words, high, y, wide, gone, loose in (('DEMİRKUYU', 0.78, 5.72, 6.9, (5,), None), ('SANAYİ SİTESİ', 0.44, 4.93, 5.4, (2, 10), 7)):
        n = len(words)
        pitch = wide / n
        for i, sign in enumerate(words):
            if sign == ' ':
                continue
            u = (i + 0.5) * pitch - wide / 2
            one = letters(sign, high, None, 'plate', 0.4)
            one.move(-(one.low[0] + one.high[0]) / 2, 0, 0)
            if i in gone:
                parts.append(one.move(u, 0.002, 0).aim('x', 'y').move(x + 0.202, y, mid).material('paint', 'navy', -0.7))
                continue
            solid = raised(sign, high, None, 0.09, ('enamel', 'cream', -0.2), ('enamel', 'wool_cream', -0.4), 'plate', 0.35)
            solid.move(-(solid.low[0] + solid.high[0]) / 2, 0, 0)
            if i == loose:              # by its last screw
                solid.turn(y=-38, at=(0, 0, -high * 0.45)).move(0, 0, high * 0.22)
            parts.append(solid.move(u, 0, 0).aim('x', 'y').move(x + 0.202, y, mid))
    parts.append(letters('HOŞ GELDİNİZ', 0.62, 6.2, 'plate', 0.4).aim('-x', 'y').move(x - 0.204, 5.4, mid).material('paint', 'cream', -0.3))
    pack.add('far-arch', join(legs, panel, crown, *parts), solid=True, allow=('floating',))


def build(pack: Pack) -> None:
    arch(pack)
    hills(pack)
    planting(pack)
    town(pack)
    railway(pack)
    quince(pack)
