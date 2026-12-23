"""Measuring instead of listening."""
from .config import SR
from . import dsp
import numpy as np

THIRDS = 1000 * 2.0 ** (np.arange(-15, 13) / 3)            # 31 Hz … 16 kHz


def thirds(x, mask=None):
    """Power per third-octave band of the mono-summed energy (both channels counted), dB."""
    x = x[:, None] if x.ndim == 1 else x; n = 8192; w = np.hanning(n); P = 0; k = 0; f = np.fft.rfftfreq(n, 1 / SR)
    for i in range(0, len(x) - n, n // 2):
        if mask is None or mask[i + n // 2]:
            P = P + (np.abs(np.fft.rfft(x[i:i + n] * w[:, None], axis=0)) ** 2).sum(axis=1); k += 1
    P = P / max(k, 1); return np.array([10 * np.log10(P[(f >= c * 2 ** (-1 / 6)) & (f < c * 2 ** (1 / 6))].sum() / n + 1e-14) if ((f >= c * 2 ** (-1 / 6)) & (f < c * 2 ** (1 / 6))).any() else -140 for c in THIRDS])


def slope(b, lo=100, hi=8000):
    """Fall of the spectrum in dB per octave, per constant-width band (a pink sound falls 3)."""
    m = (THIRDS >= lo) & (THIRDS <= hi); o = np.log2(THIRDS[m]); d = b[m] - 10 * np.log10(THIRDS[m]); k = np.polyfit(o, d, 1)
    return -float(k[0]), d - np.polyval(k, o)


def tuning(stem, notes, bar=False):
    """Cents off for every note of a single line long enough to have a pitch."""
    out = []
    for n in notes:
        if n.d < 0.16:
            continue
        a, b = n.t + min(0.07, n.d * 0.3), n.t + n.d * 0.92; s = dsp.mono(stem)[int(a * SR): int(b * SR)]
        if len(s) < 3000 or (b - a) * dsp.hz(n.p) < 14 or np.abs(s).max() < 1e-5:        # too few waves to have a pitch
            continue
        f, _ = dsp.f0_at(s, near=float(dsp.hz(n.p)), tight=True, bar=bar); out.append((round(n.t, 2), n.p, float((dsp.midi(f) - n.p) * 100)))
    return out


def clicks(x):
    """Jumps that no instrument makes: the third difference against its own neighbourhood."""
    x = dsp.mono(x); d = np.abs(np.diff(x, 3)); h = 32; m = len(d) // h; e = d[: m * h].reshape(m, h).max(axis=1)
    loc = np.array([np.median(e[max(0, i - 20): i + 21]) for i in range(m)]); r = e / (loc + 2e-5); i = np.nonzero((r > 40) & (e > 0.004))[0]
    return [(round(float(k * h / SR), 3), round(float(r[k]), 1)) for k in i]


def lead_over_rest(R, piece):
    """Per section: how far the tune stands above the band inside the tune's own band, as the shop radio plays it."""
    S, band, desk, pre = R["S"], R["band"], R["desk"], R["pre"]; out = {}; M = S.metre; tot = desk.sum(); g = {}
    for name, bars in S.sections:
        L = piece.LEAD.get(name)
        if not L:
            continue
        a = band.time(S.start[name]) + pre; b = band.time(S.start[name] + bars * M) + pre; N = [n for p in L for n in R["notes"][p] if a - .3 <= n.t < b]
        if not N:
            continue
        for p in L:
            if p not in g:
                g[p] = dsp.mono(desk.stem(p))
        lead = sum(g[p] for p in L); rest = dsp.mono(tot) - lead
        top = [n.p for n in N if not any(m.p > n.p and m.t < n.t + n.d * .5 and m.t + m.d > n.t + .05 for m in N)]            # the highest voice carries the tune
        lo, hi = max(200, 0.92 * dsp.hz(np.percentile(top, 4))), min(5000, 2.2 * dsp.hz(max(top))); i, j = int(max(0, a - 1) * SR), int((b + 1) * SR)
        l, r = dsp.band(lead[i:j], lo, hi), dsp.band(rest[i:j], lo, hi); m = np.zeros(j - i, bool)
        for n in N:
            m[max(0, int(n.t * SR) - i): max(0, int((n.t + n.d) * SR) - i)] = True
        out[name] = (round(float(10 * np.log10((l[m] ** 2).sum() / (r[m] ** 2).sum())), 1), int(lo), int(hi))
    return out


def sections(R):
    S, band, pre = R["S"], R["band"], R["pre"]; return [(n, band.time(S.start[n]) + pre, band.time(S.start[n] + b * S.metre) + pre) for n, b in S.sections]


def report(R, piece):
    x = R["sound"]; b = thirds(x); s, dev = slope(b); m = (THIRDS >= 100) & (THIRDS <= 8000); st = dsp.short_term(x, 3, 0.5); body = st[4:-10]
    low = 10 * np.log10(sum(10 ** (b[THIRDS < 60] / 10))) - 10 * np.log10(sum(10 ** (b / 10))); till = 10 * np.log10(sum(10 ** (b[(THIRDS > 690) & (THIRDS < 2550)] / 10))) - 10 * np.log10(sum(10 ** (b / 10)))
    r = dict(seconds=round(len(x) / SR, 2), lufs=round(dsp.lufs(x), 2), true_peak=round(dsp.true_peak(x), 2), slope=round(s, 2),
             uneven={int(round(f)): round(float(v), 1) for f, v in zip(THIRDS[m], dev)}, below60=round(float(low), 1), till_band=round(float(till), 1),
             short_term=(round(float(body.min()), 1), round(float(body.max()), 1)), sections={n: round(float(dsp.lufs(x[int(a * SR): int(e * SR)])), 1) for n, a, e in sections(R)},
             clicks=clicks(x), lead=lead_over_rest(R, piece), stretch=round(max(R["stretch"].values()), 2), **R["info"])
    return r


def tuning_table(R, piece, parts):
    from . import bank, produce
    out = {}
    for p in parts:
        spec = piece.VOICES[p]["inst"]; I = produce.instrument(spec, 1); N = R["notes"][p]
        if spec[0] == "wind":
            t = tuning(I.play(N, R["end"] + 1), N)
        else:                                                   # strings and bells ring into each other: one at a time
            t, seen = [], {}
            for n in N:
                seen.setdefault((n.p, round(n.v, 1), n.d > .4), n)              # every different note once
            for n in seen.values():
                m = type(n)(**{**n.__dict__, "t": 0.1}); t += [(round(n.t, 2),) + k[1:] for k in tuning(I.play([m], n.d + .4), [m], bool(spec[1]) and spec[1][0] in bank.BARS)]
        t = t or [(0, 0, 0.0)]; c = np.array([k[2] for k in t])
        out[p] = dict(n=len(c), worst=round(float(np.abs(c).max()), 1), mean=round(float(c.mean()), 1), sd=round(float(c.std()), 1), bad=[k for k in t if abs(k[2]) > 12])
    return out
