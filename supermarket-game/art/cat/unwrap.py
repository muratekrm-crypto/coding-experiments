"""Lays the skin of the cat flat, for the picture that is painted on it: a few large pieces like those of a pattern for a
coat. Where they are cut does not matter to the eye, because the fur is painted in space and not on the sheet."""
import numpy as np
from scipy.sparse import coo_matrix, csr_matrix
from scipy.sparse.csgraph import connected_components
from scipy.sparse.linalg import spsolve
from scipy.ndimage import binary_dilation
from scipy.signal import fftconvolve


def neighbours(t):
    """Pairs of triangles that share an edge."""
    e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1)
    of = np.tile(np.arange(len(t)), 3)
    order = np.lexsort((e[:, 1], e[:, 0]))
    e, of = e[order], of[order]
    same = np.flatnonzero((e[1:] == e[:-1]).all(1))
    return np.stack([of[same], of[same + 1]], 1)


def tidy(label, t, rounds=6):
    """Every piece is one piece, with calm borders."""
    pairs = neighbours(t)
    label = label.copy()
    n, kinds = len(t), label.max() + 1
    both = np.concatenate([pairs, pairs[:, ::-1]])
    for _ in range(rounds):
        votes = np.zeros((n, kinds))
        np.add.at(votes, (both[:, 0], label[both[:, 1]]), 1)
        votes[np.arange(n), label] += 0.5
        best = votes.argmax(1)
        move = votes[np.arange(n), best] >= 2
        if not (move & (best != label)).any():
            break
        label[move] = best[move]
    for _ in range(20):
        same = label[pairs[:, 0]] == label[pairs[:, 1]]
        a, b = pairs[same].T
        _, part = connected_components(coo_matrix((np.ones(len(a)), (a, b)), (n, n)), False)
        size = np.bincount(part)
        biggest = {}
        for k in range(kinds):
            own = np.unique(part[label == k])
            if len(own):
                biggest[k] = own[np.argmax(size[own])]
        stray = np.array([part[i] != biggest[label[i]] for i in range(n)])
        if not stray.any():
            break
        votes = np.zeros((n, kinds))
        ok = ~stray[both[:, 1]]
        np.add.at(votes, (both[ok, 0], label[both[ok, 1]]), 1)
        go = stray & (votes.sum(1) > 0)
        label[go] = votes[go].argmax(1)
    return label


def flatten(v, t):
    """A flat sheet with the angles of the triangles kept as well as they can be, in metres."""
    x1 = np.linalg.norm(v[t[:, 1]] - v[t[:, 0]], axis=1)
    e = (v[t[:, 1]] - v[t[:, 0]]) / np.maximum(x1, 1e-9)[:, None]
    d = v[t[:, 2]] - v[t[:, 0]]
    x2 = np.sum(d * e, 1)
    y2 = np.linalg.norm(d - x2[:, None] * e, axis=1)
    twice = np.maximum(x1 * y2, 1e-12)
    # one complex equation for each triangle
    w = [((x2 - x1) + 1j * y2), (-x2 - 1j * y2), x1 + 0j]
    w = [a / np.sqrt(twice) for a in w]
    m, n = len(t), len(v)
    row = np.tile(np.arange(m), 3)
    a = csr_matrix((np.concatenate(w), (row, t.T.ravel())), (m, n))
    far = np.linalg.norm(v - v.mean(0), axis=1).argmax()
    other = np.linalg.norm(v - v[far], axis=1).argmax()
    pin = np.array([far, other])
    free = np.setdiff1d(np.arange(n), pin)
    fixed = np.array([0, np.linalg.norm(v[other] - v[far]) + 0j])
    af, ap = a[:, free], a[:, pin]
    left = (af.conj().T @ af).tocsc()
    right = -(af.conj().T @ (ap @ fixed))
    z = np.zeros(n, complex)
    z[pin] = fixed
    z[free] = spsolve(left, right)
    uv = np.stack([z.real, z.imag], 1)
    a, b = uv[t[:, 1]] - uv[t[:, 0]], uv[t[:, 2]] - uv[t[:, 0]]
    area = (a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]) / 2
    if area.sum() < 0:
        uv[:, 1] *= -1
        area = -area
    uv *= np.sqrt(twice.sum() / 2 / np.abs(area).sum())
    return uv, float((area <= 0).mean())


def upright(uv):
    """Turned so that its box is small and lies on its long side."""
    best = None
    for a in np.radians(np.arange(0, 90, 2.0)):
        r = np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]])
        q = uv @ r
        size = np.ptp(q, 0)
        if best is None or size.prod() < best[0]:
            best = (size.prod(), q)
    q = best[1]
    if np.ptp(q, 0)[0] < np.ptp(q, 0)[1]:
        q = np.stack([-q[:, 1], q[:, 0]], 1)
    return q - q.min(0)


CELL = 4                        # texels: charts are packed on a grid this coarse


def stamp(uv, t, scale):
    """The cells a chart covers, one more around it. First axis v."""
    q = uv * scale / CELL + 1.5
    high = np.ceil(q.max(0)).astype(int) + 2
    grid = np.zeros((high[1], high[0]), bool)
    for tri in q[t]:
        lo, hi = np.floor(tri.min(0)).astype(int), np.ceil(tri.max(0)).astype(int)
        x, y = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1))
        a, b, c = tri
        d = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if abs(d) < 1e-9:
            continue
        u = ((x + 0.5 - a[0]) * (c[1] - a[1]) - (y + 0.5 - a[1]) * (c[0] - a[0])) / d
        w = ((b[0] - a[0]) * (y + 0.5 - a[1]) - (b[1] - a[1]) * (x + 0.5 - a[0])) / d
        near = 0.9 / np.sqrt(abs(d))
        grid[y, x] |= (u > -near) & (w > -near) & (u + w < 1 + near)
    return binary_dilation(grid, iterations=1)


def pack(charts, tris, n):
    """Places of all charts in a square of n texels, as large as they fit: big ones first, each as low as it goes."""
    turns = [lambda q: q, lambda q: np.stack([np.ptp(q, 0)[1] - q[:, 1], q[:, 0]], 1), lambda q: np.ptp(q, 0) - q,
             lambda q: np.stack([q[:, 1], np.ptp(q, 0)[0] - q[:, 0]], 1)]
    side = n // CELL
    order = sorted(range(len(charts)), key=lambda i: -np.ptp(charts[i], 0).prod())
    lo, hi, found = 100.0, 4000.0, None
    for _ in range(11):
        scale = np.sqrt(lo * hi)
        full, spots = np.zeros((side, side), bool), {}
        for i in order:
            best = None
            for k, turn in enumerate(turns):
                shape = stamp(turn(charts[i]), tris[i], scale)
                h, w = shape.shape
                if h > side or w > side:
                    continue
                hit = fftconvolve(full.astype(float), shape[::-1, ::-1].astype(float), 'valid') > 0.5
                free = np.argwhere(~hit)
                if len(free):
                    y, x = free[np.argmin(free[:, 0] * 1.0 + free[:, 1] * 0.35 + h * 0.5)]
                    cost = y + 0.35 * x + 0.5 * h
                    if best is None or cost < best[0]:
                        best = (cost, y, x, k, shape)
            if best is None:
                spots = None
                break
            _, y, x, k, shape = best
            full[y:y + shape.shape[0], x:x + shape.shape[1]] |= shape
            spots[i] = (x, y, k)
        if spots is None:
            hi = scale
        else:
            lo, found = scale, spots
    out = []
    for i, c in enumerate(charts):
        x, y, k = found[i]
        out.append(((turns[k](c) * lo / CELL + 1.5) + [x, y]) * CELL / n)
    return out, lo


def overlapping(charts, tris, n):
    """Texels that lie well inside more than one triangle."""
    hits = np.zeros((n, n), int)
    for q, t in zip(charts, tris):
        for a, b, c in q[t] - 0.5:
            lo, hi = np.ceil(np.minimum(np.minimum(a, b), c)).astype(int), np.floor(np.maximum(np.maximum(a, b), c)).astype(int)
            if (hi < lo).any():
                continue
            x, y = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1))
            d = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
            if abs(d) < 1e-9:
                continue
            u = ((x - a[0]) * (c[1] - a[1]) - (y - a[1]) * (c[0] - a[0])) / d
            w = ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / d
            hits[y, x] += (u > 0.02) & (w > 0.02) & (u + w < 0.98)
    return int((hits > 1).sum())


def unwrap(v, t, label, dense, n=512):
    """New points (those on a cut twice), and where they lie on the sheet. `dense`: per piece, how much larger it is painted."""
    source, tri, charts, tris = [], np.empty_like(t), [], []
    start = 0
    for k in np.unique(label):
        own = np.flatnonzero(label == k)
        used, inside = np.unique(t[own], return_inverse=True)
        inside = inside.reshape(-1, 3)
        uv, turned = flatten(v[used], inside)
        if turned > 0.02:
            print(f'  piece {k}: {100 * turned:.0f} % of its triangles lie the wrong way round')
        charts.append(upright(uv) * dense[k])
        tri[own] = inside + start
        tris.append(inside)
        source.append(used)
        start += len(used)
    placed, scale = pack(charts, tris, n)
    lost = overlapping([q * n for q in placed], tris, n)
    if lost > 12:
        raise RuntimeError(f'{lost} texels belong to two places of the skin')
    return np.concatenate(source), tri, np.concatenate(placed), scale
