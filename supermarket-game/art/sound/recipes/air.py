"""What is there when nothing happens: the fridge, the room, the sea at the end of the road, wind, gulls."""

from __future__ import annotations

import numpy as np

from lib.dsp import around, high, low, mix, norm, periodic, periodic_noise, round_filter, samples, speed, through, tilt
from lib.files import clip
from lib.measure import RATE, gain
from lib.recipe import sound
from lib.synth import body, noise, push, strike

GULL = "solo-seagull-sound-effects/Seagull%20"


def _slope(points):
    """A curve through (Hz, dB), straight between them on a scale of octaves."""
    f, db = zip(*points)
    return lambda x: np.interp(np.log2(np.maximum(x, 1)), np.log2(f), db)


FRIDGE = 6.0


@sound("fridge", "ambience", loop=FRIDGE, level=-32)
def fridge(rng, i):
    """An old compressor on rubber feet: mains hum, a slow beat between two nearly equal tones, a little gurgle of air."""
    t = np.arange(samples(FRIDGE)) / RATE
    breath = periodic(rng, FRIDGE, 1 / FRIDGE, 1.2, 8)
    out = np.zeros(len(t))
    for f, db, swing in [(50, -9, 0.1), (100, 0, 0.12), (100.67, -9, 0.1), (149, -13, 0.3), (200, -7, 0.2), (298, -13, 0.35), (300, -14, 0.3), (400, -19, 0.3), (497, -22, 0.4), (600, -25, 0.4), (742, -29, 0.5), (1000, -34, 0.5)]:
        f = around(t, f, FRIDGE)
        out += gain(db) * (1 + swing * np.roll(breath, int(rng.integers(len(t))))) * np.sin(2 * np.pi * f * t + rng.random() * 6.28)
    fan = periodic_noise(rng, FRIDGE, _slope([(40, -30), (120, -6), (300, 0), (900, -9), (2500, -24), (6000, -42), (16000, -70)]))
    fan *= 1 + 0.12 * np.sin(2 * np.pi * around(t, 24.2, FRIDGE) * t) + 0.2 * breath
    return norm(out) + fan * 0.5


ROOM = 11.0


@sound("room_tone", "ambience", loop=ROOM, level=-36)
def room_tone(rng, i):
    """The shop with nobody in it. One only notices it when it stops."""
    air = periodic_noise(rng, ROOM, _slope([(30, -22), (70, -4), (150, 0), (400, -9), (1200, -20), (4000, -34), (9000, -48), (18000, -70)]))
    slow = periodic(rng, ROOM, 1 / ROOM, 0.7, 7)
    # Pipes and beams: narrow bands that come and go.
    pipes = sum(periodic_noise(rng, ROOM, lambda f, c=c: -900 * np.log2(np.maximum(f, 1) / c) ** 2) * (0.5 + 0.5 * periodic(rng, ROOM, 1 / ROOM, 0.5, 5)) * gain(db) for c, db in [(118, -12), (236, -17), (381, -21)])
    return air * (1 + 0.15 * slow) + pipes


SEA = 23.0


@sound("sea", "ambience", loop=SEA, level=-33)
def sea(rng, i):
    """Two streets away. Long, unequal waves: each swells darkly, breaks brighter, and runs out hissing."""
    t = np.arange(samples(SEA)) / RATE
    out = periodic_noise(rng, SEA, _slope([(30, -14), (90, -2), (220, 0), (700, -8), (2000, -21), (6000, -40), (16000, -70)])) * 0.3
    at = 0.0
    for period, height in [(5.6, 1.0), (4.7, 0.62), (6.9, 1.12), (5.8, 0.78)]:
        way = (t - at) % SEA
        swell = np.clip(way / (period * 0.42), 0, 1) ** 2.2 * np.exp(-np.maximum(way - period * 0.42, 0) / (period * 0.2)) * height
        run = np.clip((way - period * 0.3) / (period * 0.2), 0, 1) ** 1.5 * np.exp(-np.maximum(way - period * 0.5, 0) / (period * 0.33)) * height
        out += 0.9 * swell * periodic_noise(rng, SEA, _slope([(40, -16), (120, 0), (350, -2), (900, -11), (2500, -26), (8000, -50), (16000, -70)]))
        out += 0.42 * run * periodic_noise(rng, SEA, _slope([(150, -30), (500, -8), (1400, 0), (3200, -7), (7000, -21), (16000, -50)]))
        at += period
    return out


WIND = 17.0


@sound("wind", "ambience", loop=WIND, level=-34)
def wind(rng, i):
    """Along the shop fronts: gusts, and a wire or a gutter that hums a little when they are strong."""
    gusts = 0.5 + 0.5 * periodic(rng, WIND, 1 / WIND, 0.55, 9)
    low_part = periodic_noise(rng, WIND, _slope([(30, -12), (80, 0), (250, -4), (700, -15), (2000, -33), (8000, -60)]))
    high_part = periodic_noise(rng, WIND, _slope([(120, -30), (400, -6), (900, 0), (2200, -9), (5000, -24), (12000, -48)]))
    hum = sum(periodic_noise(rng, WIND, lambda f, c=c: -260 * np.log2(np.maximum(f, 1) / c) ** 2) for c in (412, 548))
    return low_part * (0.35 + 0.65 * gusts) + 0.5 * high_part * gusts**1.8 + 0.16 * hum * gusts**3


@sound("street", "ambience", loop=13.0, level=-34)
def street(rng, i):
    """The town behind the harbour: no single car, only that there are people."""
    far = periodic_noise(rng, 13.0, _slope([(30, -18), (90, -1), (200, 0), (500, -5), (1100, -13), (3000, -30), (9000, -55), (16000, -70)]))
    passing = 0.5 + 0.5 * periodic(rng, 13.0, 1 / 13.0, 0.3, 4)
    tyres = periodic_noise(rng, 13.0, _slope([(200, -20), (600, -3), (1000, 0), (1800, -8), (5000, -30), (16000, -60)]))
    return round_filter(far * (0.7 + 0.3 * passing) + 0.28 * tyres * passing**2.5, _slope([(20, -20), (45, 0), (16000, 0)]))


GULLS = [("Ambient%201", 0.0, 3.6, 0.92), ("Big%20Hit", 0.0, 3.9, 1.0), ("Ambient%202", 0.0, 1.5, 0.95), ("Death%202", 0.0, 1.7, 1.02), ("Hit%202", 0.0, 0.48, 0.9), ("Ambient%207", 0.05, 0.8, 0.85)]


@sound("gull", "ambience", variants=6, level=-31, tail=0.3)
def gull(rng, i):
    """Never near: over the roofs, with the front of the houses opposite answering late and softly."""
    name, start, length, pace = GULLS[i]
    call = speed(clip(GULL + name, start, length, above=620), pace)
    # The way through the air takes the brilliance.
    call = low(tilt(high(call, 700), -2.5), 5200)
    echo = np.zeros(samples(0.9))
    for at, db in [(0.0, 0), (0.118, -13), (0.171, -16), (0.263, -20), (0.39, -25)]:
        echo[samples(at)] += gain(db)
    tail = low(noise(rng, 0.9), 2400, 1) * np.exp(-6.91 * np.arange(samples(0.9)) / RATE / 0.85)
    echo += tail * gain(-13) / np.sqrt(np.sum(tail**2))
    return through(call, echo)


@sound("halyard", "ambience", variants=4, level=-34, tail=0.2)
def halyard(rng, i):
    """In the harbour a rope beats against a mast, somewhere."""
    mast = body(rng, (1, 2.76, 5.4, 8.9), rng.uniform(1180, 1260), 0.35, -4, 0.8, 0.01, 0.003)
    hits, at = [], 0.0
    for k in range(2 + i % 3):
        hits.append((strike(rng, mast, push(0.5), 0.4), rng.uniform(-6, 0), at))
        at += rng.uniform(0.28, 0.6)
    far = np.zeros(samples(0.6))
    far[0] = 1
    tail = low(noise(rng, 0.6), 2000, 1) * np.exp(-6.91 * np.arange(samples(0.6)) / RATE / 0.6)
    return low(through(mix(*hits), far + tail * gain(-10) / np.sqrt(np.sum(tail**2))), 3600)
