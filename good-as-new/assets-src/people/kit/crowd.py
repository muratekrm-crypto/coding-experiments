"""The people nobody knows: a wardrobe, a box of heads, and one skeleton on which all of it fits.
`src/world/people/puppet-stranger.ts` dresses them, and says who wears what together; the names of the
parts are agreed with it. Everybody has the same joints here. How tall, how long in the leg and how wide in
the shoulder somebody is, the game decides.
"""
from dataclasses import replace

import numpy as np

from hands.sculpt import CM, egg, limb, yarn
from lib import Pack, Shape, join, lathe
from lib.shape import unit
from people.kit import cloth, hair, hats, trims
from people.kit.clay import clay
from people.kit.frame import SIDES, Body, Frame, hold
from people.kit.head import Face
from people.kit.limbs import OLD, SLIM, SOLID, Limb
from people.kit.person import LODS, Person, finish
from people.kit.skin import softened

BODY = Body(tall=170, head=1.33, legs=0.435, neck=13.0, shoulders=16.2, slope=0.6, hips=7.6, stoop=5.0, arm=(25.5, 23.5))
FLESH = {
    'slim': dict(chest=(12.8, 9.2), waist=(11.2, 8.8), seat=(12.6, 10.2), sleeve=(4.6, 3.9, 3.0), leg=(7.4, 5.4, 4.0)),
    'mid': dict(chest=(15.0, 10.8), waist=(13.8, 11.0), seat=(14.4, 11.6), belly=2.5, sleeve=(5.3, 4.5, 3.4), leg=(8.4, 6.2, 4.6)),
    'big': dict(chest=(16.6, 12.4), waist=(17.4, 13.4), seat=(16.0, 13.0), belly=8.0, sag=0.45, sleeve=(6.0, 5.0, 3.8), leg=(9.2, 6.8, 5.0)),
    'lady': dict(chest=(12.4, 9.0), waist=(10.8, 8.6), seat=(14.0, 11.4), bust=2.4, sleeve=(4.3, 3.6, 2.7), leg=(7.8, 5.4, 3.9)),
    'round': dict(chest=(15.6, 11.8), waist=(16.0, 12.8), seat=(17.6, 14.0), belly=4.0, sag=0.7, bust=5.5, sleeve=(5.9, 4.9, 3.4), leg=(9.0, 6.6, 5.0)),
}
FRAMES = {name: Frame(replace(BODY, **flesh)) for name, flesh in FLESH.items()}
MOUTHS = ('closed', 'small', 'open', 'wide', 'round', 'smile', 'pressed', 'teeth')

# Each one is one idea taken too far, because eight sensible faces are one face under eight haircuts. Every number
# that makes a likeness goes from one end to the other here: how far the eyes are apart and how big they are, how
# broad and how long a nose is and where it points, how near the mouth is to it, jaws, chins, ears, and what the
# brows do when nothing happens.
FACES = {
    # A lad who is all nose, ears and Adam's apple; the chin is still to come.
    'm1': (Face(age=19, long=0.2, jaw=4.4, chin=(1.7, 1.6, 1.7), chin_at=(0.1, 0.3, 1.5), cheeks=(-0.35, -0.2), ridge=(0.7, 0.6), brow_high=(0.5, 0.3), tilt=(0.45, 0.6), nose=1.18, nose_long=0.5, nose_wide=0.72, hump=1.9, tip=0.8,
                droop=0.25, wings=(0.8, 0.85), bent=0.35, eye=1.86, eyes=((3.15, 0.1, -6.7), (-3.1, 0.0, -6.72)), open=(27, 25), below=(-24, -25), slant=2, bags=(0.1, 0.15), hoods=(0.25, 0.3), folds=0.1, crow=0.0,
                forehead=0.0, frown=0.0, jowl=0.0, ear=(1.12, 1.18), ear_out=(48, 56), lobe=0.6, lips=1.0, wide=0.85, lip_high=0.2, bite=-0.5, corner=(0.15, 0.0), neck=(3.5, 4.0), seed=41), dict(thick=0.24, bushy=0.5, near=0.9, long=4.2)),
    # The one who carries pianos: jaw before everything, a nose that has been broken twice, small eyes far apart.
    'm2': (Face(age=45, long=0.5, jaw=7.3, chin=(3.6, 2.0, 2.3), chin_at=(-0.2, 0.0, -1.1), cheekbone=1.2, cheeks=(0.2, 0.3), ridge=(1.65, 1.55), brow_high=(-0.55, -0.35), tilt=(-0.1, -0.2), nose=0.98, nose_long=-0.6, nose_wide=1.65,
                hump=-0.5, tip=1.0, droop=-0.1, wings=(1.35, 1.2), bent=-0.75, eye=1.52, eyes=((3.95, -0.1, -6.75), (-3.85, -0.2, -6.78)), open=(13, 15), below=(-15, -16), slant=2, bags=(0.45, 0.4), hoods=(0.75, 0.65),
                folds=0.55, crow=0.5, forehead=0.5, frown=0.35, jowl=0.2, ear=(0.66, 0.72), ear_out=(24, 34), lobe=0.7, lips=0.75, wide=1.3, lip_high=-0.35, bite=0.5, corner=(0.65, 0.1), shade='grey_dark', neck=(5.5, 5.7), seed=42),
           dict(thick=0.56, bushy=0.8, near=0.5, long=5.4, arch=0.1)),
    # Long, narrow and never satisfied. Everything hangs or points down, the eyes are close together.
    'm3': (Face(age=62, skull=(7.3, 8.4, 9.4), long=2.1, jaw=4.2, chin=(1.9, 2.4, 1.9), chin_at=(0.2, -0.3, -0.3), cheekbone=1.5, cheeks=(-1.05, -0.85), ridge=(1.0, 0.85), brow_high=(-0.2, 0.25), tilt=(-0.75, -0.55), nose=1.0, nose_long=1.9,
                nose_wide=0.6, hump=1.5, tip=0.8, droop=1.7, wings=(0.75, 0.8), bent=0.2, eye=1.62, eyes=((2.95, 0.0, -6.95), (-2.9, -0.1, -6.98)), open=(14, 10), below=(-17, -16), slant=7, bags=(0.75, 0.95), hoods=(0.8, 0.95),
                folds=1.0, crow=0.3, forehead=0.6, frown=1.0, jowl=0.0, ear=(1.05, 1.0), ear_out=(10, 14), lobe=1.5, lips=0.25, wide=1.0, lip_high=-0.2, corner=(-0.65, -0.4), neck=(3.7, 4.2), seed=43), dict(thick=0.28, bushy=0.6, arch=0.9)),
    # Old: a potato for a nose, no teeth behind the mouth, ears that never stopped growing.
    'm4': (Face(age=76, long=-0.4, jaw=5.2, chin=(2.3, 1.7, 2.3), chin_at=(0.3, 0.8, -1.2), cheekbone=1.35, cheeks=(-0.7, -0.85), ridge=(1.0, 1.15), brow_high=(0.35, 0.0), tilt=(0.55, 0.75), nose=1.36, nose_long=-0.2, nose_wide=1.2, hump=0.4,
                tip=1.45, droop=0.5, wings=(1.0, 0.95), bent=-0.4, eye=1.66, eyes=((3.45, -0.1, -6.75), (-3.55, 0.05, -6.7)), open=(17, 13), below=(-20, -19), slant=16, bags=(1.15, 0.95), hoods=(1.15, 1.25),
                iris=('grey_cool', 'oak'), ring='grey_dark', folds=1.1, crow=1.1, forehead=1.0, frown=0.2, jowl=0.9, ear=(1.3, 1.24), ear_out=(26, 34), lobe=1.6, lips=0.42, wide=0.9, lip_high=0.25, bite=0.4, corner=(0.35, 0.6),
                neck=(3.9, 4.6), seed=44), dict(thick=0.48, bushy=1.5, near=0.7, long=4.8)),
    # A baby of forty: a button, two currants far apart, and the rest is cheeks.
    'm5': (Face(age=40, skull=(7.7, 8.2, 9.3), long=-0.9, jaw=6.9, chin=(1.7, 1.3, 1.6), chin_at=(0, 0.7, 0.7), cheeks=(1.5, 1.65), ridge=(0.35, 0.4), brow_high=(1.0, 0.75), tilt=(0.1, 0.25), nose=0.78, nose_long=-1.2, nose_wide=1.15, hump=-0.3,
                tip=1.2, droop=-0.8, wings=(0.95, 1.0), bent=0.1, eye=1.5, eyes=((4.05, 0.1, -6.75), (-4.0, 0.0, -6.78)), open=(22, 24), below=(-14, -15), slant=-3, bags=(0.35, 0.3), hoods=(0.2, 0.25),
                folds=0.35, crow=0.15, forehead=0.1, frown=0.0, jowl=1.4, ear=(0.72, 0.70), ear_out=(38, 30), lobe=0.9, lips=1.15, wide=0.78, lip_high=0.55, corner=(0.95, 1.1), neck=(4.9, 5.3), seed=45),
           dict(thick=0.24, bushy=0.3, arch=1.0, long=3.4, near=2.0)),
    # Young: big eyes that go up at the ends, a small straight nose, a pointed chin.
    'w1': (Face(age=24, long=-0.7, jaw=4.7, chin=(1.4, 1.6, 1.5), chin_at=(0.1, -0.2, -0.1), cheekbone=1.05, cheeks=(0.3, 0.4), ridge=(0.35, 0.3), brow_high=(0.3, 0.1), tilt=(-0.35, -0.25), nose=0.74, nose_long=0.0, nose_wide=0.9, hump=0.3, tip=0.8,
                droop=-0.35, wings=(0.75, 0.8), bent=-0.12, eye=2.02, eyes=((3.7, 0.0, -6.45), (-3.65, 0.1, -6.48)), open=(24, 25), below=(-20, -21), slant=-11, bags=(0.05, 0.1), hoods=(0.35, 0.25), lash='hair_black',
                folds=0.05, crow=0.0, forehead=0.0, frown=0.0, jowl=0.0, ear=(0.72, 0.70), ear_out=(18, 22), lips=1.0, lip='lip', wide=0.92, lip_high=0.2, corner=(0.4, 0.25), neck=(3.2, 3.7), seed=46), dict(thick=0.32, bushy=0.35, arch=0.6, near=1.0)),
    # In the middle of life, and it has a profile: an eagle's nose, heavy lids, plucked brows, a painted mouth.
    'w2': (Face(age=45, skull=(7.3, 8.4, 9.4), long=1.0, jaw=4.9, chin=(2.2, 2.0, 2.0), chin_at=(-0.1, 0.0, -0.4), cheekbone=1.2, cheeks=(-0.3, -0.45), ridge=(0.5, 0.55), brow_high=(0.7, 1.1), tilt=(-0.3, -0.1), nose=1.12, nose_long=0.8, nose_wide=0.68,
                hump=2.0, tip=0.85, droop=0.9, wings=(0.85, 0.8), bent=0.2, eye=1.84, eyes=((3.3, 0.0, -6.7), (-3.3, -0.12, -6.72)), open=(9, 12), below=(-20, -19), slant=1, bags=(0.55, 0.45), hoods=(0.95, 0.85), lash='hair_black',
                folds=0.55, crow=0.3, forehead=0.15, frown=0.35, jowl=0.15, ear=(0.86, 0.86), ear_out=(12, 14), lobe=1.4, lips=0.8, lip='rag_red', wide=1.18, lip_high=-0.1, corner=(-0.3, 0.35), neck=(3.4, 3.9), seed=47),
           dict(thick=0.15, bushy=0.15, arch=1.4, long=5.2)),
    # A grandmother like a winter apple: tiny eyes, a flat broad nose, no lips, a chin that comes up to meet it.
    'w3': (Face(age=72, skull=(7.6, 8.1, 9.3), long=-1.0, jaw=6.5, chin=(2.0, 1.4, 1.8), chin_at=(0.1, 0.8, -0.9), cheekbone=1.1, cheeks=(1.15, 1.0), ridge=(0.7, 0.75), brow_high=(-0.1, 0.15), tilt=(0.35, 0.2), nose=0.96, nose_long=-0.5, nose_wide=1.5,
                hump=-0.2, tip=1.15, droop=0.3, wings=(1.3, 1.35), bent=0.2, eye=1.46, eyes=((3.6, -0.2, -6.95), (-3.65, -0.1, -6.92)), open=(12, 10), below=(-12, -13), slant=11, bags=(0.95, 1.05), hoods=(1.05, 1.15),
                folds=1.0, crow=1.2, forehead=0.8, frown=0.0, jowl=1.1, ear=(0.92, 0.95), ear_out=(16, 16), lobe=1.7, lips=0.4, wide=1.05, lip_high=0.2, bite=0.3, corner=(1.1, 0.9), neck=(4.7, 5.2), seed=48),
           dict(thick=0.2, bushy=0.7, arch=0.4, long=4.4)),
}

def build(pack: Pack) -> None:
    pack.slots(skin='skin_2', hair='hair_brown', cloth_a='navy', cloth_b='wool_grey', trim='sour_cherry', paint_a='white', paint_b='felt_brown', extra='olive')
    frame = FRAMES['mid']
    hands = {name: {s: Limb(frame, s, build_) for s in SIDES} for name, build_ in (('hands.slim', SLIM), ('hands.strong', SOLID), ('hands.old', OLD))}
    first = Person(pack, BODY, FACES['m1'][0], name='m1.', skeleton=frame.skeleton({s: np.array(FACES['m1'][0].eyes[i]) for i, s in enumerate(SIDES)}, hands['hands.slim']), seed=41)
    people = {'m1': first}
    for name, (face, _) in FACES.items():
        person = people.setdefault(name, None) or Person(pack, BODY, face, name=f'{name}.', skeleton=first.bones, seed=face.seed)
        people[name] = person
        person.put_face(brows=dict(stray='hair') | FACES[name][1], mouths=MOUTHS)
        _on_face(person, name)
    wardrobe = _wardrobe(pack, first)
    for name, pair in hands.items():
        age = {'hands.slim': 25, 'hands.strong': 45, 'hands.old': 72}[name]
        first.pack.add(name, join([softened(one.shape(640), age) for one in pair.values()]), skin=first.bones, lods=LODS)
    _in_hand(pack, first, hands['hands.old']['r'], people['m1'].head)
    for kind in ('oxford', 'boot', 'loafer', 'pump', 'rubber', 'slipper'):
        colour = {'oxford': 'oil_black', 'boot': 'brown', 'loafer': 'walnut', 'pump': 'oil_black', 'rubber': 'green_dark', 'slipper': 'sour_cherry'}[kind]
        socks = {'pump': None, 'rubber': None, 'slipper': 'wool_cream'}.get(kind, 'grey_dark')
        pack.add(f'shoes.{kind}', join(first.shoes(kind, colour, socks, tris=340)), skin=first.bones, lods=LODS)
    _on_top(pack, people, first)

    default = {'m1.head', 'shirt', 'trousers.big', 'hands.strong', 'shoes.oxford'}
    def company(node):
        """What a part is shaded by: the head by its own face, clothes by what they are worn with."""
        head = next((p for n, p in people.items() if node in p.nodes), None)
        mouths = {m for p in people.values() for m in p.mouths}
        face = [n for n in (head or first).nodes if n not in mouths or n is (head or first).mouths[0]]
        face = [n for n in face if n.name.split('.')[1] not in ('glasses', 'moustache', 'beard') or n is node]
        if head is not None:
            return face
        if node.name.startswith(('hair.', 'hat.', 'hands.')):                      # hands go everywhere, not only where they hang
            return face + [node]
        mates = wardrobe.get(node.name, default)
        return face + [n for n in pack.meshes if n.name in mates]
    pack.finish(ground=0, grime=0.6, dust=0.5, wear=0.8)
    finish(pack, list(people.values()), company)


def _on_face(p: Person, name: str) -> None:
    how = {'m1': dict(wide=2.6, thick=0.22, drop=0.7, full=0.45), 'm2': dict(wide=3.9, thick=0.46, drop=1.5, full=1.15), 'm3': dict(wide=3.0, thick=0.26, drop=2.6, full=0.7),
           'm4': dict(wide=3.8, thick=0.50, drop=2.2, full=1.2), 'm5': dict(wide=2.8, thick=0.34, drop=0.2, full=0.8)}
    if name in how:
        p.on_head('moustache', hair.moustache(p.head, p.skin, p.rng, stray='hair', sides=7, **how[name]))
    if name in ('m3', 'm4'):
        p.on_head('beard', hair.beard(p.head, p.skin, p.rng, long=2.2 if name == 'm4' else 1.0, full=1.0 if name == 'm4' else 0.7, stray='hair'))
    pair = {'m3': dict(frame='bakelite_black', wide=2.5, tall=1.7, square=0.9, r=0.28), 'm4': dict(frame='bakelite_brown', wide=2.5, tall=2.1, square=0.3, r=0.30, down=0.7), 'm5': dict(frame='steel', wide=2.3, tall=2.2, r=0.17),
            'w2': dict(frame='bakelite_brown', wide=2.7, tall=2.1, square=0.5, r=0.26), 'w3': dict(frame='brass', wide=2.2, tall=2.0, r=0.17, down=1.1)}
    if name in pair:
        p.on_head('glasses', trims.glasses(p.head, p.skin, **pair[name]))


def _in_hand(pack: Pack, first: Person, hand: Limb, head) -> None:
    """What idle hands play with. It belongs to the right one; see the poses `behind`, `cap` and `hat`."""
    add = lambda name, shape: pack.add(name, shape, skin=first.bones, lods=LODS, allow=('floating', 'flipped'))
    # Prayer beads, over the first finger. Down is between the fingertips and the thumb, whether the arm hangs or lies on his back.
    top, down, wide = np.array([-3.4, 1.4, -10.0]), unit(np.array([-0.62, 0.16, -0.78])), unit(np.array([0.78, 0.1, -0.62]))
    loop = lambda t: top + down * (5.6 - 5.8 * np.cos(t)) + wide * 1.5 * np.sin(t) + np.array([0, 0.5, 0]) * np.sin(2 * t)
    grain = lathe([(0, -0.0052), (0.0052, -0.002), (0.0052, 0.002), (0, 0.0052)], 0, 5).smooth(80).material('resin', 'sour_cherry')
    beads = [grain.copy().move(*(loop(t) * CM)) for t in np.linspace(0, 2 * np.pi, 15)[:-1]]
    end = loop(np.pi)
    tassel = yarn([end, end + down * 1.6, end + down * 4.2], 0.5, (0.5, 1.0), 4, 4).material('rope', 'sour_cherry')
    add('held.beads', hand.holding(join(*beads, tassel)))
    add('held.hat', hand.holding(hats.hat('paint_b', 'black'), (-12.6, -2.2, -8.5)))
    cap = hats.cap(head, 'paint_b', slip=0.2, tris=600)
    add('held.cap', hand.holding(Shape.copy(cap).move(0, -0.055, -0.012).turn(0, 180, 0), (-8.6, -1.6, -8.5)))


def _on_top(pack: Pack, people: dict, first: Person) -> None:
    """Hair and hats. All skulls have the same size, so every one of them fits every head."""
    rng = np.random.default_rng(5)
    # Wool is open below, and where its edge folds over nobody sees which side is out.
    add = lambda name, shape: pack.add(name, first.frame.in_head(shape), skin=first.bones, lods=LODS, allow=('floating', 'flipped'))
    man, lady = people['m1'], people['w1']
    for style in ('short', 'side', 'back', 'wreath', 'thin', 'boy', 'mop'):
        add(f'hair.{style}', hair.hair(man.head, man.skin, style, rng, stray='hair', tris=420 if style == 'wreath' else 640))
    for style in ('up', 'knot', 'bob', 'waves'):
        add(f'hair.{style}', hair.hair(lady.head, lady.skin, style, rng, stray='hair', tris=620))
    add('hat.cap', hats.cap(man.head, 'paint_b', tris=600))
    add('hat.visor', hats.visor_cap(man.head, 'paint_b', 'paint_b'))
    add('hat.takke', hats.skullcap(man.head, 'white'))
    add('hat.beanie', hats.beanie(man.head, 'paint_b'))
    add('hat.watch', hats.beanie(man.head, 'paint_b', high=2.6, side=-0.05, bag=0))
    add('hat.felt', hats.on_head(man.head, hats.hat('paint_b', 'black')))
    old = people['w3']
    add('hat.scarf', hats.headscarf(old.head, old.skin, 'paint_b'))
    long = people['w2']                                                              # hers would not reach round that chin
    add('hat.kerchief', hats.headscarf(long.head, long.skin, 'paint_b', seed=9))


def _wardrobe(pack: Pack, first: Person) -> dict:
    """Sews all of it and gives back what is worn together."""
    def put(name, shape, *trims_, **more):
        pack.add(name, join([*cloth.lined(shape), *trims_]), skin=first.bones, lods=LODS, allow=('floating',), **more)
        return shape
    hem = lambda f, on, y, **k: trims.hem_band(f, on, y, **k)

    # A thin man: overalls over a pullover, or a jacket and jeans.
    f = FRAMES['slim']
    sweater = cloth.top(f, more=1.2, room=1.1, hem=f.hips[1] - 3.0, limp=0.9, tris=1500, seed=51)
    on = trims.Cloth(sweater)
    put('sweater', sweater, trims.neck_band(f, on), *[trims.cuff(f, s, ribs=12) for s in SIDES], hem(f, on, f.hips[1] - 1.8, ribs=0.12))
    # The same one, tucked into overalls: over the loose one they would vanish in it.
    tucked = cloth.top(f, more=1.2, room=1.1, hem=f.hips[1] + 1.0, over=None, limp=0.9, tris=2000, seed=51)
    high = f.waist[1] + 3.0
    overalls = cloth.trousers(f, loose=2.6, hem=3.0, top=high, tris=1200, seed=52)
    both = trims.Cloth(cloth.both_shapes(tucked, overalls))
    bib = trims.patch_on(both, 0, f.chest[1] - 7.5, (8.0, 9.0), thick=0.9, colour='cloth_a', round_=0.0)
    put('overalls', overalls, bib, trims.patch_on(trims.Cloth(bib), 0, f.chest[1] - 6.5, (4.2, 3.4), colour='cloth_a'), trims.braces(f, both, 'cloth_a', half=1.5, low=f.chest[1], thick=0.9, behind=high - 1),
        hem(f, both, high - 1.4, colour='cloth_a', craft='weave', half=1.5), trims.buttons(trims.Cloth(bib), [(6.6, f.chest[1] - 0.4), (-6.6, f.chest[1] - 0.4)], colour='brass', thread='brass', off=1.0))
    put('sweater.in', cloth.under(tucked, overalls), trims.neck_band(f, trims.Cloth(tucked)), *[trims.cuff(f, s, ribs=12) for s in SIDES])
    jeans = cloth.trousers(f, loose=1.3, hem=2.6, narrow=-0.9, colour='extra', tris=1150, seed=53)
    put('jeans', cloth.under(jeans, sweater, by=1.4))
    jacket = cloth.top(f, more=2.6, room=1.9, hem=f.hips[1] - 1.5, front=(1.6, 0.9, 0.7, 0.9), neck='round', deep=1.0, craft='vinyl', colour='cloth_a', limp=1.2, tris=1700, seed=54)
    on = trims.Cloth(jacket)
    edge = lambda x: [on.front(x, y) for y in (f.nape[1] - 7, f.chest[1] - 4, f.waist[1] + 2, f.hips[1] + 0.5)]
    put('jacket', jacket, trims.collar(f, r=6.6, point=2.4, stand=3.0, gap=50, craft='vinyl', colour='cloth_a', open_=1.6), trims.shirt_front(f, 4.8, 'paint_a', deep=26),
        *[trims.seam(on, edge(w * 1.5), 'chrome', half=0.4, craft='brass') for w in (1, -1)], *[trims.cuff(f, s, ribs=12, colour='trim') for s in SIDES], hem(f, on, f.hips[1] - 0.6, colour='trim', ribs=0.12))

    # A man of middle weight: suit, and a coat over it.
    f = FRAMES['mid']
    trousers = cloth.trousers(f, loose=1.3, hem=2.8, pressed=True, craft='felt', tris=1150, seed=55)
    suit = cloth.top(f, more=2.3, room=1.7, hem=f.hips[1] - 11.0, flare=1.6, front=(3.2, 5.4, 0.8, 2.4), neck='v', deep=12.0, craft='felt', colour='cloth_a', limp=0.8, tris=1900, seed=56)
    on, n = trims.Cloth(suit), f.nape[1]
    button_at = f.waist[1] + 0.5
    put('suit', suit, trims.shirt_front(f, 5.0, 'paint_a', deep=24), trims.collar(f, r=5.9, point=2.4, colour='paint_a'), trims.tie(f, trims.Cloth(trims.shirt_front(f, 5.0, 'paint_a', deep=24)), 'trim', end=button_at + 1.5),
        trims.lapels(f, on, [(6.0, n - 1.0), (6.6, n - 8.0), (5.4, n - 15.0), (3.2, button_at + 6.0), (1.4, button_at + 1.0)], colour='cloth_a'),
        trims.buttons(on, [(-1.6, button_at - 1.0), (-1.8, button_at - 7.0)], r=0.85), trims.patch_on(on, 9.6, f.hips[1] - 2.5, (4.6, 1.6), colour='cloth_a', craft='felt', round_=0.0), trims.patch_on(on, -9.6, f.hips[1] - 2.5, (4.6, 1.6), colour='cloth_a', craft='felt', round_=0.0))
    put('trousers.mid', cloth.under(trousers, suit))
    coat = cloth.top(f, more=4.0, room=2.9, hem=f.knee['r'][1] + 6.0, flare=3.6, front=(3.0, 3.4, 0.7, 1.6), neck='v', deep=7.0, craft='felt', colour='cloth_b', limp=1.0, tris=2100, seed=57)
    on = trims.Cloth(coat)
    put('coat', coat, trims.lapels(f, on, [(6.4, n - 0.5), (7.6, n - 7.0), (6.2, n - 14.0), (2.4, f.chest[1] - 6.0)], half=(1.0, 3.2, 4.4, 3.4, 0.5), thick=0.9), trims.scarf(f, on, 'trim', r=2.6),
        trims.buttons(on, [(-1.8, f.chest[1] - 9.0 - 9.0 * i) for i in range(4)], r=1.25), *[trims.patch_on(on, w * 11.0, f.hips[1] - 6.0, (5.4, 1.9), colour='cloth_b', craft='felt', thick=0.6, round_=0.0) for w in (1, -1)])

    # A belly: cardigan, shirt with the sleeves off, and what one ties before it.
    f = FRAMES['big']
    cardigan = cloth.top(f, more=2.5, room=1.8, hem=f.hips[1] - 8.0, flare=0.8, front=(3.2, 5.0, 3.4, 5.0), neck='v', deep=11.0, colour='cloth_b', limp=1.1, tris=1500, seed=58)
    on = trims.Cloth(cardigan)
    rim = [(6.6, n - 2.0), (6.0, n - 9.0), (5.4, f.chest[1] - 4.0), (4.2, f.waist[1]), (5.4, f.hips[1] - 6.5)]
    shirt = cloth.top(f, more=1.3, room=1.4, hem=f.hips[1] - 5.0, sleeves=0.84, neck='v', deep=7.0, craft='weave', colour='paint_a', tris=2100, seed=59)
    white = trims.Cloth(shirt)
    put('cardigan', cardigan, trims.shirt_front(f, 6.0, 'paint_a', deep=48, tris=300), trims.camp_collar(f, white, deep=5.0, colour='paint_a'),
        *[trims.border(on, [on.front(w * x, y) for x, y in rim], half=1.4, thick=0.6, ribs=0.12) for w in (1, -1)], trims.buttons(on, [(-5.0, f.chest[1] - 6.0 - 7.5 * i) for i in range(3)], r=1.0),
        *[trims.cuff(f, s, ribs=13) for s in SIDES], *[trims.patch_on(on, w * 11.0, f.hips[1] + 0.5, (4.4, 4.2), colour='cloth_b', craft='knit', thick=0.7) for w in (1, -1)])
    arms = [Limb(f, s, SOLID).arm(1.36, 'skin') for s in SIDES]
    put('shirt', shirt, _check(f, white, f.hips[1] - 5.0), *arms, trims.chest(f, 6.0, 'skin'), trims.camp_collar(f, white, deep=7.0, colour='paint_a'), *[trims.cuff(f, s, at=(-0.27, -0.14), r=f.body.sleeve[1] + 2.4, ribs=0, craft='weave', colour='paint_a') for s in SIDES],
        trims.border(white, [white.front(0.2, y) for y in (f.chest[1] - 1.0, f.waist[1] + 4.0, f.waist[1] - 5.0, f.hips[1] - 4.0)], half=1.4, thick=0.35, craft='weave', colour='paint_a', step=3.0),
        trims.buttons(white, [(0.2, f.chest[1] - 4.0 - 8.0 * i) for i in range(3)], r=0.7, colour='cream', off=0.7), trims.patch_on(white, -8.0, f.chest[1] - 6.5, (3.6, 4.0), colour='paint_a'))
    big = cloth.trousers(f, loose=1.6, hem=2.8, colour='cloth_a', tris=980, seed=60)
    put('trousers.big', cloth.under(big, shirt, by=1.6))
    put('apron', _apron(f, trims.Cloth(cloth.both_shapes(shirt, big)), f.hips[1] - 27.0))

    # A lady: coat over a skirt, or a blouse with it.
    f = FRAMES['lady']
    skirt = cloth.skirt(f, hem=37.0, wide=2.0, loose=1.0, colour='extra', pleats=6, tris=750, seed=61)
    blouse = cloth.top(f, more=1.1, room=1.2, hem=f.waist[1] - 5.0, sleeves=1.95, puff=0.6, over=None, craft='weave', colour='paint_a', limp=0.9, tris=1500, seed=62)
    on = trims.Cloth(blouse)
    put('blouse', cloth.under(blouse, skirt), trims.collar(f, r=5.2, point=3.4, stand=1.6, gap=40, colour='paint_a', low=0.6), *[trims.cuff(f, s, at=(0.86, 0.99), ribs=0, craft='weave', colour='paint_a') for s in SIDES],
        trims.buttons(on, [(0.1, f.nape[1] - 8.0 - 6.0 * i) for i in range(4)], r=0.6, colour='cream', off=0.35))
    slacks = cloth.trousers(f, loose=2.0, hem=2.4, pressed=True, craft='felt', colour='extra', top=f.waist[1] - 1.0, tris=1150, seed=66)
    put('trousers.lady', slacks, trims.belt(f, trims.Cloth(slacks), f.waist[1] - 3.0, 'walnut', half=1.2))
    put('skirt.slim', skirt, trims.belt(f, trims.Cloth(skirt), f.waist[1] - 3.4, 'walnut', half=1.3))
    lady = cloth.top(f, more=3.0, room=1.9, hem=f.knee['r'][1] + 1.0, flare=6.0, front=(2.2, 1.4, 0.7, 1.0), neck='v', deep=4.0, craft='felt', colour='cloth_a', limp=0.8, tris=2000, seed=63)
    on = trims.Cloth(lady)
    put('coat.lady', lady, trims.shirt_front(f, 4.0, 'paint_a', deep=12), trims.camp_collar(f, on, deep=5.0, craft='felt', colour='trim'), trims.belt(f, on, f.waist[1] - 0.5, 'cloth_a', half=1.9, thick=0.8, buckle='brass', sag=0.0),
        trims.buttons(on, [(-2.2, y) for y in (f.chest[1] - 2.0, f.chest[1] - 11.0, f.waist[1] - 10.0, f.waist[1] - 20.0)], r=1.3, colour='brass', thread='brass'))
    put('stockings', _stockings(f))

    # A round one: cardigan and a skirt to the ankles.
    f = FRAMES['round']
    wide = cloth.skirt(f, hem=15.0, wide=4.0, loose=1.2, colour='extra', pleats=11, tris=950, seed=64)
    aunt = cloth.top(f, more=2.0, room=1.7, hem=f.hips[1] + 5.0, flare=1.2, front=(2.4, 1.4, 1.0, 3.0), neck='v', deep=5.0, colour='cloth_b', limp=1.0, tris=1900, seed=65)
    on = trims.Cloth(aunt)
    rim = [(6.2, n - 2.0), (4.4, n - 8.0), (2.4, f.chest[1] - 4.0), (1.9, f.waist[1] - 1.0)]
    # Tucked in: a skirt like that begins where a cardigan would end.
    put('cardigan.aunt', cloth.under(aunt, wide), trims.shirt_front(f, 5.6, 'paint_a', deep=44, tris=360), *[trims.border(on, [on.front(w * x, y) for x, y in rim], half=1.4, thick=0.6, ribs=0.12) for w in (1, -1)],
        trims.buttons(on, [(-2.0, f.chest[1] - 5.0 - 6.5 * i) for i in range(3)], r=1.05, colour='cream'), *[trims.cuff(f, s, ribs=13) for s in SIDES])
    put('skirt.wide', wide)
    put('apron.aunt', _apron(f, trims.Cloth(cloth.both_shapes(aunt, wide)), f.hips[1] - 26.0, bib=False, colour='trim'))
    return {'sweater': {'jeans', 'shoes.boot'}, 'sweater.in': {'overalls', 'shoes.boot'}, 'overalls': {'sweater.in', 'shoes.boot'}, 'jeans': {'jacket', 'shoes.boot'}, 'jacket': {'jeans', 'hands.slim'}, 'suit': {'trousers.mid', 'shoes.oxford'},
            'trousers.mid': {'suit', 'shoes.oxford'}, 'coat': {'trousers.mid', 'shoes.oxford'}, 'cardigan': {'trousers.big', 'shoes.slipper'}, 'shirt': {'trousers.big', 'hands.strong'}, 'trousers.big': {'shirt', 'shoes.loafer'},
            'apron': {'shirt', 'trousers.big'}, 'blouse': {'skirt.slim', 'hands.slim'}, 'skirt.slim': {'blouse', 'stockings', 'shoes.pump'}, 'coat.lady': {'skirt.slim', 'stockings', 'shoes.pump'}, 'stockings': {'skirt.slim', 'shoes.pump'},
            'trousers.lady': {'blouse', 'shoes.pump'}, 'apron.aunt': {'cardigan.aunt', 'skirt.wide'}, 'cardigan.aunt': {'skirt.wide', 'shoes.slipper'}, 'skirt.wide': {'cardigan.aunt', 'shoes.slipper', 'stockings'}}


def _stockings(f: Frame) -> Shape:
    """Legs below a skirt."""
    parts = []
    for s in SIDES:
        k, a = f.knee[s], f.ankle[s]
        one = clay(0.02, ('knit', 'beige')).add(limb(k + [0, 9, 0], k, 5.6, 4.7), limb(k, a, 4.6, 3.1), r=0.02).add(egg(k * 0.70 + a * 0.30 + [0, 0, 1.7], (4.0, 9.5, 4.2)), r=0.02)
        parts.append(f.dress(one.shape(190, detail=0.005, uneven=0.0006, seed=7), arms=False))
    return join(parts).wear(0, 0.4)


def _check(f: Frame, on: trims.Cloth, low: float) -> Shape:
    """Threads across and along, as wide apart as on a shirt that has been washed for years. In the colour of the
    shirt it is a shirt without a check; from afar they are gone by themselves."""
    chest, nape = f.chest[1], f.nape[1]
    lines = [[on.around(d, y) for d in np.linspace(0, 360, 37)] for y in np.arange(low + 5.0, chest - 1.0, 8.5)]
    for x in (-12.0, -4.5, 5.0, 12.5):
        lines.append([on.front(x, y) for y in np.arange(low + 1.0, nape - (13.0 if abs(x) < 6 else 8.0), 2.8)])
        lines.append([on.back(x, y) for y in np.arange(low + 1.0, nape - 5.0, 2.8)])
    for y in np.arange(chest + 4.0, nape - 7.0, 8.5):
        lines.append([on.back(x, y) for x in np.arange(-13.0, 13.1, 2.6)])
        lines += [[on.front(w * x, y) for x in np.arange(6.0, 13.1, 2.3)] for w in (1, -1)]
    for s in SIDES:
        start, along = f.shoulder[s], f.elbow[s] - f.shoulder[s]
        out = unit(np.cross(along, (0, 0, 1)))
        out, front = out * np.sign(out @ [f.shoulder[s][0], 0, 0]), np.array([0, 0, -1.0])
        lines += [[on.at(start + along * t + 9 * (np.cos(a) * out + np.sin(a) * front))[0] for a in np.linspace(0, 2 * np.pi, 15)] for t in (0.36, 0.68)]
        lines += [[on.at(start + along * t + 9 * way)[0] for t in np.linspace(0.02, 0.78, 7)] for way in (out, front, -front)]
    return on.sew(join([_thread(on, np.array(line)) for line in lines]).material('weave', 'trim'))


def _thread(on: trims.Cloth, line: np.ndarray) -> Shape:
    """Flat, and lying on the cloth with every point."""
    edges = []
    ways = np.gradient(line, axis=0)
    for p, way in zip(line, ways):
        side = unit(np.cross(on.at(p)[1], way))
        edges.append([on.at(p + side * half, 0.36)[0] for half in (-0.45, 0.45)])
    shape = Shape.grid(np.array(edges) * CM)
    if np.mean([n @ on.at(p / CM)[1] for p, n in zip(shape.face_centres()[::3], shape.face_normals()[::3])]) < 0:
        shape._turn_inside_out()
    return shape.smooth(60)


def _apron(f: Frame, on: trims.Cloth, low: float, bib=True, colour='white') -> Shape:
    """White once. Two strings round the neck, two round the belly, and a stripe that is somebody's thumb."""
    mid = f.waist[1] - 4.0
    top = f.chest[1] - 3.0 if bib else mid + 1.0
    rows = []
    for y in np.linspace(low, top, 11 if bib else 8):
        t = (y - low) / (top - low)
        half = np.interp(t, [0, 0.60, 0.70, 1.0], [14.0, 16.0, 13.0, 7.0] if bib else [16.0, 15.0, 14.0, 12.5])
        rows.append([on.front(x, y, 0.9) for x in np.linspace(-half, half, 9)])
    rows = np.array(rows)
    # Below the belly it hangs, it doesn't cling to the legs.
    reach = np.minimum.accumulate(rows[::-1, :, 2], axis=0)[::-1]
    below = rows[:, :, 1] < mid
    rows[..., 2] = np.where(below, reach + 0.35 * np.sin(np.arange(9) * 1.9)[None] * ((mid - rows[..., 1]) / (mid - low)).clip(0, 1), rows[..., 2])
    front = Shape.grid(rows * 0.01)
    back = Shape.grid((rows + [0, 0, 0.5])[::-1] * 0.01)
    if front.face_normals()[:, 2].mean() > 0:
        front._turn_inside_out()
        back._turn_inside_out()
    sheet = f.dress(join(front, back).smooth(80).material('weave', colour).wear(0, 1.0), arms=False, apart=30.0)
    parts = [sheet, trims.border(on, [on.around(d, mid + 1.0) for d in np.linspace(42, 318, 13)], half=0.8, thick=0.5, craft='weave', colour=colour, step=4.0),
             trims.patch_on(trims.Cloth(sheet), 0 if bib else -6.0, f.hips[1] - 5.0, (7.0, 5.0) if bib else (4.2, 4.6), colour=colour, thick=0.3)]
    if bib:
        up = lambda w: [on.front(w * 7.2, top + 4.0, 0.5), on.at(f.nape + [w * 8.0, -3.0, -4.0], 0.5)[0], on.at(f.nape + [w * 6.0, 0, 5.0], 0.5)[0]]
        neck = [rows[-1, -1], *up(1), f.nape + [0, 1.4, 9.0], *up(-1)[::-1], rows[-1, 0]]
        parts.append(hold(trims.yarn(neck, 0.5, (1, 1), 3, 22).material('weave', colour), chest=1.0))
    return join(parts)
