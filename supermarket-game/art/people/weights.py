"""Which joints move a point: one smooth field over space, the same for skin and for every garment on top,
so that layers move together and cloth stays outside the body."""
import numpy as np

import body
from body import AT, RIG, SHOULDER, UPPER, WRIST, arm_axis
from volume import ramp, smooth

J = RIG.index
N = len(RIG.all)


def _trunk(w, p, rest):
    """Shares `rest` among pelvis, spine and neck by height."""
    y = p[:, 1] - 0.10 * (p[:, 2] + 0.01)       # the back bends a little higher than the front
    steps = [('spine_01', 0.975, 0.055), ('spine_02', 1.085, 0.055), ('spine_03', 1.200, 0.055), ('neck', 1.352, 0.032), ('head', 1.432, 0.030)]
    below = rest
    names = ['pelvis'] + [s[0] for s in steps]
    for k, (name, at, wide) in enumerate(steps):
        # the head begins higher at the nape than under the chin
        up = ramp(y if name != 'head' else p[:, 1] + 0.45 * p[:, 2], at - wide, at + wide)
        w[:, J[names[k]]] += below * (1 - up)
        below = below * up
    w[:, J['head']] += below


def field(p, skirt=0.0, belly=1.0):
    """Weights (N, joints) for points in the rest pose.
    skirt: 0 for legs of their own, 1 for one cloth around both legs."""
    p = np.asarray(p, float)
    w = np.zeros((len(p), N))
    rest = np.ones(len(p))
    dt = body.trunk()(p)
    for s, m in (('l', 1.0), ('r', -1.0)):
        q = p * [m, 1, 1]
        # arm
        x, t, z = arm_axis(q)
        r = np.sqrt(x * x + z * z)
        da = r - np.interp(t, [a[0] for a in body.ARM_ROWS], [a[1] for a in body.ARM_ROWS])
        apart = ramp(dt - da, -0.030, 0.030)
        bis = np.array([0.86, -0.51, 0.0])
        turn = ramp((q - SHOULDER) @ bis, -0.052, 0.062)
        on = turn * apart * (q[:, 0] > 0)
        # wide in the crook, narrow over the point of the elbow
        h = 0.034 + 0.018 * ramp(z, -0.026, 0.024)
        lower = ramp((t - UPPER - 0.012 * z / 0.04) / h, -1, 1)
        hand = ramp(t, WRIST - 0.012, WRIST + 0.030)        # cuffs stay with the forearm
        half = 2 * np.minimum(on, 1 - on)           # what trunk and arm share goes to the shoulder between them
        w[:, J[f'shoulder_{s}']] += half * (1 - lower)
        w[:, J[f'upperarm_{s}']] += (on - half / 2) * (1 - lower)
        w[:, J[f'lowerarm_{s}']] += on * lower * (1 - hand)
        w[:, J[f'hand_{s}']] += on * lower * hand
        rest = rest * (1 - on - half / 2)
        # collar bone
        c = ramp(q[:, 0], 0.030, 0.145) * ramp(q[:, 1], 1.145, 1.275) * 0.85
        c = c * (1 - ramp(q[:, 1] + 0.30 * (q[:, 0] - 0.052), 1.350, 1.395))        # not the neck, not the ears
        w[:, J[f'clavicle_{s}']] += rest * c
        rest = rest * (1 - c)
        # leg
        low = 0.868 - q[:, 1] + 0.10 * q[:, 2]
        th = ramp(low, -0.055, 0.105) * (1 - on)              # wrists hang at the height of the thighs
        h = 0.044 + 0.022 * (1 - ramp(q[:, 2], -0.036, 0.044))
        knee = ramp((0.476 - q[:, 1] - 0.10 * (q[:, 2] - 0.006)) / h, -1, 1)
        foot = ramp(0.092 - q[:, 1], -0.040, 0.020)
        leg = th * ramp(q[:, 0], -0.012, 0.012) * (1 - skirt)
        w[:, J[f'thigh_{s}']] += leg * (1 - knee)
        w[:, J[f'calf_{s}']] += leg * knee * (1 - foot)
        w[:, J[f'foot_{s}']] += leg * knee * foot
        if skirt:
            # cloth round both legs: its front and its back swing apart, and below the knee it goes on hanging
            leg = th * ramp(q[:, 0], -0.075, 0.075) * skirt * (1 - 0.40 * ramp(0.46 - q[:, 1], 0, 0.22))
            front = ramp(q[:, 2], -0.070, 0.070)
            w[:, J[f'skirt_front_{s}']] += leg * front
            w[:, J[f'skirt_back_{s}']] += leg * (1 - front)
    below = [J[f'{n}_{s}'] for n in ('thigh', 'calf', 'foot', 'skirt_front', 'skirt_back') for s in 'lr']
    legs = w[:, below].sum(1)
    over = np.maximum(legs, 1)
    w[:, below] /= over[:, None]
    arms = sum(w[:, J[f'{n}_{s}']] for n in ('shoulder', 'upperarm', 'lowerarm', 'hand', 'clavicle') for s in 'lr')
    left = np.maximum(1 - legs / over - arms, 0)
    t = np.zeros_like(w)
    _trunk(t, p, left)
    if belly:
        front = ramp(p[:, 2], -0.030, 0.085)
        b = belly * front * ramp(p[:, 1], 0.86, 0.97) * (1 - ramp(p[:, 1], 1.05, 1.19)) * (1 - ramp(np.abs(p[:, 0]), 0.07, 0.17))
        for n in ('pelvis', 'spine_01', 'spine_02'):
            take = t[:, J[n]] * b
            t[:, J[n]] -= take
            t[:, J['belly']] += take
    w += t
    return halfway(w / w.sum(1, keepdims=True))


def halfway(w):
    """What two neighbours share goes to the helper between them."""
    for n, i, j in RIG.helpers:
        if n.startswith('shoulder'):
            continue                # done where the arm leaves the trunk
        m = np.minimum(w[:, i], w[:, j])
        w[:, J[n]] += 2 * m
        w[:, i] -= m
        w[:, j] -= m
    return w


def hand_weights(p):
    """Points of the left hand (rest pose)."""
    q = (np.asarray(p, float) - AT['hand_l']) @ body.ARM
    x, t, z = q[:, 0], -q[:, 1], q[:, 2]
    w = np.zeros((len(p), N))
    root = np.array([-0.004, 0.034, 0.030])
    tip = np.array([-0.015, 0.100, 0.064])
    d = tip - root
    u = (np.stack([x, t, z], 1) - root) @ d / (d @ d)
    off = np.linalg.norm(np.stack([x, t, z], 1) - root - np.clip(u, 0, 1)[:, None] * d, axis=1)
    thumb = ramp(u, -0.10, 0.42) * (1 - ramp(off, 0.018, 0.034)) * ramp(z - 0.30 * (t - 0.05), 0.026, 0.044)
    f1 = ramp(t, 0.102 - 0.016, 0.102 + 0.014) * (1 - thumb)
    f2 = ramp(t, 0.150 - 0.013, 0.150 + 0.013) * (1 - thumb)
    arm = 1 - ramp(t, -0.030, 0.016)
    w[:, J['thumb_l']] = thumb
    w[:, J['fingers_02_l']] = f2
    w[:, J['fingers_01_l']] = f1 - f2
    w[:, J['hand_l']] = (1 - thumb - f1) * (1 - arm)
    w[:, J['lowerarm_l']] = (1 - thumb - f1) * arm
    return w / w.sum(1, keepdims=True)


def fold(w):
    """For people far away: the first joints alone, without helpers, fingers, toes and faces."""
    w = w.copy()
    for n, i, j in RIG.helpers:
        w[:, i] += w[:, J[n]] / 2
        w[:, j] += w[:, J[n]] / 2
        w[:, J[n]] = 0
    for s in 'lr':
        for n in ('front', 'back'):                 # far away a skirt goes with the legs, or they would look out
            i = J[f'skirt_{n}_{s}']
            w[:, J[f'thigh_{s}']] += 0.7 * w[:, i]
            w[:, i] *= 0.3
    for i in range(len(RIG) - 1, RIG.core - 1, -1):
        w[:, RIG.parent[i]] += w[:, i]
        w[:, i] = 0
    return w


def pack(w, limit=4):
    """The four strongest joints per point."""
    k = np.argsort(-w, 1, kind='stable')[:, :limit]
    v = np.take_along_axis(w, k, 1)
    v[v < 0.012] = 0
    v /= v.sum(1, keepdims=True)
    k[v == 0] = 0
    return k, v


def mirror(w):
    return w[:, RIG.twin]
