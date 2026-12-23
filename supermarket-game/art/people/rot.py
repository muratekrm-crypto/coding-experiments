"""Rotations for whole clips at once. Matrices are (..., 3, 3), quaternions (..., 4) as x y z w."""
import numpy as np


def rx(a):
    return _axis(a, 0)


def ry(a):
    return _axis(a, 1)


def rz(a):
    return _axis(a, 2)


def _axis(deg, k):
    a = np.radians(np.asarray(deg, dtype=float))
    c, s = np.cos(a), np.sin(a)
    m = np.zeros(a.shape + (3, 3))
    i, j = (k + 1) % 3, (k + 2) % 3
    m[..., k, k] = 1
    m[..., i, i] = c
    m[..., j, j] = c
    m[..., j, i] = s
    m[..., i, j] = -s
    return m


def euler(x=0.0, y=0.0, z=0.0):
    """Degrees. Bend forward (x), then lean to the side (z), then turn (y), all about fixed axes."""
    return ry(y) @ rz(z) @ rx(x)


def inv(m):
    return np.swapaxes(m, -1, -2)


def unit(v):
    v = np.asarray(v, dtype=float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def between(a, b):
    """Shortest rotation that takes direction a to direction b."""
    a, b = np.broadcast_arrays(unit(a), unit(b))
    c = np.sum(a * b, -1)
    v = np.cross(a, b)
    k = np.zeros(a.shape[:-1] + (3, 3))
    k[..., 0, 1], k[..., 0, 2] = -v[..., 2], v[..., 1]
    k[..., 1, 0], k[..., 1, 2] = v[..., 2], -v[..., 0]
    k[..., 2, 0], k[..., 2, 1] = -v[..., 1], v[..., 0]
    f = 1 / np.maximum(1 + c, 1e-6)
    return np.eye(3) + k + (k @ k) * f[..., None, None]


def axis_angle(axis, rad):
    axis = unit(axis)
    rad = np.asarray(rad, dtype=float)
    axis, rad = np.broadcast_arrays(axis, rad[..., None])
    rad = rad[..., 0]
    h = rad / 2
    return from_quat(np.concatenate([axis * np.sin(h)[..., None], np.cos(h)[..., None]], -1))


def from_quat(q):
    q = q / np.linalg.norm(q, axis=-1, keepdims=True)
    x, y, z, w = np.moveaxis(q, -1, 0)
    return np.stack([
        np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], -1),
        np.stack([2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], -1),
        np.stack([2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1)], -2)


def to_quat(m):
    m = np.asarray(m, dtype=float)
    d = np.stack([m[..., 0, 0], m[..., 1, 1], m[..., 2, 2]], -1)
    q = np.stack([
        1 + d[..., 0] - d[..., 1] - d[..., 2],
        1 - d[..., 0] + d[..., 1] - d[..., 2],
        1 - d[..., 0] - d[..., 1] + d[..., 2],
        1 + d[..., 0] + d[..., 1] + d[..., 2]], -1)
    k = np.argmax(q, -1)
    a = np.sqrt(np.maximum(np.take_along_axis(q, k[..., None], -1)[..., 0], 1e-12)) / 2
    f = 0.25 / a
    r = np.stack([m[..., 2, 1] - m[..., 1, 2], m[..., 0, 2] - m[..., 2, 0], m[..., 1, 0] - m[..., 0, 1]], -1)
    s = np.stack([m[..., 1, 0] + m[..., 0, 1], m[..., 0, 2] + m[..., 2, 0], m[..., 2, 1] + m[..., 1, 2]], -1)
    out = np.empty(m.shape[:-2] + (4,))
    for c in range(4):
        w = k == c
        if not np.any(w):
            continue
        aw, fw, rw, sw = a[w], f[w], r[w], s[w]
        if c == 0:
            out[w] = np.stack([aw, sw[:, 0] * fw, sw[:, 1] * fw, rw[:, 0] * fw], -1)
        elif c == 1:
            out[w] = np.stack([sw[:, 0] * fw, aw, sw[:, 2] * fw, rw[:, 1] * fw], -1)
        elif c == 2:
            out[w] = np.stack([sw[:, 1] * fw, sw[:, 2] * fw, aw, rw[:, 2] * fw], -1)
        else:
            out[w] = np.stack([rw[:, 0] * fw, rw[:, 1] * fw, rw[:, 2] * fw, aw], -1)
    return out / np.linalg.norm(out, axis=-1, keepdims=True)


def continuous(q):
    """Flip signs along the first axis so that neighbours never jump."""
    q = q.copy()
    for i in range(1, len(q)):
        f = np.sum(q[i] * q[i - 1], -1) < 0
        q[i][f] *= -1
    return q


def slerp(a, b, t):
    """Between rotation matrices, t in 0..1 (broadcast)."""
    qa, qb = to_quat(a), to_quat(b)
    qa, qb = np.broadcast_arrays(qa, qb)
    d = np.sum(qa * qb, -1, keepdims=True)
    qb = np.where(d < 0, -qb, qb)
    d = np.clip(np.abs(d), 0, 1)
    t = np.asarray(t, dtype=float)[..., None]
    w = np.arccos(d)
    s = np.sin(w)
    near = s < 1e-5
    s = np.where(near, 1, s)
    ka = np.where(near, 1 - t, np.sin((1 - t) * w) / s)
    kb = np.where(near, t, np.sin(t * w) / s)
    return from_quat(ka * qa + kb * qb)


def twist(m, axis):
    """Split m = swing @ twist, the twist about a local axis. Returns swing, twist, angle in radians."""
    q = to_quat(m)
    axis = unit(axis)
    p = np.sum(q[..., :3] * axis, -1)
    ang = 2 * np.arctan2(p, q[..., 3])
    ang = (ang + np.pi) % (2 * np.pi) - np.pi
    t = axis_angle(np.broadcast_to(axis, m.shape[:-1]), ang)
    return m @ inv(t), t, ang
