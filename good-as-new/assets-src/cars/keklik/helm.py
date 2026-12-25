"""What hands and feet do in the Keklik: wheel, column and stalks, gear lever, handbrake, three pedals and
the mat under them.

The wheel is where the hands of the game expect it. Its rim is cast round a steel ring and has cracked
where the spokes go in, as they all do; between ten and two it is polished by thirty years of driving.
"""
import numpy as np

from cars.keklik import bird
from cars.keklik.board import CHROME, knob
from lib import *
from lib.lean import bar, cut_out, hexed, jagged, limb, stroke, wire
from lib.shape import aiming, unit
from cars.keklik.sewn import flat, loft, skin, stack

WHEEL = np.array([-0.34, 0.85, -0.154])
TILT = 56.4
RIM, THICK = 0.197, 0.0118
WAY = np.array([0, np.cos(np.radians(TILT)), np.sin(np.radians(TILT))])       # from the bulkhead to the driver
BLACK = ('bakelite', 'bakelite_black')
FLOOR = 0.262


def on_column(far: float) -> np.ndarray:
    """A place in the middle of the column, so many metres before the wheel."""
    return WHEEL - WAY * far


def rim() -> Shape:
    n, m = 40, 7
    a, b = np.arange(n) / n * 2 * np.pi, np.arange(m) / m * 2 * np.pi
    aa, bb = np.meshgrid(a, b, indexing='ij')
    # Hollows for the fingers, on the side away from the driver.
    thick = THICK * (1 - 0.13 * (np.arange(n) % 2)[:, None] * np.maximum(-np.sin(bb), 0))
    r = RIM + np.cos(bb) * thick
    body = Shape.grid(np.stack([np.sin(aa) * r, np.sin(bb) * thick * 1.08, -np.cos(aa) * r], -1), True, True)
    if (body.face_vectors() * (body.face_centres() - _core(body.face_centres()))).sum() < 0:
        body._turn_inside_out()
    body.smooth(70).project(seed=4).material('bakelite', 'extra')
    # Where the hands lie: ten to two, and the left one at half past eight.
    for angle, much in ((-52, 0.8), (46, 0.65), (-104, 0.45)):
        t = np.radians(angle)
        body.paint('bare', near((np.sin(t) * RIM, 0.004, -np.cos(t) * RIM), 0.105) * much)
    return body.paint('dirt', lambda p, n: 0.12 + 0.25 * (n[:, 1] < 0))


def _core(p) -> np.ndarray:
    k = np.hypot(p[:, 0], p[:, 2])
    return np.column_stack([p[:, 0] / k * RIM, 0 * k, p[:, 2] / k * RIM])


def split(angle: float, wide: float, seed: int, colour='oil_black') -> Shape:
    """A crack all round the rim, which has let the grime in. It doesn't run quite straight."""
    rng = chance('split', angle, seed=seed)
    b = np.arange(12) / 12 * 2 * np.pi
    r = THICK * 1.10                # fewer corners than the rim has, or shallower, and it would drown at some of them
    rows = []
    path_ = np.cumsum(rng.normal(0, 0.0010, 12))
    path_ -= np.linspace(0, path_[-1], 12)
    for s in (-1, 1):
        off = path_ + s * wide / 2 * rng.uniform(0.6, 1.2, 12)
        rows.append(np.column_stack([off, np.sin(b) * r * 1.08, np.cos(b) * r]))
    s = Shape.grid(np.stack(rows), False, True)
    if (s.face_vectors() * (s.face_centres() * [0, 1, 1])).sum() < 0:
        s._turn_inside_out()
    return s.smooth(80).project().wear(bare=0).material('rubber', colour, clean=True).move(0, 0, -RIM).turn(y=-angle)


def spokes() -> Shape:
    """Two of pressed steel with three slots each, and the ring one can hoot with."""
    parts = []
    for s in (-1, 1):
        t = np.linspace(0, 1, 7)
        x = 0.040 + t * (RIM - 0.044)
        drop_ = 0.016 * np.sin(t * np.pi * 0.5) ** 2 + 0.004
        y = -0.020 + 0.022 * t ** 1.5
        half = 0.0215 - 0.0085 * np.sin(np.pi * np.clip(t * 1.05, 0, 1))
        row = lambda k, h: np.column_stack([s * x, y + h, drop_ + half * k])
        parts.append(loft(np.stack([row(k, h) for k, h in ((-1, 0), (-0.80, 0.0032), (0.80, 0.0032), (1, 0), (0.8, -0.0022), (-0.8, -0.0022))], 1), angle=45).material(*CHROME))
        for k in (0.30, 0.50, 0.68):
            i = lambda q: np.interp(k, t, q)
            parts.append(flat(stadium(0.0165, 0.0080), 'soot', 0.0004, 'rubber', clean=True).aim((-s * 0.17, 1, 0)).move(s * i(x), i(y) + 0.0032, i(drop_)))
    a = np.radians(np.linspace(104, 256, 17))
    r = 0.118
    horn = tube(Curve(np.column_stack([np.sin(a) * r, np.full(17, -0.0015), -np.cos(a) * r])), 0.0048, sides=5, step=1, angle=9).material(*CHROME)
    feet = [bar((np.sin(q) * r, -0.002, -np.cos(q) * r), (np.sin(q) * (r - 0.004), -0.017, -np.cos(q) * (r - 0.030)), 0.0032, 6).material(*CHROME) for q in np.radians([107, 253])]
    return join(*parts, horn, *feet)


def partridge(size: float) -> Shape:
    """The bird of the car, enamel in cells of brass, as on the badge in front."""
    at = lambda q: np.array(q) * size
    lay = lambda q, colour, k: flat(at(q), colour, 0.0009 + k * 0.00025, 'enamel', clean=True)
    cell = cut_out(bird.grown(at(bird.BODY), 0.0006), 0.0007, back=False).material('brass', 'brass')
    x, y = bird.EYE
    return join(cell, lay(bird.BODY, 'plaster_old', 0), lay(bird.BACK, 'grey_warm', 1), lay(bird.THROAT, 'white', 1), lay(bird.band(), 'oil_black', 2), *[lay(q, 'bakelite_brown', 1) for q in bird.bars(4)],
                *[lay(q, 'tomato', -1) for q in bird.legs(0.10)], lay(bird.BEAK, 'tomato', 1), lay(disc(0.085, 7, (x, y)), 'tomato', 3), lay(disc(0.045, 5, (x, y)), 'oil_black', 4))


def hub() -> Shape:
    dome = lathe([(0.0500, -0.0300), (0.0530, -0.0180), (0.0520, -0.0060), (0.0465, 0.0010)], 0, 22, wobble=0).smooth(50).material(*BLACK)
    ring_ = lathe([(0.0470, 0.0002), (0.0455, 0.0038), (0.0415, 0.0046), (0.0400, 0.0028)], 0, 22, wobble=0).smooth(50).material(*CHROME)
    button = lathe([(0.0402, 0.0030), (0.0330, 0.0072), (0.0180, 0.0098), (0, 0.0104)], 0, 20, wobble=0).smooth(60).material('enamel', 'sour_cherry')
    return join(dome, ring_, button.paint('bare', near((0.012, 0.010, 0.012), 0.022) * 0.4), partridge(0.0225).move(0.0010, 0.0098, 0.0005))


def wheel(pack) -> None:
    """`steering`: turned about its +Y, which looks at the driver."""
    cracks_ = [split(a, w, i) for i, (a, w) in enumerate(((-84, 0.0024), (83, 0.0018), (97, 0.0011), (-101, 0.0010), (14, 0.0013), (178, 0.0015), (152, 0.0009)))]
    pack.add('steering', join(rim(), *cracks_, spokes(), hub()), at=WHEEL, aim=WAY, up='y', axis=(0, 1, 0), ends=(480, -480), r=RIM)
    for side, angle in (('l', -62), ('r', 62)):
        t = np.radians(angle)
        at = WHEEL + aiming(WAY, 'y') @ np.array([np.sin(t) * RIM, 0, -np.cos(t) * RIM])
        pack.grip(f'steering_{side}', at, aim=WAY, up=aiming(WAY, 'y') @ np.array([np.cos(t), 0, np.sin(t)]), parent='steering')


def column(pack) -> None:
    m = aiming(WAY, 'y')
    lay = lambda s, far=0.0: s.transform(m).move(on_column(far))
    # Two half shells, held by screws, over what one doesn't want to see.
    def at(y, w, h, low):
        a = np.arange(14) / 14 * 2 * np.pi
        return np.column_stack([np.cos(a) * w, np.full(14, y), np.where(np.sin(a) > 0, np.sin(a) * low, np.sin(a) * h)])
    shell = loft([at(-0.032, 0.0400, 0.0335, 0.0400), at(-0.036, 0.0440, 0.0365, 0.0440), at(-0.110, 0.0425, 0.0335, 0.0440), at(-0.225, 0.0360, 0.0265, 0.0370)], angle=50).material(*BLACK)
    seam = [skin([[(s * w * 1.004, y, -0.0008), (s * w * 1.004, y, 0.0012)] for y, w in ((-0.037, 0.0440), (-0.110, 0.0425), (-0.224, 0.0370))], towards=(s * 9, 0, 0)).material('rubber', 'soot', clean=True) for s in (-1, 1)]
    post = lathe([(0.0195, -0.655), (0.0195, -0.20)], 0, 10, wobble=0).smooth(40).material('paint', 'charcoal')
    neck = lathe([(0.0500, -0.034), (0.0470, -0.029), (0.0, -0.029)], 0, 20, wobble=0).smooth(40).material(*BLACK)
    pack.add('column', lay(join(shell, *seam, post, neck)))
    for name, s, colour in (('turn', -1, 'wool_cream'), ('beam', 1, 'wool_cream')):
        root = np.array([s * 0.036, -0.064, -0.004])
        tip = np.array([s * 0.176, -0.044, 0.010])
        arm = wire([root, root + [s * 0.030, 0.004, 0], tip], 0.0040, 7).material(*CHROME)
        head = limb([tip - [s * 0.034, 0.005, 0.003], tip - [s * 0.018, 0.002, 0.001], tip + [s * 0.012, 0.001, 0]], [0.0052, 0.0076, 0.0080, 0.0062], 8).material('bakelite', colour)
        stalk = pack.add(f'stalk_{name}', join(arm, head).transform(m).move(on_column(0) - 0), pivot=on_column(0) + m @ root, parent='column', axis=tuple(np.round(m @ [0, 1, 0], 5)), ends=(-12, 12))
        pack.grip(f'stalk_{name}', on_column(0) + m @ tip, aim=WAY, parent=stalk)


# --- between the seats --------------------------------------------------------------------------------------------

GEAR = np.array([0.0, 0.392, -0.150])
KNOB = np.array([0.012, 0.668, -0.048])
LEAN = (0.05, 1, 0.22)          # how its bellows stand


def boot(rings: int, r0: float, r1: float, tall: float, sides=12, square=0.45) -> Shape:
    """Rubber bellows, broad and four-cornered at the foot, narrow at the lever."""
    a = np.arange(sides) / sides * 2 * np.pi
    corner = 1 + 0.16 * np.abs(np.sin(2 * a)) ** 2
    rows = []
    for i in range(rings * 2 + 1):
        t = i / (rings * 2)
        r = (r0 + (r1 - r0) * t ** 0.72) * (1.0 if i % 2 == 0 else 0.74 + 0.10 * t)
        k = 1 + (corner - 1) * max(0, 1 - t / square)
        rows.append(np.column_stack([np.cos(a) * r * k, np.full(sides, tall * (t + (0.02 if i % 2 else 0))), np.sin(a) * r * k]))
    return loft(rows, ends=False, angle=28).material('rubber', 'grey_dark').paint('dirt', 0.3)


def gear(pack) -> None:
    """The lever, bent back towards the driver, and its knob: the numbers on it can be felt but no longer read."""
    plate_ = stack((0.158, 0.172, 0.030, -0.018), (0.158, 0.172, 0.030, 0.0035), (0.148, 0.162, 0.026, 0.0060), angle=40).material(*CHROME).move(*GEAR)
    way = unit(KNOB - GEAR)
    skirt = boot(3, 0.066, 0.0125, 0.105).aim(LEAN).move(GEAR + [0, 0.004, 0])
    pack.add('gear_plate', join(plate_, *[hexed(0.005, colour='zinc', washer=False).scale(0.9).move(GEAR + [sx * 0.066, 0.006, sz * 0.072]) for sx in (-1, 1) for sz in (-1, 1)]), allow=('floating',))
    lever = wire([GEAR + [0, 0.01, 0], GEAR + [0.004, 0.085, 0.020], KNOB - way * 0.004], 0.0066, 8, bend='soft').material(*CHROME)
    head = lathe([(0.0098, -0.020), (0.0125, -0.014), (0.0215, 0.000), (0.0245, 0.013), (0.0220, 0.026), (0.0125, 0.0335), (0, 0.0350)], 0, 18, wobble=0).smooth(60).material(*BLACK)
    gates = [((-0.0070, 0.0060), (-0.0070, -0.0060)), ((0.0, 0.0060), (0.0, -0.0060)), ((0.0070, 0.0060), (0.0070, 0.0)), ((-0.0070, 0.0), (0.0070, 0.0))]
    h = [flat(stroke([a, b], 0.0013), 'wool_cream', 0.0352).warp(lambda p: p - [0, 1, 0] * (np.hypot(p[:, 0], p[:, 2])[:, None] ** 2 * 12)) for a, b in gates]
    knob_ = join(head.paint('bare', near((0, 0.034, 0), 0.020) * 0.8), *h).aim(way + [0, 0.35, 0.05], up='y').move(KNOB)
    node = pack.add('gear_lever', join(lever, skirt, knob_), pivot=GEAR, axes=(1, 0, 0, 0, 0, 1), swing=9)
    pack.grip('gear_lever', KNOB + [0, 0.032, 0.004], aim=(0, 1, 0.25), parent=node)


def handbrake(pack) -> None:
    """Between the seats, lying down. Pulled up it stands at 34 degrees, one notch more every autumn."""
    at = np.array([0.0, 0.412, 0.205])
    housing = stack((0.066, 0.170, 0.018, -0.040), (0.066, 0.170, 0.018, 0.004), (0.054, 0.156, 0.014, 0.012), angle=40).material('vinyl', 'grey_dark').move(at + [0, -0.010, 0.0])
    slot = flat(stadium(0.110, 0.020), 'soot', 0.0126, 'rubber', clean=True).turn(y=90).move(at + [0, -0.010, 0])
    pack.add('handbrake_box', join(housing, slot))
    tip = at + [0, 0.062, -0.265]
    way = unit(tip - at)
    arm = loft([np.array([(-0.0035, *(at + o)[1:]), (0.0035, *(at + o)[1:]), (0.0035, *(at + o + u)[1:]), (-0.0035, *(at + o + u)[1:])]) for o, u in
                ((np.array([0, -0.008, 0.02]), np.array([0, 0.020, 0])), (np.array([0, 0.002, -0.05]), np.array([0, 0.020, 0])), (np.array([0, 0.022, -0.13]), np.array([0, 0.014, 0])))], angle=30).material('steel', 'steel')
    grip_ = limb([tip - way * 0.140, tip - way * 0.075, tip], [0.0115, 0.0140, 0.0148, 0.0120], 8).material('rubber', 'rubber')
    ribs = [lathe([(0.0148, -0.0016), (0.0160, 0), (0.0148, 0.0016)], 0, 8, wobble=0).aim(way).move(tip - way * d) for d in (0.032, 0.052, 0.072)]
    press = bar(tip - way * 0.002, tip + way * 0.014, 0.0062, 8).material(*CHROME)
    node = pack.add('handbrake', join(arm, grip_, join(ribs).material('rubber', 'rubber'), press), pivot=at, axis=(1, 0, 0), ends=(0, 34))
    pack.grip('handbrake', tip - way * 0.055 + [0, 0.014, 0], aim=(0, 1, 0.2), up='-z', parent=node)


# --- below ----------------------------------------------------------------------------------------------------------

PIVOT = np.array([0, 0.628, -0.590])
PEDALS = {'clutch': (-0.478, 0.076), 'brake': (-0.352, 0.084), 'gas': (-0.222, 0.056)}


def pad_(w: float, h: float, worn: float) -> Shape:
    """A rubber shoe on a steel plate. Whoever drives has rubbed the ribs off where the ball of the foot lies."""
    plate_ = stack((w, h, 0.010, -0.0010), (w, h, 0.010, 0.0055), (w - 0.006, h - 0.006, 0.008, 0.0085), angle=45).material('rubber', 'rubber')
    ribs = []
    for i in range(5):
        z = (i - 2) * h / 6.4
        tall = 0.0030 * (1 - worn * np.exp(-((i - 2.4) / 1.3) ** 2))
        if tall > 0.0009:
            ribs.append(skin([[(-w * 0.38, 0.0083, z - 0.0032), (w * 0.38, 0.0083, z - 0.0032)], [(-w * 0.37, 0.0085 + tall, z - 0.0012), (w * 0.37, 0.0085 + tall, z - 0.0012)],
                              [(-w * 0.37, 0.0085 + tall, z + 0.0012), (w * 0.37, 0.0085 + tall, z + 0.0012)], [(-w * 0.38, 0.0083, z + 0.0032), (w * 0.38, 0.0083, z + 0.0032)]], towards=(0, 9, 0)).material('rubber', 'rubber'))
    shine = flat(disc(w * 0.24, 9), 'steel', 0.0087, 'steel').scale(1, 1, 0.7).move(w * 0.05, 0, h * 0.07) if worn > 0.8 else None
    return join(plate_, *ribs, *([shine] if shine else []))


def pedals(pack) -> None:
    rail = bar((-0.535, *PIVOT[1:]), (-0.160, *PIVOT[1:]), 0.0085, 8).material('steel', 'iron')
    cheeks = [cut_out(rounded([(-0.030, -0.040), (0.045, -0.055), (0.045, 0.060), (-0.020, 0.030)], 0.010, 1), 0.004).aim('x', up='y').move(x, *PIVOT[1:]) for x in (-0.538, -0.162)]
    springs = [spring_(np.array([-0.330, 0.590, -0.612]), np.array([-0.330, 0.500, -0.655]))]
    pack.add('pedal_rail', join(rail, join(cheeks).material('paint', 'charcoal'), *springs), allow=('floating',))
    for name, (x, w) in PEDALS.items():
        long = name == 'gas'
        foot = np.array([x, 0.392 if long else 0.412, -0.500 if long else -0.488])
        look = unit(np.array([0, 0.62, 0.78]))
        top = np.array([x, *PIVOT[1:]])
        shape = pad_(w, 0.126 if long else 0.070, {'clutch': 0.6, 'brake': 0.95, 'gas': 0.7}[name]).aim(look, up='y').move(foot)
        back = foot - look * 0.002
        arm = wire([top, top + [0, -0.070, 0.030], back + [0, 0.030, -0.030], back], 0.0062, 5, bend='soft').material('paint', 'charcoal')
        boss = lathe([(0.0155, -0.013), (0.0155, 0.013)], 0, 8, wobble=0).smooth(40).aim('x').move(top).material('paint', 'charcoal')
        pack.add(f'pedal_{name}', join(shape, arm, boss), pivot=top, axis=(1, 0, 0), ends=(0, 16 if long else 21))


def spring_(a, b) -> Shape:
    n, turns = 17, 3
    t = np.linspace(0, 1, n)
    way = unit(b - a)
    p = np.column_stack([np.cos(t * turns * 2 * np.pi) * 0.008, t * np.linalg.norm(b - a), np.sin(t * turns * 2 * np.pi) * 0.008])
    return tube(Curve(p), 0.0016, sides=3, step=1, angle=60).aim(way).move(a).material('steel', 'zinc')


MAT = (-0.590, -0.500, -0.165, -0.055)       # x0, z0, x1, z1


def mat(pack) -> None:
    """Rubber, with ribs that are to keep it where it is. `creep`: how far it goes under the pedal on the right."""
    x0, z0, x1, z1 = MAT
    w, d, at = x1 - x0, z1 - z0, np.array([(x0 + x1) / 2, FLOOR + 0.0070, (z0 + z1) / 2])
    slot = pack.add('slot:mat_driver', None, at=at, slides=(0.10, 0, -0.045))
    for state in ('new', 'worn'):
        old = state == 'worn'
        def lie(p):
            y = p[:, 1].copy()
            a, b = p[:, 0] / w * 2, p[:, 2] / d * 2
            y += 0.0012 * np.sin(p[:, 0] * 31 + 1) * np.sin(p[:, 2] * 27)
            # It has a will of its own at the corners, and the front one on the right looks for the pedal.
            y += (0.036 if old else 0.010) * np.clip(a * 0.9 - b * 0.9 - 0.9, 0, 1) ** 1.6
            y += (0.020 if old else 0.0) * np.clip(-a - b * 0.9 - 1.1, 0, 1) ** 1.6
            return np.column_stack([p[:, 0], y, p[:, 2]])
        x, z = np.linspace(-w / 2, w / 2, 4), np.linspace(-d / 2, d / 2, 5)
        edge = rounded([(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2 - 0.05), (w / 2 - 0.05, d / 2), (-w / 2 + 0.05, d / 2), (-w / 2, d / 2 - 0.05)], 0.018, 2)
        hole = [jag(0.070, 0.046, 3) + [0.030, -0.075]] if old else []
        sheet_ = cut_out(edge * [1, -1], 0.0035, 0.001, hole, back=False).slice('x', x[1:-1]).slice('z', z[1:-1]).material('rubber', 'rubber')
        line = np.column_stack([edge[:, 0], np.full(len(edge), 0.0045), edge[:, 1]]) * [0.975, 1, 0.975]
        bead = tube(Curve(line, True), 0.0042, sides=3, step=0.16, angle=40).material('rubber', 'rubber')
        ribs = []
        for i in range(9):
            q = (i - 4) * w / 10.2
            run = np.linspace(-d / 2 + 0.035, d / 2 - 0.045, 4)
            if old and i in (5, 6):         # the heel has been here
                run = run[run < 0.02] if i == 5 else run[run < -0.02]
            r = np.stack([np.column_stack([np.full(len(run), q + o), np.full(len(run), h), run]) for o, h in ((-0.0056, 0.0034), (0, 0.0070), (0.0056, 0.0034))])
            ribs.append(skin(r, towards=(0, 9, 0), angle=30).material('rubber', 'rubber'))
        shape = join(sheet_, bead, *ribs).warp(lie)
        if old:
            shape.paint('bare', near((0.045, 0.005, 0.06), 0.13) * 0.35).paint('dirt', 0.6)
        pack.add(f'is:{state}:mat_driver', shape, at=at, parent=slot, allow=('floating',))
    pack.grip('mat_driver', at + [0.0, 0.01, d / 2 - 0.02], aim='y', parent=slot)


def jag(w, h, seed):
    return jagged((0, 0), w, h, seed, 0.16, 13)


def helm(pack) -> None:
    wheel(pack)
    column(pack)
    gear(pack)
    handbrake(pack)
    pedals(pack)
    mat(pack)
