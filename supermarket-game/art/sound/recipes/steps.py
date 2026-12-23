"""Footsteps and cleaning. Heard all day long: soft soles, little heel, nothing that wants attention."""

from __future__ import annotations

import numpy as np

from lib.dsp import band, bell, decay, high, low, mix, norm, shape, speed, through, tilt
from lib.files import clip
from lib.recipe import sound
from lib.synth import board, body, box, floor, grains, noise, push, rub, settle, shelf_air, strike

MORE = "100-cc0-sfx-2/sfx100v2_"
CLOTH = "202-more-sound-effects/Cloth/Cloth_"


def _from(names, i):
    return names[i % len(names)]


def _sole(rng, heel_ms: float, toe_ms: float, roll: float, dust: float, bright: float):
    """Heel, then the foot rolls, then the ball of the foot. What the floor makes of it comes later."""
    heel = settle(rng, heel_ms, 2, 0.02, 6)
    toe = settle(rng, toe_ms, 2, 0.02, 6)
    grit = shape(low(grains(rng, roll + 0.05, lambda w: dust * np.sin(np.pi * w) ** 0.7, 1.0), bright), [(0, 0.2), (roll, 1), (roll + 0.05, 0)])
    return heel, toe, grit


@sound("step_wood", "steps", variants=8)
def step_wood(rng, i):
    """Floor boards: a dull knock with a hollow under it. Every third one gives a little."""
    roll = rng.uniform(0.065, 0.09)
    heel, toe, grit = _sole(rng, 3.6, 5.0, roll, 900, 3800)
    planks = floor(rng, rng.uniform(88, 108), 0.09) + board(rng, rng.uniform(195, 250), 0.05).times(db=-3)
    real = decay(clip(MORE + f"footstep_wood_0{i % 4 + 1}", seconds=0.17, above=90), 0.16)
    if i > 3:
        real = speed(real, rng.uniform(1.1, 1.2))
    layers = [(strike(rng, planks, heel, 0.11), 0), (strike(rng, planks, toe, 0.09), -5, roll), (tilt(real, 1.2), -3), (high(grit, 500), -15)]
    if i % 3 == 2:
        creak = strike(rng, board(rng, 420, 0.03), rub(rng, 0.07, lambda w: np.sin(np.pi * w), 260, 2600), 0.04)
        layers.append((creak, -15, roll))
    return through(mix(*layers), shelf_air(rng, 0.05, -18))


@sound("step_terrazzo", "steps", variants=8)
def step_terrazzo(rng, i):
    """Polished stone: a clear, small tap, rubber that lets go."""
    roll = rng.uniform(0.06, 0.085)
    heel, toe, grit = _sole(rng, 1.7, 3.2, roll, 1500, 7000)
    slab = body(rng, (1, 1.43, 2.1, 2.8, 3.9, 5.2, 7.1), rng.uniform(270, 340), 0.028, -2.0, 0.35, 0.06)
    real = decay(clip(MORE + f"footstep_0{i % 2 + 1}", seconds=0.16, above=180), 0.13)
    real = speed(real, 1 + 0.05 * (i // 2))
    layers = [(strike(rng, slab, heel, 0.05), 0), (strike(rng, slab, toe, 0.05), -6, roll), (tilt(real, -1), -3), (high(grit, 900), -14)]
    return through(mix(*layers), shelf_air(rng, 0.07, -16))


@sound("step_pavement", "steps", variants=8)
def step_pavement(rng, i):
    """Concrete slabs by the sea: hardly a tone, a little sand."""
    roll = rng.uniform(0.07, 0.095)
    heel, toe, grit = _sole(rng, 2.2, 3.6, roll, 3600, 6500)
    slab = body(rng, (1, 1.6, 2.5, 3.8, 5.6), rng.uniform(190, 240), 0.02, -2.5, 0.3, 0.08)
    real = decay(clip(_from([MORE + "footstep_01", "80-cc0-rpg-sfx/stones_01", MORE + "footstep_02", "80-cc0-rpg-sfx/stones_02"], i), seconds=0.15, above=220), 0.12)
    real = speed(real, 0.92 + 0.05 * (i // 2))
    layers = [(strike(rng, slab, heel, 0.04), 0), (strike(rng, slab, toe, 0.04), -5, roll), (low(real, 6000), -7), (high(grit, 600), -5, 0.01)]
    return mix(*layers)


@sound("broom", "hands", variants=5, level=-23.5)
def broom(rng, i):
    """One stroke with the big broom: bristles bend, let go, and push a little dust ahead."""
    length = rng.uniform(0.36, 0.44)
    push_ = rub(rng, length, lambda w: np.sin(np.pi * (0.06 + 0.94 * w) ** 0.8) ** 0.7, 4200, 5200)
    hair = bell(high(push_, 400), 2300, 4, 0.6)
    dust = high(grains(rng, length, lambda w: 700 * w, 1.3), 2500)
    floor_ = strike(rng, floor(rng, 115, 0.05) + board(rng, 240, 0.03), rub(rng, length, lambda w: np.sin(np.pi * w) ** 0.8, 700, 1500), 0.05)
    return mix((hair, 0), (dust, -13), (floor_, -7))


@sound("mop", "hands", variants=4, level=-24)
def mop(rng, i):
    """Wet cotton over the floor: a soft hush with drops in it."""
    length = rng.uniform(0.42, 0.5)
    hush = rub(rng, length, lambda w: np.sin(np.pi * (0.05 + 0.95 * w)) ** 0.7, 5200, 2600)
    wet = shape(band(grains(rng, length, 1400, 1.0), 350, 1700), [(0, 0.6), (length * 0.4, 1), (length, 0.1)])
    drops = np.zeros(1)
    layers = [(hush, 0), (wet, -4), (drops, -60)]
    for _ in range(3):
        f = rng.uniform(650, 1250)
        n = int(0.022 * 44100)
        t = np.arange(n) / 44100
        blip = np.sin(2 * np.pi * (f * t + f * 7 * t**2)) * np.exp(-t / 0.006)
        layers.append((blip, -13 - rng.uniform(0, 5), rng.uniform(0.05, length - 0.05)))
    return mix(*layers)


@sound("cloth", "hands", variants=5, level=-24)
def cloth(rng, i):
    """A cloth goes round once on a painted board. At the end it squeaks clean, but only just."""
    length = rng.uniform(0.26, 0.34)
    wipe = rub(rng, length, lambda w: 0.35 + 0.65 * np.abs(np.sin(np.pi * (w * 1.6 + 0.1))), 6000, 3600)
    wipe = shape(wipe, [(0, 0.3), (0.05, 1), (length * 0.8, 0.8), (length, 0)])
    real = clip(CLOTH + _from(["04", "05", "07", "01", "06"], i), seconds=length, above=250)
    under = strike(rng, board(rng, 260, 0.03), low(wipe, 1800), 0.04)
    return mix((high(wipe, 300), 0), (low(real, 5000), -4), (under, -7))


@sound("rustle", "steps", variants=5, level=-32)
def rustle(rng, i):
    """Sleeve and apron, when somebody turns or bends."""
    real = clip(CLOTH + _from(["04", "05", "07", "01", "06"], i), seconds=0.24, above=250)
    soft = shape(band(noise(rng, 0.24, -2), 400, 2600), [(0, 0), (0.08, 1), (0.24, 0)])
    return mix((low(real, 4500), 0), (soft, -6))


@sound("knock", "room", variants=2, level=-23)
def knock(rng, i):
    """Delivery at the back door: three knuckles on wood."""
    door = board(rng, 175, 0.07) + box(rng, 120, 0.09).times(db=-2)
    blows = [(strike(rng, door, settle(rng, 1.7, 2, 0.01, 8), 0.12), -1.5 * (k == 1) + rng.uniform(-1, 1), at) for k, at in enumerate((0, 0.17 + 0.01 * i, 0.33 + 0.015 * i))]
    real = decay(clip("75-cc0-breaking-falling-hit-sfx/bfh1_wood_hit_01", seconds=0.1, above=150), 0.09)
    return through(mix(*blows, *((real, -9, at) for _, _, at in blows)), shelf_air(rng, 0.09, -15))
