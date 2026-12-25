"""Her father, 61: somebody who had made up his mind to be stern today, and his face hasn't been told. Her nose, thirty-five
years further on, between two handles of ears. He has dyed his moustache for the day and forgotten the brows. The suit
is the one he was married in, and it remembers somebody else; in its pocket is a handkerchief like a map.
"""
import numpy as np

from hands.sculpt import CM, bead, egg, yarn
from lib import Pack, Shape, join, lathe
from lib.shape import unit
from people.bride import both, rose
from people.kit import cloth, hair, trims
from people.kit.frame import SIDES, Body, hold
from people.kit.head import Face
from people.kit.limbs import OLD
from people.kit.person import Person
from people.near import Near, add_brows, brow, finer, in_sleeves, moustache, spots

PACK = 'bride_father'
LIMIT = 50_000

BODY = Body(tall=167, head=1.38, legs=0.425, neck=10.6, shoulders=16.2, slope=1.6, hips=7.4, chest=(14.6, 11.2), waist=(14.4, 11.6), seat=(14.6, 11.8), belly=5.5, sag=0.40, stoop=7.5,
            arm=(24.2, 22.8), sleeve=(5.0, 4.2, 3.2), leg=(8.2, 6.0, 4.4), knock=-0.6, foot=1.0, hand=1.0)
FACE = Face(age=60, skull=(7.7, 8.2, 9.4), long=1.0, jaw=5.9, chin=(2.0, 1.5, 1.7), chin_at=(0.1, 0.3, 0.9), cheekbone=0.9, cheeks=(0.35, 0.5), ridge=(0.55, 0.5), brow_high=(0.95, 1.15), tilt=(0.75, 0.95),
            nose=1.40, nose_long=1.25, nose_wide=0.82, hump=1.45, tip=1.12, droop=0.75, wings=(1.0, 1.08), bent=0.14, eye=1.90, eyes=((3.55, 0.05, -6.7), (-3.5, 0.15, -6.72)), open=(21.0, 19.0), below=(-27.0, -28.0),
            slant=10.0, bags=(1.05, 1.15), hoods=(0.75, 0.9), iris=('olive', 'oak'), ear=(1.08, 1.12), ear_out=(42.0, 50.0), lobe=1.7, folds=0.8, crow=0.5, forehead=0.95, frown=0.1, jowl=0.6, thumbs=0.12,
            lips=0.75, red=0.36, flush=1.15, wide=1.14, corner=(-0.15, -0.3), teeth=('cream', 4), neck=(4.3, 4.9), cords=0.95, seed=61)
SLOTS = dict(skin='skin_2', hair='hair_black', cloth_a='navy', cloth_b='sour_cherry', extra='white')


class SKULL(Near):
    third = 'mustard'
    tapers = 0.9
    stain = ('8A5A38', 0.24)
    own = {'pressed': dict(w=2.6, corner=(-0.95, -0.8), lips=0.5, push=0.12), 'half': dict(corner=(-0.5, 1.3)), 'closed': dict(corner=(-0.25, -0.35))}

    def stains(self, p):
        return np.maximum(spots(p, 9, 9, ((-5.5, 5.5), (7.5, 12.5), (-7.0, 4.0)), (0.2, 0.42)), spots(p, 4, 4, ((-8.0, -4.5), (-1.0, 4.0), (-7.0, -1.0)), (0.2, 0.3)))

    def blood(self, p):
        """The tip of his nose, and under his eyes: since this morning, on and off."""
        x, y, z = p.T
        nose = np.clip(1.3 - np.linalg.norm((p - [0, self.low(-6.0) - 0.8, -11.6]) / [2.3, 2.0, 2.4], axis=1), 0, 1)
        eyes = np.max([np.clip(1.2 - np.linalg.norm((p - at - [0, -2.0, -1.0]) / [2.2, 0.9, 2.0], axis=1), 0, 1) for at in self.eyes.values()], axis=0)
        return np.maximum(nose, 0.8 * eyes)


def three_hairs(head, skin, rng) -> Shape:
    """What there is of it was combed over with water at seven, and has got up again since."""
    whole = hair.hair(head, skin, 'wreath', rng, colour='hair', stray='hair', tris=640)
    parts = [whole]
    for i, (z, high, away) in enumerate(((-5.4, 0.35, 0.0), (-3.6, 0.45, 0.5), (-1.6, 0.4, 0.0), (0.6, 0.5, 2.6), (2.6, 0.4, 0.2))):
        line = [skin.on((7.0, 10.0, z + 1.0), 0.2), skin.on((4.2, 13.0, z), high), skin.on((0.4, 14.0, z - 0.4), high), skin.on((-3.6, 13.0, z), high + away * 0.5), skin.on((-6.4, 10.6, z + 0.5), high + away)]
        parts.append(hold(yarn(line, 0.36, (0.8, 0.25), 4, 9).material('hair', 'hair', 0.3), head=1.0))
    return join(parts).wear(0, 0.3)


def behind_his_neck(f, on) -> Shape:
    """From one lapel to the other. It has stood off a little ever since the shoulders under it became less."""
    way = unit(f.skull - f.nape)
    back = np.cross([1.0, 0, 0], way)
    points = []
    for degrees in (100, 75, 42, 0, -42, -75, -100):
        k = np.radians(degrees)
        above = f.nape + way * 12 + (np.cos(k) * back + np.sin(k) * np.array([1.0, 0, 0])) * 7.7
        hit = on.tree.ray_cast(tuple(above * CM), tuple(-way))[0]
        points.append(on.at(np.array(hit) / CM if hit is not None else above - way * 12)[0])
    return trims.border(on, points, half=[0.7, 1.7, 2.3, 2.4, 2.3, 1.7, 0.7], thick=1.2, craft='felt', colour='cloth_a', step=3.0, sink=0.4)


def flower(cloth_, x, y) -> Shape:
    """Out of his daughter's bouquet, on its left leg a fern, and all of it a little bigger than it ought to be."""
    rng = np.random.default_rng(3)
    p, n = cloth_.at(cloth_.front(x, y))
    parts = [rose(2.5, 'tomato', rng).aim(unit(n + [0, 0.45, 0])).move(*((p + n * 1.1) * CM))]
    for k in (-0.9, -0.3, 0.4):
        tip = p + n * 0.5 + np.array([k * 3.0, -3.4 - 0.6 * abs(k), -0.2])
        parts.append(yarn([p + n * 0.7, (p + tip) / 2 + n * 0.9, tip], 0.42, (0.6, 0.2), 3, 4).material('felt', 'green'))
    parts.append(yarn([p + n * 0.6, p + n * 0.6 + [0.2, -2.6, 0], p + n * 0.4 + [-0.2, -4.6, 0]], 0.22, (0.9, 0.9), 3, 3).material('bakelite', 'green_dark'))
    return cloth_.sew(join(parts).wear(0, 0.2), stiff=True)


# --- the handkerchief -----------------------------------------------------------------------------------------------------

def checks(shape: Shape, u, v) -> Shape:
    """White, with blue lines near its edge: they come in sixes, from the market."""
    line = np.minimum(np.minimum(np.abs(np.abs(u) - 0.80), np.abs(np.abs(v) - 0.80)), np.minimum(np.abs(np.abs(u) - 0.62), np.abs(np.abs(v) - 0.62))) < 0.055
    return shape.material('weave', 'white').material('weave', 'blue', where=lambda *_: line)


def both_sides(p, u, v) -> Shape:
    faces = lambda q: (q[:-1, :-1] + q[1:, :-1] + q[1:, 1:] + q[:-1, 1:]).reshape(-1) / 4
    return both(checks(Shape.grid(p * CM).smooth(80), faces(u), faces(v)))


def spread() -> Shape:
    """Held in the middle of its upper edge, before a face: from ear to ear, and down to the tie. Origin in the palm, the
    fingertips towards +Z, up through the fist +Y."""
    n = 19
    v, u = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, n), indexing='ij')
    down = (v + 1) / 2
    wide = 9.0 + 11.0 * down ** 0.7
    fold = np.cos(u * 8.0 + 0.6 * np.sin(down * 3)) * (0.5 + 2.2 * down)
    p = np.stack([-1.0 + fold * 0.8, 3.0 - 38.0 * down - 7.0 * np.abs(u) ** 1.5 * (1 - down), 3.4 + u * wide + 0.8 * np.sin(5 * u + 1)], -1)
    return both_sides(p, u, v).wear(0, 0.2)


def in_pocket(cloth_, x, y) -> Shape:
    """Two corners of it. The rest is what makes that side of his chest look like a pigeon."""
    parts = []
    for dx, lean, tall in ((1.5, 14, 3.9), (-0.9, -10, 4.6), (0.4, 3, 3.2)):
        p, n = cloth_.at(cloth_.front(x + dx, y))
        k = np.radians(lean)
        up, side = np.array([-np.sin(k), np.cos(k), 0]), np.array([np.cos(k), np.sin(k), 0])
        q = np.array([p - side * 2.2 - up * 1.2, p + side * 2.2 - up * 1.2, p + up * tall, p + n * 1.3 + up * 1.0]) + n * 0.35
        parts.append(Shape.from_faces(q * CM, [[0, 3, 2], [3, 1, 2], [0, 1, 3]]).smooth(30).material('weave', 'white'))
        edge = [q[0] + n * 0.06, q[2] + n * 0.06, q[1] + n * 0.06]
        parts.append(yarn([edge[0] * 0.6 + edge[1] * 0.4 + n * 0.1, edge[1] - up * 0.7 + n * 0.12, edge[2] * 0.6 + edge[1] * 0.4 + n * 0.1], 0.13, (1, 1), 3, 4).material('weave', 'blue'))
    for one in parts[::2]:
        if one.face_normals()[:2, 2].mean() > 0:
            one._turn_inside_out()
    return cloth_.sew(join(parts).wear(0, 0.2), stiff=True)


def build(pack: Pack) -> None:
    pack.slots(**SLOTS)
    p = Person(pack, BODY, FACE, OLD, seed=61, face_tris=6500, mouth_tris=800, made=SKULL)
    f, n = p.frame, p.frame.nape[1]
    p.put_face(brows=(False, False))
    how = dict(hairs=58, r=0.088, long=4.9, hair=1.75, wild=0.55, arch=0.55, high=0.52, colour='hair_grey', stray='white')
    add_brows(p, {f'brow.{s}': brow(p.head, p.skin, s, p.rng, **how) for s in SIDES})
    p.on_head('hair', three_hairs(p.head, p.skin, p.rng))
    p.on_head('moustache', moustache(p.head, p.skin, p.rng, hairs=(24, 28), r=0.085, wide=3.7, drop=0.5, full=0.95))

    belt = f.waist[1]
    shirt = cloth.top(f, more=0.9, room=0.8, hem=f.hips[1] - 1.0, sleeves=1.45, craft='weave', colour='white', limp=0.6, tris=900, seed=61)
    trousers = cloth.trousers(f, loose=1.0, hem=11.5, narrow=0.2, pressed=True, craft='felt', tris=820, seed=61)
    # It closes over one button, and that one is working.
    jacket = cloth.top(f, more=2.1, room=1.3, hem=f.hips[1] - 12.0, flare=2.0, sleeves=1.80, front=(4.6, 5.0, 0.6, 5.2), neck='v', deep=8.0, craft='felt', colour='cloth_a', limp=0.9, tris=1700, seed=62)
    on = trims.Cloth(jacket)
    button_y = f.chest[1] - 14.5
    points = [(6.2, n - 0.8), (9.6, n - 6.0), (9.8, n - 12.0), (4.4, button_y + 2.5)]
    p.wear('suit', jacket, trims.lapels(f, on, points, half=(1.0, 3.4, 4.4, 3.0, 0.5), thick=0.8, colour='cloth_a'), behind_his_neck(f, on),
           trims.buttons(on, [(-1.4, button_y)], r=1.3, colour='bakelite_brown'),
           *[trims.patch_on(on, w * 10.6, f.hips[1] - 3.0, (4.8, 1.7), colour='cloth_a', craft='felt', thick=0.6, round_=0.0) for w in (1, -1)])
    under = trims.Cloth(shirt)
    p.wear('shirt', finer(in_sleeves(cloth.under(shirt, trousers, by=1.6), jacket, by=1.6)), finer(trims.collar(f, r=5.9, point=4.0, stand=2.4, gap=34), 2.0), trims.tie(f, under, 'cloth_b', wide=4.4, end=belt + 2.0),
           *[trims.cuff(f, s, at=(0.76, 0.97), ribs=0, craft='weave', colour='white', deep=0.7) for s in SIDES],
           *[hold(lathe([(0, -0.3), (0.8, -0.3), (0.8, 0.3), (0, 0.35)], 0, 8, steps=1, wobble=0).scale(CM).material('brass', 'brass', 0.5).aim((w, -0.1, -0.5)).move(*((f.elbow[s] * 0.13 + f.wrist[s] * 0.87 + [w * 4.2, 0.4, -2.0]) * CM)), **{f'roll_{s}': 1.0}) for s, w in SIDES.items()])
    p.wear('trousers', cloth.under(trousers, shirt, jacket))
    for s, one in zip(SIDES, p.shoes('oxford', 'oil_black', socks='white', laces='black')):
        p.add(f'shoe.{s}', one)
    p.put_hands()
    p.add('flower', flower(on, -8.6, n - 9.6))
    p.add('hanky', in_pocket(on, -9.4, f.chest[1] - 5.0))
    p.sometimes('hanky')
    pack.add('hanky.held', spread(), lods=(0.5, 0.2), allow=('floating',))
    p.finish()
