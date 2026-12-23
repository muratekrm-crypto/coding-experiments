"""The skeleton, builds, and what a graphics card will do with them: joints to matrices, matrices to skin."""
import json
import os

import numpy as np

from rot import rz, slerp

HERE = os.path.dirname(os.path.abspath(__file__))
SPECS = os.path.normpath(os.path.join(HERE, '..', '..', 'src', 'data', 'specs', 'people'))
MIRROR = np.array([-1.0, 1.0, 1.0])


def twin(name):
    if name.endswith('_l'):
        return name[:-2] + '_r'
    if name.endswith('_r'):
        return name[:-2] + '_l'
    return name


class Rig:
    def __init__(self):
        spec = json.load(open(os.path.join(SPECS, 'skeleton.json')))
        self.spec = spec
        self.height = spec['height']
        self.core = spec['core']
        tilt = spec['armTilt']
        at, parent, names = {}, {}, []
        frame = {}
        arm = rz(tilt)
        for j in spec['joints']:
            n, p = j['name'], j['parent']
            names.append(n)
            parent[n] = p
            limb = 'along' in j or n == 'upperarm_l'
            frame[n] = arm if limb else np.eye(3)
            if 'along' in j:
                at[n] = at[p] + arm @ np.array([0, -j['along'], j.get('forward', 0.0)])
            else:
                at[n] = np.array(j['at'], float)
            if n.endswith('_l'):
                r = twin(n)
                names.append(r)
                parent[r] = twin(p)
                at[r] = at[n] * MIRROR
                frame[r] = np.diag(MIRROR) @ frame[n] @ np.diag(MIRROR)
        self.names = names
        self.index = {n: i for i, n in enumerate(names)}
        self.parent = np.array([-1 if parent[n] is None else self.index[parent[n]] for n in names])
        self.at = np.stack([at[n] for n in names])
        self.frame = np.stack([frame[n] for n in names])
        self.offset = np.zeros((len(names), 3))
        for i, p in enumerate(self.parent):
            if p >= 0:
                self.offset[i] = self.frame[p].T @ (self.at[i] - self.at[p])
        # joints that nobody animates: halfway between two others, so that shoulders, elbows and knees keep their volume
        self.helpers = []
        for h in spec.get('helpers', []):
            a, b = h['between']
            for n, i, j in ((h['name'], a, b), (twin(h['name']), twin(a), twin(b))):
                self.index[n] = len(names) + len(self.helpers)
                self.helpers.append((n, self.index[i], self.index[j]))
        self.all = names + [n for n, _, _ in self.helpers]
        self.twin = np.array([self.index[twin(n)] for n in self.all])
        self.sockets = {}
        for s in spec['sockets']:
            j = self.index[s['joint']]
            if 'at' in s:
                p = np.array(s['at'], float)
            else:
                p = self.at[j] + self.frame[j] @ np.array([-s.get('in', 0.0), -s['along'], s.get('forward', 0.0)])
            self.sockets[s['name']] = (j, self.frame[j].T @ (p - self.at[j]))
            if s['name'].endswith('_l'):
                r = self.index[twin(s['joint'])]
                self.sockets[twin(s['name'])] = (r, self.sockets[s['name']][1] * MIRROR)

    def __len__(self):
        return len(self.names)

    def __getitem__(self, name):
        return self.index[name]


class Build:
    """How one person differs from the average: a factor per joint for width, length and depth, in the
    joint's own axes and not inherited, plus where the joints of this person's face sit."""

    def __init__(self, rig, scale=None, face=None):
        self.rig = rig
        self.scale = np.ones((len(rig), 3))
        for name, s in (scale or {}).items():
            for n in {name, twin(name)}:
                self.scale[rig[n]] = s
        for n in rig.names:
            if n.startswith('skirt_'):
                self.scale[rig[n]] = self.scale[rig[f'thigh_{n[-1]}']]
        self.offset = rig.offset.copy()
        self.at = rig.at.copy()
        for name, p in (face or {}).items():
            for n in {name, twin(name)}:
                q = np.array(p, float) * (MIRROR if n.endswith('_r') and not name.endswith('_r') else 1)
                i = rig[n]
                self.at[i] = q
                self.offset[i] = rig.frame[rig.parent[i]].T @ (q - rig.at[rig.parent[i]])
        self.leg = self.scale[rig['thigh_l'], 1]
        self.sole = self.scale[rig['foot_l'], 1]
        self.ankle = rig.at[rig['foot_l'], 1]
        self.hip = rig.offset[rig['thigh_l'], 1]

    def pelvis(self, p):
        """Places the pelvis so that feet which are planted for the average are planted for this build."""
        rig = self.rig
        s = self.scale[rig['pelvis'], 1]
        q = np.asarray(p, float) * self.leg
        q[..., 1] = self.ankle * self.sole + (p[..., 1] + self.hip - self.ankle) * self.leg - self.hip * s
        return q

    def pose(self, world, pelvis):
        """World rotations (F, J, 3, 3) and pelvis places (F, 3) of the average person to joint places."""
        rig = self.rig
        pos = np.empty(world.shape[:-1])
        for i, p in enumerate(rig.parent):
            if p < 0:
                pos[..., i, :] = self.pelvis(pelvis)
            else:
                pos[..., i, :] = pos[..., p, :] + np.einsum('...ab,b->...a', world[..., p, :, :], self.scale[p] * self.offset[i])
        return pos

    def matrices(self, world, pelvis):
        """Skin matrices (F, joints and helpers, 3, 4): rest position to posed position."""
        rig = self.rig
        pos = self.pose(world, pelvis)
        i, j = np.array([(a, b) for _, a, b in rig.helpers]).T
        turned = [world[..., k, :, :] @ np.swapaxes(rig.frame[k], 1, 2) for k in (i, j)]         # away from the rest pose
        world = np.concatenate([world, slerp(*turned, 0.5) @ rig.frame[j]], -3)
        pos = np.concatenate([pos, pos[..., j, :]], -2)
        scale = np.concatenate([self.scale, (self.scale[i] + self.scale[j]) / 2])
        lin = (world * scale[:, None, :]) @ np.swapaxes(np.concatenate([rig.frame, rig.frame[j]]), 1, 2)
        t = pos - np.einsum('...ab,...b->...a', lin, np.broadcast_to(np.concatenate([self.at, self.at[j]]), pos.shape))
        return np.concatenate([lin, t[..., None]], -1)


def deform(mats, v, n, joints, weights):
    """Linear blend skinning of one frame, exactly as the shader does it."""
    m = np.einsum('vk,vkab->vab', weights, mats[joints])
    p = np.einsum('vab,vb->va', m[:, :, :3], v) + m[:, :, 3]
    if n is None:
        return p, None
    q = np.einsum('vab,vb->va', m[:, :, :3], n)
    return p, q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9)


def world_to_local(rig, world):
    out = world.copy()
    for i, p in enumerate(rig.parent):
        if p >= 0:
            out[..., i, :, :] = np.swapaxes(world[..., p, :, :], -1, -2) @ world[..., i, :, :]
    return out


def local_to_world(rig, local):
    out = local.copy()
    for i, p in enumerate(rig.parent):
        if p >= 0:
            out[..., i, :, :] = out[..., p, :, :] @ local[..., i, :, :]
    return out
