"""Small things at a shelf: the price tag, the paint brush, furniture that is set down."""

from __future__ import annotations

import numpy as np

from lib.dsp import band, bell, decay, high, low, mix, shape, through, tilt
from lib.files import clip
from lib.recipe import sound
from lib.synth import board, body, floor, grains, push, rub, settle, shelf_air, strike

BITS = "202-more-sound-effects/"
SWITCH = "51-ui-sound-effects-buttons-switches-and-clicks/switch"
HITS = "75-cc0-breaking-falling-hit-sfx/bfh1_"


def _from(names, i):
    return names[i % len(names)]


#: The little wheel of the tag: a brass tooth over a celluloid drum.
CLICKS = [SWITCH + "7", SWITCH + "10", SWITCH + "28", BITS + "Keys, Locks, Door/Key_Lock_Door_30", SWITCH + "3"]


def _tag(rng, i, f: float, second: float):
    real = decay(clip(_from(CLICKS, i), seconds=0.035, above=500), 0.03)
    tooth = strike(rng, body(rng, (1, 1.7, 2.4, 3.6, 5.1, 7.3), f, 0.035, -1.5, 0.5, 0.04, 0.01), push(0.25), 0.04)
    rest = strike(rng, body(rng, (1, 1.55, 2.3, 3.4), f * second, 0.03, -2.5, 0.5, 0.04), push(0.6), 0.04)
    wood = strike(rng, board(rng, 340, 0.025), push(0.9), 0.04)
    return through(mix((tooth, -2), (tilt(real, -1.5), -3), (rest, -2, 0.009 + 0.002 * rng.random()), (wood, -5)), shelf_air(rng, 0.03, -20))


@sound("tag_up", "hands", variants=5, level=-24)
def tag_up(rng, i):
    """Five cents more: tick, and the drum rests a little higher."""
    return _tag(rng, i, rng.uniform(1650, 1800), 1.33)


@sound("tag_down", "hands", variants=5, level=-24)
def tag_down(rng, i):
    """Five cents less: the same wheel, resting lower."""
    return _tag(rng, i, rng.uniform(1400, 1540), 0.72)


@sound("paint", "hands", variants=4, level=-24)
def paint(rng, i):
    """One wide stroke with a wet brush."""
    length = rng.uniform(0.38, 0.46)
    bristles = rub(rng, length, lambda w: np.sin(np.pi * (0.05 + 0.95 * w)) ** 0.6, 5200, 4600)
    wet = shape(band(grains(rng, length, 900, 1.1), 500, 2400), [(0, 0.5), (length * 0.3, 1), (length, 0.1)])
    touch = strike(rng, board(rng, 240, 0.03), push(2.5), 0.04)
    return mix((bell(high(bristles, 350), 1900, 4, 0.7), 0), (wet, -7), (touch, -9))


@sound("furniture_put", "hands", variants=4, level=-21.5)
def furniture_put(rng, i):
    """Two people's worth of shelf comes down on its feet, one side first, and the boards in it rattle once."""
    feet = mix(*((strike(rng, floor(rng, rng.uniform(66, 78), 0.16) + board(rng, 150, 0.08).times(db=-4), settle(rng, 3, 2, 0.02, 5), 0.2), -2.5 * k, 0.055 * k + 0.01 * rng.random() * k) for k in range(2)))
    rattle = mix(*((strike(rng, board(rng, rng.uniform(240, 420), 0.05), settle(rng, 0.9, 3, 0.03, 4), 0.08), -3 * k, 0.03 + 0.045 * k) for k in range(3)))
    real = decay(clip(_from(["100-cc0-sfx-2/sfx100v2_wood_hit_02", HITS + "wood_hit_02", "100-cc0-sfx/slam_03", HITS + "wood_hit_01"], i), seconds=0.25, above=60), 0.26)
    return through(mix((feet, 0), (rattle, -5), (tilt(real, 1), -2)), shelf_air(rng, 0.07, -16))


@sound("furniture_slide", "hands", variants=3, level=-22.5)
def furniture_slide(rng, i):
    """Wooden feet over floor boards: a groan that starts and stops in small jerks."""
    length = rng.uniform(0.5, 0.6)
    phase = rng.random()

    def pace(w):
        return np.sin(np.pi * (0.05 + 0.95 * w)) ** 0.5 * (0.75 + 0.17 * np.sin(2 * np.pi * (4.1 * w + phase)) + 0.08 * np.sin(2 * np.pi * (11.3 * w + 2 * phase)))

    way = np.linspace(0, 1, int(length * 44100))
    # Stick and slip: a rough saw whose pitch follows the pace.
    f = 88 * (1 + 0.35 * pace(way)) * (1 + 0.03 * np.cumsum(rng.standard_normal(len(way))) / np.sqrt(len(way)))
    turns = np.cumsum(f) / 44100
    groan = low((turns % 1) ** 3 - 0.25, 2200) * pace(way) ** 0.8
    drag = rub(rng, length, pace, 2400, 2800)
    wood = floor(rng, 92, 0.07) + board(rng, 230, 0.04).times(db=-3)
    return through(mix((strike(rng, wood, high(groan, 120), 0.09), -1), (tilt(strike(rng, wood, drag, 0.06), 2), 0)), shelf_air(rng, 0.06, -17))
