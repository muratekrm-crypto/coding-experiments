"""What stands on our forecourt: three stools, a geranium in an oil tin, a tyre for a kerb, tap and bucket."""
import numpy as np

from lib import *
from lib.chance import noise
from lib.lean import bar, brick, face, limb, showing, wire
from lib.shape import vec

from street.front_ours import OUT
from street.front_plan import HERE, OURS, letters, low_ball
from street.front_tree import leaf


def stool(seat, frame, seed) -> Shape:
    """Low, square, made by whoever had welding rods left. The strings of the seat gave up in the middle."""
    rng = chance('stool', seed=seed)
    h, a, b = 0.42, 0.145, 0.19
    legs = [bar((sx * b, 0, sz * b), (sx * a, h, sz * a), 0.018, 7) for sx in (-1, 1) for sz in (-1, 1)]
    rungs = [bar((-0.172, 0.15 + dy, s * 0.172), (0.172, 0.15, s * 0.172), 0.011, 5) for s, dy in ((-1, 0.02), (1, 0))] + [bar((s * 0.166, 0.22, -0.166), (s * 0.166, 0.22, 0.166), 0.011, 5) for s in (-1, 1)]
    feet = [lathe([(0, 0), (0.026, 0.0), (0.025, 0.036), (0.018, 0.042)], sides=7, wobble=0).move(sx * b, -0.0, sz * b).material('rubber', 'grey_dark') for sx in (-1, 1) for sz in (-1, 1)]
    n = 6
    u = np.linspace(-1, 1, n + 1)
    x, z = np.meshgrid(u, u)
    dip = (1 - x ** 2) * (1 - z ** 2)
    k = 0.185 * (1 - 0.03 * (np.abs(x * z)))
    top = np.stack([x * k, h + 0.052 - 0.034 * dip - 0.016 * (np.maximum(abs(x), abs(z)) > 0.95), z * k], -1)
    cushion_ = showing(Shape.grid(top), (0, 1, 0)).smooth(70)
    rim = np.concatenate([top[0, :-1], top[:-1, -1], top[-1, :0:-1], top[:0:-1, 0]])
    side = Shape.grid(np.stack([rim * [1, 0, 1] + [0, h - 0.004, 0], rim * [1.05, 0, 1.05] + [0, h + 0.02, 0], rim]), False, True)
    if side.face_vectors()[0] @ rim[0] < 0:
        side._turn_inside_out()
    under = showing(face(rect(0.36, 0.36, 0.02), h - 0.003), (0, -1, 0))
    s = join(cushion_, side.smooth(60), under).project(seed=seed).material(*seat)
    return join(join(*legs, *rungs).material(*frame).wear(bare=1.8), *feet, s).turn(y=float(rng.uniform(-30, 30)))


def crate() -> Shape:
    """The third stool is a lemonade crate with a cushion somebody's aunt knitted."""
    wood = []
    for sx in (-1, 1):
        wood += [brick(0.018, 0.34, 0.26, 0.004).move(sx * 0.2, 0, 0)]
    for y in (0.02, 0.125, 0.235):
        wood += [brick(0.44, 0.075, 0.012, 0.003, wobble=0.002).move(0, y, s * 0.137).material('wood', 'pine') for s in (-1, 1)]
    wood.append(brick(0.44, 0.012, 0.28, 0.003).move(0, 0.34, 0))
    body = join(wood)
    plain = body.surface < 0
    body.material('wood', 'oak', where=lambda *_: plain)
    word = HERE.lay(letters('GAZOZ', 0.055, 0.24, 'slab'), 0, 0.163, 0).move(0, 0, 0.1438 - OURS).material('paint', 'green', -0.4)
    pad = lathe([(0, 0), (0.17, 0.002), (0.205, 0.022), (0.175, 0.045), (0.116, 0.046), (0.114, 0.046), (0.051, 0.038), (0.049, 0.038), (0, 0.034)], sides=14, wobble=0.004).scale(1.06, 1, 0.82).move(0, 0.351, 0)
    pad.material('knit', 'tile_blue').material('knit', 'mustard', where=lambda p, n: np.hypot(p[:, 0] / 1.06, p[:, 2] / 0.82) < 0.115).material('knit', 'cream', where=lambda p, n: np.hypot(p[:, 0] / 1.06, p[:, 2] / 0.82) < 0.05)
    return join(body, word, pad)


def seats(pack: Pack) -> None:
    for i, (shape, at) in enumerate(((stool(('vinyl', 'red'), ('paint', 'grey_cool'), 1), (2.22, 5.68)), (stool(('vinyl', 'sanayi_blue'), ('paint', 'cream', -0.3), 2), (2.92, 6.62)), (crate().turn(y=-28), (2.86, 5.67))), 1):
        y = -0.026 * (at[1] - OURS) / 3.5
        if i == 2:                      # under the tree one brushes it off, or sits down on it
            shape = join(shape, leaf(0.17, 'mustard').scale(1, 0.4, 1).turn(y=130).move(0.05, 0.456, 0.03))
        pack.add(f'sit:stool_{i}', shape, at=(at[0], y, at[1]), solid=True)


def geranium(pack: Pack) -> None:
    """In an oil tin cut open with a chisel. It gets the tea that is left over, and thrives."""
    tin = lathe([(0, 0.004), (0.128, 0.0), (0.136, 0.006), (0.133, 0.02), (0.131, 0.1), (0.134, 0.106), (0.131, 0.112), (0.131, 0.24), (0.135, 0.246), (0.131, 0.252), (0.13, 0.33), (0.121, 0.328), (0.121, 0.27)], sides=18, wobble=0.002).smooth(40)
    tin.warp(lambda p: p + np.outer(np.where(p[:, 1] > 0.3, 0.014 * np.sin(np.arctan2(p[:, 2], p[:, 0]) * 7) + 0.007 * np.sin(np.arctan2(p[:, 2], p[:, 0]) * 13), 0), [0, 1, 0]))
    tin.material('enamel', 'yellow', -0.2).material('enamel', 'green_dark', -0.2, where=lambda p, n: (p[:, 1] > 0.02) & (p[:, 1] < 0.105)).material('sheet', 'zinc', where=lambda p, n: (p[:, 1] > 0.315) | (np.hypot(p[:, 0], p[:, 2]) < 0.127))
    word = letters('AYVA', 0.072, 0.17, 'slab')
    word.warp(lambda p: np.column_stack([np.sin(p[:, 0] / 0.134) * 0.1345, -p[:, 2] + 0.18, np.cos(p[:, 0] / 0.134) * 0.1345])).material('paint', 'tomato', -0.3)
    earth = lathe([(0.123, 0.285), (0.07, 0.298), (0, 0.302)], sides=10, wobble=0.004).smooth(90).material('plaster', 'walnut', -0.5)
    rng = chance('geranium', 5)
    stalks, leaves, flowers = [], [], []
    leaf_ = np.array([(0, 0, 0), *[(np.sin(a) * r, 0.006, np.cos(a) * r) for a, r in zip(np.radians([25, 60, 100, 140, 180, 220, 260, 300, 335]), (0.05, 0.062, 0.055, 0.065, 0.055, 0.065, 0.055, 0.062, 0.05))]])
    for i in range(9):
        a, out, high = i * 2.4 + rng.uniform(-0.3, 0.3), rng.uniform(0.05, 0.17), rng.uniform(0.42, 0.66)
        foot, tip = vec(np.cos(a) * 0.03, 0.29, np.sin(a) * 0.03), vec(np.cos(a) * out, high, np.sin(a) * out)
        stalks.append(wire([foot, (foot + tip) / 2 + [0, 0.05, 0], tip], 0.006, 4, 'soft'))
        for k in range(4):
            t = rng.uniform(0.35, 0.98)
            p = foot + (tip - foot) * t
            tilt, turn = rng.uniform(15, 55), np.degrees(a) + rng.uniform(-100, 100)
            one = Shape.from_faces(leaf_ * rng.uniform(0.75, 1.15), [[0, j, j + 1] for j in range(1, 9)] + [[0, 9, 1]])
            q = join(one.move(0, 0, 0.05), showing(one.copy(), (0, -1, 0)).move(0, -0.001, 0.05)).turn(x=tilt).turn(y=-turn).move(p)
            leaves.append(q)
        if i % 2 == 0:
            stem = wire([tip, tip + [np.cos(a) * 0.03, 0.1, np.sin(a) * 0.03]], 0.004, 3)
            stalks.append(stem)
            for _ in range(5):
                flowers.append(low_ball(rng.uniform(0.02, 0.03), 5, 3).turn(*rng.uniform(0, 90, 3)).move(tip + [np.cos(a) * 0.03, 0.11, np.sin(a) * 0.03] + rng.normal(0, 0.017, 3)))
    plant = join(join(stalks).material('sponge', 'olive'), join(leaves).project(seed=2).smooth(50).material('felt', 'green').material('felt', 'olive', where=lambda p, n: noise(p, 0.1, 3) > 0.25), join(flowers).smooth(60).project(seed=1).material('felt', 'tomato'))
    pack.add('front-geranium', join(tin, word, earth, plant), at=(1.80, -0.001, 5.47), turn=(0, 14, 0), solid='round', allow=('floating',))


def tyre_kerb(pack: Pack) -> None:
    """Half a tyre, dug in and painted, so that nobody parks on the geranium. Everybody has parked on it."""
    n = 13
    line = np.array([(0.21, -0.075), (0.29, -0.1), (0.33, -0.075), (0.342, -0.03), (0.342, 0.03), (0.33, 0.075), (0.29, 0.1), (0.21, 0.075)])
    a = np.linspace(-0.12, np.pi + 0.12, n)
    g = np.stack([np.column_stack([np.cos(t) * line[:, 0], np.sin(t) * line[:, 0], line[:, 1]]) for t in a])
    s = showing(Shape.grid(g), vec(0, 1, 0)).smooth(50).project(seed=2)
    s.material('rubber', 'grey_dark', -0.3)
    s.material('paint', 'white', -0.4, where=lambda p, n_: (np.floor(np.degrees(np.arctan2(p[:, 1], p[:, 0])) / 30).astype(int) % 2 == 0))
    for i, (x, z, turn) in enumerate(((2.55, 8.36, 3), (3.02, 7.78, 96))):
        pack.add(f'front-tyre_kerb_{i + 1}', s.copy(), at=(x, -0.045, z), turn=(0, turn, 0), solid=True)


def tap(pack: Pack) -> None:
    """Water for hands, radiators and the dog that comes on Thursdays."""
    x, z = -2.46, OURS + OUT
    pipe_ = join(wire([(x - 0.02, 0, z + 0.035), (x - 0.02, 0.92, z + 0.035), (x - 0.02, 0.965, z + 0.05), (x - 0.02, 0.965, z + 0.16)], 0.016, 7), *[HERE.lay(brick(0.09, 0.012, 0.03, 0.003, wobble=0), x - 0.02, h, OUT + 0.05) for h in (0.25, 0.7)]).material('sheet', 'zinc')
    lag = lathe([(0.018, 0), (0.034, 0.015), (0.036, 0.14), (0.031, 0.2), (0.035, 0.3), (0.018, 0.315)], sides=8, wobble=0.003).move(x - 0.02, 0.36, z + 0.035).material('weave', 'rag_grey')     # for the frost
    brass_ = join(limb([(x - 0.02, 0.965, z + 0.15), (x - 0.02, 0.965, z + 0.21), (x - 0.02, 0.945, z + 0.245), (x - 0.02, 0.90, z + 0.25)], (0.022, 0.024, 0.02, 0.017), 8), bar((x - 0.02, 0.97, z + 0.19), (x - 0.02, 1.03, z + 0.19), 0.011, 7)).material('brass', 'brass')
    handle = limb([(x - 0.075, 1.034, z + 0.182), (x - 0.02, 1.04, z + 0.19), (x + 0.035, 1.034, z + 0.198)], (0.011, 0.014, 0.011), 6).material('paint', 'sanayi_blue')
    pack.add('front-tap', join(pipe_, lag, brass_, handle))
    pack.sound('tap', (x, 0.9, z + 0.25))

    body = lathe([(0, 0.012), (0.105, 0.008), (0.11, 0.0), (0.116, 0.008), (0.128, 0.13), (0.134, 0.133), (0.13, 0.14), (0.146, 0.27), (0.153, 0.274), (0.149, 0.281), (0.141, 0.275), (0.122, 0.13), (0.108, 0.02), (0, 0.02)], sides=18, wobble=0.003).smooth(45)
    body.dent((0.13, 0.12, 0.05), 0.09, 0.018, towards=(-1, 0, 0)).material('sheet', 'zinc').material('paint', 'sanayi_blue', -0.4, where=lambda p, n: (p[:, 1] > 0.135) & (p[:, 1] < 0.268) & (np.hypot(p[:, 0], p[:, 2]) > 0.133))
    water = face(disc(0.134, 18), 0.215).material('lens', 'grey_cool', 0.4)
    ears = [brick(0.012, 0.05, 0.035, 0.003, wobble=0).move(s * 0.152, 0.235, 0) for s in (-1, 1)]
    handle = wire([(-0.158, 0.26, 0), (-0.15, 0.2, 0.09), (-0.07, 0.165, 0.158), (0.07, 0.16, 0.160), (0.15, 0.2, 0.09), (0.158, 0.26, 0)], 0.005, 4, 'soft')
    pack.add('front-bucket', join(body, water, join(*ears, handle).material('sheet', 'zinc')), at=(x + 0.03, -0.003, z + 0.28), solid='round')


def build(pack: Pack) -> None:
    seats(pack)
    geranium(pack)
    tyre_kerb(pack)
    tap(pack)
