"""The shut shop to the left of Cengiz. KARDEŞLER, "Brothers", tuned carburettors here until there was
nothing left to tune. The letters are gone and can still be read, because the sun hadn't got to what was
behind them. The courier goes on putting his slips under the shutter.
"""
import numpy as np

from lib import *
from lib.chance import noise
from lib.lean import brick, cut_out, face, showing, wire
from shop.building_hand import write
from shop.building_skin import Spot, crack, fallen, smear

from street.front_house import aerial, body, chimney, gutter, pipe_chimney, roof_edge, shutters, slab_roof, tank, window
from street.front_plan import THERE, letters, low_ball, shutter

X0, X1 = 4.6, 9.8
GATE = (5.45, 9.15, 2.72)
ROOF = 6.05


def house(pack: Pack) -> None:
    f = THERE
    rng = chance('ghost', 1)
    w1 = window(f, 6.15, 4.28, 0.95, 1.15, ('wood_painted', 'grey_warm'), seed=21, behind=[])
    w2 = window(f, 8.45, 4.28, 0.95, 1.15, ('wood_painted', 'grey_warm'), seed=22, behind=[face(np.array([(-0.47, 0.0), (0.1, 0.0), (-0.2, 0.55), (-0.47, 0.8)]), 0.004).material('lens', 'soot', -0.8)])
    spots = [Spot(fallen((9.45, 1.0), 0.5, 1.5, 41), ('concrete', 'brick', -0.3), -0.02, 0.014), Spot(fallen((5.0, 3.4), 0.55, 0.45, 42), ('concrete', 'brick', -0.3), -0.02, 0.014), Spot(fallen((7.2, 5.65), 1.3, 0.42, 43), ('concrete', 'brick', -0.3), -0.02, 0.014),
             Spot(smear((7.3, 4.75), 0.62, 1.1, 44), ('plaster', 'plaster_old', -0.2), 0, step=0.4), Spot(smear((9.35, 3.6), 0.5, 0.8, 45), ('plaster', 'concrete', -0.2), 0.006, 0.02),
             crack([(4.95, 5.9), (5.2, 5.0), (5.05, 4.0), (5.3, 3.0)], 0.026, 46), crack([(9.0, 5.9), (9.2, 5.0), (9.05, 4.1)], 0.02, 47)]
    wall = f.wall(X0, X1, 0, ROOF, gates=(GATE,), holes=[w1[0], w2[0]], spots=spots, look=('plaster', 'plaster_green', -0.3), step=0.95, top=[(X0, ROOF - 0.05), (6.6, ROOF + 0.03), (X1, ROOF - 0.02)], sides=('plaster', 'concrete'), seed=23)
    wall.paint('dirt', lambda p, n: np.clip(0.9 * np.exp(-p[:, 1] / 0.5) + 0.7 * np.clip((p[:, 1] - 5.2) / 0.8, 0, 1) * (0.5 + noise(p * [1, 0.1, 1], 0.25, 3)) + 0.22 + 0.25 * noise(p, 1.1, 6), 0, 0.95))
    pack.add('ghost-house', join(wall, body(f, X0, X1, ROOF, 8.6, ('plaster', 'concrete', -0.2)), roof_edge(f, X0 - 0.03, X1 + 0.05, ROOF - 0.03, seed=5), slab_roof(f, X0, X1, ROOF - 0.3, 8.6), w1[1], w2[1]))
    pack.add('ghost-shutters', join(shutters(f, 6.15, 4.28, 0.95, 1.15, ('wood_painted', 'turquoise', -0.3), 3), shutters(f, 8.45, 4.28, 0.95, 1.15, ('wood_painted', 'turquoise', -0.3), 4, fallen=-13)), allow=('floating',))

    # Where the letters of the sign were screwed on, the wall kept its colour.
    band = face(smear((0, 0), 4.3, 0.66, 51)).material('paint', 'beige', -0.6)
    scar = letters('KARDEŞLER', 0.36, 3.3, 'slab', 0.4).move(0, 0.003, -0.05).material('paint', 'green', -0.6)
    holes = join(*[face(disc(0.012, 5), 0.005).move(float(x), 0, float(z)) for x in np.linspace(-1.6, 1.6, 9) for z in (-0.2, 0.09)]).material('rust', 'rust')
    one = join(letters('K', 0.36, 0.33, 'slab', 0.4)).turn(y=38).move(-1.62, 0.012, 0.2).material('enamel', 'yellow', -0.4)     # the last of nine, by one screw
    small = letters('1961', 0.12, 0.42, 'slab', 0.5).move(1.55, 0.003, 0.225).material('paint', 'green', -0.6)
    pack.add('ghost-letters', f.lay(join(band, scar, holes, one, small), 7.3, 3.34, 0.004), allow=('floating',))

    # The shutter: rust from below, the oldest paint in the middle, and on it what they did for a living.
    x0, x1, high = GATE
    tin = shutter(f, x0 + 0.02, x1 - 0.02, 0.05, high, -0.09, 23, ('paint', 'grey_cool', -0.4), 0.022, 7, segments=15)
    tin.material('rust', 'rust', where=lambda p, n: noise(p, 0.55, 11, 2) - 0.5 * p[:, 1] + 0.25 + 0.5 * (np.abs(p[:, 0] - 7.3) > 1.72) > 0.1).material('paint', 'plaster_blue', -0.4, where=lambda p, n: (noise(p, 0.8, 13) > 0.12) & (p[:, 1] > 1.0))
    tin.dent((8.3, 0.8, 19.87), 0.6, 0.07, towards=(0, 0, 1))
    guides = [f.block(x - 0.05, x + 0.05, 0, high + 0.02, -0.12, -0.03, 0.006).material('rust', 'rust') for x in (x0 + 0.02, x1 - 0.02)]
    foot = f.block(x0 + 0.06, x1 - 0.06, 0.0, 0.075, -0.115, -0.055, 0.008).material('rust', 'rust')
    housing = f.block(x0 - 0.12, x1 + 0.12, high - 0.02, high + 0.26, 0.0, 0.17, 0.02, (4, 0, 0), open_=(f.back,), wobble=0.01).material('rust', 'rust_light').material('paint', 'plaster_blue', -0.4, where=lambda p, n: noise(p, 0.5, 15) > -0.05)
    def on_slats(s: Shape) -> Shape:
        """Paint on a shutter is broken wherever two slats meet."""
        s.dense(0.14)
        keep = noise(s.face_centres(), 0.3, 17, 2) > -0.34
        used, corners = np.unique(s.corners[np.repeat(keep, s.counts)], return_inverse=True)
        return Shape(s.v[used], s.counts[keep], corners.reshape(-1)).project(seed=2)
    old = join(on_slats(letters('KARBÜRATÖR', 0.36, 2.75, 'plate', 0.3)).move(0, 0, -0.42), on_slats(letters('AYARI', 0.36, 1.35, 'plate', 0.3)).move(-0.1, 0, 0.12)).material('paint', 'cream', -0.7)
    chalk = write('KİRALIK', 0.20, 0.03, 5).centre('xz').move(0.85, 0.001, 0.62).material('paint', 'tomato', -0.5)
    number = write('SAHİBİNDEN', 0.10, 0.018, 7).centre('xz').move(0.85, 0.001, 0.83).material('paint', 'tomato', -0.5)
    lock = join(f.block(7.36, 7.46, 0.10, 0.2, -0.05, -0.01, 0.01).material('brass', 'brass'), wire([(7.385, 0.19, 19.83), (7.385, 0.25, 19.83), (7.435, 0.25, 19.83), (7.435, 0.19, 19.83)], 0.008, 5).material('steel', 'steel'))
    pack.add('ghost-gate', join(tin, *guides, foot, housing, lock).paint('dirt', lambda p, n: np.clip(0.2 + 0.8 * np.exp(-p[:, 1] / 0.35), 0, 0.9)))
    pack.add('ghost-gate_words', f.lay(join(old, chalk, number), 7.3, 1.62, -0.061), allow=('floating',))

    # A year of slips and one letter with a window in it; weeds; a chair nobody took away.
    slips = []
    for i in range(9):
        slips.append(cut_out(rect(0.13, 0.19, 0.0), 0.003, 0.0).warp(lambda p: p + np.outer(0.06 * p[:, 0] ** 2 * 10, [0, 1, 0])).turn(y=float(rng.uniform(0, 360)), x=float(rng.normal(0, 4))).move(float(rng.normal(7.0, 0.45)), 0.018 + 0.004 * i, float(rng.uniform(19.45, 19.72))).material('paper', ('paper', 'paper_yellow', 'chalk', 'wool_cream')[i % 4], -0.2))
    slips += [f.lay(cut_out(rect(0.14, 0.2, 0.0), 0.003, 0.0).material('paper', c), x, 0.16, -0.03, turn=t) for x, t, c in ((6.2, 8, 'paper_yellow'), (6.42, -14, 'paper'), (8.6, 5, 'chalk'))]
    weeds = []
    for x, k in ((4.8, 1.2), (5.6, 0.8), (7.9, 0.7), (8.9, 1.3), (9.4, 1.6), (9.62, 1.1)):
        for _ in range(7):
            a, long = rng.uniform(0, 360), rng.uniform(0.14, 0.32) * k
            blade = Shape.from_faces([(-0.013, 0, 0), (0.013, 0, 0), (0.017, long * 0.6, long * 0.2), (0, long, long * 0.55), (-0.01, long * 0.6, long * 0.2)], [[0, 1, 2, 3, 4]])
            weeds.append(join(blade, showing(blade.copy(), (0, 0, 1)).move(0, 0, 0.001)).turn(y=float(a)).move(x + float(rng.normal(0, 0.06)), 0, 19.74 - float(rng.uniform(0, 0.1))))
    pack.add('ghost-litter', join(*slips, join(*weeds).project().material('sponge', 'olive')), allow=('floating',))

    # A fig that sowed itself in the gutter and has been the only one doing well here since.
    limbs = [wire([(0, -0.25, 0), (0.05, 0.25, -0.12), (-0.05, 0.75, -0.2), (0.1, 1.15, -0.16)], 0.032, 5, 'soft'), wire([(0.03, 0.3, -0.12), (0.4, 0.62, -0.28), (0.62, 0.95, -0.3)], 0.02, 4, 'soft'), wire([(0.0, 0.5, -0.17), (-0.4, 0.7, -0.35), (-0.6, 0.6, -0.42)], 0.018, 4, 'soft')]
    tufts = [low_ball(r * 0.52, 6, 4).move(*(np.array(at) + d * r * 0.62)) for i, (r, at) in enumerate(((0.33, (0.1, 1.2, -0.16)), (0.27, (0.62, 1.0, -0.3)), (0.24, (-0.6, 0.62, -0.42)), (0.22, (-0.12, 0.85, -0.25)))) for d in [v / np.linalg.norm(v) for v in rng.normal(size=(6, 3))]]
    pack.add('ghost-fig', join(join(*limbs).material('wood', 'wool_grey'), join(*tufts).smooth(180).project(seed=4).material('sponge', 'green')), at=(5.3, ROOF, 19.85), allow=('floating',))
    pack.add('ghost-roof', join(tank((8.4, ROOF - 0.3, 22.0), 0.45, 1.15, ('rust', 'rust'), 0.45, -12, 3), aerial((7.1, ROOF - 0.3, 20.8), 1.7, 120, 5, 5).turn_about('x', 14, at=(7.1, ROOF, 20.8)), chimney((9.3, ROOF - 0.3, 21.2), 0.38, 0.85, ('plaster', 'plaster_old'), False, 4), pipe_chimney((4.95, 5.2, 19.68), 1.5)), allow=('floating',))
    pack.add('ghost-hung', gutter(f, 9.68, 0.1, ROOF - 0.08, kink=0.0), allow=('floating',))


def build(pack: Pack) -> None:
    house(pack)
