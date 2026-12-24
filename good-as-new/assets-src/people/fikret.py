"""Fikret, 50, who drives the taxi. His left half has spent twenty summers in the window of it."""
import numpy as np

from hands.sculpt import CM, healed, pick, yarn
from lib import Pack, Shape, join, style
from lib.shape import unit
from people.kit import cloth, hair, trims
from people.kit.clay import bead
from people.kit.frame import SIDES, Body, ease, hold
from people.kit.head import Face
from people.kit.limbs import SOLID, shoe, sock
from people.kit.person import Person
from people.near import Near, add_brows, brow, brown, drawn_in, finer, one_piece, parted, rolled, strands, unfolded

PACK = 'fikret'
LIMIT = 50_000

BODY = Body(tall=164, head=1.42, legs=0.395, neck=10.0, shoulders=18.8, slope=0.0, hips=8.2, chest=(17.4, 13.0), waist=(17.8, 13.6), seat=(16.2, 13.2),
            belly=9.5, sag=0.55, stoop=8.0, arm=(23.0, 21.4), sleeve=(6.2, 5.2, 4.0), leg=(9.6, 7.0, 5.2), knock=-1.6, foot=0.98, hand=1.06)
FACE = Face(age=46, skull=(7.5, 7.5, 9.0), long=-0.6, jaw=7.3, chin=(3.0, 1.8, 2.2), chin_at=(-0.2, 0.1, -0.3), cheekbone=0.8, cheeks=(1.15, 1.3), ridge=(1.35, 1.15), brow_high=(-0.75, 0.55), tilt=(-0.35, 0.0),
            nose=1.34, nose_long=-0.5, nose_wide=1.25, hump=0.5, tip=1.2, droop=0.1, wings=(1.5, 1.4), bent=0.5, eye=1.72, eyes=((3.45, 0.0, -6.8), (-3.4, -0.05, -6.82)), open=(20.0, 28.0), below=(-23.0, -24.0), slant=-3.0,
            bags=(0.75, 0.65), hoods=(1.0, 0.8), iris=('bakelite_brown', 'walnut'), ear=(0.86, 0.90), ear_out=(20.0, 28.0), lobe=1.4, folds=1.0, crow=1.0, forehead=0.45, frown=0.35, jowl=0.8, thumbs=0.12,
            lips=0.95, red=0.30, wide=1.34, lip_high=-0.05, corner=(0.2, 1.0), teeth=('cream', None), neck=(5.7, 6.4), seed=23)
SLOTS = dict(skin='skin_2', hair='hair_black', cloth_a='brown', cloth_b='purple')


class SKULL(Near):
    stain = ('7A3F22', 0.56)
    # No shadow of a beard: beside so much sun the grey of it was a pale patch with corners. And sun covers red cheeks.
    over = 0.42
    third = 'rust_light'
    # The left corner of his mouth has its own opinion. Hurt, it has none; and when he means it, both go up.
    own = {'pressed': dict(w=2.6, corner=(-0.75, -1.60), lips=0.55), 'wide': dict(corner=(0.65, -0.05)), 'ciyk': dict(corner=(-0.30, -0.15))}

    def stains(self, p):
        """Brown on the side of the window, but not where the sunglasses were all day: round, and most of it is lid."""
        # It has no edge: over three centimetres it falls apart into freckles.
        x, y, _ = p.T
        freckles = np.sin(4.7 * x + 1.9 * y + 2.0) * np.sin(4.1 * y - 1.3 * x) + 0.6 * np.sin(8.9 * x - 3.0) * np.sin(7.7 * y + 1.0)
        side = ease((0.9 - x + 0.45 * np.sin(y * 0.9) + 1.15 * freckles) / 0.6)
        x, y, _ = self.eyes['l']
        lens = np.abs((p[:, 0] - x) / 2.55) ** 2.4 + np.abs((p[:, 1] - y + 0.1) / 2.0) ** 2.4 < 1
        return side * ~lens

    def _flushed(self, p) -> np.ndarray:
        """Red nose, red ears. Between a red cheek and a beard, what is left of his skin would be a pale patch."""
        return super()._flushed(p) * ~((np.abs(p[:, 0]) > 2.7) & (np.abs(p[:, 0]) < 7.2) & (p[:, 1] < -1.8) & (p[:, 1] > -9.0))

    def mouth(self, kind: str) -> Shape:
        """One of the upper ones is gold, and he lets people see it."""
        shape = super().mouth(kind)
        x = shape.face_centres()[:, 0] / CM
        teeth = np.array([style.surfaces[i][1] == 'cream' for i in shape.surface]) & (x > 0.75) & (x < 1.75) & (shape.face_centres()[:, 1] / CM > self.line - 0.5)
        shape.surface = np.where(teeth, style.surface('porcelain', 'mustard', 0.6), shape.surface)
        return shape


def on_face(head, skin, rng) -> dict:
    how = dict(hairs=64, r=0.10, long=5.4, hair=1.9, wild=0.35, near=0.35, high=0.72, stray='hair_black')
    brows = {f'brow.{s}': brow(head, skin, s, rng, **how) for s in SIDES}
    locks = combed(head, skin, rng)
    return {**brows, 'hair': locks, 'sunglasses': in_his_hair(head, skin, locks)}


def combed(head, skin, rng) -> Shape:
    """Six thick locks with water in them, back and a little to the side of the window, and longer in the neck than his
    wife likes. One of them has got away."""
    h = hair.coat(head, hair.line_at(8.8, 9.9, -1.8, 0.2, -6.4), 0.8, 0.7, 1.1)
    for x, high in ((4.9, 0.7), (3.0, 1.5), (1.0, 1.9), (-1.1, 1.8), (-3.1, 1.2), (-4.9, 0.5)):
        line = [skin.on((x, 9.0 - 0.02 * x * x, -9.0), 0.35), skin.on((x * 1.02 - 0.3, 12.0, -6.4), high), skin.on((x * 1.08 - 1.2, 14.0, -0.8), 0.9), skin.on((x * 1.08 - 1.9, 11.0, 7.0), 0.7), skin.on((x * 0.9 - 1.6, 5.0, 11.0), 0.5)]
        h.add(bead(line, [0.75, 1.55, 1.6, 1.5, 0.8]), r=0.0022)
    for w in (1, -1):
        for y in (0.0, 2.6):
            h.add(bead([skin.on((w * 8.0, 6.4 + y, -4.0), -0.2), skin.on((w * 9.0, 5.0 + y, 1.0), 0.1), skin.on((w * 6.5, 1.5 + y, 8.0), 0.5)], [0.6, 1.1, 0.9]), r=0.0022)
    parts = [healed(h.shape(1150, detail=0.0026, uneven=0.0006, seed=FACE.seed))]
    lock = lambda points, r, to=0.12, n=6, start=0.9: parts.append(yarn(points, r, (start, to), 4, n).material('hair', 'hair'))
    lock([skin.on((1.8, 9.6, -9.0), 0.9), skin.on((2.7, 8.3, -9.4), 1.1), skin.on((3.1, 6.9, -9.4), 0.6), skin.on((2.5, 6.0, -9.6), 0.3)], 0.62)
    for i, d in enumerate(np.linspace(-44, 44, 7)):
        high = 1.6 + 1.2 * abs(d / 44) ** 2
        line = [skin.on(hair._around(180 + d, y), off) for y, off in ((high + 0.6, -0.5), (high - 2.6, 0.55), (high - 4.4, 0.6))]
        lock([*line, line[-1] + np.array([np.sin(np.radians(d)) * -1.2, -1.3, 1.5]) + rng.uniform(-0.3, 0.3, 3)], 1.7, 0.2, 7, 0.45)
    return head.weigh(join(parts).wear(0, 0.4))


def in_his_hair(head, skin, locks: Shape) -> Shape:
    """Pushed up in May and not needed before his eyes since: they have made themselves a place there."""
    shape = trims.glasses(head, skin, 'brass', 'oil_black', wide=2.55, tall=2.0, r=0.17, square=0.4, dark=True, up=True)
    up = ease((shape.v[:, 1] / CM - 2.0) / 9.0)
    shape.v[:, 0] *= 1 - 0.13 * up
    shape.v[:, 1] -= 1.2 * up * CM
    shape.v[:, 2] += 0.5 * up * CM
    # Their arms are made anew: along the hair and into it above the ears.
    piece, z = strands(shape), shape.v[:, 2] / CM
    of = np.repeat(piece, shape.counts)
    arms = [i for i in range(piece.max() + 1) if np.ptp(z[shape.corners[of == i]]) > 5]
    front = pick(shape, ~np.isin(piece, arms))
    on, parts = hair.Skin(locks), [front]
    for i in arms:
        mine = shape.v[np.unique(shape.corners[of == i])] / CM
        w = np.sign(mine[:, 0].mean())
        hinge = mine[mine[:, 2] < mine[:, 2].min() + 0.6].mean(0)
        end = np.array([w * 8.0, 4.6, 0.4])
        way = [on.on(hinge * (1 - t) + end * t + [w * 1.5, 0.8, 0], off) for t, off in ((0.35, 0.22), (0.7, 0.10))]
        parts.append(yarn([hinge, *way, on.on(end, -0.45), on.on(end + [0, -1.2, 1.8], -0.9)], 0.16, (1, 0.9), 4, 9).material('bakelite', 'brass', 0.4))
    return hold(join(parts).wear(0.2, 0.4), head=1.0)


def shells(at, seed: int, size=1.15) -> Shape:
    """What is left of a sunflower seed: two halves of a boat, striped. They are wherever he has been."""
    rng, parts = np.random.default_rng(seed), []
    for p, out in at:
        long, wide = size * rng.uniform(0.85, 1.15), size * 0.42
        rim = np.array([(0, 0.02, -long), (wide, 0.10, -0.1), (0, 0.02, long), (-wide, 0.10, -0.1), (0, 0.34 * size, 0)])
        one = Shape.from_faces(rim * CM, [[0, 4, 1], [1, 4, 2], [2, 4, 3], [3, 4, 0]]).smooth(30)
        if one.face_normals()[:, 1].mean() < 0:
            one._turn_inside_out()
        one.material('paper', 'charcoal').material('paper', 'cream', where=lambda q, n: q[:, 0] > 0)
        parts.append(one.turn(y=rng.uniform(0, 360)).aim(out).move(*(np.asarray(p) * CM)))
    return join(parts).wear(0, 0.3)


def trodden(f, s: str, shape: Shape) -> Shape:
    """He gets in and out of them forty times a day. The heels gave up in spring."""
    p = shape.v / CM
    a = f.ankle[s]
    behind = ease((p[:, 2] - a[2] - 0.6) / 3.2)
    high = np.maximum(p[:, 1] - 2.6, 0)
    shape.v[:, 1] -= high * 0.74 * behind * CM
    shape.v[:, 2] += 0.12 * high * behind * CM
    return shape


def build(pack: Pack) -> None:
    pack.slots(**SLOTS)
    p = Person(pack, BODY, FACE, SOLID, seed=23, face_tris=6500, mouth_tris=800, right=dict(skin='skin_1', bare=1.32), left=dict(nail='skin_2', bare=1.32), made=SKULL)
    f, n = p.frame, p.frame.nape[1]
    belly, chest_y = f.waist[1], f.chest[1]
    p.put_face(brows=(False, False))
    face = on_face(p.head, p.skin, p.rng)
    add_brows(p, face)
    p.on_head('hair', unfolded(face['hair']))
    p.on_head('sunglasses', face['sunglasses'])

    shirt = cloth.top(f, more=1.6, room=1.6, hem=f.hips[1] - 6.5, flare=0.8, sleeves=0.80, neck='v', deep=9.0, craft='weave', limp=1.0, tris=2100, seed=23)
    on = trims.Cloth(shirt)
    chest = trims.chest(f, 7.4, 'skin')
    line = [(0.2, y) for y in (chest_y - 2.0, belly + 4.0, belly - 5.0, f.hips[1] - 6.0)]
    front = trims.border(on, [on.front(*q) for q in line], half=1.5, thick=0.35, craft='weave', step=2.4)
    # The one in the middle does the work of three.
    pulls = [trims.border(on, [on.front(w * 1.4, y), on.front(w * 5.2, y + d), on.front(w * 9.0, y + 2.4 * d)], half=(0.75, 0.5, 0.15), thick=0.42, craft='weave', step=1.6) for y in (belly + 2.6,) for w in (1, -1) for d in (1.3, -1.2)]
    pocket = trims.patch_on(on, -8.2, chest_y - 7.0, (3.7, 4.1), colour='cloth_b')
    arms, c = np.zeros(len(shirt.counts), bool), shirt.face_centres() / CM
    for s, w in SIDES.items():
        q, down = c - f.shoulder[s], unit(f.elbow[s] - f.shoulder[s])
        arms |= (c[:, 0] * w > 0) & (q @ down > 2.0) & (np.linalg.norm(q - (q @ down)[:, None] * down, axis=1) < 9.5)
    # A jacket lies on his back and his arms, and nobody sees what is left out below it.
    arms |= (c[:, 2] > 3.0) & (c[:, 1] > f.hips[1] + 0.5) & (c[:, 1] < n - 5.0)
    sleeves, rest = parted(finer(shirt, 2.0), arms)
    p.wear('sleeves', sleeves, *[finer(rolled(f, s, r=BODY.sleeve[1] + 2.2), 2.0) for s in SIDES])
    p.wear('shirt', rest, chest, finer(front, 2.0), *[finer(one, 2.0) for one in pulls],
           trims.buttons(on, [(0.2, y) for y in (chest_y - 5.5, belly + 2.6, belly - 5.5)], r=0.8, colour='cream', off=0.75),
           finer(trims.camp_collar(f, on, deep=9.0), 2.0), finer(pocket, 2.0), trims.chain(f, trims.Cloth(chest), deep=8.2, r=0.34),
           finer(trims.hem_band(f, on, f.hips[1] - 5.6, half=1.0, craft='weave', thick=0.3), 2.0))
    ledge = [on.at((x, y, -40)) for x, y in ((3.6, belly + 6.0), (-4.8, belly + 5.0), (6.8, belly + 1.5), (-2.2, belly + 8.0), (1.6, chest_y - 9.5))]
    into = trims.Cloth(pocket).front(-8.0, chest_y - 3.2, 0.1)
    seeds = [(into + [0.7 * i - 1.4, 0.25 * (i % 2), 0.1 * i], (0.1 * i - 0.2, 1, -0.6)) for i in range(5)]
    p.add('shells', on.sew(shells([(q + n * 0.12, n) for q, n in ledge] + seeds, 9)))
    jacket = cloth.top(f, more=3.6, room=2.9, hem=f.hips[1] - 2.0, front=(6.0, 9.0, 11.0, 10.5), neck='round', deep=2.0, craft='vinyl', colour='walnut', limp=1.3, tris=1700, seed=54)
    over = trims.Cloth(jacket)
    p.wear('jacket', jacket, trims.lapels(f, over, [(7.0, n - 0.5), (8.4, n - 6.0), (9.4, n - 12.0), (10.4, chest_y - 4.0)], half=(1.0, 2.8, 3.4, 2.0, 0.4), craft='vinyl', colour='walnut', thick=0.7),
           *[trims.cuff(f, s, r=BODY.sleeve[2] + 2.9, ribs=12, colour='brown') for s in SIDES], trims.hem_band(f, over, f.hips[1] - 1.0, colour='brown', ribs=0.12))
    p.wear('trousers', cloth.under(drawn_in(cloth.trousers(f, loose=1.5, hem=6.4, craft='felt', tris=1150, seed=23), f.hips, f.hips[1] - 6.0, 0.13), shirt))
    for s in SIDES:
        p.add(f'shoe.{s}', join(trodden(f, s, shoe(f, s, 'loafer', 'oil_black').copy()), sock(f, s, 'white')))
    p.put_hands()
    for s in SIDES:                                              # clean arms: what is dark on them is the sun
        arm = next(node for node in p.nodes if node.name == f'hand.{s}').shape
        arm.point['auto_dirt'] = arm.point['auto_dirt'] * 0.25
        one_piece(arm, f, s)
    brown(arm)
    p.add('watch', trims.watch(f, 'l', 'brass', 'cream', at=0.80, thick=0.9))
    p.add('bracelet', trims.bangle(f, 'r', at=0.86))
    p.sometimes('jacket')
    p.finish()
