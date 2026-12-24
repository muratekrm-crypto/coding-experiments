"""Coarse copies for the distance in which the light still runs from lamp to lamp.

Blender's own way moves points and blends the normals of a sheet with those of its folded edge, and
then every panel looks dented. Here a copy is a choice of the points that are there, with the normals
and masks they have. In every round the cheapest points slide along an edge into a neighbour. What
that costs is how far the surface moves and how far off the mirror is afterwards, both squared and
times the area; a normal that changes evenly costs nothing. Folds, seams between two materials and
open edges only shrink along themselves. Every old point knows the triangle it lies on now, and
every new triangle is held against the old ones there, so that no copy errs by more than it says.
"""
from dataclasses import replace
from fnmatch import fnmatch

import numpy as np

from lib import Pack
from lib.finish import Baked

MIRROR = 0.020          # metres of error that a normal wrong by one radian is worth
LEAST = 1e-4            # square metres that every triangle counts for at least: small parts must not suffer
# Where a new triangle is held against the old ones.
WITHIN = np.array([[1, 1, 1], [2, 1, 0], [1, 2, 0], [0, 2, 1], [0, 1, 2], [1, 0, 2], [2, 0, 1]]) / 3
FACES = 0.25            # how far a triangle may tip over when a point moves: the cosine


def _planes(n, d, weight) -> np.ndarray:
    """Squared distance from planes n·p + d as ten numbers each: the matrix, the vector, the rest."""
    x, y, z = n.T
    return np.stack([x * x, y * y, z * z, x * y, x * z, y * z, x * d, y * d, z * d, d * d], 1) * weight[:, None]


def _off(q, p) -> np.ndarray:
    x, y, z = p.T
    return (q * np.stack([x * x, y * y, z * z, 2 * x * y, 2 * x * z, 2 * y * z, 2 * x, 2 * y, 2 * z, np.ones(len(p))], 1)).sum(1)


def _add(size: int, at, values) -> np.ndarray:
    out = np.zeros((size, values.shape[1]))
    np.add.at(out, at, values)
    return out


class Mesh:
    """One mesh on its way down. Rows (`t`) are what the card draws: a place with a normal and a material;
    `spot` says which rows share a place."""

    def __init__(self, b: Baked):
        self.p, self.n, self.kind, self.t = b.position, b.normal, b.surface, b.index.copy()
        _, self.spot = np.unique(np.round(b.position, 6), axis=0, return_inverse=True)
        self.spot = self.spot.reshape(-1)
        self.places = self.spot.max() + 1
        self.at = np.zeros((self.places, 3))
        self.at[self.spot] = self.p
        self.refused = np.zeros(0, np.int64)                # edges that would take it too far
        a, u, v = (self.p[self.t[:, k]] for k in range(3))
        cross = np.cross(u - a, v - a)
        area = np.linalg.norm(cross, axis=1) / 2
        good = area > 1e-12
        self.t, a, u, v, cross, area = self.t[good], a[good], u[good], v[good], cross[good], area[good]
        self.home, self.far = np.full(self.places, -1), np.zeros(self.places)
        places = self.spot[self.t].reshape(-1)
        self.home[places] = np.repeat(np.arange(len(self.t)), 3)
        self.old, self.old_at = self.at[self.spot[self.t]], np.argsort(places, kind='stable') // 3
        self.old_from = np.concatenate([[0], np.cumsum(np.bincount(places, minlength=self.places))])
        face = cross / (2 * area[:, None])
        # How far from the old surface: planes of the triangles, and upright ones along open edges and folds.
        self.surface = _add(self.places, self.spot[self.t].reshape(-1), np.repeat(_planes(face, -(face * a).sum(1), area / 3 + LEAST), 3, 0))
        for k in range(3):
            i, j = self.t[:, k], self.t[:, (k + 1) % 3]
            sharp = self._sharp(i, j)
            way = self.p[j] - self.p[i]
            long = np.linalg.norm(way, axis=1)
            wall = np.cross(way, face) / long[:, None]
            q = _planes(wall, -(wall * self.p[i]).sum(1), long * long * 2.0)[sharp]
            self.surface += _add(self.places, np.concatenate([self.spot[i[sharp]], self.spot[j[sharp]]]), np.concatenate([q, q]))
        # How wrong the mirror: each part of the normal as a slope over its triangle, p -> g·p + d.
        base = np.stack([u - a, v - a, face], 1)
        rise = np.stack([self.n[self.t[:, 1]] - self.n[self.t[:, 0]], self.n[self.t[:, 2]] - self.n[self.t[:, 0]], np.zeros_like(a)], 1)
        g = np.linalg.solve(base, rise).transpose(0, 2, 1)                          # triangle, part, axis
        steep = np.linalg.norm(g, axis=2, keepdims=True)
        g = g * np.minimum(1, 40 / np.maximum(steep, 1e-9))                       # slivers know nothing about slopes
        d = self.n[self.t].mean(1) - (g * ((a + u + v) / 3)[:, None]).sum(2)
        w = np.repeat(area / 3, 3)
        rows = self.t.reshape(-1)
        self.mirror = [_add(len(self.p), rows, np.column_stack([_planes(np.repeat(g[:, k], 3, 0), np.repeat(d[:, k], 3), w),
                                                                np.repeat(g[:, k], 3, 0) * w[:, None], np.repeat(d[:, k], 3) * w, w])) for k in range(3)]

    def _sharp(self, i, j) -> np.ndarray:
        """Which directed edges between rows are open, a fold, or lie between two materials."""
        size = len(self.p)
        there = {}
        for a, b in zip(self.t.reshape(-1).tolist(), np.roll(self.t, -1, 1).reshape(-1).tolist()):
            there.setdefault((self.spot[a], self.spot[b]), []).append((a, b))
        out = np.ones(len(i), bool)
        for k, (a, b) in enumerate(zip(i.tolist(), j.tolist())):
            for c, d in there.get((self.spot[b], self.spot[a]), ()):        # the same edge from the other side
                if self.kind[c] == self.kind[b] and self.n[c] @ self.n[b] > 0.97 and self.n[d] @ self.n[a] > 0.97:
                    out[k] = False
        return out

    def _wrong(self, rows, others) -> np.ndarray:
        """How wrong the mirror gets where `rows` give way to `others`."""
        p, out = self.p[others], 0
        for k in range(3):
            q, s = self.mirror[k][rows], self.n[others, k]
            out = out + _off(q[:, :10], p) - 2 * s * ((q[:, 10:13] * p).sum(1) + q[:, 13]) + s * s * q[:, 14]
        return np.maximum(out, 0)

    def shed(self, limit: float) -> None:
        """What stands on something bigger of the same stuff and no higher than `limit`, like the blocks of
        a tyre, goes altogether."""
        s, piece = self.spot[self.t], np.arange(self.places)
        while True:
            low = piece[s].min(1)
            before = piece.copy()
            np.minimum.at(piece, s.reshape(-1), np.repeat(low, 3))
            if (piece == before).all():
                break
        piece = piece[s[:, 0]]
        names, many = np.unique(piece, return_counts=True)
        way = np.cross(self.at[s[:, 1]] - self.at[s[:, 0]], self.at[s[:, 2]] - self.at[s[:, 0]])
        size, keep = dict(zip(names.tolist(), many.tolist())), np.ones(len(s), bool)
        bigger = np.array([size[k] for k in piece.tolist()])
        for name in names[(many < 60) & (many < many.max())].tolist():
            own = np.flatnonzero(piece == name)
            kinds = self.kind[self.t[:, 0]]
            under = np.flatnonzero((bigger > max(60, size[name])) & (kinds == kinds[own[0]]))
            points = np.flatnonzero(np.isin(self.home, own))
            if not len(under) or (kinds[own] != kinds[own[0]]).any():
                continue
            far = _far(self.at[points], self.at[s[under]])
            nearest = far.argmin(1)
            far = far[np.arange(len(points)), nearest]
            if far.max() < limit and (way[own].sum(0) * way[under[nearest]].sum(0)).sum() > 0:
                keep[own], self.home[points], self.far[points] = False, under[nearest], far
        self._only(keep)

    def _strays(self, new, points, limit: float) -> bool:
        """Do these triangles lead away from the old surface round `points`, say across a window?"""
        old = np.unique(np.concatenate([self.old_at[self.old_from[k]:self.old_from[k + 1]] for k in points]))
        return bool(_far((WITHIN @ new).reshape(-1, 3), self.old[old]).min(1).max() > limit)

    def _only(self, keep) -> None:
        self.t, self.home = self.t[keep], np.where(self.home < 0, -1, (np.cumsum(keep) - 1)[self.home])

    def round(self, goal: int, limit: float) -> bool:
        """Lets points go, each far from the next, at most as many as it takes and none that would take the
        surface further than `limit` from where it was. False if there is nothing left to do."""
        t, spot = self.t, self.spot
        s = spot[t]
        # Every edge in both directions, with the row at its start and the one at its end.
        k, m = np.array([0, 1, 2, 1, 2, 0]), np.array([1, 2, 0, 0, 1, 2])
        a, b = t[:, k].reshape(-1), t[:, m].reshape(-1)
        key = spot[a].astype(np.int64) * self.places + spot[b]
        edges, where = np.unique(key, return_inverse=True)
        where = where.reshape(-1)
        start, end = edges // self.places, edges % self.places
        # Open places may only move along open edges.
        both = np.zeros(len(edges), int)
        np.add.at(both, where, 1)
        open_edge = both == 1
        open_place = np.zeros(self.places, bool)
        open_place[start[open_edge]] = open_place[end[open_edge]] = True
        fine = ~open_place[start] | open_edge
        # The rows at a place, and which row at the other end each turns into.
        rows = np.unique(t)
        rows = rows[np.argsort(spot[rows], kind='stable')]
        first, count = np.zeros(self.places, int), np.bincount(spot[rows], minlength=self.places)
        first[1:] = np.cumsum(count)[:-1]
        e, row = _each(first, count, start, rows)
        e2, other = _each(first, count, end[e], rows)
        mine = row[e2]
        level = 2 - (self.n[mine] * self.n[other]).sum(1)
        direct = np.isin(mine.astype(np.int64) * len(self.p) + other, np.unique(a.astype(np.int64) * len(self.p) + b))
        level = np.where(self.kind[mine] != self.kind[other], np.inf, np.where(direct, level - 4, level))
        order = np.lexsort((level, e2))
        best = order[np.unique(e2[order], return_index=True)[1]]
        into, lost = other[best], ~np.isfinite(level[best])
        fine &= np.bincount(e, lost, len(edges)) == 0
        cost = np.maximum(_off(self.surface[start], self.at[end]), 0) + MIRROR ** 2 * np.bincount(e, self._wrong(row, into), len(edges))
        cost += 1e-13 * ((self.at[start] - self.at[end]) ** 2).sum(1)
        # Nothing may turn over.
        corner = np.argsort(s.reshape(-1), kind='stable')
        many = np.bincount(s.reshape(-1), minlength=self.places)
        begin = np.zeros(self.places, int)
        begin[1:] = np.cumsum(many)[:-1]
        f, c = _each(begin, many, start, corner)
        tri, seat = c // 3, c % 3
        p1, p2 = self.at[s[tri, (seat + 1) % 3]], self.at[s[tri, (seat + 2) % 3]]
        stays = (s[tri] != end[f][:, None]).all(1)
        old, new = np.cross(p1 - self.at[start[f]], p2 - self.at[start[f]]), np.cross(p1 - self.at[end[f]], p2 - self.at[end[f]])
        long = np.linalg.norm(old, axis=1) * np.linalg.norm(new, axis=1)
        fine &= np.bincount(f, stays, len(edges)) > 0       # and nothing may go altogether
        fine &= np.bincount(f, stays & ((old * new).sum(1) < FACES * long + 1e-16), len(edges)) == 0
        fine &= ~np.isin(edges, self.refused)
        pick = np.flatnonzero(fine)
        if not len(pick):
            return False
        # The cheapest that don't touch each other.
        pick = pick[np.argsort(cost[pick], kind='stable')]
        wanted = max(1, (len(t) - goal + 1) // 2)
        dear = cost[pick[min(len(pick) - 1, wanted)]] * 1.5 + 1e-15
        lies = np.argsort(self.home, kind='stable')
        lie = np.searchsorted(self.home[lies], np.arange(len(t) + 1))
        busy, moves, refused = np.zeros(self.places, bool), [], []
        for i in pick.tolist():
            if cost[i] > dear or len(moves) >= wanted:
                break
            x, y = start[i], end[i]
            star = corner[begin[x]:begin[x] + many[x]] // 3
            around = s[star].reshape(-1)
            if busy[around].any():
                continue
            points = np.concatenate([lies[lie[k]:lie[k + 1]] for k in star])
            star = star[(s[star] != y).all(1)]
            fan = s[star]
            new = self.at[np.where(fan == x, y, fan)]
            far = _far(self.at[points], new)
            nearest = far.argmin(1)
            far = far[np.arange(len(points)), nearest]
            if far.max(initial=0) > limit or self._strays(new, points, limit):
                refused.append(edges[i])
                continue
            self.home[points], self.far[points] = star[nearest], far
            busy[around] = True
            moves.append(i)
        # What was refused may be asked again as soon as something next to it has changed.
        old = self.refused[~(busy[self.refused // self.places] | busy[self.refused % self.places])]
        self.refused = np.concatenate([old, np.array(refused, np.int64)])
        if moves:
            self._move(np.array(moves), start, end, e, row, into)
        return True

    def _move(self, moves, start, end, e, row, into) -> None:
        self.surface[end[moves]] += self.surface[start[moves]]
        turn = np.arange(len(self.p))
        chosen = np.isin(e, moves)
        turn[row[chosen]] = into[chosen]
        for q in self.mirror:
            np.add.at(q, into[chosen], q[row[chosen]])
        self.t = turn[self.t]
        s = self.spot[self.t]
        self._only((s[:, 0] != s[:, 1]) & (s[:, 1] != s[:, 2]) & (s[:, 2] != s[:, 0]))


def _each(first, count, places, items) -> tuple[np.ndarray, np.ndarray]:
    """All items of each of `places` in one row: which of `places`, and the item."""
    many = count[places]
    owner = np.repeat(np.arange(len(places)), many)
    step = np.arange(len(owner)) - np.repeat(np.cumsum(many) - many, many)
    return owner, items[first[places][owner] + step]


def _far(p, t) -> np.ndarray:
    """How far each point is from each triangle: points × triangles."""
    a, u, v = t[:, 0], t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]
    d = p[:, None] - a
    uu, uv, vv = (u * u).sum(1), (u * v).sum(1), (v * v).sum(1)
    du, dv, det = (d * u).sum(2), (d * v).sum(2), np.maximum(uu * vv - uv * uv, 1e-30)
    k, m = (vv * du - uv * dv) / det, (uu * dv - uv * du) / det
    inside = (k >= 0) & (m >= 0) & (k + m <= 1)
    out = np.where(inside, np.linalg.norm(d - k[..., None] * u - m[..., None] * v, axis=2), np.inf)
    for i in range(3):
        way = t[:, (i + 1) % 3] - t[:, i]
        d = p[:, None] - t[:, i]
        share = np.clip((d * way).sum(2) / np.maximum((way * way).sum(1), 1e-30), 0, 1)
        out = np.minimum(out, np.linalg.norm(d - share[..., None] * way, axis=2))
    return out


def use(pack: Pack, plan: dict) -> None:
    """Gives parts their copies in this way. `plan` says for which names which copies, the last line that
    fits counts: (share of the triangles, metres it may be off) for each. The metres go first."""
    for node in pack.meshes:
        fits = [wanted for names, wanted in plan.items() if fnmatch(node.name, names)]
        node.shares = fits[-1] if fits else ()
    pack._simplified = lambda node: copies(node.baked, node.shares)


def copies(b: Baked, wanted) -> list[tuple[Baked, float]]:
    """One mesh with fewer triangles for each (share, limit), the largest first, and how far it is off."""
    mesh, out, whole = Mesh(b), [], len(b.index)
    for share, limit in wanted:
        goal, mesh.refused = max(4, int(whole * share)), mesh.refused[:0]
        if np.isfinite(limit):
            mesh.shed(limit)
        while len(mesh.t) > goal and mesh.round(goal, limit):
            pass
        used, index = np.unique(mesh.t.reshape(-1), return_index=True)
        used = used[np.argsort(index)]
        number = np.zeros(len(b.position), int)
        number[used] = np.arange(len(used))
        some = {k: None if getattr(b, k) is None else getattr(b, k)[used] for k in ('position', 'normal', 'uv', 'surface', 'point', 'uv1', 'weights', 'mask')}
        out.append((replace(b, index=number[mesh.t], **some), float(mesh.far.max())))
    return out
