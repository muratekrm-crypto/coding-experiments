"""What is wrong with a pack, in words a modeller can act on.

Problems stop the build. Hints are only printed.
"""
import numpy as np
from mathutils.bvhtree import BVHTree

# architecture.md, section 4; `bone:` is made by skeletons.
PREFIXES = ('slot', 'bolt', 'dock', 'node', 'grip', 'patch', 'door', 'bone', 'is', 'glow', 'lamp', 'wear', 'take', 'sit', 'turn')
STATES = ('new', 'worn', 'broken')


def check(pack) -> list[tuple[str, str]]:
    """A list of (kind, sentence); kinds starting with '?' are hints."""
    found: list[tuple[str, str]] = []

    def say(node, kind, text):
        if kind.lstrip('?') not in node.allow:
            found.append((kind, f"{node.name or '(no name)'}: {text}"))

    _names(pack, say, found)
    for node in pack.meshes:
        _mesh(node, say)
    total = sum(len((n.same_as or n).baked.index) for n in pack.nodes if (n.same_as or n).baked is not None)
    if pack.limit and total > pack.limit:
        big = sorted(pack.meshes, key=lambda n: -len(n.baked.index))[:5]
        found.append(('triangles', f'{total:,} triangles, the limit is {pack.limit:,}. The biggest: '
                      + ', '.join(f'{n.name} {len(n.baked.index):,}' for n in big)))
    _floating(pack, say)
    return found


def _names(pack, say, found) -> None:
    seen = set()
    for node in pack.nodes:
        if not node.name or node.name != node.name.strip() or ' ' in node.name:
            say(node, 'name', 'a name has to be there, without spaces')
        prefix, colon, rest = node.name.partition(':')
        if colon and (prefix not in PREFIXES or not rest):
            say(node, 'name', f"'{prefix}:' is not in the naming contract ({', '.join(PREFIXES)})")
        if prefix == 'is' and rest.partition(':')[0] not in STATES:
            say(node, 'name', f"'is:' goes on with {', '.join(STATES)}, and then with the slot")
        if node.name in seen:
            say(node, 'name', 'this name is used twice')
        seen.add(node.name)
    if not pack.nodes:
        found.append(('empty', 'nothing was added'))


def _mesh(node, say) -> None:
    shape, b = node.shape, node.baked
    if not np.isfinite(shape.v).all() or not np.isfinite(b.normal).all() or not np.isfinite(b.uv).all():
        return say(node, 'numbers', 'some points are not numbers (NaN or infinite)')
    bare = int((shape.surface < 0).sum())
    if bare:
        say(node, 'material', f'{bare} faces have no material: call .material(name, colour)')
    used = np.zeros(len(shape.v), bool)
    used[shape.corners] = True
    if not used.all():
        say(node, 'loose', f'{(~used).sum()} points belong to no face')

    # Points that lie on each other count as one from here on.
    _, same = np.unique(np.round(shape.v, 6), axis=0, return_inverse=True)
    same = same.reshape(-1)
    face = shape.face_of_corner
    corner = same[shape.corners]
    following = shape._next_corner()

    order = np.lexsort((corner, face))
    ids = corner[order]
    keys = {}
    twice = 0
    for i, (start, count) in enumerate(zip(shape.starts.tolist(), shape.counts.tolist())):
        key = ids[start:start + count].tobytes()
        twice += key in keys
        keys[key] = i
    if twice:
        say(node, 'double', f'{twice} faces lie exactly on another face')

    a, z = corner, corner[following]
    real = a != z
    n = int(corner.max()) + 1
    way = a[real] * n + z[real]
    back = z[real] * n + a[real]
    edge = np.minimum(way, back)
    unique, where, count = np.unique(edge, return_inverse=True, return_counts=True)
    where = where.reshape(-1)
    forward = np.bincount(where, way == edge, len(unique))
    torn = int(((count == 2) & (forward != 1)).sum())
    if torn:
        say(node, 'flipped', f'{torn} edges where one face looks out and its neighbour in')
    island = _islands(n, a[real], z[real])
    closed = np.ones(n, bool)
    np.logical_and.at(closed, island[a[real]], (count == 2)[where])
    volume = np.zeros(n)
    # Measured from the island's own middle, so an open one far away doesn't count by its distance.
    p = shape.v[shape.corners]
    first = np.repeat(p[shape.starts], shape.counts, 0)
    np.add.at(volume, island[corner], np.einsum('ij,ij->i', first, np.cross(p, p[following])) / 6)
    inside_out = [i for i in np.unique(island) if closed[i] and volume[i] < -1e-12]
    if inside_out:
        say(node, 'flipped', f'{len(inside_out)} closed pieces are inside out')

    size = shape.size.max()
    if size < 0.0015 or size > 40:
        say(node, '?size', f'is {size:.4g} m big. Everything is in metres')


def _islands(count: int, a: np.ndarray, b: np.ndarray) -> np.ndarray:
    """For each point the lowest number it is connected with."""
    label = np.arange(count)
    while True:
        low = np.minimum(label[a], label[b])
        new = label.copy()
        np.minimum.at(new, label[a], low)
        np.minimum.at(new, label[b], low)
        new = new[new]
        if (new == label).all():
            return label
        label = new


def _floating(pack, say) -> None:
    """Pieces that touch neither the ground nor anything that does. Only a hint: the car a part
    hangs on may be in another pack."""
    points, faces, piece, owner, at = [], [], [], [], 0
    for node in pack.nodes:
        source = node.same_as or node
        if source.baked is None:
            continue
        shape = source.shape
        p = node.place(shape.v)
        _, same = np.unique(np.round(shape.v, 6), axis=0, return_inverse=True)
        same = same.reshape(-1)
        a, z = same[shape.corners], same[shape.corners[shape._next_corner()]]
        island = _islands(int(same.max()) + 1, a, z)[same]
        ids, island = np.unique(island, return_inverse=True)
        points.append(p)
        faces.append(source.baked.point[source.baked.index] + at)
        piece.append(island.reshape(-1) + len(owner))
        owner += [node] * len(ids)
        at += len(p)
    if not points:
        return
    points, faces, piece = np.concatenate(points), np.concatenate(faces), np.concatenate(piece)
    size = float(np.linalg.norm(np.ptp(points, 0)))
    gap = min(0.004, max(0.0004, size * 0.004))
    tree = BVHTree.FromPolygons(points.tolist(), faces.tolist(), all_triangles=True)
    of_face = piece[faces[:, 0]]
    links_a, links_b = [], []
    order = np.argsort(piece, kind='stable')
    groups = np.split(order, np.cumsum(np.bincount(piece, minlength=len(owner)))[:-1])
    for number, group in enumerate(groups):
        met = set()
        for p in points[group[::max(1, len(group) // 250)]].tolist():
            met.update(of_face[hit[2]] for hit in tree.find_nearest_range(p, gap))
        met.discard(number)
        links_a += [number] * len(met)
        links_b += list(met)
    ground = pack._finish.get('ground')

    def loose() -> np.ndarray:
        label = _islands(len(owner), np.array(links_a, int), np.array(links_b, int))
        held = [np.argmax(np.bincount(label[piece], minlength=len(owner)))]
        if ground is not None:
            held = np.append(label[piece[points[:, 1] < ground + gap]], held)
        return ~np.isin(label, held)

    # Long faces may pass through each other far from any point.
    some = np.flatnonzero(loose()[of_face])
    if len(some):
        crossing = tree.overlap(BVHTree.FromPolygons(points.tolist(), faces[some].tolist(), all_triangles=True))
        a, b = np.array(crossing, int).reshape(-1, 2).T
        links_a += of_face[a].tolist()
        links_b += of_face[some[b]].tolist()
    told = {}
    for number, (node, falls) in enumerate(zip(owner, loose())):
        if falls:
            told.setdefault(node, []).append(points[groups[number]].mean(0))
    for node, places in told.items():
        spot = ', '.join(f'{x:.3f}' for x in places[0])
        say(node, '?floating', f'{len(places)} loose piece{"s" * (len(places) > 1)} in the air, for example at ({spot})')


def table(pack) -> str:
    """Every node with its triangles and its size, for the terminal."""
    rows = []
    for node in pack.nodes:
        source = node.same_as or node
        size = ' × '.join(f'{x * 100:.1f}' for x in source.shape.size) + ' cm' if source.shape is not None else ''
        rows.append((node.name, f'{len(source.baked.index):,}' if source.baked is not None else '-', size,
                     f'= {source.name}' if node.same_as else ''))
    wide = max(len(r[0]) for r in rows)
    return '\n'.join(f'  {a:<{wide}}  {b:>7}  {c:<24}{d}'.rstrip() for a, b, c, d in rows)

