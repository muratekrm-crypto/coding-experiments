"""What has gone wrong with E1, part by part: children `is:<what>:<slot>` of the slots in `e1.py`.

The car view shows `is:new`, `is:worn` and `is:broken` by a part's wear and damage. Every other name is
a sign that `src/content/cars/kinds.ts` has a word for (`clogged`, `sooty` …) or a mender leaves
behind; which number shows it stands in `src/world/car/faces.ts`. Most of these lie on top of the part as it
always is. Only what would show through (the end of a plug, the head of a valve) is there once for each state.

A stain is never a piece of another colour on a part. It is the part's own skin, stronger towards the place it
comes from (`soak`), and what dries or breaks off lies round it in crumbs that get smaller and rarer (`crumbs`).
"""
import numpy as np

from engines import e1
from lib import *
from lib.lean import (Kit, Stain, bar, blot, crack, crumbs, crust, dribble, fitted, hairline, jagged, laid, ran, showing, smear, soak, spread,
                      torn_apart)
from lib.shape import unit, vec
from lib.style import soaking, surface

SOOT = ('plaster', 'soot', -0.8)
ASH = ('plaster', 'grey_warm', -0.8)
LIME, PALE = ('plaster', 'chalk', -0.4), ('plaster', 'white', -0.6)
FURRED = ('plaster', 'plaster_green', -0.4)
RUST, LIGHT_RUST = ('rust', 'rust'), ('rust', 'rust_light')
COAL = ('rubber', 'black', -0.6)
WET_OIL = ('resin', 'oil_old', 0.4)
COPPER = ('brass', 'copper', 0.2)
# What petrol does to bare castings: they go dark, and shine.
FUEL = dict(hue=('concrete', 0.3), wet=0.95)


def states(kit: Kit) -> None:
    on = lambda slot: fitted(kit.pack, slot).move(*-kit.at)
    spark(kit, on)
    plugs(kit)
    fuel(kit, on)
    water(kit, on)
    gaskets(kit, on)
    hot(kit, on)
    below(kit, on)


def _round(on_axis, points) -> list:
    """Places given as (degrees, radius, height) round the distributor's axis."""
    return [on_axis((np.cos(np.radians(a)) * r, y, -np.sin(np.radians(a)) * r)) for a, r, y in points]


# --- spark ---------------------------------------------------------------------------------------------------

def spark(kit: Kit, on) -> None:
    B, at = e1.BOWL, e1.standing_at
    axis = e1.DIST_WAY
    cap = on('dist_cap')
    # Split from the rim to a tower, between two of its ribs. The spark has learned to walk along that, and then along a
    # way of its own: from the coal in the middle past two of the brasses, up the wall and to the rim. Lines of carbon,
    # and the bakelite beside them burnt to ash.
    ways = [([(184, 0.0052, B + 0.0221), (214, 0.0125, B + 0.0217), (222, 0.0185, B + 0.0214), (262, 0.0215, B + 0.0211), (266, 0.0272, B + 0.0170), (270, 0.0290, B + 0.0090), (266, 0.0296, B + 0.0004)], 0.0016),
            ([(184, 0.0052, B + 0.0221), (178, 0.0140, B + 0.0216), (188, 0.0225, B + 0.0211), (183, 0.0275, B + 0.0168), (187, 0.0290, B + 0.0080), (184, 0.0296, B + 0.0004)], 0.0013),
            ([(222, 0.0185, B + 0.0214), (232, 0.0228, B + 0.0210), (229, 0.0262, B + 0.0185)], 0.0010),
            ([(262, 0.0215, B + 0.0211), (290, 0.0225, B + 0.0208), (312, 0.0205, B + 0.0211)], 0.0009)]
    lines, ash = [], None
    for seed, (points, wide) in enumerate(ways):
        p = np.array(_round(at, points))
        # The ceiling is looked at from below, the wall from the middle.
        inward = np.stack([-axis if h > B + 0.0195 else unit(axis * -0.15 - (q - at((0, h, 0)))) for q, (_, _, h) in zip(p, points)])
        lines.append(hairline(cap, p, inward, wide, SOOT, seed, (1.0, 0.9 if seed < 2 else 0.3), lift=0.0005))
        breath = ran(p, wide * 5.0, inward, (1.0, 0.9), seed, 0.35, 0.05 if seed < 2 else 0.6)
        ash = breath if ash is None else ash + breath
    rim = [(184, 0.0296, B + 0.0002), (184, 0.0338, B + 0.0001), (184, 0.0346, B + 0.0040), (181, 0.0326, B + 0.0150), (187, 0.0295, B + 0.0238), (194, 0.0200, B + 0.0260), (207, 0.0125, B + 0.0264)]
    aside = lambda a: unit(at((np.cos(np.radians(a)), 0, -np.sin(np.radians(a)))) - at((0, 0, 0)))
    out = np.stack([unit(aside(a) * k + axis * (1 - k) * (-1 if i < 2 else 1)) for i, ((a, _, _), k) in enumerate(zip(rim, (0.0, 0.0, 0.95, 0.9, 0.4, 0.05, 0.0)))])
    p = np.array(_round(at, rim))
    lines += [hairline(cap, p[:2], -axis, 0.0015, SOOT, 7, (1.0, 1.0), lift=0.0005), hairline(cap, p[2:], out[2:], 0.0017, SOOT, 8, (1.0, 0.25), step=0.9, wander=0.9, lift=0.0009)]
    outside = ran(p[2:], 0.0075, out[2:], (1.0, 0.7), 9, 0.3)
    kit.state('broken', 'dist_cap', join(*lines),
              stain=join(soak(cap, ash, 0.0030, hue=('grey_warm', -0.6), much=0.85), soak(cap, outside, 0.0030, hue=('bakelite_brown', -0.6), much=0.9, dirt=0.4)))
    fur = [crust(circle(0.0068, 0, 300), 0.0021, i).aim(axis).move(at((np.cos(np.radians(a)) * e1.TOWER_R, B + e1.TOWER_TOP + 0.0004, -np.sin(np.radians(a)) * e1.TOWER_R)))
           for i, a in enumerate((240, 330))]
    kit.state('corroded', 'dist_cap', join(fur).material('plaster', 'plaster_green', clean=True))

    # The end of the rotor's brass: pitted and black where the spark leaves it, and a grey bloom on the bakelite round it.
    arm = on('rotor')
    tip = at(Shape(e1.ROTOR_TIP[None], [], []).turn(y=e1.ROTOR_LOOKS).v[0])
    along = unit(at(Shape(vec(1, 0, 0)[None], [], []).turn(y=e1.ROTOR_LOOKS).v[0]) - at((0, 0, 0)))                # from the tip back to the hub
    bloom = soak(arm, spread(tip, 0.0185, seed=1, rough=0.2, core=0.25), 0.0018, hue=('grey_warm', -0.6), much=1.0)
    burnt = soak(arm, spread(tip + along * 0.0002, 0.0070, seed=2, rough=0.35, core=0.40), 0.0011, 0.0004, hue=('soot', -0.6), much=1.3, open=0.35)
    pits = [crumbs(arm, tip + along * 0.0022, axis, 0.0046, 26, 0.0011, (SOOT, SOOT, ASH), seed=1, high=0.7, dense=0.8),
            crumbs(arm, tip - axis * 0.0012, -along, 0.0040, 16, 0.0012, (SOOT, ASH), seed=2, high=0.8, dense=0.8)]
    kit.state('worn', 'rotor', join(*pits), stain=join(bloom, burnt))

    # Points: blue from the heat, a hill of grey metal on one and a hole in the other, and soot on the plate below.
    s = e1.SPARK
    ring_ = lathe([(0.0034, -0.0004), (0.0041, 0.0004), (0.0037, 0.0014), (0.0025, 0.0020), (0.0015, 0.0008), (0, 0.0006)], sides=14, wobble=0).wobble(0.0004)
    collar = lathe([(0.0034, 0.0), (0.0037, 0.0003), (0.0037, 0.0015), (0.0034, 0.0018)], sides=14, wobble=0)
    parts = [ring_.copy().aim('z').move(s - (0, 0, 0.0019)).material('cast', 'overall_worn', -0.3).material(*COAL, where=lambda p, _: np.hypot(p[:, 0] - s[0], p[:, 1] - s[1]) < 0.0017),
             collar.aim('z').move(s - (0, 0, 0.0035)).material('steel', 'overall_worn', -0.3),
             lathe([(0.0016, 0.0), (0.0011, 0.0010), (0, 0.0013)], sides=7, wobble=0.0002).aim('z').move(s + (0.0007, 0.0008, -0.0004)).material('cast', 'grey_warm', -0.4)]
    base = on('points')
    where = at(s)
    dust = spread(at((s[0] - 0.001, B - 0.0136, s[2] + 0.001)), 0.0125, axis, seed=3, rough=0.4, core=0.2)
    heat = spread(where - e1.standing_at((0, 0.0, 0.0046)) + e1.standing_at((0, 0, 0)), 0.0062, seed=4, rough=0.3, core=0.30)
    kit.state('worn', 'points', e1.standing(join(parts)), stain=join(soak(base, dust, 0.0018, hue=('soot', -0.6), much=0.9), soak(base, heat, 0.0018, 0.0004, hue=('carbon_blue', -0.2), much=0.6)))


# --- plugs -----------------------------------------------------------------------------------------------------

# Half of the middle electrode is gone when it is worn, and the gap is twice what it was.
GAP = {'worn': 0.0046}


def plug_end(what='new') -> Shape:
    """What a plug looked into the fire with. Round Y, below its seat."""
    gap = GAP.get(what, 0.0022)
    stone, metal = {'new': (('porcelain', 'cream'), ('steel', 'iron')), 'worn': (('porcelain', 'beige', -0.4), ('steel', 'iron', -0.5)), 'sooty': (SOOT, SOOT),
                    'oily': (('resin', 'oil_old', 0.3), ('rubber', 'oil_black', 0.3)), 'white': (PALE, ('steel', 'grey_cool'))}[what]
    nose = lathe([(0, -0.0208), (0.0021, -0.0208), (0.0030, -0.0198), (0.0043, -0.0150), (0.0047, -0.0120)], sides=14, wobble=0).smooth(50).material(*stone)
    top = 0.0236 if what != 'worn' else 0.0221
    if what == 'worn':                                                     # round like a pebble, no edge left on it
        middle = lathe([(0, -top), (0.0007, -top + 0.0001), (0.0013, -top + 0.0007), (0.0015, -0.0200)], sides=12, wobble=0).smooth(70).material('steel', 'steel', -0.2)
    else:
        middle = bar((0, -0.0200, 0), (0, -top, 0), 0.0015, 10).material(*(metal if what != 'new' else ('steel', 'steel', 0.3)))
    low = -top - gap
    line = path([(0.0057, -0.0160, 0), (0.0057, low - 0.0007, 0), (-0.0016, low - 0.0007, 0)], 0.0020)
    thin = 1.0 if what != 'worn' else 0.72
    side = sweep(rect(0.0031 * thin, 0.0015 * thin, 0), line, up='z', step=0.3, angle=12).material(*metal)
    rim = lathe([(0.0047, -0.0168), (0.0067, -0.0172), (0.0067, -0.0162), (0.0053, -0.0156)], sides=14, wobble=0).material(
        *{'sooty': SOOT, 'oily': ('resin', 'oil_black', 0.5)}.get(what, ('steel', 'grey_dark', -0.4)))
    parts = [nose, middle, side, rim]
    rng = chance('end', what)
    if what == 'sooty':                                                 # like velvet, and it has grown into the gap
        for i in range(26):
            a, y = rng.uniform(0, 2 * np.pi), rng.uniform(-0.0210, -0.0155)
            parts.append(ball(rng.uniform(0.0007, 0.0014), sides=5, wobble=0).move(np.cos(a) * 0.0037, y, np.sin(a) * 0.0037).material(*SOOT))
        for i in range(9):
            t = rng.uniform(0.1, 0.95)
            parts.append(ball(rng.uniform(0.0007, 0.0011), sides=5, wobble=0).move(line.at(t) + rng.normal(0, 0.0005, 3)).material(*SOOT))
        parts.append(ball(0.0015, sides=6, wobble=0).scale(1, 0.7, 1).move(0.0004, low + 0.0004, 0).material(*SOOT))
    elif what == 'oily':                                                # a film that has filled every corner and hangs across the gap
        oil = [lathe([(0.0019, -top + 0.0010), (0.0014, -top - 0.0002), (0.0009, -top - gap / 2), (0.0013, low + 0.0001), (0.0024, low - 0.0003)], sides=12, wobble=0),
               lathe([(0.0068, -0.0172), (0.0062, -0.0179), (0.0050, -0.0178), (0.0037, -0.0186)], sides=14, wobble=0)]
        for t in (0.35, 1.7, 2.6, 3.9, 5.2):                               # on the shell's edge it stands in fat drops
            oil.append(ball(0.0011 + 0.0004 * np.sin(t * 5), sides=8, wobble=0).scale(1.0, 1.35, 0.55).turn(y=np.degrees(np.pi / 2 - t)).move(np.cos(t) * 0.0066, -0.0160, np.sin(t) * 0.0066))
        parts += [one.smooth(80).material('resin', 'oil_old', 0.3) for one in oil]
    elif what == 'white':                                               # bleached, with a few beads of what the electrode was
        # Steel remembers how hot it was: straw where it leaves the shell, then brown, and blue-grey at its end.
        heat = [('petrol', 0.0), ('oak', 0.0), ('bakelite_brown', 0.0), ('overall_worn', 0.0)]
        side.dense(0.0014)
        way = np.where(side.v[:, 0] > 0.0040, (-0.0160 - side.v[:, 1]) / 0.0090, 1.0 + (0.0040 - side.v[:, 0]) / 0.0056) / 2.0
        middle_of = np.clip((way[side.corners].reshape(-1)), 0, 0.999)
        stage = np.minimum((np.bincount(side.face_of_corner, middle_of) / side.counts * 3).astype(int), 2)
        for k in range(3):
            side.surface[stage == k] = soaking(surface('steel', *heat[k]), surface('steel', *heat[k + 1]))
        # Within its stage every point is one or the other, and the card mixes the way between.
        side.point['hue'] = np.clip((way * 3) % 1.0 + 0.12 * noise(side.v, 0.0012, 4), 0, 1)
        parts[2] = side
        for i in range(6):
            a, y = rng.uniform(0, 2 * np.pi), rng.uniform(-0.0205, -0.0165)
            r = np.interp(y, [-0.0208, -0.0150], [0.0024, 0.0043])
            parts.append(ball(rng.uniform(0.0003, 0.0006), sides=5, wobble=0).move(np.cos(a) * r, y, np.sin(a) * r).material('steel', 'iron', 0.2))
    return join(parts).wear(bare=0)


def plugs(kit: Kit) -> None:
    ends = {what: plug_end(what) for what in ('new', 'worn', 'sooty', 'oily', 'white')}
    one = e1.plug()
    # Struck by a spanner that slipped: a split down the white, and a chip out of its shoulder.
    split_ = hairline(one, [(0.0070, 0.0195, 0.0012), (0.0066, 0.0270, -0.0008), (0.0056, 0.0400, 0.0010)], 'x', 0.0011, COAL, 5, (1.0, 0.5))
    chip = blot(one, (0.0062, 0.0212, 0.0030), unit(vec(0.8, 0.2, 0.55)), 0.0026, ('plaster', 'chalk', -0.6), 8, 0.0003, 9, 0.25)
    burnt = hairline(one, [(0.0056, 0.0395, -0.0022), (0.0062, 0.0300, -0.0030), (0.0068, 0.0195, -0.0026)], unit(vec(0.9, 0, -0.4)), 0.0009, SOOT, 3, (1.0, 0.4))
    hurt = join(split_, chip, burnt).turn(y=105)                            # up and forward, where one leans over it
    for n, z in enumerate(e1.CYLINDERS, 1):
        seat = e1.PLUG_SEAT + (0, 0, z)
        for what, end in ends.items():
            kit.state(what, f'plug_{n}', end.copy().aim(e1.PLUG_WAY).move(seat))
        kit.state('broken', f'plug_{n}', join(hurt, ends['new']).aim(e1.PLUG_WAY).move(seat))


# --- fuel ------------------------------------------------------------------------------------------------------

def filter_glass(what='new') -> Shape:
    """The see-through middle of the fuel filter with its folded paper; round Y from its lower nipple."""
    y0, y1, tide = 0.0195, 0.0525, 0.0360
    glass = lathe([(0.0145, y0), (0.0145, tide), (0.0145, y1)], sides=20, wobble=0).smooth(60)
    fold = box(0.0006, y1 - y0 - 0.006, 0.0046, r=0, wobble=0).move(0, y0 + 0.003, 0.0126)
    if what == 'new':
        glass.material('lens', 'petrol', 0.3)
        return join(glass, *[fold.copy().turn(y=a).material('paper', 'paper_yellow') for a in range(0, 360, 30)])
    # Half empty; what is left is brown, and it has left its mark above.
    glass.material('lens', 'bakelite_brown', where=lambda p, _: p[:, 1] < tide).material('lens', 'beige', -0.4, where=lambda p, _: p[:, 1] >= tide)
    line = lathe([(0.0147, tide - 0.0012), (0.0149, tide + 0.0004), (0.0147, tide + 0.0022)], sides=20, wobble=0.0005).material('plaster', 'walnut', clean=True)
    mud = lathe([(0.0147, y0 - 0.0002), (0.0150, y0 + 0.004), (0.0147, y0 + 0.0075)], sides=20, wobble=0.0006).material('plaster', 'oil_old', clean=True)
    return join(glass, line, mud, *[fold.copy().turn(y=a).material('paper', 'walnut') for a in range(0, 360, 30)])


def fuel(kit: Kit, on) -> None:
    for what in ('new', 'clogged'):
        kit.state(what, 'fuel_filter', filter_glass(what).move(e1.FILTER))

    carb, c = on('carb'), e1.CARB
    # Varnish: where fuel dried year after year the metal is the colour of honey.
    runs = None
    for i, (z, d, w) in enumerate(((-0.050, -0.002, 0.011), (-0.041, -0.001, 0.014), (-0.028, 0.002, 0.010), (-0.020, 0.008, 0.011))):
        one = ran([c + (-0.03, 0.053, z), c + (-0.034, 0.040, z + 0.001), c + (-0.034, 0.022 - d, z)], w, '-x', (1.2, 0.8), i)
        runs = one if runs is None else runs + one
    for i, (p, way, size) in enumerate(((c + (-0.035, 0.0165, 0.0), '-x', 0.0125), (c + (-0.008, 0.044, -0.059), '-z', 0.0165))):
        runs = runs + spread(p, size, way, seed=3 + i)
    kit.state('worn', 'carb', None, stain=soak(carb, runs, 0.0040, hue=('oak', 0.2), much=1.1, wet=0.3))
    # Flooded: it stands on the lid, runs down the bowl and hangs on the edge below.
    wet = spread(c + (-0.008, 0.0605, -0.043), 0.021, 'y', seed=7, core=0.55)
    for i, (x, z, low, way) in enumerate(((-0.031, -0.048, 0.006, '-x'), (-0.031, -0.032, 0.000, '-x'), (-0.031, -0.018, 0.018, '-x'), (-0.018, -0.0595, 0.006, '-z'), (0.004, -0.0595, 0.004, '-z'),
                                          (0.018, -0.0595, 0.014, '-z'))):
        a = c + (x, 0.0600, z)
        wet = wet + ran([a, a - (0, 0.030, 0), a - (0, 0.0600 - low, 0)], 0.0185, way, (1.25, 0.8), i, 0.3, 0.35)
    drops = [lathe([(0, -0.0065), (0.0018, -0.0055), (0.0024, -0.0036), (0.0010, 0.0)], sides=9, wobble=0).smooth(60).move(c + p) for p in ((-0.012, 0.0268, -0.052), (0.006, 0.0268, -0.053))]
    kit.state('broken', 'carb', join(drops).material('lens', 'petrol', 0.6), stain=soak(carb, wet, 0.0050, much=1.2, **FUEL))

    # The pump: its rubber skin has come out of the seam all along the front, frayed down to the cloth in it, and
    # everything below is wet.
    pump, p = on('fuel_pump'), e1.FUEL_PUMP
    middle = p + (-0.042, 0.0045, 0)
    rng = chance('diaphragm')
    n = 41
    a = np.radians(np.linspace(112, 268, n))
    ends = np.clip(np.minimum(np.arange(n), n - 1 - np.arange(n)) / 7, 0, 1) ** 0.7
    far = 0.0372 + ends * (0.0030 + 0.0042 * np.abs(np.sin(np.linspace(0, 6.4, n))) + rng.uniform(-0.0014, 0.0018, n))
    ring_ = lambda r, y: np.stack([middle[0] + np.cos(a) * r, middle[1] + y, middle[2] - np.sin(a) * r], 1)
    hang = (far - 0.0372) * 1.25
    rag = Shape.grid(np.stack([ring_(0.0350, 0 * a + 0.0008), ring_(0.0372, 0 * a + 0.0008), ring_((0.0374 + far) / 2, 0.0004 - hang * 0.3), ring_(far, -hang)], 1))
    rag = showing(rag, (0, 1, 0)).smooth(60).thicken(0.0012).project().material('rubber', 'charcoal', -0.5).wear(bare=0)
    cloth = []
    for i in range(26):
        k = rng.integers(5, n - 5)
        q = ring_(far, -hang)[k]
        way = vec(np.cos(a[k]) * rng.uniform(0.2, 0.9), rng.uniform(-1.0, -0.3), -np.sin(a[k]) * rng.uniform(0.2, 0.9)) + rng.normal(0, 0.25, 3)
        cloth.append(bar(q, q + unit(way) * rng.uniform(0.002, 0.0055), 0.00028, 3))
    wet = None
    for i, q in enumerate(np.radians((128, 150, 172, 194, 216, 240))):
        out = vec(np.cos(q), 0, -np.sin(q))
        one = ran([middle + out * 0.0365 + (0, -0.003, 0), middle + out * 0.031 + (0, -0.018, 0), middle + out * 0.021 + (0, -0.033, 0), middle + out * 0.010 + (0, -0.040, 0)], 0.022, out - (0, 0.35, 0),
                  (1.3, 0.8), i, 0.3, 0.3)
        wet = one if wet is None else wet + one
    drop = lathe([(0, -0.0080), (0.0021, -0.0068), (0.0028, -0.0046), (0.0013, -0.0012), (0.0024, 0.0004)], sides=10, wobble=0).smooth(60).move(middle + (0, -0.0383, 0)).material('lens', 'petrol', 0.6)
    kit.state('broken', 'fuel_pump', join(rag, join(cloth).material('rope', 'wool_grey'), drop), stain=soak(pump, wet, 0.0036, much=1.2, **FUEL))

    # Under the lid of the filter: paper that no air gets through any more, and paper with a hole.
    filter_ = on('air_filter')
    middle = e1.AIR + (0, 0.0235, 0)
    q = np.radians(118)                                                     # where the intake blows on it
    blown = vec(np.cos(q), 0, -np.sin(q))

    def dusty(p, n):
        d = p - middle
        turn = (d[:, [0, 2]] @ blown[[0, 2]]) / np.maximum(np.hypot(d[:, 0], d[:, 2]), 1e-6)
        # Deep in the folds it lies thickest, and little gets through to the inside.
        fold = np.clip((0.0985 - np.hypot(d[:, 0], d[:, 2])) / 0.018, 0, 1)
        return np.clip(0.62 + 0.34 * turn + 0.16 * fold + 0.16 * noise(p, 0.022, 3, 2), 0.02, 1)
    thick = Stain(dusty, middle - 0.12, middle + 0.12)
    lint = []
    for i, t in enumerate(np.arange(0, 360, 12.0)):
        way = vec(np.cos(np.radians(t)), 0, -np.sin(np.radians(t)))
        strong = 0.5 + 0.5 * way @ blown
        lint.append(crumbs(filter_, [middle + way * 0.092 - (0, 0.012, 0), middle + way * 0.092 + (0, 0.012, 0)], way, 0.010, int(4 + 9 * strong), 0.0036, (('felt', 'wool_grey'), ('felt', 'rag_grey')),
                           seed=i, high=0.6))
        lint.append(crumbs(filter_, middle + way * 0.0945 + (0, 0.021, 0), 'y', 0.010, int(2 + 6 * strong), 0.0026, (('felt', 'wool_grey'), ('felt', 'concrete')), seed=50 + i, high=0.4))
    leaf = plate(rounded([(-0.016, 0), (-0.005, -0.009), (0.012, -0.004), (0.019, 0.001), (0.004, 0.008)], 0.002, 1), 0.0005, edge=0, wobble=0)
    leaf = join(leaf.material('paper', 'oak'), bar((-0.021, 0.0004, -0.0005), (0.017, 0.0004, 0.0008), 0.0005, 4).material('paper', 'walnut')).bend(24, 'x', 'y')
    fly = join(ball(0.0019, sides=7, wobble=0).scale(1, 0.85, 1.5).material('bakelite', 'black'), ball(0.0013, sides=6, wobble=0).move(0, 0, -0.0034).material('bakelite', 'bakelite_brown'),
               *[plate(rounded([(0.0006, 0), (s * 0.0036, 0.0022), (s * 0.0030, 0.0062), (0.0004, 0.0022)], 0.0006, 1), 0.0002, edge=0, wobble=0).move(0, 0.0014, -0.0006).material('paper', 'grey_warm')
                 for s in (-1, 1)])
    round_ = lambda t, r, y: middle + (np.cos(np.radians(t)) * r, y, -np.sin(np.radians(t)) * r)
    caught = [leaf.copy().turn(x=62, y=28).move(round_(146, 0.1005, 0.0165)), fly.copy().turn(y=40).move(round_(96, 0.086, 0.0213)), fly.copy().turn(x=88, y=70).move(round_(176, 0.1005, 0.004)),
              fly.copy().turn(x=-84, y=-60).move(round_(292, 0.0765, 0.008))]
    kit.state('clogged', 'air_filter', join(*lint, *caught), stain=soak(filter_, thick, 0.007, hue=('wool_grey', -0.4), much=1.1, dirt=0.95))
    hole = [showing(Shape.from_faces(np.stack([0.1003 * np.cos(q[:, 0]), q[:, 1], -0.1003 * np.sin(q[:, 0])], 1), [np.arange(len(q))]), vec(np.cos(t), 0, -np.sin(t)))
            for t, q in ((t, jagged((0, 0), 0.30, 0.021, i, 0.12, 14) + (t, 0.0235)) for i, t in enumerate(np.radians((206, 150))))]
    rags = [plate(rounded([(-0.007, 0), (0.007, 0), (0.002, 0.012)], 0.001, 1), 0.0005, edge=0, wobble=0).turn(x=62 + 20 * i).move(0, 0.013, 0.1005).turn(y=t + 90).material(
        'paper', 'paper_yellow') for i, t in enumerate((201, 211, 146, 155))]
    kit.state('broken', 'air_filter', join(join(hole).project().material('rubber', 'black', clean=True), *rags).move(e1.AIR + (0, 0.0021, 0)))

    # Somebody has slept here: a ring of torn-up newspaper, card and the grey fluff of the bonnet's lining, hollow in the
    # middle, and the husks of what was eaten.
    kit.state('nest', 'air_box', nest().move(e1.AIR + (0.004, 0.0052, -0.060)))


def nest() -> Shape:
    rng = chance('nest')
    r0, high = 0.0265, 0.0125
    a = np.linspace(0, 2 * np.pi, 22, endpoint=False)
    rows = [(0.018, 0.0015), (0.021, 0.0075), (0.0265, 0.0118), (0.033, 0.0100), (0.0385, 0.0045), (0.041, 0.0)]
    ring_ = Shape.grid(np.stack([np.stack([np.cos(a) * r, 0 * a + y, -np.sin(a) * r], 1) for r, y in rows], 1), True, False)
    bed = showing(lathe([(0.020, 0.0022), (0.012, 0.0014), (0, 0.0012)], sides=14, wobble=0), 'y')
    parts = [join(ring_, bed).wobble(0.0026, 0.011, 3).smooth(70).project().material('felt', 'wool_grey')]
    kinds_ = [('paper', 'grey_warm', 0.36), ('paper', 'paper', 0.14), ('cardboard', 'beige', 0.12), ('paper', 'grey_cool', 0.16), ('felt', 'rag_grey', 0.22)]
    for i in range(130):                                                   # strips, laid round the hollow one over the other
        t, r = rng.uniform(0, 2 * np.pi), r0 + rng.normal(0, 0.0062)
        long, wide = rng.uniform(0.012, 0.032), rng.uniform(0.0012, 0.0030)
        lift = high * np.clip(1 - ((r - r0) / 0.0145) ** 2, 0.02, 1) + rng.uniform(0.0002, 0.0026)
        k = np.linspace(-0.5, 0.5, 5)
        bend, lean = rng.uniform(0.6, 1.3), rng.normal(0, 0.42)
        q = t + k * long / r * bend
        rr = r + k * long * lean * 0.5
        y = lift + rng.uniform(-0.0012, 0.0016) - np.abs(k) ** 1.5 * rng.uniform(0.0, 0.010) + rng.normal(0, 0.0004, 5)
        middle = np.stack([np.cos(q) * rr, np.maximum(y, 0.0004), -np.sin(q) * rr], 1)
        side = unit(np.stack([np.cos(q), rng.normal(0, 0.5) + 0 * q, -np.sin(q)], 1)) * wide / 2
        strip = Shape.grid(np.stack([middle - side, middle + side], 1))
        back = strip.copy()
        back._turn_inside_out()
        back.v = back.v - (0, 0.00012, 0)
        craft, colour, _ = kinds_[rng.choice(5, p=[w for _, _, w in kinds_])]
        parts.append(join(strip, back).project(seed=i).smooth(60).material(craft, colour))
    husk = lathe([(0, 0), (0.0016, 0.0012), (0.0024, 0.0036), (0.0019, 0.0066), (0, 0.0090)], sides=8, wobble=0).scale(1, 1, 0.5).smooth(60).material('wood', 'charcoal', 0.2)
    husk.material('wood', 'cream', where=lambda p, n: np.abs(np.sin(np.arctan2(p[:, 2] * 2, p[:, 0]) * 2 + 0.4)) > 0.86)
    for i in range(15):
        t, r = rng.uniform(0, 2 * np.pi), (rng.uniform(0.002, 0.014) if i < 8 else rng.uniform(0.040, 0.052))
        parts.append(husk.copy().turn(x=90, y=rng.uniform(0, 360)).move(np.cos(t) * r, 0.0032 if i < 8 else 0.0012, -np.sin(t) * r))
    return join(parts).wear(bare=0)


# --- water -----------------------------------------------------------------------------------------------------

def water(kit: Kit, on) -> None:
    # The pump: from the hole under its neck a trail of rust and dried water, over the casting and down.
    pump, (x, y) = on('water_pump'), e1.PUMP
    # A bearing that wobbles lets it out all round: under the neck, and one run on each cheek of the casting, down to the
    # flange, where one sees it from either wing.
    hole = vec(x, y - 0.0335, -0.288)
    lines = [([hole + (0, 0.006, 0.0), hole + (0, -0.004, 0.016), hole + (0.001, -0.010, 0.030), hole + (0.002, -0.022, 0.0335), hole + (0.002, -0.050, 0.0335)],
              np.array([(0, -1, -0.2), (0, -0.9, -0.4), (0, -0.4, -1), (0, 0, -1.0), (0, 0, -1.0)]))]
    for s, points in ((1, [(0.026, 0.016, -0.276), (0.033, -0.004, -0.266), (0.037, -0.026, -0.258), (0.040, -0.066, -0.252)]),
                      (-1, [(-0.027, 0.014, -0.276), (-0.034, -0.006, -0.266), (-0.037, -0.028, -0.256), (-0.038, -0.056, -0.252)])):
        lines.append(([vec(x + a, y + b, z) for a, b, z in points], vec(s * 0.75, 0, -0.65)))
    rusty, crumbs_ = None, []
    for i, (line, ways) in enumerate(lines):
        line = laid(pump, line, ways)[0]
        one = ran(line, 0.026, ways, (0.55, 1.3), 11 + i, 0.45, 0.35)
        rusty = one if rusty is None else rusty + one
        first = ways[0] if np.ndim(ways) > 1 else ways
        crumbs_ += [crumbs(pump, line[:2], first, 0.009, 70, 0.0021, (LIGHT_RUST, RUST, LIME), '-y', 0.012, i, 0.4),
                    crumbs(pump, line[1:-1], ways[-1] if np.ndim(ways) > 1 else ways, 0.0085, 90, 0.0016, (LIME, LIME, FURRED), '-y', 0.022, 20 + i, 0.3)]
    # And what the pulley has flung forward out of it, in a ring round the neck.
    for i, q in enumerate(np.radians(np.arange(196, 306, 18))):
        out = vec(np.cos(q), np.sin(q), 0)
        crumbs_.append(crumbs(pump, vec(x, y, -0.268) + out * 0.036, out, 0.012, 8, 0.0014, (RUST, LIME), seed=60 + i))
    kit.state('broken', 'water_pump', join(crumbs_), stain=soak(pump, rusty, 0.0042, hue=('rust', -0.4), much=0.95, dirt=0.35))

    # A thermostat that has furred up in its own seat, shut: chalk over plate and rim, and it won't move again.
    whole = join(on('thermostat'), e1.thermostat_valve())
    at = vec(0, e1.HEAD_TOP, e1.THERMO_Z)
    scale_ = [crumbs(whole, [at + (np.cos(q) * 0.0140, 0.003, -np.sin(q) * 0.0140) for q in np.linspace(t, t + 0.9, 4)], 'y', 0.0052, 48, 0.0017, (LIME, LIME, FURRED, LIME), seed=i, high=0.5)
              for i, t in enumerate(np.radians((5, 48, 100, 152, 208, 262, 312)))]
    scale_.append(crumbs(whole, at + (0.002, 0.004, 0.001), 'y', 0.013, 46, 0.0011, (LIME, FURRED), seed=9, high=0.35, dense=0.7))
    film = soak(whole, spread(at + (0, 0.002, 0), 0.027, seed=3, rough=0.25, core=0.45), 0.0036, facing='y', hue=('grey_warm', -0.6), much=0.55, dirt=0.2)
    kit.state('broken', 'thermostat', join(e1.thermostat_valve(), *scale_), stain=film)

    house = on('thermostat_housing')
    at = vec(0, e1.HEAD_TOP, e1.THERMO_Z)
    line = crack(house, [at + (-0.020, 0.006, -0.018), at + (-0.016, 0.018, -0.020), at + (-0.006, 0.030, -0.020), at + (0.004, 0.037, -0.014)], unit(vec(-0.5, 0.75, -0.6)), 0.0015,
                 ('cast', 'aluminium'), seed=2)
    salt = crumbs(house, [at + (-0.018, 0.014, -0.022), at + (-0.012, 0.024, -0.021)], unit(vec(-0.5, 0.7, -0.6)), 0.010, 130, 0.0016, (LIME, PALE, FURRED), '-y', 0.014, 2, 0.35)
    kit.state('broken', 'thermostat_housing', join(line, salt))


# --- gaskets ---------------------------------------------------------------------------------------------------

def gaskets(kit: Kit, on) -> None:
    # Head gasket: burnt through between the second and the third cylinder, and into the water beside them.
    whole = e1.head_gasket()
    y = e1.DECK + 0.0029
    black = spread((0, y, 0), 0.0245, 'y', 'x', 1.7, seed=1, rough=0.4, core=0.42)
    side = [vec(-0.012, y, 0.004), vec(-0.036, y, 0.010), vec(-0.0625, y, 0.0225)]
    path_ = ran(side, 0.017, 'y', (1.2, 0.9), 2, 0.4, 0.1)
    leak = ran([vec(-0.0655, y, 0.0245), vec(-0.079, y, 0.030), vec(-0.095, y, 0.036)], 0.030, 'y', (1.0, 1.2), 3, 0.5, 0.3)
    stains = join(soak(whole, black + path_, 0.0045, hue=('soot', -0.6), much=1.25), soak(whole, leak, 0.0050, 0.0004, hue=('rust', -0.4), much=0.95))
    rng = chance('blown')
    # The bridge between the two is gone: a ragged channel from bore to bore, with ash along its banks.
    xs = np.linspace(-0.0095, 0.0085, 11)
    gone = [showing(Shape.grid(np.stack([np.stack([xs[i] + rng.uniform(-0.0008, 0.0008, 5), 0 * xs[:5] + y + 0.00055, np.linspace(-0.0112, 0.0112, 5) * (1 + 0.02 * i)], 1) for i in (0, 10)])), 'y')]
    edge = [np.stack([x + rng.uniform(-0.0016, 0.0016, 9), np.full(9, y + 0.00055), np.linspace(-0.0126, 0.0126, 9)], 1) for x in (-0.0072, 0.0052)]
    gone = [showing(Shape.grid(np.stack(edge)), 'y').project().material(*COAL, clean=True)]
    gone += [hairline(whole, side, 'y', 0.0030, COAL, 4, (1.3, 0.8), wander=0.8, lift=0.0007), *[crumbs(whole, e[1:-1], 'y', 0.0030, 34, 0.0016, (ASH, ASH, SOOT), seed=i, high=0.4) for i, e in enumerate(edge)],
             crumbs(whole, [side[1], side[2]], 'y', 0.006, 40, 0.0013, (ASH, SOOT), seed=5, high=0.35)]
    kit.state('broken', 'head_gasket', join(gone), stain=stains)

    # Under the rocker cover: cork gone hard and dark, broken right across in four places, a piece missing over the hot
    # front pipe, and oil standing in the gaps.
    whole = e1.rocker_gasket()
    y = e1.HEAD_TOP + 0.0034

    def baked(p, n):
        # Along the strip and never across it: it is too narrow for that.
        middle = np.stack([np.clip(p[:, 0], -0.0565, 0.0565), 0 * p[:, 0], np.clip(p[:, 2], -0.181, 0.181)], 1)
        middle[:, 0] = np.where(np.abs(middle[:, 2]) < 0.176, np.sign(middle[:, 0]) * 0.0565, middle[:, 0])
        return np.clip(0.88 + 0.16 * noise(middle, 0.120, 3) + 0.20 * np.exp(-((middle[:, 2] + 0.115) / 0.06) ** 2) * (middle[:, 0] > 0), 0.03, 1)
    dry = Stain(baked, whole.v.min(0), whole.v.max(0))
    breaks = [(0.0565, -0.118, 0.019), (0.0565, 0.018, 0.0050), (0.0565, 0.120, 0.0036), (-0.0565, 0.131, 0.0042), (-0.0565, -0.055, 0.0032), (-0.0565, -0.142, 0.0046)]
    oily, gaps = None, []
    for i, (x, z, wide) in enumerate(breaks):
        rng = chance('break', i)
        k, n = np.sign(x), 6
        across = np.linspace(-0.0100, 0.0100, n) + x
        rows = [np.stack([across, np.full(n, y + 0.0004), z + s * wide / 2 + rng.uniform(-0.0013, 0.0013, n) + np.linspace(-1, 1, n) * 0.0012 * k], 1) for s in (-1, 1)]
        gaps.append(showing(Shape.grid(np.stack(rows)), 'y').project().material('rubber', 'oil_black', 0.4, clean=True))
        gaps += [crumbs(whole, rows[j][1:-1], 'y', 0.0030, 16, 0.0016, (('gasket', 'walnut'), ('gasket', 'pine')), seed=i * 2 + j, high=0.5) for j in (0, 1)]
        one = spread((x, y, z), 0.009 + wide * 0.8, seed=i, rough=0.4, along='z', stretch=2.2)
        oily = one if oily is None else oily + one
    # The oil lies on cork that is dark already.
    dark = whole.copy().material('gasket', 'walnut', -0.6)
    stains = join(soak(whole, dry, 0.050, hue=('walnut', -0.6), much=1.05), soak(dark, oily, 0.012, 0.0004, hue=('bakelite_brown', -0.2), much=0.8, wet=0.6))
    kit.state('broken', 'rocker_gasket', join(gaps), stain=stains)

    # Manifold gasket: it blows at one end port, and the content's `adjust` says at which.
    whole = e1.manifold_gasket()
    for port, z, s in ((1, e1.EXHAUST_Z[0], -1), (4, e1.EXHAUST_Z[2], 1)):
        middle = vec(0.0998, 0.226, z)
        parts = []
        for i, (deg, wide) in enumerate(((248, 0.017), (284, 0.011))):
            out = vec(0, np.sin(np.radians(deg)), np.cos(np.radians(deg)) * s)
            line = [middle + out * r for r in (0.0165, 0.0205, 0.0248)]
            parts += [smear(whole, line, 'x', wide, ASH, i, 0.0004, (0.8, 1.3), 0.12, 0.3), smear(whole, line, 'x', wide * 0.62, ('rubber', 'black', -0.6), i + 5, 0.0008, (0.7, 1.6), 0.2, 0.3)]
        parts.append(blot(whole, middle + (0, 0.0215, 0), 'x', 0.006, SOOT, 9, 0.0003, 12, 0.3, (2.6, 0.6)))
        kit.state(f'port{port}', 'manifold_gasket', join(parts))

    # What a scraper is for: each in two pieces, one stuck above and one below.
    for slot, axis, at in (('head_gasket', 'z', 0.004), ('rocker_gasket', 'z', -0.112), ('manifold_gasket', 'z', 0.052)):
        for i, piece in enumerate(torn_apart(on_plain(slot), axis, at, 0.004, 0.006, 3)):
            kit.state('torn', slot, piece, f'{slot}_{i + 1}')


def on_plain(slot: str) -> Shape:
    return {'head_gasket': e1.head_gasket, 'rocker_gasket': e1.rocker_gasket, 'manifold_gasket': e1.manifold_gasket}[slot]()


# --- hot side --------------------------------------------------------------------------------------------------

def hot(kit: Kit, on) -> None:
    # The shield has torn at its upper front screw, out to the edge; it rattles there, and rubs itself bright.
    shield, (at, way) = on('heat_shield'), e1.SHIELD_POSTS[0]
    across = unit(np.cross(way, [0, 0, 1.0]))
    line = crack(shield, [at + (0, 0.002, -0.004), at + across * 0.004 + (0, 0, -0.016), at - across * 0.002 + (0, 0, -0.028), at + across * 0.003 + (0, 0, -0.041)], way, 0.0022,
                 ('sheet', 'iron'), 'grey_warm', 0.35, 4)
    rubbed = blot(shield, at, way, 0.0135, ('steel', 'steel', 0.5), 3, 0.0004, 18, 0.12)
    hole = blot(shield, at + across * 0.0045, way, 0.0076, ('rubber', 'black', -0.6), 4, 0.0009, 18, 0.10, (1.0, 1.35), across)
    # Rust has got into the tear and weeps down from it.
    weeps = spread(at + (0, 0, -0.024), 0.024, way, along=across, stretch=1.2, seed=6, rough=0.15, core=0.0)
    for i, (z, long) in enumerate(((-0.011, 0.040), (-0.023, 0.058), (-0.035, 0.046))):
        weeps = weeps + ran([at + across * k * long + (0, 0, z) for k in (0.0, 0.5, 1.0)], 0.019, np.stack([way, unit(way + (0.25, -0.2, 0)), unit(way + (0.5, -0.4, 0))]), (1.0, 0.45), i, 0.12, 1.1)
    kit.state('broken', 'heat_shield', join(rubbed, hole, line, crumbs(shield, [at + (0, 0, -0.012), at + (0, 0, -0.036)], way, 0.008, 60, 0.0011, (LIGHT_RUST, RUST), seed=3, high=0.25)),
              stain=soak(shield, weeps, 0.0030, hue=('rust', -0.6), much=0.88, dirt=0.25))

    # The manifold's front pipe is cracked where it leaves its flange, and blows black.
    pipe_ = on('manifold')
    p = [vec(0.128, 0.246, -0.166), vec(0.137, 0.240, -0.178), vec(0.139, 0.226, -0.183), vec(0.133, 0.212, -0.179)]
    out = [unit(vec(0.25, 1, -0.1)), unit(vec(0.35, 0.7, -0.7)), unit(vec(0.3, 0.1, -1)), unit(vec(0.2, -0.6, -0.8))]
    line = crack(pipe_, p, np.stack(out), 0.0030, ('rust', 'rust'), 'rust_light', 0.4, 1)
    black = [blot(pipe_, q, w, 0.0150, SOOT, i, 0.0004) for i, (q, w) in enumerate(zip(p[:3], out[:3]))]
    kit.state('broken', 'manifold', join(*black, line))


# --- below -----------------------------------------------------------------------------------------------------

def below(kit: Kit, on) -> None:
    for s, side in ((-1, 'l'), (1, 'r')):
        way = unit(vec(s * 0.62, -0.78, 0))
        top = vec(s * 0.168, -0.046, -0.09)
        whole = on(f'mount_{side}')
        around = lambda a, r, y: np.stack([np.cos(a) * r, 0 * a + y, -np.sin(a) * r], 1)
        # Which way round the pad the player looks from above: -X of its own axis for the left one.
        face_ = 0.0 if s > 0 else 180.0
        cracks = []
        for i, d in enumerate((-60, -18, 22, 57)):
            q = np.radians(face_ + d)
            line = Shape(around(np.array([q, q + 0.05, q - 0.03]), np.array([0.0285, 0.0252, 0.0285]), np.array([0.0072, 0.0135, 0.0198])), [], []).aim(way).move(top).v
            out = Shape(around(np.array([q]), 1.0, 0.0), [], []).aim(way).v[0]
            cracks.append(crack(whole, line, out, 0.0017, ('rubber', 'grey_dark'), hair='grey_warm', seed=i))
        kit.state('worn', f'mount_{side}', join(cracks))
        # Torn: it gapes two thirds of the way round, with rough lips, and only the back still holds.
        n = 27
        a = np.radians(face_ + np.linspace(-128, 128, n))
        open_ = np.sin(np.linspace(0, np.pi, n)) ** 0.55
        rng = chance('torn', side)
        rough_ = rng.uniform(-1, 1, (2, n)) * 0.0013
        gap = Shape.grid(np.stack([around(a, 0.0262, 0.0135 - 0.0062 * open_), around(a, 0.0250, 0 * a + 0.0135), around(a, 0.0262, 0.0135 + 0.0062 * open_)], 1))
        gap = gap.project().material('rubber', 'black', -0.8, clean=True)
        lips = []
        for k, sign in enumerate((-1, 1)):
            edge = 0.0135 + sign * (0.0062 * open_ + rough_[k])
            lips.append(Shape.grid(np.stack([around(a, 0.0264, edge), around(a, 0.0290 + 0.0034 * open_ + rough_[k], edge + sign * 0.0010), around(a, 0.0296, 0.0135 + sign * 0.0094),
                                             around(a, 0.0276, 0.0135 + sign * 0.0106)], 1)).project().smooth(40).material('rubber', 'concrete_dark', -0.6, clean=True))
        shapes = []
        for part, up in ((gap, None), (lips[0], None), (lips[1], None)):
            if (part.face_normals() * (part.face_centres() * [1, 0, 1])).sum() < 0:
                part._turn_inside_out()
            shapes.append(part)
        strings = [bar(around(np.radians(np.array([face_ + d])), 0.0270, 0.0080)[0], around(np.radians(np.array([face_ + d + 5])), 0.0270, 0.0190)[0], 0.0012,
                       5).material('rubber', 'grey_warm', -0.4) for d in (-88, -47, 71, 96)]
        kit.state('broken', f'mount_{side}', join(*shapes, *strings).aim(way).move(top))

    # A gasket that has given up at the back corner: oil creeps along the flange, runs down the pan and hangs in a drop.
    pan = on('sump')
    wet = ran([(0.097, -0.0625, 0.110), (0.098, -0.0625, 0.170), (0.097, -0.0625, 0.226)], 0.024, None, (0.7, 1.0), 1, fade=0.0)
    for i, (z, low) in enumerate(((0.186, -0.196), (0.160, -0.165), (0.202, -0.150), (0.135, -0.110))):
        wet = wet + ran([(0.098, -0.060, z), (0.090, -0.095, z + 0.003 * (i % 2)), (0.088, low, z - 0.004)], 0.026, 'x', (1.2, 0.8), 4 + i, 0.4, 0.3)
    wet = wet + spread((0.066, -0.194, 0.180), 0.030, seed=9, core=0.4)
    foot = pan.v[np.argmin(np.linalg.norm(pan.v - (0.060, -0.196, 0.180), axis=1))]
    drop = lathe([(0, -0.0105), (0.0028, -0.0090), (0.0038, -0.0060), (0.0022, -0.0020), (0.0045, 0.0006)], sides=12, wobble=0).smooth(60).move(foot)
    kit.state('broken', 'sump', drop.material(*WET_OIL, clean=True), stain=soak(pan, wet, 0.016, hue=('oil_old', 0.4), much=1.2, wet=0.95))

    # The bearing shells of the fourth cylinder, run through their grey skin down to the copper, and blue from the heat.
    z, h = e1.CYLINDERS[3], -0.03
    shell = lathe([(0.0212, -0.0152), (0.0262, -0.0152), (0.0262, 0.0152), (0.0212, 0.0152)], sides=24, closed=True, wobble=0).aim('z').move(0, h, z).smooth(35)
    shell.material(*COPPER).material('steel', 'carbon_blue', -0.2, where=lambda p, _: noise(p, 0.012, 4) > 0.22)
    filings = crust(circle(0.0275, 0, 360), 0.0016, 3).aim('z').move(0, h, z + 0.0135).material('brass', 'copper', clean=True)
    # The cap of the rod is dusted with it, as if somebody had filed a coin over it.
    dust = blot(on('block'), (0, h - 0.031, z), '-y', 0.0155, COPPER, 4, 0.0006, stretch=(0.85, 1.5), up='z')
    kit.state('coppered', 'block', join(shell, filings, dust))

    # Cream under the oil filler's cap: water that found no way out on short trips. It means nothing.
    kit.state('creamy', 'oil_cap', cream().move(e1.OIL_CAP))


def cream() -> Shape:
    """Like mayonnaise somebody has beaten: it fills the neck in lumps, has swollen over its rim and hangs down the
    outside in thick tongues, full of small bubbles, some of which have burst."""
    rng = chance('cream')
    round_ = lambda a, r, y: vec(np.cos(a) * r, y, np.sin(a) * r)
    b = lump(0.0024, ('resin', 'cream'))
    b.add(rod((0, -0.0095, 0), (0, -0.0130, 0), 0.0126, flat=True))
    for i in range(22):                                                    # hollow in the middle, where the cap was pulled off it
        r = 0.0128 * np.sqrt(rng.uniform(0.06, 1.0))
        b.add(blob(round_(rng.uniform(0, 2 * np.pi), r, -0.0118 - 0.0016 * r / 0.0128), rng.uniform(0.0017, 0.0036)))
    for i, a in enumerate(np.linspace(0, 2 * np.pi, 15, endpoint=False) + rng.uniform(-0.12, 0.12, 15)):
        b.add(blob(round_(a, 0.0147, -0.0124), rng.uniform(0.0021, 0.0031)))
        if i % 5 not in (1, 4):
            low = -0.0118 + rng.uniform(0.0025, 0.0082)
            b.add(rod(round_(a, 0.0152, -0.0122), round_(a, 0.0154, low), rng.uniform(0.0013, 0.0019)), blob(round_(a, 0.0154, low), rng.uniform(0.0018, 0.0025)))
    skin = b.shape(1700, detail=0.0006, uneven=0.0004)
    up = [k for k, (n, c) in enumerate(zip(skin.face_normals(), skin.face_centres())) if n[1] < -0.35 or np.hypot(c[0], c[2]) > 0.0165]
    parts = [skin.smooth(80).project()]
    skin.surface[:] = soaking(surface('resin', 'cream', 0.0), surface('resin', 'beige', 0.0), surface('resin', 'paper_yellow', 0.0))
    skin.point['hue'] = np.clip(0.42 + 0.40 * noise(skin.v, 0.005, 5, 2), 0, 1)
    centres, looks = skin.face_centres(), skin.face_normals()
    for i in range(30):
        k = up[rng.integers(0, len(up))]
        r = 0.0003 + 0.0010 * rng.random() ** 2
        if i % 3:
            parts.append(lathe([(1.0, -0.1), (0.85, 0.32), (0.45, 0.55), (0, 0.62)], sides=8, wobble=0).scale(r).smooth(80).aim(looks[k]).move(centres[k]).material('resin', 'cream', 0.3))
        else:                                                              # one that has burst leaves a rim and a dark little pit
            hole = join(lathe([(1.35, -0.05), (1.05, 0.22), (0.80, 0.05)], sides=8, wobble=0).material('resin', 'cream', 0.0),
                        lathe([(0.82, 0.05), (0, 0.04)], sides=8, wobble=0).material('resin', 'oak', -0.4))
            parts.append(hole.scale(r).smooth(60).aim(looks[k]).move(centres[k]))
    return join(parts).wear(bare=0, dirt=0.3)
