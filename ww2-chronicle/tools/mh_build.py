#!/usr/bin/env python3
"""Pack a head-and-shoulders subset of the MakeHuman hm08 base mesh (CC0) with its
morph targets into assets/film/heads/ for the in-browser bust renderer.

Usage: python3 tools/mh_build.py <makehuman-cache-dir>
The cache dir holds base.obj, targets/<group>/<name>.target, eyes.obj, eyes.mhclo and
brown_eye.png, all downloaded from github.com/makehumancommunity/makehuman
(makehuman/data/...), released as CC0 by Data Collection AB, Joel Palmius and
Jonas Hauquier (see the headers of those files).

Binary layout (little endian), all sections 4-byte aligned; offsets are listed in mh.json:
  pos      float32[n*3]     base positions of the region vertices (decimetres)
  tris     uint16[m*3]      head/torso triangles (local indices)
  tgt_*    uint16[k] + int8[k*3]    sparse morph target: local index + quantised delta
  eye_ref  uint16[e*3], eye_w float32[e*3], eye_off float32[e*3], eye_uv float32[e*2], eye_tris uint16
"""
import json, os, struct, sys, glob

import numpy as np

CACHE = sys.argv[1] if len(sys.argv) > 1 else '.'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'film', 'heads')
os.makedirs(OUT, exist_ok=True)

Y_CUT = 1.7      # keep everything above the mid chest (the frame bottom is lower)
X_CUT = 3.6      # including the upper arms

# ------------------------------------------------------------------ base mesh
V, groups, faces, cur = [], {}, {}, None
for line in open(os.path.join(CACHE, 'base.obj')):
    if line.startswith('v '):
        V.append([float(x) for x in line.split()[1:4]])
    elif line.startswith('g '):
        cur = line.split()[1]
    elif line.startswith('f '):
        faces.setdefault(cur, []).append([int(x.split('/')[0]) - 1 for x in line.split()[1:]])
V = np.array(V, dtype=np.float64)
body = faces['body']
keep_groups = ['helper-l-eye', 'helper-r-eye', 'helper-upper-teeth', 'helper-lower-teeth', 'helper-tongue']


def in_region(i):
    x, y, z = V[i]
    return y > Y_CUT and abs(x) < X_CUT


region_faces = [f for f in body if all(in_region(i) for i in f)]
used = set(i for f in region_faces for i in f)
helper_faces = {g: faces.get(g, []) for g in keep_groups}
for g, fs in helper_faces.items():
    for f in fs:
        used.update(f)
order = sorted(used)
L = {g: i for i, g in enumerate(order)}
n = len(order)
print('region verts', n, 'faces', len(region_faces))
if n >= 65535:
    sys.exit('too many vertices for uint16')


def tri(fs):
    out = []
    for f in fs:
        a = [L[i] for i in f]
        out += [a[0], a[1], a[2]]
        if len(a) == 4:
            out += [a[0], a[2], a[3]]
    return out


tris = tri(region_faces)
helper_tris = {g: tri(fs) for g, fs in helper_faces.items()}

# landmarks (base-mesh vertex indices picked by geometry, used by the runtime for hats, hair, glasses)
P = V[order]


def nearest(pt, mask=None):
    d = np.linalg.norm(P - np.array(pt), axis=1)
    if mask is not None:
        d = np.where(mask, d, 1e9)
    return int(np.argmin(d))


bodymask = np.array([i < 13380 for i in order])
top = int(np.argmax(np.where(bodymask, P[:, 1], -1e9)))
front = int(np.argmax(np.where(bodymask & (P[:, 1] > 6.5), P[:, 2], -1e9)))  # nose tip
eyeL = [L[i] for f in helper_faces['helper-l-eye'] for i in f]
eyeR = [L[i] for f in helper_faces['helper-r-eye'] for i in f]
land = {
    'top': top,
    'noseTip': front,
    'eyeL': [float(x) for x in P[eyeL].mean(axis=0)],
    'eyeR': [float(x) for x in P[eyeR].mean(axis=0)],
}

# ------------------------------------------------------------------ targets
blob = bytearray()
meta = {'n': n, 'yCut': Y_CUT, 'sections': {}, 'targets': {}, 'landmarks': land}


def align():
    while len(blob) % 4:
        blob.append(0)


def add(name, arr):
    align()
    meta['sections'][name] = [len(blob), arr.size, str(arr.dtype)]
    blob.extend(arr.tobytes())


add('pos', P.astype(np.float32).ravel())
add('tris', np.array(tris, dtype=np.uint16))
for g, t in helper_tris.items():
    add('tris_' + g, np.array(t, dtype=np.uint16))

tfiles = sorted(glob.glob(os.path.join(CACHE, 'targets', '**', '*.target'), recursive=True))
for tf in tfiles:
    rel = os.path.relpath(tf, os.path.join(CACHE, 'targets'))[:-7]
    if rel.split(os.sep)[0] in ('ears', 'eyes'):
        continue  # not used by the bust looks
    base_name = os.path.basename(rel)
    if base_name.startswith('universal-') and 'averagemuscle' not in base_name and 'averageweight' not in base_name:
        continue  # muscle x weight corner targets: the runtime blends the edges only
    idx, dl = [], []
    for line in open(tf):
        if not line.strip() or line.startswith('#'):
            continue
        p = line.split()
        i = int(p[0])
        if i in L:
            idx.append(L[i])
            dl.append([float(p[1]), float(p[2]), float(p[3])])
    if not idx:
        continue
    dl = np.array(dl)
    m = float(np.abs(dl).max())
    if m < 1e-6:
        continue
    q = np.round(dl / m * 127).astype(np.int8)
    name = rel.replace(os.sep, '/')
    align()
    off = len(blob)
    blob.extend(np.array(idx, dtype=np.uint16).tobytes())
    align()
    off2 = len(blob)
    blob.extend(q.ravel().tobytes())
    meta['targets'][name] = [off, off2, len(idx), m]
print('targets kept', len(meta['targets']))

# ------------------------------------------------------------------ eyes proxy (mhclo binding)
ev, evt, efaces = [], [], []
for line in open(os.path.join(CACHE, 'eyes.obj')):
    if line.startswith('v '):
        ev.append([float(x) for x in line.split()[1:4]])
    elif line.startswith('vt '):
        evt.append([float(x) for x in line.split()[1:3]])
    elif line.startswith('f '):
        efaces.append([tuple(int(y) - 1 for y in x.split('/')[:2]) for x in line.split()[1:]])
binds, scales, in_verts = [], {}, False
for line in open(os.path.join(CACHE, 'eyes.mhclo')):
    s = line.strip()
    if s.startswith('x_scale') or s.startswith('y_scale') or s.startswith('z_scale'):
        k, a, b, d = s.split()
        scales[k[0]] = [L[int(a)], L[int(b)], float(d)]
    elif s.startswith('verts'):
        in_verts = True
        continue
    elif in_verts:
        p = s.split()
        if len(p) == 9:
            binds.append([int(p[0]), int(p[1]), int(p[2]), *map(float, p[3:])])
        elif len(p) == 1 and p[0].isdigit():
            binds.append([int(p[0]), int(p[0]), int(p[0]), 1.0, 0.0, 0.0, 0.0, 0.0, 0.0])
        elif p and not p[0].lstrip('-').replace('.', '').isdigit():
            in_verts = False
# split eye vertices by (v, vt) so each has a single UV
key, ev_ref, ev_w, ev_o, ev_uv, etris = {}, [], [], [], [], []
for f in efaces:
    ids = []
    for (vi, ti) in f:
        k = (vi, ti)
        if k not in key:
            key[k] = len(ev_ref)
            b = binds[vi]
            ev_ref.append([L[b[0]], L[b[1]], L[b[2]]])
            ev_w.append(b[3:6])
            ev_o.append(b[6:9])
            ev_uv.append(evt[ti])
        ids.append(key[k])
    etris += [ids[0], ids[1], ids[2]]
    if len(ids) == 4:
        etris += [ids[0], ids[2], ids[3]]
add('eye_ref', np.array(ev_ref, dtype=np.uint16).ravel())
add('eye_w', np.array(ev_w, dtype=np.float32).ravel())
add('eye_off', np.array(ev_o, dtype=np.float32).ravel())
add('eye_uv', np.array(ev_uv, dtype=np.float32).ravel())
add('eye_tris', np.array(etris, dtype=np.uint16))
meta['eyeScale'] = scales
print('eye verts', len(ev_ref))

with open(os.path.join(OUT, 'mh.bin'), 'wb') as f:
    f.write(blob)
with open(os.path.join(OUT, 'mh.json'), 'w') as f:
    json.dump(meta, f, separators=(',', ':'))
try:
    from PIL import Image
    Image.open(os.path.join(CACHE, 'brown_eye.png')).convert('RGB').resize((256, 256), Image.LANCZOS).save(os.path.join(OUT, 'eye.jpg'), quality=86)
except Exception as e:  # noqa
    print('eye texture skipped', e)
print('bin', len(blob), 'bytes')
