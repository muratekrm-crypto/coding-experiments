"""What the building is put together from: tiles, bricks, screws, clips, pipes."""
import numpy as np

from lib import *
from lib.lean import face, peg, prism, showing, six, wire
from lib.shape import vec
from lib.solids import inset, inside, tidy

from shop.building_plan import TILED


def tile(p: np.ndarray, lean=(0.0, 0.0), out=0.0, thick=0.0085, r=0.005) -> Shape:
    """A flat piece with a rounded rim and nothing behind it, set by hand."""
    n = len(p)
    rows = np.stack([np.column_stack([q[:, 0], np.full(n, y), -q[:, 1]]) for q, y in ((p, 0.0), (inset(p, r), thick))], 1)
    shape = tidy(join(Shape.grid(rows, True, False), Shape.from_faces(rows[:, 1], [np.arange(n)])))
    return shape.turn(x=lean[0], z=lean[1], at=shape.middle).move(0, out, 0)


PLAIN = ('tile_blue', 'tile_blue', 'tile_blue', 'tile_blue', 'tile_blue', 'tile_blue', 'plaster_blue', 'turquoise')


def tiles(a0: float, a1: float, special: dict, seed: int, plain=PLAIN, skip=None, border='diamond', far=None) -> tuple[Shape, list]:
    """Bathroom tiles, seven rows and a border. `special` says what became of single ones, by column and
    row. Returns the tiles and the places that lost theirs."""
    rng = chance('tiles', a0, a1, seed=seed)
    size, gap = 0.2, 0.0048
    columns = int(np.ceil((a1 - a0) / size - 0.04))
    parts, bare = [], []
    for i in range(columns):
        left, right = a0 + i * size, min(a0 + (i + 1) * size, a1)
        for j in range(8):
            low, high = (j * size, (j + 1) * size) if j < 7 else (1.4, TILED)
            if skip and skip((left + right) / 2, (low + high) / 2):
                continue
            what = special.get((i, j), 'plain')
            colour, shine = plain[int(rng.integers(len(plain)))], float(rng.uniform(-0.22, 0.12))
            if j == 7:
                colour, shine = 'cream', -0.1
            q = np.array([(left + gap / 2, low + gap / 2), (right - gap / 2, low + gap / 2), (right - gap / 2, high - gap / 2), (left + gap / 2, high - gap / 2)])
            lean, out = rng.normal(0, 0.45, 2), rng.normal(0, 0.0007)
            pieces = [q]
            if what in ('missing', 'hole'):
                bare.append((q, what))
                continue
            if what in ('white', 'cream', 'brown', 'mustard', 'blue_pale', 'plaster_green', 'pink', 'sanayi_blue'):
                colour, shine = what, 0.05
            elif what == 'chip':
                c, k = int(rng.integers(4)), rng.uniform(0.25, 0.5, 2)
                r = np.roll(q, -c, 0)
                pieces = [np.array([r[0] + (r[1] - r[0]) * k[0], r[1], r[2], r[3], r[0] + (r[3] - r[0]) * k[1], r[0] + (r[2] - r[0]) * 0.22])]
                bare.append((q, 'chip'))
            elif what == 'crack':
                f, g = rng.uniform(0.2, 0.45), rng.uniform(0.55, 0.8)
                p0, p1 = q[0] + (q[1] - q[0]) * f, q[3] + (q[2] - q[3]) * g
                m, d = (p0 + p1) / 2 + rng.uniform(-0.02, 0.02, 2), np.array([0.0015, 0])
                pieces = [np.array([q[0], p0 - d, m - d, p1 - d, q[3]]), np.array([p0 + d, q[1], q[2], p1 + d, m + d])]
            for piece in pieces:
                if len(pieces) > 1:
                    lean, out = rng.normal(0, 0.9, 2), rng.normal(0, 0.0012)
                shape = face(piece, 0.009 + out) if far and far(left) else tile(piece, lean, out)
                parts.append(shape.material('tile', colour, shine))
            middle = q.mean(0)
            if j == 7 and what == 'plain' and border == 'diamond':
                parts.append(_diamond(middle, 0.034, 0.0096 + out, 'sanayi_blue' if i % 3 else 'tomato'))
            elif j == 7 and what == 'plain' and border == 'brush':
                # The border ran out; from here on somebody went on with a brush.
                p = _diamond(middle + rng.normal(0, 0.007, 2), 0.034 * rng.uniform(0.8, 1.15), 0.0096 + out, 'blue' if (i + 1) % 3 else 'red')
                parts.append(p.turn(y=rng.normal(0, 7), at=(middle[0], 0, -middle[1])).material('paint', 'blue' if (i + 1) % 3 else 'red'))
            if what == 'flower':
                parts += _flower(middle, 0.0098 + out)
    return join(parts).project(seed=seed), bare


def _diamond(at, r: float, y: float, colour: str) -> Shape:
    return face(np.array([(r * 1.7, 0), (0, r), (-r * 1.7, 0), (0, -r)]) + at, y).material('tile', colour)


def _flower(at, y: float) -> list[Shape]:
    out = []
    for k in range(5):
        a = k / 5 * 2 * np.pi + 0.3
        q = np.array([(np.cos(a + d) * r, np.sin(a + d) * r) for d, r in ((0, 0.01), (-0.5, 0.045), (0, 0.062), (0.5, 0.045))])
        out.append(face(q + at, y).material('tile', 'tomato'))
    return [*out, face(disc(0.012, 6, at), y + 0.0004).material('tile', 'mustard')]


def mortar(q: np.ndarray, seed=1, ridges=5) -> Shape:
    """What a fallen tile leaves: grey mortar with the marks of the comb."""
    rng = chance('mortar', *q[0], seed=seed)
    middle = q.mean(0)
    parts = [face(middle + (q - middle) * 1.02, -0.002)]
    wide, high = np.ptp(q, axis=0)
    for k in range(ridges):
        u = ((k + 0.5) / ridges - 0.5 + rng.uniform(-0.04, 0.04)) * wide * 0.86
        a = middle + [u, high * (-0.43 + rng.uniform(0, 0.1))]
        b = a + [rng.uniform(-0.02, 0.02), high * (0.85 - rng.uniform(0.0, 0.25))]
        w = np.array([0.009, 0])
        rows = [np.array([[(e - w)[0], -0.002, -(e - w)[1]], [e[0], 0.003, -e[1]], [(e + w)[0], -0.002, -(e + w)[1]]]) for e in (b, a)]
        parts.append(Shape.grid(np.stack(rows)))
    return join(parts).material('concrete', 'grey_warm').project(seed=seed)


def bricks(low, high, within=None, size=(0.21, 0.075), seed=1, y=-0.034, colours=('brick', 'brick', 'brick', 'brick', 'rust'), gap=0.011, missing=(), wash=None, plain=9.0, joint='grey_warm', uneven=0.0025) -> Shape:
    """Courses of brick on a flat field. `within` is an outline: only what shows is laid. `wash` says how
    much of the bricks at a place is still white from a brush; above `plain`, out of everybody's light, they have no rims."""
    rng = chance('bricks', *low, seed=seed)
    long, tall = size
    parts = []
    for row in range(int(np.floor(low[1] / tall)), int(np.ceil(high[1] / tall))):
        a = np.floor(low[0] / long) * long + (row % 2) * long / 2 - long / 2
        while a < high[0]:
            l, r, b, t = max(a, low[0]), min(a + long - gap, high[0]), max(row * tall, low[1]), min((row + 1) * tall - gap, high[1])
            if r - l > 0.03 and t - b > 0.02 and (row, round(a / long)) not in missing and (within is None or _meets(l, r, b, t, within)):
                q = np.array([(l, b), (r, b), (r, t), (l, t)]) + rng.normal(0, 0.002, (4, 2))
                colour = colours[int(rng.integers(len(colours)))]
                if wash and rng.random() < wash((l + r) / 2, (b + t) / 2):
                    colour = ('chalk', 'chalk', 'plaster_old', 'beige')[int(rng.integers(4))]
                brick_ = tile(q, rng.normal(0, 0.8, 2), y + np.clip(rng.normal(0, uneven), -0.007, 0.016), 0.01, 0.006) if b < plain else face(q, y + 0.01)
                parts.append(brick_.material('concrete', colour, float(rng.uniform(-0.3, 0.1))))
            a += long
    back = np.array([low, (high[0], low[1]), high, (low[0], high[1])], float)
    parts.append(face(back, y - 0.002).material('concrete', joint))
    return join(parts).project(seed=seed)


def _meets(l, r, b, t, hole) -> bool:
    p = np.array([(x, y) for x in np.linspace(l, r, 5) for y in (b, (b + t) / 2, t)])
    return bool(inside(p, [hole]).any() or ((hole[:, 0] > l) & (hole[:, 0] < r) & (hole[:, 1] > b) & (hole[:, 1] < t)).any())


# --- small iron ----------------------------------------------------------------------------------------------

def stud(r=0.0085, turn=0.0) -> Shape:
    """The head of a nail driven home: a spot of iron, for boards that have dozens."""
    return face(disc(r, 5), 0.0).turn(y=turn).material('steel', 'iron')


def strip(p, q, wide: float, y: float, tall: float) -> Shape:
    """A flat bar from p to q on a wall, its face at height y. Five plain sides, for grids of windows."""
    p, q = np.array(p, float), np.array(q, float)
    d = q - p
    long = float(np.linalg.norm(d))
    o = rect(long, wide, 0.0)
    s = prism(o, [(1, y - tall), (1, y)], bottom=False)
    return s.turn(y=float(np.degrees(np.arctan2(d[1], d[0])))).move((p[0] + q[0]) / 2, 0, -(p[1] + q[1]) / 2)


def screw(r=0.011, colour='zinc') -> Shape:
    """A screw head with its slot, for things that were screwed to a wall."""
    head = lathe([(r, 0), (r * 0.8, r * 0.42), (0, r * 0.5)], sides=8, wobble=0).material('steel', colour)
    slot = face(rect(r * 1.5, r * 0.26, 0.0), r * 0.51).material('rubber', 'charcoal', clean=True)
    return join(head, slot).turn(y=chance('screw', r).uniform(0, 180))


def nail(r=0.0035, long=0.03, bent=0.0) -> Shape:
    """Knocked into a wall that lies flat: it stands on y = 0."""
    tip = vec(np.sin(np.radians(bent)) * long * 0.7, long, 0)
    head = prism(disc(r * 2.1, 6), [(1, 0), (1, r * 0.7)], bottom=False)
    return join(peg((0, -0.004, 0), tip, r, 5), head.move(tip)).material('steel', 'iron')


def clip(wide=0.02) -> Shape:
    """A bent strip of tin over a cable that runs along x."""
    line = [(0, 0.001, -wide), (0, 0.001, -wide * 0.45), (0, 0.011, -wide * 0.36), (0, 0.011, wide * 0.36), (0, 0.001, wide * 0.45), (0, 0.001, wide)]
    p = np.array(line)
    strip = Shape.grid(np.stack([p + [-0.006, 0, 0], p + [0.006, 0, 0]], 1))
    head = lathe([(0.0042, 0), (0, 0.003)], sides=5, wobble=0).move(0, 0.001, wide * 0.75)
    return join(showing(strip, (0, 1, 0)), head).material('sheet', 'zinc')


def cord(points, r=0.006, colour='hose', sides=5, material='rubber') -> Shape:
    return wire(points, r, sides, 'soft').material(material, colour).wear(bare=0)


def pipe_run(points, r=0.017, look=('sheet', 'zinc'), sides=8, joints=True) -> Shape:
    """Water pipe: straight runs screwed into thick elbows."""
    p = [vec(q) for q in points]
    body = tube(path(p, r * 1.7), r, sides=sides, step=9.0, angle=32)
    parts = [body]
    if joints:
        for before, at, after in zip(p, p[1:], p[2:]):
            a, b = before - at, after - at
            a, b = a / np.linalg.norm(a), b / np.linalg.norm(b)
            for d in (a, b):
                parts.append(_collar(r * 1.42, r * 1.3).aim(d).move(at + d * r * 2.0))
    return join(parts).material(*look)


def _collar(r: float, h: float) -> Shape:
    return lathe([(r * 0.72, 0), (r, 0), (r, h), (r * 0.72, h)], sides=7, wobble=0)


def pipe_joint(at, along_, r=0.017, look=('sheet', 'zinc')) -> Shape:
    return _collar(r * 1.42, r * 2.2).move(0, -r * 1.1, 0).aim(along_).move(at).material(*look)


def chain(line: Curve, long: float, r: float, seed=1, fine=None) -> Shape:
    """Links of bent rod. `fine` says of a place whether somebody will ever have it before his nose; the
    others get by with fewer corners, but round they are all."""
    rng = chance('chain', long, seed=seed)
    count = int(round(line.length / (long - 3.0 * r)))
    w, h = long * 0.31 - r, long * 0.5 - r
    near_ = [(w, -h * 0.5), (w, h * 0.5), (w * 0.62, h * 0.88), (-w * 0.62, h * 0.88), (-w, h * 0.5), (-w, -h * 0.5), (-w * 0.62, -h * 0.88), (w * 0.62, -h * 0.88)]
    far = [(w, -h * 0.55), (w, h * 0.55), (0, h), (-w, h * 0.55), (-w, -h * 0.55), (0, -h)]
    one, plain = _link(near_, r, 4), _link(far, r, 3)
    parts = []
    for i in range(count):
        t = (i + 0.5) / count
        parts.append(line.place((one if fine and fine(line.at(t)) else plain).copy(), t, 90 * (i % 2) + rng.uniform(-12, 12)))
    return join(parts).material('sheet', 'zinc')


def _link(corners, r: float, sides: int) -> Shape:
    """A closed ring through these corners, standing in the plane of x and y."""
    q = np.array(corners, float)
    ahead = np.roll(q, -1, 0) - np.roll(q, 1, 0)
    out = np.column_stack([ahead[:, 1], -ahead[:, 0]]) / np.linalg.norm(ahead, axis=1)[:, None]
    a = np.arange(sides) / sides * 2 * np.pi
    ring = np.stack([np.stack([p[0] + n[0] * np.cos(a) * r, p[1] + n[1] * np.cos(a) * r, np.sin(a) * r], 1) for p, n in zip(q, out)])
    s = Shape.grid(ring, True, True)
    if np.einsum('ij,ij->i', s.v[s.corners[s.starts]], s.face_vectors()).sum() < 0:
        s._turn_inside_out()
    return s.smooth(180)


def nut(size=0.014, colour='steel') -> Shape:
    return prism(six(size), [(1, 0), (1, size * 0.4), (0.86, size * 0.5)], bottom=False).material('steel', colour).turn(y=chance('nut', size).uniform(0, 60))


def rag(at, wide=0.1, colour='rag_grey', seed=1, tall=0.5) -> Shape:
    """A piece of cloth stuffed into a hole, `tall` times as high as it is wide: only the bulge of it shows."""
    s = ball(0.5, sides=8, wobble=0).move(0, -0.5, 0).scale(wide, wide * min(0.62, tall), wide * tall)
    s.warp(lambda p: p * (1 + 0.24 * np.sin(p[:, :1] * 120 + seed) + 0.16 * np.sin(p[:, 1:2] * 160 + seed * 2)))
    return s.smooth(90).move(at).material('weave', colour)
