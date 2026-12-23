"""Makes the pack `hands`: two arms, the skeleton that moves them, and the points with which they touch things.

    python art/hands/build.py                  into public/packs/hands.wasm
    python art/hands/build.py --out a.wasm     somewhere else

Draws nothing, so it needs no render slot. What is in the pack: docs/architecture.md, 7.13."""
import argparse
import json
import os
import sys

for name in ('OPENBLAS_NUM_THREADS', 'OMP_NUM_THREADS'):
    os.environ.setdefault(name, '1')
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, '..', 'people'), os.path.join(HERE, '..', 'kit')]

import numpy as np  # noqa: E402
from scipy.spatial.transform import Rotation  # noqa: E402

import arm  # noqa: E402
import dress  # noqa: E402
import pose  # noqa: E402
import skin  # noqa: E402
from bones import BONES, FINGERS, HELPERS, NAMES  # noqa: E402
from pack import write_pack  # noqa: E402

ROOT = os.path.join(HERE, '..', '..')
GRID, FINE = 65536, 16384               # steps per metre of points and of cloth coordinates
MOST = 9000                             # triangles of both arms: docs/briefs/B06.md


def strongest(w):
    """The four joints that count for each point, their shares in steps of 1/255."""
    k = np.argsort(-w, axis=1, kind='stable')[:, :4]
    v = np.take_along_axis(w, k, 1)
    v = v / v.sum(1, keepdims=True)
    q = np.floor(v * 255 + 0.5).astype(int)
    q[:, 0] += 255 - q.sum(1)
    k[q == 0] = 0
    return k, q


def in_order(t, n):
    """Points in the order in which triangles ask for them."""
    _, first = np.unique(t, return_index=True)
    used = t.ravel()[np.sort(first)]
    new = np.full(n, -1)
    new[used] = np.arange(len(used))
    return new[t], used, new


def touching(p, n, digits, new):
    """Points of the skin that meet things: for each bone of a finger those on its inside, and some of the palm."""
    out = {}
    for name in (*FINGERS, 'thumb'):
        rings = digits[name]
        joints = skin.DIGITS[name].joints
        s = [float(np.mean(skin.DIGITS[name].split(p[r])[0])) for r in rings]
        bones = [[], [], []]
        for r, at in zip(rings[1:-2], s[1:-2]):
            k = 0 if at < joints[1] - 0.004 else 1 if joints[1] + 0.004 < at < joints[2] - 0.003 else 2 if at > joints[2] + 0.003 else None
            if k is not None:
                bones[k] += [r[8], r[9], r[10]]
        # the very tip, for coins and keys
        bones[2] += [rings[-3][9], rings[-2][9], rings[-2][8], rings[-2][10], rings[-1][0]]
        out[name] = [[int(new[i]) for i in b] for b in bones]
    inside = [(-0.033, -0.086), (-0.011, -0.090), (0.012, -0.085), (0.031, -0.076), (0.028, -0.052), (0.026, -0.030), (0.010, -0.050), (-0.010, -0.062), (0.018, -0.012), (-0.022, -0.030)]
    palm = [i for i in range(len(p)) if n[i, 1] < -0.55]
    out['palm'] = sorted({int(new[min(palm, key=lambda i: (p[i, 0] - x) ** 2 + (p[i, 2] - z) ** 2)]) for x, z in inside})
    return out


def quats(m):
    q = Rotation.from_matrix(m).as_quat()
    return q * np.where(q[..., 3:] < 0, -1, 1)


def main():
    ask = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ask.add_argument('--out', default=os.path.join(ROOT, 'public', 'packs', 'hands.wasm'))
    a = ask.parse_args()

    rows = {k: [] for k in ('position', 'slim', 'normal', 'uv', 'mat', 'joints', 'weights', 'index')}
    ranges, touch = {}, {}
    first = 0
    p, _, n, _, _, digits, _ = skin.build(arm.SKIN_ENDS)
    for side in ('right', 'left'):
        one = arm.arm(side)
        t, used, new = in_order(one.t, len(one.p))
        if side == 'right':
            touch = touching(p, n, digits, new)
        k, w = strongest(one.w)
        rows['position'].append(np.round(one.p[used] * GRID).astype(np.float32) / GRID)
        rows['slim'].append(np.round(arm.arm(side, slim=True).p[used] * GRID).astype(np.float32) / GRID)
        rows['normal'].append(np.round(np.concatenate([one.n, one.open[:, None]], 1)[used] * 32767).astype(np.int16))
        rows['uv'].append((np.round(one.uv[used] * FINE) / FINE).astype(np.float32))
        rows['mat'].append(np.stack([one.mat, one.slot, np.round(one.edge * 255), 0 * one.mat], 1)[used].astype(np.uint8))
        # the joints of the left arm come behind those of the right one
        rows['joints'].append((k[used] + (len(NAMES) if side == 'left' else 0)).astype(np.uint8))
        rows['weights'].append(w[used].astype(np.uint8))
        rows['index'].append((t + first).astype(np.uint16))
        ranges[side] = dict(v=[first, len(used)], i=[sum(r.size for r in rows['index'][:-1]), t.size])
        first += len(used)
        print(f'{side:6}{len(used):6} points{len(t):6} triangles')
    count = sum(r.size for r in rows['index']) // 3
    if count > MOST:
        sys.exit(f'Not written: {count} triangles, at most {MOST}')
    r = lambda v: [round(float(x), 6) + 0.0 for x in np.ravel(v)]
    rig = dict(joints=[b.name for b in BONES], parents=[-1 if b.parent is None else NAMES.index(b.parent) for b in BONES], at=[r(b.at) for b in BONES],
               turns=[r(quats(b.turn)) for b in BONES], lengths=[round(b.length, 6) for b in BONES],
               helpers=[dict(name=h, between=[NAMES.index(x), NAMES.index(y)], push=round(k, 6)) for h, x, y, k in HELPERS])
    size = write_pack(a.out, 'hands', 'hands', {k: np.concatenate(v).ravel() for k, v in rows.items()},
                      dict(arms=ranges, rig=rig, touch=touch, cuff=dress.CUFF, watch=dress.WATCH))
    if os.path.abspath(a.out) == os.path.abspath(os.path.join(ROOT, 'public', 'packs', 'hands.wasm')):
        with open(os.path.join(ROOT, 'tests', 'art', 'hands.json'), 'w') as f:
            json.dump(proofs(), f, separators=(',', ':'))
            f.write('\n')
    print(f'{count} triangles, {len(NAMES)} joints an arm, {size / 1e3:.0f} kB')


def proofs():
    """Poses with the matrices that the workshop makes of them; a test compares them with those of the game."""
    out = []
    for shape, wrist, elbow in ((pose.OPEN, (0, 0, 0), 0), (pose.FIST, (30, -12, 40), 70), ({**pose.OPEN, 'thumb': (12, 20, 35, 14, 30), 'cup': 10}, (-35, 15, -60), 110)):
        out.append(dict(shape=shape, wrist=wrist, elbow=elbow, matrices=[[round(float(x), 6) + 0.0 for x in m.ravel()] for m in pose.matrices(shape, wrist, elbow)]))
    return out


if __name__ == '__main__':
    main()
