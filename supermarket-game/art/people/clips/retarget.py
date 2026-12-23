"""Brings clips of the two CC0 libraries onto our skeleton by differences of world rotation from the bind pose."""
import json
import os

import numpy as np

from glb import Glb
from rot import between, inv, ry, slerp

HERE = os.path.dirname(os.path.abspath(__file__))
SOURCES = os.path.normpath(os.path.join(HERE, '..', '..', 'sources.json'))

BODY = {
    'pelvis': ('hips', 'pelvis'), 'spine_01': ('spine.001', 'spine_01'), 'spine_02': ('spine.002', 'spine_02'),
    'spine_03': ('spine.003', 'spine_03'), 'neck': ('neck', 'neck_01'), 'head': ('head', 'Head'),
}
SIDE = {
    'clavicle': ('shoulder', 'clavicle'), 'upperarm': ('upper_arm', 'upperarm'), 'lowerarm': ('forearm', 'lowerarm'),
    'hand': ('hand', 'hand'), 'thigh': ('thigh', 'thigh'), 'calf': ('shin', 'calf'), 'foot': ('foot', 'foot'),
    'ball': ('toe', 'ball'), 'fingers_01': ('f_middle.01', 'middle_01'), 'fingers_02': ('f_middle.02', 'middle_02'),
    'thumb': ('thumb.02', 'thumb_02'),
    '_mid3': ('f_middle.03', 'middle_03'), '_thumb3': ('thumb.03', 'thumb_03'),
}
NEXT = {'upperarm': 'lowerarm', 'lowerarm': 'hand', 'hand': 'fingers_01', 'fingers_01': 'fingers_02',
        'fingers_02': '_mid3', 'thumb': '_thumb3', 'thigh': 'calf', 'calf': 'foot'}


def library(name):
    """Where tools/fetch-sources.mjs has put a library, or where SC_SOURCES says."""
    src = json.load(open(SOURCES))['movement'][name]
    roots = [os.environ.get('SC_SOURCES'), os.path.join(HERE, '..', '..', '.sources')]
    for r in roots:
        if r and os.path.exists(os.path.join(r, name, src['file'])):
            return os.path.join(r, name, src['file'])
    raise FileNotFoundError(f'{name}: run node tools/fetch-sources.mjs first (or set SC_SOURCES)')


class Library:
    def __init__(self, rig, name):
        self.rig = rig
        self.glb = Glb(library(name))
        k = 0 if self.glb.names[1].startswith('DEF-') else 1
        have = {n: i for i, n in enumerate(self.glb.names)}
        self.src = {}
        for ours, theirs in BODY.items():
            self.src[ours] = have[('DEF-' if k == 0 else '') + theirs[k]]
        for ours, theirs in SIDE.items():
            for s in 'lr':
                self.src[f'{ours}_{s}'] = have[f'DEF-{theirs[0]}.{s.upper()}' if k == 0 else f'{theirs[1]}_{s}']
        bind = self.glb.bind
        self.bind = bind
        self.align = np.broadcast_to(np.eye(3), (len(rig), 3, 3)).copy()
        for i, n in enumerate(rig.names):
            base, s = (n[:-2], n[-2:]) if n[-2:] in ('_l', '_r') else (n, '')
            if base in NEXT:
                a, b = self.src[n], self.src[NEXT[base] + s]
                want = bind[b, :3, 3] - bind[a, :3, 3]
                down = rig.frame[i] @ np.array([0, -1.0, 0])
                if base in ('thigh', 'calf'):
                    t = rig[NEXT[base] + s]
                    down = rig.at[t] - rig.at[i]
                self.align[i] = between(down, want)
            elif base in ('foot', 'ball'):
                a, b = self.src['foot' + s], self.src['ball' + s]
                d = bind[b, :3, 3] - bind[a, :3, 3]
                self.align[i] = ry(np.degrees(np.arctan2(d[0], d[2])))
        leg = lambda m: sum(np.linalg.norm(m[self.src[a]][:3, 3] - m[self.src[b]][:3, 3])
                            for a, b in (('thigh_l', 'calf_l'), ('calf_l', 'foot_l')))
        ours = sum(np.linalg.norm(rig.at[rig[a]] - rig.at[rig[b]]) for a, b in (('thigh_l', 'calf_l'), ('calf_l', 'foot_l')))
        self.ratio = ours / leg(bind)
        self.ankle = bind[self.src['foot_l']][1, 3]

    def clip(self, name, fps=30):
        """World rotations (F, J, 3, 3) and pelvis places (F, 3) for the average person."""
        rig = self.rig
        m = self.glb.sample(name, fps)
        out = np.broadcast_to(rig.frame, (len(m),) + rig.frame.shape).copy()

        def delta(ours):
            j = self.src[ours]
            r = m[:, j, :3, :3]
            r = r / np.linalg.norm(r, axis=1, keepdims=True)
            b = self.bind[j, :3, :3]
            return r @ inv(b / np.linalg.norm(b, axis=0, keepdims=True))

        for i, n in enumerate(rig.names):
            if n in self.src:
                out[:, i] = delta(n) @ self.align[i] @ rig.frame[i]
        for s in 'lr':
            i = rig[f'fingers_02_{s}']
            tip = delta(f'_mid3_{s}') @ self.align[i] @ rig.frame[i]
            out[:, i] = slerp(out[:, i], tip, np.full(len(m), 0.5))
        for n in ('jaw', 'lid_l', 'lid_r', 'brow_l', 'brow_r'):
            out[:, rig[n]] = out[:, rig['head']]
        out[:, rig['belly']] = out[:, rig['spine_01']]
        p = m[:, self.src['thigh_l'], :3, 3] * 0.5 + m[:, self.src['thigh_r'], :3, 3] * 0.5
        hip = p * self.ratio
        hip[:, 1] = rig.at[rig['foot_l'], 1] + (p[:, 1] - self.ankle) * self.ratio
        pelvis = hip - np.einsum('fab,b->fa', out[:, 0], rig.offset[rig['thigh_l']] * [0, 1, 1])
        return out, pelvis
