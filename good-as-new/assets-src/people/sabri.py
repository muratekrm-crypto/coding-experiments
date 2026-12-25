"""Sabri Usta, 78: bent like a coat hook, a long face of clay that dried in the sun, a moustache yellow on one side
and ears that were the best in town. They don't work any more, and nobody has told them: when his eyes have found
something, the ears still go there first.
"""
import numpy as np

from hands.sculpt import CM, pick
from lib import Pack, Shape, join, lathe, tube
from lib.curves import spline
from lib.shape import unit
from people import sabri_things as things
from people.kit import cloth, hair, hats, trims
from people.kit.frame import SIDES, Body, ease, hold
from people.kit.head import Face
from people.kit.limbs import OLD
from people.kit.person import Person
from people.near import Near, add_brows, brow, drawn_in, finer, moustache, spots

PACK = 'sabri'
LIMIT = 50_000

BODY = Body(tall=181, head=1.36, legs=0.455, neck=15.0, shoulders=17.0, slope=3.4, hips=7.4, chest=(14.0, 10.4), waist=(12.6, 10.2), seat=(13.6, 11.2),
            belly=2.0, sag=0.6, stoop=25.0, arm=(29.0, 27.0), sleeve=(5.0, 4.2, 3.2), leg=(7.8, 5.8, 4.3), foot=1.06, hand=1.12)
FACE = Face(age=76, skull=(7.3, 8.4, 9.5), long=2.3, jaw=4.9, chin=(2.2, 2.3, 2.1), chin_at=(-0.2, -0.3, -0.8), cheekbone=1.4, cheeks=(-0.8, -0.55), ridge=(1.35, 1.1), brow_high=(0.05, 0.5), tilt=(0.2, 0.5),
            nose=1.16, nose_long=1.1, nose_wide=0.92, hump=1.5, tip=1.12, droop=0.9, wings=(1.0, 1.12), bent=0.35, eye=1.92, eyes=((3.6, 0.0, -6.55), (-3.55, -0.18, -6.6)), open=(23.0, 27.0), below=(-27.0, -26.0), slant=9.0,
            bags=(1.05, 0.85), hoods=(0.95, 0.7), iris=('blue_pale', 'grey_cool'), ring='ink', ear=(1.18, 1.26), ear_out=(31.0, 38.0), lobe=1.6, folds=1.0, crow=0.55, forehead=1.0, frown=0.2, jowl=0.55, thumbs=0.16,
            lips=0.62, red=0.30, flush=0.95, wide=1.02, lip_high=0.0, corner=(0.25, 0.05), neck=(4.2, 4.7), seed=3)
SLOTS = dict(skin='skin_2', hair='hair_white', cloth_a='overall_blue', cloth_b='wool_grey')


class SKULL(Near):
    stain = ('6B4028', 0.30)
    listens = True
    third = 'steel'
    own = {'pressed': dict(corner=(-0.95, -0.80), lips=0.45, push=0.0)}      # strict, or sore: it goes down, never up

    def stains(self, p):
        return np.maximum(spots(p, 7, 9, ((3.0, 8.0), (3.0, 9.0), (-8.0, 0.0)), (0.22, 0.5)), spots(p, 9, 7, ((-8.0, -3.5), (-3.0, 8.0), (-8.0, 0.0)), (0.2, 0.42)))


def on_face(head, skin, rng) -> dict:
    return {'brow.r': brow(head, skin, 'r', rng, hairs=58, long=5.2, hair=2.1, wild=1.0, high=0.62, near=0.75), 'brow.l': brow(head, skin, 'l', rng, hairs=58, long=5.0, hair=2.2, wild=1.1, high=0.60, near=0.75),
            'moustache': moustache(head, skin, rng, (30, 36), stained=smoked)}


def cap(head) -> Shape:
    """Pushed back a little. He needs the brows."""
    return hats.cap(head, 'felt_brown', slip=0.7, puff=0.9, tris=560).copy().turn(x=5).move(0, 0.010, 0.006)


def smoked(x: float, y: float) -> float:
    """Fifty years of holding the cigarette on this side, and ten without one."""
    return 1.25 * float(np.exp(-(((x - 2.0) / (1.9 if x > 2.0 else 1.55)) ** 2))) * (1 + 0.10 * (-7.6 - y))


def patch(on: trims.Cloth, middle, out, along, half, craft='vinyl', colour='walnut', thick=0.6, stitches=11, front=False) -> Shape:
    """An oval of leather on the outside of a joint, sewn on by somebody with more patience than thread."""
    out = unit(np.asarray(out, float))
    along = unit(np.asarray(along, float) - out * (np.asarray(along, float) @ out))
    side = np.cross(along, out)
    flat = lambda a, r: np.asarray(middle) + out * 4.5 + (along * np.cos(a) * half[0] + side * np.sin(a) * half[1]) * r
    at = lambda a, r, off: on.front(*flat(a, r)[:2], off) if front else on.at(flat(a, r), off)[0]
    turns = np.arange(14) / 14 * 2 * np.pi
    rows = [[at(a, r, off) for a in turns] for r, off in ((1.0, -0.15), (0.94, thick), *(((0.76, thick + 0.1),) if thick > 0.6 else ()), (0.52, thick + 0.12), (0.03, thick + 0.18))]
    shape = Shape.grid(np.array(rows) * CM, False, True)
    if shape.face_normals()[14:].mean(0) @ out < 0:
        shape._turn_inside_out()
    shape.smooth(70).material(craft, colour).wear(0.5, 0.5)
    threads = []
    for a in np.arange(stitches) / stitches * 2 * np.pi + 0.15:
        threads.append(trims.yarn([at(a, 0.86, thick + 0.15), at(a + 0.02, 1.10, 0.18)], 0.11, (1, 1), 3, 2).material('rope', 'wool_cream'))
    done = on.sew(join(shape, *threads))
    # The cloth below gives way, or its folds would come through the middle.
    v = on.shape.v / CM - np.asarray(middle)
    under = ((v @ along) / half[0]) ** 2 + ((v @ side) / half[1]) ** 2 < 0.8
    under &= (v @ out > 0) & (v @ out < 9)
    on.shape.v[under] -= out * 0.7 * CM
    return done


def tea() -> Shape:
    """The glass he always has, full. Clear glass would cost a call of its own, so the tea is what one sees."""
    turn = lambda profile, material, colour: lathe(np.array(profile) * CM, 0, 12, steps=1, wobble=0).smooth(70).material(material, colour)
    full = turn([(0, 0.0), (1.95, 0.05), (2.25, 0.4), (2.2, 0.9), (2.6, 2.6), (2.35, 4.4), (1.95, 6.1), (2.0, 7.2), (2.25, 8.2)], 'bakelite', 'tea')
    rim = turn([(2.25, 8.2), (2.45, 9.0), (things.GLASS_RIM, things.GLASS_TALL), (things.GLASS_RIM - 0.2, things.GLASS_TALL), (2.2, 9.0), (1.9, 8.3), (0, 8.3)], 'porcelain', 'blue_pale')
    return join(full, rim, things.tea_glass()[1])


def glasses_on_a_string(f, on: trims.Cloth) -> Shape:
    """For reading prices. They hang where the hand finds them, with one arm mended with copper wire."""
    frame, _ = things.spectacles()
    n = f.nape
    y = f.chest[1] - 9.0
    where = on.front(0.4, y, 1.0)
    put = lambda one: one.scale(1.14).turn(x=-9, z=-6).move(*(where * CM))
    # Only what is before him: the arms are folded away.
    frame = put(pick(frame, frame.face_centres()[:, 2] < 0.012))
    ends = put(Shape.from_faces(np.array([(5.7, 0.9, 0.2), (-5.7, 0.9, 0.2), (0, 0, 0)]) * CM, [[0, 1, 2]])).v[:2] / CM
    way = [ends[0], on.front(6.4, y + 6, 0.6), on.front(7.0, n[1] - 9, 0.6), n + [7.4, -1.6, -1.0], n + [5.2, 1.4, 5.0], n + [0, 1.9, 7.4], n + [-5.2, 1.4, 5.0], n + [-7.4, -1.6, -1.0], on.front(-7.0, n[1] - 9, 0.6), on.front(-6.4, y + 6, 0.6), ends[1]]
    string = tube(spline(np.array(way) * CM), 0.0017, sides=3, step=0.045, angle=30).material('rope', 'sour_cherry')
    return hold(join(frame, string), chest=1.0)


def stick() -> Shape:
    """Half a stick of chalk. What he writes on the floor he doesn't have to hear."""
    return tube(spline(np.array([(0, 0, 0), (0.1, 4.6, 0)]) * CM), 0.0056, sides=7, angle=30).material('plaster', 'chalk').wear(0, 0.2)


def build(pack: Pack) -> None:
    pack.slots(**SLOTS)
    p = Person(pack, BODY, FACE, OLD, seed=3, face_tris=6200, mouth_tris=800, made=SKULL)
    f, n = p.frame, p.frame.nape[1]
    p.put_face(brows=(False, False))
    face = on_face(p.head, p.skin, p.rng)
    add_brows(p, face)
    p.on_head('moustache', face['moustache'])
    wreath = hair.hair(p.head, p.skin, 'wreath', p.rng, stray='white')
    p.on_head('hair', hold(pick(wreath, wreath.face_centres()[:, 1] < 0.062), head=1.0))          # the rest is under the cap
    p.on_head('cap', cap(p.head))

    shirt = cloth.top(f, more=1.1, room=1.0, hem=f.waist[1] - 2.0, over=None, craft='weave', colour='blue_pale', limp=0.7, tris=600, seed=31)
    high = f.waist[1] + 3.0
    overalls = cloth.trousers(f, loose=2.6, hem=3.0, top=high, tris=850, seed=32)
    both = trims.Cloth(cloth.both_shapes(shirt, overalls))
    chest = f.chest[1]
    low = high - 5.0
    bib = trims.patch_on(both, 0, (chest + 2.8 + low) / 2, (7.6, (chest + 2.8 - low) / 2), thick=0.9, colour='cloth_a', round_=0.0)
    on_bib = trims.Cloth(bib)
    pocket = trims.patch_on(on_bib, 0.4, chest - 4.5, (3.9, 3.4), colour='cloth_a')
    cardigan = cloth.top(f, more=3.5, room=2.0, hem=f.hips[1] - 7.0, flare=1.2, front=(5.4, 6.8, 6.6, 8.6), neck='v', deep=10.0, colour='cloth_b', limp=1.2, tris=1330, seed=33)
    on = trims.Cloth(cardigan)
    rim = [(7.0, n - 1.5), (7.4, n - 8.0), (7.9, chest - 3.0), (7.8, f.waist[1]), (9.0, f.hips[1] - 5.4)]
    arm = lambda s: f.wrist[s] - f.shoulder[s]
    back = lambda s: -unit(unit(f.shoulder[s] - f.elbow[s]) + unit(f.wrist[s] - f.elbow[s])) + np.array([0, 0, 0.6])
    p.wear('cardigan', finer(cardigan), *[finer(trims.border(on, [on.front(w * x, y) for x, y in rim], half=1.4, thick=0.6, ribs=0.12)) for w in (1, -1)],
           trims.buttons(on, [(-7.6, chest - 7.0 - 8.0 * i) for i in range(3)], r=1.1), *[finer(trims.cuff(f, s, ribs=10)) for s in SIDES],
           *[finer(trims.patch_on(on, w * 13.0, f.hips[1] + 1.0, (4.2, 4.4), colour='cloth_b', craft='knit', thick=0.8)) for w in (1, -1)],
           *[patch(on, f.elbow[s], back(s), arm(s), (6.2, 4.6)) for s in SIDES])
    # Bent as he is, his back is what comes through first; and before him the shirt must stay behind the bib.
    less = lambda one: drawn_in(one, (0, 0, -9.0), f.hips[1] - 10.0, 0.10, 8.0)
    v, legs = shirt.v / CM, trims.Cloth(overalls)
    shirt.v[:, 2] += 1.6 * CM * (v[:, 2] < -2) * ease((8.5 - np.abs(v[:, 0])) / 1.5) * ease((chest - 1.0 - v[:, 1]) / 4.0)
    p.wear('overalls', cloth.under(less(overalls), cardigan), bib, pocket, less(trims.braces(f, both, 'cloth_a', half=1.5, low=chest + 1.0, thick=0.9, behind=high - 1)),
           trims.buttons(on_bib, [(6.2, chest + 1.6), (-6.2, chest + 1.6)], colour='brass', thread='brass', off=1.0),
           *[patch(legs, f.knee[s] + [x, 0, 0], (0, 0.1, -1), (0, 1, 0), half, 'weave', 'overall_worn', 0.85, 6, front=True) for s, half, x in (('r', (6.2, 4.3), 0.4), ('l', (5.6, 4.5), -0.4))])
    p.wear('shirt', cloth.under(shirt, overalls, cardigan), trims.collar(f, r=5.9, point=2.6, stand=2.4, gap=34, colour='blue_pale', open_=0.8))
    p.add('glasses', glasses_on_a_string(f, trims.Cloth(cloth.both_shapes(shirt, bib))))
    where = on_bib.front(1.8, chest - 2.6, 0.5)
    p.add('chalk', on_bib.sew(stick().turn(z=-9, x=4).move(*(where * CM)), stiff=True))
    p.put_shoes('oxford', 'oil_black', socks='mustard', laces='black', tris=360)
    p.put_hands()
    p.add('chalk.held', p.limbs['r'].holding(stick().aim((-0.25, -0.35, -1)), (-1.2, -3.0, -9.5)))
    p.add('tea', p.limbs['r'].holding(tea().move(0, -2.6 * CM, 0).turn(z=90), (0.4, -4.4, -8.6)))
    p.sometimes('chalk', 'chalk.held', 'tea')
    p.finish()
