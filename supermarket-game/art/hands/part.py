"""Pieces of the arm with everything a graphics card wants to know about their points."""
import json
import os

import numpy as np

from bones import NAMES

SPECS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'data', 'specs')
TABLE = json.load(open(os.path.join(SPECS, 'materials.json')))['materials']


class Part:
    """p, n: points and normals. w: weights of all joints. uv: cloth in metres, or the warmth of skin.
    mat: name of a material. slot: which ink the player's choice sets. edge: 0 to 1, how worn or bright."""

    def __init__(self, p, t, n, w, mat, slot=0, uv=None, edge=0.0, shade=1.0, who='arm'):
        k = len(p)
        self.p, self.t, self.n, self.w = np.asarray(p, float), np.asarray(t, int).reshape(-1, 3), np.asarray(n, float), np.asarray(w, float)
        self.uv = np.zeros((k, 2)) if uv is None else np.asarray(uv, float)
        self.mat = np.full(k, TABLE[mat]['number'])
        self.slot = np.full(k, slot)
        self.edge = np.broadcast_to(np.asarray(edge, float), (k,)).copy()
        #: a dark place that no ray finds, such as the inside of a fold
        self.shade = np.broadcast_to(np.asarray(shade, float), (k,)).copy()
        self.open = np.ones(k)
        self.who = who

    def mirrored(self):
        out = Part.__new__(Part)
        out.__dict__.update({k: (v.copy() if hasattr(v, 'copy') else v) for k, v in self.__dict__.items()})
        out.p[:, 0] *= -1
        out.n[:, 0] *= -1
        out.t = self.t[:, ::-1].copy()
        return out


def join(parts):
    out = Part.__new__(Part)
    n = np.cumsum([0] + [len(q.p) for q in parts])
    out.t = np.concatenate([q.t + k for q, k in zip(parts, n)])
    for name in ('p', 'n', 'w', 'uv', 'mat', 'slot', 'edge', 'shade', 'open'):
        setattr(out, name, np.concatenate([getattr(q, name) for q in parts]))
    out.who = 'all'
    return out


def rigid(count, joint):
    w = np.zeros((count, len(NAMES)))
    w[:, NAMES.index(joint)] = 1
    return w


def grid(p, wrap=False, close=False):
    """Triangles of a net of points (rows, columns, 3). wrap: the last column meets the first; close: the last row meets the first."""
    r, c = p.shape[:2]
    t = []
    for i in range(r if close else r - 1):
        for k in range(c if wrap else c - 1):
            a, b = i * c + k, i * c + (k + 1) % c
            d, e = ((i + 1) % r) * c + k, ((i + 1) % r) * c + (k + 1) % c
            q = p.reshape(-1, 3)
            if np.sum((q[a] - q[e]) ** 2) <= np.sum((q[b] - q[d]) ** 2):
                t += [(a, b, e), (a, e, d)]
            else:
                t += [(a, b, d), (b, e, d)]
    return np.array(t)


def smooth_normals(p, t, outwards=None):
    """Normals of a surface without edges. outwards: a point inside, or directions, to choose the side."""
    face = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
    n = np.zeros_like(p)
    # corners count by their angle, so that long triangles do not pull
    for k in range(3):
        a, b, c = p[t[:, k]], p[t[:, (k + 1) % 3]], p[t[:, (k + 2) % 3]]
        u, v = b - a, c - a
        cos = np.sum(u * v, 1) / np.maximum(np.linalg.norm(u, axis=1) * np.linalg.norm(v, axis=1), 1e-12)
        np.add.at(n, t[:, k], face / np.maximum(np.linalg.norm(face, axis=1, keepdims=True), 1e-15) * np.arccos(np.clip(cos, -1, 1))[:, None])
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    if outwards is not None:
        way = p - outwards if np.ndim(outwards) == 1 else outwards
        if np.sum(n * way) < 0:
            return -n, t[:, ::-1]
    return n, t


def facing(p, t, n):
    """Turns triangles so that they look where their normals look."""
    face = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
    wrong = np.sum(face * n[t].sum(1), 1) < 0
    t = t.copy()
    t[wrong] = t[wrong][:, ::-1]
    return t
