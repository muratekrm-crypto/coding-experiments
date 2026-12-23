"""Instruments that no free recording gave us: electric bass and clean electric guitar as
digital strings, a tine piano as a vibrating tongue in front of a pickup, a rotary speaker."""
from . import dsp
from .config import SR
from .note import Note, gain
import numpy as np
from numba import njit


@njit(cache=True, fastmath=True)
def _string(ex, period, g, lp, nl):
    """One string: a delay line of `period` samples (may change: slides), a loop filter
    with gain g and low-pass lp (both per sample), read with cubic interpolation."""
    n = len(ex); M = 4096; buf = np.zeros(M); out = np.zeros(n); z = 0.0; w = 0; dc = 0.0; pz = 0.0
    for i in range(n):
        d = period[i] - (1.0 / lp[i] - 1.0); a = int(d); f = d - a
        y0 = buf[(w - a + 1) % M]; y1 = buf[(w - a) % M]; y2 = buf[(w - a - 1) % M]; y3 = buf[(w - a - 2) % M]
        c1 = 0.5 * (y2 - y0); c2 = y0 - 2.5 * y1 + 2 * y2 - 0.5 * y3; c3 = 0.5 * (y3 - y0) + 1.5 * (y1 - y2)
        y = ((c3 * f + c2) * f + c1) * f + y1
        z += lp[i] * (y - z); v = z * g[i] + ex[i]
        o = v - pz + 0.99995 * dc; pz = v; dc = o                      # no drift
        buf[w % M] = o; w += 1; out[i] = o
    return out


class String:
    """kind 'bass': flat-wound strings, finger near the neck, small amp. kind 'guitar': clean, round, a little warm."""

    def __init__(self, kind="bass", seed=3, span=22):
        self.rng = np.random.default_rng(seed); self.kind = kind; self.span = span; self.stretch = 0.0
        self.set = dict(pick=0.22, pickup=0.13, bright=(500, 1500), t60=7.0, high=0.16) if kind == "bass" else \
            dict(pick=0.17, pickup=0.21, bright=(1400, 4200), t60=5.5, high=0.10)

    def one(self, n, ring):
        o = self.set; f = float(dsp.hz(n.p)); stop = min(n.d, ring if ring else 9e9); T = min(stop + 0.35, 7.0); N = int(T * SR); t = np.arange(N) / SR
        cts = np.zeros(N) + 5 * np.exp(-t / 0.05) * n.v                # struck hard, a string starts a hair sharp
        if n.glide:
            s = np.clip((t - 0.03) / 0.10, 0, 1); cts -= n.glide * 100 * (1 - s * s * (3 - 2 * s))
        if n.d > 0.9 and "%" not in n.marks:
            cts += 6 * np.sin(2 * np.pi * 4.6 * t) * np.clip((t - 0.45) / 0.5, 0, 1)
        L = SR / f; P = L * (1 + np.arctan(0.351 / f) / (2 * np.pi)) / 2 ** (cts / 1200)
        # the finger: a soft-edged push, comb-filtered by where it plucks
        fc = np.exp(np.interp(n.v, [0.25, 0.9], np.log(o["bright"]))) * (1 + 0.1 * self.rng.standard_normal()); w = int(0.02 * SR)
        e = np.zeros(N); k = int(min(L * 0.8, 0.007 * SR)); e[:k] = np.hanning(k); e[:w] += self.rng.standard_normal(w) * np.exp(-np.arange(w) / (0.002 * SR)) * 0.10
        e = dsp.eq(e, ("lp", fc, 0.6), ("lp", fc * 1.8, 0.6)); b = max(1, int(L * o["pick"])); e[b:] -= e[:-b].copy() * 0.92
        dead = "%" in n.marks; t60 = 0.10 if dead else o["t60"] * (55 / f) ** 0.45
        g = np.full(N, 10 ** (-3 * L / SR / t60)); rel = 10 ** (-3 * L / SR / 0.13); g = np.where(t < stop, g, rel)
        a = 1 - np.exp(-2 * np.pi * np.interp(np.log(f), np.log([40, 200, 900]), [5200, 7800, 11000]) * (o["high"] / 0.16) / SR)
        y = _string(e, P, g, np.where(t < stop, a, a * 0.45), 0.0)
        c = max(1, int(L * o["pickup"])); y[c:] -= 0.75 * y[:-c].copy()
        if self.kind == "bass":
            y = dsp.eq(y, ("hp", 32), ("lp", 3600, 0.8), ("pk", 110, 0.8, 1.5), ("pk", 750, 0.8, 1.5))
        else:
            y = dsp.eq(y, ("hp", 85), ("lp", 4200, 0.9), ("pk", 420, 0.7, 1.5), ("pk", 2300, 1, 1))
        y = y / (np.sqrt(np.mean(y[: int(0.25 * SR)] ** 2)) + 1e-9) * gain(n.v, self.span) * (0.7 if dead else 1)
        y = np.tanh(y * 0.35) / 0.35                                   # valve amp, hardly working
        return dsp.fade(y, 0.001, 0.05)

    def play(self, notes, total):
        out = np.zeros(int(total * SR) + SR); notes = sorted(notes, key=lambda n: n.t); mono = self.kind == "bass"
        for i, n in enumerate(notes):
            ring = None
            for m in notes[i + 1:]:
                if m.t > n.t + n.d + 0.3:
                    break
                if m.t > n.t + 0.004 and (mono or (n.string and n.string == m.string) or round(m.p) == round(n.p)):
                    ring = m.t - n.t - 0.006; break
            dsp.add(out, self.one(n, ring), n.t * SR)
        return out


class Tines:
    """Electric piano. A steel tongue swings past a pickup; the closer and wider it swings, the
    more overtones: soft notes are nearly pure, hard notes growl and calm down as they fade."""

    def __init__(self, seed=4, span=24, trem=(4.9, 0.10), bite=1.0):
        self.rng = np.random.default_rng(seed); self.span = span; self.trem = trem; self.bite = bite; self.stretch = 0.0; self.pan = None

    def one(self, n, ring):
        f = float(dsp.hz(n.p)); stop = min(n.d, ring if ring else 9e9); T = min(stop + 0.5, 9.0); N = int(T * SR); t = np.arange(N) / SR; v = n.v
        dec = 5.2 * (130 / f) ** 0.55; amp = (0.22 + 1.05 * v ** 1.4) * self.bite * float(np.interp(n.p, [40, 60, 84], [1.15, 1, 0.62]))
        env = (0.72 * np.exp(-t / dec) + 0.28 * np.exp(-t / (dec * 0.22))); x = amp * env * np.sin(2 * np.pi * f * t + 0.03 * np.sin(2 * np.pi * 0.7 * t + self.rng.random() * 6))
        x *= np.clip(t / 0.0016, 0, 1)
        x0, w = 0.34 + 0.02 * self.rng.standard_normal(), 0.86; u = (x - x0) / w; flux = 1 / (1 + u * u)    # tongue in front of the magnet
        y = np.gradient(flux) * SR / (2 * np.pi * f)
        bell = 0.10 * v ** 1.2 * float(np.interp(n.p, [40, 72, 96], [1.0, 0.7, 0.25]))
        for r, d, a in ((6.27, 0.10, 1.0), (4.02, 0.32, 0.30), (11.9, 0.03, 0.55)):
            if f * r < 9000:
                y += bell * a * np.sin(2 * np.pi * f * r * t + self.rng.random() * 6) * np.exp(-t / d) * np.clip(t / 0.0008, 0, 1)
        k = int(0.05 * SR); th = self.rng.standard_normal(k) * np.exp(-np.arange(k) / (0.006 * SR)); th = dsp.eq(th, ("lp", 900, 0.6), ("hp", 90)); y[:k] += th[: min(k, N)] * 0.10 * v
        y *= np.where(t < stop, 1.0, np.exp(-np.maximum(t - stop, 0) / 0.075)); y = y / (0.30 + 0.62 * amp) * gain(v, self.span) * 0.85
        return dsp.fade(dsp.eq(y, ("hp", f * 0.55)), 0.0005, 0.05)

    def play(self, notes, total):
        out = np.zeros(int(total * SR) + SR); notes = sorted(notes, key=lambda n: n.t)
        for i, n in enumerate(notes):
            ring = None
            for m in notes[i + 1:]:
                if m.t > n.t + n.d + 0.3:
                    break
                if m.t > n.t + 0.004 and round(m.p) == round(n.p):
                    ring = m.t - n.t - 0.005; break
            dsp.add(out, self.one(n, ring), n.t * SR)
        out = np.tanh(out * 0.55) / 0.55; out = dsp.eq(out, ("hp", 70), ("pk", 260, 0.7, -1.5), ("pk", 1900, 0.8, 1.5), ("hs", 5200, 0.7, -5))
        r, d = self.trem; t = np.arange(len(out)) / SR; lfo = np.sin(2 * np.pi * r * t + 0.4 * np.sin(2 * np.pi * 0.13 * t))
        return np.stack([out * (1 + d * lfo), out * (1 - d * lfo)], 1)       # the light goes from side to side; in mono it cancels


def rotary(x, speed, depth=1.0):
    """Speaker cabinet with a turning horn and drum. speed: 0 slow … 1 fast, one value per second or an array of samples."""
    n = len(x); s = np.interp(np.arange(n) / SR, np.arange(len(speed)), speed) if np.ndim(speed) else np.full(n, float(speed))
    lag = dsp.smooth(np.interp(np.arange(0, n, 441), np.arange(n), s), 120); s = np.interp(np.arange(n), np.arange(0, n, 441), lag)
    x = np.tanh(x * 0.9) / 0.9; low = dsp.band(x, None, 800, 2); high = x - low; out = np.zeros((n, 2))
    for sig, sl, fa, dop, am in ((high, 0.78, 6.7, 0.00030, 0.34), (low, 0.66, 5.7, 0.00008, 0.18)):
        ph = 2 * np.pi * np.cumsum(sl + (fa - sl) * s) / SR
        for c, off in ((0, 0.0), (1, 1.9)):
            a = np.cos(ph + off); pos = np.arange(n) - (0.0012 + dop * depth * a) * SR
            y = dsp.warp(sig, pos); dull = dsp.eq(y, ("lp", 2200, 0.6)) if sig is high else y
            k = 0.5 + 0.5 * a; out[:, c] += (y * k + dull * (1 - k)) * (1 - am * depth * (0.5 - 0.5 * a))
    return out
