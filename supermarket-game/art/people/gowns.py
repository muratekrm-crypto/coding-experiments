"""What hangs from the waist or the shoulders down round both legs, and the legs that look out of it."""
import numpy as np

import body
import wardrobe
import weights
from cloth import Dress, Part, button, is_far, join, onto, patch, ribbon, round_leg, round_trunk, sew
from volume import Stack, bell, gradient, ramp

GOWN = [  # height, half width, half depth, middle: a skirt that widens slowly, and the same trunk as everything above it
    (0.250, 0.206, 0.158, 0.002), (0.380, 0.202, 0.154, 0.002), (0.520, 0.196, 0.148, 0.001), (0.660, 0.186, 0.139, -0.002), (0.780, 0.172, 0.127, -0.007),
    (0.860, 0.160, 0.116, -0.010), (0.920, 0.156, 0.111, -0.006), (0.985, 0.148, 0.106, 0.001),
    (1.050, 0.149, 0.107, 0.004), (1.130, 0.154, 0.110, 0.002), (1.200, 0.158, 0.111, -0.003), (1.255, 0.147, 0.099, -0.010),
    (1.305, 0.108, 0.079, -0.017), (1.350, 0.066, 0.062, -0.020),
]
gown_stack = Stack(GOWN)


def gown(flare=0.0, folds=1.0, waist=0.985):
    """The shape of a skirt or a dress: `flare` metres wider at the knee, and soft folds that begin below the waist."""
    def f(p, ease):
        b = np.abs(np.arctan2(p[:, 0], p[:, 2] + 0.01))
        y = p[:, 1]
        down = np.clip((waist - y) / (waist - 0.38), 0, 1.3)
        wave = np.cos(6.5 * b + 1.0 * np.sin(1.6 * b + 0.4) + 1.3 * (y - 0.6)) + 0.35 * np.cos(11.0 * b + 0.7)
        return gown_stack(p, ease + flare * down + folds * 0.0125 * wave * down ** 0.8 * ramp(b, 0.05, 0.45))
    return f


def hanging(part):
    """Wide cloth below the hands of the rest pose hangs from the hips; it is no part of a sleeve."""
    low = part.v[:, 1] < 0.80
    if low.any():
        part.w[low] = weights.field(np.clip(part.v[low], [-0.20, 0, -9], [0.20, 9, 9]), skirt=1.0)
    return part


def skirt(fine=520, hem=0.400, waist=0.985, flare=0.020, folds=1.0, pleats=0, band=0.034, buttons=0, pockets=False, under=None):
    """From the waist down. Slot 2 is the waistband. pleats: how many, all round, instead of soft folds. under: the
    height up to which something else hides it."""
    shape = gown(flare, 0.0 if pleats else folds, waist)
    f = lambda p: shape(p, 0.014)
    top_ = under or waist + 0.010
    if pleats:
        main = pleated(f, pleats, top_, hem)
    else:
        main = sew(f, (-0.02, hem - 0.05, -0.24 - flare), (0.29 + flare, top_ + 0.05, 0.24 + flare), 0.0085, fine / 2, cuts=[(wardrobe.below(top_), None), (wardrobe.above(hem), (0.005, 0.030))],
                   region=lambda c: np.zeros(len(c), int), dress=(Dress(round_trunk),), weigh=dict(skirt=1.0))
    parts = [main] if under else [main, waistband(f, waist - 0.004, band)]
    if pockets:
        parts += side_pockets(f, 0.868)
    if buttons and not is_far():
        parts += buttoned(f, np.linspace(waist - 0.055, hem + 0.09, buttons), 0.0, 0.0085)
    return hanging(join(*parts))


def pleated(f, count, top_, hem, deep=0.0105, lies=0.80):
    """Knife pleats: every one a broad face that lies over the next, with a sharp edge. They open towards the hem.
    lies: share of a pleat that one sees when the cloth hangs."""
    count = count // 2 if is_far() else count
    ys = np.linspace(top_, hem, 3 if is_far() else 5)
    v, n, uv, op, tri = [], [], [], [], []
    step = 2 * np.pi / count
    m = len(ys)
    fall_ = np.clip((0.940 - ys) / 0.16, 0, 1)
    for i in range(count):
        a = step * (i + 0.5) + np.pi / 2
        # the broad face rises from under its neighbour to its own edge; the narrow one goes back under it
        for from_, to, d0, d1, o0, o1 in ((a, a + step * lies, -0.55, 0.45, 0.55, 1.0), (a + step * lies, a + step, 0.45, -0.55, 0.9, 0.35)):
            base = len(v) * m
            for b, d, o in ((from_, d0, o0), (to, d1, o1)):
                p = np.stack([np.full(m, np.sin(b)) * 0.05, ys, np.full(m, np.cos(b)) * 0.05 - 0.004], 1)
                way = np.array([np.sin(b), 0, np.cos(b)])
                for _ in range(40):
                    p = p - way * np.clip(f(p), -0.02, 0.02)[:, None] * 0.8
                p = p + way * (deep * d * (0.25 + 0.75 * fall_))[:, None]
                v.append(p)
                uv.append(np.stack([np.full(m, (i * 1.0 + (0 if b == from_ else 0.9)) * 0.036), ys], 1))
                op.append(np.where(ys > top_ - 0.01, 0.9, 1.0) * o)
            x = np.array(v[-2:])
            c = np.cross(x[1] - x[0], np.gradient(x.mean(0), axis=0))
            c /= np.linalg.norm(c, axis=1, keepdims=True)
            out = np.array([np.sin(a), 0, np.cos(a)])
            c *= np.sign(np.sum(c @ out)) if d0 < d1 else np.sign(np.sum(c @ np.array([np.cos(a), 0, -np.sin(a)])) or 1.0)
            n += [c, c]
            k = np.arange(m - 1)
            tri += [np.stack([base + k, base + k + 1, base + m + k + 1], 1), np.stack([base + k, base + m + k + 1, base + m + k], 1)]
    v, n, t = np.concatenate(v), np.concatenate(n), np.concatenate(tri)
    x = v[t]
    bad = np.sum(np.cross(x[:, 1] - x[:, 0], x[:, 2] - x[:, 0]) * n[t].mean(1), 1) < 0
    t[bad] = t[bad][:, ::-1]
    return Part(v, t, n, np.concatenate(uv), open=np.concatenate(op)).weigh(skirt=1.0)


def dress(fine=1100, hem=0.420, neck='collar', sleeves='short', flare=0.018, folds=1.0, belt=0.030, buttons=6, pockets=False, low=1.238, under=False, below=None):
    """A shirt that goes on to below the knee, drawn in at the waist. belt: its width, slot 3; 0 for none. under: only what
    shows of it in the opening of a coat, down to this height. below: and of what looks out under a cardigan, up to here."""
    if under:
        shown = wardrobe.shirt(fine * 0.25, neck, sleeves, low=low, under=under)
        return join(shown, skirt(fine * 0.6, hem, 0.985, flare, folds, under=below)) if below else shown
    shape = gown(flare, folds)
    parts = [wardrobe.shirt(fine, neck, sleeves, hem, buttons=buttons, low=low, shape=shape, ease=0.012)]
    f = lambda p: shape(p, 0.012)
    if belt:
        parts.append(waistband(f, 0.985, belt, slot=3, mat='leather', lift=0.0065))
    if pockets:
        parts += side_pockets(f, 0.850)
    return hanging(join(*parts))


def pinafore(fine=760, hem=0.470, flare=0.055, folds=1.0, bib=1.205, half=0.088, buttons=2, pockets=True, waist=1.010):
    """A dress without sleeves over something else: a bib, two broad straps over the shoulders, a wide skirt. Slot 2 is the
    band at the waist, slot 3 the buttons on the straps."""
    f = wardrobe.torso(0.029, 0.0, 0.0, over=None, folds=0.0, throat=0.020, shape=gown(flare, folds, waist))
    cloth = f
    f = lambda p: cloth(p) - 0.006 * ramp(p[:, 1], bib - 0.02, bib + 0.05)         # the straps go over a blouse and its folds

    def sides(p):
        """From the waist up only what lies between the arms."""
        y = p[:, 1]
        w = np.interp(y, [waist - 0.02, waist + 0.020, 1.120, bib, 1.40], [0.30, 0.150, 0.112, half + 0.012, half + 0.006])
        return np.abs(p[:, 0]) - w

    def neck(p):
        """The square opening above the bib, and a deeper one behind."""
        low = np.where(p[:, 2] > -0.02, bib, bib + 0.015)
        return np.minimum(p[:, 1] - low, half - 0.030 - np.abs(p[:, 0]))
    main = sew(f, (-0.02, hem - 0.05, -0.27), (0.32, 1.42, 0.27), 0.0085, fine / 2, cuts=[(wardrobe.above(hem), (0.005, 0.030)), (sides, (0.004, 0.012)), (neck, (0.004, 0.012))],
               region=lambda c: np.zeros(len(c), int), dress=(Dress(round_trunk),), weigh=dict(skirt=1.0))
    parts = [main, waistband(f, waist - 0.006, 0.032)]
    if pockets:
        parts += side_pockets(f, 0.850)
    if buttons and not is_far():
        p = onto(f, np.array([[half - 0.014, bib - 0.020, 0.0]]), (0, 0, 1), 0.0, 0.25)
        g, _ = gradient(f, p)
        b = button(p[0], g[0], 0.0115, 0.0045, sides=9).weigh()
        parts += [b, b.flipped()]
    return hanging(join(*parts))


def waistband(f, y, wide, slot=2, mat='cloth', lift=0.0045):
    """A band all round."""
    a = np.linspace(0, np.pi, 8)
    pts = np.stack([np.sin(a) * 0.22, np.full(8, y), np.cos(a) * 0.18 - 0.01], 1)
    s = ribbon(f, pts, wide, lift, columns=9, slot=slot, mat=mat)
    s.v[np.abs(s.v[:, 0]) < 1.5e-3, 0] = 0
    return s.weigh(skirt=1.0).mirrored(weld=False)


def side_pockets(f, y, mat='cloth', slot=1, wide=0.048, high=0.056):
    c = onto(f, np.array([[0.105, y, 0.0]]), (0.18, 0, 1), 0.0, 0.25)[0]
    q = patch(f, c, (0.45, 0, 1), (0, 1, 0), wide, high, 0.005, nx=3, ny=2, bulge=0.004, gape=0.006, slot=slot, mat=mat).weigh(skirt=1.0)
    return [q, q.flipped()]


def buttoned(f, ys, x, r, slot=3, mat='cloth', lift=0.0, sides=7):
    """Buttons down the front, x to the side."""
    ys = np.asarray(ys, float)
    p = onto(f, np.stack([np.full(len(ys), x), ys, 0 * ys], 1), (0, 0, 1), lift, 0.25)
    g, _ = gradient(f, p)
    return [button(a, b * [float(x != 0), 1, 1], r, r * 0.42, slot=slot, mat=mat, sides=sides).weigh(skirt=1.0) for a, b in zip(p, g)]


def legs(socks=(0.300, 0.300), top=0.640, stockings=False, fine=150, thick=0.0030, scab=False):
    """Legs below a skirt or shorts. socks: how high they reach, left and right (0 for none); slot 1 is the skin, slot 2 the socks,
    slot 3 their rims. stockings: the whole leg in slot 2. scab: somebody has fallen on the left knee."""
    parts = []
    for high, side in zip(socks, 'lr'):
        parts.append(_leg(high, top, stockings, fine, thick) if side == 'l' else _leg(high, top, stockings, fine, thick).flipped())
    if scab and not is_far():
        parts.append(_plaster())
    return join(*parts)


def _leg(high, top, stockings, fine, thick):
    bare = body.leg()
    rim = lambda p: p[:, 1] - high - 0.03 * p[:, 2]
    f = (lambda p: bare(p) - thick) if stockings else (lambda p: bare(p) - thick * (1 - ramp(p[:, 1], high - 0.004, high + 0.004))) if high else bare

    def warm(p):
        q = np.stack([0 * p[:, 0], p[:, 1]], 1)
        q[:, 0] = 0.10 + 0.55 * bell(p, (0.098, 0.482, 0.060), (0.035, 0.035, 0.045))
        return q
    dress_ = (Dress(warm, 'skin', 1), Dress(round_leg, 'rib', 2))
    region = (lambda c: np.ones(len(c), int)) if stockings else (lambda c: (rim(c) < 0).astype(int)) if high else (lambda c: np.zeros(len(c), int))
    p = sew(f, (0.0, 0.02, -0.12), (0.22, top + 0.04, 0.12), 0.0075, fine, cuts=[(wardrobe.above(0.055), None), (wardrobe.below(top), None)], seams=[rim] if high and not stockings else [],
            region=region, dress=dress_, half=False, wish=lambda v, n: 1.0 - 0.35 * np.exp(-0.5 * ((v[:, 1] - 0.475) / 0.05) ** 2))
    parts = [p]
    if high and not stockings and not is_far():
        parts.append(half_of(wardrobe.tube_band(lambda q: bare(q) - thick, 1.0 - high + 0.016, 0.020, 0.0034, slot=3, sides=9, mat='rib', roll=True, limb=wardrobe.LEGS, inside=0.012)))
    return join(*parts)


def half_of(p):
    """The left one of a pair."""
    p.t = p.t[p.v[p.t][:, :, 0].mean(1) > 0]
    return p.compact()


def _plaster():
    """A strip of plaster across the knee."""
    f = body.leg()
    q = patch(f, onto(f, np.array([[0.104, 0.470, 0.0]]), (0, 0, 1), 0.0, 0.2)[0], (0.05, 0.1, 1), (0.30, 1, 0), 0.023, 0.0085, 0.0016, nx=2, ny=1, slot=3)
    return q.weigh()
