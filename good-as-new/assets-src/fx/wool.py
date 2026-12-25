"""Pulls the tufts of cotton that steam, smoke and dust are made of: `python3 assets-src/fx/wool.py [--sheet <file.png>]`.

Nothing is painted. Each tuft is a few thousand curled fibres round a handful of lumps, laid over each other
and looked at from the front. One picture holds sixteen of them, four rows of four: two rows of clumps as they
come out of the bag, a row that has been pulled apart, a row of long combed strands. As with the crafts, the
picture is four grey tiles, one for each channel:

    leans along U | leans along V
    height        | how much is there

The last one is made to be cut at a rising height: first the fuzz goes, then the thin places tear, and what is
left in the end are single threads. That is how all of it disappears in the game, and never by fading.
"""
import argparse
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'textures'))
from field import dice  # noqa: E402

OUT = Path(__file__).resolve().parents[2] / 'public' / 'assets' / 'fx' / 'wool.webp'
SIDE = 256          # of one tuft in the game
FINE = SIDE * 2     # and while it is made
QUALITY = 80
SPAN = np.linspace(-1, 1, FINE, endpoint=False) + 1 / FINE
U, V = np.meshgrid(SPAN, SPAN)


def soft(field, pixels):
    """A gaussian blur that doesn't come back in at the other side."""
    wide = int(pixels * 3) + 1
    x = np.arange(-wide, wide + 1)
    kernel = np.exp(-0.5 * (x / pixels) ** 2)
    kernel /= kernel.sum()
    n = FINE + 2 * wide
    turned = np.fft.rfft(kernel, n)
    for axis in (0, 1):
        shape = [1, 1]
        shape[axis] = turned.size
        back = np.fft.irfft(np.fft.rfft(field, n, axis=axis) * turned.reshape(shape), n, axis=axis)
        field = np.take(back, np.arange(wide, wide + FINE), axis=axis)
    return field


def lay(x, y, z, weight):
    """Fibres as rows of points: how many lie on each other, and how high the topmost is."""
    i = ((x + 1) * 0.5 * FINE).astype(int)
    j = ((y + 1) * 0.5 * FINE).astype(int)
    good = (i >= 0) & (i < FINE) & (j >= 0) & (j < FINE)
    at = j[good] * FINE + i[good]
    many = np.bincount(at, weight[good], FINE * FINE).reshape(FINE, FINE)
    top = np.full(FINE * FINE, -1.0)
    np.maximum.at(top, at, z[good])
    return many, top.reshape(FINE, FINE)


def clump(rng, spread, lumps, fibres, long, pulled):
    """A bag of cotton gives soft lumps. Its fibres lie side by side in locks, so it tears along them."""
    n = int(rng.integers(*lumps))
    at = []
    while len(at) < n:
        a, r = rng.uniform(0, 2 * np.pi), spread * np.sqrt(rng.uniform(0, 1))
        p = np.array([r * np.cos(a), r * np.sin(a) * (1 - 0.4 * pulled)])
        if all(np.hypot(*(p - q[:2])) > spread * 0.30 for q in at):
            at.append(np.array([*p, rng.uniform(0.17, 0.44) * (1.2 - 0.5 * r / spread)]))
    at = np.array(at)
    at[:, :2] -= np.average(at[:, :2], axis=0, weights=at[:, 2] ** 2)
    # Nobody has rolled them into balls: every outline is bent by the same few waves.
    waves = [(rng.uniform(2, 8), rng.uniform(2, 8), rng.uniform(0, 6.28), rng.uniform(0, 6.28), rng.uniform(0.02, 0.07)) for _ in range(5)]
    bu = U + sum(m * np.sin(f * V + p + 1.3 * U) for f, _, p, _, m in waves)
    bv = V + sum(m * np.sin(g * U + q - 1.1 * V) for _, g, _, q, m in waves)
    dome = np.zeros((FINE, FINE))
    for cx, cy, r in at:
        d2 = ((bu - cx) ** 2 + (bv - cy) ** 2) / (r * r)
        dome += (0.8 * r * np.maximum(0, 1 - d2) ** 1.1) ** 3
    dome = soft(np.cbrt(dome), FINE * 0.010)

    k = rng.choice(n, fibres, p=at[:, 2] ** 2 / np.sum(at[:, 2] ** 2))
    a, r = rng.uniform(0, 2 * np.pi, fibres), at[k, 2] * 1.02 * np.sqrt(rng.uniform(0, 1, fibres))
    x, y, z = at[k, 0] + r * np.cos(a), at[k, 1] + r * np.sin(a), rng.uniform(0, 1, fibres)
    base, f = rng.uniform(0, 6.28), rng.uniform(1.6, 3.4, 4)
    q = rng.uniform(0, 6.28, 4)
    combing = lambda x, y: base + (1.6 - pulled) * (np.sin(f[0] * x + q[0]) + np.sin(f[1] * y + q[1])) + 0.5 * np.sin(2.1 * f[2] * (x + y) + q[2])
    own, curl = rng.normal(0, 0.45, fibres), rng.normal(0, 1.4, fibres)
    steps = 150
    stride = np.minimum(rng.gamma(4.0, long / 4, fibres), 1.1) / steps
    px, py = np.empty((fibres, steps)), np.empty((fibres, steps))
    for i in range(steps):
        t = i / steps
        angle = combing(x, y) + own + curl * t
        x, y = x + np.cos(angle) * stride, y + np.sin(angle) * stride
        px[:, i], py[:, i] = x, y
    taper = np.sin(np.pi * np.linspace(0.02, 0.98, steps)) ** 0.5
    many, top = lay(px, py, np.repeat(z[:, None], steps, 1), taper[None] * stride[:, None] / stride.mean())
    return many, top, dome


def combed(rng, fibres, locks):
    """
    Combed out along V until one sees through it: thin locks that all follow the same slow bends, part and
    meet again. No two fibres end in the same place, and every end rolls up a little.
    """
    k = rng.integers(0, locks, fibres)
    x = (np.linspace(-0.42, 0.42, locks) + rng.normal(0, 0.05, locks))[k] + rng.normal(0, 0.075, fibres)
    y = rng.uniform(-0.45, 0.25, locks)[k] + rng.normal(0, 0.24, fibres)
    f, q = rng.uniform(2.0, 3.4, 3), rng.uniform(0, 6.28, 3)
    own, curl = rng.normal(0, 0.30, fibres) + rng.normal(0, 0.10, locks)[k], rng.normal(0, 2.2, fibres)
    crimp, beat = rng.uniform(0, 6.28, fibres), rng.uniform(28, 60, fibres)
    half = 260
    stride = rng.uniform(0.20, 0.62, fibres) / half
    px, py = np.empty((fibres, 2 * half)), np.empty((fibres, 2 * half))
    # From the middle of each to both of its ends.
    for side in (0, 1):
        u, v, sign = x.copy(), y.copy(), 1 - 2 * side
        for i in range(half):
            t = i / half
            angle = np.pi / 2 + 0.85 * np.sin(f[0] * v + q[0]) + 0.35 * np.sin(f[1] * u * 1.5 + q[1]) + own + curl * t ** 3 + 0.45 * np.sin(beat * t + crimp)
            u, v = u + sign * np.cos(angle) * stride, v + sign * np.sin(angle) * stride
            at = half + i if side == 0 else half - 1 - i
            px[:, at], py[:, at] = u, v
    px = (px - px.mean() * 0.9) * 1.12
    py = (py - py.mean() * 0.9) * 1.25
    taper = np.cos(np.linspace(-1, 1, 2 * half) * np.pi / 2) ** 0.7
    z = rng.uniform(0, 0.12, fibres)[:, None]
    many, top = lay(px, py, np.repeat(z, 2 * half, 1), taper[None] * stride[:, None] / stride.mean())
    dome = soft(many, FINE * 0.030)
    return many, top, 0.12 * dome / np.quantile(dome[dome > 1e-3], 0.97)


def tuft(many, top, dome, thick, locks):
    """From fibres to the four channels. `locks` is how much of it holds together in strands."""
    many = soft(many, thick)
    many = many / np.quantile(many[many > 1e-3], 0.90)
    body = np.clip(soft(dome, FINE * 0.02) * 3.4, 0, 1)
    strands = soft(many, thick * 3)
    strands = np.clip(strands / np.quantile(strands[strands > 1e-3], 0.95), 0, 1)
    # Never a hard rim of its own: whatever ends before the edge of the tile has ended in fibres.
    rim = np.clip((0.99 - (U ** 8 + V ** 8) ** 0.125) / 0.22, 0, 1) ** 0.7
    line = np.clip(many, 0, 1.3)
    there = np.clip((1 - locks) * body * (0.45 + 0.55 * strands) + locks * strands * np.sqrt(np.clip(body * 1.4 + 0.12, 0, 1)) + 0.30 * line - 0.10, 0, 1) * rim
    high = dome + 0.030 * strands * body + 0.016 * line * np.clip(body + 0.2, 0, 1) + 0.010 * np.clip(soft(np.maximum(top, 0), 1.0), 0, 1)
    high = soft(high, 1.0)
    gy, gx = np.gradient(high, 2 / FINE)
    length = np.sqrt(1 + (0.95 * gx) ** 2 + (0.95 * gy) ** 2)
    return -0.95 * gx / length, -0.95 * gy / length, np.clip(high / 0.55, 0, 1), there


def halved(x):
    return (x[::2, ::2] + x[1::2, ::2] + x[::2, 1::2] + x[1::2, 1::2]) / 4


def all_tufts():
    made = []
    for i in range(16):
        rng = dice(f'wool {i}')
        if i < 8:
            made.append(tuft(*clump(rng, 0.52, (8, 13), 5200, 0.42, 0.25), 1.4, 0.35))
        elif i < 12:
            made.append(tuft(*clump(rng, 0.58, (6, 10), 1500, 0.75, 0.9), 1.5, 0.75))
        else:
            made.append(tuft(*combed(rng, 420, int(rng.integers(5, 8))), 1.5, 0.75))
    return [[halved(channel) for channel in one] for one in made]


def main():
    ask = argparse.ArgumentParser()
    ask.add_argument('--sheet')
    sheet = ask.parse_args().sheet
    tufts = all_tufts()
    grid = lambda c: np.block([[tufts[r * 4 + k][c] for k in range(4)] for r in range(4)])
    nx, ny, high, there = (grid(c) for c in range(4))
    whole = np.block([[nx * 0.5 + 0.5, ny * 0.5 + 0.5], [high, there]]) * 255
    OUT.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(np.clip(np.round(whole), 0, 255).astype(np.uint8), 'L').save(OUT, quality=QUALITY, method=6)
    print(f'{OUT.name}: {OUT.stat().st_size / 1000:.0f} kB')
    if sheet:
        nz = np.sqrt(np.maximum(0, 1 - nx ** 2 - ny ** 2))
        light = np.clip(0.45 + 0.55 * (-0.5 * nx - 0.6 * ny + 0.62 * nz), 0, 1) * (0.72 + 0.28 * np.clip(high * 2.2, 0, 1))
        rows = []
        for cut in (0.03, 0.28, 0.5):
            cover = np.clip((there - cut) / 0.26, 0, 1)
            rows.append(0.12 * (1 - cover) + cover * light)
        Image.fromarray((np.clip(np.hstack(rows), 0, 1) ** (1 / 1.6) * 255).astype(np.uint8), 'L').save(sheet)


if __name__ == '__main__':
    main()
