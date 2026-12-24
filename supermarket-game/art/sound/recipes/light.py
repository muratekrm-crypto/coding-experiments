"""Light of one's own: a cord with a cork at its end, and tubes that have to think about it."""

from __future__ import annotations

import numpy as np

from lib.dsp import at_once, band, decay, low, mix, samples, through
from lib.files import clip
from lib.measure import RATE
from lib.recipe import sound
from lib.synth import body, box, push, rub, settle, shelf_air, strike


@sound("cord_pull", "room", variants=5, level=-23)
def cord_pull(rng, i):
    """The cord goes taut, up under the ceiling a little wheel gives way, tock, and lets go again. The cork swings free."""
    taut = band(rub(rng, 0.065, lambda w: 0.35 + 0.65 * w**1.5, 1400, 3800), 500, 3600)
    real = decay(clip(("100-cc0-sfx/switch_02", "100-cc0-sfx-2/sfx100v2_switch_02", "100-cc0-sfx/switch_01", "100-cc0-sfx-2/sfx100v2_switch_01", "100-cc0-sfx/switch_02")[i], seconds=0.07, above=250), 0.06)
    wheel = body(rng, (1, 1.55, 2.3, 3.4), rng.uniform(1250, 1500), 0.03, -2, 0.5, 0.04)
    rose = box(rng, rng.uniform(330, 390), 0.05)
    there = settle(rng, 0.6, 2, 0.012, 4)
    back = rng.uniform(0.13, 0.17)
    tock = mix((strike(rng, rose, there, 0.07), 0), (strike(rng, wheel, there, 0.05), -5), (real, -5))
    return at_once(through(mix((taut, -9), (tock, 0, 0.06), (strike(rng, wheel.times(0.9), push(0.4), 0.05), -10, 0.06 + back), (strike(rng, rose, push(1.2), 0.05), -11, 0.06 + back)), shelf_air(rng, 0.06, -17)))


@sound("tube_start", "room", variants=5, level=-26, tail=0.2)
def tube_start(rng, i):
    """The starter clicks, the gas catches and falls dark again, tink, tink-tink, and then it stays and the choke hums."""
    glass = body(rng, (1, 1.83, 2.7, 3.9), rng.uniform(2300, 2800), 0.09, -3, 0.5, 0.03, 0.004)
    ends, at = [], 0.0
    for k in range(3 + i % 2):
        ends.append(at)
        at += rng.uniform(0.09, 0.3) * (1 - 0.13 * k)
    n = samples(at + 0.75)
    t = np.arange(n) / RATE
    # Twice the frequency of the mains, and hard: iron plates, not a string.
    buzz = sum(a * np.sin(2 * np.pi * 100 * k * t + rng.random() * 6) for k, a in ((1, 0.8), (2, 0.6), (3, 0.7), (5, 0.45), (7, 0.32), (9, 0.2), (13, 0.12)))
    level = np.full(n, 0.0)
    for start in ends:
        a = samples(start)
        b = min(n, a + samples(rng.uniform(0.035, 0.06)))
        level[a:b] = np.linspace(1, 0.35, b - a)
    a = samples(ends[-1])
    level[a:] = np.interp(np.arange(n - a) / RATE, (0, 0.03, 0.2, n / RATE - ends[-1]), (1, 0.75, 0.3, 0))
    layers = [(low(buzz * low(level, 180, 1), 2600), -5)]
    for k, start in enumerate(ends):
        layers.append((strike(rng, glass.times(1 + 0.02 * k), push(0.16), 0.1), -1.5 * (k % 2) - (0 if k < len(ends) - 1 else -1), start + 0.004))
        layers.append((strike(rng, box(rng, 720, 0.02), push(0.5), 0.03), -10, start))
    return mix(*layers)
