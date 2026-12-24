"""Makes the grain of the look "Model town" (src/render/look/model): handmade.py draws it, the rest is as in the folder above.

    python art/textures/model/build.py                  writes public/tex/model, one grey picture per grain
    python art/textures/model/build.py knit --sheet a.png

Grains it does not draw come from public/tex/grain. Needs NumPy, SciPy and Pillow.
"""
from __future__ import annotations

import argparse
import importlib.util
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent)]

from handmade import MADE  # noqa: E402
from layers import pack  # noqa: E402

# The module of the folder above has the same name as this one.
_above = importlib.util.spec_from_file_location("grains", HERE.parent / "build.py")
grains = importlib.util.module_from_spec(_above)
_above.loader.exec_module(grains)

OUT = HERE.parents[2] / "public/tex/model"
QUALITY = 78


def main() -> None:
    args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    args.add_argument("grains", nargs="*")
    args.add_argument("--sheet", type=Path)
    options = args.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    tiles, total = [], 0
    for name in options.grains or MADE:
        made = MADE[name]()
        file = OUT / f"{name}.webp"
        Image.fromarray(pack(made)).save(file, quality=QUALITY, method=6)
        total += file.stat().st_size
        print(f"{name:10} {file.stat().st_size / 1000:6.1f} kB")
        tiles.append((name, grains.look(np.asarray(Image.open(file).convert("L")), made.mask is not None)))
    print(f"{total / 1e6:.2f} MB")
    if options.sheet:
        across, side = 7, 300
        sheet = Image.new("RGB", (across * (side + 6), -(-len(tiles) // across) * (side + 24)), "#25211D")
        draw = ImageDraw.Draw(sheet)
        for i, (name, picture) in enumerate(tiles):
            x, y = (i % across) * (side + 6), (i // across) * (side + 24)
            sheet.paste(Image.fromarray(picture), (x, y))
            draw.text((x + 4, y + side + 5), name, fill="#F3E9D6")
        sheet.save(options.sheet)


if __name__ == "__main__":
    main()
