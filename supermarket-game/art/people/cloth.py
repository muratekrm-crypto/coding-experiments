"""Sewing. A sculpted volume becomes a piece of clothing: cut along its outline, given hems with real thickness,
seams that pucker, and cloth coordinates in metres, so that stripes and checks run as they do on real clothes.
Everything is made in the rest pose; weights come from one field over space, the same for all layers."""
from contextlib import contextmanager

import numpy as np
from scipy.spatial import cKDTree

import body
import weights
from mesher import skin
from rig import MIRROR
from volume import gradient, ramp, settle

ROUND = 0.288       # metres. All patterns repeat within this length, so they meet at every seam.
_level = {'far': False}


def is_far():
    """While this is true the light version is made, for whoever stands more than nine metres away and for shadows:
    no turned-in hems, no buttons, nothing smaller than a finger."""
    return _level['far']


@contextmanager
def level(far):
    before, _level['far'] = _level['far'], far
    try:
        yield
    finally:
        _level['far'] = before


#: What the sewing calls its materials, and their names in src/data/specs/materials.json. The ink comes from the recipe.
GAME = {'skin': 'skin_blush', 'cloth': 'cotton', 'knit': 'wool', 'rib': 'wool_rib', 'hair': 'hair_walnut', 'leather': 'leather', 'rubber': 'rubber',
        'eye': 'eye', 'glass': 'glass_clear', 'metal': 'brass', 'wood': 'wood_pine', 'paper': 'paper', 'mouth': 'mouth'}
MATERIALS = list(GAME)


class Part:
    """Mesh data in the layout of the packs, in the rest pose. `w` are full weights, `open` is 1 in the open and
    0 in the dark, `mat` holds material, slot, edge and flags."""

    def __init__(self, v, t, n, uv=None, mat='cloth', slot=1, w=None, open=None, flags=0, edge=0):
        self.v = np.asarray(v, float)
        self.t = np.asarray(t, int).reshape(-1, 3)
        self.n = np.asarray(n, float)
        k = len(self.v)
        self.uv = np.zeros((k, 2)) if uv is None else np.asarray(uv, float)
        if isinstance(mat, str):
            self.mat = np.zeros((k, 4), int)
            self.mat[:, 0] = MATERIALS.index(mat)
            self.mat[:, 1] = slot
            self.mat[:, 2] = edge
            self.mat[:, 3] = flags
        else:
            self.mat = np.asarray(mat, int)
        self.w = w
        self.open = np.ones(k) if open is None else np.asarray(open, float)

    def __len__(self):
        return len(self.t)

    def _other(self):
        """Cloth coordinates of the mirror image. Skin keeps its first one, the warmth."""
        skin = self.mat[:, 0] == MATERIALS.index('skin')
        return np.stack([np.where(skin, self.uv[:, 0], -self.uv[:, 0]), self.uv[:, 1]], 1)

    def mirrored(self, weld=True):
        """This half and its mirror image, joined where they meet in the middle."""
        n = len(self.v)
        v = np.concatenate([self.v, self.v * MIRROR])
        t = np.concatenate([self.t, self.t[:, ::-1] + n])
        uv = np.concatenate([self.uv, self._other()])
        w = None if self.w is None else np.concatenate([self.w, weights.mirror(self.w)])
        p = Part(v, t, np.concatenate([self.n, self.n * MIRROR]), uv, np.concatenate([self.mat, self.mat]), w=w,
                 open=np.concatenate([self.open, self.open]))
        if not weld:
            return p
        mid = np.abs(self.v[:, 0]) < 1e-5
        same = mid & (np.abs(uv[:n, 0] - uv[n:, 0]) < 2e-6) & (np.abs(self.n[:, 0]) < 0.45)
        to = np.arange(2 * n)
        to[n:][same] = np.arange(n)[same]
        flat = mid & (np.abs(self.n[:, 0]) < 0.45)
        for k in (0, n):
            q = p.n[k:k + n]
            q[flat, 0] = 0
            p.n[k:k + n] = q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9)
        if p.w is not None:
            for k in (0, n):
                a = p.w[k:k + n][mid]
                p.w[k:k + n][mid] = (a + weights.mirror(a)) / 2
        p.t = to[p.t]
        return p.compact()

    def flipped(self):
        """The mirror image alone."""
        return Part(self.v * MIRROR, self.t[:, ::-1], self.n * MIRROR, self._other(), self.mat.copy(),
                    w=None if self.w is None else weights.mirror(self.w), open=self.open.copy())

    def compact(self):
        used = np.unique(self.t)
        new = np.full(len(self.v), -1)
        new[used] = np.arange(len(used))
        self.t = new[self.t]
        for k in ('v', 'n', 'uv', 'mat', 'open') + (('w',) if self.w is not None else ()):
            setattr(self, k, getattr(self, k)[used])
        return self

    def weigh(self, **how):
        self.w = weights.field(self.v, **how) if len(self.v) else np.zeros((0, weights.N))
        return self

    def hold(self, joint):
        """Fixes the whole piece to one joint."""
        self.w = np.zeros((len(self.v), weights.N))
        self.w[:, weights.J[joint]] = 1
        return self


def nothing():
    """What is left of a button nine metres away."""
    return Part(np.zeros((0, 3)), np.zeros((0, 3), int), np.zeros((0, 3)), w=np.zeros((0, weights.N)))


def join(*parts):
    parts = [p for p in parts if p is not None and len(p.t)] or [nothing()]
    n = np.cumsum([0] + [len(p.v) for p in parts])
    return Part(np.concatenate([p.v for p in parts]), np.concatenate([p.t + k for p, k in zip(parts, n)]),
                np.concatenate([p.n for p in parts]), np.concatenate([p.uv for p in parts]), np.concatenate([p.mat for p in parts]),
                w=None if any(p.w is None for p in parts) else np.concatenate([p.w for p in parts]), open=np.concatenate([p.open for p in parts]))


#: The light version throws the shadow for both. It lies this far (metres) inside the other, or it would shade it in patches.
INSIDE = 0.005


def sunk(part, depth=INSIDE):
    """The piece `depth` metres inside its own surface. Points at one place go together, or seams would open, and what is
    thinner than that keeps its two sides apart."""
    if not len(part.t):
        return part
    _, place = np.unique(np.round(part.v, 5) + 0.0, axis=0, return_inverse=True)
    place = place.ravel()
    out = np.stack([np.bincount(place, part.n[:, k]) for k in range(3)], 1)
    out = (out / np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-9))[place]
    a = part.v[part.t]
    face = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0])
    face /= np.maximum(np.linalg.norm(face, axis=1, keepdims=True), 1e-12)
    grid = np.array([(i, j, 6 - i - j) for i in range(7) for j in range(7 - i)]) / 6
    dots, face = np.einsum('gk,tkd->tgd', grid, a).reshape(-1, 3), np.repeat(face, len(grid), 0)
    room = np.full(len(part.v), np.inf)
    for i, near in enumerate(cKDTree(dots).query_ball_point(part.v, 3 * depth)):
        d = part.v[i] - dots[near]
        deep = d @ out[i]
        other = (face[near] @ out[i] < -0.4) & (deep > 0) & (np.linalg.norm(d - deep[:, None] * out[i], axis=1) < 0.004 + 0.4 * deep)
        if other.any():
            room[i] = deep[other].min()
    solid = np.isin(part.mat[:, 0], [MATERIALS.index(k) for k in ('metal', 'wood', 'glass')])
    part.v = part.v - out * (np.minimum(depth, 0.42 * room) * ~solid)[:, None]
    return part


# --- cloth coordinates ----------------------------------------------------------------------------------

def round_trunk(p):
    a = np.arctan2(p[:, 0], p[:, 2] + 0.012)
    return np.stack([a * 3 * ROUND / (2 * np.pi), p[:, 1]], 1)


def round_arm(p):
    x, t, z = body.arm_axis(p)
    a = np.arctan2(z, x)
    return np.stack([a * ROUND / (2 * np.pi), 1.3 - t], 1)


def round_leg(p):
    a = np.arctan2(p[:, 0] - 0.097, p[:, 2])
    return np.stack([a * 1.5 * ROUND / (2 * np.pi), p[:, 1]], 1)


def flat(p):
    return p[:, :2].copy()


WRAP = {round_trunk: None, round_arm: ROUND, round_leg: 1.5 * ROUND, flat: None}


# --- sewing ---------------------------------------------------------------------------------------------

def chains(t, wanted):
    """The open borders of a mesh as runs of points, in the direction of their triangles. wanted(a, b): which edges."""
    use = {}
    for a, b, c in t.tolist():
        for x, y in ((a, b), (b, c), (c, a)):
            use[(x, y)] = True
    go = {}
    for (x, y) in use:
        if (y, x) not in use and wanted(x, y):
            go.setdefault(x, []).append(y)
    start = set(go) - {y for l in go.values() for y in l}
    out = []
    todo = sorted(start) + sorted(go)
    for s in todo:
        while go.get(s):
            run = [s]
            x = s
            while go.get(x):
                x = go[x].pop()
                run.append(x)
                if x == s:
                    break
            out.append(run)
    return out


class Dress:
    """How a region of a piece looks: material, colour slot and cloth coordinates."""

    def __init__(self, uv=round_trunk, mat='cloth', slot=1, flags=0):
        self.uv, self.mat, self.slot, self.flags = uv, mat, slot, flags


def shade(volume, v, n, reach=0.09):
    """How open a place is, by asking the volume how far away it is in front of the surface."""
    o = np.ones(len(v))
    for d, k in ((0.012, 0.35), (0.03, 0.35), (0.06, 0.3)):
        free = volume(v + n * d) / d
        o -= k * (1 - np.clip(free, 0, 1))
    return np.clip(o, 0.05, 1)


#: The thickness of cloth is thinner than a pixel. With normals of its own it would look at the lamp behind its owner and be a
#: row of sparks, so it looks almost where the cloth looks: its normal and this share of the way outwards.
EDGE = 0.3


def sew(f, lo, hi, step, triangles, cuts=(), seams=(), region=None, dress=(Dress(),), around=None, half=True, weigh=None,
        pucker=0.55, **mesh):
    """cuts: pairs (volume that stays, hem) with hem = None or (thickness, depth of the turned-in cloth).
    seams: lines the edges follow. region: place -> number of the dress it wears.
    around: volume that throws the soft shade (the piece itself if missing)."""
    if is_far():
        cuts, step = [(c, None) for c, _ in cuts], step * 1.6
        mesh = {**mesh, 'small': 0.018, 'large': 0.16, 'spread': 0.04, 'rounds': 14}
    piece = skin(f, lo, hi, step, triangles, cuts=[c for c, _ in cuts], seams=list(seams), half=half, **mesh)
    first = 1 if half else 0
    v, t, n = piece.v, piece.t, piece.n
    if half:
        mid = (piece.mark & 1) > 0
        v[mid, 0] = 0
        n[mid & (np.abs(n[:, 0]) < 0.5), 0] = 0
        n /= np.linalg.norm(n, axis=1, keepdims=True)
    lines = ([lambda p: -p[:, 0]] if half else []) + [c for c, _ in cuts] + list(seams)
    nc = first + len(cuts)
    of = np.zeros(len(t), int) if region is None else region(v[t].mean(1)).astype(int)
    # every region gets its own points along a seam, with cloth that bends down into the seam
    seam_dir = {}
    if len(seams) and pucker:
        for (a, b), m in piece.edges.items():
            if m >> nc:
                for x in (a, b):
                    seam_dir[x] = m >> nc
    key, new_v, new_n, new_uv, new_mat, src, wrap = {}, [], [], [], [], [], []
    tri = []
    uvs = [d.uv(v) for d in dress]
    drop = {}
    if seam_dir:
        idx = np.array(sorted(seam_dir))
        for k in range(len(seams)):
            on = idx[[(seam_dir[i] >> k) & 1 == 1 for i in idx]]
            if len(on):
                g, _ = gradient(seams[k], v[on])
                g -= n[on] * np.sum(g * n[on], 1, keepdims=True)
                g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
                for i, x in zip(on, g):
                    drop.setdefault(int(i), []).append((k, x))
    c = v[t].mean(1)
    side = [s(c) for s in seams]
    for j, (a, b, d) in enumerate(t.tolist()):
        r = of[j]
        w = WRAP.get(dress[r].uv)
        u = [uvs[r][x, 0] for x in (a, b, d)]
        lift = [0, 0, 0]
        if w:
            hi_u = max(u)
            lift = [1 if hi_u - x > w / 2 else 0 for x in u]
        out = []
        for x, l in zip((a, b, d), lift):
            s = tuple(1 if side[k][j] > 0 else 0 for k, _ in drop.get(x, ()))
            q = (x, r, l, s)
            if q not in key:
                key[q] = len(new_v)
                new_v.append(v[x])
                m = n[x]
                for (k, g), sg in zip(drop.get(x, ()), s):
                    m = m + pucker * g * (-1 if sg else 1)
                new_n.append(m / np.linalg.norm(m))
                new_uv.append(uvs[r][x] + [l * (w or 0), 0])
                new_mat.append((MATERIALS.index(dress[r].mat), dress[r].slot, 0, dress[r].flags))
                src.append(x)
            out.append(key[q])
        tri.append(out)
    src = np.array(src)
    main = Part(new_v, tri, new_n, new_uv, np.array(new_mat))
    vol = around or f
    main.open = shade(vol, main.v, n[src])
    for i in drop:
        main.open[src == i] *= 0.72
    parts = [main]
    # hems
    specs = {first + k: h for k, (_, h) in enumerate(cuts) if h}
    if specs:
        want = sum(1 << k for k in specs)

        def wanted(a, b):
            m = piece.edges.get((min(a, b), max(a, b)), 0) | int(piece.mark[a] & piece.mark[b])
            return bool(m & want) and not (half and m & 1)
        for run in chains(t, wanted):
            run = np.array(run)
            p, m = v[run], n[run]
            out, thick, deep = np.zeros_like(p), np.zeros(len(run)), np.zeros(len(run))
            for k, (th, de) in specs.items():
                on = (piece.mark[run] >> k & 1).astype(bool)
                if on.any():
                    g, _ = gradient(lines[k], p[on])
                    g -= m[on] * np.sum(g * m[on], 1, keepdims=True)
                    out[on] += g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
                    thick[on], deep[on] = np.maximum(thick[on], th), np.maximum(deep[on], de)
            if half:
                mid = np.abs(p[:, 0]) < 1e-6
                out[mid, 0] = 0
            out /= np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-9)
            r1 = p + out * (thick * 0.35)[:, None] - m * thick[:, None]
            r2 = p - out * deep[:, None] - m * thick[:, None]
            r2 = settle(lambda q: f(q) + float(np.mean(thick)), r2, (), 3, 0.004)
            if half:
                r1[mid, 0] = r2[mid, 0] = 0
            e0 = e1 = m + out * EDGE            # what is turned in begins anew
            u = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
            k = len(run)
            uv = np.concatenate([np.stack([u, np.full(k, x)], 1) for x in (0.0, 0.004, 0.004, 0.03)])
            i = np.arange(k - 1)
            a, b = i, i + 1
            tr = [np.stack([b, a, a + k], 1), np.stack([b, a + k, b + k], 1)]
            if deep.max() > 0:
                tr += [np.stack([b + 2 * k, a + 2 * k, a + 3 * k], 1), np.stack([b + 2 * k, a + 3 * k, b + 3 * k], 1)]
            tr = np.concatenate(tr)
            r = of[[next(j for j, x in enumerate(t.tolist()) if run[0] in x)]][0]
            e = np.concatenate([e0, e1, -m, -m])
            h = Part(np.concatenate([p, r1, r1, r2]), tr, e / np.linalg.norm(e, axis=1, keepdims=True), uv, dress[r].mat, dress[r].slot,
                     open=np.repeat([0.95, 0.45, 0.45, 0.10], k))
            h.mat[:, 2] = np.repeat([180, 60, 60, 0], k)
            parts.append(h if deep.max() > 0 else h.compact())
    for q in parts:
        q.weigh(**(weigh or {}))
    whole = join(*parts)
    return whole.mirrored() if half else whole


# --- small pieces that lie on a surface -------------------------------------------------------------------

def onto(f, p, way, lift=0.0, reach=0.12):
    """Drops points onto the zero surface of f, coming from outside against `way`."""
    way = np.broadcast_to(np.asarray(way, float), p.shape)
    q = p + way * reach
    for _ in range(60):
        d = f(q) - lift
        q = q - way * np.clip(d, -0.02, 0.02)[:, None] * 0.85
    return q


def patch(f, centre, way, up, wide, high, lift=0.004, nx=3, ny=3, round_=0.35, taper=0.0, slot=1, mat='cloth', bulge=0.0, gape=0.0, uv=None):
    """A sewn-on piece: a small grid laid onto a surface, with rounded lower corners and a bevelled rim.
    gape: how far the upper edge stands off, for pockets that hands go into."""
    if is_far():
        return nothing()
    way = np.asarray(way, float) / np.linalg.norm(way)
    up = np.asarray(up, float) - way * (np.asarray(up, float) @ way)
    up /= np.linalg.norm(up)
    side = np.cross(up, way)
    s, r = np.meshgrid(np.linspace(-1, 1, nx + 1), np.linspace(-1, 1, ny + 1))
    s, r = s.ravel(), r.ravel()
    corner = np.where(r < 0, np.abs(s) ** 4 * np.abs(r) ** 4, 0) * round_
    x = s * wide * (1 + taper * r) * (1 - corner * 0.35)
    y = r * high * (1 - corner * 0.45)
    p = np.asarray(centre, float) + x[:, None] * side + y[:, None] * up
    q = onto(f, p, way, lift)
    g, _ = gradient(f, q)
    if bulge:
        q = q + g * (bulge * (1 - s ** 2) * (1 - r ** 2) + bulge * 0.7 * (1 - s ** 2) * np.clip(r, 0, 1) ** 3)[:, None]
    if gape:
        q = q + g * (gape * (1 - s ** 4) * np.clip(0.5 + 0.5 * r, 0, 1) ** 1.6)[:, None]
    w = nx + 1
    i, j = np.meshgrid(np.arange(nx), np.arange(ny))
    a = (j * w + i).ravel()
    t = np.concatenate([np.stack([a, a + 1, a + 1 + w], 1), np.stack([a, a + 1 + w, a + w], 1)])
    ring = list(range(0, nx)) + [k * w + nx for k in range(ny)] + [ny * w + k for k in range(nx, 0, -1)] + [k * w for k in range(ny, 0, -1)]
    base = len(q)
    out = p[ring] - np.asarray(centre)
    out -= g[ring] * np.sum(out * g[ring], 1, keepdims=True)
    out /= np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-9)
    low = q[ring] + out * 0.0022 - g[ring] * (lift + 0.002)
    m = len(ring)
    k = np.arange(m)
    a, b = np.array(ring), np.array(ring)[(k + 1) % m]
    t2 = np.concatenate([np.stack([a, base + k, base + (k + 1) % m], 1), np.stack([a, base + (k + 1) % m, b], 1)])
    n = g.copy()
    n[ring] = g[ring] + 0.35 * out
    v = np.concatenate([q, low])
    n = np.concatenate([n, out + 0.4 * g[ring]])
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    co = np.stack([x, y + 1.0], 1)
    co = np.concatenate([co, co[ring]])
    o = np.concatenate([np.ones(len(q)), np.full(m, 0.45)])
    return Part(v, np.concatenate([t, t2]), n, co, mat, slot, open=o, edge=0)


def oval(f, centre, way, up, wide, high, lift=0.003, sides=10, slot=2, mat='cloth'):
    """A sewn-on oval patch, as on elbows."""
    if is_far():
        sides = 6
    way = np.asarray(way, float) / np.linalg.norm(way)
    up = np.asarray(up, float) - way * (np.asarray(up, float) @ way)
    up /= np.linalg.norm(up)
    side = np.cross(up, way)
    a = 2 * np.pi * np.arange(sides) / sides
    c = np.asarray(centre, float)
    p = np.concatenate([[c], c + 0.55 * (np.outer(np.cos(a) * wide, side) + np.outer(np.sin(a) * high, up)), c + np.outer(np.cos(a) * wide, side) + np.outer(np.sin(a) * high, up)])
    q = onto(f, p, way, lift, 0.05)
    g, _ = gradient(f, q)
    out = p[-sides:] - c
    out /= np.linalg.norm(out, axis=1, keepdims=True)
    low = q[-sides:] - g[-sides:] * (lift + 0.002) + out * 0.002
    n = np.concatenate([g, out + 0.4 * g[-sides:]])
    n[1 + sides:1 + 2 * sides] += 0.4 * out
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    i = np.arange(sides)
    j = (i + 1) % sides
    t = [np.stack([np.zeros(sides, int), 1 + i, 1 + j], 1)]
    for r in range(2):
        a, b = 1 + r * sides, 1 + (r + 1) * sides
        t += [np.stack([a + i, b + i, b + j], 1), np.stack([a + i, b + j, a + j], 1)]
    t = np.concatenate(t)
    v = np.concatenate([q, low])
    x = v[t]
    cr = np.cross(x[:, 1] - x[:, 0], x[:, 2] - x[:, 0])
    if np.sum(np.sum(cr * n[t].mean(1), 1)) < 0:
        t = t[:, ::-1]
    uv = np.stack([(v - c) @ side, (v - c) @ up], 1)
    p = Part(v, t, n, uv, mat, slot, open=np.concatenate([np.ones(1 + 2 * sides), np.full(sides, 0.45)]))
    if is_far():
        # the middle and the outer ring are enough
        k = np.arange(sides)
        p.t = np.stack([0 * k, 1 + sides + k, 1 + sides + (k + 1) % sides], 1)
        if np.sum(np.cross(v[p.t[0, 1]] - v[p.t[0, 0]], v[p.t[0, 2]] - v[p.t[0, 0]]) * n[0]) < 0:
            p.t = p.t[:, ::-1]
        p = p.compact()
    return p


def ribbon(f, points, wide, lift=0.004, thick=0.003, per=5, slot=1, mat='cloth', narrow=None, start=0.0, sink=0.0, columns=None):
    """A strap or band that follows a line over a surface. sink: how much deeper its edge towards the middle of the
    body goes, to close the view under an open jacket. columns: how many cross-sections, most of them in the bends."""
    from volume import curve
    if is_far():
        columns, lift = max(3, int(np.ceil((columns or 6) * 0.7))), lift + 0.004       # clear of the coarse cloth below
    line = curve(points, per)
    if columns:
        line = curve(points, 8)
        d = np.diff(line, axis=0)
        l = np.linalg.norm(d, axis=1)
        u = d / l[:, None]
        bend = np.concatenate([[0], np.arccos(np.clip(np.sum(u[1:] * u[:-1], 1), -1, 1))])
        w = np.concatenate([[0], np.cumsum(l / l.sum() + 0.9 * bend / max(bend.sum(), 1e-9))])
        at = np.interp(np.linspace(0, w[-1], columns), w, np.arange(len(w)))
        line = np.stack([np.interp(at, np.arange(len(w)), line[:, k]) for k in range(3)], 1)
    g, _ = gradient(f, line)
    line = settle(lambda p: f(p) - lift, line, (), 6, 0.03)
    g, _ = gradient(f, line)
    go = np.gradient(line, axis=0)
    go /= np.linalg.norm(go, axis=1, keepdims=True)
    side = np.cross(g, go)
    side /= np.linalg.norm(side, axis=1, keepdims=True)
    k = len(line)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))])
    w = np.full(k, wide / 2) if narrow is None else narrow(s / s[-1]) * wide / 2
    a, b = line + side * w[:, None], line - side * w[:, None]
    a = settle(lambda p: f(p) - lift, a, (), 3, 0.01)
    b = settle(lambda p: f(p) - lift, b, (), 3, 0.01)
    down = g * (lift + thick * 0.5 + 0.0035)       # deep enough to meet the straight edges of the cloth
    rows = [a - down + side * 0.001, a, b, b - down - side * 0.001]
    if sink:
        inner = 0 if np.sum((a - b)[:, 0]) < 0 else 3
        rows[inner] = rows[inner] - g * sink
    norms = [side, g + 0.45 * side, g - 0.45 * side, -side]
    v, n = np.concatenate(rows), np.concatenate(norms)
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    i = np.arange(k - 1)
    t = []
    for r in range(3):
        p, q = i + r * k, i + r * k + 1
        t += [np.stack([p, p + k, q + k], 1), np.stack([p, q + k, q], 1)]
    uv = np.concatenate([np.stack([np.full(k, x), s + start], 1) for x in (-wide / 2, -wide / 2, wide / 2, wide / 2)])
    t = np.concatenate(t)
    a = v[t]
    c = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0])
    if np.sum(np.sum(c * n[t].mean(1), 1)) < 0:
        t = t[:, ::-1]
    o = np.concatenate([np.full(k, 0.4), np.ones(k), np.ones(k), np.full(k, 0.4)])
    p = Part(v, t, n, uv, mat, slot, open=o)
    if is_far():
        # only what lies on top
        p.t = p.t[np.all((p.t >= k) & (p.t < 3 * k), 1)]
        p = p.compact()
    return p


def button(place, way, r=0.0085, high=0.0032, slot=3, mat='cloth', sides=7, turn=0.3):
    if is_far():
        return nothing()
    way = np.asarray(way, float) / np.linalg.norm(way)
    x = np.cross([0, 1, 0], way)
    x /= np.linalg.norm(x)
    y = np.cross(way, x)
    a = turn + 2 * np.pi * np.arange(sides) / sides
    ring = np.cos(a)[:, None] * x + np.sin(a)[:, None] * y
    p = np.asarray(place, float)
    v = np.concatenate([p + ring * r - way * 0.001, p + ring * r * 0.86 + way * high, [p + way * high * 0.72]])
    n = np.concatenate([ring, ring * 0.45 + way, [way]])
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    k = np.arange(sides)
    j = (k + 1) % sides
    t = np.concatenate([np.stack([k, j, j + sides], 1), np.stack([k, j + sides, k + sides], 1), np.stack([k + sides, j + sides, np.full(sides, 2 * sides)], 1)])
    o = np.concatenate([np.full(sides, 0.5), np.ones(sides), [0.8]])
    e = np.zeros((2 * sides + 1, 2))
    q = Part(v, t, n, e, mat, slot, open=o)
    q.mat[sides:2 * sides, 2] = 200
    return q
