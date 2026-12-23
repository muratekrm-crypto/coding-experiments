"""
Things that make a sound: struck, rubbed, crumpled, turning and humming. Every body is a set of modes (frequency, time to
fall by 60 dB, level); what touches it is a short push or a stream of tiny ones. A recorded click or scrape can push as
well, and usually should: that is where the life comes from.
"""

from __future__ import annotations

from typing import NamedTuple

import numpy as np

from .dsp import low, norm, samples, through, tilt
from .measure import RATE, gain


class Body(NamedTuple):
    f: np.ndarray
    #: Seconds until 60 dB down.
    ring: np.ndarray
    level: np.ndarray

    def __add__(self, other):  # type: ignore[override]
        return Body(*(np.concatenate(pair) for pair in zip(self, other)))

    def times(self, pitch: float = 1.0, ring: float = 1.0, db: float = 0.0) -> Body:
        return Body(self.f * pitch, self.ring * ring, self.level * gain(db))


def body(rng, ratios, base: float, ring: float, slope: float, ring_slope: float = 0.6, loose: float = 0.02, pairs: float = 0.0) -> Body:
    """
    Modes at `base` × `ratios`, never exactly (`loose`); `slope` in dB per octave above the base; higher modes ring
    shorter by the power `ring_slope`. `pairs`: nothing is perfectly round, so each mode splits in two this far apart.
    """
    ratios = np.asarray(ratios, float)
    f = base * ratios * np.exp(rng.normal(0, loose, len(ratios)) * (ratios > 1.0001))
    level = gain(slope * np.log2(np.maximum(ratios, 1e-3)) + rng.normal(0, 2.5, len(ratios)) * (ratios > 1.0001))
    rings = ring * np.maximum(ratios, 0.2) ** -ring_slope * np.exp(rng.normal(0, 0.15, len(ratios)))
    if pairs:
        split = 1 + pairs * rng.uniform(0.4, 1, len(f))
        f, rings, level = np.concatenate([f, f * split]), np.concatenate([rings, rings * 0.9]), np.concatenate([level, level * 0.6])
    keep = f < 18000
    return Body(f[keep], rings[keep], level[keep])


def response(rng, b: Body, seconds: float | None = None):
    """The sound of one ideal push."""
    seconds = seconds or float(min(b.ring.max() * 1.05, 6))
    t = np.arange(samples(seconds)) / RATE
    phase = rng.uniform(-0.6, 0.6, len(b.f))
    out = np.zeros(len(t))
    for f, ring, level, p in zip(b.f, b.ring, b.level, phase):
        out += level * np.exp(-6.91 * t / ring) * np.sin(2 * np.pi * f * t + p)
    out[: samples(0.0002)] *= np.linspace(0, 1, samples(0.0002))
    return out


def push(ms: float):
    """How a soft thing presses a hard one: the longer the contact, the duller the sound."""
    n = max(3, samples(ms / 1000))
    return norm(np.sin(np.pi * (np.arange(n) + 0.5) / n) ** 1.5)


def settle(rng, contact_ms: float, touches: int = 3, over: float = 0.016, softer: float = 7.0):
    """Nothing lands flat: first an edge, then the rest, each touch quicker and softer. `over` seconds, `softer` in dB."""
    out = np.zeros(samples(over) + samples(contact_ms / 1000) * 2 + 8)
    at, step = 0.0, over * 0.55
    for i in range(touches):
        p = push(contact_ms * rng.uniform(0.8, 1.25)) * gain(-softer * i * rng.uniform(0.7, 1.3))
        n = min(samples(at), len(out) - 1)
        out[n : n + len(p)] += p[: len(out) - n]
        at += step * rng.uniform(0.75, 1.25)
        step *= 0.62
    return out


def strike(rng, b: Body, excitation, seconds: float | None = None):
    return through(excitation, response(rng, b, seconds))


def noise(rng, seconds: float, per_octave: float = 0.0):
    """White noise, or coloured by so many dB per octave: −3 is pink."""
    x = rng.standard_normal(samples(seconds))
    return norm(tilt(x, per_octave)) if per_octave else norm(x)


def grains(rng, seconds: float, per_second, unevenness: float = 1.0):
    """
    Tiny pushes at random times: dust under a sole, fibres of cardboard, folds of paper. `per_second` is a number or a
    function of time (0 to 1 over the length); a high `unevenness` means few loud ones among many soft ones.
    """
    n = samples(seconds)
    way = np.linspace(0, 1, n)
    rate = per_second(way) if callable(per_second) else np.full(n, float(per_second))
    hits = np.flatnonzero(rng.random(n) < np.clip(rate / RATE, 0, 0.9))
    out = np.zeros(n)
    out[hits] = rng.choice([-1.0, 1.0], len(hits)) * np.exp(rng.normal(0, unevenness, len(hits)))
    return out


def rub(rng, seconds: float, pace, rough: float = 2500.0, dull: float = 5000.0):
    """
    Two surfaces sliding: many small catches whose number and brightness follow the pace. `pace` maps 0…1 to 0…1,
    `rough` is catches per second at full pace, `dull` the cut-off at full pace.
    """
    way = np.linspace(0, 1, samples(seconds))
    v = np.clip(pace(way), 0, 1)
    raw = grains(rng, seconds, lambda _: rough * v, 0.8) + 0.25 * rng.standard_normal(len(way)) * v
    # Two shades, blended by pace, in place of a filter that moves.
    slow, fast = low(raw, dull * 0.35), low(raw, dull)
    return norm((slow * (1 - v) + fast * v) * v**0.7)


def crackle(rng, seconds: float, per_second, unevenness: float = 1.3, ring: float = 0.0012, f: float = 3200.0):
    """Paper and foil: single snaps, each with its own tiny ring."""
    out = np.zeros(samples(seconds) + samples(0.02))
    hits = grains(rng, seconds, per_second, unevenness)
    for i in np.flatnonzero(hits):
        t = np.arange(samples(ring * 8 * rng.uniform(0.5, 1.6))) / RATE
        tone = f * np.exp(rng.normal(0, 0.55))
        snap = np.exp(-t / ring) * np.sin(2 * np.pi * min(tone, 15000) * t + rng.uniform(0, 6.28))
        out[i : i + len(snap)] += hits[i] * snap[: len(out) - i]
    return norm(out)


def tone(f, seconds: float, partials, phase: float = 0.0):
    """Harmonics that die away: `partials` is a list of (multiple, dB, seconds until 60 dB down). `f` may be a course."""
    n = samples(seconds)
    t = np.arange(n) / RATE
    course = 2 * np.pi * np.cumsum(np.broadcast_to(f, n)) / RATE
    return sum(gain(db) * np.exp(-6.91 * t / ring) * np.sin(course * k + phase * k) for k, db, ring in partials)


# ---------------------------------------------------------------- bodies one meets in a shop

#: A thin cylinder with something in it: close, uneven, none a multiple of another.
TIN = (1, 1.48, 1.83, 2.27, 2.61, 3.05, 3.62, 4.07, 4.72, 5.3, 6.15, 6.9, 7.7, 8.9, 10.2, 11.7, 13.1)
GLASS = (1, 1.62, 2.31, 2.78, 3.55, 4.33, 5.17, 6.24, 7.4, 8.85, 10.1)
#: Boards: many low modes close together.
BOARD = (1, 1.37, 1.72, 2.16, 2.55, 3.1, 3.66, 4.4, 5.2, 6.3, 7.5, 9.1, 11, 13.2, 16)
#: The air in a box and its sides.
BOX = (1, 1.55, 2.05, 2.7, 3.4, 4.35, 5.6, 7.1, 9.2)
#: A small cast bell: hum, prime, tierce, quint, nominal and what lies above.
BELL = (0.5, 1, 1.19, 1.51, 2, 2.62, 3.01, 4.02, 5.33, 6.72, 8.1)
COIN = (1, 1.73, 2.32, 2.96, 3.87, 4.6, 5.45, 6.5)


def board(rng, base: float = 165.0, ring: float = 0.085) -> Body:
    """A painted shelf board on brackets."""
    return body(rng, BOARD, base, ring, -3.2, 0.55, 0.05)


def floor(rng, base: float = 82.0, ring: float = 0.12) -> Body:
    """Floor boards over a hollow."""
    return body(rng, BOARD, base, ring, -5.0, 0.6, 0.06)


def box(rng, base: float = 130.0, ring: float = 0.075) -> Body:
    """An empty or half full carton."""
    return body(rng, BOX, base, ring, -4.5, 0.45, 0.06)


def shelf_air(rng, seconds: float = 0.05, db: float = -15.0):
    """The nearest hand's breadth of space: a few reflections from boards and neighbours, then a short dark tail."""
    n = samples(seconds)
    out = np.zeros(n)
    out[0] = 1
    for k in range(7):
        at = samples(rng.uniform(0.0007, 0.0095))
        out[at] += rng.choice([-1, 1]) * gain(-9 - 1.4 * k)
    tail = low(rng.standard_normal(n), 4800, 1) * np.exp(-6.91 * np.arange(n) / RATE / (seconds * 0.9))
    return out + tail * gain(db) / np.sqrt(np.sum(tail**2)) * 1.0
