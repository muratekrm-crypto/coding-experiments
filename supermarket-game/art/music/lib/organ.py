"""Drawbar organ through a turning speaker. Keys know no loud and soft: the foot does that, and the
switch between slow and fast is part of the playing."""
from . import bank, dsp
from .config import SR
from .modelled import rotary
from .winds import endless
import numpy as np


class Organ:
    """fast: [(second, 0 slow … 1 fast), …]; the rotors need about a second to follow. click: the contacts of the keys."""

    def __init__(self, inst="organ_drawbar", fast=((0, 0.0),), click=0.10, seed=1, depth=1.0):
        self.inst, self.fast, self.click, self.depth = inst, fast, click, depth; self.rng = np.random.default_rng(seed); self.stretch = 0.0

    def play(self, notes, total):
        out = np.zeros(int(total * SR) + SR)
        for n in sorted(notes, key=lambda n: n.t):
            z = min(bank.zones(self.inst), key=lambda z: abs(z.pitch - n.p)); self.stretch = max(self.stretch, abs(z.pitch - n.p)); bank.used(z)
            r = 2 ** ((n.p - z.pitch) / 12); N = int((n.d + 0.03) * SR); x, att = endless(z.path, z.member, z.onset, z.pitch, self.inst, n.d * r + 0.6); t = np.arange(N) / SR
            y = dsp.warp(x, att + int(self.rng.random() * 0.05 * SR) + np.arange(N) * r) * 0.2; k = min(N, int(0.012 * SR)); c = self.rng.standard_normal(k) * np.exp(-np.arange(k) / (0.002 * SR))
            y[:k] += dsp.eq(c, ("hp", 700), ("lp", 5000)) * self.click * 0.2; foot = 0.35 + 0.95 * (n.v if n.v2 is None else n.v + (n.v2 - n.v) * t / max(n.d, .05))
            dsp.add(out, dsp.fade(y * foot, 0.003, 0.022), n.t * SR)
        a, b = zip(*self.fast); s = np.interp(np.arange(int(total) + 2), a, b)
        return rotary(dsp.eq(out, ("hp", 60), ("lp", 6500, .6)), s, self.depth)
