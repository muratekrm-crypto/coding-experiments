"""Dot's piano: an upright that is older than its owner thinks, and what two hands and a foot do to it.

The notes are a recorded Yamaha upright (VCSL; the "Upright 1" of VSCO is the same instrument with more hiss). What forty
years by the sea have done to it is worked out here: hammers gone hard in the middle, where all the tunes are, and soft
at both ends; two or three strings to a note that no longer agree to the hair; dampers that take their time; a pedal
one hears breathe. The scale itself is in tune: somebody comes every spring.

A piece uses parts like `tune`, `inner` (or `lower`) and `left` that share one keyboard: see hands(). When the foot goes down and
comes up is written as PEDAL in the piece: {"section" or "section+bar": way}, with one of the WAYS below."""
import re, zlib
from dataclasses import dataclass
from functools import lru_cache
import numpy as np
import scipy.signal as sg
from . import bank, dsp
from .config import SR
from .note import Note, gain

INST, KNOCKS = "upright", "upright_release"
MIDDLE = 66                 # where the felt is hardest
SPAN = 24                   # dB from pp to ff: she never plays either
GROUND = -5.0               # dB, the ground tone that every key of the tunes has at least
CLEAR = 0.11                # seconds the foot needs from up to down again


@dataclass
class Key(Note):
    """A note, and what the finger does: d is how long the string sounds, `up` when the key comes back."""
    up: float = 0.0
    knocks: bool = True         # the damper falls on a string that still sounds


def hard(p):
    """1 where the felt is like wood, 0 where moths would like it."""
    return float(np.exp(-((p - MIDDLE) / 9) ** 2))


@lru_cache(None)
def strings(p):
    """[(cents, level)] of the second and third string of a note: always the same for the same key."""
    r = np.random.default_rng(zlib.crc32(f"string {p}".encode())); way = r.choice([-1, 1])
    if p < 40:
        return ((way * r.uniform(.8, 1.6), .20),)
    return ((way * r.uniform(1.0, 2.4), .28), (-way * r.uniform(.5, 1.5), .18))


def singing(y, p):
    """A note without its hurry. The ceiling takes the hammer away and leaves only what comes after it, and this instrument has
    lost half of that after a quarter of a second. So the slope of the level is made flatter, most of all where the tunes are."""
    e = dsp.rms_env(y, .06, .01); k = int(np.argmax(e[:20])); slow = .30 + .25 * np.clip((p - 45) / 20, 0, 1); d = np.clip(e / e[k], 10 ** (-46 / 20), 1); g = d ** -slow; g[:k + 1] = 1.0
    return y * dsp.upsample(np.minimum(dsp.smooth(g, 7), 10 ** (18 / 20)), len(y), .01)


def voiced(y, p):
    """Where the tunes are, some keys of this instrument have hardly any ground tone, F above middle C least of all: its octave is
    eleven decibels louder. Through a ceiling, or on a street with the sea behind it, such a note is not there. So whoever tunes
    it gives each key as much ground tone as it has of its loudest overtone, and not much less than its neighbours have."""
    if not 60 <= p <= 90:
        return y
    f = float(dsp.hz(p)); x = y[: int(.6 * SR)]; q = np.fft.rfftfreq(len(x), 1 / SR); P = np.abs(np.fft.rfft(x)) ** 2 / len(x) ** 2
    ground, octave, fifth = (10 * np.log10(P[(q > f * k / 1.09) & (q < f * k * 1.09)].sum() + 1e-12) for k in (1, 2, 3))
    return dsp.eq(y, ("pk", f, 2.2, float(np.clip(max(octave + 1, fifth + 1, GROUND) - ground, 0, 11))))


class Upright:
    """One hand's notes on the instrument. Notes come with the length they really have, the pedal included: hands()."""

    def __init__(self, seed=1, wood=-33.0):
        self.rng = np.random.default_rng(seed); self.wood = wood; self.stretch = 0.0; self._last = {}

    def zone(self, p, v):
        Z = bank.zones(INST); want = 1 if v < .30 and p < 70 else 3 if v > .74 else 2; C = [z for z in Z if z.layer == want and z.length > 1.5] or Z
        far = min(abs(z.pitch - p) for z in C); C = [z for z in C if abs(z.pitch - p) < far + .3]; k = round(p); i = self._last.get(k, -1) + 1; self._last[k] = i
        z = C[i % len(C)]; self.stretch = max(self.stretch, abs(z.pitch - p)); bank.used(z); return z

    def one(self, n):
        from .struck import level
        z = self.zone(n.p, n.v); x = bank.tone(z.path, z.member, z.onset, INST); f = float(dsp.hz(n.p)); r = 2 ** ((n.p - z.pitch) / 12)
        die = float(np.interp(n.p, [30, 48, 66, 84], [.24, .15, .085, .055])) if n.p < 90 else 1.0           # no dampers up there
        T = min(n.d + die * 6, 9.5, len(x) / SR / r - .01); N = int(T * SR); at = np.arange(N) * r + self.rng.random() * 20; y = dsp.warp(x, at)
        for i, (cents, share) in enumerate(strings(round(n.p))):                                          # the felt has grooves: it does not meet them all at once
            late = int((.0021 + .0016 * i) * SR); y[late:] += share * dsp.warp(x, at * 2 ** (cents / 1200))[: N - late]
        y = singing(y, n.p)
        h = hard(n.p); soft = np.interp(n.v, [.25, .5, .8], [1500, 2900, 6500]) * (.62 + .75 * h) * (1 + .07 * self.rng.standard_normal())
        y = dsp.eq(y, ("hp", f * .55), ("pk", 1150, .7, -1.5 + 4.0 * h), ("lp", max(soft, 1.7 * f), .6)); y = voiced(y / level(z.path, z.member, z.onset, z.pitch, INST), n.p)
        t = np.arange(N) / SR; env = np.where(t < n.d, 1.0, np.exp(-np.maximum(t - n.d, 0) / die)); y = y * env * gain(n.v, SPAN) * 10 ** (.4 * self.rng.standard_normal() / 20)
        return dsp.fade(y, .0007, min(.03, T / 4))

    def knock(self, p, v):
        """The key comes back up and the damper falls on the string."""
        Z = _knocks(); i = int(np.argmin([abs(q - p) + 3 * self.rng.random() for q, _, _ in Z])); bank.USED[Z[i][2]] = True; return Z[i][1] * gain(min(v, .5), SPAN) * 10 ** ((self.wood + 1.5 * self.rng.standard_normal()) / 20)

    def play(self, notes, total):
        out = np.zeros(int(total * SR) + SR)
        for n in sorted(notes, key=lambda n: n.t):
            dsp.add(out, self.one(n), n.t * SR)
            if getattr(n, "knocks", False):
                dsp.add(out, self.knock(n.p, n.v), (n.t + n.up) * SR)
        return out


@lru_cache(None)
def _knocks():
    out = []; place, pat = bank.TONAL[KNOCKS]
    for path, member, name in bank._files(place):
        m = re.search(pat, name); x = dsp.eq(dsp.mono(dsp.read(path, member)), ("hp", 90), ("lp", 2600)); e = dsp.rms_env(x, .01, .002); k = int(np.argmax(e)); a = max(0, int((k * .002 - .012) * SR))
        y = dsp.fade(x[a:a + int(.11 * SR)], .004, .06); out.append((bank.note_number(m["n"]) + 12, y / (np.sqrt(np.mean(y ** 2)) + 1e-9) * .6, (path, member)))
    return out


# ---------------------------------------------------------------- the foot
#: "chord": down with every new chord. "bar": with every bar. "waltz": the bass rings until the chord has come, and the
#: foot is up before the tune moves on. "halves": twice in a bar of four. "touch": only under the first beat. "dry": the foot stays on the floor.
WAYS = ("chord", "bar", "waltz", "halves", "touch", "dry")


def pedal(S, band, plan):
    """[(down, up), …] in seconds. The foot comes up with the new bass note and goes down again when the old sound is gone."""
    spans, M = [], S.metre
    for name, bars in S.sections:
        way = plan.get(name, plan.get("*", "chord"))
        for bar in range(bars):
            way = plan.get(f"{name}+{bar + 1}", way); b0 = S.start[name] + bar * M; b1 = b0 + M
            if way == "dry":
                continue
            if way == "chord":
                cuts = sorted({b0, *(t for t, _, _ in S.harmony if b0 - 1e-6 < t < b1 - 1e-6)}) + [b1]; beats = list(zip(cuts, cuts[1:]))
            elif way == "halves":
                beats = [(b0, b0 + M / 2), (b0 + M / 2, b1)]
            else:
                beats = [(b0, {"bar": b1, "waltz": b0 + M / 2 - .06, "touch": b0 + .9}[way])]
            spans += [(band.time(a) + CLEAR, band.time(b) - .012) for a, b in beats]
    return [(a, b) for a, b in spans if b - a > .15]


def hands(S, band, notes, plan, slips=None):
    """Three parts on one keyboard. What the fingers let go of rings on while the pedal is down; a key struck again ends its
    old sound, whichever hand did it. slips: {"section+bar:beat": semitones}, a finger beside the key on the way to the right one."""
    r = np.random.default_rng(zlib.crc32((S.title + " slips").encode())); S.foot = spans = pedal(S, band, plan)
    for part, N in notes.items():
        notes[part] = [Key(**n.__dict__, up=n.d) for n in N]
    for place, off in (slips or {}).items():
        sec, _, rest = place.partition("+"); bar, _, beat = rest.partition(":"); t = band.time(S.start[sec] + (int(bar) - 1) * S.metre + float(beat) - 1)
        n = min(notes["tune"], key=lambda n: abs(n.t - t)); notes["tune"].append(Key(n.t - r.uniform(.050, .075), .055, n.p + off, max(.24, n.v - .13), "%", up=.055, knocks=False))
    every = sorted((n for N in notes.values() for n in N), key=lambda n: n.t)
    for n in every:
        lifted = next((up for down, up in spans if down <= n.t + n.up < up), None)
        if lifted:
            n.d, n.knocks = lifted - n.t, lifted - n.t - n.up < .12
    last = {}
    for n in every:
        old = last.get(round(n.p))
        if old and old.t + old.d > n.t - .012:
            old.d = max(.03, n.t - .012 - old.t); old.up, old.knocks = min(old.up, old.d), False
        last[round(n.p)] = n


@lru_cache(2)
def _harp(seed=5, seconds=2.6):
    """What eighty-eight open strings answer when something sounds beside them."""
    r = np.random.default_rng(seed); t = np.arange(int(seconds * SR)) / SR; y = np.zeros(len(t))
    for p in range(33, 90):
        for k in (1, 2, 3):
            f = float(dsp.hz(p)) * k
            if 90 < f < 3200:
                y += r.choice([-1, 1]) * r.uniform(.5, 1) / k ** .7 * np.sin(2 * np.pi * f * 2 ** (r.normal(0, 2.5) / 1200) * t + r.uniform(0, 6.28)) * np.exp(-t / (1.5 * (200 / f) ** .5 + .12))
    y *= np.clip(t / .025, 0, 1); return y / np.sqrt((y ** 2).sum())


def open_strings(dry, spans, total):
    """The halo while the pedal is down, and its breath: felt leaving the wire, the rod, the foot."""
    r = np.random.default_rng(88); out = np.zeros(len(dry)); h = _harp(); n = len(dry)
    breath = dsp.eq(r.standard_normal(int(.5 * SR)), ("hp", 170), ("lp", 900, .6)); shape = np.arange(len(breath)) / SR; breath *= np.clip(shape / .035, 0, 1) * np.exp(-shape / .075); breath /= np.abs(breath).max()
    for down, up in spans:
        a, b = int(down * SR), min(int(up * SR), n)
        if b - a < SR // 8:
            continue
        x = dsp.fade(dry[a:b], .05, .01); m = min(n - a, b - a + int(.5 * SR)); y = sg.oaconvolve(np.concatenate([x, np.zeros(max(0, m - len(x)))]), h)[:m]; t = np.arange(m) / SR
        y *= np.exp(-np.maximum(t - (b - a) / SR, 0) / .10); dsp.add(out, y * .022, a)
        q = breath + .5 * sg.oaconvolve(breath, h)[: len(breath)]; dsp.add(out, q * .0075 * r.uniform(.7, 1.2), a - int(.02 * SR)); dsp.add(out, breath[: int(.12 * SR)] * .003 * r.uniform(.6, 1.2), b)
    return out[: int(total * SR) + SR]
