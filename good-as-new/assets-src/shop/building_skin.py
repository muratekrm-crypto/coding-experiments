"""One skin for a whole wall or floor, with everything that ever happened to it drawn in.

Stains, mends, cracks and old coats of paint aren't laid on top of the wall, they are regions of the
same mesh. So nothing flickers, nothing floats, and grazing light finds every edge.
"""
from dataclasses import dataclass

import numpy as np

from lib import *
from lib.chance import noise
from lib.curves import area
from lib.lean import jagged
from lib.solids import fill, inset, inside

Look = tuple        # material, colour, and perhaps shine


@dataclass
class Spot:
    """A region of a wall. `lift` metres higher or lower than the rest, over `soft` metres from its edge."""
    outline: np.ndarray
    look: Look | None = None
    lift: float = 0.0
    soft: float = 0.012
    step: float = 0.0       # points inside, for masks
    spine: np.ndarray | None = None     # the deepest line of a crack


def skin(outline, holes=(), spots=(), look: Look = ('plaster', 'plaster_old'), step=0.42, dense=(), deep=0.03, seed=1, sides: Look | None = None, torn=0) -> Shape:
    """`dense` lists (a, b, width, height, step): places with more points, so that masks can be painted there.
    `holes` are cut through; their edge goes back `deep` metres and is made of `sides`. The first `torn` of them
    are where plaster came down: it broke at a slant, and the break is as white as on the day it was mixed."""
    outer = _ccw(np.asarray(outline, float))
    holes = [_ccw(np.asarray(h, float))[::-1] for h in holes]
    rims = [denser(outer, step), *[denser(h, step if step > 5 else min(step, 0.3)) for h in holes]]
    loops, lines, at = [], [], 0

    def loop(q, closed=True):
        nonlocal at
        n = len(q)
        loops.append(q)
        lines.extend((at + i, at + (i + 1) % n) for i in range(n if closed else n - 1))
        at += n

    for s in spots:
        s.outline = _ccw(np.asarray(s.outline, float))
        loop(s.outline)
        if s.lift and s.spine is None:
            loop(inset(s.outline, s.soft))
        if s.spine is not None:
            loop(s.spine, closed=False)
    edges = np.concatenate([*[denser(r, 0.07) for r in rims], *[denser(q, 0.07) for q in loops]])

    rng = chance('skin', step, seed=seed)
    fields = [(*(outer.min(0) + outer.max(0)) / 2, *np.ptp(outer, axis=0), step), *dense]
    fields += [(*(s.outline.min(0) + s.outline.max(0)) / 2, *np.ptp(s.outline, axis=0), s.step) for s in spots if s.step]
    fine = []
    for a, b, w, h, d in sorted(fields, key=lambda f: f[4]):
        n = np.maximum(1, np.round(np.array([w, h]) / d)).astype(int)
        x, y = np.meshgrid(np.linspace(a - w / 2, a + w / 2, n[0] + 1), np.linspace(b - h / 2, b + h / 2, n[1] + 1))
        x[1::2] += d / 2     # rows like bricks give rounder triangles
        p = np.stack([x, y], -1).reshape(-1, 2) + rng.uniform(-0.16, 0.16, (x.size, 2)) * d
        p = p[inside(p, [outer])]
        p = p[~inside(p, holes)] if holes else p
        p = p[_away(p, edges) > d * 0.42]
        for q, e in fine:
            p = p[_away(p, q) > (d + e) * 0.36] if len(q) else p
        fine.append((p, d))
    extra = np.concatenate([*loops, *[p for p, _ in fine]])
    flat, tris = fill(rims, extra, lines)
    # Slivers squeezed to a line look nowhere.
    q = flat[tris]
    wide = np.abs((q[:, 1, 0] - q[:, 0, 0]) * (q[:, 2, 1] - q[:, 0, 1]) - (q[:, 1, 1] - q[:, 0, 1]) * (q[:, 2, 0] - q[:, 0, 0]))
    tris = tris[wide > 1e-9]
    used, tris = np.unique(tris, return_inverse=True)
    flat, tris = flat[used], tris.reshape(-1, 3)

    high = np.zeros(len(flat))
    for s in spots:
        if s.lift:
            here = np.flatnonzero(_within(flat, s.outline))
            if s.spine is not None:
                k = 1 - np.clip(_away(flat[here], denser(s.spine, 0.004, False)) / 0.003, 0, 1)
            else:
                k = np.clip(_away(flat[here], denser(s.outline, 0.01)) / s.soft, 0, 1)
            high[here] += s.lift * k
    top = Shape.from_faces(np.column_stack([flat[:, 0], high, -flat[:, 1]]), tris).material(*look)
    middle = flat[tris].mean(1)
    for s in spots:
        if s.look:
            top.material(*s.look, where=lambda *_, here=_within(middle, s.outline): here)
    parts = [top]
    for r in rims[1:1 + torn]:
        rows = _broken(r, deep, chance('broken', len(r), seed=seed))
        parts.append(Shape.grid(rows, True, False).material(look[0], 'white', -0.3).smooth(28))
    for r in rims[1 + torn:]:
        side = Shape.grid(np.stack([np.column_stack([r[:, 0], np.full(len(r), y), -r[:, 1]]) for y in (-deep, 0.0)], 1), True, False)
        parts.append(side.material(*(sides or look)))
    return join(parts).project(seed=seed)


def _broken(rim: np.ndarray, deep: float, rng) -> np.ndarray:
    """From the bricks up to the edge of the plaster that is left. It leans into the hole, more in one place than in the next."""
    out, n = [], len(rim)
    for low, wide in ((deep, 0.019), (deep * 0.55, 0.012), (0.004, 0.003), (0.0, 0.0)):
        q = inset(rim[::-1], wide)[::-1] if wide else rim
        q = rim + (q - rim) * rng.uniform(0.35, 1.3, n)[:, None]
        out.append(np.column_stack([q[:, 0], np.full(n, -low) + rng.normal(0, 0.0016, n) * (low > 0.005), -q[:, 1]]))
    return np.stack(out, 1)


def box_(a0, a1, b0, b1) -> np.ndarray:
    return np.array([(a0, b0), (a1, b0), (a1, b1), (a0, b1)], float)


def _ccw(q: np.ndarray) -> np.ndarray:
    return q if area(q) > 0 else q[::-1]


def _within(p: np.ndarray, outline: np.ndarray) -> np.ndarray:
    low, high = outline.min(0) - 1e-6, outline.max(0) + 1e-6
    near = ((p >= low) & (p <= high)).all(1)
    out = np.zeros(len(p), bool)
    if near.any():
        out[near] = inside(p[near], [outline])
    return out


def denser(q: np.ndarray, step: float, closed=True) -> np.ndarray:
    ends = np.roll(q, -1, 0) if closed else q[1:]
    parts = [np.linspace(a, b, max(1, int(np.ceil(np.linalg.norm(b - a) / step))), endpoint=False) for a, b in zip(q, ends)]
    return np.concatenate(parts if closed else [*parts, q[-1:]])


def _away(p: np.ndarray, q: np.ndarray) -> np.ndarray:
    """How far each point is from the nearest of many others."""
    out = np.full(len(p), np.inf)
    for i in range(0, len(q), 400):
        out = np.minimum(out, ((p[:, None] - q[None, i:i + 400]) ** 2).sum(2).min(1))
    return np.sqrt(out)


# --- what happens to walls ------------------------------------------------------------------------------------

def crack(points, wide=0.008, seed=1, look: Look = ('plaster', 'grey_dark'), deep=0.014) -> Spot:
    """A split that opens in the middle and dies away at both ends."""
    line = path([(p[0], 0, -p[1]) for p in points])
    count = max(5, int(line.length / 0.115))
    q = line.at(np.linspace(0, 1, count))[:, [0, 2]] * [1, -1]
    rng = chance('crack', count, seed=seed)
    q[1:-1] += rng.uniform(-0.022, 0.022, (count - 2, 2))
    ahead = np.gradient(q, axis=0)
    side = np.stack([-ahead[:, 1], ahead[:, 0]], 1) / np.linalg.norm(ahead, axis=1)[:, None]
    w = wide * np.sin(np.linspace(0, np.pi, count)) ** 0.6 * rng.uniform(0.5, 1.2, count) / 2
    edge = np.concatenate([q[:1], (q - side * w[:, None])[1:-1], q[-1:], (q + side * w[:, None])[1:-1][::-1]])
    return Spot(edge, look, -deep, spine=q[1:-1])


def joint(points, wide: float, seed: int, look: Look) -> Spot:
    """A gap of one width, where two things meet that were made on different days."""
    q = np.asarray(points, float)
    rng = chance('joint', len(q), seed=seed)
    ahead = np.gradient(q, axis=0)
    side = np.stack([-ahead[:, 1], ahead[:, 0]], 1) / np.linalg.norm(ahead, axis=1)[:, None]
    w = wide / 2 * rng.uniform(0.5, 1.5, len(q))[:, None]
    w[[0, -1]] *= 0.1
    return Spot(np.concatenate([q - side * w, (q + side * w)[::-1]]), look)


def blot(at, w: float, h: float, seed: int, rough=0.13, lean=0.0, points=None) -> np.ndarray:
    """The edge of something that spread, broke off or was smeared on. `lean` turns it, in degrees."""
    n = points or int(np.clip((w + h) * 14, 13, 40))
    rng = chance('blot', w, h, seed=seed)
    a = np.arange(n) / n * 2 * np.pi
    k = 1 + rough * sum(np.sin(a * m + rng.uniform(0, 6.3)) * rng.uniform(0.4, 1) / m ** 0.6 for m in range(2, 6)) + rng.normal(0, rough * 0.25, n)
    q = np.stack([np.cos(a) * w / 2, np.sin(a) * h / 2], 1) * k[:, None]
    c, s = np.cos(np.radians(lean)), np.sin(np.radians(lean))
    return q @ np.array([[c, s], [-s, c]]) + np.asarray(at, float)


def coats(at, w: float, h: float, looks, seed: int, lean=0.0, lift=0.0011) -> list[Spot]:
    """Scraped through one coat of paint after the other, each a little less far than the last."""
    outer = blot(at, w, h, seed, 0.1, lean, 34)
    middle = outer.mean(0)
    rng = chance('coats', w, h, seed=seed)
    out, k = [], np.ones(len(outer))
    for look in looks:
        q = middle + (outer - middle) * k[:, None]
        out.append(Spot(q, look, -lift, 0.004))
        a = np.arange(len(outer)) / len(outer) * 2 * np.pi
        less = 0.55 + 0.45 * np.sin(a * 3 + rng.uniform(0, 6.3)) + 0.3 * np.sin(a * 5 + rng.uniform(0, 6.3)) + rng.uniform(-0.15, 0.15, len(a))
        k = k * (1 - np.clip(0.17 * less, 0.03, 0.34))
    return out


def mend(outline, look: Look, lift=0.004, soft=0.02, step=0.0) -> Spot:
    """New plaster on old, never quite level."""
    return Spot(np.asarray(outline, float), look, lift, soft, step)


def runs(left: float, right: float, top: float, drops, seed: int) -> np.ndarray:
    """What ran down a wall: from a line at the top, one tongue for each length in `drops`."""
    rng = chance('runs', left, right, seed=seed)
    each = (right - left) / len(drops)
    q = [(right, top), (left, top)]
    for i, long in enumerate(drops):
        a, w = left + each * (i + 0.5) + rng.uniform(-0.12, 0.12) * each, each * rng.uniform(0.16, 0.3)
        root = top - min(long * 0.25, 0.05 + 0.05 * rng.random())
        q += [(left + each * (i + 0.04), root), (a - w * 0.6, top - long * 0.55), (a - w * 0.55, top - long * 0.94), (a, top - long), (a + w * 0.6, top - long * 0.92), (a + w * 0.55, top - long * 0.5),
              (left + each * (i + 0.96), root - 0.01)]
    return np.array(q)


def smear(at, w: float, h: float, seed: int, lean=0.0) -> np.ndarray:
    """New plaster as a trowel leaves it: straight sides, corners cut off, and on some of the sides the
    ends of the sweeps, one a little longer than the next."""
    rng = chance('smear', w, h, seed=seed)
    q = []
    for side, (d, out) in enumerate((((1, 0), (0, -1)), ((0, 1), (1, 0)), ((-1, 0), (0, 1)), ((0, -1), (-1, 0)))):
        long, deep = (w, h) if side % 2 == 0 else (h, w)
        n = int(np.clip(round(long / rng.uniform(0.09, 0.15)), 2, 8)) if rng.random() < 0.6 else 1
        cuts = np.sort(np.concatenate([[0.08, 0.92], rng.uniform(0.15, 0.85, n - 1)]))
        for a, b in zip(cuts, cuts[1:]):
            reach = 0.5 + (rng.uniform(-0.08, 0.1) if n > 1 else rng.uniform(-0.03, 0.03))
            for t, more in ((a + 0.015, 0.0), (b - 0.005, rng.uniform(-0.02, 0.05))):
                q.append(np.array(d) * (t - 0.5) * long + np.array(out) * deep * (reach + more))
    c, s = np.cos(np.radians(lean)), np.sin(np.radians(lean))
    return np.array(q) @ np.array([[c, s], [-s, c]]) + np.asarray(at, float)


def pale(at, w: float, h: float, seed: int, look: Look = ('plaster', 'cream'), lean=0.0) -> Spot:
    """Where something hung for years. Its edge is as straight as smoke draws it."""
    rng = chance('pale', w, h, seed=seed)
    q = denser(np.array([(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]), 0.09)
    q = q + rng.uniform(-0.0022, 0.0022, q.shape)
    c, s = np.cos(np.radians(lean)), np.sin(np.radians(lean))
    return Spot(q @ np.array([[c, s], [-s, c]]) + np.asarray(at, float), look)


def fallen(at, w: float, h: float, seed: int, lean=0.0) -> np.ndarray:
    """The edge of plaster that came down: straight breaks, not curves."""
    q = jagged((0, 0), w, h, seed, 0.17, 15)
    c, s = np.cos(np.radians(lean)), np.sin(np.radians(lean))
    return q @ np.array([[c, s], [-s, c]]) + np.asarray(at, float)


def tide(outline, reach=0.05, dark=0.9, fill_=0.4, seed=1):
    """A mask for damp: it dried again and again, and each time it left its rim. Give it to `paint`."""
    q = denser(np.asarray(outline, float), 0.03)

    def f(p, n):
        flat = np.column_stack([p[:, 0], -p[:, 2]])
        within = _within(flat, np.asarray(outline, float))
        d = _away(flat, q)
        rim = np.exp(-(d / reach) ** 2)
        body = fill_ * (0.75 + 0.35 * noise(np.column_stack([flat, np.zeros(len(flat))]), 0.3, seed))
        return np.where(within, np.maximum(rim * dark, body), rim ** 3 * dark * 0.6)
    return f
