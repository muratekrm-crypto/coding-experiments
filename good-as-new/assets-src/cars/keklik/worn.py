"""What the Keklik has been through. Nothing here is damage by dice: every mark stands where its reason
left it, and the reasons are those every car of that street has.

Stones off the road, in front and behind the wheels; a garage wall the driver's door knows; rust in the
wing where the wet dirt lies, scraped out, filled and painted over with a brush, and it is coming back;
a dent somebody hammered out from inside; hands, keys and petrol.
"""
import numpy as np

from cars.keklik.form import BELT, BONNET, BOOT
from cars.keklik.skin import Skin, woven
from lib import *
from lib.finish import corner_normals
from lib.ops import triangles
from lib.shape import unit

PRIMER, TIN, SCAB = ('paint', 'grey_warm', -0.4), ('sheet', 'iron'), ('rust', 'rust')


class Rest(Skin):
    """A skin the way its `sheet` was built, flat from point to point, and mirroring the way it does. Marks
    lie on that and not on the curve it stands for, or they would float and have a room of their own in them."""

    def __init__(self, skin: Skin, sheet: Shape):
        super().__init__(skin.solid, skin.chart, skin.depth, skin.marks, skin.far, skin.facing)
        corners = triangles(sheet)[0]
        self.a, b, c = sheet.v[sheet.corners[corners]].transpose(1, 0, 2)
        self.normals = corner_normals(sheet)[corners]
        self.u, self.w = b - self.a, c - self.a

    def lift(self, q):
        p, n = super().lift(q)
        way = np.cross(-n[:, None], self.w)                 # where a ray down through the skin meets each triangle
        det = (self.u * way).sum(2)
        with np.errstate(divide='ignore', invalid='ignore'):
            off = p[:, None] - self.a
            s = (off * way).sum(2) / det
            r = np.cross(off, self.u)
            t = (r * -n[:, None]).sum(2) / det
            down = (self.w * r).sum(2) / det
        hit = (det > 1e-12) & (s > -1e-3) & (t > -1e-3) & (s + t < 1.001) & (np.abs(down) < 0.012)
        down, row = np.where(hit, down, np.inf), np.arange(len(p))
        best = down.argmin(1)
        there, s, t = np.isfinite(down[row, best])[:, None], s[row, best, None], t[row, best, None]
        a, b, c = self.normals[best].transpose(1, 0, 2)
        return p - n * np.where(there, down[row, best, None], 0), np.where(there, unit(a * (1 - s - t) + b * s + c * t), n)


# --- small ones ---------------------------------------------------------------------------------------------

def _scale(rng, r: float, count: int, out: float) -> Shape:
    """A flake's outline: longer than wide, never round."""
    a = (np.arange(count) + rng.uniform(-0.3, 0.3, count)) / count * 2 * np.pi
    far = r * rng.uniform(0.68, 1.12, count)
    face = Shape.from_faces(np.column_stack([np.cos(a) * far * 1.3, np.full(count, out), np.sin(a) * far * 0.9]), [np.arange(count)])
    if face.face_normals()[0, 1] < 0:
        face._turn_inside_out()
    return face.project()


def chips(skin: Skin, places, old=False) -> Shape:
    """Where paint has come off: primer all round, tin in the middle, rust if it is `old`. `places` are
    (a, b, radius) or (a, b, radius, turn)."""
    out = []
    for a, b, r, *turn in places:
        rng = chance('chip', a, b, r)
        ring_ = _scale(rng, r, 8, 0.0005).material(*PRIMER)
        core = _scale(rng, r * 0.62, 6, 0.0009).move(r * 0.10, 0, r * 0.08).material(*(SCAB if old else TIN))
        out.append(skin.drape(join(ring_, core), a, b, *turn))
    return join(out).wear(bare=0, dirt=0.4)


def scratches(skin: Skin, places) -> Shape:
    """Slivers down to the primer: (a, b, length, turn)."""
    out = []
    for a, b, long, turn in places:
        rng = chance('scratch', a, b)
        x, w = np.array([-0.5, -0.1 + rng.uniform(-0.1, 0.1), 0.5]) * long, 0.0011
        q = np.array([(x[0], 0), (x[1], -w), (x[2], 0.002), (x[1], w)])
        sliver = Shape.from_faces(np.column_stack([q[:, 0], np.full(4, 0.0005), q[:, 1]]), [(0, 3, 2, 1)])
        if sliver.face_normals()[0, 1] < 0:
            sliver._turn_inside_out()
        out.append(skin.drape(sliver.project(), a, b, turn))
    return join(out).material(*PRIMER).wear(bare=0, dirt=0)


# --- patches ------------------------------------------------------------------------------------------------

def patch(skin: Skin, a: float, b: float, wide: float, tall: float, rings, count: int, height, edge=lambda t: 1.0) -> Shape:
    """A piece of the skin once more, with points of its own: `height(x, y)` is what stands proud of it,
    `edge(angle)` how far out it reaches. Its normals are true, so it does not show where it starts."""
    t = np.arange(count) / count * 2 * np.pi
    flat = np.stack([np.stack([np.cos(t) * k * wide * edge(t), np.sin(t) * k * tall * edge(t)], 1) for k in rings], 1)
    x, y = flat.reshape(-1, 2).T
    e = 1e-3
    high, slope_x, slope_y = height(x, y), (height(x + e, y) - height(x - e, y)) / (2 * e), (height(x, y + e) - height(x, y - e)) / (2 * e)
    p, n = skin.lift(np.stack([a + x, b + y], 1))
    right = unit(skin.lift(np.stack([a + x + e, b + y], 1))[0] - p)
    right = unit(right - n * (right * n).sum(1)[:, None])
    up = np.cross(n, right)
    up *= np.sign(((skin.lift(np.stack([a + x, b + y + e], 1))[0] - p) * up).sum(1))[:, None]
    normal = unit(n - right * slope_x[:, None] - up * slope_y[:, None])
    return woven((p + n * high[:, None]).reshape(count, len(rings), 3), normal.reshape(count, len(rings), 3), True, False).project(seed=3)


def _faded(shape: Shape, what: str, middle, r: float, most: float) -> Shape:
    """A mask that is strongest in the middle and gone at the rim."""
    return shape.paint(what, lambda p, _: most * np.clip(1 - np.linalg.norm(p - middle, axis=1) / r, 0, 1) ** 0.8)


def mended(skin: Skin, z: float, y: float) -> Shape:
    """Rust that was scraped out, filled and brushed over with what was left in the tin. The filler
    stands a little proud, the paint is dull and has run once, and below it blisters again."""
    lobes = lambda t: 1 + 0.10 * np.sin(2 * t + 0.6) + 0.07 * np.sin(5 * t + 2.0)
    swell = lambda x, y_: 0.0006 + 0.0022 * np.clip(1 - (x / 0.085) ** 2 - (y_ / 0.066) ** 2, 0, 1) + 0.0004 * np.sin(x * 90) * np.sin(y_ * 70 + 1)
    spot = patch(skin, z, y, 0.085, 0.066, (0, 0.5, 0.82, 1.0), 14, swell, lobes).material('paint', 'paint_a', -0.5)
    run = [skin.drape(drop(0.0042, long), z + x, y - 0.064 - long * 0.4) for x, long in ((0.030, 0.034), (-0.018, 0.017))]
    scab = chips(skin, [(z - 0.052, y - 0.054, 0.0105, 20), (z - 0.028, y - 0.066, 0.0065, -30), (z + 0.066, y - 0.036, 0.0060, 70)], old=True)
    return join(spot, join(run).material('paint', 'paint_a', -0.3), scab).wear(bare=0, dirt=0.8)


def drop(wide: float, long: float) -> Shape:
    """A drop that ran down and dried."""
    q = np.array([(-0.35, -0.5), (0.35, -0.5), (0.55, 0.2), (0.9, 0.38), (0.55, 0.5), (-0.55, 0.5), (-0.9, 0.38), (-0.55, 0.2)]) * [wide, long]
    base = np.column_stack([q[:, 0], np.full(8, 0.0003), q[:, 1]])
    top = np.column_stack([q[:, 0] * 0.45, np.array([0.0010, 0.0010, 0.0022, 0.0034, 0.0030, 0.0030, 0.0034, 0.0022]), q[:, 1] * 0.92])
    s = join(Shape.grid(np.stack([base, top], 1), True, False), Shape.from_faces(top, [np.arange(8)]))
    if s.face_vectors().sum(0)[1] < 0:
        s._turn_inside_out()
    return s.smooth(80).project()


# Where the hammer came down, in metres from the middle of the dent, and how hard.
BLOWS = ((-0.062, 0.018, 1.0), (-0.030, -0.028, 0.8), (-0.012, 0.030, 1.1), (0.022, -0.006, 0.9), (0.046, 0.034, 0.7), (0.060, -0.030, 0.9), (-0.070, -0.040, 0.5), (0.010, 0.066, 0.6))


def hammered(skin: Skin, z: float, y: float) -> Shape:
    """Back into shape, nearly: from the side the light still counts the blows."""
    def bumps(x, y_):
        rim = np.clip(1 - (x / 0.125) ** 2 - (y_ / 0.100) ** 2, 0, 1)
        return 0.0004 + rim ** 0.7 * 0.0019 * sum(k * np.exp(-((x - a) ** 2 + (y_ - b) ** 2) / 0.021 ** 2) for a, b, k in BLOWS)
    return patch(skin, z, y, 0.125, 0.100, (0, 0.2, 0.4, 0.6, 0.8, 1.0), 16, bumps, lambda t: 1 + 0.07 * np.sin(3 * t) + 0.05 * np.sin(7 * t + 1)).material('enamel', 'paint_a').wear(bare=0)


def fingers(skin: Skin, z: float, y: float, wide=0.085, tall=0.038) -> Shape:
    """Where hands have been for twenty years: thin and shiny, with the primer looking through."""
    spot = patch(skin, z, y, wide, tall, (0, 0.45, 0.75, 1.0), 16, lambda x, _: 0.0008 + 0 * x).material('enamel', 'paint_a', 0.10)
    for most, shine in ((0.74, 0.22), (0.44, 0.34)):           # shinier in three steps, so that none is seen
        spot.material('enamel', 'paint_a', shine, where=lambda c, _, r=most: ((c[:, 2] - z) / wide) ** 2 + ((c[:, 1] - y) / tall) ** 2 < r * r)
    return _faded(spot.wear(bare=0, dirt=0), 'bare', skin.lift([[z, y]])[0][0], wide * 0.95, 0.40)


def spilt(skin: Skin, z: float, y: float) -> Shape:
    """Petrol that ran down from the cap: every time a little."""
    stain = patch(skin, z, y - 0.070, 0.020, 0.075, (0, 0.6, 1.0), 8, lambda x, _: 0.0007 + 0 * x, lambda t: 1 + 0.12 * np.sin(3 * t)).material('enamel', 'paint_a', -0.15)
    return _faded(stain.wear(bare=0, dirt=0), 'dirt', skin.lift([[z, y - 0.060]])[0][0], 0.082, 0.55)


# --- where they are --------------------------------------------------------------------------------------------------

def wing(sheet: Shape, side: int) -> Shape:
    """The marks on wings and sill of one side, drawn on the right."""
    skin = Rest(BELT, sheet)
    if side > 0:
        road = [(-0.800, 0.330, 0.0075, 30), (-0.775, 0.378, 0.0050), (-0.735, 0.312, 0.0060, -20)]
        nose = [(-1.660, 0.560, 0.0060, 15), (-1.700, 0.470, 0.0045), (-1.625, 0.640, 0.0040, 60)]
        return join(chips(skin, road, old=True), chips(skin, nose), mended(skin, -0.655, 0.392), spilt(skin, 1.585, 0.638))
    road = [(-0.812, 0.352, 0.0065, 10), (-0.765, 0.318, 0.0080, 40), (-0.700, 0.300, 0.0050), (-0.742, 0.402, 0.0042)]
    nose = [(-1.690, 0.600, 0.0065, -15), (-1.640, 0.505, 0.0042, 20)]
    tail = [(1.700, 0.418, 0.0070, 25), (1.735, 0.436, 0.0045)]          # the post that made the dent
    return join(chips(skin, road, old=True), chips(skin, [*nose, *tail]), hammered(skin, 1.700, 0.560))


def face(sheet: Shape, down) -> Shape:
    """Stones that flew up from the car in front. `down` turns a height into a place on the chart."""
    skin = Rest(BONNET, sheet)
    return chips(skin, [(-0.180, down(0.480), 0.0065, 20), (-0.120, down(0.452), 0.0045), (0.075, down(0.505), 0.0050, -30), (0.330, down(0.470), 0.0060, 50), (-0.455, down(0.492), 0.0050)])


def bonnet(sheet: Shape) -> Shape:
    """The front edge has caught most of them, and the middle of it is where the hand goes in."""
    skin = Rest(BONNET, sheet)
    hits = [(-0.305, -1.752, 0.0070, 20), (-0.262, -1.708, 0.0045), (-0.345, -1.690, 0.0038, 60), (0.118, -1.760, 0.0050), (0.415, -1.738, 0.0062, -40), (-0.120, -1.640, 0.0036)]
    return join(chips(skin, hits[:1], old=True), chips(skin, hits[1:]))


def buckled(p) -> np.ndarray:
    """A bonnet that has met somebody: a fold across it, higher on one side, and a corner that stands up."""
    fold = p[:, 2] + 1.27 - 0.13 * p[:, 0]
    up = 0.040 * np.exp(-(np.sqrt(fold ** 2 + 0.010 ** 2) - 0.010) / 0.13) * (1 - 0.7 * (p[:, 0] / 0.69 - 0.2) ** 2).clip(0, 1)
    corner = np.clip((-p[:, 0] - 0.20) / 0.49, 0, 1) * np.clip((-1.42 - p[:, 2]) / 0.42, 0, 1)
    return p + np.outer(up + 0.055 * corner ** 1.5, [0, 1, 0]) + np.outer(0.030 * np.clip((-1.27 - p[:, 2]) / 0.6, 0, 1), [0, 0, 1])


def door(sheet: Shape, z: float, y: float) -> Shape:
    """Hands at the handle."""
    return fingers(Rest(BELT, sheet), z - 0.010, y - 0.028)


def driver(sheet: Shape, z: float, y: float, back: float) -> Shape:
    """The driver's door also knows the keys, and the wall of a narrow garage."""
    skin = Rest(BELT, sheet)
    wall = chips(skin, [(back - 0.0125, 0.560, 0.0055, 80), (back - 0.0130, 0.608, 0.0075, 95), (back - 0.0120, 0.668, 0.0042, 85)])
    return join(wall, scratches(skin, [(z - 0.104, y - 0.020, 0.020, 62), (z - 0.112, y - 0.017, 0.013, 48), (z - 0.090, y - 0.024, 0.016, 80), (z - 0.120, y + 0.012, 0.012, 15)]))


def boot(sheet: Shape, down) -> Shape:
    """Keys again, and the thumb that shuts it."""
    skin = Rest(BOOT, sheet)
    return join(scratches(skin, [(0.024, down(0.752), 0.018, -35), (0.030, down(0.758), 0.012, -10), (-0.022, down(0.749), 0.014, 50)]),
                chips(skin, [(-0.300, down(0.548), 0.0055, 10), (0.180, down(0.546), 0.0042)]))


def dusty(shape: Shape) -> Shape:
    """Road dirt: along the bottom, and thrown up behind both wheels."""
    def low(p, _):
        behind = sum(np.exp(-((p[:, 2] - z) / 0.16) ** 2 - ((p[:, 1] - 0.34) / 0.13) ** 2) for z in (-0.76, 1.66))
        return np.clip(0.62 * np.clip((0.40 - p[:, 1]) / 0.15, 0, 1) + 0.45 * behind, 0, 0.7)
    return shape.paint('dirt', low)
