"""The corner of the shop: walls, floor, roof, shutter, pit and bench, and where everything stands.

A man has worked here for fifty years, and he works on what stands in the middle. So the floor is
polished where he walks, the bench is hollow in front of the vice, and whatever broke was mended with
what lay at hand. The things themselves are modelled in things.py; this file builds the room round
them and puts them down.

Walls are drawn flat, as seen from inside: `a` along the wall to the right, `b` upwards.
"""
import numpy as np

from lib import *
from lib.curves import area
from lib.lean import brick, cut_out, face, ink, jagged, links, put, showing, stroke, wire
from lib.ops import tree
from lib.shape import rotation
from lib.solids import fill, inset, inside, tidy

from corner import things as t
from corner.things import ball_of_points, turned_ as turned

PACK = 'corner_room'
LIMIT = 110_000

LEFT, RIGHT, BACK, DOOR = -2.6, 2.9, -5.2, 5.0
TOP, TILED = 4.0, 1.5
OPEN = (-1.9, 1.5, 3.2)     # the doorway: from x, to x, height
PIT = (-0.42, 0.42, -2.3, 1.9)     # from x, to x, from z, to z
DRAIN = (0.98, -3.3)
BEAMS = (-3.15, -1.35, 0.5, 2.4, 4.2)


def build(pack: Pack) -> None:
    still = pack.add('still')     # never moves: may be merged
    loose = pack.add('loose')     # somebody could pick these up
    walls(pack, still)
    floor(pack, still)
    roof(pack, still)
    shutter(pack, still)
    bench(pack, still, loose)
    tool_wall(pack, still, loose)
    shelf(pack, still, loose)
    corner(pack, still, loose)
    left_side(pack, still, loose)
    on_floor(pack, still, loose)
    back_side(pack, still, loose)
    overhead(pack, still, loose)
    pack.finish(ground=None, reach=0.4, grime=1.15, dust=0.9)


# --- from flat drawings to walls ----------------------------------------------------------------------


def on_right(shape: Shape, z=0.0, y=0.0, out=0.0) -> Shape:
    return shape.aim('-x').move(RIGHT - out, y, z)


def on_left(shape: Shape, z=0.0, y=0.0, out=0.0) -> Shape:
    return shape.aim('x').move(LEFT + out, y, z)


def on_door(shape: Shape, x=0.0, y=0.0, out=0.0) -> Shape:
    return shape.aim('-z').move(x, y, DOOR - out)


def on_back(shape: Shape, x=0.0, y=0.0, out=0.0) -> Shape:
    return shape.aim('z').move(x, y, BACK + out)


# --- walls -----------------------------------------------------------------------------------------------


def skin(outline, holes=(), step=0.24, deep=0.03, seed=1, extra=None) -> Shape:
    """A face with holes you can look into, and points spread over it to carry stains and shade."""
    outer = np.asarray(outline, float)
    low, high = outer.min(0), outer.max(0)
    n = np.maximum(1, np.round((high - low) / step)).astype(int)
    grid = np.stack(np.meshgrid(*[np.linspace(low[i], high[i], n[i] + 1)[1:-1] for i in (0, 1)]), -1).reshape(-1, 2)
    grid = grid + chance('skin', step, seed=seed).uniform(-0.18, 0.18, grid.shape) * step
    if extra is not None:
        grid = np.concatenate([grid, extra])
    rims = [outer] + [np.asarray(h, float) if area(np.asarray(h, float)) < 0 else np.asarray(h, float)[::-1] for h in holes]
    rims = [_denser(rims[0], step * 1.4)] + rims[1:]
    grid = grid[inside(grid, rims)]
    border = np.concatenate([_denser(r, 0.06) for r in rims])
    keep = np.array([np.min(((border - q)**2).sum(1)) for q in grid]) > (step * 0.22)**2
    flat, tris = fill(rims, grid[keep])
    top = Shape.from_faces(np.column_stack([flat[:, 0], np.zeros(len(flat)), -flat[:, 1]]), tris)
    sides = [
        Shape.grid(np.stack([np.column_stack([r[:, 0], np.full(len(r), y), -r[:, 1]])
                             for y in (-deep, 0.0)], 1), True, False)
        for r in rims[1:]
    ]
    return join(top, *sides).project(seed=seed)


def _denser(q: np.ndarray, step: float) -> np.ndarray:
    return np.concatenate(
        [np.linspace(a, b, max(1, int(np.ceil(np.linalg.norm(b - a) / step))), endpoint=False) for a, b in zip(q, np.roll(q, -1, 0))])


def tiles(a0: float, a1: float, special: dict, seed: int, skip=lambda a, b: False, far=lambda a: False) -> Shape:
    """Bathroom tiles, seven rows and a border. `special` says what became of single ones, by column
    and row. Every tile was set by hand, so each lies a little differently in the light. Where the
    wall is `far` from every camera the rims are left out."""
    rng = chance('tiles', a0, a1, seed=seed)
    size, gap = 0.2, 0.0045
    columns = int(np.ceil((a1 - a0) / size - 0.02))
    parts, plain = [], ('tile_blue', 'tile_blue', 'tile_blue', 'tile_blue', 'tile_blue', 'plaster_blue', 'turquoise')
    for i in range(columns):
        left, right = a0 + i * size, min(a0 + (i + 1) * size, a1)
        for j in range(8):
            low, high = (j * size, (j + 1) * size) if j < 7 else (1.4, TILED)
            if skip((left + right) / 2, (low + high) / 2):
                continue
            what = special.get((i, j), 'plain')
            colour, shine = (plain[int(rng.integers(len(plain)))], float(rng.uniform(-0.25, 0.1))) if j < 7 else ('cream', -0.1)
            box_ = np.array([(left + gap / 2, low + gap / 2), (right - gap / 2, low + gap / 2), (right - gap / 2, high - gap / 2),
                             (left + gap / 2, high - gap / 2)])
            pieces = [box_]
            lean = rng.normal(0, 0.5, 2)
            out = rng.normal(0, 0.0007)
            if what == 'missing':
                parts.append(_mortar(box_, rng))
                continue
            if what == 'white':
                colour, shine = 'white', 0.1
            elif what == 'brown':
                colour, shine = 'brown', 0.0
            elif what == 'pale':
                colour, shine = 'blue_pale', 0.0
            elif what == 'chip':
                k = rng.uniform(0.25, 0.5, 2)
                c = int(rng.integers(4))
                q = [box_[(c + n) % 4] for n in range(4)]
                pieces = [
                    np.array([q[0] + (q[1] - q[0]) * k[0], q[1], q[2], q[3], q[0] + (q[3] - q[0]) * k[1], q[0] + (q[2] - q[0]) * 0.22])
                ]
                parts.append(_mortar(box_, rng, ridges=0))
            elif what == 'crack':
                f, g = rng.uniform(0.2, 0.45), rng.uniform(0.55, 0.8)
                p, q = box_[0] + (box_[1] - box_[0]) * f, box_[3] + (box_[2] - box_[3]) * g
                m = (p + q) / 2 + rng.uniform(-0.02, 0.02, 2)
                d = np.array([0.0014, 0])
                pieces = [np.array([box_[0], p - d, m - d, q - d, box_[3]]), np.array([p + d, box_[1], box_[2], q + d, m + d])]
            for piece in pieces:
                if len(pieces) > 1:
                    lean, out = rng.normal(0, 0.9, 2), rng.normal(0, 0.001)
                shape = face(piece, 0.009 + out) if far(piece[0, 0]) else _tile(piece, lean, out)
                parts.append(shape.material('tile', colour, shine))
            if j == 7 and what == 'plain':
                middle = box_.mean(0)
                r = 0.034
                d = np.array([(r * 1.7, 0), (0, r), (-r * 1.7, 0), (0, -r)]) + middle
                parts.append(face(d, 0.0095 + out).material('tile', 'sanayi_blue' if i % 3 else 'tomato'))
            if what == 'flower':
                middle = box_.mean(0)
                for k in range(5):
                    a = k / 5 * 2 * np.pi + 0.3
                    q = np.array([(np.cos(a + d_) * r_, np.sin(a + d_) * r_)
                                  for d_, r_ in ((0, 0.01), (-0.5, 0.045), (0, 0.062), (0.5, 0.045))])
                    parts.append(face(q + middle, 0.0098 + out).material('tile', 'sanayi_blue'))
                parts.append(face(disc(0.012, 6, middle), 0.0099 + out).material('tile', 'mustard'))
    return join(parts).project(seed=seed)


def _tile(p: np.ndarray, lean, out: float) -> Shape:
    """One tile: a face and a rounded rim, nothing behind."""
    r = 0.0045
    rows = np.stack([np.column_stack([q[:, 0], np.full(len(q), y), -q[:, 1]]) for q, y in ((p, 0.0), (inset(p, r), 0.0082))], 1)
    n = len(p)
    shape = join(Shape.grid(rows, True, False), Shape.from_faces(rows[:, 1], [np.arange(n)]))
    shape = tidy(shape)
    m = shape.middle
    return shape.turn(x=lean[0], z=lean[1], at=m).move(0, out, 0)


def _mortar(box_: np.ndarray, rng, ridges=5) -> Shape:
    """What a fallen tile leaves: grey mortar with the marks of the comb."""
    middle = box_.mean(0)
    parts = [face(middle + (box_ - middle) * 1.02, -0.003)]
    for k in range(ridges):
        u = (k + 0.5) / ridges - 0.5 + rng.uniform(-0.04, 0.04)
        high = np.ptp(box_[:, 1])
        a = middle + np.array([u * 0.17, high * (-0.43 + rng.uniform(0, 0.1))])
        b = a + np.array([rng.uniform(-0.02, 0.02), high * (0.85 - rng.uniform(0.0, 0.25))])
        w = np.array([0.009, 0])
        rows = np.array([[(a - w)[0], -0.003, -(a - w)[1]], [a[0], 0.002, -a[1]], [(a + w)[0], -0.003, -(a + w)[1]]])
        rows2 = np.array([[(b - w)[0], -0.003, -(b - w)[1]], [b[0], 0.002, -b[1]], [(b + w)[0], -0.003, -(b + w)[1]]])
        parts.append(Shape.grid(np.stack([rows2, rows])))
    return join(parts).material('concrete', 'grey_warm')


def plaster(a0: float, a1: float, fallen, cracks, seed: int, notch=None) -> tuple[Shape, Shape]:
    """The wall above the tiles, and the bricks that show where it came down."""
    foot = TILED + 0.002     # not behind the tiles: the dark in there would climb the wall
    outline = [(a0, foot), (a1, foot), (a1, TOP + 0.06), (a0, TOP + 0.06)]
    if notch:
        n0, n1, high = notch
        outline = [(a0, foot), (n0, foot), (n0, high), (n1, high), (n1, foot), (a1, foot), (a1, TOP + 0.06), (a0, TOP + 0.06)]
    holes = [jagged(at, w, h, seed + 3 * i) for i, (at, w, h) in enumerate(fallen)]
    holes += [crack(points, wide * 1.5, seed + 50 + i) for i, (points, wide) in enumerate(cracks)]
    wall = skin(outline, holes, 0.27, 0.028, seed).material('plaster', 'plaster_old').wear(dirt=0.45)
    # Where it broke off, the clean inside of the plaster shows; the cracks are full of dust.
    wall.material('plaster', 'grey_dark', where=lambda p, n: np.abs(n[:, 1]) < 0.3)
    for (x, y), w, h in fallen:
        wall.material('plaster', 'chalk', where=lambda p, n:
                      (np.abs(n[:, 1]) < 0.3) & (np.abs(p[:, 0] - x) < w * 0.8) & (np.abs(p[:, 2] + y) < h * 0.8))
    wall.wobble(0.006, 0.9, seed=seed)
    parts = []
    for hole in holes[:len(fallen)]:
        low, high = hole.min(0) - 0.02, hole.max(0) + 0.02
        rng = chance('bricks', *low, seed=seed)
        row = int(np.floor(low[1] / 0.075))
        while row * 0.075 < high[1]:
            a = np.floor(low[0] / 0.21) * 0.21 + (row % 2) * 0.105 - 0.105
            while a < high[0]:
                l, r = max(a, low[0]), min(a + 0.2, high[0])
                if r - l > 0.03 and _meets(l, r, row * 0.075, row * 0.075 + 0.07, hole):
                    q = np.array([(l, row * 0.075), (r, row * 0.075), (r, row * 0.075 + 0.064), (l, row * 0.075 + 0.064)])
                    b = _tile(q, rng.normal(0, 0.7, 2), rng.normal(0, 0.002)).move(0, -0.034, 0)
                    parts.append(b.material('concrete', 'brick' if rng.random() < 0.8 else 'rust', float(rng.uniform(-0.2, 0.1))))
                a += 0.21
            row += 1
        parts.append(face(np.array([low, (high[0], low[1]), high, (low[0], high[1])]), -0.036).material('concrete', 'grey_warm'))
    for hole in holes[len(fallen):]:
        low, high = hole.min(0) - 0.01, hole.max(0) + 0.01
        parts.append(face(np.array([low, (high[0], low[1]), high, (low[0], high[1])]), -0.0275).material('plaster', 'grey_dark'))
    return wall, join(parts).project(seed=seed)


def _meets(l, r, b, t_, hole) -> bool:
    p = np.array([(x, y) for x in np.linspace(l, r, 5) for y in (b, (b + t_) / 2, t_)])
    return bool(inside(p, [hole]).any() or ((hole[:, 0] > l) & (hole[:, 0] < r) & (hole[:, 1] > b) & (hole[:, 1] < t_)).any())


def crack(points, wide: float, seed: int) -> np.ndarray:
    """A split that opens in the middle and dies away at both ends."""
    line = path([(p[0], 0, -p[1]) for p in points])
    count = max(5, int(line.length / 0.075))
    q = line.at(np.linspace(0, 1, count))[:, [0, 2]] * [1, -1]
    rng = chance('crack', count, seed=seed)
    q[1:-1] += rng.uniform(-0.021, 0.021, (count - 2, 2))
    ahead = np.gradient(q, axis=0)
    side = np.stack([-ahead[:, 1], ahead[:, 0]], 1) / np.linalg.norm(ahead, axis=1)[:, None]
    w = wide * np.sin(np.linspace(0, np.pi, count))**0.6 * rng.uniform(0.5, 1.2, count) / 2
    return np.concatenate([q[:1], (q - side * w[:, None])[1:-1], q[-1:], (q + side * w[:, None])[1:-1][::-1]])


def walls(pack: Pack, still) -> None:
    stains = between('y', -1, 0.34, 0.4) * patchy(0.35, 0.62, 3) * 0.75
    drips = patchy(0.5, 0.35, 8) * between('y', 3.1, 5, 1.2) * 0.8

    # Right: the working wall. `a` is z.
    special = {(4, 6): 'white', (5, 6): 'white', (3, 5): 'chip', (24, 6): 'crack', (25, 2): 'chip', (27, 4): 'missing', (27, 5): 'chip',
               (28, 4): 'missing', (31, 1): 'crack', (33, 5): 'flower', (36, 3): 'crack', (36, 4): 'crack', (38, 6): 'missing',
               (39, 2): 'brown', (43, 1): 'white', (43, 2): 'white', (44, 1): 'white', (44, 2): 'missing',
               (45, 3): 'pale', (47, 0): 'missing', (48, 0): 'chip', (49, 5): 'crack', (34, 0): 'chip', (30, 7): 'missing', (31, 7): 'chip',
               (22, 0): 'missing', (13, 4): 'crack'}
    pack.add(
        'wall-right-tiles',
        _dirty(on_right(tiles(BACK, DOOR, special, 1, lambda a, b: -3.4 < a < -0.8 and 0.22 < b < 0.6, lambda a: a > 3.9 or a < -4.5)),
               stains), parent=still)
    wall, bricks = plaster(BACK - 0.03, DOOR + 0.03,
                           [((1.72, 3.18), 0.62, 0.5), ((-4.3, 1.95), 0.55, 0.62),
                            ((4.62, 1.86), 0.42, 0.5)], [([(1.98, 3.38), (2.5, 3.62), (3.1, 3.98)], 0.012),
                                                         ([(1.5, 2.95), (1.28, 2.6), (1.36, 2.2), (1.2, 1.62)], 0.009),
                                                         ([(-0.35, 4.0), (-0.52, 3.4), (-0.3, 2.9), (-0.42, 2.45)], 0.01),
                                                         ([(4.45, 2.1), (4.1, 2.7), (4.2, 3.1)], 0.008)], 11)
    pack.add('wall-right-plaster', on_right(wall).paint('dirt', drips), parent=still)
    pack.add('wall-right-bricks', on_right(bricks), parent=still)

    # Left: things lean here. `a` runs against z.
    special = {(6, 5): 'crack', (9, 3): 'missing', (10, 3): 'chip', (10, 2): 'crack', (15, 6): 'white', (18, 1): 'missing',
               (19, 1): 'missing', (19, 2): 'chip', (24, 4): 'pale', (25, 4): 'pale', (25, 5): 'pale', (30, 5): 'crack', (33, 6): 'missing',
               (34, 6): 'crack', (36, 4): 'flower', (40, 2): 'brown', (3, 0): 'missing', (4, 0): 'chip', (28, 0): 'chip',
               (17, 7): 'missing', (35, 7): 'missing'}
    pack.add('wall-left-tiles', _dirty(on_left(tiles(-DOOR, -BACK, special, 2, far=lambda a: a < -2.4)), stains), parent=still)
    wall, bricks = plaster(-DOOR - 0.03, -BACK + 0.03, [((-2.55, 3.05), 0.66, 0.5), ((0.9, 1.92), 0.5, 0.56)],
                           [([(-2.3, 3.35), (-1.9, 3.8), (-1.5, 4.02)], 0.011), ([(1.1, 2.2), (1.35, 2.8), (1.22, 3.3), (1.6, 3.9)], 0.011),
                            ([(-4.4, 1.6), (-4.1, 2.3), (-4.25, 2.8)], 0.008)], 21)
    pack.add('wall-left-plaster', on_left(wall).paint('dirt', drips), parent=still)
    pack.add('wall-left-bricks', on_left(bricks), parent=still)

    # The door wall. `a` runs against x.
    x0, x1, high = OPEN
    side = [
        on_door(
            tiles(-RIGHT, -x1, {(1, 5): 'crack', (4, 3): 'chip', (3, 0): 'missing', (6, 6): 'white', (6, 2): 'crack'}, 3,
                  far=lambda a: True)),
        on_door(tiles(-x0, -LEFT, {(0, 5): 'chip', (2, 2): 'crack', (1, 7): 'missing'}, 4, far=lambda a: True))
    ]
    pack.add('wall-door-tiles', _dirty(join(side), stains), parent=still)
    wall, bricks = plaster(-RIGHT - 0.03, -LEFT + 0.03, [((-1.72, 2.3), 0.3, 0.42), ((2.08, 3.35), 0.44, 0.4)], [([(2.0, 3.12), (2.12, 2.6),
                                                                                                                   (2.02, 2.1)], 0.01),
                                                                                                                 ([(-1.62, 3.15),
                                                                                                                   (-1.85, 3.5),
                                                                                                                   (-1.78, 3.95)], 0.01)],
                           31, (-x1, -x0, high))
    pack.add('wall-door-plaster', on_door(wall, out=-0.008).paint('dirt', drips), parent=still)
    pack.add('wall-door-bricks', on_door(bricks, out=-0.008), parent=still)
    pack.add('wall-door-reveal', reveal(), parent=still)

    # Back: nobody looks at it much, and it shows.
    special = {(5, 3): 'missing', (6, 3): 'missing', (6, 2): 'chip', (12, 5): 'crack', (20, 1): 'chip', (24, 4): 'white'}
    pack.add('wall-back-tiles', _dirty(on_back(tiles(LEFT, RIGHT, special, 5, lambda a, b: -1.2 < a < -0.2, lambda a: True)), stains),
             parent=still)
    wall, bricks = plaster(LEFT, RIGHT, [((1.6, 2.6), 0.6, 0.5)], [([(0.2, 2.3), (0.7, 2.9), (0.6, 3.6)], 0.01)], 41)
    pack.add('wall-back-plaster', on_back(wall).paint('dirt', drips), parent=still)
    pack.add('wall-back-bricks', on_back(bricks), parent=still)

    # What the tiles are stuck to.
    grout = [
        on_right(face(np.array([(BACK, 0), (DOOR, 0), (DOOR, 1.5), (BACK, 1.5)]), -0.0035)),
        on_left(face(np.array([(-DOOR, 0), (-BACK, 0), (-BACK, 1.5), (-DOOR, 1.5)]), -0.0035)),
        on_back(face(np.array([(LEFT, 0), (RIGHT, 0), (RIGHT, 1.5), (LEFT, 1.5)]), -0.0035)),
        on_door(face(np.array([(-RIGHT, 0), (-x1, 0), (-x1, 1.5), (-RIGHT, 1.5)]), -0.0035)),
        on_door(face(np.array([(-x0, 0), (-LEFT, 0), (-LEFT, 1.5), (-x0, 1.5)]), -0.0035))
    ]
    pack.add('wall-grout', join(grout).dense(0.6).material('plaster', 'grey_warm').project(), parent=still)


def _dirty(shape: Shape, mask) -> Shape:
    return shape.paint('dirt', mask).wear(bare=0.3)


def reveal() -> Shape:
    """The depth of the wall round the doorway, rounded by fifty years of shoulders and bumpers."""
    x0, x1, high = OPEN
    outer = [
        brick(0.28, 3.24, 0.27, 0.02, (0, 5, 0)).move(x1 + 0.14, 0, DOOR + 0.139).dent((x1, 0.55, DOOR), 0.22, 0.03, 'x'),
        brick(0.28, 3.24, 0.27, 0.02, (0, 5, 0)).move(x0 - 0.14, 0, DOOR + 0.139),
        brick(4.0, 0.3, 0.27, 0.02, (6, 0, 0)).move((x0 + x1) / 2, high, DOOR + 0.139)
    ]
    return join(outer).material('plaster', 'plaster_green')


# --- floor ----------------------------------------------------------------------------------------------------


def floor(pack: Pack, still) -> None:
    x0, x1, z0, z1 = PIT
    pit = rounded([(x0, -z1), (x1, -z1), (x1, -z0), (x0, -z0)], 0)
    dx, dz = DRAIN
    drain = rect(0.27, 0.27, 0.0) + np.array([dx, -dz])
    # Concrete splits from the corners of whatever was cut into it.
    lines = [([(-0.43, 2.31), (-0.95, 2.75), (-1.5, 2.95), (-2.05, 3.7)], 0.011), ([(0.43, 2.32), (0.62, 2.75), (0.85, 3.12)], 0.01),
             ([(1.13, 3.38), (1.6, 3.62), (1.95, 4.3)], 0.009), ([(-1.35, 2.98), (-1.2, 3.6), (-1.32, 4.4)], 0.007),
             ([(0.43, -1.88), (0.85, -2.25), (1.02, -2.86)], 0.011), ([(-0.44, -0.4), (-1.3, -0.15), (-1.75, -0.5), (-2.5, -0.3)], 0.009)]
    channel = np.array([(OPEN[0], -5.21), (OPEN[1], -5.21), (OPEN[1], -5.05), (OPEN[0], -5.05)])
    # Poured in three bays: whatever splits stops at the joint.
    joints = [joint(a, b, z) for a, b, z in ((-2.55, -0.45, 1.12), (0.45, 2.85, 1.12), (-2.55, 2.85, -2.92))]
    # Holes dug for a pipe and closed again, each time with whatever cement there was.
    patches = [(jagged((-2.05, 2.2), 0.5, 0.46, 91, 0.05), 'grey_warm'), (jagged((1.72, 2.62), 0.5, 0.86, 92, 0.06), 'grey_warm'),
               (jagged((-1.62, -1.5), 0.62, 0.95, 93, 0.05), 'grey_warm'), (jagged((1.75, -3.5), 0.7, 0.5, 94, 0.05), 'concrete_dark')]
    holes = [pit, drain, channel, *joints, *[p for p, _ in patches], *[crack(p, w, 70 + i) for i, (p, w) in enumerate(lines)]]
    near_nose = np.stack(np.meshgrid(np.arange(-1.6, 2.0, 0.13), np.arange(2.35, 4.4, 0.13)), -1).reshape(-1, 2)
    near_nose += chance('floor').uniform(-0.03, 0.03, near_nose.shape)
    outline = np.array([(LEFT - 0.02, -5.27), (RIGHT + 0.02, -5.27), (RIGHT + 0.02, 5.24), (LEFT - 0.02, 5.24)])
    slab_ = skin(outline, holes, 0.26, 0.05, 5, near_nose).material('concrete', 'concrete')
    slab_.warp(lambda p: p + np.outer(0.006 * noise(p, 1.6, 9) - 0.012 * np.exp(-(((p - [dx, 0, dz])**2).sum(1)) / 0.35), [0, 1, 0]) *
               (p[:, 1:2] > -0.01))
    # Swept and walked shiny down the middle of each lane, black under the bench and the nose of the car.
    lanes = between('x', 1.0, 2.0, 0.7) * between('z', -4.5, 4.9, 1) + between('x', -2.0, -0.95, 0.6) * between('z', -4.6, 4.9, 1)
    slab_.paint('bare', lanes * patchy(0.8, 0.55, 2) * 0.55)
    oil = (near((0.2, 0, -2.75), 0.62) * patchy(0.3, 0.7, 4) + near((1.75, 0, -1.3), 0.5) * patchy(0.22, 0.6, 5) + near(
        (-1.55, 0, 1.3), 0.6) * patchy(0.3, 0.55, 6) + near((-0.75, 0, -3.45), 0.34) * patchy(0.2, 0.7, 7))
    slab_.paint('dirt',
                oil * 0.9).paint('dirt',
                                 patchy(0.9, 0.42, 12) * 0.5).paint('dirt',
                                                                    between('x', 2.15, 3, 0.4) * between('z', -3.8, -0.4, 0.5) * 0.85)
    slab_.paint('wet', oil * patchy(0.18, 0.45, 9) * 0.8)
    wet = along(spline([(1.35, 0, -2.75), (1.2, 0, -3.0), (dx, 0, dz)]), 0.2) + near((dx, 0, dz), 0.33)
    slab_.paint('wet', wet * patchy(0.25, 0.75, 13) * 0.9)
    pack.add('floor-slab', slab_, parent=still)

    base = skin(np.array([(LEFT, -5.2), (RIGHT, -5.2), (RIGHT, 5.2), (LEFT, 5.2)]), [pit * 1.002, drain], 1.2, 0.01, 6).move(0, -0.03, 0)
    pack.add('floor-below', base.material('concrete', 'oil_black'), parent=still)

    made = []
    for outline_, colour in patches:
        p = skin(outline_, (), 0.2, 0.03, 7).move(0, 0.003, 0).material('concrete', colour)
        made.append(p)
    pack.add('floor-patches', join(made).project(seed=7).paint('dirt', patchy(0.3, 0.5, 3) * 0.6), parent=still)

    spills = [
        puddle((0.16, 2.72), 0.46, 0.3, 1),
        puddle((0.5, 2.87), 0.11, 0.08, 2),
        puddle((0.45, 2.62), 0.05, 0.045, 5),
        puddle((-1.93, -1.72), 0.24, 0.38, 4)
    ]
    pack.add('floor-spills', join([face(s, 0.0055) for s in spills]).material('resin', 'oil_old').wear(bare=0, dirt=0.2), parent=still)
    # The old master writes on the floor what he can't be bothered to shout.
    words = ink('DİNLE.', 0.17, 'brush', fine=0.6).turn(y=172).move(-0.62, 0.0075, -3.52)
    lines_ = [face(stroke(q, 0.013), 0.0075) for q in ([(-1.12, 3.33), (-0.72, 3.27), (-0.2, 3.3)], )]
    pack.add('floor-chalk', join(words, *lines_).material('paper', 'white').wear(bare=0, dirt=0.5), parent=still)

    pack.add('pit', pit_walls(), parent=still)
    pack.add('pit-frame', pit_frame(), parent=still)
    for i, (z, turn, colour) in enumerate(((-2.18, 1.0, 'oak'), (-1.955, -0.6, 'pine'), (-1.5, -7.0, 'oak'))):
        plank = brick(0.83, 0.045, 0.2, 0.008, (4, 0, 1), seed=i).sag(0.006, 'x').material('wood', colour)
        plank.paint('dirt', patchy(0.12, 0.6, i) * 0.8).wear(bare=0.8)
        pack.add(f'pit-plank-{i + 1}', plank, at=(0.004 * i, -0.028 + (0.012 if i == 2 else 0), z), turn=(0, turn, 0), parent=still)
    pack.add('drain', grate().move(dx, -0.02, dz), parent=still)

    out = skin(np.array([(-4.2, -9.0), (4.2, -9.0), (4.2, -5.27), (-4.2, -5.27)]), (), 0.6, 0.03, 8).material('asphalt', 'asphalt')
    out.warp(lambda p: p + np.outer(0.012 * noise(p, 1.1, 3) - 0.035, [0, 1, 0]))
    pack.add('yard', out.paint('wet', patchy(0.9, 0.35, 5) * 0.7), parent=still)
    pack.add('threshold', threshold(), parent=still)


def joint(a: float, b: float, z: float) -> np.ndarray:
    x = np.linspace(a, b, int((b - a) / 0.2))
    return np.concatenate([np.stack([x, np.full(len(x), z - 0.005)], 1), np.stack([x, np.full(len(x), z + 0.005)], 1)[::-1]])


def puddle(at, w: float, h: float, seed: int) -> np.ndarray:
    """What dripped and then ran: round lobes, never points."""
    a = np.arange(20) / 20 * 2 * np.pi
    q = chance('puddle', seed=seed).uniform(0, 6.3, 3)
    r = 0.5 * (1 + 0.16 * np.sin(2 * a + q[0]) + 0.1 * np.sin(3 * a + q[1]) + 0.05 * np.sin(5 * a + q[2]))
    return np.stack([at[0] + np.cos(a) * r * w, at[1] + np.sin(a) * r * h], 1)


def pit_walls() -> Shape:
    x0, x1, z0, z1 = PIT
    deep, step = -1.35, 0.45

    def sheet(p0, u, v, nu, nv):
        a, b = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1), indexing='ij')
        return Shape.grid(np.asarray(p0) + a[..., None] * np.asarray(u) + b[..., None] * np.asarray(v))

    n = int((z1 - z0) / step)
    low, up, along_, across = (x0, deep, z0), (0, -deep - 0.02, 0), (0, 0, z1 - z0), (x1 - x0, 0, 0)
    parts = [
        sheet(low, up, along_, 3, n),
        sheet((x1, deep, z0), along_, up, n, 3),
        sheet((x0, deep, z0), across, up, 2, 3),
        sheet((x0, deep, z1), up, across, 3, 2),
        sheet(low, along_, across, n, 2)
    ]
    rungs = [
        wire([(-0.12, y, z1 - 0.001), (-0.12, y, z1 - 0.09), (0.12, y, z1 - 0.09), (0.12, y, z1 - 0.001)], 0.012, 5)
        for y in (-0.35, -0.7, -1.05)
    ]
    return join(join(parts).material('concrete', 'concrete_dark').paint('dirt', 0.5), join(rungs).material('steel', 'rust')).project()


def pit_frame() -> Shape:
    """Angle iron let into the concrete; the tyres and boots have kept it bright."""
    x0, x1, z0, z1 = PIT
    w = 0.062
    parts = [
        brick(w, 0.014, z1 - z0 + 2 * w, 0.004, (0, 0, 7), seed=1).move(x0 - w / 2 + 0.006, -0.004, (z0 + z1) / 2),
        brick(w, 0.014, z1 - z0 + 2 * w, 0.004, (0, 0, 7), seed=2).move(x1 + w / 2 - 0.006, -0.004, (z0 + z1) / 2),
        brick(x1 - x0, 0.014, w, 0.004, (2, 0, 0), seed=3).move(0, -0.005, z0 - w / 2 + 0.006),
        brick(x1 - x0, 0.014, w, 0.004, (2, 0, 0), seed=4).move(0, -0.005, z1 + w / 2 - 0.006)
    ]
    lip = [brick(0.012, 0.06, z1 - z0, 0.003, (0, 0, 3)).move(x, -0.055, (z0 + z1) / 2) for x in (x0 + 0.005, x1 - 0.005)]
    lip += [brick(x1 - x0, 0.06, 0.012, 0.003).move(0, -0.055, z) for z in (z0 + 0.005, z1 - 0.005)]
    ledge = [brick(0.04, 0.012, z1 - z0, 0.003).move(x, -0.0405, (z0 + z1) / 2) for x in (x0 + 0.026, x1 - 0.026)]
    shape = join(*parts, *lip, *ledge).material('steel', 'iron')
    shape.paint('bare', patchy(0.3, 0.6, 2) * facing('y') * 0.8)
    return shape.material('rust', 'rust', where=lambda p, n: (noise(p, 0.25, 4) > 0.28))


def grate() -> Shape:
    frame = cut_out(rect(0.3, 0.3, 0.0), 0.018, 0.004, [rect(0.235, 0.235, 0.0)])
    bars = [brick(0.24, 0.016, 0.018, 0.004).move(0, 0.001, (i - 2.5) * 0.039 + 0.002 * (i % 2)) for i in range(6)]
    below = face(rect(0.24, 0.24, 0.0), -0.1).material('resin', 'black')
    return join(join(frame, *bars).turn(y=2).material('cast', 'iron').paint('dirt', 0.4).move(0, 0.003, 0), below)


def threshold() -> Shape:
    """A channel for the rain across the doorway, under an iron grid that rattles when a car comes in."""
    x0, x1, _ = OPEN
    long, z = x1 - x0, 5.13
    count = 30
    bars = [
        _tile(rect(0.026, 0.15, 0.0), (0, 0), 0).scale(1, 2, 1).move(x0 + (i + 0.5) * long / count + 0.004 * np.sin(i * 7.7), -0.006, z)
        for i in range(count)
        if i != 21
    ]
    rails = [brick(long, 0.024, 0.02, 0.004, (5, 0, 0)).move((x0 + x1) / 2, -0.004, z + s * 0.082) for s in (-1, 1)]
    return join(*bars, *rails).material('cast', 'iron').wear(bare=1.6)


# --- roof -----------------------------------------------------------------------------------------------------


def corrugated(x: float, z0: float, waves: int, long: float, seed: int, pitch=0.18, deep=0.027, segments=2) -> Shape:
    """One roof sheet, seen from below, its waves running along x."""
    k = np.arange(waves * 4 + 1)
    z = k * pitch / 4
    y = np.sin(k * np.pi / 2 + 0.4) * deep
    xs = np.linspace(-long / 2, long / 2, segments + 1)
    p = np.stack([np.stack([np.full(len(z), q), y, z], 1) for q in xs])
    shape = Shape.grid(p)
    showing(shape, (0, -1, 0))
    rng = chance('sheet', x, z0, seed=seed)
    return shape.smooth(120).move(x, 0, z0).turn(y=float(rng.normal(0, 0.25)), at=(x, 0, z0)).move(0, float(rng.uniform(0, 0.006)),
                                                                                                   0).wobble(0.006, 0.8, seed=seed)


def roof(pack: Pack, still) -> None:
    top, waves, pitch = TOP + 0.03, 6, 0.18
    metal, milk = [], []
    z, i = BACK - 0.1, 0
    while z < DOOR + 0.15:
        light = -3.05 < z + 0.45 < -1.45
        for side, x in enumerate((-1.24, 1.5)):
            sheet = corrugated(x + 0.03 * side, z, waves, 2.86, 10 * i + side, pitch).move(0, top + 0.007 * side + 0.004 * (i % 2), 0)
            if light and not (side == 0 and i == 4):
                milk.append(sheet.material('lens', 'chalk', -0.4))
            else:
                metal.append(sheet.material('sheet', 'tin_roof' if (i * 3 + side) % 7 else 'rust'))
        z += (waves - 1) * pitch * 0.995
        i += 1
    dull = join(metal).project()
    pack.add('roof-sheets', dull.paint('bare', patchy(0.5, 0.45, 5) * 0.9).paint('dirt', patchy(0.7, 0.55, 8) * 0.7), parent=still)
    # Old leaves and soot lie on the milky ones, in the hollows.
    milky = join(milk).project()
    pack.add('roof-milky', milky.paint('dirt', patchy(0.6, 0.5, 3) * 0.6), parent=still, draw='glass')

    beams = []
    outline = _ibeam(0.11, 0.2, 0.014)
    for i, z in enumerate(BEAMS):
        b = sweep(outline, Curve(np.array([(LEFT - 0.05, 3.76, z), (RIGHT + 0.05, 3.76, z)])), up='y', step=0.95, caps=False)
        beams.append(b.warp(lambda p, z=z: p - np.outer(0.022 * (1 - ((p[:, 0] - 0.15) / 2.8)**2), [0, 1, 0])))
    steel = join(beams).material('paint', 'green_dark')
    pack.add('roof-beams',
             steel.wear(bare=1.8).paint('bare',
                                        patchy(0.2, 0.3, 4) * 0.8).paint('dirt',
                                                                         patchy(0.5, 0.5, 9) * 0.6), parent=still)
    timbers = [
        brick(0.085, 0.13, DOOR - BACK, 0.012, (0, 0, 5), wobble=0.012, seed=i).move(x, 3.855, (DOOR + BACK) / 2)
        for i, x in enumerate((-2.1, -0.75, 0.75, 2.2))
    ]
    pack.add('roof-timbers', join(timbers).material('wood', 'walnut'), parent=still)


def _ibeam(w: float, h: float, th: float) -> np.ndarray:
    a, b, c = w / 2, h / 2, th / 2
    return np.array([(-a, -b), (a, -b), (a, -b + th), (c, -b + th), (c, b - th), (a, b - th), (a, b), (-a, b), (-a, b - th), (-c, b - th),
                     (-c, -b + th), (-a, -b + th)])


# --- shutter ----------------------------------------------------------------------------------------------------

SLAT, EDGE, CURTAIN = 0.0855, 2.3, 4.92


def _bulge(y):
    """How far a slat stands out towards the street at a height."""
    f = ((y - EDGE) / SLAT) % 1
    return 0.017 * np.sin(np.clip(f, 0, 1) * np.pi)**0.8


def shutter(pack: Pack, still) -> None:
    x0, x1, high = OPEN
    long, middle = x1 - x0 + 0.07, (x0 + x1) / 2
    rng = chance('slats')
    slats = []
    for i in range(12):
        y0 = EDGE + 0.05 + i * SLAT
        k = np.linspace(0.02, 0.98, 6)
        xs = np.linspace(-long / 2, long / 2, 9)
        shift = rng.uniform(-0.006, 0.006)
        front = np.stack(
            [np.stack([np.full(6, x + shift), y0 + k * SLAT, 0.017 * np.sin(k * np.pi)**0.8 + rng.normal(0, 0.0012)], 1) for x in xs])
        inner = showing(Shape.grid(front), (0, 0, -1))
        outer = showing(Shape.grid(front[:, [0, 2, 5]] + [0, 0, 0.01]), (0, 0, 1))     # only the sun sees this side
        slats.append(join(inner, outer).smooth(60))
    curtain = join(slats).move(middle, 0, CURTAIN).project(grain='x').material('paint', 'sanayi_blue')

    def dents(p):
        d = np.zeros(len(p))
        for (x, y, r, deep) in ((0.75, 2.5, 0.28, 0.035), (-1.2, 2.72, 0.2, 0.02)):
            d += deep * np.clip(1 - ((p[:, 0] - x)**2 + (p[:, 1] - y)**2) / r**2, 0, 1)
        return p + np.outer(d, [0, 0, -1])

    curtain.warp(dents).paint('bare', patchy(0.16, 0.28, 3) * 0.75).paint('dirt', patchy(0.3, 0.4, 5) * 0.5)
    curtain.material('rust', 'rust', where=lambda p, n: (p[:, 1] < 2.62) & (noise(p * [1, 2.5, 1], 0.2, 8, 2) > 0.36))
    pack.add('shutter-curtain', curtain, parent=still)

    letters = ink('GOOD AS NEW', 0.46, 'slab', spacing=1.0, fine=0.35)
    width = letters.size[0]
    letters.scale(min(1, 3.0 / width), 1, 1)
    letters.aim('-z').move(middle, 2.86, 0)
    marks = [EDGE + 0.05 + i * SLAT + f * SLAT for i in range(12) for f in (0.02, 0.32, 0.68)]
    letters.slice('y', [y for y in marks if letters.low[1] + 0.003 < y < letters.high[1] - 0.003])
    letters.warp(lambda p: np.column_stack(
        [p[:, 0], p[:, 1], CURTAIN + 0.017 * np.sin((((p[:, 1] - EDGE - 0.05) / SLAT) % 1) * np.pi)**0.8 - 0.0032]))
    letters.warp(dents).material('paint', 'cream').smooth(70)
    letters.paint('bare', patchy(0.13, 0.4, 6) * 0.9).paint('dirt', patchy(0.25, 0.5, 7) * 0.55)
    pack.add('shutter-sign', letters, parent=still)

    rail = join(
        brick(long, 0.06, 0.05, 0.007, (8, 0, 0)).move(middle, EDGE - 0.006, CURTAIN + 0.004),
        brick(long, 0.012, 0.075, 0.004, (8, 0, 0)).move(middle, EDGE - 0.016, CURTAIN + 0.004)).material('paint',
                                                                                                          'sanayi_blue').wear(bare=2)
    grips = [
        wire([(x - 0.07, 0.02, 0.0), (x - 0.07, 0.02, -0.05), (x + 0.07, 0.02, -0.05), (x + 0.07, 0.02, 0.0)], 0.009,
             6).move(0, EDGE, CURTAIN - 0.02).material('steel', 'steel') for x in (-1.1, 0.72)
    ]
    rope_ = wire([(-1.1, EDGE + 0.02, CURTAIN - 0.07), (-1.11, EDGE - 0.12, CURTAIN - 0.075), (-1.09, EDGE - 0.31, CURTAIN - 0.07)], 0.007,
                 5).material('rope', 'wool_cream')
    knot = ball_of_points(0.017).move(-1.09, EDGE - 0.33, CURTAIN - 0.07).material('rope', 'wool_cream')
    pack.add('shutter-rail', join(rail, *grips, rope_, knot), parent=still)

    guides = []
    for x, s in ((x0 - 0.03, 1), (x1 + 0.03, -1)):
        outline = [(-0.035, 0.03), (-0.035, -0.012), (0.04, -0.012), (0.04, 0.03), (0.034, 0.03), (0.034, -0.005), (-0.029, -0.005),
                   (-0.029, 0.03)]
        g = np.array([(-q[0] * 1, q[1] * s) for q in outline])
        c = Curve(np.array([(x, 0.0, CURTAIN), (x, 3.32, CURTAIN)]))
        guide = sweep(g, c, up='x', step=0.55, caps=True, edge=0.0)
        if s > 0:
            guide.dent((x, 0.62, CURTAIN - 0.03), 0.16, 0.022, 'z')
        guides.append(guide)
        for y in (0.4, 1.5, 2.6):
            guides.append(brick(0.075, 0.05, 0.05, 0.004).move(x - s * 0.045, y, CURTAIN + 0.052))
            guides.append(t.screw(0.013).aim('-z').move(x - s * 0.062, y + 0.025, CURTAIN + 0.027))
    pack.add('shutter-guides', join(guides).material('steel', 'zinc').paint('dirt', between('y', 0, 0.4, 0.5) * 0.7), parent=still)

    y, z = 3.53, 4.715
    coil = []
    a = np.linspace(0, 2 * np.pi * 1.0, 19)
    r = 0.205 - 0.022 * a / (2 * np.pi)
    ring_ = np.stack([np.sin(a) * r, np.cos(a) * r], 1)     # from the tangent at the back, once round
    xs = np.linspace(-long / 2, long / 2, 7)
    skin_ = Shape.grid(np.stack([np.stack([np.full(len(a), q), ring_[:, 1], ring_[:, 0]], 1) for q in xs]))
    if (skin_.face_normals() * (skin_.face_centres() * [0, 1, 1])).sum() < 0:
        skin_._turn_inside_out()
    coil.append(skin_.smooth(12).material('paint', 'sanayi_blue').paint('dirt', 0.45))
    for s in (-1, 1):
        side = face(disc(0.19, 18), 0).aim((s, 0, 0)).move(s * (long / 2 - 0.004), 0, 0).material('steel', 'iron').paint('dirt', 0.6)
        coil.append(side)
    axle = turned([(0, 0), (0.028, 0), (0.028, long + 0.3), (0, long + 0.3)], 8).turn(z=90).move((long + 0.3) / 2 - 0.05, 0,
                                                                                                 0).material('steel', 'steel')
    pack.add('shutter-drum', join(*coil, axle).move(middle, y, z), parent=still)
    brackets = []
    for x in (x0 - 0.1, x1 + 0.09):
        p = cut_out(rounded([(-0.17, -0.2), (0.12, -0.13), (0.12, 0.1), (-0.17, 0.2)], 0.03), 0.012, 0.003)
        brackets.append(p.turn(z=90).move(x + 0.006, y, z + 0.12))
        brackets.append(brick(0.07, 0.42, 0.02, 0.004).move(x - 0.03, y - 0.21, DOOR - 0.012))
        brackets += [t.screw(0.02).aim('-z').move(x - 0.035, y + d, DOOR - 0.022) for d in (-0.15, 0.15)]
    wheel = cut_out(star(0.135, 0.118, 14), 0.03, 0).turn(z=90).move(x1 + 0.17, y, z)
    pack.add('shutter-brackets',
             join(join(brackets).material('paint', 'grey_dark'), wheel.material('cast', 'iron')).project(), parent=still)

    line = Curve(
        np.concatenate([[(0, y + 0.13 * np.sin(q), z - 0.13 * np.cos(q)) for q in np.linspace(np.pi, 0, 9)],
                        [(0.004, 2.2, z - 0.125), (0, 1.1, z - 0.1), (0, 0.98, z - 0.07), (0, 0.94, z), (0, 0.98, z + 0.07),
                         (0, 1.1, z + 0.1), (0.003, 2.2, z + 0.125)]]), True)
    pack.add('shutter-chain', links(line, 0.118, 0.0095).move(x1 + 0.17 + 0.015, 0, 0), parent=still)


# --- putting things down -----------------------------------------------------------------------------------------

BENCH = np.array([RIGHT - 0.012, 0.0, -2.1])     # the middle of its back edge
FACING = {'right': '-x', 'left': 'x', 'door': '-z', 'back': 'z'}


def on_wall(pack: Pack, parent, name: str, thing, side: str, along_: float, y: float, turn=0.0, out=0.0, **options):
    """Hangs something with its top up. `along_` is the wall's own direction in the room: z or x."""
    deep = {'right': RIGHT - out, 'left': LEFT + out, 'door': DOOR - out, 'back': BACK + out}[side]
    at = (deep, y, along_) if side in ('right', 'left') else (along_, y, deep)
    return put(pack, name, thing, parent, at=at, aim=FACING[side], turn=(0, turn, 0), **options)


class Top:
    """Knows how high something uneven is, so that things lie on it and not in it."""

    def __init__(self, shape: Shape):
        self.cast = tree(shape).ray_cast
        self.above = shape.high[1] + 0.1

    def at(self, x: float, z: float, r: float) -> float:
        found = [self.cast((x + r * a, self.above, z + r * b), (0, -1, 0))[0] for a, b in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1))]
        return max((q[1] for q in found if q is not None), default=0.0)


def bench(pack: Pack, still, loose) -> None:
    turn = (0, -90, 0)
    top = t.bench_top()
    pack.add('bench-top', top, at=BENCH, turn=turn, parent=still)
    pack.add('bench-frame', t.bench_frame(), at=BENCH, turn=turn, parent=still)
    high = Top(top)

    def world(x, y, z):
        return (BENCH[0] - z, y, BENCH[2] + x)

    def lay(name, thing, x, z, angle=0.0, r=0.04, lift=0.0, parent=loose, **options):
        return put(pack, name, thing, parent, at=world(x, high.at(x, z, r) - 0.0005 + lift, z), turn=(0, angle - 90, 0), **options)

    # Four drawers, none of which closes any more.
    for i, (x, wide, handle, out, lean, colour) in enumerate(
        ((-1.145, 0.44, 'cup', 0.006, 0.4, 'green_dark'), (-0.692, 0.43, 'knob', 0.045, -1.4, 'green_dark'), (0.04, 0.8, 'loop', 0.19, 0.7,
                                                                                                              'green_dark'))):
        pack.add(f'drawer-{i + 1}', t.drawer(wide, handle, i + 1, colour), at=world(x, 0.585 - 0.004 * i, 0.632 + out),
                 turn=(0, -90 + lean, 0), parent=loose, slide=[-1, 0, 0], open=0.36)
    inside_ = [
        t.spanner(0.24, 0.022)[0].turn(z=20, y=40).move(-0.2, 0.09, 0.02),
        rag_over_edge('overall_worn', 0.17, 0.3).turn(y=7).move(0.1, 0.19, 0.105),
        wire([(0.3, 0.05, -0.05), (0.26, 0.2, 0.0), (0.31, 0.21, 0.06), (0.34, 0.07, 0.03)], 0.006, 5,
             'soft').material('rubber', 'wire_yellow'),
        t.round_tin(0.04, 0.09, 'cream', None, lid=False).move(0.05, 0.05, -0.02)
    ]
    pack.add('drawer-3-junk', join(inside_), at=world(0.04, 0.585, 0.632 + 0.09), turn=(0, -89.3, 0), parent=loose)

    lay('vice', t.vice(), 0.55, 0.535, r=0.09, parent=still)
    # Breakfast, left lying when a car came in.
    paper = t.newspaper()
    lay('newspaper', paper, -0.98, 0.42, 9, r=0.12, lift=0.001)
    lay('simit', t.simit(), -0.93, 0.44, 35, r=0.1, lift=0.0055)
    lay('lunch-tins', t.lunch_tins(), -1.3, 0.2, 28)
    # A job begun.
    cloth = flat_cloth(0.5, 0.31).turn(y=-5)
    lay('job-cloth', cloth, -0.26, 0.36, r=0.2, lift=0.001)
    for name, shape, (x, z), k in t.alternator_in_pieces():
        lay(f'alternator-{name}', shape, -0.26 + x, 0.36 + z, k, r=0.03, lift=0.0055)
    lay('bench-lamp', t.bench_lamp(), 0.17, 0.06, 0, parent=still, lift=-0.02)
    lay('mug-of-tools', t.mug_of_tools(), -0.6, 0.14, 50)
    lay('distilled-water', t.distilled_water(), -0.735, 0.12, 14)
    lay('oil-can', t.oil_can(), 0.83, 0.33, 205)
    lay('grease-tin', t.round_tin(0.062, 0.1, 'olive', 'LEYLEK GRES', 0.015, 'paper_yellow', 'green_dark', seed=2), 0.3, 0.17, -22)
    lay('radio', t.radio(), 1.15, 0.165, 14, r=0.09)
    lay('bills', t.spike_of_bills(), 0.7, 0.13, 0)
    lay('basil', t.plant_in_tin(), 1.36, 0.44, -30)
    lay('nuts', join([t.hex_head(0.009).move(*q) for q in ((0, 0, 0), (0.03, 0, 0.012), (0.012, 0, 0.034))]), 0.34, 0.5, 0, r=0.01)
    chips = [
        face(rect(0.012, 0.003, 0.0), 0.001).turn(y=q * 77).move(0.1 * np.cos(q * 2.4) * (q % 5) / 3, 0, 0.05 * np.sin(q * 2.4))
        for q in range(14)
    ]
    lay('filings', join(chips).material('steel', 'steel'), 0.55, 0.38, 0, r=0.1, parent=still)
    # A rag over the front edge, where the hand finds it without looking.
    pack.add('bench-rag', rag_over_edge(), at=world(0.93, BENCH_TOP_Y, 0.65), turn=(0, -87, 0), parent=loose)

    # Under it.
    for name, thing, x, y, z, k in (('gearbox', t.gearbox(), -0.92, 0.276, 0.3, 6), ('jerry-can', t.jerry_can(), 0.02, 0.276, 0.27, -8),
                                    ('good-shoes', t.shoes(), 1.12, 0, 0.5, 170), ('axle-stand-1', t.axle_stand(), -0.75, 0, 0.42, 20)):
        put(pack, name, thing, loose, at=world(x, y - 0.0006, z), turn=(0, k - 90, 0))
    for i, (dx, dz, r, h, colour) in enumerate(((-0.09, 0.02, 0.07, 0.15, 'cream'), (0.075, -0.03, 0.06, 0.19, 'sanayi_blue'))):
        put(pack, f'paint-tin-{i + 1}', t.round_tin(r, h, colour, None, seed=i), loose, at=world(0.95 + dx, 0.2755, 0.32 + dz))


BENCH_TOP_Y = t.BENCH_HIGH


def flat_cloth(w: float, d: float, colour='rag_grey') -> Shape:
    """Smoothed out by hand, never quite."""
    x, z = np.meshgrid(np.linspace(-w / 2, w / 2, 12), np.linspace(-d / 2, d / 2, 8), indexing='ij')
    p = np.stack([x + 0.01 * np.sin(z * 25), 0.0025 + 0.0028 * np.sin(x * 23 + z * 14)**2, z + 0.008 * np.sin(x * 14 + 1)], -1)
    s = Shape.grid(p)
    showing(s, (0, 1, 0))
    s.project().material('weave', colour)
    grease = patchy(0.07, 0.6, 3)
    return s.paint('dirt', grease * 0.7).paint('wet', grease * patchy(0.05, 0.5, 5)).wear(bare=0)


def rag_over_edge(colour='rag_red', half=0.1, long=0.42) -> Shape:
    """Thrown over the edge: a short end on top, the long one hanging."""
    u, v = np.meshgrid(np.linspace(-1, 1, 8), np.linspace(0, 1, 9), indexing='ij')
    s = v * long - 0.13
    fold = 0.013 * np.sin(u * 7 + v * 2) * np.clip(v * 1.5, 0.25, 1)
    y = np.where(s < 0, 0.006 + np.abs(fold) * 0.5, -np.maximum(s - 0.012, 0) + 0.006 * (s < 0.02))
    z = np.where(s < 0, s, 0.008 + 0.012 * np.clip(s / 0.05, 0, 1) + fold + 0.013)
    x = u * half * (1 - 0.2 * v) + 0.018 * v * np.sin(v * 5)
    y = y + 0.03 * u * np.clip(v - 0.4, 0, 1)
    shape = Shape.grid(np.stack([x, y, z], -1))
    showing(shape, (0, 0, 1))
    grease = patchy(0.06, 0.6, 8)
    return shape.project().smooth(80).thicken(0.005).material('weave',
                                                              colour).paint('dirt',
                                                                            grease * 0.8).paint('wet',
                                                                                                grease * patchy(0.05, 0.4, 2)).wear(bare=0)


def tool_wall(pack: Pack, still, loose) -> None:
    """The board, its painted outlines, and what hangs on them tonight."""
    middle, low, wide = -1.86, 1.1, 1.94
    out = 0.0355
    on_wall(pack, still, 'tool-board', t.tool_board(wide), 'right', middle, low)
    shadows, pegs = [], []

    def hang_(name, made, a, h, turn=0.0, there=True):
        shape, outline = made
        s = t.shadow(outline, 0.0).turn(y=turn).move(a, out + 0.0008, -h)
        shadows.append(s)
        up = max(q[:, 1].max() for q in (np.asarray(o) for o in outline)) if turn == 0 else 0.0
        if name not in ('hacksaw', 'wheel-brace'):
            pegs.append(
                wire([(a, out - 0.004, -(h + up) + 0.012), (a, out + 0.03, -(h + up) + 0.012), (a, out + 0.034, -(h + up) - 0.004)], 0.0036,
                     3, 0, 80))
        if there:
            on_wall(pack, loose, f'tool-{name}', shape, 'right', middle + a, low + h, turn, out + 0.0065)

    a = -0.915
    for i in range(8):
        long = 0.14 + i * 0.022
        size = 0.0125 + i * 0.0017
        a += size * 1.15
        hang_(f'spanner-{8 + i * 2}', t.spanner(long, size), a, 0.84 - long / 2 + (0.004 if i % 3 else -0.004),
              (0.8, -1.5, 0, 2.2, -0.6, 0, 1.2, -2.0)[i], there=i not in (2, 5))
        a += size * 1.15 + 0.017
    hang_('hammer', t.hammer(), -0.12, 0.68)
    hang_('hammer-small', t.hammer(0.09, 0.0135, 0.27), 0.03, 0.7, there=False)
    hang_('mallet', t.hammer(0.125, club=True), 0.2, 0.68)
    hang_('hacksaw', t.hacksaw(), 0.48, 0.76, -4)
    hang_('wheel-brace', t.wheel_brace(), 0.78, 0.56)
    hang_('pliers', t.pliers(), -0.87, 0.36)
    hang_('pliers-long', t.pliers('mustard', 0.23), -0.74, 0.355, there=False)
    hang_('pliers-blue', t.pliers('blue', 0.18), -0.615, 0.37)
    hang_('snips', t.snips(), -0.5, 0.35)
    hang_('pipe-wrench', t.pipe_wrench(), -0.37, 0.31)
    hang_('clamp', t.g_clamp(), -0.16, 0.31)
    hang_('hand-drill', t.hand_drill(), 0.1, 0.28)
    hang_('wire-brush', t.wire_brush(), 0.26, 0.29)
    hang_('file-half-round', t.file_tool(0.27, 'pine', 0.022), 0.36, 0.25)
    hang_('file-flat', t.file_tool(0.23, 'oak', 0.027), 0.43, 0.27, 3)
    on_wall(pack, still, 'tool-shadows', join(shadows), 'right', middle, low)
    on_wall(pack, still, 'tool-pegs', join(pegs).material('steel', 'zinc'), 'right', middle, low)
    # The driver rack: a strip of wood with holes; one is empty.
    rail = join(
        brick(0.36, 0.05, 0.03, 0.005).move(0.62, out, -0.17),
        *[t.screw(0.0075).move(0.62 + s * 0.165, out + 0.05, -0.185) for s in (-1, 1)]).material('wood', 'oak')
    on_wall(pack, still, 'driver-rack', rail, 'right', middle, low)
    for i, (x, long, colour, grip) in enumerate(((0.475, 0.19, 'tomato', 0.0125), (0.53, 0.22, 'mustard', 0.014),
                                                 (0.59, 0.17, 'black', 0.011), (0.71, 0.24, 'tomato', 0.016), (0.77, 0.2, 'green', 0.013))):
        shape = t.driver(long, colour, grip).turn(x=-90)
        on_wall(pack, loose, f'tool-driver-{i + 1}', shape, 'right', middle + x, low + 0.187, (2, -3, 4, 0, -2)[i], out + 0.03)
    note = join(t.sheet_of_paper(0.092, 0.062, 'paper_yellow'),
                ink("VAHİT'TE", 0.014, 'brush', fine=0.3, y=0.0008).material('paper', 'ink'),
                t.turned_([(0.006, 0.001), (0.006, 0.004), (0, 0.005)], 6).move(0, 0, -0.024).material('paint', 'tomato'))
    on_wall(pack, loose, 'note-lent', note.warp(lambda p: p + np.outer(np.clip(p[:, 2] + 0.02, 0, 1)**2 * 4, [0, 1, 0])), 'right',
            middle + 0.035, low + 0.7, 5, out + 0.003)

    # Jam jars, their lids nailed under a board: a turn of the wrist and one has the right screw.
    z, y = -3.23, 1.62
    shelf_ = [brick(0.68, 0.03, 0.17, 0.005, (3, 0, 0), seed=5).move(0, 0, 0.09).material('wood', 'oak')]
    for x in (-0.27, 0.27):
        shelf_.append(
            sweep(rect(0.026, 0.006, 0.0), path([(x, 0.13, 0.004), (x, 0.034, 0.004), (x, 0.034, 0.15)], 0.012), up=(1, 0, 0), step=1,
                  angle=40, edge=0).material('steel', 'iron'))
        shelf_.append(t.screw(0.009).aim('z').move(x, 0.1, 0.006))
    pack.add('jar-shelf', join(shelf_), at=(RIGHT - 0.006, y, z), turn=(0, -90, 0), parent=still)
    for i, (x, kind, r, h) in enumerate(((-0.265, 'screws', 0.036, 0.09), (-0.165, 'nuts', 0.04, 0.095), (-0.055, 'fuses', 0.033, 0.085),
                                         (0.165, 'washers', 0.038, 0.1), (0.27, 'springs', 0.034, 0.085))):
        put(pack, f'jar-{kind}', t.jar(kind, r, h, i), loose, at=(RIGHT - 0.006 - 0.095, y - h - 0.0045, z + x), turn=(0, 40 * i, 0))
    # The third jar stands on the bench and is being looked for.
    put(pack, 'jar-open', t.jar('screws', 0.036, 0.088, 7), loose, at=(RIGHT - 0.4, 0.8595, -3.38), turn=(0, 10, 0))
    for name, thing, x, d, k in (('tin-bolts', t.oil_tin(0.12, 0.08, 0.13, 'cream', 'green', ('KİRPİ', 'CIVATA'), t._hedgehog,
                                                         seed=4), -0.2, 0.085, 8), ('tin-spark-plugs',
                                                                                    t.round_tin(0.05, 0.105, 'navy', 'BUJİ', 0.026,
                                                                                                'mustard', 'navy', seed=6), 0.0, 0.08, 18),
                                 ('tin-rust-remover',
                                  t.round_tin(0.038, 0.16, 'tomato', 'PAS SİL', 0.016, 'cream', 'tomato', seed=8,
                                              sides=12), 0.125, 0.1, 25)):
        put(pack, name, thing, loose, at=(RIGHT - 0.006 - d, y + 0.0295, z + x), turn=(0, k - 90, 0))


def shelf(pack: Pack, still, loose) -> None:
    """Over the old man's head: what might still be needed, and the row of eyes that watches him work."""
    z, y = 1.0, 1.76
    boards, irons = t.shelf()
    pack.add('shelf-boards', boards, at=(RIGHT, y, z), turn=(0, -90, 0), parent=still)
    pack.add('shelf-irons', irons, at=(RIGHT, y, z), turn=(0, -90, 0), parent=still)
    high = Top(boards)

    def lay(name, thing, x, d, k=0.0, upper=False, lift=0.0, tilt=0.0, r=0.05):
        h = high.at(x, d, r) if upper else 0.032 - 0.006 * (1 - (x / 0.975)**2)
        return put(pack, name, thing, loose, at=(RIGHT - d, y + h - 0.0005 + lift, z + x), turn=(tilt, k - 90, 0))

    for i, (x, r, kind, k, lean, seed) in enumerate(((-0.855, 0.092, 'ribbed', 6, -7, 0), (-0.655, 0.078, 'yellow', -10, -12, 1),
                                                     (-0.445, 0.098, 'empty', 3, -5, 2), (-0.075, 0.07, 'cracked', -14, -16, 4))):
        lamp = t.headlamp(r, kind, seed)
        lamp.shape.turn(x=90 + lean)
        lamp.shape.stand()
        lay(f'headlamp-{i + 1}', lamp, x, 0.125 + 0.012 * (i % 2), k)
    lay('headlamp-square', t.headlamp_square().turn(x=82).stand(), -0.255, 0.115, 5)
    lay('box-of-parts', t.crate(0.36, 0.24, 0.16, 3, 'pine'), 0.21, 0.145, -3)
    pack.add('box-of-parts-inside', t.broken_parts(0.33, 0.22), at=(RIGHT - 0.145, y + 0.045, z + 0.21), turn=(0, -93, 0), parent=loose)
    lay('backgammon', t.backgammon(), 0.68, 0.14, 4)
    lay('dice', t.dice(), 0.6, 0.16, 20, lift=0.0745)
    lay('tin-thinner', t.oil_tin(0.1, 0.062, 0.17, 'blue_pale', 'navy', ('TİNER', ), None, None, 'cream', 9), 0.755, 0.13, 26, lift=0.0745)

    tins = [('tin-ayva-1', dict(logo=t._quince), -0.93, 0.115, 4),
            ('tin-ayva-2', dict(logo=t._quince, dent=((0.085, 0.2, 0.02), 0.06, 0.02)), -0.735, 0.11, -9),
            ('tin-brake-fluid',
             dict(w=0.15, d=0.07, h=0.2, colour='tomato', band='cream', words=('ZINK', 'FREN YAĞI'), logo=t._bolt_of_light, cap='black',
                  seed=3), -0.5, 0.105, 12),
            ('tin-gear-oil', dict(w=0.16, d=0.075, h=0.24, colour='green', band='mustard', words=('TOSUN', 'DİŞLİ YAĞI'), cap='zinc',
                                  seed=5), -0.06, 0.12, -31)]
    for name, how, x, d, k in tins:
        lay(name, t.oil_tin(**how), x, d, k, upper=True)
    lay('tin-grease-1', t.round_tin(0.075, 0.115, 'sanayi_blue', 'GRES', 0.034, 'cream', 'sanayi_blue', seed=1), -0.29, 0.11, 10,
        upper=True)
    lay('tin-grease-2', t.round_tin(0.062, 0.085, 'mustard', 'AYVA GRES', 0.015, 'cream', 'tomato', seed=4), -0.285, 0.112, -35, upper=True,
        lift=0.1145)
    lay('funnel', t.funnel(), 0.2, 0.115, 60, upper=True)
    lay('oil-jug', t.measuring_jug(), 0.44, 0.115, -120, upper=True)
    lay('tin-antifreeze',
        t.oil_tin(0.13, 0.06, 0.19, 'cream', 'turquoise', ('ÜŞÜMEZ', 'ANTİFRİZ'), None, None, 'turquoise', 11).turn(z=90).stand(), 0.66,
        0.105, 7, upper=True, r=0.02)


def corner(pack: Pack, still, loose) -> None:
    """Behind the old man: calendar, coat, sink, and the stove that waits for November."""
    on_wall(pack, loose, 'calendar', t.calendar(), 'right', 2.45, 1.8, 1.5, 0.009)
    on_wall(pack, loose, 'coat', t.coat(), 'right', 3.02, 1.93, 0, 0.009)
    on_wall(pack, still, 'clock', t.clock(), 'right', 2.72, 2.62, -4, 0.008)
    on_wall(pack, loose, 'photograph', t.framed(), 'right', 3.42, 2.28, 3, 0.008)
    pale = [face(rect(w, h, 0.0), 0.0) for w, h in ((0.3, 0.22), (0.2, 0.26))]
    for i, (p, z, y) in enumerate(zip(pale, (4.1, 2.2), (2.2, 2.42))):
        on_wall(pack, still, f'pale-square-{i + 1}',
                join(p.material('plaster', 'cream').wear(bare=0, dirt=0),
                     t.nail(0.02).move(0, 0, -0.08)), 'right', z, y, (-2, 1)[i], 0.0145)
    z = 3.78
    pack.add('basin', t.basin(), at=(RIGHT - 0.185, 0.72, z), turn=(0, -90, 0), parent=still)
    pack.add('tap', t.tap(), at=(RIGHT - 0.006, 1.07, z), turn=(0, -90, 0), parent=still)
    on_wall(pack, loose, 'mirror', t.mirror(), 'right', z + 0.26, 1.5, -2.5, 0.01)
    put(pack, 'soap', t.soap(), loose, at=(RIGHT - 0.075, 0.8895, z + 0.165), turn=(0, 70, 0))
    on_wall(pack, loose, 'towel', t.towel(), 'right', z - 0.4, 1.37, 0, 0.008)
    put(pack, 'bucket', t.bucket(), loose, at=(2.32, 0, 3.42), turn=(0, 200, 0))

    at = np.array([2.3, 0.0, 4.42])
    put(pack, 'stove', t.stove(), still, at=at, turn=(0, 222, 0))
    back = at + rotation(y=222) @ np.array([0, 0, -0.135])
    pack.add('stove-pipe', t.stove_pipe([(back[0], 0.695, back[2]), (back[0], 3.02, back[2]), (RIGHT + 0.03, 3.05, back[2])]), parent=still)
    rose = t.turned_([(0.11, 0), (0.1, 0.01), (0.06, 0.014)], 14).material('sheet', 'zinc')
    on_wall(pack, still, 'stove-pipe-rose', rose, 'right', back[2], 3.05, 0, 0.008)
    stay = wire([(back[0] - 0.06, 2.2, back[2]), (back[0], 2.2, back[2] + 0.06), (back[0] + 0.06, 2.2, back[2]),
                 (RIGHT, 2.42, back[2] + 0.12)], 0.0035, 4, 0).material('steel', 'zinc')
    pack.add('stove-pipe-stay', stay, parent=still)
    put(pack, 'teapots', t.teapots(), loose, at=at + [-0.05, 0.6775, -0.06], turn=(0, 160, 0))
    on_wall(pack, still, 'light-switch', t.switch(), 'door', 1.98, 1.62, 0, 0.0)
    put(pack, 'extinguisher', t.extinguisher(), loose, at=(2.02, 0.52, DOOR - 0.112), turn=(0, 180, 0))

    # A place for the guest: his tea is getting cold.
    put(pack, 'stool', t.stool(), loose, at=(2.36, 0, 0.06), turn=(0, 14, 0))
    tray = np.array([2.35, 0.4405, 0.05])
    put(pack, 'tea-tray', t.tea_tray(), loose, at=tray, turn=(0, 150, 0))
    put(pack, 'tea', t.tea_glass(), loose, at=tray + [-0.03, 0.0035, -0.02], turn=(0, 40, 0))
    put(pack, 'sugar-1', t.sugar(1), loose, at=tray + [-0.078, 0.0033, 0.048], turn=(0, 20, 0))
    put(pack, 'sugar-2', t.sugar(2), loose, at=tray + [-0.054, 0.0033, 0.064], turn=(0, -33, 0))

    cage = np.array([2.2, 1.86, 2.42])
    put(pack, 'cage', t.cage(), loose, at=cage, turn=(0, 150, 0))
    pack.add(
        'cage-cord',
        join(wire([cage + [0, 0.365, 0], (2.21, 3.0, 2.41), (2.2, 3.66, 2.4)], 0.004, 4, 'soft'),
             tube(Curve(circle(0.09).p * [0.8, 1, 1.5], True), 0.004, sides=4, step=1,
                  angle=40).turn(z=90).move(2.2, 3.76, 2.4)).material('rope', 'wool_cream'), parent=still)


def left_side(pack: Pack, still, loose) -> None:
    """The side for what is big, black or somebody else's."""
    put(pack, 'compressor', t.compressor(), loose, at=(-2.27, 0, -1.35), turn=(0, 93, 0))
    on_wall(pack, loose, 'air-hose', t.air_hose(), 'left', -1.72, 1.85, 0, 0.055)
    # Where the apprentice sits, like an owl.
    tyre = t.tyre_worn()
    place, h = np.array([-2.24, 0.0, 0.12]), 0.0
    first = None
    for i, (dx, dz, k) in enumerate(((0, 0, 0), (0.03, -0.02, 50), (-0.015, 0.025, 110), (0.02, 0.01, 200))):
        at = place + [dx, h, dz]
        if first is None:
            first = put(pack, 'tyre-1', tyre, loose, at=at)
        else:
            pack.again(f'tyre-{i + 1}', first, at=at, turn=(0, k, 0), parent=loose)
        h += 0.1635
    pack.again('tyre-leaning', first, at=(-2.35, 0.283, 0.72), turn=(0, 0, 74), parent=loose)
    put(pack, 'cushion', t.cushion_knitted(), loose, at=place + [0.01, h - 0.006, 0.0], turn=(4, 24, 3))
    for i, (z, y, k) in enumerate(((0.42, 1.93, -3), (0.12, 1.78, 6), (-0.13, 2.02, 4))):
        on_wall(pack, loose, f'drawing-{i + 1}', t.drawing(i), 'left', z, y, k, 0.013)
    for i, (shape, z, y) in enumerate(zip(t.hanging_belts(), (0.86, 0.98, 1.135, 1.24, 1.36), (2.52, 2.55, 2.5, 2.545, 2.5))):
        on_wall(pack, loose, f'fan-belt-{i + 1}', shape, 'left', z, y, (2, -3, 0, 4, -1)[i], 0.01)
    on_wall(pack, loose, 'gaskets', t.gaskets(), 'left', 1.72, 2.36, 0, 0.01)
    put(pack, 'oil-drum', t.oil_drum(), loose, at=(-2.26, 0, 1.52), turn=(0, 138, 0))
    put(pack, 'gazoz-crate', t.gazoz_crate(), loose, at=(-2.36, 0, 2.2), turn=(0, 86, 0))
    put(pack, 'crate-empty', t.crate(0.36, 0.27, 0.19, 8, 'oak'), loose, at=(-2.33, 0, 2.62), turn=(0, 97, 0))
    # They lean: feet out, heads on the wall.
    pack.add('ladder', t.ladder().turn(x=-10.5).turn(y=90), at=(-2.155, 0.004, 3.3), parent=loose)
    pack.add('broom', t.broom().turn(x=-9).turn(y=52), at=(-2.31, 0.004, 4.1), parent=loose)
    put(pack, 'dustpan', t.dustpan(), loose, at=(-2.2, 0, 4.32), turn=(0, -140, 0))
    put(pack, 'traffic-cone', t.cone(), loose, at=(-2.3, 0, 4.72), turn=(0, 30, 0))


def on_floor(pack: Pack, still, loose) -> None:
    put(pack, 'trolley-jack', t.trolley_jack(), loose, at=(-1.33, 0, -2.0), turn=(0, 113, 0))
    put(pack, 'cardboard', t.cardboard(), loose, at=(-1.45, 0.002, 0.2), turn=(0, 5, 0))
    put(pack, 'axle-stand-2', t.axle_stand(), loose, at=(-1.5, 0, -1.05), turn=(0, 33, 0))
    lamp = np.array([0.72, 0.042, -2.33])
    pack.add('pit-lamp', t.inspection_lamp().shape.turn(x=90), at=lamp, turn=(0, 214, 0), parent=loose)
    lead = [(0.72 - 0.0, 0.04, -2.33), (0.78, 0.012, -2.22), (1.02, 0.008, -2.02), (1.3, 0.008, -2.2), (1.7, 0.008, -1.85),
            (1.95, 0.008, -1.2), (2.35, 0.008, -0.66), (2.78, 0.01, -0.5), (2.872, 0.1, -0.45), (2.88, 0.6, -0.44), (2.86, 1.155, -0.44)]
    pack.add('pit-lamp-lead', t.cord(lead, 0.0065, 'wire_yellow'), parent=still)
    lost = join(t.hex_head(0.013),
                t.turned_([(0.0065, 0.0), (0.0065, 0.04), (0, 0.04)], 6).turn(x=180).material('steel', 'zinc')).turn(x=97).stand()
    put(pack, 'lost-bolt', lost, loose, at=(1.15, 0, -3.05), turn=(0, 40, 0))


def back_side(pack: Pack, still, loose) -> None:
    on_wall(pack, still, 'office-door', t.office_door(), 'back', -0.7, 0.0, 0, -0.006)
    on_wall(pack, still, 'key-board', t.key_board(), 'back', 0.24, 1.72, 1, 0.008)
    put(pack, 'wheel-rim', t.wheel_rim(), loose, at=(1.3, 0, -4.85))


def overhead(pack: Pack, still, loose) -> None:
    """Light, and what lives under the roof."""
    x, y, z = 0.32, 3.02, -1.35
    put(pack, 'tube-light', t.tube_light(), still, at=(x, y, z), turn=(1.5, 0, 0.8), light='tube')
    ropes = [links(Curve(np.array([(x + s * 0.5, y + 0.1, z), (x + s * 0.52, 3.665, z)])), 0.085, 0.0065, seed=s + 5) for s in (-1, 1)]
    pack.add('tube-light-chains', join(ropes), parent=still)
    b = np.array([2.05, 2.36, -0.42])
    put(pack, 'bare-bulb', t.bare_bulb(), still, at=b, light='bulb')
    pack.add('exhaust', t.exhaust(), at=(-1.55, 3.5, 1.5), turn=(2, 88, 0), parent=loose)
    slings = [
        wire([(-1.55 - 0.13, 3.86, z_), (-1.55 - 0.115, 3.52, z_), (-1.55, 3.485 - q, z_), (-1.55 + 0.115, 3.52, z_),
              (-1.55 + 0.13, 3.86, z_)], 0.004, 4, 'soft') for z_, q in ((0.56, 0.0), (2.34, 0.01))
    ]
    pack.add('exhaust-slings', join(slings).material('steel', 'zinc'), parent=still)

    # Where the current goes. Everything starts at the board and was added by somebody in a hurry.
    on_wall(pack, still, 'fuse-board', t.fuse_board(), 'right', -0.42, 1.88, 0, 0.004)
    on_wall(pack, still, 'socket', t.socket(), 'right', -0.44, 1.2, -3, 0.0)
    on_wall(pack, still, 'plug-lamp', t.plug(), 'right', -0.44, 1.2, 0, 0.025)
    w = RIGHT - 0.022
    runs = [
        t.cord([(w, 2.08, -0.5), (w, 2.7, -0.51), (w - 0.005, 3.5, -0.5), (w - 0.06, 3.68, -0.6), (2.3, 3.66, -1.28), (1.2, 3.64, -1.3),
                (0.72, 3.64, -1.3), (0.66, 3.4, -1.33), (0.6, 3.1, -1.35)], 0.0075),
        t.cord([(w, 2.08, -0.38), (w, 2.75, -0.38), (w, 3.42, -0.4), (2.6, 3.5, -0.42), (2.24, 3.74, -0.42), (2.13, 3.6, -0.42),
                (2.06, 3.0, -0.42), (2.05, 2.48, -0.42)], 0.0065, 'charcoal'),
        t.cord([(w, 1.68, -0.44), (w, 1.4, -0.45), (w, 1.24, -0.44)], 0.0075, 'grey_dark')
    ]
    long_run = [(w, 2.08, -0.33), (w, 2.5, -0.3), (w, 2.58, 0.05), (w, 2.555, 0.9), (w, 2.585, 1.8), (w, 2.53, 2.2), (w, 2.36, 2.6),
                (w, 2.5, 3.2), (w, 2.545, 4.0), (w, 2.55, 4.85), (w - 0.03, 2.55, 4.96), (2.5, 2.53, 4.978), (2.02, 2.55, 4.978),
                (1.98, 2.4, 4.978), (1.98, 1.66, 4.985)]
    runs.append(t.cord(long_run, 0.007, 'grey_warm'))
    clips = [
        brick(0.012, 0.022, 0.03, 0.002, open_=('-y', )).aim('-x').move(RIGHT - 0.008, yy, zz)
        for yy, zz in ((2.58, 0.05), (2.555, 0.9), (2.585, 1.8), (2.5, 3.2), (2.545, 4.0))
    ]
    pack.add('cables', join(*runs), parent=still)
    pack.add('cable-clips', join(clips).material('sheet', 'zinc'), parent=still)
    w = RIGHT - 0.034
    pack.add('water-pipe', t.pipe_run([(w, 2.92, BACK - 0.02), (w, 2.9, 3.78), (w, 1.07, 3.78)]), parent=still)
    hooks = [
        wire([(RIGHT, y_ + 0.04, z_), (w - 0.002, y_ + 0.025, z_), (w - 0.02, y_, z_), (w, y_ - 0.022, z_), (RIGHT, y_ - 0.02, z_)], 0.005,
             4).material('steel', 'iron') for y_, z_ in ((2.918, -4.4), (2.914, -2.7), (2.91, -1.1), (2.906, 0.7), (2.902, 2.3))
    ]
    # It burst in a winter nobody talks about, and was bandaged with a strip of inner tube.
    band = tube(spline([(w, 2.905, 1.98), (w, 2.899, 2.1), (w, 2.905, 2.22)]), 0.027, sides=9, step=0.05).material('rubber', 'rubber')
    ties = [
        lathe([(0.027, 0), (0.0315, 0.004), (0.027, 0.008)], 0, 9, wobble=0).turn(x=90).move(w, 2.903, 2.1 + d).material('steel', 'copper')
        for d in (-0.08, -0.03, 0.05, 0.09)
    ]
    pack.add('water-pipe-hooks', join(*hooks, band, *ties), parent=still)
