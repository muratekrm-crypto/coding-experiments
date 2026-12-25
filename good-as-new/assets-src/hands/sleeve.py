"""A sleeve of heavy blue cotton, rolled up under an elbow that can be seen to bend. Centimetres.

Seen from the wrist of a right hand like everything in this folder: the forearm runs to +Z, and it is
modelled with the elbow half bent, so the folds inside it are there whichever way the arm goes.
"""
from dataclasses import dataclass

import numpy as np

from hands.sculpt import CM, bead, egg, healed, limb, stroke, swell, tint
from lib import Shape, Solid, lump
from lib.chance import noise
from lib.shape import unit


# Nothing else in the game is looked at from as near as one's own arm. With the threads of an apron
# across the street it would be a knitted one.
THREADS = 3.2


@dataclass(frozen=True)
class Arm:
    """Where the bones above the hand lie while the hand is modelled."""
    elbow: tuple = (1.4, -1.3, 25.5)
    up: tuple = (0.10, 0.62, 0.78)          # from the elbow towards the shoulder
    upper: float = 27.0                     # how much of the upper arm there is
    rolled: float = 13.2                    # where the sleeve begins, cm from the wrist

    @property
    def way(self) -> np.ndarray:
        return unit(np.array(self.elbow, float))

    @property
    def to(self) -> np.ndarray:
        return unit(np.array(self.up, float))

    @property
    def shoulder(self) -> np.ndarray:
        return np.array(self.elbow) + self.to * self.upper

    @property
    def hinge(self) -> np.ndarray:
        """The elbow turns about this; its crease looks along `inside`."""
        return unit(np.cross(self.to, self.way))

    @property
    def inside(self) -> np.ndarray:
        """Into the bend: where the cloth has to go when the arm closes."""
        return unit(self.to - self.way)


def sleeve(arm: Arm, fine=1.0, tris=1900, patch=False, seed=1) -> Shape:
    way, to, e = arm.way, arm.to, np.array(arm.elbow, float)
    side = unit(np.cross((0, 1, 0), way))
    top = np.cross(way, side)
    turn = seed * 1.7
    s = lump(0.012, ('weave', 'cloth_a'))
    at = lambda z: way * z

    def ring(z, a, b, slant, r, phase):
        k = np.arange(12) / 12 * 2 * np.pi
        wave = 1 + 0.030 * np.sin(3 * k + phase + turn) + 0.022 * np.sin(5 * k + 2 * phase)
        return bead(at(z) + (side * np.cos(k)[:, None] * a + top * np.sin(k)[:, None] * b) * wave[:, None]
                    + way * (slant * np.sin(k + phase) + 0.16 * np.sin(4 * k + phase + turn))[:, None], r, True)
    r0 = arm.rolled
    s.add(limb(at(r0 + 2.2), e, 4.75, 5.55), r=0.02)
    s.add(limb(e, arm.shoulder + to * 5, 5.6, 6.6), r=0.022)
    s.add(egg(e - arm.inside * 1.3, (4.3, 4.3, 4.3)), r=0.02)                        # the tip of the elbow pushes
    s.add(ring(r0, 4.55, 4.0, 0.40, 0.66, 0.4 + turn), ring(r0 + 1.45, 4.85, 4.3, 0.30, 0.74, 1.7 + turn),
          ring(r0 + 2.9, 5.1, 4.55, 0.45, 0.80, 3.1 + turn), r=0.0015)
    s.add(limb(at(r0 + 1.6), at(r0 + 3), 4.55, 4.75), r=0.002)                         # no skin shows between two turns of it
    s.cut(limb(at(r0 - 6), at(r0 + 1.6), 4.0, 4.05), r=0.004)
    s.cut(egg(arm.shoulder + to * 13, (15, 15, 13.5)), r=0.006)

    # The cloth is pushed together inside the elbow and runs out in a fan round both sides of it.
    for lift, deep, width, reach in ((-3.6, 0.45, 2.6, 105), (-1.2, 0.85, 2.7, 122), (1.3, 0.80, 2.8, 118), (3.8, 0.45, 2.8, 100)):
        a = np.radians(np.linspace(-reach, reach, 9))
        along = lift * (1 - 0.75 * np.abs(a) / np.radians(reach)) + 0.35 * np.sin(2.3 * a + lift + turn)
        mid = np.where(along[:, None] > 0, e + to * along[:, None], e - way * -along[:, None])
        stroke(s, mid + (arm.inside * np.cos(a)[:, None] + arm.hinge * np.sin(a)[:, None]) * 6.0, deep, width, (0.35, 0.35), bank=0.25, soft=True)
    # Twisted by the roll, and hanging a little lower than the arm.
    for z, d, one, two in ((r0 + 5.2, 0.40, 20, 175), (r0 + 7.2, 0.45, 195, 330)):
        a = np.radians(np.linspace(one, two, 6) + turn * 40)
        stroke(s, at(z) + way * (0.9 * np.sin(a * 1.5))[:, None] + (side * np.cos(a)[:, None] + top * np.sin(a)[:, None]) * 5.6, d, 2.7,
               (0.3, 0.3), bank=0.2, soft=True)
    for z, d, one, two in ((8.0, 0.55, 10, 170), (13.0, 0.6, 150, 320), (18.0, 0.6, -40, 130)):
        a = np.radians(np.linspace(one, two, 6) + turn * 30)
        stroke(s, e + to * (z + 1.6 * np.sin(a * 1.3))[:, None] + (arm.hinge * np.cos(a)[:, None] + arm.inside * np.sin(a)[:, None]) * 6.2, d, 3.6,
               (0.3, 0.3), bank=0.2, soft=True)
    swell(s, at(r0 + 5) - top * 5.0, (2.5, 2.0, 4.0), 0.5)

    shape = healed(s.shape(tris, detail=0.0026 * fine, uneven=0.0007, seed=seed))
    # the turned-out side of the cloth is paler
    edge = r0 + 3.75
    shape = tint(shape, lambda p: edge + 0.25 * np.sin(np.arctan2(p @ top, p @ side) + 3) - p @ way, 'weave', 'cloth_b')
    if patch:                                                                         # somebody sewed this on, not the player
        tip = e - arm.inside * 5.0
        wide = unit(np.cross(arm.hinge, arm.inside))
        shape = tint(shape, lambda p: 1 - (np.abs((p - tip) @ arm.hinge / 3.1) ** 3 + np.abs((p - tip) @ wide / 3.8) ** 3
                                           + np.clip((p - tip) @ arm.inside / 3.0, 0, 9) ** 3), 'felt', 'felt_brown')
    shape.uv *= THREADS
    return shape


def wear_in(shape: Shape, arm: Arm, spots, seed=4) -> Shape:
    """Oil where the sleeve has been wiped along something, before today. `spots`: along the arm, degrees round it, size, how much."""
    p = shape.v / CM
    side = unit(np.cross((0, 1, 0), arm.way))
    top = np.cross(arm.way, side)
    rough = noise(p, 1.4, seed, 2)
    for z, round_, size, much in spots:
        a = np.radians(round_)
        mid = arm.way * z + (side * np.cos(a) + top * np.sin(a)) * 5.0
        away = np.linalg.norm(p - mid, axis=1) / size
        shape.point['dirt'] = np.maximum(shape.point['dirt'], much * np.clip(1.25 - away + 0.45 * rough, 0, 1))
    return shape


def weigh(shape: Shape, arm: Arm) -> Shape:
    """The sleeve lies on the forearm and turns with the skin under it, more and more towards the cuff: an arm is
    wider than it is thick, and one that turned alone would come through the cloth. It goes round the joint in
    a band of nine centimetres, and is held by two bones above it."""
    p = shape.v / CM - np.array(arm.elbow)
    up = _ease(p @ unit(arm.way + arm.to) / 9.0 + 0.5)
    high = up * np.clip((p @ arm.to - 5) / (arm.upper - 5), 0, 1)
    shape.bones, shape.weights = ['forearm', 'upper', 'top'], np.stack([1 - up, up - high, high], 1)
    return shape


def _ease(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)
