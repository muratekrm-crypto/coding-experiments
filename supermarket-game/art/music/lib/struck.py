"""Everything that is struck or plucked once and then rings: guitar, basses, piano,
electric piano, vibraphone, glockenspiel, harp."""
from . import bank, dsp
from .config import SR, CACHE
from .note import Note, gain
from functools import lru_cache
import numpy as np


@lru_cache(None)
def level(path, member, onset, pitch, inst, secs=0.45):
    """Loudness of the first half second, weighted like the ear."""
    x = bank.tone(path, member, onset, inst)[: int(secs * SR)]; x = dsp.eq(x, ("hp", float(dsp.hz(pitch)) * 0.7))
    return float(np.sqrt(np.mean(dsp.eq(x, ("hp", 90, 0.5), ("hs", 1600, 0.7, 4)) ** 2)) + 1e-9)


@lru_cache(None)
def lead(path, member, onset, inst):
    """Seconds from the first touch of finger, felt or stick to the moment the note is there."""
    e = dsp.rms_env(bank.tone(path, member, onset, inst)[: int(0.25 * SR)], 0.006, 0.001); return float(np.argmax(e > e[:130].max() * 10 ** (-9 / 20)) * 0.001)


class Struck:
    """layers: loudness limits between velocity layers. damp: how fast a released note dies (s).
    soft: (corner frequency at pp, at ff) of the touch filter. mono_strings: one note per string."""

    def __init__(self, inst, layers=None, damp=0.09, soft=(1800, 9000), span=26, seed=1, tilt=0.0, hp=0.6, maxlen=9.0,
                 rr=1, tail=None, attack=0.0, vib=None, spread=1.0, squeak=0.0):
        self.inst, self.limits, self.damp, self.soft, self.span, self.tilt, self.hp = inst, layers, damp, soft, span, tilt, hp
        self.rng = np.random.default_rng(seed); self.maxlen, self.rr, self.attack, self.vib = maxlen, rr, attack, vib
        self.stretch = 0.0; self._last = {}; self.spread = spread; self.squeak = squeak

    def zone(self, p, v, reach=2.6):
        Z = bank.zones(self.inst); L = sorted(set(z.layer for z in Z))
        want = L[int(np.searchsorted(self.limits, v))] if self.limits and len(L) > 1 else L[0] if len(L) == 1 else L[len(L) // 2]
        C = sorted([z for z in Z if z.layer == want], key=lambda z: (abs(z.pitch - p), z.rr))
        if not C or abs(C[0].pitch - p) > 3.05:
            C = sorted(Z, key=lambda z: (abs(z.pitch - p), z.rr))
        near = [z for z in C if abs(z.pitch - p) < max(reach if self.rr > 1 else 0, abs(C[0].pitch - p) + 0.3)][: max(2, self.rr)]
        k = round(p); i = self._last.get(k, -1) + 1; self._last[k] = i; z = near[i % len(near)]
        self.stretch = max(self.stretch, abs(z.pitch - p)); bank.used(z); return z

    def one(self, n, ring, next_same=None):
        """ring: seconds until something stops the string."""
        z = self.zone(n.p, n.v); x = bank.tone(z.path, z.member, z.onset, self.inst); f = float(dsp.hz(n.p))
        r = 2 ** ((n.p - z.pitch) / 12); self.touch = lead(z.path, z.member, z.onset, self.inst) / r; stop = (min(ring, n.d) if ring is not None else n.d) + max(0.0, self.touch - 0.006)
        T = min(stop + self.damp * 5, self.maxlen, len(x) / SR / r - 0.01); N = int(T * SR); t = np.arange(N) / SR
        rate = np.full(N, r)
        if n.glide:                                                 # finger slides up or down the string
            s = np.clip((t - 0.02) / 0.09, 0, 1); s = s * s * (3 - 2 * s); rate = rate * 2 ** (-n.glide * (1 - s) / 12)
        if self.vib and n.d > 0.7:
            rate = rate * 2 ** (self.vib[1] / 1200 * np.sin(2 * np.pi * self.vib[0] * t) * np.clip((t - 0.4) / 0.5, 0, 1))
        off = int(self.rng.random() * 0.0006 * SR * self.spread)
        y = dsp.warp(x, off + np.concatenate([[0], np.cumsum(rate)[:-1]]))
        fc = np.exp(np.interp(n.v, [0.25, 0.9], np.log(self.soft))) * (1 + 0.12 * self.spread * self.rng.standard_normal())
        bands = [("hp", f * self.hp)] + ([("lp", max(fc, f * 1.5), 0.6)] if fc < 15000 else [])
        if "%" in n.marks:                                          # ghost note: all touch, little tone
            bands += [("lp", max(700, 2 * f), 0.7)]
        y = dsp.eq(y, *bands) / level(z.path, z.member, z.onset, z.pitch, self.inst)
        env = np.where(t < stop, 1.0, np.exp(-np.maximum(t - stop, 0) / self.damp))
        if self.attack:
            env = env * np.clip(t / self.attack, 0, 1) ** 0.7
        g = gain(n.v, self.span) * 10 ** ((self.tilt * (n.p - 60) / 12 + 0.6 * self.spread * self.rng.standard_normal()) / 20)
        return dsp.fade(y * env * g, 0.0007, min(0.03, T / 4))

    def shift(self, frets, v):
        """The left hand moves along a wound string: a short, thin whistle, higher when it moves faster."""
        T = 0.045 + 0.012 * min(frets, 6); n = int(T * SR); u = np.arange(n) / n; k = np.sin(np.pi * u ** 0.8); x = self.rng.standard_normal(n + 400); pos = 100 + np.cumsum(0.55 + 0.75 * k)
        y = dsp.warp(dsp.eq(x, ("pk", 3400, 3.0, 18), ("hp", 1500), ("lp", 6000)), pos[pos < n + 300]); y = dsp.fade(y * k[: len(y)] ** 1.5, 0.004, 0.012); return y / (np.abs(y).max() + 1e-9) * gain(v, self.span)

    def play(self, notes, total):
        out = np.zeros(int(total * SR) + SR); notes = sorted(notes, key=lambda n: n.t)
        for i, n in enumerate(notes):                               # the same key or string struck again stops the old sound
            ring = None
            for m in notes[i + 1:]:
                if m.t > n.t + n.d + 0.4:
                    break
                if m.t > n.t + 0.004 and ((n.string and m.string == n.string) or round(m.p) == round(n.p)):
                    ring = m.t - n.t - 0.004
                    if self.squeak and n.string >= 4 and abs(m.p - n.p) >= 2 and m.t - n.t < 2.5 and self.rng.random() < 0.6:
                        q = self.shift(abs(m.p - n.p), 0.4) * 10 ** (self.squeak / 20); dsp.add(out, q, m.t * SR - len(q) - 0.012 * SR); ring -= len(q) / SR * 0.7
                    break
            y = self.one(n, ring); at = n.t - max(0.0, self.touch - 0.006)      # the touch comes before the beat, the note on it
            if at < 0:
                y = dsp.fade(y[int(-at * SR):], 0.002, 0); at = 0.0
            dsp.add(out, y, at * SR)
        return out
