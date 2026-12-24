"""A hand of clay in any pose: bones first, then flesh, then what work has done to it.

Everything is measured on a right hand lying palm down in front of you, in centimetres: the wrist at
the origin, the fingers towards -Z, the back of the hand up, the thumb at -X. `Hand` bends the bones
first and models the flesh round them, so knuckles, pads and creases sit where they belong in that
pose. Whoever needs it at the end of an arm, or a left one, moves or mirrors what comes out.
"""
from dataclasses import dataclass, field

import numpy as np

from hands.sculpt import CM, bead, egg, healed, limb, line, melted, onto, stroke, swell
from lib import Shape, Solid, join, lump
from lib.shape import aiming, unit

FINGERS = ('index', 'middle', 'ring', 'little')
ARCH = {'index': 8.0, 'middle': 2.0, 'ring': -7.0, 'little': -17.0}      # how far the row of knuckles is bent


@dataclass(frozen=True)
class Build:
    """Whose hand it is. Lengths and radii in cm."""
    root: dict = field(default_factory=lambda: {'index': (-3.35, 0.45, -9.5), 'middle': (-1.05, 0.8, -10.0),
                                                'ring': (1.3, 0.6, -9.5), 'little': (3.4, 0.0, -8.5)})
    long: dict = field(default_factory=lambda: {'index': (4.9, 2.9, 2.0), 'middle': (5.4, 3.35, 2.1),
                                                'ring': (4.95, 3.1, 2.05), 'little': (3.8, 2.3, 1.85)})
    thick: dict = field(default_factory=lambda: {'index': (1.16, 1.03, 0.92, 0.80), 'middle': (1.18, 1.06, 0.94, 0.82),
                                                 'ring': (1.12, 1.00, 0.89, 0.78), 'little': (0.98, 0.87, 0.78, 0.68)})
    thumb: tuple = ((-2.5, -1.0, -2.3), (4.9, 3.6, 2.4), (1.75, 1.32, 1.16, 0.98))   # root, lengths, radii
    wrist: tuple = (2.9, 2.0)              # half width, half height
    arm: tuple = (4.4, 3.7)                # the same where the sleeve begins
    knuckle: float = 0.5                   # how far the joints stand out: 0 a child, 1 an old man
    vein: float = 0.5
    lean: float = 0.5                      # 0 well padded, 1 skin and bone
    plump: float = 0.0                     # flesh between the joints: 1 a child


# Per finger: bend at the knuckle, middle and last joint, then sideways towards the little finger.
# Thumb: where its first bone points, where its back looks, then the bend at its two other joints.
Pose = dict


def pose(index, middle, ring, little, thumb) -> Pose:
    return dict(index=index, middle=middle, ring=ring, little=little, thumb=thumb)


class Hand:
    def __init__(self, angles: Pose, build: Build = Build(), arm=(0, 0, 14.0)):
        """`arm` is where the sleeve begins, seen from the wrist: how long and how bent the wrist is."""
        self.angles, self.build = angles, build
        self.joints: dict[str, np.ndarray] = {}      # finger: root, two joints, middle of the tip
        self.backs: dict[str, np.ndarray] = {}       # per bone: which way its back looks
        for name in FINGERS:
            *bends, aside = angles[name]
            s, a = np.radians(aside), np.radians(ARCH[name])
            d = np.array([np.sin(s), 0, -np.cos(s)])
            up = unit(np.array([-np.sin(a), np.cos(a), 0]) - d * (d @ [-np.sin(a), np.cos(a), 0]))
            self._chain(name, build.root[name], d, up, bends, build.long[name])
        towards, back, *bends = angles['thumb']
        d = unit(np.array(towards, float))
        up = unit(np.array(back, float) - d * (d @ np.array(back, float)))
        self._chain('thumb', build.thumb[0], d, up, (0, *bends), build.thumb[1])
        self.arm = np.array(arm, float)

    def _chain(self, name, root, d, up, bends, lengths) -> None:
        points, backs = [np.array(root, float)], []
        for bend, long in zip(bends, lengths):
            a = np.radians(bend)
            d, up = d * np.cos(a) - up * np.sin(a), up * np.cos(a) + d * np.sin(a)
            points.append(points[-1] + d * long)
            backs.append(up)
        self.joints[name], self.backs[name] = np.array(points), np.array(backs)

    def reach(self, name: str, to, keep=0.02, steps=40) -> 'Hand':
        """Bends one finger until the middle of its tip is at a place, staying as close as it can to how
        it was bent before."""
        to, start = np.array(to, float), self._loose(name)
        x = start.copy()

        def miss(x):
            tip = Hand({**self.angles, name: self._tight(name, x)}, self.build, self.arm).joints[name][3]
            return np.concatenate([tip - to, (x - start) * keep])
        for _ in range(steps):
            now = miss(x)
            slope = np.stack([(miss(x + d) - now) / 0.5 for d in np.eye(len(x)) * 0.5], 1)
            step = np.linalg.solve(slope.T @ slope + np.eye(len(x)) * 1e-6, -slope.T @ now)
            x = x + np.clip(step, -12, 12)
        return Hand({**self.angles, name: self._tight(name, x)}, self.build, self.arm)

    def _loose(self, name: str) -> np.ndarray:
        """The numbers that may change: the last joint of a finger follows the middle one."""
        a = self.angles[name]
        if name != 'thumb':
            return np.array([a[0], a[1], a[3]], float)
        d = unit(np.array(a[0], float))
        return np.array([np.degrees(np.arctan2(d[0], -d[2])), np.degrees(np.arcsin(d[1])), a[2], a[3]])

    def _tight(self, name: str, x) -> tuple:
        a = self.angles[name]
        if name != 'thumb':
            return x[0], x[1], a[2] + (x[1] - a[1]) * 0.5, x[2]
        turn, lift = np.radians(x[:2])
        return (np.sin(turn) * np.cos(lift), np.sin(lift), -np.cos(turn) * np.cos(lift)), a[1], x[2], x[3]

    def thick(self, name: str) -> tuple:
        return self.build.thumb[2] if name == 'thumb' else self.build.thick[name]

    def on(self, name: str, bone: int, along: float, back=0.0, side=0.0) -> np.ndarray:
        """A place beside a bone: cm along it from its head, towards its back, and sideways (to +X)."""
        p, up = self.joints[name], self.backs[name][bone]
        d = unit(p[bone + 1] - p[bone])
        return p[bone] + d * along + up * back + np.cross(d, up) * side

    # --- flesh --------------------------------------------------------------------------------------

    def finger(self, name: str) -> Solid:
        b, r, p = self.build, self.thick(name), self.joints[name]
        long = np.linalg.norm(np.diff(p, axis=0), axis=1)
        k = b.knuckle
        parts = [limb(p[i], p[i + 1], r[i] * (1 - 0.06 * b.lean), r[i + 1] * (1 - 0.06 * b.lean)) for i in range(3)]
        if b.plump:
            for i in range(3 if name == 'thumb' else 2):
                r1 = (r[i] + r[i + 1]) / 2 * (0.97 + 0.12 * b.plump)
                parts.append(limb(self.on(name, i, long[i] * 0.34, r[i] * 0.04), self.on(name, i, long[i] * 0.66, r[i] * 0.04), r1, r1 * 0.98))
        first = 1 if name == 'thumb' else 0
        for i in range(first, 2):                                                  # pads between the creases
            fat = r[i + 1] * (0.9 - 0.12 * b.lean)
            parts.append(limb(self.on(name, i, long[i] * 0.28, -r[i] * 0.33), self.on(name, i, long[i] * 0.72, -r[i] * 0.3), fat, fat * 0.96))
        for i in (1, 2):                                                           # joints, wider than high
            w = r[i] * (0.98 + 0.16 * k)
            m = aiming(self.on(name, i, 1) - self.on(name, i, 0), self.backs[name][i] + self.backs[name][i - 1])
            parts.append(_turned(egg((0, 0, 0), (w, r[i] * 1.0, r[i] * (0.86 + 0.16 * k))), m, self.on(name, i, 0, r[i] * (0.10 + 0.12 * k))))
        # the tip: full underneath, flat where the nail lies
        m = aiming(self.on(name, 2, 1) - self.on(name, 2, 0), self.backs[name][2])
        wide = 1.12 if name == 'thumb' else 1.0
        parts.append(_turned(egg((0, 0, 0), (r[3] * 1.08 * wide, long[2] * 0.52, r[3] * 0.96)), m, self.on(name, 2, long[2] * 0.68, -r[3] * 0.16)))
        return melted(*parts, r=0.45)

    def palm(self) -> Solid:
        b = self.build
        parts = []
        for name in FINGERS:
            root, r = self.joints[name][0], b.thick[name][0]
            start = np.array([root[0] * 0.5, 0.35 - 0.1 * abs(root[0]), -1.4])
            parts.append(limb(start, root + [0, -0.05, 0.4], 1.25, r * 1.02))
            parts.append(limb(root * [0.86, 1, 0.55] + [0, -0.95, 0], root + [0, -0.75, 0.9], 1.1, r * 1.0))
        t = self.joints['thumb']
        parts.append(limb(t[0], t[1], b.thumb[2][0], b.thumb[2][1]))                # the ball of the thumb
        parts.append(egg(t[0] * 0.55 + t[1] * 0.45 + [0.6, -0.35, 0.2], (1.9, 1.5, 2.6), (0, np.degrees(np.arctan2(*(t[0] - t[1])[[0, 2]])), 0)))
        parts.append(limb((2.5, -0.95, -1.9), (3.1, -0.95, -6.6), 1.55, 1.35))      # and the heel of the hand
        # skin between thumb and first finger
        i0 = self.joints['index'][0]
        parts.append(bead([i0 + [-0.1, -0.5, 1.4], (i0 + t[1]) / 2 + [0.55, 0.1, 1.2], t[1] * 0.75 + t[0] * 0.25 + [0.4, 0.2, 0]], [0.75, 0.6, 0.9]))
        w, h = b.wrist
        aw, ah = b.arm
        end = self.arm
        for s in (-1, 1):
            parts.append(limb((s * (w - h * 0.95), 0.0, -0.8), end + [s * (aw - ah * 0.95), 0, 0], h * 0.93, ah * 0.95))
        parts.append(egg((w * 0.72, h * 0.42, 1.0), (1.0, 0.75, 1.1)))              # the bone at the wrist
        return melted(*parts, r=1.1)

    def flesh(self, gap: float) -> Solid:
        """Fingers melt into the palm but never into each other: `gap` cm stay free on both sides of
        the middle between two, or the skin would grow together where they touch."""
        palm, fingers = self.palm(), [self.finger(n) for n in (*FINGERS, 'thumb')]
        self.solids = {'palm': palm, **dict(zip((*FINGERS, 'thumb'), fingers))}
        k = 0.75 * CM * 1.6

        def f(p):
            base = palm.f(p)
            d = base.copy()
            each = np.full((len(fingers), len(p)), 1.0)
            for i, one in enumerate(fingers):
                near = np.linalg.norm(np.maximum(np.maximum(one.low - p, p - one.high), 0), axis=1) < 0.03
                each[i, near] = one.f(p[near])
            for i in range(len(fingers)):
                near = each[i] < 1.0
                other = np.delete(each[:, near], i, 0).min(0)
                a, b = base[near], np.maximum(each[i, near], (each[i, near] - other) / 2 + gap * CM)
                h = np.maximum(k - np.abs(a - b), 0) / k
                d[near] = np.minimum(d[near], np.minimum(a, b) - h * h * k / 4)
            return d
        every = [palm, *fingers]
        return Solid(f, np.min([s.low for s in every], 0), np.max([s.high for s in every], 0))

    # --- what work has done to it --------------------------------------------------------------------

    def skin(self, tris: int, detail=0.1, uneven=0.00025, extra=None, seed=5, wrinkles=True) -> Shape:
        """`wrinkles` over the joints need a few thousand triangles to look like any."""
        b = self.build
        h = lump(0.004, ('clay', 'skin'))
        h.add(self.flesh(detail))
        self.creases = []

        def draw(points, deep, width, ends=(0.25, 0.25), bank=0.0, dark=0.0, soft=False):
            points = onto(h, line(points).at(np.linspace(0, 1, max(2 * len(points), 5))) / CM, 1.5)
            stroke(h, points, deep, width, ends, bank, soft, stick=False)
            if dark:
                self.creases.append((points, width, dark))

        for name in FINGERS:
            r, root = b.thick[name], self.joints[name][0]
            # the big knuckle and the tendon that runs to it
            swell(h, self.on(name, 0, -0.15, r[0] * 0.75), (1.05, 0.9, 1.25), 0.10 + 0.22 * b.knuckle)
            start = np.array([root[0] * 0.35, 1.9, -2.2])
            draw([start, start * 0.55 + (root + [0, 1.2, 0]) * 0.45, root + [0, 1.25, 1.0]], -0.07 - 0.13 * b.lean, 0.85, (0.35, 0.1), soft=True)
        for one, two in zip(FINGERS, FINGERS[1:]):                                  # hollows between the tendons
            m = (self.joints[one][0] + self.joints[two][0]) / 2
            swell(h, m * [0.86, 1, 0.72] + [0, 0.9, 0], (0.75, 0.9, 2.4), -0.12 - 0.16 * b.lean)
            swell(h, m + [0, 0.8, 0.1], (0.45, 0.8, 0.9), -0.2)
        for name in (*FINGERS, 'thumb'):
            r = self.thick(name)
            for bone in (1, 2):
                q = r[bone]
                few = {(1, True): (0.0,), (2, False): (-0.18, 0.2)}.get((bone, name == 'thumb'), (-0.42, 0.0, 0.40))
                if not wrinkles:
                    few = ()
                for x in few:                                                       # wrinkles over the joint
                    turn = np.radians(np.linspace(32, 148, 7))
                    lean = x * 0.55 * np.cos(turn) ** 2
                    draw([self.on(name, bone, x + k, q * 1.1 * np.sin(a) + q * 0.1, -q * 1.1 * np.cos(a)) for a, k in zip(turn, lean)],
                         0.09 + 0.05 * b.knuckle, 0.40, (0.25, 0.25), 0.3, dark=0.8 if len(few) > 1 else 0.3)
                turn = np.radians(np.linspace(196, 344, 6))                         # the fold it bends at
                draw([self.on(name, bone, 0.02, q * 1.12 * np.sin(a), -q * 1.12 * np.cos(a)) for a in turn], 0.15, 0.5, (0.2, 0.2), 0.15, dark=0.9)
            if name != 'thumb':
                turn = np.radians(np.linspace(205, 335, 6))
                draw([self.on(name, 0, 1.7, r[0] * 1.25 * np.sin(a), -r[0] * 1.25 * np.cos(a)) for a in turn], 0.13, 0.55, (0.2, 0.2), 0.1, dark=0.8)
        # the three lines of the palm
        i, l, t = self.joints['index'][0], self.joints['little'][0], self.joints['thumb']
        draw([l + [1.0, -1.6, 1.4], (1.4, -2.2, -7.2), (-1.0, -2.2, -7.9), i + [0.9, -1.6, 0.6]], 0.16, 0.6, (0.1, 0.3), 0.15, dark=0.9)
        draw([l + [1.0, -1.6, 3.2], (0.8, -2.2, -5.9), (-1.8, -2.2, -7.0), i + [-1.2, -1.3, 2.0]], 0.14, 0.55, (0.3, 0.1), 0.15, dark=0.8)
        draw([i + [-1.0, -1.2, 2.2], (-1.5, -2.3, -5.6), (-0.5, -2.3, -3.2), (-0.5, -2.2, -1.2)], 0.2, 0.7, (0.1, 0.25), 0.2, dark=0.9)
        # wrist: two folds below, one above
        w = b.wrist[0]
        for z, d in ((-0.5, 0.14), (0.35, 0.11)):
            draw([(-w * 0.8, -1.5, z), (-w * 0.4, -2.2, z + 0.1), (w * 0.4, -2.2, z), (w * 0.9, -1.2, z - 0.1)], d, 0.5, (0.3, 0.3), 0.2, dark=0.7)
        # veins: a crooked Y on the back, one over the wrist
        if b.vein:
            v = -0.05 - 0.10 * b.vein
            m1, m2 = self.joints['middle'][0], self.joints['ring'][0]
            fork = np.array([0.75, 1.9, -5.4])
            for way in ([m1 + [1.0, 1.0, 1.2], (0.35, 1.9, -7.2), fork], [m2 + [1.1, 0.8, 1.0], (1.9, 1.7, -7.0), (1.5, 1.8, -6.1), fork],
                        [fork, (0.2, 2.0, -4.2), (0.95, 2.0, -2.9), (0.5, 2.0, -1.4), (1.2, 2.2, 0.4), (0.7, 2.4, 2.6)],
                        [i + [0.6, 1.0, 1.8], (-2.2, 1.6, -5.6), (-1.6, 1.8, -4.2), (-1.9, 1.9, -2.0), (-1.2, 2.2, 0.6)]):
                draw(way, v, 0.42, (0.2, 0.2), soft=True)
        if extra:
            extra(h, draw)
        self._beds(h)
        shape = healed(h.shape(tris, detail=detail * CM, uneven=uneven, seed=seed))
        self.weigh(shape)
        return shape

    def _beds(self, h) -> None:
        for name in (*FINGERS, 'thumb'):
            r, long = self.thick(name)[3], np.linalg.norm(self.joints[name][3] - self.joints[name][2])
            m = aiming(self.on(name, 2, 1) - self.on(name, 2, 0), self.backs[name][2])
            wide = 1.12 if name == 'thumb' else 1.0
            h.cut(_turned(egg((0, 0, 0), (r * 0.86 * wide, long * 0.52, r * 0.30)), m, self.on(name, 2, long * 0.82, r * 1.02)), r=0.0016)

    def nails(self, colour: str, across=7, edge=('clay', 'rag_grey'), below=('resin', 'soot'), lift=0.0) -> Shape:
        """Five nails, curved like tiles, with half a day's oil under the front edge. `lift` takes them out of their bed."""
        parts = []
        for name in (*FINGERS, 'thumb'):
            r, long = self.thick(name)[3], np.linalg.norm(self.joints[name][3] - self.joints[name][2])
            wide = r * (0.86 if name == 'thumb' else 0.74)
            start, end = long * 0.44, long * 1.30
            us, rows = np.linspace(-1, 1, across), [0, 0.12, 0.45, 0.78, 0.92, 1.0] if across > 5 else [0, 0.45, 0.8, 0.92, 1.0]
            def bed(t, u):
                along = start + (end - start) * (t - 0.10 * u * u * (t > 0.5) + 0.12 * u * u * (t < 0.1))
                high = r * (0.84 + lift + 0.06 * np.sin(t * 3)) - r * 0.36 * u * u - r * 0.30 * max(0, t - 0.72)
                return self.on(name, 2, along, high, wide * u * (0.88 + 0.12 * np.sin(t * 2.6)))
            top = np.array([[bed(t, u) for u in us] for t in rows])
            down = np.array([self.backs[name][2]] * across)
            under = top[-1] - down * 0.13 - unit(self.joints[name][3] - self.joints[name][2]) * 0.05
            back = top[-3] - down * 0.10
            sheet = Shape.grid(np.concatenate([top, under[None], back[None]])[:, ::-1] * CM).smooth(70)
            sheet.material('clay', colour, 0.5)
            row, last = np.repeat(np.arange(len(rows) + 1), across - 1), len(rows) - 1
            sheet.material(*edge, 0.4, where=lambda c, n: row == last - 1).material(*below, where=lambda c, n: row >= last)
            sheet.wear(0, 0.5)
            self._stiff(sheet, name)
            parts.append(sheet)
        return join(parts)

    # --- bones ------------------------------------------------------------------------------------------

    @property
    def bones(self) -> dict[str, tuple]:
        """name: head, tail, back, parent."""
        out = {'forearm': (self.arm, np.zeros(3), np.array([0, 1.0, 0]), None),
               'hand': (np.zeros(3), self.joints['middle'][0], np.array([0, 1.0, 0]), 'forearm')}
        for name in ('thumb', *FINGERS):
            for i in range(3):
                out[f'{name}{i + 1}'] = (self.joints[name][i], self.joints[name][i + 1], self.backs[name][i], f'{name}{i}' if i else 'hand')
        return out

    def turns(self, to: 'Hand') -> dict[str, tuple]:
        """Degrees for `Skeleton.pose` that bring this hand's bones into another pose."""
        def frames(hand):
            return {n: aiming(tail - head, back) for n, (head, tail, back, _) in hand.bones.items()}
        here, there, out = frames(self), frames(to), {}
        for name, (_, _, _, parent) in self.bones.items():
            if parent is None:
                continue
            local = here[parent].T @ here[name]
            t = local.T @ there[parent].T @ there[name]
            turn = (np.degrees(np.arctan2(t[2, 1], t[2, 2])), np.degrees(np.arcsin(np.clip(-t[2, 0], -1, 1))), np.degrees(np.arctan2(t[1, 0], t[0, 0])))
            if np.abs(turn).max() > 0.01:
                out[name] = tuple(float(np.round(x, 3)) for x in turn)
        return out

    def weigh(self, shape: Shape) -> Shape:
        """Which points follow which bones. Each joint bends in a band as wide as the finger is thick,
        so the skin rolls over it instead of folding up."""
        p = shape.v / CM
        names = list(self.bones)
        w = np.zeros((len(p), len(names)))
        chains = {n: self._along(n, p) for n in (*FINGERS, 'thumb')}
        depth = np.stack([self.solids[n].f(shape.v) / CM for n in chains], 1)
        own = np.exp(-(depth - depth.min(1, keepdims=True)) / 0.03)
        own /= own.sum(1, keepdims=True)
        for k, (name, share) in enumerate(chains.items()):
            for i in range(3):
                w[:, names.index(f'{name}{i + 1}')] += own[:, k] * share[:, i]
        hand = 1 - w.sum(1)
        fore = _ease((p @ unit(self.arm) + 1.7) / 3.0)
        w[:, names.index('forearm')], w[:, names.index('hand')] = hand * fore, hand * (1 - fore)
        a, b = shape.corners, shape.corners[shape._next_corner()]
        for _ in range(2):
            total, count = w.copy(), np.ones((len(w), 1))
            np.add.at(total, a, w[b])
            np.add.at(count, a, 1)
            w = total / count
        w[w < 0.02] = 0
        shape.bones, shape.weights = names, w / w.sum(1, keepdims=True)
        return shape

    def _along(self, name: str, p: np.ndarray) -> np.ndarray:
        """How much each bone of a finger holds these points."""
        j, r = self.joints[name], self.thick(name)
        d = unit(np.diff(j, axis=0))
        past = []
        for i in range(3):
            if i == 0:
                before = unit(j[0] * [0.6, 0, 1]) if name != 'thumb' else unit(j[0] - [0, 0.5, 1.0])
            else:
                before = d[i - 1]
            band = r[i] * (1.15 if i or name == 'thumb' else 1.0)
            shift = 0.0 if i or name == 'thumb' else 0.25
            past.append(_ease(((p - j[i]) @ unit(before + d[i]) - shift) / (2 * band) + 0.5))
        a, b, c = past
        return np.stack([a * (1 - b), a * b * (1 - c), a * b * c], 1)

    def _stiff(self, shape: Shape, name: str) -> None:
        shape.bones, shape.weights = [f'{name}3'], np.ones((len(shape.v), 1))


def _ease(x: np.ndarray) -> np.ndarray:
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def _turned(solid: Solid, m: np.ndarray, to) -> Solid:
    return solid._turned(m).move(*(np.asarray(to) * CM))
