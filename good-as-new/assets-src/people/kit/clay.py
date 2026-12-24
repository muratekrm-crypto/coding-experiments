"""A `Lump` that is quick with a hundred small steps, as faces and folds have them.

The library asks every step about every point. Here points are sorted into small boxes first, and a
box only asks the steps that reach into it: the same shapes, twenty times as fast.
"""
import numpy as np

from hands.sculpt import CM, line, onto
from lib import Lump, Solid

BOX = 0.03                                                       # metres
FAR = 1.0


class Clay(Lump):
    def _value(self, p: np.ndarray, which=False):
        p = np.asarray(p, float)
        d, owner = np.empty(len(p)), np.full(len(p), -1)
        if not len(p):
            return (d, owner) if which else d
        cell = np.floor(p / BOX).astype(np.int64) + 1000
        key = (cell[:, 0] * 4000 + cell[:, 1]) * 4000 + cell[:, 2]
        order = np.argsort(key, kind='stable')
        starts = np.concatenate([[0], np.flatnonzero(np.diff(key[order])) + 1])
        q = p[order]
        low, high = np.minimum.reduceat(q, starts), np.maximum.reduceat(q, starts)
        s_low, s_high = np.array([s.low for _, s, _, _ in self.steps]), np.array([s.high for _, s, _, _ in self.steps])
        gap = np.maximum(np.maximum(s_low[None] - high[:, None], low[:, None] - s_high[None]), 0)
        gap = np.sqrt((gap ** 2).sum(2))
        reach = np.array([r * 2 + 0.002 for _, _, r, _ in self.steps])
        adds = np.array([kind == 'add' for kind, _, _, _ in self.steps])
        near = gap < reach
        away = np.where(adds & ~near, gap, FAR).min(1)
        ends = np.append(starts[1:], len(p))
        out, mine = np.empty(len(p)), np.full(len(p), -1)
        for g, (a, b) in enumerate(zip(starts, ends)):
            out[a:b], mine[a:b] = self._box(q[a:b], np.flatnonzero(near[g]), away[g], which)
        d[order], owner[order] = out, mine
        return (d, owner) if which else d

    def _box(self, p, steps, away: float, which: bool):
        d, owner = np.full(len(p), FAR), np.full(len(p), -1)
        for i in steps:
            kind, s, r, _ = self.steps[i]
            b = s.f(p)
            if kind == 'press':
                d += b
                continue
            a = -d if kind == 'cut' else d
            if which:
                owner[b < a] = i
            if r > 0:
                h = np.maximum(r * 1.6 - np.abs(a - b), 0) / (r * 1.6)
                m = np.minimum(a, b) - h * h * r * 0.4
            else:
                m = np.minimum(a, b)
            d = -m if kind == 'cut' else m
        return np.minimum(d, away), owner


def clay(blend=0.01, material=None) -> Clay:
    return Clay(blend, material)


# --- beads and strokes: as in hands/sculpt.py, but all pieces of a line at once ---------------------------------------

class _Bead:
    """Distance to a line whose thickness changes along it. Metres."""

    def __init__(self, curve, radii):
        t = curve.stations(angle=16)
        p = curve.at(t)
        if curve.closed:
            p, t = np.concatenate([p, p[:1]]), np.append(t, 1.0)
        self.p, self.a, self.way = p, p[:-1], np.diff(p, axis=0)
        self.long = np.maximum((self.way ** 2).sum(1), 1e-18)
        self.t0, self.dt = t[:-1], np.diff(t)
        self.t, self.r = t, np.interp(t, np.linspace(0, 1, len(radii)), radii)

    def nearest(self, q):
        off = q[:, None] - self.a[None]
        s = np.clip(np.einsum('ijk,jk->ij', off, self.way) / self.long, 0, 1)
        off -= s[..., None] * self.way
        d2 = np.einsum('ijk,ijk->ij', off, off)
        best = d2.argmin(1)
        row = np.arange(len(q))
        return np.sqrt(d2[row, best]), self.t0[best] + self.dt[best] * s[row, best]


def bead(points, r, closed=False) -> Solid:
    """A round bead along a soft line, cm; `r` is one radius or one per point, blended between."""
    b = _Bead(line(points, closed), np.asarray(r, float) * CM * np.ones(len(points)))
    big = b.r.max()

    def f(q):
        d, t = b.nearest(q)
        return d - np.interp(t, b.t, b.r)
    return Solid(f, b.p.min(0) - big, b.p.max(0) + big)


def stroke(lump: Lump, points, deep, width, ends=(0.25, 0.25), bank=0.0, soft=False, stick=True) -> Lump:
    """A line drawn with a modelling tool: `deep` cm into the clay and `width` cm wide, fading out towards
    both ends. `bank` pushes up the clay beside it. A negative `deep` raises a fold. The points only have
    to be near the skin."""
    if stick:
        points = onto(lump, line(points).at(np.linspace(0, 1, max(len(points) * 2, 5))) / CM)
    b = _Bead(line(points), np.ones(2))
    half = width * CM / 2
    reach = half * (2 if bank else 1)

    def f(p):
        d, t = b.nearest(p)
        fade = np.ones(len(p))
        for end, at in ((ends[0], t), (ends[1], 1 - t)):
            if end > 0:
                s = np.clip(at / end, 0, 1)
                fade = fade * s * s * (3 - 2 * s)
        x = d / half
        inside = np.clip(1 - x, 0, 1)
        push = np.clip(1 - x * x, 0, 1) ** 2 if soft else inside * inside * (1 + 0.6 * x)
        if bank:
            push = push - bank * np.clip(1 - ((x - 1.15) / 0.75) ** 2, 0, 1) ** 2
        return deep * CM * fade * push
    lump.steps.append(('press', Solid(f, b.p.min(0) - reach, b.p.max(0) + reach), 0, None))
    return lump
