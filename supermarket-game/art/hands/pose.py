"""What src/render/hands/rig.ts does with a pose, in the same order: angles to matrices, matrices to skin.

Fingers: degrees `side, a, b, c`, 0 for a straight finger. Thumb: `bend, side, roll` of its first bone and the bends of the
other two, 0 for the pose in which the hand is modelled."""
import numpy as np

from bones import BONES, FINGERS, HELPERS, KNUCKLES, turn_x, turn_y, turn_z

OPEN = dict(index=(-7, 10, 12, 8), middle=(-1.5, 10, 13, 8), ring=(4, 12, 14, 8), little=(11, 13, 14, 8), thumb=(0, 0, 0, 0, 0), cup=0)
FIST = dict(index=(-2, 82, 98, 55), middle=(0, 84, 100, 58), ring=(2, 86, 100, 58), little=(5, 88, 96, 56), thumb=(28, 22, 34, 28, 42), cup=8)


def _quat(m):
    from scipy.spatial.transform import Rotation
    return Rotation.from_matrix(m)


def half(a, b):
    from scipy.spatial.transform import Slerp, Rotation
    return Slerp([0, 1], Rotation.concatenate([_quat(a), _quat(b)]))(0.5).as_matrix()


def local_turns(pose):
    """Turn of every bone against its parent."""
    out = {}
    cup = np.radians(pose.get('cup', 0))
    out['palm_ring'] = turn_x(-cup * 0.45)
    out['palm_little'] = turn_x(-cup * 0.75) @ turn_z(-cup * 0.5)
    for n in FINGERS:
        side, *bends = np.radians(np.array(pose[n], float))
        out[f'{n}_1'] = turn_y(-side) @ turn_x(-bends[0])
        out[f'{n}_2'], out[f'{n}_3'] = turn_x(-bends[1]), turn_x(-bends[2])
    x, y, z, b, c = np.radians(np.array(pose['thumb'], float))
    base = {k: BONES[[q.name for q in BONES].index(k)] for k in ('thumb_1', 'thumb_2', 'thumb_3')}
    out['thumb_1'] = base['thumb_1'].turn @ turn_z(z) @ turn_y(-y) @ turn_x(-x)
    out['thumb_2'] = base['thumb_1'].turn.T @ base['thumb_2'].turn @ turn_x(-b)
    out['thumb_3'] = base['thumb_2'].turn.T @ base['thumb_3'].turn @ turn_x(-c)
    return out


def matrices(pose, wrist=(0, 0, 0), elbow=0):
    """Skin matrices (joints, 3, 4) from the modelled pose. wrist: degrees of bend down, sideways, and of the turn of the forearm."""
    turns = local_turns(pose)
    down, side, roll = np.radians(np.array(wrist, float))
    turns['fore'] = turn_x(np.radians(elbow))
    turns['fore_mid'], turns['fore_end'] = turn_z(roll / 2), turn_z(roll)
    turns['hand'] = turn_z(roll) @ turn_x(-down) @ turn_y(-side)
    world, at, out = {}, {}, []
    for b in BONES:
        t = turns.get(b.name, np.eye(3))
        if b.parent is None:
            world[b.name], at[b.name] = t, b.at
        else:
            up = next(x for x in BONES if x.name == b.parent)
            world[b.name] = world[b.parent] @ t
            at[b.name] = at[b.parent] + world[b.parent] @ (up.turn.T @ (b.at - up.at))
        lin = world[b.name] @ b.turn.T
        out.append(np.column_stack([lin, at[b.name] - lin @ b.at]))
    by = {b.name: b for b in BONES}
    for name, one, two, push in HELPERS:
        a, b = world[one] @ by[one].turn.T, world[two] @ by[two].turn.T
        lin = half(a, b)
        bent = a.T @ b
        angle = np.arccos(np.clip((np.trace(bent) - 1) / 2, -1, 1))
        p = at[two] + lin @ by[two].turn @ np.array([0, push * np.sin(min(angle, np.pi / 2)), 0])
        out.append(np.column_stack([lin, p - lin @ by[two].at]))
    return np.array(out)


def deform(m, p, n, w):
    q = np.einsum('vk,kab->vab', w, m)
    v = np.einsum('vab,vb->va', q[:, :, :3], p) + q[:, :, 3]
    k = np.einsum('vab,vb->va', q[:, :, :3], n)
    return v, k / np.linalg.norm(k, axis=1, keepdims=True)


__all__ = ['FIST', 'KNUCKLES', 'OPEN', 'deform', 'matrices']
