"""People. A band shares a pulse that breathes; every player sits in it a little differently,
and always in the same way: that is what makes a rhythm section sound like one."""
import zlib
import numpy as np
from .note import Note


def _rng(*k):
    return np.random.default_rng(zlib.crc32("|".join(map(str, k)).encode()))


class Drift:
    """Slow wandering with memory (seconds) and given spread."""

    def __init__(self, rng, sd, memory, total):
        n = int(total / memory * 4) + 8; a = np.exp(-0.25); y = np.zeros(n); e = rng.standard_normal(n)
        for i in range(1, n):
            y[i] = a * y[i - 1] + np.sqrt(1 - a * a) * e[i]
        self.y, self.h = y * sd, memory / 4

    def __call__(self, t):
        return float(np.interp(t, np.arange(len(self.y)) * self.h, self.y))


class Band:
    """Bar times. lift: {section: tempo factor}. bends: [(beat from, beat to, factor from, factor to)].
    pauses: [(beat, seconds)] is a breath the whole band takes. swing: share of the beat the first eighth gets."""

    def __init__(self, score, swing=0.5, lift=None, bends=(), pauses=(), drift=0.006, seed="band"):
        self.S = score; self.swing = swing; self.seed = score.title + seed; self.lift = lift or {}; n = int((score.beats + 8) * 48)
        b = np.arange(-4 * 48, n) / 48; bpm = np.full(len(b), float(score.tempo)); at = 0
        for name, bars in score.sections:
            f = self.lift.get(name, 1.0); e = at + bars * score.metre; bpm[(b >= at) & (b < e)] *= f; at = e
        bpm = np.convolve(np.pad(bpm, 48, mode="edge"), np.ones(97) / 97, "valid")       # a lift is felt, not switched
        for b0, b1, f0, f1 in bends:
            m = (b >= b0) & (b < b1); u = (b[m] - b0) / (b1 - b0); bpm[m] *= f0 + (f1 - f0) * u ** 1.5
        d = Drift(_rng(self.seed, "pulse"), drift, 9.0, len(b) / 48 * 60 / score.tempo)
        bpm *= 1 + np.array([d(x) for x in np.maximum(b, 0) * 60 / score.tempo])
        t = np.concatenate([[0], np.cumsum(60 / bpm / 48)[:-1]])
        for at, sec in pauses:
            t[b >= at - 1e-9] += sec
        self.b, self.t = b, t; self.t0 = 0.0
        self.t0 = self.time(0.0)

    def time(self, beat):
        return float(np.interp(beat, self.b, self.t)) - self.t0

    def swung(self, beat, s=None):
        s = self.swing if s is None else s; k = np.floor(beat + 1e-9); f = beat - k
        return k + (f * 2 * s if f < 0.5 else s + (f - 0.5) * 2 * (1 - s))


class Player:
    """lag: ms behind (+) or ahead (−) of the pulse. drift, jitter: ms. accent: weight per beat of the bar.
    arch: how much a phrase swells to its middle. rubato: ms a phrase leans back before it catches up."""

    def __init__(self, name, lag=0, drift=5, jitter=3, accent=None, arch=0.05, rubato=0, swing=None, touch=0.95, contour=0.006,
                 spread=(4, 9), loud=0.0, unsteady=0.022, top=0.05):
        self.__dict__.update(locals())

    def perform(self, evs, band, total=400):
        r = _rng(band.seed, self.name); M = band.S.metre; dt = Drift(r, self.drift / 1000, 4.0, total); dv = Drift(r, self.unsteady, 6.0, total)
        evs = sorted(evs, key=lambda e: e.beat); out = []; ph = []; groups = []
        for e in evs:
            ph.append(e)
            if e.end or e is evs[-1]:
                groups.append(ph); ph = []
        for g in groups:
            b0, b1 = g[0].beat, g[-1].beat + g[-1].dur; span = max(b1 - b0, 1e-6); mean = np.mean([np.mean(e.ps) for e in g])
            for i, e in enumerate(g):
                u = (e.beat + e.dur * 0.5 - b0) / span; nx = g[i + 1] if i + 1 < len(g) else None
                sb = e.beat if e.trip else band.swung(e.beat, self.swing); se = e.beat + e.dur; se = se if e.trip else band.swung(se, self.swing)
                t0, t1 = band.time(sb), band.time(se); off = self.lag / 1000 + dt(t0) + r.normal(0, self.jitter / 1000)
                off += self.rubato / 1000 * np.sin(np.pi * min(1, max(0, (e.beat - b0) / span)) ** 0.9)
                off += 0.018 if "*" in e.marks else 0; off -= 0.016 if "!" in e.marks else 0
                v = e.dyn + self.loud + self.arch * (np.sin(np.pi * np.clip(u, 0, 1) ** 0.85) - 0.55) + dv(t0) + r.normal(0, 0.014)
                v += self.contour * float(np.clip(np.mean(e.ps) - mean, -9, 9)) if len(e.ps) == 1 else 0
                pos = e.beat % M; k = int(round(pos)) if abs(pos - round(pos)) < 1e-3 else -1
                if self.accent:
                    v += self.accent[k % M] if k >= 0 else self.accent[-1]
                v += 0.09 if ">" in e.marks else 0; v -= 0.16 if "%" in e.marks else 0; v -= 0.03 if e.end and len(g) > 2 and e.dur < 2 else 0
                d = t1 - t0
                if e.lane == "hold":                                       # guitar: the string rings while the shape is held
                    d = max(d, band.time(e.dyn2) - t0 - 0.03) if e.dyn2 else d
                elif "'" in e.marks:
                    d = min(d * 0.45, 0.22)
                elif "-" in e.marks or (nx is not None and nx.slur):
                    d = d * 1.0
                else:
                    d = d * self.touch - (0.02 if d > 0.12 else 0)
                n = len(e.ps); order = np.argsort(e.ps); lo, hi = self.spread; sp = r.uniform(lo, hi) / 1000 * (4.5 if "$" in e.marks else 1)
                for j, q in enumerate(order):
                    a = t0 + off + (j - (0 if "$" in e.marks else (n - 1) / 2)) * sp * (1 if n > 1 else 0) / max(1, (n - 1) / 2 if "$" not in e.marks else 1)
                    vv = v + (self.top if j == n - 1 and n > 1 else -0.03 if n > 1 else 0) + (r.normal(0, 0.012) if n > 1 else 0)
                    d2 = None if e.dyn2 is None or e.lane == "hold" else float(np.clip(v + e.dyn2 - e.dyn, .15, .98))
                    out.append(Note(a, max(0.03, d - (a - t0 - off)), e.ps[q], float(np.clip(vv, .15, .98)), e.marks, slur=e.slur and n == 1, last=e.end,
                                    string=e.strings[q] if e.strings else 0, glide=2.0 if "/" in e.marks else 0.0, v2=d2))
        out.sort(key=lambda n: n.t)
        for a, b in zip(out, out[1:]):                                     # a slur leaves no gap
            if b.slur:
                a.d = max(0.03, b.t - a.t)
        return out

    def drum(self, evs, band, lane, total=400):
        r = _rng(band.seed, self.name, lane); s = _rng(band.seed, self.name); dt = Drift(s, self.drift / 1000, 4.0, total); dv = Drift(s, self.unsteady, 6.0, total); M = band.S.metre
        L = []
        for e in sorted(evs, key=lambda e: e.beat):
            sb = e.beat if e.trip else band.swung(e.beat, self.swing); t = band.time(sb) + self.lag / 1000 + dt(band.time(sb))
            if lane == "stir":
                L.append((t, max(0, e.dyn * (1 + r.normal(0, 0.05)))))
            else:
                t += r.normal(0, self.jitter / 1000); L.append((t, float(np.clip(e.dyn + self.loud + dv(t) + r.normal(0, 0.022), .15, .95)), band.time(e.beat + e.dur) - band.time(e.beat)))
        return ([x[0] for x in L], [x[1] for x in L]) if lane == "stir" else L
