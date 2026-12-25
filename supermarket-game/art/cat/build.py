"""Makes the cat: the pack public/packs/cat.wasm and the picture of its fur, public/tex/grain/cat.webp.

    $SC_PYTHON art/cat/build.py            all of it, about two minutes
    $SC_PYTHON art/cat/build.py --clips    only what it does: the skin comes from the pack that is there

What the pack holds is described in src/render/cat/pack.ts."""
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path += [str(ROOT / 'art/cat'), str(ROOT / 'art/people'), str(ROOT / 'art/kit')]

import clips  # noqa: E402
import figure  # noqa: E402
import paint  # noqa: E402
import pelt  # noqa: E402
import poses  # noqa: E402
import rigging  # noqa: E402
from joints import INDEX, NAMES, PARENT, REST, Pose, on_head  # noqa: E402
from pack import read_pack, write_pack  # noqa: E402

PACK, PICTURE = ROOT / 'public/packs/cat.wasm', ROOT / 'public/tex/grain/cat.webp'
NEAR, FAR = 3700, 840
#: Metres per step of a stored place, and of a stored way from the bent skin to the shape of a pose.
STEP, FINE = 1 / 40000, 1 / 2500


def stored(whole, coat):
    """One of the two meshes, near or far, as arrays."""
    joints, shares = rigging.strongest(whole.w)
    on = whole.follow >= 0
    out = {
        'position': np.round(whole.v / STEP).astype(np.int16),
        'normal': np.round(whole.n * 127).astype(np.int8),
        'uv': np.round(np.clip(whole.uv, 0, 1) * 65535).astype(np.uint16),
        'dress': whole.dress.astype(np.uint8),
        'edge': np.round(np.clip(whole.edge, 0, 1) * 255).astype(np.uint8),
        'joints': joints.astype(np.uint8), 'shares': shares.astype(np.uint8), 'index': whole.t.astype(np.uint16),
    }
    k, q = rigging.strongest(coat.w)
    stays = 1 - coat.w[:, INDEX['tail_1']:].sum(1)
    ways, turns, open_ = [], [], []
    for name in (None, *poses.SHAPES):
        pose = Pose() if name is None else poses.stand(poses.shaped(poses.whole(name)))
        dv, dn = np.zeros_like(whole.v), np.zeros_like(whole.v)
        if name:
            a, b, _ = rigging.settled(pose, coat.v, coat.n, k, q, only=stays)
            dv[on], dn[on] = a[whole.follow[on]], b[whole.follow[on]]
            ways.append(np.round(np.clip(dv[on] / FINE, -127, 127)).astype(np.int8))
            turns.append(np.round(np.clip(dn[on] * 63, -127, 127)).astype(np.int8))
            print(f'  {name}: moved {np.linalg.norm(a, axis=1).mean() * 1000:.1f} mm in the middle, {np.abs(a).max() * 1000:.0f} at most')
        p, n, _ = rigging.bend(pose, whole.v + dv, whole.n + dn, joints, shares)
        open_.append(np.round(rigging.openness(pose, p, n) * 255).astype(np.uint8))
    # what goes along with the skin comes first, so that nothing has to be stored for the rest
    order = np.argsort(~on, kind='stable')
    back = np.argsort(order)
    out = {key: back[value].astype(np.uint16) if key == 'index' else value[order] for key, value in out.items()}
    return {**out, 'ways': np.array(ways), 'turns': np.array(turns), 'open': np.array(open_)[:, order]}, back, int(on.sum())


def along_the_back(near, follows):
    """The points a hand goes over, from between the ears to the root of the tail."""
    line = [on_head(0, 0.352, 0.214), on_head(0, 0.366, 0.186), on_head(0, 0.352, 0.150), (0, 0.334, 0.119), (0, 0.312, 0.090), (0, 0.290, 0.056), (0, 0.278, 0.022), (0, 0.272, -0.014), (0, 0.266, -0.050), (0, 0.266, -0.086), (0, 0.262, -0.124), (0, 0.244, -0.160)]
    fur = np.flatnonzero((near.dress == 0) & (np.abs(near.v[:, 0]) < 0.016) & (near.n[:, 1] > 0.25) & (near.follow >= 0))[:follows]
    out = []
    for place in line:
        i = fur[np.argmin(np.linalg.norm(near.v[fur] - np.array(place), axis=1))]
        if i not in out:
            out.append(i)
    return out


def moves():
    """All clips as one row of numbers, and where in it each of them has its keys."""
    row, table = [], {}
    keys = list(poses.WIDTH)
    for name, clip in clips.CLIPS.items():
        tracks = []
        for key, (times, values) in clip.tracks().items():
            tracks.append([keys.index(key), len(row), len(times)])
            row += [*times, *values.ravel()]
        table[name] = {'seconds': clip.seconds, 'isOver': clip.is_over, 'notes': [[round(t, 3), what] for t, what in sorted(clip.notes)], 'leads': clip.leads, 'tracks': tracks}
    return np.array(row, np.float32), table


def main():
    only_clips = '--clips' in sys.argv
    if only_clips:
        old = read_pack(PACK)
        blocks, meta = dict(old.blocks), old.meta
    else:
        coat = pelt.Coat(pelt.hide(NEAR))
        sheet = paint.Sheet(coat.v, coat.n, coat.t, coat.uv, coat.label)
        paint.save(PICTURE, paint.paint(sheet, sheet.mix(coat.w), coat.piece.v[coat.lip], coat.scale))
        print(f'picture: {PICTURE.stat().st_size} bytes, {1000 / coat.scale:.2f} mm for a point of it')
        blocks, meta = {}, {'step': STEP, 'fine': FINE}
        near = pelt.dressed(coat)
        far = pelt.outline(FAR)
        for name, whole, skin in (('near', near, coat), ('far', far, far.coat)):
            arrays, back, follows = stored(whole, skin)
            blocks.update({f'{name}_{key}': value for key, value in arrays.items()})
            meta[name] = {'points': len(whole.v), 'triangles': len(whole.t), 'follows': follows}
            print(f'{name}: {len(whole.v)} points, {len(whole.t)} triangles')
            if name == 'near':
                meta['back'] = [int(back[i]) for i in along_the_back(near, follows)]
                first, count = whole.whiskers
                meta['whiskers'] = {'first': int(back[first]), 'count': count, 'points': pelt.WHISKER}
                meta['pupils'] = [int(back[i]) for i in whole.pupils]
        meta['dress'] = [list(pelt.DRESS[kind]) for kind in pelt.KINDS]
        meta['eye'] = {'around': pelt.PUPIL, 'radius': figure.GLOBE + pelt.PROUD, 'frames': [np.round(figure.looking(s), 6).ravel().tolist() for s in 'lr'],
                       'corner': figure.OPEN[0]}
    meta['joints'] = {'names': NAMES, 'parents': PARENT, 'at': np.round(REST, 6).tolist()}
    meta['channels'] = [[key, width] for key, width in poses.WIDTH.items()]
    meta['shapes'] = list(poses.SHAPES)
    meta['poses'] = {name: [round(float(x), 5) for value in poses.whole(name).values() for x in value] for name in poses.ALL}
    blocks['keys'], meta['clips'] = moves()
    # so that a test can tell whether the game bends the legs like the workshop
    proof = [poses.stand(poses.shaped(poses.whole(name))) for name in poses.ALL]
    blocks['proof'] = np.array([pose.skin() for pose in proof], np.float32)
    size = write_pack(PACK, 'cat', 'cat', blocks, meta)
    print(f'pack: {size} bytes')


if __name__ == '__main__':
    main()
