"""Things for the pictures only: what people carry, and the furniture they stand at. The game has its own."""
import numpy as np

import body
from cloth import Part, join
from items import rod
from rot import ry


def block(w, h, d, bevel=0.006, y=0.0):
    """A box with broken edges, standing on y."""
    b = bevel
    x, z = w / 2, d / 2
    v, t = [], []
    faces = [((0, 0, 1), (1, 0, 0), (0, 1, 0)), ((0, 0, -1), (-1, 0, 0), (0, 1, 0)), ((1, 0, 0), (0, 0, -1), (0, 1, 0)),
             ((-1, 0, 0), (0, 0, 1), (0, 1, 0)), ((0, 1, 0), (1, 0, 0), (0, 0, -1)), ((0, -1, 0), (1, 0, 0), (0, 0, 1))]
    half = np.array([x, h / 2, z])
    for n, u, w_ in faces:
        n, u, w_ = map(np.array, (n, u, w_))
        c = n * half
        a, e = u * (np.abs(half @ np.abs(u)) - b), w_ * (np.abs(half @ np.abs(w_)) - b)
        k = len(v)
        v += [c - a - e, c + a - e, c + a + e, c - a + e]
        t += [[k, k + 1, k + 2], [k, k + 2, k + 3]]
    v = np.array(v)
    # bevels: join the corners of neighbouring faces by a hull
    from scipy.spatial import ConvexHull
    q = ConvexHull(v)
    t = q.simplices.copy()
    c = v[t]
    n = np.cross(c[:, 1] - c[:, 0], c[:, 2] - c[:, 0])
    bad = np.sum(n * c.mean(1), 1) < 0
    t[bad] = t[bad][:, ::-1]
    c = v[t]
    n = np.cross(c[:, 1] - c[:, 0], c[:, 2] - c[:, 0])
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    p = c.reshape(-1, 3) + [0, h / 2 + y, 0]
    return Part(p, np.arange(len(p)).reshape(-1, 3), np.repeat(n, 3, 0), None, 'cloth', 1)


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
            made[k] = {'basket': basket, 'bag': bag, 'carton': carton, 'packet': packet}[k]()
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
            elif k == 'carton':
                a, b = find('grip_l'), find('grip_r')
                g = marks.get('put')
                if g is not None and f > g:
                    R0, p = made['place']
                else:
                    p = (a[1] + b[1]) / 2
                    d = a[1] - b[1]
                    R0 = ry(np.degrees(np.arctan2(-d[2], d[0])))
                    if g is not None:
                        q = joint(person, own, g)
                        made['place'] = (R0, (q('grip_l')[1] + q('grip_r')[1]) / 2)
                wide = np.linalg.norm(a[1] - b[1]) - 0.052
                w = carton(max(0.30, min(wide, 0.60))) if g is None or f <= g else made.get('box') or carton()
                if g is not None and f <= g:
                    made['box'] = w
                put(stage, w, ['oak', 'butter'], R0, p, at, yaw)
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
