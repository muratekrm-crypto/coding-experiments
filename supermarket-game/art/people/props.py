"""Things for the pictures only: what people carry, and the furniture they stand at. The game has its own."""
import numpy as np

import body
from acts import BROOM
from cloth import join
from items import block, rod
from rot import between, ry


def basket():
    """Hangs from the origin."""
    w, d, h, top = 0.36, 0.25, 0.17, -0.150
    parts = []
    ring = lambda k, y: [(a * w / 2 * k, y, b * d / 2 * k) for a, b in ((-1, -.72), (-.78, -1), (.78, -1), (1, -.72), (1, .72), (.78, 1), (-.78, 1), (-1, .72))]
    for i, y in enumerate(np.linspace(0, -h, 6)):
        parts.append(rod(ring(1 - 0.10 * i / 5, top + y), 0.0055 if i else 0.009, 5, closed=True, mat='wood'))
    a, b = np.array(ring(1, top)), np.array(ring(0.90, top - h))
    for i in range(8):
        for f in np.linspace(0, 1, 4 if i in (1, 5) else 3)[:-1]:
            j = (i + 1) % 8
            parts.append(rod([a[i] * (1 - f) + a[j] * f, b[i] * (1 - f) + b[j] * f], 0.0040, 4, caps=False, mat='wood'))
    floor = block(w * 0.84, 0.008, d * 0.80, 0.002, top - h - 0.004)
    parts.append(floor)
    s = np.linspace(-1, 1, 11)
    parts.append(rod([(w / 2 * np.sin(q * np.pi / 2), top + 0.150 * np.cos(q * np.pi / 2) - 0.004, 0) for q in s], 0.0085, 7, mat='wood', slot=2))
    return join(*parts)


def bag():
    """Paper bag that hangs from the origin by two handles."""
    parts = [block(0.24, 0.27, 0.13, 0.008, -0.335)]
    for z in (-0.045, 0.045):
        s = np.linspace(-1, 1, 7)
        parts.append(rod([(0.055 * q, -0.066 - 0.0 + 0.066 * np.sqrt(np.maximum(1 - q * q, 0)), z * (1 - 0.95 * (1 - abs(q)) ** 0.5)) for q in s], 0.0045, 5, mat='cloth', slot=2))
    return join(*parts)


def carton(w=0.40, h=0.28, d=0.30):
    p = block(w, h, d, 0.005, -h * 0.36)
    tape = block(0.06, h + 0.002, d + 0.002, 0.003, -h * 0.36 - 0.001)
    tape.mat[:, 1] = 2
    return join(p, tape)


def packet(w=0.072, h=0.12, d=0.055):
    return block(w, h, d, 0.004, -h / 2)


def broom():
    """Stick and brush. The stick stands on the origin, the brush lies there with its long side to the front."""
    brush = block(0.055, 0.045, 0.30, 0.006, 0.065)
    hair = block(0.048, 0.075, 0.29, 0.004, 0)
    hair.mat[:, 1] = 2
    return rod([(0, 0.08, 0), (0, BROOM + 0.17, 0)], 0.0125, 8, mat='wood'), join(brush, hair)


def put(stage, part, inks, R, p, at, yaw, name='prop'):
    """Places a part with rotation R at p in the room of the person."""
    from look import linear
    m = ry(yaw) @ R
    v = part.v @ m.T + ry(yaw) @ np.asarray(p, float) + np.asarray(at, float)
    n = part.n @ m.T
    k = np.clip(part.mat[:, 1].astype(int) - 1, 0, len(inks) - 1)
    stage.add(name, v, part.t, n, colour=np.stack([linear(i) for i in inks])[k])


def joint(person, own, f):
    """Function that finds a socket: (rotation, place)."""
    rig, b = body.RIG, person.build
    world = own.world
    pos = b.pose(world[f][None], own.pelvis[f][None])[0]

    def find(name):
        if name in rig.sockets:
            j, o = rig.sockets[name]
            return world[f, j], pos[j] + world[f, j] @ (o * b.scale[j])
        j = rig[name]
        return world[f, j], pos[j]
    return find


def heading(R):
    """Only the turn about the upright axis."""
    return ry(np.degrees(np.arctan2(R[0, 2], R[2, 2])))


def carried(kind, counter=None, shelf=None, inks=None):
    """Returns the function strip() calls for every figure."""
    made = {}

    def make(k):
        if k not in made:
            made[k] = {'basket': basket, 'bag': bag, 'carton': carton, 'packet': packet, 'broom': broom}[k]()
        return made[k]

    def draw(stage, person, own, f, at, yaw):
        find = joint(person, own, f)
        marks = {n: t for t, n in own.meta.get('marks', [])}
        floor = -at[1]
        up = np.eye(3)
        for k in (kind if isinstance(kind, (list, tuple)) else [kind]):
            if k == 'basket':
                R, p = find('basket_l')
                put(stage, make(k), ['sea', 'cocoa'], heading(find('pelvis')[0]) @ ry(78), p + [0, 0.012, 0], at, yaw)
            elif k == 'broom':
                (_, a), (_, b) = find('grip_l'), find('grip_r')
                along = (a - b) / np.linalg.norm(a - b)
                foot = a - along * BROOM
                stick, brush = make(k)
                put(stage, stick, ['pine'], between(np.array([0, 1.0, 0]), along), foot, at, yaw)
                put(stage, brush, ['tomato', 'walnut'], ry(np.degrees(np.arctan2(foot[0], foot[2]))), foot, at, yaw)
            elif k == 'carton':
                then = joint(person, own, min(f, marks.get('put', f)))          # once it is put down it stays there
                a, b = then('grip_l')[1], then('grip_r')[1]
                d = a - b
                put(stage, carton(np.clip(np.linalg.norm(d) - 0.052, 0.30, 0.60)), ['oak', 'butter'], ry(np.degrees(np.arctan2(-d[2], d[0]))), (a + b) / 2, at, yaw)
            elif k in ('packet', 'bag'):
                g = marks.get('grab', marks.get('drop'))
                hand = find('grip_r')
                drop = 'drop' in marks
                if (f < g) == drop:
                    q = (hand[0], hand[1]) if k == 'packet' else (heading(find('pelvis')[0]) @ ry(90 if f > g + 14 else 0), hand[1])
                    # things stand upright in the hand unless the hand is steep
                    R = heading(q[0]) if k == 'packet' and abs(q[0][1, 1]) > 2 else q[0]
                    if k == 'packet' and not drop:
                        # it was taken upright and turns with the hand from there
                        q0 = joint(person, own, g)('grip_r')[0]
                        R = hand[0] @ q0.T @ heading(q0)
                    put(stage, make(k), ['tomato', 'butter'] if k == 'packet' else ['paper', 'tomato'], R, q[1], at, yaw)
                elif not drop:
                    q = joint(person, own, g)('grip_r')
                    put(stage, make(k), ['tomato', 'butter'] if k == 'packet' else ['paper', 'tomato'], up if k == 'bag' else heading(q[0]), q[1], at, yaw)
        if counter:
            h, z = counter
            put(stage, block(0.62, 0.04, 0.55, 0.004, h - 0.04), ['oak'], up, (0, floor, z + 0.275), at, yaw)
            put(stage, block(0.56, h - 0.04, 0.48, 0.004, 0), ['teal'], up, (0, floor, z + 0.29), at, yaw)
        if shelf:
            for y in (0.14, 0.52, 0.90, 1.28, 1.66):
                put(stage, block(0.66, 0.02, 0.36, 0.002, y - 0.02), ['pine'], up, (0, floor, shelf + 0.18), at, yaw)
            put(stage, block(0.66, 1.9, 0.02, 0.002, 0), ['milk'], up, (0, floor, shelf + 0.37), at, yaw)
    return draw
