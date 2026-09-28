#!/usr/bin/env python3
"""Low-poly skinned body for the 3D soldiers and crowds.

Takes the MakeHuman hm08 base mesh (CC0), its default skeleton and weights
(default.mhskel / default_weights.mhw, CC0), decimates the body to ~3,000
triangles, reduces the skeleton to 19 bones and writes
assets/film/heads/body.bin + body.json.

Usage: python3 tools/mh_body.py <makehuman-cache-dir> [reduction=0.885] [name=body]
       (needs numpy, fast-simplification); 'body_hi' at 0.6 is used for the conference casts
"""
import json, os, sys

import numpy as np
import fast_simplification

CACHE = sys.argv[1] if len(sys.argv) > 1 else '.'
RED = float(sys.argv[2]) if len(sys.argv) > 2 else 0.885  # fraction of triangles removed
NAME = sys.argv[3] if len(sys.argv) > 3 else 'body'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'film', 'heads')

V, faces, cur = [], {}, None
for line in open(os.path.join(CACHE, 'base.obj')):
    if line.startswith('v '):
        V.append([float(x) for x in line.split()[1:4]])
    elif line.startswith('g '):
        cur = line.split()[1]
    elif line.startswith('f '):
        faces.setdefault(cur, []).append([int(x.split('/')[0]) - 1 for x in line.split()[1:]])
V = np.array(V)
body = faces['body']
tris = []
for f in body:
    tris.append([f[0], f[1], f[2]])
    if len(f) == 4:
        tris.append([f[0], f[2], f[3]])
tris = np.array(tris)
used = np.unique(tris)
remap = -np.ones(len(V), dtype=int)
remap[used] = np.arange(len(used))
P0 = V[used]
F0 = remap[tris]
print('body verts', len(P0), 'tris', len(F0))

P1, F1 = fast_simplification.simplify(P0.astype(np.float32), F0.astype(np.int32), target_reduction=RED)
print('decimated verts', len(P1), 'tris', len(F1))

# nearest original (body) vertex for every decimated vertex
near = np.empty(len(P1), dtype=int)
for i in range(0, len(P1), 256):
    d = ((P1[i:i + 256, None, :] - P0[None, :, :]) ** 2).sum(-1)
    near[i:i + 256] = d.argmin(1)
orig = used[near]  # base-mesh index

# skeleton reduction
sk = json.load(open(os.path.join(CACHE, 'default.mhskel')))
W = json.load(open(os.path.join(CACHE, 'default_weights.mhw')))['weights']
B = sk['bones']
J = sk['joints']


def jpos(name):
    return V[J[name]].mean(axis=0)


REDUCED = [
    ('root', None, 'root'),
    ('spine', 'root', 'spine05'),
    ('chest', 'spine', 'spine02'),
    ('neck', 'chest', 'neck01'),
    ('head', 'neck', 'head'),
]
for s in ('L', 'R'):
    REDUCED += [
        ('shoulder.' + s, 'chest', 'clavicle.' + s),
        ('upperarm.' + s, 'shoulder.' + s, 'upperarm01.' + s),
        ('forearm.' + s, 'upperarm.' + s, 'lowerarm01.' + s),
        ('hand.' + s, 'forearm.' + s, 'wrist.' + s),
        ('thigh.' + s, 'root', 'upperleg01.' + s),
        ('shin.' + s, 'thigh.' + s, 'lowerleg01.' + s),
        ('foot.' + s, 'shin.' + s, 'foot.' + s),
    ]
names = [r[0] for r in REDUCED]
idx = {n: i for i, n in enumerate(names)}


def reduce(bone):
    """map an original bone to the reduced bone that owns it"""
    b = bone
    while b is not None:
        s = b[-2:] if b[-2:] in ('.L', '.R') else ''
        base = b[:-2] if s else b
        m = {
            'root': 'root', 'spine05': 'spine', 'spine04': 'spine', 'spine03': 'spine', 'spine02': 'chest', 'spine01': 'chest',
            'neck01': 'neck', 'neck02': 'neck', 'neck03': 'neck', 'head': 'head',
            'clavicle': 'shoulder', 'shoulder01': 'shoulder', 'upperarm01': 'upperarm', 'upperarm02': 'upperarm',
            'lowerarm01': 'forearm', 'lowerarm02': 'forearm', 'wrist': 'hand', 'pelvis': 'thigh', 'upperleg01': 'thigh',
            'upperleg02': 'thigh', 'lowerleg01': 'shin', 'lowerleg02': 'shin', 'foot': 'foot', 'breast': 'chest',
        }.get(base)
        if m:
            return m + s if m not in ('root', 'spine', 'chest', 'neck', 'head') else m
        b = B[b]['parent'] if b in B else None
    return 'root'


vw = [dict() for _ in range(len(V))]
for bone, lst in W.items():
    rb = reduce(bone)
    for vi, w in lst:
        vw[vi][rb] = vw[vi].get(rb, 0) + w
SI = np.zeros((len(P1), 4), dtype=np.uint8)
SW = np.zeros((len(P1), 4), dtype=np.float32)
region = np.zeros(len(P1), dtype=np.uint8)
REG = {'head': 0, 'neck': 0, 'hand': 4, 'chest': 1, 'spine': 1, 'shoulder': 1, 'upperarm': 1, 'forearm': 1, 'root': 2, 'thigh': 2, 'shin': 2, 'foot': 3}
for i, o in enumerate(orig):
    d = sorted(vw[o].items(), key=lambda kv: -kv[1])[:4]
    tot = sum(w for _, w in d) or 1
    for k, (b, w) in enumerate(d):
        SI[i, k] = idx[b]
        SW[i, k] = w / tot
    top = d[0][0] if d else 'root'
    region[i] = REG[top.split('.')[0]]
    # boots: lower shin
    if region[i] == 2 and P1[i, 1] < -5.6:
        region[i] = 3
    # hair: crown, the back of the head down to the nape, the sides above the ears (not the ears)
    x, y, z = P1[i]
    ear = abs(x) > 0.8 and 6.55 < y < 7.4
    if region[i] == 0 and y > 6.3 and not ear and (y > 7.75 or (z < 0.25 and y > 6.55) or (z < 0.9 and y > 7.35)):
        region[i] = 5
heads = []
for n, parent, orig_bone in REDUCED:
    heads.append(jpos(B[orig_bone]['head']).tolist())
meta = {
    'bones': [{'name': n, 'parent': (idx[p] if p else -1), 'head': h} for (n, p, _), h in zip(REDUCED, heads)],
    'verts': int(len(P1)),
    'tris': int(len(F1)),
}
blob = bytearray()


def add(key, arr):
    while len(blob) % 4:
        blob.append(0)
    meta[key] = [len(blob), int(arr.size), str(arr.dtype)]
    blob.extend(arr.tobytes())


add('pos', P1.astype(np.float32).ravel())
add('idx', F1.astype(np.uint16).ravel())
add('skinIndex', SI.ravel())
add('skinWeight', SW.ravel())
add('region', region)
with open(os.path.join(OUT, NAME + '.bin'), 'wb') as f:
    f.write(blob)
with open(os.path.join(OUT, NAME + '.json'), 'w') as f:
    json.dump(meta, f, separators=(',', ':'))
print(NAME + '.bin', len(blob), 'bytes; regions', np.bincount(region))
for b in meta['bones']:
    print(b['name'], [round(x, 2) for x in b['head']])
