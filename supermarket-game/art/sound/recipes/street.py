"""Lantern Street and what lies behind it: a bicycle, sparrows, the school bell, a ship that does not call here."""

from __future__ import annotations

import numpy as np

from lib.dsp import band, decay, high, low, mix, norm, periodic, periodic_noise, samples, shape, through, tilt
from lib.measure import RATE, gain
from lib.recipe import sound
from lib.synth import BELL, board, body, box, noise, push, settle, strike


def _far(rng, x, seconds: float, db: float, dull: float):
    """Across the roofs: the fronts answer late and softly."""
    n = samples(seconds)
    echo = np.zeros(n)
    for at, level in [(0.0, 0), (0.131, -12), (0.207, -15), (0.342, -19)]:
        if samples(at) < n:
            echo[samples(at)] += gain(level)
    tail = low(noise(rng, seconds), dull, 1) * np.exp(-6.91 * np.arange(n) / RATE / (seconds * 0.95))
    return through(x, echo + tail * gain(db) / np.sqrt(np.sum(tail**2)))


@sound("bicycle", "ambience", variants=2, level=-31, tail=0.4)
def bicycle(rng, i):
    """It rolls freely: the hub ticks like a small clock in a hurry, the tyres hum over the cobbles, a mudguard shakes."""
    length = 3.6
    n = samples(length)
    rate = rng.uniform(27, 34)
    hub = np.zeros(n)
    at = 0.0
    while at < length - 0.02:
        for late, level in ((0, 0), (0.0042, -7)):
            k = samples(at + late)
            click = push(0.12) * gain(level + rng.uniform(-2, 1))
            hub[k : k + len(click)] += click
        # It slows down a little, as everything does that rolls.
        at += (1 + 0.35 * at / length) / rate * np.exp(rng.normal(0, 0.012))
    ticks = strike(rng, body(rng, (1, 1.43, 2.05, 2.9), rng.uniform(3000, 3500), 0.012, -2, 0.4, 0.03), hub, 0.02)
    tyre = band(noise(rng, length, -3), 130, 1500) * (0.7 + 0.3 * np.interp(np.arange(n), np.linspace(0, n, 90), rng.random(90)))
    stones = np.zeros(n)
    k = 0.0
    while k < length - 0.1:
        stones[samples(k)] += np.exp(rng.normal(0, 0.5))
        k += rng.uniform(0.02, 0.055)
    guard = strike(rng, body(rng, (1, 1.6, 2.3, 3.3), 520, 0.05, -2, 0.4, 0.05), through(stones, push(1.2)), 0.06)
    out = mix((ticks, 0), (tyre, -12), (guard, -10))[:n]
    return shape(out, [(0, 0), (0.4, 1), (length - 0.6, 1), (length, 0)])


@sound("bicycle_bell", "ambience", variants=3, level=-31, tail=0.2)
def bicycle_bell(rng, i):
    """Trring: a thumb on the lever, twelve small blows on one steel cup."""
    cup = body(rng, (1, 2.41, 4.1, 5.9), rng.uniform(1850, 2050), 0.7, -3, 0.7, 0.01, 0.003)
    blows = np.zeros(samples(0.36))
    at = 0.0
    while at < 0.33:
        k = samples(at)
        p = push(0.3) * gain(rng.uniform(-3, 0))
        blows[k : k + len(p)] += p[: len(blows) - k]
        at += rng.uniform(0.026, 0.032)
    return strike(rng, cup, blows, 0.75)


@sound("ship", "ambience", variants=2, level=-32, tail=0.8)
def ship(rng, i):
    """Far out, a freighter gives one long note. It does not call at Ternsea."""
    length = (3.0, 2.3)[i]
    n = samples(length)
    t = np.arange(n) / RATE
    # Two horns that were never quite in tune, and air that takes its time.
    rise = np.clip(t / 0.35, 0, 1) ** 1.5 * np.clip((length - t) / 0.3, 0, 1)
    out = np.zeros(n)
    for f, level in ((110.0, 0), (146.6, -4)):
        course = 2 * np.pi * np.cumsum(f * (0.985 + 0.015 * np.clip(t / 0.5, 0, 1))) / RATE
        out += gain(level) * sum(gain(-2.6 * k) * np.sin(course * (k + 1) + rng.random() * 6) for k in range(9))
    breath = band(noise(rng, length), 150, 900) * 0.12
    return low(_far(rng, (norm(out) + breath) * rise, 2.6, -3, 700), 750, 1)


@sound("sparrows", "ambience", variants=5, level=-32.5, tail=0.15)
def sparrows(rng, i):
    """In the gutter opposite: a few of them, all talking, nobody listening."""
    layers = []
    voices = [rng.uniform(0.9, 1.12) for _ in range(2 + i % 2)]
    at = 0.0
    for _ in range(5 + i % 4):
        voice = voices[rng.integers(len(voices))]
        length = rng.uniform(0.055, 0.095)
        t = np.linspace(0, 1, samples(length))
        # Up quickly, down slowly, with a kink: a chirp and not a whistle.
        f = voice * np.interp(t, (0, 0.18, 0.55, 1), (3100, 4700 + rng.uniform(-300, 300), 3700, 2700 + rng.uniform(-200, 200)))
        course = 2 * np.pi * np.cumsum(f) / RATE
        rough = 1 + 0.35 * np.sin(2 * np.pi * rng.uniform(95, 140) * t * length)
        chirp = (np.sin(course) + 0.25 * np.sin(2 * course) + 0.1 * np.sin(3 * course)) * rough * np.interp(t, (0, 0.12, 0.5, 1), (0, 1, 0.7, 0))
        layers.append((chirp, rng.uniform(-9, 0), at))
        at += rng.uniform(0.13, 0.42)
    return low(_far(rng, mix(*layers), 0.5, -14, 5200), 7000, 1)


@sound("school_bell", "ambience", variants=2, level=-31.5, tail=0.4)
def school_bell(rng, i):
    """One stroke of the bell on the school roof, behind the houses."""
    bronze = body(rng, BELL, 587.3 * (1 + 0.001 * i), 2.6, -2.4, 0.9, 0.006, 0.0016)
    return low(_far(rng, strike(rng, bronze, push(1.3), 2.0), 0.9, -9, 1800), 2600, 1)
