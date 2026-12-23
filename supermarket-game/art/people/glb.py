"""Reads skeletons and animations out of a GLB, nothing else."""
import json
import struct

import numpy as np

from rot import from_quat

TYPES = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
WIDTH = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


class Glb:
    def __init__(self, path):
        raw = open(path, 'rb').read()
        magic, _, _, n = struct.unpack('<4sIII', raw[:16])
        if magic != b'glTF':
            raise ValueError(f'{path} is not a GLB')
        self.json = json.loads(raw[20:20 + n])
        self.bin = raw[20 + n + 8:]
        self.nodes = self.json['nodes']
        self.parent = {}
        for i, node in enumerate(self.nodes):
            for c in node.get('children', []):
                self.parent[c] = i
        skin = self.json['skins'][0]
        self.joints = skin['joints']
        self.names = [self.nodes[i]['name'] for i in self.joints]
        inverse = self.read(skin['inverseBindMatrices']).reshape(-1, 4, 4).swapaxes(1, 2)
        self.bind = np.linalg.inv(inverse.astype(float))

    def read(self, k):
        a = self.json['accessors'][k]
        v = self.json['bufferViews'][a['bufferView']]
        start = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        w = WIDTH[a['type']]
        out = np.frombuffer(self.bin, TYPES[a['componentType']], a['count'] * w, start)
        return out.reshape(a['count'], w) if w > 1 else out

    def clips(self):
        return [a['name'] for a in self.json['animations']]

    def sample(self, name, fps=30):
        """World matrices (frames, joints, 4, 4) of the skin's joints."""
        anim = next(a for a in self.json['animations'] if a['name'] == name)
        keys = {}
        end = 0
        for c in anim['channels']:
            s = anim['samplers'][c['sampler']]
            t = self.read(s['input']).astype(float)
            end = max(end, t[-1])
            keys[c['target']['node'], c['target']['path']] = (t, self.read(s['output']).astype(float))
        n = int(round(end * fps)) + 1
        times = np.arange(n) / fps
        done = {}

        def at(node, path, default):
            if (node, path) not in keys:
                return np.broadcast_to(np.asarray(self.nodes[node].get(path, default), float), (n, len(default)))
            t, v = keys[node, path]
            if len(t) == 1:
                return np.broadcast_to(v[0], (n, v.shape[1]))
            i = np.clip(np.searchsorted(t, times + 1e-6) - 1, 0, len(t) - 2)
            f = np.clip((times - t[i]) / (t[i + 1] - t[i]), 0, 1)[:, None]
            a, b = v[i], v[i + 1]
            if path == 'rotation':
                b = np.where(np.sum(a * b, 1, keepdims=True) < 0, -b, b)
            return a * (1 - f) + b * f

        def world(node):
            if node in done:
                return done[node]
            m = np.zeros((n, 4, 4))
            m[:, 3, 3] = 1
            m[:, :3, :3] = from_quat(at(node, 'rotation', [0, 0, 0, 1])) * at(node, 'scale', [1, 1, 1])[:, None, :]
            m[:, :3, 3] = at(node, 'translation', [0, 0, 0])
            if node in self.parent:
                m = world(self.parent[node]) @ m
            done[node] = m
            return m

        return np.stack([world(j) for j in self.joints], 1)
