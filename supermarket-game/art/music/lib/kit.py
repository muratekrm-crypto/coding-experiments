"""Drums and small percussion. The recorded drums are real; brushes are modelled:
a brush is some hundred wires, and stirring it over a coated head is a rain of tiny
impacts whose number and brightness follow the speed of the hand."""
from . import bank, dsp
from .bank import IND, MEM
from .config import SR
from .note import gain
from functools import lru_cache
import numpy as np
import scipy.signal as sg

S1, S2, S3 = MEM / "Snare Drum, Modern 1", MEM / "Snare Drum, Modern 2", MEM / "Snare Drum, Modern 3"
LS, OS = MEM / "Legacy Snares/drum1", MEM / "Legacy Snares/OldSnare"
HH, SC = IND / "Hi-Hat Cymbal", IND / "Suspended Cymbal 1"

# name: list of velocity layers, each a list of alternative takes
HITS = {
    "kick":   [[MEM / f"Bass Drum 1/BDrumNew_hit_v2_rr{i}_Sum.wav" for i in (1, 2)], [MEM / f"Bass Drum 1/BDrumNew_hit_v3_rr{i}_Sum.wav" for i in (1, 2)],
               [MEM / f"Bass Drum 1/BDrumNew_hit_v5_rr{i}_Sum.wav" for i in (1, 2)]],
    "snare":  [[LS / f"snare1_ppp_rr{i}.wav" for i in (1, 2, 3)], [LS / "snare1_pp_rr1.wav", LS / "snare1_p_rr1.wav"], [LS / f"snare1_mp_rr{i}.wav" for i in (1, 2)]],
    "rim":    [[S2 / f"Snare3M_Xstick_v2_rr{i}_Mid.wav" for i in (1, 2)] + [S3 / f"Snare4_Xstick_v2_rr{i}_Mid.wav" for i in (1, 2)]],
    "hat":    [[HH / f"HiHat_Close_rr{i}_Mid.wav" for i in (1, 2)]],
    "hatstick": [[HH / f"HiHat_HitC_v{v}_rr{i}_Mid.wav" for i in (1, 2)] for v in (1, 2, 3)],
    "hatopen": [[HH / f"HiHat_HitO_rr{i}_Mid.wav" for i in (1, 2)]],
    "ride":   [[SC / "susCymb1_hit_stick_pp1.wav"], [SC / "susCymb1_hit_stick_mp1.wav"]],
    "bell":   [[SC / "susCymb1_hit_bell_pp1.wav"]],
    "cymbal": [[SC / "susCymb1_hit_pp1.wav"], [SC / "susCymb1_hit_mp1.wav"]],
    "swell":  [[SC / "susCymb1_cresc_2s.wav"]],
    "shaker": [[IND / f"Shaker, Large/LShaker_Shake1D_rr{i}_Mid.wav" for i in (2, 3)] + [IND / f"Shaker, Large/LShaker_Shake1U_rr{i}_Mid.wav" for i in (1, 4)]],
    "cabasa": [[IND / f"Cabasa/Cabasa1_Rub_v1_rr{i}_Mid.wav" for i in (1, 2)], [IND / f"Cabasa/Cabasa1_Rub_v2_rr{i}_Mid.wav" for i in (1, 2)]],
    "triangle": [[IND / f"Triangles/Triangle3_Hit_v1_rr{i}_Mid.wav" for i in (1, 2)]],
    "trianglemute": [[IND / f"Triangles/Triangle3_HitM_v1_rr{i}_Mid.wav" for i in (1, 2)]],
    "claves": [[IND / f"Claves/Claves1_Hit_v{v}_rr1_Mid.wav"] for v in (1, 2)],
    "conga":  [[MEM / f"Conga/Conga_HitN_v{v}_rr{i}_Sum.wav" for i in (1, 2)] for v in (1, 2)],
    "tumba":  [[MEM / f"Conga/Tumba_HitN_v{v}_rr{i}_Sum.wav" for i in (1, 2)] for v in (1, 2)],
    "tomlow": [[MEM / f"Tom 2/Mallet/TomL_HitM_v2_rr{i}_Mid.wav" for i in (1, 2)]],
    "woodblock": [[IND / f"Woodblock/wood_click_pp_rr{i}.wav" for i in (1, 2, 3)]],
}
COLOUR = {
    "kick": [("hp", 38), ("pk", 75, 0.9, 1), ("lp", 1900, 0.6)],
    "snare": [("hp", 130), ("hs", 6500, 0.7, -3)],
    "rim": [("hp", 220), ("hs", 7000, 0.7, -4)],
    "hat": [("hp", 260), ("hs", 9000, 0.7, -4)],
    "hatstick": [("hp", 320), ("hs", 9000, 0.7, -4)],
    "ride": [("hp", 330), ("pk", 2350, 3, -5), ("hs", 9000, 0.7, -5)],
    "bell": [("hp", 330), ("hs", 7000, 0.7, -6)],
    "shaker": [("hp", 900), ("hs", 8000, 0.7, -3)], "cabasa": [("hp", 900), ("hs", 9000, 0.7, -5)],
    "triangle": [("hp", 900), ("hs", 8000, 0.7, -5)], "trianglemute": [("hp", 900), ("hs", 8000, 0.7, -5)],
}
LONG = {"kick": 0.4, "rim": 0.35, "hat": 0.25, "hatstick": 0.35, "shaker": 0.35, "cabasa": 0.3, "snare": 0.4, "ride": 3.2, "bell": 3.0, "triangle": 3.0,
        "trianglemute": 0.4, "cymbal": 6, "hatopen": 0.8, "swell": 4, "conga": 0.7, "tumba": 0.7, "tomlow": 0.8, "claves": 0.3, "woodblock": 0.3}


def take(name, layer, k):
    bank.USED[(str(HITS[name][layer][k]), None)] = True; return _take(name, layer, k)


@lru_cache(None)
def _take(name, layer, k):
    """One recorded hit, started exactly at its attack, levelled like its neighbours."""
    p = HITS[name][layer][k]; x = dsp.mono(dsp.read(p)); e = dsp.rms_env(x, 0.003, 0.001); pk = e.max()
    i = int(np.argmax(e > pk * (0.05 if name in ("shaker", "cabasa", "swell") else 0.12))); x = x[max(0, int((i * 0.001 - 0.002) * SR)):]
    x = dsp.eq(x[: int(LONG.get(name, 1.0) * SR)], *COLOUR.get(name, [("hp", 60)]))
    n = int(0.12 * SR); ref = np.sqrt(np.mean(dsp.eq(x[:n], ("hs", 1600, 0.7, 4)) ** 2)) + 1e-9
    return dsp.fade(x / ref, 0.001, LONG.get(name, 1.0) * 0.35)


# ---------------------------------------------------------------- brushes
@lru_cache(None)
def _brush_parts():
    r = np.random.default_rng(77); n = int(0.004 * SR); t = np.arange(n) / SR
    tick = r.standard_normal(n) * np.exp(-t / 0.00035); tick = dsp.eq(tick, ("hp", 900, 0.6), ("pk", 3400, 0.8, 4), ("lp", 8500, 0.6))
    head = take("snare", 0, 0)[: int(0.16 * SR)].copy(); head = dsp.eq(head, ("lp", 5200, 0.6), ("pk", 210, 1.2, -4)); head = dsp.fade(head, 0.002, 0.08)
    return tick / np.sqrt((tick ** 2).sum()), head / np.sqrt((head ** 2).sum())


def bristles(speed, rng, density=5200, wire=0.55):
    """speed: hand speed 0…1 per sample. Returns the sound of a brush on a coated snare."""
    # A wire bends before it hits hard: without the limit one in some thousands sticks out as a tick.
    take("snare", 0, 0); n = len(speed); lam = density * np.clip(speed, 0, 2) ** 0.8 / SR
    hit = (rng.random(n) < lam) * np.minimum(rng.lognormal(0, 0.7, n), 2.2) * rng.choice([-1.0, 1.0], n) * np.clip(speed, 0, 2) ** 1.1
    tick, head = _brush_parts(); a = sg.fftconvolve(hit, tick)[:n]; b = sg.fftconvolve(hit, head)[:n]
    y = a * (1 - wire) * 1.25 + b * wire * 0.5
    dark = dsp.eq(y, ("lp", 2600, 0.6)); w = np.clip(speed, 0, 1)      # a slow hand is a dark sound
    return dsp.eq(dark + (y - dark) * w, ("hp", 170, 0.7), ("hs", 7500, 0.7, -3))


class Brushes:
    """Two hands: one stirs (a speed curve from the score), one taps and sweeps."""

    def __init__(self, seed=5, density=5200, wire=0.55):
        self.rng = np.random.default_rng(seed); self.density, self.wire = density, wire

    def stir(self, times, speeds, total, level=1.0):
        n = int(total * SR) + SR; t = np.arange(0, n, 64) / SR; times = np.asarray(times, float); speeds = np.asarray(speeds, float)
        i = np.clip(np.searchsorted(times, t) - 1, 0, len(times) - 2); f = np.clip((t - times[i]) / (times[i + 1] - times[i] + 1e-9), 0, 1)
        f = f * f * (3 - 2 * f); s = speeds[i] * (1 - f) + speeds[i + 1] * f; s = np.where((t < times[0]) | (t > times[-1]), 0, s)
        wob = np.interp(t, np.arange(0, total + 2, 0.11), 1 + 0.10 * self.rng.standard_normal(len(np.arange(0, total + 2, 0.11))))
        s = np.interp(np.arange(n), np.arange(0, n, 64), s * wob)
        return bristles(s, self.rng, self.density, self.wire) * level * 0.16

    def tap(self, v, accent=False):
        """The brush falls on the head: a soft hit whose wires arrive one after the other."""
        k = self.rng.integers(0, 3); body = take("snare", 0, int(k)).copy(); n = int(0.42 * SR); y = np.zeros(n); m = min(n, len(body))
        body = dsp.eq(body, ("lp", 3200 + 4000 * v, 0.6)); y[:m] += dsp.fade(body[:m], 0.004) * 0.55
        w = 26 + int(22 * v); at = np.abs(self.rng.normal(0.004, 0.004, w)); imp = np.zeros(n)
        for a, g in zip(at, self.rng.lognormal(0, 0.5, w)):
            imp[int(a * SR)] += g * self.rng.choice([-1, 1])
        tick, _ = _brush_parts(); y += sg.fftconvolve(imp, tick)[:n] * 0.85
        if accent:                                                     # lets the wires drag after the hit
            t = np.arange(n) / SR; y += bristles(np.clip(t / 0.012, 0, 1) * np.exp(-t / 0.075) * 0.9, self.rng, self.density) * 0.28
        return dsp.fade(y, 0.0008, 0.1) * gain(v, 28)

    def sweep(self, v, dur):
        """A short stroke across the head, quick at the start, lifted at the end."""
        n = int((dur + 0.05) * SR); t = np.arange(n) / SR / dur; s = np.sin(np.pi * np.clip(t, 0, 1) ** 0.62) ** 1.2 * (0.55 + 0.6 * v)
        return dsp.fade(bristles(s, self.rng, self.density, self.wire), 0.002, 0.03) * 0.34 * gain(v, 22) / gain(0.5, 22)


class Kit:
    """Single hits. A hit is never the same take twice running."""

    def __init__(self, seed=6):
        self.rng = np.random.default_rng(seed); self.last = {}

    def hit(self, name, v, choke=None):
        L = HITS[name]; l = min(len(L) - 1, int(np.interp(v, [0.3, 0.8], [0, len(L) - 0.01]))); T = L[l]
        k = (self.last.get(name, -1) + 1) % len(T); self.last[name] = k; y = take(name, l, k)
        r = 1 + 0.012 * self.rng.standard_normal(); y = dsp.warp(y, np.arange(int(len(y) / r) - 2) * r)
        y = y * gain(v, 26) * 10 ** (0.7 * self.rng.standard_normal() / 20)
        if name in ("ride", "cymbal", "hatstick", "shaker"):
            y = dsp.eq(y, ("hs", 5000, 0.7, float(np.interp(v, [0.25, 0.8], [-7, 1]))))
        if choke:
            y = dsp.fade(y[: int(choke * SR)], 0, 0.03)
        return y


def play(hits, total, seed=6, tail=1.0):
    """hits: {lane: [(t, v, dur)]}, stir: (times, speeds). Returns {lane: sound}."""
    K, B = Kit(seed), Brushes(seed + 1); out = {}
    for lane, L in hits.items():
        n = int(total * SR) + SR
        if lane == "stir":
            out[lane] = B.stir(*L, total)
            continue
        y = np.zeros(n); L = sorted(L)
        for i, (t, v, d) in enumerate(L):
            if lane == "tap":
                s = B.tap(v, accent=v > 0.55)
            elif lane == "sweep":
                s = B.sweep(v, d)
            else:
                s = K.hit(lane, v)
            dsp.add(y, s, t * SR)
        out[lane] = y
    return out
