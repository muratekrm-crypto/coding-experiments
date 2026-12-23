#!/usr/bin/env python3
"""Builds a pack and takes pictures of it: python assets-src/preview.py <name>

Without options: three stills, a turntable of eight and an exploded view with names, in
shots/preview/<name>/. Any view option (--from, --view) makes one picture of exactly that instead.
"""
import argparse
import os
import re
import shutil
import sys
import time
from pathlib import Path

from build import HERE, OUT, build, use_blender


def take_turn() -> None:
    """Starts again inside one of the machine's two render slots (tools/lib/lock.mjs)."""
    lock = HERE.parent / 'tools' / 'lib' / 'lock.mjs'
    if os.environ.get('GAN_SLOT') or not lock.exists() or not shutil.which('node'):
        return
    os.environ['GAN_SLOT'] = '1'
    os.execvp('node', ['node', str(lock), sys.executable, *sys.argv])


def three(text: str) -> list[float]:
    values = [float(x) for x in text.split(',')]
    if len(values) != 3:
        raise argparse.ArgumentTypeError('three numbers, x,y,z')
    return values


def options() -> argparse.Namespace:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('name')
    p.add_argument('--sets', default='stills,turn,exploded', help='which of stills, turn, exploded, poses to make')
    p.add_argument('--from', dest='eye', type=three, help='camera place x,y,z')
    p.add_argument('--to', type=three, help='what the camera or the orbit looks at')
    p.add_argument('--fov', type=float, default=28, help='vertical angle of view')
    p.add_argument('--view', action='append', help='azimuth,height[,zoom]: 0 stands on the +Z side, 90 on +X; or the name of a dock')
    p.add_argument('--only', default='*', help="names to show with all that hangs on them, 'slot:alt*,bolt:alt*'")
    p.add_argument('--show', default='look', help='look, clay, wire, open, bare, dirt, wet, normal or grain (1 cm squares)')
    p.add_argument('--pose', help='bend puppets into a pose')
    p.add_argument('--lod', type=int, default=0, help='1, 2 …: the simplified copies')
    p.add_argument('--size', default='720x480')
    p.add_argument('--samples', type=int, default=8)
    p.add_argument('--threads', type=int, default=3)
    p.add_argument('--as-is', action='store_true', help="don't build, show the file that is there")
    p.add_argument('--out', type=Path, help='folder for the pictures')
    # argparse takes '-0.1,0,0' for an option unless it's written as --to=-0.1,0,0.
    args = sys.argv[1:]
    for i in range(len(args) - 1, 0, -1):
        if re.match(r'-[\d.]', args[i]) and args[i - 1].startswith('--'):
            args[i - 1:i + 1] = [f'{args[i - 1]}={args[i]}']
    return p.parse_args(args)


def main() -> None:
    o = options()
    use_blender()
    take_turn()
    started = time.perf_counter()
    if not o.as_is:
        build(o.name)
    from lib import studio
    if o.show not in studio.SHOWS:
        sys.exit(f"--show is one of {', '.join(studio.SHOWS)}")
    out = o.out or HERE.parent / 'shots' / 'preview' / o.name
    out.mkdir(parents=True, exist_ok=True)
    pack = studio.Loaded(OUT / f'{o.name}.wasm')
    set_ = studio.Studio(o.samples, o.threads)
    size = tuple(int(x) for x in o.size.split('x'))
    made = []

    def shoot(name: str, aim, size=size, samples=o.samples) -> Path:
        set_.scene.render.resolution_x, set_.scene.render.resolution_y = size
        aim()
        made.append(set_.picture(out / f'{name}.png', size, samples))
        return made[-1]

    if o.eye or o.view:
        shown = set_.show(pack, o.show, o.pose, o.only, o.lod)
        if o.eye:
            shoot('view', lambda: set_.look(o.eye, o.to or shown.middle, o.fov))
        for i, view in enumerate(o.view or []):
            if view.startswith('dock:'):
                shoot(f'view-{i + 1}', lambda: set_.look(*pack.dock(view)))
                continue
            az, height, *zoom = [float(x) for x in view.split(',')]
            shoot(f'view-{i + 1}', lambda: set_.orbit(shown, az, height, zoom[0] if zoom else 1.0, o.to, o.fov))
    else:
        sets = o.sets.split(',')
        shown = set_.show(pack, o.show, o.pose, o.only, o.lod)
        if 'stills' in sets:
            for i, (az, height, zoom) in enumerate(((-32, 24, 1.0), (148, 20, 1.0), (20, 62, 1.0))):
                shoot(f'still-{i + 1}', lambda: set_.orbit(shown, az, height, zoom, o.to, o.fov))
        if 'turn' in sets:
            small = (300, 220)
            parts = [shoot(f'.turn-{i}', lambda: set_.orbit(shown, i * 45, 18, 1.0, fov=o.fov), small, 4) for i in range(8)]
            made.append(sheet(parts, 4, out / 'turn.png', [f'{i * 45}°' for i in range(8)]))
        if 'exploded' in sets and len(shown.names) > 1:
            big = (960, 680)
            shown = set_.show(pack, o.show, o.pose, o.only, o.lod, explode=0.9)
            file = shoot('exploded', lambda: set_.orbit(shown, -32, 34, 1.0, fov=o.fov), big, 4)
            label(file, [(name, *set_.on_screen(p, big)) for name, p in shown.names])
        if pack.header['poses'] and not o.pose and ('poses' in sets or o.sets == 'stills,turn,exploded'):
            poses = [None, *pack.header['poses']]
            parts = []
            for i, pose in enumerate(poses):
                posed = set_.show(pack, o.show, pose, _skinned(pack) if o.only == '*' else o.only, o.lod)
                parts.append(shoot(f'.pose-{i}', lambda: set_.orbit(posed, 60, 15, 1.0, fov=o.fov), (300, 220), 6))
            made.append(sheet(parts, min(4, len(parts)), out / 'poses.png', ['as modelled', *poses[1:]]))
    for file in made:
        if not file.name.startswith('.'):
            print(file)
    print(f'{time.perf_counter() - started:.1f} s')


def _skinned(pack) -> str:
    return ','.join(n['name'] for n in pack.nodes if 'skin' in n)


def _font(size: int):
    from PIL import ImageFont
    return ImageFont.truetype(str(HERE / 'lib' / 'fonts' / 'plate.ttf'), size)


def sheet(files: list[Path], columns: int, out: Path, names: list[str]) -> Path:
    """Puts pictures side by side and removes the single ones."""
    from PIL import Image, ImageDraw
    pictures = [Image.open(f).convert('RGB') for f in files]
    w, h = pictures[0].size
    rows = -(-len(pictures) // columns)
    whole = Image.new('RGB', (w * columns, h * rows), (30, 28, 26))
    pen = ImageDraw.Draw(whole)
    for i, (picture, name) in enumerate(zip(pictures, names)):
        at = (i % columns * w, i // columns * h)
        whole.paste(picture, at)
        pen.text((at[0] + 8, at[1] + 5), name, (20, 18, 16), _font(18))
    whole.save(out)
    for f in files:
        f.unlink()
    return out


def label(file: Path, names: list[tuple[str, float, float]]) -> None:
    from PIL import Image, ImageDraw
    picture = Image.open(file).convert('RGB')
    pen, font = ImageDraw.Draw(picture), _font(17)
    taken: list[tuple[float, float, float, float]] = []
    for name, x, y in sorted(names, key=lambda n: n[2]):
        box = pen.textbbox((x + 14, y - 26), name, font)
        while any(box[0] < t[2] and t[0] < box[2] and box[1] < t[3] and t[1] < box[3] for t in taken):
            box = (box[0], box[1] + 6, box[2], box[3] + 6)
        taken.append(box)
        pen.line([(x, y), (box[0] - 3, (box[1] + box[3]) / 2)], (30, 26, 22), 1)
        pen.rectangle((box[0] - 3, box[1] - 2, box[2] + 3, box[3] + 2), (245, 240, 228))
        pen.text((box[0], box[1]), name, (20, 18, 16), font, anchor='lt')
    picture.save(file)


if __name__ == '__main__':
    main()
