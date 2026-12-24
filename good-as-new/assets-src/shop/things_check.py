"""Can somebody still get through? python assets-src/shop/things_check.py [folder with the two packs]

Draws everything a body would bump into on a plan of the floor, one car in the bay, and pushes a circle
of 0.3 m radius along the ways of docs/shop.md. A way also says how wide its narrowest place is.
Then it asks the same of the rougher rule the game uses: a box or a circle round each `solid` thing.
And it compares the names in the packs with things_list.txt.
"""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(HERE))

BODY, WIDE = 0.3, 0.75              # radius of the circle, and what docs/shop.md wants free
CELL = 0.02
LOW, HIGH = 0.07, 1.75              # what one steps over, and what one walks under
CAR = (-0.8, 0.8, -2.1, 2.1)        # what stands on `car.hook`
# From where to where. Between two of them the shortest free way is looked for.
WAYS = {'door to the right of the car': [(1.2, 4.2), (1.2, 0.6), (1.25, -1.15)],
        'right of the car to the bench': [(1.25, -1.15), (1.75, -2.1)],
        'bench to the desk': [(1.75, -2.1), (1.7, -4.2), (1.2, -6.2)],
        'desk to the stove and the stairs': [(1.2, -6.2), (-0.7, -6.2), (-0.9, -3.4), (-1.85, -2.72)],
        'door to the left of the car': [(-1.35, 4.2), (-1.35, 0.6), (-1.3, -1.25)],
        'left of the car to the stairs': [(-1.3, -1.25), (-1.3, -2.6), (-1.85, -2.72)],
        'through the gap into the dark bay': [(-1.35, 0.0), (-3.0, 0.0), (-3.14, 1.4), (-3.02, 3.5)],
        "Sabri's chair": [(1.2, 0.6), (1.3, 1.2)],
        'the sink': [(1.7, -4.2), (2.1, -4.6)],
        'the back door': [(1.2, -6.2), (0.6, -6.8)]}
# Not in anybody's way: they move aside, or belong to a car that isn't there.
MOVED = ('trolley', 'tray', 'hoist', 'shutter', 'dark_shutter', 'office-door')


def main() -> None:
    from build import OUT, use_blender
    use_blender()
    import heapq
    import numpy as np
    from lib import studio

    folder = Path(sys.argv[1]) if len(sys.argv) > 1 else OUT
    x0, z0, x1, z1 = -6.1, -7.4, 2.9, 5.0
    nx, nz = round((x1 - x0) / CELL), round((z1 - z0) / CELL)
    real, rough = np.zeros((nx, nz), bool), np.zeros((nx, nz), bool)
    who, box = np.full((nx, nz), '', object), np.full((nx, nz), '', object)
    X, Z = np.meshgrid(x0 + (np.arange(nx) + 0.5) * CELL, z0 + (np.arange(nz) + 0.5) * CELL, indexing='ij')

    def mark(points, name):
        i = ((points[:, [0, 2]] - [x0, z0]) / CELL).astype(int)
        good = ((i >= 0) & (i < [nx, nz])).all(1)
        real[i[good, 0], i[good, 1]] = True
        who[i[good, 0], i[good, 1]] = name

    def strewn(v, f):
        """Points on every triangle, no further apart than a cell."""
        a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
        n = np.ceil(np.max([np.linalg.norm(b - a, axis=1), np.linalg.norm(c - a, axis=1), np.linalg.norm(c - b, axis=1)], 0) / CELL * 1.2).astype(int) + 1
        out = []
        for m in np.unique(n):
            u, w = np.meshgrid(np.linspace(0, 1, m + 1), np.linspace(0, 1, m + 1))
            u, w = u[u + w <= 1.0001], w[u + w <= 1.0001]
            k = n == m
            out.append((a[k][:, None] + (b - a)[k][:, None] * u[None, :, None] + (c - a)[k][:, None] * w[None, :, None]).reshape(-1, 3))
        return np.concatenate(out)

    for file in (OUT / 'shop_building.wasm', folder / 'shop_things.wasm', folder / 'shop_small.wasm'):
        pack = studio.Loaded(file)
        places = pack.places()
        for i, node in enumerate(pack.nodes):
            if 'mesh' not in node or node['name'].startswith(MOVED):
                continue
            mesh = pack.meshes[node['mesh']]
            v = pack.points(i, mesh, places)[0]
            p = strewn(v, mesh['index'].reshape(-1, 3))
            mark(p[(p[:, 1] > LOW) & (p[:, 1] < HIGH)], node['name'])
            solid = node.get('props', {}).get('solid')
            if solid:
                lo, hi = v.min(0), v.max(0)
                if solid == 'round':
                    here = np.hypot(X - (lo[0] + hi[0]) / 2, Z - (lo[2] + hi[2]) / 2) < max(hi[0] - lo[0], hi[2] - lo[2]) / 2
                else:
                    here = (X > lo[0]) & (X < hi[0]) & (Z > lo[2]) & (Z < hi[2])
                rough |= here
                box[here] = node['name']
    car = (X > CAR[0]) & (X < CAR[1]) & (Z > CAR[2]) & (Z < CAR[3])
    walls = (X < x0 + 0.05) | (X > x1 - 0.05) | (Z < z0 + 0.05) | (Z > z1 - 0.05)
    real |= car | walls
    rough |= car | walls

    def room(taken):
        """How far it is from every place to the next thing in the way."""
        from mathutils.kdtree import KDTree
        edge = taken & ~(np.roll(taken, 1, 0) & np.roll(taken, -1, 0) & np.roll(taken, 1, 1) & np.roll(taken, -1, 1))
        at = np.argwhere(edge)
        t = KDTree(len(at))
        for k, (i, j) in enumerate(at.tolist()):
            t.insert((i, j, 0), k)
        t.balance()
        far, nearest = np.zeros(taken.shape), np.zeros((*taken.shape, 2), int)
        for i, j in np.argwhere(~taken).tolist():
            q, _, d = t.find((i, j, 0))
            far[i, j], nearest[i, j] = d * CELL, (int(q[0]), int(q[1]))
        return far, nearest

    def widest(far, a, b):
        """The way whose narrowest place is widest, and where that is."""
        s, e = (tuple(int(k) for k in ((q[0] - x0) / CELL, (q[1] - z0) / CELL)) for q in (a, b))
        best, came, todo = {s: far[s]}, {}, [(-far[s], s)]
        while todo:
            w, q = heapq.heappop(todo)
            if q == e:
                break
            for d in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                n = (q[0] + d[0], q[1] + d[1])
                if 0 <= n[0] < nx and 0 <= n[1] < nz:
                    v = min(-w, far[n])
                    if v > best.get(n, -1):
                        best[n], came[n] = v, q
                        heapq.heappush(todo, (-v, n))
        q, worst = e, e
        while q in came:
            worst = q if far[q] < far[worst] else worst
            q = came[q]
        return best.get(e, 0), worst

    names = set()
    for file in ('shop_things.wasm', 'shop_small.wasm'):
        nodes = studio.Loaded(folder / file).nodes
        regions = {i for i, n in enumerate(nodes) if n['parent'] < 0 and file.startswith('shop_things') and n['name'] != 'tarp'}
        names |= {n['name'] for i, n in enumerate(nodes) if i not in regions and (n['parent'] < 0 or n['parent'] in regions)}
        names |= {n['name'] for n in nodes if n['name'].startswith('take:') and ':' not in n['name'][5:] and '-' not in n['name'] or n['name'] == 'tray'}
    text = (Path(__file__).parent / 'things_list.txt').read_text(encoding='utf-8')
    listed = {line.split(' | ')[0] for line in text.splitlines() if ' | ' in line and not line.startswith('#')}
    unlisted, gone = sorted(names - listed), sorted(listed - names)
    print(f"{len(names)} things by name; not in the list: {', '.join(unlisted) or 'none'}; in the list and not there: {', '.join(gone) or 'none'}")
    wrong = bool(unlisted or gone)
    for what, taken, whose in (('as modelled', real, who), ('boxes and circles', rough, box)):
        far, nearest = room(taken)
        print(what)
        for name, places in WAYS.items():
            found = [widest(far, a, b) for a, b in zip(places, places[1:])]
            r, at = min(found, key=lambda f: f[0])
            good = r >= max(BODY, WIDE / 2) - CELL / 2
            wrong += not good
            x, z = x0 + at[0] * CELL, z0 + at[1] * CELL
            near = whose[tuple(nearest[at])] or 'the car or a wall'
            print(f"{'ok    ' if good else 'NARROW'} {name:<36} {2 * r:.2f} m, narrowest at ({x:.2f}, {z:.2f}) by {near}")
    print(f'{wrong} wrong' if wrong else 'A circle of 0.3 m gets everywhere, 0.75 m are free, and the list is right.')
    sys.exit(bool(wrong))


if __name__ == '__main__':
    main()
