"""Long cloth that is wound round the head: a turban, and a wrap that goes round the neck as well. Like everything in
headwear.py it is built over the head it sits on, and called with fine=None gives only what it covers."""
import numpy as np

import wardrobe
import weights
from cloth import Dress, button, is_far, join, onto, sew
from head import EYES
from headwear import Shell
from volume import Stack, ellipsoid, gradient, ramp, smin


def _wound(p, c=(0.0, -0.012)):
    """Degrees round the head from the front, without a sign."""
    return np.degrees(np.abs(np.arctan2(p[:, 0] - c[0], p[:, 2] - c[1])))


def roll(u):
    """Cloth that has been wound: flat rolls, one per unit, with a narrow valley between two of them. 0.25 at the most."""
    return np.sqrt(np.abs(np.sin(np.pi * u)) + 0.02) - 0.75


def turban(head, fine=560, full=1.0, high=1.0, folds=1.0, inner=0.020):
    """Five metres of thin cloth, laid in even folds that cross above the forehead and run low over the ears. full: how far it
    stands off, high: how far it rises. inner: metres of the band below it that one sees in the middle (slot 2), 0 for none."""
    W, D, k = head.W, head.D, head.r['height']
    top = head.y(1.0)
    round_ = ellipsoid((0, EYES + 0.098 * k, -0.010), (0.1330 * W * (0.7 + 0.3 * full), top - EYES - 0.098 * k + 0.030 * high, 0.1430 * D * (0.7 + 0.3 * full)))
    lobes = ellipsoid((0, EYES + 0.072 * k, -0.010), (0.1370 * W * (0.6 + 0.4 * full), 0.060 * k, 0.1410 * D * (0.6 + 0.4 * full)))

    def line(p):
        """How far a fold sinks on its way from the middle of the forehead to the back, metres."""
        return np.interp(_wound(p), [0, 14, 40, 74, 100, 140, 180], [0.0, 0.010, 0.036, 0.066, 0.076, 0.082, 0.084]) * k

    def edge(p):
        return EYES + 0.081 * k - line(p) - p[:, 1]
    layers = (0.0290 * k, 0.0580 * k, 0.0870 * k)

    def up(p):
        """How far above the edge, counted along the folds."""
        return p[:, 1] + line(p) - EYES - 0.081 * k

    def solid(p):
        d = smin(smin(head.base(p) - 0.0110, round_(p), 0.030), lobes(p), 0.030)
        # Every layer is a flat roll that ends in the valley where the next one begins; above them the cloth lies smooth.
        u = up(p)
        return d - folds * 0.0052 * np.where(u < layers[2], roll(u / layers[0]), np.interp(u - layers[2], [0, 0.012, 0.030], [-0.609, 0.10, 0.25])) * ramp(u, -0.004, 0.006)
    shell = Shell(solid, edge)
    if fine is None:
        return shell
    # The cloth runs along its folds.
    uv = lambda p: np.stack([np.radians(_wound(p)) * 0.135, p[:, 1] + line(p)], 1)
    # Beside the forehead its line leaves the cloth: along the edge it would cost as many triangles as all the rest.
    band = lambda p: -edge(p) + 0.012 - (inner * k + 0.012) * (1 - ramp(np.abs(p[:, 0]), 0.0, 0.060 * W))
    parts = sew(shell.solid, (-0.02, 1.40, -0.24), (0.24, 1.92, 0.24), 0.0058, fine / 2, cuts=[(edge, (0.0050, 0.020))],
                seams=[] if is_far() else [*([band] if inner else []), *[lambda p, y=y: up(p) - y for y in layers]],
                region=(lambda c: (band(c) < 0).astype(int)) if inner else (lambda c: np.zeros(len(c), int)), dress=(Dress(uv), Dress(uv, 'cloth', 2)),
                small=0.0080, large=0.042, spread=0.006, pieces=1)
    return parts.hold('head')


def wrap(head, fine=640, bulge=0.014, folds=1.0, loose=1.0, inner=0.011, y=1.294, over=0.052):
    """A scarf that leaves the face free and goes on round the neck: smooth over the hair, drawn together under the chin, and
    wound once round, so that it lies on the shoulders in soft rolls. A pin holds it beside the jaw (slot 3). bulge: hair that
    is pinned up under it, metres. loose: how far the rolls stand off. inner: metres of the band below it that show above the
    forehead (slot 2). y: how far down it goes. over: the thickness of all that it lies on, straps and all."""
    W, D, k = head.W, head.D, head.r['height']
    chin = head.chin - head.r['chin_drop']
    full = ellipsoid((0, EYES + 0.030, -0.092 * D), (0.076 * W, 0.070, 0.044 + bulge))
    o = 0.016 * loose
    # Wider than collar and jacket at its lower edge, close to the jaw at the upper one.
    throat = Stack([(1.262, 0.152 + o, 0.106 + o, -0.012), (1.300, 0.128 + o, 0.098 + o, -0.016), (1.335, 0.106 + o, 0.092 + o, -0.016), (1.372, 0.090 + o, 0.084 + o, -0.012), (chin - 0.010, 0.080 + 0.7 * o, 0.083 + 0.7 * o, -0.006),
                    (chin + 0.040, 0.088 * W, 0.088 * D, -0.008), (chin + 0.085, 0.094 * W, 0.092 * D, -0.012)])
    below = wardrobe.torso(over, 0.0, over=None, folds=0.0, throat=0.020)
    pin = np.array([-0.084 * W, chin + 0.018, 0.034])

    def cross(p):
        """The rolls round the neck, one per unit: they sink towards the left shoulder in front."""
        return (p[:, 1] - 0.30 * p[:, 0] * ramp(p[:, 2], -0.06, 0.03) + 0.004 * np.sin(17 * p[:, 0] + 1)) / 0.0370

    def solid(p):
        d = smin(smin(smin(head.base(p) - 0.0090, full(p), 0.045), throat(p), 0.026), below(p), 0.022)
        high = ramp(p[:, 1], chin - 0.022, chin + 0.012)
        over = np.hypot(p[:, 0] / W, (p[:, 1] - EYES + 0.010) / 1.18)
        rim = (over + 0.55 * np.maximum(-p[:, 2] + 0.02, 0)) / 0.0290
        return d - folds * (0.0036 * wardrobe.ridge(rim) * high * (1 - ramp(p[:, 1], EYES + 0.10, EYES + 0.15)) + 0.0105 * roll(cross(p)) * (1 - high))
    face = ellipsoid((0, EYES - 0.0160 * k, 0.125 * D), (0.0900 * W, 0.1060 * k, 0.118 * D))
    jaw = lambda x: chin + 0.004 + 0.62 * x + 3 * x * x
    opening = lambda p: -np.maximum(face(p), jaw(np.abs(p[:, 0]) / W) - p[:, 1])
    low = lambda p: y + 0.36 * np.maximum(np.abs(p[:, 0]) - 0.095, 0) - 0.10 * (p[:, 2] + 0.02) + 0.05 * p[:, 0] * ramp(p[:, 2], -0.03, 0.03) - p[:, 1]
    cuts = [opening, low]
    shell = Shell(solid, *cuts)
    if fine is None:
        return shell
    uv = lambda p: np.stack([np.arctan2(p[:, 0], p[:, 2] + 0.02) * 0.125, p[:, 1]], 1)
    band = lambda p: np.maximum(-opening(p) - inner * k, (EYES + 0.034 * k - p[:, 1]) * 0.5)
    on = bool(inner) and not is_far()
    p = sew(shell.solid, (-0.26, y - 0.05, -0.28), (0.26, 1.90, 0.26), 0.0062, fine, cuts=[(opening, (0.0045, 0.007)), (low, (0.0050, 0.010))], seams=[*([band] if on else []), *([lambda p, n=n: cross(p) - n for n in (36, 37)] if folds and not is_far() else [])],
            region=(lambda c: (band(c) < 0).astype(int)) if on else (lambda c: np.zeros(len(c), int)), dress=(Dress(uv), Dress(uv, 'cloth', 2)),
            half=False, small=0.0075, large=0.046, spread=0.012, pieces=1, wish=lambda v, n: 1.0 - 0.36 * (1 - ramp(v[:, 1], chin + 0.01, chin + 0.07)))
    parts = [p]
    if not is_far():
        at = onto(shell.solid, pin[None], (-0.8, 0, 0.6), 0.0, 0.10)
        g, _ = gradient(shell.solid, at)
        parts.append(button(at[0], g[0], 0.0055, 0.0050, slot=3, mat='metal', sides=8))
    for q in parts:
        # The lowest roll goes with what it lies on, the rest with the head.
        own, w = ramp(q.v[:, 1], 1.318, 1.356)[:, None], ramp(q.v[:, 1], 1.350, 1.425)
        up = np.zeros((len(q.v), weights.N))
        up[:, weights.J['neck']], up[:, weights.J['head']] = 1 - w, w
        q.w = weights.field(q.v) * (1 - own) + up * own
    return join(*parts)
