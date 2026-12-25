"""The wardrobe. Every garment is a function that returns one Part, built over the average body; the builds
stretch it with the person. Slot 1 is the cloth, slot 2 the second cloth (collar, bands, turned-up sleeves),
slot 3 buttons and trimmings. `fine` is about how many triangles the main cloth may have."""
import numpy as np

import body
from body import LOWER, SHOULDER, UPPER, WRIST, arm_axis, arm_point
from cloth import EDGE, ROUND, Dress, Part, button, flat, is_far, join, onto, oval, patch, ribbon, round_arm, round_leg, round_trunk, sew
from volume import Stack, bell, both, capsule, cut, ellipsoid, gradient, ramp, settle, smin, union

HEM = (0.0045, 0.026)

#: Metres of bare arm above the wrist.
BARE = {'long': 0.034, 'rolled': 0.278, 'short': 0.330}
#: Neck, depth of its opening and sleeves of whatever is worn next to the skin, if a recipe says nothing.
USUAL = {'shirt': ('collar', 1.238, 'long'), 'dress': ('collar', 1.238, 'short'), 'boilersuit': ('open', 1.215, 'long'), 'jumper': ('round', 1.215, 'long')}


#: By how many degrees wide clothes keep the arms off the body, whatever the arms do.
OFF = {'cape': 12}


def leaves(wear):
    """What clothes leave of the skin: down to which height one sees the throat, and how much of the arm. The skin goes on
    a little way under the cloth."""
    throat, bare = 1.200, 0.330
    for w in wear:
        more = w.get('with', {})
        if w['part'] in USUAL:
            neck, low, sleeves = (more.get(k, v) for k, v in zip(('neck', 'low', 'sleeves'), USUAL[w['part']]))
            throat = max(throat, low - 0.033 if neck in ('open', 'vee') else 1.300)
            bare = min(bare, BARE[sleeves])
        elif w['part'] in ('coat', 'jacket', 'cardigan'):
            throat = max(throat, 1.300 if more.get('front') == 'closed' else 0)
            bare = min(bare, BARE['long'])
        elif w['part'] == 'cape':
            throat = max(throat, 1.300)
    return throat, bare


def beneath(wear):
    """The same clothes, each with the numbers that follow from the others: a shirt under a jacket is a wedge of cloth with
    a collar, trousers begin a hand's breadth above the hem of a coat and end in high boots. Numbers of a recipe come first."""
    seen = {'cardigan': 1.03, 'jumper': 1.17, 'jacket': 1.02, 'coat': 1.06}
    out = []
    for i, w in enumerate(wear):
        more = {}
        for o in wear[i + 1:]:
            numbers = o.get('with', {})
            if w['part'] == 'shirt' and o['part'] in seen or w['part'] == 'jumper' and o['part'] in ('jacket', 'coat') or w['part'] == 'dress' and o['part'] == 'coat':
                more['under'] = numbers['low'] - 0.05 if 'low' in numbers else seen[o['part']]
            if w['part'] == 'dress' and o['part'] in ('cardigan', 'jacket'):
                more['under'] = numbers.get('low', seen[o['part']]) - 0.05
                more['below'] = round(numbers.get('hem', {'cardigan': 0.795, 'jacket': 0.785}[o['part']]) + 0.07, 3)
            if w['part'] == 'jumper' and o['part'] == 'cape':
                more['inside'] = True
            if w['part'] == 'skirt' and o['part'] in ('jumper', 'jacket', 'coat'):
                more['under'] = round(numbers.get('hem', {'jumper': 0.835, 'jacket': 0.785, 'coat': 0.470}[o['part']]) + 0.07, 3)
            if w['part'] in ('shirt', 'trousers') and o['part'] == 'apron':
                more['apron'] = True
        for o in wear:
            hem = o.get('with', {}).get('hem', {'coat': 0.470, 'skirt': 0.400, 'dress': 0.420}.get(o['part'], 1.0))
            if w['part'] == 'trousers' and hem < 0.70:
                more['waist'] = round(hem + 0.24, 3)
            if w['part'] == 'trousers' and o['part'] == 'jacket':
                more['waist'] = round(o.get('with', {}).get('hem', 0.785) + 0.075, 3)
            shaft = o.get('with', {}).get('high', 0.300) if o['part'] == 'boot' else 0
            if w['part'] in ('trousers', 'boilersuit') and shaft > 0.22:
                more['tuck'] = shaft
        out.append({**w, 'with': {**more, **w.get('with', {})}})
    return out


def ridge(x):
    """Folds of cloth: round backs, narrow valleys. One fold per unit."""
    return np.abs(np.sin(np.pi * x)) - 0.64


# --- volumes -----------------------------------------------------------------------------------------------

HANG = [  # height, half width, half depth, middle: cloth that hangs from chest and shoulders
    (0.760, 0.167, 0.119, -0.007), (0.850, 0.167, 0.119, -0.006), (0.920, 0.165, 0.117, -0.004), (0.985, 0.158, 0.112, 0.001),
    (1.050, 0.153, 0.110, 0.004), (1.130, 0.155, 0.111, 0.002), (1.200, 0.158, 0.111, -0.003), (1.255, 0.147, 0.099, -0.010),
    (1.305, 0.108, 0.079, -0.017), (1.350, 0.066, 0.062, -0.020),
]
hang = Stack(HANG)


def loose(ease, low=0.0, waist=0.0):
    """Extra room by height: `low` at the hem, `waist` at the waist (negative draws in)."""
    def f(p):
        y = p[:, 1]
        return ease + low * (1 - ramp(y, 0.80, 1.16)) + waist * np.exp(-0.5 * ((y - 1.04) / 0.045) ** 2)
    return f


def sleeve(upper, elbow, wrist, folds=1.0, end=WRIST, stack=1.0, tuck=0.0):
    """A sleeve with folds in the crook of the arm and some spare length above the cuff. tuck: how much its end is
    drawn in, so that it disappears in the cuff."""
    base = Stack([(a, b, c, d, 2.0) for a, b, c, d in body.ARM_ROWS], SHOULDER, body.ARM, -1.0)

    def f(p):
        x, t, z = arm_axis(p)
        e = np.interp(t, [0.0, 0.12, UPPER, 0.40, WRIST], [upper, upper, elbow, (elbow + wrist) / 2 + 0.003, wrist])
        a = np.arctan2(z, x)
        if folds:
            crook = np.exp(-0.5 * ((t - UPPER) / 0.040) ** 2) * (0.35 + 0.65 * ramp(z, -0.030, 0.030))
            e = e + folds * 0.0085 * crook * ridge((t - UPPER) / 0.046 + 0.5 - 0.30 * np.sin(a))
            if stack and end > 0.42:
                low = np.exp(-0.5 * ((t - (end - 0.066)) / 0.030) ** 2)
                e = e + folds * stack * 0.0075 * low * ridge((t - end) / 0.044 + 0.18 * np.sin(a + 0.8))
            e = e + folds * 0.0045 * np.exp(-0.5 * ((t - 0.10) / 0.05) ** 2) * np.sin(2 * a + 14 * t)
        if tuck:
            k = ramp(t, end - 0.026, end - 0.002)
            e = e * (1 - k) + (wrist - tuck) * k
        return base(p, e)
    return f


LEG = [  # height, half width, half depth, middle (z), power, middle (x): a straight trouser leg
    (0.030, 0.056, 0.069, -0.011, 2.0, 0.102), (0.110, 0.057, 0.067, -0.010, 2.0, 0.102), (0.230, 0.059, 0.064, -0.012, 2.0, 0.101),
    (0.360, 0.061, 0.066, -0.011, 2.0, 0.100), (0.476, 0.063, 0.068, 0.002, 2.0, 0.098), (0.600, 0.069, 0.076, 0.003, 2.0, 0.097),
    (0.700, 0.0725, 0.084, 0.001, 2.0, 0.1000), (0.790, 0.0800, 0.090, -0.001, 2.0, 0.0945), (0.880, 0.084, 0.094, -0.004, 2.0, 0.090),
]


def hips(ease):
    """Legs and seat as trousers leave them, for everything that hangs over trousers."""
    leg, seat = Stack(LEG), body.seat(ease)
    return both(0.10, lambda p: smin(leg(p, ease), seat(p), 0.05))


def torso(ease=0.010, low=0.004, waist=0.0, folds=1.0, drape=0.0, over=0.019, throat=None, shape=hang):
    """Trunk of anything worn on the upper body. It climbs up the neck a little, so that a neckline is a plain cut.
    over: room above the hips; None for cloth that is tucked in. throat: room around the neck. shape: what the cloth
    would be without folds; a volume that takes its ease."""
    room = loose(ease, low, waist)
    yoke = body.yoke(ease)
    neck = body.neck(ease * 0.75 if throat is None else throat)
    hip = None if over is None else hips(over)

    def trunk(p):
        e = room(p)
        if folds:
            a = np.arctan2(p[:, 0], p[:, 2] + 0.01)
            side = np.exp(-0.5 * ((np.abs(a) - 1.45) / 0.60) ** 2)
            e = e + folds * 0.0085 * side * np.exp(-0.5 * ((p[:, 1] - 1.035) / 0.055) ** 2) * ridge((p[:, 1] - 1.0 - 0.10 * np.cos(a)) / 0.066)
        if drape:
            a = np.arctan2(p[:, 0], p[:, 2] + 0.01)
            e = e + drape * (1 - ramp(p[:, 1], 0.78, 1.06)) * np.cos(7 * a + 0.6)
        return shape(p, e)

    def f(p):
        d = smin(smin(trunk(p), yoke(p), 0.045), neck(p), 0.035)
        return d if hip is None else smin(d, hip(p), 0.035)
    return f


def top(ease=0.010, low=0.004, waist=0.0, arm=(0.012, 0.014, 0.012), folds=1.0, end=WRIST, k=0.045, drape=0.0, stack=1.0, over=0.019, throat=None, tuck=0.0,
        shape=hang):
    """Trunk and sleeves. They melt together on top of the shoulder; in the armpit they meet in a crease, or a raised arm
    would pull up a web of cloth."""
    t = torso(ease, low, waist, folds, drape, over, throat, shape)
    s = sleeve(*arm, folds=folds, end=end, stack=stack, tuck=tuck)

    def f(p):
        pit = ramp(SHOULDER[1] - p[:, 1], 0.020, 0.075)
        return smin(t(p), s(np.where(p[:, 0:1] < 0, p * [-1, 1, 1], p)), k * (1 - 0.72 * pit))
    return f


def armhole(p):
    """The seam between trunk and sleeve: positive on the sleeve."""
    q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
    x, t, z = arm_axis(q)
    slope = (q[:, 0] - SHOULDER[0]) * 0.86 - (q[:, 1] - SHOULDER[1]) * 0.51 - 0.004
    near = np.sqrt(x * x + z * z) - np.interp(t, [r[0] for r in body.ARM_ROWS], [r[1] for r in body.ARM_ROWS])
    return np.minimum(slope, body.trunk_stack(q) - near + 0.012)


def lies_on_arm(c):
    return armhole(c) > 0


def end_of_sleeve(at):
    """Cuts the sleeve at right angles, `at` metres down the arm, and leaves everything else alone."""
    zone = capsule(arm_point(at - 0.02), arm_point(at + 0.12), 0.115)
    return lambda p: np.minimum(arm_axis(p)[1] - at, -zone(p))


def above(y, tilt=0.0):
    """Keeps what lies above a height (tilt lowers the back)."""
    return lambda p: y + tilt * p[:, 2] - p[:, 1]


def below(y):
    return lambda p: p[:, 1] - y


NECK = (1.366, 0.34)      # where a collar is sewn on: height beside the neck, and how much it falls towards the front


def beside_neck(ease):
    """The height of a neckline beside the neck, just above the shoulders of cloth with so much ease."""
    return 1.351 + ease


def sinks(z, slope):
    """How much lower than beside the neck a neckline runs. slope: one number, or one for the front and one for the back."""
    front, back = slope if isinstance(slope, (tuple, list)) else (slope, slope)
    z = np.asarray(z) + 0.020
    return np.where(z > 0, front, back) * z


def neckline(y=NECK[0], slope=NECK[1], throat=0.006):
    """Cuts the cloth round the neck, higher at the back. The cut climbs away from the neck and never meets the shoulders."""
    neck = body.neck(throat)
    return lambda p: p[:, 1] - (y - sinks(p[:, 2], slope)) - 1.1 * np.maximum(neck(p), 0)


def ring(f, a, lift=0.0, up=0.0, y=NECK[0], slope=NECK[1]):
    """Points on the cloth round the neck. a: angle from the front; up: metres above the seam; lift: off the cloth."""
    a = np.asarray(a, float)
    way = np.stack([np.sin(a), np.zeros_like(a), np.cos(a)], 1)
    r = np.full(len(a), 0.030)
    c = np.array([0, 0, -0.026])
    for _ in range(60):
        p = c + way * r[:, None]
        p[:, 1] = y - sinks(p[:, 2], slope) + up
        r = r - np.clip(f(p) - lift, -0.015, 0.015) * 0.7
    p = c + way * r[:, None]
    p[:, 1] = y - sinks(p[:, 2], slope) + up
    return p


def rim(f, cut, a):
    """The edge that a neckline leaves in the cloth, at angles from the front."""
    a = np.asarray(a, float)
    way = np.stack([np.sin(a), np.zeros_like(a), np.cos(a)], 1)
    r, y = np.full(len(a), 0.040), np.full(len(a), 1.350)
    for _ in range(90):
        p = np.array([0, 0, -0.026]) + way * r[:, None]
        p[:, 1] = y
        r, y = r - np.clip(f(p), -0.015, 0.015) * 0.6, y - np.clip(cut(p), -0.010, 0.010) * 0.6
    return p


def vee(low, high=1.345, wide=0.050, power=0.85):
    """An opening in front that narrows downwards to a point."""
    def f(p):
        u = (p[:, 1] - low) / (high - low)
        w = wide * np.clip(u, 0, 1.4) ** power
        g = np.where(u > 0, w - np.abs(p[:, 0]), -np.sqrt(p[:, 0] ** 2 + (np.minimum(u, 0) * (high - low)) ** 2))
        return np.where(p[:, 2] > -0.02, g, -0.05)
    return f


SEW = dict(lo=(-0.02, 0.74, -0.20), hi=(0.60, 1.42, 0.22), step=0.0085)
TWO = (Dress(round_trunk), Dress(round_arm))


def finer_at_elbow(end):
    """More triangles where a garment bends or draws the outline."""
    def wish(v, n):
        x, t, z = arm_axis(v)
        arm = lies_on_arm(v)
        w = np.where(arm, 0.72, 1.0)
        w = w * (1 - 0.25 * arm * np.exp(-0.5 * ((t - UPPER) / 0.05) ** 2) * (end > 0.3))
        w = w * (1 - 0.18 * np.exp(-0.5 * ((v[:, 1] - 1.31) / 0.04) ** 2))
        cap = np.sum((np.abs(v) * [1, 1, 0] + v * [0, 0, 1] - (SHOULDER + [0.020, 0.030, 0])) ** 2, 1)
        return w * (1 - 0.26 * np.exp(-0.5 * cap / 0.052 ** 2))      # the outline of the shoulder
    return wish


# --- collars, cuffs, bands ------------------------------------------------------------------------------------

def smooth_strip(rows, way, slot, mat, open_, edge=None, closed=False, thin=0.0):
    """Rows of points joined to a skin, with normals from its shape. way: a direction it looks to, per column.
    thin: between the last two rows lies the thickness of the cloth, which looks outwards by this share (`EDGE` in `cloth.py`)."""
    rows = [np.asarray(r, float) for r in rows]
    k = len(rows[0])
    v = np.concatenate(rows)
    i = np.arange(k if closed else k - 1)
    j = (i + 1) % k
    t = []
    for r in range(len(rows) - 1):
        a, b = r * k, (r + 1) * k
        t += [np.stack([a + i, a + j, b + j], 1), np.stack([a + i, b + j, b + i], 1)]
    t = np.concatenate(t)
    x = v[t]
    c = np.cross(x[:, 1] - x[:, 0], x[:, 2] - x[:, 0])
    n = np.zeros_like(v)
    for q in range(3):
        np.add.at(n, t[:, q], c)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    best = int(np.argmax(open_))
    if np.sum(n[best * k:(best + 1) * k] * way) < 0:
        t, n = t[:, ::-1], -n
    if thin:
        q = n[-3 * k:-2 * k] + thin * n[-2 * k:-k]
        n[-2 * k:] = np.tile(q / np.linalg.norm(q, axis=1, keepdims=True), (2, 1))
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(rows[best], axis=0), axis=1))])
    h = np.concatenate([[0], np.cumsum([np.linalg.norm(b - a, axis=1).mean() for a, b in zip(rows, rows[1:])])])
    uv = np.concatenate([np.stack([s, np.full(k, y)], 1) for y in h])
    p = Part(v, t, n, uv, mat, slot, open=np.repeat(np.asarray(open_, float), k))
    if edge is not None:
        p.mat[:, 2] = np.repeat(edge, k)
    return p


def collar(f, stand=0.024, fall=0.034, point=0.056, gap=0.10, spread=0.40, lift=0.0055, slot=2, steps=8, mat='cloth', off=0.0030,
           y=NECK[0], slope=NECK[1], open_=0.0, thick=0.0045, front=0.75, root=-0.007, beside=1.0, behind=0.003, shade=0.4):
    """A turned-down collar: stands up from the seam, folds over and lies on the shoulders. gap: half opening in front
    (radians). point: length of the leaf at its tips, which look sideways by `spread`. open_: how far the front falls
    away from the neck when the shirt is worn open. front: height of the stand there. beside: share of the fall that is left
    over the shoulders, where a big collar would stand off. behind: how much higher it lies in the nape, where coarse
    cloth bridges the hollow. shade: how light it is between the front edge of the leaf and what it lies on."""
    a = gap + (np.pi - gap) * np.linspace(0, 1, 5 if is_far() else steps) ** 1.15
    way = np.stack([np.sin(a), np.zeros_like(a), np.cos(a)], 1)
    side = np.stack([np.cos(a), np.zeros_like(a), -np.sin(a)], 1)
    fore = np.exp(-0.5 * ((a - gap) / 0.80) ** 2)
    tip = np.exp(-0.5 * ((a - gap) / 0.34) ** 2)
    lift = lift + behind * np.clip(-1.3 * np.cos(a), 0, 1)
    high = stand * (1 - (1 - front) * fore)
    away = open_ * fore
    # worn open, the stand goes down inside the shirt, in front; outside one would see it beside the leaf
    base = ring(f, a, -0.004 if open_ else off * 0.4, -0.007 + (root + 0.007) * np.clip(1.5 * np.cos(a) + 0.4, 0, 1), y, slope)
    fold = ring(f, a, off + away * 0.7, high, y, slope)
    if open_:
        base += (fold - base) * (0.92 * np.exp(-0.5 * ((a - gap) / 0.42) ** 2))[:, None]      # it ends where the leaf begins
    crest = ring(f, a, off + thick + away, high - 0.0015, y, slope)
    # the leaf goes down from the fold and slides over whatever is in its way
    length = (fall + (point - fall) * tip) * (1 - (1 - beside) * np.sin(a) ** 4)
    go = np.array([0, -1.0, 0]) + way * 0.16 + side * (tip * spread)[:, None]
    go /= np.linalg.norm(go, axis=1, keepdims=True)
    edge = crest.copy()
    n = 10
    for _ in range(n):
        edge = edge + go * (length / n)[:, None]
        g, _ = gradient(f, edge)
        deep = np.maximum(lift - f(edge), 0)
        edge = edge + g * deep[:, None]
        into = np.minimum(np.sum(go * g, 1), 0) * (deep > 0)
        go = go - g * into[:, None]
        go /= np.linalg.norm(go, axis=1, keepdims=True)
    mid = crest * 0.45 + edge * 0.55
    for _ in range(3):
        g, _ = gradient(f, mid)
        mid = mid + g * np.maximum(lift + 0.0030 - f(mid), 0)[:, None]
    mid = mid + way * 0.0015
    g, _ = gradient(f, edge)
    under = edge - g * np.minimum(thick, f(edge) + 0.001)[:, None] - go * 0.001
    if is_far():
        p = smooth_strip([crest, edge], way + [0, 0.3, 0], slot, mat, [1.0, 0.98])
        p.uv[:, 0] -= p.uv[:, 0].max()
        return p.weigh().mirrored()
    # the inside of the stand and the leaf meet in a sharp edge: two skins
    inner = smooth_strip([base, fold], -way, slot, mat, [0.30, 0.62], [0, 0])
    p = smooth_strip([fold, crest, mid, edge, under], way + [0, 0.3, 0], slot, mat, [0.85, 1.0, 1.0, 0.98, 0.35], [80, 150, 0, 200, 0], thin=EDGE)
    p = join(inner, p)
    back = np.abs(p.v[:, 0]) < 1e-3
    p.v[back, 0] = 0
    p.n[back, 0] = 0
    p.uv[:, 0] -= p.uv[:, 0].max()
    # the short front edge of the leaf
    e = Part(np.array([crest[0], mid[0], edge[0], under[0], fold[0]]), [(0, 1, 4), (1, 3, 4), (1, 2, 3)], np.tile(way[0] - side[0] * EDGE, (5, 1)), None, mat, slot, open=np.array([1, 1, 1, shade, shade + 0.1]))
    x = e.v[e.t]
    cr = np.cross(x[:, 1] - x[:, 0], x[:, 2] - x[:, 0])
    bad = np.sum(cr * side[0], 1) > 0
    e.t[bad] = e.t[bad][:, ::-1]
    return join(p.weigh(), e.weigh()).mirrored()


ARMS = (SHOULDER, body.ARM)
LEGS = (np.array([0.102, 1.0, -0.005]), np.eye(3))


def tube_band(f, at, width, thick, slot=2, sides=10, mat='cloth', tight=0.0, inside=0.03, roll=False, limb=ARMS, tilt=0.0, close=None):
    """A cuff or a turn-up round a limb, from `at` (metres down the limb) upwards by `width`. close: volume of what
    comes out of it; the inside runs up to it, so that nobody looks into a hollow sleeve."""
    start, turn = limb
    if is_far():
        sides = 6
    elif roll and limb is ARMS:
        sides = 14
    a = 2 * np.pi * np.arange(sides) / sides
    ring = np.stack([np.cos(a), np.zeros(sides), np.sin(a)], 1)

    def round_(t, off):
        lo, hi = np.zeros(sides), np.full(sides, 0.12)
        c = np.stack([np.zeros(sides), np.full(sides, -t), np.zeros(sides)], 1)
        for _ in range(26):
            m = (lo + hi) / 2
            d = f(start + (c + ring * m[:, None] + np.stack([0 * a, tilt * ring[:, 2] * m, 0 * a], 1)) @ turn.T)
            lo, hi = np.where(d < off, m, lo), np.where(d < off, hi, m)
        return c + ring * lo[:, None] + np.stack([0 * a, tilt * ring[:, 2] * lo, 0 * a], 1)
    if roll:
        prof = [(at - width - 0.001, 0.0005, 0.35), (at - width + 0.006, thick * 0.86, 1.0), (at - width * 0.45, thick * 1.08, 1.0), (at - 0.005, thick * 0.92, 1.0), (at + 0.002, thick * 0.25, 0.6), (at - inside, -0.006, 0.12)]
    else:
        prof = [(at - width - 0.002, -0.001, 0.4), (at - width, thick, 1.0), (at, thick - tight, 1.0), (at + 0.0022, thick - tight - 0.0028, 0.6), (at - inside, -0.005, 0.1)]
    outer = 2
    if is_far():
        prof, outer = [prof[1], prof[-3]], 0
    rows = [round_(t, o) for t, o, _ in prof]
    if is_far():
        rows = [r * [1.10, 1, 1.10] for r in rows]      # six corners have to go round something round
    if close is not None and not is_far():
        g, f = f, close
        rows[-1] = round_(at - 0.010, 0.0004)
        f = g
    v = np.concatenate(rows)
    t = []
    k = np.arange(sides)
    j = (k + 1) % sides
    for r in range(len(rows) - 1):
        t += [np.stack([k + r * sides, j + r * sides, j + (r + 1) * sides], 1), np.stack([k + r * sides, j + (r + 1) * sides, k + (r + 1) * sides], 1)]
    t = np.concatenate(t)
    n = np.zeros_like(v)
    x = v[t]
    c = np.cross(x[:, 1] - x[:, 0], x[:, 2] - x[:, 0])
    for q in range(3):
        np.add.at(n, t[:, q], c)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    if np.sum(n[outer * sides:(outer + 1) * sides] * ring) < 0:
        t, n = t[:, ::-1], -n
    # the cloth coordinate runs round the arm: one more column where it closes
    tv, extra = t.copy(), {}
    uv = np.concatenate([np.stack([a * 0.288 / (2 * np.pi), np.full(sides, -r[0])], 1) for r in prof])
    v2, n2, uv2, op = list(v), list(n), list(uv), list(np.concatenate([np.full(sides, r[2]) for r in prof]))
    for i, f3 in enumerate(t):
        cols = f3 % sides
        if cols.max() - cols.min() > sides / 2:
            for c3 in range(3):
                if cols[c3] < sides / 2:
                    key = int(f3[c3])
                    if key not in extra:
                        extra[key] = len(v2)
                        v2.append(v[key]); n2.append(n[key]); uv2.append(uv[key] + [0.288, 0]); op.append(op[key])
                    tv[i, c3] = extra[key]
    p = Part(start + np.array(v2) @ turn.T, tv, np.array(n2) @ turn.T, uv2, mat, slot, open=op)
    # a rolled sleeve sits above the elbow and stays round when that bends
    return (p.hold('upperarm_l') if roll and limb is ARMS else p.weigh()).mirrored(weld=False)


# --- garments ---------------------------------------------------------------------------------------------------

def front_only(wide=0.088, low=1.03):
    """What can be seen of a shirt under something else: a wedge that narrows downwards."""
    return lambda p: np.maximum(np.maximum(np.abs(p[:, 0]) - (0.030 + (wide - 0.030) * ramp(p[:, 1], low, 1.24)) - 0.06 * ramp(p[:, 1], 1.24, 1.34), low - p[:, 1]), 0.0 - p[:, 2])


def shirt(fine=900, neck='collar', sleeves='long', hem=None, tucked=False, ease=0.010, under=False, detail=True, buttons=5, low=1.238, apron=False, shape=None):
    """neck: 'collar' (buttoned) or 'open' down to `low`. sleeves: 'long', 'rolled' or 'short'. under: only what shows
    under something with an open neck, down to this height. apron: leaves out what a bib apron hides. shape: a volume in place of the usual
    trunk, for dresses."""
    end = {'long': WRIST - 0.040, 'rolled': 0.202, 'short': 0.185}[sleeves]
    arm = {'long': (0.012, 0.015, 0.0070 if under else 0.0100), 'rolled': (0.013, 0.015, 0.012), 'short': (0.015, 0.018, 0.012)}[sleeves]
    loose_ = (0.0, 0.0) if shape else (-0.004, 0.0) if tucked else (0.006, 0.002)
    g = top(ease, *loose_, arm, end=end, over=None if tucked or under or shape else 0.019, throat=0.0055, tuck={'long': 0.004, 'rolled': 0.002, 'short': 0.0}[sleeves],
            shape=shape or hang, folds=1.0)
    wide = 0.040
    v = vee(low, NECK[0] - 0.012, wide, 0.9)
    if neck == 'open':
        # the open front lies on the chest
        f = lambda p: g(p) + 0.0060 * np.exp(-np.maximum(-v(p), 0) / 0.022) * ramp(p[:, 1], low - 0.02, low + 0.03) * ramp(p[:, 2], -0.015, 0.025)
    else:
        f = g
    y0 = hem or (0.925 if tucked else 0.845)
    cuts = [(above(y0, 0.05), None if tucked or under else HEM), (end_of_sleeve(end), None if sleeves != 'short' else (0.0045, 0.022)), (neckline(NECK[0] - (0.016 if neck == 'open' else 0.002)), None)]
    if neck == 'open':
        cuts.append((v, (0.0035, 0.010)))
    if under:
        cuts.append((front_only(low=1.03 if under is True else under), None))
    if apron:
        cuts.append((behind_apron(), None))
    room = {**SEW, 'lo': (-0.02, min(y0, 0.79) - 0.05, -0.24 if shape else -0.20), 'hi': (0.60, 1.42, 0.25 if shape else 0.22)}
    parts = [sew(f, triangles=fine / 2, cuts=cuts, seams=[] if under else [armhole], region=lies_on_arm, dress=TWO, wish=finer_at_elbow(end), weigh=dict(skirt=0.0 if tucked else 1.0), **room)]
    if neck == 'collar':
        parts.append(collar(f, gap=0.13, stand=0.027 if under else 0.024, fall=0.028 if under else 0.034, lift=0.0050, behind=0.0 if under else 0.003))
    else:
        r = ring(f, [0.65], 0.0)[0]
        parts.append(collar(f, gap=float(np.arcsin(min(wide / np.hypot(r[0], r[2] + 0.026), 0.95))) - 0.02, open_=0.006, spread=0.75, point=0.062, fall=0.036, stand=0.022, front=0.45, root=-0.026))
    if sleeves == 'long':
        # cuffs are laid over the bare arm, not over the folds of the sleeve, so that layers keep their distance
        parts.append(tube_band(body.arm(arm[2]), WRIST - 0.003, 0.034 if under else 0.044, 0.0024, close=body.arm()))
    elif sleeves == 'rolled':
        parts.append(tube_band(body.arm(0.0125), 0.232, 0.052, 0.0100, roll=True, close=body.arm()))
    if detail and buttons and not under:
        top_y = 1.300 if neck == 'collar' else low - 0.012
        ys = np.linspace(top_y, y0 + 0.07, buttons)
        if apron:
            ys = ys[ys > 1.232]
        if len(ys):
            p = onto(f, np.stack([0 * ys, ys, 0 * ys], 1), (0, 0, 1), 0.0, 0.2)
            g, _ = gradient(f, p)
            for a, b in zip(p, g):
                parts.append(button(a, b * [0, 1, 1], 0.0068, 0.0028).weigh(skirt=0.0 if tucked else 1.0))
    return join(*parts)


def bowtie(size=0.052, wide=0.040, y=1.338, fat=0.62):
    """Tied by hand, a little fat."""
    f = torso(0.010, 0.0, over=None, throat=0.0100)
    b = bow(f, (0, y, 0.0), (0, 0.10, 1), size, wide, slot=1, fat=fat, lift=0.007)
    neck = body.neck()
    p = b.weigh()
    return p


def trousers(fine=700, ease=0.012, turn_up=0.0, bottom=0.056, waist=0.935, folds=1.0, wide=0.0, crease=0.0, apron=False, tuck=None, clip=None):
    """Straight legs with a knee that has been sat in and cloth that rests on the shoe. turn_up: width of a turned-up
    end (slot 2). crease: height of a pressed fold in front. apron: leaves out what a bib apron hides. tuck: height of the
    boots they are tucked into. clip: height of the clips that hold them to the ankle."""
    if tuck:
        bottom, thin = tuck - 0.035, body.leg(0.0035)
    rows = [(a, b + wide * w, c + wide * w, d, 2.0, x) for (a, b, c, d, _, x), w in zip(LEG, (1, 1, 0.8, 0.6, 0.4, 0.2, 0.05, 0, 0))]
    leg = Stack(rows)
    seat = body.seat(ease * 0.7)
    trunk = body.trunk_stack
    m = np.array([-1.0, 1, 1])

    def f(p):
        q = np.where(p[:, 0:1] < 0, p * m, p)
        a = np.arctan2(q[:, 0] - 0.098, q[:, 2])
        y = q[:, 1]
        e = np.full(len(p), ease * 0.75)
        if folds:
            knee = np.exp(-0.5 * ((y - 0.470) / 0.045) ** 2)
            e = e + folds * 0.0105 * knee * (0.30 + 0.70 * ramp(-q[:, 2], -0.03, 0.03)) * ridge((y - 0.47) / 0.062 + 0.5 + 0.22 * np.sin(a))
            low = np.exp(-0.5 * ((y - (bottom + 0.066)) / 0.040) ** 2)
            if clip:                            # what is held lies flat, and stands off the heel below
                low = low * (1 - np.exp(-0.5 * ((y - clip) / np.where(y < clip, 0.012, 0.030)) ** 2))
                e = e + 0.009 * (1 - ramp(y, bottom + 0.020, clip - 0.006)) * ramp(-q[:, 2], 0.0, 0.05)
            e = e + folds * 0.0125 * low * ridge((y - bottom) / 0.064 + 0.16 * np.sin(a + 0.5))
            hip = np.exp(-0.5 * ((y - 0.80) / 0.045) ** 2) * ramp(q[:, 2], 0.0, 0.05)
            e = e + folds * 0.006 * hip * ridge((y + 0.55 * q[:, 0]) / 0.064)
        if crease:
            e = e + crease * (np.exp(-np.abs(a) / 0.22) + 0.6 * np.exp(-(np.pi - np.abs(a)) / 0.22)) * ramp(y, bottom, bottom + 0.05) * (1 - ramp(y, 0.70, 0.86))
        d = leg(q, e)
        if tuck:                                # cloth that is drawn in by the boot and bulges over it
            into = ramp(y, tuck - 0.004, tuck + 0.050)
            d = thin(q) + (d - thin(q)) * into - 0.0070 * np.exp(-0.5 * ((y - tuck - 0.040) / 0.020) ** 2)
        if wide:                                # wide legs that touch would be sewn together
            d = np.maximum(d, (0.022 if turn_up else 0.011) - q[:, 0] - 0.2 * ramp(y, 0.64, 0.74))
        d = smin(d, seat(q), 0.05)
        o = smin(leg(q * m, ease * 0.75), seat(q * m), 0.05)
        return smin(smin(d, o, 0.012), trunk(p, ease), 0.045)
    cuts = [(below(waist), HEM if waist > 0.95 else None), (above(bottom, 0.0 if tuck else 0.30), None if turn_up or tuck else (0.005, 0.0))]
    if apron:
        shape = apron_shape(less=0.085)
        cuts.append((lambda p: -np.maximum(shape(p), 0.665 - p[:, 1]), None))
    parts = [sew(f, (-0.02, 0.0, -0.20), (0.26, waist + 0.05, 0.20), 0.0085, fine / 2, cuts=cuts, region=lambda c: np.zeros(len(c), int), dress=(Dress(round_leg),),
                 wish=lambda v, n: 1.0 - 0.25 * np.exp(-0.5 * ((v[:, 1] - 0.47) / 0.05) ** 2) - 0.28 * np.exp(-0.5 * ((v[:, 1] - bottom - 0.06) / 0.05) ** 2))]
    if turn_up:
        parts.append(tube_band(f, 1.0 - bottom + 0.004, turn_up, 0.007, slot=2, sides=12, roll=True, limb=LEGS, tilt=0.30, inside=0.02))
    return join(*parts)


SKIRT = [  # height, half width, half depth, middle
    (0.380, 0.212, 0.150, 0.012), (0.500, 0.206, 0.148, 0.012), (0.620, 0.200, 0.147, 0.010), (0.740, 0.195, 0.145, 0.006), (0.840, 0.189, 0.142, 0.002),
    (0.920, 0.181, 0.136, 0.000), (0.985, 0.170, 0.128, 0.002), (1.050, 0.164, 0.125, 0.004), (1.130, 0.165, 0.126, 0.002), (1.200, 0.168, 0.126, -0.003),
    (1.255, 0.157, 0.113, -0.010), (1.305, 0.118, 0.092, -0.017), (1.350, 0.076, 0.076, -0.020),
]
skirt_stack = Stack(SKIRT)


def turned(p):
    """Way round the body from the middle of the front, in metres, and height."""
    a = np.arctan2(p[:, 0], p[:, 2] + 0.01)
    return np.abs(a) * 0.170, p[:, 1]


def plate(s, y, cs, cy, hs, hy, r):
    """A rounded rectangle in the unrolled cloth."""
    dx, dy = np.abs(s - cs) - (hs - r), np.abs(y - cy) - (hy - r)
    return np.sqrt(np.maximum(dx, 0) ** 2 + np.maximum(dy, 0) ** 2) + np.minimum(np.maximum(dx, dy), 0) - r


def apron_shape(bib=1.225, bottom=0.470, half=0.350, less=0.0):
    """The outline of a bib apron in the unrolled cloth, `less` metres smaller all round."""
    def outline(p):
        s, y = turned(p)
        top_ = plate(s, y, 0.0, (bib + 0.90) / 2, 0.098 + 0.05 * (1 - ramp(y, 1.02, 1.12)), (bib - 0.90) / 2, 0.018)
        low = plate(s, y, 0.0, (bottom + 1.022) / 2, half, (1.022 - bottom) / 2, 0.050)
        return smin(top_, low, 0.075) + less
    return outline


def behind_apron():
    shape = apron_shape(less=0.032)
    return lambda p: -shape(p)


def apron(fine=640, ease=0.014, bib=1.225, bottom=0.470, half=0.350, folds=1.0, pocket=True, strings=True, detail=True):
    """A bib apron with neck strap, wide pocket, strings and a bow at the back."""
    worn = torso(0.010, 0.006, 0.002)

    def f(p):
        a = np.arctan2(p[:, 0], p[:, 2] + 0.01)
        y = p[:, 1]
        low = 1 - ramp(y, 0.50, 0.985)
        b = np.abs(a)
        # cloth gathered by the strings falls in a few soft folds that widen downwards
        wave = np.cos(7.6 * b + 0.9 * np.sin(1.7 * b) - 0.5 + 0.8 * (y - 0.75) * np.sign(a))
        e = ease + folds * (0.0150 * low * wave * ramp(b, 0.12, 0.60) + 0.0035 * np.exp(-0.5 * ((y - 0.985) / 0.022) ** 2) * np.cos(21 * b + 1.2) * ramp(b, 0.45, 0.9))
        e = e - 0.0060 * np.exp(-0.5 * ((y - 1.013) / 0.015) ** 2) * ramp(b, 0.35, 0.8)
        return smin(skirt_stack(p, e), worn(p) - 0.0065, 0.030)

    main = sew(f, (-0.02, bottom - 0.05, -0.20), (0.27, bib + 0.05, 0.22), 0.0085, fine / 2, cuts=[(apron_shape(bib, bottom, half), (0.0050, 0.0))],
               region=lambda c: np.zeros(len(c), int), dress=(Dress(round_trunk),), weigh=dict(skirt=1.0))
    parts = [main]
    under = top(0.010, 0.006)
    if detail:
        # a strap round the neck, buttoned onto the bib

        def way(p):                         # on the bib in front, under the collar at the shoulder
            d = under(p)
            return d + (np.minimum(f(p) - d, 0)) * (1 - ramp(p[:, 1], bib + 0.005, 1.275)) - 0.003 * ramp(p[:, 1], 1.285, 1.315)
        pts = np.array([[0.053, bib - 0.036, 0.13], [0.058, bib - 0.004, 0.125], [0.080, 1.285, 0.080], [0.094, 1.325, 0.005], [0.071, 1.330, -0.062], [0.028, 1.3230, -0.099], [0.0, 1.3220, -0.103]])
        s = ribbon(way, pts, 0.022, 0.0045, columns=9, slot=1).weigh()
        s.v[np.abs(s.v[:, 0]) < 3e-3, 0] = 0
        parts.append(s.mirrored(weld=False))
        p = onto(f, np.array([[0.055, bib - 0.024, 0.0]]), (0, 0, 1), 0.0, 0.2)
        g, _ = gradient(f, p)
        b = button(p[0] + g[0] * 0.0050, g[0], 0.0085, 0.0035, slot=3).weigh(skirt=1.0)
        parts += [b, b.flipped()]
    if pocket:
        c = onto(f, np.array([[0, 0.845, 0.0]]), (0, 0, 1), 0.0, 0.25)[0]
        q = patch(f, c, (0, 0, 1), (0, 1, 0), 0.118, 0.074, 0.005, nx=6 if detail else 3, ny=3 if detail else 2, bulge=0.004, gape=0.021, slot=1)
        parts.append(q.weigh(skirt=1.0))
    if strings:
        a = np.linspace(half / 0.170 - 0.02, np.pi, 5)
        pts = np.stack([np.sin(a) * 0.19, np.full(5, 1.012), np.cos(a) * 0.14 - 0.01], 1)
        s = ribbon(under, pts, 0.020, 0.006, columns=6, slot=1).weigh(skirt=1.0)
        s.v[np.abs(s.v[:, 0]) < 1.5e-3, 0] = 0
        parts.append(s.mirrored(weld=False))
        if detail:
            parts.append(bow(under, (0, 1.012, -0.11), (0, 0, -1), 0.062, 0.020, slot=1, tails=0.15).weigh(skirt=1.0))
    return join(*parts)


def bow(f, at, way, size, wide, slot=1, tails=0.0, mat='cloth', lift=0.006, fat=0.5, loops=True):
    """A tied bow: two loops, a knot, two tails. Without loops it is the knot of a scarf, with two broad ends."""
    way = np.asarray(way, float) / np.linalg.norm(way)
    c = onto(f, np.asarray([at], float), way, lift, 0.1)[0]
    up = np.array([0, 1.0, 0]) - way * way[1]
    up /= np.linalg.norm(up)
    side = np.cross(up, way)
    v, t, n, uv, op = [], [], [], [], []

    def strip(rows, hint):
        k0 = len(v)
        r = np.array(rows)
        if is_far():
            r = r[::2, ::2] if len(rows) % 2 else r[[0, -1]]
            rows = list(r)
        m = len(rows[0])
        nn = np.zeros_like(r)
        tt = []
        for i in range(len(rows) - 1):
            for j in range(m - 1):
                a, b = i * m + j, i * m + j + 1
                tt += [(a, b, b + m), (a, b + m, a + m)]
        flat_ = r.reshape(-1, 3)
        tt = np.array(tt)
        x = flat_[tt]
        cr = np.cross(x[:, 1] - x[:, 0], x[:, 2] - x[:, 0])
        q = np.zeros_like(flat_)
        for j in range(3):
            np.add.at(q, tt[:, j], cr)
        q /= np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-12)
        if np.sum(q @ hint) < 0:
            tt, q = tt[:, ::-1], -q
        v.extend(flat_); n.extend(q); t.extend(tt + k0)
        long, broad = (float(np.linalg.norm(np.diff(r, axis=k), axis=2).mean()) for k in (0, 1))
        uv.extend([[a * long, b * broad] for a in range(len(rows)) for b in range(m)])
        op.extend([1.0] * len(flat_))
    h = wide * 0.5
    for s in (1, -1):
        # a loop seen from the front: a pillow that is pinched at the knot
        rows = []
        for u in np.linspace(0, 1, 5):
            r = size * u
            w = h * (0.42 + 1.05 * np.sin(np.pi * min(u * 0.72, 1)) ** 0.8)
            d = fat * size * 0.55 * np.sin(np.pi * (0.10 + 0.86 * u)) ** 0.8
            m = c + side * s * (0.004 + r) - up * (0.10 * r * u)
            rows.append([m + up * w - way * 0.001, m + up * w * 0.55 + way * d, m + way * d * 1.08, m - up * w * 0.55 + way * d, m - up * w - way * 0.001])
        if loops:
            strip(rows, way)
        if tails and not loops:
            rows = []
            for u, w in ((0.0, 0.22), (0.25, 0.62), (0.70, 0.95), (1.0, 0.30)):
                m = c + side * s * (0.004 + tails * 0.52 * u) - up * (tails * u) + way * (0.004 + 0.012 * np.sin(np.pi * u * 0.8))
                g = side * up[1] * wide * w * 0.5 + up * s * wide * w * 0.18
                rows.append([m + g, m + way * 0.004, m - g])
            strip(rows, way)
        elif tails and not is_far():
            rows = []
            for u in np.linspace(0, 1, 4):
                m = c + side * s * (0.006 + tails * 0.20 * u + 0.004 * np.sin(5 * u)) - up * (tails * u) + way * (0.004 + 0.008 * np.sin(np.pi * u))
                w = h * (0.62 + 0.25 * u)
                rows.append([m + side * w, m - side * w])
            strip(rows, way)
    k = 0.0075 + wide * 0.10
    rows = []
    for u in np.linspace(-1, 1, 4):
        w = k * (1.0 - 0.18 * u * u)
        rows.append([c + up * u * h * 0.74 + side * w - way * 0.001, c + up * u * h * 0.74 + side * w * 0.6 + way * (0.012 + fat * 0.012), c + up * u * h * 0.74 - side * w * 0.6 + way * (0.012 + fat * 0.012), c + up * u * h * 0.74 - side * w - way * 0.001])
    strip(rows, way)
    return Part(np.array(v), np.array(t), np.array(n), np.array(uv), mat, slot, open=np.array(op))


# --- shoes --------------------------------------------------------------------------------------------------------

SHAFT = [  # height, half width, half depth, middle (z), power, middle (x): a boot round the calf
    (0.060, 0.0415, 0.052, -0.014, 2.0, 0.102), (0.120, 0.0440, 0.0510, -0.017, 2.0, 0.101), (0.200, 0.0530, 0.0580, -0.018, 2.0, 0.100),
    (0.300, 0.0625, 0.0675, -0.016, 2.0, 0.100), (0.380, 0.0655, 0.0705, -0.012, 2.0, 0.099),
]


def boot(fine=200, high=0.300, mat='leather', laces=0, rim=0.016, toe=1.08, wide=1.05):
    """A shoe with a shaft up to the calf. mat: 'leather' or 'rubber'. rim: width of a band at the top in slot 3. Trousers go
    into it with `tuck`, or over it."""
    return shoe(fine, 1.0, wide, high, toe, laces=laces, mat=mat, shaft=True, rim=rim)


def shoe(fine=150, long=1.0, wide=1.0, high=0.085, toe=1.0, heel=0.012, laces=2, slot=1, detail=True, mat='leather', shaft=False, rim=0.0):
    """A stout round shoe with a welt and a heel."""
    c = body.AT['foot_l']
    x0 = 0.103
    front, back = 0.186 * long, -0.078
    upper = union(0.030,
                  ellipsoid((x0 + 0.001, 0.036, 0.112 * long), (0.0475 * wide, 0.040 * toe, 0.074 * long)),
                  ellipsoid((x0 - 0.001, 0.047, 0.020), (0.0400 * wide, 0.046, 0.090)),
                  ellipsoid((x0 - 0.002, 0.046, -0.036), (0.0370 * wide, 0.052, 0.043)),
                  capsule((x0 - 0.002, 0.060, -0.022), (x0 - 0.003, 0.150, -0.020), 0.041, 0.043))
    if shaft:
        low, leg = upper, Stack([r for r in SHAFT if r[0] < high + 0.09])
        crease = lambda p: 0.0030 * np.exp(-0.5 * ((p[:, 1] - 0.118) / 0.022) ** 2) * ridge((p[:, 1] + 0.35 * p[:, 2]) / 0.026)
        upper = lambda p: smin(low(p), leg(p) - crease(p), 0.030)
    floor = 0.020
    opening = (lambda p: p[:, 1] - high - 0.12 * p[:, 2]) if shaft else (lambda p: p[:, 1] - high - 0.05 * (-p[:, 2] - 0.02) - 1.6 * np.maximum(p[:, 2] - 0.004, 0))
    cuts = [(lambda p: floor - p[:, 1], None), (opening, (0.005, 0.020) if shaft else (0.005, 0.0))]
    main = sew(upper, (0.01, -0.01, -0.13), (0.20, high + 0.09, 0.22), 0.0055, fine, cuts=cuts, half=False, region=lambda q: np.zeros(len(q), int),
               dress=(Dress(flat, mat, slot),), small=0.008, large=0.05, spread=0.02)
    # the sole: an outline that stands out a little
    k = 8 if is_far() else 14
    a = 2 * np.pi * np.arange(k) / k
    mid = np.array([x0, 0.020, 0.5 * (front + back)])
    way = np.stack([np.sin(a), np.zeros(k), np.cos(a)], 1)
    lo, hi = np.zeros(k), np.full(k, 0.2)
    p0 = np.stack([np.full(k, mid[0]), np.full(k, 0.026), mid[2] + 0.0 * a], 1)
    stretch = np.stack([np.sin(a) * 0.62, np.zeros(k), np.cos(a)], 1)
    for _ in range(26):
        m = (lo + hi) / 2
        d = upper(p0 + stretch * m[:, None])
        lo, hi = np.where(d < 0, m, lo), np.where(d < 0, hi, m)
    edge = p0 + stretch * lo[:, None]
    out = edge - p0
    out[:, 0] *= 1.6
    out /= np.linalg.norm(out, axis=1, keepdims=True)
    arch = 0.007 * np.exp(-0.5 * ((edge[:, 2] - 0.028) / 0.022) ** 2)
    rise = 0.010 * ramp(edge[:, 2], 0.13, 0.20)
    rows = [edge * [1, 0, 1] + [0, 0.0265, 0] + out * -0.004 + np.outer(rise * 0.4, [0, 1, 0]), edge * [1, 0, 1] + [0, 0.0235, 0] + out * 0.0055 + np.outer(rise * 0.7, [0, 1, 0]),
            edge * [1, 0, 1] + out * 0.0045 + np.outer(0.0015 + arch + rise, [0, 1, 0])]
    v = np.concatenate(rows)
    nn = np.concatenate([out * 0.3 + [0, 1, 0], out + [0, 0.25, 0], out * 0.5 - [0, 0.8, 0]])
    nn /= np.linalg.norm(nn, axis=1, keepdims=True)
    i = np.arange(k)
    j = (i + 1) % k
    t = []
    for r in range(2):
        t += [np.stack([i + r * k, i + (r + 1) * k, j + (r + 1) * k], 1), np.stack([i + r * k, j + (r + 1) * k, j + r * k], 1)]
    t = np.concatenate(t)
    b = np.arange(k) + 2 * k
    fan = []
    lo_i, hi_i = 0, k - 1
    order = [0]
    for q in range(1, k // 2 + 1):
        order += [q, k - q] if q != k - q else [q]
    for q in range(len(order) - 2):
        x, y, z = (b[order[q + s]] for s in range(3))
        fan.append((x, y, z))
    t = np.concatenate([t, np.array(fan)])
    x = v[t]
    cr = np.cross(x[:, 1] - x[:, 0], x[:, 2] - x[:, 0])
    bad = np.sum(cr * nn[t].mean(1), 1) < 0
    t[bad] = t[bad][:, ::-1]
    sole = Part(v, t, nn, np.stack([v[:, 0], v[:, 2]], 1), 'rubber', 2, open=np.concatenate([np.full(k, 0.6), np.ones(k), np.full(k, 0.5)]))
    if is_far():
        sole.t = sole.t[np.all((sole.t >= k), 1) & np.any(sole.t < 2 * k, 1)]
        sole = sole.compact()
    parts = [main, sole]
    if rim and shaft and not is_far():
        k = np.arange(11) % 10
        a = 2 * np.pi * k / 10
        way = np.stack([np.sin(a), 0 * a, np.cos(a)], 1)
        ring = lambda up, lift: onto(upper, np.array([0.100, high, -0.014]) + way * 0.02 + np.stack([0 * a, up + 0.12 * (way[:, 2] * 0.066 - 0.014), 0 * a], 1), way, lift, 0.12)
        parts.append(smooth_strip([ring(-rim, 0.0005), ring(-rim + 0.003, 0.0045), ring(0.001, 0.0045), ring(0.003, -0.003)], way, 3, mat, [0.6, 1.0, 1.0, 0.5]))
    if detail and laces and not is_far():
        for q in range(laces):
            z = 0.050 + 0.023 * q
            pts = np.array([[x0 - 0.017, 0.2, z], [x0, 0.2, z + 0.002], [x0 + 0.017, 0.2, z]])
            pts = onto(upper, np.stack([pts[:, 0], np.full(3, 0.06), pts[:, 2]], 1), (0, 1, 0.25), 0.001, 0.09)
            parts.append(ribbon(upper, pts, 0.0065, 0.0028, 0.002, per=1, slot=3))
    p = join(*[weigh_foot(q) for q in parts])
    return p.mirrored(weld=False)


def weigh_foot(p):
    """Shoes bend at the ball of the foot and follow the shin at the top."""
    import weights
    J = weights.J
    w = np.zeros((len(p.v), weights.N))
    y, z = p.v[:, 1], p.v[:, 2]
    toe = ramp(z, 0.092, 0.132)
    shin = ramp(y, 0.080, 0.150)
    w[:, J['ball_l']] = toe
    w[:, J['foot_l']] = (1 - toe) * (1 - shin)
    w[:, J['calf_l']] = (1 - toe) * shin
    p.w = w
    return p
