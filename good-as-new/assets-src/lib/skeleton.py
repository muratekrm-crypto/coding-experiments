"""Bones for puppets and hands, and which points follow them."""
import numpy as np

from .shape import Shape, aiming, rotation, vec


class Skeleton:
    """Bones are given in pack coordinates. Each one's own +Y runs from head to tail, and its -Z
    points `up` (the back of a hand, the front of a knee), so turning about x by a positive angle
    always bends the joint away from there: it curls a finger."""

    def __init__(self, name: str, up=(0, 1, 0)):
        self.name, self.up = name, up
        self.bones: dict[str, dict] = {}
        self.poses: dict[str, dict[str, tuple]] = {}

    def bone(self, name: str, head, tail, parent: str | None = None, up=None) -> 'Skeleton':
        if parent is not None and parent not in self.bones:
            raise ValueError(f"bone '{name}': its parent '{parent}' has to come first")
        self.bones[name] = {'head': vec(head), 'tail': vec(tail), 'parent': parent,
                            'turn': aiming(vec(tail) - vec(head), up if up is not None else self.up)}
        return self

    def chain(self, names, points, parent: str | None = None, up=None) -> 'Skeleton':
        """Bones one after the other: a finger, an arm, a spine."""
        for name, head, tail in zip(names, points, points[1:]):
            self.bone(name, head, tail, parent, up)
            parent = name
        return self

    def pose(self, name: str, **turns) -> 'Skeleton':
        """A named pose: degrees about x, y, z per bone, from how it was modelled."""
        for bone in turns:
            if bone not in self.bones:
                raise ValueError(f"pose '{name}': there is no bone '{bone}'")
        self.poses[name] = {b: (t, 0, 0) if np.isscalar(t) else tuple(t) for b, t in turns.items()}
        return self

    def bind(self, shape: Shape, only=None, tight=4.0) -> Shape:
        """Every point follows the bones near it. Works out the skin of fingers and arms by itself;
        `only` limits it to some bones, `tight` 2 is rubbery, 8 is almost stiff."""
        names = list(self.bones)
        chosen = list(only) if only else names
        d = np.stack([_distance(shape.v, self.bones[b]['head'], self.bones[b]['tail']) for b in chosen], 1)
        # Only a bone's own relatives may help it, or a finger would pull at its neighbour.
        related = np.array([[a == b or self.bones[a]['parent'] == b or self.bones[b]['parent'] == a
                             for b in chosen] for a in chosen])
        near = np.maximum(d.min(1, keepdims=True), 1e-5)
        w = np.exp(-tight / 2 * ((d / near) ** 2 - 1)) * related[d.argmin(1)]
        w /= w.sum(1, keepdims=True)
        following = shape._next_corner()
        a, b = shape.corners, shape.corners[following]
        for _ in range(3):
            total, count = w.copy(), np.ones((len(w), 1))
            np.add.at(total, a, w[b])
            np.add.at(total, b, w[a])
            np.add.at(count, a, 1)
            np.add.at(count, b, 1)
            w = total / count
        w[w < 0.02] = 0
        shape.bones, shape.weights = chosen, w / w.sum(1, keepdims=True)
        return shape

    def fix(self, shape: Shape, bone: str) -> Shape:
        """Glues a whole shape to one bone: a hat, a button, an eye."""
        if bone not in self.bones:
            raise ValueError(f"there is no bone '{bone}'")
        shape.bones, shape.weights = [bone], np.ones((len(shape.v), 1))
        return shape

    def follow(self, shape: Shape, skin: Shape) -> Shape:
        """Sews a small stiff thing onto bound skin: a nail, a button, an eyebrow. It moves as the skin
        below it does, but keeps its form."""
        middle = (shape.low + shape.high) / 2
        away = np.linalg.norm(skin.v - middle, axis=1)
        share = np.exp(-(away / max(away.min(), shape.size.max() / 4)) ** 2)
        weights = share @ skin.weights / share.sum()
        weights[weights < 0.02] = 0
        shape.bones, shape.weights = list(skin.bones), np.tile(weights / weights.sum(), (len(shape.v), 1))
        return shape

    def turns(self, pose: str) -> dict[str, np.ndarray]:
        return {b: rotation(*t) for b, t in self.poses[pose].items()}


def _distance(p: np.ndarray, a: np.ndarray, b: np.ndarray) -> np.ndarray:
    d = b - a
    t = np.clip((p - a) @ d / (d @ d), 0, 1)
    return np.linalg.norm(p - a - t[:, None] * d, axis=1)

