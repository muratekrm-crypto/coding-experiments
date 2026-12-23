"""Pictures of sound, drawn with Pillow only."""
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from . import dsp
from .config import SR

INK, DIM, PAPER, GRID = (38, 34, 30), (130, 120, 108), (250, 245, 234), (224, 214, 196)
ORANGE, TEAL, MUSTARD, PLUM = (214, 92, 40), (30, 122, 128), (206, 154, 34), (122, 62, 104)
_RAMP = np.array([[250, 245, 234], [244, 214, 150], [226, 140, 66], [170, 62, 60], [84, 34, 74], [24, 16, 40]], float)


def font(size):
    return ImageFont.load_default(size)


def ramp(v):
    v = np.clip(v, 0, 1) * (len(_RAMP) - 1); i = np.minimum(v.astype(int), len(_RAMP) - 2); f = (v - i)[..., None]
    return (_RAMP[i] * (1 - f) + _RAMP[i + 1] * f).astype(np.uint8)


def spectrogram(x, w, h, lo=40, hi=16000, floor=-78, nfft=4096, tilt=3.0):
    """Log-frequency picture; tilt lifts the treble by so many dB per octave so that music looks even."""
    x = dsp.mono(x); n = nfft; win = np.hanning(n); c = np.linspace(0, max(1, len(x) - 1), w).astype(int)
    y = np.pad(x, (n // 2, n)); S = np.zeros((h, w)); f = np.geomspace(hi, lo, h); fr = np.fft.rfftfreq(n, 1 / SR)
    edge = np.geomspace(hi * (hi / lo) ** (.5 / h), lo * (hi / lo) ** (-.5 / h), h + 1)
    ia = np.searchsorted(fr, edge[1:]); ib = np.maximum(np.searchsorted(fr, edge[:-1]), ia + 1)
    for j in range(w):
        m = np.abs(np.fft.rfft(y[c[j]:c[j] + n] * win)) ** 2; q = np.concatenate([[0], np.cumsum(m)])
        v = (q[ib] - q[ia]) / (ib - ia); S[:, j] = 10 * np.log10(v + 1e-20)
    S += tilt * np.log2(f / 1000)[:, None]; S -= np.percentile(S, 99.7)
    return Image.fromarray(ramp((S - floor * .82) / (-floor * .82)))


def label_freqs(d, x0, y0, w, h, lo=40, hi=16000, size=11):
    for f in (50, 100, 200, 500, 1000, 2000, 5000, 10000):
        if lo < f < hi:
            y = y0 + h * np.log(hi / f) / np.log(hi / lo)
            d.line([(x0 - 4, y), (x0, y)], fill=INK); d.text((x0 - 6, y), f"{f//1000}k" if f >= 1000 else str(f), fill=INK, font=font(size), anchor="rm")


def wave(d, x, x0, y0, w, h, col=INK, peak=None):
    x = dsp.mono(x); e = np.linspace(0, len(x), w + 1).astype(int); p = peak or max(1e-6, np.abs(x).max())
    for i in range(w):
        s = x[e[i]:max(e[i] + 1, e[i + 1])]
        if len(s):
            d.line([(x0 + i, y0 + h / 2 - s.max() / p * h / 2), (x0 + i, y0 + h / 2 - s.min() / p * h / 2)], fill=col)


def plot(d, xs, ys, x0, y0, w, h, xr, yr, col=ORANGE, width=2):
    px = x0 + (np.asarray(xs) - xr[0]) / (xr[1] - xr[0]) * w; py = y0 + h - (np.clip(ys, *yr) - yr[0]) / (yr[1] - yr[0]) * h
    d.line(list(zip(px.tolist(), py.tolist())), fill=col, width=width)


def sheet(items, path, cols=4, w=300, h=170, **kw):
    """Contact sheet of spectrograms: items = [(title, sound), …]"""
    rows = -(-len(items) // cols); im = Image.new("RGB", (cols * (w + 40) + 10, rows * (h + 30) + 10), PAPER); d = ImageDraw.Draw(im)
    for k, (t, x) in enumerate(items):
        x0, y0 = 36 + (k % cols) * (w + 40), 22 + (k // cols) * (h + 30)
        im.paste(spectrogram(x, w, h, **kw), (x0, y0)); label_freqs(d, x0, y0, w, h, kw.get("lo", 40), kw.get("hi", 16000), 9)
        d.text((x0, y0 - 16), t, fill=INK, font=font(12))
    im.save(path)
