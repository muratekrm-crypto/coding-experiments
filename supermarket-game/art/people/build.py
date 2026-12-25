"""Makes the pack `people`: the skeleton, all clips, and everybody who has a recipe in src/data/specs/people.

    python art/people/build.py                                  everybody, into public/packs/people.wasm
    python art/people/build.py --only halloran --out a.wasm     a few, for a look

Draws nothing, so it needs no render slot. Finished pieces come from the cache; a new person takes about a minute.
What is in the pack and what the game does with it: docs/architecture.md, 7.3."""
import argparse
import json
import os
import sys
from itertools import product
from multiprocessing import Pool

for name in ('OPENBLAS_NUM_THREADS', 'OMP_NUM_THREADS'):
    os.environ.setdefault(name, '1')
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, 'clips'), os.path.join(HERE, '..', 'kit')]

import numpy as np  # noqa: E402

import acts  # noqa: E402
import body  # noqa: E402
import weights  # noqa: E402
from act import FPS  # noqa: E402
from cloth import GAME, MATERIALS  # noqa: E402
from look import INKS, ROOT, TABLE, linear  # noqa: E402
from mouth import CELLS  # noqa: E402
from pack import write_pack  # noqa: E402
from person import Person, brows, changed, leans, load, orders, stoop  # noqa: E402
from rot import to_quat  # noqa: E402
from strip import fit, person_floor  # noqa: E402

RIG = body.RIG
#: The same for every part of everybody, so that all parts of a person change to their light version together. Arms reach out.
BOUNDS = [[-0.55, 0, -0.45], [0.55, 1.9, 0.45]]
NEAR, FAR = 7000, 2500                  # triangles of a person, docs/style.md 1.8
GRID, FINE = 65536, 16384               # steps per metre of points and of cloth coordinates: finer digits only make files larger
TURN, MOST = 8, 4095                    # rotations in steps of 8 / 32767, a hundredth of a degree; one more than 4095 would not fit
GLASS = 4
NOT_PEOPLE = {'skeleton', 'builds'}
NUMBER = np.array([TABLE[GAME[kind]]['number'] for kind in MATERIALS])


def everybody():
    files = sorted(os.listdir(os.path.join(ROOT, 'src', 'data', 'specs', 'people')))
    return [f[:-5] for f in files if f.endswith('.json') and f[:-5] not in NOT_PEOPLE]


# --- parts ------------------------------------------------------------------------------------------------

class Blocks:
    """Rows of numbers that grow; every mesh and every clip has its place in them."""
    TYPES = dict(position=(3, np.float32), normal=(4, np.int16), uv=(2, np.float32), mat=(4, np.uint8), joints=(4, np.uint8), weights=(4, np.uint8), index=(1, np.uint16),
                 turns=(4, np.int16), hips=(3, np.float32), roots=(3, np.float32), bodies=(14, np.float32))

    def __init__(self):
        self.rows = {k: [] for k in self.TYPES}
        self.size = dict.fromkeys(self.TYPES, 0)

    def put(self, name, values):
        wide, kind = self.TYPES[name]
        values = np.asarray(values).reshape(-1, wide)
        first = self.size[name]
        self.rows[name].append(values.astype(kind))
        self.size[name] += len(values)
        return first

    def all(self):
        return {k: np.concatenate(v).ravel() for k, v in self.rows.items()}


def shares(w):
    """Weights in steps of 1/255 that still sum to one: what rounding leaves over goes to the strongest."""
    q = np.floor(w * 255 + 0.5).astype(int)
    q[np.arange(len(q)), np.argmax(w, 1)] += 255 - q.sum(1)
    return q


def in_order(t, n):
    """Triangles as they are, points in the order in which triangles ask for them: kinder to graphics cards and to deflate."""
    _, first = np.unique(t, return_index=True)
    used = t.ravel()[np.sort(first)]
    new = np.full(n, -1)
    new[used] = np.arange(len(used))
    return new[t], used


def put_part(blocks, part, far):
    glass = part.mat[part.t[:, 0], 3] & GLASS > 0
    t = np.concatenate([part.t[~glass], part.t[glass]])
    if not len(t):
        return dict(v=[blocks.size['position'], 0], i=[blocks.size['index'], 0], glass=0)
    t, used = in_order(t, len(part.v))
    k, w = weights.pack(weights.fold(part.w) if far else part.w)
    v = blocks.put('position', np.round(part.v[used] * GRID) / GRID)
    blocks.put('normal', np.round(np.concatenate([part.n, part.open[:, None]], 1)[used] * 32767))
    blocks.put('uv', np.round(part.uv[used] * FINE) / FINE)
    mat = part.mat[used].copy()
    mat[:, 0] = NUMBER[mat[:, 0]]
    blocks.put('mat', mat)
    blocks.put('joints', k[used])
    blocks.put('weights', shares(w[used]))
    i = blocks.put('index', t.reshape(-1, 1))
    return dict(v=[v, len(used)], i=[i, t.size], glass=int(glass.sum()) * 3)


#: Whom a recipe can stand for if it is not one of the regulars: src/data/kinds.ts.
KINDS = ('commuter', 'pensioner', 'parent', 'schoolchild')


def make(job):
    """One piece in one version; the cache keeps it for the main run."""
    recipe, which, far = job
    return len(orders(load(recipe))[which].make(far))


# --- clips ------------------------------------------------------------------------------------------------

def put_clip(blocks, clip):
    """Turns against the parent, joint after joint, as differences from frame to frame: they are small, so they pack well.
    A joint that keeps still has one row. `tracks`: where the rows of a joint begin, or minus that minus one if it has only one.
    `root`: where the body goes meanwhile, counted from the first frame: metres to its left and forwards, and radians."""
    q = to_quat(clip.local)
    q *= np.where(q[:1, :, 3:] < 0, -1, 1)
    for f in range(1, len(q)):          # neighbours on the same side of the sphere
        q[f] *= np.where(np.sum(q[f] * q[f - 1], 1, keepdims=True) < 0, -1, 1)
    q = np.clip(np.round(q * 32767 / TURN), -MOST, MOST).astype(int) * TURN
    tracks = []
    for j in range(q.shape[1]):
        row = q[:, j]
        if np.abs(row - row[0]).max() <= TURN:
            tracks.append(-1 - blocks.put('turns', row[:1]))
        else:
            tracks.append(blocks.put('turns', np.concatenate([row[:1], np.diff(row, axis=0)])))
    meta = {k: v for k, v in clip.meta.items() if k != 'fps'}
    if clip.root is not None:
        meta['root'] = blocks.put('roots', np.round(clip.root * [1, 1, np.pi / 180] * GRID) / GRID)
    return dict(tracks=tracks, hips=blocks.put('hips', np.round(clip.pelvis * GRID) / GRID), **meta)


# --- people -----------------------------------------------------------------------------------------------

def put_body(blocks, person):
    """Per joint: scale (3), place in the rest pose (3), habitual lean (4), turn of its own (4). In the order of the joints."""
    own = np.broadcast_to(np.eye(3), (len(RIG), 3, 3)).copy()
    for name, turn in brows(person.resting).items():
        own[RIG[name]] = turn
    return blocks.put('bodies', np.concatenate([person.build.scale, person.build.at, to_quat(leans(person.posture)), to_quat(own)], 1)) // len(RIG)


def sizes(person):
    """Height of the head and of the eyes when somebody stands in their usual posture. A hat does not count, but the head
    below it does, though its skin is left out."""
    world = np.broadcast_to(RIG.frame, (len(RIG), 3, 3))
    shape = person.shape(world, RIG.at[0])
    floor = person_floor(person)
    v, part = next((v, p) for name, p, _, v, _ in shape if name == 'head')
    eye = part.mat[:, 0] == MATERIALS.index('eye')
    head = person.build.matrices(stoop(person.posture, world)[None], RIG.at[:1])[0][RIG['head']]
    tops = [float(v[:, 1].max()) for name, _, _, v, _ in shape if name in ('head', 'hair', 'hair_bare')]
    top = max(tops + ([head[1] @ [0, person.head.y(1.0), -0.012, 1]] if person.recipe.get('hat') else []))
    return round(top - floor, 2), round(float(v[eye, 1].mean()) - floor, 2)


def check(recipe, height, eyes):
    """What the game reads without a pack has to be true."""
    wrong = []
    for name, is_ in (('height', height), ('eyes', eyes)):
        if abs(recipe.get(name, 0) - is_) > 0.011:
            wrong.append(f'"{name}": {is_}')
    shocks = [{'inks': [q[k] for k in ('ink', 'second') if k in q]} for q in (recipe.get('hair'), recipe.get('beard')) if q]
    for w in recipe['wear'] + recipe.get('items', []) + shocks + ([recipe['hat']] if recipe.get('hat') else []):
        wrong += [f'no ink "{x}"' for x in w['inks'] if x and x not in INKS]
        if w.get('pattern') and w['pattern'] not in TABLE:
            wrong.append(f'no material "{w["pattern"]}"')
    for kind in ('idle', 'walk'):
        if recipe[kind] not in acts.CLIPS:
            wrong.append(f'no clip "{recipe[kind]}"')
    # Eyes are the darkest point of a face. An iris that is lighter than that is a rare gift, for somebody known for it.
    iris, skin = (float(linear(x) @ [0.2126, 0.7152, 0.0722]) for x in (recipe.get('iris', 'cocoa'), recipe['skin']))
    if iris > max(0.02, 0.65 * skin) and skin < 0.5:
        wrong.append(f'the iris is a lamp in a face of {recipe["skin"]}')
    if iris > 0.10 and 'kind' in recipe:
        wrong.append('a light iris on a stranger')
    if 'kind' in recipe and recipe['kind'] not in KINDS:
        wrong.append(f'no kind "{recipe["kind"]}" (there are {", ".join(KINDS)})')
    return [f'{recipe["id"]}.json: {x}' for x in wrong]


def varied(recipe, names):
    """What `vary` changes, as the game wants it: for each row of the recipe the choices, the recipe itself first, and for
    each choice the parts that look different, by their place in `names`: with their inks, with null if they stay at home,
    with true if they are put on; and behind the inks another cloth, if it changes."""
    looks = {o.name: o for o in orders(recipe)}
    rows, wrong, moved = [], [], {}
    for row, choices in enumerate(recipe.get('vary', [])):
        rows.append([[]])
        for change in choices:
            other = {o.name: o for o in orders(changed(recipe, change))}
            rows[-1].append([])
            for place, n in enumerate(names):
                was, is_ = looks[n], other[n]
                if is_.worn != was.worn:
                    rows[-1][-1].append([place, True if is_.worn else None])
                    if moved.setdefault(n, row) != row:
                        wrong.append(f'{recipe["id"]}.json: two rows say whether the {n} is worn')
                if is_.look.pattern != was.look.pattern:
                    rows[-1][-1].append([place, is_.look.inks, is_.look.pattern])
                elif is_.look.inks != was.look.inks:
                    rows[-1][-1].append([place, is_.look.inks])
            wrong += [f'{recipe["id"]}.json: no ink "{x}"' for o in other.values() for x in o.look.inks if x and x not in INKS]
            wrong += [f'{recipe["id"]}.json: no material "{o.look.pattern}"' for o in other.values() if o.look.pattern and o.look.pattern not in TABLE]
    return rows, wrong


def most(meshes, parts, rows):
    """The triangles of somebody, near and far, in whatever they may have on."""
    out = [0, 0]
    for choice in product(*rows):
        worn = {place: not p.get('off') for place, p in enumerate(parts)}
        worn.update({place: how is True for change in choice for place, how, *_ in change if how in (None, True)})
        for far in (0, 1):
            out[far] = max(out[far], sum(meshes[p['shape']]['lods'][far]['i'][1] // 3 for place, p in enumerate(parts) if worn[place]))
    return out


def put_person(blocks, meshes, name):
    recipe = load(name)
    name = recipe['id']
    near = Person(recipe)
    parts = []
    for o in orders(recipe):
        shape = f'{name}.{o.name}' if o.own else f'{o.name}.{o.key}'
        if shape not in meshes:
            made = [o.make(far) for far in (False, True)]
            if not any(map(len, made)):
                continue                        # all of the hair is under a scarf
            meshes[shape] = dict(bounds=BOUNDS, lods=[put_part(blocks, p, far) for far, p in enumerate(made)])
        parts.append(dict(part=o.name, shape=shape, inks=o.look.inks, **({'pattern': o.look.pattern} if o.look.pattern else {}), **({} if o.worn else {'off': True})))
    recipe = near.recipe
    height, eyes = sizes(near)
    about = dict(name=recipe['name'], row=put_body(blocks, near), floor=round(person_floor(near), 5), height=height, eyes=eyes,
                 shut=round(near.head.shut, 4), mouth=recipe.get('mouth', 'rest'), idle=recipe['idle'], walk=recipe['walk'], parts=parts)
    wrong = check(recipe, height, eyes)
    for key in ('kind', 'held'):
        if key in recipe:
            about[key] = recipe[key]
    if 'vary' in recipe:
        about['vary'], bad = varied(recipe, [p['part'] for p in parts])
        wrong += bad
    count = most(meshes, parts, about.get('vary', []))
    if count[0] > NEAR or count[1] > FAR:
        wrong.append(f'{name}: {count[0]} triangles near (at most {NEAR}), {count[1]} far (at most {FAR})')
    return about, count, wrong, near


def rig_meta():
    q = to_quat(RIG.frame)
    r = lambda a: [round(float(x), 5) + 0.0 for x in a]
    return dict(joints=RIG.all, parents=RIG.parent.tolist(), at=[r(p) for p in RIG.at], frames=[r(x) for x in q], helpers=[[int(i), int(j)] for _, i, j in RIG.helpers],
                core=RIG.core, sockets={n: dict(joint=int(j), at=r(p)) for n, (j, p) in RIG.sockets.items()})


# --- proofs -----------------------------------------------------------------------------------------------

#: Moments that a test compares with what the game makes of the pack: (clip, frame, how far the place reached for is moved).
MOMENTS = [('walk_easy', 11, (0, 0, 0)), ('reach_low', 33, (0, 0, 0)), ('reach_high', 23, (0.05, -0.08, 0.03)), ('carton_walk', 7, (0, 0, 0)), ('pay', 40, (0, 0, 0)), ('laugh', 30, (0, 0, 0)),
           ('idle_behind', 100, (0, 0, 0)), ('sweep', 10, (0, 0, 0))]


def proofs(people):
    """Where some points of the body are, computed here with the arithmetic of the workshop."""
    out = []
    for name, person in people.items():
        for clip, f, shift in MOMENTS:
            c = acts.make(clip)
            own = fit(person, c, shift)
            m = person.build.matrices(own.world[f][None], own.pelvis[f][None])[0]
            m = np.round(m, 5) - np.array([[0, 0, 0, 0], [0, 0, 0, round(person_floor(person), 5)], [0, 0, 0, 0]])
            out.append(dict(person=name, clip=clip, frame=f, shift=shift, matrices=[[round(float(x), 5) + 0.0 for x in q.ravel()] for q in m]))
    return out


def main():
    ask = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ask.add_argument('--only', help='names or paths of recipes, with commas')
    ask.add_argument('--out', default=os.path.join(ROOT, 'public', 'packs', 'people.wasm'))
    ask.add_argument('--jobs', type=int, default=3)
    a = ask.parse_args()
    names = a.only.split(',') if a.only else everybody()

    jobs = {}
    for name in names:
        for which, o in enumerate(orders(load(name))):
            for far in (False, True):
                jobs.setdefault((name if o.own else '', o.name, o.key, far), (name, which, far))
    if a.jobs > 1:
        with Pool(a.jobs) as pool:
            for _ in pool.imap_unordered(make, jobs.values()):
                pass

    blocks, meshes, wrong = Blocks(), {}, []
    about, people = {}, {}
    for name in names:
        one, (near, far), bad, person = put_person(blocks, meshes, name)
        name = person.recipe['id']
        about[name], people[name] = one, person
        wrong += bad
        print(f'{name:14} near {near:5}  far {far:5}  {about[name]["height"]} m, eyes at {about[name]["eyes"]} m')
    clips = {name: put_clip(blocks, acts.make(name)) for name in acts.CLIPS}
    if wrong:
        sys.exit('\n'.join(['Not written:'] + wrong))
    size = write_pack(a.out, 'people', 'people', blocks.all(), dict(meshes=meshes, rig=rig_meta(), fps=FPS, mouths=CELLS, clips=clips, people=about))
    if not a.only:
        with open(os.path.join(ROOT, 'tests', 'art', 'people.json'), 'w') as f:
            json.dump(proofs(dict(list(people.items())[:2])), f, separators=(',', ':'))
            f.write('\n')
    print(f'{len(names)} people, {len(meshes)} parts, {len(clips)} clips: {size / 1e6:.2f} MB')


if __name__ == '__main__':
    main()
