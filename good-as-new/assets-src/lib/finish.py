"""From a Shape to the points the graphics card gets: normals, corners in shade, rubbed edges, dirt.

A `Baked` mesh has one row per drawn point: points of a Shape are split where the shading, the
material or the detail coordinates jump.
"""
from dataclasses import dataclass, field

import numpy as np
from mathutils.bvhtree import BVHTree

from .chance import noise
from .ops import triangles
from .shape import Shape, unit
from .style import soaked


def _spans(starts: np.ndarray, lengths: np.ndarray) -> np.ndarray:
    """start, start+1 … for every span, one after the other."""
    total = np.concatenate([[0], np.cumsum(lengths)])
    return np.arange(total[-1]) - np.repeat(total[:-1], lengths) + np.repeat(starts, lengths)


def corner_normals(shape: Shape) -> np.ndarray:
    """Each corner averages the faces round its point that differ by less than the crease angle.
    Big faces count more, so flat sides stay flat right up to their rounded edges."""
    face, vectors = shape.face_of_corner, shape.face_vectors()
    normals = unit(vectors)
    p = shape.v[shape.corners]
    following = shape._next_corner()
    previous = np.empty_like(following)
    previous[following] = np.arange(len(following))
    a, b = unit(p[following] - p), unit(p[previous] - p)
    weight = np.arccos(np.clip((a * b).sum(1), -1, 1)) * np.linalg.norm(vectors[face], axis=1)

    order = np.argsort(shape.corners, kind='stable')
    count = np.bincount(shape.corners, minlength=len(shape.v))
    first = np.concatenate([[0], np.cumsum(count)[:-1]])
    mine = np.repeat(np.arange(len(face)), count[shape.corners])
    theirs = order[_spans(first[shape.corners], count[shape.corners])]
    limit = np.cos(np.radians(np.minimum(shape.crease[face], 179.9)))[mine]
    near = (normals[face[mine]] * normals[face[theirs]]).sum(1) >= limit - 1e-6
    pull = normals[face[theirs]] * (weight[theirs] * near)[:, None]
    total = np.stack([np.bincount(mine, pull[:, i], len(face)) for i in range(3)], 1)
    result = np.where(np.linalg.norm(total, axis=1, keepdims=True) > 1e-14, unit(total), normals[face])

    hint = shape.hint[shape.corners]
    known = (hint * hint).sum(1) > 0.5
    use = known & ((hint * normals[face]).sum(1) > np.cos(np.radians(60)))
    return np.where(use[:, None], hint, result)


def roundness(shape: Shape) -> np.ndarray:
    """How much sharper than its surroundings the surface turns outwards at each point: about 1 over
    the radius of an edge, nothing on flat faces and on evenly round things such as wires, negative
    in hollows."""
    n = shape.point_normals()
    following = shape._next_corner()
    a, b = shape.corners, shape.corners[following]
    d = shape.v[b] - shape.v[a]
    length2 = np.maximum((d * d).sum(1), 1e-14)
    # An edge is walked once from each side, so taking both ends counts every edge twice at both.
    bend_a = -2 * (n[a] * d).sum(1) / length2
    bend_b = 2 * (n[b] * d).sum(1) / length2
    ends = np.concatenate([a, b])
    bends = np.concatenate([bend_a, bend_b])
    high, low = np.zeros(len(n)), np.zeros(len(n))
    np.maximum.at(high, ends, bends)
    np.minimum.at(low, ends, bends)
    # A point that also belongs to a big flat face must stay plain, or the whole face would go bare.
    vectors = shape.face_vectors()
    normals, areas = unit(vectors), np.linalg.norm(vectors, axis=1)
    face = shape.face_of_corner
    flat = np.clip(((normals[face] * n[shape.corners]).sum(1) - 0.965) / 0.02, 0, 1)
    lies = np.bincount(shape.corners, areas[face] * flat, len(n)) / np.maximum(
        np.bincount(shape.corners, areas[face], len(n)), 1e-18)
    calm = np.clip((lies - 0.5) / 0.4, 0, 1)
    turn = np.where(high > -low, high, low) * (1 - calm)
    around = turn.copy()
    for _ in range(2):
        least = around.copy()
        np.minimum.at(least, a, around[b])
        np.minimum.at(least, b, around[a])
        around = least
    return np.where(turn > 0, turn - np.maximum(around, 0), turn)


@dataclass
class Baked:
    position: np.ndarray
    normal: np.ndarray
    uv: np.ndarray
    surface: np.ndarray                 # index into style.surfaces
    index: np.ndarray                   # triangles × 3
    point: np.ndarray                   # which point of the Shape each row came from
    uv1: np.ndarray | None = None
    weights: np.ndarray | None = None
    mask: np.ndarray | None = field(default=None)  # open, bare, dirt, wet; 0..1


def bake_points(shape: Shape) -> Baked:
    normal = corner_normals(shape)
    corners, faces = triangles(shape)
    # One squeezed to a line looks nowhere, and the card would draw it as a black speck.
    looks = (np.linalg.norm(normal[corners], axis=2) > 0.5).all(1)
    corners, faces = corners[looks], faces[looks]
    used = corners.reshape(-1)
    surface = shape.surface[np.repeat(faces, 3)]
    for number_, steps in soaked.items():
        mine = surface == number_
        if mine.any():
            far = (shape.point['hue'][shape.corners[used]] * len(steps)).astype(int).clip(0, len(steps) - 1)
            surface = np.where(mine, np.array(steps)[far], surface)
    rows = [shape.corners[used], surface, *np.round(normal[used] * 500).astype(int).T,
            *np.round(shape.uv[used] * 1e5).astype(np.int64).T]
    if shape.uv1 is not None:
        rows += list(np.round(shape.uv1[used] * 1e5).astype(np.int64).T)
    key = np.stack(rows, 1).astype(np.int64)
    _, first, same = np.unique(key, axis=0, return_index=True, return_inverse=True)
    # Numbered in the order the triangles need them, which is kind to the card and to gzip.
    order = np.argsort(first)
    number = np.empty_like(order)
    number[order] = np.arange(len(order))
    pick = used[first[order]]
    points = shape.corners[pick]
    return Baked(shape.v[points], normal[pick], shape.uv[pick], surface[first[order]],
                 number[same.reshape(-1)].reshape(-1, 3), points,
                 None if shape.uv1 is None else shape.uv1[pick],
                 None if shape.weights is None else shape.weights[points])


# --- corners in shade -------------------------------------------------------------------------------

def _rays(count: int) -> np.ndarray:
    """Evenly spread directions over a half sphere, more of them near the pole."""
    i = np.arange(count) + 0.5
    r, a = np.sqrt(i / count), np.pi * (1 + 5 ** 0.5) * i
    return np.stack([r * np.cos(a), r * np.sin(a), np.sqrt(1 - i / count)], 1)


def openness(position, normal, blockers: BVHTree, reach: float, rays: int) -> np.ndarray:
    """1 where a point sees the open, 0 where it's shut in. Things further than `reach` don't count."""
    d = _rays(rays)
    n = unit(normal)
    side = unit(np.cross(n, np.where(np.abs(n[:, :1]) < 0.9, [[1.0, 0, 0]], [[0, 1.0, 0]])))
    over = np.cross(n, side)
    # Each point turns the pattern by its own angle, from its place, so rebuilding gives the same.
    spin = noise(position * 977.0, 1.0, 5) * np.pi * 3
    c, s = np.cos(spin)[:, None], np.sin(spin)[:, None]
    a, b = side * c + over * s, over * c - side * s
    ways = (a[:, None] * d[None, :, :1] + b[:, None] * d[None, :, 1:2] + n[:, None] * d[None, :, 2:])
    starts = position + n * (reach * 2e-3)
    cast = blockers.ray_cast
    out = np.empty(len(n))
    for i, (start, fan) in enumerate(zip(starts.tolist(), ways.tolist())):
        shut = 0.0
        for way in fan:
            hit, _, _, distance = cast(start, way, reach)
            if hit is not None:
                shut += 1 - (distance / reach) ** 2
        out[i] = 1 - shut / rays
    return out


def _in_triangles(corners: np.ndarray, step: float, hidden: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Which triangle and where in it (three shares) to look from, so that nothing wider than about
    `step` stays unlooked at. Triangles smaller than that get none, their points will do, unless one
    of those is `hidden`."""
    long = np.sqrt(np.stack([((corners[:, i] - corners[:, i - 1]) ** 2).sum(1) for i in range(3)]).max(0))
    levels = np.clip(np.ceil(long / step), 1, 5).astype(int)
    levels[hidden.any(1) & ~hidden.all(1)] = np.maximum(levels, 3)[hidden.any(1) & ~hidden.all(1)]
    which, where = [np.zeros(0, int)], [np.zeros((0, 3))]
    for level in range(2, levels.max(initial=1) + 1):
        mine = np.flatnonzero(levels == level)
        spots = []
        for i in range(level):
            for j in range(level - i):
                spots.append((i + 1 / 3, j + 1 / 3))
                if i + j < level - 1:
                    spots.append((i + 2 / 3, j + 2 / 3))
        spots = np.array(spots) / level
        spots = np.column_stack([spots, 1 - spots.sum(1)])
        which.append(np.repeat(mine, len(spots)))
        where.append(np.tile(spots, (len(mine), 1)))
    return np.concatenate(which), np.concatenate(where)


BURIED = 0.07  # a spot that sees less than this lies inside or behind another part


def shade(baked: 'Baked', position, normal, look, step: float) -> np.ndarray:
    """How open every row is, so that the whole surface between them looks right.

    `look(positions, normals)` tells it for any spots, and how open they are with everything still in
    its place. Asking only at the points isn't enough: a point behind a lamp is in the dark, and all
    of the big panel round the lamp would fade towards it. So triangles are looked at inside as well,
    spots nobody can see hardly count, and the rows get the values that come nearest to all that was
    seen."""
    # Rows that differ only in their detail coordinates must agree, or a seam would show.
    key = np.column_stack([baked.point, np.round(normal * 200)]).astype(np.int64)
    _, first, group = np.unique(key, axis=0, return_index=True, return_inverse=True)
    group = group.reshape(-1)
    own, own_free = look(position[first], normal[first])
    count = len(first)
    index = group[baked.index]
    corners = position[baked.index]
    area = np.linalg.norm(np.cross(corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0]), axis=1) / 2 + 1e-12

    which, where = _in_triangles(corners, step, own_free[index] < BURIED)
    if len(which) == 0:
        return own[group]
    p = (corners[which] * where[:, :, None]).sum(1)
    n = unit((normal[baked.index[which]] * where[:, :, None]).sum(1))
    seen, seen_free = look(p, n)
    inside = np.bincount(which, minlength=len(area))

    # Everything looked at: three rows, their shares, what was seen, how much it counts.
    small = np.flatnonzero(inside == 0)
    rows = np.concatenate([np.repeat(index[small].reshape(-1), 3).reshape(-1, 3), index[which]])
    shares = np.concatenate([np.tile([[1.0, 0, 0]], (len(small) * 3, 1)), where])
    value = np.concatenate([own[index[small].reshape(-1)], seen])
    free = np.concatenate([own_free[index[small].reshape(-1)], seen_free])
    weight = np.concatenate([np.repeat(area[small] / 3, 3), (area / np.maximum(inside, 1))[which]])
    weight *= np.where(free < BURIED, 0.02, 1.0)
    every = (rows.reshape(-1), count)

    def gather(amount):  # from spots to rows
        return np.bincount(every[0], (shares * amount[:, None]).reshape(-1), every[1])

    # What each row sees around itself, and from there towards what fits best everywhere.
    mass = gather(weight)
    lone = mass <= 1e-15
    near = np.where(lone, own, gather(weight * value) / np.maximum(mass, 1e-15))
    hold = 0.25 * mass + 1e-15
    x = near.copy()
    rest = gather(weight * (value - (x[rows] * shares).sum(1))) + hold * (near - x)
    way, power = rest.copy(), (rest * rest).sum()
    for _ in range(60):
        if power < 1e-18 * count:
            break
        pull = gather(weight * (way[rows] * shares).sum(1)) + hold * way
        far = power / max((way * pull).sum(), 1e-30)
        x += far * way
        rest -= far * pull
        before, power = power, (rest * rest).sum()
        way = rest + way * (power / before)
    return np.clip(x, 0, 1)[group]


def blockers(parts, ground=None) -> BVHTree | None:
    """A search tree over baked meshes in pack coordinates, with a floor if there is one."""
    points, faces, at = [], [], 0
    for position, index in parts:
        points.append(position)
        faces.append(index + at)
        at += len(position)
    if ground is not None and points:
        everything = np.concatenate(points)
        low, high = everything.min(0), everything.max(0)
        far = np.ptp(everything, 0).max() * 3 + 1
        points.append(np.array([[low[0] - far, ground, low[2] - far], [low[0] - far, ground, high[2] + far],
                                [high[0] + far, ground, high[2] + far], [high[0] + far, ground, low[2] - far]]))
        faces.append(np.array([[0, 1, 2], [0, 2, 3]]) + at)
    if not points:
        return None
    return BVHTree.FromPolygons(np.concatenate(points).tolist(), np.concatenate(faces).tolist(), all_triangles=True)


# --- wear --------------------------------------------------------------------------------------------

def wear(shape: Shape, baked: Baked, position, normal, open_: np.ndarray, *, edge: float, wear: float,
         dust: float, grime: float, seed: int) -> np.ndarray:
    """The four masks of every row. `position` and `normal` are in pack coordinates."""
    p = baked.point
    turn = roundness(shape)[p]
    size = float(np.linalg.norm(np.ptp(position, 0)))
    big, small = noise(position, max(size * 0.3, 0.01), seed, 2), noise(position, max(size * 0.05, 0.003), seed + 7)

    # Edges rounder than `edge` are never rubbed through; patches come and go along the sharp ones.
    sharp = np.clip(turn * edge - 0.55, 0, 1.6)
    bare = np.clip(sharp * (0.55 + 0.55 * big + 0.35 * small) * wear, 0, 1) * shape.point['auto_bare'][p]

    hollow = np.clip((0.72 - open_) / 0.55, 0, 1) + 0.35 * np.clip(-turn * edge * 0.6, 0, 1)
    lying = np.clip((normal[:, 1] - 0.55) / 0.45, 0, 1)
    dirt = hollow * (0.6 + 0.3 * big) * grime + lying * (0.55 + 0.45 * big) * 0.22 * dust
    dirt = np.clip(dirt, 0, 1) * shape.point['auto_dirt'][p] * (1 - bare * 0.7)

    return np.stack([np.clip(open_ * shape.point['open'][p], 0, 1),
                     np.clip(np.maximum(bare, shape.point['bare'][p]), 0, 1),
                     np.clip(np.maximum(dirt, shape.point['dirt'][p]), 0, 1),
                     np.clip(shape.point['wet'][p], 0, 1)], 1)


def stained(node, position, normal) -> np.ndarray:
    """The masks of a skin that lies on another node: what that one has under each row, and on top of
    it whatever has soaked in here. So it can't be told apart from its surroundings where it ends."""
    below, shape = node.over.baked, node.shape
    corners = node.over.place(below.position)[below.index]
    tree = BVHTree.FromPolygons(corners.reshape(-1, 3).tolist(), np.arange(len(corners) * 3).reshape(-1, 3).tolist(), all_triangles=True)
    masks = below.mask[below.index]
    out = np.empty((len(position), 4))
    for i, (p, n) in enumerate(zip(position, normal)):
        hit, _, face, _ = tree.ray_cast((p + n * 4e-4).tolist(), (-n).tolist(), 3e-3)
        if hit is None:
            hit, _, face, _ = tree.find_nearest(p.tolist())
        hit, (a, b, c) = np.array(hit), corners[face]
        whole = np.cross(b - a, c - a)
        size = max(whole @ whole, 1e-24)
        w = np.array([np.cross(c - b, hit - b) @ whole, np.cross(a - c, hit - c) @ whole, 0.0]) / size
        w[2] = 1 - w[0] - w[1]
        out[i] = np.clip(w, 0, 1) @ masks[face]
    own = {k: shape.point[k][node.baked.point] for k in ('open', 'bare', 'dirt', 'wet')}
    return np.clip(np.stack([out[:, 0] * own['open'], np.maximum(out[:, 1], own['bare']), np.maximum(out[:, 2], own['dirt']), np.maximum(out[:, 3], own['wet'])], 1), 0, 1)
