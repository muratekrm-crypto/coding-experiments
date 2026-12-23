#!/usr/bin/env python3
"""Builds packs: python assets-src/build.py <name>... | all | --list

A model script says `PACK = 'name'`, perhaps `LIMIT = 25000` (triangles), and has `build(pack)`.
"""
import argparse
import importlib
import os
import re
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / 'public' / 'assets' / 'packs'


def use_blender() -> None:
    """Starts again with the project's own Python when this one has no Blender in it."""
    try:
        import bpy  # noqa: F401
    except ImportError:
        python = HERE.parent / '.venv' / 'bin' / 'python'
        if not python.exists() or os.environ.get('GAN_VENV'):
            sys.exit('Blender is not installed here. Run tools/setup-blender.sh once.')
        os.environ['GAN_VENV'] = '1'
        os.execv(python, [str(python), *sys.argv])


def scripts() -> dict[str, Path]:
    """Every model script, by the name of the pack it makes."""
    found: dict[str, Path] = {}
    for file in sorted(HERE.rglob('*.py')):
        if file.parent == HERE or HERE / 'lib' in file.parents or '__pycache__' in file.parts:
            continue
        name = re.search(r"^PACK = ['\"](\w+)['\"]", file.read_text(encoding='utf-8'), re.M)
        if name and name[1] in found:
            sys.exit(f"two scripts make the pack '{name[1]}': {found[name[1]]} and {file}")
        if name:
            found[name[1]] = file
    return found


def script(name: str) -> Path:
    known = scripts()
    if name not in known:
        sys.exit(f"no script makes a pack '{name}'. There are: {', '.join(known)}")
    return known[name]


def build(name: str, out: Path = OUT, details=False) -> bool:
    file = script(name)
    sys.path.insert(0, str(HERE))
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    from lib import Pack
    from lib.checks import table
    started = time.perf_counter()
    module = importlib.import_module('.'.join(file.relative_to(HERE).with_suffix('').parts))
    pack = Pack(name, getattr(module, 'LIMIT', None))
    module.build(pack)
    modelled = time.perf_counter() - started
    path = out / f'{name}.wasm'
    result = pack.write(path)
    problems = [(kind, text) for kind, text in result['problems'] if kind[0] != '?']
    if details:
        print(table(pack))
    for kind, text in result['problems']:
        print(f"  {'hint   ' if kind[0] == '?' else 'PROBLEM'} {kind.lstrip('?')}: {text}")
    tris = sum(len((n.same_as or n).baked.index) for n in pack.nodes if (n.same_as or n).baked is not None)
    limit = f' of {pack.limit:,}' if pack.limit else ''
    print(f"{name}: {len(pack.nodes)} nodes, {tris:,}{limit} triangles, {result['points']:,} points, "
          f"{result['bytes'] / 1024:.0f} kB, modelled in {modelled:.1f} s, finished in {result['seconds']:.1f} s"
          f"{f', {len(problems)} PROBLEMS' if problems else ''}")
    return not problems


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('names', nargs='*', help="names of packs, or 'all'")
    p.add_argument('--list', action='store_true', help='which packs there are')
    p.add_argument('--details', action='store_true', help='list every node with triangles and size')
    p.add_argument('--out', type=Path, default=OUT, help='another folder to write to')
    options = p.parse_args()
    known = scripts()
    if options.list or not options.names:
        for name, file in known.items():
            print(f'{name:<20} {file.relative_to(HERE.parent)}')
        return
    use_blender()
    names = list(known) if options.names == ['all'] else options.names
    if len(names) == 1:
        sys.exit(0 if build(names[0], options.out, options.details) else 1)
    # One process each, so no pack can depend on what was built before it.
    extra = ['--out', str(options.out)] + ['--details'] * options.details
    failed = [n for n in names if subprocess.run([sys.executable, __file__, n, *extra]).returncode]
    if failed:
        sys.exit(f"failed: {', '.join(failed)}")


if __name__ == '__main__':
    main()
