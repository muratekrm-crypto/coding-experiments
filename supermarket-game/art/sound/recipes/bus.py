"""The bus that comes along the coast road and stops round the corner. One does not see it, but one can set the clock by it."""

from __future__ import annotations

import numpy as np

from lib.dsp import band, high, low, mix, norm, samples, shape
from lib.measure import RATE
from lib.recipe import sound
from lib.synth import body, box, noise, push, settle, strike

from .street import _far


def _engine(rng, seconds: float, turns):
    """
    An old diesel under the floor: six cylinders, none like the others, each a dull knock in a long iron body. `turns`:
    [(seconds, knocks per second)].
    """
    n = samples(seconds)
    t = np.arange(n) / RATE
    rate = np.interp(t, *zip(*turns)) * (1 + 0.012 * np.interp(t, np.linspace(0, seconds, 40), rng.standard_normal(40)))
    turn = np.cumsum(rate) / RATE
    at = np.flatnonzero(np.diff(np.floor(turn)) > 0)
    cylinders = np.exp(rng.normal(0, 0.3, 6))
    pulses = np.zeros(n)
    pulses[at] = cylinders[np.arange(len(at)) % 6] * np.exp(rng.normal(0, 0.12, len(at)))
    block = body(rng, (1, 1.5, 2.2, 3.1, 4.3, 5.9, 8.2), 88, 0.07, -2.6, 0.45, 0.05)
    knock = body(rng, (1, 1.37, 1.9), 820, 0.02, -3, 0.4, 0.05)
    out = strike(rng, block, np.convolve(pulses, push(3.4))[:n], 0.09)[:n]
    hard = strike(rng, knock, np.convolve(pulses, push(0.6))[:n], 0.03)[:n]
    return norm(out) + 0.11 * norm(hard)


def _air(rng, seconds: float, bright: float):
    """What a valve lets go."""
    hiss = band(noise(rng, seconds, -1), 700, bright)
    return shape(hiss, [(0, 0), (0.012, 1), (seconds * 0.3, 0.45), (seconds, 0)])


def _doors(rng, opens: bool):
    """Two leaves fold, one a little after the other, and rattle in their rail."""
    leaf = box(rng, rng.uniform(140, 170), 0.09) + body(rng, (1, 1.6, 2.4, 3.3), 540, 0.05, -2, 0.4, 0.05).times(db=-7)
    late = rng.uniform(0.1, 0.16)
    thud = lambda: strike(rng, leaf, settle(rng, 2.2, 3, 0.05, 4), 0.12)
    return mix((_air(rng, 0.4, 3400), -6), (thud(), 0 if opens else -2, 0.3), (thud(), -3 if opens else 0, 0.3 + late))


@sound("bus", "ambience", variants=3, level=-31, tail=0.7)
def bus(rng, i):
    """It comes, brakes, sighs, opens; somebody gets on, or nobody; it shuts its doors and takes two gears to be gone."""
    comes, stands = (2.9, 2.6, 3.2)[i], (2.3, 1.7, 2.7)[i]
    goes = comes + stands + 0.55
    length = goes + 3.6
    n = samples(length)
    t = np.arange(n) / RATE
    idle = rng.uniform(21, 24)
    motor = _engine(rng, length, [(0, 47), (comes * 0.55, 39), (comes, idle), (goes - 0.15, idle), (goes + 0.9, 58), (goes + 1.15, 36), (goes + 2.7, 60), (length, 55)])
    motor = motor * np.interp(t, (0, comes * 0.7, comes, goes - 0.1, goes + 0.5, goes + 1.5, length), (0, 0.85, 0.42, 0.42, 1, 0.8, 0))
    tyres = band(noise(rng, length, -3), 110, 900) * np.interp(t, (0, comes * 0.6, comes, goes, goes + 1.8, length), (0, 1, 0, 0, 0.7, 0))
    # Old drums, once dry and once damp: a thin note that sinks as the wheels come to rest.
    m = samples(0.75)
    f = np.interp(np.linspace(0, 1, m), (0, 0.7, 1), (1, 0.985, 0.93)) * rng.uniform(980, 1150)
    drums = np.sin(2 * np.pi * np.cumsum(f) / RATE) * np.interp(np.linspace(0, 1, m), (0, 0.5, 0.9, 1), (0, 0.7, 1, 0)) * (0.6 + 0.4 * low(noise(rng, 0.75), 60)[:m])
    layers = [
        (motor, 0), (tyres, -8), (drums, (-19, -15, -24)[i], comes - 0.8), (_air(rng, 0.55, 5200), -5, comes + 0.05),
        (_doors(rng, True), -3, comes + 0.3), (_doors(rng, False), -3, goes - 0.95), (_air(rng, 0.3, 4200), -9, goes - 0.1),
    ]
    out = high(low(mix(*layers), 4200, 1), 65)
    return _far(rng, shape(out, [(0, 0), (0.5, 1), (length - 0.8, 0.7), (length, 0)]), 0.6, -11, 1500)
