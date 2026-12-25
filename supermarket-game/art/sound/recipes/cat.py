"""The cat of Lantern Street. Its voice is that of a real one (Kerzoven's cat, CC0); paws, tongue and claws are made here."""

from __future__ import annotations

import numpy as np

from lib.dsp import at_once, band, bell, decay, fade, high, low, loop, mix, norm, samples, tilt
from lib.files import clip
from lib.measure import RATE
from lib.recipe import sound
from lib.synth import GLASS, board, body, grains, noise, rub, settle, strike

PURR = "cat-purr-meow/cat_"
EARS = "cat-flapping-ears-sound/cat%20flap%20ears"


def glide(x, course):
    """Plays it at a pace that changes: `course` holds factors from the beginning to the end."""
    n = len(x)
    pace = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(course)), course)
    at = np.cumsum(pace)
    return np.interp(np.arange(0, at[-1] - at[0]), at - at[0], x)


# ---------------------------------------------------------------- its voice

@sound("cat_purr", "people", loop=5.0, level=-29)
def cat_purr(rng, i):
    """Two breaths, in and out. Most of it lies below what a small loudspeaker can do, so what is above is lifted: that is what
    one hears of it with the ear on the fur."""
    real = clip(PURR + "purractive_loop", start=2.56, seconds=5.1, above=42)
    # clip() fades out over its last third; here the loop does that
    real = real / np.maximum(_faded(5.1), 1e-3)
    return loop(norm(bell(tilt(real, 2.6, 160), 340, 4.0, 0.8)), 0.1)


def _faded(seconds):
    return fade(np.ones(samples(seconds)), 0.0003, seconds * 0.4)


def _call(name, start, seconds, above):
    real = clip(PURR + name, start=start, seconds=seconds, above=above)
    return norm(real)


@sound("cat_mrrp", "people", variants=4, level=-28)
def cat_mrrp(rng, i):
    """It says hello with its mouth shut: the voice rolls, goes up, and stops."""
    name, start, seconds, above, course = [
        ("mewfood", 0.045, 0.40, 380, (0.78, 0.86, 1.10)), ("softmew", 0.21, 0.38, 420, (0.86, 0.94, 1.04)),
        ("mewfood", 0.035, 0.44, 380, (0.68, 0.78, 1.02)), ("softmew", 0.235, 0.33, 420, (0.98, 1.04, 1.16)),
    ][i]
    real = glide(_call(name, start, seconds, above), course)
    t = np.arange(len(real)) / RATE
    share = t / t[-1]
    # some thirty beats a second, less and less of them
    roll = 0.5 + 0.5 * np.sin(2 * np.pi * (31 + 3 * rng.random()) * t + rng.uniform(1.1, 1.9))
    deep = 0.85 * np.clip(1.25 - 1.25 * share, 0, 1)
    voice = real * (1 - deep + deep * roll**1.5) * np.minimum(1, 0.3 + t / 0.012) * np.clip((1 - share) / 0.22, 0, 1)
    return mix((at_once(low(voice, 5200)), 0), (decay(noise(rng, 0.12, -4), 0.1), -34))


@sound("cat_meow", "people", variants=2, level=-27)
def cat_meow(rng, i):
    """Once a week."""
    if i == 0:
        return fade(high(_call("mewpurr", 0.03, 1.05, 420), 420, 3), 0.02, 0.35)
    return fade(at_once(high(glide(_call("mewpurr2", 0.35, 1.0, 420), (1.04, 1.0, 0.95)), 400, 3)), 0.004, 0.3)


# ---------------------------------------------------------------- tongue, claws, ears

@sound("cat_tongue", "people", variants=6, level=-32)
def cat_tongue(rng, i):
    """Small hooks go through the fur, once, and let go of it."""
    long = rng.uniform(0.13, 0.19)
    rasp = rub(rng, long, lambda w: np.sin(np.pi * (0.1 + 0.9 * w**0.8)) ** 0.6 * (0.65 + 0.35 * w), 1500, 7600)
    rasp = band(rasp, 1300, 7400) * (0.7 + 0.3 * np.sin(np.linspace(0, rng.uniform(26, 40), len(rasp))) ** 2)
    wet = decay(low(high(noise(rng, 0.03, -2), 700), 2600), 0.014)
    return mix((rasp, 0), (bell(noise(rng, long, -6), 520, 6, 1.2) * np.hanning(samples(long)), -13), (wet, -10, long * rng.uniform(0.86, 0.96)))


@sound("cat_scratch", "people", variants=5, level=-31)
def cat_scratch(rng, i):
    """One stroke of a hind paw behind the ear, on skin that gives."""
    long = rng.uniform(0.055, 0.075)
    claws = rub(rng, long, lambda w: np.sin(np.pi * w) ** 0.6, 1900, 6000)
    skin = strike(rng, body(rng, (1, 1.6, 2.3), rng.uniform(150, 190), 0.02, -5), settle(rng, 5, 1), 0.06)
    return mix((band(claws, 700, 6200), 0), (skin, -5))


@sound("cat_shake", "people", variants=3, level=-29.5)
def cat_shake(rng, i):
    """It shakes its head, and two ears of thin leather beat against it."""
    flap = high(clip(EARS, start=0.05, seconds=0.24, above=220), 220)
    parts, at = [], 0.0
    for k in range(3 + i % 2):
        parts.append((glide(flap, (rng.uniform(0.92, 1.12),) * 2), -1.5 * abs(k - 1), at))
        at += rng.uniform(0.085, 0.10)
    return mix(*parts)


# ---------------------------------------------------------------- paws

def _paw(rng, base, contact):
    """A cushion on a board: long contact, so nearly nothing above a few hundred hertz."""
    return strike(rng, board(rng, base, 0.045), settle(rng, contact, 2, 0.022, 10), 0.09)


@sound("cat_paw", "steps", variants=6, level=-33.5)
def cat_paw(rng, i):
    pad = _paw(rng, rng.uniform(190, 250), rng.uniform(4.0, 5.5))
    claw = decay(band(noise(rng, 0.012), 2200, 5200), 0.004)
    return mix((pad, 0), (low(noise(rng, 0.03, -3), 1400) * np.hanning(samples(0.03)), -20), (claw, -27 if i % 3 else -21, 0.004))


@sound("cat_land", "steps", variants=3, level=-29)
def cat_land(rng, i):
    """Front paws, hind paws, and the board says that it has nails."""
    first, second = _paw(rng, rng.uniform(150, 175), 5), _paw(rng, rng.uniform(125, 145), 6.5)
    late = rng.uniform(0.11, 0.15)
    creak = band(grains(rng, 0.09, lambda w: 260 * np.exp(-3 * w)), 420, 1900)
    return mix((first, -3), (_paw(rng, 185, 5), -6, 0.022), (second, 0, late), (_paw(rng, 150, 6), -4, late + 0.018), (norm(creak), -19, late + 0.05))


# ---------------------------------------------------------------- our hands

@sound("cat_stroke", "hands", variants=4, level=-24)
def cat_stroke(rng, i):
    """A palm along the fur, from the head to the tail."""
    long = rng.uniform(0.78, 0.95)
    hush = rub(rng, long, lambda w: np.minimum(1, 0.35 + w / 0.10) * np.clip((1 - w) / 0.35, 0, 1) * (0.75 + 0.25 * np.sin(3 * w + i)), 5200, 2300)
    return mix((band(hush, 160, 2600), 0), (low(noise(rng, long, -6), 420) * np.hanning(samples(long)), -12))


@sound("pane_tap", "hands", variants=3, level=-23.5)
def pane_tap(rng, i):
    """A finger tip on a large pane."""
    pane = body(rng, GLASS, rng.uniform(300, 340), 0.055, -3.4, 0.7, 0.03)
    nail = decay(band(noise(rng, 0.01), 1800, 6000), 0.003)
    return mix((strike(rng, pane, settle(rng, 1.6, 1), 0.2), 0), (nail, -17))
