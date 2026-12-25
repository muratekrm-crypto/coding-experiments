"""From a recipe to a person: head, hair, hands, garments and items as parts, plus the build that stretches them."""
import copy
import hashlib
import inspect
import json
import os

import numpy as np

import belongings
import body
import hair as hairdresser
import hands
import headwear
import items
import gowns
import knitwear
import outdoors
import wardrobe
import weights
import workwear
import wound
from cache import by_word, remember
from cloth import GAME, MATERIALS, Part, is_far, join, level, sunk
from head import head_of
from rig import SPECS, Build
from rot import euler, rx, rz


def load(name):
    """A recipe by its file name; that name is what the game calls the look of a person. `commuter_cape#2,1` has the second
    and the first choice of the two rows of `vary`. To try something out: the path of any other file that ends in .json."""
    name, _, choices = name.partition('#')
    path = name if name.endswith('.json') else os.path.join(SPECS, name + '.json')
    r = {**json.load(open(path)), 'id': os.path.basename(path)[:-5]}
    for row, choice in zip(r.get('vary', []), choices.split(',') if choices else []):
        r = changed(r, row[int(choice) - 1]) if int(choice) else r
    if choices:
        r['name'] += f' #{choices}'
    return r


def shaped(r):
    """A recipe whose build and posture are written out: those of its `base`, with its own numbers in place of the common ones,
    and arms that make room for what is worn."""
    own = r.get('build', {})
    base = json.load(open(os.path.join(SPECS, 'builds.json')))[own['base']] if 'base' in own else {}
    posture = {**base.get('posture', {}), **r.get('posture', {})}
    off = max([wardrobe.OFF.get(w['part'], 0) for w in r['wear']], default=0)
    if off:
        for side, m in (('l', 1), ('r', -1)):
            arm = f'upperarm_{side}'
            if side == 'l' or arm in posture:           # the right side follows the left
                bend, turn, lean = posture.get(arm, (0, 0, 0))
                posture[arm] = [bend, turn, lean + m * off]
    return {**r, 'build': {'scale': {**base.get('scale', {}), **own.get('scale', {})}}, 'posture': posture}


def changed(r, change):
    """A recipe with one choice of its `vary`: what each part named there looks like instead. A list are other inks; null
    leaves the part at home, true puts on one that is `"worn": false`; {"inks": …, "pattern": …} changes the cloth too.
    `hair` is an ink, or two of them, for hair, brows and beard."""
    r = copy.deepcopy(r)
    for name, how in change.items():
        if name == 'hair':
            first, *more = [how] if isinstance(how, str) else how
            r['brows'] = more[-1] if more and 'second' not in r['hair'] else first
            for q in (r['hair'], r.get('beard')):
                if q:
                    q.update({k: ink for k, ink in zip(('ink', 'second'), (first, *more)) if k in q})
            continue
        w = r['hat'] if name == 'hat' else next(w for w in r['wear'] + r.get('items', []) if w['part'] == name)
        w.update({'worn': bool(how)} if how is None or how is True else how if isinstance(how, dict) else {'inks': how})
    return r


def may_go(r):
    """Whether the hat comes off or goes on in one of the choices: then the head needs hair for both."""
    hat = r.get('hat')
    return bool(hat) and (hat.get('worn') is False or any('hat' in c and (c['hat'] is None or c['hat'] is True) for row in r.get('vary', []) for c in row))


def _head_skin(numbers, triangles, throat, hidden, hat=None):
    """hidden: style and numbers of hair that covers the skull; hat: the same of something worn on top."""
    h = head_of(numbers)
    over = [f for f in (hidden and _scalp(numbers, hidden), hat and _covers(numbers, hat)) if f]
    p = h.skin(triangles, throat, hide=(lambda q: np.min([f(q) for f in over], axis=0)) if over else None, pieces=2 if hat else 1)
    n = p.n
    mid = (p.mark & 1) > 0
    p.v[mid, 0] = 0
    q = Part(p.v, p.t, h.calm(p.v, n), np.stack([h.warmth(p.v), p.v[:, 1]], 1), 'skin', 1)
    from cloth import shade
    q.open = shade(h.volume, q.v, n)
    q.w = head_weights(h, q.v)
    q = q.mirrored()
    q.v = h.crooked(q.v)
    return q


def _scalp(numbers, hidden):
    style, more = hidden
    return remember_volume(numbers, style, more)


@by_word
def hatter(kind):
    """The function that makes something for the head."""
    return next(getattr(room, kind) for room in (headwear, wound) if hasattr(room, kind))


def _covers(numbers, hat):
    kind, more = hat
    return hatter(kind)(head_of(numbers), None, **more)


def _by(fn, hidden=None, hat=None):
    """The code that makes something for a head with this hair and this hat, for the cache."""
    return fn, *([hairdresser.maker(hidden[0])] if hidden else []), *([hatter(hat[0])] if hat else [])


_volumes = {}


def remember_volume(numbers, style, more):
    key = repr((sorted(numbers.items()), style, sorted(more.items())))
    if key not in _volumes:
        _volumes[key] = hairdresser.volume_of(head_of(numbers), style, **more)
    return _volumes[key]


def head_weights(h, v):
    """What belongs to the skull moves with the skull, neck and chest follow the common field, the chin follows the jaw."""
    from volume import ramp
    J = weights.J
    w = weights.field(v)
    own = np.maximum(1 - ramp(h.base(v), 0.010, 0.045), ramp(v[:, 1], h.y(0.24), h.y(0.38)))
    own = np.maximum(own, ramp(v[:, 1], h.y(0.14), h.y(0.22)) * ramp(v[:, 2], 0.050, 0.085))      # and the nose, however far it is from the skull
    own *= ramp(v[:, 1] + 0.34 * (v[:, 2] + 0.020), 1.376, 1.412)      # what a collar holds stays in the collar
    w[:, J['neck']] += w[:, J['head']]
    w[:, J['head']] = 0
    w *= (1 - own)[:, None]
    w[:, J['head']] = own
    jaw = (1 - ramp(v[:, 1], h.y(0.13), h.y(0.30))) * ramp(v[:, 2], 0.015, 0.060) * ramp(v[:, 1], h.y(-0.16), h.y(-0.02))
    take = w[:, J['head']] * np.clip(jaw, 0, 1)
    w[:, J['head']] -= take
    w[:, J['jaw']] += take
    return w


def _face(numbers, hat=None, ears=True):
    """Eyes, lids, brows and ears of one side with their twins. Ears under a scarf or under long hair are left out."""
    h, far = head_of(numbers), is_far()
    parts = []
    J = weights.J

    def fixed(v, t, n, mat, slot, joint, uv=None, flags=0):
        p = Part(v, t, n, uv, mat, slot, flags=flags).hold(joint)
        return p
    if ears and (not hat or _covers(numbers, hat).beyond(h.ear_at[None])[0] > 0):
        v, t, n, openness = h.ear(6 if far else 12)
        a = fixed(v, t, n, 'skin', 1, 'head', np.stack([h.warmth(v), v[:, 1]], 1))
        a.open[:] = openness
        parts += [a, a.flipped()]
    v, t, n, ring = h.eye(7 if far else 12, not far)
    e = fixed(v, t, n, 'eye', 0, 'head')
    e.mat[np.unique(t[ring == 1]), 1] = 3
    parts += [e, e.flipped()]
    if not far:
        parts += [fixed(*h.spark(side), 'paper', 0, 'head') for side in (1, -1)]
    v, t, n, openness, closed, lashes = h.lid(6 if far else 8)
    l = fixed(v, t, n, 'skin', 1, 'lid_l', np.stack([h.warmth(closed) + 0.04, v[:, 1]], 1))
    l.open[:] = openness
    if lashes.any():
        l.mat[np.unique(t[lashes])] = [MATERIALS.index('rubber'), 0, 0, 0]
    parts += [l, l.flipped()]
    if not far:
        v, t, n, openness = h.fold()
        f = fixed(v, t, n, 'skin', 1, 'head', np.stack([h.warmth(v), v[:, 1]], 1))
        f.open[:] = openness
        parts += [f, f.flipped()]
    v, t, n = h.brow(4 if far else 5)
    b = fixed(v, t, n, 'hair', 2, 'brow_l', np.stack([v[:, 1], v[:, 0]], 1))
    parts += [b, b.flipped()]
    return join(*parts)


def _mouth(numbers, triangles, throat, hidden, hat=None):
    """The patch that carries the drawn mouth. It takes shade, warmth and joints from the skin it lies on, so that nobody
    sees where it ends. Its first coordinates belong to the drawing, so the warmth goes where others keep their edge."""
    skin = remember(_head_skin, numbers, triangles, throat, hidden, *([hat] if hat else []), code=_by(_head_skin, hidden, hat), tag='far' if is_far() else '')
    h = head_of(numbers)
    v, t, uv, under, share = h.mouth(h.even(skin.v), skin.t, *((3, 3, 0.0025) if is_far() else (6, 5)))
    take = lambda x: np.einsum('pk,pk...->p...', share, x[skin.t[under]])
    n = take(skin.n)
    m = Part(h.crooked(v), t, n / np.linalg.norm(n, axis=1, keepdims=True), uv, 'mouth', 1, w=take(skin.w), open=take(skin.open))
    m.mat[:, 2] = np.round(np.clip(take(skin.uv[:, 0]), 0, 1) * 255)
    return m


def _hair(numbers, style, fine, more, hat=None):
    with hairdresser.below(hat and _covers(numbers, hat)):
        return hairdresser.maker(style)(head_of(numbers), fine, **more)


def _hat(numbers, kind, fine, more):
    return hatter(kind)(head_of(numbers), fine, **more)


def _beard(numbers, style, fine, more):
    h = head_of(numbers)
    if style not in hairdresser.BEARDS:
        p = hairdresser.moustache(h, fine, kind=style, **more)
    else:
        p = hairdresser.beard(h, fine, kind=style, **more)
        p.w = head_weights(h, p.v)          # it goes with the chin when somebody talks
    p.v = h.crooked(p.v)
    return p


def _hands(bare):
    v, t, n, w = (hands.light if is_far() else hands.left)(bare)
    from cloth import shade
    p = Part(v, t, n, np.stack([hands.warmth(v), v[:, 1]], 1), 'skin', 1, w=w)
    return p.mirrored(weld=False)


def maker(kind):
    """The function that makes something people carry with them."""
    return next(getattr(room, kind) for room in (items, belongings) if hasattr(room, kind))


def _item(numbers, kind, more, holds):
    """`head`, `bun` and `plaits` among the arguments of an item are those of the person."""
    make = maker(kind)
    given = dict(head=numbers and head_of(numbers), **(holds or {}))
    return make(**{k: given[k] for k in inspect.signature(make).parameters if k in given}, **more)


def tailor(kind):
    """The function that makes a garment."""
    return next(getattr(room, kind) for room in (wardrobe, knitwear, outdoors, gowns, workwear) if hasattr(room, kind))


def _garment(kind, fine, more):
    return tailor(kind)(**more, **({'fine': fine} if fine else {}))


class Look:
    """What a part is painted with."""

    def __init__(self, inks=(), pattern=None):
        self.inks, self.pattern = list(inks), pattern


#: Share of its triangles that a piece keeps for people far away.
LIGHT = dict(head=0.30, mouth=0.30, hair=0.42, hair_bare=0.42, beard=0.45, hat=0.50, shoe=0.30, boot=0.30, apron=0.40)
CLOTHES = 0.44


class Order:
    """One piece of a person before it is made: who makes it, from which numbers, and how it is painted.
    Two people who order the same share it."""

    def __init__(self, name, look, *steps, own=False, worn=True):
        """steps: (function, arguments, code that does the work). A `Fine` among the arguments is a number of triangles.
        worn: False for what is in the wardrobe, until a choice of `vary` puts it on."""
        self.name, self.look, self.steps, self.own, self.worn = name, look, steps, own, worn

    def make(self, far=False):
        with level(far):
            parts = []
            for fn, args, code in self.steps:
                args = [x.of(LIGHT.get(self.name, CLOTHES) if far else 1.0) if isinstance(x, Fine) else x for x in args]
                p = remember(fn, *args, code=code, tag='far' if far else '')
                parts.append(sunk(p) if far and fn is not _face else p)         # eyes and brows would become too small
        return mend(join(*parts))

    @property
    def key(self):
        """The same for the same piece, in every run."""
        text = json.dumps([[fn.__name__, args] for fn, args, _ in self.steps], sort_keys=True, default=lambda x: getattr(x, 'n', None) or np.asarray(x).round(5).tolist())
        return hashlib.sha256(text.encode()).hexdigest()[:4]


class Fine:
    def __init__(self, n):
        self.n = n

    def of(self, share):
        return round(self.n * share)


def _shock(r):
    """Hair of one ink, or streaked with a second one. Tight curls are felt: strands or stitches would make a cap of them."""
    return Look([r['ink'], r['second']], 'hair_streaks') if 'second' in r else Look([r['ink']], 'felt' if r['style'] == 'cloud' else None)


def orders(r):
    """The pieces of a recipe, from the skin outwards."""
    num, wear, hs = r['head'], wardrobe.beneath(r.get('wear', [])), r.get('hair')
    throat, bare = wardrobe.leaves(wear)
    face = [num, Fine(r.get('fine', 1300)), r.get('throat', throat)]
    more = (hs or {}).get('with', {})
    hidden = (hs['style'], more) if hs and hs['style'] in hairdresser.COVERS else None
    hat = r.get('hat')
    cover = [hat['part'], hat.get('with', {})] if hat else None
    bares = may_go(r)
    if bares and _covers(num, cover).beyond(head_of(num).ear_at[None])[0] <= 0:
        raise ValueError(f'{r.get("id")}: nobody takes off a {hat["part"]} that covers the ears')
    # A hat that may be left at home sits on a whole head.
    below = None if bares else cover
    under = [below] if below else []
    long = bool(hs and hs['style'] in hairdresser.OVER_EARS)
    skin = r['skin']
    brows = r.get('brows', hs['ink'] if hs else 'soot')
    out = [Order('head', Look([skin, brows, r.get('iris', 'cocoa')]), (_head_skin, [*face, hidden, *under], _by(_head_skin, hidden, below)),
                 (_face, [num, *(under or [None] * long), *[False] * long], _by(_face, None, below)), own=True),
           Order('mouth', Look([skin]), (_mouth, [*face, hidden, *under], _by(_mouth, hidden, below)), own=True),
           Order('hands', Look([skin]), (_hands, [r.get('bare', bare)], None))]
    holds = None
    if hs:
        on = bool(hat) and hat.get('worn', True)
        args = [num, hs['style'], Fine(hs.get('fine', 600)), more]
        if hat:
            out.append(Order('hair', _shock(hs), (_hair, [*args, cover], _by(_hair, [hs['style']], cover)), own=True, worn=on))
        if bares or not hat:
            args = [*args[:3], {**more, **hs.get('bare', {})}] if hat else args
            out.append(Order('hair_bare' if hat else 'hair', _shock(hs), (_hair, args, _by(_hair, [hs['style']])), own=True, worn=not on))
        holds = getattr(hairdresser.volume_of(head_of(num), hs['style'], **more), 'holds', None)
    if r.get('beard'):
        q = r['beard']
        out.append(Order('beard', _shock(q), (_beard, [num, q['style'], Fine(q.get('fine', 150)), q.get('with', {})], None), own=True))
    for w in wear:
        make = tailor(w['part'])
        usual = inspect.signature(make).parameters.get('fine')
        fine = usual and Fine(w.get('fine', usual.default))
        inks = [skin, *w['inks']] if w['part'] == 'legs' else w['inks']
        out.append(Order(w['part'], Look(inks, w.get('pattern')), (_garment, [w['part'], fine, w.get('with', {})], make), worn=w.get('worn', True)))
    if hat:
        fine = Fine(hat.get('fine', inspect.signature(hatter(hat['part'])).parameters['fine'].default))
        out.append(Order('hat', Look(hat['inks'], hat.get('pattern')), (_hat, [num, hat['part'], fine, hat.get('with', {})], _by(_hat, None, cover)), own=True, worn=hat.get('worn', True)))
    for w in r.get('items', []):
        make = maker(w['part'])
        fits = bool({'head', 'bun', 'plaits'} & set(inspect.signature(make).parameters))        # made for this head alone
        out.append(Order(w['part'], Look(w['inks'], w.get('pattern')), (_item, [num if fits else None, w['part'], w.get('with', {}), holds if fits else None], make), own=fits, worn=w.get('worn', True)))
    return out


class Person:
    def __init__(self, recipe, far=False):
        """far: the light version."""
        r = self.recipe = shaped(recipe if isinstance(recipe, dict) else load(recipe))
        for w in r.get('items', []):
            if w['part'] in belongings.HELD:        # the game puts it into the hand or under the arm
                usual = inspect.signature(maker(w['part'])).parameters
                r['held'] = dict(part=w['part'], long=w.get('with', {}).get('long', usual['long'].default if 'long' in usual else 0))
        self.head = head_of(r['head'])
        b = r.get('build', {})
        self.build = Build(body.RIG, b.get('scale'), self.head.pivots())
        for j in ('jaw', 'lid_l', 'lid_r', 'brow_l', 'brow_r'):
            self.build.scale[body.RIG[j]] = self.build.scale[body.RIG['head']]
        self.posture = r.get('posture', {})
        self.resting = r.get('resting', {})
        self.lids = None                # what the clip says, or for all it says: 0 as they hang, 1 closed
        self.parts = []
        for o in orders(r):
            p = o.make(far) if o.worn else ()
            if len(p):
                self.parts.append((o.name, p, o.look) + weights.pack(weights.fold(p.w) if far else p.w))

    def triangles(self):
        return {n: len(p.t) for n, p, _, _, _ in self.parts}

    def settled(self, world):
        """The turns of a clip with the posture and the resting face of this person."""
        return shut(express(self.resting, stoop(self.posture, world)), self.resting, self.head.shut, self.lids)

    def shape(self, world, pelvis):
        """All parts posed: (name, part, look, points, normals)."""
        from rig import deform
        world = self.settled(world)
        m = self.build.matrices(world[None], np.asarray(pelvis, float)[None])[0]
        out = []
        for name, p, look, k, w in self.parts:
            v, n = deform(m, p.v, p.n, k, w)
            out.append((name, p, look, v, n))
        return out


def mend(part):
    """Turns the few triangles that look the other way than their normals, and drops those without area."""
    a = part.v[part.t]
    c = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0])
    size = np.linalg.norm(c, axis=1)
    back = np.sum(c * part.n[part.t].mean(1), 1) < 0
    part.t = np.where(back[:, None], part.t[:, ::-1], part.t)[size > 2e-9]
    return part


def leans(posture):
    """The habitual posture of a person: a turn per joint, put before the rotation of any clip (person's axes). Turns of
    the back are passed on upwards; arms and legs begin anew, so arms go on hanging as they were."""
    rig = body.RIG
    out = np.broadcast_to(np.eye(3), (len(rig), 3, 3)).copy()
    for i, n in enumerate(rig.names):
        p = rig.parent[i]
        if p >= 0 and not n.startswith(('upperarm', 'thigh', 'calf', 'foot', 'skirt')):
            out[i] = out[p]
        if n in posture:
            out[i] = out[i] @ euler(*posture[n])
        elif n.endswith('_r') and n[:-2] + '_l' in posture:
            out[i] = out[i] @ euler(*(np.array(posture[n[:-2] + '_l']) * [1, -1, -1]))
    return out


def stoop(posture, world):
    return leans(posture) @ world if posture else world


def brows(resting):
    """The resting face: how much each brow is lifted and how far its inner end rises (below 0 it sinks: a scowl), how far each upper lid hangs (degrees), as a turn in
    the axes of the head."""
    return {**{f'brow_{s}': rz(-m * frown) @ rx(-lift) for s, m in (('l', 1), ('r', -1)) for lift, frown in [resting.get(f'brow_{s}', (0, 0))]},
            **{f'lid_{s}': rx(resting.get(f'lid_{s}', 0)) for s in 'lr'}}


def express(resting, world):
    if not resting:
        return world
    out = world.copy()
    for name, turn in brows(resting).items():
        i = body.RIG[name]
        out[..., i, :, :] = world[..., i, :, :] @ turn
    return out


#: Degrees from open to closed as clips have it. Lids that only sink a little do so on every face alike; from a share of
#: SINKS on they go down all the way, which is farther for wide eyes. `closeLid` in src/render/people/puppet.ts does the same.
LID, SINKS = 62.0, 0.55


def shut(world, resting, far, lids=None):
    """Closes the lids of somebody whose lids turn `far` radians until they are closed."""
    out = world.copy()
    for s in 'lr':
        i, hangs = body.RIG[f'lid_{s}'], np.radians(resting.get(f'lid_{s}', 0))
        head = world[..., body.RIG['head'], :, :]
        own = np.swapaxes(head, -1, -2) @ world[..., i, :, :]
        part = (np.arctan2(own[..., 2, 1], own[..., 1, 1]) - hangs) / np.radians(LID) if lids is None else np.full(own.shape[:-2], float(lids))
        more = np.clip((part - SINKS) / (1 - SINKS), 0, 1)
        turn = hangs + np.minimum(part, 1) * np.radians(LID) + (far - hangs - np.radians(LID)) * more * more * (3 - 2 * more)
        out[..., i, :, :] = head @ np.stack([rx(np.degrees(a)) for a in np.ravel(turn)]).reshape(own.shape)
    return out


def standing(**more):
    """A plain standing pose, hands relaxed."""
    from rig import local_to_world
    rig = body.RIG
    l = np.broadcast_to(np.eye(3), (len(rig), 3, 3)).copy()
    pose = dict(upperarm_l=(4, 0, 7), lowerarm_l=(-16, 0, 0), hand_l=(-4, -18, 0), fingers_01_l=(0, 0, -14), fingers_02_l=(0, 0, -20), thumb_l=(4, 0, -8), foot_l=(0, 9, 0), thigh_l=(0, 0, 1.2))
    pose.update(more)
    for n, e in pose.items():
        l[rig[n]] = euler(*e)
        t = n[:-2] + '_r'
        if n.endswith('_l') and t not in more:
            l[rig[t]] = euler(e[0], -e[1], -e[2])
    return local_to_world(rig, l), rig.at[0].copy()


def ground(shape):
    return min(float(v[:, 1].min()) for n, _, _, v, _ in shape if n in ('shoe', 'boot'))


def paint(stage, shape, at=(0, 0, 0), mouth='rest', turn=0.0):
    """Puts a posed person on the stage."""
    import mouth as drawn
    from look import TABLE, linear
    from rot import ry
    m = ry(turn)
    at = np.asarray(at, float)
    for name, p, look, v, n in shape:
        v, n = v @ m.T + at, n @ m.T
        ink = lambda k: look.inks[min(max(k - 1, 0), len(look.inks) - 1)] if look.inks else 'oat'
        kinds = np.unique(p.mat[:, [0, 1, 3]], axis=0)
        for mk, slot, flags in kinds:
            on = (p.mat[:, 0] == mk) & (p.mat[:, 1] == slot) & (p.mat[:, 3] == flags)
            t = p.t[on[p.t[:, 0]]]
            if not len(t):
                continue
            used = np.unique(t)
            new = np.full(len(p.v), -1)
            new[used] = np.arange(len(used))
            a, b, c, uv, op = new[t], v[used], n[used], p.uv[used], p.open[used]
            kind = MATERIALS[mk]
            if kind == 'skin':
                w = np.clip(uv[:, :1], 0, 1)
                own = linear(ink(slot))
                col = own * (1 - 0.62 * w) + own[[0, 1, 1]] * [1, 0.4, 0.25] * 0.62 * w           # `blood` in src/render/look/skin.ts
                stage.add(name, b, a, c, colour=col * (0.55 + 0.45 * op[:, None]), rough=0.55)
            elif kind == 'eye':
                own = ink(slot) if slot else 'ink'
                stage.gloss('eye' + own, own, 0.08, 0.6)
                stage.add(name, b, a, c, material=stage.mats['eye' + own])
            elif kind == 'glass':
                stage.add(name, b, a, c, material=stage.glass())
            elif kind == 'mouth':
                stage.add(name, b, a, c, material=stage.decal('m' + mouth + ink(1), *drawn.painted(drawn.draw(mouth), linear(ink(1)), linear('coral'))), uv=uv)
            elif kind == 'metal':
                stage.gloss('metal' + ink(slot), ink(slot), 0.3, 1.0)
                stage.add(name, b, a, c, material=stage.mats['metal' + ink(slot)])
            else:
                cloth = look.pattern if look.pattern and slot == 1 else GAME[kind]
                stage.add(name, b, a, c, material=stage.fabric(cloth, ink(slot) if slot else TABLE[cloth]['ink'], ink(2)), uv=uv, colour=np.repeat(0.5 + 0.5 * op[:, None], 3, 1))
