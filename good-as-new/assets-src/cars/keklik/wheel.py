"""A wheel of the Keklik: a narrow, tall tyre that carries weight, a pressed steel rim with eight
holes, and a hub cap with a dab of the car's own colour.

It is modelled with its axle along X and its outside towards +X, standing on the ground.
"""
import numpy as np

from cars.keklik.skin import spun
from lib import *

RADIUS, WIDTH, RIM = 0.31, 0.172, 0.196
AXLE = 0.300        # height of the axle: the tyre gives by a centimetre
SIDES = 40          # what fills a picture must not show its corners


def tyre_() -> Shape:
    r, w = RADIUS, WIDTH / 2
    outside = [(r - 0.007, w * 0.86), (r - 0.026, w * 1.0), (RIM + 0.066, w * 1.035), (RIM + 0.038, w * 1.025), (RIM + 0.032, w * 0.975), (RIM - 0.004, w * 0.72)]
    profile = [(RIM - 0.004, -w * 0.72), (RIM + 0.064, -w * 1.03), (r - 0.007, -w * 0.86), *outside]
    body = lathe(profile, 0, SIDES, wobble=0).smooth(48)
    # Blocks on both shoulders, every third a little shorter, as on cheap cross-plies.
    count, blocks = 22, []
    for side in (-1, 1):
        for i in range(count):
            long = 0.62 if i % 3 else 0.52
            a = (np.array([-long, long, long, -long]) * 0.5 + i + 0.25 * side) / count * 2 * np.pi
            lean = np.array([0, 0, 0.1, 0.1]) / count * 2 * np.pi * side
            y = np.array([0.42, 0.42, 0.93, 0.93]) * w * side
            low, top = np.array([r - 0.006, r - 0.006, r - 0.020, r - 0.020]), np.array([r, r, r - 0.0085, r - 0.0085])
            ring_ = lambda radius: np.stack([np.cos(a + lean) * radius, y, -np.sin(a + lean) * radius], 1)
            quad = Shape.from_faces(np.concatenate([ring_(low), ring_(top)]), [(4, 5, 6, 7), (1, 2, 6, 5), (3, 0, 4, 7), (2, 3, 7, 6) if side > 0 else (0, 1, 5, 4)])
            if quad.face_vectors()[0] @ quad.face_centres()[0] < 0:
                quad._turn_inside_out()
            blocks.append(quad)
    return join(body, *blocks).project(seed=2).material('rubber', 'rubber')


def rim() -> Shape:
    """Rolled band and pressed disc: eight holes, a raised ring that carries the cap, a hub with four studs."""
    w = WIDTH / 2
    band = spun([(RIM - 0.010, w * 0.40), (RIM - 0.003, w * 0.66), (RIM + 0.0085, w * 0.86, 0.005), (RIM - 0.006, w * 0.80), (RIM - 0.029, w * 0.08)], SIDES)
    holes = [star_at(8, k) for k in range(8)]

    def dish_(q):
        r = np.hypot(q[:, 0], q[:, 2])
        up = 0.020 + 0.032 * np.clip((0.150 - r) / 0.05, 0, 1) - 0.012 * np.clip((r - 0.150) / 0.03, 0, 1)
        return q + np.outer(up, [0, 1, 0])
    face = plate(disc(RIM - 0.020, SIDES), 0.012, [disc(0.092, 14), *holes], edge=0.0, back=False, wobble=0)
    face.warp(dish_).smooth(40)
    hub = spun([(0.095, 0.064), (0.087, 0.057, 0.006), (0.078, 0.046, 0.008), (0.038, 0.046), (0.032, 0.063, 0.004), (0.0, 0.066)], 14)
    studs = [spun([(0.0056, 0.046), (0.0056, 0.0605), (0.0040, 0.0625), (0.0, 0.0625)], 6).move(x, 0, z).material('steel', 'steel') for x, z in NUTS]
    return join(join(band, face, hub).material('paint', 'zinc', 0.3), *studs).project(seed=4)


NUTS = [(np.cos(a) * 0.0575, np.sin(a) * 0.0575) for a in np.radians((45, 135, 225, 315))]
NUT_SEAT = 0.0462


def star_at(count: int, k: int) -> np.ndarray:
    a = (k + 0.5) / count * 2 * np.pi
    q = np.array([[-0.010, -0.023], [0.010, -0.023], [0.0165, -0.010], [0.0165, 0.010], [0.008, 0.023], [-0.008, 0.023], [-0.0165, 0.010], [-0.0165, -0.010]])
    x, y = q[:, 0], q[:, 1] + 0.139
    return np.stack([x * np.cos(a) + y * np.sin(a), -x * np.sin(a) + y * np.cos(a)], 1)


def cap(scratched=False) -> Shape:
    """Pressed from one round of tin and plated, with a painted middle. A kerb has had the scratched one."""
    skin = spun([(0.1120, 0.040), (0.1125, 0.0650), (0.1030, 0.0705), (0.0880, 0.0790), (0.0780, 0.0885, 0.018),
                 (0.0560, 0.0975), (0.0430, 0.1000), (0.0400, 0.0975)], SIDES)
    eye = spun([(0.0400, 0.0975), (0.0, 0.1015)], SIDES).material('enamel', 'paint_a')
    marks = []
    if scratched:
        skin.dent((0.079, 0.080, 0.056), 0.045, 0.007)
        luck = chance('kerb')
        for k in range(9):
            r, a, long = luck.uniform(0.0885, 0.1105), luck.uniform(0.15, 1.05), luck.uniform(0.10, 0.34)
            t = np.linspace(a, a + long, 4)
            wide = np.array([0.0002, 1, 0.8, 0.0002]) * luck.uniform(0.0008, 0.0022)
            y = np.interp(r, [0.0880, 0.0955, 0.1030, 0.1120], [0.0790, 0.0705, 0.0700, 0.0655]) + 0.0006
            rows = np.stack([np.column_stack([np.cos(t) * (r + s * wide), np.full(4, y - s * 0.0002), np.sin(t) * (r + s * wide)]) for s in (-1, 1)], 1)
            mark = Shape.grid(rows, False, False)
            if mark.face_vectors()[:, 1].sum() < 0:
                mark._turn_inside_out()
            marks.append(mark.project(seed=k).material('cast', 'steel', -0.5))
    return join(skin.material('chrome', 'trim', -0.35 if scratched else 0.0), eye, *marks).wear(bare=0.3, dirt=0.6)


def backing() -> Shape:
    """The dark drum behind the holes, and what one sees of the rim from the car's side."""
    return lathe([(0.0, -0.042), (0.150, -0.030), (RIM - 0.003, -WIDTH * 0.35), (0.172, 0.008), (0, 0.014)], 0, 16, wobble=0).material('cast', 'iron').wear(dirt=1.6)


def stand(shape: Shape) -> Shape:
    """From lying on its inside to standing, outside towards +X, axle at the origin."""
    return shape.turn(z=-90)


def carry(shape: Shape) -> Shape:
    """The weight of the car: flat where it stands, a belly just above."""
    def f(p):
        q = p.copy()
        low = np.clip((-p[:, 1] - 0.215) / (RADIUS - 0.215), 0, 1)
        q[:, 0] *= 1 + 0.10 * low * (1 - low * 0.6)
        q[:, 1] = np.maximum(p[:, 1], -AXLE)
        return q
    return shape.warp(f)


def valve() -> Shape:
    at = (RIM - 0.030, WIDTH * 0.24, 0.0)
    return cylinder(0.0045, 0.030, 0.001, 6, wobble=0).turn(z=38).move(*at).material('rubber', 'rubber')


def wheel() -> Shape:
    return join(carry(stand(tyre_())), stand(rim()), stand(backing()), stand(valve()))


def trim_(scratched=False) -> Shape:
    return stand(cap(scratched))


def nut(size=0.012) -> Shape:
    """A nut, lying on y = 0, open so that the stud looks through."""
    o = np.stack([np.cos(np.arange(6) * np.pi / 3), np.sin(np.arange(6) * np.pi / 3)], 1) * 0.0125
    rows = [(o, 0.0), (o, 0.0105), (o * 0.84, 0.0130), (o * 0.46, 0.0126)]
    k = size / 0.012
    return Shape.grid(np.stack([np.column_stack([q[:, 0], np.full(6, y), -q[:, 1]]) * k for q, y in rows], 1), True, False).project(seed=1).material('steel', 'steel')


def nut_places() -> list:
    """Where the four nuts sit, on the outside of a standing wheel."""
    return [stand(Shape.from_faces([(x, NUT_SEAT, z), (x + 0.01, NUT_SEAT, z), (x, NUT_SEAT, z + 0.01)], [(0, 1, 2)])).v[0] for x, z in NUTS]
