"""The hand, large and simple, with its edges laid by hand: a loop on each side of every joint, so that it can
close around things. Built for the left side in the hand's own axes: wrist at the origin, fingers down, thumb to
the front (+z), palm to the body (-x). Skin runs on up the arm when sleeves are rolled."""
import numpy as np

import body
import weights
from volume import Stack, curve, ellipsoid, gradient, path, settle, union

FINGERS = [  # place across the hand (z), length from the knuckle, radius at the root, radius at the tip
    (0.0348, 0.086, 0.0120, 0.0101),
    (0.0118, 0.097, 0.0124, 0.0105),
    (-0.0118, 0.090, 0.0120, 0.0101),
    (-0.0340, 0.071, 0.0110, 0.0093),
]
KNUCKLE = 0.094
SPREAD = 0.24
ROWS = (-0.012, 0.018, 0.044, 0.069, KNUCKLE)
COLUMNS = [0.0470, 0.0348, 0.0233, 0.0118, 0.0000, -0.0118, -0.0229, -0.0340, -0.0448]
WRIST = [(-0.045, 0.0270, 0.0360, 0.000, 2.0), (0.000, 0.0255, 0.0335, 0.000, 2.0), (0.030, 0.0205, 0.0400, 0.001, 2.2),
         (0.065, 0.0182, 0.0465, 0.001, 2.5), (0.092, 0.0145, 0.0470, 0.000, 2.6)]
THUMB = [(-0.003, -0.030, 0.026), (-0.007, -0.050, 0.047), (-0.011, -0.075, 0.063), (-0.014, -0.097, 0.069)]


def finger_line(i):
    z, n, a, b = FINGERS[i]
    k = np.array([0.001, -KNUCKLE, z])
    pts = [k, k + [-0.0035, -0.048, z * SPREAD * 0.5], k + [-0.0150, -n + b, z * SPREAD]]
    return curve(pts, 12), a, b


def volumes():
    palm = union(0.022, Stack(WRIST, sign=-1.0),
                 ellipsoid((-0.007, -0.048, 0.031), (0.0190, 0.036, 0.020)),
                 ellipsoid((-0.006, -0.055, -0.030), (0.0160, 0.040, 0.016)))
    fingers = []
    for i in range(4):
        line, a, b = finger_line(i)
        fingers.append(path(line, np.linspace(a, b, len(line))))
    line = curve(THUMB, 10)
    thumb = path(line, np.linspace(0.0178, 0.0124, len(line)))
    return palm, fingers, thumb


def ring(centre, along, r, angles):
    along = along / np.linalg.norm(along)
    x = np.array([1.0, 0, 0]) - along * along[0]
    x /= np.linalg.norm(x)
    z = np.cross(x, along)
    if z[2] < 0:
        z = -z
    return np.array([centre + r * (np.cos(a) * x + np.sin(a) * z) for a in angles])


def left(bare=0.0, segments=10):
    """Vertices, triangles, normals, weights in the rest pose. bare: metres of forearm skin above the wrist."""
    palm, fingers, thumb = volumes()
    whole = union(0.010, palm, union(0.002, *fingers), thumb)
    v, t, fixed, vol = [], [], [], []

    def put(points, volume):
        i = len(v)
        for p in points:
            v.append(np.asarray(p, float))
            vol.append(volume)
        return list(range(i, i + len(points)))

    def quad(a, b, c, d):
        t.extend([(a, b, c), (a, c, d)])

    # palm: rows of 9 on the back and 9 inside
    rows = []
    for y in ROWS:
        f = np.interp(y, [-0.012, 0.016, 0.042, 0.068, KNUCKLE], [0.72, 0.74, 0.90, 0.985, 1.0])
        back = put([(0.030, -y, z * f) for z in COLUMNS], whole if y < KNUCKLE else palm)
        front = put([(-0.030, -y, z * f) for z in COLUMNS], whole if y < KNUCKLE else palm)
        rows.append((back, front))
    p = np.array(v)
    # drop the rows onto the palm: straight in for the middle, towards the axis at the rims
    f = union(0.022, Stack(WRIST, sign=-1.0))
    for back, front in rows:
        for side, s in ((back, 1), (front, -1)):
            for c, i in enumerate(side):
                q = p[i].copy()
                rim = c in (0, 8)
                aim = np.array([0.0, q[1], q[2] * (0.80 if rim else 0.97)])
                a, b = 0.0, 1.0
                q[0] = s * 0.034 if not rim else s * 0.018
                for _ in range(30):
                    m = (a + b) / 2
                    x = aim + (q - aim) * m
                    if f(x[None])[0] < 0:
                        a = m
                    else:
                        b = m
                v[i] = aim + (q - aim) * (a + b) / 2
    for (b0, f0), (b1, f1) in zip(rows[:-1], rows[1:]):
        k = rows.index((b0, f0))
        for c in range(8):
            quad(b0[c + 1], b0[c], b1[c], b1[c + 1])
            quad(f0[c], f0[c + 1], f1[c + 1], f1[c])
        quad(b0[8], b1[8], f1[8], f0[8])
        if k not in (1, 2):
            quad(b0[0], f0[0], f1[0], b1[0])
    # fingers
    back, front = rows[-1]
    hexagon = np.radians([60, 0, -60, -120, 180, 120])
    for i in range(4):
        line, a, b = finger_line(i)
        seg = np.linalg.norm(np.diff(line, axis=0), axis=1)
        s = np.concatenate([[0], np.cumsum(seg)])
        length = s[-1]
        c = 2 * i
        loop = [back[c], back[c + 1], back[c + 2], front[c + 2], front[c + 1], front[c]]
        for d, r in ((0.0400, 1.0), (0.0575, 1.0), (length - 0.001, 0.93), (length + b * 0.78, 0.55)):
            at = np.array([np.interp(d, s, line[:, k]) for k in range(3)])
            if d > length:
                at = line[-1] + (line[-1] - line[-4]) / np.linalg.norm(line[-1] - line[-4]) * (d - length)
            u = np.clip(d / length, 0, 1)
            j = min(np.searchsorted(s, min(d, length - 1e-4)), len(line) - 1)
            new = put(ring(at, line[j] - line[j - 1], (a + (b - a) * u) * r, hexagon), fingers[i])
            for k in range(6):
                quad(loop[(k + 1) % 6], loop[k], new[k], new[(k + 1) % 6])
            loop = new
        quad(loop[1], loop[0], loop[5], loop[2])
        quad(loop[2], loop[5], loop[4], loop[3])
    # thumb grows out of the side
    line = curve(THUMB, 10)
    loop = [rows[1][0][0], rows[2][0][0], rows[3][0][0], rows[3][1][0], rows[2][1][0], rows[1][1][0]]
    seg = np.linalg.norm(np.diff(line, axis=0), axis=1)
    s = np.concatenate([[0], np.cumsum(seg)])
    last = None
    for d, r in ((0.034, 1.02), (0.054, 1.0), (s[-1] - 0.001, 0.95), (s[-1] + 0.0090, 0.56)):
        at = np.array([np.interp(d, s, line[:, k]) for k in range(3)])
        j = min(np.searchsorted(s, min(d, s[-1] - 1e-4)), len(line) - 1)
        way = line[j] - line[j - 1]
        if d > s[-1]:
            at = line[-1] + way / np.linalg.norm(way) * (d - s[-1])
        way = way / np.linalg.norm(way)
        x = np.array([1.0, 0, 0]) - way * way[0]
        x /= np.linalg.norm(x)
        out = np.cross(way, x)
        if out[2] < 0:
            out = -out
        rad = (0.0178 + (0.0124 - 0.0178) * min(d / s[-1], 1)) * r
        ang = np.radians([55, 0, -55, -125, 180, 125])
        new = put([at + rad * (np.cos(q) * x + np.sin(q) * out) for q in ang], thumb)
        for k in range(6):
            quad(loop[(k + 1) % 6], loop[k], new[k], new[(k + 1) % 6])
        loop = new
    quad(loop[1], loop[0], loop[5], loop[2])
    quad(loop[2], loop[5], loop[4], loop[3])
    tris = np.array(t)
    p = np.array(v)
    # settle, relax a little along the surface, settle again
    ring_of = [set() for _ in p]
    for a, b, c in tris:
        ring_of[a].update((b, c))
        ring_of[b].update((a, c))
        ring_of[c].update((a, b))
    border = set(rows[0][0] + rows[0][1])
    p = settle(whole, p, (), 3, 0.006)
    move = [i for i in range(len(p)) if i not in border and i < len(rows) * 18]
    for _ in range(3):
        q = p.copy()
        for i in move:
            q[i] = p[i] * 0.6 + 0.4 * np.mean([p[j] for j in ring_of[i]], 0)
        p = settle(whole, q, (), 2, 0.006)
    n = np.zeros_like(p)
    c = np.cross(p[tris[:, 1]] - p[tris[:, 0]], p[tris[:, 2]] - p[tris[:, 0]])
    for k in range(3):
        np.add.at(n, tris[:, k], c)
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    g = np.zeros_like(p)
    for f in {id(x): x for x in vol}.values():
        k = [i for i, x in enumerate(vol) if x is f]
        g[k] = gradient(f, p[k], 1e-3)[0]
    n = n * 0.5 + g * 0.5
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    # forearm
    if bare:
        arm = Stack([(a - body.WRIST, b, c, d, 2.0) for a, b, c, d in body.ARM_ROWS], sign=-1.0)
        joined = union(0.012, arm, Stack(WRIST, sign=-1.0))
        old = rows[0][0] + rows[0][1][::-1]
        ang = [np.arctan2(p[i][2], p[i][0]) for i in old]
        k = segments
        bend = body.LOWER
        steps = [h for h in (0.042, 0.112, 0.176, bend - 0.028, bend + 0.002, bend + 0.026) if h < bare - 0.012] + [bare]
        extra, prev = [], None
        base = len(p)
        for h in steps:
            pts = []
            for m in range(k):
                a = np.pi - 2 * np.pi * m / k
                pts.append([0.05 * np.cos(a), h, 0.05 * np.sin(a)])
            pts = np.array(pts)
            lo, hi = np.zeros(k), np.ones(k)
            for _ in range(30):
                mid = (lo + hi) / 2
                x = pts * np.stack([mid, np.ones(k), mid], 1)
                inside = joined(x) < 0
                lo, hi = np.where(inside, mid, lo), np.where(inside, hi, mid)
            pts = pts * np.stack([lo, np.ones(k), lo], 1)
            now = list(range(base + len(extra) * k, base + (len(extra) + 1) * k))
            extra.append(pts)
            if prev is not None:
                for m in range(k):
                    a, b, c, d = prev[m], prev[(m + 1) % k], now[(m + 1) % k], now[m]
                    t.extend([(a, d, c), (a, c, b)])
            else:
                first = now
            prev = now
        q = np.concatenate(extra)
        # sew the 18 points of the wrist to the ring above
        up = np.array([np.pi - 2 * np.pi * m / k for m in range(k)])
        order = sorted(range(18), key=lambda i: -((ang[i] - np.pi + 1e-6) % (2 * np.pi)))
        low = [old[i] for i in order]
        la = [((ang[i] - np.pi + 1e-6) % (2 * np.pi)) for i in order]
        ua = [((a - np.pi + 1e-6) % (2 * np.pi)) for a in up]
        ua = [x if x > 1e-3 else 2 * np.pi for x in ua]
        i = j = 0
        while i < 18 or j < k:
            a, b = low[i % 18], first[j % k]
            nl = la[(i + 1) % 18] - (2 * np.pi if i + 1 >= 18 else 0) if i < 18 else -1e9
            nu = ua[(j + 1) % k] - (2 * np.pi if j + 1 >= k else 0) if j < k else -1e9
            if nl >= nu:
                t.append((a, b, low[(i + 1) % 18]))
                i += 1
            else:
                t.append((a, b, first[(j + 1) % k]))
                j += 1
        g, _ = gradient(joined, q)
        p, n = np.concatenate([p, q]), np.concatenate([n, g])
        tris = np.array(t)
        a = p[tris]
        c = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0])
        wrong = np.sum(c * n[tris].mean(1), 1) < 0
        tris[wrong] = tris[wrong][:, ::-1]
    world = body.AT['hand_l'] + p @ body.ARM.T
    w = weights.hand_weights(world)
    if bare:
        s = -p[:, 1] < -0.03
        w[s] = weights.field(world[s])
    return world, tris, n @ body.ARM.T, w


def light(bare=0.0, sides=6):
    """The hand of somebody far away: a loosely closed mitten with a thumb. The fingers of the clips do not move it."""
    palm, _, _ = volumes()
    arm = Stack([(a - body.WRIST, b, c, d, 2.0) for a, b, c, d in body.ARM_ROWS], sign=-1.0)
    near = union(0.012, arm, Stack(WRIST, sign=-1.0))
    a = np.radians([90, 150, 210, 270, 330, 30])[:sides]
    way = np.stack([np.cos(a), np.zeros(sides), np.sin(a)], 1)
    rows = []
    for h in [x for x in (bare, body.LOWER, 0.12) if 0.03 < x <= bare] + [0.0]:
        lo, hi = np.zeros(sides), np.full(sides, 0.1)
        for _ in range(24):
            m = (lo + hi) / 2
            d = near(np.array([0, h, 0.0]) + way * m[:, None])
            lo, hi = np.where(d < 0, m, lo), np.where(d < 0, hi, m)
        rows.append(np.array([0, h, 0.0]) + way * lo[:, None])
    for (x, y, z), half, deep in (((0.000, -0.050, 0.002), 0.020, 0.043), ((-0.002, -0.096, 0.000), 0.0155, 0.047), ((-0.014, -0.140, -0.001), 0.0135, 0.044), ((-0.034, -0.166, -0.002), 0.011, 0.036)):
        rows.append(np.array([x, y, z]) + way * [half, 0, deep] + np.outer(way[:, 0], [0, 0.35 * half * (y < -0.15), 0]))
    v = np.concatenate(rows)
    k = np.arange(sides)
    j = (k + 1) % sides
    t = [np.stack(q, 1) for r in range(0, len(v) - sides, sides) for q in ((r + k, r + j, r + sides + j), (r + k, r + sides + j, r + sides + k))]
    e = len(v) - sides
    t.append(np.array([(e, e + i, e + i + 1) for i in range(1, sides - 1)]))
    # the thumb has three sides and a point
    line = curve(THUMB, 10)
    b, three = len(v), np.radians([0, 120, 240])
    v = np.concatenate([v] + [ring(line[i], line[min(i + 1, 9)] - line[i - 1], r, three) for i, r in ((1, 0.021), (6, 0.0185))] + [[line[-1] + (line[-1] - line[-3]) * 0.25]])
    thumb = np.array([q for i in range(3) for m in [(i + 1) % 3] for q in ((b + i, b + m, b + 3 + m), (b + i, b + 3 + m, b + 3 + i), (b + 3 + i, b + 3 + m, b + 6))])
    x = v[thumb]
    if np.sum(np.cross(x[:, 1] - x[:, 0], x[:, 2] - x[:, 0]) * (x.mean(1) - v[b:].mean(0))) < 0:
        thumb = thumb[:, ::-1]
    t = np.concatenate(t + [thumb])
    n = np.zeros_like(v)
    c = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    for q in range(3):
        np.add.at(n, t[:, q], c)
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    world = body.AT['hand_l'] + v @ body.ARM.T
    w = weights.hand_weights(world)
    if bare:
        s = v[:, 1] > 0.03
        w[s] = weights.field(world[s])
    return world, t, n @ body.ARM.T, w


def warmth(world):
    """Rosy knuckles and fingertips."""
    p = (world - body.AT['hand_l']) @ body.ARM
    w = np.zeros(len(p))
    for i in range(4):
        line, a, b = finger_line(i)
        for q, s, k in ((line[0] + [0.012, 0, 0], 0.010, 0.55), (line[-1], 0.012, 0.6), (line[len(line) // 2] + [0.01, 0, 0], 0.008, 0.3)):
            w = np.maximum(w, k * np.exp(-0.5 * np.sum(((p - q) / s) ** 2, 1)))
    w = np.maximum(w, 0.55 * np.exp(-0.5 * np.sum(((p - np.array(THUMB[-1])) / 0.014) ** 2, 1)))
    return w
