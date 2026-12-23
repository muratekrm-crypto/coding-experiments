"""The shop by itself: clock, radiator, floor, lamps, wood that works. All of it is only there when nothing else is."""

from __future__ import annotations

import numpy as np

from lib.dsp import band, decay, high, low, mix, norm, periodic, periodic_noise, samples, shape, through, tilt
from lib.files import clip
from lib.measure import RATE, gain
from lib.recipe import sound, stream
from lib.synth import board, body, box, floor, noise, push, settle, shelf_air, strike

from .feet import creak

MORE = "100-cc0-sfx-2/sfx100v2_"

CLOCK = 6.0


@sound("clock_tick", "ambience", loop=CLOCK, level=-35)
def clock_tick(rng, i):
    """The wall clock: tick and tock in a wooden case, eighty a minute. The tock is lower and comes a hair late."""
    n = samples(CLOCK)
    out = np.zeros(n)
    case = box(rng, 310, 0.075) + body(rng, (1, 1.6, 2.7, 3.9), 830, 0.035, -2).times(db=-3)
    wheel = body(rng, (1, 1.47, 2.2, 3.1), 2850, 0.022, -3)
    beats = 8
    for k in range(beats):
        tock = k % 2
        pallet = settle(rng, 0.35, 3, 0.02, 4)
        x = mix((strike(rng, case.times(0.82 if tock else 1.0), pallet, 0.09), 0), (strike(rng, wheel.times(0.86 if tock else 1.0), pallet, 0.03), -5 - 2 * tock))
        at = samples((k + 0.4) * CLOCK / beats + 0.014 * tock + rng.uniform(-0.001, 0.001))
        np.add.at(out, (at + np.arange(len(x))) % n, x * gain(rng.uniform(-1, 0) - 1.5 * tock))
    return out


@sound("radiator_tick", "ambience", variants=8, level=-33)
def radiator_tick(rng, i):
    """Warm water comes, the iron grows by a hair and lets go of its brackets: tick, and sometimes tick-tick."""
    rib = body(rng, (1, 1.38, 1.93, 2.6, 3.4, 4.7), rng.uniform(1150, 1900), 0.06, -2.2, 0.5, 0.04, 0.006)
    mass = body(rng, (1, 1.6, 2.4), rng.uniform(320, 430), 0.07, -4)
    layers = [(strike(rng, rib, push(0.3), 0.08), 0), (strike(rng, mass, push(0.8), 0.08), -6)]
    if i % 3 == 0:
        layers.append((strike(rng, rib.times(1.03), push(0.3), 0.08), rng.uniform(-9, -4), rng.uniform(0.07, 0.19)))
    return through(mix(*layers), shelf_air(rng, 0.09, -14))


@sound("pipe_knock", "ambience", variants=4, level=-33)
def pipe_knock(rng, i):
    """The long pipe along the skirting moves in its clamp, further away and lower than the radiator."""
    pipe = body(rng, (1, 2.71, 5.2, 8.4), rng.uniform(270, 340), 0.16, -3, 0.6, 0.03, 0.005)
    hits = [(strike(rng, pipe + board(rng, 190, 0.05).times(db=-3), settle(rng, 1.0, 2, 0.02, 7), 0.18), -4 * k, 0.21 * k + rng.uniform(0, 0.05)) for k in range(1 + i % 3)]
    return low(through(mix(*hits), shelf_air(rng, 0.12, -12)), 3400)


@sound("board_creak", "room", variants=6, level=-26)
def board_creak(rng, i):
    """
    One certain board between door and counter. It is always the same piece of wood, so all takes share its voice; only
    the foot differs. Down it goes with a groan, up again with a small click.
    """
    same = stream("board_creak", 1000)
    wood = body(same, (1, 1.31, 1.74, 2.3, 2.92, 3.7, 4.8, 6.1, 7.9), 318, 0.032, -2.0, 0.35, 0.05)
    length = rng.uniform(0.17, 0.27)
    top = rng.uniform(165, 225)
    down = creak(rng, length, (48, top, top * 0.8, 70), wood, 0.1)
    up = creak(rng, 0.07, (120, 60), wood.times(1.12), 0.2)
    nail = strike(rng, board(rng, 210, 0.05), push(2.2), 0.07)
    return through(mix((down, 0), (up, -9, length + rng.uniform(0.1, 0.16)), (nail, -8)), shelf_air(rng, 0.06, -17))


@sound("wood_settle", "ambience", variants=6, level=-32.5)
def wood_settle(rng, i):
    """The house at night: a beam lets go after a warm day. A crack, dry and short, and the room behind it."""
    beam = board(rng, rng.uniform(240, 420), 0.07) + floor(rng, rng.uniform(95, 125), 0.12).times(db=-5)
    hit = settle(rng, 0.6, 2, 0.01, 8)
    layers = [(strike(rng, beam, hit, 0.14), 0)]
    if i % 2:
        layers.append((creak(rng, 0.16, (40, 95, 30), board(rng, rng.uniform(300, 380), 0.03), 0.25), -6, 0.05))
    if i % 3 == 0:
        layers.append((strike(rng, beam.times(1.21), hit, 0.1), -8, rng.uniform(0.12, 0.3)))
    return through(mix(*layers), shelf_air(rng, 0.14, -11))


LAMP = 4.0


@sound("lamp_hum", "ambience", loop=LAMP, level=-36)
def lamp_hum(rng, i):
    """An old bulb in an enamel shade: the wire sings at a hundred, the shade picks what it likes."""
    t = np.arange(samples(LAMP)) / RATE
    breath = periodic(rng, LAMP, 0.25, 2, 6)
    parts = [(100, -4, 0.05), (200, 0, 0.08), (300, -5, 0.12), (400, -8, 0.15), (500, -13, 0.2), (600, -12, 0.25), (800, -20, 0.3), (900, -19, 0.3), (1200, -27, 0.4)]
    out = sum(gain(db) * (1 + swing * np.roll(breath, int(rng.integers(len(t))))) * np.sin(2 * np.pi * f * t + rng.random() * 6.28) for f, db, swing in parts)
    return norm(out)


@sound("pane", "ambience", variants=4, level=-33.5, tail=0.05)
def pane(rng, i):
    """A gust leans on the big window: the glass buzzes in its dry putty and is still again."""
    glass = body(rng, (1, 1.42, 1.9, 2.6, 3.3, 4.4, 5.7), rng.uniform(230, 270), 0.09, -2.5, 0.4, 0.04)
    length = rng.uniform(0.55, 0.85)
    buzz = creak(rng, length, (26, 44, 36, 22), glass, 0.22)
    lean = shape(band(noise(rng, length, -4), 90, 420), [(0, 0), (length * 0.4, 1), (length, 0)])
    return mix((buzz, 0), (lean, -2))
