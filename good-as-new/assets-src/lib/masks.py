"""Where something is: masks for `paint` and `material(where=…)`. They can be multiplied, added
and inverted: `near((0, .1, 0), .03) * patchy(.01)`, `~facing('y')`."""
import numpy as np

from .chance import chance, noise
from .shape import AXES, direction, vec


class Mask:
    def __init__(self, f):
        self.f = f

    def __call__(self, points, normals) -> np.ndarray:
        return np.asarray(self.f(points, normals), float)

    def __mul__(self, other) -> 'Mask':
        if isinstance(other, (int, float)):
            return Mask(lambda p, n: self(p, n) * other)
        return Mask(lambda p, n: self(p, n) * other(p, n))

    __rmul__ = __mul__

    def __add__(self, other) -> 'Mask':
        return Mask(lambda p, n: np.maximum(self(p, n), other(p, n)))

    def __invert__(self) -> 'Mask':
        return Mask(lambda p, n: 1 - self(p, n))


def _soft(x: np.ndarray) -> np.ndarray:
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def near(at, r: float, soft=0.6) -> Mask:
    """Round a point. `soft` is the share of the radius over which it fades."""
    at = vec(at)
    return Mask(lambda p, n: _soft((1 - np.linalg.norm(p - at, axis=1) / r) / max(soft, 1e-6)))


def along(curve, r: float, soft=0.6) -> Mask:
    """Near a curve: a rubbed track, a trickle of oil."""
    line = curve.at(np.linspace(0, 1, 60))

    def f(p, n):
        d = np.full(len(p), np.inf)
        for q in line:
            d = np.minimum(d, ((p - q) ** 2).sum(1))
        return _soft((1 - np.sqrt(d) / r) / max(soft, 1e-6))
    return Mask(f)


def facing(towards, spread=45.0) -> Mask:
    """Faces that look one way, give or take `spread` degrees."""
    d, limit = direction(towards), np.cos(np.radians(spread))
    return Mask(lambda p, n: _soft((n @ d - limit) / max(1 - limit, 1e-6) * 4))


def between(axis: str, low=-np.inf, high=np.inf, soft=0.0) -> Mask:
    """A slab: everything between two places on an axis."""
    a, s = AXES[axis], max(soft, 1e-9)
    return Mask(lambda p, n: _soft((p[:, a] - low) / s + 0.5) * _soft((high - p[:, a]) / s + 0.5))


def patchy(size: float, amount=0.5, seed=None) -> Mask:
    """Islands of about this size, covering about this share."""
    salt = int(chance('patchy', size, amount, seed=seed).integers(1 << 30))
    return Mask(lambda p, n: _soft((noise(p, size, salt, 2) * 0.5 + amount) * 2.5 - 0.75))
