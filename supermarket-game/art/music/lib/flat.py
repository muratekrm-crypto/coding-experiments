"""The room above the shop: carpet, a sofa, curtains, a wall of framed people. Somebody plays there for herself, so it is
one place and not two loudspeakers: everything is the same left and right, and the file is mono.

ceiling() is what the shop hears of it, for judging a piece while one writes it. The game does the same with the same
numbers in src/audio/speaker.ts."""
from functools import lru_cache
import numpy as np
from . import dsp, mix, room
from .config import SR

FILE = dict(rate="64k", channels=1, album="Upstairs")
SIZE = np.array([4.6, 3.8, 2.6]); PIANO = np.array([.9, .45, .95]); EAR = np.array([2.3, 1.9, 1.3])


@lru_cache(1)
def answer():
    """Walls, floor and ceiling up to the third time, then a short dark tail."""
    n = int(.42 * SR); h = np.zeros(n); d0 = np.linalg.norm(PIANO - EAR)
    for ix in range(-3, 4):
        for iy in range(-3, 4):
            for iz in range(-3, 4):
                order = abs(ix) + abs(iy) + abs(iz)
                if order and order <= 3:
                    p = np.array([i * S + s if i % 2 == 0 else (i + 1) * S - s for i, S, s in zip((ix, iy, iz), SIZE, PIANO)]); r = np.linalg.norm(p - EAR); k = (r - d0) / 343 * SR
                    if k < n - 1:
                        h[int(k)] += .58 ** order * d0 / r * (1 if (ix + iy) % 2 else -1)
    t = np.arange(n) / SR; tail = np.random.default_rng(4).standard_normal(n) * np.exp(-6.91 * t / .36) * np.clip((t - .008) / .02, 0, 1); tail = dsp.eq(tail, ("lp", 2400, .6), ("hp", 160, .6)); tail /= np.sqrt((tail ** 2).sum())
    return dsp.eq(h, ("lp", 4200, .55), ("hp", 120, .6)) + tail * .30


class Desk:
    def __init__(self, total, wet=-6.0):
        self.n = int(total * SR); self.wet = wet; self.stems = {}

    def add(self, name, x, trim=0.0, eq=(), ride=()):
        """trim in dB: all three parts come from the same instrument, so nobody gets a fader of their own."""
        x = np.concatenate([x[: self.n], np.zeros(max(0, self.n - len(x)))]) * 10 ** (trim / 20); x = dsp.eq(x, *eq) if eq else x
        if len(ride):
            t = np.arange(0, self.n + 441, 441); r = dsp.smooth(np.interp(t / SR, [a for a, _ in ride], [b for _, b in ride]), 31); x = x * 10 ** (np.interp(np.arange(self.n), t, r) / 20)
        y = x + room.conv(x, answer()) * 10 ** (self.wet / 20); self.stems[name] = np.stack([y, y], 1); return self

    def stem(self, name):
        return self.stems[name]

    def sum(self):
        return sum(self.stems.values())


def master(x, lufs, eq=(), glue=(5.0, 1.9), ceil=-2.3):
    """No tape and no glue one could hear: a hand on the fader that knows how soft the soft places may become."""
    x = x * 10 ** ((-20 - dsp.lufs(x)) / 20); x = dsp.eq(x, *eq) if eq else x; x, gr = mix.compress(x, thr=-20 - glue[0] + 3, ratio=glue[1], att=.006, rel=.22)
    for _ in range(2):
        x = x * 10 ** ((lufs - dsp.lufs(x)) / 20); y, lim = mix.limit(x, ceil)
    return y, dict(glue=round(float(-gr.min()), 2), glue_mean=round(float(-gr.mean()), 2), limiter=round(float(lim), 2))


BOARDS = (("hp", 110, .7), ("pk", 190, .8, 6.0), ("pk", 360, 1.0, 2.0), ("pk", 600, 1.0, 3.0), ("lp", 1500, .7), ("lp", 2400, .6))


def ceiling(x):
    return dsp.eq(x, *BOARDS)


def small(x):
    """And then out of a telephone or a flat computer."""
    return dsp.eq(x, ("hp", 260, .8), ("hp", 200, .7))
