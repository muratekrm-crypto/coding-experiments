"""Closes a hand round a bar: every bone of every finger is bent until its pad just touches the metal."""
from dataclasses import dataclass

import numpy as np

from hands.anyhand import FINGERS, Hand
from hands.sculpt import CM
from lib.shape import unit


@dataclass(frozen=True)
class Bar:
    """A long flat handle, in the hand's centimetres."""
    middle: np.ndarray
    along: np.ndarray                      # towards the thumb
    wide: np.ndarray                       # which way it is wide
    half: tuple                            # half its width and half its thickness
    edge: float                            # how round the corners are

    def __post_init__(self):
        along = unit(np.asarray(self.along, float))
        wide = np.asarray(self.wide, float)
        object.__setattr__(self, 'middle', np.asarray(self.middle, float))
        object.__setattr__(self, 'along', along)
        object.__setattr__(self, 'wide', unit(wide - along * (wide @ along)))

    @property
    def thin(self) -> np.ndarray:
        """Out of the flat side that the thumb presses."""
        return np.cross(self.along, self.wide)

    @property
    def frame(self) -> np.ndarray:
        """Turns a spanner lying along +X, its rings facing up, into this bar."""
        return np.stack([self.along, self.thin, np.cross(self.along, self.thin)], 1)

    def at(self, along=0.0, thin=0.0, wide=0.0) -> np.ndarray:
        return self.middle + self.along * along + self.thin * thin + self.wide * wide

    def away(self, p) -> np.ndarray:
        """Distance from its surface, cm; below zero inside."""
        q = np.asarray(p, float) - self.middle
        q = np.abs(np.stack([q @ self.wide, q @ self.thin], -1)) - (np.array(self.half) - self.edge)
        return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - self.edge


def close(hand: Hand, bar: Bar, flesh=(1.14, 1.17, 1.08), only=FINGERS) -> Hand:
    """`flesh` is how thick each bone's pad is, as a share of the finger's radius."""
    angles = dict(hand.angles)
    for name in only:
        x = np.array(angles[name][:3], float)
        start, r = x.copy(), np.array(hand.thick(name))
        t = np.linspace(0.08, 0.92, 9)[:, None]

        def miss(x):
            p = Hand({**angles, name: (*x, angles[name][3])}, hand.build, hand.arm).joints[name]
            gaps = [(bar.away(p[i] * (1 - t) + p[i + 1] * t) - (r[i] * (1 - t[:, 0]) + r[i + 1] * t[:, 0]) * flesh[i]).min() for i in range(3)]
            return np.concatenate([gaps, (x - start) * 0.002])
        for _ in range(60):
            now = miss(x)
            slope = np.stack([(miss(x + d) - now) / 0.5 for d in np.eye(3) * 0.5], 1)
            x = x + np.clip(np.linalg.solve(slope.T @ slope + np.eye(3) * 1e-6, -slope.T @ now), -8, 8)
        angles[name] = (*(float(v) for v in x), angles[name][3])
    return Hand(angles, hand.build, hand.arm)


def between(a: dict, b: dict, t: float) -> dict:
    """A pose part of the way from one to another."""
    def mix(p, q):
        return tuple(mix(x, y) for x, y in zip(p, q)) if isinstance(p, tuple) else p * (1 - t) + q * t
    return {k: mix(a[k], b[k]) for k in a}


def bar_shape_to_hand(shape, bar: Bar):
    return shape.transform(bar.frame, bar.middle * CM)
