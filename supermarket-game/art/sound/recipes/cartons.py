"""Cartons: carried, opened, put down, pushed, stamped flat. Corrugated board is dull and hollow, and never quite quiet."""

from __future__ import annotations

import numpy as np

from lib.dsp import band, decay, low, mix, norm, shape, speed, through, tilt
from lib.files import clip
from lib.recipe import sound
from lib.synth import box, crackle, floor, grains, noise, push, response, rub, settle, shelf_air, strike

HITS = "75-cc0-breaking-falling-hit-sfx/bfh1_"
MORE = "100-cc0-sfx-2/sfx100v2_"
BITS = "202-more-sound-effects/"
PENS = BITS + "Paper & Stationery/Stationery_"
CARDS = "54-casino-sound-effects-cards-dice-chips/"
PAPER = "various-paper-sound-effects/WAV/"
CLOTH = "rpg-sound-pack/inventory/cloth"


def _from(names, i):
    return names[i % len(names)]


def fibres(rng, seconds: float, pace, density: float = 2600, dull: float = 4200):
    """Corrugated board bending or tearing: thousands of fibres, heard through the hollow of the box."""
    raw = grains(rng, seconds, lambda w: density * np.clip(pace(w), 0, 1), 1.2)
    return norm(low(through(raw, response(rng, box(rng, rng.uniform(420, 560), 0.012), 0.02)), dull))


@sound("carton_open", "hands", variants=4, level=-22)
def carton_open(rng, i):
    """The knife runs through the paper tape in one go, then the lid springs up."""
    cut = 0.2 + 0.03 * rng.random()
    fibre = band(grains(rng, cut, lambda w: 2200 + 3800 * w, 0.6), 900, 9000)
    real = clip(_from([PAPER + "Paper Ripped - 1", PENS + "12", PENS + "08", PENS + "05"], i), seconds=cut, above=350, below=20)
    run = shape(mix((tilt(fibre, -2), -3), (real, 0)), [(0, 0.6), (cut * 0.85, 1), (cut, 0.1)])
    in_box = through(run, response(rng, box(rng, 300, 0.03), 0.04))
    pop = strike(rng, box(rng, rng.uniform(135, 165), 0.09), settle(rng, 2.6, 3, 0.03, 4), 0.12)
    bend = fibres(rng, 0.12, lambda w: np.exp(-3 * w))
    point = strike(rng, box(rng, 330, 0.03), push(0.6), 0.04)
    return through(mix((point, -8), (run, -5), (in_box, -7), (pop, 0, cut - 0.01), (bend, -8, cut - 0.01)), shelf_air(rng, 0.05, -18))


@sound("carton_flap", "hands", variants=5, level=-23)
def carton_flap(rng, i):
    """One flap folded back: a crease that gives way, and a flat pat against the side."""
    crease = fibres(rng, 0.1, lambda w: np.sin(np.pi * w) ** 0.8)
    real = clip(CARDS + f"card-shove-{i % 4 + 1}", seconds=0.14, above=250)
    pat = strike(rng, box(rng, rng.uniform(185, 250), 0.06), settle(rng, 2.0, 2, 0.02, 6), 0.09)
    flat = decay(band(noise(rng, 0.05), 400, 3500), 0.03)
    return through(mix((crease, -6), (real, -7), (pat, 0, 0.075), (flat, -11, 0.075)), shelf_air(rng, 0.045, -18))


@sound("carton_take", "hands", variants=4, level=-23)
def carton_take(rng, i):
    """Two palms on the sides, then it leaves the floor."""
    palms = mix(*((strike(rng, box(rng, rng.uniform(150, 185), 0.05), push(5), 0.08), -3 * k, 0.028 * k) for k in range(2)))
    cloth = low(clip(_from([CLOTH, CLOTH + "-heavy", BITS + "Cloth/Cloth_05", BITS + "Cloth/Cloth_04"], i), seconds=0.2, above=120), 2200)
    scuff = fibres(rng, 0.12, lambda w: np.sin(np.pi * w))
    return mix((palms, 0), (decay(cloth, 0.25), -7, 0.02), (scuff, -10, 0.04))


@sound("carton_put", "hands", variants=5, level=-21.5)
def carton_put(rng, i):
    """Set down with care: one edge, then the rest, the floor answers, what is inside shifts a little."""
    hollow = strike(rng, box(rng, rng.uniform(105, 128), 0.1), settle(rng, 3.4, 3, 0.05, 4.5), 0.14)
    boards = strike(rng, floor(rng, rng.uniform(74, 88), 0.14), settle(rng, 6, 2, 0.04, 5), 0.18)
    real = clip(_from([MORE + "hit_01", HITS + "wood_hit_02", MORE + "wood_hit_02", HITS + "hit_08", HITS + "hit_01"], i), seconds=0.16, above=70)
    scuff = fibres(rng, 0.09, lambda w: np.exp(-4 * w))
    inside = low(decay(grains(rng, 0.14, lambda w: 260 * np.exp(-3 * w), 1.0), 0.12), 1500)
    slap = decay(band(noise(rng, 0.07), 350, 3200), 0.045)
    dry = mix((hollow, 0), (boards, -6), (tilt(low(decay(real, 0.16), 4500), 1.5), -2), (slap, -8), (scuff, -5), (inside, -13, 0.025))
    return through(dry, shelf_air(rng, 0.06, -17))


@sound("carton_slide", "hands", variants=4, level=-23)
def carton_slide(rng, i):
    """Pushed over floor boards with a knee."""
    length = rng.uniform(0.4, 0.5)
    phase = rng.random()

    def pace(w):
        return np.sin(np.pi * (0.04 + 0.96 * w)) ** 0.5 * (0.7 + 0.3 * np.sin(2 * np.pi * (3.3 * w + phase)))

    drag = rub(rng, length, pace, 3000, 2600)
    under = strike(rng, box(rng, rng.uniform(125, 150), 0.03) + floor(rng, 85, 0.05).times(db=-3), drag, 0.06)
    dust = shape(band(noise(rng, length), 1200, 5200), [(0, 0.3), (length * 0.4, 1), (length, 0)])
    real = clip(_from([PENS + "09", CLOTH + "-heavy", PENS + "06", PENS + "08"], i), seconds=length, above=200, below=20)
    knee = strike(rng, box(rng, 150, 0.06), push(4), 0.08)
    return through(mix((tilt(under, 1.5), 0), (dust, -13), (low(real, 3500), -8), (knee, -5)), shelf_air(rng, 0.05, -18))


@sound("carton_flat", "hands", variants=4, level=-21)
def carton_flat(rng, i):
    """Stamped flat in a third of a second: a boot, the sides give way with a crunch, the air is pushed out."""
    boot = strike(rng, floor(rng, rng.uniform(70, 80), 0.13) + box(rng, 118, 0.07), settle(rng, 5, 2, 0.05, 3), 0.16)
    crunch = shape(fibres(rng, 0.24, lambda w: np.exp(-2.2 * w), 5200, 5200), [(0, 1), (0.05, 0.7), (0.24, 0.1)])
    snaps = crackle(rng, 0.2, lambda w: 220 * np.exp(-2 * w), 1.0, 0.0016, 1500)
    name, start = _from([("1", None), ("2", None), ("2", 0.3), ("1", 0.35)], i)
    real = speed(clip(PAPER + f"Paper Crushed - {name}", start, 0.2, above=250), 0.72)
    air = shape(band(noise(rng, 0.2, -4), 150, 1800), [(0, 0.2), (0.04, 1), (0.2, 0)])
    slap = decay(band(noise(rng, 0.06), 300, 3000), 0.035)
    dry = mix((boot, 0), (crunch, -5, 0.012), (snaps, -9, 0.01), (low(real, 5000), -7, 0.01), (air, -9, 0.02), (slap, -6, 0.17))
    return through(dry, shelf_air(rng, 0.06, -17))


@sound("carton_tuck", "hands", variants=3, level=-24)
def carton_tuck(rng, i):
    """A flat carton goes under the arm to the others."""
    slide = clip(CARDS + f"card-shove-{i + 1}", seconds=0.2, above=200)
    cloth = low(clip(BITS + f"Cloth/Cloth_0{(5, 4, 7)[i]}", seconds=0.18, above=120), 1800)
    pat = strike(rng, box(rng, rng.uniform(210, 260), 0.045), push(3), 0.07)
    return mix((tilt(slide, -2), 0), (decay(cloth, 0.2), -6), (pat, -4, 0.09))


@sound("throw", "hands", variants=3, level=-23.5)
def throw(rng, i):
    """Sleeve and air. What it hits has a sound of its own."""
    whoosh = noise(rng, 0.24, -2)
    dark = shape(band(whoosh, 180, 700), [(0, 0), (0.09, 1), (0.24, 0)])
    bright = shape(band(whoosh, 600, 2400), [(0, 0), (0.12, 1), (0.2, 0)])
    cloth = low(clip(_from([CLOTH, BITS + "Cloth/Cloth_05", CLOTH + "-heavy"], i), seconds=0.16, above=150), 3000)
    return mix((dark, 0), (bright, -4), (cloth, -5))


@sound("cards_drop", "hands", variants=3, level=-22)
def cards_drop(rng, i):
    """A pack of flat cartons falls into the cage: a slap, a slither, wire that hums for a moment."""
    slap = strike(rng, box(rng, rng.uniform(165, 200), 0.06), settle(rng, 1.8, 3, 0.05, 4), 0.1)
    slide = clip(CARDS + f"card-shove-{i + 1}", seconds=0.25, above=200)
    wire = decay(low(clip(MORE + f"metal_hit_0{i % 2 + 1}", seconds=0.3, above=300), 4500), 0.25)
    return through(mix((slap, 0), (tilt(slide, -1.5), -5, 0.02), (wire, -17, 0.05)), shelf_air(rng, 0.05, -18))
