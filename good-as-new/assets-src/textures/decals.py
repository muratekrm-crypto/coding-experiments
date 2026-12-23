"""Stains and marks for decals: python3 assets-src/textures/decals.py [--sheet file.png]

One grey picture, four across and two down, white where the ink is. What the ink is made of, oil or
chalk or soot, is up to the material that is laid through it.
"""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image

from field import SIZE, blur, cloud, dice, grid, halved, smooth

OUT = Path(__file__).resolve().parents[2] / 'public/assets/tex/decal/marks.webp'
NAMES = ('oil', 'drops', 'tyre', 'damp', 'soot', 'runs', 'scuffs', 'tally')


def rim(margin: float = 0.03) -> np.ndarray:
    """Nothing may reach the edge of its cell, or it would show in the neighbour's."""
    u, v = grid()
    return smooth(0.004, margin, np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)))


def blob(x: float, y: float, radius: float, uneven: np.ndarray, soft: float) -> np.ndarray:
    u, v = grid()
    return 1 - smooth(radius - soft, radius + soft, np.hypot(u - x, v - y) + uneven)


def oil(rng):
    uneven = cloud(rng, 1.5, 14, 1.4) * 0.030 + cloud(rng, 14, 60, 0.8) * 0.004
    pool = blob(0.47, 0.5, 0.25, uneven, 0.018)
    halo = blob(0.47, 0.5, 0.33, uneven * 1.4, 0.055) * (0.36 + 0.09 * cloud(rng, 20, 160, 0.3))
    out = np.maximum(pool * np.clip(0.88 + cloud(rng, 3, 30, 1) * 0.1, 0, 1), halo)
    for _ in range(26):
        angle, away = rng.uniform(0, 2 * np.pi), 0.27 + abs(rng.normal(0, 0.09))
        out = np.maximum(out, blob(0.47 + np.cos(angle) * away, 0.5 + np.sin(angle) * away, rng.uniform(0.003, 0.017), uneven * 0.12, 0.003) * rng.uniform(0.6, 1))
    return out


def drops(rng):
    uneven = cloud(rng, 8, 40, 1) * 0.0016
    out = np.zeros((SIZE, SIZE))
    for _ in range(90):
        x, y = 0.5 + rng.normal(0, 0.17), 0.5 + rng.normal(0, 0.17)
        size = min(0.036, 0.003 + abs(rng.normal(0, 0.009)))
        out = np.maximum(out, blob(x, y, size, uneven * (1 + size * 40), 0.002) * rng.uniform(0.75, 1))
    return out


def tyre(rng):
    u, v = grid()
    tread = np.zeros_like(u)
    for lane in range(5):
        middle = 0.18 + lane * 0.16
        near = np.abs(u - middle)
        lug = (v * 26 + (u - middle) * (9 if lane % 2 else -9) + lane * 0.37) % 1
        tread = np.maximum(tread, (1 - smooth(0.062, 0.07, near)) * smooth(0.0, 0.07, lug) * (1 - smooth(0.68, 0.75, lug)))
    patchy = smooth(-0.9, 0.9, cloud(rng, 1.5, 24, 1.1, along=3.5)) * smooth(-2, 0, cloud(rng, 60, 240, 0.2))
    return blur(tread, 0.8) * (0.25 + 0.75 * patchy) * smooth(0.0, 0.2, v) * smooth(1.0, 0.7, v)


def damp(rng):
    u, v = grid()
    shape = np.hypot((u - 0.5) * 1.0, (v - 0.5) * 1.05) + cloud(rng, 1.5, 24, 1.5) * 0.045
    out = np.zeros_like(u)
    # It dried and got wet again: every time a brown line stayed behind.
    for radius, strength in ((0.38, 0.9), (0.33, 0.55), (0.25, 0.65)):
        line = np.where(shape < radius, np.exp(-np.maximum(radius - shape, 0) / 0.014), np.exp(-np.maximum(shape - radius, 0) / 0.0022))
        out = np.maximum(out, line * strength)
    fill = (1 - smooth(0.36, 0.385, shape)) * (0.22 + 0.07 * cloud(rng, 3, 40, 1))
    return np.maximum(out * (0.75 + 0.2 * cloud(rng, 2, 12, 1)), fill)


def soot(rng):
    u, v = grid()
    up = 1 - v
    wide = 0.07 + 0.34 * np.clip(up, 0, 1) ** 1.15
    drift = cloud(rng, 1.5, 7, 1.3, along=2.2) * 0.05 * up
    body = np.exp(-((u - 0.5 + drift) / wide) ** 2 * 1.6)
    return body * smooth(0.0, 0.1, up) * (1 - smooth(0.35, 0.97, up)) * np.clip(0.78 + 0.16 * cloud(rng, 3, 60, 1.1, along=2), 0, 1)


def runs(rng):
    u, v = grid()
    out = (1 - smooth(0.0, 0.012, v - 0.14 - cloud(rng, 2, 14, 1.2) * 0.016)) * smooth(0.05, 0.09, v)
    for _ in range(17):
        x, length, thick = rng.uniform(0.1, 0.9), 0.14 + abs(rng.normal(0, 0.24)), rng.uniform(0.004, 0.0095)
        length = min(length, 0.76)
        sway = np.sin(v * rng.uniform(4, 9) + rng.uniform(0, 6)) * 0.004
        t = np.clip((v - 0.12) / length, 0, 1)
        swell = thick * (0.72 + 0.55 * smooth(0.86, 0.97, t) + 1.3 * (1 - smooth(0, 0.12, t)))
        run = (1 - smooth(swell - 0.0015, swell + 0.0015, np.abs(u - x - sway))) * smooth(0.1, 0.13, v)
        tip = np.hypot(u - x - sway, v - 0.12 - length)
        out = np.maximum(out, np.where(v < 0.12 + length, run, 1 - smooth(swell - 0.002, swell + 0.001, tip)))
    return out


def scuffs(rng):
    u, v = grid()
    out = np.zeros_like(u)
    for _ in range(46):
        x, y, lean = rng.normal(0.5, 0.17), rng.normal(0.5, 0.17), rng.normal(0.35, 0.5)
        along = (u - x) * np.cos(lean) + (v - y) * np.sin(lean)
        across = -(u - x) * np.sin(lean) + (v - y) * np.cos(lean) + along ** 2 * rng.normal(0, 1.6)
        length, thick = rng.uniform(0.02, 0.13), rng.choice([0.0012, 0.0018, 0.006, 0.011], p=[0.4, 0.3, 0.2, 0.1])
        mark = np.exp(-(across / thick) ** 2) * (1 - smooth(length * 0.6, length, np.abs(along)))
        out = np.maximum(out, mark * rng.uniform(0.35, 0.95))
    return out * np.clip(0.7 + 0.3 * cloud(rng, 40, 220, 0.2), 0, 1)


def tally(rng):
    u, v = grid()
    out = np.zeros_like(u)

    def line(x0, y0, x1, y1, thick):
        nonlocal out
        length = np.hypot(x1 - x0, y1 - y0)
        t = np.clip(((u - x0) * (x1 - x0) + (v - y0) * (y1 - y0)) / length ** 2, 0, 1)
        bow = np.sin(t * np.pi) * rng.normal(0, 0.006)
        away = np.hypot(u - x0 - t * (x1 - x0) - bow, v - y0 - t * (y1 - y0))
        out = np.maximum(out, 1 - smooth(thick * 0.6, thick, away))

    for row in range(3):
        for group in range(3 if row < 2 else 1):
            x, y = 0.13 + group * 0.27 + rng.normal(0, 0.008), 0.2 + row * 0.24
            count = 4 if row < 2 else 3
            for i in range(count):
                line(x + i * 0.042 + rng.normal(0, 0.004), y + rng.normal(0, 0.008), x + i * 0.042 + rng.normal(0, 0.006), y + 0.15 + rng.normal(0, 0.012), 0.0075)
            if count == 4:
                line(x - 0.03, y + 0.125 + rng.normal(0, 0.01), x + 0.157, y + 0.03 + rng.normal(0, 0.01), 0.0075)
    grain = smooth(-1.1, 0.5, cloud(rng, 90, 330, 0.1) + cloud(rng, 4, 20, 1) * 0.4)
    return blur(out, 0.5) * (0.25 + 0.75 * grain)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--sheet', help='also a smaller copy to look at')
    args = parser.parse_args()
    pictures = [halved(np.clip(globals()[name](dice(f'decal {name}')) * rim(), 0, 1)) for name in NAMES]
    whole = np.block([pictures[:4], pictures[4:]])
    OUT.parent.mkdir(parents=True, exist_ok=True)
    image = Image.fromarray(np.round(whole * 255).astype(np.uint8), 'L')
    image.save(OUT, quality=82, method=6)
    print(f'{OUT.name}: {OUT.stat().st_size // 1024} kB, cells {", ".join(NAMES)}')
    if args.sheet:
        image.resize((1280, 640), Image.LANCZOS).save(args.sheet)


if __name__ == '__main__':
    main()
