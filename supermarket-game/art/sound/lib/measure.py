"""How loud, how long, how bright: numbers in place of ears.

Loudness follows ITU-R BS.1770 (the weighting behind LUFS). That standard averages over 400 ms or more, which says
little about a tick of 60 ms, so one-shots are measured like with a sound level meter set to "fast": the K-weighted
level with a time constant of 125 ms, at its loudest moment. For a steady sound both give the same number.
"""

from __future__ import annotations

import numpy as np
from scipy import signal

RATE = 44100
#: Time constant of a sound level meter set to "fast", in seconds.
FAST = 0.125
SILENCE = -120.0


def db(value):
    return 20 * np.log10(np.maximum(np.abs(value), 1e-6))


def gain(decibels):
    return 10 ** (np.asarray(decibels) / 20)


def _k_weighting(rate: int):
    """The two filters of BS.1770, worked out for any sample rate."""
    f, g, q = 1681.974450955533, 3.999843853973347, 0.7071752369554196
    k, vh = np.tan(np.pi * f / rate), 10 ** (g / 20)
    vb = vh**0.4996667741545416
    a0 = 1 + k / q + k * k
    shelf = [(vh + vb * k / q + k * k) / a0, 2 * (k * k - vh) / a0, (vh - vb * k / q + k * k) / a0, 1, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0]
    f, q = 38.13547087602444, 0.5003270373238773
    k = np.tan(np.pi * f / rate)
    a0 = 1 + k / q + k * k
    high = [1, -2, 1, 1, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0]
    return np.array([shelf, high])


def weighted(x, rate: int = RATE):
    return signal.sosfilt(_k_weighting(rate), x, axis=0)


def _to_lufs(power):
    return -0.691 + 10 * np.log10(np.maximum(power, 1e-12))


def fast_level(x, rate: int = RATE):
    """The needle of the meter, one value per sample. Channels are added up."""
    x = np.concatenate([np.atleast_2d(x.T).T, np.zeros((int(rate * 0.05), 1 if x.ndim == 1 else x.shape[1]))])
    power = (weighted(x, rate) ** 2).sum(axis=1)
    a = np.exp(-1 / (FAST * rate))
    return _to_lufs(signal.lfilter([1 - a], [1, -a], power))


def loudest(x, rate: int = RATE) -> float:
    return float(fast_level(x, rate).max())


def integrated(x, rate: int = RATE) -> float:
    """LUFS over everything, with the gates of BS.1770. For loops, scenes and music."""
    x = np.atleast_2d(x.T).T
    power = (weighted(x, rate) ** 2).sum(axis=1)
    size, step = int(0.4 * rate), int(0.1 * rate)
    if len(power) < size:
        return float(_to_lufs(power.mean()))
    total = np.concatenate([[0.0], np.cumsum(power)])
    starts = np.arange(0, len(power) - size + 1, step)
    blocks = (total[starts + size] - total[starts]) / size
    blocks = blocks[_to_lufs(blocks) > -70]
    if not len(blocks):
        return SILENCE
    blocks = blocks[_to_lufs(blocks) > _to_lufs(blocks.mean()) - 10]
    return float(_to_lufs(blocks.mean()))


def true_peak(x, rate: int = RATE) -> float:
    """In dB below full scale, between the samples too."""
    if not len(x):
        return SILENCE
    return float(db(np.abs(signal.resample_poly(x, 4, 1, axis=0)).max()))


def onset(x, rate: int = RATE, below: float = 20.0) -> float:
    """Seconds until the sound is there: when its envelope first comes within `below` dB of its highest point."""
    size = max(1, int(rate * 0.001))
    envelope = np.sqrt(np.convolve(np.asarray(x, float) ** 2, np.ones(size) / size, "same"))
    top = envelope.max()
    return float(np.argmax(envelope > top * gain(-below)) / rate) if top > 0 else 0.0


def length(x, rate: int = RATE, below: float = 40.0) -> float:
    """Seconds until it has fallen for good `below` dB under its highest point."""
    size = max(1, int(rate * 0.005))
    envelope = np.sqrt(np.convolve(np.asarray(x, float) ** 2, np.ones(size) / size, "same"))
    loud = np.flatnonzero(envelope > envelope.max() * gain(-below))
    return float((loud[-1] + 1) / rate) if len(loud) else 0.0


def spectrum(x, rate: int = RATE):
    """Frequencies and power of the whole sound."""
    size = max(4096, len(x))
    power = np.abs(np.fft.rfft(np.asarray(x) * np.hanning(len(x)) if len(x) > 8192 else x, size)) ** 2
    return np.fft.rfftfreq(size, 1 / rate), power


def centroid(x, rate: int = RATE) -> float:
    """The middle of the spectrum in Hz: 500 is dull, 5000 is bright."""
    f, power = spectrum(x, rate)
    return float((f * power).sum() / max(power.sum(), 1e-20))


def flatness(x, rate: int = RATE) -> float:
    """0 for a few clean tones, towards 1 for noise; between 100 Hz and 12 kHz."""
    f, power = spectrum(x, rate)
    band = power[(f > 100) & (f < 12000)] + 1e-20
    return float(np.exp(np.log(band).mean()) / band.mean())


def bands(x, rate: int = RATE):
    """Level in 24 bands from 60 Hz to 16 kHz relative to the loudest one, in dB: the colour of a sound."""
    f, power = spectrum(x, rate)
    edges = np.geomspace(60, 16000, 25)
    levels = np.array([power[(f >= a) & (f < b)].sum() for a, b in zip(edges, edges[1:])])
    return np.maximum(10 * np.log10(np.maximum(levels, 1e-20) / max(levels.max(), 1e-20)), -60)


def features(x, size: int, rate: int = RATE):
    """What two variants are compared by: colour in bands, and the course of loudness in steps of 10 ms, both in dB."""
    x = np.pad(np.asarray(x, float), (0, max(0, size - len(x))))
    step = rate // 100
    course = np.sqrt((x[: len(x) // step * step].reshape(-1, step) ** 2).mean(axis=1) + 1e-12)
    return bands(x, rate), db(course)


def apart(a, b) -> float:
    """How different two variants are, in dB, from their features()."""
    top = max(a[1].max(), b[1].max())
    form = np.abs(np.maximum(a[1] - top, -50) - np.maximum(b[1] - top, -50)).mean()
    return float((np.abs(a[0] - b[0]).mean() + form) / 2)


def difference(a, b, rate: int = RATE) -> float:
    size = max(len(a), len(b), rate // 10)
    return apart(features(a, size, rate), features(b, size, rate))


def pitch(x, rate: int = RATE, low: float = 80, high: float = 6000) -> float:
    """The strongest tone in Hz, between two frequencies, found by the highest peak of the spectrum."""
    size = 1 << 17
    power = np.abs(np.fft.rfft(np.asarray(x) * np.hanning(len(x)), size))
    f = np.fft.rfftfreq(size, 1 / rate)
    inside = (f >= low) & (f <= high)
    i = int(np.argmax(np.where(inside, power, 0)))
    a, b, c = np.log(power[i - 1 : i + 2] + 1e-20)
    return float((i + 0.5 * (a - c) / (a - 2 * b + c)) * rate / size)


def seam(x, rate: int = RATE) -> tuple[float, float]:
    """
    Of a loop: how far the step across the joint is above the usual step from sample to sample (1 is usual), and how
    many dB the colour of the 100 ms around the joint is further away from the colour most like it anywhere else in the
    loop than is usual. Not from the average: a loop may consist of ticks and silence.
    """
    steps = np.abs(np.diff(x))
    joint = abs(x[0] - x[-1]) / max(np.sqrt((steps**2).mean()), 1e-9)
    part = int(rate * 0.1)
    around = np.concatenate([x[-part // 2 :], x[: part // 2]])
    pieces = [x[i : i + part] for i in range(0, len(x) - part, part)]
    colours = np.array([bands(p, rate) for p in pieces])
    away = [np.sort(np.abs(colours - each).mean(axis=1))[1] for each in colours]
    return float(joint), float(np.abs(colours - bands(around, rate)).mean(axis=1).min() - np.mean(away))
