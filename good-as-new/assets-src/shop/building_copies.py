"""Coarser copies of what hangs, stands and leans in the shop, chosen by millimetres.

Walls, floor and pit have none. Their light is a picture that fits one shape only, so they are drawn as
they are (docs/rendering.md, "Coarser copies"), and a stain is lost long before a flat wall is a
millimetre off.
"""
import numpy as np
from mathutils.bvhtree import BVHTree

from lib import Pack, Shape
from lib.chance import chance
from lib.ops import simplify, tree

LIT = ('floor', 'floor-marks', 'pit', 'right_wall', 'right_wall-tiles', 'left_wall', 'left_wall-tiles', 'office',
       'door_wall', 'dark_wall', 'dark_back')
OFF = (0.003, 0.010)                    # metres the first and the second copy may be off
SHARES = (0.8, 0.7, 0.6, 0.52, 0.45, 0.38, 0.32, 0.26, 0.21, 0.17, 0.13, 0.1, 0.08)
PLAIN = 150                             # triangles that need no copies
KEPT = 0.7                              # of its surface, or a piece counts as gone


def coarser(pack: Pack) -> None:
    for node in pack.meshes:
        if node.shape.tris >= PLAIN and node.name not in LIT:
            pack.lods(node.name, *_shares(node.shape, OFF[:1] if node.skin else OFF))


def _shares(shape: Shape, limits) -> list[float]:
    """For each limit the smallest share that keeps it, if it saves a tenth of the copy before."""
    places, colours = _samples(shape)
    whole, of_colour = tree(shape), {}
    piece = _pieces(shape)
    size = np.bincount(piece, _areas(shape))

    def off(copy: Shape) -> float:
        """The furthest that a corner has moved, that the copy stands out, or that a colour runs over its border.
        A cord thinner than that folds flat and is gone while its switch hangs in the air, so a piece that
        lost its surface counts as missing: only what lay close to something else may go like that."""
        whose = piece[[whole.find_nearest(p)[2] for p in copy.face_centres().tolist()]]
        there = np.flatnonzero((np.bincount(whose, _areas(copy), len(size)) > size * KEPT)[whose])
        if not len(there):
            return np.inf
        new = _faces(copy, there)
        far = [new.find_nearest(p)[3] for p in shape.v[::max(1, len(shape.v) // 1500)].tolist()]
        far += [whole.find_nearest(p)[3] for p in _samples(copy)[0].tolist()]
        for p, colour in zip(places.tolist(), colours):
            found = copy.surface[there[new.find_nearest(p)[2]]]
            if found != colour:
                if found not in of_colour:
                    of_colour[found] = _faces(shape, np.flatnonzero(shape.surface == found))
                far.append(of_colour[found].find_nearest(p)[3])
        return max(far)

    out, tried = [], iter(SHARES)
    share = next(tried)
    error = off(simplify(shape, share))
    best = 1.0
    for limit in limits:
        found = None
        while error <= limit:
            found = share
            share = next(tried, None)
            if share is None:
                break
            error = off(simplify(shape, share))
        if found is not None and found < best * 0.9:
            out.append(found)
            best = found
        if share is None:
            break
    return out


def _faces(shape: Shape, which) -> BVHTree:
    return BVHTree.FromPolygons(shape.v.tolist(), [shape.corners[shape.starts[i]:shape.starts[i] + shape.counts[i]].tolist() for i in which])


def _areas(shape: Shape) -> np.ndarray:
    return np.linalg.norm(shape.face_vectors(), axis=1)


def _pieces(shape: Shape) -> np.ndarray:
    """Which connected piece each face belongs to."""
    face = np.repeat(np.arange(len(shape.counts)), shape.counts)
    point = np.arange(len(shape.v))
    while True:         # every face takes the lowest number among its points, until nothing changes
        lowest = np.full(len(shape.counts), len(shape.v))
        np.minimum.at(lowest, face, point[shape.corners])
        new = point.copy()
        np.minimum.at(new, shape.corners, lowest[face])
        if (new == point).all():
            return np.unique(lowest, return_inverse=True)[1]
        point = new


def _samples(shape: Shape, count=1500) -> tuple[np.ndarray, np.ndarray]:
    """Places strewn evenly over a shape, and what it is made of there."""
    fan = [(shape.corners[a], shape.corners[a + k], shape.corners[a + k + 1], i) for i, (a, n) in enumerate(zip(shape.starts, shape.counts)) for k in range(1, n - 1)]
    fan = np.array(fan)
    a, b, c = (shape.v[fan[:, k]] for k in range(3))
    size = np.linalg.norm(np.cross(b - a, c - a), axis=1)
    rng = chance('samples', len(fan))
    here = rng.choice(len(fan), count, p=size / size.sum())
    u, w = np.sort(rng.random((2, count)), axis=0)
    p = a[here] * u[:, None] + b[here] * (w - u)[:, None] + c[here] * (1 - w)[:, None]
    return p, shape.surface[fan[here, 3]]
