"""Coarser copies for what is mostly seen through a window. Nearly everything in here is made of many small
things: beads, stitches, buttons, prints. A simplifier that only counts triangles spends all it has on
those and lets the seat under them go to pieces, so each loose piece is treated for itself."""
import numpy as np

from lib import Shape, join
from lib.lean import loose_parts
from lib.ops import simplify, tree, triangles

BIG = 40                                         # a piece of more triangles than this is worth a search of its own

# What is there to be read keeps every stroke for as long as the driver is the one who looks: a letter that is
# wrong by half its stroke is no letter any more. Its first copy waits until the writing is too small anyway.
LATER = 0.0055
READ = ('faces', 'kilometres_', 'radio', 'wear:taxi:meter')


def copies(pack, off, above=60) -> None:
    """Gives every mesh of more than `above` triangles a copy for each step of `off`: so many metres may it be wrong."""
    for node in pack.meshes:
        steps = (max(k, LATER) for k in off) if node.name.startswith(READ) else off
        shape = node.shape
        if node.shares or shape.tris <= above:
            continue
        groups, made, least = _alike(loose_parts(_cut(shape))), [], shape.tris
        for allowed in steps:
            small = [s for group in groups for s in _less(group, allowed)]
            if not small:
                break
            small = join(small)
            # A copy that saves next to nothing is only weight.
            if small.tris < least * 0.85:
                made.append(small)
                least = small.tris
        node.shares = tuple(made)
        # A seat is worn all over: from the street its copy tells the same story.
        if made and node.name.startswith('is:'):
            node.props['copies'] = True


def _cut(shape: Shape) -> Shape:
    """The same, of nothing but triangles."""
    three, face = triangles(shape)
    corners = three.reshape(-1)
    new = Shape(shape.v, np.full(len(face), 3), shape.corners[corners], shape.uv[corners])
    new.surface, new.crease, new.hint, new.point = shape.surface[face], shape.crease[face], shape.hint, dict(shape.point)
    return new


def _alike(parts: list[Shape]) -> list[list[Shape]]:
    """Beads with beads: small pieces with as many triangles, and about as big, go through it together."""
    groups: dict = {}
    for i, s in enumerate(parts):
        key = i if s.tris > BIG else (-s.tris, int(np.log2(max(_width(s), 1e-5)) * 2))
        groups.setdefault(key, []).append(s)
    return list(groups.values())


def _width(s: Shape) -> float:
    """How wide it is across its length: what decides whether one can still see it."""
    p = s.v - s.v.mean(0)
    _, axes = np.linalg.eigh(p.T @ p)
    return float(np.ptp(p @ axes, axis=0)[1])


def _less(group: list[Shape], allowed: float) -> list[Shape]:
    """These as they may look from where `allowed` is hardly a pixel."""
    group = [s for s in group if _width(s) > allowed]
    if not group:
        return []
    one = join(group)
    if one.tris <= 4 * len(group):
        return [one]
    low, high, best = 0.02, 1.0, one
    for _ in range(7):
        share = float(np.sqrt(low * high))
        small = simplify(one, share)
        if small.tris and _off(one, small) <= allowed:
            best, high = small, share
        else:
            low = share
        if high / low < 1.08:
            break
    return [best]


def _off(shape: Shape, small: Shape) -> float:
    there, back = tree(small).find_nearest, tree(shape).find_nearest
    step, other = max(1, len(shape.v) // 300), max(1, len(small.v) // 200)
    return max(max(there(p)[3] for p in shape.v[::step].tolist()), max(back(p)[3] for p in small.v[::other].tolist()))
