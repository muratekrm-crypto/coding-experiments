"""Geometry for drawing letters with a sign painter's brush.

Everything is built from two marks:
  stroke()  a brush pulled along a spine, with a width that swells and thins and a slanted cut at each end
  blob()    a closed shape given by a few nodes (bowls, counters, dabs)
Marks are united as polygons, then `outline()` turns the result back into a few smooth curves with softly
rounded corners. No outline comes from any existing font.
"""
import math
import numpy as np
from shapely.geometry import Polygon, MultiPolygon
from shapely.ops import unary_union
from shapely import affinity

D = math.pi / 180


def unit(a):
    return np.array([math.cos(a * D), math.sin(a * D)])


class N:
    """A node. d: travel direction in degrees (None = work it out). o: leaving direction if the node is a corner.
    k: squareness of the segment that leaves the node (.55 = ellipse, more = squarer). line: straight to the next node.
    h: length of both handles of the segment that leaves the node, when it must be exact."""

    def __init__(self, x, y, d=None, o=None, k=None, line=False, h=None):
        self.p = np.array([x, y], float)
        self.d, self.o = d, o if o is not None else d
        self.k, self.line, self.h = k, line, h


def _nodes(ns):
    return [n if isinstance(n, N) else N(*n) for n in ns]


def _auto_dirs(ns, closed):
    n = len(ns)
    for i, q in enumerate(ns):
        if q.d is not None and q.o is not None:
            continue
        a = ns[(i - 1) % n] if closed or i > 0 else None
        b = ns[(i + 1) % n] if closed or i < n - 1 else None
        if a is None or b is None:
            v = (b.p - q.p) if a is None else (q.p - a.p)
            ang = math.degrees(math.atan2(v[1], v[0]))
            # end nodes: mirror the neighbour's direction over the chord, for a circular arc
            m = b if a is None else a
            md = m.d if a is None else m.o
            if md is not None:
                ang = 2 * ang - md
        else:
            u, v = q.p - a.p, b.p - q.p
            lu, lv = np.hypot(*u), np.hypot(*v)
            t = u / lu * lv + v / lv * lu
            ang = math.degrees(math.atan2(t[1], t[0]))
        if q.d is None:
            q.d = ang
        if q.o is None:
            q.o = ang


def _handles(a, b, k):
    """Control points for the segment a->b."""
    p, q = a.p, b.p
    if a.line:
        return p + (q - p) / 3, p + (q - p) * 2 / 3
    u, v = unit(a.o), unit(b.d)
    if a.h:
        return p + u * a.h, q - v * a.h
    det = u[0] * v[1] - u[1] * v[0]
    if abs(det) > 0.12:
        w = q - p
        s = (w[0] * v[1] - w[1] * v[0]) / det
        # tangent lines meet at p+u*s = q-v*t
        t = -(w[0] * u[1] - w[1] * u[0]) / det
        d = np.hypot(*w)
        if s > 0 and t > 0 and s < 2.2 * d and t < 2.2 * d:
            kk = k if k is not None else 0.56
            return p + u * s * kk, q - v * t * kk
    # Hobby
    w = q - p
    d = np.hypot(*w)
    c = math.atan2(w[1], w[0])
    th = a.o * D - c
    ph = c - b.d * D

    def f(t, p_):
        return (2 + math.sqrt(2) * (math.sin(t) - math.sin(p_) / 16) * (math.sin(p_) - math.sin(t) / 16)
                * (math.cos(t) - math.cos(p_))) / (
            3 * (1 + .5 * (math.sqrt(5) - 1) * math.cos(t) + .5 * (3 - math.sqrt(5)) * math.cos(p_)))
    kk = (k or 0.56) / 0.56
    return p + u * d * f(th, ph) * kk, q - v * d * f(ph, th) * kk


def path(ns, closed=False, step=48):
    """Dense samples along the curve; returns points, tangents and node index positions."""
    ns = [N(q.p[0], q.p[1], q.d, q.o, q.k, q.line, q.h) for q in _nodes(ns)]
    _auto_dirs(ns, closed)
    m = len(ns)
    P, T, U = [], [], []
    for i in range(m if closed else m - 1):
        a, b = ns[i], ns[(i + 1) % m]
        c1, c2 = _handles(a, b, a.k)
        last = (not closed and i == m - 2)
        ts = np.linspace(0, 1, step + 1)[: None if last else -1]
        s = 1 - ts
        pts = (s ** 3)[:, None] * a.p + (3 * s * s * ts)[:, None] * c1 + (3 * s * ts * ts)[:, None] * c2 + (ts ** 3)[:, None] * b.p
        der = (3 * s * s)[:, None] * (c1 - a.p) + (6 * s * ts)[:, None] * (c2 - c1) + (3 * ts * ts)[:, None] * (b.p - c2)
        P.append(pts)
        T.append(der)
        U.append(i + ts)
    return np.vstack(P), np.vstack(T), np.concatenate(U)


def blob(*ns, step=48):
    P, _, _ = path(ns, True, step)
    g = Polygon(P)
    return g if g.is_valid else g.buffer(0)


def egg(L, B, R, T, top=.5, right=.5, bot=.5, left=.5, k=.58, ktl=None, ktr=None, kbr=None, kbl=None):
    """An oval given by its box and by where, along each side, it touches the box."""
    return blob(N(L + (R - L) * top, T, 180, k=ktl or k), N(L, B + (T - B) * left, 270, k=kbl or k),
                N(L + (R - L) * bot, B, 0, k=kbr or k), N(R, B + (T - B) * right, 90, k=ktr or k))


def poly(*pts):
    return Polygon(pts).buffer(0)


def _pchip(x, y, xs):
    """Monotone cubic interpolation, so that widths never overshoot."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    n = len(x)
    if n == 2:
        t = (xs - x[0]) / (x[1] - x[0])
        t = np.clip(t, 0, 1)
        return y[0] + (y[1] - y[0]) * t
    h = np.diff(x)
    d = np.diff(y) / h
    m = np.zeros(n)
    for i in range(1, n - 1):
        if d[i - 1] * d[i] > 0:
            a, b = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
            m[i] = (a + b) / (a / d[i - 1] + b / d[i])
    m[0] = d[0]
    m[-1] = d[-1]
    i = np.clip(np.searchsorted(x, xs) - 1, 0, n - 2)
    t = np.clip((xs - x[i]) / h[i], 0, 1)
    return ((1 + 2 * t) * (1 - t) ** 2 * y[i] + t * (1 - t) ** 2 * h[i] * m[i]
            + t * t * (3 - 2 * t) * y[i + 1] + t * t * (t - 1) * h[i] * m[i + 1])


class Brush:
    """A flat brush: v is the width of an upright stroke, h of a level one, slant turns the stress."""

    def __init__(self, v, h, slant=12):
        self.v, self.h, self.slant = v, h, slant

    def width(self, ang):
        a = (ang - self.slant) * D
        n = math.sqrt((math.sin((90 - self.slant) * D)) ** 2 + (self.h / self.v * math.cos((90 - self.slant) * D)) ** 2)
        return self.v * np.sqrt(np.sin(a) ** 2 + (self.h / self.v * np.cos(a)) ** 2) / n

    def stroke(self, ns, w=None, cut=(None, None), bulge=.03, fixed=None, step=48, closed=False, inner=None):
        """w: multipliers on the brush width, one for each node. fixed: absolute widths instead.
        cut: angle of the line that ends the stroke (None = square to the stroke).
        inner: smallest radius on the inside of a bend, where a wide brush would otherwise leave a crease."""
        ns = _nodes(ns)
        P, T, U = path(ns, closed, step)
        ln = np.hypot(T[:, 0], T[:, 1])
        for i in np.where(ln < 1e-6)[0]:
            T[i] = T[min(i + 1, len(T) - 1)] if i == 0 else T[i - 1]
        ln = np.hypot(T[:, 0], T[:, 1])
        T = T / ln[:, None]
        S = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P, axis=0).T))])
        m = len(ns)
        at = [S[np.argmin(abs(U - i))] for i in range(m)]
        mult = np.ones(len(S)) if w is None and fixed is None else None
        if fixed is not None:
            W = _pchip(at, fixed, S) if not np.isscalar(fixed) else np.full(len(S), float(fixed))
        else:
            if mult is None:
                mult = _pchip(at, w, S)
            W = self.width(np.degrees(np.arctan2(T[:, 1], T[:, 0]))) * mult
        Nn = np.stack([-T[:, 1], T[:, 0]], 1)
        if closed:
            Lp, Rp = P + Nn * W[:, None] / 2, P - Nn * W[:, None] / 2
            Lp, Rp = np.vstack([Lp, Lp[:1]]), np.vstack([Rp, Rp[:1]])
        else:
            tot = S[-1]

            def shift(side):
                # how far this edge runs past (or stops short of) the end of the spine
                ds = np.zeros(len(S))
                for e in (0, 1):
                    if cut[e] is None:
                        continue
                    i = 0 if e == 0 else -1
                    n, t = Nn[i], T[i]
                    c = unit(cut[e])
                    cn, ct = c @ n, c @ t
                    if abs(cn) < .2:
                        raise ValueError('cut runs along the stroke')
                    off = side * W[i] / 2 * ct / cn
                    zone = min(tot * .5, W[i] * .9)
                    r = np.clip(1 - (S if e == 0 else tot - S) / zone, 0, 1)
                    ds += off * r
                return S + ds

            def at_s(sv, side):
                x = np.interp(sv, S, P[:, 0]) + np.minimum(sv, 0) * T[0, 0] + np.maximum(sv - tot, 0) * T[-1, 0]
                y = np.interp(sv, S, P[:, 1]) + np.minimum(sv, 0) * T[0, 1] + np.maximum(sv - tot, 0) * T[-1, 1]
                nx, ny = np.interp(sv, S, Nn[:, 0]), np.interp(sv, S, Nn[:, 1])
                ww = np.interp(sv, S, W) / 2 * side
                return np.stack([x + nx * ww, y + ny * ww], 1)
            Lp, Rp = at_s(shift(1), 1), at_s(shift(-1), -1)
        quads = []
        for i in range(len(Lp) - 1):
            q = Polygon([Rp[i], Rp[i + 1], Lp[i + 1], Lp[i]])
            if not q.is_valid:
                q = q.buffer(0)
                q = q.convex_hull if q.is_empty else q
            if q.area > 0:
                quads.append(q.buffer(.02, join_style=2))
        g = unary_union(quads)
        ir = W.max() * .2 if inner is None else inner
        if ir and m > 2:
            g = g.buffer(ir, quad_segs=40).buffer(-ir, quad_segs=40)
        if not closed and bulge:
            for i, sgn, bulge in ((0, -1, bulge if np.isscalar(bulge) else bulge[0]), (-1, 1, bulge if np.isscalar(bulge) else bulge[1])):
                a, b = Rp[i], Lp[i]
                v = b - a
                L = np.hypot(*v)
                n = np.array([v[1], -v[0]]) / L * sgn
                if n @ T[i] * sgn < 0:
                    n = -n
                ts = np.linspace(0, 1, 13)
                arc = a + v * ts[:, None] + n * (4 * ts * (1 - ts) * L * bulge)[:, None]
                arc = np.vstack([arc, b - v * .06 - n * 3, a + v * .06 - n * 3])
                cp = Polygon(arc)
                g = g.union(cp if cp.is_valid else cp.buffer(0))
        return g


def U(*gs):
    return unary_union([g for g in gs if g is not None])


def shift(g, dx=0, dy=0):
    return affinity.translate(g, dx, dy)


def scale(g, sx=1, sy=1, origin=(0, 0)):
    return affinity.scale(g, sx, sy, origin=origin)


def rot(g, a, origin='center'):
    return affinity.rotate(g, a, origin=origin)


def bbox(g):
    return g.bounds


# ---------------------------------------------------------------- polygon -> few curves

def _resample(p, s0, s1, L, step):
    n = max(2, int(math.ceil((s1 - s0) / step)) + 1)
    s = np.linspace(s0, s1, n)
    per = L[-1]
    sm = np.mod(s, per)
    return np.stack([np.interp(sm, L, p[:, 0]), np.interp(sm, L, p[:, 1])], 1)


def _fit(pts, t0, t1, tol):
    """Least-squares cubic with given end tangents; splits where it misses."""
    n = len(pts)
    p0, p3 = pts[0], pts[-1]
    chord = np.hypot(*(p3 - p0))
    if n <= 2 or chord < 1e-6:
        return [(p0, p0 + (p3 - p0) / 3, p3 - (p3 - p0) / 3, p3)]
    d = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(pts, axis=0).T))])
    u = d / d[-1]
    best = None
    for _ in range(14):
        b0, b1, b2, b3 = (1 - u) ** 3, 3 * u * (1 - u) ** 2, 3 * u * u * (1 - u), u ** 3
        A1, A2 = b1[:, None] * t0, b2[:, None] * (-t1)
        R = pts - (b0 + b1)[:, None] * p0 - (b2 + b3)[:, None] * p3
        c11, c12, c22 = (A1 * A1).sum(), (A1 * A2).sum(), (A2 * A2).sum()
        x1, x2 = (A1 * R).sum(), (A2 * R).sum()
        det = c11 * c22 - c12 * c12
        a, b = (0, 0) if abs(det) < 1e-9 else ((x1 * c22 - x2 * c12) / det, (c11 * x2 - c12 * x1) / det)
        if a < chord * .04 or b < chord * .04 or a > 2 * d[-1] or b > 2 * d[-1]:
            a = b = d[-1] / 3
        c1, c2 = p0 + t0 * a, p3 - t1 * b
        q = b0[:, None] * p0 + b1[:, None] * c1 + b2[:, None] * c2 + b3[:, None] * p3
        e = np.hypot(*(q - pts).T)
        if best is None or e.max() < best[0]:
            best = (e.max(), int(e.argmax()), (p0, c1, c2, p3))
        q1 = 3 * ((1 - u) ** 2)[:, None] * (c1 - p0) + 6 * (u * (1 - u))[:, None] * (c2 - c1) + 3 * (u * u)[:, None] * (p3 - c2)
        q2 = 6 * (1 - u)[:, None] * (c2 - 2 * c1 + p0) + 6 * u[:, None] * (p3 - 2 * c2 + c1)
        nu = ((q - pts) * q1).sum(1)
        de = (q1 * q1).sum(1) + ((q - pts) * q2).sum(1)
        u = np.clip(u - np.where(abs(de) > 1e-9, nu / np.where(abs(de) < 1e-9, 1, de), 0), 0, 1)
        u = np.maximum.accumulate(u)
    if best[0] <= tol or n < 7:
        return [best[2]]
    i = min(max(best[1], 3), n - 4)
    a, b = max(0, i - 3), min(n - 1, i + 3)
    t = pts[b] - pts[a]
    t = t / np.hypot(*t)
    return _fit(pts[: i + 1], t0, t, tol) + _fit(pts[i:], t, t1, tol)


def _end_tangent(pts, head):
    """Tangent at the end of a run of points, from a parabola through the first few of them."""
    q = pts if head else pts[::-1]
    d = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(q, axis=0).T))])
    m = max(3, int(np.searchsorted(d, min(26, d[-1] * .5))))
    q, d = q[:m], d[:m]
    if len(q) < 3 or d[-1] < 1e-6:
        v = q[-1] - q[0]
    else:
        A = np.stack([d, d * d], 1)
        c, *_ = np.linalg.lstsq(A, q - q[0], rcond=None)
        v = c[0]
    n = np.hypot(*v)
    v = v / (n if n else 1)
    return v if head else -v


def _bez(c, t):
    s = 1 - t
    return s ** 3 * c[0] + 3 * s * s * t * c[1] + 3 * s * t * t * c[2] + t ** 3 * c[3]


def _split(c, t):
    a, b, e, f = c
    ab, be, ef = a + (b - a) * t, b + (e - b) * t, e + (f - e) * t
    x, y = ab + (be - ab) * t, be + (ef - be) * t
    m = x + (y - x) * t
    return (a, ab, x, m), (m, y, ef, f)


def _len(c):
    p = np.array([_bez(c, t) for t in np.linspace(0, 1, 17)])
    return np.hypot(*np.diff(p, axis=0).T).sum()


def _trim(segs, d, end):
    """Take length d off one end of a run of cubics."""
    segs = list(segs)
    while segs:
        c = segs[-1] if end else segs[0]
        L = _len(c)
        if L <= d + 1e-6 and len(segs) > 1:
            segs.pop(-1 if end else 0)
            d -= L
            continue
        t = np.linspace(0, 1, 65)
        p = np.array([_bez(c, x) for x in t])
        s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))])
        if end:
            segs[-1] = _split(c, float(np.interp(s[-1] - d, s, t)))[0]
        else:
            segs[0] = _split(c, float(np.interp(d, s, t)))[1]
        return segs
    return segs


def fit_ring(p, r_out, r_in, tol):
    p = np.asarray(p, float)
    ccw = Polygon(p).exterior.is_ccw
    if np.hypot(*(p[0] - p[-1])) < 1e-9:
        p = p[:-1]
    keep = [0]
    for i in range(1, len(p)):
        if np.hypot(*(p[i] - p[keep[-1]])) > .25:
            keep.append(i)
    p = p[keep]
    n = len(p)
    q = np.vstack([p, p[:1]])
    L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(q, axis=0).T))])
    per = L[-1]

    def P(s):
        s = s % per
        return np.array([np.interp(s, L, q[:, 0]), np.interp(s, L, q[:, 1])])
    turn = np.zeros(n)
    raw = np.zeros(n)
    dl = 2.2
    for i in range(n):
        a, b = P(L[i]) - P(L[i] - dl), P(L[i] + dl) - P(L[i])
        turn[i] = math.degrees(math.atan2(a[0] * b[1] - a[1] * b[0], a @ b))
        a, b = p[i] - p[i - 1], p[(i + 1) % n] - p[i]
        raw[i] = math.degrees(math.atan2(a[0] * b[1] - a[1] * b[0], a @ b))
    cand = [i for i in range(n) if abs(turn[i]) > 19 and abs(raw[i]) > 8]
    corners = []
    for i in sorted(cand, key=lambda i: -abs(raw[i])):
        if all(min(abs(L[i] - L[j]), per - abs(L[i] - L[j])) > 5 for j in corners):
            corners.append(i)
    corners.sort()
    runs = []
    if corners:
        for a, b in zip(corners, corners[1:] + corners[:1]):
            s0, s1 = L[a], L[b]
            if s1 <= s0:
                s1 += per
            runs.append((s0, s1))
    else:
        i = int(np.argmax(p[:, 1]))
        runs.append((L[i], L[i] + per))
    out = []
    for s0, s1 in runs:
        pts = _resample(q, s0, s1, L, 2.0)
        smooth_closed = not corners
        ch = pts[-1] - pts[0]
        lc = np.hypot(*ch)
        if lc > 1 and not smooth_closed:
            dev = abs(ch[0] * (pts[:, 1] - pts[0, 1]) - ch[1] * (pts[:, 0] - pts[0, 0])) / lc
            if dev.max() < .8:
                out.append([(pts[0], pts[0] + ch / 3, pts[0] + ch * 2 / 3, pts[-1])])
                continue
        dv = np.diff(pts, axis=0)
        ang = np.unwrap(np.arctan2(dv[:, 1], dv[:, 0]))
        # split where the curve runs exactly level or upright
        cuts = []
        qa = ang / (math.pi / 2)
        for i in range(1, len(qa)):
            lo, hi = qa[i - 1], qa[i]
            if math.floor(lo) != math.floor(hi):
                m = max(math.floor(lo), math.floor(hi))
                # real turn, not a near-straight side
                w = 14
                if abs(ang[min(len(ang) - 1, i + w)] - ang[max(0, i - w)]) > .09:
                    if i > 7 and i < len(qa) - 7 and (not cuts or i - cuts[-1][0] > 8):
                        cuts.append((i, m * math.pi / 2, 1 if hi > lo else -1))
        t0 = np.array([-1.0 if ccw else 1.0, 0.0]) if smooth_closed else _end_tangent(pts, True)
        t1 = t0 if smooth_closed else _end_tangent(pts, False)
        segs, a, ta = [], 0, t0
        for i, an, sg in cuts:
            tb = np.array([math.cos(an), math.sin(an)])
            segs += _fit(pts[a: i + 1], ta, tb, tol)
            a, ta = i, tb
        segs += _fit(pts[a:], ta, t1, tol)
        out.append(segs)
    if not corners:
        return out[0]
    # soften the corners the way paint does
    m = len(out)
    res = [list(s) for s in out]
    lens = [sum(_len(c) for c in s) for s in out]
    joins = []
    for i in range(m):
        j = (i + 1) % m
        a, b = out[i][-1], out[j][0]
        u = a[3] - a[2]
        v = b[1] - b[0]
        th = math.atan2(u[0] * v[1] - u[1] * v[0], u @ v)
        r = r_out if th > 0 else r_in
        d = r * math.tan(min(abs(th), 2.3) / 2)
        d = min(d, .42 * lens[i], .42 * lens[j], r * 2.1)
        joins.append((d, a[3], th))
    final = []
    for i in range(m):
        s = res[i]
        d0, d1 = joins[i - 1][0], joins[i][0]
        if d0 > .8:
            s = _trim(s, d0, False)
        if d1 > .8:
            s = _trim(s, d1, True)
        res[i] = s
    for i in range(m):
        j = (i + 1) % m
        final += res[i]
        a, b = res[i][-1], res[j][0]
        if joins[i][0] > .8:
            u = a[3] - a[2]
            v = b[1] - b[0]
            u, v = u / np.hypot(*u), v / np.hypot(*v)
            d = joins[i][0]
            c1, c2 = a[3] + u * d * .58, b[0] - v * d * .58
            if abs(joins[i][2]) > 2:            # a thin tip: aim at the tip itself, so that the sides cannot cross
                tip = joins[i][1]
                c1, c2 = a[3] + (tip - a[3]) * .58, b[0] + (tip - b[0]) * .58
            final.append((a[3], c1, c2, b[0]))
    return final


def outline(g, r_out=12, r_in=6, tol=.7, warp=None):
    """Polygon -> list of contours, each a list of cubics. Outer contours run counter-clockwise."""
    for d in (.7, -1.4, .7):                    # drop slivers thinner than a hair
        g = g.buffer(d, join_style=2, mitre_limit=8)
    polys = [g] if isinstance(g, Polygon) else [x for x in g.geoms if isinstance(x, Polygon)]
    res = []
    for pg in polys:
        if pg.area < 60:
            continue
        rings = [(np.array(pg.exterior.coords), True)] + [(np.array(h.coords), False) for h in pg.interiors
                                                          if Polygon(h).area > 60]
        for r, outer in rings:
            area = Polygon(r).exterior.is_ccw
            if area != outer:
                r = r[::-1]
            if warp is not None:
                q = [r[0]]
                for a, b in zip(r[:-1], r[1:]):
                    k = max(1, int(np.hypot(*(b - a)) // 24))
                    q += [a + (b - a) * j / k for j in range(1, k + 1)]
                r = warp(np.array(q))
            res.append(fit_ring(r, r_out, r_in, tol))
    return res
