"""Signal tools: reading, resampling, filters, envelopes, pitch and loudness."""
from . import config
import io, zipfile
import numpy as np
import scipy.signal as sg
import soundfile as sf
from numba import njit

SR = config.SR


# ---------------------------------------------------------------- reading
def read(path, member=None):
    """Audio as float array (samples, channels) at 44.1 kHz."""
    if member is not None:
        with zipfile.ZipFile(path) as z:
            x, sr = sf.read(io.BytesIO(z.read(member)), always_2d=True)
    else:
        x, sr = sf.read(str(path), always_2d=True)
    if sr != SR:
        g = np.gcd(sr, SR)
        x = sg.resample_poly(x, SR // g, sr // g, axis=0)
    return x


def mono(x):
    return x if x.ndim == 1 else x.mean(axis=1)


# ---------------------------------------------------------------- reading at any speed
_TAPS, _PH = 24, 1024


def _table(cut=0.95):
    k = np.arange(_TAPS) - _TAPS // 2 + 1
    fr = np.arange(_PH + 1)[:, None] / _PH
    d = k[None, :] - fr
    w = np.kaiser(4097, 7.5)
    ww = np.interp(d / (_TAPS / 2) * 2048 + 2048, np.arange(4097), w)
    t = cut * np.sinc(cut * d) * ww
    return t / t.sum(axis=1, keepdims=True)


_T = _table()


@njit(cache=True, fastmath=True)
def _warp(x, pos, T, taps, ph):
    n = len(x); out = np.zeros(len(pos)); h = taps // 2 - 1
    for i in range(len(pos)):
        p = pos[i]
        if p < 0 or p >= n - 1:
            continue
        a = int(p); f = (p - a) * ph; j = int(f); g = f - j; s = 0.0
        for k in range(taps):
            m = a + k - h
            if 0 <= m < n:
                s += x[m] * (T[j, k] * (1 - g) + T[j + 1, k] * g)
        out[i] = s
    return out


def warp(x, pos):
    """Read x at fractional sample positions (windowed sinc)."""
    return _warp(np.ascontiguousarray(x, dtype=np.float64), np.ascontiguousarray(pos, dtype=np.float64), _T, _TAPS, _PH)


def cents(c):
    return 2.0 ** (np.asarray(c) / 1200.0)


def hz(midi):
    return 440.0 * 2.0 ** ((np.asarray(midi, float) - 69.0) / 12.0)


def midi(f):
    return 69.0 + 12.0 * np.log2(np.asarray(f, float) / 440.0)


def db(x):
    return 20 * np.log10(np.maximum(np.abs(x), 1e-12))


def undb(d):
    return 10.0 ** (np.asarray(d, float) / 20.0)


# ---------------------------------------------------------------- filters
def _rbj(kind, f, q=0.707, gain=0.0):
    A = 10 ** (gain / 40); w = 2 * np.pi * min(f, SR * 0.49) / SR; c, s = np.cos(w), np.sin(w); al = s / (2 * q)
    if kind == "lp":
        b = [(1 - c) / 2, 1 - c, (1 - c) / 2]; a = [1 + al, -2 * c, 1 - al]
    elif kind == "hp":
        b = [(1 + c) / 2, -(1 + c), (1 + c) / 2]; a = [1 + al, -2 * c, 1 - al]
    elif kind == "bp":
        b = [al, 0, -al]; a = [1 + al, -2 * c, 1 - al]
    elif kind == "pk":
        b = [1 + al * A, -2 * c, 1 - al * A]; a = [1 + al / A, -2 * c, 1 - al / A]
    elif kind in ("ls", "hs"):
        r = 2 * np.sqrt(A) * al; m = 1 if kind == "ls" else -1
        b = [A * ((A + 1) - m * (A - 1) * c + r), m * 2 * A * ((A - 1) - m * (A + 1) * c), A * ((A + 1) - m * (A - 1) * c - r)]
        a = [(A + 1) + m * (A - 1) * c + r, -m * 2 * ((A - 1) + m * (A + 1) * c), (A + 1) + m * (A - 1) * c - r]
    b = np.array(b) / a[0]; a = np.array(a) / a[0]
    return np.concatenate([b, a])


@njit(cache=True, fastmath=True)
def _sos(s, x):
    n, c = x.shape; y = np.empty((n, c))
    for k in range(c):
        for i in range(n):
            y[i, k] = x[i, k]
        for j in range(s.shape[0]):
            b0, b1, b2, a1, a2 = s[j, 0], s[j, 1], s[j, 2], s[j, 4], s[j, 5]; z1 = 0.0; z2 = 0.0
            for i in range(n):
                u = y[i, k]; v = b0 * u + z1; z1 = b1 * u - a1 * v + z2; z2 = b2 * u - a2 * v
                if abs(z1) < 1e-25:
                    z1 = 0.0
                y[i, k] = v
    return y


def sos(s, x):
    s = np.ascontiguousarray(s, dtype=np.float64); x = np.ascontiguousarray(x, dtype=np.float64)
    return _sos(s, x) if x.ndim == 2 else _sos(s, x[:, None])[:, 0]


def eq(x, *bands):
    """bands: ("hp", 80), ("pk", 400, 1.0, -3), ("hs", 6000, .7, -2) …"""
    return sos(np.array([_rbj(b[0], b[1], b[2] if len(b) > 2 else 0.707, b[3] if len(b) > 3 else 0.0) for b in bands]), x)


def eq0(x, *bands):
    """The same without phase shift (the gain counts twice, so it is halved)."""
    k = np.array([_rbj(b[0], b[1], b[2] if len(b) > 2 else 0.707, (b[3] if len(b) > 3 else 0.0) / 2) for b in bands])
    return sos(k, sos(k, x)[::-1])[::-1]


def band(x, lo=None, hi=None, order=4):
    if lo and hi:
        s = sg.butter(order, [lo, hi], "bandpass", fs=SR, output="sos")
    elif lo:
        s = sg.butter(order, lo, "highpass", fs=SR, output="sos")
    else:
        s = sg.butter(order, hi, "lowpass", fs=SR, output="sos")
    return sg.sosfiltfilt(s, x, axis=0)


# ---------------------------------------------------------------- envelopes
def rms_env(x, win=0.03, hop=0.005):
    """Level (linear) every hop seconds."""
    x = mono(x); w = max(8, int(win * SR)); h = int(hop * SR)
    c = np.concatenate([[0], np.cumsum(x * x)])
    m = np.arange(0, len(x), h); a = np.clip(m - w // 2, 0, len(x)); b = np.clip(m + w // 2, 1, len(x))
    return np.sqrt(np.maximum(c[b] - c[a], 0) / np.maximum(b - a, 1))


def upsample(e, n, hop=0.005):
    return np.interp(np.arange(n), np.arange(len(e)) * int(hop * SR), e)


def smooth(e, win):
    win = int(win) | 1
    if win < 3:
        return e
    k = np.hanning(win + 2)[1:-1]; k /= k.sum()
    return np.convolve(np.pad(e, win // 2, mode="edge"), k, "valid")


def fade(x, a=0.0, r=0.0):
    x = x.copy(); n = len(x); a = min(int(a * SR), n); r = min(int(r * SR), n)
    if a:
        w = 0.5 - 0.5 * np.cos(np.pi * np.arange(a) / a); x[:a] = (x[:a].T * w).T
    if r:
        w = 0.5 + 0.5 * np.cos(np.pi * np.arange(1, r + 1) / r); x[n - r:] = (x[n - r:].T * w).T
    return x


def add(buf, x, at):
    """Mix x into buf at a sample position, cutting what does not fit."""
    a = int(at); s = 0
    if a < 0:
        s = -a; a = 0
    n = min(len(x) - s, len(buf) - a)
    if n > 0:
        buf[a:a + n] += x[s:s + n]


# ---------------------------------------------------------------- pitch
def f0_at(x, near=None, fmin=25.0, fmax=5000.0, tight=False, bar=False):
    """One pitch for a steady stretch of sound: autocorrelation for the octave,
    then the frequencies of the first partials for the cents. Bars and bells
    have no harmonic series: there only the lowest partial counts."""
    x = mono(x); n = len(x)
    if near:
        r = 2 ** ((0.9 if tight else 4) / 12); fmin, fmax = near / r, near * r
    w = np.hanning(n); N = 1 << int(np.ceil(np.log2(2 * n)))
    X = np.fft.rfft((x - x.mean()) * w, N)
    if near and (bar or tight):
        # a known note: every partial votes; in deep notes the fundamental swims with the room, so it counts little
        mag = np.abs(X); v = []
        for h in range(1, 2 if bar or near > 1500 else 8):
            a, b = int(fmin * h * N / SR), int(fmax * h * N / SR) + 2
            if b + 1 >= len(mag):
                break
            k = a + int(np.argmax(mag[a:b])); la, lb, lc = np.log(mag[k - 1:k + 2] + 1e-20); d = la - 2 * lb + lc
            v.append(((k + (np.clip(0.5 * (la - lc) / d, -1, 1) if d else 0)) * SR / N / h, mag[k] ** 0.6 * (0.15 if h == 1 and near < 180 else 1)))
        v.sort(); c = np.cumsum([q[1] for q in v]); m = float(v[int(np.searchsorted(c, c[-1] / 2))][0])
        close = [q for q in v if abs(1200 * np.log2(q[0] / m)) < 14]
        return float(np.average([q[0] for q in close], weights=[q[1] for q in close])), float(len(close) / len(v))
    ac = np.fft.irfft(np.abs(X) ** 2)[: n]
    wc = np.fft.irfft(np.abs(np.fft.rfft(w, N)) ** 2)[: n]
    nac = ac / np.maximum(wc, wc[0] * 1e-3) / (ac[0] / wc[0] + 1e-20)
    lo, hi = max(2, int(SR / fmax)), min(int(SR / fmin) + 1, n * 2 // 3)
    if hi <= lo + 2:
        return 0.0, 0.0
    seg = nac[lo:hi]; top = seg.max()
    pk = [i for i in range(1, len(seg) - 1) if seg[i] >= seg[i - 1] and seg[i] > seg[i + 1] and seg[i] > 0.9 * top]
    i = (pk[0] if pk else int(np.argmax(seg))) + lo
    if 1 <= i < n - 1:
        a, b, c = nac[i - 1], nac[i], nac[i + 1]; d = a - 2 * b + c
        i = i + (np.clip(0.5 * (a - c) / d, -1, 1) if d != 0 else 0)
    f = SR / i
    mag = np.abs(X); fs, ws = [], []
    for h in range(1, 9):                                 # refine on partials
        t = f * h * N / SR; r = max(2, int(N / n * 1.5))
        a = max(1, int(t) - r); b = int(t) + r + 2
        if b + 1 >= len(mag) or b <= a:
            break
        k = a + int(np.argmax(mag[a:b]))
        la, lb, lc = np.log(mag[k - 1:k + 2] + 1e-20); d = la - 2 * lb + lc
        fh = (k + (0.5 * (la - lc) / d if d else 0)) * SR / N
        if abs(1200 * np.log2(fh / h / f)) < 40:
            fs.append(fh / h); ws.append(mag[k] / h ** 0.5)
    if fs:
        f = float(np.average(fs, weights=ws))
    return f, float(top)


@njit(cache=True, fastmath=True)
def _yin(x, starts, W, lo, hi):
    out = np.zeros(len(starts)); q = np.zeros(len(starts))
    d = np.zeros(hi + 2)
    for s in range(len(starts)):
        a = starts[s]; run = 0.0; best = lo; bv = 1e9
        for t in range(1, hi + 2):
            v = 0.0
            for i in range(0, W):
                e = x[a + i] - x[a + i + t]; v += e * e
            run += v; d[t] = v * t / run if run > 0 else 1.0
        for t in range(lo, hi + 1):
            if d[t] < bv:
                bv = d[t]; best = t
        t = best; den = d[t - 1] - 2 * d[t] + d[t + 1]
        o = 0.5 * (d[t - 1] - d[t + 1]) / den if den != 0 else 0.0
        out[s] = t + o; q[s] = 1 - bv
    return out, q


def f0_track(x, near, hop=0.005, span=1.6, win=None):
    """Pitch over time around an expected note. Returns (f0, confidence) per hop."""
    x = mono(x); up = 1
    if near > 500:                                        # finer lag steps for high notes
        up = 4; x = sg.resample_poly(x, 4, 1)
    sr = SR * up; r = 2 ** (span / 12)
    lo, hi = max(2, int(sr / (near * r))), int(sr / (near / r)) + 1
    W = int((win or max(0.018, 3.0 / near)) * sr); x = np.concatenate([x, np.zeros(W + hi + 4)])
    st = np.arange(0, len(x) - W - hi - 3, int(hop * SR) * up)
    st = np.maximum(st - W // 2, 0)
    t, q = _yin(x, st, W, lo, hi)
    return sr / t, q


# ---------------------------------------------------------------- loudness (ITU-R BS.1770)
def _k_weighting():
    """The two filters of the standard, worked out for our own sampling rate."""
    f0, G, Q = 1681.974450955533, 3.999843853973347, 0.7071752369554196; K = np.tan(np.pi * f0 / SR); Vh = 10 ** (G / 20); Vb = Vh ** 0.4996667741545416
    a0 = 1 + K / Q + K * K; s1 = [(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0, 1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]
    f0, Q = 38.13547087602444, 0.5003270373238773; K = np.tan(np.pi * f0 / SR); a0 = 1 + K / Q + K * K
    return np.array([s1, [1, -2, 1, 1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]])


_K = _k_weighting()


def loudness_blocks(x, win=0.4, hop=0.1):
    x = x[:, None] if x.ndim == 1 else x
    y = sos(_K, x); w, h = int(win * SR), int(hop * SR)
    c = np.concatenate([[0], np.cumsum((y ** 2).sum(axis=1))])
    m = np.arange(0, max(1, len(y) - w + 1), h)
    return (c[np.minimum(m + w, len(y))] - c[m]) / w


def lufs(x):
    p = loudness_blocks(x); l = -0.691 + 10 * np.log10(np.maximum(p, 1e-12)); k = p[l > -70]
    if not len(k):
        return -120.0
    g = -0.691 + 10 * np.log10(k.mean()) - 10; k = p[l > max(g, -70)]
    return float(-0.691 + 10 * np.log10(k.mean()))


def short_term(x, win=3.0, hop=0.5):
    return -0.691 + 10 * np.log10(np.maximum(loudness_blocks(x, win, hop), 1e-10))


def true_peak(x):
    return float(db(np.max(np.abs(sg.resample_poly(x, 4, 1, axis=0)))))
