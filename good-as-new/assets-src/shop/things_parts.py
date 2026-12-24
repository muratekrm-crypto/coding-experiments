"""Small stock for everything that stands about in the shop, and the ways of putting it down.

A thing is made round the origin: standing on y = 0 with its front towards +Z, or, if it hangs on a
wall, lying on y = 0 with its top towards -Z, so that a wall can be drawn like a page. The shop holds
two hundred of them, so they are cut from fewer faces than the parts of a car.
"""
import numpy as np

from lib import *
from lib.curves import area
from lib.lean import Thing, brick, cut_out, face, ink, jagged, limb, put, showing, stroke, wire
from lib.ops import tree
from lib.shape import rotation
from lib.shape import vec as vec_
from lib.solids import inset

from shop.building_hand import write
from shop.building_plan import Side, ground, on_ground



def spun(profile, sides=14, r=0.0, **options) -> Shape:
    """A lathe with as few faces as the eye forgives."""
    return lathe(profile, r, sides, steps=1, **{'wobble': 0, **options})


def cord(points, r=0.006, colour='rubber', sides=5) -> Shape:
    return wire(points, r, sides, 'soft', 24, wobble=0.004).material('rubber', colour)


def screw(r: float) -> Shape:
    """A slotted head, a third too big."""
    head = spun([(r, 0), (r * 0.95, r * 0.4), (r * 0.4, r * 0.62), (0, r * 0.64)], 7)
    slot = face(rect(r * 1.6, r * 0.28, 0.0), r * 0.655)
    return join(head.material('steel', 'steel'), slot.material('steel', 'soot')).turn(y=37)


def v_belt(line: Curve, wide: float, thick: float, round_, angle=30.0) -> Shape:
    """A closed belt, wider on its back. `round_` is the axis the loop goes round."""
    p, a = line.at(np.linspace(0, 1, 40, endpoint=False)), vec_(round_)
    turn = (np.cross(p - p.mean(0), np.roll(p, -1, 0) - p.mean(0)).sum(0) @ a)
    k = 1 if turn > 0 else -1
    q = np.array([(-thick / 2, -wide * 0.3), (thick / 2, -wide / 2), (thick / 2, wide / 2), (-thick / 2, wide * 0.3)]) * [k, 1]
    return sweep(q, line, up=round_, step=9, angle=angle).smooth(40).material('rubber', 'belt')


def hex_head(r: float) -> Shape:
    return spun([(r, 0), (r, r * 0.55), (r * 0.8, r * 0.72), (0, r * 0.72)], 6).smooth(30).material('steel', 'zinc')


def nail(long=0.035) -> Shape:
    return spun([(0.0032, -0.004), (0.0032, long), (0.0075, long), (0.0075, long + 0.002), (0, long + 0.002)],
                   5).turn(x=-7).material('steel', 'iron')


def sheet_of_paper(w, h, colour='paper') -> Shape:
    s = Shape.grid(np.stack(np.meshgrid(np.linspace(-w / 2, w / 2, 4), [0.0], np.linspace(h / 2, -h / 2, 5), indexing='ij'), -1)[:, 0])
    showing(s, (0, 1, 0))
    return s.project().material('paper', colour).wear(bare=0, dirt=0.3)


def fitted(letters: Shape, wide: float) -> Shape:
    k = min(1.0, wide / letters.size[0])
    return letters.scale(k, 1, k)


def paper_round(r: float, half: float, low: float, high: float) -> Shape:
    """Paper round a tin or a bottle, its middle towards +Z."""
    a = np.linspace(-half, half, 9)
    # A little prouder than round, because the tin under it has corners of its own.
    return Shape.grid(np.stack([np.stack([np.sin(a) * r, np.full(9, y), np.cos(a) * r], 1) * [1.012, 1, 1.012] for y in (high, low)]))


def quince(size: float, y=0.0) -> list[Shape]:
    """The town's fruit, on everything the town makes."""
    body = np.array([(0, -0.5), (0.3, -0.45), (0.47, -0.15), (0.42, 0.15), (0.2, 0.34), (0.1, 0.48), (-0.1, 0.48), (-0.2, 0.34),
                     (-0.44, 0.14), (-0.46, -0.16), (-0.28, -0.46)]) * size
    leaf = np.array([(0.04, 0.46), (0.2, 0.7), (0.46, 0.66), (0.24, 0.48)]) * size
    return [face(body, y).material('paint', 'yellow'), face(leaf, y + 0.0002).material('paint', 'green')]


def hedgehog(size: float, y=0.0) -> list[Shape]:
    """Spikes up, nose forward: it holds on to whatever it has got."""
    a = np.linspace(0.15, np.pi + 0.1, 13)
    spikes = np.array([(np.cos(q) * r - 0.1, np.sin(q) * r - 0.22) for q, r in zip(a, np.resize((0.4, 0.55), 13))]) * size
    nose = np.array([(0.18, -0.24), (0.66, -0.2), (0.68, -0.13), (0.3, 0.08), (0.18, 0.06)]) * size
    feet = [face(rect(0.12 * size, 0.07 * size, 0.0) + np.array([x, -0.27]) * size, y).material('paint', 'brown') for x in (-0.28, 0.2)]
    return [
        *feet,
        face(spikes, y + 0.0002).material('paint', 'oil_black'),
        face(nose, y + 0.0004).material('paint', 'brown'),
        face(disc(size * 0.04, 5, (size * 0.34, -size * 0.06)), y + 0.0006).material('paint', 'white')
    ]


def spin_flat(q, degrees):
    a = np.radians(degrees)
    return np.stack([q[:, 0] * np.cos(a) - q[:, 1] * np.sin(a), q[:, 0] * np.sin(a) + q[:, 1] * np.cos(a)], 1)


def pinned(shape: Shape, high: float, curl=0.7, colour='tomato') -> Shape:
    """Paper on a wall: held by one tack at the top, its foot coming away."""
    foot = -shape.low[2]
    shape.warp(lambda p: p + np.outer(0.001 + curl * np.clip(p[:, 2] + foot * 0.2, 0, 1)**2 * (1 + p[:, 0] * 6), [0, 1, 0]))
    return join(shape, spun([(0.0065, 0.001), (0.0065, 0.004), (0, 0.005)], 6).move(0, 0, -high / 2 + 0.012).material('paint', colour))


def note(words: list[str], w: float, h: float, size: float, seed=1, paper='paper_yellow', tack='tomato') -> Shape:
    """A few words in a hand, on whatever paper lay near."""
    parts = [sheet_of_paper(w, h, paper)]
    for i, line in enumerate(words):
        parts.append(write(line, size, size * 0.13, seed + i).move(0, 0.0007, (i - (len(words) - 1) / 2) * size * 1.75 + size * 0.3).material('paper', 'ink'))
    return pinned(join(parts), h, colour=tack)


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
    shape.project().smooth(80).thicken(0.005).material('weave', colour)
    return shape.paint('dirt', grease * 0.8).paint('wet', grease * patchy(0.05, 0.4, 2)).wear(bare=0)


def draped(cloth: Cloth, thick=0.004) -> Shape:
    """A fallen cloth as one skin with a turned hem. Nobody sees its underside, and that saves half."""
    p = cloth.p
    s = Shape.grid(p.transpose(1, 0, 2))
    if s.face_normals()[:, 1].mean() < 0:
        s._turn_inside_out()
    edge = np.concatenate([p[:, 0], p[-1, 1:], p[-2::-1, -1], p[0, -2:0:-1]])
    hem = tube(Curve(edge, True), thick, sides=4, step=1, angle=25)
    return join(s.smooth(80).project(), hem).wear(bare=0)


# --- putting things down ------------------------------------------------------------------------------------


def onto(shape: Shape, base: Shape, off=0.0015) -> Shape:
    """Lays a drawing over a shape that isn't flat: every point falls down along Y until it touches."""
    find = tree(base).ray_cast
    high = base.high[1] + 1
    for p in shape.v:
        hit = find((p[0], high, p[2]), (0, -1, 0))[0]
        if hit is not None:
            p[1] = hit[1] + off
    return shape


class Top:
    """Knows how high something uneven is, so that things lie on it and not in it."""

    def __init__(self, shape: Shape):
        self.cast = tree(shape).ray_cast
        self.above = shape.high[1] + 0.1

    def at(self, x: float, z: float, r: float, below=None) -> float:
        start = self.above if below is None else below
        found = [self.cast((x + r * a, start, z + r * b), (0, -1, 0))[0] for a, b in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1))]
        return max((q[1] for q in found if q is not None), default=0.0)


class Spot:
    """A piece of furniture with its back to a wall: its own x along it, z out of it into the room."""

    def __init__(self, at, turn: float):
        self.origin, self.turn = vec_(at), turn
        self.m = rotation(0, turn, 0)

    def at(self, x: float, y: float, z: float) -> np.ndarray:
        return self.origin + self.m @ vec_(x, y, z)

    def put(self, pack: Pack, name: str, thing, parent, x=0.0, y=0.0, z=0.0, turn=0.0, **options):
        return put(pack, name, thing, parent, at=self.at(x, y, z), turn=(0, self.turn + turn, 0), **options)


def hung(pack: Pack, name: str, thing, parent, wall: Side, a: float, b: float, out=0.0, turn=0.0, **options):
    """Something drawn flat, hung on a wall at `a` along it and `b` up it, and a node of its own."""
    return put(pack, name, thing, parent, at=wall.world(a, b, out), turn=(0, turn, 0), aim=wall.way, up='y', **options)


def stood(pack: Pack, name: str, thing, parent, x: float, z: float, turn=0.0, y=None, **options):
    """Something on the floor of the shop, which isn't level."""
    return put(pack, name, thing, parent, at=(x, float(ground(x, z)[0]) if y is None else y, z), turn=(0, turn, 0), **options)


def crate(w=0.34, d=0.24, h=0.17, seed=0, colour='pine', words=None) -> Shape:
    """Fruit box: thin slats on corner posts. One slat has gone to light the stove."""
    parts = []
    for i, y in enumerate((0.004, h - 0.068)):
        for s in (-1, 1):
            if not (i == 1 and s == 1 and seed % 2):
                parts.append(
                    brick(w, 0.06, 0.009, 0.002, (2, 0, 0), seed=seed + i, wobble=0.002).turn(z=0.5 * s * i).move(0, y, s * (d / 2)))
        for s in (-1, 1):
            parts.append(brick(0.009, 0.06, d - 0.012, 0.002, seed=seed + i).move(s * (w / 2 - 0.008), y, 0))
    parts += [
        brick(0.022, h, 0.022, 0.003, open_=('-y', )).move(sx * (w / 2 - 0.024), 0.002, sz * (d / 2 - 0.018))
        for sx in (-1, 1)
        for sz in (-1, 1)
    ]
    parts += [brick(w - 0.02, 0.007, d / 3 - 0.008, 0.0015, open_=('-y', )).move(0, 0.002, (i - 1) * d / 3) for i in range(3)]
    shape = join(parts).material('wood', colour)
    if words:
        shape = join(shape,
                     ink(words, 0.036, 'slab', fine=0.3).aim('z').move(0, 0.034, d / 2 + 0.0085).material('paint', 'tomato').wear(bare=0))
    return shape
