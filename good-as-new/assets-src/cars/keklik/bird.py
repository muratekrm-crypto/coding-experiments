"""The partridge the Keklik is named for, once, for whoever puts it on something: the badge on its face
and the horn. A chukar: a pale throat in a black band that begins at the beak and runs through the eye,
dark bars on the flank, beak and legs red. It looks to the left. Its body is about two units long.
"""
import numpy as np

from lib.curves import area
from lib.lean import stroke
from lib.solids import inset

BODY = [(-0.60, 0.70), (-0.51, 0.82), (-0.37, 0.87), (-0.23, 0.81), (-0.14, 0.66), (-0.05, 0.48), (0.16, 0.36), (0.44, 0.22), (0.70, 0.02), (0.98, -0.26), (0.97, -0.38), (0.74, -0.37),
        (0.54, -0.44), (0.34, -0.60), (0.06, -0.70), (-0.24, -0.67), (-0.49, -0.52), (-0.65, -0.26), (-0.69, 0.00), (-0.62, 0.24), (-0.53, 0.40), (-0.57, 0.50), (-0.61, 0.58)]
THROAT = [(-0.60, 0.565), (-0.47, 0.625), (-0.34, 0.57), (-0.285, 0.42), (-0.33, 0.25), (-0.46, 0.155), (-0.655, 0.13), (-0.62, 0.24), (-0.53, 0.40), (-0.57, 0.50)]
BACK = [(-0.13, 0.62), (-0.05, 0.48), (0.16, 0.36), (0.44, 0.22), (0.70, 0.02), (0.98, -0.26), (0.97, -0.38), (0.74, -0.30), (0.52, -0.10), (0.22, 0.06), (-0.06, 0.13), (-0.19, 0.24), (-0.21, 0.44)]
BEAK = [(-0.565, 0.725), (-0.69, 0.700), (-0.78, 0.63), (-0.83, 0.515), (-0.75, 0.540), (-0.68, 0.545), (-0.57, 0.545)]
EYE = (-0.435, 0.695)


def grown(q, d: float) -> np.ndarray:
    """An outline, so much larger all round."""
    q = np.asarray(q, float)
    return inset(q if area(q) > 0 else q[::-1], -d)


def band() -> np.ndarray:
    """From the beak through the eye, down the neck, and across the breast."""
    return stroke([(-0.60, 0.655), (-0.47, 0.70), (-0.33, 0.675), (-0.235, 0.54), (-0.225, 0.36), (-0.30, 0.175), (-0.45, 0.075), (-0.665, 0.06)], 0.085)


def bars(count=5) -> list[np.ndarray]:
    """On the flank, each a little further down and shorter than the one before."""
    out = []
    for k in np.linspace(0, 1, count):
        x, y = -0.40 + 0.84 * k, -0.03 - 0.17 * k
        long = 0.42 - 0.20 * k
        out.append(stroke([(x - 0.02, y), (x + 0.055, y - long * 0.5), (x + 0.01, y - long)], 0.100 - 0.020 * k))
    return out


def legs(wide=0.075) -> list[np.ndarray]:
    return [stroke([(x + 0.02, -0.62), (x, -0.90), (x - 0.15, -0.945)], wide) for x in (-0.13, 0.13)]
