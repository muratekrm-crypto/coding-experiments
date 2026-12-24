"""Sabri Usta on his stool, for the one-bolt build: the body, hands and clothes of `sabri_first`, which move by named
poses, with the face he has now (`sabri.py`). When the first level is rebuilt on the puppet kit, this pack and
`sabri_first` go.

The pack stands on the floor under his stool and looks towards -Z. The mouths are whole pieces: the one in use sits
in his face, the others are turned away inside the head, so a pose alone can change them. The colours of his skin
lie in the channel for oil, as everywhere in the kit; `puppet-skin.ts` makes colours of them.
"""
import numpy as np

from hands.sculpt import CM, egg, pick
from lib import Pack, Shape, Skeleton, join
from lib.finish import bake_points
from people import sabri
from people import sabri_clothes as wear
from people import sabri_first as first
from people.kit import hair
from people.kit.frame import ATLAS, SIDES, hold
from people.kit.person import _bare, _facing, _into_the_collar
from people.kit.skin import evened, grain, knuckles, softened
from people.sabri_moods import _gaze, steady

PACK = 'sabri_sits'
LIMIT = 40_000

HEAD = 1.24
LOOK = first.LOOK
MOUTHS = ('closed', 'open', 'half', 'pressed')
AWAY = 100                                                       # degrees that a spare mouth is turned away
FACE = sabri.FACE


def head_place(p) -> np.ndarray:
    """From the head's own centimetres to where he sits."""
    return (np.asarray(p, float) - ATLAS) * HEAD @ LOOK.T + wear.SKULL


def in_face(shape: Shape) -> Shape:
    return shape.transform(LOOK * HEAD, (wear.SKULL - LOOK @ ATLAS * HEAD) * CM)


def pivot(head) -> np.ndarray:
    """What a mouth turns about when it is put away."""
    return np.array([0, head.line - 0.6, -5.4])


def skeleton(limbs, head) -> Skeleton:
    s = Skeleton('sabri', up=(0, 0, 1))                          # what is up to a spine is its back
    m = CM
    s.bone('hips', wear.HIPS * m, wear.WAIST * m)
    s.chain(['waist', 'back', 'chest'], [p * m for p in (wear.WAIST, wear.BACK, wear.CHEST, wear.NAPE)], 'hips')
    s.bone('neck', wear.NAPE * m, wear.SKULL * m, 'chest')
    up, back = LOOK @ [0, 1, 0], LOOK @ [0, 0, 1]

    def in_head(name, at, tall=2, parent='head', roll=0.0):
        """Stands upright in the face: x turns it down, y to his left, z tilts it."""
        way = LOOK @ first.rotation(z=roll) @ [0, 1, 0]
        s.bone(name, head_place(at) * m, (head_place(at) + way * tall) * m, parent, back)
    s.bone('head', wear.SKULL * m, (wear.SKULL + up * 16) * m, 'neck', back)
    in_head('jaw', (0, -3.2, 0.5), 3)
    for kind in MOUTHS:
        in_head(f'mouth_{kind}', pivot(head), 2, 'jaw')
    for k, w in SIDES.items():
        x, y, _ = head.eyes[k]
        in_head(f'eye_{k}', head.eyes[k])
        in_head(f'lid_{k}', head.eyes[k], roll=-w * FACE.slant)
        in_head(f'under_{k}', head.eyes[k], roll=-w * FACE.slant)
        in_head(f'brow_{k}', (x, y + 1.0, 0.0))
        in_head(f'cheek_{k}', (w * 4.2, -4.0, 0.0))
        in_head(f'ear_{k}', (w * (FACE.skull[0] - 0.6), 0.4, 1.6))
    for limb in limbs:
        k = limb.side
        inner = wear.SHOULDER[k] * [0.25, 1, 1] + [0, 2.5, 2.0]
        s.bone(f'shoulder_{k}', inner * m, wear.SHOULDER[k] * m, 'chest')
        s.bone(f'arm_{k}', wear.SHOULDER[k] * m, wear.ELBOW[k] * m, f'shoulder_{k}', limb.turn((0, 1, 0)))
        s.bone(f'fore_{k}', wear.ELBOW[k] * m, wear.WRIST[k] * m, f'arm_{k}', limb.turn((0, 1, 0)))
        for name, (a, b, up_, parent) in limb.hand.bones.items():
            if name != 'forearm':
                s.bone(first.ours(name, k), limb.place(a) * m, limb.place(b) * m, first.ours(parent, k), limb.turn(up_))
    return s


def moods(s: Skeleton, rim: np.ndarray, mouth: np.ndarray) -> None:
    """Degrees per bone, on top of how he was modelled. In face and spine x turns down or forward, y to his left, z tips
    towards his right; for an ear y turns the right one back and the left one forward. The ears are always there first."""
    # The scene asks for a third to three quarters of a smile or a doubt and never for all of it: so they are made too big.
    ears = lambda r, l: dict(ear_r=(-r * 5, r * 15, r * 5), ear_l=(-l * 5, -l * 15, -l * 5))
    swap = lambda kind: {f'mouth_{kind}': AWAY, 'mouth_closed': -AWAY}
    s.pose('calm', **_gaze(-9, 5), lid_r=-1, lid_l=-3, brow_r=-1, brow_l=-2, head=(0, 2, 0))
    s.pose('blink', lid_r=42, lid_l=47, under_r=-3, under_l=-3, brow_r=1.5, brow_l=1.5)
    # Eyes torn open, because they have to do it now, and the ears forward, because nobody has told them.
    s.pose('listening', **_gaze(-9, 1), lid_r=-9, lid_l=-12, **ears(1, 1), brow_r=(-5, 0, 3), brow_l=(-9, 0, -2), neck=(3, 2, 2), head=(-4, 5, 10))
    s.pose('doubting', **_gaze(-9, 15), lid_r=17, lid_l=-9, under_r=-19, under_l=-3, brow_r=(9, 0, -22), brow_l=(-17, 0, 4), cheek_r=-8, **ears(-0.9, 1.4), neck=(-2, -4, 0),
           head=(4, -15, -12), **swap('pressed'))
    s.pose('half_smile', **_gaze(-10, 7), lid_r=6, lid_l=5, under_r=-20, under_l=-22, brow_r=(-8, 0, 7), brow_l=(-11, 0, -7), cheek_r=-13, cheek_l=-16, **ears(0.9, 1.1), head=(-4, 2, 11), **swap('half'))
    s.pose('speaking', **_gaze(-9, 5), lid_r=-3, lid_l=-3, brow_r=(-3, 0, 0), brow_l=-3, head=(-2, 2, -2), jaw=5, **swap('open'))
    s.pose('look_up', **_gaze(-7, 5), lid_r=-7, lid_l=-10, brow_r=-5, brow_l=-7, **ears(0.8, 0.8), **steady(s, dict(chest=-3, neck=-8, head=(-9, 3, 0))))
    s.pose('breathe_in', **steady(s, dict(waist=-0.6, back=-1.6, chest=-1.8, neck=2.2, head=1.4, shoulder_r=(0, 0, 1.5), shoulder_l=(0, 0, -1.5))), brow_l=-1.2, **ears(0.15, 0.3), eye_r=(0.6, -1.2, 0), eye_l=(0.6, -1.2, 0))
    lifted = mouth + [0.01, -0.085, -0.115] - rim
    s.pose('glass_up', **_gaze(1, 2), lid_r=9, lid_l=8, brow_r=-4, brow_l=-5, **ears(-0.6, -0.6), **steady(s, dict(neck=3, head=(5, 0, -2)), lift=lifted, about=rim, turn=first.rotation(x=9, y=16, z=6)))


def build(pack: Pack) -> None:
    pack.slots(**sabri.SLOTS)
    right, rim = first.right_hand()
    left = first.left_hand()
    nape = (wear.NAPE - wear.SKULL) @ LOOK / HEAD + ATLAS
    head = sabri.SKULL(FACE, nape, 5200, 800)
    bones = skeleton((right, left), head)
    moods(bones, rim * CM, head_place((0.1, head.line - 0.3, -10.5)) * CM)
    face = add_head(pack, bones, head)
    cloth = first.add_clothes(pack, bones, 1.0)
    for limb in (right, left):
        add_hand(pack, bones, limb)
    first.add_things(pack, rim, cloth)
    pack.dock('portrait', eye=(-0.42, 1.10, -1.05), target=(-0.005, 1.035, -0.12), fov=26)
    pack.dock('man', eye=(-0.45, 1.35, -1.87), target=(-0.02, 1.05, 0.16), fov=45)
    pack.finish(ground=0, grime=0.8, dust=0.7)
    bake = pack.bake

    def baked() -> None:
        bake()
        _sewn(face, head)
        # Dust lay on his thigh beside the glass and looked like its halo. He brushes himself.
        for node in pack.meshes:
            if node.name == 'overalls':
                node.baked.mask[:, 2] = np.minimum(node.baked.mask[:, 2], 0.22)
    pack.bake = baked


def add_head(pack: Pack, bones: Skeleton, head) -> dict:
    f, rng = FACE, np.random.default_rng(3)
    grained = lambda shape: _with(shape, uv=grain(shape.v[shape.corners] / CM, f.age))
    skin = grained(_into_the_collar(head.weigh(head.skin()), head))
    mouths = {kind: grained(head.mouth(kind)) for kind in MOUTHS}
    find = hair.Skin(join(_bare(skin), _bare(mouths['closed'])))
    nodes = {'head': pack.add('head', in_face(skin), skin=bones, red=f.red, flush=f.flush, beard=False, stain=list(sabri.SKULL.stain))}
    for kind, shape in mouths.items():
        if kind != 'closed':
            shape.turn(x=AWAY, at=pivot(head) * CM)
        # What is put away inside the head mustn't be shaded by what hides it now.
        nodes[kind] = pack.add(f'mouth.{kind}', bones.fix(in_face(shape), f'mouth_{kind}'), skin=bones, touch=0)
    on = sabri.on_face(head, find, rng)
    for k in SIDES:
        upper, lower = (softened(one, f.age) for one in head.lids(k))
        pack.add(f'eye.{k}', bones.fix(in_face(head.eyeball(k)), f'eye_{k}'), skin=bones, touch=0)
        pack.add(f'lid.{k}', bones.fix(in_face(upper), f'lid_{k}'), skin=bones, touch=0)
        pack.add(f'under.{k}', bones.fix(in_face(lower), f'under_{k}'), skin=bones, touch=0)
        pack.add(f'brow.{k}', in_face(on[f'brow.{k}']), skin=bones, allow=('floating',))
    pack.add('moustache', in_face(on['moustache']), skin=bones, allow=('floating',))
    wreath = hair.hair(head, find, 'wreath', rng, stray='white')
    pack.add('hair', in_face(hold(pick(wreath, wreath.face_centres()[:, 1] < 0.062), head=1.0)), skin=bones, allow=('floating',))
    pack.add('cap', in_face(sabri.cap(head)), skin=bones, allow=('floating',))
    return nodes


def _with(shape: Shape, uv) -> Shape:
    shape.uv = uv
    return shape


def add_hand(pack: Pack, bones: Skeleton, limb) -> None:
    k = limb.side
    limb.scale = 1.0
    skin = softened(limb.hand.skin(1150, 0.13, extra=first.scar if k == 'l' else None, wrinkles=False), FACE.age)
    limb.shape(skin)
    knuckles(skin, limb, FACE.flush)
    nails = limb.shape(limb.hand.nails('skin_1', across=5))
    for shape in (skin, nails):
        shape.bones = [first.ours(n, k) for n in shape.bones]
    pack.add(f'hand.{k}', join(skin, nails).wear(0, 0.5), skin=bones)


def _sewn(nodes: dict, head) -> None:
    """Along the ring where a mouth meets the face, both have the same shade and look the same way (`person._matched`,
    for a head that is tilted and mouths that are turned away)."""
    face = nodes['head'].baked
    face.mask[:, 0], face.mask[:, 2] = np.maximum(face.mask[:, 0], 0.4), np.minimum(face.mask[:, 2], 0.5)
    for i in (0, 2):
        face.mask[:, i] = evened(face.mask[:, i], face.position, face.index, 4)
    ring = in_face(Shape(head.ring.copy(), np.array([3]), np.array([0, 1, 2]))).v
    def nearest(p):
        d = np.linalg.norm(p[:, None] - ring[None], axis=2)
        return d.argmin(1), d.min(1)
    which, far = nearest(face.position)
    rows, on = far < 2.5e-4, which[far < 2.5e-4]
    middle, back = head_place(pivot(head)) * CM, LOOK @ first.rotation(x=-AWAY) @ LOOK.T
    for kind in MOUTHS:
        b = nodes[kind].baked
        put, away = (back, back.T) if kind != 'closed' else (np.eye(3), np.eye(3))
        p, n = (b.position - middle) @ put.T + middle, b.normal @ put.T
        near, off = nearest(p)
        edge = off < 2.5e-4
        if kind == 'closed':
            face.normal[rows] = _facing(len(ring), (face.normal[rows], on), (n[edge], near[edge]))[on]
        n[edge] = _facing(len(ring), (face.normal[rows], on), (n[edge] * 1e-3, near[edge]))[near[edge]]
        b.normal = n @ away.T
        value = np.stack([face.mask[rows][on == i].mean(0) if (on == i).any() else np.full(4, np.nan) for i in range(len(ring))])
        good = ~np.isnan(value[:, 0])
        value = np.stack([np.interp(np.arange(len(ring)), np.flatnonzero(good), value[good, c], period=len(ring)) for c in range(4)], 1)
        own = np.stack([b.mask[edge & (near == i)].mean(0) if (edge & (near == i)).any() else value[i] for i in range(len(ring))])
        share = np.clip(1 - off / (0.016 * HEAD), 0, 1)[:, None] ** 1.5
        tone = b.mask[:, 3].copy()
        b.mask = np.clip(b.mask + (value - own)[near] * share, 0, 1)
        b.mask[:, 3] = tone                                        # the colour of the skin stays what it is
