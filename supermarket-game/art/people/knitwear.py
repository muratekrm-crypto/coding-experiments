"""Knitted things: thick, soft, with ribbed bands. Slot 1 is the knitting, slot 2 the ribs."""
import numpy as np

import body
import wardrobe
from body import UPPER, WRIST, arm_point
from cloth import Dress, button, is_far, join, onto, oval, patch, ribbon, round_arm, round_trunk, sew
from volume import gradient, settle


def edge_line(f, low, high, wide, power, hem=None, slit=0.0, count=(4, 5), y=wardrobe.NECK[0], slope=wardrobe.NECK[1], turn=4, inset=0.0):
    """The line of a front opening from the hem up to a V-neck and round the back of the neck."""
    pts = []
    if hem is not None:
        ys = np.linspace(hem, low - 0.02, count[0])
        xs = slit * np.clip((0.900 - ys) / 0.11, 0, 1.2) ** 1.4 + inset
        pts.append(np.stack([xs, ys, 0 * ys], 1))
    ys = np.linspace(low + 0.012, high - 0.012, count[1])
    xs = wide * np.clip((ys - low) / (high - low), 0, 1.3) ** power + inset
    pts.append(np.stack([xs, ys, 0 * ys], 1))
    side = onto(f, np.concatenate(pts), (0, 0, 1), 0.0, 0.22)
    top_ = side[-1]
    a0 = np.arctan2(top_[0], top_[2] + 0.026)
    a = np.linspace(a0, np.pi, turn + 2)[2:]
    return np.concatenate([side, wardrobe.ring(f, a, 0.0, -inset, y, slope)])


def cardigan(fine=1050, hem=0.795, low=1.090, buttons=4, pockets=True, patches=True, detail=True, ease=0.021, belt=0.044):
    """A knitted cardigan with ribbed bands, two pockets and patches on the elbows. Slot 2 is the rib."""
    end = WRIST - 0.050
    f = wardrobe.top(ease, 0.008, 0.002, (0.0225, 0.0245, 0.0200), end=end, over=0.027, folds=1.15, stack=1.2, throat=0.0165, tuck=0.0085)
    high, wide, power = 1.345, 0.066, 0.75

    def opening(p):
        w = wide * np.clip((p[:, 1] - low) / (high - low), 0, 1.3) ** power
        slit = 0.030 * np.clip((0.900 - p[:, 1]) / 0.11, 0, 1.2) ** 1.4
        # the band covers the edge of the cloth
        return np.where(p[:, 2] > -0.02, np.maximum(w, slit) + 0.008 - np.abs(p[:, 0]), -0.05)
    cuts = [(wardrobe.above(hem, 0.03), (0.006, 0.022)), (wardrobe.end_of_sleeve(end), None), (wardrobe.neckline(1.350, throat=0.0165), None), (opening, None)]
    ribs = lambda p: hem + belt + 0.03 * p[:, 2] - p[:, 1]

    def region(c):
        return np.where(wardrobe.lies_on_arm(c), 1, np.where(ribs(c) > 0, 2, 0))
    main = sew(f, triangles=fine / 2, cuts=cuts, seams=[wardrobe.armhole, ribs], region=region, dress=(Dress(round_trunk, 'knit'), Dress(round_arm, 'knit'), Dress(round_trunk, 'rib', 2)),
               wish=wardrobe.finer_at_elbow(end), lo=(-0.02, 0.74, -0.22), hi=(0.60, 1.42, 0.24), step=0.0085, weigh=dict(skirt=1.0))
    parts = [main]
    # one band runs up the front, round the neck and down again
    line = edge_line(f, low, high, wide, power, hem + 0.004, 0.030, y=1.358, inset=0.004)
    parts.append(ribbon(f, line, 0.028, 0.0045, 0.0045, columns=15, slot=2, mat='rib', sink=0.013).weigh(skirt=1.0).mirrored(weld=False))
    parts.append(wardrobe.tube_band(body.arm(0.0165), WRIST - 0.016, 0.046, 0.0020, slot=2, mat='rib', tight=0.0040, close=body.arm(0.0096)))
    if pockets:
        c = onto(f, np.array([[0.092, 0.905, 0.0]]), (0.12, 0, 1), 0.0, 0.25)[0]
        q = patch(f, c, (0.30, 0, 1), (0, 1, 0), 0.050, 0.052, 0.0055, nx=3 if detail else 2, ny=2, bulge=0.004, slot=1, mat='knit').weigh(skirt=1.0)
        parts += [q, q.flipped()]
    if patches:
        c = arm_point(UPPER + 0.010, 0.012, -0.05)
        q = oval(f, c, body.ARM @ np.array([0.28, 0, -1.0]), body.ARM @ np.array([0, 1.0, 0]), 0.034, 0.058, 0.0055, sides=8, slot=3, mat='leather').weigh()
        parts += [q, q.flipped()]
    if detail and buttons:
        ys = np.linspace(low - 0.018, 0.895, buttons)
        p = onto(f, np.stack([np.zeros(buttons), ys, np.zeros(buttons)], 1), (0, 0, 1), 0.0055, 0.2)
        g, _ = gradient(f, p)
        for a, b in zip(p, g):
            parts.append(button(a, b * [0, 1, 1], 0.0088, 0.0034, slot=3, mat='leather').weigh(skirt=1.0))
    return join(*parts)


def jumper(fine=900, hem=0.835, neck='round', sleeves='long', ease=0.0195, belt=0.044, patches=False, detail=True, low=1.215, under=False, inside=False):
    """neck: 'round', 'roll' (turned down once) or 'vee' down to `low`. sleeves: 'long' or 'short'. under: only what shows
    in the opening of a jacket or coat, down to this height. inside: only the collar and the forearms, for a cape with wide sleeves."""
    if under:
        ease, patches = min(ease, 0.0165), False
    end = WRIST - 0.050 if sleeves == 'long' else 0.170
    long = sleeves == 'long'
    f = wardrobe.top(ease, 0.007, 0.002, (0.0205, 0.0230, 0.0190 if long else 0.0215), end=end, over=0.026, folds=1.1, stack=1.2 if long else 0.0, throat=0.0115, tuck=0.0080 if long else 0.004)
    high, wide = 1.345, 0.058
    y, slope = wardrobe.beside_neck(ease), {'round': (0.62, 0.16), 'roll': (0.40, 0.16), 'vee': (0.34, 0.16)}[neck]
    cuts = [(wardrobe.above(hem, 0.03), (0.006, 0.022)), (wardrobe.end_of_sleeve(end), None), (wardrobe.neckline(y, slope, 0.0115), None)]
    vee = wardrobe.vee(low + 0.010, high, wide, 0.80)
    if neck == 'vee':
        cuts.append((lambda p: vee(p) + 0.003 * (p[:, 2] > -0.02), None))
    if under:
        cuts.append((wardrobe.front_only(0.096, 1.03 if under is True else under), None))
    if inside:
        cuts.append((lambda p: np.minimum(UPPER + 0.020 - body.arm_axis(np.abs(p) * [1, 1, 0] + p * [0, 0, 1])[1], 1.318 - p[:, 1]), None))
    ribs = lambda p: hem + belt + 0.03 * p[:, 2] - p[:, 1]

    def region(c):
        return np.where(wardrobe.lies_on_arm(c), 1, np.where(ribs(c) > 0, 2, 0))
    main = sew(f, (-0.02, 0.74, -0.22), (0.60, 1.42, 0.24), 0.0085, fine / 2, cuts=cuts, seams=[] if under or inside else [wardrobe.armhole, ribs], region=region,
               dress=(Dress(round_trunk, 'knit'), Dress(round_arm, 'knit'), Dress(round_trunk, 'rib', 2)), wish=wardrobe.finer_at_elbow(end), weigh=dict(skirt=1.0))
    parts = [main]
    if long:
        parts.append(wardrobe.tube_band(body.arm(0.0090 if under else 0.0150), WRIST - 0.014, 0.030 if under else 0.046, 0.0020, slot=2, mat='rib', tight=0.0040, close=body.arm()))
    elif not under:
        parts.append(wardrobe.tube_band(body.arm(0.0200), end + 0.022, 0.030, 0.0020, slot=2, mat='rib', tight=0.0030, close=body.arm()))
    if neck == 'vee':
        line = edge_line(f, low, high, wide, 0.80, None, y=y + 0.004, slope=slope, inset=0.002)
        line[0, 0] = 0.0
        if under:
            line = line[line[:, 2] > -0.015]            # behind, it would look out between the neck and the collar of the coat
        p = ribbon(f, line, 0.020, 0.0040, 0.0040, columns=11, slot=2, mat='rib', sink=0.010)
        parts.append(p.weigh().mirrored(weld=False))
    else:
        parts.append(neckband(f, cuts[2][0], *((0.019,) if neck == 'round' else (0.040, 0.042))))
    if patches:
        c = arm_point(UPPER + 0.010, 0.012, -0.05)
        q = oval(f, c, body.ARM @ np.array([0.28, 0, -1.0]), body.ARM @ np.array([0, 1.0, 0]), 0.034, 0.058, 0.0055, sides=8, slot=3, mat='leather').weigh()
        parts += [q, q.flipped()]
    return join(*parts)


def neckband(f, cut, high, fall=0.0, thick=0.0055, slot=2, lean=0.16):
    """A ribbed band on the edge of a neckline, `high` metres high; with `fall` it is turned down once, like that of a
    fisherman. cut: the volume that made the neckline."""
    a = np.linspace(0, np.pi, 7 if is_far() else 11)
    out = np.stack([np.sin(a), 0 * a, np.cos(a)], 1)
    edge = wardrobe.rim(f, cut, a)
    up = np.array([0, 1.0, 0]) - lean * out
    at = lambda o, u: edge + out * o + up * u
    if fall:
        t = high - fall
        rows = [at(-0.005, 0.0), at(-0.001, high - 0.004), at(0.004, high), at(0.0095, high - 0.006), at(0.0140, high - 0.55 * fall), at(0.0120, t), at(0.0030, t + 0.001)]
        open_, sharp, far = [0.25, 0.6, 1.0, 1.0, 1.0, 0.9, 0.35], [0, 0, 0, 0, 0, 120, 0], [2, 4, 5]
    else:
        foot = settle(f, edge + out * 0.0075 + gradient(f, edge)[0] * 0.002, (), 6, 0.01)
        rows = [at(-0.005, high * 0.25), at(-0.0005, high - 0.004), at(0.0025, high), at(thick, high - 0.005), at(thick + 0.0015, high * 0.30), foot]
        open_, sharp, far = [0.25, 0.6, 1.0, 1.0, 1.0, 0.5], None, [2, 3, 5]
    if is_far():
        rows, open_, sharp = [rows[i] for i in far], [open_[i] for i in far], None
    p = wardrobe.smooth_strip(rows, out + [0, 0.2, 0], slot, 'rib', open_, sharp)
    mid = np.abs(p.v[:, 0]) < 2e-3
    p.v[mid, 0] = 0
    p.n[mid, 0] = 0
    p.n /= np.linalg.norm(p.n, axis=1, keepdims=True)
    return p.weigh().mirrored()
