#!/usr/bin/env python3
"""Holds the finished pack of the engine bay against what the game knows about the car:

    .venv/bin/python assets-src/engines/e1_check.py [--ways]

Names of slots, bolts, nodes, grips and patches; a state for every sign that can be seen; what is drawn
with everything fitted, at each of the three steps. `--ways` also takes the engine apart in the order of the
content and looks for a way out for each part: straight, or with one bend. It says what is in the way.
"""
import argparse
import json
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(HERE))

# What there is to see, from docs/design/faults.md, with everything that isn't a bolt or drawn by the view.
SIGNS = {
    'broken:earth_strap': 'earth_strap', 'broken:battery': 'battery_tired', 'broken:alternator': 'alt_bearing', 'broken:fuse_box': 'a fuse mended with foil',
    'sooty:plug_1': 'plug_fouled', 'oily:plug_3': 'plug_fouled', 'white:plug_2': 'vacuum_leak', 'worn:points': 'points_worn', 'broken:dist_cap': 'cap_tracked',
    'broken:coil': 'coil_hot', 'clogged:fuel_filter': 'fuel_filter', 'broken:fuel_pump': 'pump_diaphragm', 'broken:carb': 'float_flood', 'clogged:air_filter': 'air like soup',
    'nest:air_box': 'nest_airbox', 'broken:rocker_gasket': 'rocker_gasket', 'broken:head_gasket': 'head_gasket', 'broken:valve_2': 'valve_burnt', 'broken:rad_cap': 'cap_weak',
    'broken:radiator': 'rad_leak', 'clogged:radiator': 'rad_clogged', 'broken:water_pump': 'pump_bearing', 'broken:thermostat': 'thermostat_stuck shut',
    'open:thermostat': 'thermostat_stuck open', 'port1:manifold_gasket': 'manifold_leak', 'port4:manifold_gasket': 'manifold_leak', 'broken:manifold': 'manifold_leak',
    'broken:heat_shield': 'loose_tin', 'worn:mount_l': 'mount_broken, soon', 'broken:mount_r': 'mount_broken', 'coppered:block': 'big_end', 'broken:sump': 'oil_leak',
    'creamy:oil_cap': 'short trips, which are no fault',
}
READ = """
import { cars } from './src/content/cars/index.ts';
const { slots, bolts, nodes } = cars.cars.keklik;
console.log(JSON.stringify({ slots, bolts, nodes }));
"""


def content() -> dict:
    out = subprocess.run(['node', '--input-type=module', '--experimental-strip-types', '--no-warnings', '-e', READ], cwd=HERE.parent, capture_output=True, text=True, check=True)
    return json.loads(out.stdout)


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('--ways', action='store_true')
    p.add_argument('--pack', default=str(HERE.parent / 'public/assets/packs/keklik_bay.wasm'))
    p.add_argument('--only', default='', help='ways out for these slots, with commas')
    options = p.parse_args()
    from build import use_blender
    use_blender()
    from lib.studio import Loaded
    pack, car = Loaded(Path(options.pack)), content()
    bad = names(pack, car) + states(pack)
    drawn(pack)
    if options.ways:
        bad += ways(pack, car, [s for s in options.only.split(',') if s])
    sys.exit(f'\n{bad} to put right' if bad else 0)


def names(pack, car: dict) -> int:
    here = {n['name'] for n in pack.header['nodes']}
    bad = 0

    def tell(what: str, lost) -> None:
        nonlocal bad
        lost = sorted(lost)
        bad += len(lost)
        print(f"{what:28} {'all there' if not lost else 'MISSING ' + ', '.join(lost)}")
    ours = {s for s in car['slots'] if f'slot:{s}' in here}
    print(f"{len(ours)} slots of the car are in this pack")
    tell('bolts', {b for b, spec in car['bolts'].items() if spec['slot'] in ours and f'bolt:{b}' not in here})
    tell('nodes', {spec['node'] for s, spec in car['slots'].items() if s in ours and f"node:{spec['node']}" not in here})
    tell('grips', {s for s in ours if f'grip:{s}' not in here})
    kinds = {n['name'][6:]: n['props'].get('kind') for n in pack.nodes if n['name'].startswith('patch:')}
    tell('patches', {f'{s} ({place})' for s in ours for place in car['slots'][s]['places'] if kinds.get(s) != place and f'{s}:{place}' not in kinds})
    tell('unknown to the content', {n for n in here if n.startswith('slot:') and n[5:] not in car['slots']} | {n for n in here if n.startswith('bolt:') and n[5:] not in car['bolts']})
    return bad


def states(pack) -> int:
    here = {n['name'] for n in pack.header['nodes']}
    lost = [f'{sign} ({cause})' for sign, cause in SIGNS.items() if f'is:{sign}' not in here]
    print(f"{'signs with a face':28} {'all there' if not lost else 'MISSING ' + ', '.join(lost)}")
    return len(lost)


def drawn(pack) -> None:
    """Triangles with everything fitted, new, and the bonnet up."""
    meshes = pack.header['meshes']
    steps = [0, 0, 0]
    for n in pack.nodes:
        if 'mesh' not in n or n['name'].startswith('is:') and not n['name'].startswith('is:new:'):
            continue
        mesh = meshes[n['mesh']]
        triangles = [pack.meshes[k]['index'].size // 3 for k in (n['mesh'], *[lod['mesh'] for lod in mesh.get('lods', [])])]
        errors = [0, *[lod['error'] for lod in mesh.get('lods', [])]]
        for i, allowed in enumerate((0, 0.0021, 0.0063)):
            if i and n['name'].startswith('bolt:'):                          # of these the view draws only heads, with six sides when they are small
                steps[i] += 20
                continue
            steps[i] += triangles[max(k for k, e in enumerate(errors) if e <= allowed)]
    print(f"{'drawn when all is fitted':28} {steps[0]:,} triangles, {steps[1]:,} at most 2 mm off, {steps[2]:,} at most 6 mm off")


# --- the way out ---------------------------------------------------------------------------------------------

GRAZE = 0.0016                                  # so much may rub: a seat, a gasket, a sleeve over a stub
FAR = 0.45                                      # then it is out of the bay and in the hand
CLEAR, UP = 0.12, (0.0, 1.0, 0.0)               # or it hangs free beside the engine, and is lifted from there
STEEP = 0.30
BENDS = (0.006, 0.012, 0.025, 0.035, 0.05, 0.065, 0.08, 0.10, 0.18)
GIVES = ('lead', 'hose', 'vac_pipe', 'fuel_hose', 'cable', 'strap', 'belt', 'dipstick')    # kinds that bend, or that a hand pushes aside
ON_TOP = {'head': ('rocker_gasket', 'manifold_gasket')}            # they stick to it and come along
SOFT = ('loom', 'battery_cable_pos', 'battery_cable_neg')            # wires of the car: they are pulled off and hang
SEAT = 0.003                                    # what touches within this distance is what the part rests on
STUD = 0.011                                    # so far round a bolt nothing counts: its hole is drawn when it is out
ON_THE_CAR = ('block', 'fuse_box', 'brake_master', 'washer_bottle', 'horn')


def ways(pack, car: dict, only: list[str]) -> int:
    """Takes off everything in an order in which `behind` allows it, and looks for a way out for each."""
    import numpy as np
    from mathutils.bvhtree import BVHTree
    places = pack.places()
    owner, parts = {}, {}
    for i, n in enumerate(pack.nodes):
        up = n['parent']
        if n['name'].startswith('slot:'):
            owner[i] = n['name'][5:]
        elif n['name'].startswith('bolt:') or n['name'].startswith('is:') and not n['name'].startswith('is:new:'):
            owner[i] = None
        else:
            owner[i] = owner[up] if up >= 0 and owner[up] in car['slots'] else n['name']
            # The rockers come off on their shaft, which has no slot of its own: nothing holds them on it.
            if n['name'] in (*SOFT, 'rocker_shaft'):
                owner[i] = None
        if 'mesh' in n and owner[i]:
            m, at = places[i]
            mesh = pack.meshes[n['mesh']]
            parts.setdefault(owner[i], []).append((mesh['position'] @ m.T + at, mesh['normal'] @ m.T, mesh['index'].reshape(-1, 3)))
    solid = {}
    bolts = [(places[i][1], places[i][0][:, 1]) for i, n in enumerate(pack.nodes) if n['name'].startswith('bolt:')]
    for id, meshes in parts.items():
        offsets = np.cumsum([0] + [len(p) for p, _, _ in meshes[:-1]])
        p = np.concatenate([p for p, _, _ in meshes])
        n = np.concatenate([n for _, n, _ in meshes])
        index = np.concatenate([t + o for (_, _, t), o in zip(meshes, offsets)])
        # Points in the middle of faces as well, or a long bar would slip through between its ends.
        middle = p[index].mean(1)
        q, qn = np.concatenate([p, middle]), np.concatenate([n, n[index].mean(1)])
        clear = np.ones(len(q), bool)
        for at, way in bolts:
            away_ = q - at
            along = away_ @ way
            clear &= (np.linalg.norm(away_ - along[:, None] * way, axis=1) > STUD) | (np.abs(along) > 0.035)
        q, qn = q[clear], qn[clear]
        if not len(q):
            continue
        pick = np.unique(np.linspace(0, len(q) - 1, 700).astype(int))
        solid[id] = dict(points=q[pick] - qn[pick] / np.maximum(np.linalg.norm(qn[pick], axis=1), 1e-6)[:, None] * GRAZE, normals=qn[pick],
                         tree=BVHTree.FromPolygons(p.tolist(), index.tolist()), low=p.min(0), high=p.max(0), all=(p, index))
    dirs = [(np.array(d) - 1.0) / np.linalg.norm(np.array(d) - 1.0) for d in np.ndindex(3, 3, 3) if d != (1, 1, 1)]
    away, order, bad = set(), [], 0

    def off(id: str, trail=()) -> None:
        if id in away or id in trail or id not in car['slots']:
            return
        for one in car['slots'][id]['behind']:
            off(one, (*trail, id))
        away.add(id)
        order.append(id)
    for id in car['slots']:
        if id in solid and id not in ON_THE_CAR:
            off(id)
    gone: set[str] = set()
    for id in order:
        if id not in solid:
            continue
        gone.add(id)
        if only and id not in only or car['slots'][id]['kind'] in GIVES:
            continue
        # As a player does it: only what has to be off is off, and everything else still sits there.
        need, stack = {id, *ON_TOP.get(id, ())}, list(car['slots'][id]['behind'])
        while stack:
            one = stack.pop()
            if one not in need:
                need.add(one)
                stack += car['slots'][one]['behind']
        need |= {n['name'][5:] for i, n in enumerate(pack.nodes) if n['name'].startswith('slot:') and any(_within(pack.nodes, i, one) for one in need)}
        rest = {k: v for k, v in solid.items() if k not in need and (k not in car['slots'] or car['slots'][k]['kind'] not in GIVES)}
        found, least = None, (0.0, None, None)
        aims = [places[i][0][:, 1] for i, n in enumerate(pack.nodes) if n['name'].startswith('bolt:') and n['parent'] >= 0 and pack.nodes[n['parent']]['name'] == f'slot:{id}']
        part = solid[id]
        long = np.linalg.svd(part['points'] - part['points'].mean(0), full_matrices=False)[2]
        if any(n['name'] == f'bolt:{id}_thread' for n in pack.nodes) and aims:                 # a cap with ears, or a thread: turned a quarter it lets go
            part = _turned(part, places[next(i for i, n in enumerate(pack.nodes) if n['name'] == f'slot:{id}')][1], aims[0], 90)
        for d in [*aims, *dirs, *long, *-long]:
            free, what = _free(part, rest, d, np.zeros(3), FAR)
            if free >= FAR or free >= CLEAR and _free(part, rest, np.array(UP), d * free * 0.95, FAR)[0] >= FAR:
                found = (d, None, None)
                break
            if free > least[0]:
                least = (free, d, what)
            for bend in [b for b in BENDS if b < free]:
                for e in dirs:
                    far = _free(part, rest, e, d * bend, FAR)[0] if abs(e @ d) < 0.95 else 0
                    if far >= FAR or far >= CLEAR and _free(part, rest, np.array(UP), d * bend + e * far * 0.95, FAR)[0] >= FAR:
                        found = (d, bend, e)
                        break
                if found:
                    break
            if found and found[1] is None:
                break
        if found is None:
            bad += 1
            print(f"  NO WAY OUT  {id}: {least[0] * 1000:.0f} mm towards {None if least[1] is None else np.round(least[1], 1)}, then {least[2]}")
        else:
            bend = '' if found[1] is None else f', after {found[1] * 1000:.0f} mm {np.round(found[2], 1)}'
            print(f'  {id}: {np.round(found[0], 1)}{bend}')
    return bad


def _turned(part: dict, at, axis, degrees: float) -> dict:
    import numpy as np
    from mathutils import Matrix, Vector
    from mathutils.bvhtree import BVHTree
    m = np.array(Matrix.Rotation(np.radians(degrees), 3, Vector(axis)))
    p, index = part['all']
    p = (p - at) @ m.T + at
    return dict(points=(part['points'] - at) @ m.T + at, normals=part['normals'] @ m.T, tree=BVHTree.FromPolygons(p.tolist(), index.tolist()), low=p.min(0), high=p.max(0), all=(p, index))


def _within(nodes, i: int, id: str) -> bool:
    while i >= 0:
        if nodes[i]['name'] == f'slot:{id}':
            return True
        i = nodes[i]['parent']
    return False


def _free(part: dict, rest: dict, d, start, far: float):
    """How far a part can go towards `d` from `start` before it runs into something, and into what. What only
    slides along a flank (a cover over its studs, a sump past its bolts) is no obstacle: `STEEP`."""
    import numpy as np
    low, high = part['low'] + start, part['high'] + start
    low, high = np.minimum(low, low + d * far), np.maximum(high, high + d * far)
    best, what = far, None
    first = SEAT if not start.any() else 0.0
    ahead = part['points'][part['normals'] @ d > -0.2] + start + d * first
    for name, other in rest.items():
        if (other['low'] > high).any() or (other['high'] < low).any():
            continue
        cast = other['tree'].ray_cast
        for p in ahead.tolist():
            _, normal, _, t = cast(p, d.tolist(), best)
            if t is not None and normal.dot(d.tolist()) < -STEEP:
                best, what = t, name
        # And the other way round: a stud that points at the middle of a big face.
        cast = part['tree'].ray_cast
        inside = ((other['points'] > low - 0.001) & (other['points'] < high + 0.001)).all(1) & (other['normals'] @ d < 0.2)
        for p in (other['points'][inside] - start - d * first).tolist():
            _, normal, _, t = cast(p, (-d).tolist(), best)
            if t is not None and normal.dot((-d).tolist()) < -STEEP:
                best, what = t, name
        if best < 0.004:
            break
    return best if what is None else best + first, what


if __name__ == '__main__':
    main()
