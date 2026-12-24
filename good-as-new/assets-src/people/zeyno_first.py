"""Zeyno, 18, the apprentice: all length and no width, boots a size too big, overalls rolled at the ankle, hair up
with a cable tie, a pencil behind her left ear. A first version, to try the kit on somebody (docs/people-kit.md)."""
from lib import Pack
from people.kit import cloth, hair, trims
from people.kit.frame import SIDES, Body
from people.kit.head import Face
from people.kit.limbs import SLIM
from people.kit.person import Person

PACK = 'zeyno_first'
LIMIT = 44_000

BODY = Body(tall=169, head=1.30, legs=0.485, neck=13.5, shoulders=14.6, slope=1.0, hips=6.6, chest=(11.4, 8.2), waist=(10.0, 7.8), seat=(12.0, 9.6),
            bust=0.6, stoop=7.0, arm=(25.6, 23.8), sleeve=(3.9, 3.3, 2.5), leg=(6.9, 5.0, 3.8), foot=1.0, hand=0.93)
FACE = Face(age=18, skull=(7.3, 8.3, 9.2), long=-1.5, jaw=5.0, chin=(1.6, 1.5, 1.6), chin_at=(0.15, 0.1, -0.3), cheekbone=0.55, cheeks=(0.75, 0.85), thumbs=0.08, ridge=(0.35, 0.3), brow_high=(0.2, 0.95), tilt=(-0.45, 0.0),
            nose=0.74, nose_long=-0.9, nose_wide=1.0, hump=-0.55, tip=1.05, droop=-0.95, wings=(0.85, 0.8), bent=0.12, eye=1.98, eyes=((3.85, 0.0, -6.4), (-3.8, 0.1, -6.42)), open=(28.0, 26.0),
            below=(-24.0, -25.0), slant=-4.0, bags=(0.1, 0.2), hoods=(0.15, 0.25), iris=('oak', 'walnut'), lash='hair_black', ear=(0.90, 0.94), ear_out=(38.0, 46.0), lobe=0.5,
            folds=0.05, crow=0.0, forehead=0.0, frown=0.0, jowl=0.0, lips=0.85, wide=0.96, lip_high=0.1, corner=(0.4, 1.0), teeth=('cream', 2), red=0.5, flush=0.9, neck=(3.3, 3.8), seed=37)


def build(pack: Pack) -> None:
    pack.slots(skin='skin_2', hair='hair_brown', cloth_a='overall_blue', cloth_b='cream', extra='mustard')
    p = Person(pack, BODY, FACE, SLIM, seed=37, face_tris=6500, mouth_tris=800)
    f = p.frame
    p.put_face(brows=dict(thick=0.32, bushy=0.45, long=4.7, stray='hair_brown'))
    p.on_head('hair', hair.hair(p.head, p.skin, 'up', p.rng, stray='hair_brown'))
    p.on_head('pencil', trims.pencil())
    shirt = cloth.top(f, more=1.3, room=1.5, hem=f.hips[1] + 1.0, sleeves=1.55, limp=1.0, over=None, tris=1500, seed=37)
    high = f.waist[1] + 5.0
    shirt = trims.stripes(f, shirt, 'tomato', high - 12.0)
    trousers = cloth.trousers(f, loose=2.6, hem=11.5, narrow=-0.6, top=high, rolled=True, tris=1500, seed=37)
    on = trims.Cloth(cloth.both_shapes(shirt, trousers))
    bib = trims.patch_on(on, 0, f.chest[1] - 6.5, (7.6, 8.6), thick=0.9, colour='cloth_a', round_=0.0)
    pocket = trims.patch_on(trims.Cloth(bib), 0.6, f.chest[1] - 6.0, (4.0, 3.2), colour='cloth_a', thick=0.35)
    straps = trims.braces(f, on, 'cloth_a', half=1.5, low=f.chest[1] + 1.0, thick=0.9, behind=high - 1.0)
    p.wear('shirt', cloth.under(shirt, trousers), trims.chest(f, 3.0, 'skin', deep=2.5, more=-0.8), trims.neck_band(f, trims.Cloth(shirt)), *[trims.cuff(f, s, at=(0.42, 0.58), ribs=11) for s in SIDES])
    p.wear('overalls', trousers, bib, pocket, straps, trims.hem_band(f, on, high - 1.2, colour='cloth_a', craft='weave', half=1.4), *[cloth.turn_up(f, s, BODY.leg[2] + 5.6, 13.0, 'overall_worn') for s in SIDES],
           trims.buttons(trims.Cloth(bib), [(6.4, f.chest[1] + 0.6), (-6.4, f.chest[1] + 0.6)], r=1.0, colour='brass', thread='brass', off=1.1),
           trims.patch_on(on, 6.6, f.knee['r'][1] + 1.0, (4.0, 4.6), colour='extra', thick=0.3, stitches=9, turn=8),
           trims.patch_on(on, -6.5, f.hip['l'][1] - 6.0, (4.4, 5.0), colour='cloth_a', back=True, turn=-4))
    p.put_shoes('boot', 'brown', socks='tomato', laces='mustard', big=1.14)
    p.put_hands()
    p.finish()
