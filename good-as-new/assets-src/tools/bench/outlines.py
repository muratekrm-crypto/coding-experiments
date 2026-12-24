#!/usr/bin/env python3
"""Every tool and material as a black shape sixty pixels long: what is left of it in the corner of the eye.

    .venv/bin/python assets-src/tools/bench/outlines.py --out shots/outlines.png [--quiz]

Each one is seen as it lies, from in front and above. `--quiz` numbers them instead of naming them, for somebody
who hasn't seen them yet; what the numbers mean goes into a text file next to the picture."""
import argparse
import importlib
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from lib import Pack  # noqa: E402

SIZE, CELL, FINE = 60, (112, 92), 4
# Flat things show themselves from above, standing ones from the side.
FROM = {'flat': 72, 'standing': 14}


def shapes(name: str) -> dict[str, list[np.ndarray]]:
    """Triangles of everything one can take, in metres of the room."""
    pack = Pack(name)
    pack.finish = lambda **_: None
    importlib.import_module(f'tools.{name}').build(pack)
    found: dict[str, list[np.ndarray]] = {}

    for node in pack.nodes:
        top = node
        while top.parent is not None:
            top = top.parent
        if node.shape is None or not top.name.startswith('take:'):
            continue
        v = node.place(node.shape.v)
        for start, count in zip(node.shape.starts, node.shape.counts):
            loop = node.shape.corners[start:start + count]
            found.setdefault(top.name[5:], []).extend(v[[loop[0], loop[i], loop[i + 1]]] for i in range(1, count - 1))
    return found


def picture(tris: list[np.ndarray]) -> Image.Image:
    t = np.array(tris)
    size = np.ptp(t.reshape(-1, 3), axis=0)
    tall = size[1] > 0.55 * max(size[0], size[2])
    a = np.radians(FROM['standing' if tall else 'flat'])
    x, y = t[..., 0], t[..., 1] * np.cos(a) - t[..., 2] * np.sin(a)
    k = SIZE * FINE / max(np.ptp(x), np.ptp(y))
    w, h = CELL[0] * FINE, (CELL[1] - 14) * FINE
    px = (x - (x.max() + x.min()) / 2) * k + w / 2
    py = h / 2 - (y - (y.max() + y.min()) / 2) * k
    image = Image.new('L', (w, h), 255)
    draw = ImageDraw.Draw(image)
    for a_, b_ in zip(px, py):
        draw.polygon([*zip(a_, b_)], fill=0)
    return image.resize((CELL[0], CELL[1] - 14), Image.LANCZOS)


def main() -> None:
    options = argparse.ArgumentParser(description=__doc__)
    options.add_argument('--out', type=Path, required=True)
    options.add_argument('--quiz', action='store_true')
    args = options.parse_args()
    everything = {**shapes('tools'), **shapes('materials')}
    names = sorted(everything, key=hash_of) if args.quiz else list(everything)
    columns = 10
    sheet = Image.new('L', (columns * CELL[0], -(-len(names) // columns) * CELL[1]), 255)
    write = ImageDraw.Draw(sheet)
    for i, name in enumerate(names):
        x, y = i % columns * CELL[0], i // columns * CELL[1]
        sheet.paste(picture(everything[name]), (x, y))
        write.text((x + 4, y + CELL[1] - 13), str(i + 1) if args.quiz else name, fill=110)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(args.out)
    if args.quiz:
        args.out.with_suffix('.txt').write_text('\n'.join(f'{i + 1} {name}' for i, name in enumerate(names)) + '\n')


def hash_of(name: str) -> int:
    """Shuffles, but the same way every time."""
    return sum(ord(c) * 131 ** i for i, c in enumerate(name)) % 9973


if __name__ == '__main__':
    main()
