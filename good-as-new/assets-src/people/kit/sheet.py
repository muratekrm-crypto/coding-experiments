#!/usr/bin/env python3
"""Many poses and views of puppets on one sheet, in one turn at the machine's render slots:

    python assets-src/people/kit/sheet.py out.png hayri_first --poses rest,walk,sit --view 25,6 --view 150,6
    python assets-src/people/kit/sheet.py out.png hayri_first,fikret_first --to 0,1.4,0 --view 20,4,0.3 --only 'head,mouth.closed'

`preview.py` does one pose at a time, and waits for a slot each time.
"""
import argparse
import os
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(HERE))


def options() -> argparse.Namespace:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('out', type=Path)
    p.add_argument('packs', help='names of packs, separated by commas')
    p.add_argument('--poses', default='rest')
    p.add_argument('--view', action='append', help='azimuth,height[,zoom] as in preview.py')
    p.add_argument('--to', help='x,y,z the camera looks at')
    p.add_argument('--fov', type=float, default=28)
    p.add_argument('--only', default='*')
    p.add_argument('--show', default='look')
    p.add_argument('--lod', type=int, default=0)
    p.add_argument('--size', default='400x600')
    p.add_argument('--cols', type=int, default=6)
    p.add_argument('--samples', type=int, default=6)
    return p.parse_args()


def main() -> None:
    o = options()
    from preview import OUT, sheet, take_turn, use_blender
    use_blender()
    take_turn()
    from lib import studio
    set_, size, parts, names = studio.Studio(o.samples, 3), tuple(int(x) for x in o.size.split('x')), [], []
    folder = Path(tempfile.mkdtemp())
    for name in o.packs.split(','):
        pack = studio.Loaded(OUT / f'{name}.wasm')
        for pose in o.poses.split(','):
            shown = set_.show(pack, o.show, None if pose == 'rest' else pose, o.only, o.lod)
            for view in o.view or ['25,6']:
                az, height, *zoom = [float(x) for x in view.split(',')]
                set_.scene.render.resolution_x, set_.scene.render.resolution_y = size
                set_.orbit(shown, az, height, zoom[0] if zoom else 1.0, [float(x) for x in o.to.split(',')] if o.to else None, o.fov)
                parts.append(set_.picture(folder / f'{len(parts)}.png', size, o.samples))
                names.append(f'{name} {pose}')
    o.out.parent.mkdir(parents=True, exist_ok=True)
    print(sheet(parts, min(o.cols, len(parts)), o.out, names))


if __name__ == '__main__':
    os.environ.setdefault('PYTHONDONTWRITEBYTECODE', '1')
    main()
