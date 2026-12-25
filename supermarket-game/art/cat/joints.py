"""The skeleton of the cat. It is at rest when it stands: nose along +z, its left along +x, the ground at 0, metres.
At rest no joint is turned: the axes of all of them are those of the world, so a turn about x nods, one about y looks
aside, and one about z leans over."""
import os
import sys

import numpy as np

sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'people'))

from rot import between, euler, inv, rx, ry, rz, unit  # noqa: E402

TAIL = 8
LINK = 0.040                    # metres from one joint of the tail to the next

#: A large head, like our people have.
NECK, LARGE = np.array([0, 0.284, 0.130]), 1.16


def on_head(x, y, z):
    """The head was modelled in the size of a real one."""
    return tuple(NECK + (np.array([x, y, z]) - [0, 0.272, 0.146]) * LARGE)


#: name: (parent, place at rest)
BONES = {
    'hips': (None, (0, 0.208, -0.104)),
    'spine_1': ('hips', (0, 0.221, -0.052)),
    'spine_2': ('spine_1', (0, 0.222, 0.004)),
    'chest': ('spine_2', (0, 0.214, 0.060)),
    'neck': ('chest', (0, 0.244, 0.106)),
    'head': ('neck', tuple(NECK)),
    'jaw': ('head', on_head(0, 0.282, 0.172)),
    'tongue': ('jaw', on_head(0, 0.2745, 0.2200)),
    'ear_l': ('head', on_head(0.043, 0.345, 0.172)),
    'ear_r': ('head', on_head(-0.043, 0.345, 0.172)),
    'eye_l': ('head', on_head(0.0296, 0.3160, 0.2150)),
    'eye_r': ('head', on_head(-0.0296, 0.3160, 0.2150)),
    'lid_l': ('head', on_head(0.0296, 0.3160, 0.2150)),
    'lid_r': ('head', on_head(-0.0296, 0.3160, 0.2150)),
    'under_l': ('head', on_head(0.0296, 0.3160, 0.2150)),
    'under_r': ('head', on_head(-0.0296, 0.3160, 0.2150)),
}
for _s, _m in (('l', 1), ('r', -1)):
    BONES.update({
        f'blade_{_s}': ('chest', (0.030 * _m, 0.226, 0.070)),
        f'arm_{_s}': (f'blade_{_s}', (0.041 * _m, 0.180, 0.094)),
        f'fore_{_s}': (f'arm_{_s}', (0.045 * _m, 0.112, 0.066)),
        f'paw_{_s}': (f'fore_{_s}', (0.043 * _m, 0.034, 0.074)),
        f'toes_{_s}': (f'paw_{_s}', (0.043 * _m, 0.014, 0.090)),
        f'thigh_{_s}': ('hips', (0.040 * _m, 0.192, -0.100)),
        f'shin_{_s}': (f'thigh_{_s}', (0.057 * _m, 0.116, -0.062)),
        f'heel_{_s}': (f'shin_{_s}', (0.050 * _m, 0.066, -0.138)),
        f'tips_{_s}': (f'heel_{_s}', (0.050 * _m, 0.014, -0.116)),
    })
for _i in range(TAIL):
    BONES[f'tail_{_i + 1}'] = ('hips' if _i == 0 else f'tail_{_i}', (0, 0.230 - 0.006 * _i, -0.168 - LINK * _i))

NAMES = list(BONES)
INDEX = {name: i for i, name in enumerate(NAMES)}
PARENT = [-1 if p is None else INDEX[p] for p, _ in BONES.values()]
REST = np.array([at for _, at in BONES.values()], float)
#: Where the last bone of a chain ends.
ENDS = {'toes': (0, -0.002, 0.026), 'tips': (0, -0.002, 0.030)}


def length(a, b):
    return float(np.linalg.norm(REST[INDEX[b]] - REST[INDEX[a]]))


class Pose:
    """Where every joint is and how it is turned, in the space of the cat: origin under its middle, ground at 0."""

    def __init__(self):
        self.r = np.tile(np.eye(3), (len(NAMES), 1, 1))
        self.p = REST.copy()

    def copy(self):
        other = Pose()
        other.r, other.p = self.r.copy(), self.p.copy()
        return other

    def at(self, name, offset=(0, 0, 0)):
        """A point that is fixed to a joint. `offset` in metres from it, as at rest."""
        i = INDEX[name]
        return self.p[i] + self.r[i] @ np.asarray(offset, float)

    def turned(self, name):
        return self.r[INDEX[name]]

    def follow(self, name, turn=None, shift=None):
        """Hangs a joint on its parent, turned by `turn` against it."""
        i, up = INDEX[name], PARENT[INDEX[name]]
        self.p[i] = self.p[up] + self.r[up] @ (REST[i] - REST[up])
        if shift is not None:
            self.p[i] += self.r[up] @ np.asarray(shift, float)
        self.r[i] = self.r[up] if turn is None else self.r[up] @ turn
        return self

    def skin(self):
        """Per joint three rows of four: from the place of a point at rest to its place now."""
        return np.concatenate([self.r, (self.p - np.einsum('nij,nj->ni', self.r, REST))[..., None]], -1)

    def local(self):
        """Turns against the parent, and how far a joint is from where its parent would hold it, in the space of the parent."""
        r, s = np.empty_like(self.r), np.zeros_like(self.p)
        for i, up in enumerate(PARENT):
            if up < 0:
                r[i], s[i] = self.r[i], self.p[i] - REST[i]
            else:
                back = self.r[up].T
                r[i] = back @ self.r[i]
                s[i] = back @ (self.p[i] - self.p[up]) - (REST[i] - REST[up])
        return r, s


def frame(along, side):
    """A turn whose third column looks `along`, with the first near `side`."""
    z = unit(np.asarray(along, float))
    x = unit(np.asarray(side, float) - z * np.dot(side, z))
    return np.stack([x, np.cross(z, x), z], 1)


def aim(bone_from, bone_to, along, side, side_at_rest=(1, 0, 0)):
    """The turn that takes a bone from its direction at rest to `along`, with its left side towards `side`."""
    rest = REST[INDEX[bone_to]] - REST[INDEX[bone_from]]
    return frame(along, side) @ frame(rest, side_at_rest).T


def two_bones(a, goal, first, second, pole):
    """Where the joint between two bones is when they reach from a to goal. `pole`: the side it bends to."""
    d = goal - a
    far = np.linalg.norm(d)
    reach = min(max(far, abs(first - second) + 1e-4), (first + second) * 0.9995)
    u = d / max(far, 1e-9)
    along = (first ** 2 - second ** 2 + reach ** 2) / (2 * reach)
    out = np.sqrt(max(first ** 2 - along ** 2, 0))
    side = np.asarray(pole, float) - u * np.dot(pole, u)
    return a + u * along + unit(side) * out, a + u * reach
