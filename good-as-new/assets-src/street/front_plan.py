"""Places and cheap ways of building for the street outside No. 14.

The numbers come from src/content/places/street.ts and shop.ts, which are the contract; what is only
decided here (poles, heights) stands below. Everything is made in the coordinates of the shop.
"""
import re
from pathlib import Path

import numpy as np

from lib import *
from lib.lean import brick, face, ink, showing
from lib.shape import vec

from shop.building_skin import skin

PLACES = Path(__file__).resolve().parents[2] / 'src' / 'content' / 'places'


def _plots() -> dict[str, tuple[str, float, float, tuple | None]]:
    """Side, from, to, and the door, of every plot in street.ts."""
    text = re.sub(r'/\*.*?\*/|//[^\n]*', '', (PLACES / 'street.ts').read_text(encoding='utf-8'), flags=re.S)
    table = re.search(r'export const PLOTS = \{(.*?)\n\} as const', text, re.S)[1]
    out = {}
    for name, rest in re.findall(r'^  (\w+): \{(.*?)\n?\s*\},$', table, re.S | re.M):
        side = re.search(r"side: '(\w+)'", rest)[1]
        x0, x1 = (float(re.search(rf'{k}: (-?[\d.]+)', rest)[1]) for k in ('from', 'to'))
        door = re.search(r'door: \[(-?[\d.]+), (-?[\d.]+)\]', rest)
        out[name] = (side, x0, x1, (float(door[1]), float(door[2])) if door else None)
    return out


PLOTS = _plots()
OURS, THEIRS = 5.27, 19.8               # the outer face of our wall, and of the row across the road
DRAIN, KERB = 8.8, 15.8                 # where the apron ends and where the pavement over there begins
ARCH, END = -36.0, 32.0
DOOR, DARK_DOOR = (-1.9, 1.5, 3.0), (-5.7, -3.0, 2.8)
TREE = (7.6, 0.0, 7.9)
POLES = ((-10.6, 15.62), (9.3, 15.6), (-27.4, 15.6), (24.7, 15.64))     # at the kerb over there, out of everybody's way


class Front:
    """A row of walls that look at the street, along +Z or -Z. Drawings are made as somebody in the street
    sees them, lying on their back: x to the right, -z up, y out of the wall."""

    def __init__(self, z: float, way: str):
        self.z, self.way, self.s = z, way, 1 if way == 'z' else -1

    def lay(self, shape: Shape, x=0.0, y=0.0, out=0.0, turn=0.0) -> Shape:
        """Hangs a drawing with its origin at a place of the street."""
        if turn:
            shape.turn(y=turn)
        return shape.aim(self.way, 'y').move(x, y, self.z + self.s * out)

    def wall(self, x0, x1, y0, y1, gates=(), holes=(), spots=(), look=('plaster', 'plaster_old'), step=0.9, deep=0.16, top=None, sides=None, seed=1, out=0.0) -> Shape:
        """A wall with gates (x0, x1, height) that reach the ground, holes (x0, x1, y0, y1) and spots drawn as
        (x, y). `top` lists (x, y) for an upper edge that isn't level."""
        a = lambda x: self.s * x
        rim = [(min(a(x0), a(x1)), y0)]
        for g in sorted(gates, key=lambda g: a(g[0])):
            l, r = sorted((a(g[0]), a(g[1])))
            rim += [(l, y0), (l, g[2]), (r, g[2]), (r, y0)]
        rim.append((max(a(x0), a(x1)), y0))
        upper = sorted(((a(x), y) for x, y in top), reverse=True) if top else [(rim[-1][0], y1), (rim[0][0], y1)]
        cut = [np.array([(l, h[2]), (r, h[2]), (r, h[3]), (l, h[3])]) for h in holes for l, r in [sorted((a(h[0]), a(h[1])))]]
        for s in spots:
            s.outline = np.asarray(s.outline, float) * (self.s, 1)
            s.spine = None if s.spine is None else s.spine * (self.s, 1)
        bare = [s for s in spots if s.look and s.look[:2] == ('concrete', 'brick')]
        bricks = [self.lay(masonry(s.outline, s.lift + 0.002, seed + i), out=out) for i, s in enumerate(bare)]
        for s in bare:
            s.look = ('concrete', 'concrete', -0.3)
        parts = [*bricks, self.lay(skin(np.array([*rim, *upper]), cut, list(spots), look, step, deep=deep, seed=seed, sides=sides), out=out)]
        if self is not HERE or x1 < -6.4 or x0 > 3.3:
            parts += [self.reveal(*g, deep, out, sides or look) for g in gates]
        return join(parts)

    def reveal(self, x0, x1, high, deep, out, look) -> Shape:
        """The three sides of an opening that reaches the ground."""
        z0, z1 = self.z + self.s * out, self.z + self.s * (out - deep)
        parts = [showing(quad((x, 0, z0), (x, 0, z1), (x, high, z1), (x, high, z0)), vec(s, 0, 0)) for x, s in ((x0, 1), (x1, -1))]
        parts.append(showing(quad((x0, high, z0), (x1, high, z0), (x1, high, z1), (x0, high, z1)), vec(0, -1, 0)))
        return join(parts).material(*look)

    def block(self, x0, x1, y0, y1, out0, out1, r=0.012, cuts=(0, 0, 0), open_=(), wobble=None) -> Shape:
        """A box between two places on the wall, from `out0` to `out1` in front of it."""
        z0, z1 = sorted((self.z + self.s * out0, self.z + self.s * out1))
        if self is THERE or not (-6.4 < x0 < 3.3):
            return self._far_block(x0, x1, y0, y1, out0, out1, r)
        return brick(x1 - x0, y1 - y0, z1 - z0, r, cuts, wobble, open_=open_).move((x0 + x1) / 2, y0, (z0 + z1) / 2)

    def _far_block(self, x0, x1, y0, y1, out0, out1, r) -> Shape:
        """The same for whatever is never nearer than the next house: only its face has soft edges."""
        a, b = self.z + self.s * out0, self.z + self.s * out1
        ring = lambda e, z: [(x0 + e, y0 + e, z), (x1 - e, y0 + e, z), (x1 - e, y1 - e, z), (x0 + e, y1 - e, z)]
        g = np.array([ring(0, a), ring(0, b - self.s * r), ring(r, b)], float)
        s = Shape.grid(g, False, True)
        if (s.face_vectors() * (s.face_centres() - [(x0 + x1) / 2, (y0 + y1) / 2, (a + b) / 2])).sum() < 0:
            s._turn_inside_out()
        return join(s, showing(quad(*ring(r, b)), (0, 0, self.s))).project(seed=1)

    @property
    def back(self) -> str:
        """The side of a box nobody sees because it lies against the wall."""
        return '-z' if self.s > 0 else 'z'


HERE, THERE = Front(OURS, 'z'), Front(THEIRS, '-z')


def masonry(outline, y: float, seed: int) -> Shape:
    """The bricks where plaster fell off: flat, because one never comes near enough, each in its own mood."""
    rng = chance('masonry', seed)
    q = np.asarray(outline, float)
    high, long, gap = 0.098, 0.245, 0.017
    towards = np.roll(q, -1, axis=0)

    def spans(v):
        a, b = q[:, 1], towards[:, 1]
        hit = (a > v) != (b > v)
        x = np.sort(q[hit, 0] + (v - a[hit]) / (b[hit] - a[hit]) * (towards[hit, 0] - q[hit, 0]))
        return x.reshape(-1, 2)

    moods = {'brick': [], 'rust': [], 'brown': []}
    for row, v in enumerate(np.arange(q[:, 1].min() + 0.01, q[:, 1].max() - high, high)):
        low, up = spans(v), spans(v + high - gap)
        for a, b in low:
            for c, d in up:
                l, r = max(a, c) + 0.012, min(b, d) - 0.012
                x = np.floor(l / long) * long - (row % 2) * long / 2
                while x < r:
                    x0, x1 = max(x, l), min(x + long - gap, r)
                    x += long
                    if x1 - x0 < 0.04 or rng.random() < 0.05:
                        continue
                    k = rng.normal(0, 0.003, 4)
                    moods[('brick', 'brick', 'brown', 'rust')[int(rng.integers(4))]].append(quad((x0, y, -v + k[0]), (x1, y, -v + k[1]), (x1, y, -v - high + gap + k[2]), (x0, y, -v - high + gap + k[3])))
    return showing(join(*[join(*s).material('concrete', c, -0.3) for c, s in moods.items() if s]), (0, 1, 0))


def side_of(name: str) -> Front:
    return HERE if PLOTS[name][0] == 'ours' else THERE


def quad(*corners) -> Shape:
    """A plain sheet through its corners; list them so that it faces you when they run anticlockwise."""
    return Shape.from_faces(np.array(corners, float), [np.arange(len(corners))]).project(seed=1)


def sheet_of(p00, p01, p10, p11, rows: int, columns: int, towards, bulge=0.0, seed=1) -> Shape:
    """A sheet between four corners with points in it, a little uneven, looking `towards` a direction."""
    u, v = np.meshgrid(np.linspace(0, 1, columns + 1), np.linspace(0, 1, rows + 1))
    a, b, c, d = (vec(p) for p in (p00, p01, p10, p11))
    g = ((1 - v)[..., None] * ((1 - u)[..., None] * a + u[..., None] * b) + v[..., None] * ((1 - u)[..., None] * c + u[..., None] * d))
    if bulge:
        rng = chance('sheet', rows, columns, seed=seed)
        g[1:-1, 1:-1] += vec(*np.abs(vec(towards))) * rng.normal(0, bulge, g[1:-1, 1:-1].shape[:2])[..., None]
    return showing(Shape.grid(g), vec(towards)).project(seed=seed)


def corrugated(x0, x1, line, wave=0.15, high=0.018, towards=(0, 1, 0), seed=1, both=False, rough=0.012) -> Shape:
    """Wavy tin whose waves run along `line`, a list of (y, z). `both` gives it an underside."""
    n = max(2, int(round((x1 - x0) / wave * 2)))
    x = np.linspace(x0, x1, n + 1)
    rng = chance('tin', n, len(line), seed=seed)
    end = rng.normal(0, rough, n + 1).repeat(1)
    q = np.array(line, float)
    d = q[-1] - q[0]
    d /= np.linalg.norm(d)
    out = np.array([-d[1], d[0]])
    out = out if out @ np.array(towards[1:]) >= 0 else -out
    g = np.stack([np.column_stack([x, y + out[0] * high * (-1) ** np.arange(n + 1) + (d[0] * end if i == len(q) - 1 else 0),
                                   z + out[1] * high * (-1) ** np.arange(n + 1) + (d[1] * end if i == len(q) - 1 else 0)]) for i, (y, z) in enumerate(q)])
    top = showing(Shape.grid(g), vec(towards)).smooth(75).project(grain='z', seed=seed)
    if not both:
        return top
    under = showing(Shape.grid(g - np.append(0, out) * 0.004), -vec(towards)).smooth(75).project(grain='z', seed=seed)
    return join(top, under)


def shutter(front: Front, x0, x1, y0, y1, out, slats: int, look, deep=0.02, seed=1, segments=1) -> Shape:
    """A roller shutter seen from the street: every slat leans a little over the next."""
    rng = chance('slats', slats, seed=seed)
    y = np.linspace(y0, y1, slats + 1)
    even = np.linspace(x0, x1, segments + 1)
    rows = []
    for i in range(slats):
        # Uneven steps, so that rust which goes by them doesn't look like a chessboard.
        x = even + rng.uniform(-0.42, 0.42, segments + 1) * (x1 - x0) / segments * (np.abs(np.linspace(-1, 1, segments + 1)) < 0.999)
        tilt = rng.normal(0, 0.003, segments + 1)
        rows += [np.column_stack([x, y[i] + 0.004 + tilt, np.full(len(x), deep)]), np.column_stack([x, y[i + 1] - 0.012 + tilt, np.full(len(x), deep * 0.35)]), np.column_stack([x, y[i + 1] - 0.002 + tilt, np.zeros(len(x))])]
    g = np.stack(rows)
    g[..., 2] = front.z + front.s * (out + g[..., 2])
    return showing(Shape.grid(g), (0, 0, front.s)).smooth(35).project(grain='x', seed=seed).material(*look)


def letters(words: str, high: float, wide: float | None, font='slab', fine=0.4, spacing=1.0) -> Shape:
    """Painted letters lying on their back, as wide as there is room."""
    w = ink(words, high, font, fine=fine, spacing=spacing)
    if wide:
        w.scale(wide / w.size[0], 1, 1)
    return w


def raised(words: str, high: float, wide: float | None, deep: float, look, side, font='slab', fine=0.35) -> Shape:
    """Letters that stand out of a wall, their flanks in another colour: `text` with half of its corners."""
    from lib.lettering import outlines
    from lib.solids import _lift, fill
    parts = []
    for contours in outlines(words, high, font, fine=fine):
        flat, tris = fill(contours)
        parts.append(Shape.from_faces(_lift(flat, deep), tris).material(*look))
        parts += [Shape.grid(np.stack([_lift(c, 0.0), _lift(c, deep)], 1), True, False).smooth(30).material(*side) for c in contours]
    s = join(parts).project(seed=1).wear(bare=0)
    if wide:
        s.scale(wide / s.size[0], 1, 1)
    return s


def rope_line(a, b, sag: float, r: float, colour='hose', sides=3, pieces=9, material='rubber') -> Shape:
    """A cable between two places."""
    t = np.linspace(0, 1, pieces + 1)[:, None]
    p = vec(a) * (1 - t) + vec(b) * t - np.array([0, 1, 0]) * sag * (1 - (2 * t - 1) ** 2)
    a_ = np.arange(sides) / sides * 2 * np.pi + 0.5
    d = vec(b) - vec(a)
    side = np.cross(d, [0, 1, 0])
    side = side / max(np.linalg.norm(side), 1e-9) if np.linalg.norm(side) > 1e-6 else vec(1, 0, 0)
    over = np.cross(side, d / np.linalg.norm(d))
    g = p[:, None] + r * (np.cos(a_)[None, :, None] * side + np.sin(a_)[None, :, None] * over)
    s = Shape.grid(g, False, True)
    if np.einsum('ij,ij->i', s.v[s.corners[s.starts]] - p[0], s.face_vectors())[:sides].sum() < 0:
        s._turn_inside_out()
    return s.smooth(120).material(material, colour).wear(bare=0)


def low_ball(r: float, sides=7, rings=4) -> Shape:
    a = np.linspace(-np.pi / 2, np.pi / 2, rings + 1)
    return lathe(np.stack([np.cos(a) * r, np.sin(a) * r], 1), sides=sides, wobble=0)
