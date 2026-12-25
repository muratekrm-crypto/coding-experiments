"""Fewer triangles where nobody will ever miss them.

The shop has two hundred things in it, and most are looked at from three steps away. Each gives up
the corners that move its surface by less than `off` metres; what a hand can take is held to less.

Half of them have something written on them, and a word lies less than a millimetre above its label:
a simplified label can swallow it without having moved anywhere to speak of. So both this and the
first of the coarser copies are asked whether every colour can still be seen.
"""
import numpy as np

from lib import Pack, Shape
from lib.chance import chance
from lib.ops import simplify, tree
from shop import building_copies as copies

SMALL = 250         # triangles that aren't worth the trouble
LOOKS = 50          # at each colour of a thing
LOST = 0.2          # of a colour, and it counts as gone
FAR = 0.01          # metres the second copy may be off
NEARLY = 0.008      # and from here on it is only drawn where nobody can read
FAR_SHARES = (0.5, 0.35, 0.25, 0.18, 0.13, 0.09, 0.06, 0.04)
KEPT = 0.93         # of the surface has to be like that
ROUND = ('right_wall-drum', 'right_wall-belt', 'take:headlamp', 'take:tea_glass')     # against the light everybody sees the corners of these


def spare(pack: Pack, off: float) -> None:
    for node in pack.meshes:
        if node.shape.tris >= SMALL and not node.name.startswith(ROUND):
            for share in copies._shares(node.shape, (off,)):
                node.shape.simplify(_readable(node.shape, share))


def coarser(pack: Pack) -> None:
    """The copies of the building, with their first one readable and a second one for the other end of the shop."""
    copies.coarser(pack)
    for node in pack.meshes:
        if node.shape.tris < copies.PLAIN:
            continue
        first = _readable(node.shape, node.shares[0]) if node.shares else 1.0
        far = _far(node.shape)
        node.shares = tuple(s for s, before in ((first, 1.0), (far, first)) if s < before * 0.9)


def _far(shape: Shape) -> float:
    """What is left of a thing on the other side of the room. The rule of the building, that nothing may
    be lost, is too strict here: a cord, a handle or a small word may go, as long as nearly all of the
    surface is still within `FAR`, and each colour that close to where it was. But the game chooses a copy by how far
    its corners have moved, so one that is near enough to be drawn close by has to be readable too."""
    places, colours = copies._samples(shape, 700)
    whole, best, look = tree(shape), 1.0, _looks(shape)
    near = {c: copies._faces(shape, np.flatnonzero(shape.surface == c)) for c in np.unique(shape.surface)}
    for share in FAR_SHARES:
        copy = simplify(shape, share)
        if copy.tris < 4:
            break
        there = tree(copy)
        found = [there.find_nearest(p) for p in places.tolist()]
        off = np.array([f[3] for f in found])
        ran = [c != mine and near[c].find_nearest(p)[3] > FAR
               for p, mine, c in zip(places.tolist(), colours, copy.surface[[f[2] for f in found]])]
        back = np.array([whole.find_nearest(p)[3] for p in copies._samples(copy, 400)[0].tolist()])
        if np.quantile(off, KEPT) > FAR or np.quantile(back, KEPT) > FAR or np.mean(ran) > 1 - KEPT:
            break
        moved = max(there.find_nearest(p)[3] for p in shape.v.tolist())
        if moved > NEARLY or not _swallows(copy, *look):
            best = share
    return best


def _readable(shape: Shape, share: float) -> float:
    """The share itself, or the next larger one that swallows no colour."""
    if len(np.unique(shape.surface)) == 1:
        return share
    look = _looks(shape)
    for larger in sorted(s for s in {*copies.SHARES, 0.9, share} if s >= share):
        if not _swallows(simplify(shape, larger), *look):
            return larger
    return 1.0


def _looks(shape: Shape) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Places where a colour can be seen: from where, which way, and which colour it is."""
    rng = chance('looks', shape.tris)
    size, middle = copies._areas(shape), shape.face_centres()
    way = shape.face_normals()
    whole = tree(shape)
    start, down, colour = [], [], []
    for c in np.unique(shape.surface):
        mine = np.flatnonzero((shape.surface == c) & (size > 0))
        if not len(mine):
            continue
        for i in rng.choice(mine, LOOKS, p=size[mine] / size[mine].sum()):
            p = middle[i] + way[i] * 0.01
            hit = whole.ray_cast(p.tolist(), (-way[i]).tolist(), 0.02)[2]
            if hit is not None and shape.surface[hit] == c:
                start.append(p)
                down.append(-way[i])
                colour.append(c)
    return np.array(start), np.array(down), np.array(colour)


def _swallows(copy: Shape, start, down, colour) -> bool:
    there = tree(copy)
    seen = []
    for p, way, c in zip(start.tolist(), down.tolist(), colour):
        hit = there.ray_cast(p, way, 0.03)[2]
        seen.append(hit is not None and copy.surface[hit] == c)
    seen = np.array(seen)
    return any((~seen[colour == c]).mean() > LOST and (colour == c).sum() >= 8 for c in np.unique(colour))
