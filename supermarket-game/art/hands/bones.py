"""The skeleton of one arm: the right one, stretched out, palm down, fingers slightly bent. The left is its mirror image.

Metres. The wrist is the origin: fingers point to -z, the back of the hand looks up (+y), the thumb lies at -x, the elbow
at +z. Every joint has its bone along -z and its back towards +y, so that a bend is a turn around x, the same for all."""
import numpy as np

FORE, UPPER = 0.252, 0.27
FINGERS = ('index', 'middle', 'ring', 'little')

#: knuckle, lengths of the three bones, degrees to the side and down in the pose in which the hand is modelled
KNUCKLES = {
    'index': ((-0.0335, 0.0000, -0.0930), (0.0430, 0.0265, 0.0215), -7.0, (15, 17, 10)),
    'middle': ((-0.0112, 0.0035, -0.0965), (0.0470, 0.0295, 0.0225), -1.5, (16, 18, 11)),
    'ring': ((0.0118, 0.0015, -0.0910), (0.0430, 0.0275, 0.0220), 4.0, (17, 19, 11)),
    'little': ((0.0327, -0.0040, -0.0815), (0.0335, 0.0210, 0.0195), 11.0, (18, 19, 11)),
}
#: half thickness at the knuckle, first bone, middle joint, second bone, last joint, tip
ROUND = {
    'index': (0.0126, 0.0114, 0.0118, 0.0106, 0.0106, 0.0096),
    'middle': (0.0130, 0.0118, 0.0122, 0.0110, 0.0109, 0.0098),
    'ring': (0.0124, 0.0111, 0.0115, 0.0104, 0.0103, 0.0093),
    'little': (0.0110, 0.0099, 0.0101, 0.0091, 0.0091, 0.0083),
}
THUMB = ((-0.0190, -0.0100, -0.0180), (-0.0505, -0.0205, -0.0545), (-0.0765, -0.0245, -0.0825), (-0.0955, -0.0250, -0.1070))
THUMB_ROUND = (0.0175, 0.0140, 0.0143, 0.0130, 0.0134, 0.0112)
#: where the nail of the thumb looks
THUMB_UP = (-0.62, 0.78, 0.0)


def unit(v):
    v = np.asarray(v, float)
    return v / np.linalg.norm(v)


def frame(bone, up):
    """Columns x, y, z of a joint whose bone goes there, with its back towards `up`."""
    z = -unit(bone)
    x = unit(np.cross(up, z))
    return np.stack([x, np.cross(z, x), z], 1)


def turn_x(a):
    c, s = np.cos(a), np.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def turn_y(a):
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def turn_z(a):
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


class Bone:
    def __init__(self, name, parent, at, turn, length=0.0):
        self.name, self.parent, self.at, self.turn, self.length = name, parent, np.asarray(at, float), np.asarray(turn, float), length


def bones():
    """Parents before their children. Joints that others stand between (`between`) are no bones: see `helpers`."""
    e = np.eye(3)
    out = [Bone('upper', None, (0, 0, FORE + UPPER), e, UPPER), Bone('fore', 'upper', (0, 0, FORE), e, FORE),
           Bone('fore_mid', 'fore', (0, 0, FORE * 0.5), e), Bone('fore_end', 'fore', (0, 0, 0.03), e), Bone('hand', 'fore', (0, 0, 0), e, 0.09),
           # what makes a hollow hand: the outer bones of the palm go down a little
           Bone('palm_ring', 'hand', (0.008, 0, -0.022), e), Bone('palm_little', 'palm_ring', (0.016, -0.002, -0.022), e)]
    for name in FINGERS:
        at, lengths, side, bends = KNUCKLES[name]
        turn = turn_y(np.radians(-side))
        at = np.array(at)
        parent = {'ring': 'palm_ring', 'little': 'palm_little'}.get(name, 'hand')
        for k, (n, bend) in enumerate(zip(lengths, bends), 1):
            turn = turn @ turn_x(np.radians(-bend))
            out.append(Bone(f'{name}_{k}', parent, at, turn, n))
            parent, at = f'{name}_{k}', at - turn[:, 2] * n
    points = np.array(THUMB)
    parent = 'hand'
    for k in range(3):
        way = points[k + 1] - points[k]
        out.append(Bone(f'thumb_{k + 1}', parent, points[k], frame(way, THUMB_UP), np.linalg.norm(way)))
        parent = f'thumb_{k + 1}'
    # the hands of the watch turn around y; the right arm has them too and nobody sees it
    out += [Bone('watch_hour', 'fore_end', (0, 0, 0.0385), e), Bone('watch_minute', 'fore_end', (0, 0, 0.0385), e)]
    return out


def helpers():
    """Joints nobody moves: each stands where the second bone begins, turned halfway between the two. They keep the
    volume of a bent limb. `push`: how far the knuckle comes out, in metres for a right angle."""
    out = [('elbow', 'upper', 'fore', 0.0), ('wrist', 'fore_end', 'hand', 0.0)]
    for name in FINGERS:
        up = {'ring': 'palm_ring', 'little': 'palm_little'}.get(name, 'hand')
        r = ROUND[name]
        out += [(f'{name}_a', up, f'{name}_1', r[0] * 0.16), (f'{name}_b', f'{name}_1', f'{name}_2', r[2] * 0.22), (f'{name}_c', f'{name}_2', f'{name}_3', r[4] * 0.18)]
    out += [('thumb_a', 'hand', 'thumb_1', 0.0), ('thumb_b', 'thumb_1', 'thumb_2', 0.0018), ('thumb_c', 'thumb_2', 'thumb_3', 0.0024)]
    return out


BONES = bones()
BY_NAME = {b.name: b for b in BONES}
HELPERS = helpers()
NAMES = [b.name for b in BONES] + [h[0] for h in HELPERS]
J = {n: i for i, n in enumerate(NAMES)}
