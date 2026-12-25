"""What comes through the door in the morning."""

from __future__ import annotations

import numpy as np

from lib.dsp import band, mix, shape, through
from lib.recipe import sound
from lib.synth import board, body, box, noise, push, rub, settle, shelf_air, strike


#: Seconds, as src/game/day/post.ts has them: the flap stands open so long, then falls; the paper is on the mat.
FALLS_SHUT, LANDS = 0.32, 0.71


@sound("letterbox", "room", variants=3, level=-22.5)
def letterbox(rng, i):
    """The brass flap goes up on its spring, a coupon rustles through, the flap claps twice, and the paper pats on the mat."""
    brass = body(rng, (1, 1.52, 2.24, 3.1, 4.3, 5.6), rng.uniform(690, 730), 0.13, -1.5, 0.55, 0.03, 0.002)
    door = box(rng, 165, 0.08) + board(rng, 300, 0.05).times(db=-5)
    spring = strike(rng, brass, rub(rng, 0.09, lambda w: np.sin(np.pi * w), 700, 2600), 0.1)
    stop = strike(rng, brass.times(db=-3), settle(rng, 1.4, 2, 0.02, 6), 0.1)
    slides = shape(band(noise(rng, 0.2, -2), 1200, 7000), [(0, 0), (0.05, 1), (0.13, 0.5), (0.2, 0)])
    clap = mix((strike(rng, brass, push(0.5), 0.2), 0), (strike(rng, door, push(2.2), 0.14), 2))
    again = mix((strike(rng, brass, push(0.8), 0.14), 0), (strike(rng, door, push(2.6), 0.1), 0))
    mat = strike(rng, box(rng, 210, 0.04), settle(rng, 3.2, 3, 0.05, 4), 0.09)
    pat = shape(band(noise(rng, 0.09, -1), 700, 5200), [(0, 1), (0.02, 0.4), (0.09, 0)])
    return through(
        mix((spring, -13), (stop, -11, 0.085), (slides, -17, 0.1), (clap, 0, FALLS_SHUT), (again, -9, FALLS_SHUT + rng.uniform(0.085, 0.105)), (mat, -14, LANDS), (pat, -18, LANDS)),
        shelf_air(rng, 0.09, -16),
    )
