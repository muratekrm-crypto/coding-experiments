"""Doors, bells, signs and lamps: what everybody in the room hears."""

from __future__ import annotations

import numpy as np

from lib.dsp import band, bell, decay, high, low, mix, norm, samples, shape, speed, through, tilt
from lib.files import clip
from lib.measure import RATE
from lib.recipe import sound
from lib.synth import BELL, board, body, box, floor, noise, push, rub, settle, shelf_air, strike

SFX = "100-cc0-sfx/"
MORE = "100-cc0-sfx-2/sfx100v2_"
KEYS = "202-more-sound-effects/Keys, Locks, Door/Key_Lock_Door_"
SWITCH = "51-ui-sound-effects-buttons-switches-and-clicks/switch"

#: So small and thin that the deep tones of a church bell are missing.
SMALL_BELL = (1, 1.98, 2.64, 3.01, 4.02, 5.21, 6.8)
#: The upper tone of a real bell in the recordings, in Hz.
REAL = 4548.0


def _ting(rng, f: float, ring: float, strokes):
    """A small brass bell on a spring. `strokes`: (seconds, dB, hardness of the clapper in ms)."""
    metal = body(rng, SMALL_BELL, f, ring, -0.8, 0.7, 0.006, 0.0018) + body(rng, BELL, f, ring * 0.6, -3, 0.75, 0.006).times(db=-14)
    layers = []
    for at, db, contact in strokes:
        layers.append((strike(rng, metal, push(contact), min(ring, 1.4)), db, at))
        real = speed(clip(SFX + "bell_03", 0.052, 0.55, above=900), f * 4.02 / REAL)
        layers.append((decay(real, ring * 0.6), db - 5, at))
    return mix(*layers)


@sound("bell_glad", "room", variants=4, level=-22, tail=0.12)
def bell_glad(rng, i):
    """Somebody comes in: the door pushes the bell on its spring, it says so three or four times and calms down."""
    strokes, at, db = [], 0.0, 0.0
    for k in range(3 + i % 2):
        strokes.append((at, db + rng.uniform(-1, 1), 0.2 + 0.05 * k))
        at += rng.uniform(0.085, 0.12) * (1 + 0.12 * k)
        db -= 2.6
    spring = decay(clip(KEYS + "30", seconds=0.1, above=700), 0.09)
    return through(mix((_ting(rng, 1396.9 * (1 + 0.0015 * i), 0.62, strokes), 0), (spring, -20)), shelf_air(rng, 0.08, -19))


@sound("bell_calm", "room", variants=4, level=-24, tail=0.12)
def bell_calm(rng, i):
    """The last customer leaves, the door falls to: one stroke, a soft second one, lower."""
    strokes = [(0.0, 0.0, 0.42), (rng.uniform(0.2, 0.25), -8, 0.5)]
    return through(low(_ting(rng, 1046.5 * (1 + 0.0015 * i), 0.95, strokes), 6500), shelf_air(rng, 0.08, -19))


@sound("door_open", "room", variants=4, level=-23)
def door_open(rng, i):
    """The shop door: handle, a sticky frame, and glass that trembles in the putty."""
    latch = clip(KEYS + ("03", "25", "48", "38")[i], seconds=0.16, above=140)
    unstick = strike(rng, box(rng, 145, 0.07) + board(rng, 250, 0.05).times(db=-4), settle(rng, 2.6, 3, 0.03, 4), 0.1)
    pane = strike(rng, body(rng, (1, 1.42, 1.9, 2.6, 3.3, 4.4), 330, 0.09, -2, 0.5, 0.04), settle(rng, 1.2, 4, 0.08, 4), 0.1)
    length = 0.3
    hinge = rub(rng, length, lambda w: np.sin(np.pi * (0.1 + 0.9 * w)) * 0.8, 900, 2200)
    air = shape(band(noise(rng, length, -4), 120, 900), [(0, 0), (0.12, 1), (length, 0)])
    return through(mix((latch, -3), (unstick, 0, 0.07), (pane, -11, 0.075), (strike(rng, board(rng, 310, 0.03), hinge, 0.04), -13, 0.1), (air, -10, 0.09)), shelf_air(rng, 0.08, -17))


@sound("door_close", "room", variants=4, level=-22)
def door_close(rng, i):
    """It falls into its frame, the pane answers, the latch has the last word."""
    real = decay(clip(SFX + ("door_close_03", "door_close_04", "door_close_01", "door_close_02")[i], seconds=0.3, above=70), 0.28)
    frame = strike(rng, floor(rng, 88, 0.12) + box(rng, 150, 0.08), settle(rng, 3, 3, 0.04, 5), 0.16)
    pane = strike(rng, body(rng, (1, 1.42, 1.9, 2.6, 3.3, 4.4), 345, 0.12, -1.5, 0.5, 0.04), settle(rng, 1.0, 4, 0.09, 4), 0.14)
    latch = decay(clip(KEYS + ("31", "23", "35", "38")[i], seconds=0.08, above=500), 0.07)
    return through(mix((tilt(real, 0.7), -1), (frame, -3), (pane, -10, 0.004), (latch, -9, 0.045)), shelf_air(rng, 0.09, -16))


@sound("sign_flip", "room", variants=3, level=-22.5)
def sign_flip(rng, i):
    """The card sign turns on its chain and pats against the glass."""
    chain = clip("202-more-sound-effects/Money/Money_" + ("19", "22", "24")[i], seconds=0.18, above=2200, below=20)
    card = strike(rng, box(rng, rng.uniform(300, 350), 0.04), settle(rng, 1.4, 3, 0.06, 5), 0.08)
    glass = strike(rng, body(rng, (1, 1.5, 2.1, 2.9, 3.9), 620, 0.06, -2, 0.5, 0.04), settle(rng, 0.8, 3, 0.06, 5), 0.08)
    swing = shape(band(noise(rng, 0.14, -2), 300, 1800), [(0, 0.1), (0.1, 1), (0.14, 0)])
    finger = strike(rng, box(rng, 420, 0.03), push(1), 0.04)
    return through(mix((finger, -8), (swing, -10), (chain, -13), (card, 0, 0.13), (glass, -6, 0.131)), shelf_air(rng, 0.06, -18))


def _switch(rng, i, deep: float):
    real = decay(clip((SFX + "switch_01", MORE + "switch_01", MORE + "switch_02")[i % 3], seconds=0.07, above=220), 0.06)
    toggle = strike(rng, body(rng, (1, 1.6, 2.3, 3.1, 4.4), 980 * deep, 0.035, -2, 0.5, 0.05), settle(rng, 0.5, 2, 0.012, 3), 0.05)
    plate = strike(rng, box(rng, 250 * deep, 0.045), push(1.6), 0.06)
    return through(mix((tilt(real, -1), 0), (toggle, -4), (plate, -3)), shelf_air(rng, 0.05, -18))


@sound("switch_on", "room", variants=3, level=-22.5)
def switch_on(rng, i):
    """A bakelite switch with a proper spring."""
    return _switch(rng, i, 1.0)


@sound("switch_off", "room", variants=3, level=-23)
def switch_off(rng, i):
    """The same switch on its way back."""
    return _switch(rng, i + 1, 0.82)


@sound("lamp_warm", "room", variants=3, level=-25.5, tail=0.2)
def lamp_warm(rng, i):
    """A lamp comes on: the wire hums for a moment, then the enamel shade ticks once or twice as it gets warm."""
    n = 0.85
    t = np.arange(samples(n)) / RATE
    hum = sum(a * np.sin(2 * np.pi * f * t + rng.random() * 6) for f, a in [(100, 1), (200, 0.5), (300, 0.42), (400, 0.2), (500, 0.22), (700, 0.1), (900, 0.05)])
    hum = shape(hum, [(0, 0.2), (0.04, 1), (0.3, 0.45), (n, 0)])
    shade = body(rng, (1, 1.42, 2.1, 2.9, 3.7, 5.0), rng.uniform(1500, 1900), 0.07, -2, 0.5, 0.03, 0.004)
    ticks = mix(*((strike(rng, shade, push(0.2), 0.08), -5 * k, 0.16 + 0.19 * k + 0.08 * rng.random()) for k in range(2 + i % 2)))
    return mix((hum, 0), (ticks, -4), (high(noise(rng, 0.05), 2500) * np.linspace(1, 0, samples(0.05)) ** 2, -21))


@sound("lights_on", "room", variants=2, level=-23, tail=0.2)
def lights_on(rng, i):
    """Morning, the main switch: a heavy lever, and every lamp in the shop finds its hum."""
    lever = strike(rng, box(rng, 160, 0.09) + body(rng, (1, 1.7, 2.6, 3.9), 620, 0.05, -2).times(db=-5), settle(rng, 1.6, 3, 0.03, 4), 0.12)
    real = decay(clip((SFX + "switch_02", SFX + "microwave_door_close")[i], seconds=0.16, above=120), 0.15)
    return mix((through(mix((lever, 0), (real, -3)), shelf_air(rng, 0.08, -16)), 0), (lamp_warm(rng, 2), -15, 0.03))


@sound("key_turn", "room", variants=2, level=-23)
def key_turn(rng, i):
    """The key, twice round. In the evening it means: done."""
    real = clip(KEYS + ("40", "36")[i], seconds=0.45, above=250)
    bolt = strike(rng, box(rng, 230, 0.06) + body(rng, (1, 1.6, 2.5, 3.7), 900, 0.04, -2).times(db=-6), settle(rng, 1.0, 2, 0.02, 5), 0.08)
    return through(mix((low(real, 9000), 0), (bolt, -3, 0.12), (bolt, -5, 0.33)), shelf_air(rng, 0.07, -17))


@sound("clock_strike", "room", variants=2, level=-25.5, tail=0.25)
def clock_strike(rng, i):
    """The wall clock at the full hour: a felt hammer on a coiled wire, far from any church."""
    wire = body(rng, (1, 2.02, 2.71, 3.6, 4.9, 6.3), 523.3, 1.5, -5, 0.8, 0.008, 0.002)
    knock = strike(rng, box(rng, 260, 0.05), push(2), 0.07)
    return through(mix((strike(rng, wire, push(1.1), 1.5), 0), (knock, -10)), shelf_air(rng, 0.09, -17))
