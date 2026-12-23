"""A wheel of the Keklik: a narrow, tall tyre that carries weight, a pressed steel rim with eight
holes, and a hub cap with a dab of the car's own colour.

It is modelled with its axle along X and its outside towards +X, standing on the ground.
"""
import numpy as np

from lib import *

RADIUS, WIDTH, RIM = 0.31, 0.172, 0.196
AXLE = 0.300        # height of the axle: the tyre gives by a centimetre
SIDES = 30


def tyre_() -> Shape:
    r, w = RADIUS, WIDTH / 2
    half = [(RIM - 0.004, w * 0.70), (RIM + 0.010, w * 0.84), (RIM + 0.052, w * 1.03), (r - 0.026, w * 1.0), (r - 0.007, w * 0.86),
            (r - 0.004, w * 0.17), (r - 0.014, w * 0.08)]
    profile = [(a, -b) for a, b in half] + [(a, b) for a, b in half[::-1]]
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
            quad = Shape.from_faces(np.concatenate([ring_(low), ring_(top)]), [(4, 5, 6, 7), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
            if quad.face_vectors()[0] @ quad.face_centres()[0] < 0:
                quad._turn_inside_out()
            blocks.append(quad)
    return join(body, *blocks).project(seed=2).material('rubber', 'rubber')


def rim() -> Shape:
    """Rolled band and pressed disc in one."""
    w = WIDTH / 2
    band = lathe([(RIM - 0.016, w * 0.20), (RIM - 0.012, w * 0.56), (RIM + 0.002, w * 0.70), (RIM + 0.007, w * 0.82),
                  (RIM - 0.010, w * 0.74), (RIM - 0.026, w * 0.40)], 0, 24, wobble=0).smooth(60)
    holes = [star_at(8, k) for k in range(8)]

    def dish(q):
        r = np.hypot(q[:, 0], q[:, 2])
        up = 0.022 + 0.030 * np.clip((0.150 - r) / 0.05, 0, 1) - 0.012 * np.clip((r - 0.150) / 0.03, 0, 1)
        return q + np.outer(up, [0, 1, 0])
    face = plate(disc(RIM - 0.022, 24), 0.012, [disc(0.080, 12), *holes], edge=0.0, back=False, wobble=0)
    face.warp(dish).smooth(40)
    return join(band, face).project(seed=4).material('paint', 'zinc', 0.3)


def star_at(count: int, k: int) -> np.ndarray:
    a = (k + 0.5) / count * 2 * np.pi
    q = np.array([[-0.013, -0.022], [0.013, -0.022], [0.017, 0.004], [0.009, 0.022], [-0.009, 0.022], [-0.017, 0.004]])
    x, y = q[:, 0], q[:, 1] + 0.139
    return np.stack([x * np.cos(a) + y * np.sin(a), -x * np.sin(a) + y * np.cos(a)], 1)


def cap() -> Shape:
    """Pressed from one round of tin, plated, with a painted middle."""
    skin = lathe([(0.112, 0.036), (0.112, 0.063), (0.098, 0.069), (0.086, 0.078), (0.062, 0.094), (0.040, 0.0985)], 0, 24, wobble=0)
    skin.smooth(60).material('chrome', 'trim')
    eye = lathe([(0.040, 0.0985), (0.037, 0.0955), (0.024, 0.1000), (0, 0.1018)], 0, 24, wobble=0).smooth(60).material('enamel', 'paint_a')
    return join(skin, eye).wear(bare=0.3, dirt=0.6)


def backing() -> Shape:
    """The dark drum behind the holes."""
    return lathe([(0.0, -0.045), (0.172, -0.030), (0.172, 0.012), (0, 0.016)], 0, 14, wobble=0).material('cast', 'iron').wear(dirt=1.6)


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


def wheel() -> Shape:
    return join(carry(stand(tyre_())), stand(rim()), stand(backing()))


def trim_() -> Shape:
    return stand(cap())
