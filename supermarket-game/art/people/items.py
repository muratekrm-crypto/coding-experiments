"""Things people wear on themselves: spectacles, a spoon through the bun, a pencil behind the ear. The first two functions
are what such things are made of."""
import numpy as np

from cloth import Part, is_far, join
from rot import between
from volume import curve


def rod(points, radius, sides=5, per=1, mat='metal', slot=1, caps=True, closed=False, squash=None):
    """A round bar along a line. radius may change along it. squash: (direction, factor)."""
    if is_far():
        sides = max(3, sides // 2)
    pts = np.asarray(points, float) if per == 1 else curve(points, per)
    k = len(pts)
    r = np.interp(np.linspace(0, 1, k), np.linspace(0, 1, len(np.atleast_1d(radius))), np.atleast_1d(radius))
    if closed:
        go = np.roll(pts, -1, 0) - np.roll(pts, 1, 0)
    else:
        go = np.gradient(pts, axis=0)
    go /= np.linalg.norm(go, axis=1, keepdims=True)
    x = np.cross(go[0], [0.0, 1.0, 0.0])
    if np.linalg.norm(x) < 0.1:
        x = np.cross(go[0], [1.0, 0.0, 0.0])
    x /= np.linalg.norm(x)
    rows, norms = [], []
    for i in range(k):
        if i:
            x = between(go[i - 1], go[i]) @ x
        x = x - go[i] * (x @ go[i])
        x /= np.linalg.norm(x)
        y = np.cross(go[i], x)
        a = 2 * np.pi * np.arange(sides) / sides
        n = np.cos(a)[:, None] * x + np.sin(a)[:, None] * y
        q = n * r[i]
        if squash:
            d = np.asarray(squash[0], float)
            q = q - np.outer(q @ d, d) * (1 - squash[1])
        rows.append(pts[i] + q)
        norms.append(n)
    v, n = np.concatenate(rows), np.concatenate(norms)
    t = []
    s = np.arange(sides)
    e = (s + 1) % sides
    for i in range(k if closed else k - 1):
        a, b = i * sides, ((i + 1) % k) * sides
        t += [np.stack([a + s, a + e, b + e], 1), np.stack([a + s, b + e, b + s], 1)]
    if caps and not closed:
        for i, sign in ((0, 1), ((k - 1) * sides, -1)):
            f = np.stack([np.full(sides - 2, i), i + s[1:-1], i + s[2:]], 1)
            t.append(f[:, ::-1] if sign > 0 else f)
    t = np.concatenate(t)
    a = v[t]
    c = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0])
    bad = np.sum(c * n[t].mean(1), 1) < 0
    if bad.mean() > 0.5:
        t = t[:, ::-1]
    return Part(v, t, n, None, mat, slot)


def block(w, h, d, bevel=0.006, y=0.0, mat='cloth', slot=1):
    """A box with broken edges, standing on y."""
    b = bevel
    x, z = w / 2, d / 2
    v, t = [], []
    faces = [((0, 0, 1), (1, 0, 0), (0, 1, 0)), ((0, 0, -1), (-1, 0, 0), (0, 1, 0)), ((1, 0, 0), (0, 0, -1), (0, 1, 0)),
             ((-1, 0, 0), (0, 0, 1), (0, 1, 0)), ((0, 1, 0), (1, 0, 0), (0, 0, -1)), ((0, -1, 0), (1, 0, 0), (0, 0, 1))]
    half = np.array([x, h / 2, z])
    for n, u, w_ in faces:
        n, u, w_ = map(np.array, (n, u, w_))
        c = n * half
        a, e = u * (np.abs(half @ np.abs(u)) - b), w_ * (np.abs(half @ np.abs(w_)) - b)
        k = len(v)
        v += [c - a - e, c + a - e, c + a + e, c - a + e]
        t += [[k, k + 1, k + 2], [k, k + 2, k + 3]]
    v = np.array(v)
    # bevels: join the corners of neighbouring faces by a hull
    from scipy.spatial import ConvexHull
    q = ConvexHull(v)
    t = q.simplices.copy()
    c = v[t]
    n = np.cross(c[:, 1] - c[:, 0], c[:, 2] - c[:, 0])
    bad = np.sum(n * c.mean(1), 1) < 0
    t[bad] = t[bad][:, ::-1]
    c = v[t]
    n = np.cross(c[:, 1] - c[:, 0], c[:, 2] - c[:, 0])
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    p = c.reshape(-1, 3) + [0, h / 2 + y, 0]
    return Part(p, np.arange(len(p)).reshape(-1, 3), np.repeat(n, 3, 0), None, mat, slot)


def spectacles(head, size=1.0, kind='round', slot=1, low=0.0, out=0.0, segments=14, sides=3, glass=False, bar=0.0021):
    """Frames built for the face: rings before the eyes, a bridge on the nose, temples to the ears: `round`, `square`,
    `half` or `wing`. No lenses unless asked for: nothing may come before the darkest point of a face."""
    far = is_far()
    if far:
        segments, bar = 8, bar * 1.25       # only the rims: they are what one knows the face by
    e = head.eye_at.copy()
    r = 0.0265 * size
    ry = {'round': r, 'half': r * 0.62, 'square': r * 0.80, 'wing': r * 0.72}[kind]
    nose = head.face(0.0, e[1] - 0.004 - low)
    z = max(e[2] + 0.021 + out, nose[2] - 0.004)
    c = np.array([max(e[0], r + 0.0065), e[1] - 0.003 - low, z])
    a = 2 * np.pi * np.arange(segments) / segments
    tilt = np.radians(6)
    bend = np.radians(7)

    def ring(k):
        x, y = np.cos(a) * r * k, np.sin(a) * ry * k
        if kind == 'square':
            x = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** 0.55 * r * k
            y = np.sign(np.sin(a)) * np.abs(np.sin(a)) ** 0.55 * ry * k
        if kind == 'half':
            y = np.where(y > 0, y * 0.25, y)
        if kind == 'wing':          # up and out at the temples
            up = np.clip(np.cos(a) * 0.75 + np.sin(a) * 0.55, 0, 1) ** 2
            x, y = x + 0.26 * r * k * up, y + 0.42 * r * k * up
        p = c + np.stack([x * np.cos(bend), y, -x * np.sin(bend) + y * np.sin(tilt)], 1)
        for _ in range(8):          # beside a broad nose the rim lies on the wing, not in it
            p[:, 2] += np.clip(bar - head.volume(p), 0, 0.004)
        return p
    parts = [rod(ring(1.0), bar, sides, closed=True, slot=slot)]
    if glass and not far:
        p = ring(0.97)
        t = []
        order = [0]
        for q in range(1, segments // 2 + 1):
            order += [q, segments - q] if q != segments - q else [q]
        t = np.array([(order[i], order[i + 1], order[i + 2]) for i in range(len(order) - 2)])
        n = np.tile([np.sin(bend), 0, 1.0], (segments, 1))
        g = Part(p, t, n, None, 'glass', 0, flags=4)
        x = p[g.t]
        cr = np.cross(x[:, 1] - x[:, 0], x[:, 2] - x[:, 0])
        g.t[cr[:, 2] < 0] = g.t[cr[:, 2] < 0][:, ::-1]
        parts.append(g)
    hinge = c + [r * np.cos(bend) * (1.17 if kind == 'wing' else 0.99), 0.012 if kind == 'wing' else 0.004, -r * np.sin(bend)]
    ear = head.crease
    side = [hinge, hinge + [0.006, 0.002, -0.006], [max(ear[0], hinge[0] + 0.004), ear[1] + 0.003, ear[2] + 0.018], ear + [-0.002, -0.012, -0.016]]
    if not far:
        parts.append(rod(side, bar * 0.95, sides, slot=slot))
    out_ = []
    for p in parts:
        p.hold('head')
        out_ += [p, p.flipped()]
    inner = c - [r * np.cos(bend), -0.004, -r * np.sin(bend) * 1.0]
    over = [] if far else [inner * [0.5, 1, 1] + [0, 0.005, 0.003], inner * [-0.5, 1, 1] + [0, 0.005, 0.003]]
    b = rod([inner, *over, inner * [-1, 1, 1]], bar, sides, slot=slot)
    out_.append(b.hold('head'))
    return join(*out_)


def spoon(bun, long=0.23, turn=24, mat='wood', slot=1):
    """A wooden spoon that holds the bun together."""
    c, r, way = bun
    a = np.radians(turn)
    d = np.array([np.cos(a), np.sin(a), -0.10])
    d /= np.linalg.norm(d)
    c = c + way * 0.004
    p0, p1 = c - d * long * 0.46, c + d * long * 0.40
    stick = rod([p0, c, p1], [0.0052, 0.0052, 0.0060], 6, mat=mat, slot=slot)
    front = np.cross(d, [0, 0, 1.0])
    look = np.cross(front, d)
    look /= np.linalg.norm(look)
    bowl = rod([p1 - d * 0.004, p1 + d * 0.010, p1 + d * 0.028, p1 + d * 0.046, p1 + d * 0.054], [0.006, 0.0145, 0.0205, 0.0155, 0.005], 8, mat=mat, slot=slot, squash=(look, 0.36))
    return join(stick.hold('head'), bowl.hold('head'))


def pencil(head, side=-1, ink=1):
    """Behind the ear, where accountants keep it."""
    e = head.crease * [side, 1, 1]
    a = e + np.array([side * 0.001, -0.001, 0.076])
    b = e + np.array([side * 0.0075, 0.012, -0.066])
    d = (b - a) / np.linalg.norm(b - a)
    wood = rod([a, a + d * 0.014], [0.0010, 0.0046], 6, mat='wood', slot=0)
    stick = rod([a + d * 0.014, b - d * 0.012], 0.0046, 6, mat='wood', slot=ink)
    end = rod([b - d * 0.012, b], 0.0048, 6, mat='rubber', slot=3)
    return join(*[p.hold('head') for p in (wood, stick, end)])
