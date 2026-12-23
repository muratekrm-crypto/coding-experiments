"""The desk: every stem gets a place, a colour and a fader; then bus, tape and master."""
from .config import SR
from . import dsp, room
import numpy as np
import scipy.signal as sg


def loud(x):
    """Loudness of a stem where it plays (K-weighted, gated)."""
    return dsp.lufs(x)


class Desk:
    def __init__(self, total, wet=-15.0, rt=0.85):
        n = int(total * SR); self.n = n; self.dry = np.zeros((n, 2)); self.send = np.zeros(n); self.stems = {}; self.wet, self.rt = wet, rt; self.sends = {}

    def add(self, name, x, level=-24.0, pan=0.0, dist=2.6, eq=(), wet=0.0, early=-5.0, width=1.0, ref=None, ride=()):
        """level: loudness of the stem while it plays. wet: extra send in dB. ref: loudness to scale by, if measured elsewhere.
        ride: [(second, dB), …], the hand on the fader."""
        x = x[: self.n]; x = np.concatenate([x, np.zeros((self.n - len(x),) + x.shape[1:])]) if len(x) < self.n else x
        if eq:
            x = dsp.eq(x, *eq)
        g = 10 ** ((level - (loud(x) if ref is None else ref)) / 20); x = x * g
        if len(ride):
            t = np.arange(0, self.n + 441, 441); r = dsp.smooth(np.interp(t / SR, [a for a, _ in ride], [b for _, b in ride]), 31); x = (x.T * 10 ** (np.interp(np.arange(self.n), t, r) / 20)).T
        m = dsp.mono(x)
        a = (pan + 1) * np.pi / 4; pl, pr = np.cos(a), np.sin(a); delay = 0.00022 * pan * SR         # level and a little time
        if x.ndim == 2:
            s = (x[:, 0] - x[:, 1]) * 0.5 * width; L, R = m + s, m - s
        else:
            L = R = m
        i = np.arange(self.n)
        if abs(delay) > 0.3:
            L = dsp.warp(L, i - max(0.0, delay)) if delay > 0 else L; R = dsp.warp(R, i + min(0.0, delay)) if delay < 0 else R
        air = ("hs", 7000, 0.7, -0.6 * (dist - 1.5)); y = dsp.eq(np.stack([L * pl, R * pr], 1), air)
        y += room.conv(np.stack([m, m], 1), room.early(round(pan, 2), round(dist, 2))) * 10 ** (early / 20); y = self._even(m, y)
        self.stems[name] = y; w = m * 10 ** ((wet + 3.0 * (dist - 2.6)) / 20); self.send += w; self.sends[name] = w
        return self

    def _even(self, dry, wet):
        """Walls strengthen one tone and swallow the next. A player hears that and gives way; here a slow hand does it."""
        k = ("hs", 1600, 0.7, 4); d = dsp.rms_env(dsp.eq(dry, k), 0.12, 0.01) + 1e-9; w = np.sqrt(sum(dsp.rms_env(dsp.eq(wet[:, c], k), 0.12, 0.01) ** 2 for c in (0, 1))) + 1e-9
        top = np.percentile(d, 99); on = d ** 2 / (d ** 2 + (top * 0.06) ** 2); r = np.log(w / d); mean = (r * on * d).sum() / (on * d).sum(); g = np.clip(mean - r, -0.7, 0.7) * on
        return wet * dsp.upsample(np.exp(dsp.smooth(g, 9)), len(wet), 0.01)[:, None]

    def _tail(self, s):
        h = room.tail(self.rt); return room.conv(dsp.eq(np.stack([s, s], 1), ("hp", 180, 0.6), ("lp", 6500, 0.6)), h) * 10 ** (self.wet / 20) * 1.0

    def stem(self, name):
        """One instrument as it sits in the room (for the checks)."""
        return self.stems[name] + self._tail(self.sends[name])

    def sum(self):
        return sum(self.stems.values()) + self._tail(self.send)


def compress(x, thr=-20.0, ratio=1.7, att=0.03, rel=0.28, knee=8.0, key_hp=90):
    """Slow glue. Returns (sound, gain reduction in dB per 64 samples)."""
    k = dsp.eq(x, ("hp", key_hp)); p = (k ** 2).mean(axis=1); h = 64; m = len(p) // h; e = p[: m * h].reshape(m, h).mean(axis=1)
    l = 10 * np.log10(dsp.smooth(e, 11) + 1e-12); o = l - thr; g = np.where(o <= -knee / 2, 0, np.where(o >= knee / 2, o, (o + knee / 2) ** 2 / (2 * knee))) * (1 / ratio - 1)
    a, r = np.exp(-h / SR / att), np.exp(-h / SR / rel); y = np.zeros(m); s = 0.0
    for i in range(m):
        c = a if g[i] < s else r; s = c * s + (1 - c) * g[i]; y[i] = s
    G = np.interp(np.arange(len(x)), np.arange(m) * h, y)
    return x * (10 ** (G / 20))[:, None], y


def tape(x, drive=0.5, seed=9):
    """Quarter-inch at 38 cm/s: soft knee, a little second harmonic, rounded top, warm bottom, a hint of wow."""
    pre = dsp.eq(x, ("hs", 4200, 0.6, 3)); d = 0.6 + drive; k = 0.045
    y = np.tanh(pre * d + k) - np.tanh(k); y = y / d; y = dsp.eq(y, ("hs", 4200, 0.6, -3.0), ("pk", 78, 0.8, 0.9), ("lp", 17000, 0.65), ("hp", 26))
    r = np.random.default_rng(seed); n = len(x); t = np.arange(n) / SR; w = np.interp(t, np.arange(0, n / SR + 2, 0.35), dsp.smooth(r.standard_normal(int((n / SR + 2) / 0.35) + 1), 3))
    pos = np.arange(n) + (0.00011 * w + 0.000022 * np.sin(2 * np.pi * 6.1 * t)) * SR      # below two cents
    return np.stack([dsp.warp(y[:, c], pos) for c in (0, 1)], 1)


def limit(x, ceil=-2.3):
    """Only touches the last few peaks: 4 ms look-ahead on the oversampled level."""
    c = 10 ** (ceil / 20); up = np.abs(sg.resample_poly(x, 4, 1, axis=0)).max(axis=1); p = up[: len(x) * 4].reshape(-1, 4).max(axis=1)
    if p.max() <= c:
        return x, 0.0
    g = np.minimum(1, c / np.maximum(p, 1e-9)); n = int(0.004 * SR) | 1
    from scipy.ndimage import minimum_filter1d
    g = dsp.smooth(minimum_filter1d(g, 2 * n + 1), n); return x * g[:, None], float(dsp.db(g.min()))


def master(x, lufs, eq=(), drive=0.5, glue=(5.0, 1.7), ceil=-2.3):
    """glue: (dB of threshold below the piece's own loudness level, ratio)."""
    x = x * 10 ** ((-20 - dsp.lufs(x)) / 20)
    if eq:
        x = dsp.eq(x, *eq)
    x, gr = compress(x, thr=-20 - glue[0] + 3, ratio=glue[1]); x = x * 10 ** ((-16 - dsp.lufs(x)) / 20); x = tape(x, drive)
    for _ in range(2):
        x = x * 10 ** ((lufs - dsp.lufs(x)) / 20)
        y, lim = limit(x, ceil)
    return y, dict(glue=round(float(-gr.min()), 2), glue_mean=round(float(-gr.mean()), 2), limiter=round(float(lim), 2))
