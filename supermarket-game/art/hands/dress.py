"""What belongs to the hand besides skin: nails, a rolled sleeve, an old watch on the left, the string of an apron on the right."""
import numpy as np

from bones import FINGERS, FORE, J, NAMES
from form import DIGITS, PALM, bump
from part import Part, facing, grid, rigid, smooth_normals
from skin import TRUNK, palm_weights, ramp


def reach(p, t, origin, way):
    """How far a ray from inside goes until it leaves the mesh. One ray per row."""
    a, b, c = p[t[:, 0]], p[t[:, 1]], p[t[:, 2]]
    e1, e2 = b - a, c - a
    out = np.zeros(len(origin))
    for i, (o, d) in enumerate(zip(origin, way)):
        h = np.cross(d, e2)
        k = np.sum(e1 * h, 1)
        k = np.where(np.abs(k) < 1e-18, 1e-18, k)
        s = o - a
        u = np.sum(s * h, 1) / k
        q = np.cross(s, e1)
        v = (q @ d) / k
        far = np.sum(e2 * q, 1) / k
        on = (u > -1e-4) & (v > -1e-4) & (u + v < 1 + 1e-4) & (far > 0)
        out[i] = far[on].min() if on.any() else 0
    return out


def nail(name, p, t):
    """A curved plate on the skin (p, t): framed by a fold at the sides and behind, its free edge just over the tip."""
    d = DIGITS[name]
    k = d.size
    thumb = name == 'thumb'
    begin, end = d.end - (0.0158 if thumb else 0.0134) * k, d.end - 0.0004 * k
    wide = np.radians(60 if thumb else 56)
    rows = np.array([0.0, 0.05, 0.22, 0.50, 0.80, 0.90, 1.0, 1.0])
    across = np.array([-1, -0.88, -0.45, 0, 0.45, 0.88, 1])
    v, x = np.repeat(rows, 7), np.tile(across, len(rows))
    s = begin + (end - begin) * v
    # round behind, a little round in front
    s = s + x * x * np.where(v < 0.5, 0.0024 * (1 - 2 * v), -0.0022 * (2 * v - 1)) * k
    c, way, up = d.at(s)
    side = np.cross(way, up)
    a = x * wide * (0.94 + 0.06 * np.sin(np.pi * v))
    out = side * np.sin(a)[:, None] + up * np.cos(a)[:, None]
    # seen from the last joint, so that the end does not follow the round tip down
    r = reach(p, t, c, out)
    flat = np.array([r[(v == q) & (x == u)][0] for q, u in zip(np.minimum(v, 0.5), x)])
    r = np.where(v > 0.5, np.maximum(r, flat - 0.0016 * k * (np.clip(v - 0.5, 0, 1) * 2) ** 2), r)
    rim = (np.abs(x) > 0.99) | (v == 0)
    lift = np.where(rim, 0.00012, 0.00062) + 0.0002 * np.cos(x * 1.3) * ~rim
    last = np.arange(len(v)) >= 7 * (len(rows) - 1)
    lift = np.where(last, lift - 0.0011, lift)
    q = c + out * (r + lift * k)[:, None]
    tri = grid(q.reshape(len(rows), 7, 3))
    n, _ = smooth_normals(q, tri)
    n = np.where(np.sum(n * out, 1, keepdims=True) < 0, -n, n)
    n = n * 0.6 + out * 0.4
    n[last] = way[last] * 0.8 + out[last] * 0.2
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    #: 0 the ink of the nail, 1 pale: the half moon behind and the free edge
    pale = np.select([v < 0.02, v < 0.1, v < 0.3, v < 0.82, v < 0.92], [0.42, 0.72, 0.46, 0.30, 0.86], 1.0)
    pale = np.where(v < 0.3, 0.30 + (pale - 0.30) * (1 - x * x * 0.9), pale)
    dark = np.where(rim, 0.42, np.where(np.abs(x) > 0.8, 0.86, np.where(v < 0.1, 0.8, 1.0)))
    dark = np.where(last, 0.6, dark)
    return Part(q, facing(q, tri, n), n, rigid(len(q), f'{name}_3'), 'nail', slot=2, uv=np.stack([pale, 0 * pale], 1), shade=dark, who=name)


# --- the sleeve ----------------------------------------------------------------------------------------

CUFF = 0.176                    # metres from the wrist to its edge


def arm_weights(p):
    """Cloth over the arm: as the skin below it, and bent at the elbow."""
    w = palm_weights(p, None)
    z = p[:, 2]
    # wide in the crook, narrow over the point of the elbow, which looks down when the palm does
    zone = 0.042 + 0.014 * ramp(p[:, 1], -0.03, 0.03)
    u = np.clip((z - FORE) / zone, -1, 1)
    mid = 1 - ramp(np.abs(u), 0.05, 1.0)
    up = np.where(u > 0, 1 - mid, 0)
    low = 1 - mid - up
    out = w * low[:, None]
    out[:, J['elbow']] += mid
    out[:, J['upper']] += up
    return out


def sleeve(turned=0.0):
    """Turned up twice. turned: another number makes another sleeve."""
    n = 22
    ang = 2 * np.pi * np.arange(n + 1) / n
    #: (place along the arm, distance from the skin, how dark, how worn)
    rows = [(CUFF + 0.030, 0.0012, 0.25, 0), (CUFF + 0.0060, 0.0022, 0.55, 0), (CUFF + 0.0008, 0.0040, 0.9, 0.2), (CUFF, 0.0062, 1, 0.5), (CUFF + 0.0022, 0.0086, 1, 0.4),
            (CUFF + 0.0110, 0.0104, 1, 0), (CUFF + 0.0200, 0.0110, 1, 0), (CUFF + 0.0222, 0.0098, 0.72, 0), (CUFF + 0.0244, 0.0112, 1, 0), (CUFF + 0.0350, 0.0122, 1, 0),
            (CUFF + 0.0440, 0.0116, 1, 0.3), (CUFF + 0.0472, 0.0088, 0.8, 0.1), (CUFF + 0.0480, 0.0052, 0.45, 0),
            (CUFF + 0.0540, 0.0062, 0.85, 0), (FORE - 0.0120, 0.0084, 1, 0), (FORE + 0.0020, 0.0094, 1, 0), (FORE + 0.0170, 0.0098, 1, 0), (FORE + 0.0340, 0.0096, 1, 0),
            (FORE + 0.0600, 0.0100, 1, 0), (FORE + 0.1000, 0.0104, 1, 0), (FORE + 0.1700, 0.0108, 1, 0), (FORE + 0.2300, 0.0110, 1, 0)]
    p = np.zeros((len(rows), n + 1, 3))
    far = 0
    v = np.zeros(len(rows))
    for i, (z, off, _, _) in enumerate(rows):
        roll = 1 - ramp(z, CUFF + 0.030, CUFF + 0.055)
        a, b, cx, cy, _ = TRUNK.row(np.array([z]))
        # nobody rolls a sleeve quite straight, and it hangs a little below the arm
        zz = z + roll * (0.0040 * np.sin(ang + 0.6 + turned) + 0.0016 * np.sin(2 * ang + 1.0 + turned))
        o = off + 0.0016 * (1 - np.sin(ang)) * ramp(off, 0.003, 0.008)
        # folds: soft in the roll, long ones that begin under it, across at the elbow
        o = o + roll * ramp(off, 0.004, 0.009) * 0.0009 * np.sin(3 * ang + 2.1 + 60 * z + turned)
        body = ramp(z, CUFF + 0.050, CUFF + 0.075)
        o = o + body * 0.0024 * np.sin(4 * ang + 1.2 + turned + 34 * z) * (1 - 0.5 * ramp(z, FORE + 0.05, FORE + 0.15))
        o = o + body * 0.0040 * bump(z, FORE, 0.035) * np.sin(ang) * np.cos((z - FORE) * 170)
        p[i] = np.stack([cx + (a + o) * np.cos(ang), cy + (b + o) * np.sin(ang), zz], 1)
        if i:
            far += float(np.linalg.norm(p[i].mean(0) - p[i - 1].mean(0)) + abs(off - rows[i - 1][1]))
        v[i] = far
    t = grid(p)
    q = p.reshape(-1, 3)
    m, _ = smooth_normals(q, t)
    # the first and the last column are the same line
    m = m.reshape(p.shape)
    m[:, 0] = m[:, -1] = m[:, 0] + m[:, -1]
    m = (m / np.linalg.norm(m, axis=2, keepdims=True)).reshape(-1, 3)
    axis = np.stack([0 * q[:, 0], 0 * q[:, 1], q[:, 2]], 1)
    outer = np.arange(len(q)) >= 3 * (n + 1)
    if np.sum((m * (q - axis))[outer]) < 0:
        m = -m
    t = facing(q, t, m)
    uv = np.stack([np.tile(ang / (2 * np.pi) * 0.288, len(rows)), np.repeat(v, n + 1)], 1)
    dark = np.repeat([r[2] for r in rows], n + 1)
    worn = np.repeat([r[3] for r in rows], n + 1)
    return Part(q, t, m, arm_weights(q), 'cotton', slot=1, uv=uv, edge=worn, shade=dark, who='sleeve')


# --- on the wrists ---------------------------------------------------------------------------------------

WATCH = 0.0385


def around(z, off, k, tilt=0.0):
    """A closed line around the wrist: k points, from the back over the thumb side."""
    a = np.pi / 2 + 2 * np.pi * np.arange(k) / k
    zz = z + tilt * np.cos(a)
    w, h, cx, cy, _ = TRUNK.row(zz)
    d = np.stack([np.cos(a) * w, np.sin(a) * h, 0 * a], 1)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    c = np.stack([cx, cy, zz], 1)
    low, high = np.full(k, 0.01), np.full(k, 0.06)
    for _ in range(22):
        m = (low + high) / 2
        inside = PALM(c + d * m[:, None]) < 0
        low, high = np.where(inside, m, low), np.where(inside, high, m)
    r = low
    for _ in range(2):                                 # a strap is stiffer than skin
        r = np.maximum(low, (np.roll(r, 1) + 2 * r + np.roll(r, -1)) / 4)
    p = c + d * (r + off)[:, None]
    way = np.roll(p, -1, 0) - np.roll(p, 1, 0)
    out = np.cross(way, [0, 0, 1.0])
    out *= np.sign(np.sum(out * d, 1))[:, None]
    out[:, 2] = 0
    return p, out


def band(z, half, off, thick, k, mat, joint, tilt=0.0, slot=0, edge=0.0, who='watch'):
    """A flat strap: six points across."""
    line, out = around(z, off, k, tilt)
    out /= np.linalg.norm(out, axis=1, keepdims=True)
    e = np.array([0, 0, 1.0])
    prof = [(-1, 0.1), (-1, 0.75), (-0.82, 1), (0.82, 1), (1, 0.75), (1, 0.1)]
    p = np.stack([line + e * half * x + out * thick * y for x, y in prof], 1)
    p = np.concatenate([p, p[:1]])
    t = grid(p)
    q = p.reshape(-1, 3)
    side = np.array([[-1, 0.0], [-0.9, 0.35], [-0.25, 1], [0.25, 1], [0.9, 0.35], [1, 0.0]])
    m = np.stack([e * x + np.concatenate([out, out[:1]]) * y for x, y in side], 1).reshape(-1, 3)
    m /= np.linalg.norm(m, axis=1, keepdims=True)
    length = np.linalg.norm(np.diff(p[:, 0], axis=0), axis=1)
    u = np.concatenate([[0], np.cumsum(length)])
    uv = np.stack([np.repeat(u, 6), np.tile(np.array([-1, -0.9, -0.8, 0.8, 0.9, 1]) * half, len(p))], 1)
    return Part(q, facing(q, t, m), m, rigid(len(q), joint), mat, slot=slot, uv=uv, edge=np.tile([0, 0.5, 0.8, 0.8, 0.5, 0], len(p)) * edge, who=who)


def turned(profile, k, mat, at, joint, slot=0, uv=0.02, who='watch'):
    """A round thing that looks up. profile: (radius, height, normal outwards, normal up, edge)."""
    a = 2 * np.pi * np.arange(k + 1) / k
    c, s = np.cos(a), np.sin(a)
    p = np.stack([np.stack([r * c, np.full(k + 1, h), r * s], 1) for r, h, *_ in profile])
    m = np.stack([np.stack([x * c, np.full(k + 1, y), x * s], 1) for _, _, x, y, _ in profile]).reshape(-1, 3)
    m /= np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9)
    t = grid(p)
    q = p.reshape(-1, 3)
    size = np.linalg.norm(np.cross(q[t[:, 1]] - q[t[:, 0]], q[t[:, 2]] - q[t[:, 0]]), axis=1)
    t = facing(q, t[size > 1e-12], m)
    edge = np.repeat([r[4] for r in profile], k + 1)
    return Part(q + at, t, m, rigid(len(q), joint), mat, slot=slot, uv=q[:, [0, 2]] / uv * 0.02, edge=edge, who=who)


def slab(x, z, y, mat, joint, at, turn=0.0, who='watch'):
    """A flat thing with sides that looks up: spans of x and z, heights y."""
    c, s = np.cos(turn), np.sin(turn)
    r = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
    p, m, t = [], [], []
    top = [(x[0], y[1], z[0]), (x[0], y[1], z[1]), (x[1], y[1], z[1]), (x[1], y[1], z[0])]
    faces = [(top, (0, 1, 0))]
    for (i, k), way in (((0, 1), (-1, 0, 0)), ((1, 2), (0, 0, 1)), ((2, 3), (1, 0, 0)), ((3, 0), (0, 0, -1))):
        a, b = top[i], top[k]
        faces.append(([a, b, (b[0], y[0], b[2]), (a[0], y[0], a[2])], way))
    if y[0] == y[1]:
        faces = faces[:1]
    for f, way in faces:
        k = len(p)
        p += f
        m += [way] * 4
        t += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
    p, m = np.array(p) @ r.T, np.array(m, float) @ r.T
    return Part(p + at, facing(p, np.array(t), m), m, rigid(len(p), joint), mat, uv=p[:, [0, 2]], who=who)


def watch():
    """Round, steel, on a leather strap, the glass a little domed. Its hands show the time of the shop."""
    h = float(TRUNK.row(np.array([WATCH]))[1][0])
    at = np.array([0.0, h + 0.0006, WATCH])
    R = 0.0178
    parts = [band(WATCH, 0.0082, 0.0002, 0.0021, 20, 'leather', 'fore_end', edge=1)]
    parts.append(turned([(R * 0.90, 0.0000, 1, -0.4, 0), (R, 0.0022, 1, 0.0, 0.3), (R, 0.0052, 1, 0.25, 0.3), (R * 0.965, 0.0067, 0.6, 1, 0.8), (R * 0.88, 0.0072, -0.1, 1, 0.8), (R * 0.845, 0.0064, -1, 0.5, 0)], 22, 'chrome', at, 'fore_end'))
    parts.append(turned([(R * 0.86, 0.0062, 0.35, 1, 0), (R * 0.45, 0.0063, 0.16, 1, 0), (0.0, 0.0063, 0, 1, 0)], 22, 'watch_dial', at, 'fore_end'))
    for k in range(12):
        a = np.radians(30 * k)
        long = 0.0026 if k % 3 == 0 else 0.0015
        half = 0.00072 if k % 3 == 0 else 0.00045
        parts.append(slab((-half, half), (-R * 0.76, -R * 0.76 + long), (0.00655, 0.00655), 'plastic_ink', 'fore_end', at, turn=-a))
    parts.append(slab((-0.00075, 0.00075), (-0.0074, 0.0020), (0.00675, 0.00675), 'plastic_ink', 'watch_hour', at))
    parts.append(slab((-0.00055, 0.00055), (-0.0112, 0.0024), (0.0070, 0.0070), 'plastic_ink', 'watch_minute', at))
    parts.append(turned([(0.0013, 0.0066, 1, 0.3, 0), (0.0010, 0.0074, 0.5, 1, 0), (0, 0.0075, 0, 1, 0)], 6, 'brass', at, 'watch_minute'))
    # what holds the strap, and the crown
    for sx in (-1, 1):
        for sz in (-1, 1):
            parts.append(slab(sorted((sx * 0.0148, sx * 0.0196)), sorted((sz * 0.0082, sz * 0.0106)), (-0.0016, 0.0032), 'chrome', 'fore_end', at))
    crown = turned([(0.0021, -0.0014, 1, -0.2, 0), (0.0023, 0.0010, 1, 0.4, 0.5), (0, 0.0014, 0, 1, 0)], 8, 'chrome', np.zeros(3), 'fore_end')
    r = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]])
    crown.p, crown.n = crown.p @ r + at + [0, 0.0034, -R - 0.0010], crown.n @ r
    parts.append(crown)
    # the buckle inside the wrist, and the end of the strap over it
    low = float(TRUNK.row(np.array([WATCH]))[1][0])
    under = np.array([0.004, -low - 0.0034, WATCH])
    for q in (slab((-0.0062, -0.0044), (-0.0104, 0.0104), (0, 0.0016), 'chrome', 'fore_end', np.zeros(3)), slab((0.0044, 0.0062), (-0.0104, 0.0104), (0, 0.0016), 'chrome', 'fore_end', np.zeros(3)),
              slab((-0.0062, 0.0062), (-0.0104, -0.0086), (0, 0.0016), 'chrome', 'fore_end', np.zeros(3)), slab((-0.0062, 0.0062), (0.0086, 0.0104), (0, 0.0016), 'chrome', 'fore_end', np.zeros(3))):
        q.p, q.n = q.p * [1, -1, 1] + under + [0, 0.0010, 0], q.n * [1, -1, 1]
        q.t = q.t[:, ::-1]
        parts.append(q)
    return parts


def string():
    """The tape of an apron, wound twice around the wrist and tied, so that it is at hand."""
    parts = [band(0.0330, 0.0030, 0.0002, 0.0014, 18, 'cotton', 'fore_end', tilt=0.0030, edge=0.4, who='string'),
             band(0.0385, 0.0030, 0.0004, 0.0014, 18, 'cotton', 'fore_end', tilt=-0.0026, edge=0.4, who='string')]
    h = float(TRUNK.row(np.array([0.036]))[1][0])
    at = np.array([-0.0060, h + 0.0016, 0.0358])
    parts.append(turned([(0.0045, -0.0014, 1, -0.3, 0), (0.0050, 0.0008, 1, 0.3, 0.2), (0.0034, 0.0026, 0.6, 1, 0.4), (0, 0.0031, 0, 1, 0.4)], 9, 'cotton', at, 'fore_end', who='string'))
    # two short ends that lie on the back of the hand
    for way, length, bow in ((np.array([-0.62, 0, -0.78]), 0.022, 0.0022), (np.array([0.8, 0, -0.6]), 0.018, 0.0026)):
        way = way / np.linalg.norm(way)
        side = np.array([-way[2], 0, way[0]])
        s = np.linspace(0, 1, 6)
        mid = at + way * (0.002 + s * length)[:, None]
        w, b, cx, cy, _ = TRUNK.row(mid[:, 2])
        top = cy + b * np.sqrt(np.clip(1 - ((mid[:, 0] - cx) / w) ** 2, 0.05, 1))
        mid[:, 1] = top + 0.0030 + bow * np.sin(np.pi * s) + 0.0010 * np.sin(7 * s) - 0.0012 * s
        turn = 0.35 * np.sin(3.2 * s + length * 80)
        e = side * np.cos(turn)[:, None] + np.array([0, 1, 0]) * np.sin(turn)[:, None]
        up = np.cross(np.gradient(mid, axis=0), e)
        up *= np.sign(up[:, 1:2])
        up /= np.linalg.norm(up, axis=1, keepdims=True)
        half = 0.0030
        rows = [mid - e * half + up * 0.0000, mid - e * half * 0.8 + up * 0.0011, mid + e * half * 0.8 + up * 0.0011, mid + e * half]
        p = np.stack(rows, 1)
        t = grid(p)
        q = p.reshape(-1, 3)
        m = np.stack([-e + up * 0.4, up - e * 0.25, up + e * 0.25, e + up * 0.4], 1).reshape(-1, 3)
        m /= np.linalg.norm(m, axis=1, keepdims=True)
        uv = np.stack([np.repeat(s * length, 4), np.tile([-half, -half, half, half], 6)], 1)
        w = palm_weights(q, None)
        parts.append(Part(q, facing(q, t, m), m, w, 'cotton', uv=uv, edge=np.tile([0, 0.4, 0.4, 0], 6), who='string'))
    return parts


def nails(p, t):
    return [nail(n, p, t) for n in (*FINGERS, 'thumb')]


__all__ = ['NAMES', 'nails', 'sleeve', 'string', 'watch']
