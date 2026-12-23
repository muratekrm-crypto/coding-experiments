"""
Goods on shelves, by what they are packed in: tin, glass, card, bag. Pouring is heard twelve times a second and climbs a
scale, so these ticks are short and dry, and one tone in each of them is tuned: `pitches` are the notes it was made at,
the engine takes the nearest one and moves it the rest of the way.
"""

from __future__ import annotations

import numpy as np

from lib.dsp import band, bell, decay, high, low, mix, norm, shape, through, tilt
from lib.files import clip
from lib.recipe import sound
from lib.synth import GLASS, TIN, board, body, box, crackle, noise, push, response, rub, settle, shelf_air, strike

HITS = "75-cc0-breaking-falling-hit-sfx/bfh1_"
MORE = "100-cc0-sfx-2/sfx100v2_"
BITS = "202-more-sound-effects/"
CARDS = "54-casino-sound-effects-cards-dice-chips/"


def _from(names, i):
    return names[i % len(names)]


# ---------------------------------------------------------------- what the things are

def tin(rng, f: float, ring: float = 0.13):
    """A full tin: the pea water inside takes the ring away, more so high up."""
    return body(rng, TIN, f, ring, -1.6, 0.75, 0.025, pairs=0.012)


def jar(rng, f: float, ring: float = 0.2):
    return body(rng, GLASS, f, ring, -1.0, 0.6, 0.02, pairs=0.004)


def tuned(rng, f: float, ring: float, octave_db: float = -14):
    """The one tone that carries the melody: a pair that beats slowly, and a trace of its octave."""
    return body(rng, (1, 2.0), f, ring, octave_db, 0.8, 0.0, pairs=0.003)


# ---------------------------------------------------------------- pouring

TIN_CLICKS = [HITS + "metal_hit_06", MORE + "metal_hit_02", HITS + "metal_hit_01", "100-cc0-sfx/metal_11", MORE + "metal_06", HITS + "metal_falling_04"]


@sound("pour_tin", "hands", variants=6, pitches=(659.3, 932.3, 1318.5), level=-23.5)
def pour_tin(rng, i, f):
    """The rim touches first, then the tin stands: a small tock of board with a short, dirty ring on top."""
    touch = settle(rng, 0.45, 3, 0.012, 7)
    real = decay(clip(_from(TIN_CLICKS, i), seconds=0.09, above=350), 0.075)
    shell = tin(rng, f, 0.12)
    skin = norm(through(real, response(rng, shell, 0.12)))
    ring = strike(rng, shell.times(db=-7) + tuned(rng, f, 0.11), touch, 0.14)
    wood = strike(rng, board(rng, rng.uniform(205, 240), 0.05), settle(rng, 1.2, 2, 0.011, 7), 0.1)
    return through(mix((ring, 0), (skin, -3), (real, -7), (wood, -4)), shelf_air(rng))


GLASS_CLICKS = ["100-cc0-sfx/glass_05", MORE + "glass_04", "100-cc0-sfx/glass_04", MORE + "glass_01", HITS + "glass_hit_01", "100-cc0-sfx/glass_02"]


@sound("pour_glass", "hands", variants=6, pitches=(1046.5, 1480.0, 2093.0), level=-23.5)
def pour_glass(rng, i, f):
    """Thick jars, full: they knock, they do not chime. A second jar next to it answers very softly."""
    touch = settle(rng, 0.26, 3, 0.01, 8)
    real = decay(clip(_from(GLASS_CLICKS, i), seconds=0.11, above=600), 0.09)
    wall = jar(rng, f, 0.15)
    skin = norm(through(real, response(rng, wall, 0.12)))
    ring = strike(rng, wall.times(db=-7) + tuned(rng, f, 0.13, -13), touch, 0.16)
    answer = strike(rng, jar(rng, f * rng.uniform(1.12, 1.4), 0.09), push(0.2), 0.1)
    wood = strike(rng, board(rng, rng.uniform(230, 270), 0.045), settle(rng, 1.1, 2, 0.009, 7), 0.09)
    return through(mix((ring, 0), (skin, -5), (real, -7), (answer, -13, rng.uniform(0.012, 0.022)), (wood, -4)), shelf_air(rng))


CARD_CLICKS = [CARDS + "card-place-1", CARDS + "chip-lay-3", CARDS + "card-slide-1", CARDS + "card-shove-4", CARDS + "card-slide-4", BITS + "Paper & Stationery/Stationery_17"]


@sound("pour_card", "hands", variants=6, pitches=(293.7, 415.3, 587.3), level=-23.5)
def pour_card(rng, i, f):
    """A packet of oats: a soft, papery pat, with the hollow of the box as its tone."""
    real = decay(clip(_from(CARD_CLICKS, i), seconds=0.08, above=250), 0.075)
    sides = tuned(rng, f, 0.07, -9) + box(rng, f, 0.06).times(db=-4)
    hollow = strike(rng, sides, settle(rng, 1.5, 3, 0.016, 5), 0.09)
    skin = norm(through(real, response(rng, box(rng, f * 1.3, 0.035), 0.05)))
    filling = decay(band(noise(rng, 0.07), 1500, 6000), 0.05)
    wood = strike(rng, board(rng, rng.uniform(150, 185), 0.05), settle(rng, 2.0, 2, 0.012, 7), 0.09)
    return through(mix((hollow, 0), (skin, -3), (real, -2), (filling, -15, 0.004), (wood, -6)), shelf_air(rng, 0.045, -17))


BAG_CLICKS = [BITS + "Plastic/Plastic_08", BITS + "Paper & Stationery/Stationery_35", BITS + "Plastic/Plastic_11", BITS + "Paper & Stationery/Stationery_29", BITS + "Plastic/Plastic_02", BITS + "Paper & Stationery/Stationery_43"]


@sound("pour_bag", "hands", variants=6, pitches=(220.0, 311.1, 440.0), level=-23.5)
def pour_bag(rng, i, f):
    """A bag of crisps or sugar: a soft drop into itself, then the wrapper settles."""
    real = decay(clip(_from(BAG_CLICKS, i), seconds=0.14, above=600), 0.16)
    belly = strike(rng, tuned(rng, f, 0.065, -12) + box(rng, f * 0.8, 0.05).times(db=-5), settle(rng, 2.8, 3, 0.022, 5), 0.08)
    foil = decay(crackle(rng, 0.1, lambda w: 900 * np.exp(-3 * w), 1.1, 0.0009, 4200), 0.13)
    grain = decay(band(noise(rng, 0.09), 700, 4500), 0.07)
    return through(mix((belly, 0), (tilt(real, -1), -1), (foil, -8, 0.005), (grain, -12, 0.003)), shelf_air(rng, 0.04, -19))


@sound("row_full", "hands", variants=4, level=-22)
def row_full(rng, i):
    """The row is full: the last one goes home against the back and the whole board gives a soft, low nod."""
    thump = strike(rng, board(rng, rng.uniform(96, 108), 0.17), push(4.5), 0.24)
    # Small speakers have nothing below 200 Hz: the knock must carry it alone.
    knock = strike(rng, board(rng, rng.uniform(290, 340), 0.07), settle(rng, 1.1, 3, 0.03, 5), 0.12)
    real = decay(clip(_from([MORE + "wood_04", MORE + "hit_02", HITS + "wood_hit_01", HITS + "hit_04"], i), seconds=0.12, above=70), 0.1)
    return through(mix((thump, -1), (knock, 0), (low(real, 3200), -2)), shelf_air(rng, 0.05, -17))


# ---------------------------------------------------------------- taking and putting back

@sound("take_tin", "hands", variants=5, level=-23.5)
def take_tin(rng, i):
    """Fingers close, the rim scrapes a finger's breadth over the board, the neighbour is touched."""
    hand = decay(band(noise(rng, 0.05, -3), 200, 2500), 0.05)
    scrape = rub(rng, 0.075, lambda w: np.sin(np.pi * w) ** 0.8, 2600, 5500)
    shell = tin(rng, rng.uniform(780, 980), 0.06)
    clink = strike(rng, tin(rng, rng.uniform(1250, 1700), 0.09), push(0.35), 0.1)
    return mix((low(hand, 1800), -9), (strike(rng, shell + board(rng, 300, 0.03), scrape), -2, 0.012), (clink, -5, 0.07 + 0.015 * rng.random()))


@sound("take_glass", "hands", variants=5, level=-23.5)
def take_glass(rng, i):
    hand = decay(band(noise(rng, 0.05, -3), 200, 2500), 0.05)
    scrape = rub(rng, 0.065, lambda w: np.sin(np.pi * w) ** 0.8, 1800, 7000)
    clink = strike(rng, jar(rng, rng.uniform(1700, 2300), 0.13), settle(rng, 0.25, 2, 0.012, 7), 0.16)
    real = decay(clip(_from(GLASS_CLICKS, i + 1), seconds=0.08, above=900), 0.07)
    return mix((low(hand, 1800), -9), (strike(rng, jar(rng, 1300, 0.05) + board(rng, 320, 0.03), scrape), -5, 0.01), (clink, -4, 0.062), (real, -9, 0.062))


@sound("take_card", "hands", variants=5, level=-23.5)
def take_card(rng, i):
    slide = clip(CARDS + f"card-shove-{i % 4 + 1}", seconds=0.16, above=300)
    grip = strike(rng, box(rng, rng.uniform(290, 360), 0.05), push(2.4), 0.07)
    fibre = rub(rng, 0.1, lambda w: np.sin(np.pi * w), 3200, 4200)
    return mix((slide, -3), (grip, -4), (through(fibre, response(rng, box(rng, 380, 0.02), 0.03)), -7, 0.015))


@sound("take_bag", "hands", variants=5, level=-23.5)
def take_bag(rng, i):
    real = clip(_from([BITS + "Plastic/Plastic_07", BITS + "Plastic/Plastic_08", BITS + "Paper & Stationery/Stationery_42", BITS + "Plastic/Plastic_10", BITS + "Paper & Stationery/Stationery_41"], i), seconds=0.22, above=450, below=20)
    foil = crackle(rng, 0.17, lambda w: 900 * np.sin(np.pi * np.sqrt(w)), 0.9, 0.001, 3300)
    grip = strike(rng, box(rng, 210, 0.05), push(3), 0.06)
    return mix((low(shape(real, [(0, 0.4), (0.03, 1), (0.22, 0.3)]), 8000), -2), (foil, -4), (grip, -5))


@sound("sweep_tin", "hands", variants=4, level=-23)
def sweep_tin(rng, i):
    """Facing up: a whole row slides forward on the board and closes up, tin by tin."""
    return _sweep(rng, tin(rng, rng.uniform(620, 740), 0.09), lambda: tin(rng, rng.uniform(900, 1500), 0.08), 0.4, 5200, 2600, -7)


@sound("sweep_glass", "hands", variants=4, level=-23)
def sweep_glass(rng, i):
    return _sweep(rng, jar(rng, rng.uniform(1000, 1250), 0.08), lambda: jar(rng, rng.uniform(1500, 2500), 0.12), 0.3, 6500, 1900, -8)


@sound("sweep_card", "hands", variants=4, level=-23)
def sweep_card(rng, i):
    real = clip(CARDS + f"card-shove-{i % 4 + 1}", seconds=0.3, above=250)
    made = _sweep(rng, box(rng, rng.uniform(260, 320), 0.035), lambda: box(rng, rng.uniform(240, 420), 0.05), 0.75, 3600, 3400, -5)
    return mix((made, 0), (real, -7, 0.05))


@sound("sweep_bag", "hands", variants=4, level=-23)
def sweep_bag(rng, i):
    foil = crackle(rng, 0.36, lambda w: 520 * np.sin(np.pi * w) ** 0.7, 1.2, 0.001, 3400)
    made = _sweep(rng, box(rng, rng.uniform(190, 230), 0.03), lambda: box(rng, rng.uniform(170, 260), 0.05), 1.6, 3000, 2600, -5)
    real = clip(BITS + f"Plastic/Plastic_{_from(['12', '06', '10', '03'], i)}", seconds=0.36, above=600, below=24)
    return mix((made, 0), (foil, -7, 0.01), (real, -8))


def _sweep(rng, thing, neighbour, contact: float, dull: float, rough: float, knocks: float):
    length = rng.uniform(0.3, 0.36)
    phase = rng.random()

    def pace(w):
        # They do not glide: they catch, let go and catch again.
        return np.sin(np.pi * np.clip(w * 0.98 + 0.02, 0, 1)) ** 0.5 * (0.62 + 0.38 * np.sin(2 * np.pi * (4.3 * w + phase)))

    slide = strike(rng, thing.times(ring=0.6) + board(rng, 210, 0.035).times(db=-5), rub(rng, length, pace, rough * 0.6, dull), 0.08)
    layers = [(bell(high(slide, 170), 2600, -3, 0.8), -4)]
    # They run into each other, ever closer together, and the front one stops at the edge.
    at = 0.002
    for k in range(6):
        layers.append((strike(rng, neighbour(), settle(rng, contact, 2, 0.008, 6), 0.12), knocks + 6 - rng.uniform(0, 6), at))
        at += rng.uniform(0.045, 0.085) * (1 - 0.09 * k)
    layers.append((strike(rng, board(rng, 185, 0.06), settle(rng, 1.8, 2, 0.02, 7), 0.1), -5, length - 0.02))
    return through(mix(*layers), shelf_air(rng, 0.05, -17))
