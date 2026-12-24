"""Is everything where the plan says? python assets-src/shop/building_check.py

Reads the numbers from src/content/places/shop.ts and measures the finished pack against them.
"""
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(HERE))
PLAN = HERE.parent / 'src' / 'content' / 'places' / 'shop.ts'

NEAR = 0.03         # walls by hand may be this far out
# What may be in the way of somebody walking about (below 2 m, away from the walls). The curtain counts
# as modelled, that is shut; its chain hangs beside the door, and of the lamps it is the cord over the bench.
STANDING = {'stairs', 'post', 'dark_mortar', 'drip_tin', 'drip_tin-water', 'hoist', 'loft-railing', 'shutter-curtain', 'shutter-chain', 'ceiling-lamps'}


def plan() -> dict:
    """The SHOP table, and where people and cars stand."""
    text = PLAN.read_text(encoding='utf-8')
    body = re.sub(r'/\*.*?\*/|//[^\n]*', '', text, flags=re.S)
    number = r'-?\d+(?:\.\d+)?'
    shop = re.search(r'export const SHOP = \{(.*?)\n\} as const', body, re.S)[1]
    out = {}
    for line in shop.strip().splitlines():
        name, colon, rest = line.strip().partition(':')
        if not colon:
            continue
        values = [float(v) for v in re.findall(number, rest)]
        out[name] = values if len(values) > 1 else values[0]
    marks = re.search(r'export const MARKS = \{(.*?)\n\} as const', body, re.S)[1]
    out['marks'] = {m[0].strip("'"): [float(v) for v in m[1].split(',')] for m in re.findall(r"('[\w.]+'|\w+): \{ at: \[([^\]]*)\]", marks)}
    return out


def main() -> None:
    from build import OUT, use_blender
    use_blender()
    import numpy as np
    from lib import studio
    from lib.shape import vec
    from mathutils.bvhtree import BVHTree

    p, pack = plan(), studio.Loaded(OUT / 'shop_building.wasm')
    places, points, faces = pack.places(), {}, {}
    for i, node in enumerate(pack.nodes):
        if 'mesh' in node:
            mesh = pack.meshes[node['mesh']]
            points[node['name']] = pack.points(i, mesh, places)[0]
            faces[node['name']] = mesh['index'].reshape(-1, 3)
    at = {n['name']: places[i][1] for i, n in enumerate(pack.nodes)}
    failed = 0

    def say(what: str, good: bool, measured) -> None:
        nonlocal failed
        failed += not good
        print(f"{'ok    ' if good else 'WRONG '} {what:<46} {measured}")

    def is_at(what: str, measured: float, wanted: float, near=NEAR) -> None:
        say(f'{what} at {wanted:g}', abs(measured - wanted) <= near, f'{measured:.3f}')

    def tree(leave=()):
        v, f, k = [], [], 0
        for name in points:
            if not any(name.startswith(q) for q in leave):
                v.append(points[name])
                f.append(faces[name] + k)
                k += len(points[name])
        return BVHTree.FromPolygons(np.concatenate(v).tolist(), np.concatenate(f).tolist(), all_triangles=True)

    x0, x1, z0, z1 = p['bay']
    dx0, dx1, dz0, dz1 = p['dark']
    everything, bare = tree(), tree(('shutter-', 'dark_shutter', 'office-door', 'skylight', 'shell'))

    def hits(origin, way, far=20.0, t=everything) -> float:
        d = t.ray_cast(vec(origin).tolist(), vec(way).tolist(), far)[3]
        return far if d is None else d

    # Walls: the middle of many looks at each, past whatever hangs there.
    for name, wanted, axis, way, start in (('right wall', x1, 0, 1, [(1.5, y, z) for y in (1.0, 1.3) for z in np.linspace(z0 + 0.3, z1 - 0.3, 25)]),
                                           ('left wall', x0, 0, -1, [(-1.0, y, z) for y in (2.9, 3.2) for z in np.linspace(z0 + 0.3, dz0 - 0.3, 15)]),
                                           ('back wall', z0, 2, -1, [(x, y, -5.4) for y in (1.0, 1.3) for x in np.linspace(x0 + 0.2, -0.1, 15)]),
                                           ('front wall', z1, 2, 1, [(x, y, 4.0) for y in (0.8, 1.6) for x in np.linspace(p['door'][1] + 0.75, x1 - 0.2, 9)]),
                                           ('left wall of the dark bay', dx0, 0, -1, [(-5.0, y, z) for y in (1.0, 1.6) for z in np.linspace(dz0 + 0.3, dz1 - 0.3, 21)]),
                                           ('back wall of the dark bay', dz0, 2, -1, [(x, y, -1.0) for y in (1.0, 1.6) for x in np.linspace(-4.2, dx1 - 0.2, 11)])):
        d = np.eye(3)[axis] * way
        is_at(name, float(np.median([q[axis] + way * hits(q, d) for q in start])), wanted)
    tin = points['ceiling'][points['ceiling'][:, 0] > x0]
    is_at('roof, middle of its waves', float(np.median(tin[:, 1])), p['ceiling'], 0.05)

    glass = np.concatenate([points['skylight-milky'], points['skylight-clear']])
    for k, (axis, name) in enumerate(((0, 'from x'), (0, 'to x'), (2, 'from z'), (2, 'to z'))):
        is_at(f'skylight {name}', float(glass[:, axis].max() if k % 2 else glass[:, axis].min()), p['skylight'][k], 0.08)
    up = [hits((x, 2.6, z), (0, 1, 0), t=bare) for x in np.linspace(p['skylight'][0] + 0.1, p['skylight'][1] - 0.1, 19) for z in np.linspace(p['skylight'][2] + 0.1, p['skylight'][3] - 0.1, 9)]
    say('light falls through the skylight', np.mean(np.array(up) > 10) > 0.7, f'{np.mean(np.array(up) > 10):.0%} of it is free')

    for name, (a, b, high) in (('door', p['door']), ('dark door', p['darkDoor'])):
        free = [hits((x, y, 4.3), (0, 0, 1), 1.2, bare) for x in np.linspace(a + 0.05, b - 0.05, 25) for y in np.linspace(0.1, high - 0.05, 15)]
        say(f'{name} is free when open', min(free) >= 1.2, f'{np.mean(np.array(free) >= 1.2):.0%}')
        frame = points['door_wall-reveals']
        near_ = frame[(np.abs(frame[:, 0] - a) < 0.1) & (frame[:, 1] > 1.3)]
        is_at(f'{name} from x', float(np.median(near_[:, 0])), a)
        near_ = frame[(np.abs(frame[:, 0] - b) < 0.1) & (frame[:, 1] > 1.3)]
        is_at(f'{name} to x', float(np.median(near_[:, 0])), b)
        is_at(f'{name} height', float(frame[(frame[:, 0] > a - 0.1) & (frame[:, 0] < b + 0.1), 1].max()), high)

    post = points['post'][(points['post'][:, 1] > 1.2) & (points['post'][:, 1] < 3.0)]
    px, _, pz, wide = p['post']
    is_at('post x', float(post[:, 0].min() + post[:, 0].max()) / 2, px)
    is_at('post z', float(post[:, 2].min() + post[:, 2].max()) / 2, pz)
    is_at('post width', float(np.ptp(post[:, 0])), wide)

    lz0, lz1, floor = p['loft']
    is_at('loft floor', float(np.median([3.0 - hits((x, 3.0, z), (0, -1, 0)) for x in np.linspace(x0 + 0.3, x1 - 0.3, 24) for z in np.linspace(lz0 + 0.2, lz1 - 0.2, 12)])), floor)
    is_at('loft edge', float(points['loft'][:, 2].max()), lz1, 0.11)
    low = min(float(points[n][points[n][:, 2] < lz1 + 0.2][:, 1].min()) for n in ('loft-joists',))
    say('head room under the loft over 2.05', low > 2.05, f'{low:.3f}')

    sx0, sx1, sz0, sz1 = p['stairs']
    s = points['stairs']
    steps = s[s[:, 1] < floor + 0.01]
    is_at('stairs from x', float(steps[:, 0].min()), sx0)
    is_at('stairs to x', float(steps[:, 0].max()), sx1, 0.06)
    is_at('stairs begin at z', float(steps[(steps[:, 1] > 0.1), 2].max()), sz0, 0.1)
    is_at('stairs end at z', float(steps[:, 2].min()), sz1, 0.1)
    is_at('stairs reach', float(steps[:, 1].max()), floor)

    qx0, qx1, qz0, qz1, deep, *_, sz_end = p['pit']
    q = points['pit']
    middle = [q_[0] for q_ in ((3.0 - hits((0.0, 3.0, z), (0, -1, 0), t=bare),) for z in np.linspace(-0.6, 2.3, 12))]
    is_at('pit floor', float(np.median(middle)), -deep)
    for name, measured, wanted in (('from x', -hits((0, -0.9, 0), (-1, 0, 0)), qx0), ('to x', hits((0, -0.9, 0), (1, 0, 0)), qx1), ('from z', -0.5 - hits((0.2, -0.9, -0.5), (0, 0, -1)), qz0)):
        is_at(f'pit {name}', measured, wanted)
    is_at('pit steps begin at z', float(1.0 + hits((0, -deep + 0.1, 1.0), (0, 0, 1))), qz1)
    is_at('pit steps end at z', float(q[:, 2].max()), sz_end)

    in_the_way = set()
    for name, v in points.items():
        bay = (v[:, 0] > x0 + 0.12) & (v[:, 0] < x1 - 0.12) & (v[:, 2] > z0 + 0.2) & (v[:, 2] < z1 - 0.15)
        dark = (v[:, 0] > dx0 + 0.12) & (v[:, 0] <= x0 + 0.12) & (v[:, 2] > dz0 + 0.12) & (v[:, 2] < dz1 - 0.4)
        if ((bay | dark) & (v[:, 1] > 0.06) & (v[:, 1] < 2.0)).any():
            in_the_way.add(name)
    extra = sorted(in_the_way - STANDING)
    say('nothing in the way but what has to be', not extra, ', '.join(extra) or ', '.join(sorted(in_the_way)))
    for name, (x, _, z) in p['marks'].items():
        if x0 < x < x1 and z0 < z < z1 or name == 'turna':
            up_, down = hits((x, 1.0, z), (0, 1, 0)), hits((x, 0.9, z), (0, -1, 0))
            pit = name == 'car.hook'
            say(f'free to stand: {name}', up_ > 1.0 and (pit or abs(down - 0.9) < 0.04), f'{1 + up_:.2f} high')
    wanted = ('lamp:tube_1', 'lamp:tube_2', 'lamp:tube_office', 'lamp:bulb_bench', 'lamp:bulb_loft', 'lamp:pit', 'door:shutter', 'door:dark', 'door:back')
    say('lamps and doors have their names', all(n in at for n in wanted), ', '.join(n for n in wanted if n not in at) or 'all')
    slats = [n['name'] for n in pack.nodes if n['name'].startswith('bone:slat_')]
    door = next(n['props'] for n in pack.nodes if n['name'] == 'door:shutter')
    say('the curtain has a bone for each slat', len(slats) == door['count'], f"{len(slats)}, {door['slat']} m high each")
    print(f'{failed} wrong' if failed else 'Everything is where the plan says.')
    sys.exit(bool(failed))


if __name__ == '__main__':
    main()
