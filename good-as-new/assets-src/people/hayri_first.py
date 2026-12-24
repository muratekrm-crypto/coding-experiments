"""Hayri Bey, 72, who taught geography: thin and straight, a head like a good egg, a bow tie under his pullover,
and the hat in both hands. A first version, to try the kit on somebody (docs/people-kit.md)."""
from lib import Pack, join
from people.kit import cloth, hair, hats, trims
from people.kit.frame import SIDES, Body
from people.kit.head import Face
from people.kit.limbs import OLD
from people.kit.person import Person

PACK = 'hayri_first'
LIMIT = 44_000

BODY = Body(tall=179, head=1.33, legs=0.455, neck=14.0, shoulders=14.6, slope=1.6, hips=6.6, chest=(12.6, 9.2), waist=(11.2, 8.8), seat=(12.2, 10.0),
            belly=1.0, stoop=5.0, arm=(26.0, 24.4), sleeve=(4.3, 3.6, 2.9), leg=(7.0, 5.0, 3.8), hand=0.94)
FACE = Face(age=72, skull=(7.0, 9.4, 9.3), long=0.9, jaw=4.2, chin=(1.7, 1.6, 1.8), chin_at=(0.1, 0.2, 0.5), cheekbone=1.15, cheeks=(-0.6, -0.45), ridge=(0.6, 0.55), brow_high=(1.15, 0.85), tilt=(0.55, 0.7),
            nose=0.98, nose_long=1.2, nose_wide=0.72, hump=1.0, tip=0.95, droop=1.0, wings=(0.75, 0.8), bent=-0.2, eye=1.62, eyes=((3.05, 0.0, -6.95), (-3.0, -0.14, -6.95)), open=(27.0, 31.0), below=(-23.0, -22.0), slant=11.0,
            bags=(0.75, 0.6), hoods=(0.75, 0.55), iris=('grey_cool', 'grey_cool'), ring='grey_dark', ear=(1.12, 1.06), ear_out=(26.0, 20.0), lobe=1.4, folds=0.7, crow=0.75, forehead=0.9, frown=0.0, jowl=0.3,
            lips=0.45, red=0.28, wide=0.95, lip_high=0.15, bite=-0.3, corner=(0.55, 0.35), neck=(3.6, 4.1), seed=11)


def build(pack: Pack) -> None:
    pack.slots(skin='skin_1', hair='hair_white', cloth_a='grey_warm', cloth_b='sour_cherry')
    p = Person(pack, BODY, FACE, OLD, seed=11, face_tris=6500, mouth_tris=800)
    f = p.frame
    p.put_face(brows=dict(thick=0.34, bushy=1.0, long=4.6, stray='white'))
    p.on_head('hair', hair.hair(p.head, p.skin, 'wreath', p.rng, stray='white'))
    p.on_head('moustache', hair.moustache(p.head, p.skin, p.rng, wide=1.9, thick=0.28, drop=0.1, full=0.55, stray='white', gap=0.35))
    p.on_head('glasses', trims.glasses(p.head, p.skin, 'bakelite_brown', wide=2.05, tall=1.75, r=0.2, down=2.7))
    # What he has worn on every school day since 1954.
    pullover = cloth.top(f, more=1.3, room=1.0, hem=f.hips[1] - 3.5, neck='v', deep=9.0, limp=0.8, tris=1900, seed=11)
    knit = trims.Cloth(pullover)
    shirt = trims.shirt_front(f, 4.6, 'white', deep=14.0)
    band = trims.border(knit, trims.v_line(knit, f, 9.0), half=0.8, thick=0.45, ribs=0.10, colour='cloth_b', step=1.6)
    p.wear('pullover', pullover, shirt, band, trims.collar(f, r=5.0, point=2.0, stand=2.5, gap=22), trims.bow_tie(f, knit, 'navy', wide=4.4, tilt=6.0),
           *[trims.cuff(f, s, ribs=13) for s in SIDES], trims.hem_band(f, knit, f.hips[1] - 2.0, ribs=0.12))
    p.wear('trousers', cloth.under(cloth.trousers(f, loose=1.5, hem=3.4, narrow=0.3, pressed=True, tris=1100, seed=11), pullover))
    p.put_shoes('oxford', 'walnut', socks='grey_dark', laces='wool_cream')
    p.put_hands()
    held = join(hats.hat('felt_brown', 'black'))
    p.add('hat.held', p.limbs['r'].holding(held, (-12.6, -2.2, -8.5)))
    p.on_head('hat.worn', hats.on_head(p.head, held))
    p.finish()
