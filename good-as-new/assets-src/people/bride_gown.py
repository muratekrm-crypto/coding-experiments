"""The upper half of the bride's dress, cut and sewn instead of kneaded: a jumper is made out of a lump, and one sees it.
Panels that follow her from the belt to a wide neck, seams with small stitches, sleeves gathered into the shoulder, above
the elbow and at the wrist, lace along the edge, and a row of flowers that somebody has sat over for three evenings.
Centimetres of the body.
"""
import numpy as np

from hands.sculpt import CM, bead, egg, limb, melted
from lib import Shape, join, lathe
from lib.ops import tree
from lib.shape import unit
from people.kit.frame import Frame, ease, hold

# The seams, degrees from in front to her right: at the belt, over her bust and at the neck. Her left is the same.
SEAMS = ((15.0, 27.0, 33.0), (152.0, 154.0, 160.0))
NECK = (10.4, 11.0, 11.0)                                         # what the neck of the dress leaves free: half axes of an egg
AT = (0.0, 1.2, -1.2)                                             # and where that is, from her nape

FINE = 2.2                                                        # times as fine as the felt of a coat


class Rounds:
    """Places on her, by how far round (degrees, 0 in front, to her right) and how far up: 0 to 1 from the belt to the
    height of her chest, then 1 to 2 over chest and shoulders to the edge of the neck, and a little further."""

    def __init__(self, f: Frame, solid, low: float):
        self.f, self.solid, self.low, self._edge = f, solid, low, None
        self.middle = np.array([0.0, f.chest[1] + 1.0, f.chest[2] * 0.6 + f.nape[2] * 0.4])

    def _met(self, start, way) -> np.ndarray:
        """From outside in along `way`, until there is something."""
        far = np.full(len(start), 34.0)
        for _ in range(26):
            d = self.solid.f((start + way * far[:, None]) * CM) / CM
            far -= np.clip(d, -1.0, 8.0) * 0.92
        return start + way * far[:, None]

    def cylinder(self, degrees, y) -> np.ndarray:
        a, y = np.radians(np.asarray(degrees, float)), np.asarray(y, float)
        z = np.interp(y, [one[1] for one in self.f.trunk_line], [one[2] for one in self.f.trunk_line])
        z = z + (self.middle[2] - z) * ease((y - self.low) / (self.middle[1] - self.low))      # so that no line has a corner where the fan begins
        return self._met(np.stack([np.zeros_like(a), np.broadcast_to(y, a.shape), np.broadcast_to(z, a.shape)], 1), np.stack([np.sin(a), 0 * a, -np.cos(a)], 1))

    def fan(self, degrees, up) -> np.ndarray:
        a, e = np.radians(np.asarray(degrees, float)), np.radians(np.asarray(up, float))
        way = np.stack([np.sin(a) * np.cos(e), np.broadcast_to(np.sin(e), a.shape), -np.cos(a) * np.cos(e)], 1)
        return self._met(np.broadcast_to(self.middle, way.shape), way)

    def edge(self, degrees) -> np.ndarray:
        """How far up the neck begins, degrees."""
        if self._edge is None:
            self._edge = self._found(np.arange(0, 360, 5.0))
        return np.interp(np.asarray(degrees, float) % 360, np.arange(0, 361, 5.0), np.append(self._edge, self._edge[0]))

    def _found(self, a) -> np.ndarray:
        low, high = np.zeros(len(a)), np.full(len(a), 84.0)
        at = self.f.nape + AT
        for _ in range(16):
            e = (low + high) / 2
            free = (((self.fan(a, e) - at) / NECK) ** 2).sum(1) < 1
            low, high = np.where(free, low, e), np.where(free, e, high)
        return (low + high) / 2


def _solid(f: Frame, more: float):
    """She herself, with so much more all round. Its neck begins as wide as hers, so that cloth lies against it."""
    throat = limb(f.nape + [0, -9, 0.6], f.nape * 0.45 + f.skull * 0.55, 4.6 + more, 3.1 + more)
    return melted(melted(*f.torso(more), f.yoke(more * 0.55 - 0.4), r=2.4), throat, r=2.6)


def _way(seam, t) -> np.ndarray:
    return np.polyval(np.polyfit([0.0, 0.95, 2.0], seam, 2), t)


def bodice(f: Frame, hem: float, more=0.7) -> tuple[Shape, Rounds]:
    rounds = Rounds(f, _solid(f, more), hem)
    rows = np.array([0.0, 0.22, 0.42, 0.62, 0.80, 1.0, 1.25, 1.50, 1.72, 1.88, 1.985, 2.0])
    lines, sinks = [], []
    beside = 2.1                                                  # degrees to both sides of a seam where the cloth stands up a little
    knots = [(-1, 1), (-1, 0), (1, 0), (1, 1)]                    # the four seams from behind on her left round to her right
    between = (8, 7, 8)
    for g, ((w0, i0), (w1, i1)) in enumerate(zip(knots, knots[1:])):
        for k, down in ((-beside, 0.10), (0.0, -0.20), (beside, 0.10)):
            lines.append(w0 * _way(SEAMS[i0], rows) + k)
            sinks.append(down)
        a, b = w0 * _way(SEAMS[i0], rows) + beside, w1 * _way(SEAMS[i1], rows) - beside
        for s in np.linspace(0, 1, between[g] + 2)[1:-1]:
            lines.append(a + (b - a) * s)
            sinks.append(0.0)
    for k, down in ((-beside, 0.10), (0.0, -0.20), (beside, 0.10)):
        lines.append(_way(SEAMS[1], rows) + k)
        sinks.append(down)
    a, b = _way(SEAMS[1], rows) + beside, 360.0 - _way(SEAMS[1], rows) - beside
    for s in np.linspace(0, 1, 7)[1:-1]:
        lines.append(a + (b - a) * s)
        sinks.append(0.0)
    degrees, sinks = np.array(lines).T, np.array(sinks)
    grid, y1 = [], rounds.middle[1]
    for t, a in zip(rows, degrees):
        p = rounds.cylinder(a, hem + (y1 - hem) * t) if t <= 1 else rounds.fan(a, rounds.edge(a) * (t - 1))
        grid.append(p)
    grid = np.array(grid)
    normal = np.array([_out(rounds, row) for row in grid])
    shown = np.interp(rows, [0, 1.7, 1.95], [1.0, 1.0, 0.3])
    grid = grid + normal * (sinks[None, :] * shown[:, None])[..., None]
    # Nobody wears a millimetre: at the edge it is turned in, once.
    grid = np.concatenate([grid, (grid[-1] - normal[-1] * 0.55 - unit(grid[-1] - grid[-2]) * 0.25)[None]])
    shape = Shape.grid(grid * CM, False, True).smooth(75)
    if (shape.face_normals() * _out(rounds, shape.face_centres() / CM)).sum() < 0:
        shape._turn_inside_out()
    shape.uv = shape.uv * FINE
    dark = np.where(sinks < 0, 0.42, 1.0)
    shape.point['open'] = shape.point['open'] * np.tile(dark, len(grid))
    return f.dress(shape.material('felt', 'white').wear(0, 0.3), arms=True, legs=False), rounds


def _out(rounds: Rounds, p) -> np.ndarray:
    p, step = np.asarray(p, float) * CM, 0.002
    return unit(np.stack([rounds.solid.f(p + e) - rounds.solid.f(p - e) for e in np.eye(3) * step], 1))


def stitches(on, rounds: Rounds, count=12) -> Shape:
    """Along both seams in front: small ones across, one beside the other."""
    parts, y0, y1 = [], rounds.low, rounds.middle[1]
    for w in (1, -1):
        for t in np.linspace(0.30, 1.86, count):
            a = np.array([w * _way(SEAMS[0], t)])
            p = (rounds.cylinder(a, y0 + (y1 - y0) * t) if t <= 1 else rounds.fan(a, rounds.edge(a) * (t - 1)))[0]
            p, n = on.at(p)
            along = unit(np.cross(n, [1.0, 0, 0]) * [1, 1, 1])
            across = unit(np.cross(along, n) + 0.25 * along)
            q = np.array([p - across * 0.85 + n * 0.02, p + along * 0.17 + n * 0.26, p + across * 0.85 + n * 0.02, p - along * 0.17 + n * 0.26])
            one = Shape.from_faces(q * CM, [[0, 1, 2, 3]])
            if one.face_normals()[0] @ n < 0:
                one._turn_inside_out()
            parts.append(on.sew(one.material('rope', 'wool_cream'), stiff=True))
    return join(parts).wear(0, 0)


# --- her neck -------------------------------------------------------------------------------------------------------------

def bosom(f: Frame) -> Shape:
    """The skin that a neckline shows, up to where the head's own begins: collarbones, and the hollow between them."""
    y, top = f.nape[1], f.nape
    bones = [bead([top + [w * 1.5, -5.6, -7.0], top + [w * 5.0, -5.0, -6.2], top + [w * 8.4, -4.6, -4.2]], [0.45, 0.6, 0.3]) for w in (1, -1)]
    solid = melted(_solid(f, -0.2), *bones, r=0.9)
    rounds, dress = Rounds(f, solid, y), Rounds(f, _solid(f, 0.7), y)
    a = np.linspace(0, 360, 27)[:-1]
    start = dress.edge(a)
    grid = np.array([rounds.fan(a, start + (74.0 - start) * t) for t in (-0.12, 0.05, 0.20, 0.38, 0.60, 0.85)])
    shape = Shape.grid(grid * CM, False, True).smooth(180)
    if (shape.face_normals() * _out(rounds, shape.face_centres() / CM)).sum() < 0:
        shape._turn_inside_out()
    shape.material('clay', 'skin').wear(0, 0)
    shape.point['auto_dirt'][:] = 0.05
    return f.dress(shape, arms=False, legs=False)


def lace(rounds: Rounds, on, scallops=22) -> Shape:
    """Along the edge, half on the cloth and half on her, in small shells."""
    each = 4
    a = np.arange(scallops * each) / (scallops * each) * 360.0
    up, shell = rounds.edge(a), np.tile([0.0, 0.8, 1.0, 0.8], scallops)
    reach = np.linalg.norm(rounds.fan(a, up) - rounds.middle, axis=1)
    rows = []
    for far, wave, off in ((-1.1, 0.0, 0.16), (0.10, 0.0, 0.30), (0.45, 1.05, -0.15)):
        # Degrees of the fan are centimetres at the distance of the edge.
        q = rounds.fan(a, up + np.degrees((far + wave * shell) / reach))
        rows.append(q + _out(rounds, q) * off)
    shape = Shape.grid(np.array(rows) * CM, False, True).smooth(60)
    shape.uv = shape.uv * 2.0
    n = np.array([on.at(one / CM)[1] for one in shape.face_centres()])
    if (shape.face_normals() * n).sum() < 0:
        shape._turn_inside_out()
    shape.point['open'] = shape.point['open'] * np.tile(np.where(shell == 0, 0.5, 1.0), 3)
    return on.sew(shape.material('weave', 'white').wear(0, 0.2))


def flower(r: float, turn=0.0, colour='white') -> Shape:
    """Five round petals out of one piece of felt, and a stitch in the middle that pulls it down. It opens upwards (+Y)."""
    k = turn + (np.arange(5)[:, None] * 72 + np.array([-36, -21, 0, 21])).reshape(-1) * np.pi / 180
    far, high = (np.tile(one, 5) * r for one in ((0.46, 0.93, 1.02, 0.93), (0.10, 0.34, 0.42, 0.34)))
    v = np.concatenate([np.stack([np.cos(k) * far, high, np.sin(k) * far], 1), [[0, 0.05 * r, 0]]])
    leaf = Shape.from_faces(v * CM, [[(i + 1) % 20, i, 20] for i in range(20)]).smooth(20).material('felt', colour)
    if leaf.face_normals()[:, 1].mean() < 0:
        leaf._turn_inside_out()
    leaf.point['open'][:] = np.append(np.tile((0.45, 1.0, 1.0, 1.0), 5), 0.40)
    eye = lathe([(r * 0.22, 0.08 * r), (r * 0.16, 0.26 * r), (0, 0.32 * r)], 0, 5, steps=1, wobble=0).scale(CM).smooth(180).material('porcelain', 'cream')
    if eye.face_normals()[:, 1].mean() < 0:
        eye._turn_inside_out()
    return join(leaf, eye).wear(0, 0)


def garland(rounds: Rounds, on, count=11, wide=70.0) -> Shape:
    """Across her chest from sleeve to sleeve, a big one and a small one, and two leaves in stitches between them."""
    parts = []
    place = lambda a, below: on.at(rounds.fan(np.array([a]), rounds.edge(np.array([a])) - np.degrees(below / 15.0))[0])
    for i in range(count):
        a = (i / (count - 1) * 2 - 1) * wide
        big = i % 2 == 1
        p, n = place(a, 2.9 if big else 3.3)
        parts.append(on.sew(flower(1.75 if big else 1.25, i * 1.3, 'white' if big else 'wool_cream').aim(n).move(*((p + n * 0.10) * CM)), stiff=True))
        if i == count - 1:
            break
        b = a + wide / (count - 1)
        for down, turn in ((2.2, 0.5), (4.1, -0.5)):            # leaves
            p, n = place(b, down)
            along = unit(np.cross(n, [0, 1.0, 0]))
            along = unit(along + np.cross(n, along) * turn)
            across = np.cross(n, along)
            q = np.array([p - along * 0.75, p + across * 0.27 + n * 0.20, p + along * 0.75, p - across * 0.27 + n * 0.20]) + n * 0.04
            one = Shape.from_faces(q * CM, [[0, 1, 2, 3]])
            if one.face_normals()[0] @ n < 0:
                one._turn_inside_out()
            parts.append(on.sew(one.material('felt', 'wool_cream'), stiff=True))
    return join(parts).wear(0, 0)


# --- sleeves ----------------------------------------------------------------------------------------------------------------

# From the shoulder down the arm, cm; how wide; how deep the gathers; how much of it hangs.
PUFF = ((-4.2, 5.2, 0.45, 0.0), (-2.0, 7.4, 0.85, 0.1), (2.2, 8.8, 0.50, 0.3), (7.2, 9.0, 0.18, 0.6), (12.0, 8.0, 0.36, 0.8), (15.6, 6.1, 0.70, 0.4), (17.4, 4.6, 0.45, 0.0))
FULL = ((18.6, 4.6, 0.45, 0.0), (20.6, 6.2, 0.55, 0.3), (25.0, 6.9, 0.34, 0.6), (30.5, 7.2, 0.16, 1.0), (36.0, 7.0, 0.34, 1.2), (40.0, 5.8, 0.66, 0.8), (42.4, 3.9, 0.45, 0.0))
GATHERS = 11


def sleeve(f: Frame, s: str, rng) -> Shape:
    """Two puffs with a ribbon between them."""
    a, e, h = f.shoulder[s], f.elbow[s], f.wrist[s]
    upper, long = unit(e - a), np.linalg.norm(e - a)
    fore = unit(h - e)
    def middle(x):
        """The arm is bent, but cloth goes round a corner."""
        bent = np.array([a + upper * v if v < long else e + fore * (v - long) for v in (x - 3.0, x - 1.0, x + 1.0, x + 3.0)])
        way = unit(bent[-1] - bent[0])
        return bent.mean(0) if x > long - 4 else a + upper * x, way if x > long - 4 else upper
    parts, n = [], GATHERS * 2
    k = np.arange(n) / n * 2 * np.pi
    fold, luck = np.where(np.arange(n) % 2, 1.0, -1.0), rng.uniform(0.6, 1.25, (2, n))
    phase = rng.uniform(0, 6, 4)
    for g, rows in enumerate((PUFF, FULL)):
        grid, dark = [], []
        for x, r, deep, hangs in rows:
            p, way = middle(x)
            side = unit(np.cross(way, (0.1, 1, 0.2)))
            top = np.cross(side, way)
            ring = np.cos(k)[:, None] * top + np.sin(k)[:, None] * side
            # Where it is full, only every second fold is left of the gathers, and none is like the next.
            soft = 0.045 * r * (np.sin(5 * k + phase[g]) + 0.6 * np.sin(8 * k + phase[g + 2])) * np.clip(1 - deep / 0.45, 0, 1)
            grid.append(p + ring * (r + fold * deep * luck[g] + soft)[:, None] - np.array([0, 0.75 * hangs, 0]))
            dark.append(np.where(fold < 0, 1 - 0.85 * min(deep, 0.55), 1.0))
        shape = Shape.grid(np.array(grid)[:, ::-1] * CM, False, True).smooth(100)
        shape.uv = shape.uv * FINE
        shape.point['open'] = shape.point['open'] * np.array(dark)[:, ::-1].reshape(-1)
        parts.append(shape.material('felt', 'white').wear(0, 0.3))
    p, way = middle(18.0)
    side = unit(np.cross(way, (0.1, 1, 0.2)))
    top = np.cross(side, way)
    k = np.arange(14) / 14 * 2 * np.pi
    ring = np.cos(k)[:, None] * top + np.sin(k)[:, None] * side
    band = Shape.grid(np.array([p + way * x + ring * r for x, r in ((-1.0, 4.4), (-0.75, 5.05), (0.75, 5.05), (1.0, 4.4))])[:, ::-1] * CM, False, True).smooth(60).material('weave', 'wool_cream', 0.4)
    shape = join(*parts, band.wear(0, 0.2))
    return hold(shape, **f._arm(shape.v / CM, s))
