"""The body of the cat as one volume, in any pose. Every part hangs on a joint and is written down where it is at rest, so
the same few forms make the standing animal and the sleeping one, and wherever two of them meet they melt together."""
import numpy as np

from joints import INDEX, LARGE, REST, TAIL, on_head
from rot import rx, ry, rz
from volume import ramp, smin

EYE = {'l': REST[INDEX['eye_l']], 'r': REST[INDEX['eye_r']]}
GLOBE = 0.0226                  # radius of an eye
MOUND = 0.0260                  # and of the skin over it
ASIDE = 10.0                    # degrees an eye looks outwards
SLANT = 3.5                     # degrees its outer corner is higher: more, and it looks cross

OPEN = (0.0198, 0.0184, 0.0152)         # half the width of the slit between the lids, its height above and below

TAIL_RADII = (0.0215, 0.0205, 0.0195, 0.0190, 0.0190, 0.0195, 0.0205, 0.0195, 0.0120)


def looking(s):
    """The frame of an eye at rest: x towards the outer corner on its left side, y up, z where it looks."""
    m = 1 if s == 'l' else -1
    return ry(ASIDE * m) @ rx(-3.0) @ rz(SLANT * m)


def slit(s):
    """Positive where the skin leaves the eye free: an almond, between two arcs."""
    wide, up, low = OPEN
    turn = looking(s)

    def f(p):
        q = (p - EYE[s]) @ turn
        arcs = []
        for high, way in ((up, 1), (low, -1)):
            r = (wide ** 2 + high ** 2) / (2 * high)
            arcs.append(np.hypot(q[:, 0], q[:, 1] - way * (high - r)) - r)
        # its corners are a little round
        return -np.maximum(-smin(-arcs[0], -arcs[1], 0.009), 0.004 - q[:, 2])
    return f


def jaw_side(p):
    """Below 0 on the side of the chin, above on that of the upper lip."""
    from joints import Pose
    upper, lower = muzzle(Forms(Pose()))
    return lower(p) - upper(p)


def jaw_zone(p):
    """The chin ends where this is 0."""
    return np.sqrt(np.sum((p - np.array(on_head(-0.0010, 0.2660, 0.2360))) ** 2 / np.array([1.1, 1.0, 1.0]) ** 2, 1)) - 0.0265 * LARGE


def jaw(p):
    """Negative on the lower lip and the chin, zero along the line of the mouth and where the skin of the chin begins."""
    return np.maximum(jaw_side(p), jaw_zone(p))


class Forms:
    """Balls and rods of a pose. Places are given as they are at rest."""

    def __init__(self, pose):
        self.pose = pose

    def place(self, name, at):
        return self.pose.at(name, np.asarray(at, float) - REST[INDEX[name]])

    def ball(self, name, at, r, turn=None):
        c, r = self.place(name, at), np.asarray(r, float)
        m = self.pose.turned(name)
        if turn is not None:
            m = m @ turn
        if r.ndim == 0:
            return lambda p: np.sqrt(np.sum((p - c) ** 2, 1)) - r

        def f(p):
            q = (p - c) @ m
            k0 = np.sqrt(np.sum((q / r) ** 2, 1))
            k1 = np.sqrt(np.sum((q / (r * r)) ** 2, 1))
            return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
        return f

    def rod(self, one, a, two, b, ra, rb):
        a, b = self.place(one, a), self.place(two, b)
        ab = b - a
        n = max(ab @ ab, 1e-9)

        def f(p):
            q = p - a
            t = np.clip(q @ ab / n, 0, 1)
            return np.sqrt(np.sum((q - t[:, None] * ab) ** 2, 1)) - (ra + (rb - ra) * t)
        return f


def melt(k, *fs):
    def f(p):
        d = fs[0](p)
        for g in fs[1:]:
            d = smin(d, g(p), k)
        return d
    return f


def trunk(o):
    return melt(0.045,
                o.ball('hips', (0, 0.198, -0.118), (0.065, 0.067, 0.066)),
                o.ball('spine_1', (0, 0.195, -0.054), (0.073, 0.077, 0.070)),
                o.ball('spine_2', (0, 0.186, 0.006), (0.081, 0.084, 0.072)),
                o.ball('chest', (0, 0.197, 0.056), (0.069, 0.074, 0.060)),
                o.ball('chest', (0, 0.212, 0.096), (0.048, 0.056, 0.042)),
                o.rod('neck', (0, 0.242, 0.098), 'head', (0, 0.302, 0.144), 0.053, 0.050))


def front(o, s):
    m = 1 if s == 'l' else -1
    at = lambda name: REST[INDEX[name]]
    upper = melt(0.02,
                 o.ball(f'blade_{s}', (0.036 * m, 0.202, 0.080), (0.029, 0.046, 0.036)),
                 o.rod(f'arm_{s}', at(f'arm_{s}'), f'fore_{s}', at(f'fore_{s}'), 0.031, 0.0245))
    lower = melt(0.014,
                 o.rod(f'fore_{s}', at(f'fore_{s}'), f'paw_{s}', at(f'paw_{s}') + [0, 0.004, 0], 0.0240, 0.0190),
                 o.ball(f'paw_{s}', at(f'paw_{s}') + [0, -0.004, 0.006], (0.0195, 0.0185, 0.0205)),
                 o.ball(f'toes_{s}', (0.0435 * m, 0.0165, 0.096), (0.0245, 0.0168, 0.0270)))
    return upper, lower


def hind(o, s):
    m = 1 if s == 'l' else -1
    at = lambda name: REST[INDEX[name]]
    upper = melt(0.02,
                 o.ball(f'thigh_{s}', (0.046 * m, 0.168, -0.096), (0.036, 0.060, 0.050)),
                 o.rod(f'thigh_{s}', at(f'thigh_{s}') + [0, -0.012, 0], f'shin_{s}', at(f'shin_{s}'), 0.046, 0.0310))
    lower = melt(0.014,
                 o.rod(f'shin_{s}', at(f'shin_{s}'), f'heel_{s}', at(f'heel_{s}'), 0.0295, 0.0165),
                 o.rod(f'heel_{s}', at(f'heel_{s}'), f'tips_{s}', at(f'tips_{s}') + [0, 0.004, 0], 0.0160, 0.0165),
                 o.ball(f'tips_{s}', (0.0505 * m, 0.0165, -0.102), (0.0235, 0.0165, 0.0300)))
    return upper, lower


def tail(o):
    pts = [REST[INDEX[f'tail_{i + 1}']] for i in range(TAIL)]
    pts.append(pts[-1] + (pts[-1] - pts[-2]))
    names = [f'tail_{i + 1}' for i in range(TAIL)]
    root = o.rod('hips', (0, 0.220, -0.134), 'tail_1', pts[0], 0.030, TAIL_RADII[0])
    rods = [o.rod(names[i], pts[i], names[min(i + 1, TAIL - 1)], pts[i + 1], TAIL_RADII[i], TAIL_RADII[i + 1]) for i in range(TAIL)]
    return melt(0.006, root, *rods)


def muzzle(o):
    """The two pads the whiskers grow from, and the chin, which has once been bitten and stands a little to one side."""
    ball = lambda name, at, r: o.ball(name, on_head(*at), np.array(r) * LARGE)
    pads = melt(0.012, *(ball('head', (0.0140 * m, 0.2840, 0.2355), (0.0200, 0.0150, 0.0175)) for m in (1, -1)))
    return pads, ball('jaw', (-0.0016, 0.2685, 0.2285), (0.0180, 0.0125, 0.0165))


def skull(o):
    ball = lambda name, at, r: o.ball(name, on_head(*at), np.array(r) * LARGE)
    both = lambda make: melt(0.012, make(1), make(-1))
    ears = {}
    base = melt(0.022,
                ball('head', (0, 0.314, 0.180), (0.066, 0.055, 0.056)),
                both(lambda m: ball('head', (0.038 * m, 0.292, 0.190), (0.039, 0.032, 0.037))),
                o.rod('head', on_head(0, 0.332, 0.216), 'head', on_head(0, 0.306, 0.236), 0.0150 * LARGE, 0.0105 * LARGE))
    pads, chin = muzzle(o)
    # the jowls of an old tom: broad and soft, without a point
    ruff = [o.rod('head', on_head(*a), 'head', on_head(b[0] * m, *b[1:]), r * LARGE, q * LARGE) for m in (1, -1) for a, b, r, q in (
        ((0.048 * m, 0.298, 0.178), (0.0640, 0.2850, 0.1660), 0.0190, 0.0125),
        ((0.044 * m, 0.284, 0.184), (0.0560, 0.2660, 0.1740), 0.0190, 0.0125))]
    base = melt(0.016, base, *ruff)
    face = melt(0.010, base, pads, chin)
    mounds = melt(0.004, o.ball('head', EYE['l'], MOUND), o.ball('head', EYE['r'], MOUND))
    face = melt(0.007, face, mounds)
    for s, m in (('l', 1), ('r', -1)):
        ears[s] = ear(o, s, m)
    return face, ears


#: The outline of an ear in its own frame, from its root to its tip: (height, half width, how far forward).
EAR_HIGH = 0.058 * LARGE


def ear_turn(m):
    return rz(-17.0 * m) @ ry(17.0 * m) @ rx(-8.0)


def leaf(q):
    """Half the width of an ear at this height above its root."""
    return 0.0325 * (1 - np.clip(q[:, 1] / EAR_HIGH, 0, 1) ** 1.45) ** 0.80 + 0.0022


#: Somebody has taken a bite out of its right ear, long ago: a round notch in the outer rim, in the frame of the ear.
BITE, BITTEN = np.array([-0.0262, 0.0330]), 0.0066


def bite(q):
    """Metres to the notch."""
    return np.hypot(q[:, 0] - BITE[0], q[:, 1] - BITE[1]) - BITTEN


def ear(o, s, m):
    """A leaf, hollow in front. Its frame: x across, y up to the tip, z where it opens."""
    turn = ear_turn(m)
    c = o.place(f'ear_{s}', REST[INDEX[f'ear_{s}']])
    r = o.pose.turned(f'ear_{s}') @ turn

    def outer(p, thick):
        q = (p - c) @ r
        t = np.clip(q[:, 1] / EAR_HIGH, -0.35, 1.0)
        up = np.clip(t, 0, 1)
        wide = leaf(q)
        # round like a shell: the sides come forward
        z = q[:, 2] - 14.0 * np.minimum(np.abs(q[:, 0]), 0.03) ** 2 * (1 - 0.4 * up) + 0.006 * (1 - up)
        d2 = np.stack([np.maximum(np.abs(q[:, 0]) - wide + thick, 0), np.maximum(np.abs(q[:, 1] - np.clip(q[:, 1], -0.02, EAR_HIGH - 0.003)), 0), z], 1)
        d = np.sqrt(np.sum(d2 ** 2, 1)) - thick * (1.35 - 0.55 * up)
        if s == 'r':
            d = -smin(-d, bite(q), 0.004)
        return d * 0.85
    return lambda p: outer(p, 0.0042)


def volume(pose, with_ears=True, flat=True):
    """Signed distance to the skin of the cat in this pose."""
    o = Forms(pose)
    body = trunk(o)
    face, ears = skull(o)
    fronts, hinds = [front(o, s) for s in 'lr'], [hind(o, s) for s in 'lr']
    brush = tail(o)

    def leg(d, p, upper, lower, soft, tight):
        """Thighs and shoulders melt into the trunk, paws only touch it."""
        u, w = upper(p), lower(p)
        k = tight + (soft - tight) * ramp(w - u, -0.012, 0.030)
        return smin(d, smin(u, w, 0.016), k)

    def f(p):
        b = body(p)
        d = b
        for upper, lower in fronts:
            d = np.minimum(d, leg(b, p, upper, lower, 0.034, 0.006))
        for upper, lower in hinds:
            d = np.minimum(d, leg(b, p, upper, lower, 0.040, 0.006))
        t = brush(p)
        d = np.minimum(d, smin(b, t, 0.012))
        h = face(p)
        if with_ears:
            for s in 'lr':
                h = smin(h, ears[s](p), 0.012)
        d = smin(d, h, 0.020)
        # what lies on the ground is flat below
        return -smin(-d, p[:, 1] - 0.0005, 0.010) if flat else d
    return f


def bounds(pose, more=0.09):
    lo, hi = pose.p.min(0) - more, pose.p.max(0) + more
    hi[1] += 0.03
    lo[2] -= 0.03
    lo[1] = min(lo[1], -0.01)
    return lo, hi
