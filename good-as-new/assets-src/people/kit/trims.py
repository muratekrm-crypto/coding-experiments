"""What makes a tube of cloth a shirt, a jacket or a pair of overalls: collars, borders, buttons, pockets,
belts, ties. Everything is sewn onto a finished piece of clothing and goes where that goes.
Centimetres of the body.
"""
import numpy as np

from hands.sculpt import CM, egg, limb, line, melted, pick, tint, yarn
from lib import Shape, join, lathe, slab
from lib.ops import tree
from lib.shape import unit
from lib.solids import tidy
from people.kit.clay import Clay, bead, clay, stroke
from people.kit.cloth import both
from people.kit.frame import SIDES, Frame, hold
from people.kit.stock import kept


class Cloth:
    """Finds places on a finished piece of clothing, and sews things onto it."""

    def __init__(self, shape: Shape):
        self.shape, self.tree, self.normals = shape, tree(shape), shape.point_normals()
        self.numbers = shape.v

    def at(self, p, off=0.0):
        """The nearest place on it and which way is out."""
        hit, _, face, _ = self.tree.find_nearest(np.asarray(p, float) * CM)
        ids, w = self._corners(np.array(hit), face)
        n = unit(w @ self.normals[ids])
        return np.array(hit) / CM + n * off, n

    def front(self, x, y, off=0.0) -> np.ndarray:
        """The first place on it that somebody in front of him sees."""
        hit, _, _, _ = self.tree.ray_cast((x * CM, y * CM, -0.8), (0, 0, 1))
        if hit is None:
            return self.at((x, y, -10), off)[0]
        return self.at(np.array(hit) / CM, off)[0]

    def back(self, x, y, off=0.0) -> np.ndarray:
        hit, _, _, _ = self.tree.ray_cast((x * CM, y * CM, 0.8), (0, 0, -1))
        if hit is None:
            return self.at((x, y, 12), off)[0]
        return self.at(np.array(hit) / CM, off)[0]

    def around(self, degrees, y, off=0.0) -> np.ndarray:
        """All round a body: 0 in front, going to his right. The sleeves beside it don't count."""
        a = np.radians(degrees)
        way, start, best = np.array([np.sin(a), 0, -np.cos(a)]), np.array([0, y, 1.0]) * CM, None
        origin = start + way * 0.02
        for _ in range(8):
            hit, _, _, _ = self.tree.ray_cast(tuple(origin), tuple(way))
            if hit is None:
                break
            far = (np.array(hit) - start) @ way
            if best is not None and far > best + 0.05:
                break
            best, origin = far, np.array(hit) + way * 1e-4
        if best is None:
            return self.at(start / CM + way * 16, off)[0]
        return self.at((start + way * best) / CM, off)[0]

    def _corners(self, p, face):
        first = self.shape.starts[face]
        ids = self.shape.corners[first:first + self.shape.counts[face]]
        w = 1 / (np.linalg.norm(self.shape.v[ids] - p, axis=1) + 1e-6)
        return ids, w / w.sum()

    def sew(self, part: Shape, stiff=False) -> Shape:
        """`part` moves as the cloth below it does. Stiff things keep their form."""
        rows = []
        points = [(part.low + part.high) / 2] if stiff else part.v
        for p in points:
            hit, _, face, _ = self.tree.find_nearest(p)
            ids, w = self._corners(np.array(hit), face)
            rows.append(w @ self.shape.weights[ids])
        weights = np.array(rows) if not stiff else np.repeat(rows, len(part.v), 0)
        return hold(part, **{b: weights[:, i] for i, b in enumerate(self.shape.bones)})


# --- borders -------------------------------------------------------------------------------------------------------

def border(cloth: Cloth, points, half=1.3, thick=0.6, ribs=0.0, craft='knit', colour='cloth_b', step=1.5, sink=0.4, taper=None, soft=2) -> Shape:
    """A strip along a line on the cloth: the ribbed edge of a cardigan, a placket, a strap, a lapel. `half` may be
    one number per point of the line; `ribs` makes every second row stand out."""
    path = line(points)
    n = max(4, int(path.length / (step * CM)) | 1)
    t = np.linspace(0, 1, n)
    places = [cloth.at(p / CM) for p in path.at(t)]
    middle, out = np.array([p for p, _ in places]), np.array([q for _, q in places])
    for _ in range(soft):
        middle[1:-1] = middle[1:-1] / 2 + (middle[:-2] + middle[2:]) / 4
        out[1:-1] = out[1:-1] / 2 + (out[:-2] + out[2:]) / 4
    for i, p in enumerate(middle):                                  # made smooth it cuts corners, and would drown there
        on, away = cloth.at(p)
        if (p - on) @ away < 0:
            middle[i] = on
    way = unit(np.gradient(middle, axis=0))
    out = unit(out - way * (out * way).sum(1, keepdims=True))
    side = np.cross(way, out)
    wide = np.interp(t, np.linspace(0, 1, np.size(half)), np.atleast_1d(half)) if np.size(half) > 1 else np.full(n, float(np.max(half)))
    rows = []
    for i in range(n):
        h, k = wide[i], thick + (ribs if i % 2 else -ribs * 0.4)
        rows.append([middle[i] + side[i] * x + out[i] * y for x, y in ((-h - 0.05, -sink), (-h + 0.22, k), (h - 0.22, k), (h + 0.05, -sink))])
    shape = Shape.grid(np.array(rows)[:, ::-1] * CM).smooth(70)
    ends = Shape.from_faces(np.concatenate([rows[0], rows[-1]]) * CM, [[3, 2, 1, 0], [4, 5, 6, 7]])
    return cloth.sew(join(shape, ends.smooth(30)).material(craft, colour).wear(0, 0.7))


def cuff(f: Frame, s: str, at=(0.84, 1.0), r=None, ribs=15, craft='knit', colour='cloth_b', deep=1.0) -> Shape:
    """Ribbed, or smooth with `ribs` 0, at the end of a sleeve. `at` runs from 0 at the elbow to 1 at the wrist, and
    from -1 at the shoulder."""
    place = lambda t: f.elbow[s] + (f.wrist[s] - f.elbow[s]) * t if t > 0 else f.elbow[s] + (f.shoulder[s] - f.elbow[s]) * -t
    a, b = place(at[0]), place(at[1])
    way = unit(b - a)
    side = unit(np.cross(way, (0.1, 1, 0.2)))
    top = np.cross(side, way)
    n = ribs * 2 or 14
    k = np.arange(n) / n * 2 * np.pi
    rib = np.where(np.arange(n) % 2, 0.13, -0.09) if ribs else np.zeros(n)
    r = f.body.sleeve[2 if at[1] > 0 else 1] + 1.2 if r is None else r
    rows = []
    for x, more, sink in ((0.0, 0.35, 0.2), (0.12, 0.75 * deep, 0.8), (0.88, 0.45 * deep, 1.0), (1.0, 0.2, 0.6), (0.9, -0.5, 0.0)):
        ring = (r + more + rib * sink + 0.12 * np.sin(k * 2 + x * 3))[:, None] * (np.cos(k)[:, None] * top * 0.95 + np.sin(k)[:, None] * side)
        rows.append(a + (b - a) * (x + 0.04 * np.sin(k + 1)[:, None]) + ring)
    shape = Shape.grid(np.array(rows)[:, ::-1] * CM, False, True).smooth(75).material(craft, colour).wear(0, 0.8)
    return hold(shape, **{f'roll_{s}': 1.0}) if at[1] > 0.3 else hold(shape, **f._arm(shape.v / CM, s))


# --- round the neck ---------------------------------------------------------------------------------------------------

def collar(f: Frame, r=5.7, point=2.6, stand=2.6, gap=26, craft='weave', colour='white', low=0.0, open_=0.0) -> Shape:
    """A shirt collar. `point` is how long its corners are, `gap` how far it is open in front (degrees),
    `open_` lets it fall apart, as without a tie."""
    way = unit(f.skull - f.nape + [0, 2.0, 0])
    r = r * f.body.head / 1.34
    middle = f.nape + way * (0.3 - low) + [0, 0, -0.9]
    side = unit(np.cross(way, (0, 0, 1)))
    back = np.cross(side, way)
    k = np.radians(np.linspace(-180 + gap / 2, 180 - gap / 2, 21))                     # 0 at the nape
    front = np.exp(-((np.abs(k) - k.max()) / 0.45) ** 2)
    rows = []
    # Up on the inside, over, down again as the leaf, and below that the shirt itself, down to where the pullover begins.
    for out, h, drop in ((0.1, -stand, 0), (-0.05, stand * 0.45, 0), (0.30, stand * 0.75, 0), (0.95, stand * 0.45, 0), (1.95, -0.9, 1.0), (1.85, -1.1, 1.0), (0.8, stand * 0.2, 0),
                         (0.7, -stand * 0.8, 0), (2.2, -stand - 3.4, 0)):
        long = drop * front * point
        ring = np.cos(k)[:, None] * back * 1.04 + np.sin(k)[:, None] * side * 0.98
        rows.append(middle + ring * (r + out + long * 0.35 + open_ * front * (0.4 + out * 0.5))[:, None] + way * (h - long + 0.8 * (np.cos(k) - 0.3))[:, None])
    shape = Shape.grid(np.array(rows) * CM).smooth(60)
    mid = shape.v.mean(0)
    if ((shape.face_centres()[:40] - mid) * shape.face_normals()[:40]).sum() > 0:
        shape._turn_inside_out()
    return hold(shape.material(craft, colour).wear(0.1, 0.5), chest=0.8, neck=0.2)


def _throat(f: Frame, cloth: Cloth, y=0.0) -> np.ndarray:
    """Where a knot sits."""
    way = unit(f.skull - f.nape + [0, 2.0, 0])
    r = 5.7 * f.body.head / 1.34
    return f.nape + way * (y - 1.2) + [0, -0.6, -0.9 - r - 0.3]


@kept
def bow_tie(f: Frame, cloth: Cloth, colour='red', wide=4.6, tilt=5.0) -> Shape:
    b = clay(0.004, ('weave', colour))
    for w in (1, -1):
        b.add(egg((w * wide * 0.55, 0, 0), (wide * 0.5, 1.7, 0.9)), r=0.004)
        b.add(egg((w * wide * 0.88, 0, 0.1), (0.9, 2.1, 0.8)), r=0.006)
        for y in (0.45, -0.5):
            stroke(b, [(w * 0.7, y * 0.3, -1.1), (w * 2.0, y, -1.2), (w * wide * 0.8, y * 1.9, -1.0)], 0.3, 0.7, (0.05, 0.4), bank=0.4)
    b.add(egg((0, 0, -0.3), (0.85, 1.05, 0.95)), r=0.002)
    shape = b.shape(230, detail=0.0024, uneven=0.0004).turn(z=tilt)
    return hold(shape.move(*((_throat(f, cloth) + [0, 0.2, -0.4]) * CM)).wear(0, 0.4), chest=0.75, neck=0.25)


def tie(f: Frame, cloth: Cloth, colour='red', wide=3.2, end=None, loose=0.0) -> Shape:
    """Down to the belt, a little to one side."""
    top = _throat(f, cloth, -loose)
    end = f.waist[1] + 1.0 if end is None else end
    ys = np.linspace(top[1] - 1.5, end, 9)
    pts = [cloth.front(0.5 * np.sin(i * 0.5), y, 0.1) for i, y in enumerate(ys)]
    blade = border(cloth, pts, half=[0.9, 1.1, 1.4, 1.7, 2.0, 2.3, 2.5, 2.5, 0.15], thick=0.5, craft='weave', colour=colour, step=3.0, sink=0.1)
    knot = clay(0.004, ('weave', colour)).add(egg(top + [0, -0.4, -0.3], (1.35, 1.5, 1.0)), bead([top + [0.9, 0.7, -0.2], top + [0, -1.6, -0.3], top + [-0.9, 0.7, -0.2]], 0.7)).shape(90, detail=0.0026)
    return join(blade, hold(knot, chest=0.8, neck=0.2))


def lapels(f: Frame, cloth: Cloth, points, half=(0.6, 2.4, 3.4, 3.0, 0.4), craft='felt', colour='cloth_b', thick=0.55) -> Shape:
    """`points` run down his right side from the neck to the button: [(x, y)…], cm from the middle and height."""
    parts = []
    for w in (1, -1):
        pts = [cloth.front(w * x, y) for x, y in points]
        parts.append(border(cloth, pts if w > 0 else pts, half=list(half), thick=thick, craft=craft, colour=colour, step=2.2, sink=0.5))
    return join(parts)


@kept
def scarf(f: Frame, cloth: Cloth, colour='red', r=2.4, ends=True, craft='knit') -> Shape:
    """Once round the neck, one end in front and one behind."""
    way = unit(f.skull - f.nape + [0, 2.0, 0])
    mid = f.nape + way * 0.8 + [0, 0, -0.8]
    side = unit(np.cross(way, (0, 0, 1)))
    back = np.cross(side, way)
    big = 6.6 * f.body.head / 1.34
    s = clay(0.008, (craft, colour))
    for lift, more, turn in ((-1.0, 1.1, 0.3), (1.2, 0.2, 2.2)):
        s.add(bead([mid + (np.cos(k) * back + np.sin(k) * side) * (big + more) + way * (lift + 0.9 * np.sin(k + turn)) for k in np.linspace(0, 2 * np.pi, 11)[:-1]], r * 0.85, True), r=0.004)
    if ends:
        a = mid - back * (big + 1.6) + side * 2.4
        s.add(bead([a, cloth.front(4.0, a[1] - 7, 1.2), cloth.front(4.8, a[1] - 15, 1.0), cloth.front(4.6, a[1] - 24, 1.0)], [r * 0.8, r * 0.95, r * 1.05, r * 0.95]), r=0.006)
    for k in np.linspace(0, 2 * np.pi, 12):
        p = mid + (np.cos(k) * back + np.sin(k) * side) * (big + 3.2)
        stroke(s, [p + way * 2.6, p + way * 0.4 + side * 0.6, p - way * 2.4], 0.5, 1.3, (0.2, 0.2), bank=0.4)
    shape = s.shape(520, detail=0.0036, uneven=0.0012, seed=5).wear(0, 0.7)
    return hold(shape, chest=0.8, neck=0.2) if not ends else _blend(cloth, shape, mid[1] - 5)


def _blend(cloth: Cloth, shape: Shape, y: float) -> Shape:
    """Above `y` it belongs to the neck, below it lies on the cloth."""
    k = np.clip((shape.v[:, 1] / CM - y) / 4, 0, 1)
    sewn = cloth.sew(shape)
    shares = {b: sewn.weights[:, i] * (1 - k) for i, b in enumerate(sewn.bones)}
    shares['chest'] = shares.get('chest', 0) + 0.8 * k
    shares['neck'] = shares.get('neck', 0) + 0.2 * k
    return hold(shape, **shares)


def v_line(cloth: Cloth, f: Frame, deep: float) -> list:
    """Along the edge of a neck cut to a V (`cloth.top`, neck='v'), from one shoulder down and up to the other."""
    r, y = 4.4 * f.body.head + 1.0, f.nape[1]
    half = [(r * 1.02, y - 2.5), (r * 0.92, y - 5.0), (r * 0.52, y - 5 - deep * 0.55), (0.9, y - 5.4 - deep)]
    over = lambda w: cloth.at(f.nape + [w * (r + 0.6), 0.5, 1.5])[0]
    return [over(1)] + [cloth.front(x + 0.5, h - 0.4) for x, h in half] + [cloth.front(-x - 0.5, h - 0.4) for x, h in half[::-1]] + [over(-1)]


def _bowl(f: Frame, y0: float, y1: float, half: float, more: float, neck: float) -> Clay:
    """What is seen in the opening of a neck: cloth or skin that lies close to the chest and runs up into the neck."""
    flesh = melted(*f.torso(more), limb(f.nape + [0, -9, 1.0], f.nape * 0.45 + f.skull * 0.55, neck + 1.6, neck), r=2.4)
    box = slab(half * 2 * CM, (y1 - y0) * CM, 0.30, 0.02).move(0, y0 * CM, -0.15 + (f.nape[2] - 1.5) * CM)
    return clay(0.01, ('weave', 'white')).add(both(flesh, box))


@kept
def shirt_front(f: Frame, neck: float, colour='white', deep=16.0, tris=190) -> Shape:
    """The shirt below a pullover or a jacket, as far as one sees it. `neck` is how thick that is, cm."""
    y = f.nape[1]
    s = _bowl(f, y - 6 - deep, y, 6.4 * f.body.head / 1.34, 0.45, neck)
    shape = s.shape(tris, detail=0.005, uneven=0.0006, seed=3).material('weave', colour)
    line_ = Cloth(f.dress(shape, arms=False, legs=False))
    dots = [button(line_, 0.2, y - 7.5 - 5.2 * i, r=0.55, colour='cream', off=0.12, sides=6) for i in range(int(deep / 5.2))]
    return join([line_.shape] + dots)


@kept
def chest(f: Frame, neck: float, colour='skin', deep=13.0, tris=170, more=0.5) -> Shape:
    """Skin in an open collar."""
    y = f.nape[1]
    s = _bowl(f, y - 6 - deep, y + 4.0, 7.0 * f.body.head / 1.34, more, neck)
    return f.dress(s.shape(tris, detail=0.005, uneven=0.0005, seed=3).material('clay', colour), arms=False, legs=False)


def camp_collar(f: Frame, cloth: Cloth, deep=8.0, craft='weave', colour='cloth_b') -> Shape:
    """A shirt without a tie: the collar lies flat and its points spread over the chest."""
    r, y = 4.4 * f.body.head + 1.0, f.nape[1]
    parts = []
    for w in (1, -1):
        pts = [f.nape + [0, 1.4, r * 0.95], f.nape + [w * r * 0.8, 1.0, r * 0.55], cloth.at(f.nape + [w * (r + 1.0), 0.5, -1.5])[0], cloth.front(w * (r * 0.98), y - 4.5), cloth.front(w * (r * 0.72 + 0.8), y - 5 - deep * 0.45),
               cloth.front(w * 1.6, y - 5.2 - deep)]
        parts.append(border(cloth, pts, half=[1.9, 1.9, 2.1, 2.9, 2.2, 0.35], thick=0.75, craft=craft, colour=colour, step=2.4, sink=0.35))
    return join(parts)


def neck_band(f: Frame, cloth: Cloth, colour='cloth_b', craft='knit', half=1.0) -> Shape:
    """The ribbed edge round the neck of a pullover or a vest: it covers where the cloth was cut."""
    way = unit(f.skull - f.nape)
    side = np.array([1.0, 0, 0])
    back, r, pts = np.cross(side, way), 4.4 * f.body.head + 1.1 + half * 0.5, []
    for k in np.linspace(0, 2 * np.pi, 21)[:-1]:
        above = f.nape + [0, -4.5, 0.2] + way * 14 + (np.cos(k) * back + np.sin(k) * side) * r
        hit = cloth.tree.ray_cast(tuple(above * CM), tuple(-way))[0]
        pts.append(cloth.at(np.array(hit) / CM if hit is not None else above - way * 14)[0])
    return border(cloth, pts + pts[:1], half=half, thick=0.65, ribs=0.1, craft=craft, colour=colour, step=1.3, sink=0.5, soft=3)


def hem_band(f: Frame, cloth: Cloth, y: float, half=1.9, ribs=0.0, colour='cloth_b', craft='knit', thick=0.45) -> Shape:
    """All round the body at height `y`."""
    pts = [cloth.around(d, y) for d in np.linspace(0, 360, 21)[:-1]]
    return border(cloth, pts + pts[:1], half=half, thick=thick, ribs=ribs, craft=craft, colour=colour, step=2.2 if ribs else 3.6, sink=0.4, soft=1)


def stripes(f: Frame, shirt: Shape, colour: str, low: float, gap=5.0, half=1.1, craft='knit', ground='cloth_b') -> Shape:
    """Knitted into a pullover: the same cloth in another colour, ring after ring, sleeves too."""
    out, y = shirt, low
    hand = lambda q: 0.22 * np.sin(q[:, 0] * 0.31) + 0.18 * np.sin(q[:, 2] * 0.42 + 1.0)      # nobody knits that straight
    while y < f.nape[1] - 6:
        out = tint(out, lambda q: q[:, 1] + hand(q) - y, craft, colour)
        out = tint(out, lambda q: q[:, 1] + hand(q) - y - half * 2, craft, ground)
        y += gap
    out.filled = shirt.filled
    return out


def bangle(f: Frame, s: str, at=0.86, colour='brass', r=0.36) -> Shape:
    a, h = f.elbow[s], f.wrist[s]
    way = unit(h - a)
    side = unit(np.cross(way, (0.1, 1, 0.2)))
    top = np.cross(side, way)
    p, big = a + (h - a) * at, f.body.sleeve[2] + 0.55
    ring = [p + (np.cos(k) * top * 0.86 + np.sin(k) * side) * big + way * 0.4 * np.sin(k) for k in np.linspace(0, 2 * np.pi, 15)]
    return hold(yarn(ring, r, (1, 1), 4, 22).material('brass', colour, 0.4).wear(0.4, 0.3), **{f'roll_{s}': 1.0})


# --- small things -----------------------------------------------------------------------------------------------------

def button(cloth: Cloth, x, y, r=0.95, colour='bakelite_brown', thread='wool_cream', off=0.35, back=False, sides=8) -> Shape:
    q = r * CM
    one = lathe([(q * 0.9, 0), (q, 0.0014), (q, 0.0030), (q * 0.78, 0.0038), (q * 0.55, 0.0026), (0, 0.0024)], 0, sides, steps=1, wobble=0).material('bakelite', colour, 0.3)
    cross = [yarn([(-0.34, 0.22, a), (0, 0.42, 0), (0.34, 0.22, -a)], 0.13, (0.9, 0.9), 3, 3).material('rope', thread) for a in (0.3, -0.3)] if r > 0.8 else []
    p, n = cloth.at(cloth.back(x, y) if back else cloth.front(x, y))
    return cloth.sew(join(one, *cross).turn(y=25 * y).aim(n).move(*((p + n * off) * CM)).wear(0.3, 0.6), stiff=True)


def buttons(cloth: Cloth, places, **how) -> Shape:
    return join([button(cloth, x, y, **how) for x, y in places])


def patch_on(cloth: Cloth, x, y, half=(4.0, 4.6), thick=0.35, craft='weave', colour='cloth_a', back=False, turn=0.0, stitch='wool_cream', flap=False, stitches=0, round_=0.25) -> Shape:
    """A pocket or a patch: a piece of cloth that lies on the cloth. `x`, `y` is its middle."""
    find = cloth.back if back else cloth.front
    k = np.radians(turn)
    def place(a, b, off):
        return find(x + a * half[0] * np.cos(k) - b * half[1] * np.sin(k), y + a * half[0] * np.sin(k) + b * half[1] * np.cos(k), off)
    steps = np.linspace(-1, 1, 5)
    grid = np.array([[place(a * (1 - round_ * 0.35 * max(0, -b) ** 4), b * (1 - 0.10 * a * a * (b < 0)), thick) for a in steps] for b in steps])
    rim = np.array([[place(a * 1.05, b * 1.05, -0.25) for a in steps] for b in steps])
    v = np.concatenate([grid.reshape(-1, 3), rim.reshape(-1, 3)]) * CM
    n, faces = len(steps), []
    for i in range(n - 1):
        for j in range(n - 1):
            faces.append([i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j])
    loop = [j for j in range(n)] + [i * n + n - 1 for i in range(1, n)] + [(n - 1) * n + j for j in range(n - 2, -1, -1)] + [i * n for i in range(n - 2, 0, -1)]
    for a, b in zip(loop, loop[1:] + loop[:1]):
        faces.append([b, a, a + n * n, b + n * n])
    shape = Shape.from_faces(v, faces)
    outward = np.array(cloth.at(place(0, 0, 0))[1])
    if shape.face_normals()[: (n - 1) ** 2].mean(0) @ outward < 0:
        shape._turn_inside_out()
    shape = tidy(shape)
    shape = pick(shape, np.ones(len(shape.counts), bool)).smooth(60).material(craft, colour).wear(0, 0.7)
    parts = [shape]
    if flap:
        parts.append(border(cloth, [place(a, 0.86, thick) for a in (-1, -0.5, 0, 0.5, 1)], half=1.5, thick=0.75, craft=craft, colour=colour, step=2.0))
    if stitches:
        for t in np.arange(stitches) / stitches * 2 * np.pi:
            a, b = np.cos(t), np.sin(t)
            big = max(abs(a), abs(b))
            a, b = a / big, b / big
            parts.append(yarn([place(a * 0.84, b * 0.84, thick + 0.05), place(a * 0.95, b * 0.95, thick + 0.25), place(a * 1.08, b * 1.08, 0.1)], 0.13, (0.9, 0.9), 3, 3).material('rope', stitch))
    return cloth.sew(join(parts))


def pens(cloth: Cloth, x, y, colours=('blue', 'red', 'black', 'green'), gap=1.1) -> Shape:
    parts = []
    for i, colour in enumerate(colours):
        q = cloth.front(x + (i - (len(colours) - 1) / 2) * gap, y, 0.35)
        pen = lathe([(0, 0), (0.0036, 0), (0.0040, 0.004), (0.0040, 0.034), (0.0030, 0.038), (0, 0.0385)], 0, 6).smooth(60).material('bakelite', colour, 0.4)
        parts.append(pen.aim((0.06 * (i - 1.5), 1, -0.05)).move(*(q * CM)))
    return cloth.sew(join(parts).wear(0.2, 0.3), stiff=True)


def belt(f: Frame, cloth: Cloth, y, colour='walnut', half=1.5, thick=0.5, buckle='brass', sag=0.6) -> Shape:
    """Round the trousers at height `y`, lower in front if there is a belly."""
    pts = [cloth.around(d, y - sag * np.cos(np.radians(d))) for d in np.linspace(0, 360, 19)[:-1]]
    pts.append(pts[0])
    strap = border(cloth, pts, half=half, thick=thick, craft='vinyl', colour=colour, step=3.6, sink=0.3, soft=1)
    if buckle is None:
        return strap
    p, n = cloth.at(pts[0], thick + 0.15)
    ring = [p + np.array([x, b, 0]) - n * 0.0 for x, b in ((1.9, 1.7), (1.9, -1.7), (-1.9, -1.7), (-1.9, 1.7))]
    frame = clay(0.003, ('brass', buckle)).add(bead(ring, 0.38, True)).add(bead([p + [1.8, 0, 0], p + [-2.1, 0, -0.1]], 0.25)).shape(110, detail=0.0024, uneven=0.0002)
    return join(strap, cloth.sew(frame.wear(0.6, 0.4), stiff=True))


def braces(f: Frame, cloth: Cloth, colour='red', half=1.15, low=None, behind=None, thick=0.45) -> Shape:
    """From the trousers, or a bib, over the shoulders, crossed behind. `low` and `behind` are heights."""
    low = f.waist[1] - 3 if low is None else low
    behind = low if behind is None else behind
    parts = []
    x = f.body.shoulders * 0.52
    for w in (1, -1):
        front = [cloth.front(w * x * k, y) for k, y in ((0.85, low), (0.92, f.waist[1] + 8), (1.0, f.chest[1] - 2), (1.0, f.nape[1] - 9)) if y >= low]
        over = [cloth.at(f.nape + [w * x * 1.16, -1.4, 1.0])[0]]
        back = [cloth.back(w * x * k, y) for k, y in ((0.85, f.nape[1] - 10), (0.35, f.chest[1] - 3), (-0.1, f.waist[1] + 7), (-0.6, behind)) if y >= behind]
        parts.append(border(cloth, front + over + back, half=half, thick=thick, craft='weave', colour=colour, step=3.4, sink=0.3))
    return join(parts)


def seam(cloth: Cloth, points, colour, deep=0.5, half=0.35, craft='weave') -> Shape:
    """A line that stands out: a zip, a chain round a neck, piping."""
    return border(cloth, points, half=half, thick=deep, craft=craft, colour=colour, step=2.2, sink=0.2)


def chain(f: Frame, cloth: Cloth, colour='brass', deep=11.0, r=0.32) -> Shape:
    """Gold, in an open shirt."""
    top = f.nape + [0, -1.5, 0]
    x = 5.4 * f.body.head / 1.34
    pts = [top + [x, 0.6, -1.5], cloth.front(x * 0.75, top[1] - deep * 0.55, 0.3), cloth.front(0.2, top[1] - deep, 0.35), cloth.front(-x * 0.75, top[1] - deep * 0.55, 0.3), top + [-x, 0.6, -1.5]]
    links = yarn(pts, r, (1, 1), 4, 20).material('brass', colour, 0.4)
    charm = lathe([(0, 0), (0.0065, 0.0006), (0.0065, 0.0016), (0, 0.0022)], 0, 8, steps=1).material('brass', colour, 0.5).aim((0, 0.15, -1)).move(*((np.array(pts[2]) + [0, -0.7, -0.1]) * CM))
    return hold(join(links, charm), chest=1.0)


def watch(f: Frame, s: str, strap='walnut', face='cream', at=0.90, thick=0.12) -> Shape:
    """On the back of a wrist. `thick` is how far it lies above the sleeve or the skin."""
    a, h = f.elbow[s], f.wrist[s]
    way = unit(h - a)
    p = a + (h - a) * at
    r = f.body.sleeve[2] + thick
    w = SIDES[s]
    out = np.array([w, 0.2, -0.45])
    out = unit(out - way * (out @ way))
    side = np.cross(way, out)
    rows = [[p + way * x + (np.cos(k) * out * 0.86 + np.sin(k) * side) * (r + y) for k in np.linspace(0, 2 * np.pi, 13)[:-1]] for x, y in ((-0.85, -0.2), (-0.7, 0.3), (0.7, 0.3), (0.85, -0.2))]
    band = Shape.grid(np.array(rows) * CM, False, True).smooth(60)
    if ((band.face_centres() - p * CM) * band.face_normals()).sum() < 0:
        band._turn_inside_out()
    band.material('vinyl', strap)
    dial = lathe([(0.0125, 0), (0.0135, 0.0022), (0.0125, 0.0042), (0.0105, 0.0044)], 0, 10, steps=1).smooth(50).material('steel', 'steel')
    pane = lathe([(0.0105, 0.0038), (0, 0.0044)], 0, 10, steps=1).material('porcelain', face, 0.4)
    case = join(dial, pane).aim(out).move(*((p + out * (r * 0.86 + 0.1)) * CM))
    return hold(join(band, case).wear(0.3, 0.5), **{f'roll_{s}': 1.0})


# --- on the face ------------------------------------------------------------------------------------------------------

def glasses(head, skin, frame='bakelite_brown', lens='porcelain', wide=2.35, tall=1.9, r=0.26, down=0.0, up=False, square=0.0, dark=False) -> Shape:
    """The frame, and what is in it if it is dark (clear glass is a call more, and nobody sees it). `up` pushes them
    into the hair, `down` lets them slide along the nose, cm. In the head's own centimetres."""
    (x0, y0, _), (x1, y1, _) = head.eyes.values()
    y, z = (y0 + y1) / 2 - 0.2 - down, -9.6 - down * 0.35
    gap = max((x0 - x1) / 2 + 0.12 - wide, 0.75)
    rings, panes = [], []
    k = np.linspace(0, 2 * np.pi, 13)[:-1]
    for w in (1, -1):
        c = np.array([w * (gap + wide), y, z])
        q = 1 / (np.abs(np.cos(k)) ** (2 + square * 3) + np.abs(np.sin(k)) ** (2 + square * 3)) ** (1 / (2 + square * 3))
        ring = np.stack([c[0] + np.cos(k) * wide * q, y + np.sin(k) * tall * q, np.full(12, z)], 1)
        ring[:, 2] = z + 0.05 * np.maximum(np.abs(ring[:, 0]) - 1.2, 0) ** 1.9
        rings.append(yarn(np.concatenate([ring, ring[:1]]), r, (1, 1), 4, 14).material('bakelite', frame, 0.4))
        if dark:
            panes.append(Shape.from_faces(np.concatenate([ring - [0, 0, 0.06], [c + [0, 0, 0.05]]]) * CM, [[i, (i + 1) % 12, 12] for i in range(12)]))
        hinge = ring[0 if w > 0 else 6]
        ear = skin.on((w * 9.5, 1.0, 0.4), 0.25)                                 # clear of the cheekbone all the way
        halfway = [skin.on(hinge * (1 - t) + ear * t + [w * 3.0, 0, 0], 0.35) for t in (0.35, 0.7)]
        halfway = [np.array([w * max(abs(q[0]), abs(hinge[0] * (1 - t) + ear[0] * t) + 0.3), hinge[1] * (1 - t) + ear[1] * t + 0.4, q[2]]) for q, t in zip(halfway, (0.35, 0.7))]
        rings.append(yarn([hinge + [0, 0.4, 0], hinge + [w * 0.7, 0.5, 0.4], *halfway, ear, ear + [0, -2.0, 1.6]], r * 0.9, (1, 0.8), 4, 10).material('bakelite', frame, 0.4))
    rings.append(yarn([(gap + 0.15, y + 0.5, z + 0.05), (0, y + 0.95, z - 0.25), (-gap - 0.15, y + 0.5, z + 0.05)], r, (1, 1), 4, 5).material('bakelite', frame, 0.4))
    for pane in panes:
        if pane.face_normals()[:, 2].mean() > 0:
            pane._turn_inside_out()
        rings.append(pane.smooth(60).material('porcelain', lens, 0.3))
    whole = join(rings)
    if up:
        ear = np.array([0, 1.0, 1.0]) * CM
        whole.move(*-ear).turn(x=54).move(*ear).move(0, 0.032, -0.026)
    return hold(whole.wear(0.2, 0.4), head=1.0)


def pencil(at=(-8.0, 4.6, 1.6), colour='mustard') -> Shape:
    """Behind an ear. In the head's own centimetres."""
    body = lathe([(0, 0), (0.0034, 0), (0.0036, 0.001), (0.0036, 0.115), (0.0008, 0.131), (0, 0.1315)], 0, 6, steps=1).material('bakelite', colour, 0.2)
    rubber = lathe([(0, -0.010), (0.0034, -0.0095), (0.0036, 0.004), (0, 0.004)], 0, 6, steps=1).material('rubber', 'pink')
    tip = lathe([(0.0016, 0.1275), (0, 0.1325)], 0, 6, steps=1).material('bakelite', 'black')
    way = (0.16, 0.22, -1.0)
    return hold(join(body, rubber, tip).move(0, -0.055, 0).aim(way).move(*(np.array(at) * CM)).wear(0.3, 0.4), head=1.0)
