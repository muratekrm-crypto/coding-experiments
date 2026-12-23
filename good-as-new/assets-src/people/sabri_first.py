"""Sabri Usta, 78, on his stool: tall and folded, his left hand flat on his knee, a glass of tea in the other.

The pack stands on the floor under his stool and looks towards -Z. Everything that can move hangs on
bones: eyes, lids, brows, the two halves of the moustache, jaw, spine, arms, every finger. The three
mouths are whole pieces, as in a puppet film: the one in use sits in his face, the others are turned
away inside the head, so a pose alone can change them.
"""
import numpy as np

from hands.anyhand import Build, Hand, pose
from hands.sculpt import CM
from lib import Pack, Shape, Skeleton, join, spline, tube
from lib.shape import rotation, unit
from people import sabri_clothes as wear
from people import sabri_head as face
from people import sabri_things as things
from people.sabri_moods import moods

PACK = 'sabri_first'
LIMIT = 28_000

HEAD = 1.1                                                       # puppets have big heads
LOOK = rotation(x=-3, y=9, z=4)                                  # chin down, a little to his left, tilted
ATLAS = np.array([0, -4.0, 3.5])                                 # where the head sits on the neck, in its own cm

# Long, lean, worn: knuckles like walnuts.
OLD = Build(root={'index': (-3.25, 0.45, -9.7), 'middle': (-1.05, 0.8, -10.2), 'ring': (1.2, 0.6, -9.7), 'little': (3.2, 0.0, -8.7)},
            long={'index': (5.2, 3.1, 2.1), 'middle': (5.7, 3.6, 2.2), 'ring': (5.25, 3.3, 2.15), 'little': (4.1, 2.5, 1.95)},
            thick={'index': (1.08, 0.98, 0.87, 0.77), 'middle': (1.10, 1.0, 0.89, 0.79), 'ring': (1.05, 0.95, 0.85, 0.75),
                   'little': (0.92, 0.83, 0.74, 0.66)},
            thumb=((-2.4, -0.9, -2.3), (4.9, 3.7, 2.5), (1.6, 1.22, 1.08, 0.94)), wrist=(2.75, 1.85), arm=(2.9, 2.3), knuckle=1.0, vein=1.0, lean=1.0)


def head_place(p) -> np.ndarray:
    """From the head's own centimetres to where he sits."""
    return (np.asarray(p, float) - ATLAS) * HEAD @ LOOK.T + wear.SKULL


def head_from(p) -> np.ndarray:
    return (np.asarray(p, float) - wear.SKULL) @ LOOK / HEAD + ATLAS


class Limb:
    """A hand at the end of an arm: from the hand's centimetres to where he sits."""

    def __init__(self, side: str, way, back, angles, reach=()):
        self.side, self.flip = side, np.array([1.0 if side == 'r' else -1.0, 1, 1])
        way, back = unit(np.asarray(way, float)), np.asarray(back, float)
        back = unit(back - way * (back @ way))
        self.m = np.stack([np.cross(way, back), back, -way], 1)
        self.at = wear.WRIST[side]
        arm = (wear.ELBOW[side] - self.at) @ self.m * self.flip
        self.hand = Hand(angles, OLD, arm * 0.36)
        for name, to in reach:
            self.hand = self.hand.reach(name, to)

    def place(self, p) -> np.ndarray:
        return (np.asarray(p, float) * self.flip) @ self.m.T + self.at

    def turn(self, v) -> np.ndarray:
        return (np.asarray(v, float) * self.flip) @ self.m.T

    def shape(self, shape: Shape) -> Shape:
        return shape.transform(self.m @ np.diag(self.flip), self.at * CM)


def right_hand() -> tuple[Limb, np.ndarray]:
    """Over the glass, because it is hot: thumb and two fingers hold it by the rim, the others stay away."""
    way, back = unit(np.array([-0.62, -0.10, -0.78])), np.array([0.30, 0.95, 0.0])
    angles = pose((40, 34, 18, -4), (44, 34, 18, 2), (8, 44, 20, 9), (2, 34, 16, 18), ((-0.42, -0.78, -0.45), (-0.55, 0.25, 0.8), 8, 14))
    first = Limb('r', way, back, angles)
    level = unit(way * [1, 0, 1])
    across = np.cross(level, (0, 1, 0))                          # to his right
    rim = wear.WRIST['r'] + level * 11.4 - across * 1.6 + [0, -7.2, 0]

    def round_the_rim(degrees, r, up):
        a = np.radians(degrees)
        p = rim + (level * np.cos(a) + across * np.sin(a)) * r + [0, up, 0]
        return ((p - first.at) @ first.m) * first.flip
    reach = [('index', round_the_rim(-14, 3.5, -0.6)), ('middle', round_the_rim(30, 3.58, -0.5)), ('thumb', round_the_rim(195, 3.74, -0.7))]
    return Limb('r', way, back, angles, reach), rim


def left_hand() -> Limb:
    """Flat on the knee, as on everything he wants to understand."""
    return Limb('l', (0.10, -0.13, -1.0), (0.06, 1.0, -0.12), pose((12, 20, 13, -7), (13, 22, 14, -1), (15, 24, 14, 5), (17, 24, 14, 13),
                                                                   ((-0.80, -0.26, -0.55), (-0.30, 0.92, 0.1), 6, 8)))


# --- bones -------------------------------------------------------------------------------------------------

def skeleton(limbs) -> Skeleton:
    s = Skeleton('sabri', up=(0, 0, 1))                          # what is up to a spine is its back
    m = CM
    s.bone('hips', wear.HIPS * m, wear.WAIST * m)
    s.chain(['waist', 'back', 'chest'], [p * m for p in (wear.WAIST, wear.BACK, wear.CHEST, wear.NAPE)], 'hips')
    s.bone('neck', wear.NAPE * m, wear.SKULL * m, 'chest')
    up, back = LOOK @ [0, 1, 0], LOOK @ [0, 0, 1]

    def in_head(name, at, tall, parent='head', roll=0.0):
        """Stands upright in the face: x turns it down, y to his left, z tilts it."""
        way = LOOK @ rotation(z=roll) @ [0, 1, 0]
        s.bone(name, head_place(at) * m, (head_place(at) + way * tall) * m, parent, back)
    s.bone('head', wear.SKULL * m, (wear.SKULL + up * 16) * m, 'neck', back)
    in_head('jaw', (0, -3.2, 0.5), 3)
    for kind in MOUTHS:
        in_head(f'mouth_{kind}', PIVOT, 2, 'jaw')
    for k, w in (('r', 1), ('l', -1)):
        in_head(f'eye_{k}', face.EYES[k], 2)
        in_head(f'lid_{k}', face.EYES[k], 2, roll=-w * 7)
        in_head(f'under_{k}', face.EYES[k], 2, roll=-w * 7)
        in_head(f'brow_{k}', (w * 3.4, 2.6, -1.5), 2)
        in_head(f'tache_{k}', (w * 0.2, -7.0, -8.0), 2)
    for limb in limbs:
        k = limb.side
        inner = wear.SHOULDER[k] * [0.25, 1, 1] + [0, 2.5, 2.0]
        s.bone(f'shoulder_{k}', inner * m, wear.SHOULDER[k] * m, 'chest')
        bone = limb.hand.bones
        s.bone(f'arm_{k}', wear.SHOULDER[k] * m, wear.ELBOW[k] * m, f'shoulder_{k}', limb.turn((0, 1, 0)))
        s.bone(f'fore_{k}', wear.ELBOW[k] * m, wear.WRIST[k] * m, f'arm_{k}', limb.turn((0, 1, 0)))
        for name, (head, tail, up_, parent) in bone.items():
            if name != 'forearm':
                s.bone(ours(name, k), limb.place(head) * m, limb.place(tail) * m, ours(parent, k), limb.turn(up_))
    return s


def ours(name: str, side: str) -> str:
    return {'forearm': f'fore_{side}'}.get(name, f'{name}_{side}')


MOUTHS = ('closed', 'open', 'half')
PIVOT = np.array([0, -9.05, -6.2])                               # what a mouth turns about when it is put away


# --- what follows which bone -----------------------------------------------------------------------------------

def _ease(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def _set(shape: Shape, **shares) -> Shape:
    w = np.stack(list(shares.values()), 1)
    w = np.where(w < 0.02, 0, w)
    shape.bones, shape.weights = list(shares), w / w.sum(1, keepdims=True)
    return shape


def bind_head(shape: Shape) -> Shape:
    q = head_from(shape.v / CM)
    angle = np.degrees(np.arctan2(-3.2 - q[:, 1], 0.5 - q[:, 2]))
    neck = _ease((q - [0, -8, 0.5]) @ unit(np.array([0, -0.75, 0.65])) / 5 + 0.25)
    chest = _ease(((shape.v / CM - wear.NAPE) @ unit(wear.NAPE - wear.SKULL) + 1.5) / 4)
    jaw = _ease((angle - 17) / 11) * _ease((-1.0 - q[:, 2]) / 4) * (1 - neck) * _ease((7.4 - np.abs(q[:, 0])) / 1.5)
    return _set(shape, head=(1 - neck) * (1 - jaw), jaw=jaw, neck=neck * (1 - chest), chest=neck * chest)


def trunk(p: np.ndarray) -> np.ndarray:
    """Hips, waist, back and chest: how much each holds a place on the body (cm)."""
    line = [wear.HIPS, wear.WAIST, wear.BACK, wear.CHEST, wear.NAPE]
    past = []
    for a, b, c in zip(line, line[1:], line[2:]):
        past.append(_ease((p - b) @ unit(unit(b - a) + unit(c - b)) / 12 + 0.5))
    a, b, c = past
    lap = _ease((-6 - p[:, 2]) / 6) * _ease((62 - p[:, 1]) / 4)                      # legs don't breathe
    out = np.stack([1 - a, a * (1 - b), a * b * (1 - c), a * b * c], 1) * (1 - lap)[:, None]
    out[:, 0] += lap
    return out


def bind_clothes(shape: Shape, sleeves=True) -> Shape:
    p = shape.v / CM
    body = trunk(p)
    shares = dict(zip(('hips', 'waist', 'back', 'chest'), body.T))
    if sleeves:
        left = np.ones(len(p))
        for k in 'rl':
            a, e, h = wear.SHOULDER[k], wear.ELBOW[k], wear.WRIST[k]
            arm = np.minimum(_to(p, a, e) - 6.2, _to(p, e, h) - 5.6)
            torso = wear.trunk_solid().f(shape.v) / CM
            mine = _ease((torso - arm) / 5 + 0.5) * left
            inner = a * [0.25, 1, 1] + [0, 2.5, 2.0]
            one = _ease((p - a) @ unit(unit(a - inner) + unit(e - a)) / 9 + 0.5)
            two = _ease((p - e) @ unit(unit(e - a) + unit(h - e)) / 8 + 0.5)
            shares[f'shoulder_{k}'], shares[f'arm_{k}'], shares[f'fore_{k}'] = mine * (1 - one), mine * one * (1 - two), mine * one * two
            left = left - mine
        for name in ('hips', 'waist', 'back', 'chest'):
            shares[name] = shares[name] * left
    return _set(shape, **shares)


def _to(p, a, b):
    d = b - a
    t = np.clip((p - a) @ d / (d @ d), 0, 1)
    return np.linalg.norm(p - a - t[:, None] * d, axis=1)


def worn(shape: Shape, cloth: Shape) -> Shape:
    """Sewn on: every point moves like the nearest point of the cloth."""
    from mathutils.kdtree import KDTree
    find = KDTree(len(cloth.v))
    for i, v in enumerate(cloth.v.tolist()):
        find.insert(v, i)
    find.balance()
    shape.bones, shape.weights = list(cloth.bones), cloth.weights[[find.find(v)[1] for v in shape.v.tolist()]]
    return shape


def in_face(shape: Shape) -> Shape:
    return shape.transform(LOOK * HEAD, (wear.SKULL - LOOK @ ATLAS * HEAD) * CM)


# --- all of him -------------------------------------------------------------------------------------------------

def build(pack: Pack, fine=1.0, parts=('body', 'head', 'hands', 'things')) -> None:
    pack.slots(skin='skin_1', hair='hair_white', cloth_a='overall_blue', cloth_b='wool_grey')
    right, rim = right_hand()
    left = left_hand()
    bones = skeleton((right, left))
    moods(bones, rim * CM, head_place((0.1, -9.3, -10.5)) * CM)
    if 'head' in parts:
        add_head(pack, bones, fine)
    cloth = None
    if 'body' in parts:
        cloth = add_clothes(pack, bones, fine)
    if 'hands' in parts:
        for limb in (right, left):
            add_hand(pack, bones, limb, fine)
    if 'things' in parts:
        add_things(pack, rim, cloth)
    pack.dock('portrait', eye=(-0.42, 1.10, -1.05), target=(-0.005, 1.035, -0.12), fov=26)
    pack.dock('man', eye=(-0.45, 1.35, -1.87), target=(-0.02, 1.05, 0.16), fov=45)      # the camera of the first level, him turned 25 degrees to it
    pack.finish(ground=0, grime=0.8, dust=0.7)


def add_head(pack: Pack, bones: Skeleton, fine: float) -> None:
    detail = 0.0014 * fine
    skin = face.head(4170, detail, wear.neck(head_from))
    mouths = {kind: face.mouth(kind, {'closed': 370, 'open': 560, 'half': 370}[kind], detail) for kind in MOUTHS}
    find, scalp = face.Face(join(skin, mouths['closed'])), face.Face(face.without_ears(skin))
    rng = np.random.default_rng(5)
    pack.add('head', bind_head(in_face(skin)), skin=bones)
    # What is put away inside the head, or lies under a lid, mustn't be shaded by what hides it now.
    for kind, shape in mouths.items():
        if kind != 'closed':
            shape.turn(x=100, at=PIVOT * CM)
        pack.add(f'mouth.{kind}', bones.fix(in_face(shape), f'mouth_{kind}'), skin=bones, touch=0)
    eyes, lids, brows, tache = [], [], [], []
    for k, w in (('r', 1), ('l', -1)):
        at, up = face.EYES[k] * CM, {'r': 15, 'l': 10}[k]
        eyes.append(bones.fix(in_face(face.eyeball().move(*at)), f'eye_{k}'))
        lids.append(bones.fix(in_face(face.lid(up, up + 95, -7 * w, fold=0.09).turn(z=-7 * w).move(*at)), f'lid_{k}'))
        lids.append(bones.fix(in_face(face.lid(-22, -92, 0, thick=0.22).turn(z=-7 * w).move(*at)), f'under_{k}'))
        brows.append(bones.fix(in_face(face.brow(k, find, rng)), f'brow_{k}'))
        tache.append(bones.fix(in_face(face.moustache(k, find, rng)), f'tache_{k}'))
    pack.add('eyes', join(eyes), skin=bones, touch=0)
    pack.add('lids', join(lids), skin=bones, touch=0.35)
    pack.add('brows', join(brows), skin=bones)
    pack.add('moustache', join(tache), skin=bones)
    pack.add('hair', bones.fix(in_face(face.hair(scalp, rng)), 'head'), skin=bones)
    pack.add('cap', bones.fix(in_face(face.cap().turn(y=2, z=1.5).move(0, 0.002, 0)), 'head'), skin=bones)


def add_clothes(pack: Pack, bones: Skeleton, fine: float) -> wear.Cloth:
    blue = wear.blue(2050, 0.0042 * fine)
    blue = bind_clothes(blue, sleeves=False)
    cloth = wear.Cloth(blue)
    blue = join(blue, *[worn(wear.knee(cloth, k), blue) for k in 'rl'], bones.fix(join(*[wear.turn_up(s) for s in 'rl']), 'hips'),
                bones.fix(wear.collar(), 'chest'))
    pack.add('overalls', blue, skin=bones)
    wool = bind_clothes(wear.wool(2600, 0.0042 * fine))
    cloth = wear.Cloth(wool)
    sewn = [worn(s, wool) for s in (wear.band(cloth), wear.buttons(cloth), wear.pocket(cloth), wear.elbow(cloth, 'r'), wear.elbow(cloth, 'l'))]
    pack.add('cardigan', join(wool, *sewn, *[bones.fix(wear.cuff(k), f'fore_{k}') for k in 'rl']), skin=bones)
    return cloth


def add_hand(pack: Pack, bones: Skeleton, limb: Limb, fine: float) -> None:
    k = limb.side
    skin = limb.hand.skin(1150, 0.13 * fine, extra=scar if k == 'l' else None, wrinkles=False)
    for shape in (skin, nails := limb.hand.nails('skin_2', across=5)):
        limb.shape(shape)
        shape.bones = [ours(n, k) for n in shape.bones]
    pack.add(f'hand.{k}', join(skin, nails).wear(0, 0.5), skin=bones)


def scar(h, draw) -> None:
    """A fan blade, 1961."""
    draw([(-2.6, 1.6, -8.0), (-1.4, 1.9, -6.6), (-0.9, 1.9, -5.0), (0.1, 1.9, -3.6)], -0.13, 0.42, (0.12, 0.12), bank=-0.5)


def add_things(pack: Pack, rim: np.ndarray, cloth: wear.Cloth) -> None:
    glass, gilt, tea = things.tea_glass()
    held = [s.move(0, (0.35 - things.GLASS_TALL) * CM, 0).turn(x=-3, z=2).move(*(rim * CM)) for s in (glass, gilt, tea)]
    foot = (rim - [0, things.GLASS_TALL - 0.35, 0]) * CM
    hand = 'bone:hand_r'
    pack.add('tea', held[1], pivot=foot, parent=hand)
    pack.add('tea.glass', held[0], pivot=foot, parent='tea', draw='glass')
    pack.add('tea.tea', held[2], pivot=foot, parent='tea', draw='liquid')
    frame, panes = things.spectacles()
    top = np.array([1.2, 87.0, -4.6])
    place = lambda s: s.scale(HEAD).turn(x=-82, y=6, z=4).move(*(np.array([1.6, 63.0, -7.4]) * CM))
    frame, panes = place(frame), place(panes)
    ends = [frame.v[np.argmax(frame.v @ [w, 6.0, 0])] / CM for w in (1, -1)]
    # Over the edge of the cardigan and round the back of his neck.
    way = np.array([(7.2, 80.5, -4), (8.6, 87, -2), (8.4, 91.0, 5), (5.4, 92.8, 10.8), (1.4, 93.4, 12.8), (-3.0, 92.4, 11.2), (-6.2, 90.2, 6),
                    (-7.0, 86.5, -1.5), (-5.6, 80.5, -4)])
    way = np.concatenate([a + (b - a) * np.arange(4)[:, None] / 4 for a, b in zip(way, way[1:])] + [way[-1:]])
    round_ = np.array([cloth.at(p, 0.6)[0] for p in way])
    round_[1:-1] = (round_[:-2] + round_[1:-1] * 2 + round_[2:]) / 4                 # a cord doesn't follow every stitch
    cord = spline(np.array([ends[0], *round_, ends[1]]) * CM)
    string = tube(cord, 0.0015, sides=4, step=0.03, angle=30).material('rope', 'oil_black')
    pack.add('glasses', join(frame, string), pivot=top * CM, parent='bone:chest')
    pack.add('glasses.panes', panes, pivot=top * CM, parent='glasses', draw='glass')
    for k, w, turn in (('r', 1, -9), ('l', -1, 24)):
        a = wear.ANKLE[k]
        shin = rotation(y=-turn) @ unit(wear.KNEE[k] - a)
        foot_ = join(things.shoe(w), things.sock(w, shin)).turn(y=turn)
        pack.add(f'shoe.{k}', foot_.move(a[0] * CM, 0, (a[2] + 0.5) * CM))
    pack.add('stool', things.stool(wear.SEAT - 0.3).turn(y=4).move(0, 0, 0.09))

