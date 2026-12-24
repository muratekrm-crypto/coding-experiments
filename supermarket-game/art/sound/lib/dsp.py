"""Cutting, filtering, shaping and putting together. Sounds are mono arrays of floats at 44.1 kHz."""

from __future__ import annotations

import numpy as np
from scipy import signal

from .measure import RATE, gain


def samples(seconds: float) -> int:
    return max(0, round(seconds * RATE))


def _filter(x, kind, f, order):
    return signal.sosfilt(signal.butter(order, f, kind, fs=RATE, output="sos"), x)


def high(x, f: float, order: int = 2):
    """Takes away what lies below `f`."""
    return _filter(x, "highpass", f, order)


def low(x, f: float, order: int = 2):
    return _filter(x, "lowpass", min(f, RATE * 0.48), order)


def band(x, a: float, b: float, order: int = 2):
    return high(low(x, b, order), a, order)


def bell(x, f: float, db: float, q: float = 1.0):
    """Lifts or lowers a region around `f`."""
    a, w = 10 ** (db / 40), 2 * np.pi * f / RATE
    alpha = np.sin(w) / (2 * q)
    b = np.array([1 + alpha * a, -2 * np.cos(w), 1 - alpha * a])
    a_ = np.array([1 + alpha / a, -2 * np.cos(w), 1 - alpha / a])
    return signal.lfilter(b / a_[0], a_ / a_[0], x)


def shelf(x, f: float, db: float):
    """Lifts or lowers everything above `f`."""
    upper = x - signal.sosfilt(signal.butter(1, f, "lowpass", fs=RATE, output="sos"), x)
    return x + upper * (gain(db) - 1)


def tilt(x, per_octave: float, around: float = 1000.0):
    """Darker (below 0) or brighter by so many dB per octave."""
    size = len(x) + 4096
    f = np.maximum(np.fft.rfftfreq(size, 1 / RATE), 20)
    return np.fft.irfft(np.fft.rfft(x, size) * (f / around) ** (per_octave / 6.0206), size)[: len(x)]


def through(x, response):
    """What comes out of a body when `x` goes in. As long as both together."""
    return signal.fftconvolve(x, response)


def speed(x, factor: float):
    """Played faster and higher (above 1), or slower and lower."""
    if abs(factor - 1) < 1e-6:
        return x
    x = np.asarray(x, float)
    if factor > 1:
        x = low(x, RATE * 0.45 / factor, 6)
    at = np.arange(0, len(x) - 1, factor)
    # Cubic interpolation between four neighbours.
    i = at.astype(int)
    t = at - i
    padded = np.pad(x, (1, 3), "edge")
    a, b, c, d = (padded[i + k] for k in range(4))
    return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))


def fade(x, start: float = 0.0005, end: float = 0.01):
    x = np.array(x, float)
    a, b = min(samples(start), len(x)), min(samples(end), len(x))
    if a:
        x[:a] *= 0.5 - 0.5 * np.cos(np.pi * np.arange(a) / a)
    if b:
        x[-b:] *= 0.5 + 0.5 * np.cos(np.pi * (np.arange(b) + 1) / b)
    return x


def decay(x, seconds: float, hold: float = 0.0):
    """Lets it die away: 60 dB down `seconds` after `hold`."""
    t = np.maximum(np.arange(len(x)) / RATE - hold, 0)
    return x * np.exp(-6.91 * t / seconds)


def shape(x, points):
    """Volume over time: [(seconds, factor), …], straight lines between them."""
    t, v = zip(*points)
    return x * np.interp(np.arange(len(x)) / RATE, t, v)


def attack_at(x, below: float = 14.0) -> int:
    """Sample at which the first real contact begins."""
    size = samples(0.0005)
    envelope = np.sqrt(np.convolve(x**2, np.ones(size) / size, "same"))
    return max(0, int(np.argmax(envelope > envelope.max() * gain(-below))) - samples(0.0007))


def at_once(x):
    """Cloth and cords begin softly. What nobody can hear yet is cut away, or the sound would come late."""
    return x[attack_at(x, 17.0) :]


def norm(x, peak: float = 1.0):
    top = np.abs(x).max() if len(x) else 0
    return x * (peak / top) if top > 0 else x


def mix(*layers):
    """Adds sounds of different length. Each is (samples, dB) or (samples, dB, seconds of delay); normalised before."""
    parts = [(norm(np.asarray(layer[0], float)) * gain(layer[1]), samples(layer[2]) if len(layer) > 2 else 0) for layer in layers]
    out = np.zeros(max(len(x) + at for x, at in parts))
    for x, at in parts:
        out[at : at + len(x)] += x
    return out


def soft_clip(x, ceiling: float):
    """Bends peaks above two thirds of the ceiling round, so that they never pass it."""
    knee = ceiling * 0.66
    over = np.abs(x) - knee
    bent = knee + (ceiling - knee) * np.tanh(np.maximum(over, 0) / (ceiling - knee))
    return np.where(over > 0, np.sign(x) * bent, x)


def loop(x, cross: float):
    """Makes a loop: the last `cross` seconds flow into the first ones. For noise, which has no phase to match."""
    n = samples(cross)
    body, tail = np.array(x[:-n], float), x[-n:]
    way = np.sin(np.linspace(0, np.pi / 2, n))
    body[:n] = body[:n] * way + tail * way[::-1]
    return body


def around(x, f: float, seconds: float) -> float:
    """The frequency nearest to `f` that goes a whole number of times into a loop of this length."""
    return round(f * seconds) / seconds


def periodic_noise(rng, seconds: float, colour):
    """Noise that repeats without a seam, because it is made of whole waves. `colour(f)` gives the level in dB at f."""
    n = samples(seconds)
    f = np.fft.rfftfreq(n, 1 / RATE)
    level = np.zeros(len(f))
    level[1:] = gain(colour(f[1:]))
    wave = np.fft.irfft(level * np.exp(2j * np.pi * rng.random(len(f))), n)
    return norm(wave)


def periodic(rng, seconds: float, slowest: float, fastest: float, points: int = 24):
    """A smooth random course between −1 and 1 that repeats after `seconds`: swell, wobble, gusts. Frequencies in Hz."""
    t = np.arange(samples(seconds)) / RATE
    waves = np.unique(np.maximum(1, np.round(np.geomspace(slowest, fastest, points) * seconds)))
    out = sum(np.cos(2 * np.pi * (w * t / seconds + rng.random())) / np.sqrt(w) for w in waves)
    return norm(out)


def round_filter(x, response_in_db):
    """Filters a loop so that it stays one. `response_in_db(f)` gives the change at each frequency."""
    f = np.maximum(np.fft.rfftfreq(len(x), 1 / RATE), 1)
    return np.fft.irfft(np.fft.rfft(x) * gain(response_in_db(f)), len(x))
