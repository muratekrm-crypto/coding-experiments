"""Heads. A recipe of about forty plain numbers becomes a sculpted head with its own eyes, lids, brows and mouth.
Head shape first (round, long, square, pear), then the nose, then everything else."""
import numpy as np

import body
from cloth import is_far, shade
from mesher import skin
from volume import Blade, Globe, Stack, bell, both, capsule, curve, ellipsoid, gradient, groove, path, ramp, smin, union

EYES = 1.565        # height of the eye line of an average head in the rest pose
#: Degrees: where on the ball the edge of a closed lid lies, below its middle; how far the shell goes up from that edge; and
#: how far the lashes bend beyond it. They stand off, so a closed eye is a dark line, and hide what the lid leaves of the ball.
CLOSED, LID_WIDE, LASHES = -47.5, 118, 8
#: Metres that skin comes forward on one metre upwards where the upper lip ends and the nose begins.
STEEP = 0.9

DEFAULT = dict(
    width=1.0, height=1.0, depth=1.0,      # the whole head
    top=1.0, crown=0.5, square=2.35,       # skull: width above the brows, 0 pointed to 1 flat, 2 round to 3.2 boxy
    dome=1.0, soft=1.0,                    # height above the forehead; how much a thumb has gone over everything
    forehead=0.0,                          # bulge (+) or slope (-), metres
    jaw=1.0, chin=1.0, chin_out=0.0, chin_drop=0.0, double=0.0,
    cheeks=0.5, cheek_y=0.0, hollow=0.0, jowls=0.0,
    nose='round', nose_long=1.0, nose_wide=1.0, nose_out=1.0, nose_tip=1.0, nose_drop=0.0, nose_y=0.0,
    ears=1.0, ear_out=1.0, ear_y=0.0,
    eye=1.0, eye_gap=1.0, eye_y=0.0, eye_deep=0.0, lid=40.0, lid_tilt=0.0, bags=0.0,
    ridge=0.3, brow=1.0, brow_y=0.0, brow_long=1.0, brow_tilt=0.0, brow_arch=0.5,
    mouth=1.0, mouth_y=0.0, lips=0.3, muzzle=0.4,
    age=0.0, neck=1.0, flush=1.0,          # flush: how rosy cheeks, nose and ears are
    odd=0.0,                               # no face has two halves alike: nose, mouth and chin go to its left (+) or right (-), about 1
)


class Head:
    def __init__(self, **recipe):
        unknown = set(recipe) - set(DEFAULT)
        if unknown:
            raise KeyError(f'unknown head numbers: {sorted(unknown)}')
        self.r = r = {**DEFAULT, **recipe}
        self.H = 0.31 * r['height']
        self.chin = EYES - 0.48 * self.H
        self.W, self.D = r['width'], r['depth']
        self.eye_at = np.array([0.0445 * r['eye_gap'] * (0.6 + 0.4 * self.W), EYES + r['eye_y'], 0.0])
        self.eye_size = np.array([0.0112, 0.0156, 0.0156]) * r['eye']
        #: Radians by which the lids turn from where they are made to closed.
        self.shut = float(np.radians(r['lid'] - CLOSED))
        self.mouth_at = self.y(0.205) + r['mouth_y']
        self.nose_at = self.y(0.335) + r['nose_y']
        self.base = self._base()
        self._seat_eyes()
        self.base = Globe(self._soft(), (0, EYES - 0.012 * r['height'], 0.004), 5.2 * r['soft'])
        self.volume = self._volume()

    def y(self, s):
        return self.chin + s * self.H

    # --- volumes ---------------------------------------------------------------------------------------

    def _base(self):
        r = self.r
        top, jaw, chin, c = r['top'], r['jaw'], r['chin'], r['crown']
        s = [0.040, 0.065, 0.130, 0.210, 0.320, 0.460, 0.560, 0.620]
        w = [0.050 * chin, 0.052 * chin, 0.068 * (chin + jaw) / 2, 0.086 * jaw, 0.1005 * (0.45 + 0.55 * jaw), 0.1080 * (0.8 + 0.1 * jaw + 0.1 * top), 0.1125 * top, 0.1130 * top]
        o, f = r['chin_out'], r['forehead']
        front = [0.0860 + o, 0.0885 + o, 0.0935 + 0.7 * o, 0.0960 + 0.2 * o, 0.0980, 0.0970, 0.0990 + 0.7 * f, 0.1000 + f]
        back = [0.004, 0.000, -0.022, -0.050, -0.080, -0.106, -0.118, -0.1215]
        rows = []
        for i in range(len(s)):
            y = self.y(s[i]) - r['chin_drop'] * float(ramp(np.array([0.2 - s[i]]), 0, 0.2)[0])
            a, b = front[i] * self.D, back[i] * self.D
            n = 2.0 + (r['square'] - 2.0) * (0.7 if s[i] < 0.1 else 1.0 if s[i] < 0.5 else 0.6)
            rows.append((y, w[i] * self.W, (a - b) / 2, (a + b) / 2, n))
        return Stack(rows, dome=(0.045 * self.H, 0.380 * self.H * r['dome'], 1.90 + 0.60 * c))

    def face(self, x, y, of=None):
        """The place on the front of the head at x, y."""
        f = of or self.volume
        x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float))
        z = np.full(x.shape, 0.26)
        p = np.stack([x.ravel(), y.ravel(), z.ravel()], 1)
        for _ in range(40):
            d = f(p)
            p[:, 2] -= np.clip(d, -0.02, 0.02) * 0.8
        return p.reshape(x.shape + (3,))

    def _seat_eyes(self):
        r = self.r
        p = self.face(self.eye_at[0], self.eye_at[1], self.base)
        # the ball looks out of the face by a bit less than half
        self.eye_at[2] = p[2] - self.eye_size[2] * 0.52 - 0.0035 - r['eye_deep']

    def _nose(self):
        """Volumes of the nose, to be melted into the face, and the place of the tip."""
        r = self.r
        k, long, wide, out, tip, drop = r['nose'], r['nose_long'], r['nose_wide'], r['nose_out'], r['nose_tip'], r['nose_drop']
        z = self.face(0.0, self.nose_at, self.base)[2]
        root = np.array([0, EYES + r['eye_y'] + 0.006, self.face(0.0, EYES + r['eye_y'], self.base)[2] - 0.010])
        base = np.array([0, self.nose_at, z])
        v = []
        def bridge(*rows):          # share of the way down, how far out of the straight line, radius
            out_ = []
            for u, dz, rad in ((-0.70, -0.012, rows[0][2]), *rows):
                q = root * (1 - u) + t * u
                out_.append((q[1], q[2] + dz * out - rad * wide * 0.4, rad * wide))
            return Blade(out_)

        def wings(x, y, dz, size):
            return both(0.0, ellipsoid(base + [x * wide, y - drop * 0.6, dz * out], np.array(size) * tip))

        if k == 'round':            # a friendly ball on a soft bridge
            t = base + [0, 0.010 - drop, 0.022 * out]
            v = [(0.022, bridge((0, 0, 0.0095), (0.5, 0.001, 0.0110), (1, -0.004, 0.0125))),
                 (0.012, ellipsoid(t, np.array([0.0215 * wide, 0.0180, 0.0190]) * tip))]
        elif k == 'potato':         # broad, soft, with wings
            t = base + [0, 0.008 - drop, 0.021 * out]
            v = [(0.024, bridge((0, 0, 0.0105), (0.5, 0.000, 0.0135), (1, -0.005, 0.0160))),
                 (0.012, ellipsoid(t, np.array([0.0240 * wide, 0.0195, 0.0200]) * tip)),
                 (0.010, wings(0.0215, 0.003, 0.006, [0.0125, 0.0115, 0.0135]))]
        elif k == 'long':           # a long straight blade that hangs a little
            t = base + [0, -0.004 - drop, 0.028 * out]
            v = [(0.016, bridge((0, 0, 0.0080), (0.35, 0.0045, 0.0088), (0.7, 0.0040, 0.0098), (1, -0.002, 0.0108))),
                 (0.010, ellipsoid(t + [0, 0.002, -0.002], np.array([0.0145 * wide, 0.0135, 0.0165]) * tip)),
                 (0.009, wings(0.0145, 0.003, 0.008, [0.0088, 0.0098, 0.0135]))]
        elif k == 'hook':           # an eagle's
            t = base + [0, -0.007 - drop, 0.024 * out]
            v = [(0.015, bridge((0, 0, 0.0082), (0.28, 0.0100, 0.0090), (0.55, 0.0110, 0.0096), (0.8, 0.0060, 0.0100), (1, -0.002, 0.0100))),
                 (0.009, ellipsoid(t, np.array([0.0135 * wide, 0.0125, 0.0140]) * tip)),
                 (0.009, wings(0.0148, 0.005, 0.006, [0.0092, 0.0102, 0.0128]))]
        elif k == 'snub':           # short and turned up
            t = base + [0, 0.014 - drop, 0.020 * out]
            v = [(0.022, bridge((0.1, -0.003, 0.0085), (0.6, -0.005, 0.0100), (1, -0.004, 0.0110))),
                 (0.011, ellipsoid(t, np.array([0.0170 * wide, 0.0150, 0.0150]) * tip)),
                 (0.008, wings(0.0135, 0.007, 0.006, [0.0090, 0.0090, 0.0110]))]
        elif k == 'broad':          # low bridge, wide wings
            t = base + [0, 0.007 - drop, 0.019 * out]
            v = [(0.026, bridge((0, -0.004, 0.0110), (0.5, -0.003, 0.0135), (1, -0.004, 0.0150))),
                 (0.012, ellipsoid(t, np.array([0.0210 * wide, 0.0160, 0.0170]) * tip)),
                 (0.009, wings(0.0240, 0.003, 0.004, [0.0130, 0.0115, 0.0130]))]
        elif k == 'point':          # thin, sharp, curious
            t = base + [0, 0.006 - drop, 0.034 * out]
            v = [(0.018, bridge((0, 0, 0.0080), (0.5, 0.000, 0.0082), (1, -0.002, 0.0080))),
                 (0.008, ellipsoid(t, np.array([0.0105 * wide, 0.0100, 0.0110]) * tip)),
                 (0.008, wings(0.0110, 0.004, 0.009, [0.0080, 0.0085, 0.0120]))]
        else:
            raise KeyError(f'no such nose: {k}')
        if long != 1.0:
            shift = (long - 1) * 0.03
            v = [(a, (lambda g: lambda p: g(p + np.stack([p[:, 0] * 0, shift * ramp(root[1] - p[:, 1], 0, 0.045), p[:, 2] * 0], 1)))(b)) for a, b in v]
            t = t - [0, shift, 0]
        self.nose_tip = t
        return v

    def _soft(self):
        """The large forms without edges: skull, cheeks, jowls, chin, brow ridge and the round of the mouth."""
        r = self.r
        f = self.base
        W = self.W
        # cheeks: the round part under the eye, and the jowl that comes with years
        cy = self.y(0.345) + r['cheek_y']
        cz = self.face(0.058 * W, cy, f)[2]
        ck = r['cheeks']
        cheek = both(0.0, ellipsoid((0.060 * W, cy, cz - 0.026), (0.034 * (0.8 + 0.4 * ck), 0.030 * (0.8 + 0.4 * ck), 0.026 + 0.012 * ck)))
        jz = self.face(0.056 * W * r['jaw'], self.y(0.15), f)[2]
        jowl = both(0.0, ellipsoid((0.047 * W * r['jaw'], self.y(0.145) - 0.004, jz - 0.034), (0.043, 0.040, 0.040)))
        ridge_y = EYES + r['eye_y'] + 0.028 + r['brow_y'] * 0.7
        rz = self.face(0.040 * W, ridge_y, f)[2]
        ridge = both(0.02, capsule((0.018, ridge_y - 0.002, rz - 0.012), (0.066 * W, ridge_y - 0.001, rz - 0.028), 0.013, 0.010))
        mz = self.face(0.0, self.mouth_at, f)[2]
        muzzle = ellipsoid((0, self.mouth_at + 0.004, mz - 0.026), (0.044 * r['mouth'], 0.034, 0.030))
        dy = self.y(0.02) - r['chin_drop']
        knob = ellipsoid((0, dy + 0.016, self.face(0.0, dy + 0.016, f)[2] - 0.019), (0.030 * r['chin'], 0.021, 0.022))

        def soft(p):
            q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
            d = smin(f(p), cheek(q), 0.050)
            if r['jowls'] > 0:
                d = smin(d, jowl(q) + 0.012 * (1 - r['jowls']), 0.045)
            if r['hollow'] > 0:
                d = d + 0.010 * r['hollow'] * bell(q, (0.082 * W, self.y(0.24), 0.045), (0.022, 0.034, 0.05))
            d = smin(d, knob(q), 0.030)
            d = smin(d, muzzle(q) + 0.012 * (1 - r['muzzle']), 0.040)
            return smin(d, ridge(q) + 0.008 * (1 - r['ridge']), 0.024)
        return soft

    def _volume(self):
        """The soft head with everything that has an edge: sockets, nose, lips, folds, neck and ears."""
        r = self.r
        f = self.base
        nose = self._nose()
        e = self.eye_at
        socket = both(0.0, ellipsoid(e + [0.001, 0.001, 0.0205], (0.0235 * r['eye'] ** 0.5, 0.0215 * r['eye'] ** 0.5, 0.0175)))
        neck = body.neck(0.0)
        gain = r['neck']
        dy = self.y(0.02) - r['chin_drop']
        double = ellipsoid((0, dy - 0.006, 0.036), (0.056 * r['jaw'], 0.026, 0.046))
        self._seat_ears()
        lz = self.face(0.0, self.mouth_at, f)[2]
        age = r['age']
        fold = None
        if age > 0:
            a = np.array([0.026 * r['nose_wide'], self.nose_at + 0.006, 0])
            pts = [a, a + [0.012, -0.018, 0], a + [0.017 * r['mouth'], -0.040, 0]]
            pts = [self.face(x[0], x[1], f) for x in pts]
            fold = groove(curve(pts, 5), 0.0050, 0.0044 * age)
        bag = None
        if r['bags'] > 0:
            b = [self.face(x, y, f) for x, y in ((e[0] - 0.014, e[1] - 0.014), (e[0] + 0.001, e[1] - 0.0195), (e[0] + 0.016, e[1] - 0.013))]
            bag = groove(curve(b, 5), 0.0054, 0.0036 * r['bags'])
        lips = r['lips']
        chest = body.trunk(-0.003)

        def volume(p):
            q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
            d = f(p)
            d = -smin(-d, socket(q), 0.016)
            for k, v in nose:
                d = smin(d, v(q), k)
            if lips:
                d = d - lips * 0.0042 * bell(q, (0, self.mouth_at - 0.0085, lz), (0.021 * r['mouth'], 0.0050, 0.03))
                d = d - lips * 0.0026 * bell(q, (0, self.mouth_at + 0.0075, lz), (0.024 * r['mouth'], 0.0046, 0.03))
                d = d + 0.0022 * bell(q, (0, self.mouth_at - 0.021, lz), (0.020, 0.006, 0.03))
            if bag is not None:
                d = d - bag(q)
            if fold is not None:
                d = d + fold(q)
            n = neck(p) / 1.0 - 0.055 * (gain - 1)
            if r['double'] > 0:
                n = smin(n, double(p) + 0.020 * (1 - r['double']), 0.030)
            return smin(d, smin(n, chest(p), 0.035), 0.030)
        return volume

    def _seat_ears(self):
        """Ears grow out of the head at their front edge; the back edge stands off."""
        r = self.r
        y, s = self.y(0.445) + r['ear_y'], r['ears']
        a, t = np.radians(24 + 16 * r['ear_out']), np.radians(-9)
        ahead, up = np.array([-np.sin(a), 0, np.cos(a)]), np.array([0, 1.0, 0])
        #: The axes of the ear: forward and upward in its plane, and out of it.
        self.ear_axes = np.stack([np.cos(t) * ahead + np.sin(t) * up, np.cos(t) * up - np.sin(t) * ahead, np.array([np.cos(a), 0, np.sin(a)])])
        front = np.array([self.base_width(y, 0.002) - 0.001, y, 0.002])
        self.ear_at = front - ahead * 0.0165 * s
        #: Above the ear, where it leaves the head: spectacles and pencils lie there.
        self.crease = np.array([self.base_width(y + 0.024 * s, -0.004) + 0.0025, y + 0.024 * s, -0.004])

    def base_width(self, y, z=-0.006):
        """Half the width of the head at a height."""
        x = np.linspace(0.02, 0.20, 181)
        d = self.base(np.stack([x, np.full(181, y), np.full(181, z)], 1))
        return float(x[np.argmax(d > 0)])

    # --- meshes ----------------------------------------------------------------------------------------

    def skin(self, triangles=1300, throat=1.285, step=0.0042, hide=None, spread=0.015, pieces=1):
        """Half of the head with neck, cut off under the collar. hide: a volume of hair or a hat; skin deep inside is left out,
        and what remains may be in two pieces, a face and a throat.
        Triangles go where the outline turns: jaw, cheek, brow. A face is seen from 1.5 m, and corners give it away."""
        e, W = self.eye_at, self.W
        tip = self.nose_tip
        covered = 0.0 if hide is None else 1.0
        # A pointed nose turns as much as a round one, on half the way.
        fine = 0.46 if self.r['nose'] in ('round', 'potato', 'broad') else 0.60

        def wish(v, n):
            w = 1 + (0.25 + 0.9 * covered) * ramp(-v[:, 2], -0.02, 0.06)
            w = w * (1 + 0.5 * covered * ramp(v[:, 1], EYES + 0.05, EYES + 0.11))
            w = w * (1 - 0.30 * bell(v, (e[0], e[1] - 0.004, e[2]), (0.026, 0.024, 0.05)))
            w = w * (1 - fine * bell(v, tip - [0, 0, 0.006], (0.024, 0.022, 0.03)))
            return w * (1 + 2.2 * ramp(1.385 - v[:, 1], 0, 0.05))
        # the cut slopes: low in front, high at the back; what is left of the chest is no more than an open collar shows
        low = np.minimum(throat, 1.352)

        def chest(p):
            half = 0.034 + 0.046 * ramp(p[:, 1], low, 1.352)
            return np.minimum(np.abs(p[:, 0]) - half, 1.352 - p[:, 1])
        cuts = [lambda p: np.maximum(throat + (1.318 - throat) * ramp(-p[:, 2], -0.060, 0.020) - p[:, 1], chest(p))]
        if hide is not None:
            deep = (0.030 if pieces > 1 else 0.015) if is_far() else 0.0070         # few triangles need more overlap below a hat
            cuts.append(lambda p: -deep - hide(p))
        size = dict(step=step * 1.6, small=0.012, large=0.12, spread=0.03, rounds=14) if is_far() else dict(step=step, small=0.0034, large=0.040, spread=spread, rounds=9)
        return skin(self.volume, (-0.02, throat - 0.03, -0.17), (0.19, self.y(1.0) + 0.05, 0.21), triangles=triangles / 2, cuts=cuts, wish=wish, pieces=pieces, heal=False, **size)

    def crooked(self, p):
        """Both halves of a face are made alike; this is where they stop being so. Eyes stay where they are."""
        odd = self.r['odd']
        if not odd:
            return p
        nose = bell(p, self.nose_tip, (0.034, 0.030, 0.040))
        low = ramp(self.y(0.32) - p[:, 1], 0.0, 0.05) * ramp(p[:, 1], self.y(-0.16), self.y(-0.02)) * ramp(p[:, 2], 0.010, 0.070)
        lips = bell(p, (0, self.mouth_at, self.nose_tip[2] - 0.020), (0.060, 0.036, 0.050))
        q = p.copy()
        q[:, 0] += odd * (0.0036 * nose + 0.0030 * low)
        q[:, 1] += odd * 0.11 * np.clip(p[:, 0], -0.05, 0.05) * lips
        return q

    def even(self, p):
        """The way back from `crooked`."""
        q = p
        for _ in range(4):
            q = p - (self.crooked(q) - q)
        return q

    def calm(self, p, n, much=0.7):
        """Normals round the eyes, eased towards those of a head without sockets. Lamps hang above, and in a dark face everything
        small that looks up is a smear of light, above all the shelf below the eye. What is hollow there, `shade` tells."""
        q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
        g, _ = gradient(self.base, p)
        g /= np.linalg.norm(g, axis=1, keepdims=True)
        k = much * bell(q, self.eye_at + [0.002, -0.008, 0.010], (0.017, 0.016, 0.030))[:, None]
        n = n * (1 - k) + g * k
        return n / np.linalg.norm(n, axis=1, keepdims=True)

    def warmth(self, p):
        """0 plain, 1 rosy: cheeks, nose, ears, chin, a touch around the eyes."""
        q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
        W = self.W
        c = self.face(0.062 * W, self.y(0.335) + self.r['cheek_y'])
        w = 0.80 * bell(q, c, (0.024, 0.020, 0.030))
        w = np.maximum(w, 0.78 * bell(q, self.nose_tip, (0.017, 0.015, 0.018)))
        w = np.maximum(w, 0.80 * bell(q, self.ear_at + [0.004, 0.004, 0], (0.026, 0.034, 0.024) * np.array(self.r['ears'])))
        w = np.maximum(w, 0.28 * bell(q, (0, self.y(0.04), 0.09 * self.D), (0.028, 0.018, 0.03)))
        w = np.maximum(w, 0.22 * bell(q, self.eye_at, (0.022, 0.020, 0.02)))
        return w * self.r['flush']

    def ear(self, around=12):
        """A shell with a rolled rim, a hollow and a lobe, in rings from the root inside the head to the bottom of the hollow.
        Returns also how open each point is."""
        s = self.r['ears']
        far = around < 10
        f = 2 * np.pi * (np.arange(around) + 0.5 * far) / around     # 0 above, a quarter behind, a half at the lobe
        below = np.clip(-np.cos(f), 0, 1)
        front = np.clip(-np.sin(f), 0, 1) ** 2                        # there the rim runs into the cheek
        lobe = below ** 3
        up = np.where(np.cos(f) > 0, 0.0300, 0.0345) * np.cos(f) + 0.0040
        ahead = -np.sin(f) * (0.0200 - 0.0070 * below ** 1.5) - 0.0010 + 0.0035 * lobe
        middle = np.array([0.0035, -0.0010])
        # share of the outline, how far out of the plane, how open
        rows = [(0.99, -0.0040 - 0.004 * front, 0.8), (1.03, 0.0022 - 0.009 * front, 1.0), (0.90, 0.0066 - 0.011 * front, 1.0)]
        if not far:
            rows += [(0.70, 0.0030 - 0.004 * front + 0.0022 * lobe, 0.80), (0.42, -0.0030 + 0.0030 * lobe, 0.55)]
        x, y, z = self.ear_axes
        v = [self.ear_at + (up * 0.62 * s)[:, None] * y + (ahead * 0.45 * s)[:, None] * [0, 0, 1.0]]
        v[0][:, 0] = np.minimum(v[0][:, 0], self.base_width(self.ear_at[1], self.ear_at[2]) - 0.007)
        for k, out, _ in rows:
            q = middle + k * (np.stack([ahead, up], 1) - middle)
            v.append(self.ear_at + s * (q[:, :1] * x + q[:, 1:] * y + np.broadcast_to(out, around)[:, None] * z))
        v.append((self.ear_at + s * (middle[0] * x + middle[1] * y + (-0.0045 if not far else 0.001) * z))[None])
        openness = np.concatenate([np.full(around, 0.6), *[np.full(around, o) for _, _, o in rows], [0.45 if not far else 0.8]])
        t = []
        i = np.arange(around)
        j = (i + 1) % around
        for r in range(len(rows)):
            a, b = r * around, (r + 1) * around
            t += [np.stack([a + i, a + j, b + j], 1), np.stack([a + i, b + j, b + i], 1)]
        last = len(rows) * around
        t.append(np.stack([last + i, last + j, np.full(around, last + around)], 1))
        v, t = np.concatenate(v), np.concatenate(t)
        n = normals(v, t)
        tip = len(v) - 1
        if n[tip] @ z < 0:
            t, n = t[:, ::-1], -n
        return v, t, n, openness

    def eye(self, around=12, iris=True, pupil=27, edge=60):
        """A dark glossy ball flattened to an upright oval; only the front half is made. pupil, edge: degrees from the middle
        to where the ring of colour begins and ends. Gives points, triangles, normals, and which triangles are the ring."""
        stops = [(0, pupil, 0), (pupil, edge, 1), (edge, 85, 0)] if iris else [(0, 50, 0), (50, 97, 0)]
        b = 2 * np.pi * np.arange(around) / around
        k = np.arange(around)
        j = (k + 1) % around
        v, t, ring = [], [], []
        for start, end, coloured in stops:
            first = sum(map(len, v))
            for a in np.radians([start, end]):
                v.append(np.stack([np.sin(a) * np.cos(b), np.sin(a) * np.sin(b), np.full(around, np.cos(a))], 1))
            if start:
                t.append(np.stack([first + k, first + around + k, first + around + j], 1))
            t.append(np.stack([first + k, first + around + j, first + j], 1) if start else np.stack([first + k, first + around + k, first + around + j], 1))
            ring += [np.full(around, coloured)] * (2 if start else 1)
        u = np.concatenate(v)
        n = u / self.eye_size
        n = n / np.linalg.norm(n, axis=1, keepdims=True) + [0, 0, 0.45]         # flatter than it is, or its rim mirrors the window
        return u * self.eye_size + self.eye_at, np.concatenate(t), n / np.linalg.norm(n, axis=1, keepdims=True), np.concatenate(ring)

    def spark(self, side=1, up=17, aside=21, size=0.19):
        """The light in an eye, at the same place in both: without it a dark eye is a hole. side: +1 the left eye, -1 the right."""
        a, e = np.radians(aside), np.radians(up)
        c = np.array([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)])
        x = np.cross([0, 1.0, 0], c)
        x /= np.linalg.norm(x)
        y = np.cross(c, x)
        b = 2 * np.pi * np.arange(6) / 6
        u = np.concatenate([[c], c + size * (np.cos(b)[:, None] * x + np.sin(b)[:, None] * y)])
        u = u / np.linalg.norm(u, axis=1, keepdims=True) * 1.015
        t = np.stack([np.zeros(6, int), 1 + np.arange(6), 1 + (np.arange(6) + 1) % 6], 1)
        return u * self.eye_size + self.eye_at * [side, 1, 1], t, np.tile([0, 0.35, 0.94], (7, 1))

    def lid(self, across=8, thick=0.0021):
        """The upper lid: half a shell round the ball that turns about the axis through the corners of the eye, wide enough to
        cover all of it, and the lashes on its edge. It grows out of the corners without a step. Made as it stands open; how
        open each place is and where it lies are those of the closed lid, because then one sees all of it.
        Gives points, triangles, normals, how open each point is, where it lies when closed, and which triangles are lashes."""
        far = across < 8
        m, shut = np.radians(self.r['lid']), self.shut
        th = np.radians(np.linspace(-90, 90, across + 1))
        t = thick * (0.12 + 0.88 * np.sqrt(np.clip(np.cos(th), 0, 1)))
        # degrees above the edge of the lid, thickness: lashes, the round edge, and up to behind the fold
        rows = [(-LASHES, 1.3), (40, 1.0), (80, 1.0), (LID_WIDE, 1.0)] if far else [(2, 0.25), (0, 0.95), (-LASHES, 2.0), (0, 0.95), (5, 1.0), (32, 1.0), (74, 1.0), (LID_WIDE, 1.0)]
        v, n = [], []
        for up, k in rows:
            p = m + np.radians(up * (np.cos(th) ** 0.5 if up < 0 and not far else 1))
            u = np.stack([np.sin(th), np.cos(th) * np.sin(p), np.cos(th) * np.cos(p)], 1)
            k = np.where(k > 1, 1 + (k - 1) * np.cos(th) ** 2.5, k)             # lashes run out into the corners
            q = self.eye_size + (k * t)[:, None] * [1.6, 1, 1]
            v.append(u * q)
            n.append(u / q)
        v, n = np.concatenate(v), np.concatenate(n)
        n /= np.linalg.norm(n, axis=1, keepdims=True)
        w = across + 1
        # Lamps hang above. A lid with the normals of its ball looks up at them when it is open, and shines in a dark face like
        # paint; closed, it looks like a ball that has been stuck on. So most of its normal is that of the face there, turned
        # a little to where it looks when it is closed, because the same normals have to do for both.
        up = np.repeat([r[0] for r in rows], w)
        ahead, _ = gradient(self.base, (self.eye_at + [0, 0, 0.012])[None])
        ahead = ahead[0] * [1, 0, 1] / np.linalg.norm(ahead[0] * [1, 0, 1]) + [0, 0.06, 0]        # so much that one still sees a lid
        c, d = np.cos(shut), np.sin(shut)
        later = np.array([[1, 0, 0], [0, c, d], [0, -d, c]]) @ ahead       # what looks ahead once the lid is closed
        n = n + (2.2 + 0.5 * ramp(up, 10, 45))[:, None] * (ahead + 0.35 * later)
        if not far:
            n[3 * w:4 * w] += [0, -0.5 * np.cos(m), 0.5 * np.sin(m)]
        n /= np.linalg.norm(n, axis=1, keepdims=True)
        i, k = np.meshgrid([i for i in range(len(rows) - 1) if far or i != 2], np.arange(across), indexing='ij')
        a = (i * w + k).ravel()
        tris = np.stack([np.stack([a, a + 1, a + 1 + w], 1), np.stack([a, a + 1 + w, a + w], 1)], 1).reshape(-1, 3)
        c, d = np.cos(shut), np.sin(shut)
        down = np.array([[1, 0, 0], [0, c, -d], [0, d, c]])                 # turned from open to closed
        closed = v @ down.T + self.eye_at
        openness = 0.6 + 0.4 * shade(self.volume, closed, n @ down.T)
        # It lies in the hollow of the eye: towards its corners and towards the crease it is as dark as the skin there. Not
        # more than that, because shade makes skin redder, and a red lid is a painted one.
        openness *= (0.66 + 0.34 * np.tile(np.cos(th), len(rows)) ** 0.6) * (1 - 0.25 * ramp(up, 28, 78))
        if not far:
            openness[3 * w:4 * w] *= 0.8
        tilt = np.radians(self.r['lid_tilt'])
        c, d = np.cos(tilt), np.sin(tilt)
        lean = np.array([[c, -d, 0], [d, c, 0], [0, 0, 1]])
        return v @ lean.T + self.eye_at, tris, n @ lean.T, openness, closed, tris[:, 0] < (0 if far else 2 * w)

    def fold(self, across=8, wide=0.0068, high=0.0016):
        """The fold above the lid: a soft roll of skin from one corner of the eye to the other, under which the lid goes when it
        opens. Above, it runs out into the skin. Gives points, triangles, normals and how open each point is."""
        th = np.radians(np.linspace(-66, 71, across + 1))
        u = np.linspace(0, 1, across + 1)
        full = np.sin(np.pi * u) ** 0.6
        size = self.eye_size + 0.0021 * (0.12 + 0.88 * np.sqrt(np.cos(th)))[:, None] * [1.6, 1, 1]
        # where the lid goes under the skin
        a = np.radians(np.arange(0, 100, 0.5))
        d = np.stack([np.sin(th)[:, None] * np.ones(len(a)), np.cos(th)[:, None] * np.sin(a), np.cos(th)[:, None] * np.cos(a)], 2)
        p = d * size[:, None] + self.eye_at
        free = self.volume(p.reshape(-1, 3)).reshape(p.shape[:2]) > 0
        k = np.array([np.flatnonzero(f).max() if f.any() else 0 for f in free])
        foot = p[np.arange(len(k)), k]
        foot[1:-1] = 0.5 * foot[1:-1] + 0.25 * (foot[2:] + foot[:-2])
        g, _ = gradient(self.volume, foot)
        along = np.gradient(foot, axis=0)
        along /= np.linalg.norm(along, axis=1, keepdims=True)
        away = np.cross(g, along)
        away *= np.sign(away[:, 1:2])

        def on_skin(q):
            for _ in range(6):
                h, _ = gradient(self.volume, q)
                q = q - h * self.volume(q)[:, None]
            return q, gradient(self.volume, q)[0]
        s = full[:, None]
        rim, gr = on_skin(foot + away * wide * (0.25 + 0.75 * s))
        mid, gm = on_skin(foot + away * wide * 0.42 * (0.25 + 0.75 * s))
        rows = [foot - g * 0.0014 + away * 0.0004, foot + g * high * 0.62 * s - g * 0.0004 * (1 - s), mid + gm * (high * 1.05 * s - 0.0003 * (1 - s)), rim - gr * 0.0005]
        soft = g - away * 0.9
        lines = [soft, soft / np.linalg.norm(soft, axis=1, keepdims=True) + g * 0.6, gm, gr]
        v, n = np.concatenate(rows), np.concatenate(lines)
        n /= np.linalg.norm(n, axis=1, keepdims=True)
        openness = shade(self.volume, np.concatenate([rows[1], rows[1], rows[2], rim]), np.concatenate([g, g, gm, gr]))
        openness *= np.repeat([0.45, 0.80, 1.0, 1.0], across + 1)
        n = self.calm(v, n)
        w = across + 1
        i, k = np.meshgrid(np.arange(3), np.arange(across), indexing='ij')
        a = (i * w + k).ravel()
        t = np.stack([np.stack([a, a + 1, a + 1 + w], 1), np.stack([a, a + 1 + w, a + w], 1)], 1).reshape(-1, 3)
        return v, t, n, openness

    def brow(self, segs=8):
        """A tapered strip of hair that sits on the brow ridge."""
        r = self.r
        y = EYES + r['eye_y'] + 0.0305 + r['brow_y']
        long = r['brow_long']
        x0, x1 = 0.0185 * (0.5 + 0.5 * self.W), (0.0185 + 0.055 * long) * (0.5 + 0.5 * self.W)
        u = np.linspace(0, 1, segs + 1)
        xs = x0 + (x1 - x0) * u
        ys = y + 0.0095 * r['brow_arch'] * np.sin(np.pi * np.clip(0.12 + 0.88 * u, 0, 1)) + 0.0042 * (1 - u) ** 2 - 0.0022 * u + (u - 0.45) * 0.055 * np.tan(np.radians(r['brow_tilt']))
        half = 0.0058 * r['brow'] * np.sin(np.pi * (0.16 + 0.80 * u)) ** 0.75
        high = 0.0052 * (0.6 + 0.4 * r['brow']) * np.sin(np.pi * (0.14 + 0.80 * u)) ** 0.6
        prof = [(-1.0, -0.35), (-0.72, 0.62), (0.0, 1.0), (0.72, 0.62), (1.0, -0.35)]
        v = []
        for a, h in prof:
            p = self.face(xs, ys + a * half)
            g, _ = gradient(self.volume, p)
            v.append(p + g * (h * high)[:, None])
        v = np.array(v)
        m = len(prof)
        w = segs + 1
        t = []
        for i in range(m - 1):
            for k in range(segs):
                a, b = i * w + k, i * w + k + 1
                t += [(a, b, b + w), (a, b + w, a + w)]
        # both ends closed, so that nobody looks into a brow from the side
        for k, turn in ((0, 1), (segs, -1)):
            for i in range(1, m - 1):
                t.append((k, i * w + k, (i + 1) * w + k)[::turn])
        v = v.reshape(-1, 3)
        n = normals(v, np.array(t))
        return v, np.array(t), n

    def mouth(self, v, t, across=6, down=5, lift=0.0007):
        """A patch that lies on the finished skin (v, t) and carries the drawing: its points, triangles, coordinates of
        the drawing, and for every point the triangle of the skin under it with the shares of its three corners.
        It ends where the drawings end, and always below the nose: seen from above, a patch that climbs up there shows its back."""
        from mouth import HIGH, TOP, WIDE
        a, b, c = (v[t[:, k]] for k in range(3))
        n = np.cross(b - a, c - a)
        front = np.flatnonzero((n[:, 2] > 1e-9) & (a[:, 2] > 0.02))
        a, b, c = a[front], b[front], c[front]
        area = n[front, 2]
        side = lambda p, q, r: (q[:, 0] - p[:, 0]) * (r[1] - p[:, 1]) - (q[:, 1] - p[:, 1]) * (r[0] - p[:, 0])
        def below(q):
            """The triangle of the skin that is foremost at q, the shares of its corners, and how far in front it lies. Where
            the skin has ended, below a scarf, it is the nearest one."""
            w = np.stack([side(b, c, q), side(c, a, q), side(a, b, q)], 1) / area[:, None]
            z = np.sum(w * np.stack([a[:, 2], b[:, 2], c[:, 2]], 1), 1)
            on = w.min(1) > -1e-6
            if not on.any():
                w = np.clip(w, 0, 1) / np.clip(w, 0, 1).sum(1, keepdims=True)
                x, y, z = (np.sum(w * np.stack([a[:, i], b[:, i], c[:, i]], 1), 1) for i in range(3))
                on = np.hypot(x - q[0], y - q[1]) < np.hypot(x - q[0], y - q[1]).min() + 1e-6
            k = int(np.argmax(np.where(on, z, -1)))
            return k, np.clip(w[k], 0, 1) / np.clip(w[k], 0, 1).sum(), z[k]
        x = np.linspace(-1, 1, across + 1) * WIDE * self.r['mouth'] / 1000
        rise = np.arange(0, TOP + 0.25, 0.5) / 1000
        tops = []
        for one in x:
            z = np.array([below(np.array([one, self.mouth_at + y]))[2] for y in rise])
            steep = np.flatnonzero(np.diff(z) > 0.0005 * STEEP)
            tops.append(rise[max(steep[0] - 1, 0)] if len(steep) else rise[-1])
        up = np.linspace(-HIGH / 1000, np.array(tops), down + 1)
        at = np.stack([np.tile(x, down + 1), up.ravel() + self.mouth_at], 1)
        uv = np.stack([np.tile(np.linspace(0, 1, across + 1), down + 1), up.ravel() * 500 / HIGH + 0.5], 1)
        found = [below(q) for q in at]
        under, share = front[[k for k, _, _ in found]], np.array([w for _, w, _ in found])
        m = n[under] / np.linalg.norm(n[under], axis=1, keepdims=True)
        place = np.array([[q[0], q[1], z] for q, (_, _, z) in zip(at, found)]) + m * lift
        w = across + 1
        r = [(i * w + k, i * w + k + 1) for i in range(down) for k in range(across)]
        tris = np.array([q for i, j in r for q in ((i, j, j + w), (i, j + w, i + w))])
        # The edges of the skin lie elsewhere than those of the patch. Where one would come through, the patch gives way.
        inner = np.array([(i, j, 5 - i - j) for i in range(6) for j in range(6 - i)]) / 5
        for _ in range(3):
            more = np.zeros(len(place))
            for tri in tris:
                for q in inner @ place[tri]:
                    miss = below(q[:2])[2] + 0.5 * lift - q[2]
                    if miss > 0:
                        more[tri] = np.maximum(more[tri], miss)
            place[:, 2] += more
        return place, tris, uv, under, share

    def pivots(self):
        e = self.eye_at
        y = EYES + self.r['eye_y'] + 0.0305 + self.r['brow_y']
        return {'jaw': [0, self.y(0.27), 0.004], 'lid_l': e.tolist(), 'brow_l': [0.045, y, 0.0]}


def normals(v, t):
    a = v[t]
    c = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0])
    n = np.zeros_like(v)
    for k in range(3):
        np.add.at(n, t[:, k], c)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


_heads = {}


def head_of(numbers):
    """The head of a recipe; sculpted once."""
    key = repr(sorted(numbers.items()))
    if key not in _heads:
        _heads[key] = Head(**numbers)
    return _heads[key]
