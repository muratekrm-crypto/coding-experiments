"""A body from numbers: where its joints are, the bones everybody shares, and which bone holds what.

Centimetres, standing on y = 0, looking towards -Z, his right hand at +X. Everybody is modelled standing
with the arms a little away from the body, because only from there a cloth can be bent both ways.

The bones have the same names in every person, and a movement is told in turns about the axes of the
room (docs/people-kit.md), so whatever one of them can do, all of them can.
"""
from dataclasses import dataclass

import numpy as np

from hands.sculpt import CM, egg, limb, melted
from lib import Shape, Skeleton, Solid
from lib.shape import rotation, unit
from people.kit.clay import bead

SIDES = {'r': 1, 'l': -1}
ATLAS = np.array([0, -4.0, 3.5])                                 # where a head sits on its neck, in its own cm
CROWN, CHIN = 12.7, -15.0                                        # of a head, in its own cm


@dataclass(frozen=True)
class Body:
    """The numbers of a body, cm. Half widths and half depths, as one draws an egg."""
    tall: float = 168.0                    # floor to crown, without hair and hat
    head: float = 1.34                     # how big the head is; with hair it should be a quarter of the height
    legs: float = 0.42                     # height of the hip joints as a share of `tall`
    neck: float = 13.0                     # from the shoulders to the skull
    shoulders: float = 17.0                # from the middle to the joint
    slope: float = 0.0                     # how far the shoulders hang below what is usual: the tired and the old, 2 to 4
    hips: float = 7.6                      # from the middle to the joint
    chest: tuple = (15.0, 10.5)
    waist: tuple = (13.0, 10.0)
    seat: tuple = (14.5, 11.5)
    belly: float = 0.0                     # how far it stands out in front
    sag: float = 0.3                       # and how low it hangs, 0 to 1
    bust: float = 0.0
    stoop: float = 4.0                     # degrees that the upper back is bent
    arm: tuple = (25.5, 23.5)              # upper arm, forearm
    sleeve: tuple = (5.2, 4.4, 3.3)        # flesh: radius at shoulder, elbow, wrist
    leg: tuple = (8.4, 6.3, 4.6)           # flesh: at the hip, knee, ankle
    knock: float = 0.0                     # knees towards each other, or apart below zero
    foot: float = 1.0
    hand: float = 1.0
    spread: float = 27.0                   # how far the arms are away from the body when modelled, degrees


class Frame:
    """Joints and flesh of a body."""

    def __init__(self, body: Body):
        b = self.body = self.numbers = body
        at = lambda *p: np.array(p, float)
        hip = b.tall * b.legs
        skull = b.tall - (CROWN - ATLAS[1]) * b.head
        nape = skull - b.neck
        trunk = nape - hip
        # The spine is bent from below upwards, so a stoop makes somebody shorter, as it does.
        self.hips, line = at(0, hip + 2.0, 1.0), []
        p, lean = self.hips, 0.0
        for share, back, bend in ((0.30, 0.02, 0.0), (0.36, 0.05, 0.45), (0.34, -0.06, 0.55)):
            lean += np.radians(b.stoop * bend)
            up = trunk * share - (2.0 if not line else 0.0)
            step = at(0, up, up * back)
            p = p + at(0, step[1] * np.cos(lean) + step[2] * np.sin(lean), step[2] * np.cos(lean) - step[1] * np.sin(lean))
            line.append(p)
        self.waist, self.chest, self.nape = line
        lean += np.radians(b.stoop * 0.9 + 8)
        self.skull = self.nape + at(0, np.cos(lean), -np.sin(lean)) * b.neck
        self.bend = b.stoop                                      # so clothes know how round the back is
        self.shoulder, self.elbow, self.wrist, self.hip, self.knee, self.ankle, self.inner = {}, {}, {}, {}, {}, {}, {}
        for s, w in SIDES.items():
            # The arm is as thick as it is: only then does one line fall from the neck over the sleeve.
            self.shoulder[s] = self.nape + at(w * b.shoulders, -6.4 - b.sleeve[0] - b.slope, 1.2)
            self.inner[s] = self.shoulder[s] * [0.22, 1, 1] + at(0, 5.4 + b.slope * 0.6, 0.5)
            a = np.radians(b.spread)
            self.elbow[s] = self.shoulder[s] + unit(at(w * np.sin(a), -np.cos(a), 0.02)) * b.arm[0]
            a *= 0.72
            self.wrist[s] = self.elbow[s] + unit(at(w * np.sin(a), -np.cos(a), -0.24)) * b.arm[1]
            self.hip[s] = at(w * b.hips, hip, 1.0)
            self.ankle[s] = at(w * (b.hips + 1.2), 8.2 * b.foot, 2.6)
            self.knee[s] = (self.hip[s] * 0.49 + self.ankle[s] * 0.51) + at(-w * b.knock, 0, 0.4)
        self.trunk_line = [self.hips, self.waist, self.chest, self.nape]

    # --- flesh: what clothes are put on ----------------------------------------------------------------

    def torso(self, more=0.0) -> list[Solid]:
        """The body without limbs, `more` cm thicker all round."""
        b, k = self.body, more
        lean = lambda a, c: np.degrees(np.arctan2(a[2] - c[2], c[1] - a[1]))
        tilt = lean(self.chest, self.nape)
        mid = self.waist * 0.5 + self.chest * 0.5
        ribs = self.chest * 0.62 + self.nape * 0.38
        out = [egg(self.hips + [0, -1.0, 0.8], (b.seat[0] + k, 11.5 + k * 0.6, b.seat[1] + k)),
               egg(self.waist + [0, 1.0, 0], (b.waist[0] + k, 13 + k * 0.5, b.waist[1] + k)),
               egg(mid + [0, 4.0, 0.2], (b.chest[0] * 0.5 + b.waist[0] * 0.5 + k, 13 + k * 0.5, b.chest[1] * 0.5 + b.waist[1] * 0.5 + k)),
               egg(ribs + [0, -2.0, 0.4], (b.chest[0] + k, 14.0 + k * 0.5, b.chest[1] + k), (-tilt * 0.7, 0, 0))]
        if b.belly:
            low = self.waist * (1 - b.sag * 0.6) + self.hips * b.sag * 0.6
            r = b.waist[1] * 0.75 + b.belly * 0.62
            out.append(egg(low + [0, 3.5 - 3.5 * b.sag, -b.waist[1] - b.belly + r], (b.waist[0] * 0.80 + b.belly * 0.45 + k, 12.0 + b.belly * 0.35 + k * 0.6, r + k)))
        if b.bust:
            for w in (1, -1):
                r = 5.0 + b.bust * 0.5
                out.append(egg(self.chest + [w * b.chest[0] * 0.42, 2.0 - b.bust * 0.35, -b.chest[1] - b.bust + r - 0.5], (r * 1.05 + k, r + k, r + k)))
        if b.stoop > 8:
            out.append(egg(self.chest * 0.4 + self.nape * 0.6 + [0, 0, b.chest[1] * 0.45], (b.chest[0] * 0.78 + k, 11 + k, b.chest[1] * 0.75 + k)))
        return out

    def seat(self, more=0.0) -> list[Solid]:
        """Hips and what they sit on, as trousers go round them."""
        b, r = self.body, self.body.leg[0]
        out = [self.torso(more * 0.8)[0], egg(self.hips + [0, 6, 0], (b.waist[0] + more * 0.6, 9, b.waist[1] + more * 0.6))]
        for s, w in SIDES.items():
            h, k = self.hip[s], self.knee[s]
            out.append(limb(h + [w * 0.4, -1, 0.3], h * 0.55 + k * 0.45, r + more * 0.9, r * 0.9 + more))
            out.append(egg(h + [w * 0.6, -3.5, 5.0], (r * 0.85 + more, 7.5, r * 0.75 + more)))
        return out

    def yoke(self, more=0.0) -> Solid:
        """From shoulder to shoulder, over the top of the back."""
        r = self.body.sleeve[0] + more
        one, two = self.shoulder['r'], self.shoulder['l']
        top = self.nape + [0, -5.4 - self.body.slope * 0.4, 0.8]
        return bead([one + [-1.6, -0.3, 0], one * 0.5 + top * 0.5, top, two * 0.5 + top * 0.5, two + [1.6, -0.3, 0]],
                    [r * 0.94, r + 0.2, r + 0.9, r + 0.2, r * 0.94])

    def body_solid(self, more=0.0) -> Solid:
        return melted(*self.torso(more), r=2.0)

    def upper_arm(self, s: str, more=0.0, more2=None) -> Solid:
        a, b, _ = self.body.sleeve
        return limb(self.shoulder[s], self.elbow[s], a + more, b + (more if more2 is None else more2))

    def lower_arm(self, s: str, more=0.0, more2=None, end=1.0) -> Solid:
        _, b, c = self.body.sleeve
        to = self.elbow[s] + (self.wrist[s] - self.elbow[s]) * end
        return limb(self.elbow[s], to, b + more, b + (c - b) * min(end, 1) + (more if more2 is None else more2))

    # --- bones ------------------------------------------------------------------------------------------

    def head_place(self, p) -> np.ndarray:
        """From the head's own centimetres to where it sits."""
        return (np.asarray(p, float) - ATLAS) * self.body.head + self.skull

    def head_from(self, p) -> np.ndarray:
        return (np.asarray(p, float) - self.skull) / self.body.head + ATLAS

    def in_head(self, shape: Shape) -> Shape:
        return shape.transform(np.eye(3) * self.body.head, (self.skull - ATLAS * self.body.head) * CM)

    def skeleton(self, eyes: dict, hands: dict) -> 'Bones':
        """`eyes` are the middles of both in the head's own cm, `hands` what `limbs.Limb` made."""
        s, front = Bones('puppet', up=(0, 0, -1)), (0, 0, -1)
        def bone(name, a, b, parent=None, up=front):
            s.bone(name, np.asarray(a) * CM, np.asarray(b) * CM, parent, up)
        bone('hips', self.hips, self.waist)
        bone('waist', self.waist, self.chest, 'hips')
        bone('chest', self.chest, self.nape, 'waist')
        bone('neck', self.nape, self.skull, 'chest')
        bone('head', self.skull, self.head_place((0, CROWN, 3.5)), 'neck')
        def in_head(name, at, parent='head'):
            at = self.head_place(at)
            bone(name, at, at + [0, 2.0, 0], parent)
        in_head('jaw', (0, -3.2, 0.5))
        for k, w in SIDES.items():
            x, y, z = eyes[k]
            in_head(f'eye_{k}', eyes[k])
            in_head(f'lid_{k}', eyes[k])
            in_head(f'under_{k}', eyes[k])
            in_head(f'brow_{k}', (x, y + 1.0, 0.0))
            in_head(f'cheek_{k}', (w * 4.2, -4.0, 0.0))
            bone(f'shoulder_{k}', self.inner[k], self.shoulder[k], 'chest')
            bone(f'arm_{k}', self.shoulder[k], self.elbow[k], f'shoulder_{k}')
            bone(f'elbow_{k}', self.elbow[k], self.elbow[k] + unit(self.elbow[k] - self.shoulder[k]) * 3, f'arm_{k}')
            bone(f'fore_{k}', self.elbow[k], self.wrist[k], f'arm_{k}')
            bone(f'roll_{k}', self.elbow[k] * 0.4 + self.wrist[k] * 0.6, self.wrist[k], f'fore_{k}')
            hands[k].bones(s)
            bone(f'thigh_{k}', self.hip[k], self.knee[k], 'hips')
            bone(f'seat_{k}', self.hip[k], self.hip[k] - [0, 3, 0], 'hips')
            bone(f'knee_{k}', self.knee[k], self.knee[k] - [0, 3, 0], f'thigh_{k}')
            bone(f'shin_{k}', self.knee[k], self.ankle[k], f'thigh_{k}')
            ball = self.ball(k)
            bone(f'foot_{k}', self.ankle[k], ball, f'shin_{k}', (0, 1, 0))
            bone(f'toe_{k}', ball, ball + [0, 0, -6.0 * self.body.foot], f'foot_{k}', (0, 1, 0))
        return s

    def ball(self, k: str) -> np.ndarray:
        """Where a foot bends."""
        return self.ankle[k] * [1, 0, 1] + [0, 2.6, -11.5 * self.body.foot]

    # --- what follows which bone ---------------------------------------------------------------------------

    def _trunk(self, p) -> np.ndarray:
        past = [ease((p - b) @ unit(unit(b - a) + unit(c - b)) / band + 0.5)
                for a, b, c, band in zip(self.trunk_line, self.trunk_line[1:], self.trunk_line[2:], (15, 16))]
        a, b = past
        return np.stack([1 - a, a * (1 - b), a * b], 1)

    def _arm(self, p, s: str) -> dict:
        a, e, h = self.shoulder[s], self.elbow[s], self.wrist[s]
        one = ease((p - a) @ unit(unit(a - self.inner[s]) + unit(e - a) * 1.3) / 10 + 0.55)
        x = (p - e) @ unit(unit(e - a) + unit(h - e)) / 7.5
        up, joint, down = _through(x)
        t = (p - e) @ (h - e) / ((h - e) @ (h - e))
        roll = ease((t - 0.18) / 0.62)
        return {f'shoulder_{s}': 1 - one, f'arm_{s}': one * up, f'elbow_{s}': one * joint, f'fore_{s}': one * down * (1 - roll), f'roll_{s}': one * down * roll}

    def _leg(self, p, s: str) -> dict:
        h, k, a = self.hip[s], self.knee[s], self.ankle[s]
        trunk, seat, thigh = _through((h - p) @ unit(np.array([0, 1.0, 0.0])) / 9.0)
        up, joint, down = _through((p - k) @ unit(unit(k - h) + unit(a - k)) / 8.5)
        return {'hips': trunk, f'seat_{s}': seat, f'thigh_{s}': thigh * up, f'knee_{s}': thigh * joint, f'shin_{s}': thigh * down}

    def dress(self, shape: Shape, arms=True, legs=True, apart=3.0) -> Shape:
        """Weights for anything worn on the body. `apart` is how wide the change from one leg to the
        other is: a few cm for trousers, 25 for a skirt."""
        p = shape.v / CM
        body = dict(zip(('hips', 'waist', 'chest'), self._trunk(p).T))
        out = {}
        def put(shares, much):
            for name, w in shares.items():
                out[name] = out.get(name, 0) + w * much
        left = np.ones(len(p))
        if arms:
            for s in SIDES:
                a, e, h = self.shoulder[s], self.elbow[s], self.wrist[s]
                arm = np.minimum(away(p, a, e) - self.body.sleeve[0], away(p, e, h + (h - e) * 0.3) - self.body.sleeve[1])
                mine = ease((self._torso_far(shape.v) - arm) / 5.5 + 0.5) * left
                put(self._arm(p, s), mine)
                left = left - mine
        put(body, left)
        if legs:
            hips = out['hips'].copy()
            out['hips'] = np.zeros(len(p))
            right = ease(p[:, 0] / apart + 0.5)
            put(self._leg(p, 'r'), hips * right)
            put(self._leg(p, 'l'), hips * (1 - right))
        return hold(shape, **out)

    def _torso_far(self, v):
        if not hasattr(self, '_solid'):
            self._solid = self.body_solid(0.5)
        return self._solid.f(v) / CM

    def shod(self, shape: Shape, s: str) -> Shape:
        """Weights for a shoe: it bends across the ball of the foot."""
        toe = ease((self.ball(s)[2] - shape.v[:, 2] / CM) / 5.0 + 0.4)
        return hold(shape, **{f'foot_{s}': 1 - toe, f'toe_{s}': toe})


class Bones(Skeleton):
    """Poses are told in degrees about the axes of the room (x to his right, y up, z behind him), each
    bone against the one it hangs on: nobody has to know which way a bone lies."""

    def turns(self, pose: str) -> dict[str, np.ndarray]:
        return {b: self.bones[b]['turn'].T @ rotation(*t) @ self.bones[b]['turn'] for b, t in self.poses[pose].items()}


def ease(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def _through(x):
    """Before a joint, in it and behind it. The bone in the middle turns half as far as the joint does,
    which is why a bent knee stays as thick as a straight one."""
    before, behind = ease(-x), ease(x)
    return before, 1 - before - behind, behind


def away(p, a, b):
    d = b - a
    t = np.clip((p - a) @ d / (d @ d), 0, 1)
    return np.linalg.norm(p - a - t[:, None] * d, axis=1)


def hold(shape: Shape, **shares) -> Shape:
    """Sets the weights of a shape: at most four bones for a point, and none that hardly pulls."""
    names = [n for n, w in shares.items() if np.any(np.asarray(w) > 0.02)]
    w = np.stack([np.broadcast_to(shares[n], len(shape.v)) for n in names], 1).astype(float)
    if w.shape[1] > 4:
        fourth = np.sort(w, 1)[:, -4][:, None]
        w = np.where(w < fourth, 0, w)
    w = np.where(w < 0.02, 0, w)
    shape.bones, shape.weights = names, w / w.sum(1, keepdims=True)
    return shape
