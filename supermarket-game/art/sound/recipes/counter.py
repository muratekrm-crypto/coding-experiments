"""
Goods on the belt, laid there by whoever buys them. Two or three come in half a second, each perhaps of another kind, so
each kind has one trait of its own that is still there from three metres away: tin rings, glass pings and rocks, card is
a hollow pat, and paper has no beginning, only a slump and its folds. Below all of them lies the same dull rubber.
"""

from __future__ import annotations

import numpy as np

from lib.dsp import band, decay, high, low, mix, norm, shape, through
from lib.files import clip
from lib.recipe import sound
from lib.synth import body, box, crackle, noise, push, response, rub, settle, shelf_air, strike

from .goods import GLASS_CLICKS, TIN_CLICKS, jar, tin

BITS = "202-more-sound-effects/"
CARDS = "54-casino-sound-effects-cards-dice-chips/"


def _from(names, i):
    return names[i % len(names)]


def _rubber(rng, contact: float):
    """A belt over a steel plate: it takes every tone away and gives a short, low nod."""
    return low(strike(rng, body(rng, (1, 1.62, 2.4), rng.uniform(118, 140), 0.045, -4), push(contact), 0.07), 420)


@sound("belt_tin", "people", variants=6, level=-28.5)
def belt_tin(rng, i):
    """The rim, then the whole bottom, and the wall of the tin goes on ringing: nothing on rubber takes that away from it."""
    f = rng.uniform(880, 1180)
    real = decay(clip(_from(TIN_CLICKS, i), seconds=0.1, above=500), 0.085)
    shell = tin(rng, f, 0.2)
    ring = strike(rng, shell, settle(rng, 0.4, 2, 0.05, 5), 0.22)
    skin = norm(through(real, response(rng, shell, 0.14)))
    return through(mix((high(ring, 500), 0), (skin, -4), (real, -8), (_rubber(rng, 4), -7)), shelf_air(rng, 0.04, -19))


@sound("belt_glass", "people", variants=6, level=-28.5)
def belt_glass(rng, i):
    """One high clear tone, far above everything a tin can do, and the heavy bottom rocks once until it stands."""
    f = rng.uniform(2500, 3300)
    wall = body(rng, (1, 1.71, 2.3), f, 0.17, -7, 0.6, 0.02, pairs=0.004)
    real = decay(clip(_from(GLASS_CLICKS, i), seconds=0.08, above=1800), 0.06)
    late = rng.uniform(0.075, 0.105)
    thick = strike(rng, jar(rng, rng.uniform(1150, 1350), 0.05), push(0.5), 0.05)
    return through(
        mix((strike(rng, wall, push(0.16), 0.2), 0), (real, -8), (thick, -10), (strike(rng, wall.times(1.004), push(0.2), 0.14), -7, late), (_rubber(rng, 5), -5), (_rubber(rng, 4), -11, late)),
        shelf_air(rng, 0.04, -20),
    )


@sound("belt_card", "people", variants=6, level=-28.5)
def belt_card(rng, i):
    """The air in the box says one short word. No ring, nothing above it but a little fibre."""
    f = rng.uniform(310, 420)
    hollow = strike(rng, box(rng, f, 0.055), settle(rng, 1.5, 2, 0.02, 7), 0.08)
    real = decay(clip(CARDS + f"card-place-{i % 4 + 1}", seconds=0.08, above=250), 0.06)
    return through(mix((low(hollow, 1900), 0), (low(real, 2600), -7), (_rubber(rng, 5), -4)), shelf_air(rng, 0.035, -21))


@sound("belt_bag", "people", variants=6, level=-28.5)
def belt_bag(rng, i):
    """It is let down and gives way: first the folds, then what is in it, then folds again. Longer than all the others."""
    length = rng.uniform(0.24, 0.3)
    real = clip(BITS + _from(["Paper & Stationery/Stationery_41", "Plastic/Plastic_11", "Paper & Stationery/Stationery_42", "Plastic/Plastic_08", "Paper & Stationery/Stationery_29", "Paper & Stationery/Stationery_35"], i), seconds=length, above=900)
    folds = crackle(rng, length, lambda w: 1000 * np.sin(np.pi * np.sqrt(w)) ** 0.7, 0.9, 0.0008, 4600)
    grain = shape(band(noise(rng, length), 1800, 7500), [(0, 0.1), (0.05, 1), (0.12, 0.45), (length, 0)])
    slump = strike(rng, box(rng, rng.uniform(150, 190), 0.04), push(7), 0.06)
    return mix((shape(high(real, 900), [(0, 0.4), (0.06, 1), (length, 0.2)]), -2), (high(folds, 1500), -1), (grain, -5), (slump, -9, 0.045), (_rubber(rng, 9), -10, 0.045))
