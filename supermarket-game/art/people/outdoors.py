"""Coats and jackets: one closed shell from the shoulders down, open at the throat or buttoned up, with lapels that are
folded out of the front, a big collar, and the edge of the upper front as one raised line. And the boiler suit, for those
who work in the rain."""
import numpy as np

import body
import wardrobe
import weights
from body import SHOULDER, WRIST
from cloth import EDGE, Dress, Part, is_far, join, onto, patch, round_arm, round_trunk, sew
from gowns import buttoned, hanging, waistband
from items import rod
from volume import Stack, gradient, ramp

COAT = [  # height, half width, half depth, middle
    (0.250, 0.198, 0.146, 0.000), (0.420, 0.194, 0.143, 0.000), (0.560, 0.189, 0.140, 0.000), (0.700, 0.183, 0.136, -0.001), (0.800, 0.177, 0.131, -0.003),
    (0.860, 0.173, 0.126, -0.004), (0.920, 0.167, 0.120, -0.003), (0.985, 0.158, 0.113, 0.001), (1.050, 0.152, 0.110, 0.004), (1.130, 0.155, 0.111, 0.002),
    (1.200, 0.158, 0.111, -0.003), (1.255, 0.147, 0.099, -0.010), (1.305, 0.108, 0.079, -0.017), (1.350, 0.066, 0.062, -0.020),
]
coat_stack = Stack(COAT)


def mantle(flare, folds, hem):
    """The shape of the shell: `flare` metres wider at the hem, a few heavy folds from the hips down."""
    def f(p, ease):
        a = np.abs(np.arctan2(p[:, 0], p[:, 2] + 0.01))
        y = p[:, 1]
        down = np.clip((0.985 - y) / 0.52, 0, 1.4)
        wave = np.cos(5.2 * a + 0.8 * np.sin(1.9 * a + 0.5) - 0.9 * (y - 0.6)) * ramp(a, 0.35, 0.95)
        return coat_stack(p, ease + flare * down + folds * 0.0120 * wave * down)
    return f


def coat(fine=960, hem=0.470, front='open', low=1.115, lapel=0.060, collar=(0.030, 0.046, 0.066), double=False, buttons=3, belt=0.0, pockets='patch', breast=False,
         flare=0.012, folds=1.0, ease=0.026, waist=0.0, sleeve=WRIST - 0.006, cuffs=0.0, facing=1, detail=True, yoke=0.0, toggles=0, hood=0.0):
    """front: 'open' down to `low` with lapels, or 'closed' to the throat. collar: how high it stands, how far it falls, and
    how long its points are; a closed coat with three noughts has none. double: two rows of buttons. pockets: 'patch', 'flap', 'welt' or None. cuffs: width of a strap
    round the sleeve. facing: slot of collar and lapels. yoke: height
    from which on shoulders and back are leather, for those who carry things. toggles: so many wooden ones on cords instead of
    buttons. hood: how large a hood lies on the back. Slot 2 is the second cloth (belt, straps, yoke, cords), slot 3 the buttons."""
    shape = mantle(flare, folds, hem)
    f = wardrobe.top(ease, 0.0, waist, (ease * 0.98, ease * 1.06, ease * 0.92), end=sleeve, over=None, folds=0.9, stack=1.15, throat=0.0165, shape=shape)
    open_ = front == 'open'
    high, wide, power = 1.350, 0.064, 0.92
    y0, slope = wardrobe.beside_neck(ease), (0.48, 0.12)
    cuts = [(wardrobe.above(hem, 0.02), (0.006, 0.030)), (wardrobe.end_of_sleeve(sleeve), (0.0055, 0.024)), (wardrobe.neckline(y0, slope, 0.0165), None)]
    if open_:
        cuts.append((wardrobe.vee(low, high, wide, power), (0.004, 0.012)))
    wide_ = max(flare - 0.03, 0)
    main = sew(f, (-0.02, hem - 0.05, -0.25 - wide_), (0.60, 1.42, 0.26 + wide_), 0.0085, fine / 2, cuts=cuts, seams=[wardrobe.armhole, *([lambda p: yoke - p[:, 1]] if yoke else [])],
               region=(lambda c: np.where(wardrobe.lies_on_arm(c), 1, 2 * (c[:, 1] > yoke))) if yoke else wardrobe.lies_on_arm,
               dress=(Dress(round_trunk), Dress(round_arm), Dress(round_trunk, 'leather', 2)), wish=wardrobe.finer_at_elbow(sleeve), weigh=dict(skirt=1.0))
    parts = [main]
    stand, fall, point = collar
    if open_:
        parts.append(lapels(f, low, high, wide, power, lapel, facing))
        r = wardrobe.ring(f, [0.8], 0.0, 0.0, y0, slope)[0]
        gap = float(np.arcsin(min(wide / np.hypot(r[0], r[2] + 0.026), 0.95)))
        parts.append(wardrobe.collar(f, stand, fall, point, gap=gap, spread=0.62, lift=0.0105, slot=facing, off=0.0050, y=y0, slope=slope, open_=0.004, front=0.62, thick=0.0055, steps=11, beside=0.72))
    elif stand:
        parts.append(wardrobe.collar(f, stand, fall, point, gap=0.12, spread=0.34, lift=0.0070, slot=facing, off=0.0040, y=y0, slope=slope, front=0.80, thick=0.0055, steps=11, beside=0.72, shade=0.8))
    # the edge of the front that lies on top
    x = 0.080 if double else 0.030
    start = low - 0.004 if open_ else 1.326
    k = 4 if is_far() else round((start - hem) / 0.095)
    ys = np.concatenate([[start, start - 0.030], np.linspace(start - 0.09, hem + 0.022, k), [hem + 0.004]])
    xs = np.concatenate([[0.003 if open_ else x - 0.006, x * 0.85 if open_ else x], np.full(k, x), [x - 0.014]])
    parts.append(lip(f, np.stack([xs, ys, 0 * ys], 1), 0.028, 0.0042))
    ys = np.linspace(start - (0.022 if open_ else 0.040), max(hem + 0.17, 0.800) if hem < 0.75 else hem + 0.075, buttons)
    if toggles and not is_far():
        parts += _toggles(f, np.linspace(1.262, max(hem + 0.17, 0.830), toggles))
    elif detail and not is_far():
        for s in ((1, -1) if double else (1,)):
            parts += buttoned(f, ys, s * 0.052 if double else 0.010, 0.0115, lift=0.0030, sides=9)
    if belt:
        parts.append(waistband(f, 0.990, belt, slot=2, lift=0.0070))
        if not is_far():
            parts.append(buckle(f, 0.990, belt))
    if pockets and not is_far():
        parts += _pockets(f, pockets, 0.865 if hem < 0.75 else hem + 0.085, detail)
    if breast and not is_far():
        c = onto(f, np.array([[0.082, 1.168, 0.0]]), (0.1, 0, 1), 0.0, 0.25)[0]
        parts.append(patch(f, c, (0.30, 0.12, 1), (0.10, 1, 0), 0.030, 0.0085, 0.0050, nx=2, ny=1, slot=facing).weigh())
    if cuffs:
        parts.append(wardrobe.tube_band(f, sleeve - 0.024, cuffs, 0.0035, slot=2, inside=0.012))
    if hood:
        parts.append(_hood(f, hood, 'cloth'))
    return hanging(join(*parts))


def jacket(fine=980, hem=0.785, front='open', low=1.080, lapel=0.052, collar=(0.026, 0.036, 0.048), buttons=2, pockets='flap', breast=True, flare=0.0, folds=0.0, ease=0.0195,
           waist=-0.002, sleeve=WRIST - 0.020, **more):
    """A coat that ends at the hips."""
    return coat(fine, hem, front, low, lapel, collar, buttons=buttons, pockets=pockets, breast=breast, flare=flare, folds=folds, ease=ease, waist=waist, sleeve=sleeve, **more)


def _toggles(f, ys):
    """Wooden pegs that go through loops of cord, each cord held by a patch on either side of the front."""
    from cloth import ribbon
    parts = []
    for y in ys:
        way = (0, 0, 1)
        cord = onto(f, np.array([[x, y, 0.0] for x in (-0.050, -0.020, 0.014, 0.050)]), way, 0.0, 0.26)
        parts.append(ribbon(f, cord, 0.0095, 0.0060, 0.003, columns=5, slot=2, mat='leather'))
        for x in (-0.054, 0.056):
            c = onto(f, np.array([[x, y, 0.0]]), way, 0.0, 0.26)[0]
            parts.append(patch(f, c, (0.25 * np.sign(x), 0, 1), (0, 1, 0), 0.0125, 0.0165, 0.0062, nx=1, ny=1, slot=2, mat='leather'))
        a, b = onto(f, np.array([[0.004, y - 0.022, 0.0], [0.004, y + 0.022, 0.0]]), way, 0.0145, 0.26)
        peg = rod([a, a * 0.75 + b * 0.25, a * 0.25 + b * 0.75, b], [0.0040, 0.0070, 0.0070, 0.0040], 6, mat='wood', slot=3)
        parts.append(peg)
    return [p.weigh(skirt=1.0) for p in parts]


CAPE = [  # height, half width, half depth, middle: a bell that begins under the arms
    (0.440, 0.352, 0.292, 0.003), (0.560, 0.330, 0.268, 0.001), (0.700, 0.297, 0.236, -0.001), (0.820, 0.265, 0.207, -0.003), (0.940, 0.231, 0.178, -0.005), (1.050, 0.198, 0.150, -0.005),
    (1.130, 0.177, 0.131, -0.005), (1.200, 0.165, 0.117, -0.006), (1.255, 0.150, 0.102, -0.011), (1.305, 0.111, 0.081, -0.017), (1.350, 0.067, 0.063, -0.020),
]
cape_stack = Stack(CAPE)


def cape(fine=1050, hem=0.545, room=0.0, folds=1.0, buttons=5, hood=1.0, sleeve=WRIST - 0.036, wide=0.060, mat='cloth', soft=0.0):
    """A rain cape with sleeves, as half the harbour wears it: oilskin in one wide bell from the shoulders to the thigh, with
    a hood that lies on the back. The sleeves are as wide as the rest of it, `wide` metres of room round the wrist, so arms may
    go wherever they like and the bell hangs on. room: metres wider at the hem. soft:
    metres over which the back bends, for small people without a hood on it. Arms stand off from it: `wardrobe.OFF`."""
    def shape(p, ease):
        a = np.abs(np.arctan2(p[:, 0], p[:, 2] + 0.01))
        down = np.clip((1.150 - p[:, 1]) / 0.54, 0, 1.2)
        wave = np.cos(6.4 * a + 0.9 * np.sin(1.7 * a + 0.5) - 0.8 * (p[:, 1] - 0.6)) * ramp(a, 0.25, 0.75)
        return cape_stack(p, ease - 0.026 + room * down + folds * 0.0170 * wave * down)
    arm = (0.031, 0.043, wide)
    f = wardrobe.top(0.026, 0.0, 0.0, arm, end=sleeve, over=None, folds=0.55, stack=0.0, throat=0.0210, shape=shape)
    trunk, tube = wardrobe.torso(0.026, over=None, folds=0.0, throat=0.0210, shape=shape), wardrobe.sleeve(*arm, folds=0.0, end=sleeve)

    def on_sleeve(p):
        """Positive on the sleeves: they end where they meet the bell, far from the body."""
        q = np.abs(p) * [1, 1, 0] + p * [0, 0, 1]
        return np.minimum((q[:, 0] - SHOULDER[0]) * 0.86 - (q[:, 1] - SHOULDER[1]) * 0.51 - 0.004, trunk(q) - tube(q))
    y0, slope = wardrobe.beside_neck(0.030), (0.48, 0.12)
    cuts = [(wardrobe.above(hem, 0.02), (0.0060, 0.034)), (wardrobe.end_of_sleeve(sleeve), (0.0060, 0.050)), (wardrobe.neckline(y0, slope, 0.0210), None)]
    parts = [sew(f, (-0.02, hem - 0.05, -0.36 - room), (0.64, 1.42, 0.36 + room), 0.0090, fine / 2, cuts=cuts, seams=[on_sleeve], region=lambda c: on_sleeve(c) > 0,
                 dress=(Dress(round_trunk, mat), Dress(round_arm, mat)), wish=wardrobe.finer_at_elbow(sleeve)),
             wardrobe.collar(f, 0.030, 0.040, 0.052, gap=0.10, spread=0.30, lift=0.0070, slot=1, off=0.0040, y=y0, slope=slope, front=0.80, thick=0.0055, steps=9, beside=0.72, mat=mat)]
    ys = np.concatenate([[1.322, 1.292], np.linspace(1.22, hem + 0.004, 4 if is_far() else 7)])
    parts.append(lip(f, np.stack([np.full(len(ys), 0.026), ys, 0 * ys], 1), 0.026, 0.0042))
    if not is_far():
        parts += buttoned(f, np.linspace(1.285, hem + 0.16, buttons), 0.008, 0.0105, lift=0.0030, sides=8)
        parts += _pockets(f, 'flap', 0.850, True)
    if hood:
        parts.append(_hood(f, hood, mat))
    return _bell(join(*parts), on_sleeve, soft)


def _bell(part, on_sleeve, soft):
    """Cloth that stands off the body: what lies outside the sleeves is weighed as if it lay on the trunk, or it would take
    itself for a piece of the arm and go up with it like a wing."""
    v = part.v
    near = np.minimum(np.abs(v[:, 0]), 0.140)
    trunk = v.copy()
    trunk[:, 0] = np.sign(v[:, 0]) * (np.abs(v[:, 0]) + (near - np.abs(v[:, 0])) * ramp(1.215 - v[:, 1], 0.0, 0.070))
    on = ramp(on_sleeve(v), -0.034, 0.012)[:, None]
    bends = [weights.field(trunk + [0, dy, 0], skirt=1.0) for dy in ((-soft, -soft / 2, 0, soft / 2, soft) if soft else (0,))]
    part.w = weights.field(v, skirt=1.0) * on + sum(bends) / len(bends) * (1 - on)
    return part


def _hood(f, size, mat):
    """A hood that has been let down: a soft roll round the back of the collar that hangs to a point."""
    n, m = (7, 5) if is_far() else (13, 8)
    a = np.linspace(-1, 1, n)
    b = np.linspace(0, 1, m)
    v = []
    for s in a:
        w = np.pi - s * 1.75
        root = np.array([0.078 * np.sin(w), 1.352 - 0.030 * abs(s) ** 2 - 0.004, 0.066 * np.cos(w) - 0.026])
        way = np.array([np.sin(w), 0, np.cos(w)])
        # It runs out under the points of the collar.
        full = size * (0.004 + 0.096 * (1 - s * s) ** 0.6)
        deep = size * (0.006 + 0.189 * (1 - abs(s) ** 1.6))
        for k in b:
            # over the collar, outwards, and down the back
            v.append(root + way * (0.006 + full * np.sin(np.pi * min(k * 0.95 + 0.08, 1)) ** 0.8 + 0.020 * k) + np.array([0, 0.020 * np.sin(np.pi * min(2.4 * k, 1)) - deep * ramp(np.array([k]), 0.12, 1.0)[0], 0]))
    v = np.array(v)
    d = f(v)
    g, _ = gradient(f, v)
    v = v + g * np.maximum(0.006 - d, 0)[:, None]
    i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing='ij')
    q = (i * m + j).ravel()
    t = np.concatenate([np.stack([q, q + 1, q + m + 1], 1), np.stack([q, q + m + 1, q + m], 1)])
    x = v[t]
    c = np.cross(x[:, 1] - x[:, 0], x[:, 2] - x[:, 0])
    nrm = np.zeros_like(v)
    for k in range(3):
        np.add.at(nrm, t[:, k], c)
    nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-9)
    if np.sum(nrm * (v - [0, 1.27, 0.0])) < 0:
        nrm, t = -nrm, t[:, ::-1]
    u = np.stack([np.repeat(a, m) * 0.14, np.tile(b, n) * 0.18], 1)
    return Part(v, t, nrm, u, mat, 1, open=np.tile(0.55 + 0.45 * np.sin(np.pi * np.clip(b + 0.15, 0, 1)), n)).weigh()


def lapels(f, low, high, wide, power, width, slot, lift=0.0055, thick=0.0045):
    """The front folded outwards along the opening: narrow at the button, widest under the collar, with a notch."""
    s = np.array([0.02, 0.30, 0.62, 0.84, 0.93, 1.0] if is_far() else [0.02, 0.16, 0.32, 0.48, 0.64, 0.76, 0.84, 0.90, 0.95, 1.0])
    w = width * np.interp(s, [0, 0.16, 0.32, 0.48, 0.64, 0.76, 0.84, 0.95, 1.0], [0.05, 0.34, 0.58, 0.77, 0.91, 0.98, 1.0, 0.60, 0.42])
    line = onto(f, np.stack([wide * s ** power, low + (high - 0.012 - low) * s, 0 * s], 1), (0, 0, 1), 0.0, 0.24)
    g, _ = gradient(f, line)
    along = np.gradient(line, axis=0)
    along /= np.linalg.norm(along, axis=1, keepdims=True)
    side = np.cross(along, g)
    side *= np.sign(side[:, :1])
    crest = line + g * (lift + thick) - side * 0.0015
    edge, go, n = crest.copy(), side.copy(), 10
    for _ in range(n):
        edge = edge + go * (w / n)[:, None]
        h, _ = gradient(f, edge)
        edge = edge + h * (lift - f(edge))[:, None] * np.where(f(edge) < lift, 1.0, 0.35)[:, None]
        go = go - h * np.sum(go * h, 1, keepdims=True)
        go /= np.linalg.norm(go, axis=1, keepdims=True)
    mid = 0.5 * (crest + edge)
    h, _ = gradient(f, mid)
    mid = mid + h * np.maximum(lift + 0.0042 - f(mid), 0)[:, None]
    h, _ = gradient(f, edge)
    if is_far():
        p = wardrobe.smooth_strip([crest, edge], g, slot, 'cloth', [1.0, 0.98])
    else:
        rows = [line - g * 0.005 + side * 0.002, line + g * lift * 0.6 - side * 0.0010, crest, mid, edge, edge - h * thick - go * 0.001]
        p = wardrobe.smooth_strip(rows, g, slot, 'cloth', [0.35, 0.75, 1.0, 1.0, 0.98, 0.35], [0, 60, 120, 0, 200, 0], thin=EDGE)
        # So is the fold along the opening, which would look up at the lamp all the way down.
        k = len(line)
        q = p.n[3 * k:4 * k] + EDGE * p.n[k:2 * k]
        p.n[:3 * k] = np.tile(q / np.linalg.norm(q, axis=1, keepdims=True), (3, 1))
    return p.weigh(skirt=1.0).mirrored(weld=False)


def lip(f, points, wide, high):
    """The edge of cloth that lies on cloth: flush on its inner side, raised at the line. It stands out to the left."""
    p = onto(f, points, (0, 0, 1), 0.0, 0.26)
    g, _ = gradient(f, p)
    go = np.gradient(p, axis=0)
    go /= np.linalg.norm(go, axis=1, keepdims=True)
    side = np.cross(go, g)
    side *= np.sign(side[:, :1])
    inner = p - side * wide
    h, _ = gradient(f, inner)
    inner = inner - h * (f(inner) + 0.0016)[:, None]
    q = wardrobe.smooth_strip([inner, p + g * high - side * 0.002, p + g * high * 0.7 + side * 0.0004, p - g * 0.003 + side * 0.0006], g, 1, 'cloth', [0.92, 1.0, 0.95, 0.40], [0, 120, 160, 0], thin=0.8)      # where a coat closes one sees a line
    q.uv = round_trunk(q.v)                # the pattern of the coat runs on
    return q.weigh(skirt=1.0)


def buckle(f, y, belt):
    c = onto(f, np.array([[0.006, y, 0.0]]), (0, 0, 1), 0.0115, 0.25)[0]
    w, h = belt * 0.62, belt * 0.66
    ring = [c + [x * w, z * h, -0.0045 * abs(x)] for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    return join(rod(ring, 0.0030, 4, closed=True, slot=3), rod([c + [-w, 0, 0], c + [w * 1.1, 0, 0.002]], 0.0022, 3, slot=3)).weigh(skirt=1.0)


def _pockets(f, kind, y, detail):
    c = onto(f, np.array([[0.112, y, 0.0]]), (0.18, 0, 1), 0.0, 0.26)[0]
    way, up = (0.48, 0, 1), (0, 1, 0)
    parts = []
    if kind == 'patch':
        parts.append(patch(f, c, way, up, 0.052, 0.060, 0.005, nx=3, ny=2, bulge=0.004))
    if kind in ('patch', 'flap'):
        d = onto(f, c[None] + [0, 0.052 if kind == 'patch' else 0.0, 0], way, 0.0, 0.10)[0]
        parts.append(patch(f, d, way, up, 0.056, 0.0195, 0.0115 if kind == 'patch' else 0.0060, nx=3, ny=1))
    if kind == 'welt':              # a slanted way in, for hands in a raincoat
        d = onto(f, c[None] + [0.002, 0.012, 0], way, 0.0, 0.10)[0]
        parts.append(patch(f, d, way, (0.34, 1, 0), 0.0125, 0.070, 0.0055, nx=1, ny=3))
    return [q for p in parts for q in (lambda a: (a, a.flipped()))(p.weigh(skirt=1.0))]


def boilersuit(fine=1150, neck='open', sleeves='long', low=1.215, belt=0.030, turn_up=0.040, bottom=0.070, pockets=True, wide=0.004, tuck=None):
    """Shirt and trousers of one cloth, sewn together under a belt (slot 2 with the collar and the turned-up ends), closed by a
    covered front with studs (slot 3), with pockets on the chest."""
    top_ = wardrobe.shirt(fine * 0.58, neck, sleeves, tucked=True, ease=0.0155, low=low, buttons=0)
    legs = wardrobe.trousers(fine * 0.42, ease=0.0150, turn_up=0.0 if tuck else turn_up, bottom=bottom, waist=0.964, wide=wide, tuck=tuck)
    f = wardrobe.top(0.0155, -0.004, 0.0, (0.0165, 0.0185, 0.0150), over=None, throat=0.0055)
    parts = [top_, legs]
    if belt:
        parts.append(waistband(lambda p: f(p) - 0.0045 * ramp(-p[:, 2], -0.06, 0.03), 0.972, belt, slot=2, lift=0.0085))         # over both, also behind
        if not is_far():
            parts.append(buckle(f, 0.972, belt))
    if not is_far():
        start = low - 0.004 if neck == 'open' else 1.318
        ys = np.concatenate([[start, start - 0.03], np.linspace(start - 0.09, 1.000, 3)])
        parts.append(lip(f, np.stack([np.where(ys == start, 0.004 if neck == 'open' else 0.016, 0.020), ys, 0 * ys], 1), 0.020, 0.0036))
        parts += buttoned(f, np.linspace(start - 0.026, 1.040, 3), 0.004, 0.0078, lift=0.0028)
        if pockets:
            c = onto(f, np.array([[0.078, 1.142, 0.0]]), (0.12, 0, 1), 0.0, 0.25)[0]
            d = onto(f, c[None] + [0, 0.036, 0], (0.28, 0, 1), 0.0, 0.10)[0]
            for q in (patch(f, c, (0.28, 0, 1), (0, 1, 0), 0.040, 0.046, 0.0045, nx=2, ny=2, bulge=0.003), patch(f, d, (0.28, 0, 1), (0, 1, 0), 0.043, 0.0145, 0.0090, nx=2, ny=1)):
                q.weigh()
                parts += [q, q.flipped()]
    return join(*parts)
