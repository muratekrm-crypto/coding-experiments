"""The interface: paper, pencil and rubber stamps on a wooden desk. One sound for each cue in src/ui/cues.ts."""

from __future__ import annotations

import numpy as np

from lib.dsp import band, decay, high, low, mix, norm, samples, shape, speed, through, tilt
from lib.files import clip
from lib.recipe import sound
from lib.synth import board, body, box, crackle, noise, push, rub, settle, shelf_air, strike

PENS = "202-more-sound-effects/Paper & Stationery/Stationery_"
CARDS = "54-casino-sound-effects-cards-dice-chips/"
FLIP = "book-flip-sounds/BookFlip"
PAPER = "various-paper-sound-effects/WAV/"
SWITCH = "51-ui-sound-effects-buttons-switches-and-clicks/switch"
TYPE = "typewriter-sounds/typewriter"


def _desk(rng, f: float, ring: float = 0.035):
    return board(rng, f, ring)


@sound("ui_press", "interface", variants=5, level=-28.5)
def ui_press(rng, i):
    """A fingertip on a card that lies on wood."""
    tap = strike(rng, _desk(rng, rng.uniform(300, 345)), settle(rng, 1.5, 2, 0.01, 8), 0.05)
    card = decay(clip(CARDS + f"card-place-{i % 4 + 1}", seconds=0.05, above=500), 0.04)
    return mix((tap, 0), (low(card, 6000), -6))


@sound("ui_press_main", "interface", variants=4, level=-27)
def ui_press_main(rng, i):
    """The one that counts: the same finger, a thicker card, and the desk below it."""
    tap = strike(rng, _desk(rng, rng.uniform(205, 235), 0.055), settle(rng, 1.8, 3, 0.022, 5), 0.08)
    click = decay(clip(SWITCH + ("10", "22", "17", "25")[i], seconds=0.045, above=500), 0.04)
    return through(mix((tap, 0), (tilt(click, -1), -5)), shelf_air(rng, 0.04, -20))


@sound("ui_refuse", "interface", variants=3, level=-28)
def ui_refuse(rng, i):
    """Two soft knocks with a knuckle. No buzzer: it is only not possible now."""
    felt = body(rng, (1, 1.5, 2.3, 3.4), rng.uniform(150, 162), 0.06, -5, 0.5, 0.03)
    knock = strike(rng, felt, push(4), 0.07)
    return mix((knock, 0), (knock, -3, 0.085))


def _flip(rng, i, f: float):
    real = decay(clip(SWITCH + ("7", "15", "28", "26")[i % 4], seconds=0.04, above=700), 0.035)
    tooth = strike(rng, body(rng, (1, 1.7, 2.6, 3.8), f, 0.03, -2, 0.5, 0.04), settle(rng, 0.7, 2, 0.012, 4), 0.045)
    return mix((tooth, 0), (tilt(real, -1.5), -4))


@sound("ui_flip_on", "interface", variants=4, level=-28.5)
def ui_flip_on(rng, i):
    """A tab or a paper switch turned over, up."""
    return _flip(rng, i, rng.uniform(960, 1010))


@sound("ui_flip_off", "interface", variants=4, level=-28.5)
def ui_flip_off(rng, i):
    """The same, down."""
    return _flip(rng, i + 1, rng.uniform(700, 740))


@sound("ui_step", "interface", variants=6, level=-29.5)
def ui_step(rng, i):
    """One notch of a number: a pencil that passes a ruler's edge. Fires quickly, so there is nearly nothing of it."""
    wood = strike(rng, body(rng, (1, 1.8, 2.9, 4.2), rng.uniform(1040, 1340), 0.02, -2.5, 0.4, 0.05), push(0.5), 0.03)
    return mix((wood, 0), (decay(band(noise(rng, 0.012), 1500, 6000), 0.008), -11))


@sound("ui_type", "interface", variants=6, level=-28.5)
def ui_type(rng, i):
    """An old portable typewriter two rooms away."""
    real = decay(clip(TYPE + str(i % 6 + 1), seconds=0.07, above=250), 0.06)
    return mix((low(real, 3400), 0), (strike(rng, _desk(rng, 260, 0.03), push(1.4), 0.04), -3))


@sound("ui_pick", "interface", variants=5, level=-29)
def ui_pick(rng, i):
    """A pencil dot beside a line."""
    dot = strike(rng, _desk(rng, rng.uniform(400, 560), 0.025), push(0.9), 0.035)
    scratch = shape(band(noise(rng, 0.035), 2200, 7000), [(0, 0.4), (0.012, 1), (0.035, 0)])
    return mix((dot, 0), (scratch, -13, 0.004))


@sound("ui_open", "interface", variants=4, level=-27.5)
def ui_open(rng, i):
    """A sheet comes to lie on the desk: air under it first, then its edge."""
    real = clip((FLIP + "2", CARDS + "card-slide-1", FLIP + "9", CARDS + "card-slide-4")[i], seconds=0.2, above=300, below=18)
    air = shape(band(noise(rng, 0.16, -2), 300, 2200), [(0, 0.1), (0.1, 1), (0.16, 0)])
    edge = strike(rng, _desk(rng, 250, 0.04), push(3), 0.06)
    return mix((tilt(low(real, 7500), -1.5), 0), (air, -9), (edge, -4, 0.13))


@sound("ui_close", "interface", variants=4, level=-28)
def ui_close(rng, i):
    """It is taken away: quicker, lighter, no landing."""
    real = clip((CARDS + "card-slide-6", FLIP + "12", CARDS + "card-slide-2", FLIP + "8")[i], seconds=0.15, above=350, below=18)
    air = shape(band(noise(rng, 0.13, -2), 500, 3000), [(0, 1), (0.13, 0)])
    return mix((tilt(low(real, 7500), -1), 0), (air, -8))


@sound("ui_slip", "interface", variants=4, level=-28)
def ui_slip(rng, i):
    """A small slip is pushed over the desk to you."""
    real = clip(CARDS + f"card-slide-{(3, 5, 7, 8)[i]}", seconds=0.17, above=400, below=20)
    slide = shape(rub(rng, 0.13, lambda w: 1 - 0.7 * w, 4000, 4200), [(0, 0.2), (0.03, 1), (0.13, 0)])
    return decay(mix((tilt(low(real, 7000), -1.5), 0), (slide, -9)), 0.45)


@sound("ui_stamp", "interface", variants=3, level=-26.5)
def ui_stamp(rng, i):
    """A rubber stamp with a wooden handle: the desk takes the blow, the rubber lets go of the ink."""
    blow = strike(rng, _desk(rng, 118, 0.08) + box(rng, 190, 0.05), settle(rng, 2.6, 3, 0.02, 6), 0.11)
    real = decay(clip(PENS + ("17", "15", "20")[i], seconds=0.12, above=90), 0.12)
    ink = shape(band(noise(rng, 0.03), 1200, 5000), [(0, 1), (0.03, 0)])
    return through(mix((blow, 0), (low(real, 5000), -2), (ink, -17, 0.1)), shelf_air(rng, 0.05, -18))


@sound("ui_tear", "interface", variants=3, level=-27)
def ui_tear(rng, i):
    """Along the holes."""
    real = clip((PENS + "10", PAPER + "Paper Ripped - 1", PENS + "31")[i], seconds=0.2, above=400, below=18)
    snaps = crackle(rng, 0.16, 330, 0.5, 0.0008, 3000)
    return mix((tilt(low(real, 8000), -1.5), 0), (snaps, -8))


@sound("ui_print", "interface", variants=5, level=-29)
def ui_print(rng, i):
    """The till prints one line: a short row of needles, then the paper moves on a notch."""
    n = 11
    row = np.zeros(samples(0.055))
    for k in range(n):
        row[samples(0.0048 * k + rng.uniform(0, 0.0005))] = rng.uniform(0.7, 1.1)
    needles = strike(rng, body(rng, (1, 1.6, 2.4, 3.7, 5.2), 1350, 0.012, -3, 0.4, 0.05), through(row, push(0.35)), 0.02)
    feed = strike(rng, body(rng, (1, 1.7, 2.6), 760, 0.025, -4, 0.5, 0.04), push(0.8), 0.04)
    return mix((low(needles, 5200), 0), (feed, -3, 0.062), (high(noise(rng, 0.05), 1500) * np.linspace(0.2, 1, samples(0.05)), -24))


@sound("ui_write", "interface", variants=4, level=-28.5)
def ui_write(rng, i):
    """A few letters with a soft pencil."""
    out = np.zeros(samples(0.3))
    at = 0.0
    while at < 0.24:
        length = rng.uniform(0.025, 0.055)
        stroke = band(rub(rng, length, lambda w: np.sin(np.pi * w) ** 0.6, 6000, 6000), 1100, 5200)
        out[samples(at) : samples(at) + len(stroke)] += norm(stroke) * rng.uniform(0.5, 1)
        at += length + rng.uniform(0.008, 0.03)
    return mix((out, 0), (strike(rng, _desk(rng, 330, 0.02), low(out, 900), 0.03), -7))


@sound("camera", "interface", variants=2, level=-26.5)
def camera(rng, i):
    """The mirror goes up, the curtain runs, the spring winds back."""
    snap = strike(rng, body(rng, (1, 1.5, 2.3, 3.3, 4.6), 640, 0.035, -2, 0.5, 0.04), settle(rng, 0.6, 3, 0.02, 4), 0.05)
    real = clip(f"202-more-sound-effects/Camera/Camera_0{i + 1}", seconds=0.22, above=250) if i < 1 else speed(clip("202-more-sound-effects/Camera/Camera_01", seconds=0.22, above=250), 0.93)
    return through(mix((low(real, 7500), 0), (snap, -4)), shelf_air(rng, 0.05, -19))
