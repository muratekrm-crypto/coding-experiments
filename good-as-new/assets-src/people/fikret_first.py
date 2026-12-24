"""Fikret, 50, who drives the taxi: wide, short in the leg, the belly before him, one arm brown and one white.
A first version, to try the kit on somebody (docs/people-kit.md)."""
from lib import Pack
from people.kit import cloth, hair, trims
from people.kit.frame import SIDES, Body
from people.kit.head import Face
from people.kit.limbs import SOLID
from people.kit.person import Person

PACK = 'fikret_first'
LIMIT = 44_000

BODY = Body(tall=166, head=1.40, legs=0.395, neck=10.5, shoulders=18.6, slope=0.0, hips=8.2, chest=(17.4, 13.0), waist=(17.8, 13.6), seat=(16.2, 13.2),
            belly=9.0, sag=0.55, stoop=9.0, arm=(23.0, 21.4), sleeve=(6.2, 5.2, 4.0), leg=(9.6, 7.0, 5.2), knock=-1.6, foot=0.98, hand=1.04)
FACE = Face(age=45, skull=(7.9, 8.0, 9.2), long=-0.2, jaw=6.6, chin=(2.7, 1.9, 2.1), chin_at=(-0.2, 0.0, -0.3), cheekbone=0.9, cheeks=(0.75, 0.9), ridge=(1.35, 1.2), brow_high=(-0.35, 0.35), tilt=(0.0, 0.25),
            nose=1.3, nose_long=-0.35, nose_wide=1.1, hump=0.9, tip=1.3, droop=0.45, wings=(1.3, 1.2), bent=0.45, eye=1.74, eyes=((3.5, 0.0, -6.75), (-3.45, -0.12, -6.78)), open=(18.0, 21.0), below=(-17.0, -19.0), slant=8.0,
            bags=(1.0, 0.85), hoods=(0.95, 1.05), iris=('bakelite_brown', 'bakelite_brown'), ear=(0.86, 0.9), ear_out=(18.0, 24.0), lobe=1.3, folds=0.95, crow=0.7, forehead=0.55, frown=0.3, jowl=0.8,
            lips=1.1, wide=1.2, lip_high=-0.1, corner=(1.0, 0.05), shade='grey_dark', neck=(5.7, 6.4), teeth=('cream', None), red=0.3, seed=23)


def build(pack: Pack) -> None:
    pack.slots(skin='skin_3', hair='hair_black', cloth_a='brown', cloth_b='purple')
    # Twenty summers with the left one out of the window of a taxi.
    p = Person(pack, BODY, FACE, SOLID, seed=23, face_tris=6500, mouth_tris=800, right=dict(skin='skin_2', bare=1.32), left=dict(skin='skin_4', nail='skin_2', bare=1.32))
    f = p.frame
    p.put_face(brows=dict(thick=0.46, bushy=0.9, long=5.4, near=0.45, stray='hair_black'))
    p.on_head('hair', hair.hair(p.head, p.skin, 'back', p.rng, stray='hair_grey'))
    p.on_head('sunglasses', trims.glasses(p.head, p.skin, 'brass', 'oil_black', wide=2.7, tall=2.2, r=0.17, square=0.4, dark=True, up=True))
    shirt = cloth.top(f, more=1.7, room=1.5, hem=f.hips[1] - 7.5, flare=1.0, sleeves=0.80, neck='v', deep=8.0, craft='weave', limp=0.9, tris=2300, seed=23)
    on = trims.Cloth(shirt)
    chest = trims.chest(f, 7.4, 'skin')
    line = [(0.2, y) for y in (f.chest[1] - 2.0, f.waist[1] + 4.0, f.waist[1] - 5.0, f.hips[1] - 7.0)]
    p.wear('shirt', shirt, chest, trims.border(on, [on.front(*q) for q in line], half=1.5, thick=0.35, craft='weave', step=3.0),
           trims.buttons(on, [(0.2, y) for y in (f.chest[1] - 5.0, f.waist[1] + 3.5, f.waist[1] - 5.0)], r=0.75, colour='cream', off=0.75),
           trims.camp_collar(f, on, deep=8.0), trims.patch_on(on, -8.0, f.chest[1] - 7.5, (3.6, 4.0), colour='cloth_b'), trims.chain(f, trims.Cloth(chest), deep=5.5),
           *[trims.cuff(f, s, at=(-0.40, -0.19), r=BODY.sleeve[1] + 2.3, ribs=0, craft='weave') for s in SIDES],
           trims.hem_band(f, on, f.hips[1] - 6.6, half=1.0, craft='weave', thick=0.3))
    p.wear('trousers', cloth.under(cloth.trousers(f, loose=1.5, hem=2.8, tris=1300, seed=23), shirt))
    p.put_shoes('loafer', 'oil_black', socks='white')
    p.put_hands()
    p.add('watch', trims.watch(f, 'l', 'brass', 'cream', at=0.80, thick=0.9))
    p.add('bracelet', trims.bangle(f, 'r', at=0.86))
    p.finish()
