"""Makes the grain: small pictures that repeat, seen on every surface of the game from close by.

    python art/textures/build.py                    writes public/tex/grain, one grey picture per layer
    python art/textures/build.py --sheet a.png      also a sheet to look at: every layer lit from the left
    python art/textures/build.py wood boards        only these

The names are those of "grains" in src/data/specs/materials.json. Needs NumPy, SciPy and Pillow.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).parent))

import brush  # noqa: E402, F401
import cloth  # noqa: E402, F401
import drawings  # noqa: E402, F401
import metal  # noqa: E402, F401
import stone  # noqa: E402, F401
import street  # noqa: E402, F401
import wood  # noqa: E402, F401
from field import N  # noqa: E402
from layers import LAYERS, SIZES, STEEPEST, pack  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public/tex/grain"
#: Fine noise costs most and shows least: it may lose a little.
QUALITY = 62
#: Lines of a drawing would grow a rim.
DRAWN = 92


def names() -> list[str]:
    """All but the fur of the cat, which does not repeat: art/cat/build.py paints it on its skin."""
    return [name for name in json.loads((ROOT / "src/data/specs/materials.json").read_text())["grains"] if name != "cat"]


def look(packed: np.ndarray, is_pattern: bool, size: int = 300) -> np.ndarray:
    """A piece of it as it is in the game at full strength, with the light from the left above."""
    a = packed.astype(float) / 255
    first, second, du, dv = a[:N, :N], a[:N, N:], a[N:, :N], a[N:, N:]
    tone = (second if is_pattern else first) * 2
    ink, other = np.array([0.55, 0.43, 0.29]), np.array([0.05, 0.19, 0.18])
    colour = ink + (other - ink) * first[..., None] if is_pattern else np.broadcast_to(ink, (N, N, 3))
    n = np.stack([-(du * 2 - 1) * STEEPEST, -(dv * 2 - 1) * STEEPEST, np.ones_like(du)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    sun = np.array([-0.62, 0.45, 0.64])
    light = 0.42 + 1.05 * np.clip(n @ sun, 0, 1)
    shown = np.clip(colour * (tone * light)[..., None], 0, 1) ** (1 / 2.2)
    shown = np.roll(shown[::-1], (N // 3, N // 3), (0, 1))
    return (shown[:size, :size] * 255).astype(np.uint8)


def main() -> None:
    args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    args.add_argument("layers", nargs="*")
    args.add_argument("--sheet", type=Path)
    options = args.parse_args()
    wanted = options.layers or names()
    unknown = [name for name in wanted if name not in LAYERS]
    if unknown:
        sys.exit(f"No layer called {', '.join(unknown)}. There are: {', '.join(LAYERS)}")
    OUT.mkdir(parents=True, exist_ok=True)
    tiles, total = [], 0
    for name in wanted:
        made = LAYERS[name]()
        packed = pack(made)
        file = OUT / f"{name}.webp"
        Image.fromarray(packed).save(file, quality=QUALITY if made.drawn is None else DRAWN, method=6)
        total += file.stat().st_size
        print(f"{name:10} {file.stat().st_size / 1000:6.1f} kB  mean tone {made.tone.mean():.2f}")
        # What the game will see, with what the compression has done to it.
        tiles.append((name, look(np.asarray(Image.open(file).convert("L")), made.mask is not None)))
    print(f"{len(wanted)} layers, {total / 1e6:.2f} MB")
    if options.sheet:
        across, side = 8, 300
        down = -(-len(tiles) // across)
        sheet = Image.new("RGB", (across * (side + 6), down * (side + 24)), "#25211D")
        draw = ImageDraw.Draw(sheet)
        for i, (name, picture) in enumerate(tiles):
            x, y = (i % across) * (side + 6), (i // across) * (side + 24)
            sheet.paste(Image.fromarray(picture), (x, y))
            draw.text((x + 4, y + side + 5), f"{name}  {SIZES[name]} m", fill="#F3E9D6")
        sheet.save(options.sheet)


if __name__ == "__main__":
    main()
