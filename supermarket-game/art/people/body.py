"""The average body as volumes. Garments are built over the same volumes with some ease, so everything fits."""
import numpy as np

from rig import Rig
from volume import Stack, both, capsule, ellipsoid, union

RIG = Rig()
AT = {n: RIG.at[i] for i, n in enumerate(RIG.names)}
ARM = RIG.frame[RIG['upperarm_l']]
SHOULDER = AT['upperarm_l']
UPPER, LOWER = 0.255, 0.236
WRIST = UPPER + LOWER
YOKE = ((0.052, 1.298, -0.016), (0.160, 1.262, -0.014), 0.047, 0.050)     # the slope from neck to shoulder

TRUNK = [
    # height, half width, half depth, middle (z), power
    (0.790, 0.128, 0.094, -0.010, 2.3),
    (0.850, 0.157, 0.112, -0.011, 2.4),
    (0.910, 0.161, 0.113, -0.007, 2.4),
    (0.980, 0.150, 0.107, 0.002, 2.3),
    (1.050, 0.144, 0.105, 0.006, 2.3),
    (1.130, 0.150, 0.109, 0.004, 2.3),
    (1.200, 0.156, 0.110, -0.003, 2.4),
    (1.255, 0.146, 0.098, -0.010, 2.4),
    (1.305, 0.108, 0.078, -0.017, 2.2),
    (1.350, 0.066, 0.062, -0.020, 2.0),
]
trunk_stack = Stack(TRUNK)


def arm_point(t, x=0.0, z=0.0):
    """A place t metres down the arm in the rest pose; x outwards from the body, z forwards."""
    return SHOULDER + ARM @ np.array([x, -t, z])


def arm_axis(p):
    """Coordinates in the arm's own axes: x outwards, t down the arm, z forwards."""
    q = (p - SHOULDER) @ ARM
    return q[:, 0], -q[:, 1], q[:, 2]


def yoke(ease=0.0):
    a, b, ra, rb = YOKE
    return both(0.0, capsule(a, b, ra + ease, rb + ease))


def trunk(ease=0.0):
    return union(0.05, lambda p: trunk_stack(p, ease), yoke(ease))


ARM_ROWS = [  # place down the arm, half width, half depth, middle (z)
    (0.000, 0.051, 0.054, 0.000), (0.060, 0.050, 0.053, 0.001), (0.155, 0.045, 0.049, 0.001), (0.255, 0.040, 0.042, -0.002),
    (0.322, 0.042, 0.044, 0.001), (0.410, 0.035, 0.038, 0.001), (0.491, 0.027, 0.034, 0.000), (0.546, 0.027, 0.036, 0.000),
]
LEG_ROWS = [  # height, half width, half depth, middle (z), power, middle (x)
    (0.040, 0.036, 0.040, -0.018, 2.0, 0.100), (0.110, 0.036, 0.040, -0.018, 2.0, 0.100), (0.230, 0.045, 0.049, -0.018, 2.0, 0.100),
    (0.360, 0.055, 0.060, -0.013, 2.0, 0.099), (0.476, 0.055, 0.059, 0.004, 2.0, 0.098), (0.600, 0.064, 0.069, 0.004, 2.0, 0.097),
    (0.740, 0.076, 0.083, 0.000, 2.0, 0.094), (0.880, 0.082, 0.092, -0.004, 2.0, 0.090),
]


def arm(ease=0.0, rows=None):
    s = Stack(rows or ARM_ROWS, SHOULDER, ARM, -1.0)
    return lambda p: s(p, ease)


def leg(ease=0.0, rows=None):
    s = Stack(rows or LEG_ROWS)
    return lambda p: s(p, ease)


def seat(ease=0.0):
    return ellipsoid((0.072, 0.862, -0.052), np.array([0.082, 0.086, 0.078]) + ease)


def lower(ease=0.0):
    """Both legs and the seat, without the trunk."""
    return both(0.03, union(0.05, leg(ease), seat(ease)))


def whole(ease=0.0):
    return union(0.05, trunk(ease), both(0.0, arm(ease)), lower(ease))


NECK_ROWS = [(1.250, 0.082, 0.070, -0.030, 2.0), (1.300, 0.068, 0.062, -0.031, 2.0), (1.345, 0.054, 0.054, -0.030, 2.0),
             (1.400, 0.0515, 0.052, -0.024, 2.0), (1.470, 0.055, 0.055, -0.018, 2.0)]
neck_stack = Stack(NECK_ROWS)


def neck(ease=0.0):
    return lambda p: neck_stack(p, ease)
