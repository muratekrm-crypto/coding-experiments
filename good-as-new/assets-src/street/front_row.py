"""Everybody else in the street, until somebody builds them for good: one house for each plot of
src/content/places/street.ts, with its own height, colour, trade and sign, and its door where it will be.

Each is `row-<plot>` with nothing in it that belongs to a neighbour, so they can be replaced one by one.
Nobody looks into them: behind an open door is a room as deep as the light reaches.
"""
import numpy as np

from lib import *
from lib.chance import noise
from lib.lean import brick, cut_out, face, peg, showing, wire
from shop.building_parts import strip
from shop.building_skin import Spot, blot, box_, crack, fallen, smear

from street.front_house import aerial, balcony, body, chimney, cold_box, dish, drape, flowerpot, gutter, newspaper, pipe_chimney, roof_edge, slab_roof, sun_heater, tank, lit, washing, window
from street.front_plan import PLOTS, corrugated, letters, low_ball, quad, shutter, side_of
from street.front_scrap import car_door

BRICK = ('concrete', 'brick', -0.3)


def _shell(name: str, high: float, look, gates=(), windows=(), spots=(), deep=8.0, step=1.8, flat=True, seed=1, dirt=0.25, top=None) -> list[Shape]:
    """Walls and roof of one plot, with its windows set in, and a dark room behind every open gate."""
    f, (_, x0, x1, _) = side_of(name), PLOTS[name]
    wall = f.wall(x0, x1, 0, high, gates=gates, holes=[w[0] for w in windows], spots=spots, look=look, step=step, top=top, seed=seed, deep=0.2)
    wall.paint('dirt', lambda p, n: np.clip(0.75 * np.exp(-p[:, 1] / 0.45) + 0.55 * np.clip((p[:, 1] - high + 0.9) / 0.9, 0, 1) * (0.5 + noise(p * [1, 0.1, 1], 0.4, seed)) + dirt * (0.6 + noise(p, 1.6, seed + 1)), 0, 0.9))
    parts = [wall, body(f, x0, x1, high, deep, look), *[w[1] for w in windows]]
    if flat:
        parts += [roof_edge(f, x0 - 0.03, x1 + 0.03, high - 0.03, seed=seed), slab_roof(f, x0, x1, high - 0.02, deep)]
    for g in gates:
        parts.append(_room(f, *g, seed))
    return parts


def _room(f, x0, x1, high, seed) -> Shape:
    z0, z1 = f.z - f.s * 0.2, f.z - f.s * 3.6
    a, b = x0 - 0.5, x1 + 0.5
    h = high + 0.3
    walls = [showing(quad((a, 0, z1), (b, 0, z1), (b, h, z1), (a, h, z1)), (0, 0, f.s)), showing(quad((a, 0, z0), (a, 0, z1), (a, h, z1), (a, h, z0)), (1, 0, 0)), showing(quad((b, 0, z0), (b, 0, z1), (b, h, z1), (b, h, z0)), (-1, 0, 0)),
             showing(quad((a, h, z0), (b, h, z0), (b, h, z1), (a, h, z1)), (0, -1, 0))]
    ground = showing(quad((a, 0.002, f.z), (b, 0.002, f.z), (b, 0.002, z1), (a, 0.002, z1)), (0, 1, 0)).material('concrete', 'concrete_dark', -0.2)
    rng = chance('room', seed)
    dark = join(*walls).material('plaster', 'grey_dark', -0.4)
    shelf = [f.block(a + 0.1, b - 0.1, y, y + 0.05, -3.55, -3.1, 0.006).material('wood', 'walnut') for y in (0.9, 1.6)]
    for y in (0.95, 1.65):
        x = a + 0.2
        while x < b - 0.5:
            w, h_ = rng.uniform(0.2, 0.5), rng.uniform(0.16, 0.42)
            shelf.append(f.block(x, x + w, y, y + h_, -3.5, -3.2, 0.01, open_=('-y', f.back)).material('paint', ('concrete_dark', 'rust', 'olive', 'navy', 'brown', 'grey_warm')[int(rng.integers(6))], -0.4))
            x += w + rng.uniform(0.04, 0.4)
    return join(dark, ground, *shelf)


def _board(f, words, x, y, w, h, high, font, board, paint_, out=0.09, turn=0.0, extra=(), wide=0.86, fine=0.35) -> Shape:
    plate_ = cut_out(rect(w, h, 0.02), 0.045, 0.008).material(*board)
    s = [plate_, letters(words, high, w * wide if wide else None, font, fine).move(0, 0.047, 0).material(*paint_), *extra]
    irons = [f.block(x + d * w * 0.38 - 0.015, x + d * w * 0.38 + 0.015, y - 0.02, y + 0.02, -0.01, out + 0.01, 0.003).material('steel', 'iron') for d in (-1, 1)]
    return join(f.lay(join(*s), x, y, out, turn), *irons).paint('dirt', lambda p, n: 0.2 + 0.3 * noise(p, 0.5, 5))


def _put(pack: Pack, name: str, parts, **options) -> None:
    pack.add(f'row-{name}', join(*parts), allow=('floating',), **options)


def _tyres_on_floor(at, counts, seed, r=0.33) -> Shape:
    rng = chance('heap', seed)
    one = lathe([(r * 0.8, 0.0), (r, 0.05), (r, 0.14), (r * 0.8, 0.19), (r * 0.58, 0.12)], sides=9, wobble=0).smooth(60)
    return join(*[one.copy().turn(x=float(rng.normal(0, 2.5)), z=float(rng.normal(0, 2.5))).move(at[0] + k * (r * 2.1) + float(rng.normal(0, 0.03)), 0.0 + 0.183 * i, at[1] + float(rng.normal(0, 0.03))) for k, n in enumerate(counts) for i in range(n)]).project(seed=seed).material('rubber', 'grey_dark', -0.4).paint('dirt', 0.4)


def quadbox(w, h, d) -> Shape:
    """Four sides and a front: a lug of a tyre."""
    ring = lambda k, z: [(-w / 2 * k, h / 2 * (1 - k), z), (w / 2 * k, h / 2 * (1 - k), z), (w / 2 * k, h / 2 * (1 + k), z), (-w / 2 * k, h / 2 * (1 + k), z)]
    return join(Shape.grid(np.array([ring(0.85, d), ring(1.0, 0)], float), False, True), quad(*ring(0.85, d))).project(seed=1)


def _seat(seed) -> Shape:
    """A straw stool of the tea house, as far as one sees it from across the road."""
    legs = [peg((x * 0.17, 0, z * 0.17), (x * 0.13, 0.4, z * 0.13), 0.02, 4) for x in (-1, 1) for z in (-1, 1)] + [peg((-0.16, 0.16, z * 0.16), (0.16, 0.16, z * 0.16), 0.012, 3) for z in (-1, 1)]
    top = lathe([(0.21, 0.38), (0.21, 0.42), (0.0, 0.405)], sides=4, wobble=0).turn(y=45)
    return join(join(*legs).material('wood', 'oak'), top.material('rope', 'pine')).turn(y=float(chance('seat', seed).uniform(0, 90)))


# --- our side ---------------------------------------------------------------------------------------------------

def hut(pack: Pack) -> None:
    f, (_, x0, x1, _) = side_of('hut'), PLOTS['hut']
    w = window(f, -34.3, 0.95, 1.3, 1.0, ('paint', 'tomato', -0.4), behind=[drape(-0.65, 0.0, 0.5, 0.98, ('lens', 'wool_cream', -0.6), 0.006, 5, 9)], seed=81)
    parts = _shell('hut', 2.7, ('wood_painted', 'mustard', -0.3), (), [w], deep=3.0, flat=False, seed=81)
    a = f.z
    roof = corrugated(x0 - 0.2, x1 + 0.15, [(2.62, a + 0.5), (3.1, a - 1.5), (2.75, a - 3.2)], 0.24, 0.02, seed=81, both=False).material('rust', 'rust_light')
    under = showing(quad((x0 - 0.2, 2.6, a + 0.5), (x1 + 0.15, 2.6, a + 0.5), (x1 + 0.15, 2.72, a), (x0 - 0.2, 2.72, a)), (0, -1, 0)).material('wood', 'walnut')
    # The barrier stands on end; the counterweight won in the end.
    post = join(f.block(-32.95, -32.65, 0, 1.05, 2.2, 2.5, 0.02).material('concrete', 'concrete'), peg((-32.8, 0.95, a + 2.35), (-33.55, 5.6, a + 2.35), 0.05, 7).material('paint', 'white', -0.3).slice('y', [1.7, 2.5, 3.3, 4.1, 4.9]).material('paint', 'red', -0.3, where=lambda p, n: (np.floor((p[:, 1] - 0.9) / 0.8) % 2 == 0)))
    kennel = join(f.block(-35.6, -34.9, 0, 0.6, 0.5, 1.4, 0.01).material('wood_painted', 'blue'), *[showing(quad((-35.25, 0.98, a + 0.42), (-35.25, 0.98, a + 1.5), (x, 0.55, a + 1.5), (x, 0.55, a + 0.42)), (s, 1, 0)).material('sheet', 'zinc') for x, s in ((-35.75, -1), (-34.75, 1))], f.lay(face(np.array([(-0.35, 0.58), (0.35, 0.58), (0, 0.95)])), -35.25, 0, 1.4).material('wood_painted', 'blue'), f.lay(face(stadium_door(0.36, 0.44)), -35.25, 0.02, 1.405).material('rubber', 'soot'))
    _put(pack, 'hut', [*parts, roof, under, post, kennel, _board(f, 'BEKÇİ', -34.3, 2.32, 1.4, 0.34, 0.2, 'plate', ('paint', 'white', -0.4), ('paint', 'navy'))])


def stadium_door(w, h) -> np.ndarray:
    a = np.linspace(0, np.pi, 7)
    return np.concatenate([[(-w / 2, 0), (w / 2, 0)], np.stack([np.cos(a) * w / 2, h - w / 2 + np.sin(a) * w / 2], 1)])


def cook(pack: Pack) -> None:
    f, (_, x0, x1, _) = side_of('cook'), PLOTS['cook']
    big = window(f, -29.4, 0.85, 3.0, 1.6, ('paint', 'green', -0.3), dark='brown', bars=(0.33, 0.67), rails=(0.72,), behind=[face(box_(-1.5, 1.5, 0.0, 0.7)).move(0, 0.006, 0).material('lens', 'wool_cream', -0.8)], seed=91)
    up = [window(f, -30.9, 4.15, 0.9, 1.2, ('wood_painted', 'white'), behind=[drape(-0.45, 0.1, 0.0, 1.15, ('lens', 'mustard', -0.6), 0.006, 4, 91)], seed=92), window(f, -28.5, 4.15, 0.9, 1.2, ('wood_painted', 'white'), rails=(0.7,), behind=newspaper(0.9, 1.2, 92), seed=93), window(f, -26.1, 4.3, 0.6, 0.8, ('wood_painted', 'white'), bars=(), seed=94)]
    lit(pack, 'cook', f, (-29.4, 0.85, 3.0, 1.6))
    parts = _shell('cook', 6.3, ('plaster', 'mustard', -0.4), [(-27.3, -26.2, 2.3)], [big, *up], [Spot(fallen((-31.7, 2.9), 0.5, 0.9, 92), BRICK, -0.02, 0.014), Spot(blot((-27.6, 3.4), 1.4, 0.8, 93), ('plaster', 'beige', -0.3))], seed=91)
    line = [(3.0, f.z + 0.02), (2.62, f.z + 1.3)]
    awning = corrugated(-31.6, -25.6, line, 0.5, 0.012, seed=91).material('weave', 'green').material('weave', 'cream', where=lambda p, n: np.floor(p[:, 0] / 0.5) % 2 == 0)
    hem = f.lay(face(np.concatenate([[(-3.0, 0.0), (3.0, 0.0)], [(3.0 - 6.0 * i / 24, -0.16 - 0.08 * (i % 2)) for i in range(25)]])), -28.6, 2.62, 1.3).material('weave', 'green')
    arms = [wire([(x, 2.2, f.z), (x, 2.6, f.z + 1.27)], 0.014, 4).material('steel', 'iron') for x in (-31.5, -25.7)]
    _put(pack, 'cook', [*parts, awning, hem, *arms, _board(f, 'AFİYET LOKANTASI', -28.6, 3.35, 5.0, 0.55, 0.3, 'slab', ('enamel', 'cream', -0.2), ('paint', 'green_dark')), pipe_chimney((-25.4, 2.6, f.z + 0.2), 4.4, 0.1), tank((-30.4, 6.28, 2.2), 0.5, 1.3, turn=20, seed=9), sun_heater((-27.4, 6.28, 2.6), 15, 9), chimney((-31.6, 6.28, 3.6), 0.5, 0.9, seed=9)])


def wiring(pack: Pack) -> None:
    f, (_, x0, x1, _) = side_of('wiring'), PLOTS['wiring']
    w = [window(f, -23.6, 1.2, 1.5, 1.2, ('paint', 'grey_cool'), bars=(0.33, 0.67), rails=(0.5,), behind=[face(box_(-0.75, 0.75, 0, 0.35)).move(0, 0.006, 0).material('lens', 'orange', -0.6)], seed=101)]
    parts = _shell('wiring', 4.35, ('plaster', 'plaster_blue', -0.3), [(-21.9, -18.4, 2.9)], w, [Spot(smear((-18.0, 2.2), 0.6, 1.4, 101), ('plaster', 'concrete', -0.2), 0.006, 0.02), crack([(-24.2, 4.3), (-24.0, 3.4), (-24.3, 2.6)], 0.03, 102)], seed=101, top=[(x0, 4.35), (-21.2, 4.7), (x1, 4.32)])
    bolt = face(np.array([(0.08, 0.42), (-0.16, -0.02), (0.0, 0.0), (-0.08, -0.42), (0.17, 0.08), (0.02, 0.06)]), 0.048).move(-1.95, 0, 0).material('paint', 'tomato')
    boxes = [f.block(-24.5 + 0.36 * i, -24.18 + 0.36 * i, 0.23 * j, 0.23 * j + 0.21, 0.12, 0.32, 0.012, open_=('-y',)).material('bakelite', ('charcoal', 'navy', 'charcoal', 'brown', 'charcoal')[(i + j) % 5]) for i in range(5) for j in range((3, 2, 4, 1, 2)[i])]
    half = shutter(f, -21.86, -18.44, 2.25, 2.95, -0.1, 6, ('paint', 'mustard', -0.4), 0.02, 6, 3)
    _put(pack, 'wiring', [*parts, *boxes, half, _board(f, 'AKÜ · OTO ELEKTRİK', -20.9, 3.62, 5.2, 0.95, 0.38, 'plate', ('enamel', 'yellow', -0.2), ('paint', 'navy'), extra=[bolt], wide=0.62), cold_box(f, -24.1, 3.0, 5), aerial((-23.0, 4.3, 3.6), 2.6, 60, 6), dish((-18.4, 4.25, 4.2), 200, 0.5)])


def tyres(pack: Pack) -> None:
    """Next door to us, so one sees more of him than of the others: a giant tyre, and a wall of small ones."""
    f, (_, x0, x1, _) = side_of('tyres'), PLOTS['tyres']
    w = [window(f, -8.6, 1.35, 1.5, 1.0, ('paint', 'tomato', -0.4), bars=(0.25, 0.5, 0.75), rails=(0.5,), behind=[face(box_(0.375, 0.75, 0.5, 1.0)).move(0, 0.006, 0).material('lens', 'card', -0.9)], seed=111), window(f, -15.9, 1.5, 0.9, 0.9, ('paint', 'tomato', -0.4), rails=(0.5,), seed=112)]
    spots = [Spot(fallen((-6.75, 2.6), 0.36, 0.9, 111), BRICK, -0.02, 0.014), Spot(smear((-9.6, 0.62), 0.6, 1.0, 112), ('plaster', 'concrete', -0.2), 0.006, 0.02), crack([(-9.4, 4.2), (-9.2, 3.5), (-9.5, 2.95)], 0.024, 113), Spot(box_(x0 + 0.05, -14.06, 0.02, 0.95), ('plaster', 'grey_dark', -0.2)), Spot(box_(-9.25, -6.56, 0.02, 0.98), ('plaster', 'grey_dark', -0.2))]
    parts = _shell('tyres', 4.3, ('plaster', 'chalk', -0.3), [(-14.0, -10.0, 3.0)], w, spots, seed=111, step=1.3)
    big = lathe([(0.42, 0.0), (0.72, 0.0), (0.92, 0.08), (0.95, 0.16), (0.95, 0.30), (0.88, 0.38), (0.62, 0.40), (0.50, 0.34), (0.47, 0.1)], sides=18, wobble=0.004).smooth(45).project(seed=2).material('rubber', 'grey_dark', -0.3).material('paint', 'white', -0.5, where=lambda p, n: (n[:, 1] > 0.6) & (np.hypot(p[:, 0], p[:, 2]) < 0.8))
    lugs = [quadbox(0.19, 0.24, 0.05).move(0, 0.10, 0.945).turn(y=i * 20).material('rubber', 'grey_dark', -0.3) for i in range(18)]
    giant = f.lay(join(big, *lugs), -8.1, 3.55, 0.02)
    hooks = []
    r = 0.30
    one = lathe([(r * 0.62, 0.02), (r * 0.8, 0.0), (r, 0.05), (r, 0.14), (r * 0.8, 0.17), (r * 0.6, 0.12)], sides=11, wobble=0).smooth(50)
    for i, (x, y) in enumerate(((-16.85, 3.1), (-16.2, 3.18), (-15.55, 3.08), (-14.9, 3.16), (-9.35, 2.55))):
        hooks.append(f.lay(one.copy(), x, y, 0.02))
    hung = join(*hooks).project(seed=3).material('rubber', 'grey_dark', -0.4)
    comp = join(lathe([(0, 0), (0.2, 0.02), (0.24, 0.1), (0.24, 0.9), (0.2, 0.98), (0, 1.0)], sides=12, wobble=0).smooth(50).aim('x', 'y').move(-0.5, 0.5, 0), brick(0.34, 0.26, 0.26, 0.02).move(0.1, 0.76, 0), *[peg((x, 0, 0), (x, 0.3, 0), 0.03, 5) for x in (-0.35, 0.35)]).move(-9.5, 0, f.z + 0.42).material('paint', 'orange', -0.4)
    hose = wire([(-9.4, 1.0, f.z + 0.5), (-9.9, 0.6, f.z + 0.8), (-10.4, 0.03, f.z + 1.0), (-11.0, 0.03, f.z + 1.25), (-10.6, 0.03, f.z + 1.5), (-10.1, 0.03, f.z + 1.2)], 0.014, 4, 'soft').material('rubber', 'tomato', -0.2)
    _put(pack, 'tyres', [*parts, giant, hung, comp, hose, _tyres_on_floor((-7.9, f.z + 0.42), (4, 6, 3), 11), _tyres_on_floor((-16.7, f.z + 0.42), (7, 5, 6, 2), 12), _board(f, 'LASTİK', -12.0, 3.68, 3.7, 0.95, 0.62, 'slab', ('enamel', 'navy', -0.2), ('paint', 'yellow')), tank((-15.4, 4.28, 2.4), 0.5, 1.4, turn=-10, seed=11), sun_heater((-10.6, 4.28, 2.2), 8, 11), aerial((-7.2, 4.25, 3.8), 2.1, 25, 11, 5)], solid=False)


def seats(pack: Pack) -> None:
    f, (_, x0, x1, _) = side_of('seats'), PLOTS['seats']
    up = [window(f, 4.5, 4.2, 0.85, 1.2, ('wood_painted', 'sanayi_blue'), behind=[drape(-0.42, 0.42, 0.0, 0.62, ('lens', 'white', -0.6), 0.006, 6, 121, 0.04), drape(-0.42, -0.2, 0.62, 1.16, ('lens', 'tomato', -0.6), 0.006, 2, 122)], rails=(0.52,), seed=121), window(f, 7.35, 4.2, 0.85, 1.2, ('wood_painted', 'sanayi_blue'), behind=[drape(-0.1, 0.42, 0.0, 1.16, ('lens', 'plaster_green', -0.6), 0.006, 4, 123)], seed=122)]
    lit(pack, 'seats_home', f, (4.5, 4.2, 0.85, 1.2))
    parts = _shell('seats', 6.1, ('plaster', 'pink', -0.5), [(4.4, 7.4, 2.8)], up, [Spot(fallen((3.75, 5.6), 0.5, 0.6, 121), BRICK, -0.02, 0.014), Spot(blot((8.2, 2.2), 0.6, 2.0, 122), ('plaster', 'beige', -0.3), 0, step=0.6), crack([(6.0, 6.0), (6.1, 5.2), (5.9, 4.4)], 0.022, 123)], seed=121, step=1.3)
    rolls = [peg((8.0 + 0.13 * i, 0.0, f.z + 0.42 + 0.03 * (i % 2)), (7.95 + 0.13 * i, 1.35 + 0.17 * ((i * 2) % 3), f.z + 0.1), 0.06, 8).material('vinyl', c) for i, c in enumerate(('red', 'mustard', 'turquoise', 'brown'))]
    sofa = [brick(1.5, 0.2, 0.55, 0.05).move(0, 0.2, 0), brick(1.5, 0.52, 0.16, 0.05).turn(x=-10).move(0, 0.36, -0.24)]
    sofa = join(join(*sofa).material('vinyl', 'purple', -0.2), *[peg((x, 0, z), (x, 0.22, z), 0.025, 5).material('chrome', 'chrome') for x in (-0.65, 0.65) for z in (-0.2, 0.2)]).turn(y=4).move(5.9, 0, f.z - 1.3)
    line = washing((3.7, 5.45, f.z + 0.62), (8.3, 5.5, f.z + 0.62), [(0.1, 'shirt', ('weave', 'overall_worn'), 1.05), (0.27, 'overall', ('weave', 'overall_blue'), 0.95), (0.42, '0.55x0.7', ('knit', 'white'), 1), (0.60, 'overall', ('weave', 'brown'), 0.9), (0.76, 'pants', ('knit', 'mustard'), 1.2), (0.90, '0.6x0.9', ('weave', 'tile_blue'), 1)], 0.16, 12)
    arms = [peg((x, 5.47, f.z), (x, 5.47, f.z + 0.66), 0.016, 5).material('steel', 'iron') for x in (3.7, 8.3)]
    _put(pack, 'seats', [*parts, *rolls, sofa, line, *arms, _board(f, 'DÖŞEME', 5.9, 3.28, 2.9, 0.62, 0.38, 'slab', ('vinyl', 'red', -0.1), ('paint', 'cream')), cold_box(f, 8.0, 3.2, 12), chimney((4.2, 6.08, 3.4), 0.4, 1.0, seed=12), dish((7.8, 6.06, 4.6), 20), tank((6.2, 6.08, 1.8), 0.5, 1.2, ('paint', 'sanayi_blue', -0.4), 0.4, 0, 12, upright=True)])


def panel(pack: Pack) -> None:
    f, (_, x0, x1, _) = side_of('panel'), PLOTS['panel']
    w = [window(f, 14.7, 1.3, 1.9, 1.1, ('paint', 'grey_dark'), bars=(0.25, 0.5, 0.75), rails=(0.5,), behind=[face(box_(-0.95, -0.475, 0, 0.55)).move(0, 0.006, 0).material('lens', 'grey_warm', -0.9)], seed=131)]
    parts = _shell('panel', 4.5, ('concrete', 'brick', -0.4), [(9.4, 12.8, 3.0)], w, [Spot(smear((14.7, 3.5), 2.6, 0.9, 131), ('plaster', 'plaster_old', -0.2), 0.008, 0.02), Spot(smear((9.1, 1.6), 0.45, 2.4, 132), ('plaster', 'concrete', -0.2), 0.008, 0.02)], seed=131, top=[(x0, 4.1), (11.1, 5.0), (13.4, 4.1), (x1, 4.1)])
    wings = [car_door(i, c, 200 + i).move(x, y, f.z + 0.06).turn_about('y', 180, at=(x, 0, f.z + 0.06)) for i, (c, x, y) in enumerate((('green', 14.0, 2.55), ('grey_cool', 15.2, 2.7)))]
    _put(pack, 'panel', [*parts, *wings, _board(f, 'KAPORTA', 11.1, 3.75, 3.0, 0.72, 0.46, 'plate', ('paint', 'grey_cool', -0.4), ('paint', 'tomato'), turn=1.2), pipe_chimney((16.0, 2.4, f.z + 0.16), 2.6, 0.09), tank((14.4, 4.05, 2.2), 0.45, 1.2, ('rust', 'rust'), 0.5, 5, 13)])


def paint(pack: Pack) -> None:
    f, (_, x0, x1, _) = side_of('paint'), PLOTS['paint']
    parts = _shell('paint', 4.9, ('plaster', 'plaster_green', -0.3), (), [window(f, 17.5, 3.3, 0.9, 0.7, ('paint', 'white', -0.4), dark='wool_grey', bars=(0.5,), seed=141)], [], seed=141)
    leaves = [f.lay(join(cut_out(rect(1.95, 3.1, 0.01), 0.04, 0.006, back=False), *[strip(p, q, 0.1, 0.07, 0.03) for p, q in (((-0.9, -1.45), (0.9, -1.45)), ((-0.9, 1.45), (0.9, 1.45)), ((-0.9, -1.4), (0.9, 1.4)))]).material('wood_painted', 'grey_warm'), 19.55 + s * 1.0, 1.58, 0.02) for s in (-1, 1)]
    rng = chance('tests', 1)
    tests = []                          # every colour he ever mixed was tried on his own door first
    for i, c in enumerate(('tomato', 'blue', 'yellow', 'turquoise', 'cream', 'orange', 'green', 'pink', 'navy', 'mustard', 'white', 'purple')):
        tests.append(face(blot((0, 0), float(rng.uniform(0.3, 0.7)), float(rng.uniform(0.25, 0.6)), 140 + i, 0.2, points=11), 0.0445 + 0.0006 * i).move(-1.6 + 3.2 * ((i * 5) % 12) / 11, 0, float(rng.uniform(-0.8, 1.0))).material('enamel', c, -0.2))
    fan = join(f.block(22.2, 23.2, 1.9, 2.9, -0.02, 0.18, 0.02).material('sheet', 'zinc'), f.lay(join(face(disc(0.4, 16)).material('rubber', 'soot'), *[face(rect(0.76, 0.16, 0.05), 0.01).turn(y=a).material('sheet', 'tin_roof') for a in (10, 100)]), 22.7, 2.4, 0.184))
    _put(pack, 'paint', [*parts, *leaves, f.lay(join(*tests), 19.55, 1.58, 0.03), fan, _board(f, 'BOYA', 19.55, 3.95, 2.6, 0.85, 0.55, 'slab', ('enamel', 'white', -0.2), ('paint', 'blue')), chimney((22.9, 4.88, 3.4), 0.6, 1.6, ('sheet', 'zinc'), True, 14), sun_heater((18.4, 4.88, 2.6), -10, 14)])


def office(pack: Pack) -> None:
    f, (_, x0, x1, _) = side_of('office'), PLOTS['office']
    up = [window(f, x, 4.0, 1.1, 1.3, ('paint', 'white', -0.2), rails=(0.7,), behind=b, seed=150 + i) for i, (x, b) in enumerate(((25.2, [drape(-0.55, 0.55, 0.1, 1.25, ('lens', 'chalk', -0.7), 0.006, 9, 151)]), (27.2, [drape(-0.55, 0.0, 0.0, 1.25, ('lens', 'chalk', -0.7), 0.006, 5, 152)]), (29.0, [face(np.array([(-0.55, 0.5), (0.55, 0.75), (0.55, 1.3), (-0.55, 1.3)])).move(0, 0.006, 0).material('lens', 'beige', -0.7)]), (30.9, [])))]
    low = [window(f, 25.6, 1.0, 1.4, 1.4, ('paint', 'white', -0.2), bars=(0.33, 0.67), behind=[drape(-0.7, 0.7, 0.0, 0.7, ('lens', 'plaster_green', -0.7), 0.006, 9, 155)], seed=155)]
    parts = _shell('office', 6.6, ('plaster', 'cream', -0.4), [(27.4, 28.6, 2.4)], [*up, *low], [Spot(box_(x0 + 0.05, 27.3, 0.02, 0.8), ('plaster', 'grey_warm', -0.2)), Spot(box_(28.7, x1 - 0.05, 0.02, 0.8), ('plaster', 'grey_warm', -0.2))], seed=151)
    clock = f.lay(join(cut_out(disc(0.36, 16), 0.06, 0.012).material('enamel', 'white'), strip((0, 0), (-0.11, 0.14), 0.035, 0.066, 0.004).material('paint', 'oil_black'), strip((0, 0), (0.05, -0.26), 0.025, 0.07, 0.004).material('paint', 'oil_black')), 28.0, 6.05, 0.03)
    board = f.lay(join(cut_out(rect(1.7, 1.1, 0.01), 0.05, 0.01).material('wood', 'oak'), *[face(rect(0.24 + 0.05 * (i % 3), 0.33 + 0.04 * (i % 2), 0), 0.052 + 0.001 * i).turn(y=(-6, 4, 9, -3, 2, -8, 5)[i]).move(-0.6 + 0.3 * (i % 5), 0, -0.24 + 0.42 * (i // 4)).material('paper', ('white', 'paper_yellow', 'chalk', 'pink', 'white', 'blue_pale', 'paper')[i]) for i in range(7)]), 30.2, 1.6, 0.03)
    _put(pack, 'office', [*parts, clock, board, _board(f, 'SİTE YÖNETİMİ', 28.0, 3.2, 3.4, 0.5, 0.26, 'plate', ('enamel', 'navy', -0.1), ('paint', 'white')), sun_heater((26.0, 6.58, 2.4), 0, 15), aerial((30.4, 6.58, 3.6), 2.8, 70, 15)])


# --- across the road --------------------------------------------------------------------------------------------

def springs(pack: Pack) -> None:
    f, (_, x0, x1, _) = side_of('springs'), PLOTS['springs']
    parts = _shell('springs', 4.1, ('plaster', 'grey_warm', -0.3), [(-33.9, -30.4, 2.9)], [window(f, -35.0, 1.4, 1.0, 1.0, ('paint', 'rust'), bars=(0.33, 0.67), rails=(0.5,), dark='soot', seed=161)], [], seed=161, top=[(x0, 4.1), (-32.8, 4.9), (x1, 4.1)])
    leaf = []
    for i in range(6):
        w = 1.5 - 0.2 * i
        n = 6
        u = np.linspace(-1, 1, n + 1)
        g = np.stack([np.column_stack([u * w / 2, -0.055 * i + 0.24 * (1 - (u * w / 1.5) ** 2) - 0.0 + dy, np.full(n + 1, dz)]) for dy, dz in ((-0.02, 0.0), (-0.02, 0.09), (0.02, 0.09), (0.02, 0.0))])
        leaf.append(showing(Shape.grid(g), (0, 0, 1)).smooth(40))
    big = join(*leaf).project(seed=1).material('rust', 'rust').turn(y=180).move(-32.1, 3.55, f.z - 0.02)
    _put(pack, 'springs', [*parts, big, _board(f, 'MAKAS', -32.1, 3.25, 2.4, 0.42, 0.28, 'plate', ('paint', 'white', -0.5), ('paint', 'oil_black')), chimney((-35.2, 4.08, 22.0), 0.5, 1.7, seed=16)])


def pipes(pack: Pack) -> None:
    f, (_, x0, x1, _) = side_of('pipes'), PLOTS['pipes']
    w = [window(f, -21.6, 1.2, 2.0, 1.3, ('paint', 'mustard', -0.4), bars=(0.33, 0.67), rails=(0.6,), behind=[face(box_(-1.0, 1.0, 0.0, 0.45)).move(0, 0.006, 0).material('lens', 'rust', -0.7)], seed=171), window(f, -28.3, 1.4, 1.0, 0.9, ('paint', 'mustard', -0.4), dark='soot', seed=172)]
    parts = _shell('pipes', 4.7, ('plaster', 'plaster_old', -0.3), [(-26.6, -23.4, 2.9)], w, [Spot(fallen((-27.3, 3.7), 0.9, 0.5, 171), BRICK, -0.02, 0.014), crack([(-20.3, 4.6), (-20.5, 3.6), (-20.2, 2.9)], 0.026, 172)], seed=171)
    pots = []
    for i, (x, long, r) in enumerate(((-28.9, 0.8, 0.13), (-28.4, 1.0, 0.11), (-27.9, 0.75, 0.15), (-22.6, 0.95, 0.12), (-22.0, 0.7, 0.15), (-21.4, 1.05, 0.10), (-20.8, 0.8, 0.13))):     # silencers, hung up by size like a dead man's trousers
        pots.append(join(lathe([(0, 0), (r * 0.9, 0.02), (r, 0.05), (r, long - 0.05), (r * 0.9, long - 0.02), (0, long)], sides=9, wobble=0).smooth(50), peg((0, long, 0), (0, long + 0.22, 0), 0.03, 6), peg((0, -0.15, 0), (0, 0, 0), 0.03, 6)).move(x, 2.95 - long * 0.2, f.z - 0.2).material('sheet' if i % 2 else 'rust', 'zinc' if i % 2 else 'rust_light'))
    rail = f.block(-29.2, -20.4, 3.98, 4.02, 0.16, 0.2, 0.006).material('steel', 'iron')
    _put(pack, 'pipes', [*parts, *pots, rail, _board(f, 'RADYATÖR · EGZOZ', -25.0, 3.72, 3.5, 0.6, 0.26, 'plate', ('enamel', 'green_dark', -0.2), ('paint', 'cream')), tank((-21.8, 4.68, 22.6), 0.55, 1.5, turn=14, seed=17), aerial((-27.8, 4.68, 21.0), 2.4, 110, 17), chimney((-24.4, 4.68, 21.8), 0.45, 1.2, seed=17)])


def tea(pack: Pack) -> None:
    """Şeref's. Two rooms upstairs that he lets, and an awning older than both tenants."""
    f, (_, x0, x1, _) = side_of('tea'), PLOTS['tea']
    low = [window(f, -11.4, 0.9, 2.5, 1.55, ('wood_painted', 'green_dark'), bars=(0.25, 0.5, 0.75), rails=(0.72,), dark='walnut', behind=[drape(-1.25, 1.25, 0.0, 0.62, ('lens', 'white', -0.7), 0.006, 16, 181, 0.05)], seed=181), window(f, -17.4, 0.9, 2.3, 1.55, ('wood_painted', 'green_dark'), bars=(0.33, 0.67), rails=(0.72,), dark='walnut', behind=[drape(-1.15, 1.15, 0.0, 0.62, ('lens', 'white', -0.7), 0.006, 14, 182, 0.05)], seed=182)]
    up = [window(f, -10.8, 4.25, 0.95, 1.3, ('wood_painted', 'white'), behind=[drape(-0.47, 0.47, 0, 1.25, ('lens', 'blue_pale', -0.6), 0.006, 7, 183)], seed=183, lintel=('plaster', 'white')), window(f, -17.9, 4.25, 0.95, 1.3, ('wood_painted', 'white'), behind=[drape(-0.47, -0.25, 0, 1.25, ('lens', 'orange', -0.6), 0.006, 2, 184), drape(0.25, 0.47, 0, 1.25, ('lens', 'orange', -0.6), 0.006, 2, 185)], seed=184, lintel=('plaster', 'white')), window(f, -12.9, 4.25, 0.95, 1.3, ('wood_painted', 'white'), dark='tea', behind=[], seed=185, lintel=('plaster', 'white'))]
    door = window(f, -15.6, 3.72, 0.95, 1.9, ('wood_painted', 'white'), rails=(0.35,), behind=[drape(-0.45, 0.45, 0.7, 1.85, ('lens', 'cream', -0.6), 0.006, 8, 186)], sill=None, seed=186, lintel=('plaster', 'white'))
    lit(pack, 'tea', f, (-11.4, 0.9, 2.5, 1.55), (-17.4, 0.9, 2.3, 1.55))
    lit(pack, 'tea_home', f, (-17.9, 4.25, 0.95, 1.3))
    parts = _shell('tea', 6.9, ('plaster', 'tile_blue', -0.4), [(-15.6, -13.0, 2.5)], [*low, *up, door], [Spot(fallen((-9.95, 3.1), 0.5, 0.8, 181), BRICK, -0.02, 0.014), Spot(blot((-14.4, 6.1), 1.6, 0.8, 182), ('plaster', 'plaster_blue', -0.3)), Spot(blot((-18.9, 5.6), 0.6, 1.6, 183), ('plaster', 'concrete', -0.3), 0, step=0.7), crack([(-11.9, 6.8), (-11.8, 5.9), (-12.0, 5.0), (-11.8, 3.6)], 0.024, 184)], seed=181, step=1.5)
    line = [(3.15, f.z - 0.02), (2.78, f.z - 1.5)]
    awning = corrugated(x0 + 0.3, x1 - 0.2, line, 0.44, 0.015, seed=181)
    awning.sag(0.05, 'x').material('weave', 'tomato', -0.2).material('weave', 'wool_cream', where=lambda p, n: np.floor(p[:, 0] / 0.44) % 2 == 0)
    w = x1 - x0 - 0.5
    hem = f.lay(face(np.concatenate([[(-w / 2, 0.0), (w / 2, 0.0)], [(w / 2 - w * i / 42, -0.13 - 0.09 * (i % 2)) for i in range(43)]])), (x0 + x1 + 0.1) / 2, 2.75, 1.5).material('weave', 'tomato', -0.2)
    arms = [wire([(x, 2.3, f.z), (x, 2.74, f.z - 1.46)], 0.016, 4).material('steel', 'iron') for x in (x0 + 0.35, -14.2, x1 - 0.25)]
    out = []
    for x, z in ((-11.9, 18.35), (-10.6, 18.5), (-17.0, 18.4)):
        out.append(join(peg((0, 0, 0), (0, 0.66, 0), 0.022, 5), lathe([(0, 0.66), (0.32, 0.66), (0.32, 0.69), (0, 0.69)], sides=11, wobble=0).smooth(30), lathe([(0.2, 0), (0, 0.05)], sides=8, wobble=0)).move(x, 0, z).material('paint', 'sanayi_blue', -0.3))
    chairs = [_seat(30 + i).move(x, 0, z) for i, (x, z) in enumerate(((-12.45, 18.2), (-11.3, 18.75), (-10.1, 18.2), (-17.55, 18.6)))]
    glass = [lathe([(0, 0), (0.028, 0), (0.024, 0.045), (0.034, 0.09), (0, 0.085)], sides=7, wobble=0).move(x, 0.69, z).material('lens', 'tea') for x, z in ((-11.95, 18.3), (-10.55, 18.55), (-10.7, 18.4))]
    _put(pack, 'tea', [*parts, awning, hem, *arms, *out, *chairs, *glass, balcony(f, -16.4, -14.8, 3.72, 0.8, ('paint', 'white', -0.3), kind=1, seed=18), _board(f, 'ŞEREF ÇAY EVİ', -14.3, 3.42, 4.6, 0.46, 0.27, 'slab', ('enamel', 'green_dark', -0.1), ('paint', 'cream')),
                       washing((-14.6, 6.0, f.z - 0.55), (-10.0, 6.05, f.z - 0.5), [(0.08, 'vest', ('knit', 'white'), 1), (0.2, 'vest', ('knit', 'wool_cream'), 1), (0.38, '1.1x1.0', ('weave', 'pink'), 1), (0.6, 'trousers', ('weave', 'wool_grey'), 1), (0.76, 'shirt', ('weave', 'yellow'), 1), (0.92, 'sock', ('knit', 'navy'), 1.1)], 0.15, 18), *[peg((x, 6.03, f.z), (x, 6.03, f.z - 0.58), 0.016, 5).material('steel', 'iron') for x in (-14.6, -10.0)],
                       tank((-17.2, 6.88, 22.6), 0.55, 1.5, turn=-12, seed=18), sun_heater((-13.2, 6.88, 22.2), 186, 18), sun_heater((-11.3, 6.88, 23.4), 176, 19), chimney((-15.4, 6.88, 21.2), 0.5, 1.25, seed=18), aerial((-10.1, 6.88, 20.8), 2.6, 15, 18), flowerpot((-16.1, 3.72, 19.15), 0.1, seed=18), flowerpot((-15.1, 3.72, 19.15), 0.09, 'olive', ('sheet', 'zinc'), seed=19)])


def lathe_shop(pack: Pack) -> None:
    f, (_, x0, x1, _) = side_of('lathe'), PLOTS['lathe']
    saw = [(x0, 4.4), (12.2, 5.5), (12.25, 4.4), (14.45, 5.5), (14.5, 4.4), (16.75, 5.5), (x1, 4.4)]
    parts = _shell('lathe', 4.4, ('plaster', 'concrete', -0.2), [(11.0, 15.0, 3.1)], [window(f, 16.0, 1.2, 1.1, 1.5, ('paint', 'sanayi_blue', -0.4), bars=(0.33, 0.67), rails=(0.33, 0.67), dark='grey_dark', behind=[face(box_(-0.18, 0.18, 1.0, 1.5)).move(0, 0.006, 0).material('lens', 'card', -0.9)], seed=191)], [Spot(blot((13.0, 3.5), 3.0, 0.7, 191), ('plaster', 'grey_dark', -0.3), 0, step=0.8), Spot(fallen((10.4, 2.2), 0.5, 1.0, 192), BRICK, -0.02, 0.014)], seed=191, top=saw, flat=False)
    roof = [showing(quad((a, 4.4, f.z), (b, 5.5, f.z), (b, 5.5, f.z + 8), (a, 4.4, f.z + 8)), (0, 1, 0)).material('rust', 'rust_light') for a, b in ((x0, 12.2), (12.25, 14.45), (14.5, 16.75))]
    lights = [showing(quad((x, 4.45, f.z + 0.02), (x, 5.48, f.z + 0.02), (x, 5.48, f.z + 8), (x, 4.45, f.z + 8)), (1, 0, 0)).material('lens', 'grey_cool') for x in (12.215, 14.465, 16.765)]
    stock = [peg((x0 + 0.2 + 0.09 * i, 0.0, f.z - 0.5 - 0.05 * (i % 2)), (x0 + 0.1 + 0.1 * i, 2.6 + 0.5 * ((i * 3) % 4) / 3, f.z - 0.05), 0.025 + 0.012 * (i % 3), 6).material('rust' if i % 2 else 'steel', 'rust' if i % 2 else 'iron') for i in range(7)]
    wheel = f.lay(join(*[lathe([(0.5, 0), (0.6, 0), (0.6, 0.12), (0.5, 0.12)], sides=18, closed=True, wobble=0)], *[strip((np.cos(a) * 0.1, np.sin(a) * 0.1), (np.cos(a) * 0.52, np.sin(a) * 0.52), 0.07, 0.09, 0.06) for a in np.arange(5) * 1.2566], lathe([(0.13, 0), (0.13, 0.15), (0, 0.15)], sides=9, wobble=0)).material('cast', 'iron'), 10.45, 3.6, 0.03)
    _put(pack, 'lathe', [*parts, *roof, *lights, *stock, wheel, _board(f, 'VAHİT USTA', 13.0, 3.86, 3.6, 0.55, 0.32, 'slab', ('paint', 'sanayi_blue', -0.4), ('paint', 'chalk')), f.lay(letters('TORNA  KAYNAK', 0.17, 2.4, 'plate').material('paint', 'chalk', -0.5), 13.0, 3.36, 0.006)])


def parts_shop(pack: Pack) -> None:
    """Nurten Hanım: three floors, the highest house in the street, and all of it hers."""
    f, (_, x0, x1, _) = side_of('parts'), PLOTS['parts']
    show = [window(f, 18.5, 0.7, 2.5, 1.8, ('paint', 'tomato', -0.2), bars=(0.5,), dark='grey_dark', sill=('tile', 'white'), behind=[face(box_(-1.1 + 0.42 * i, -0.75 + 0.42 * i, 0.1 + 0.55 * j, 0.42 + 0.55 * j)).move(0, 0.006, 0).material('lens', ('yellow', 'red', 'blue', 'cream', 'orange', 'green')[(i * 2 + j) % 6], -0.6) for i in range(6) for j in range(3) if (i + 2 * j) % 7], seed=201), window(f, 23.0, 0.7, 2.3, 1.8, ('paint', 'tomato', -0.2), bars=(0.5,), dark='grey_dark', sill=('tile', 'white'), behind=[face(disc(0.16, 10, (-0.8 + 0.4 * i, 0.4 + 0.5 * j))).move(0, 0.006, 0).material('lens', ('chalk', 'grey_warm', 'copper')[(i + j) % 3], -0.6) for i in range(5) for j in range(3)], seed=202)]
    up = [window(f, x, y, 1.0, 1.35, ('wood_painted', 'white'), behind=b, rails=r, bars=k, seed=203 + i, lintel=('plaster', 'white')) for i, (x, y, b, r, k) in enumerate((
        (18.2, 4.1, [drape(-0.5, 0.5, 0, 1.3, ('lens', 'white', -0.7), 0.006, 9, 203)], (), (0.5,)), (20.8, 4.1, [drape(-0.5, -0.1, 0, 1.3, ('lens', 'purple', -0.7), 0.006, 3, 204)], (0.7,), (0.5,)), (23.4, 4.1, [drape(-0.5, 0.5, 0.7, 1.3, ('lens', 'mustard', -0.7), 0.006, 6, 205, 0.06)], (), (0.33, 0.67)),
        (18.2, 7.0, [], (0.7,), (0.5,)), (20.8, 7.0, newspaper(1.0, 1.35, 206), (), (0.5,)), (23.4, 7.0, [drape(0.05, 0.5, 0, 1.3, ('lens', 'turquoise', -0.7), 0.006, 3, 207)], (), (0.5,))))]
    parts = _shell('parts', 9.4, ('plaster', 'chalk', -0.2), [(20.0, 21.4, 2.5)], [*show, *up], [Spot(box_(x0 + 0.04, x1 - 0.04, 6.45, 6.6), ('plaster', 'tomato', -0.3)), Spot(blot((22.1, 8.6), 0.8, 1.2, 201), ('plaster', 'beige', -0.3), 0, step=0.8)], seed=201)
    _put(pack, 'parts', [*parts, _board(f, 'NURTEN YEDEK PARÇA', 20.8, 3.1, 6.6, 0.75, 0.42, 'plate', ('enamel', 'tomato', 0.0), ('paint', 'white')), balcony(f, 19.7, 21.9, 6.75, 0.85, ('paint', 'tomato', -0.2), kind=2, seed=20), cold_box(f, 24.2, 6.0, 20), sun_heater((19.0, 9.38, 22.4), 180, 20), sun_heater((21.0, 9.38, 22.8), 184, 21), tank((23.2, 9.38, 22.4), 0.55, 1.4, ('paint', 'sanayi_blue', -0.4), 0.5, 0, 20, upright=True), aerial((17.6, 9.38, 21.0), 3.0, 40, 20), gutter(f, 16.98 + 0.2, 0.1, 9.3)])


def corner(pack: Pack) -> None:
    """A wall with posters on posters; behind it somebody grows quinces, and the road goes round it."""
    f, (_, x0, x1, _) = side_of('corner'), PLOTS['corner']
    wall = f.wall(x0, x1, 0, 2.7, look=('plaster', 'plaster_old', -0.3), step=1.6, spots=[Spot(fallen((31.3, 0.9), 0.7, 1.0, 211), BRICK, -0.02, 0.014)], top=[(x0, 2.7), (28.4, 2.62), (x1, 2.75)], seed=211)
    rng = chance('posters', 1)
    posters = []
    for i in range(13):
        w, h = float(rng.uniform(0.5, 0.75)), float(rng.uniform(0.7, 1.0))
        q = smear((0, 0), w, h, 211 + i, float(rng.uniform(-3, 3)))
        sheet_ = [face(q, 0.0).material('paper', ('chalk', 'yellow', 'pink', 'tile_blue', 'orange', 'white', 'mustard')[i % 7], -0.3), face(rect(w * 0.7, h * 0.16, 0), 0.001).move(0, 0, -h * 0.25).material('paint', ('tomato', 'navy', 'green_dark')[i % 3], -0.5), face(disc(w * 0.2, 9), 0.001).move(0, 0, h * 0.12).material('paint', ('navy', 'tomato', 'oil_black')[i % 3], -0.5)]
        posters.append(f.lay(join(*sheet_), 25.4 + (i % 7) * 0.92 + float(rng.uniform(-0.1, 0.1)), 1.45 + 0.35 * (i // 7) + float(rng.uniform(-0.15, 0.15)), 0.004 + 0.002 * i))
    a = f.z
    back = [showing(quad((x0, 0, a + 0.22), (x1, 0, a + 0.22), (x1, 2.68, a + 0.22), (x0, 2.68, a + 0.22)), (0, 0, 1)), showing(quad((x1, 0, a), (x1, 0, a + 0.22), (x1, 2.7, a + 0.22), (x1, 2.7, a)), (1, 0, 0)), showing(quad((x1 - 0.2, 0, a + 0.2), (x1 - 0.2, 0, a + 16), (x1 - 0.2, 2.5, a + 16), (x1 - 0.2, 2.5, a + 0.2)), (1, 0, 0))]
    crowns = [low_ball(r, 8, 6).wobble(r * 0.35, r * 0.8, 210 + i).move(x, y, z).smooth(35).project(seed=i).material('sponge', c) for i, (x, y, z, r, c) in enumerate(((26.4, 3.5, 22.4, 1.5, 'green'), (29.2, 3.3, 23.6, 1.3, 'olive'), (30.6, 3.7, 22.0, 1.1, 'green')))]
    fruit = [low_ball(0.1, 6, 4).move(26.4 + float(rng.uniform(-1.2, 1.2)), 3.4 + float(rng.uniform(-0.5, 0.8)), 21.0 + float(rng.uniform(-0.1, 0.4))).material('felt', 'yellow') for _ in range(6)]
    _put(pack, 'corner', [wall, join(*back).material('plaster', 'concrete'), roof_edge(f, x0, x1, 2.62, 0.24, 0.05, seed=21), *posters, *crowns, *fruit])


def build(pack: Pack) -> None:
    for one in (hut, cook, wiring, tyres, seats, panel, paint, office, springs, pipes, tea, lathe_shop, parts_shop, corner):
        one(pack)
