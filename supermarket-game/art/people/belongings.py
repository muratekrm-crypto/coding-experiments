"""What people carry with them, over their clothes: bags on straps, tools on a belt, a key on a string, a scarf. All of it
is made on the average body like the clothes, `over` metres above the skin, so say how thick the clothes are.

What somebody holds in the hand (briefcase, handbag, stick) is made hanging from the grip of the left hand. The game hangs
it there, and clamps it under the arm when the hand is needed: src/render/people/belongings.ts."""
import numpy as np

import body
import wardrobe
from body import ARM, AT, RIG
from cloth import Part, is_far, join, nothing, onto, patch, ribbon
from items import block, rod
from volume import Stack, bell, box, gradient

GRIP = RIG.sockets['grip_l'][1]


# --- building blocks -------------------------------------------------------------------------------------------

def turned(part, matrix, at=(0, 0, 0)):
    """The piece, turned and put somewhere."""
    part.v, part.n = part.v @ np.asarray(matrix, float).T + at, part.n @ np.asarray(matrix, float).T
    return part


def moved(part, by):
    return turned(part, np.eye(3), by)


def about(x=0, y=0, z=0):
    """A turn by these angles, in degrees: about z first, then x, then y."""
    from rot import rx, ry, rz
    return ry(y) @ rx(x) @ rz(z)


def loft(rows, round_=0.02, steps=2, mat='leather', slot=1, bulge=0.0):
    """A closed body out of slices from the bottom up: (height, half width, half depth, middle of the depth). Corners are
    rounded by `round_` metres. bulge: how much fuller front and back are than their corners."""
    steps = 1 if is_far() else steps
    rows = np.array([[*r, 0.0][:4] for r in rows], float)
    a = np.concatenate([q * np.pi / 2 + np.linspace(0, np.pi / 2, steps + 1) for q in range(4)])
    c, s = np.cos(a), np.sin(a)
    corner = np.repeat([[1, 1], [-1, 1], [-1, -1], [1, -1]], steps + 1, 0)
    if bulge and not is_far():          # a point in the middle of front and back
        k = 2 * (steps + 1)
        order = np.concatenate([np.arange(steps + 1), [-1], np.arange(steps + 1, k), np.arange(k, k + steps + 1), [-2], np.arange(k + steps + 1, 2 * k)])
    else:
        order = np.arange(len(a))
    pts, ns = [], []
    for y, w, d, z in rows:
        r = min(round_, 0.98 * w, 0.98 * d)
        x_, z_ = corner[:, 0] * (w - r) + c * r, corner[:, 1] * (d - r) + s * r
        ring = np.stack([x_, np.full(len(a), y), z_ + z], 1)
        way = np.stack([c, 0 * c, s], 1)
        mid = np.array([[0, y, z - d - bulge * w], [0, y, z + d + bulge * w]])
        ring, way = np.concatenate([ring, mid]), np.concatenate([way, [[0, 0, -1.0], [0, 0, 1.0]]])
        pts.append(ring[order])
        ns.append(way[order])
    pts, ns = np.array(pts), np.array(ns)
    m, k = pts.shape[1], len(rows)
    rise = np.gradient(rows[:, 0])
    out = np.abs(ns[:, :, 0]) * np.gradient(rows[:, 1])[:, None] + np.abs(ns[:, :, 2]) * np.gradient(rows[:, 2])[:, None]
    ns = ns * np.maximum(rise, 1e-5)[:, None, None]
    ns[:, :, 1] = -out
    v = np.concatenate([pts.reshape(-1, 3), pts[0], pts[-1]])
    n = np.concatenate([ns.reshape(-1, 3), np.tile([0, -1.0, 0], (m, 1)), np.tile([0, 1.0, 0], (m, 1))])
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    i, j = np.arange(m), (np.arange(m) + 1) % m
    t = []
    for q in range(k - 1):
        p, u = q * m, (q + 1) * m
        t += [np.stack([p + i, u + i, u + j], 1), np.stack([p + i, u + j, p + j], 1)]
    fan = np.stack([np.zeros(m - 2, int), np.arange(1, m - 1), np.arange(2, m)], 1)
    t += [fan + k * m, fan[:, ::-1] + (k + 1) * m]
    t = np.concatenate(t)
    x = v[t]
    bad = np.sum(np.cross(x[:, 1] - x[:, 0], x[:, 2] - x[:, 0]) * n[t].mean(1), 1) < 0
    t[bad] = t[bad][:, ::-1]
    return Part(v, t, n, np.stack([np.where(np.abs(n[:, 0]) > 0.7, v[:, 2], v[:, 0]), v[:, 1]], 1), mat, slot)


def plate(wide, high, thick=0.005, round_=0.03, slot=1, mat='leather', steps=3):
    """The flap of a bag: a flat piece that hangs down from its upper edge at the origin, face to z, with round lower corners
    and a bevelled rim."""
    if is_far():
        return nothing()
    a = np.linspace(0, np.pi / 2, steps + 1)
    right = np.stack([wide - round_ + round_ * np.cos(a), -high + round_ - round_ * np.sin(a)], 1)
    edge = np.concatenate([[[wide, 0]], right, right[::-1] * [-1, 1], [[-wide, 0]]])
    m = len(edge)
    go = np.roll(edge, -1, 0) - np.roll(edge, 1, 0)
    out = np.stack([-go[:, 1], go[:, 0]], 1)
    out /= np.linalg.norm(out, axis=1, keepdims=True)
    out *= np.sign(np.sum(out * (edge - [0, -high / 2]), 1, keepdims=True))
    b = min(0.0022, thick * 0.6)
    flat = lambda e, z: np.concatenate([e, np.full((m, 1), z)], 1)
    v = np.concatenate([flat(edge - out * b, thick), flat(edge, thick - b), flat(edge, 0.0)])
    n = np.concatenate([np.tile([0, 0, 1.0], (m, 1)), flat(out, 0.8), flat(out, 0.0)])
    i, j = np.arange(m), (np.arange(m) + 1) % m
    t = [np.stack([np.zeros(m - 2, int), i[1:-1], i[2:]], 1)]
    for q in (0, m):
        t += [np.stack([q + i, q + m + i, q + m + j], 1), np.stack([q + i, q + m + j, q + j], 1)]
    t = np.concatenate(t)
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    x = v[t]
    bad = np.sum(np.cross(x[:, 1] - x[:, 0], x[:, 2] - x[:, 0]) * n[t].mean(1), 1) < 0
    t[bad] = t[bad][:, ::-1]
    p = Part(v, t, n, v[:, :2].copy(), mat, slot)
    p.mat[m:2 * m, 2] = 170
    return p


def frame(at, way, up, wide, high, bar=0.0016, slot=3, mat='metal'):
    """The frame of a buckle."""
    if is_far():
        return nothing()
    way, up = np.asarray(way, float), np.asarray(up, float)
    way = way / np.linalg.norm(way)
    up = up - way * (up @ way)
    up /= np.linalg.norm(up)
    side = np.cross(up, way)
    at = np.asarray(at, float) + way * bar
    return rod([at + x * wide * side + y * high * up for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))], bar, 4, closed=True, mat=mat, slot=slot)


def shell(over):
    """The trunk with all that is worn on it, without arms."""
    return wardrobe.torso(over, 0.004, over=over, folds=0.0, throat=max(over - 0.012, 0.010))


def lies(f, points, lift=0.0):
    """Points on f. Each is (x, y, z); the way it falls onto the body is away from the spine, or from above on the shoulders."""
    p = np.array(points, float)
    way = np.where((p[:, 1] > 1.27)[:, None], [0, 1.0, 0], p * [1, 0, 1])
    way = way / np.linalg.norm(way, axis=1, keepdims=True)
    return onto(f, p * np.where(p[:, 1:2] > 1.27, 1, [0.3, 1, 0.3]), way, lift, 0.24)


def strap(f, points, wide, slot=2, mat='leather', lift=0.004, columns=14, thick=0.003):
    return ribbon(f, lies(f, points), wide, lift, thick, columns=columns, slot=slot, mat=mat)


# --- on the body -----------------------------------------------------------------------------------------------

def satchel(over=0.026, wide=0.200, high=0.270, deep=0.050, y=0.985, hangs=0.0, tilt=0.0):
    """A school satchel on the back: flap, two buckles, a strap over each shoulder. Slot 1 leather, slot 2 straps, slot 3 buckles."""
    f = shell(over)
    z = onto(f, np.array([[0.0, y + 0.10, 0.0]]), (0, 0, -1), 0.0, 0.3)[0, 2]
    r = 0.022
    case = join(loft([(0, wide - 0.012, deep - 0.012), (0.004, wide - 0.003, deep - 0.003), (0.014, wide, deep), (high * 0.5, wide, deep * 1.10), (high - 0.012, wide, deep), (high - 0.002, wide - 0.004, deep - 0.006), (high, wide - 0.016, deep - 0.016)], r))
    if not is_far():
        g = box((0, high / 2, 0), (wide, high / 2, deep * 1.06), r * 0.8)
        case = join(case, turned(plate(wide * 1.01, high * 0.74, 0.006, 0.045), about(-1.5), (0, high * 0.985, deep + 0.0008)),
                    turned(plate(wide * 1.01, deep * 1.85, 0.006, 0.003), about(-90), (0, high - 0.0045, -deep * 0.75)))
        for x in (-0.55, 0.55):
            line = np.array([[x * wide, high * 0.80, deep], [x * wide, high * 0.45, deep], [x * wide, high * 0.14, deep]])
            case = join(case, ribbon(g, line, 0.020, 0.0095, 0.003, columns=3, slot=2, mat='leather'), frame((x * wide, high * 0.27, deep + 0.0125), (0, 0, 1), (0, 1, 0), 0.014, 0.011, 0.0021))
        case = join(case, rod([(-0.030, high - 0.002, 0), (-0.024, high + 0.020, 0), (0.024, high + 0.020, 0), (0.030, high - 0.002, 0)], 0.0045, 5, mat='leather', slot=2))
    turned(case, about(-4, 180, tilt), (0, y - hangs, z - deep - 0.004))
    case.hold('spine_02')
    straps = strap(f, [(0.070, 1.200, -0.12), (0.082, 1.31, -0.05), (0.092, 1.31, 0.012), (0.112, 1.215, 0.10), (0.140, 1.110, 0.085), (0.165, 1.060, 0.0), (0.115, y + 0.045, -0.10)], 0.026, columns=13).weigh()
    return join(case, straps, straps.flipped())


def shoulderbag(over=0.030, wide=0.150, high=0.200, deep=0.040, y=0.790, side=1, way=82, flap=True, slack=0.0):
    """A bag at the hip, on a strap across the chest. `way`: where it hangs, degrees from the front. side 1: on the left, under
    the arm that carries the basket. Slot 1 the bag, slot 2 the strap, slot 3 the clasp."""
    under = shell(over)
    f = lambda p: under(p) - 0.009 * bell(p, (-0.075, 1.285, 0.070), (0.05, 0.05, 0.06))        # over the collar and not through it
    a = np.radians(way)
    out = np.array([np.sin(a), 0, np.cos(a)])
    at = onto(f, np.array([[0.0, y + high * 0.75, -0.005]]), out, 0.0, 0.30)[0]
    r = 0.030
    bag = loft([(0, wide * 0.80, deep * 0.45), (0.010, wide * 0.93, deep * 0.80), (0.035, wide, deep), (high * 0.45, wide * 1.01, deep * 1.06), (high * 0.85, wide * 0.97, deep * 0.75), (high, wide * 0.93, deep * 0.45)], r, bulge=0.05)
    if flap and not is_far():
        g = box((0, high / 2, 0), (wide * 0.97, high / 2 + 0.004, deep * 1.05), r * 0.9)
        bag = join(bag, turned(plate(wide * 1.0, high * 0.74, 0.006, 0.060, steps=4), about(-9), (0, high * 0.99, deep * 0.52)),
                   moved(block(0.028, 0.024, 0.012, 0.003, high * 0.27, 'metal', 3), (0, 0, deep + 0.010)))
    turned(bag, about(0, way, 0), at * [1, 0, 1] + [0, y, 0] + out * (deep + 0.002))
    bag.hold('pelvis')
    ends = [at * [1, 0, 1] + [0, y + high * 0.96, 0] + out * deep + np.array([np.cos(a), 0, -np.sin(a)]) * wide * s * 0.92 for s in (1, -1)]
    front = lies(f, [(0.108, 1.080, 0.12), (0.020, 1.190, 0.12), (-0.070, 1.290, 0.075)])
    top_ = lies(f, [(-0.098, 1.31, 0.000)])
    back = lies(f, [(-0.075, 1.255, -0.10), (0.010, 1.150, -0.12), (0.095, 1.060, -0.11)])
    line = np.concatenate([[ends[0] if ends[0][2] > ends[1][2] else ends[1]], front, top_, back, [ends[1] if ends[0][2] > ends[1][2] else ends[0]]])
    belt = ribbon(f, line, 0.030, 0.004, 0.003, columns=20, slot=2, mat='leather').weigh()
    p = join(bag, belt)
    return p if side > 0 else p.flipped()


def toolbelt(over=0.034, y=0.925, wide=0.040):
    """A broad belt with what an electrician needs: a pouch with screwdrivers, a hammer in its loop, a roll of tape.
    Slot 1 leather, slot 2 the grips, slot 3 metal."""
    f = shell(over)
    a = np.linspace(0, np.pi, 9)
    pts = lies(f, np.stack([np.sin(a) * 0.2, np.full(9, y) - 0.012 * np.cos(a), np.cos(a) * 0.15], 1))
    pts[[0, -1], 0] = 0
    half = ribbon(f, pts, wide, 0.004, 0.004, columns=9, slot=1, mat='leather')
    half.v[np.abs(half.v[:, 0]) < 2e-3, 0] = 0
    parts = [half.mirrored(weld=False)]

    def there(way, down=0.0, off=0.0):
        b = np.radians(way)
        o = np.array([np.sin(b), 0, np.cos(b)])
        q = onto(f, np.array([[0.0, y - down, -0.004]]), o, 0.0, 0.30)[0]
        return q + o * off, about(0, way, 0)
    # the buckle
    q, m = there(0, 0, 0.009)
    parts.append(frame(q, (0, 0, 1), (0, 1, 0), 0.024, wide * 0.56, 0.0030))
    # the pouch, in front of the right hip: three grips look out
    q, m = there(-52, 0.055, 0.030)
    pouch = [loft([(-0.060, 0.034, 0.012), (-0.052, 0.040, 0.020), (0.0, 0.045, 0.024), (0.048, 0.046, 0.022)], 0.014)]
    for x, h, r, ink, tip in ((-0.026, 0.070, 0.0098, 2, 0), (-0.001, 0.088, 0.0112, 3, 8), (0.025, 0.060, 0.0090, 2, -4)):
        d = about(0, 0, tip) @ [0, 1.0, 0]
        b = np.array([x, 0.040, 0.0])
        pouch.append(rod([b, b + d * (h - 0.012), b + d * h], [r * 0.8, r, r, r * 0.55], 6, mat='rubber' if ink == 2 else 'wood', slot=ink))
    pouch.append(patch(box((0, 0, 0), (0.045, 0.06, 0.024), 0.012), (0, -0.012, 0.03), (0, 0, 1), (0, 1, 0), 0.036, 0.030, 0.004, nx=2, ny=2, slot=1, mat='leather', gape=0.004))
    parts.append(turned(join(*pouch), m, q))
    # the hammer hangs head up in a loop on the left
    q, m = there(98, 0.0, 0.017)
    hammer = [rod([(0, 0.030, 0), (0, -0.05, 0.002), (0, -0.215, 0.008)], [0.0085, 0.0085, 0.0125], 7, mat='wood', slot=2),
              rod([(-0.052, 0.040, 0), (-0.046, 0.040, 0), (-0.020, 0.040, 0), (0.020, 0.040, 0)], [0.0150, 0.0165, 0.0105, 0.0115], 8, slot=3),
              rod([(0.018, 0.040, 0), (0.040, 0.037, 0), (0.062, 0.026, 0)], [0.0110, 0.0090, 0.0030], 6, slot=3, squash=((0, 0.9, 0.3), 0.75)),
              rod([(-0.020, 0.004, -0.016), (-0.016, -0.004, 0.014), (0.016, -0.004, 0.014), (0.020, 0.004, -0.016)], 0.0042, 4, mat='leather', slot=1)]
    parts.append(turned(join(*hammer), m @ about(-7), q))
    # a roll of tape behind the right hip
    q, m = there(-128, 0.056, 0.016)
    b = 2 * np.pi * np.arange(6 if is_far() else 12) / (6 if is_far() else 12)
    parts.append(turned(rod(np.stack([np.cos(b) * 0.030, np.sin(b) * 0.030, 0 * b], 1), 0.0125, 4, closed=True, mat='rubber', slot=2), m, q))
    return join(*parts).hold('pelvis')


def key(over=0.034, y=1.075, size=1.0, bit=True):
    """A big old key on a string round the neck. Slot 1 the string, slot 3 the key."""
    f = shell(over)
    neck_ = wardrobe.ring(f, np.radians([180, 145, 110, 80, 58]), 0.003, 0.0, wardrobe.beside_neck(over) - 0.004, (0.46, 0.16))
    front = onto(f, np.array([(0.054, 1.265, 0), (0.034, 1.180, 0), (0.008, y + 0.045 * size, 0)], float), (0, 0, 1), 0.003, 0.25)
    line = np.concatenate([neck_, front])
    string = rod(line, 0.0021 if not is_far() else 0.0026, 3, per=3, mat='cloth', slot=1).weigh()
    at = onto(f, np.array([[0.0, y, 0.0]]), (0, 0, 1), 0.004, 0.25)[0]
    g, _ = gradient(f, at[None])
    k = size
    b = 2 * np.pi * np.arange(10) / 10
    piece = [rod(np.stack([np.sin(b) * 0.0165 * k, 0.026 * k + np.cos(b) * 0.0150 * k, 0 * b], 1), 0.0042 * k, 5, closed=True, slot=3),
             rod([(0, 0.012 * k, 0), (0, 0.004 * k, 0), (0, 0.000, 0), (0, -0.060 * k, 0)], [0.0045 * k, 0.0080 * k, 0.0046 * k, 0.0046 * k], 6, slot=3)]
    if bit:
        piece += [moved(block(0.021 * k, 0.010 * k, 0.0050 * k, 0.001, -0.036 * k, 'metal', 3), (0.0115 * k, 0, 0)),
                  moved(block(0.024 * k, 0.012 * k, 0.0050 * k, 0.001, -0.056 * k, 'metal', 3), (0.0130 * k, 0, 0))]
    lean = np.degrees(np.arctan2(-g[0, 1], g[0, 2]))
    hung = turned(join(*piece), about(lean, 0, 7), at + g[0] * 0.004).hold('spine_03')
    return join(string, string.flipped(), hung)


def scarf(over=0.030, long=(0.80, 0.93), wide=0.105, thick=0.024, x=0.052, up=0.0, fringe=True, turns=(14, 8)):
    """A knitted scarf, once round the neck, its ends down the front to these heights. Slot 1 the wool, pattern allowed; slot 2 the fringe.
    turns: corners round the neck and round the wool."""
    f = shell(over)
    n, sides = turns
    b = np.linspace(0, 2 * np.pi, n + 1)[:-1]
    ring = wardrobe.ring(f, b, thick * 0.60, up, wardrobe.beside_neck(over) + 0.004, (0.42, 0.10))
    loop = rod(ring, thick, sides, closed=True, mat='knit', slot=1, squash=((0, 0.35, 0.94), 0.82))
    s = 2 * np.pi * np.arange(sides if not is_far() else 4) / (sides if not is_far() else 4)
    k = len(s)
    loop.uv = np.stack([np.tile(s * thick, n), np.repeat(np.arange(n) * 0.504 / n, k)], 1)
    parts = [loop.weigh()]
    for side, low, top_ in ((1, long[0], 1.330), (-1, long[1], 1.326)):
        ys = np.linspace(top_, low, 5)
        line = onto(f, np.stack([side * np.linspace(x * 0.75, x * 1.15, 5), ys, 0 * ys], 1), (0, 0, 1), 0.0, 0.3)
        tail = ribbon(f, line, wide, 0.012, 0.010, columns=8, slot=1, mat='knit', narrow=lambda q: np.interp(q, [0, 0.25, 1], [0.62, 0.9, 1.0]))
        parts.append(tail.weigh())
        if fringe and not is_far():
            end = line[-1]
            for i in np.linspace(-0.42, 0.42, 6):
                q = end + [i * wide, 0.004, 0.012]
                q = onto(f, q[None], (0, 0, 1), 0.012, 0.2)[0]
                parts.append(rod([q, q + [i * 0.01, -0.022, 0.001], q + [i * 0.03, -0.040, -0.001]], [0.0050, 0.0060, 0.0030], 4, mat='knit', slot=2).weigh())
    return join(*parts)


def braces(over=0.021, wide=0.027, y=0.965, x=0.070):
    """Braces over a shirt: up the front, over the shoulders, and crossed on the back. Slot 1 the bands, slot 2 their leather
    ends, slot 3 the clips."""
    f = shell(over)
    band = strap(f, [(x, y, 0.12), (x + 0.006, 1.10, 0.12), (x + 0.018, 1.23, 0.10), (x + 0.020, 1.31, 0.005), (x - 0.004, 1.235, -0.10), (0.012, 1.110, -0.12), (-0.040, y + 0.050, -0.11), (-0.052, y, -0.11)], wide, slot=1, mat='cloth', lift=0.0035, columns=16)
    parts = [band]
    if not is_far():
        for at, way in (((x, y + 0.004, 0.0), (0.2, 0, 1)), ((-0.052, y + 0.004, 0.0), (-0.2, 0, -1))):
            c = onto(f, np.array([at]), way, 0.0, 0.25)[0]
            parts.append(patch(f, c, way, (0, 1, 0), wide * 0.56, 0.017, 0.0062, nx=1, ny=1, slot=2, mat='leather'))
            d = onto(f, c[None] + [0, 0.024, 0], way, 0.0, 0.10)[0]
            parts.append(patch(f, d, way, (0, 1, 0), wide * 0.62, 0.0060, 0.0085, nx=1, ny=1, slot=3, mat='metal'))
    p = join(*[q.weigh() for q in parts])
    return join(p, p.flipped())


def kitbag(over=0.034, long=0.420, thick=0.105, y=0.790, tilt=32, side=-1):
    """A sailor's bag across the back: soft canvas that has settled, drawn together at the top, its rope over the right
    shoulder (side -1). Slot 1 the canvas, slot 2 rope, slot 3 the round bottom."""
    f, r = shell(over), thick
    rows = np.array([(0.02, 0.60), (0.00, 0.78), (0.05, 0.97), (0.22, 1.05), (0.50, 1.03), (0.72, 0.97), (0.84, 0.76), (0.89, 0.40), (0.99, 0.66), (0.965, 0.50), (0.90, 0.10)])
    n = 7 if is_far() else 14
    b = 2 * np.pi * np.arange(n) / n
    # The rope gathers the canvas, and its folds run down from there.
    wave = 1 + (0 if is_far() else 0.20) * np.cos(n / 2 * b)[None] * np.interp(rows[:, 0], [0.5, 0.86, 1.0], [0, 1, 0.8])[:, None]
    wide = r * rows[:, 1:] * wave
    v = np.stack([np.cos(b) * wide * 1.08, np.repeat(rows[:, :1] * long, n, 1), np.sin(b) * wide * 0.90], 2)
    i, j = np.meshgrid(np.arange(len(rows) - 1), np.arange(n), indexing='ij')
    i, j, k = i.ravel(), j.ravel(), (j.ravel() + 1) % n
    p, q, u, w = i * n + j, i * n + k, (i + 1) * n + j, (i + 1) * n + k
    t = np.concatenate([np.stack([p, u, q], 1), np.stack([q, u, w], 1), [[0, m, m + 1] for m in range(1, n - 1)]])
    flat = v.reshape(-1, 3)
    c = np.cross(flat[t[:, 1]] - flat[t[:, 0]], flat[t[:, 2]] - flat[t[:, 0]])
    normal = np.zeros_like(flat)
    for m in range(3):
        np.add.at(normal, t[:, m], c)
    normal /= np.maximum(np.linalg.norm(normal, axis=1, keepdims=True), 1e-12)
    normal[:n] = [0, -1, 0]
    dark = np.repeat(np.interp(np.arange(len(rows)), [0, 5, 6, 7, 8, 9, 10], [1, 1, 0.85, 0.45, 0.9, 0.5, 0.2]), n)
    bag = Part(flat, t, normal, np.stack([np.tile(b * r, len(rows)), flat[:, 1]], 1), 'cloth', 1, open=dark)
    ends = bag.t.max(1) < 2 * n           # the round bottom is a piece of its own
    bottom = Part(bag.v, bag.t[ends], bag.n, bag.uv, 'cloth', 3).compact()
    bag.t = bag.t[~ends]
    parts = [bag.compact(), bottom]
    if not is_far():
        c = 2 * np.pi * np.arange(9) / 9
        parts.append(rod([(np.cos(m) * r * 0.46, long * 0.888, np.sin(m) * r * 0.39) for m in c], 0.0062, 5, closed=True, slot=2))
    z = onto(f, np.array([[0.0, y + long * 0.62, 0.0]]), (0, 0, -1), 0.0, 0.3)[0, 2]
    bag = turned(join(*parts), about(0, 0, tilt), (0.115, y, z - r * 0.90 - 0.002))
    bag.hold('spine_02')
    rope = strap(f, [(-0.078, 1.105, -0.12), (-0.070, 1.200, -0.12), (-0.084, 1.275, -0.08), (-0.096, 1.31, -0.005), (-0.080, 1.245, 0.10), (-0.010, 1.130, 0.12), (0.080, 1.020, 0.11), (0.150, 0.955, 0.03), (0.130, 0.900, -0.09)], 0.020, slot=2, mat='cloth', lift=0.002, columns=19, thick=0.007).weigh()
    p = join(bag, rope)
    return p if side < 0 else p.flipped()


def cloth_over(over=0.032, side=1, wide=0.115, front=1.115, back=1.105, x=0.098):
    """A folded cloth over one shoulder, as people have it who carry small children about. Slot 1 the cloth, slot 2 its hem."""
    f = shell(over)
    line = np.concatenate([onto(f, np.array([(x * 1.02, front, 0), (x, 1.200, 0)], float), (0, 0, 1), 0.0, 0.25), lies(f, [(x, 1.32, 0.030), (x, 1.32, -0.045)]),
                           onto(f, np.array([(x, 1.200, 0), (x * 1.05, back, 0)], float), (0, 0, -1), 0.0, 0.25)])
    p = join(ribbon(f, line, wide, 0.007, 0.006, columns=12, slot=1), ribbon(f, line[:2] - [0, 0.0, 0], wide * 0.9, 0.0105, 0.004, columns=3, slot=2) if not is_far() else None).weigh()
    return p if side > 0 else p.flipped()


def peg(over=0.030, x=0.105, y=1.225, turn=35):
    """A clothes peg that was forgotten on the clothes."""
    if is_far():
        return nothing()
    f = shell(over)
    at = onto(f, np.array([[x, y, 0.0]]), (0.2, 0, 1), 0.004, 0.25)[0]
    g, _ = gradient(f, at[None])
    halves = [moved(block(0.0085, 0.066, 0.0085, 0.0015, -0.033, 'wood', 1), (0, 0, z)) for z in (0.004, 0.0135)]
    spring = rod([(-0.0062, 0.006, 0.0005), (-0.0062, 0.006, 0.018), (0.0062, 0.006, 0.018), (0.0062, 0.006, 0.0005)], 0.0013, 3, closed=True, slot=3)
    way = np.degrees(np.arctan2(g[0, 0], g[0, 2]))
    return turned(join(*halves, spring), about(0, way, turn), at).weigh()


def clips(over=0.0125, y=0.130):
    """Clips round the ankles: somebody has come by bicycle. Slot 1. Trousers with `clip` lie flat below them."""
    if is_far():
        return nothing()
    b = 2 * np.pi * np.arange(12) / 12
    leg = Stack([(*row[:4], 2.0, row[5]) for row in wardrobe.LEG])
    f = lambda q: leg(q, over)
    out = np.stack([np.sin(b), 0 * b, np.cos(b)], 1)
    p = np.stack([0.100 + 0.09 * np.sin(b), np.full(12, y), -0.018 + 0.09 * np.cos(b)], 1)
    for _ in range(50):
        p = p - out * np.clip(f(p), -0.02, 0.02)[:, None] * 0.8
    q = rod(p, 0.0060, 4, closed=True, slot=1, squash=((0, 1, 0), 1.9)).hold('calf_l')
    return join(q, q.flipped())


def newspaper(over=0.036, x=0.105, y=0.840, turn=-14, side=-1, long=0.215, thick=0.021):
    """A rolled newspaper that looks out of the pocket of a coat. Slot 1 paper, slot 2 what one can read of it."""
    f = shell(over)
    at = onto(f, np.array([[x, y, 0.0]]), (0.45, 0, 1), 0.0, 0.3)[0]
    g, _ = gradient(f, at[None])
    b = 2 * np.pi * np.arange(6 if is_far() else 10) / (6 if is_far() else 10)
    roll = rod([(0, -0.045, 0), (0, long * 0.5 - 0.045, 0.0), (0, long - 0.045, 0)], thick, len(b), mat='paper')
    if not is_far():
        hole = rod([(0, long - 0.060, 0), (0, long - 0.0445, 0)], thick * 0.62, 8, mat='paper', slot=2)
        lines = [rod([thick * 1.02 * np.array([np.cos(c), 0, np.sin(c)]) + [0, h, 0] for c in b], 0.0022 * k, 3, closed=True, mat='paper', slot=2) for h, k in ((long - 0.080, 2.6), (long - 0.100, 1.0), (long - 0.112, 1.0))]
        roll = join(roll, hole, *lines)
    p = turned(roll, about(8, np.degrees(np.arctan2(g[0, 0], g[0, 2])), turn), at + g[0] * (thick * 0.7)).weigh()
    return p.flipped() if side < 0 else p


# --- in the hand -----------------------------------------------------------------------------------------------

HELD = ('briefcase', 'handbag', 'stick', 'umbrella')


def held(part):
    """A thing made hanging from the grip, y up and z ahead, into the left hand of the rest pose."""
    part.v = (part.v + GRIP * [1, 1, 1]) @ ARM.T + AT['hand_l']
    part.n = part.n @ ARM.T
    return part.hold('hand_l')


def briefcase(wide=0.200, high=0.265, deep=0.040):
    """An old leather case with a flap, two straps and a handle. Slot 1 leather, slot 2 straps and handle, slot 3 buckles."""
    drop = 0.050
    low = -drop - high
    r = 0.018
    case = loft([(low, wide - 0.010, deep - 0.010), (low + 0.003, wide - 0.003, deep - 0.003), (low + 0.012, wide, deep), (low + high * 0.5, wide, deep * 1.12), (-drop - 0.014, wide, deep * 0.92), (-drop - 0.003, wide - 0.003, deep * 0.80), (-drop, wide - 0.014, deep * 0.55)], r)
    parts = [case]
    hoop_ = [(-0.058, -drop - 0.004, 0), (-0.056, -drop + 0.022, 0), (-0.040, 0.000, 0), (0.0, 0.003, 0), (0.040, 0.000, 0), (0.056, -drop + 0.022, 0), (0.058, -drop - 0.004, 0)]
    parts.append(rod(hoop_, [0.0050, 0.0070, 0.0095, 0.0100, 0.0095, 0.0070, 0.0050], 6, mat='leather', slot=2))
    if not is_far():
        g = box((0, low + high / 2, 0), (wide, high / 2, deep * 1.05), r * 0.8)
        parts.append(turned(plate(wide * 1.008, high * 0.62, 0.006, 0.030), about(-2.5), (0, -drop - 0.002, deep * 0.86)))
        for x in (-0.52, 0.52):
            line = np.array([[x * wide, -drop - high * k, deep] for k in (0.03, 0.40, 0.84)])
            parts += [ribbon(g, line, 0.024, 0.0100, 0.003, columns=3, slot=2, mat='leather'), frame((x * wide, -drop - high * 0.70, deep + 0.0135), (0, 0, 1), (0, 1, 0), 0.0165, 0.0125, 0.0024)]
    return held(turned(join(*parts), about(0, 90, 0)))


def handbag(wide=0.130, high=0.165, deep=0.050):
    """A stiff handbag with a clasp and two handles. Slot 1 leather, slot 2 handles, slot 3 clasp."""
    drop = 0.105
    low = -drop - high
    bag = loft([(low, wide * 0.94, deep * 0.86), (low + 0.008, wide * 0.99, deep * 0.97), (low + 0.024, wide, deep), (low + high * 0.55, wide * 0.92, deep * 0.78), (-drop - 0.010, wide * 0.80, deep * 0.30), (-drop, wide * 0.79, deep * 0.24)], 0.026, bulge=0.04)
    parts = [bag]
    parts.append(rod([(-wide * 0.81, -drop - 0.012, 0), (-wide * 0.79, -drop + 0.003, 0), (wide * 0.79, -drop + 0.003, 0), (wide * 0.81, -drop - 0.012, 0)], 0.0062, 5, slot=3))
    if not is_far():
        parts += [rod([(-0.004, -drop + 0.004, 0), (-0.0075, -drop + 0.020, 0)], [0.0030, 0.0075], 6, slot=3), rod([(0.004, -drop + 0.004, 0), (0.0075, -drop + 0.018, 0)], [0.0030, 0.0075], 6, slot=3)]
    for z in ((0,) if is_far() else (-1, 1)):
        arch = [(-wide * 0.50, -drop - 0.006, z * 0.014), (-wide * 0.47, -drop * 0.55, z * 0.013), (-wide * 0.26, -0.010, z * 0.009), (0.0, 0.004, z * 0.008), (wide * 0.26, -0.010, z * 0.009), (wide * 0.47, -drop * 0.55, z * 0.013), (wide * 0.50, -drop - 0.006, z * 0.014)]
        parts.append(rod(arch, 0.0055, 5, per=1 if is_far() else 2, mat='leather', slot=2))
    return held(turned(join(*parts), about(0, 90, 0)))


def stick(long=0.800, thick=0.0095):
    """A walking stick with a round crook. long: from the hand to the floor. Slot 1 wood, slot 2 the rubber foot, slot 3 a ring."""
    r = 0.036
    a = np.radians([-28, 0, 30, 60, 90, 120, 150, 180])
    crook = [(0, np.sin(b) * r - r, -np.cos(b) * r) for b in a]
    line = [*crook, (0, -r - 0.05, r), (0, -long * 0.6, r + 0.004), (0, -long + 0.03, r)]
    parts = [rod(line, np.interp(np.linspace(0, 1, 11), [0, 0.7, 1], [thick * 1.02, thick, thick * 0.80]), 7, mat='wood', slot=1),
             rod([(0, -long + 0.036, r), (0, -long + 0.004, r), (0, -long, r)], [thick * 1.05, thick * 1.35, thick * 1.15], 7, mat='rubber', slot=2),
             rod([(0, -r - 0.066, r), (0, -r - 0.050, r)], thick * 1.18, 7, slot=3)]
    return held(join(*parts))


def umbrella(long=0.640, full=1.0):
    """A rolled umbrella by its crook. long: from the hand to the tip. Slot 1 the cloth, slot 2 the wood, slot 3 metal and band."""
    r = 0.026
    a = np.radians([-30, 0, 45, 90, 135, 180])
    crook = [(0, np.sin(b) * r - r, -np.cos(b) * r) for b in a]
    parts = [rod([*crook, (0, -0.110, r)], 0.0085, 6, mat='wood', slot=2)]
    ys = np.array([0.100, 0.118, 0.20, 0.36, long * 0.80, long * 0.885])
    parts.append(rod([(0, -y, r) for y in ys], np.array([0.0120, 0.0205, 0.0250, 0.0270, 0.0165, 0.0060]) * full, 8, mat='cloth', slot=1))
    parts.append(rod([(0, -long * 0.875, r), (0, -long * 0.96, r), (0, -long, r)], [0.0060, 0.0048, 0.0030], 5, slot=3))
    if not is_far():
        parts.append(rod([(0, -0.190, r), (0, -0.204, r)], 0.0268 * full, 8, mat='cloth', slot=3))
    return held(join(*parts))


# --- in the hair -----------------------------------------------------------------------------------------------

def bows(plaits, size=0.030, one=False):
    """Ribbons on the ends of two plaits. Slot 1 the left one, slot 2 the right one. one: only the left one is still there."""
    parts = []
    for i, (at, way) in enumerate(plaits):
        if one and i:
            continue
        way = np.asarray(way, float)
        side = np.cross(way, [0, 0, 1.0])
        side /= np.linalg.norm(side)
        ring = np.cross(side, way)
        b = 2 * np.pi * np.arange(6) / 6
        band = rod([at + 0.013 * (np.cos(c) * side + np.sin(c) * ring) for c in b], 0.0052, 4, closed=True, mat='cloth', slot=1 + i)
        parts.append(band)
        for s in (1, -1):
            c = np.linspace(0, 2 * np.pi, 8)[:-1]
            loop = [at + ring * 0.012 + side * s * size * (1 - np.cos(q)) * 0.62 + way * np.sin(q) * size * 0.42 * (0.55 + 0.45 * np.sin(q / 2)) for q in c]
            parts.append(rod(loop, 0.14 * size, 4, closed=True, mat='cloth', slot=1 + i, squash=(ring, 2.3)))
            if not is_far():
                parts.append(rod([at + ring * 0.014, at + ring * 0.016 + side * s * size * 0.35 + way * size * 0.7, at + ring * 0.013 + side * s * size * 0.55 + way * size * 1.25], [0.14 * size, 0.20 * size, 0.15 * size], 4, mat='cloth', slot=1 + i, squash=(ring, 0.35)))
    return join(*parts).hold('head')
