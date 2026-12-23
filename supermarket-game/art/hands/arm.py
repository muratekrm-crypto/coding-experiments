"""One whole arm: skin, nails, sleeve and what is worn on the wrist, with colours, shade and weights."""
import numpy as np

import dress
import skin
from bones import FINGERS, HELPERS, J, NAMES, ROUND
from form import DIGITS, Trunk, bump, cords, hand, lines
from part import Part, join
from skin import ramp

#: deep enough under the cuff that nobody looks behind it
SKIN_ENDS = dress.CUFF + 0.034
TRUNK = Trunk()


def openness(p, n):
    """How much of the room a place sees, asked of the volume at five distances in front of it."""
    lost = np.zeros(len(p))
    for h, k in ((0.0015, 0.26), (0.003, 0.24), (0.006, 0.22), (0.012, 0.16), (0.024, 0.12)):
        lost += k * np.clip((h - hand(p + n * h)) / h, 0, 1)
    return np.clip(1 - 1.15 * lost, 0.12, 1)


def warmth(p, n, of):
    """Where the blood shows: 0 where skin is as usual, 1 where it is red. And where lines lie, as less openness."""
    w = np.zeros(len(p))
    dark = np.ones(len(p))
    for name, d in DIGITS.items():
        on = np.array([x == name for x in of])
        near = on | np.array([x == 'palm' for x in of])
        s, way, up, off = d.split(p[near])
        side = np.sum(off * up, 1) / np.maximum(np.linalg.norm(off, axis=1), 1e-9)
        j1, j2, end = d.joints[1:]
        size = d.size
        far = np.linalg.norm(off, axis=1)
        mine = np.where(on[near], 1, 1 - ramp(far, 0.013, 0.021))
        back, inside = np.clip(side, 0, 1), np.clip(-side, 0, 1)
        q = 0.66 * ramp(s, end - 0.034 * size, end - 0.004) + 0.80 * back * bump(s, j1, 0.0080) + 0.56 * back * bump(s, j2, 0.0060)
        q = q + 0.26 * inside * (bump(s, j1, 0.0026) + bump(s, j2, 0.0024)) + 0.10 * inside
        if name != 'thumb':
            q = q + 0.74 * back * bump(s, -0.001, 0.0120)
        # red beside the nail and behind it
        q = q + 0.25 * back * bump(s, end - 0.0145 * size, 0.0030)
        w[near] = np.maximum(w[near], q * mine)
        fold = 1 - 0.34 * inside * (bump(s, j1, 0.0016) + bump(s, j2, 0.0015)) - 0.24 * back ** 2 * (bump(s, j1 - 0.0040 * size, 0.0012) + bump(s, j1 + 0.0040 * size, 0.0012) + bump(s, j1, 0.0010))
        dark[near] *= 1 - (1 - fold) * mine
    palm = np.clip(-n[:, 1], 0, 1) * (p[:, 2] < 0.004)
    heel = np.exp(-(((p[:, 0] - 0.024) / 0.014) ** 2 + ((p[:, 2] + 0.034) / 0.026) ** 2)) + np.exp(-(((p[:, 0] + 0.026) / 0.016) ** 2 + ((p[:, 2] + 0.036) / 0.026) ** 2))
    pads = sum(np.exp(-(((p[:, 0] - x) / 0.010) ** 2 + ((p[:, 2] + z) / 0.010) ** 2)) for x, z in ((-0.033, 0.086), (-0.011, 0.090), (0.012, 0.085), (0.032, 0.075)))
    line = lines(p, n)
    cord = cords(p, n)
    w = np.maximum(w, palm * (0.12 + 0.30 * heel + 0.34 * pads)) + 0.40 * line
    # pale over the cords, and a breath of shade between them
    w = w + np.where(cord < 0, -0.16, -0.10) * cord
    dark *= (1 - 0.30 * line) * (1 + 0.13 * np.minimum(cord, 0))
    # the inside of the wrist is paler, the outer edge of the forearm has seen the sun
    z = p[:, 2]
    w = w + 0.16 * bump(z, 0.000, 0.012) * np.clip(n[:, 1], 0, 1) + 0.14 * ramp(z, 0.06, 0.15) * np.clip(n[:, 1] * 0.6 + np.abs(n[:, 0]) * 0.4, 0, 1)
    return np.clip(w, 0, 1), dark


def limbs(slim):
    """Skin with everything known about it."""
    p, t, n, w, of, digits, wrong = skin.build(SKIN_ENDS)
    if wrong.any():
        raise SystemExit(f'{wrong.sum()} triangles of the skin look inwards')
    del digits, slim
    warm, dark = warmth(p, n, of)
    a = Part(p, t, n, w, 'skin_hand', slot=3, uv=np.stack([warm, 0 * warm], 1), who='skin')
    a.open = openness(p, n) * dark
    a.open *= 1 - 0.80 * ramp(p[:, 2], dress.CUFF - 0.016, dress.CUFF + 0.006)
    return a


def thinner(p, w):
    """The narrow build: the same bones with less around them. Moves whatever stands around a bone."""
    out = np.zeros_like(p)
    left = np.ones(len(p))
    for name in (*FINGERS, 'thumb'):
        d = DIGITS[name]
        k = w[:, [J[f'{name}_{q}'] for q in ('1', 'b', '2', 'c', '3')]].sum(1) + 0.5 * w[:, J[f'{name}_a']]
        on = k > 0
        if not on.any():
            continue
        off = d.split(p[on])[3]
        out[on] -= off * 0.115 * k[on][:, None]
        left -= k
    cx, cy = TRUNK.row(p[:, 2])[2:4]
    arm = ramp(p[:, 2], -0.02, 0.05)
    out[:, 0] -= (p[:, 0] - cx) * left * (0.050 + 0.070 * arm)
    out[:, 1] -= (p[:, 1] - cy) * left * (0.100 + 0.020 * arm)
    return p + out


def arm(side, slim=False):
    """side: 'right' or 'left'."""
    a = limbs(slim)
    parts = [a, *dress.nails(a.p, a.t), dress.sleeve(0.0 if side == 'right' else 2.4)]
    z = a.p[:, 2]
    if side == 'left':
        parts += dress.watch()
        a.open *= 1 - 0.40 * bump(z, dress.WATCH, 0.0115)
    else:
        parts += dress.string()
        a.open *= 1 - 0.22 * bump(z, 0.036, 0.0080)
    out = join(parts)
    out.names = [(q.who, len(q.p), len(q.t)) for q in parts]
    out.open = np.clip(out.open * out.shade, 0, 1)
    if slim:
        out.p = thinner(out.p, out.w)
    if side == 'left':
        # mirrored, except for what one can read: the dial stands on x = 0 and is a mirror image of itself but for its crown
        q = out.mirrored()
        q.names = out.names
        out = q
    return out


__all__ = ['HELPERS', 'NAMES', 'ROUND', 'arm']
