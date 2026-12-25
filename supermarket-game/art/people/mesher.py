"""From volume to mesh: marching cubes for the topology, then an even, curvature-aware skin of triangles
whose edges follow every cut line and seam. Works on one half when the thing is symmetric."""
import math

import numpy as np
from scipy.sparse import coo_matrix
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes

from volume import gradient, settle


def march(f, lo, hi, step):
    """Fine marching cubes, but volumes are only asked near the surface."""
    lo, hi = np.asarray(lo, float), np.asarray(hi, float)
    k = 4
    big = step * k
    n = np.ceil((hi - lo) / big).astype(int) + 1
    axes = [lo[i] + big * np.arange(n[i]) for i in range(3)]
    grid = np.stack(np.meshgrid(*axes, indexing='ij'), -1).reshape(-1, 3)
    coarse = f(grid).reshape(n)
    near = np.abs(coarse) < big * 2.2
    m = (n - 1) * k + 1
    from scipy.ndimage import zoom, maximum_filter
    fine = zoom(coarse, [m[i] / n[i] for i in range(3)], order=1, grid_mode=False)
    mask = maximum_filter(near, 3)
    big_mask = np.zeros(m, bool)
    idx = np.argwhere(mask)
    r = np.arange(k + 1) - k // 2
    for dx in r:
        for dy in r:
            for dz in r:
                q = idx * k + [dx, dy, dz]
                ok = np.all((q >= 0) & (q < m), 1)
                q = q[ok]
                big_mask[q[:, 0], q[:, 1], q[:, 2]] = True
    sel = np.argwhere(big_mask)
    pts = lo + sel * step
    val = np.empty(len(pts))
    for i in range(0, len(pts), 400000):
        val[i:i + 400000] = f(pts[i:i + 400000])
    fine[sel[:, 0], sel[:, 1], sel[:, 2]] = val
    v, t, _, _ = marching_cubes(fine, 0.0, spacing=(step,) * 3)
    v = v + lo
    a = v[t]
    nrm = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0])
    g, _ = gradient(f, a.mean(1))
    if np.sum(np.sum(nrm * g, 1)) < 0:
        t = t[:, ::-1]
    return v, t


STRETCH = 9.0       # a turn of the surface makes an edge count at most sqrt(1 + this) times as long
RIM = 1.35          # edges on borders and seams are made this much shorter than others
ON = 1e-5            # metres: nearer than this is on a line
AWAY = 0.006         # and farther than this is away from it


def reach(p, a, b, c):
    """Distance from p to the triangle a b c."""
    abx, aby, abz = b[0] - a[0], b[1] - a[1], b[2] - a[2]
    acx, acy, acz = c[0] - a[0], c[1] - a[1], c[2] - a[2]
    apx, apy, apz = p[0] - a[0], p[1] - a[1], p[2] - a[2]
    d00, d01, d11 = abx * abx + aby * aby + abz * abz, abx * acx + aby * acy + abz * acz, acx * acx + acy * acy + acz * acz
    d20, d21 = apx * abx + apy * aby + apz * abz, apx * acx + apy * acy + apz * acz
    den = d00 * d11 - d01 * d01
    if den > 1e-18:
        v, w = (d11 * d20 - d01 * d21) / den, (d00 * d21 - d01 * d20) / den
        if v >= 0 and w >= 0 and v + w <= 1:
            return math.sqrt(max(0.0, (apx - v * abx - w * acx) ** 2 + (apy - v * aby - w * acy) ** 2 + (apz - v * abz - w * acz) ** 2))
    return min(rod(p, a, b), rod(p, b, c), rod(p, c, a))


def rod(p, a, b):
    ux, uy, uz = b[0] - a[0], b[1] - a[1], b[2] - a[2]
    wx, wy, wz = p[0] - a[0], p[1] - a[1], p[2] - a[2]
    n = ux * ux + uy * uy + uz * uz
    t = min(1.0, max(0.0, (wx * ux + wy * uy + wz * uz) / n)) if n > 0 else 0.0
    return math.sqrt((wx - t * ux) ** 2 + (wy - t * uy) ** 2 + (wz - t * uz) ** 2)


class Skin:
    """Triangles that can be split, collapsed, flipped and slid, with lines that must stay lines."""

    def __init__(self, f, v, t, lines, size):
        self.f, self.lines, self.size = f, lines, size
        self.S = size.spread
        self.P = [tuple(map(float, p)) for p in v]
        self.M = [0] * len(v)
        self.F = [tuple(map(int, x)) for x in t]
        self.VF = [set() for _ in v]
        for i, (a, b, c) in enumerate(self.F):
            self.VF[a].add(i)
            self.VF[b].add(i)
            self.VF[c].add(i)
        self.E = {}
        self.N = None
        self.H = None

    def arrays(self):
        """Drops what was deleted. Returns vertices, faces, marks, and remaps itself."""
        keep = [i for i, s in enumerate(self.VF) if s]
        new = {o: i for i, o in enumerate(keep)}
        faces = [(new[a], new[b], new[c]) for x in self.F if x is not None for a, b, c in (x,)]
        self.P = [self.P[i] for i in keep]
        self.M = [self.M[i] for i in keep]
        self.E = {(min(new[a], new[b]), max(new[a], new[b])): m for (a, b), m in self.E.items() if a in new and b in new}
        self.F = faces
        self.VF = [set() for _ in keep]
        for i, (a, b, c) in enumerate(faces):
            self.VF[a].add(i)
            self.VF[b].add(i)
            self.VF[c].add(i)
        return np.array(self.P), np.array(faces), np.array(self.M)

    def slice(self, k):
        """Cuts along the zero line of lines[k] and marks the new edges with bit k."""
        g = self.lines[k]
        p = np.array(self.P)
        val = g(p)
        n, m = gradient(g, p)
        dist = val / np.maximum(m, 0.2)
        near = np.zeros(len(p))
        for a, b, c in self.F:
            for x, y in ((a, b), (b, c), (c, a)):
                e = math.dist(self.P[x], self.P[y])
                near[x] = max(near[x], e)
                near[y] = max(near[y], e)
        snap = np.abs(dist) < 0.22 * near
        movable = np.array([mm == 0 for mm in self.M])
        s = np.sign(val).astype(int)
        go = snap & movable
        if go.any():
            q = settle(self.f, p[go], (g,), 4)
            for i, x in zip(np.flatnonzero(go), q):
                self.P[i] = tuple(x)
                s[i] = 0
        hard = snap & ~movable & (np.abs(dist) < 0.12 * near)
        s[hard] = 0
        s = list(s)
        bit = 1 << k
        made = {}
        old = dict(self.E)

        def mid(a, b):
            key = (a, b) if a < b else (b, a)
            if key in made:
                return made[key]
            va, vb = val[a], val[b]
            t = va / (va - vb)
            t = min(max(t, 0.05), 0.95)
            pa, pb = self.P[a], self.P[b]
            i = len(self.P)
            self.P.append(tuple(pa[c] + (pb[c] - pa[c]) * t for c in range(3)))
            self.VF.append(set())
            mark = bit
            if key in old:
                e = old[key]
                mark |= e
                self.E.pop(key, None)
                self.E[(a, i)] = e
                self.E[(b, i)] = e
            self.M.append(mark)
            s.append(0)
            made[key] = i
            return i

        faces = self.F
        self.F = []
        for a, b, c in faces:
            sa, sb, sc = s[a], s[b], s[c]
            neg = [x for x in (sa * sb, sb * sc, sc * sa) if x < 0]
            if not neg:
                self.F.append((a, b, c))
                continue
            while s[a] * s[b] >= 0:
                a, b, c = b, c, a
            if len(neg) == 1:                       # c lies on the line, a-b is cut
                x = mid(a, b)
                self.F += [(a, x, c), (x, b, c)]
            else:                                   # two edges cut: rotate until a is alone on its side
                while not (s[a] * s[b] < 0 and s[c] * s[a] < 0):
                    a, b, c = b, c, a
                x, y = mid(a, b), mid(c, a)
                self.F += [(a, x, y), (x, b, c), (x, c, y)]
        self.VF = [set() for _ in self.P]
        for i, (a, b, c) in enumerate(self.F):
            self.VF[a].add(i)
            self.VF[b].add(i)
            self.VF[c].add(i)
        side = {}
        for a, b, c in self.F:
            v = [s[x] for x in (a, b, c)]
            w = 1 if max(v) > 0 else -1
            for x, y in ((a, b), (b, c), (c, a)):
                if s[x] == 0 and s[y] == 0:
                    side.setdefault((x, y) if x < y else (y, x), []).append(w)
        for key, w in side.items():
            if len(w) == 1 or w[0] != w[1]:
                self.E[key] = self.E.get(key, 0) | bit
        for a, b in side:
            for x in (a, b):
                if any(key in self.E and self.E[key] & bit for key in ((min(x, y), max(x, y)) for y in self.ring(x))):
                    self.M[x] |= bit
        fresh = sorted(made.values())
        if fresh:
            for i in fresh:
                on = [self.lines[j] for j in range(len(self.lines)) if self.M[i] >> j & 1]
                self.P[i] = tuple(settle(self.f, np.array([self.P[i]]), on, 5)[0])
        return s

    def drop(self, k):
        """Removes the part where lines[k] is positive."""
        g = self.lines[k]
        c = np.array([np.mean([self.P[x] for x in t], 0) for t in self.F])
        d = g(c)
        self.F = [t for t, x in zip(self.F, d) if x < 0]
        self.VF = [set() for _ in self.P]
        for i, (a, b, c) in enumerate(self.F):
            self.VF[a].add(i)
            self.VF[b].add(i)
            self.VF[c].add(i)
        self.E = {e: m for e, m in self.E.items() if self.VF[e[0]] & self.VF[e[1]]}

    def claim(self, k):
        """The new border belongs to lines[k] everywhere, also where whole triangles lay on the line and slice() could not
        tell on which side."""
        bit = 1 << k
        for key in self.open_edges():
            on = np.abs(self.lines[k](np.array([self.P[i] for i in key]))) < ON
            if key not in self.E and on.all():
                self.E[key] = bit
                for i in key:
                    self.M[i] |= bit

    def open_edges(self):
        """Those with a triangle on one side only."""
        n = {}
        for t in self.F:
            if t is not None:
                a, b, c = t
                for key in ((a, b) if a < b else (b, a), (b, c) if b < c else (c, b), (c, a) if c < a else (a, c)):
                    n[key] = n.get(key, 0) + 1
        return [key for key, m in n.items() if m == 1]

    def torn(self, cuts):
        """Whether the surface ends somewhere far from every cut."""
        p = np.array(self.P)[np.unique(self.open_edges()).astype(int)]
        return bool(cuts) and len(p) > 0 and bool(np.any(np.min([np.abs(g(p)) for g in self.lines[:cuts]], 0) > AWAY))

    def largest(self, keep=1):
        n = len(self.P)
        a = np.array(self.F)
        g = coo_matrix((np.ones(len(a) * 3), (a.ravel(), np.roll(a, 1, 1).ravel())), (n, n))
        from scipy.sparse.csgraph import connected_components
        _, lab = connected_components(g, False)
        cnt = np.bincount(lab[a[:, 0]])
        ok = set(np.argsort(-cnt, kind='stable')[:keep].tolist())
        self.F = [t for t in self.F if lab[t[0]] in ok]
        self.VF = [set() for _ in self.P]
        for i, (x, y, z) in enumerate(self.F):
            self.VF[x].add(i)
            self.VF[y].add(i)
            self.VF[z].add(i)
        self.E = {e: m for e, m in self.E.items() if self.VF[e[0]] and self.VF[e[1]]}

    def gap(self, a, b):
        """Length of an edge where a turn of the surface counts as distance: triangles become long along
        folds and limbs and short across them."""
        p, q, m, n, s = self.P[a], self.P[b], self.N[a], self.N[b], self.S
        e = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2
        t = s * s * ((m[0] - n[0]) ** 2 + (m[1] - n[1]) ** 2 + (m[2] - n[2]) ** 2)
        f = RIM if self.M[a] & self.M[b] and ((a, b) if a < b else (b, a)) in self.E else 1.0
        return f * math.sqrt(e + min(t, STRETCH * e))

    def measured(self):
        """All edges with their length in units of the wanted length."""
        e = np.array(sorted(self.edges()))
        live = np.unique(e)
        p = np.zeros((len(self.P), 6))
        p[live, :3] = [self.P[i] for i in live]
        p[live, 3:] = np.array([self.N[i] for i in live]) * self.S
        h = np.array(self.H)
        q = (p[e[:, 0]] - p[e[:, 1]]) ** 2
        near = q[:, :3].sum(1)
        d = np.sqrt(near + np.minimum(q[:, 3:].sum(1), STRETCH * near)) / (0.5 * (h[e[:, 0]] + h[e[:, 1]]))
        d *= [RIM if (a, b) in self.E else 1.0 for a, b in e.tolist()]
        return e, d

    def ring(self, v):
        s = set()
        for i in self.VF[v]:
            s.update(self.F[i])
        s.discard(v)
        return s

    def refresh(self):
        live = [i for i, s in enumerate(self.VF) if s]
        p = np.array([self.P[i] for i in live])
        n, _ = gradient(self.f, p)
        h = self.size(p, n)
        self.N = [None] * len(self.P)
        self.H = [0.0] * len(self.P)
        self.lost = [0.0] * len(self.P)
        for i, a, b in zip(live, n.tolist(), h.tolist()):
            self.N[i] = a
            self.H[i] = b
        return live

    def edges(self):
        s = set()
        for t in self.F:
            if t is not None:
                a, b, c = t
                s.add((a, b) if a < b else (b, a))
                s.add((b, c) if b < c else (c, b))
                s.add((c, a) if c < a else (a, c))
        return s

    def split(self, a, b):
        key = (a, b) if a < b else (b, a)
        pa, pb = self.P[a], self.P[b]
        m = len(self.P)
        self.P.append(tuple((pa[c] + pb[c]) / 2 for c in range(3)))
        self.N.append([(self.N[a][c] + self.N[b][c]) / 2 for c in range(3)])
        self.H.append((self.H[a] + self.H[b]) / 2)
        self.lost.append(max(self.lost[a], self.lost[b]))
        self.VF.append(set())
        e = self.E.pop(key, 0)
        self.M.append(e)
        if e:
            self.E[(a, m)] = e
            self.E[(b, m)] = e
        for i in list(self.VF[a] & self.VF[b]):
            t = self.F[i]
            k = t.index(a)
            x, y, z = t[k], t[(k + 1) % 3], t[(k + 2) % 3]
            c = z if y == b else y
            if y == b:
                one, two = (a, m, c), (m, b, c)
            else:
                one, two = (a, c, m), (m, c, b)
            self.F[i] = one
            self.VF[m].add(i)
            self.VF[b].discard(i)
            j = len(self.F)
            self.F.append(two)
            self.VF[m].add(j)
            self.VF[b].add(j)
            self.VF[c].add(j)

    def try_collapse(self, a, b, stretch=1.4, force=False):
        """Removes a, moving everything to b."""
        ma, mb = self.M[a], self.M[b]
        key = (a, b) if a < b else (b, a)
        if ma:
            if self.E.get(key, 0) != ma or bin(ma).count('1') > 1 or (ma & mb) != ma:
                return False
        shared = self.VF[a] & self.VF[b]
        ra, rb = self.ring(a), self.ring(b)
        if len(ra & rb) != len(shared) or not shared:
            return False
        if len(rb | ra) - 2 < 3:
            return False
        pb = self.P[b]
        lim = stretch
        for x in ra:
            if x != b and self.gap(x, b) > lim * 0.5 * (self.H[x] + self.H[b]):
                return False
        far, pa = 1e9, self.P[a]
        for i in self.VF[a] - shared:
            t = [b if x == a else x for x in self.F[i]]
            p, q, r = (self.P[x] for x in t)
            ux, uy, uz = q[0] - p[0], q[1] - p[1], q[2] - p[2]
            vx, vy, vz = r[0] - p[0], r[1] - p[1], r[2] - p[2]
            nx, ny, nz = uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx
            l = math.sqrt(nx * nx + ny * ny + nz * nz)
            if l < 1e-12 or self.M[t[0]] & self.M[t[1]] & self.M[t[2]]:
                return False
            for y in t:
                m = self.N[y]
                if nx * m[0] + ny * m[1] + nz * m[2] < (0.05 if force else 0.35) * l:
                    return False
            e2 = max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz,
                     (q[0] - r[0]) ** 2 + (q[1] - r[1]) ** 2 + (q[2] - r[2]) ** 2)
            if l / e2 < (0.02 if force else 0.05):
                return False
            far = min(far, reach(pa, p, q, r))
        far += self.lost[a]
        if far > (0.6 if force else 0.33) * self.H[b]:
            return False
        if ma:
            for x in ra:
                if x != b and self.E.get((a, x) if a < x else (x, a), 0) & ma and rod(pa, pb, self.P[x]) > 0.16 * self.H[b]:
                    return False
        self.lost[b] = max(self.lost[b], far)
        for x in ra:
            k = (a, x) if a < x else (x, a)
            e = self.E.pop(k, 0)
            if e and x != b:
                self.E[(b, x) if b < x else (x, b)] = self.E.get((b, x) if b < x else (x, b), 0) | e
        for i in shared:
            for x in self.F[i]:
                self.VF[x].discard(i)
            self.F[i] = None
        for i in list(self.VF[a]):
            self.F[i] = tuple(b if x == a else x for x in self.F[i])
            self.VF[b].add(i)
        self.VF[a] = set()
        return True

    def flips(self, by_error=False):
        done = 0
        todo = self.edges()
        errs = None
        if by_error:
            cand = [e for e in todo if e not in self.E and len(self.VF[e[0]] & self.VF[e[1]]) == 2]
            quads = []
            for a, b in cand:
                c, d = [next(x for x in self.F[i] if x != a and x != b) for i in self.VF[a] & self.VF[b]]
                quads.append((a, b, c, d))
            q = np.array(quads)
            p = np.array(self.P)
            m1 = np.abs(self.f((p[q[:, 0]] + p[q[:, 1]]) / 2))
            m2 = np.abs(self.f((p[q[:, 2]] + p[q[:, 3]]) / 2))
            errs = {e: (x, y) for e, x, y in zip(cand, m1.tolist(), m2.tolist())}
            todo = [e for e in cand if errs[e][0] > errs[e][1] + 2e-4]
            touched = set()
        for a, b in sorted(todo):
            if (a, b) in self.E:
                continue
            sh = self.VF[a] & self.VF[b]
            if len(sh) != 2:
                continue
            i, j = sh
            t = self.F[i]
            k = t.index(a)
            if t[(k + 1) % 3] != b:
                i, j = j, i
                t = self.F[i]
                k = t.index(a)
                if t[(k + 1) % 3] != b:
                    continue
            c = t[(k + 2) % 3]
            d = next(x for x in self.F[j] if x != a and x != b)
            if c == d or d in self.ring(c):
                continue
            if by_error and (a in touched or b in touched or c in touched or d in touched):
                continue
            P = self.P
            old = min(self.quality(a, b, c), self.quality(b, a, d))
            new = min(self.quality(c, d, b), self.quality(d, c, a))
            if new <= 0.05 or self.M[c] & self.M[d] & (self.M[a] | self.M[b]):
                continue
            if self.M[a] & self.M[b] & (self.M[c] | self.M[d]):
                old = -1.0
            if by_error:
                if new < 0.45 * old or new < 0.3:
                    continue
            else:
                va, vb, vc, vd = (len(self.VF[x]) for x in (a, b, c, d))
                ta, tb, tc, td = (3 if self.M[x] & self.border else 6 for x in (a, b, c, d))
                before = abs(va - ta) + abs(vb - tb) + abs(vc - tc) + abs(vd - td)
                after = abs(va - 1 - ta) + abs(vb - 1 - tb) + abs(vc + 1 - tc) + abs(vd + 1 - td)
                gain = new - old
                if not (old < 0 or gain > 0.02 and after <= before + 1 or after < before and gain > -0.12):
                    continue
            if not (self.faces_out(c, d, b) and self.faces_out(d, c, a)):
                continue
            self.F[i] = (c, d, b)
            self.F[j] = (d, c, a)
            self.VF[a].discard(i)
            self.VF[b].discard(j)
            self.VF[d].add(i)
            self.VF[c].add(j)
            done += 1
            if by_error:
                touched.update((a, b, c, d))
        return done

    def quality(self, a, b, c):
        """1 for an even triangle, 0 for a sliver, measured like gap()."""
        x, y, z = self.gap(a, b), self.gap(b, c), self.gap(c, a)
        t = (x + y + z) / 2
        q = t * (t - x) * (t - y) * (t - z)
        return 6.9282 * math.sqrt(max(q, 0.0)) / max(x * x + y * y + z * z, 1e-18)

    def faces_out(self, a, b, c):
        p, q, r = self.P[a], self.P[b], self.P[c]
        ux, uy, uz = q[0] - p[0], q[1] - p[1], q[2] - p[2]
        vx, vy, vz = r[0] - p[0], r[1] - p[1], r[2] - p[2]
        n = (uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx)
        l = math.sqrt(n[0] ** 2 + n[1] ** 2 + n[2] ** 2) * 0.3
        return all(n[0] * m[0] + n[1] * m[1] + n[2] * m[2] > l for m in (self.N[a], self.N[b], self.N[c]))

    def relax(self, live, step=0.7):
        """Slides points towards the middle of their neighbours, along the surface or along their line."""
        index = {v: i for i, v in enumerate(live)}
        p = np.array([self.P[i] for i in live])
        n = np.array([self.N[i] for i in live])
        h = np.array([self.H[i] for i in live])
        r = self.size
        spread = max(0.6 * float(np.median(h)), self.S)
        tree = cKDTree(np.concatenate([p, n * spread], 1))
        _, near = tree.query(r.probe * [1, 1, 1, spread, spread, spread])
        acc = np.zeros_like(p)
        w = np.zeros(len(p))
        for k in range(3):
            acc[:, k] = np.bincount(near, r.load * r.probe[:, k], len(p))
        w = np.bincount(near, r.load, len(p))
        goal = np.where(w[:, None] > 0, acc / np.maximum(w, 1e-12)[:, None], p)
        mark = np.array([self.M[i] for i in live])
        d = goal - p
        d -= n * np.sum(d * n, 1, keepdims=True)
        d[mark > 0] = 0
        near = {}
        for (x, y), m in self.E.items():
            near.setdefault(x, []).append((y, m))
            near.setdefault(y, []).append((x, m))
        for v, lst in near.items():
            if v not in index:
                continue
            i = index[v]
            m = self.M[v]
            if bin(m).count('1') != 1 or len(lst) != 2:
                continue
            (x, _), (y, _) = lst
            px, py = np.array(self.P[x]), np.array(self.P[y])
            wx, wy = 1 / (self.H[x] + h[i]), 1 / (self.H[y] + h[i])
            lx, ly = np.linalg.norm(px - p[i]), np.linalg.norm(py - p[i])
            shift = 0.5 * (ly * wy - lx * wx) / (wx + wy) * 2
            u = (py - p[i]) / max(ly, 1e-9) if shift > 0 else (px - p[i]) / max(lx, 1e-9)
            d[i] = u * abs(shift) * 0.6
        q = p + d * step
        free = mark == 0
        q[free] = settle(self.f, q[free], (), 2)
        for m in np.unique(mark[mark > 0]):
            s = mark == m
            q[s] = settle(self.f, q[s], [self.lines[j] for j in range(len(self.lines)) if m >> j & 1], 4)
        # a move that turns a triangle over is taken back
        f = np.array([[index[a], index[b], index[c]] for x in self.F if x is not None for a, b, c in (x,)])
        nf = n[f].sum(1)

        def facing(at):
            c = np.cross(at[f[:, 1]] - at[f[:, 0]], at[f[:, 2]] - at[f[:, 0]])
            return np.sum(c * nf, 1) / np.maximum(np.linalg.norm(c, axis=1) * np.linalg.norm(nf, axis=1), 1e-15)
        was = facing(p)
        for _ in range(6):
            bad = (facing(q) < 0.45) & (facing(q) < was - 0.02)
            if not bad.any():
                break
            back = np.unique(f[bad])
            q[back] = p[back]
        for i, x in zip(live, q.tolist()):
            self.P[i] = tuple(x)

    def run(self, rounds=9, border=0):
        self.border = border
        for r in range(rounds):
            self.refresh()
            for _ in range(3 if r < 2 else 1):
                e, d = self.measured()
                k = np.flatnonzero(d > 1.4)
                for i in k[np.argsort(-d[k], kind='stable')]:
                    a, b = int(e[i, 0]), int(e[i, 1])
                    if self.VF[a] & self.VF[b]:
                        self.split(a, b)
                if not len(k):
                    break
            for _ in range(6 if r < 2 else 2):
                e, d = self.measured()
                k = np.flatnonzero(d < 0.75)
                n = 0
                for i in k[np.argsort(d[k], kind='stable')]:
                    a, b = int(e[i, 0]), int(e[i, 1])
                    if not self.VF[a] or not self.VF[b] or not (self.VF[a] & self.VF[b]):
                        continue
                    if self.gap(a, b) > 0.78 * 0.5 * (self.H[a] + self.H[b]):
                        continue
                    first, second = (a, b) if (bin(self.M[a]).count('1'), -len(self.VF[a])) <= (bin(self.M[b]).count('1'), -len(self.VF[b])) else (b, a)
                    if self.try_collapse(first, second) or self.try_collapse(second, first):
                        n += 1
                if n < 3:
                    break
            for _ in range(2):
                if not self.flips():
                    break
            live = [i for i, s in enumerate(self.VF) if s]
            self.relax(live)
            live = self.refresh()
            self.relax(live)
        self.refresh()
        self.flips()
        for _ in range(2):
            self.refresh()
            if not self.flips(by_error=True):
                break
        self.mend()

    def mend(self):
        """Removes needles and triangles that look the wrong way by drawing their shortest edge together."""
        for _ in range(4):
            self.refresh()
            n = 0
            for i in range(len(self.F)):
                t = self.F[i]
                if t is None:
                    continue
                e = [math.dist(self.P[t[k]], self.P[t[(k + 1) % 3]]) for k in range(3)]
                h = 2 * self.area_of(t) / max(*e, 1e-12)
                if h > 0.09 * max(e) and self.faces_out(*t):
                    continue
                k = e.index(min(e))
                a, b = t[k], t[(k + 1) % 3]
                if bin(self.M[a]).count('1') > bin(self.M[b]).count('1'):
                    a, b = b, a
                if self.try_collapse(a, b, 9.0, force=True) or self.try_collapse(b, a, 9.0, force=True):
                    n += 1
            self.flips()
            if not n:
                break

    def area_of(self, t):
        p, q, r = (self.P[x] for x in t)
        u, v = [q[k] - p[k] for k in range(3)], [r[k] - p[k] for k in range(3)]
        return 0.5 * math.sqrt((u[1] * v[2] - u[2] * v[1]) ** 2 + (u[2] * v[0] - u[0] * v[2]) ** 2 + (u[0] * v[1] - u[1] * v[0]) ** 2)


class Size:
    """The wanted edge length: a wish of the sculptor scaled until the number of triangles is right. `spread`
    (metres) says how much a turn of the surface counts; 0 gives even triangles everywhere."""

    def __init__(self, f, v, t, lo, hi, wish=None, spread=0.03, growth=0.5):
        n, _ = gradient(f, v)
        a, b = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]).T
        self.a, self.b, self.d = np.concatenate([a, b]), np.concatenate([b, a]), None
        self.d = np.linalg.norm(v[self.a] - v[self.b], axis=1)
        self.v, self.n, self.t = v, n, t
        self.lo, self.hi, self.growth, self.spread = lo, hi, growth, spread
        self.wish = np.ones(len(v)) if wish is None else wish(v, n)
        q = np.concatenate([v, n * spread], 1)[t]
        x, y = q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]
        self.area = 0.5 * np.sqrt(np.maximum(np.sum(x * x, 1) * np.sum(y * y, 1) - np.sum(x * y, 1) ** 2, 0))
        self.tree = cKDTree(v)

    def field(self, scale):
        h = np.clip(self.wish * scale, self.lo, self.hi)
        for _ in range(12):
            g = h[self.b] + self.growth * self.d
            new = h.copy()
            np.minimum.at(new, self.a, g)
            if np.max(h - new) < 1e-5:
                break
            h = new
        return h

    def fit(self, triangles, keep=None):
        """Finds the scale that gives about this many triangles on the kept part."""
        area = self.area if keep is None else self.area * keep(self.v[self.t].mean(1))
        lo, hi = 1e-3, 0.3
        for _ in range(18):
            scale = math.sqrt(lo * hi)
            n = np.sum(area / (0.433 * np.clip(self.wish * scale, self.lo, self.hi)[self.t].mean(1) ** 2))
            if n > triangles:
                lo = scale
            else:
                hi = scale
        self.h = self.field(scale)
        load = np.zeros(len(self.v))
        for k in range(3):
            np.add.at(load, self.t[:, k], area / 3)
        on = load > 0
        self.probe = np.concatenate([self.v, self.n], 1)[on]
        self.load = (load / self.h ** 4)[on]
        self.at_load = self.h[on]
        return scale

    def __call__(self, p, n=None):
        d, i = self.tree.query(p, k=3)
        w = 1 / (d + 1e-4)
        return np.sum(self.h[i] * w, 1) / np.sum(w, 1)


class Piece:
    """The result: vertices on the surface, triangles, normals of the fine surface, for every vertex which lines
    it lies on, and the edges on lines with the bits of their lines."""

    def __init__(self, v, t, n, mark, edges):
        self.v, self.t, self.n, self.mark, self.edges = v, t, n, mark, edges


def shading(f, v, size):
    """Normals that stand for all of the fine surface around a vertex, so that coarse meshes shade calmly."""
    g, _ = gradient(f, v, 4e-4)
    s = max(size.spread, 0.02)
    _, near = cKDTree(np.concatenate([v, g * s], 1)).query(size.probe * [1, 1, 1, s, s, s])
    area = size.load * size.at_load ** 4
    n = np.stack([np.bincount(near, area * size.probe[:, 3 + k], len(v)) for k in range(3)], 1)
    count = np.bincount(near, minlength=len(v))
    l = np.linalg.norm(n, axis=1, keepdims=True)
    n = np.where((count[:, None] >= 6) & (l > 1e-12), n / np.maximum(l, 1e-12), g)
    n = n + 0.35 * g
    return n / np.linalg.norm(n, axis=1, keepdims=True)


class Gone(Exception):
    """The cuts have left nothing of the surface."""


def within(g, zone):
    """A cut that only counts inside a zone (a volume)."""
    return lambda p: np.minimum(g(p), -zone(p))


def skin(f, lo, hi, step, triangles, cuts=(), seams=(), half=True, small=0.006, large=0.08, wish=None, spread=0.03, rounds=9, pieces=1, heal=True):
    """Meshes the zero surface of f. `cuts` are volumes: the part inside stays, the rest is cut off with a clean
    border. `seams` are lines the edges must follow. With `half` only x >= 0 is made, ready for mirrored().
    `heal` is for whatever shows its borders; those of a head lie under hair and collar."""
    cuts, seams = list(cuts), list(seams)
    if half:
        cuts = [lambda p: -p[:, 0]] + cuts
        lo = (max(lo[0], -2.5 * step), lo[1], lo[2])
    lines = cuts + seams
    raw, faces = march(f, lo, hi, step)
    raw = settle(f, raw, (), 1)
    # The second time the border is made sure of, for the few pieces that come out with a hole beside it.
    out = None
    for sure in (False, True):
        size = Size(f, raw, faces, small, large, wish, spread)
        s = Skin(f, raw, faces, lines, size)
        for k in range(len(lines)):
            s.slice(k)
            if k < len(cuts):
                s.drop(k)
                if sure:
                    s.claim(k)
        if not s.F:
            raise Gone
        s.largest(pieces)
        # what was cut off or fell off must not count any more
        left = cKDTree(s.arrays()[0])
        size.fit(triangles, lambda p: left.query(p, distance_upper_bound=1.5 * step)[0] < 1.5 * step)
        s.run(rounds, border=(1 << len(cuts)) - 1)
        torn = heal and s.torn(len(cuts))
        if out is None or not torn:
            v, t, mark = s.arrays()
            out = Piece(v, t, shading(f, v, size), mark, dict(s.E))
        if not torn:
            break
    return out
