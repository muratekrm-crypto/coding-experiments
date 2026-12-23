#!/usr/bin/env python3
"""Which parts stick into which, and how deep: python assets-src/hits.py <pack>... [options]

Reads finished packs, so build first. With several packs it looks at them together, for example the
engine bay inside the body: `hits.py keklik_bay keklik_body --between`.

    12.4 mm  slot:hose_top        slot:rocker_cover      (-0.081, 0.712, -1.301)

A lamp sits in its bowl and a gasket under its cover, so not every line is a mistake: go to the place
and look. Fasteners are left out unless you ask for them. `--thin` adds pairs where an edge of one
goes in and out of the other without a point inside it: a cable through a sheet, but also every seat.
"""
import argparse
import fnmatch
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
WAYS = 13                 # directions in which a point has to be shut in to count as inside


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('packs', nargs='+')
    p.add_argument('--deep', type=float, default=1.5, help='millimetres that are still forgiven')
    p.add_argument('--fasteners', action='store_true', help='look at bolts, too')
    p.add_argument('--thin', action='store_true', help='also what only cuts through')
    p.add_argument('--between', action='store_true', help='only parts of different packs')
    p.add_argument('--only', default='*', help="one of the two has to be called like this, for example 'slot:fan*'")
    p.add_argument('--pose', help='a pose of the packs that know it, for example open')
    options = p.parse_args()

    from build import OUT, use_blender
    use_blender()
    sys.path.insert(0, str(HERE))
    from lib.studio import Loaded
    parts = []
    for name in options.packs:
        file = Path(name) if name.endswith('.wasm') else OUT / f'{name}.wasm'
        pack = Loaded(file)
        pose = options.pose if options.pose in pack.header['poses'] else None
        parts += _parts(pack, pose, file.stem)
    if options.pose and not any(part.posed for part in parts):
        sys.exit(f"no pack knows the pose '{options.pose}'")

    rows = []
    for i, a in enumerate(parts):
        for b in parts[i + 1:]:
            if options.between and a.pack == b.pack:
                continue
            if not options.fasteners and (a.fastener or b.fastener):
                continue
            if not fnmatch.fnmatch(a.name, options.only) and not fnmatch.fnmatch(b.name, options.only):
                continue
            hit = None if a.never_with(b) else _hit(a, b, options.thin)
            if hit and (hit[0] is None or hit[0] * 1000 > options.deep):
                rows.append((hit, a, b))
    rows.sort(key=lambda row: -(row[0][0] or 0))
    wide = max([len(part.name) for _, a, b in rows for part in (a, b)], default=0)
    for (deep, at), a, b in rows:
        how = 'through' if deep is None else f'{deep * 1000:.1f} mm'
        print(f"{how:>9}  {a.name:<{wide}}  {b.name:<{wide}}  ({', '.join(f'{x:.3f}' for x in at)})")
    print(f'{len(parts)} parts, {len(rows) or "no"} pairs')


class Part:
    def __init__(self, name, fastener, versions, pack, posed, points, tris):
        from mathutils.bvhtree import BVHTree
        self.name, self.fastener, self.versions, self.pack, self.posed = name, fastener, versions, pack, posed
        self.points, self.tris = points, tris
        self.low, self.high = points.min(0), points.max(0)
        self.tree = BVHTree.FromPolygons(points.tolist(), tris.tolist(), all_triangles=True)

    def never_with(self, other: 'Part') -> bool:
        """Two states of the same slot (`is:new`, `is:worn` …) are never there at the same time."""
        return any(slot == s and state != t for slot, state in self.versions for s, t in other.versions)


def _parts(pack, pose, pack_name: str) -> list[Part]:
    places = pack.places(pose)
    out = []
    for i, node in enumerate(pack.nodes):
        mesh = node.get('mesh')
        if mesh is None or mesh < 0:
            continue
        points, _ = pack.points(i, pack.meshes[mesh], places)
        chain, versions, j = [], [], i
        while j >= 0:
            above = pack.nodes[j]
            chain.append(above['name'])
            if above['name'].startswith('is:'):
                versions.append((above['parent'], above['name']))
            j = above['parent']
        name = next((n for n in chain if n.startswith(('slot:', 'bolt:'))), node['name'])
        name = node['name'] if name == node['name'] else f"{name}/{node['name']}"
        fastener = any(n.startswith('bolt:') for n in chain)
        out.append(Part(name, fastener, versions, pack_name, pose is not None, points, pack.meshes[mesh]['index']))
    return out


def _hit(a: Part, b: Part, thin: bool):
    """(how deep, where), None for the depth if something goes right through, or None at all."""
    import numpy as np
    if (a.low > b.high).any() or (b.low > a.high).any():
        return None
    crossing = a.tree.overlap(b.tree)
    if not crossing and not _swallowed(a, b):
        return None
    best = max((hit for hit in (_inside(a, b), _inside(b, a)) if hit), key=lambda hit: hit[0], default=None)
    if best or not thin or not crossing:
        return best
    pairs = np.array(crossing, int)
    through = _through(a, b, np.unique(pairs[:, 0])) or _through(b, a, np.unique(pairs[:, 1]))
    return (None, through) if through else None


def _swallowed(a: Part, b: Part) -> bool:
    return bool((a.low >= b.low).all() and (a.high <= b.high).all() or (b.low >= a.low).all() and (b.high <= a.high).all())


def _inside(a: Part, b: Part):
    """The point of `a` that lies deepest in `b`."""
    import numpy as np
    from mathutils import Vector
    deep, where = 0.0, None
    near = np.unique(np.round(a.points[((a.points > b.low) & (a.points < b.high)).all(1)], 6), axis=0)
    for x in near.tolist():
        at, normal, _, d = b.tree.find_nearest(x)
        if at is None or d <= deep or (Vector(x) - at).dot(normal) >= 0:
            continue
        if _shut_in(b, x):
            deep, where = d, x
    return (deep, where) if where else None


def _shut_in(b: Part, x) -> bool:
    """Whether every way out leads through the back of a face. The hull of a car is open at the bottom,
    so its engine isn't inside it; small holes in a part are forgiven."""
    from mathutils import Vector
    open_ = 0
    for i in range(WAYS):
        y, turn = 1 - 2 * (i + 0.5) / WAYS, i * 2.39996
        way = Vector(((1 - y * y) ** 0.5 * math.cos(turn), y, (1 - y * y) ** 0.5 * math.sin(turn)))
        o, inside = Vector(x), 0
        for _ in range(60):
            at, normal, _, _ = b.tree.ray_cast(o, way)
            if at is None:
                break
            inside += 1 if normal.dot(way) > 0 else -1
            o = at + way * 1e-6
        open_ += inside < 1
        if open_ > 2:
            return False
    return True


def _through(a: Part, b: Part, faces):
    """Where an edge of `a` goes in and comes out again: a cable through a thin sheet has no point inside."""
    import numpy as np
    from mathutils import Vector
    t = a.tris[faces[:400]]
    edges = np.unique(np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), axis=1), axis=0)
    for i, j in edges:
        start, way = Vector(a.points[i]), Vector(a.points[j] - a.points[i])
        length = way.length
        if length < 1e-6:
            continue
        way /= length
        first = b.tree.ray_cast(start, way, length)
        if first[0] is None or first[3] < 5e-4:
            continue
        second = b.tree.ray_cast(first[0] + way * 1e-5, way, length - first[3])
        if second[0] is not None and first[3] + second[3] < length - 5e-4 and first[1].dot(way) < 0 < second[1].dot(way):
            return list(first[0])
    return None


if __name__ == '__main__':
    main()
