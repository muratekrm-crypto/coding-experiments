#!/usr/bin/env python3
"""FlightGear model -> glTF converter (agent M). Reusable for scenery / AI / static models.

Usage
  python3 tools/M/convert.py --config tools/M/configs/c172p.json            # aircraft (full pipeline)
  python3 tools/M/convert.py --config tools/M/configs/c172p.json --survey   # print structure/properties only
  python3 tools/M/convert.py --model /home/user/fg/fgdata/Models/Airport/Vehicle/hoskosh-ti-1500.ac \\
          --out models/foo [--fg-root /home/user/fg/fgdata] [--aircraft NAME=DIR ...] [--texture-max 1024]
  (then optionally: node tools/M/pack.mjs models/foo/model.glb   -> meshopt compression, see docs/agents/M.md)

Outputs <out>/model.glb (+ cockpit.glb), anim.json, meta.json. Frames: see build.py / ARCHITECTURE §2.
Config keys (all optional except model/out): see tools/M/configs/*.json and docs/agents/M.md.
"""
import argparse
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from fgxml import FGPaths  # noqa: E402
from fgmodel import ModelLoader  # noqa: E402
from build import Builder, FG2BODY, body_pt  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--config')
    ap.add_argument('--model')
    ap.add_argument('--out')
    ap.add_argument('--fg-root', default='/home/user/fg/fgdata')
    ap.add_argument('--aircraft', action='append', default=[], help='NAME=DIR for Aircraft/NAME/... paths')
    ap.add_argument('--texture-max', type=int)
    ap.add_argument('--survey', action='store_true')
    args = ap.parse_args()
    cfg = {}
    if args.config:
        with open(args.config) as f:
            cfg = json.load(f)
    if args.model:
        cfg['model'] = args.model
    if args.out:
        cfg['out'] = args.out
    if args.texture_max:
        cfg['texture_max'] = args.texture_max
    if not cfg.get('model') or not cfg.get('out'):
        ap.error('--model/--out or --config required')
    air = dict(cfg.get('aircraft_dirs', {}))
    for a in args.aircraft:
        k, v = a.split('=', 1)
        air[k] = v
    paths = FGPaths(air, cfg.get('fg_root', args.fg_root))
    # static property files (e.g. crew poses): flatten a props subtree into static_props
    for spec in cfg.get('static_props_from', []):
        from fgxml import load_props
        pr = load_props(spec['file'])
        node = pr.node(spec.get('node', '')) if spec.get('node') else pr
        sp = cfg.setdefault('static_props', {})

        def flat(n, pre):
            for c in n.children:
                key = f'{pre}/{c.name}' + (f'[{c.index}]' if c.index else '')
                if c.children:
                    flat(c, key)
                else:
                    try:
                        sp.setdefault(key, float(c.text()))
                    except ValueError:
                        sp.setdefault(key, c.text())
        if node is not None:
            flat(node, spec['prefix'])
    t0 = time.time()
    loader = ModelLoader(paths, cfg.get('static_props', {}), cfg.get('skip_models', []), cfg.get('skip_objects', []),
                         cfg.get('skip_paths', []), param_overrides=cfg.get('param_overrides', {}))
    root = loader.load(cfg['model'])
    print(f'[convert] loaded {loader.stats["models"]} model files, {loader.stats["ac"]} AC files '
          f'({time.time() - t0:.1f}s); animations {loader.stats["animations"]}')
    if loader.stats['ignored']:
        print(f'[convert] ignored animation types: {loader.stats["ignored"]}')
    if paths.missing:
        print(f'[convert] unresolved paths: {sorted(paths.missing)[:20]}')
    out = cfg['out'] if os.path.isabs(cfg['out']) else os.path.join(ROOT, cfg['out'])
    b = Builder(cfg, paths, loader)
    if args.survey:
        survey(root, b, loader)
        return
    files, tris = b.run(root, out)
    anim = {'version': 1, 'id': cfg.get('id', os.path.basename(out)),
            'bones': b.bones, 'states': b.states, 'props': sorted(b.C.props_used)}
    with open(os.path.join(out, 'anim.json'), 'w') as f:
        json.dump(anim, f, separators=(',', ':'))
    meta = build_meta(cfg, loader, b, files, tris, root)
    with open(os.path.join(out, 'meta.json'), 'w') as f:
        json.dump(meta, f, indent=1)
    print(f'[convert] bones {len(b.bones)} states {len(b.states)} props {len(b.C.props_used)} '
          f'unknown expr ops {b.C.unknown_ops}; stats {b.stats}')
    if loader.stats['unmatched']:
        print(f'[convert] {len(loader.stats["unmatched"])} animations matched no object, e.g. '
              f'{loader.stats["unmatched"][:6]}')
    if cfg.get('pack', True):
        import subprocess
        for fname in files:
            r = subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pack.mjs'),
                                os.path.join(out, fname)] + (['--error', str(cfg['simplify_error'])] if 'simplify_error' in cfg else []),
                               capture_output=True, text=True)
            print((r.stdout or '').strip() or f'[convert] pack failed: {r.stderr.strip()[-300:]}')
            import re as _re
            mm = _re.search(r'-> (\d+) tris', r.stdout or '')
            if mm:
                meta['triangles']['cockpit' if fname.startswith('cockpit') else 'exterior'] = int(mm.group(1))
        for fname in files:
            meta['files'][fname] = os.path.getsize(os.path.join(out, fname))
        with open(os.path.join(out, 'meta.json'), 'w') as f:
            json.dump(meta, f, indent=1)
    print(f'[convert] done in {time.time() - t0:.1f}s -> {out}')


def build_meta(cfg, loader, b, files, tris, root=None):
    import numpy as np
    from build import body_dir
    Mroot = root.mat if (root is not None and root.mat is not None) else np.eye(4)
    blights = []
    for L in cfg.get('lights', []):
        d = dict(L)
        if 'fg' in d:
            d['pos'] = [round(float(x), 4) for x in body_pt(Mroot, d.pop('fg'))]
        if 'dir' in d:
            d['dir'] = [round(float(x), 4) for x in body_dir(Mroot, d['dir'])]
        blights.append(d)
    lights = []
    for (L, ctx, group) in loader.lights:
        try:
            pos = [float(L.get(f'position/{k}-m', 0.0, float) or 0.0) for k in 'xyz']
            lights.append({'name': L.get('name', ''), 'type': L.get('type', ''), 'fg': pos})
        except Exception:  # noqa: BLE001
            pass
    meta = {
        'id': cfg.get('id'), 'name': cfg.get('name'), 'source': cfg.get('model'),
        'frame': 'body: +X right, +Y up, -Z forward; origin = FlightGear model origin (= JSBSim VRP)',
        'offsets': 'baked into geometry',
        'eye': cfg.get('eye'), 'eyePitchDeg': cfg.get('eye_pitch', 0), 'fovDeg': cfg.get('fov', 60),
        'lights': blights,
        'fgLights': lights,
        'files': files, 'triangles': tris,
        'bones': len(b.bones), 'states': len(b.states),
        'livery': cfg.get('livery'), 'displays': cfg.get('displays', {}),
        'hide_in_cockpit': cfg.get('hide_in_cockpit', []),
        'cockpitRange': cfg.get('cockpit_range', 60),
        'credits': cfg.get('credits', {}),
        'extra': cfg.get('meta', {}),
    }
    return meta


def survey(root, b, loader):
    """Print submodel tree (names/paths), select-condition properties and animation property usage."""
    def show(n, depth):
        if depth > 6:
            return
        if n.kind in ('align', 'switch') or (n.kind == 'group' and n.src.endswith('.xml')):
            print('  ' * depth + f'{n.kind} {n.name!r} {os.path.basename(n.src) if n.src else ""}')
        for c in n.children:
            if c.kind != 'geom':
                show(c, depth + 1)
    show(root, 0)
    # properties per animation type
    from collections import Counter, defaultdict
    per = defaultdict(Counter)
    for n in root.walk():
        if n.kind == 'anim':
            a = n.anim
            t = a.get('type')
            C = b.C
            cn = a.child('condition')
            before = dict(C.props_used)
            if cn is not None:
                C.cond(cn)
            from animcompile import anim_value
            try:
                anim_value(C, a, '')
            except Exception:  # noqa: BLE001
                pass
            for k, v in C.props_used.items():
                if v != before.get(k, 0):
                    per[t][k] += 1
        if n.kind == 'switch':
            b.C.cond(n.cond)
    for t, c in per.items():
        print(f'== {t}: {len(c)} props')
        for k, v in c.most_common(400):
            print(f'   {v:4d} {k}')


if __name__ == '__main__':
    main()
