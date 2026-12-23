"""The arm as a volume: what is soft, what is bone, where skin folds. Everything in the pose of bones.py.

A volume is a function from points (N, 3) to distances, negative inside (art/people/volume.py)."""
import os
import sys

import numpy as np
from scipy.interpolate import PchipInterpolator

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, '..', 'people')]

from bones import BY_NAME, FINGERS, KNUCKLES, ROUND, THUMB_ROUND, unit  # noqa: E402
from volume import ellipsoid, path, smin, sphere, union  # noqa: E402


def bump(x, at, wide):
    return np.exp(-0.5 * ((x - at) / wide) ** 2)


class Digit:
    """A finger or a thumb: a line through its joints and a thickness for every place along it and around it."""

    def __init__(self, name):
        self.name = name
        self.is_thumb = name == 'thumb'
        b = [BY_NAME[f'{name}_{k}'] for k in (1, 2, 3)]
        r = THUMB_ROUND if self.is_thumb else ROUND[name]
        tip = b[2].at - b[2].turn[:, 2] * b[2].length
        corners = np.array([b[0].at, b[1].at, b[2].at, tip])
        self.joints = np.concatenate([[0], np.cumsum([x.length for x in b])])
        n = 60
        s = np.linspace(-0.012, self.joints[-1] + 0.002, n)
        line = np.stack([np.interp(s, self.joints, corners[:, k]) for k in range(3)], 1)
        line[s < 0] = corners[0] + b[0].turn[:, 2] * -s[s < 0][:, None]
        line[s > self.joints[-1]] = tip - b[2].turn[:, 2] * (s[s > self.joints[-1]] - self.joints[-1])[:, None]
        up = np.stack([np.interp(s, [0, self.joints[1] * 0.9, self.joints[1] * 1.1, self.joints[2] * 0.93, self.joints[2] * 1.07, self.joints[3]],
                                 [x.turn[k, 1] for x in b for _ in (0, 1)]) for k in range(3)], 1)
        for _ in range(3):                              # a finger has no corners
            line[1:-1] = (line[:-2] + 2 * line[1:-1] + line[2:]) / 4
        self.s, self.line, self.up = s, line, up / np.linalg.norm(up, axis=1, keepdims=True)
        j1, j2, end = self.joints[1:]
        self.end, self.tip = end, r[5]
        self.base = PchipInterpolator([-0.012, 0, j1 * 0.5, j1, (j1 + j2) / 2, j2, j2 + (end - j2) * 0.55, end], [r[0] * 0.94, r[0], r[1], r[2], r[3], r[4], r[5] * (1.10 if self.is_thumb else 1.06), r[5]])
        self.size = r[1] / 0.0114

    def at(self, s):
        """Place, direction to the tip and back of the finger at a length from the knuckle."""
        s = np.atleast_1d(s)
        p = np.stack([np.interp(s, self.s, self.line[:, k]) for k in range(3)], 1)
        e = 1e-3
        way = np.stack([np.interp(s + e, self.s, self.line[:, k]) - np.interp(s - e, self.s, self.line[:, k]) for k in range(3)], 1)
        way /= np.linalg.norm(way, axis=1, keepdims=True)
        up = np.stack([np.interp(s, self.s, self.up[:, k]) for k in range(3)], 1)
        up -= way * np.sum(up * way, 1, keepdims=True)
        return p, way, up / np.linalg.norm(up, axis=1, keepdims=True)

    def thick(self, s, sin, cos):
        """sin: 1 on the back of the finger, -1 on its inside. cos: 1 on the side of the little finger."""
        j1, j2, end = self.joints[1:]
        k = self.size
        back, inside = np.clip(sin, 0, 1), np.clip(-sin, 0, 1)
        r = self.base(np.clip(s, -0.012, end))
        # pads between the folds
        first = 0.55 * j1 if not self.is_thumb else 0.45 * j1
        r = r + inside ** 1.3 * k * (0.0013 * bump(s, first, 0.0095) + 0.0011 * bump(s, (j1 + j2) / 2, 0.0065) + 0.0017 * bump(s, j2 + (end - j2) * 0.52, 0.0085))
        r = r - inside ** 1.6 * k * (0.0016 * bump(s, j1, 0.0024) + 0.0014 * bump(s, j2, 0.0022))
        # knuckles, and the skin that lies over them in folds
        r = r + back ** 1.5 * k * (0.0014 * bump(s, j1, 0.0062) + 0.0007 * bump(s, j2, 0.0048))
        r = r - back ** 2 * k * 0.0005 * (bump(s, j1 - 0.0085 * k, 0.0022) + bump(s, j1 + 0.0085 * k, 0.0022))
        # flat where the nail lies, broad beside it
        nail = 1 / (1 + np.exp(-(s - (end - 0.0155 * k)) / 0.0016))
        r = r - back ** 2 * nail * k * 0.0021
        r = r + np.abs(cos) ** 4 * nail * k * 0.0004
        # nobody's fingers are pipes
        return r * (1 - 0.035 * cos * cos + 0.022 * (2 * sin * cos) ** 2)

    def split(self, p):
        """Length along the line, distance from it, and the sine and cosine of the angle around it."""
        a, b = self.line[:-1], self.line[1:]
        ab = b - a
        n = np.sum(ab * ab, 1)
        q = p[:, None] - a[None]
        t = np.clip(np.einsum('nkc,kc->nk', q, ab) / n, 0, 1)
        d = np.sum((q - t[..., None] * ab) ** 2, 2)
        i = np.argmin(d, 1)
        row = np.arange(len(p))
        t = t[row, i]
        s = self.s[i] + t * (self.s[i + 1] - self.s[i])
        up = self.up[i] * (1 - t[:, None]) + self.up[i + 1] * t[:, None]
        way = ab[i] / np.sqrt(n[i])[:, None]
        up = up - way * np.sum(up * way, 1, keepdims=True)
        up /= np.linalg.norm(up, axis=1, keepdims=True)
        off = p - (a[i] + ab[i] * t[:, None])
        return s, way, up, off

    def __call__(self, p):
        s, way, up, off = self.split(p)
        # the tip is round: from where its middle lies the distance counts from one point
        stop = self.end - self.tip * 0.98
        over = s > stop
        if over.any():
            c, w, u = self.at(np.array([stop]))
            off = np.where(over[:, None], p - c, off)
            up = np.where(over[:, None], u, up)
            way = np.where(over[:, None], w, way)
        far = np.sqrt(np.sum(off * off, 1))
        side = np.cross(way, up)
        y, x = np.sum(off * up, 1), np.sum(off * side, 1)
        flat = np.maximum(np.sqrt(x * x + y * y), 1e-9)
        full = np.maximum(far, 1e-9)
        ahead = np.sum(off * way, 1) * over
        r = self.thick(np.minimum(s, stop + np.maximum(ahead, 0)), y / np.maximum(flat, full * 0.5), x / np.maximum(flat, full * 0.5))
        r = r * (1 - 0.10 * np.clip(ahead / full, 0, 1) ** 2)
        return far - r


class Trunk:
    """Forearm and palm: rows of (z, half width, half thickness, middle x, middle y, how square)."""
    ROWS = [
        (-0.0930, 0.0425, 0.0100, 0.0000, -0.0014, 2.5), (-0.0840, 0.0438, 0.0128, 0.0000, -0.0018, 2.5), (-0.0680, 0.0428, 0.0148, 0.0000, -0.0020, 2.45),
        (-0.0450, 0.0385, 0.0166, 0.0010, -0.0020, 2.35), (-0.0220, 0.0335, 0.0182, 0.0004, -0.0010, 2.25), (0.0000, 0.0296, 0.0188, 0.0000, 0.0000, 2.1),
        (0.0220, 0.0278, 0.0196, 0.0000, 0.0000, 2.0), (0.0500, 0.0292, 0.0232, 0.0000, -0.0006, 2.0), (0.1000, 0.0358, 0.0312, 0.0008, -0.0020, 2.0),
        (0.1550, 0.0428, 0.0390, 0.0010, -0.0026, 2.0), (0.2050, 0.0446, 0.0424, 0.0000, -0.0010, 2.0), (0.2520, 0.0418, 0.0418, 0.0000, 0.0000, 2.0),
        (0.3000, 0.0430, 0.0440, 0.0000, 0.0000, 2.0), (0.4000, 0.0485, 0.0510, 0.0000, 0.0000, 2.0), (0.5400, 0.0530, 0.0560, 0.0000, 0.0000, 2.0),
    ]

    def __init__(self):
        rows = np.array(self.ROWS)
        self.low, self.high = rows[0, 0], rows[-1, 0]
        self.fit = [PchipInterpolator(rows[:, 0], rows[:, k]) for k in range(1, 6)]

    def row(self, z):
        return [f(np.clip(z, self.low, self.high)) for f in self.fit]

    def __call__(self, p):
        z = p[:, 2]
        a, b, cx, cy, n = self.row(z)
        # the knuckles lie on a bow, the middle one highest
        bow = np.clip((-z - 0.02) / 0.06, 0, 1)
        x = p[:, 0] - cx
        y = p[:, 1] - cy + bow * 3.4 * (x + 0.010) ** 2 * np.where(x > -0.01, 1.0, 1.25)
        rho = np.maximum(((np.abs(x) / a) ** n + (np.abs(y) / b) ** n) ** (1 / n), 1e-6)
        r = np.sqrt(x * x + y * y)
        d = np.where(rho < 0.3, (rho - 1) * np.minimum(a, b), r - r / rho)
        over = np.maximum(self.low - z, z - self.high)
        s = np.minimum(a, b)
        return np.where(over > 0, np.sqrt(np.maximum(d + s, 0) ** 2 + np.maximum(over, 0) ** 2) - s, d)


DIGITS = {n: Digit(n) for n in (*FINGERS, 'thumb')}


def palm():
    """Bones under the skin, the ball of the thumb, the heel of the hand, the cords that lead to the fingers."""
    parts = [Trunk()]
    soft = union(0.026, *parts,
                 ellipsoid((-0.0265, -0.0140, -0.0400), (0.0165, 0.0150, 0.0310), turn=_turned(-0.62)),       # ball of the thumb
                 ellipsoid((0.0235, -0.0105, -0.0420), (0.0130, 0.0125, 0.0360), turn=_turned(0.16)),         # heel
                 sphere((0.0175, 0.0092, 0.0210), 0.0104))                                                    # the bone at the wrist
    # pads where the fingers begin, on the inside
    pads = [ellipsoid(np.array(KNUCKLES[n][0]) + [0.0, -0.0062, -0.0010], (0.0115, 0.0080, 0.0125)) for n in FINGERS]
    # the skin between thumb and forefinger
    web = path([(-0.0460, -0.0160, -0.0520), (-0.0405, -0.0100, -0.0670), (-0.0340, -0.0040, -0.0820)], [0.0105, 0.0088, 0.0092])
    knuckles = [sphere(np.array(KNUCKLES[n][0]) + [0, 0.0019 * ROUND[n][0] / 0.0124, 0.0010], ROUND[n][0] * 0.97) for n in FINGERS]
    cords = []
    for n in FINGERS:
        k = np.array(KNUCKLES[n][0])
        top = k[1] + ROUND[n][0]
        cords.append(path([(k[0] * 0.95, top - 0.0042, k[2] + 0.010), (k[0] * 0.74, 0.0119, -0.050), (k[0] * 0.50 + 0.002, 0.0121, -0.020)], [0.0030, 0.0029, 0.0016]))

    def f(p):
        d = union(0.014, soft, *pads)(p)
        d = smin(d, web(p), 0.020)
        d = smin(d, union(0.0, *knuckles)(p), 0.013)
        return smin(d, union(0.0, *cords)(p), 0.0075)
    return f


def cords(p, normal):
    """The back of the hand between wrist and knuckles: 1 over a cord that leads to a finger, -1 in the hollows between, 0 elsewhere."""
    z = p[:, 2]
    near = np.full(len(p), 9.0)
    for n in FINGERS:
        x = KNUCKLES[n][0][0]
        q = KNUCKLES[n][0][2]
        near = np.minimum(near, np.abs(p[:, 0] - np.interp(z, [q, -0.050, -0.020], [x * 0.98, x * 0.74, x * 0.50 + 0.002])))
    on = np.clip((-z - 0.022) / 0.022, 0, 1) * np.clip((z + 0.104) / 0.016, 0, 1) * np.clip(normal[:, 1] * 1.6 - 0.5, 0, 1) * (np.abs(p[:, 0]) < 0.040)
    return on * (2 * np.exp(-0.5 * (near / 0.0030) ** 2) - 1)


def _turned(a):
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


PALM = palm()
#: how softly the thumb grows out of the palm
WEB = 0.019


def fingers(p):
    return union(0.0028, *[DIGITS[n] for n in FINGERS])(p)


def hand(p):
    d = smin(PALM(p), fingers(p), 0.010)
    return smin(d, DIGITS['thumb'](p), WEB)


def lines(p, normal):
    """Depth of the lines of the palm, 0 to 1: painted, not cut."""
    out = np.zeros(len(p))
    for pts, w in ((((-0.036, 0, -0.070), (-0.014, 0, -0.060), (0.004, 0, -0.040), (0.002, 0, -0.012)), 0.0020),
                   (((-0.034, 0, -0.074), (-0.006, 0, -0.066), (0.020, 0, -0.050)), 0.0018), (((-0.014, 0, -0.084), (0.010, 0, -0.077), (0.036, 0, -0.066)), 0.0018)):
        q = np.array(pts)
        t = np.linspace(0, 1, 30)
        c = np.stack([np.interp(t, np.linspace(0, 1, len(q)), q[:, k]) for k in range(3)], 1)
        d = np.sqrt(np.min((p[:, None, 0] - c[None, :, 0]) ** 2 + (p[:, None, 2] - c[None, :, 2]) ** 2, 1))
        out = np.maximum(out, np.exp(-0.5 * (d / w) ** 2))
    return out * np.clip(-normal[:, 1] * 2 - 0.4, 0, 1)


__all__ = ['WEB', 'DIGITS', 'PALM', 'Trunk', 'bump', 'cords', 'fingers', 'hand', 'lines', 'unit']
