"""Makes the craft pictures: `python3 assets-src/textures/build.py [name …] [--sheet <file.png>]`.

A picture holds four grey tiles side by side and below each other, because a grey webp keeps small
differences that a coloured one smears together:

    slope along U | slope along V
    roughness     | tone

Every tile carries a rim of `PAD` pixels from the other side, so compression can't draw a seam.
`craft.json` beside them says how large a tile is in metres, how steep the steepest slope, and how
bright the tone is on average, so that a colour of the palette is the colour of the whole surface.
"""
import argparse
import json
import sys
import time
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from crafts import PICTURES, RAW  # noqa: E402
from field import dice, halved, slopes  # noqa: E402

OUT = Path(__file__).resolve().parents[2] / 'public' / 'assets' / 'tex' / 'craft'
PAD = 8
QUALITY = 84


def make(name: str) -> tuple[str, dict, int, float]:
    started = time.perf_counter()
    tile, maker = PICTURES[name]
    made = maker(dice(name))
    if name in RAW:
        channels, steep, mean = [halved(c) for c in made], 0.0, 0.5
    else:
        relief, rough, tone = made
        su, sv = (halved(s) for s in slopes(relief * 0.001, tile))
        steep = float(np.quantile(np.abs(np.stack([su, sv])), 0.998))
        channels = [0.5 + 0.5 * np.clip(su / steep, -1, 1), 0.5 + 0.5 * np.clip(sv / steep, -1, 1), halved(rough), halved(tone)]
        mean = float(channels[3].mean())
    a, b, c, d = (np.pad(x, PAD, mode='wrap') for x in channels)
    whole = np.block([[a, b], [c, d]])
    # A trace of noise before rounding keeps soft slopes from turning into terraces.
    whole = whole * 255 + dice(name + ' rounding').uniform(-0.5, 0.5, whole.shape)
    file = OUT / f'{name}.webp'
    Image.fromarray(np.clip(np.round(whole), 0, 255).astype(np.uint8), 'L').save(file, quality=QUALITY, method=6)
    return name, {'file': file.name, 'tile': tile, 'slope': round(steep, 4), 'mean': round(mean, 3)}, file.stat().st_size, time.perf_counter() - started


def swatch(name: str, info: dict, size: int = 300) -> Image.Image:
    """The picture as a flat piece of the stuff in slanting light, to judge it without the game."""
    whole = np.asarray(Image.open(OUT / info['file']).convert('L'), float) / 255
    half = whole.shape[0] // 2
    at = lambda r, c: whole[r * half + PAD:(r + 1) * half - PAD, c * half + PAD:(c + 1) * half - PAD]
    su, sv, rough, tone = at(0, 0), at(0, 1), at(1, 0), at(1, 1)
    if name in RAW:
        flat = np.block([[su, sv], [rough, tone]])
        return Image.fromarray((flat * 255).astype(np.uint8)).resize((size, size)).convert('RGB')
    nx, ny = -(su * 2 - 1) * info['slope'], -(sv * 2 - 1) * info['slope']
    n = np.stack([nx, ny, np.ones_like(nx)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    light = np.array([-0.55, -0.6, 0.58])
    half_way = light / np.linalg.norm(light) + [0, 0, 1]
    half_way /= np.linalg.norm(half_way)
    diffuse = np.clip(n @ (light / np.linalg.norm(light)), 0, 1)
    shine = np.clip(n @ half_way, 0, 1) ** 60 * (1 - rough) * 0.5
    grey = np.clip((0.15 + 0.7 * tone) * (0.15 + diffuse) + shine, 0, 1) ** (1 / 2.2)
    return Image.fromarray((grey * 255).astype(np.uint8)).resize((size, size), Image.LANCZOS).convert('RGB')


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('names', nargs='*', help='default: all of them')
    parser.add_argument('--sheet', help='also a picture of all of them in slanting light')
    parser.add_argument('--jobs', type=int, default=2)
    args = parser.parse_args()
    unknown = set(args.names) - set(PICTURES)
    if unknown:
        parser.error(f'no picture {", ".join(sorted(unknown))}. There are {", ".join(PICTURES)}')
    OUT.mkdir(parents=True, exist_ok=True)
    table_file = OUT / 'craft.json'
    table = json.loads(table_file.read_text()) if table_file.exists() else {'pad': PAD, 'pictures': {}}
    with Pool(args.jobs) as pool:
        for name, info, size, seconds in pool.imap(make, args.names or list(PICTURES)):
            table['pictures'][name] = info
            print(f'{name:10} {size / 1024:6.0f} kB  slope {info["slope"]:.3f}  {seconds:5.1f} s', flush=True)
    table['pictures'] = {name: table['pictures'][name] for name in PICTURES if name in table['pictures']}
    table_file.write_text(json.dumps(table, indent=1) + '\n')
    print(f'{sum(f.stat().st_size for f in OUT.glob("*.webp")) / 2 ** 20:.1f} MB in {OUT}')
    if args.sheet:
        columns, size = 6, 300
        rows = -(-len(table['pictures']) // columns)
        sheet = Image.new('RGB', (columns * size, rows * size))
        for i, (name, info) in enumerate(table['pictures'].items()):
            sheet.paste(swatch(name, info, size - 4), (i % columns * size, i // columns * size))
        sheet.save(args.sheet)


if __name__ == '__main__':
    main()
