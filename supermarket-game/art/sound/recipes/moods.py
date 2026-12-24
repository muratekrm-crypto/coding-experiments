"""What one hears of somebody who has seen something, of somebody who gives up, and of somebody who has had enough. No voices: those are made in the game."""

from __future__ import annotations

import numpy as np

from lib.dsp import at_once, band, decay, low, mix, shape, through
from lib.files import clip
from lib.recipe import sound
from lib.synth import board, box, grains, push, rub, settle, shelf_air, strike

from .people import tin, wires

BITS = "202-more-sound-effects/"
OLD = "rpg-sound-pack/"


@sound("heed", "people", variants=6, level=-33)
def heed(rng, i):
    """Somebody walks by, sees something and turns to it: the ball of one foot grinds round on the boards, the coat comes after."""
    length = rng.uniform(0.13, 0.18)
    sole = rub(rng, length, lambda w: np.sin(np.pi * (0.12 + 0.88 * w)) ** 1.4, 1500, 2600)
    wood = strike(rng, board(rng, rng.uniform(250, 320), 0.04), sole, 0.05)
    down = strike(rng, board(rng, rng.uniform(190, 230), 0.045), push(4.5), 0.06)
    cloth = clip(BITS + f"Cloth/Cloth_0{(4, 5, 7, 6, 1, 4)[i]}", seconds=0.2, above=300, below=20)
    return at_once(mix((band(sole, 420, 3000), -1), (wood, 0), (down, -5, length * 0.92), (low(cloth, 3200), -8, 0.05)))


@sound("shrug", "people", variants=5, level=-32)
def shrug(rng, i):
    """Both shoulders up, a short nothing, and the arms fall back against the coat: pat, pat."""
    up = clip((BITS + "Cloth/Cloth_05", OLD + "cloth", BITS + "Cloth/Cloth_07", OLD + "cloth-heavy", BITS + "Cloth/Cloth_01")[i], seconds=0.2, above=300, below=20)
    late = rng.uniform(0.36, 0.44)
    flank = lambda: low(strike(rng, box(rng, rng.uniform(170, 220), 0.035), settle(rng, 4.5, 2, 0.02, 9), 0.05), 1300)
    skirt = shape(band(grains(rng, 0.16, 2600, 0.8), 380, 2600), [(0, 1), (0.16, 0)])
    return at_once(mix((low(up, 3600), -4), (flank(), 0, late), (flank(), -3, late + rng.uniform(0.03, 0.055)), (skirt, -10, late)))


@sound("scratch", "people", variants=5, level=-33)
def scratch(rng, i):
    """Four fingers behind the ear, there and back, slower each time. It does not help."""
    layers, at = [], 0.0
    for k in range(3 + i % 2):
        length = rng.uniform(0.08, 0.1) * (1 + 0.16 * k)
        stroke = band(rub(rng, length, lambda w: np.sin(np.pi * w) ** 0.8, 900, 5200), 1100 if k % 2 else 1500, 5200)
        layers.append((stroke, -2.0 * k - (2 if k % 2 else 0), at))
        at += length + rng.uniform(0.02, 0.04)
    cloth = clip(BITS + f"Cloth/Cloth_0{(4, 6, 1, 5, 7)[i]}", seconds=0.22, above=300, below=20)
    return at_once(mix(*layers, (low(cloth, 3000), -7)))


@sound("basket_slam", "people", variants=5, level=-27.5, tail=0.05)
def basket_slam(rng, i):
    """
    Not set down but dropped the last hand's breadth: all four feet at once, the frame shivers, the handle claps over and
    bounces, and what is in it jumps.
    """
    hit = settle(rng, 0.9, 2, 0.014, 5)
    ground = strike(rng, board(rng, rng.uniform(140, 170), 0.1), hit, 0.14)
    frame = strike(rng, wires(rng, rng.uniform(420, 500), 0.19), settle(rng, 0.35, 5, 0.1, 3), 0.26)
    real = decay(clip(OLD + f"metal-small{i % 3 + 1}", seconds=0.22, above=350), 0.2)
    layers = [(ground, 0), (frame, 0), (real, -7)]
    at = rng.uniform(0.09, 0.12)
    for k in range(3):
        layers.append((strike(rng, wires(rng, rng.uniform(820, 940), 0.13), push(0.3), 0.15), -3 - 5 * k, at))
        at += 0.085 * 0.62**k
    for k in range(3):
        layers.append((strike(rng, tin(rng, rng.uniform(760, 1150), 0.09), push(0.5), 0.1), -7 - 3 * k, rng.uniform(0.03, 0.17)))
    return through(mix(*layers), shelf_air(rng, 0.09, -14))
