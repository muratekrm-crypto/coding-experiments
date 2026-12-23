"""One good room for everybody: a panelled hall of 9 × 7 × 3.4 m, two microphones in front of the band.
Early reflections are worked out for each player's own place, the tail is shared."""
from .config import SR
from . import dsp
from functools import lru_cache
import numpy as np
import scipy.signal as sg

SIZE = np.array([9.0, 7.0, 3.4]); MIC = np.array([4.5, 1.5, 1.55])


def place(pan, dist):
    """pan −1…1 is −50°…50°, dist in metres from the microphones."""
    a = pan * np.radians(50); return np.array([MIC[0] + np.sin(a) * dist, MIC[1] + np.cos(a) * dist, 1.15])


@lru_cache(200)
def early(pan, dist):
    """Reflections up to third order as a stereo response of 90 ms; the direct sound is not in it."""
    src = place(pan, dist); n = int(0.09 * SR); H = np.zeros((4, n, 2)); d0 = np.linalg.norm(src - MIC)
    for ix in range(-2, 3):
        for iy in range(-2, 3):
            for iz in range(-2, 3):
                order = abs(ix) + abs(iy) + abs(iz)
                if order == 0 or order > 3:
                    continue
                p = np.array([i * S + s if i % 2 == 0 else (i + 1) * S - s for i, S, s in zip((ix, iy, iz), SIZE, src)])
                v = p - MIC; r = np.linalg.norm(v); az = np.arctan2(v[0], abs(v[1]) + 1e-6)
                g = 0.74 ** order * d0 / r * (0.8 if v[1] < 0 else 1.0)
                x = np.sin(az); gl, gr = np.sqrt(0.5 * (1 - 0.8 * x)), np.sqrt(0.5 * (1 + 0.8 * x))
                for c, gg, off in ((0, gl, 0.085 * x), (1, gr, -0.085 * x)):
                    t = (r - d0 + off) / 343 * SR; i = int(t)
                    if 0 <= i < n - 1:
                        H[order, i, c] += g * gg * (1 - t + i); H[order, i + 1, c] += g * gg * (t - i)
    out = np.zeros((n, 2))
    for o, fc in ((1, 7500), (2, 5200), (3, 3600)):                 # wood swallows treble with every bounce
        out += dsp.eq(H[o], ("lp", fc, 0.55), ("hp", 110, 0.6))
    return out


@lru_cache(4)
def tail(rt=0.85, seed=11):
    r = np.random.default_rng(seed); n = int(1.6 * SR); t = np.arange(n) / SR; out = np.zeros((n, 2)); a = r.standard_normal((n, 2))
    m = a.mean(axis=1, keepdims=True)
    for f, k in ((90, 1.0), (180, 1.05), (360, 1.0), (720, .95), (1440, .86), (2880, .72), (5760, .5), (11520, .3)):
        c = 0.7 if f < 200 else 0.35 if f < 500 else 0.1                 # deep tones reach both ears alike
        x = a * np.sqrt(1 - c * c) + m * np.sqrt(2) * c; b = dsp.band(x, f / 1.414, min(f * 1.414, SR * .49), 2)
        out += b * np.exp(-6.91 * t / (rt * k))[:, None]
    ramp = np.clip((t - 0.014) / 0.035, 0, 1) ** 1.5; out *= ramp[:, None]
    return out / np.sqrt((out ** 2).sum(axis=0).mean())


def conv(x, h):
    return sg.oaconvolve(x, h, axes=0)[: len(x)]
