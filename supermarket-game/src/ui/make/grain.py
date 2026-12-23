"""
Makes the grain of the paper: one tile that repeats, a few percent of dark and light over any ink, with some fibres.

    $SC_PYTHON src/ui/make/grain.py            writes src/ui/paper/grain.png and wear.png

Needs NumPy and Pillow. The result is committed.
"""
from pathlib import Path

import numpy as np
from PIL import Image

SIZE = 256
rng = np.random.default_rng(1974)


def smooth(noise, radius):
    """Blurs over the edges, so that the tile repeats without a seam."""
    f = np.fft.fftfreq(SIZE)[:, None] ** 2 + np.fft.fftfreq(SIZE)[None, :] ** 2
    soft = np.fft.ifft2(np.fft.fft2(noise) * np.exp(-2 * (np.pi * radius) ** 2 * f)).real
    return soft / soft.std()


paper = 0.9 * smooth(rng.normal(size=(SIZE, SIZE)), 0.5) + 0.22 * smooth(rng.normal(size=(SIZE, SIZE)), 1.1)

fibres = np.zeros((SIZE, SIZE))
for _ in range(30):
    x, y, angle = *rng.uniform(0, SIZE, 2), rng.uniform(0, 2 * np.pi)
    strength = rng.choice([-1.0, 1.0]) * rng.uniform(0.5, 1.4)
    for _ in range(rng.integers(5, 16)):
        fibres[int(y) % SIZE, int(x) % SIZE] += strength
        angle += rng.normal(0, 0.25)
        x, y = x + np.cos(angle), y + np.sin(angle)

height = np.clip(paper + 1.2 * fibres, -3.2, 3.2)
# Dark spots take the colour of ink, light ones that of milk; both are nearly nothing.
dark, light = np.clip(-height, 0, None) * 4.4, np.clip(height, 0, None) * 7
colour = np.where((height < 0)[..., None], np.array([0x3B, 0x34, 0x2E]), np.array([0xFB, 0xF6, 0xEA]))
alpha = np.where(height < 0, dark, light)[..., None]
tile = np.concatenate([colour, np.round(alpha / 2) * 2], axis=2).astype(np.uint8)

out = Path(__file__).resolve().parents[1] / "paper" / "grain.png"
Image.fromarray(tile, "RGBA").save(out, optimize=True)
print(f"{out}  {out.stat().st_size / 1024:.1f} KB")

# Where a rubber stamp takes no ink any more: a mask, solid with worn spots.
worn = 0.6 * smooth(rng.normal(size=(SIZE, SIZE)), 1.1) + 0.55 * smooth(rng.normal(size=(SIZE, SIZE)), 5)
mask = np.zeros((SIZE, SIZE, 4), np.uint8)
mask[..., 3] = np.round(np.clip((1.45 - worn) * 3.2, 0.12, 1) * 15) * 17
out = out.with_name("wear.png")
Image.fromarray(mask, "RGBA").save(out, optimize=True)
print(f"{out}  {out.stat().st_size / 1024:.1f} KB")
