"""Coats and jackets: one closed shell from the shoulders down, open at the throat or buttoned up, with lapels that are
folded out of the front, a big collar, and the edge of the upper front as one raised line. And the boiler suit, for those
who work in the rain."""
import numpy as np

import wardrobe
from body import WRIST, arm_axis
from cloth import Dress, Part, is_far, join, onto, patch, round_arm, round_trunk, sew
from gowns import buttoned, waistband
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
         flare=0.012, folds=1.0, ease=0.026, waist=0.0, sleeve=WRIST - 0.006, cuffs=0.0, facing=1, detail=True):
    """front: 'open' down to `low` with lapels, or 'closed' to the throat. collar: how high it stands, how far it falls, and
    how long its points are. double: two rows of buttons. pockets: 'patch', 'flap', 'welt' or None. cuffs: width of a strap
    round the sleeve. facing: slot of collar and lapels. Slot 2 is the second cloth (belt, straps), slot 3 the buttons."""
    shape = mantle(flare, folds, hem)
    f = wardrobe.top(ease, 0.0, waist, (ease * 0.98, ease * 1.06, ease * 0.92), end=sleeve, over=None, folds=0.9, stack=1.15, throat=0.0165, shape=shape)
    open_ = front == 'open'
    high, wide, power = 1.350, 0.064, 0.92
    y0, slope = wardrobe.beside_neck(ease), (0.48, 0.12)
    cuts = [(wardrobe.above(hem, 0.02), (0.006, 0.030)), (wardrobe.end_of_sleeve(sleeve), (0.0055, 0.024)), (wardrobe.neckline(y0, slope, 0.0165), None)]
    if open_:
        cuts.append((wardrobe.vee(low, high, wide, power), (0.004, 0.012)))
    main = sew(f, (-0.02, hem - 0.05, -0.25), (0.60, 1.42, 0.26), 0.0085, fine / 2, cuts=cuts, seams=[wardrobe.armhole], region=wardrobe.lies_on_arm,
               dress=(Dress(round_trunk), Dress(round_arm)), wish=wardrobe.finer_at_elbow(sleeve), weigh=dict(skirt=1.0))
    parts = [main]
    stand, fall, point = collar
    if open_:
        parts.append(lapels(f, low, high, wide, power, lapel, facing))
        r = wardrobe.ring(f, [0.8], 0.0, 0.0, y0, slope)[0]
        gap = float(np.arcsin(min(wide / np.hypot(r[0], r[2] + 0.026), 0.95)))
        parts.append(wardrobe.collar(f, stand, fall, point, gap=gap, spread=0.62, lift=0.0105, slot=facing, off=0.0050, y=y0, slope=slope, open_=0.004, front=0.62, thick=0.0055, steps=11, beside=0.72))
    else:
        parts.append(wardrobe.collar(f, stand, fall, point, gap=0.12, spread=0.34, lift=0.0070, slot=facing, off=0.0040, y=y0, slope=slope, front=0.80, thick=0.0055, steps=11, beside=0.72))
    # the edge of the front that lies on top
    x = 0.080 if double else 0.030
    start = low - 0.004 if open_ else 1.326
    k = 4 if is_far() else round((start - hem) / 0.095)
    ys = np.concatenate([[start, start - 0.030], np.linspace(start - 0.09, hem + 0.022, k), [hem + 0.004]])
    xs = np.concatenate([[0.003 if open_ else x - 0.006, x * 0.85 if open_ else x], np.full(k, x), [x - 0.014]])
    parts.append(lip(f, np.stack([xs, ys, 0 * ys], 1), 0.028, 0.0042))
    ys = np.linspace(start - (0.022 if open_ else 0.040), max(hem + 0.17, 0.800) if hem < 0.75 else hem + 0.075, buttons)
    if detail and not is_far():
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
    return join(*parts)


def jacket(fine=980, hem=0.785, front='open', low=1.080, lapel=0.052, collar=(0.026, 0.036, 0.048), buttons=2, pockets='flap', breast=True, flare=0.0, folds=0.0, ease=0.0195,
           waist=-0.002, sleeve=WRIST - 0.020, **more):
    """A coat that ends at the hips."""
    return coat(fine, hem, front, low, lapel, collar, buttons=buttons, pockets=pockets, breast=breast, flare=flare, folds=folds, ease=ease, waist=waist, sleeve=sleeve, **more)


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
        p = wardrobe.smooth_strip(rows, g, slot, 'cloth', [0.35, 0.75, 1.0, 1.0, 0.98, 0.35], [0, 60, 120, 0, 200, 0])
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
    q = wardrobe.smooth_strip([inner, p + g * high - side * 0.002, p + g * high * 0.7 + side * 0.0004, p - g * 0.003 + side * 0.0006], g, 1, 'cloth', [0.92, 1.0, 0.95, 0.40], [0, 120, 160, 0])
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
