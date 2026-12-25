"""Hayri Bey, 72, who taught geography for forty years: a good egg on a pointer. A bow tie under a pullover that
somebody once knitted for him, a coat brushed this morning, old shoes with new laces. On his chin sticks a scrap of
yesterday's newspaper with a red dot in it. There is nobody at home any more who would tell him.
"""
import numpy as np

from hands.sculpt import CM, egg
from lib import Pack, Shape, box, join, tube
from lib.curves import spline
from people.kit import cloth, hair, hats, trims
from people.kit.frame import SIDES, Body, hold
from people.kit.head import Face
from people.kit.limbs import OLD
from people.kit.person import Person
from people.near import Near, add_brows, brow, finer, in_sleeves, spots

PACK = 'hayri'
LIMIT = 50_000

BODY = Body(tall=178, head=1.33, legs=0.455, neck=14.5, shoulders=14.2, slope=1.8, hips=6.4, chest=(12.2, 9.0), waist=(11.0, 8.6), seat=(12.0, 9.8),
            belly=1.0, stoop=4.0, arm=(26.0, 24.4), sleeve=(4.2, 3.5, 2.8), leg=(6.8, 4.9, 3.7), hand=0.96)
FACE = Face(age=70, skull=(7.9, 9.9, 9.6), long=-0.1, jaw=4.5, chin=(1.7, 1.5, 1.8), chin_at=(0.1, 0.5, 0.7), cheekbone=1.0, cheeks=(0.35, 0.5), ridge=(0.2, 0.15), brow_high=(1.15, 0.70), tilt=(-0.30, -0.20),
            nose=0.84, nose_long=0.7, nose_wide=0.6, hump=0.15, tip=0.9, droop=-0.55, wings=(0.72, 0.78), bent=-0.14, eye=1.88, eyes=((3.05, 0.1, -7.1), (-3.0, -0.04, -7.1)), open=(26.0, 28.5), below=(-26.0, -25.5), slant=5.0,
            bags=(0.6, 0.5), hoods=(0.45, 0.4), iris=('tile_blue', 'plaster_blue'), ring='grey_dark', ear=(0.80, 0.76), ear_out=(34.0, 26.0), lobe=1.2, folds=0.75, crow=0.45, forehead=0.9, frown=0.0, jowl=0.35, thumbs=0.12,
            lips=0.44, red=0.34, flush=0.85, wide=1.05, lip_high=0.35, corner=(0.05, -0.05), neck=(3.2, 3.7), seed=11)
SLOTS = dict(skin='skin_2', hair='hair_white', cloth_a='grey_warm', cloth_b='sour_cherry')

# How the hat lies in his right hand, seen from the wrist, while he stands as `brim` in puppet-poses.ts says:
# thumbs on the brim, fingers under it, crown to whoever he talks to.
BRIM = np.array([(0.7529, -0.4034, -0.5200), (0.6561, 0.3987, 0.6407), (-0.0512, -0.8236, 0.5649)])
BRIM_AT = np.array([-8.35, -20.46, -5.93])


class SKULL(Near):
    third = 'grey_cool'
    stain = ('8A5A38', 0.26)
    # He has no half smile: what is one with others is how he looks when he would rather have been wrong about you.
    own = {'half': dict(w=2.6, corner=(-0.95, -0.75), lips=0.8, aside=0.0), 'pressed': dict(w=2.8, corner=(-0.50, -0.42), lips=0.12, push=-0.15), 'smile': dict(w=3.0, corner=(1.15, 1.35)), 'wide': dict(w=3.3),
           'tucked': dict(w=2.45, corner=(-0.15, 0.40), aside=-0.25)}

    def more(self, h):
        """What makes an egg of it: nothing sticks out from the temple to the chin."""
        for w in (1, -1):
            h.add(egg((w * 4.0, -3.2, -2.2), (3.0, 7.4, 4.8)), r=0.035)

    def stains(self, p):
        return np.maximum(spots(p, 5, 8, ((-5.0, 6.0), (7.0, 13.0), (-7.0, 2.0)), (0.2, 0.42)), spots(p, 6, 4, ((4.0, 8.0), (-1.0, 5.0), (-7.0, -1.0)), (0.2, 0.35)))


def on_face(head, skin, rng) -> dict:
    how = dict(hairs=54, r=0.078, long=4.7, hair=1.45, wild=0.45, arch=0.85, high=0.42)
    return {'brow.r': brow(head, skin, 'r', rng, **how), 'brow.l': brow(head, skin, 'l', rng, **how), 'hair': hair.hair(head, skin, 'wreath', rng, stray='white'), 'scrap': scrap(head, skin)}


def scrap(head, skin) -> Shape:
    """The corner of a page, a little curled, and what it is there for."""
    grid = np.array([[skin.on((-2.1 + 0.62 * a + 0.12 * b, head.low(-12.2) + 0.55 * b - 0.10 * a, -9.0), 0.07 + 0.16 * max(0, a * b) ** 2) for a in (-1.1, 0, 1)] for b in (-1, 0, 1.15)])
    paper = Shape.grid(grid * CM)
    if paper.face_normals()[:, 2].mean() > 0:
        paper._turn_inside_out()
    paper.smooth(40).material('paper', 'paper')
    line = trims.yarn([skin.on((-2.55, head.low(-11.9), -9), 0.13), skin.on((-1.75, head.low(-11.95), -9), 0.13)], 0.05, (1, 1), 3, 2).material('paper', 'grey_dark')
    middle = grid[1, 1]
    dot = Shape.from_faces(np.array([middle + [0.26 * np.cos(a) * (1 + 0.2 * np.sin(3 * a)), 0.24 * np.sin(a), -0.05] for a in np.radians(np.arange(8) * 45)]) * CM, [list(range(8))])
    if dot.face_normals()[0][2] > 0:
        dot._turn_inside_out()
    return hold(join(paper, line, dot.material('paper', 'red')), jaw=1.0)


def bows(f, s: str) -> Shape:
    """The laces are new. He bought them on Tuesday and has tied them so that one sees it."""
    a, k, w = f.ankle[s], f.body.foot, SIDES[s]
    turn = np.radians(-w * 7)
    put = lambda q: np.array([a[0], 0, a[2]]) + np.array([q[0] * np.cos(turn) + q[2] * np.sin(turn), q[1], -q[0] * np.sin(turn) + q[2] * np.cos(turn)]) * k
    y, z, parts = 9.0, -9.0, []
    for i in range(3):
        parts.append(trims.yarn([put((-2.4, y - 1.5 - 0.15 * i, z + 0.5 - 1.5 * i)), put((0, y - 0.25 - 0.2 * i, z - 0.1 - 1.5 * i)), put((2.4, y - 1.5 - 0.15 * i, z + 0.5 - 1.5 * i))], 0.32, (0.9, 0.9), 3, 3))
    for v in (1, -1):
        parts.append(trims.yarn([put((0, y, z)), put((v * 1.9, y + 1.2, z - 0.4)), put((v * 4.2, y - 0.5, z - 0.9)), put((v * 2.6, y - 0.6, z - 1.0)), put((0, y, z - 0.2))], 0.33, (0.9, 0.9), 3, 6))
        parts.append(trims.yarn([put((0, y, z - 0.2)), put((v * 1.8, y - 0.3, z - 2.4)), put((v * 3.7, y - 1.7, z - 4.2))], 0.30, (0.9, 0.8), 3, 3))
    parts.append(trims.yarn([put((-0.5, y + 0.1, z)), put((0.5, y + 0.1, z - 0.2))], 0.55, (0.9, 0.9), 5, 2))
    return f.shod(join(parts).material('rope', 'white').wear(0, 0), s)


def notebook() -> Shape:
    """Date, time, weather and noise since 1987; this is number forty-one. The rubber band is off a jar of jam."""
    cover = join(box(0.066, 0.112, 0.013, 0.002).move(0.006, 0, 0).material('vinyl', 'mustard'), box(0.0135, 0.1124, 0.0134, 0.002).move(-0.0325, 0, 0).material('vinyl', 'black'))
    leaves = box(0.073, 0.107, 0.0095, 0, wobble=0).move(0.003, 0, 0).material('paper', 'paper_yellow')
    band = join([box(0.0045, 0.1135, 0.0145, 0, wobble=0).move(0.022, 0, 0)]).material('rubber', 'tomato')
    label = box(0.036, 0.022, 0.0008, 0, wobble=0).move(-0.008, 0.024, -0.0068).material('paper', 'cream')
    return join(cover, leaves, band, label).wear(0.3, 0.4)


def stub() -> Shape:
    """A copying pencil, sharpened with a knife down to where it can still be held."""
    wood = tube(spline(np.array([(0, 0, 0), (0, 3.3, 0)]) * CM), 0.0036, sides=6, angle=30).material('bakelite', 'purple', 0.2)
    tip = tube(spline(np.array([(0, 3.2, 0), (0, 4.0, 0)]) * CM), 0.0026, sides=6, angle=30).material('wood', 'pine')
    lead = tube(spline(np.array([(0, 3.9, 0), (0, 4.4, 0)]) * CM), 0.0012, sides=5, angle=30).material('bakelite', 'ink')
    return join(wood, tip, lead)


def build(pack: Pack) -> None:
    pack.slots(**SLOTS)
    p = Person(pack, BODY, FACE, OLD, seed=11, face_tris=6500, mouth_tris=800, made=SKULL)
    f, n = p.frame, p.frame.nape[1]
    p.put_face(brows=(False, False))
    face = on_face(p.head, p.skin, p.rng)
    add_brows(p, face)
    p.on_head('hair', face['hair'])
    p.add('scrap', p.frame.in_head(face['scrap']))

    pullover = cloth.top(f, more=1.2, room=0.9, hem=f.hips[1] - 3.0, neck='v', deep=8.0, limp=0.8, tris=880, seed=11)
    knit = trims.Cloth(pullover)
    shirt = finer(trims.shirt_front(f, 4.4, 'white', deep=13.0), 2.4)
    band = trims.border(knit, trims.v_line(knit, f, 8.0), half=0.8, thick=0.45, ribs=0.10, colour='cloth_b', step=1.6)
    trousers = cloth.trousers(f, loose=1.4, hem=8.2, narrow=0.7, pressed=True, craft='felt', tris=780, seed=11)
    coat = cloth.top(f, more=3.1, room=2.1, hem=f.knee['r'][1] + 3.0, flare=5.0, front=(4.2, 5.6, 5.4, 7.0), neck='v', deep=7.0, craft='felt', colour='navy', limp=0.7, tris=1760, seed=57)
    on = trims.Cloth(coat)
    p.wear('coat', coat, trims.lapels(f, on, [(6.4, n - 0.5), (8.0, n - 7.0), (7.4, n - 14.0), (6.2, f.chest[1] - 7.0)], half=(1.0, 2.8, 3.6, 2.8, 0.5), thick=0.8, colour='navy'),
           trims.buttons(on, [(-7.0, f.chest[1] - 10.0 - 10.0 * i) for i in range(3)], r=1.25, colour='bakelite_brown'),
           *[trims.patch_on(on, w * 11.5, f.hips[1] - 5.0, (4.8, 1.8), colour='navy', craft='felt', thick=0.6, round_=0.0) for w in (1, -1)])
    p.wear('pullover', finer(in_sleeves(pullover, coat, by=2.2)), shirt, finer(band), finer(trims.collar(f, r=4.9, point=2.0, stand=2.2, gap=26, low=0.4), 2.4), trims.bow_tie(f, knit, 'red', wide=4.3, tilt=7.0).move(0, -0.017, -0.004),
           *[finer(trims.cuff(f, s, ribs=10)) for s in SIDES], finer(trims.hem_band(f, knit, f.hips[1] - 1.5, ribs=0.12)))
    p.wear('trousers', cloth.under(trousers, pullover, coat))
    for s, one in zip(SIDES, p.shoes('oxford', 'walnut', socks='grey_dark', laces=None)):
        p.add(f'shoe.{s}', join(one, bows(f, s)))
    p.put_hands()
    held = hats.hat('felt_brown', 'black')
    p.add('hat.held', hold(held.copy().transform(BRIM, (f.wrist['r'] + BRIM_AT) * CM), hand_r=1.0))
    p.on_head('hat.worn', hats.on_head(p.head, held))
    # Out of the pocket on his heart, and out of there into his hands.
    y = f.chest[1] - 9.5
    pocket = trims.patch_on(on, -10.0, y, (4.3, 4.6), colour='navy', craft='felt', thick=1.1, round_=0.1)
    book = notebook()
    # It has been in there every day since 1987: only a thumb's width looks out, and it hangs on his ribs. A sleeve may
    # pull at the cloth, but not at what lies behind it.
    into = on.front(-10.4, y + 1.9, 0.50)
    ribs = f._trunk(into[None])[0]
    p.add('pocket', pocket)
    p.add('notebook', hold(join(book.copy().scale(0.92), stub().scale(1.25).move(-0.045, -0.002, -0.002)).turn(x=-4, z=4).move(*(into * CM)), **dict(zip(('hips', 'waist', 'chest'), ribs))))
    p.add('notebook.held', p.limbs['l'].holding(book.copy().turn(x=90, y=180).move(0, -0.025, 0), (0, 0, -8.5)))
    p.add('pencil.held', p.limbs['r'].holding(stub().aim((0.2, 0.7, -0.5)).move(0, -0.012, -0.010), (1.2, -2.6, -9.0)))
    p.sometimes('hat.held', 'hat.worn', 'notebook', 'notebook.held', 'pencil.held')
    p.finish()
