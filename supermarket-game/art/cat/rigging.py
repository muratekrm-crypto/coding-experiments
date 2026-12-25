"""Which joints move a point of the skin, and what is left to do after they have: bent like that a body would fold and
collapse, so in every pose the points are put where the volume of that pose has its skin."""
import numpy as np

import figure
from joints import ENDS, INDEX, NAMES, REST, TAIL, Pose
from volume import along, gradient, ramp

SPINE = ('hips', 'spine_1', 'spine_2', 'chest', 'neck')
FRONT = ('blade', 'arm', 'fore', 'paw', 'toes')
HIND = ('thigh', 'shin', 'heel', 'tips')


def chain(w, share, p, names, points, wide):
    """Shares points among the joints of a chain, by how far along it they are."""
    pts = np.array(points, float)
    _, t = along(pts, p)
    total = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
    t = t * total[-1]
    left = share.copy()
    for k, name in enumerate(names):
        up = ramp(t, total[k + 1] - wide[k], total[k + 1] + wide[k]) if k + 1 < len(names) else np.zeros(len(p))
        w[:, INDEX[name]] += left * (1 - up)
        left = left * up


def field(p):
    """Weights (points, joints) for points of the cat at rest."""
    p = np.asarray(p, float)
    o = figure.Forms(Pose())
    w = np.zeros((len(p), len(NAMES)))
    at = lambda name: REST[INDEX[name]]
    body = figure.trunk(o)(p)
    face, ears = figure.skull(o)
    face = face(p)
    rest = np.ones(len(p))
    # the head is all of one piece
    head = ramp(body - face, -0.022, 0.014) * ramp(p @ [0, 0.62, 0.78], 0.288, 0.318)
    low = ramp(-figure.jaw(p), -0.0005, 0.0060)
    # the skin under the chin goes along a little
    low = np.maximum(low, 0.96 * np.exp(-(np.maximum(figure.jaw(p), 0) / 0.026) ** 2) * (figure.jaw_side(p) < 0))
    leaf = {s: ramp(face - e(p), -0.004, 0.008) * ramp(p[:, 1] - at(f'ear_{s}')[1], -0.004, 0.014) for s, e in ears.items()}
    for s in 'lr':
        w[:, INDEX[f'ear_{s}']] = head * leaf[s]
    none = 1 - leaf['l'] - leaf['r']
    w[:, INDEX['jaw']] = head * none * low
    w[:, INDEX['head']] = head * none * (1 - low)
    rest = rest - head
    # tail
    brush = figure.tail(o)(p)
    on = ramp(body - brush, -0.010, 0.014) * (p[:, 2] < -0.12) * rest
    pts = [at(f'tail_{i + 1}') for i in range(TAIL)]
    pts.append(2 * pts[-1] - pts[-2])
    chain(w, on, p, [f'tail_{i + 1}' for i in range(TAIL)], pts, [0.018] * TAIL)
    rest = rest - on
    for s, m in (('l', 1), ('r', -1)):
        for names, forms, k in ((FRONT, figure.front, 0), (HIND, figure.hind, 1)):
            upper, lower = forms(o, s)
            d = np.minimum(upper(p), lower(p))
            side = ramp(p[:, 0] * m, -0.004, 0.016)
            on = ramp(body - d, -0.024, 0.016) * side * rest
            pts = [at(f'{n}_{s}') for n in names]
            pts.append(pts[-1] + np.array(ENDS[names[-1]]))
            chain(w, on, p, [f'{n}_{s}' for n in names], pts, [0.020, 0.018, 0.013, 0.008] if not k else [0.024, 0.016, 0.009])
            rest = rest - on
    pts = [np.array([0, 0.198, -0.17]), *(at(n) for n in SPINE[1:]), at('head')]
    chain(w, np.maximum(rest, 0), p, SPINE, pts, [0.036, 0.034, 0.032, 0.026])
    return w / w.sum(1, keepdims=True)


def even(w, t, rounds=4, share=0.5, keep=None):
    """Neighbours agree with each other."""
    from scipy.sparse import coo_matrix, diags
    n = len(w)
    a, b = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]).T
    g = coo_matrix((np.ones(2 * len(a)), (np.concatenate([a, b]), np.concatenate([b, a]))), (n, n)).tocsr()
    g.data[:] = 1
    g = diags(1 / np.maximum(np.asarray(g.sum(1)).ravel(), 1)) @ g
    for _ in range(rounds):
        new = (1 - share) * w + share * (g @ w)
        w = new if keep is None else np.where(keep[:, None], w, new)
    return w / w.sum(1, keepdims=True)


def strongest(w):
    """The four joints that count for each point, their shares in steps of 1/255."""
    k = np.argsort(-w, axis=1, kind='stable')[:, :4]
    v = np.take_along_axis(w, k, 1)
    v = v / v.sum(1, keepdims=True)
    q = np.floor(v * 255 + 0.5).astype(int)
    q[:, 0] += 255 - q.sum(1)
    k[q == 0] = 0
    return k, q


def bend(pose, v, n, k, q):
    """What the graphics card will do. Returns points, normals and the matrix of every point."""
    m = np.einsum('na,naij->nij', q / 255.0, pose.skin()[k])
    p = np.einsum('nij,nj->ni', m[:, :, :3], v) + m[:, :, 3]
    away = np.einsum('nij,nj->ni', m[:, :, :3], n)
    return p, away / np.maximum(np.linalg.norm(away, axis=1, keepdims=True), 1e-9), m


def settled(pose, v, n, k, q, reach=0.030, only=None):
    """How far each point and its normal have to go, at rest, so that the bent skin lies on the volume of the pose. What lies
    deep inside, where a thigh is pressed against the belly, stays there."""
    f = figure.volume(pose)
    p, away, m = bend(pose, v, n, k, q)
    goal = p.copy()
    for _ in range(7):
        g, size = gradient(f, goal, 3e-4)
        d = f(goal) / np.maximum(size, 0.4)
        # along the own normal rather than by the nearest way, so that neighbours do not run into each other
        way = g + 0.6 * away * np.sign(np.sum(g * away, 1, keepdims=True))
        way /= np.maximum(np.linalg.norm(way, axis=1, keepdims=True), 1e-6)
        step = d / np.maximum(np.sum(way * g, 1), 0.35)
        goal = goal - way * np.clip(step, -0.006, 0.006)[:, None]
    g, _ = gradient(f, goal, 6e-4)
    was = f(p)
    turned = np.sum(g * away, 1)
    # 1 where a point belongs to the outside of this pose
    take = ramp(-was, 0.0, 1.0) * 0 + 1 - ramp(-was, 0.6 * reach, reach)
    take = take * ramp(turned, -0.35, 0.15)
    if only is not None:
        take = take * only
    goal = p + (goal - p) * take[:, None]
    g = away + (g - away) * take[:, None]
    g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
    back = np.linalg.inv(m[:, :, :3])
    dv = np.einsum('nij,nj->ni', back, goal - p)
    dn = np.einsum('nij,nj->ni', back, g)
    dn /= np.maximum(np.linalg.norm(dn, axis=1, keepdims=True), 1e-9)
    return dv, dn - n, take


def openness(pose, p, n):
    """How open a place is to the light, by asking the volume how far away it is in front of the skin."""
    f = figure.volume(pose)
    o = np.ones(len(p))
    for d, k in ((0.010, 0.25), (0.028, 0.35), (0.060, 0.4)):
        q = p + n * d
        free = np.minimum(f(q), np.maximum(q[:, 1], 0) + 0.25 * d) / d
        o -= k * (1 - np.clip(free, 0, 1))
    return np.clip(o, 0.08, 1)
