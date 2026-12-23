"""Skin over the volumes of form.py, its edges laid by hand: rings around every joint, so that fingers bend like fingers.

The palm is a flat tube of 36 columns: 17 on the back, 17 inside, one on each side. Where it ends, every finger takes four
columns above and four below and goes on as a tube of twelve. The thumb grows out of a hole in the side."""
import numpy as np

from bones import BY_NAME, FINGERS, HELPERS, J, KNUCKLES, NAMES, ROUND
from form import DIGITS, PALM, WEB, Trunk, bump, fingers, hand, lines
from volume import gradient, settle, smin

AROUND = 12
#: angles of the points of a finger ring: 180 is the side of the thumb, 90 the back
ANGLES = np.radians([180, 150, 120, 90, 60, 30, 0, -30, -60, -90, -120, -150])
TRUNK = Trunk()


def ramp(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Net:
    """Points with the volume they belong to, and triangles."""

    def __init__(self):
        self.p, self.t, self.of, self.w = [], [], [], []

    def add(self, points, of, weights):
        first = len(self.p)
        for q, w in zip(points, weights):
            self.p.append(np.asarray(q, float))
            self.of.append(of)
            self.w.append(w)
        return list(range(first, first + len(points)))

    def quad(self, a, b, c, d):
        """Seen from outside in the order a, b, c, d against the clock. The shorter diagonal is taken later."""
        self.t.append((a, b, c, d))

    def join(self, one, two, closed=True):
        """A band between two rings of the same number of points."""
        n = len(one)
        for i in range(n if closed else n - 1):
            k = (i + 1) % n
            self.quad(one[i], one[k], two[k], two[i])

    def triangles(self, p, n):
        """Cuts the quads where both halves look outwards, and otherwise where the cut is shorter."""
        def look(*t):
            a, b, c = t
            return float(np.cross(p[b] - p[a], p[c] - p[a]) @ (n[a] + n[b] + n[c]))
        out = []
        for q in self.t:
            if len(q) == 3:
                out.append(q)
                continue
            a, b, c, d = q
            one, two = [(a, b, c), (a, c, d)], [(a, b, d), (b, c, d)]
            worst = [min(look(*t) for t in x) for x in (one, two)]
            short = np.sum((p[a] - p[c]) ** 2) <= np.sum((p[b] - p[d]) ** 2)
            out += one if (worst[0] > 0) > (worst[1] > 0) else two if (worst[1] > 0) > (worst[0] > 0) else one if short else two
        return np.array(out)


def share(**names):
    w = np.zeros(len(NAMES))
    for n, x in names.items():
        w[J[n]] += x
    return w


def bend(s, names, joints, wide):
    """Weights along a finger: bone, helper at the joint, next bone. joints: places of the joints, wide: half the zone."""
    w = np.zeros(len(NAMES))
    k = 0
    while k < len(joints) and s > joints[k] + wide[k]:
        k += 1
    if k == len(joints) or s <= joints[k] - wide[k]:
        w[J[names[2 * k]]] = 1
        return w
    x = (s - joints[k]) / wide[k]
    mid = 1 - ramp(abs(x), 0.12, 1.0)
    w[J[names[2 * k + 1]]] = mid
    w[J[names[2 * k if x < 0 else 2 * k + 2]]] += 1 - mid
    return w


UP = {'index': 'hand', 'middle': 'hand', 'ring': 'palm_ring', 'little': 'palm_little', 'thumb': 'hand'}


def finger_weights(name, s):
    d = DIGITS[name]
    r = ROUND[name]
    names = [UP[name], f'{name}_a', f'{name}_1', f'{name}_b', f'{name}_2', f'{name}_c', f'{name}_3']
    return bend(s, names, d.joints[:3], (r[0] * 1.45, r[2] * 1.05, r[4] * 1.0))


def ring(d, s, angles=ANGLES, skew=0.0):
    """A ring of points around a finger. skew moves the side of the little finger forwards along it."""
    s = s + skew * np.cos(angles)
    c, way, up = d.at(s)
    side = np.cross(way, up)
    y, x = np.sin(angles), np.cos(angles)
    r = d.thick(s, y, x)
    return c + (side * x[:, None] + up * y[:, None]) * r[:, None]


def tip(net, d, last, weights):
    """Closes the end of a finger with two smaller rings and a point. Returns the rings."""
    centre = d.end - d.tip * 0.98
    rings = [last]
    c, way, up = d.at(np.array([centre]))
    side = np.cross(way, up)
    for a in (35, 65):
        a = np.radians(a)
        y, x = np.sin(ANGLES), np.cos(ANGLES)
        r = d.tip * np.cos(a)
        pts = c + way * d.tip * 0.95 * np.sin(a) + (side * x[:, None] + up * y[:, None]) * r
        rings.append(net.add(pts, d.name, [weights] * AROUND))
        net.join(rings[-2], rings[-1])
    top = net.add(c + way * d.tip * 0.97, d.name, [weights])[0]
    e = rings[-1]
    net.t += [(top, e[i], e[(i + 1) % AROUND]) for i in range(AROUND)]
    return [*rings, [top]]


def places(name):
    """Where the rings of a finger lie, as lengths from the knuckle."""
    d = DIGITS[name]
    r = ROUND[name] if name != 'thumb' else (0, 0, 0.0143, 0, 0.0130, 0)
    j1, j2, end = d.joints[1:]
    a, b = r[2], r[4]
    out = [j1 - a * 1.0, j1 - a * 0.46, j1, j1 + a * 0.46, j1 + a * 1.0]
    if j2 - b * 0.9 - out[-1] > 0.012:
        out.append((out[-1] + j2 - b * 0.9) / 2)
    return out + [j2 - b * 0.9, j2 - b * 0.42, j2, j2 + b * 0.42, j2 + b * 0.95, d.end - d.tip * 0.98]


def grow_finger(net, name, loop, first):
    d = DIGITS[name]
    rings = [loop]
    for k, s in enumerate([first, *places(name)]):
        skew = {'little': (-0.0035, -0.0012), 'index': (0.0015, 0.0)}.get(name, (0.0, 0.0))
        rings.append(net.add(ring(d, s, skew=skew[k] if k < 2 else 0.0), name, [finger_weights(name, s) if name != 'thumb' else thumb_weights(s)] * AROUND))
        net.join(rings[-2], rings[-1])
    return rings + tip(net, d, rings[-1], share(**{f'{name}_3': 1}))[1:]


def thumb_weights(s):
    j = DIGITS['thumb'].joints
    names = ['hand', 'thumb_a', 'thumb_1', 'thumb_b', 'thumb_2', 'thumb_c', 'thumb_3']
    return bend(s, names, j[:3], (0.024, 0.0150, 0.0135))


def palm_weights(p, normal):
    """The palm: the hand itself, its outer bones, the knuckles, and the ball of the thumb. A field over space."""
    out = np.zeros((len(p), len(NAMES)))
    left = np.ones(len(p))
    # the wrist
    z = p[:, 2]
    arm = ramp(z, -0.019, 0.021)
    mid = 1 - np.abs(2 * arm - 1)
    out[:, J['wrist']] = mid
    lower = np.clip(2 * arm - 1, 0, 1)
    twist = ramp(z, 0.03, FORE_MID)
    turn = ramp(z, FORE_MID, 0.215)
    out[:, J['fore_end']] = lower * (1 - twist)
    out[:, J['fore_mid']] = lower * (twist - turn)
    out[:, J['fore']] = lower * turn
    left = 1 - mid - lower
    # the thumb: along its first bone, and less the further away from it
    d = DIGITS['thumb']
    s, _, _, off = d.split(p)
    far = np.sqrt(np.sum(off * off, 1))
    along = ramp(s, -0.010, 0.030)
    near = 1 - ramp(far, 0.0175, 0.0390)
    t = left * along * near
    tip_side = t * ramp(s, d.joints[1] - 0.0145, d.joints[1] + 0.004)
    out[:, J['thumb_b']] += tip_side * 0.8
    out[:, J['thumb_1']] += (t - tip_side * 0.8) * ramp(along, 0.0, 0.9)
    out[:, J['thumb_a']] += (t - tip_side * 0.8) * (1 - ramp(along, 0.0, 0.9))
    left = left - t
    # each finger moves the skin around its knuckle; between two fingers both do
    x = p[:, 0]
    own = np.zeros((len(p), 4))
    length = np.zeros((len(p), 4))
    for i, n in enumerate(FINGERS):
        at, turned = BY_NAME[f'{n}_1'].at, BY_NAME[f'{n}_1'].turn
        q = (p - at) @ turned
        length[:, i] = -q[:, 2]
        own[:, i] = np.exp(-0.5 * (q[:, 0] / 0.0072) ** 2)
    own /= np.maximum(own.sum(1, keepdims=True), 1e-9)
    for i, n in enumerate(FINGERS):
        r = ROUND[n][0]
        u = length[:, i]
        begins, ends = -r * 1.15, r * 1.75
        k = (u - begins) / (ends - begins)
        one, half = ramp(k, 0.50, 1.0), 1 - np.abs(2 * ramp(k, 0, 1) - 1)
        half = np.minimum(half, 1 - one)
        out[:, J[f'{n}_1']] += left * own[:, i] * one
        out[:, J[f'{n}_a']] += left * own[:, i] * half
        rest = left * own[:, i] * np.clip(1 - one - half, 0, 1)
        out[:, J['hand']] += rest
    # what is left of the hand goes to its outer bones towards the little finger
    rest = out[:, J['hand']].copy()
    deep = ramp(-z, 0.020, 0.075)
    little = ramp(x, 0.013, 0.036) * deep
    third = ramp(x, -0.004, 0.012) * deep * (1 - little)
    out[:, J['palm_little']] += rest * little
    out[:, J['palm_ring']] += rest * third
    out[:, J['hand']] = rest * (1 - little - third)
    return out / out.sum(1, keepdims=True)


FORE_MID = 0.120


def columns():
    """Place of every column of the palm across the knuckles, back row then the same for the inside."""
    k = [np.array(KNUCKLES[n][0]) for n in FINGERS]
    r = [ROUND[n][0] for n in FINGERS]
    x = [k[0][0] - r[0] * 0.80]
    for i in range(4):
        x += [k[i][0] - r[i] * 0.46, k[i][0], k[i][0] + r[i] * 0.46]
        x.append((k[i][0] + r[i] + k[i + 1][0] - r[i + 1]) / 2 if i < 3 else k[3][0] + r[3] * 0.80)
    return np.array(x)


def surface(p, back, f):
    """Drops points onto the volume straight from above or below."""
    s = np.where(back, 1.0, -1.0)
    a, b = np.zeros(len(p)), np.full(len(p), 0.07)
    base = TRUNK.row(p[:, 2])[3]
    for _ in range(26):
        m = (a + b) / 2
        q = p.copy()
        q[:, 1] = base + s * m
        inside = f(q) < 0
        a, b = np.where(inside, m, a), np.where(inside, b, m)
    q = p.copy()
    q[:, 1] = base + s * a
    return q


def build(sleeve_at):
    """Points, triangles, normals, weights, and for every point the finger it belongs to (or 'palm')."""
    net = Net()
    X = columns()
    kz = np.interp(X, [KNUCKLES[n][0][0] for n in FINGERS], [KNUCKLES[n][0][2] for n in FINGERS])
    kz[X > 0.0327] += 0.10 * (X[X > 0.0327] - 0.0327)
    r = 0.0124
    #: rings of the palm from the fingers to the wrist: place behind the knuckles, and how much they follow them
    back = [(-1.62 * r, 1), (-0.80 * r, 1), (0.0, 1), (0.95 * r, 1), (0.0285, 0.9), (0.0445, 0.7), (0.0620, 0.45), (0.0790, 0.15)]
    zero = [0, 0, 0, 0, -0.0935 + 0.0285, -0.0935 + 0.0445, -0.0935 + 0.0620, -0.0935 + 0.0790]
    f_web = lambda p: smin(PALM(p), fingers(p), 0.010)
    rows = []
    for k, ((dz, follow), flat) in enumerate(zip(back, zero)):
        z = (kz + dz) * follow + (flat if k > 3 else 0) * (1 - follow)
        half = np.array([f(np.clip(z, -0.093, 0.5)) for f in TRUNK.fit[:3]])
        edge = np.max(np.abs(X))
        x = X.copy()
        if k > 3:
            # towards the wrist the columns come closer together
            a, _, cx = half
            x = cx + X / edge * a * 0.93
        points_back = surface(np.stack([x, 0 * x, z], 1), np.ones(17, bool), f_web)
        points_in = surface(np.stack([x, 0 * x, z - (0.0045 if k == 0 else 0)], 1), np.zeros(17, bool), f_web)
        rows.append((points_back, points_in))
    rings = []
    for k, (a, b) in enumerate(rows):
        one = net.add(a, 'palm', [None] * 17)
        two = net.add(b, 'palm', [None] * 17)
        left, right = (a[0] + b[0]) / 2, (a[16] + b[16]) / 2
        left = left + [-0.0050, 0, 0]
        right = right + [0.0045, 0, 0]
        s = net.add([left, right], 'palm', [None] * 2)
        rings.append([s[0], *one, s[1], *two[::-1]])
    # thumb: three columns and three bands are left out
    hole_columns = (1, 0, 35, 34)
    for k in range(len(rings) - 1):
        for i in range(36):
            j = (i + 1) % 36
            if k in (4, 5, 6) and i in (34, 35, 0):
                continue
            net.quad(rings[k + 1][i], rings[k + 1][j], rings[k][j], rings[k][i])
    # webs, and the four fingers
    web = rings[0]
    one, two = web[1:18], web[19:36][::-1]
    mids = [web[0]]
    for i in range(1, 4):
        a, b = net.p[one[4 * i]], net.p[two[4 * i]]
        m = net.add([(a + b) / 2 + [0, 0, -0.0035]], 'palm', [None])[0]
        mids.append(m)
    mids.append(web[18])
    digits = {}
    for i, n in enumerate(FINGERS):
        c = 4 * i
        loop = [mids[i], one[c], one[c + 1], one[c + 2], one[c + 3], one[c + 4], mids[i + 1], two[c + 4], two[c + 3], two[c + 2], two[c + 1], two[c]]
        digits[n] = grow_finger(net, n, loop, DIGITS[n].joints[1] - ROUND[n][2] * 1.0 - 0.0075)
    # the thumb
    grid = [[rings[k][c] for c in hole_columns] for k in (4, 5, 6, 7)]
    loop = [grid[3][0], grid[2][0], grid[1][0], grid[0][0], grid[0][1], grid[0][2], grid[0][3], grid[1][3], grid[2][3], grid[3][3], grid[3][2], grid[3][1]]
    digits['thumb'] = grow_thumb(net, loop)
    # wrist and forearm: from 36 columns to 18
    wrist = rings[-1]
    arm = [wrist]
    n = 18
    ang = np.array([np.pi - 2 * np.pi * k / n for k in range(n)])
    for z in (0.0080, 0.0180, 0.0300, 0.0460, 0.0700, 0.1050, 0.1450, sleeve_at):
        a, b, cx, cy, _ = TRUNK.row(np.full(n, z))
        pts = np.stack([cx + a * np.cos(ang), cy + b * np.sin(ang), np.full(n, z)], 1)
        arm.append(net.add(pts, 'palm', [None] * n))
        if len(arm) == 2:
            for i in range(18):
                a0, a1, a2 = wrist[2 * i], wrist[(2 * i + 1) % 36], wrist[(2 * i + 2) % 36]
                b0, b1 = arm[1][i], arm[1][(i + 1) % n]
                net.t += [(b0, a1, a0), (b0, b1, a1), (b1, a2, a1)]
        else:
            for i in range(n):
                j = (i + 1) % n
                net.quad(arm[-1][i], arm[-1][j], arm[-2][j], arm[-2][i])
    return finish(net, digits, rings, arm)


def grow_thumb(net, loop):
    d = DIGITS['thumb']
    # start the ring at the point of the loop that lies nearest to its first point
    j1 = d.joints[1]
    first = j1 - 0.0050
    pts = ring(d, first, skew=0.0080)
    best = min(range(12), key=lambda k: sum(np.sum((net.p[loop[(i + k) % 12]] - pts[i]) ** 2) for i in range(12)))
    other = min(range(12), key=lambda k: sum(np.sum((net.p[loop[(k - i) % 12]] - pts[i]) ** 2) for i in range(12)))
    ways = [[loop[(i + best) % 12] for i in range(12)], [loop[(other - i) % 12] for i in range(12)]]
    cost = [sum(np.sum((net.p[w[i]] - pts[i]) ** 2) for i in range(12)) for w in ways]
    loop = ways[int(np.argmin(cost))]
    rings = [loop]
    for s, skew in zip([first, *places('thumb')[3:]], (0.0080, 0.0055, 0.0020, *[0.0] * 20)):
        rings.append(net.add(ring(d, s, skew=skew), 'thumb', [thumb_weights(s)] * 12))
        net.join(rings[-2], rings[-1])
    return rings + tip(net, d, rings[-1], share(thumb_3=1))[1:]


def finish(net, digits, rings, arm):
    palm = [i for i in range(len(net.p)) if net.of[i] == 'palm']
    p = np.array(net.p)
    soft = lambda q: smin(smin(PALM(q), fingers(q), 0.010), DIGITS['thumb'](q), WEB)
    tube = np.array([i for r in arm[1:] for i in r])                    # the wrist keeps its rings
    near = [set() for _ in p]
    for q in net.t:
        for a, b in zip(q, (*q[1:], q[0])):
            near[a].add(b)
            near[b].add(a)
    border = set(arm[-1])
    keep = set(rings[2][1:18]) | set(rings[1][1:18])                  # rings on top of the knuckles
    move = np.array([i for i in palm if i not in border and near[i]])
    first = [r[1] for r in digits.values()]                            # first own ring of every finger
    also = np.array([i for r in first for i in r])
    p[move] = settle(soft, p[move], (), 4, 0.006)
    for step in range(14):
        q = p.copy()
        for i in np.concatenate([move, also]):
            k = 0.12 if i in keep else 0.30 if i in also else 0.45
            q[i] = p[i] * (1 - k) + k * np.mean([p[j] for j in near[i]], 0)
        q[tube, 2] = p[tube, 2]
        every = np.concatenate([move, also])
        p[every] = settle(soft, q[every], (), 2, 0.006)
    # what lies on a finger alone follows its own form, which is known exactly
    normal = np.zeros_like(p)
    normal[:], _ = gradient(soft, p, 6e-4)
    for name, d in digits.items():
        ids = np.unique([i for r in d[2:] for i in r])
        p[ids] = settle(soft, p[ids], (), 3, 0.003)
        normal[ids], _ = gradient(soft, p[ids], 4e-4)
    t = net.triangles(p, normal)
    face = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
    wrong = np.sum(face * normal[t].sum(1), 1) < 0
    flat = np.zeros_like(p)
    for k in range(3):
        np.add.at(flat, t[:, k], face)
    flat /= np.maximum(np.linalg.norm(flat, axis=1, keepdims=True), 1e-12)
    normal = normal * 0.72 + flat * 0.28
    normal /= np.linalg.norm(normal, axis=1, keepdims=True)
    w = np.zeros((len(p), len(NAMES)))
    ids = [i for i, x in enumerate(net.w) if x is None]
    w[ids] = palm_weights(p[ids], normal[ids])
    for i, x in enumerate(net.w):
        if x is not None:
            w[i] = x
    return p, t, normal, w, net.of, digits, wrong


__all__ = ['ANGLES', 'HELPERS', 'build', 'bump', 'hand', 'lines', 'ramp', 'ring']
