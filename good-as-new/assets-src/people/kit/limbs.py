"""Hands at the ends of arms, and shoes. Centimetres."""
import numpy as np

from hands.anyhand import FINGERS, Build, Hand, pose
from hands.sculpt import CM, egg, healed, limb, yarn
from lib import Shape, Solid, join, slab, slice_of
from lib.curves import rounded
from lib.shape import unit
from people.kit.clay import clay, stroke
from people.kit.frame import SIDES, Frame, hold
from people.kit.stock import kept

# How a hand hangs when nobody thinks about it.
AT_REST = pose((10, 20, 12, -4), (15, 25, 14, 0), (21, 29, 16, 4), (25, 30, 18, 11), ((-0.62, -0.40, -0.68), (-0.42, 0.72, 0.4), 10, 14))

SLIM = Build(thick={n: tuple(r * 0.90 for r in t) for n, t in Build().thick.items()}, thumb=(Build().thumb[0], Build().thumb[1], (1.5, 1.15, 1.02, 0.86)),
             wrist=(2.5, 1.7), arm=(2.8, 2.2), knuckle=0.25, vein=0.0, lean=0.35)
OLD = Build(thick={n: tuple(r * 0.93 for r in t) for n, t in Build().thick.items()}, thumb=(Build().thumb[0], Build().thumb[1], (1.6, 1.22, 1.08, 0.94)),
            wrist=(2.7, 1.85), arm=(2.9, 2.3), knuckle=0.95, vein=0.8, lean=0.95)
SOLID = Build(thick={n: tuple(r * 1.10 for r in t) for n, t in Build().thick.items()}, thumb=(Build().thumb[0], (4.8, 3.5, 2.3), (1.95, 1.48, 1.3, 1.1)),
              wrist=(3.3, 2.3), arm=(3.9, 3.2), knuckle=0.4, vein=0.4, lean=0.2)

# Two bones for a finger do, and the last two fingers go together.
OURS = {'forearm': 'roll', 'hand': 'hand', 'thumb1': 'thumb1', 'thumb2': 'thumb2', 'thumb3': 'thumb2',
        **{f'{f}{i}': f'{"ring" if f == "little" else f}{min(i, 2)}' for f in FINGERS for i in (1, 2, 3)}}


class Limb:
    """A hand at the end of an arm: from the hand's centimetres to where it hangs."""

    def __init__(self, frame: Frame, side: str, build: Build, angles=AT_REST):
        self.frame, self.side, w = frame, side, SIDES[side]
        self.flip, self.scale = np.array([1.0 if side == 'r' else -1.0, 1, 1]), frame.body.hand
        self.at, self.numbers = frame.wrist[side], (frame, side, build, angles)
        way = unit(unit(self.at - frame.elbow[side]) + np.array([-0.06 * w, 0, 0]))
        back = np.array([w, 0.2, -0.45])
        back = unit(back - way * (back @ way))
        self.m = np.stack([np.cross(way, back), back, -way], 1)
        arm = (frame.elbow[side] - self.at) @ self.m * self.flip
        self.hand = Hand(angles, build, arm * 0.34 / self.scale)

    def place(self, p) -> np.ndarray:
        return (np.asarray(p, float) * self.flip * self.scale) @ self.m.T + self.at

    def turn(self, v) -> np.ndarray:
        return (np.asarray(v, float) * self.flip) @ self.m.T

    def bones(self, s) -> None:
        k, j = self.side, self.hand.joints
        out = {'hand': (np.zeros(3), j['middle'][0], (0, 1, 0), 'roll')}
        for name, (points, backs) in {n: (j[n], self.hand.backs[n]) for n in ('thumb', 'index', 'middle')}.items():
            out[f'{name}1'] = (points[0], points[1], backs[0], 'hand')
            out[f'{name}2'] = (points[1], points[3], backs[1], f'{name}1')
        both, back = j['ring'] * 0.55 + j['little'] * 0.45, self.hand.backs['ring'] + self.hand.backs['little']
        out['ring1'] = (both[0], both[1], back[0], 'hand')
        out['ring2'] = (both[1], both[3], back[1], 'ring1')
        for name, (head, tail, back, parent) in out.items():
            s.bone(f'{name}_{k}', self.place(head) * CM, self.place(tail) * CM, f'{parent}_{k}', self.turn(back))

    @kept
    def shape(self, tris: int, skin='skin', nail='skin_1', extra=None, fine=1.0, bare=0.0) -> Shape:
        """`bare` is how far up the arm shows, for somebody in short sleeves: 1 to the elbow, 2 to the shoulder."""
        made = self.hand.skin(tris, 0.15 * fine, extra=extra, wrinkles=False)
        nails = self.hand.nails(nail, across=3)
        for part in (made, nails):
            part.transform(self.m @ np.diag(self.flip) * self.scale, self.at * CM)
            names = [f'{OURS[b]}_{self.side}' for b in part.bones]
            ours = list(dict.fromkeys(names))
            part.weights = np.stack([part.weights[:, [i for i, n in enumerate(names) if n == o]].sum(1) for o in ours], 1)
            part.bones = ours
        made.material('clay', skin)
        parts = [made, nails] + ([self.arm(bare, skin)] if bare else [])
        return join(parts).wear(0, 0.4)

    def holding(self, shape: Shape, at=(0, 0, 0)) -> Shape:
        """A thing that stays in this hand: made in the hand's own directions (+Y out of its back, -Z to the
        fingertips, for a right hand +X away from the body), `at` cm from the wrist."""
        s = shape.copy().transform(self.m, self.place(at) * CM)
        return hold(s, **{f'hand_{self.side}': 1.0})

    @kept
    def arm(self, bare: float, skin: str, tris=300) -> Shape:
        """From inside the sleeve down into the end of the hand, flat like a wrist where they meet."""
        f, s = self.frame, self.side
        _, r1, r2 = f.body.sleeve
        to = lambda p: ((np.asarray(p, float) - self.at) @ self.m) * self.flip / self.scale
        e = to(f.elbow[s])
        up = to(f.elbow[s] + (f.shoulder[s] - f.elbow[s]) * max(bare - 1, 0.12))
        wide, flat = self.hand.build.arm
        low, out = e * 0.16, unit(e)
        arm = clay(0.02, ('clay', skin))
        arm.add(limb(up, e, (r1 + 0.5) / self.scale, r1 * 0.93 / self.scale))
        arm.add(_flat(e, low, r1 * 0.96 / self.scale, wide * 0.80, flat / wide), r=0.01)
        arm.add(egg(low + out * 14.0 + [0, 0.4, 0], (r1 * 0.92 / self.scale, r1 * 0.88 / self.scale, 7.0)), r=0.02)      # the muscle below the elbow
        arm.add(egg(e + [0, 1.6, 0], (1.8, 1.6, 2.0)), r=0.012)
        shape = arm.shape(tris, detail=0.004, uneven=0.0006, seed=9)
        shape.transform(self.m @ np.diag(self.flip) * self.scale, self.at * CM)
        return hold(shape, **f._arm(shape.v / CM, s))


def _flat(a, b, r0: float, r1: float, low: float) -> Solid:
    """A limb that is round at `a` and flat at `b`."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = b - a
    def f(p):
        q = p / CM
        t = np.clip((q - a) @ d / (d @ d), 0, 1)
        off = q - a - t[:, None] * d
        off[:, 1] /= 1 - (1 - low) * t
        return (np.linalg.norm(off, axis=1) - (r0 + (r1 - r0) * t)) * CM * 0.8
    r = max(r0, r1)
    return Solid(f, (np.minimum(a, b) - r) * CM, (np.maximum(a, b) + r) * CM)


# --- shoes -----------------------------------------------------------------------------------------------------

@kept
def shoe(frame: Frame, side: str, kind='oxford', colour='walnut', sole='oil_black', laces='wool_cream', big=1.0, tris=420, craft='vinyl') -> Shape:
    """Heel to the back, standing on the ground under the ankle. `kind`: oxford, boot, loafer, pump, rubber, slipper."""
    w, k = SIDES[side], frame.body.foot * big
    high = {'oxford': 8.6, 'boot': 15.0, 'loafer': 7.4, 'pump': 6.2, 'rubber': 22.0, 'slipper': 6.4}[kind]
    heel = {'oxford': 2.4, 'boot': 2.6, 'loafer': 1.8, 'pump': 3.6, 'rubber': 2.2, 'slipper': 1.4}[kind]
    flat = {'boot': 1.9, 'rubber': 1.6}.get(kind, 1.2)
    slim = {'pump': 0.86, 'boot': 1.1, 'rubber': 1.12}.get(kind, 1.0)
    # Seen from below; the big toe is on the inside.
    outline = np.array([(0.2, 7.2), (2.9, 5.6), (3.2, 1.5), (3.3, -3.0), (4.6, -9.0), (4.5, -14.5), (2.6, -18.4), (-0.6, -19.4), (-3.4, -17.2), (-4.3, -12.5),
                        (-3.9, -7.0), (-2.9, -2.0), (-3.1, 2.5), (-2.4, 6.2)]) * [slim, 1.0]
    if kind == 'pump':
        outline[5:9] = [(3.4, -15.0), (1.4, -19.2), (-1.0, -19.6), (-3.0, -16.4)]
    lift = lambda z: heel * np.clip((z + 7) / 8, 0, 1) ** 1.3 if kind == 'pump' else 0.0
    body = clay(0.012, (craft, colour))
    top = flat + 0.2
    body.add(egg((0.1, top + 2.6, -13.0), (4.7 * slim, 3.8, 6.8)), egg((0.0, top + 2.6, -8.0), (4.3 * slim, 4.4, 7.5)), r=0.02)
    body.add(egg((0.1, top + 3.2, 2.2), (3.7 * slim, 5.0, 5.6)), r=0.02)
    if kind != 'pump':
        body.add(limb((0, top + 4.0, -5.0), (0, max(high - 2.0, 6.0), 0.8), 3.7 * slim, 4.1 * slim), r=0.018)
    if high > 12:
        body.add(limb((0, 7, 0.8), (0, high, 1.2), 4.4 * slim, 5.4 if kind == 'rubber' else 5.0), r=0.018)
    body.cut(slab(0.3, 0.2, 0.5).move(0, (top - 0.6) * CM - 0.2, -0.06), r=0.004)
    # The mouth of the shoe: cut off level, then hollow.
    if kind in ('pump', 'slipper', 'loafer'):
        body.cut(egg((0, 0, 0), (30, 6, 30), (-16 if kind != 'pump' else -8, 0, 0)).move(0, (high + 6.4) * CM, 0.0), r=0.004)
        body.cut(egg((0, high + 0.6, 0.6), (3.0 * slim, 3.4, 6.2 if kind != 'pump' else 8.5), (-14, 0, 0)), r=0.004)
    else:
        body.cut(slab(0.4, 0.2, 0.4).move(0, high * CM, 0), r=0.006)
        body.cut(egg((0, high + 0.6, 0.8), (4.0 * slim if high > 12 else 3.2, 3.0, 4.2 if high > 12 else 4.0)), r=0.003)
    if kind in ('oxford', 'boot'):
        stroke(body, [(-4.2, top + 1.0, -12.2), (-2.6, top + 4.8, -13.4), (0.2, top + 5.8, -13.8), (2.8, top + 4.8, -13.4), (4.6, top + 1.0, -12.2)], 0.28, 0.9,
               (0.05, 0.05), bank=0.5)
        stroke(body, [(-3.9, top + 1.5, -6.0), (-3.0, top + 5.5, -4.0), (-3.2, high - 0.6, -1.0)], 0.22, 0.8, (0.05, 0.05), bank=0.4)
        stroke(body, [(3.9, top + 1.5, -6.0), (3.0, top + 5.5, -4.0), (3.2, high - 0.6, -1.0)], 0.22, 0.8, (0.05, 0.05), bank=0.4)
    if kind == 'loafer':
        stroke(body, [(-3.6, top + 3.4, -7.0), (-2.8, top + 4.2, -13.0), (0.1, top + 4.4, -16.0), (3.0, top + 4.2, -13.0), (3.7, top + 3.4, -7.0)], -0.35, 1.0, (0.05, 0.05))
    if kind != 'pump':                                                                 # it bends here, thousands of times a day
        for z, d in ((-9.6, 0.45), (-7.9, 0.35)):
            stroke(body, [(-3.6, top + 2.6, z), (-1.8, top + 5.2, z + 0.5), (1.4, top + 5.4, z - 0.1), (3.8, top + 2.6, z + 0.6)], d, 1.5, (0.3, 0.3), bank=0.4, soft=True)
    upper = healed(body.shape(int(tris * 0.66), detail=0.0032, uneven=0.0005, seed=3 + w)).wear(0.7, 0.8)
    under = clay(0.004, ('rubber', sole))
    grown = rounded(outline * 1.05 * CM, 0.8 * CM, 2)
    under.add(slice_of(grown * [1, -1], flat * CM, 0.004))
    if kind != 'pump':
        under.cut(slab(0.2, 0.012, 0.035, 0.004).move(0, -0.0068, -0.012), r=0.004)       # the arch
    bottom = healed(under.shape(int(tris * 0.22), detail=0.0034, uneven=0.0004, seed=5)).wear(0.6, 1.0)
    parts = [upper, bottom]
    if laces and kind in ('oxford', 'boot'):
        rows = 3 if kind == 'oxford' else 4
        for i in range(rows):
            t = (i + 0.4) / rows
            y, z = top + 5.6 + t * (high - top - 6.4), -7.4 + t * 5.6
            wide = 1.5 + 0.5 * t
            parts.append(yarn([(-wide, y, z + 0.5), (0, y + 0.55, z - 0.5), (wide, y + 0.1, z + 0.3)], 0.30, (0.9, 0.9), 3, 3).material('rope', laces))
        y, z = high - 0.5, -3.0
        for a in (1, -1):
            parts.append(yarn([(0, y, z - 0.6), (a * 1.7, y + 0.6, z - 1.8), (a * 2.3, y - 0.9, z - 2.4), (a * 0.5, y - 0.3, z - 1.1)], 0.26, (0.9, 0.9), 3, 4).material('rope', laces))
            parts.append(yarn([(0, y, z - 0.7), (a * 1.1, y - 0.9, z - 2.4), (a * 1.9, y - 2.3, z - 3.0)], 0.24, (0.9, 0.7), 3, 3).material('rope', laces))
    whole = join(parts)
    if kind == 'pump':
        z = whole.v[:, 2] / CM
        whole.v[:, 1] += lift(z) * CM
        parts = [whole, limb_block(2.0, heel).move(0, 0, 0.045).material('rubber', sole)]
        whole = join(parts)
    if w < 0:
        whole.flip('x')
    a = frame.ankle[side]
    whole.scale(k).turn(y=-w * 7).move(a[0] * CM, 0, a[2] * CM)
    return frame.shod(whole, side)


def limb_block(r: float, tall: float) -> Shape:
    """The heel of a lady's shoe."""
    from lib import cone
    return cone(r * 0.75 * CM, r * CM, (tall + 0.4) * CM, 0.002, 8)


def sock(frame: Frame, side: str, colour='grey_warm', r=3.6, top=17.0) -> Shape:
    """What is seen between shoe and trousers when somebody sits down."""
    a, k = frame.ankle[side], frame.knee[side]
    up = a + unit(k - a) * (top - a[1])
    s = clay(0.01, ('knit', colour)).add(limb(a - [0, 1.5, 0.2], up, r, r + 0.6))
    shape = s.shape(110, detail=0.006, uneven=0.001).wear(0, 0.8)
    return hold(shape, **{f'shin_{side}': 1.0})
