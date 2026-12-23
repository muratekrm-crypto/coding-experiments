"""E1, the Keklik's engine: a pushrod four of 1.3 litres, as you see it when you lean over it.

Measured from the crank line in the middle of the block: X to the right (exhaust side), Y up, the
belt end towards -Z. `build(pack, at)` puts it into a car. Names are those of the simulation:
`slot:` for what comes off, `bolt:` for what holds it. Parts without a slot of their own there
(timing cover, pulleys, the slotted arm …) have plain names.

What drives what: the belt runs from the crank round the water pump, which carries the fan, and the
alternator. A camshaft low on the left lifts eight pushrods and drives distributor and fuel pump, so
those, the plugs and the carburettor are on the left and the hot side is on the right.
"""
import numpy as np

from lib import *
from lib.shape import unit, vec
from lib.soft import belt_line
from lib.solids import inset

HALF = 0.24                                     # the block reaches this far forward and back
CYLINDERS = (-0.147, -0.049, 0.049, 0.147)      # 1 is at the belt
DECK, HEAD_FOOT, HEAD_TOP = 0.18, 0.183, 0.262
BELT_Z = -0.33
CRANK, PUMP, ALT = (0.0, 0.0), (0.01, 0.15), (-0.2, 0.18)
# Where the belt runs. The ratios are those the simulation works with: 1.14 and 1.9.
R_CRANK, R_PUMP, R_ALT = 0.062, 0.0544, 0.0326
ALT_PIVOT = (-0.205, 0.092)
ALT_EAR = (-0.2, 0.258)                         # the bolt in the slotted arm
DIST_FOOT, DIST_WAY = vec(-0.094, 0.052, -0.11), unit(vec(-0.5, 0.866, 0))
CARB = vec(-0.2, 0.285, 0.0)                    # its foot, on the intake
AIR = vec(-0.17, 0.3725, 0.025)                 # the pan sits off centre, so the plugs stay in reach
INTAKE_Z, EXHAUST_Z = (-0.098, 0.098), (-0.165, 0.0, 0.165)
THERMO_Z = -0.2145                              # the thermostat, in front of the rocker cover
PLUG_WAY = unit(vec(-0.985, 0.17, 0))
PLUG_SEAT = vec(-0.099, 0.2025, 0)

STARTER = (0.143, 0.0)
STARTER_LUGS = ((0.031, 0.031), (-0.024, -0.036), (0.037, -0.023))
STARTER_BOLTS = [(STARTER[0] + x, y) for x, y in STARTER_LUGS]
STARTER_POLE = vec(STARTER[0] - 0.026, 0.0465, HALF - 0.158 + 0.038)
FUEL_PUMP = vec(-0.1095, 0.076, 0.075)

BLOCK = ('paint', 'sanayi_blue')
BARE = ('steel', 'iron')
ALLOY = ('cast', 'aluminium')
DARK = ('paint', 'oil_black')
BURNT = ('rust', 'bakelite_brown')


# --- small things made here because there are so many of them ------------------------------------------

def six(flats: float, round_=False) -> np.ndarray:
    a = np.radians(np.arange(6) * 60)
    p = np.stack([np.cos(a), np.sin(a)], 1) * flats / np.sqrt(3)
    return rounded(p, flats * 0.07, 1) if round_ else p


def prism(outline, rows, bottom=True) -> Shape:
    """An outline at several (size, height), listed from the bottom up, closed at both ends."""
    p = np.stack([np.stack([outline[:, 0] * k, np.full(len(outline), y), -outline[:, 1] * k], 1) for k, y in rows], 1)
    ids = np.arange(len(outline))
    ends = [Shape.from_faces(p[:, -1], [ids]), Shape.from_faces(p[:, 0], [ids[::-1]])]
    return join(Shape.grid(p, True, False), *ends[:1 + bottom])


def threaded(size: float, length: float, sides=6, start=0.0, turns=None) -> Shape:
    """A rod going down from y = `start`: a plain shank, then a few grooves you can count."""
    r = size / 2
    turns = turns or (3 if length > 0.029 else 2)
    deep = min(length * 0.82, turns * size * 0.62)
    y = np.linspace(-length, deep - length, turns * 2 + 1)
    line = [(0, y[0]), *[(r * (0.78 if i % 2 == 0 else 1.0), h) for i, h in enumerate(y)], (r, 0)]
    return lathe(line, sides=sides, wobble=0).smooth(80).move(0, start, 0)


def stud(size: float, tall: float) -> Shape:
    """What a nut goes on, standing on y = 0."""
    r, e = size / 2, size * 0.32
    line = [(r, 0), (r, tall - e * 4), (r * 0.8, tall - e * 3), (r, tall - e * 2), (r * 0.8, tall - e), (r * 0.9, tall), (0, tall)]
    return lathe(line, sides=6, wobble=0).smooth(80)


def _washer(r: float, size: float, bore: float) -> Shape:
    return lathe([(r, 0), (r, size * 0.12), (bore, size * 0.21)], sides=9, wobble=0).smooth(30)


def hexed(size=0.008, length=0.0, colour='steel', washer=True) -> Shape:
    """A bolt with a six-sided head, a third too big. Seat at the origin, thread downwards."""
    flats, tall = size * 1.6 * 1.33, size * 0.88
    foot = size * 0.17 if washer else 0
    parts = [prism(six(flats), [(1, foot), (1, foot + tall * 0.76), (0.85, foot + tall)], bottom=False).project()]
    if washer:
        parts.append(_washer(flats * 0.68, size, flats * 0.46))
    if length:
        parts.append(threaded(size, length))
    turn = chance('hexed', size, length, colour).uniform(0, 60)
    return join(parts).material('steel', colour).turn(y=turn)


def nutted(size=0.008, colour='steel', washer=True) -> Shape:
    """A nut on a washer, open in the middle, so that the stud looks through."""
    flats, tall, r = size * 1.6 * 1.33, size * 1.0, size / 2 * 1.03
    foot = size * 0.17 if washer else 0
    o = six(flats)
    round_ = o / np.linalg.norm(o, axis=1)[:, None] * r
    rows = [(o * 0.9, foot), (o, foot + tall * 0.14), (o, foot + tall * 0.8), (o * 0.86, foot + tall), (round_, foot + tall * 0.95),
            (round_, foot + tall * 0.4)]
    p = np.stack([np.stack([q[:, 0], np.full(len(q), y), -q[:, 1]], 1) for q, y in rows], 1)
    parts = [Shape.grid(p, True, False).project()]
    if washer:
        parts.append(_washer(flats * 0.7, size, flats * 0.4))
    return join(parts).material('steel', colour).turn(y=chance('nutted', size, colour).uniform(0, 60))


def slotted(size=0.005, length=0.0, colour='zinc', cross=False) -> Shape:
    """A screw with a round head and a slot, for thin things."""
    wide = size * 1.27
    head = lathe([(wide, 0), (wide, size * 0.35), (wide * 0.72, size * 0.66), (0, size * 0.72)], sides=10, wobble=0).material('steel', colour)
    blades = [box(wide * 1.36, size * 0.46, size * 0.3, r=0, wobble=0).turn(y=a) for a in ((0, 90) if cross else (0,))]
    head = join(head, *[b.move(0, size * 0.28, 0).material('rubber', 'black', clean=True) for b in blades])
    if length:
        head = join(head, threaded(size, length, 6).material('steel', colour))
    return head.turn(y=chance('slotted', size, length).uniform(0, 180))


def clipped(r: float, width=0.011, colour='zinc') -> Shape:
    """A worm-drive clip round a hose that runs along Y; its screw is towards +X."""
    e = 0.0016
    band = lathe([(r - 0.0004, 0), (r + e, 0), (r + e, width), (r - 0.0004, width)], sides=16, wobble=0).smooth(30).move(0, -width / 2, 0)
    house = box(0.0095, width * 1.15, 0.0125, r=0, wobble=0).centre().bevel(0.0016, steps=1).move(r + 0.0052, 0, 0)
    screw = prism(six(0.0098), [(1, 0), (1, 0.004), (0.8, 0.0052)], bottom=False).aim('z').move(r + 0.0058, 0, 0.0062)
    slot = box(0.0095, 0.0006, 0.0018, r=0, wobble=0).turn(y=25).aim('z').move(r + 0.0058, 0, 0.0112).material('rubber', 'black', clean=True)
    tail = box(0.0014, width * 0.8, 0.011, r=0, wobble=0).centre().turn(y=-16).move(r + 0.0034, 0, -0.011)
    return join(join(band, house, screw, tail).project().material('steel', colour), slot)


def bar(a, b, r: float, sides=None, r2=None) -> Shape:
    """A straight round rod between two points."""
    a, b = vec(a), vec(b)
    length = float(np.linalg.norm(b - a))
    e = min(0.0015, r * 0.3, length * 0.2)
    r2 = r if r2 is None else r2
    return lathe([(0, 0), (r - e, 0), (r, e), (r2, length - e), (r2 - e, length), (0, length)], sides=sides or 12, wobble=0).aim(b - a).move(a)


def peg(a, b, r: float, sides=6) -> Shape:
    """A bar without anything done to its ends, for things too thin or too hidden to show them."""
    a, b = vec(a), vec(b)
    return lathe([(0, 0), (r, 0), (r, float(np.linalg.norm(b - a)))], sides=sides, wobble=0).aim(b - a).move(a)


def seen(side: str, points) -> np.ndarray:
    """Turns places as they are in the car into a flat drawing for a plate that looks to `side`: (x, y)
    for the front and back, (z, y) for the flanks. A third number, a radius, stays."""
    p = np.array(points, float)
    if side in ('-z', 'x'):
        p[:, 0] = -p[:, 0]
        if p.shape[1] == 2:
            p = p[::-1]
    return p


def upright(thing, side: str, at: float):
    """Stands a plate or dish up so that it looks to `side`, its foot at `at` on that axis."""
    by = {'x': (at, 0, 0), '-x': (at, 0, 0), 'z': (0, 0, at), '-z': (0, 0, at)}[side]
    return thing.aim(side, 'y').move(*by)


def printed(words: str, size: float, font='plate', colour='oil_black', fine=0.3, **options) -> Shape:
    """Letters as thin as ink: only their faces, no sides."""
    t = text(words, size, 0.0002, font, style='flat', fine=fine, **options)
    up = t.face_normals()[:, 1] > 0.5
    used, corners = np.unique(t.corners[np.repeat(up, t.counts)], return_inverse=True)
    return Shape(t.v[used], t.counts[up], corners.reshape(-1)).project().wear(bare=0).material('paint', colour, clean=True)


def holes(places, r: float, aim) -> Shape:
    """Threaded holes as you see them: dark, with a bright rim. They lie on a face that looks to `aim`."""
    eye = lathe([(r * 1.3, 0.0002), (r, 0.0009), (0, 0.0007)], sides=7, wobble=0).smooth(20)
    eye.material('steel', 'steel').material('rubber', 'black', clean=True, where=lambda p, n: np.hypot(p[:, 0], p[:, 2]) < r * 0.9)
    return join(*[eye.copy().aim(aim).move(p) for p in places])


def faced(outline, y: float, cut_out=(), colour=BARE) -> Shape:
    """What a cutter leaves on a casting: flat, with an edge as sharp as its path. A skin laid on at height y."""
    skin = plate(outline, 0.0016, list(cut_out), edge=0, wobble=0).move(0, y - 0.0008, 0)
    keep = skin.face_normals()[:, 1] > -0.5
    used, corners = np.unique(skin.corners[np.repeat(keep, skin.counts)], return_inverse=True)
    return Shape(skin.v[used], skin.counts[keep], corners.reshape(-1)).smooth(30).project().material(*colour)


def bore(r: float, deep: float, colour='soot', sides=12) -> Shape:
    """The mouth of a passage, looking up from y = 0: a machined rim and a wall that gets lost in the dark."""
    rim = lathe([(r * 1.16, 0.0002), (r * 1.1, 0.0011), (r, 0.0009), (r * 0.98, -deep)], sides=sides, wobble=0).smooth(40)
    return rim.material('steel', 'iron').material('cast', colour, clean=True, where=lambda p, n: p[:, 1] < 0)


def crust(curve: Curve, r: float, seed=1) -> Shape:
    """What dried water leaves behind: pale crumbs along a line."""
    rng = chance('crust', curve.length, seed=seed)
    bits = []
    for i in range(int(curve.length / r * 1.1) + 1):
        size = r * rng.uniform(0.3, 1.0)
        at = curve.at(rng.uniform(0, 1)) + rng.normal(size=3) * r * 0.35
        bits.append(ball(size, sides=5, wobble=0).scale(1, rng.uniform(0.5, 0.9), rng.uniform(0.7, 1.3)).turn(*rng.uniform(0, 360, 3)).move(at))
    return join(bits).material('plaster', 'white', clean=True)


class Kit:
    """Puts parts into a pack that are modelled where they sit, measured from the engine."""

    def __init__(self, pack: Pack, at=(0, 0, 0)):
        self.pack, self.at = pack, vec(at)

    def add(self, name: str, shape: Shape | None = None, pivot=(0, 0, 0), parent=None, **options):
        if shape is not None:
            shape = shape.copy().move(self.at)
            return self.pack.add(name, shape, pivot=vec(pivot) + self.at, parent=parent, **options)
        return self.pack.add(name, None, at=vec(pivot) + self.at, parent=parent, **options)

    def bolt(self, id: str, shape: Shape | None, at, aim, parent, **options):
        """A fastener made round the origin, its seat at `at`, coming out towards `aim`."""
        return self.pack.add(f'bolt:{id}', shape, at=vec(at) + self.at, aim=aim, parent=parent, **options)

    def bolts(self, id: str, shape: Shape, places, aim, parent, **options) -> None:
        """The same one several times, numbered from 1, each turned its own way."""
        rng = chance('bolts', id)
        for i, p in enumerate(places):
            self.bolt(f'{id}_{i + 1}', shape.copy().turn(y=rng.uniform(0, 360)), p, aim, parent, **options)


# --- block and what closes it ----------------------------------------------------------------------------

def block() -> Shape:
    b = lump(0.006, BLOCK)
    b.add(slab(0.15, 0.14, 0.476, 0.006).move(0, 0.04, 0))
    for z in CYLINDERS:                                                     # the water jacket swells round each bore
        b.add(rod((0, 0.035, z), (0, 0.166, z), 0.0785, flat=True), r=0.012)
    b.add(slab(0.2, 0.09, 0.476, 0.012).move(0, -0.05, 0), r=0.022)
    b.add(slab(0.158, 0.014, 0.48, 0.003).move(0, DECK - 0.0135, 0), r=0.004)
    b.add(slab(0.216, 0.012, 0.48, 0.003).move(0, -0.055, 0), r=0.003)
    b.add(slab(0.2, 0.232, 0.016, 0.004).move(0, -0.054, -HALF + 0.008), r=0.006)
    b.add(slice_of(disc(0.124, 40), 0.016, 0.003).aim('z').move(0, 0.022, HALF - 0.016), r=0.006)
    for s in (-1, 1):
        for z in (-0.19, -0.02, 0.15):                                      # ribs down to the sump rail
            b.add(rod((s * 0.079, 0.045, z), (s * 0.1, -0.046, z), 0.0055), r=0.006)
        b.add(slab(0.03, 0.062, 0.086, 0.005).move(s * 0.093, -0.034, -0.09), r=0.006)     # the mounts
    b.add(slab(0.034, 0.06, 0.066, 0.004).move(-0.087, 0.042, -0.205), r=0.006)            # alternator bracket
    b.add(rod(DIST_FOOT - DIST_WAY * 0.04, DIST_FOOT, 0.021, flat=True), r=0.01)
    b.add(rod(DIST_FOOT + (0.012, -0.012, 0.036), DIST_FOOT + (0, -0.0005, 0.036), 0.012), r=0.008)
    b.add(slab(0.034, 0.05, 0.09, 0.004).move(-0.085, 0.048, 0.075), r=0.006)              # fuel pump
    b.add(rod((-0.07, 0.03, 0.178), (-0.1177, 0.0096, 0.178), 0.034, flat=True), r=0.008)      # oil filter
    b.add(rod((-0.085, 0.0, -0.012), (-0.104, 0.034, -0.012), 0.011, flat=True), r=0.006)    # dipstick
    b.add(slab(0.05, 0.02, 0.03, 0.003).move(0.09, -0.025, 0.05), r=0.006)
    b.cut(slab(0.082, 0.1, 0.378, 0.03).move(0, DECK - 0.08, 0), r=0.0008)                 # the bores go in here, see below
    b.cut(slab(0.4, 0.05, 0.6).move(0, DECK, 0), r=0.001)
    b.cut(slab(0.4, 0.4, 0.05).move(0, -0.1, -HALF - 0.025), r=0.001, material=BARE)
    b.cut(slab(0.02, 0.2, 0.11).move(-0.1185, 0.0, 0.075), r=0.001, material=BARE)
    # What shows when a part is off: the distributor's bore, the pump lever's window, the water's way in.
    b.cut(rod(DIST_FOOT - DIST_WAY * 0.03, DIST_FOOT + DIST_WAY * 0.02, 0.0142, flat=True), r=0.0008, material=('steel', 'soot'))
    b.cut(slab(0.04, 0.026, 0.034, 0.005).move(FUEL_PUMP[0], FUEL_PUMP[1] - 0.013, FUEL_PUMP[2]), r=0.001, material=('steel', 'soot'))
    b.cut(rod((*PUMP, -0.3), (*PUMP, -0.222), 0.0275, flat=True), r=0.001, material=('rust', 'rust'))
    b.cut(rod((STARTER[0], STARTER[1], 0.2), (STARTER[0], STARTER[1], 0.3), 0.041, flat=True),
          rod((STARTER[0] - 0.017, 0.043, 0.2), (STARTER[0] - 0.017, 0.043, 0.3), 0.026, flat=True), r=0.002)
    b.cut(slab(0.15, 0.11, 0.44, 0.01).move(0, -0.075, 0), r=0.001, material=('cast', 'grey_dark'))
    shape = b.shape(1360, detail=0.0036, uneven=0.0007)
    parts = [shape, crank(), faced(rect(0.155, 0.477, 0.003), DECK, [disc(0.037, 20, (0, -z)) for z in CYLINDERS]),
             holes([(s * 0.077, DECK + 0.0007, z) for s in (-1, 1) for z in HEAD_BOLT_Z], 0.0052, 'y'),
             holes([(x, y, -HALF) for x, y in PUMP_BOLTS], 0.0042, '-z'), holes([(0.1082, 0.012, -0.112)], 0.0055, 'x'),
             holes([(-0.1082, 0.012, -0.112)], 0.0055, '-x'),
             holes([(x, -0.0552, z) for x, _, z in SUMP_BOLTS], 0.0035, '-y')]
    parts += [stud(0.0075, 0.0175).aim('-x').move(FUEL_PUMP[0] + 0.0008, FUEL_PUMP[1], FUEL_PUMP[2] + d).material('steel', 'zinc') for d in (-0.034, 0.034)]
    for i, z in enumerate(CYLINDERS):
        crown = DECK - (0.004 if i in (0, 3) else 0.062)
        liner = lathe([(0.037, DECK + 0.0007), (0.037, crown - 0.002)], sides=20, wobble=0).move(0, 0, z)
        if (liner.face_normals() * (liner.face_centres() - (0, 0, z)) * (1, 0, 1)).sum() > 0:
            liner._turn_inside_out()
        parts += [liner.smooth(60).material('steel', 'steel', 0.2),
                  lathe([(0.0372, crown - 0.004), (0.0355, crown), (0, crown)], sides=20,
                        wobble=0).move(0, 0, z).material('steel', 'soot', -0.3, clean=True).wear(bare=0)]
    for z in (-0.106, 0.0, 0.106):                                         # core plugs, pressed in with a hammer
        cup = lathe([(0.0195, 0), (0.0195, 0.0035), (0.0165, 0.0035), (0, -0.0002)], sides=11, wobble=0)
        parts.append(cup.material('steel', 'zinc', -0.3).aim('x').move(0.0772, 0.112, z))
    at, way = OIL_FILTER                                                     # a ring for its seal, and the pipe it is screwed on
    seat = lathe([(0.0375, -0.012), (0.0375, -0.0024), (0.029, -0.0024), (0.027, -0.007), (0.0115, -0.007), (0.0115, 0.010), (0.007, 0.010), (0.0065, 0.0)],
                 sides=16, wobble=0)
    parts.append(seat.smooth(30).material(*BARE).aim(way).move(at))
    tube_ = tube(spline([(-0.102, 0.03, -0.012), (-0.108, 0.041, -0.012), (-0.128, 0.09, -0.012), (-0.143, 0.146, -0.012)]), 0.0062, 0.0013, 8, step=0.08)
    parts.append(tube_.material('steel', 'zinc'))
    return join(parts)


def crank() -> Shape:
    """What hangs in the dark above the sump: journals, webs, bearing caps."""
    parts = [peg((0, 0, -0.215), (0, 0, 0.215), 0.022, 10)]
    for i, z in enumerate(CYLINDERS):
        way = -1 if i in (0, 3) else 1
        parts.append(peg((0, way * 0.03, z - 0.016), (0, way * 0.03, z + 0.016), 0.021, 9))
        parts += [box(0.056, 0.092, 0.011, r=0, wobble=0).centre().move(0, way * 0.008, z + d) for d in (-0.0215, 0.0215)]
        parts.append(box(0.062, 0.024, 0.022, r=0, wobble=0).centre().move(0, way * 0.03 - 0.018, z))
    caps = [box(0.10, 0.034, 0.022, r=0, wobble=0).move(0, -0.044, z) for z in (-0.196, 0.0, 0.196)]
    return join(join(parts).material('steel', 'steel', 0.2), join(caps).material('cast', 'iron'))


HEAD_BOLT_Z = (-0.212, -0.098, 0.0, 0.098, 0.212)


def timing_cover() -> Shape:
    outline = lug(*seen('-z', [(0, 0.0, 0.066), (-0.048, 0.062, 0.044), (0.02, -0.035, 0.05), (-0.02, -0.035, 0.05)]))
    cover = lump(0.003, DARK)
    cover.add(slice_of(outline, 0.0036, 0.001), slice_of(inset(outline, 0.0145), 0.0205, 0.005), r=0.004)
    cover = cover.shape(460, detail=0.0026, uneven=0.0004)
    seal = lathe([(0.021, 0.018), (0.029, 0.018), (0.028, 0.026), (0.021, 0.027)], sides=18, wobble=0)
    seal.material('rubber', 'rubber')
    spots = [(0.046, 0.034), (0.057, -0.012), (0.03, -0.074), (-0.03, -0.074), (-0.059, -0.008), (-0.083, 0.038), (-0.074, 0.09), (-0.026, 0.093)]
    return join(upright(join(cover, seal), '-z', -HALF), *[hexed(0.0055, washer=False).aim('-z').move(x, y, -HALF - 0.0036) for x, y in _on(outline, spots)])


def _on(outline: np.ndarray, spots) -> list:
    """Moves places onto the middle of a flange that follows the outline of a front plate."""
    ring_ = Curve(np.column_stack([-outline[:, 0], outline[:, 1], 0 * outline[:, 0]]), True)
    fine = ring_.at(np.linspace(0, 1, 400))
    middle = fine.mean(0)
    out = []
    for x, y in spots:
        p = fine[np.argmin(((fine[:, :2] - (x, y)) ** 2).sum(1))]
        q = p + unit(middle - p) * 0.0068
        out.append((q[0], q[1]))
    return out


def groove(r: float, width: float, bore: float, web: float, back=0.0, deep=0.0075, sides=None) -> Shape:
    """A belt pulley round Y with its middle at y = 0. `web` is how thick the disc is, `back` where it sits."""
    rim, w = r + 0.004, width / 2
    line = [(bore, back - web / 2), (r - deep - 0.004, back - web / 2), (r - deep - 0.002, -w), (rim, -w), (rim, -w + 0.0022),
            (r - deep, -0.0028), (r - deep, 0.0028), (rim, w - 0.0022), (rim, w), (r - deep - 0.002, w), (r - deep - 0.004, back + web / 2),
            (bore, back + web / 2)]
    shape = lathe(line, closed=True, sides=sides or 26, wobble=0).smooth(35)
    # The belt keeps its flanks bright; everything else is as it was painted.
    return shape.material('paint', 'oil_black').material('steel', 'steel', 0.4,
                                                         where=lambda p, n: (np.abs(p[:, 1]) < w - 0.0015) & (np.hypot(p[:, 0], p[:, 2]) > r - deep - 0.0005))


def crank_pulley() -> Shape:
    p = groove(R_CRANK, 0.024, 0.012, 0.008, -0.004)
    dark = lathe([(0.0088, 0), (0.0078, 0.0009), (0, 0.0007)], sides=9, wobble=0).material('rubber', 'black', clean=True)
    windows = [dark.copy().move(0.036, 0.0, 0).turn(y=a) for a in (20, 110, 200, 290)]
    hub = lathe([(0.0195, -0.055), (0.0195, -0.008), (0.012, -0.008)], sides=20, wobble=0).material('steel', 'steel')
    nose = lathe([(0.026, 0.0), (0.026, 0.004), (0.02, 0.006), (0, 0.006)], sides=20, wobble=0).material('steel', 'zinc')
    big = hexed(0.0145, washer=False).move(0, 0.006, 0)
    mark = box(0.0035, 0.004, 0.0032, r=0, wobble=0).centre().move(R_CRANK + 0.0035, 0.0112, 0).turn(y=62).material('paint', 'white', clean=True)
    return join(p, *windows, hub, nose, big, mark).aim('-z', 'y').move(0, 0, BELT_Z)


def sump() -> Shape:
    s = lump(0.012, ('paint', 'oil_black'))
    s.add(slab(0.17, 0.05, 0.44, 0.02).move(0, -0.107, 0), slab(0.172, 0.12, 0.23, 0.026).move(0, -0.196, 0.1))
    s.add(slab(0.214, 0.0042, 0.478, 0.0015).move(0, -0.0608, 0), r=0.004)
    s.press(path([(0.06, -0.196, 0.03), (0.06, -0.196, 0.17)]), path([(-0.06, -0.196, 0.03), (-0.06, -0.196, 0.17)]), deep=0.003, width=0.016)
    body = s.shape(480, detail=0.0042, uneven=0.0008)
    gasket = plate(rect(0.217, 0.481, 0), 0.0018, [rect(0.17, 0.43, 0)], edge=0, wobble=0).move(0, -0.0568, 0).material('gasket', 'pine')
    return join(body, gasket)


SUMP_BOLTS = [(s * 0.0985, -0.0608, z) for s in (-1, 1) for z in (-0.215, -0.128, -0.042, 0.044, 0.13, 0.216)]


def bellhousing() -> Shape:
    """The front of the gearbox, as far as it can be seen from above."""
    b = lump(0.008, ALLOY)
    b.add(turned([(0.126, 0.0), (0.126, 0.014), (0.112, 0.022), (0.098, 0.085), (0.07, 0.15), (0.066, 0.27)], 0.002).aim('z').move(0, 0.022, HALF))
    for a in range(0, 360, 45):
        t = np.radians(a + 22)
        b.add(rod((np.cos(t) * 0.112, 0.022 + np.sin(t) * 0.112, HALF + 0.018), (np.cos(t) * 0.072, 0.022 + np.sin(t) * 0.072, HALF + 0.14), 0.0055), r=0.007)
    b.add(rod((*STARTER, HALF), (*STARTER, HALF + 0.022), 0.052, flat=True), r=0.008)            # where the starter sits
    b.cut(slab(0.6, 0.6, 0.1).move(0, -0.3, HALF - 0.1), r=0.001)
    b.cut(rod((*STARTER, HALF - 0.05), (*STARTER, HALF + 0.05), 0.0365, flat=True), r=0.001, material=('steel', 'soot'))
    shape = b.shape(470, detail=0.0045, uneven=0.0012)
    top = [(np.cos(t) * 0.121, 0.022 + np.sin(t) * 0.121, HALF + 0.016) for t in np.radians((38, 66, 114, 142))]
    return join(shape, holes([(x, y, HALF) for x, y in STARTER_BOLTS], 0.0058, '-z'), *[hexed(0.009).aim('z').move(p) for p in top])


# --- head, valves, cover -------------------------------------------------------------------------------

def head_gasket() -> Shape:
    g = plate(rect(0.187, 0.4825, 0.006), 0.0034, [disc(0.038, 20, (0, z)) for z in CYLINDERS], edge=0, wobble=0)
    g.material('gasket', 'grey_dark')
    rings = [lathe([(0.0400, 0.0034), (0.0392, 0.0038), (0.0379, 0.0036)], sides=20, wobble=0).move(0, 0, z) for z in CYLINDERS]
    return join(g, join(rings).material('brass', 'copper')).move(0, DECK - 0.0002, 0)


def head() -> Shape:
    top = HEAD_TOP - HEAD_FOOT
    h = lump(0.005, BLOCK)
    h.add(slab(0.184, top, 0.48, 0.005).move(0, HEAD_FOOT, 0))
    h.cut(slab(0.06, 0.05, 0.6, 0.012).move(-0.118, HEAD_FOOT - 0.028, 0), slab(0.06, 0.05, 0.6, 0.012).move(0.12, HEAD_FOOT - 0.024, 0), r=0.006)
    for z in CYLINDERS:                                                       # each plug in a boss of its own
        h.add(rod(PLUG_SEAT - PLUG_WAY * 0.03 + (0, 0, z), PLUG_SEAT + (0, 0, z), 0.0165, flat=True), r=0.005)
    for z in INTAKE_Z:
        h.add(slice_of(lug((z - 0.027, 0.2375, 0.0135), (z + 0.027, 0.2375, 0.0135), (z, 0.2375, 0.0215)), 0.02, 0.0015).aim('-x', 'y').move(-0.0775, 0, 0),
              r=0.004)
    for z in EXHAUST_Z:
        h.add(slice_of(lug(*seen('x', [(z - 0.031, 0.226, 0.0135), (z + 0.031, 0.226, 0.0135), (z, 0.226, 0.023)])), 0.02,
                       0.0015).aim('x', 'y').move(0.077, 0, 0), r=0.004)
    h.add(slab(0.09, 0.012, 0.05, 0.003).move(0, HEAD_TOP - 0.01, THERMO_Z), r=0.004)
    h.add(rod((0.052, 0.235, 0.212), (0.052, HEAD_TOP + 0.006, 0.216), 0.018, flat=True), r=0.006)              # heater outlet
    h.cut(slab(0.4, 0.05, 0.6).move(0, HEAD_TOP, 0), r=0.001)
    h.cut(slab(0.084, 0.03, 0.352, 0.01).move(0, HEAD_TOP - 0.011, 0), r=0.002, material=('cast', 'iron'))
    h.cut(slab(0.02, 0.04, 0.6).move(-0.1078, 0.2175, 0), r=0.0008, material=('cast', 'aluminium'))
    h.cut(slab(0.02, 0.05, 0.6).move(0.1072, 0.2, 0), r=0.0008, material=BARE)
    h.cut(rod((0, 0.23, THERMO_Z), (0, 0.3, THERMO_Z), 0.0205, flat=True), r=0.0008, material=('rust', 'rust'))
    for z in INTAKE_Z:
        h.cut(rod((-0.2, 0.2375, z), (-0.06, 0.2375, z), 0.0155, flat=True), r=0.001, material=('steel', 'soot'))
    for z in EXHAUST_Z:
        h.cut(rod((0.2, 0.226, z), (0.06, 0.226, z), 0.0165, flat=True), r=0.001, material=('rust', 'soot'))
    shape = h.shape(1500, detail=0.0034, uneven=0.0006)
    deck = faced(rect(0.166, 0.376, 0.006), HEAD_TOP, [rect(0.0835, 0.351, 0.010)])
    seat = faced(lug((0, -THERMO_Z, 0.0255), *[(x, -q, 0.0137) for x, q in HOUSING_BOLTS]), HEAD_TOP, [disc(0.0205, 14, (0, -THERMO_Z))])
    mouths = [bore(0.0195, 0.03, 'rust').move(0, HEAD_TOP + 0.0002, THERMO_Z), *[bore(0.0152, 0.02).aim('-x').move(-0.0978, 0.2375, z) for z in INTAKE_Z],
              *[bore(0.0162, 0.02).aim('x').move(0.0972, 0.226, z) for z in EXHAUST_Z]]
    studs_ = [stud(0.0075, 0.019).aim('-x').move(-0.0975, 0.2375, z) for z in INTAKE_NUT_Z]
    studs_ += [stud(0.0075, 0.024).aim('x').move(0.0972, 0.226, z) for z in EXHAUST_NUT_Z]
    studs_ += [stud(0.006, 0.0148).move(*p) for p in COVER_STUDS]
    return join(shape, deck, seat, *mouths, join(studs_).material('steel', 'zinc'), holes([(x, HEAD_TOP + 0.0009, z) for x, z in HOUSING_BOLTS], 0.0042, 'y'),
                holes([PLUG_SEAT + PLUG_WAY * 0.0003 + (0, 0, z) for z in CYLINDERS], 0.0078, PLUG_WAY),
                text('LM', 0.016, 0.0018, 'plate', style='flat', fine=0.4).aim('-z', 'y').move(0.062, 0.214, -HALF).material(*BLOCK))


def seep(side: int, places, reach: float) -> Shape:
    """Oil from under the rocker cover, across the head and down its flank: a finer skin over the
    casting, fine enough to be painted on. `places` are (z, how far down it got),
    `reach` is how far the flank is flat."""
    z, low = np.array(places, float).T
    down = np.array([0, 0, 0.06, 0.18, 0.34, 0.53, 0.75, 1]) * reach
    x = np.array([0.074, 0.0895, 0.0923, 0.0925, 0.0925, 0.0925, 0.0925, 0.0912])
    lift = np.array([-0.0004, 0.0005, 0, 0, 0, 0, 0, 0])
    sunk = np.isin(np.arange(len(z)), (0, len(z) - 1)) * 0.0012
    rows = np.stack([np.stack([side * (a - sunk), HEAD_TOP - d + h - sunk * (d == 0), z], 1) for a, d, h in zip(x, down, lift)])
    run = Shape.grid(rows)
    if (run.face_normals() @ vec(side, 0.5, 0)).sum() < 0:
        run._turn_inside_out()
    oil = np.clip((low[None] - down[:, None]) / 0.011 + 0.35, 0, 1) * (low > 0)
    run.smooth(60).project().material(*BLOCK).wear(bare=0)
    return run.paint('wet', lambda p, n: oil.reshape(-1)).paint('dirt', lambda p, n: oil.reshape(-1) * 0.9)


def oil_runs() -> Shape:
    """Where the gasket gave up: next to the hot front pipe, and a little beside the thermostat."""
    hot = [(-0.126, 0), (-0.121, 0.010), (-0.1165, 0.028), (-0.112, 0.046), (-0.107, 0.030), (-0.101, 0.012), (-0.094, 0.018), (-0.088, 0.034),
           (-0.083, 0.018), (-0.075, 0.009), (-0.066, 0.014), (-0.059, 0)]
    cold = [(-0.190, 0), (-0.184, 0.012), (-0.179, 0.034), (-0.174, 0.055), (-0.168, 0.026), (-0.160, 0.012), (-0.153, 0.024), (-0.147, 0.010), (-0.140, 0)]
    return join(seep(1, hot, 0.046), seep(-1, cold, 0.064))


INTAKE_NUT_Z = [z + d for z in INTAKE_Z for d in (-0.027, 0.027)]
EXHAUST_NUT_Z = [z + d for z in EXHAUST_Z for d in (-0.031, 0.031)]
COVER_STUDS = [(s * 0.053, HEAD_TOP, z) for z in (-0.098, 0.098) for s in (-1, 1)]
VALVE_Z = [z + d for z in CYLINDERS for d in (-0.0175, 0.0175)]
SHAFT = 0.298                                   # how high the rocker shaft lies


def rocker_shaft() -> Shape:
    """The shaft with its four feet and the pushrods."""
    parts = [bar((0, SHAFT, -0.178), (0, SHAFT, 0.178), 0.0062, 10).material('steel', 'steel', 0.2)]
    for z in CYLINDERS:
        foot = lump(0.003, ALLOY).add(rod((0, SHAFT, z - 0.007), (0, SHAFT, z + 0.007), 0.0115, flat=True),
                                      slab(0.024, 0.05, 0.014).move(0, HEAD_TOP - 0.012, z))
        parts += [foot.shape(110, detail=0.0022, uneven=0), hexed(0.0055, washer=False).move(0, SHAFT + 0.0112, z)]
    for z in VALVE_Z:
        parts.append(peg((-0.032, HEAD_TOP - 0.012, z), (-0.032, SHAFT - 0.007, z), 0.0036, 6).material('steel', 'steel'))
    return join(parts)


def rocker() -> Shape:
    """One rocker arm, made round its shaft; the pushrod is towards -X."""
    r = lump(0.004, ('cast', 'iron'))
    r.add(rod((0, 0, -0.0085), (0, 0, 0.0085), 0.0105, flat=True), rod((0, 0.002, 0), (-0.031, 0.0005, 0), 0.006, 0.0055),
          rod((0, 0.002, 0), (0.03, 0.001, 0), 0.006, 0.0042))
    r.add(rod((-0.032, -0.005, 0), (-0.032, 0.0065, 0), 0.0072, flat=True), rod((0.031, -0.005, -0.004), (0.031, -0.005, 0.004), 0.0052, flat=True))
    r.cut(rod((0, 0, -0.1), (0, 0, 0.1), 0.0064, flat=True), r=0.0006, material=('steel', 'steel'))
    screw = threaded(0.0058, 0.026, 6, turns=2).move(0, 0.0165, 0).move(-0.032, 0, 0).material('steel', 'steel')
    return join(r.shape(105, detail=0.0016, uneven=0.0003), screw)


def valve() -> Shape:
    """What of a valve stands out of the head: spring, plate, stem. Made round its foot."""
    coil_ = tube(helix(0.0098, 0.021, 3).move(0, 0.002, 0), 0.0023, sides=3, angle=52, step=0.3).material('steel', 'steel')
    plate_ = lathe([(0.0065, 0.0205), (0.0125, 0.0235), (0.0125, 0.0255), (0.005, 0.0275)], sides=9, wobble=0).material('steel', 'iron')
    return join(coil_, plate_, peg((0, 0.02, 0), (0, 0.031, 0), 0.0036, 6).material('steel', 'steel', 0.3))




def rocker_cover() -> Shape:
    """Pressed from one sheet: pinched where a spanner has to get past the nuts, two ridges on top."""
    y = HEAD_TOP + 0.0034

    def hull(d, z0, z1, r=0.012):
        flat = rounded([(-0.0525 + d, -0.01), (0.0525 - d, -0.01), (0.0435 - d, 0.0665 - min(d, 0.0075)), (-0.0435 + d, 0.0665 - min(d, 0.0075))],
                       [0.001, 0.001, 0.015, 0.015])
        return slice_of(flat, z1 - z0, r).aim('-z', 'y').move(0, y, z1)
    c = lump(0.004, ('enamel', 'tomato'))
    c.add(hull(0, -0.185, 0.185))
    c.add(*[rope(spline([(x, y + 0.0655, -0.162), (x, y + 0.0665, -0.147), (x, y + 0.0665, 0.147), (x, y + 0.0655, 0.162)]), 0.0042)
            for x in (-0.0215, 0.0215)], r=0.004)
    for x, _, z in COVER_STUDS:
        c.cut(rod((x * 1.12, y + 0.005, z), (x * 1.03, y + 0.1, z), 0.0165), r=0.01)
    c.add(slab(0.13, 0.0036, 0.376, 0.0012).move(0, y - 0.0002, 0), r=0.0045)
    c.cut(hull(0.018, -0.1765, 0.1765), *[hull(0.0055, a, b, 0.008) for a, b in ((-0.1765, -0.1165), (-0.0795, 0.0795), (0.1165, 0.1765))], r=0.003)
    c.cut(slab(0.2, 0.05, 0.5).move(0, y - 0.0502, 0), r=0)
    shape = c.shape(1700, detail=0.0027, uneven=0.0007)
    neck = lathe([(0.0225, 0.064), (0.0215, 0.069), (0.0215, 0.078), (0.0175, 0.078), (0.0175, 0.062)], sides=16,
                 wobble=0).move(0, y, FILLER_Z).material('enamel', 'tomato')
    name = text('LODOS', 0.023, 0.0018, 'badge', style='flat', fine=0.4,
                spacing=1.05).turn(y=90).move(0.0, y + 0.0662, 0.056).material('steel', 'aluminium', 0.2)
    straps = [box(0.013, 0.0016, 0.03, r=0, wobble=0).move(x, y + 0.0034, z).material('steel', 'zinc') for x, _, z in COVER_STUDS]
    return join(shape, neck, name, *straps)


FILLER_Z = -0.130


def rocker_gasket() -> Shape:
    return plate(rect(0.132, 0.3775, 0.012), 0.0036, [rect(0.094, 0.352, 0.008)], edge=0, wobble=0).move(0, HEAD_TOP - 0.0002, 0).material('gasket', 'pine')


def oil_cap() -> Shape:
    body = lathe([(0, 0.0), (0.0225, 0.0), (0.0245, 0.003), (0.0245, 0.011), (0.022, 0.0145), (0.012, 0.0155), (0, 0.0155)], sides=20, wobble=0)
    grip = box(0.041, 0.012, 0.0085, r=0.0025, steps=1, wobble=0).move(0, 0.0135, 0)
    ribs = circle_of(box(0.002, 0.008, 0.0032, r=0, wobble=0).move(0.0245, 0.0032, 0), 10, loose=0)
    word = printed('YAĞ', 0.0068, colour='yellow')
    cap = join(body, grip, ribs).material('bakelite', 'bakelite_black')
    return join(cap, word.move(0, 0.0156, 0.0115)).turn(y=-24).move(0, HEAD_TOP + 0.0032 + 0.0755, FILLER_Z)


# --- belt end ----------------------------------------------------------------------------------------------

PUMP_BOLTS = [(-0.055, 0.162), (0.075, 0.162), (0.068, 0.1), (-0.045, 0.121)]
PUMP_INLET = (vec(0.082, 0.098, -0.283), unit(vec(0.62, -0.72, -0.18)))


def water_pump() -> Shape:
    x, y = PUMP
    circles = [(x, y, 0.036), *[(a, b, 0.0125) for a, b in PUMP_BOLTS]]
    p = lump(0.007, ALLOY)
    p.add(slice_of(lug(*seen('-z', circles)), 0.011, 0.002).aim('-z', 'y').move(0, 0, -HALF - 0.001))
    p.add(turned([(0.038, 0.0), (0.036, 0.024), (0.024, 0.036), (0.0205, 0.062), (0.0185, 0.068)], 0.001).aim('-z').move(x, y, -HALF - 0.004))
    at, way = PUMP_INLET
    p.add(rod((x + 0.02, y - 0.012, -0.264), at - way * 0.012, 0.024, 0.0195), r=0.012)
    for a, b in PUMP_BOLTS:
        p.add(rod((a, b, -HALF - 0.002), (a, b, -HALF - 0.0155), 0.0115, flat=True), r=0.004)
    p.add(rod((x, y - 0.02, -0.288), (x, y - 0.032, -0.288), 0.0065), r=0.005)                            # the weep hole looks down
    p.cut(rod((x, y - 0.025, -0.288), (x, y - 0.06, -0.288), 0.0028, flat=True), r=0.0005, material=('steel', 'soot'))
    p.cut(slab(0.4, 0.4, 0.05).move(0, 0, -HALF + 0.0245), r=0, material=BARE)
    shape = p.shape(640, detail=0.0024, uneven=0.0006)
    spigot = lathe([(0.0165, -0.01), (0.0165, 0.02), (0.0178, 0.024), (0.0165, 0.0275), (0.0135, 0.0275), (0.0135, 0.01)], sides=14,
                   wobble=0).aim(way).move(at)
    gasket = plate(lug(*seen('-z', [(a, b, r + 0.0008) for a, b, r in circles])), 0.0014, edge=0, wobble=0)
    gasket = upright(gasket, '-z', -HALF + 0.0002).material('gasket', 'card')
    shaft = join(bar((x, y, -0.3), (x, y, -0.318), 0.009, 14), lathe([(0.0, 0.0), (0.034, 0.0), (0.034, 0.0045), (0, 0.0045)], sides=18,
                                                                     wobble=0).aim('-z').move(x, y, -0.3165))
    return join(shape, spigot.material(*ALLOY), gasket, shaft.material('steel', 'steel'))


FAN_BOLTS = [(np.cos(a) * 0.0235, np.sin(a) * 0.0235) for a in np.radians((45, 135, 225, 315))]
FAN_Z = -0.363                                 # a spacer holds the blades clear of the belt


def pump_pulley() -> Shape:
    p = groove(R_PUMP, 0.021, 0.0085, 0.0035, 0.0042, sides=26)
    spacer = lathe([(0.0285, 0.0055), (0.0285, 0.008), (0.026, 0.0095), (0.026, 0.0282), (0.0085, 0.0282)], sides=16,
                   wobble=0).smooth(35).material('cast', 'aluminium')
    return join(p, spacer).aim('-z', 'y').move(PUMP[0], PUMP[1], BELT_Z)


def fan() -> Shape:
    """Four pressed blades on a cross, riveted; made round its hub, looking to -Z."""
    parts = [plate(rounded([(0.02, -0.02), (0.056, -0.016), (0.056, 0.016), (0.02, 0.02), (0.016, 0.056), (-0.016, 0.056), (-0.02, 0.02),
                            (-0.056, 0.016), (-0.056, -0.016), (-0.02, -0.02), (-0.016, -0.056), (0.016, -0.056)], 0.008),
                   0.0032, [disc(0.0095, 12), *[disc(0.0042, 6, p) for p in FAN_BOLTS]], edge=0, wobble=0).material('steel', 'zinc', -0.2)]
    for i, a in enumerate((2, 88, 181, 272)):
        wide = [(-0.02, 0.024), (0.02, 0.022), (0.036, 0.062), (0.04, 0.116), (0.027, 0.1305), (-0.024, 0.1315), (-0.039, 0.112), (-0.034, 0.058)]
        blade = plate(rounded(wide, [0.004, 0.004, 0.02, 0.014, 0.014, 0.014, 0.014, 0.02]), 0.0022, step=0.026, edge=0, wobble=0)

        def pitch(p):
            r = -p[:, 2]
            k = np.clip((r - 0.034) / 0.03, 0, 1)
            k = np.radians(27) * k * k * (3 - 2 * k)
            q = p.copy()
            cup = (0.0055 * (p[:, 0] / 0.036) ** 2) * np.clip((r - 0.04) / 0.03, 0, 1)
            q[:, 0], q[:, 1] = p[:, 0] * np.cos(k), p[:, 1] + p[:, 0] * np.sin(k) + cup
            return q
        blade.warp(pitch).material('paint', 'yellow')
        rivets = [lathe([(0.0044, 0), (0.0036, 0.0022), (0, 0.0028)], sides=7, wobble=0).material('steel', 'zinc').move(x, 0.0048, -r)
                  for x, r in ((-0.009, 0.046), (0.009, 0.046))]
        parts.append(join(blade.move(0, 0.003, 0), *rivets).turn(y=a))
    return join(parts).aim('-z', 'y').move(PUMP[0], PUMP[1], FAN_Z + 0.0045)


def alternator() -> Shape:
    """Two cast halves round a stack of iron, open where the air goes through; made round its axis,
    looking to +Y, which is the belt."""
    a = lump(0.004, ALLOY)
    a.add(turned([(0.05, 0.0), (0.057, 0.008), (0.058, 0.034)], 0.001), turned([(0.0585, 0.062), (0.058, 0.09), (0.05, 0.1), (0.03, 0.104)], 0.001))
    a.cut(turned([(0.049, 0.007), (0.05, 0.09)], 0.001), r=0.001)
    a.add(rod((0, 0.004, 0), (0, 0.022, 0), 0.021, flat=True), rod((0, 0.088, 0), (0, 0.108, 0), 0.0185, flat=True))
    dx, dy = ALT_PIVOT[0] - ALT[0], ALT_PIVOT[1] - ALT[1]
    ex, ey = ALT_EAR[0] - ALT[0], ALT_EAR[1] - ALT[1]
    # Seen from the belt, right is the car's left: x turns round.
    for y0, y1 in ((0.0005, 0.0135), (0.0905, 0.1035)):
        a.add(rod((-dx, y0, -dy), (-dx, y1, -dy), 0.0145, flat=True), rod((-dx * 0.7, y0 + 0.0065, -dy * 0.68), (-dx, y0 + 0.0065, -dy), 0.0062),
              rod((-dx * 0.7 - 0.012, y0 + 0.0065, -dy * 0.68), (-dx - 0.007, y0 + 0.0065, -dy), 0.0062),
              rod((-dx * 0.7 + 0.012, y0 + 0.0065, -dy * 0.68), (-dx + 0.007, y0 + 0.0065, -dy), 0.0062), r=0.005)
    a.add(rod((-ex, 0.0905, -ey), (-ex, 0.1025, -ey), 0.0125, flat=True), rod((-ex * 0.7, 0.0965, -ey * 0.7), (-ex, 0.0965, -ey), 0.0058),
          rod((-ex - 0.012, 0.0965, -ey * 0.66), (-ex - 0.005, 0.0965, -ey), 0.0058),
          rod((-ex + 0.012, 0.0965, -ey * 0.66), (-ex + 0.005, 0.0965, -ey), 0.0058), r=0.005)
    body = a.shape(760, detail=0.0022, uneven=0.0005)
    window = plate(rounded([(0.0265, -0.0062), (0.0455, -0.0098), (0.0455, 0.0098), (0.0265, 0.0062)], 0.003), 0.03, edge=0, wobble=0)
    cutters = []
    for i in range(8):
        cutters += [window.copy().move(0, -0.012, 0).turn(y=i * 45 + 22), window.copy().move(0, 0.086, 0).turn(y=i * 45)]
    side = box(0.03, 0.018, 0.0085, r=0, wobble=0).centre().move(0.06, 0, 0)
    for i in range(10):
        if i not in (2, 3, 7, 8):
            cutters.append(side.copy().move(0, 0.0195, 0).turn(y=i * 36))
    body.cut(join(cutters).material('cast', 'grey_dark'), r=0)
    body = body.simplify(1150 / body.tris).smooth(50)
    iron = lathe([(0.0505, 0.0325), (0.0602, 0.0325), *[(0.0602 - 0.0011 * (i % 2), 0.0335 + i * 0.0068) for i in range(5)], (0.0602, 0.0632),
                  (0.0505, 0.0632)], sides=26, wobble=0).material('steel', 'iron')
    windings = lathe([(0.032, 0.012), (0.045, 0.016), (0.046, 0.03), (0.032, 0.034)], sides=16, wobble=0).material('brass', 'copper', -0.3)
    rotor_ = lathe([(0, 0.02), (0.031, 0.02), (0.031, 0.082), (0, 0.082)], sides=14, wobble=0).material('brass', 'copper', -0.4)
    through = [join(hexed(0.0046, washer=False).move(0, 0.1, 0), peg((0, 0.06, 0), (0, 0.1, 0), 0.0036,
                                                                     5).material('steel', 'steel')).move(0.0535, 0, 0).turn(y=d) for d in (22, 112, 202, 292)]
    back = lump(0.002, ('bakelite', 'bakelite_black')).add(slab(0.032, 0.012, 0.022, 0.003).turn(x=180).move(0.012, 0.001, 0.034),
                                                           slab(0.02, 0.009, 0.016,
                                                                0.002).turn(x=180).move(0.012, -0.009, 0.034)).shape(150, detail=0.0016, uneven=0.0002)
    pole = join(threaded(0.006, 0.014).turn(x=180).move(-0.018, -0.0, 0.034),
                nutted(0.006, 'brass').turn(x=180).move(-0.018, 0.001, 0.034)).material('brass', 'brass')
    post = stud(0.0085, 0.019).move(-ex, 0.1015, -ey).material('steel', 'zinc')
    return join(body, iron, windings, rotor_, *through, back, pole, post)


def alternator_pulley() -> Shape:
    """Pulley, fan and nut turn together. Round Y, the belt at y = 0."""
    p = groove(R_ALT, 0.019, 0.006, 0.0125, 0, deep=0.0068, sides=20)
    p.material('steel', 'zinc', where=lambda q, n: np.hypot(q[:, 0], q[:, 2]) < R_ALT - 0.0075)
    disc_ = plate(star(0.054, 0.049, 9), 0.0018, edge=0, wobble=0).move(0, -0.0185, 0).material('sheet', 'zinc')
    vane = box(0.021, 0.0075, 0.0014, r=0, wobble=0).move(0.0385, -0.0225, 0).turn(y=0)
    vanes = circle_of(vane.turn(y=6), 9, loose=0.05).material('sheet', 'zinc')
    nut_ = join(nutted(0.0105, washer=True).move(0, 0.0062, 0), threaded(0.0098, 0.014, 8, turns=2).move(0, 0.0195, 0).material('steel', 'steel'))
    spacer = peg((0, -0.0185, 0), (0, -0.006, 0), 0.014, 10).material('steel', 'zinc')
    return join(p, disc_, vanes, nut_, spacer, peg((0, -0.018, 0), (0, -0.026, 0), 0.012, 10).material('steel', 'steel'))


ALT_BACK = -0.197                                 # the alternator's far end; from there it reaches to the belt


def alternator_bracket() -> Shape:
    """Cast iron, on the side of the block; the pivot bolt goes through both its eyes."""
    px, py = ALT_PIVOT
    b = lump(0.006, ('cast', 'iron'))
    b.add(slab(0.014, 0.056, 0.062, 0.003).move(-0.1105, 0.044, -0.2065))
    for z in (-0.2735, -0.2265):
        b.add(rod((px, py, z - 0.0125), (px, py, z + 0.0125), 0.0138, flat=True),
              rod((-0.115, 0.062 if z < -0.25 else 0.07, z + 0.024 * (z < -0.25)), (px, py, z), 0.0125, 0.0105), r=0.007)
    b.add(rod((-0.113, 0.05, -0.215), (px + 0.02, py - 0.012, -0.25), 0.008), r=0.008)
    b.cut(rod((px, py, -0.4), (px, py, 0), 0.0068, flat=True), r=0.0006, material=('steel', 'steel'))
    shape = b.shape(330, detail=0.0026, uneven=0.0006)
    return join(shape, *[hexed(0.008).aim('-x').move(-0.1172, y, z) for y, z in ((0.057, -0.19), (0.088, -0.19))])


def slotted_arm() -> Shape:
    """The strap the alternator slides along. Its slot is an arc round the pivot bolt."""
    p, e = vec(*ALT_PIVOT), vec(*ALT_EAR)
    reach, start = np.linalg.norm(e - p), np.arctan2(*(e - p)[::-1])
    arc = lambda r, a: p + r * np.stack([np.cos(a), np.sin(a)], -1)
    inner = vec(-0.052, 0.226)
    sweep_ = np.linspace(start - 0.17, start + 0.13, 9)
    middle = np.concatenate([inner[None], [(-0.095, 0.2415)], arc(reach, sweep_)])
    line = Curve(np.column_stack([middle, np.zeros(len(middle))])).at(np.linspace(0, 1, 18))[:, :2]
    d = unit(np.gradient(line, axis=0))
    n = np.stack([-d[:, 1], d[:, 0]], 1)
    half = 0.0118

    def round_end(c, way):
        a = np.arctan2(way[1], way[0]) + np.linspace(-np.pi / 2, np.pi / 2, 7)[1:-1]
        return c + np.stack([np.cos(a), np.sin(a)], 1) * half
    outline = np.concatenate([line - n * half, round_end(line[-1], d[-1]), (line + n * half)[::-1], round_end(line[0], -d[0])])
    hole_a = sweep_[2:-1]
    w = 0.0048
    hole = np.concatenate([arc(reach - w, hole_a), arc(reach + w, hole_a[::-1])])
    strap = plate(seen('-z', outline), 0.0042, [seen('-z', hole), disc(0.0045, 8, (-inner[0], inner[1]))], step=0.02, edge=0, wobble=0)
    strap = upright(strap, '-z', 0)

    def joggle(q):
        k = np.clip((q[:, 0] + 0.15) / 0.05, 0, 1)
        k = k * k * (3 - 2 * k)
        return q + np.outer(ARM_Z + (-HALF - 0.0004 - ARM_Z) * k, [0, 0, 1])
    strap.warp(joggle).material('steel', 'zinc', -0.1)
    strap.paint('bare', near((*ALT_EAR, ARM_Z - 0.004), 0.034, 0.5))                                    # polished by every belt since 1974
    return join(strap, hexed(0.008).aim('-z').move(inner[0], inner[1], -HALF - 0.0046))


ARM_Z = ALT_BACK - 0.1028


def belt_shape() -> Shape:
    """A V-belt on its three pulleys. Its flanks shine where they run in the grooves."""
    line = belt_line([(*CRANK, R_CRANK), (*PUMP, R_PUMP), (*ALT, R_ALT)])
    pos = line.at(line.stations(0.11, 13))
    ahead = unit(np.roll(pos, -1, 0) - np.roll(pos, 1, 0))
    out = np.cross(ahead, [0, 0, 1.0])
    if ((pos - pos.mean(0)) * out).sum() < 0:
        out = -out
    section = [(-0.0040, -0.00525), (0.0040, -0.00525), (0.0071, 0.0032), (0.0068, 0.00525), (-0.0068, 0.00525), (-0.0071, 0.0032)]
    b = Shape.grid(np.stack([pos + out * h + [0, 0, w] for w, h in section], 1), True, True)
    if (b.face_normals() * (b.face_centres() - np.repeat(pos, len(section), 0))).sum() < 0:
        b._turn_inside_out()
    b.smooth(38).project().material('rubber', 'belt').material('rubber', 'charcoal', 0.5, where=lambda p, n: np.abs(n[:, 2]) > 0.75)
    return b.move(0, 0, BELT_Z).wear(bare=0.2)


# --- spark -----------------------------------------------------------------------------------------------

def standing(shape: Shape) -> Shape:
    """From round the distributor's own axis to where it stands, leaning away from the block. Its
    -Z side goes to the car's front."""
    side = np.cross(DIST_WAY, [0, 0, 1])
    return shape.transform(np.stack([side, DIST_WAY, [0, 0, 1]], 1)).move(DIST_FOOT)


def rotated(p, degrees: float) -> np.ndarray:
    return Shape(vec(p)[None], [], []).turn(y=degrees).v[0]


def standing_at(p) -> np.ndarray:
    return standing(Shape(vec(p)[None], [], [])).v[0]


BOWL = 0.088                                      # height of the distributor's rim above the block


def distributor() -> Shape:
    body = lathe([(0.0135, -0.03), (0.0135, 0.0), (0.0185, 0.001), (0.0185, 0.012), (0.0145, 0.015), (0.0135, 0.035), (0.021, 0.05), (0.032, 0.058),
                  (0.0335, BOWL - 0.002), (0.0335, BOWL),
                  (0.0305, BOWL), (0.03, BOWL - 0.017)], sides=20, wobble=0).smooth(40).material(*ALLOY)
    plate_ = lathe([(0.0295, BOWL - 0.0168), (0.0295, BOWL - 0.015), (0.0085, BOWL - 0.015)], sides=18, wobble=0).material('steel', 'zinc')
    cam = prism(rounded(rect(0.0135, 0.0135, 0), 0.003, 1), [(1, BOWL - 0.016), (1, BOWL - 0.002)]).material('steel', 'steel', 0.4)
    can = lathe([(0.0, 0.0), (0.017, 0.002), (0.0195, 0.006), (0.0205, 0.0075), (0.0195, 0.009), (0.017, 0.014), (0.007, 0.0175), (0.0055, 0.024),
                 (0, 0.024)], sides=14, wobble=0).smooth(35)
    way = unit(vec(0.35, 0.0, 1.0))
    can = join(can.aim(way).move(way * 0.032 + (0, 0.068, 0)), bar(way * 0.02 + (0, 0.068, 0), way * 0.035 + (0, 0.068, 0), 0.006,
                                                                   8)).material('sheet', 'zinc')
    condenser = join(bar((-0.0385, 0.052, 0.012), (-0.0385, 0.082, 0.012), 0.0085, 10),
                     box(0.012, 0.003, 0.012, r=0, wobble=0).move(-0.033, 0.078, 0.012)).material('sheet', 'aluminium')
    ears = [box(0.007, 0.009, 0.011, r=0, wobble=0).move(s * 0.0355, 0.0625, 0).turn(y=62) for s in (-1, 1)]
    fork = plate(rounded([(-0.017, -0.017), (0.017, -0.017), (0.017, 0.02), (0.011, 0.05), (-0.011, 0.05), (-0.017, 0.02)], 0.007), 0.0045,
                 [disc(0.0145, 12)], edge=0, wobble=0)
    fork.turn(y=180).move(0, 0.0045, 0).material('steel', 'zinc')
    return standing(join(body, plate_, cam, can, condenser, *[e.material(*ALLOY) for e in ears], fork))


def distributor_points() -> Shape:
    y = BOWL - 0.015
    base = plate(rounded([(0.006, 0.013), (0.022, 0.006), (0.024, 0.017), (0.011, 0.026), (0.002, 0.022)], 0.003), 0.0015, edge=0,
                 wobble=0).move(0, y, 0).material('steel', 'zinc')
    arm = box(0.019, 0.005, 0.0026, r=0, wobble=0).turn(y=24).move(0.0105, y + 0.003, -0.0115).material('bakelite', 'bakelite_brown')
    spring_ = box(0.017, 0.004, 0.0007, r=0, wobble=0).turn(y=50).move(0.0185, y + 0.0032, -0.0125).material('brass', 'copper')
    tips = bar((0.0195, y + 0.0055, -0.0165), (0.0195, y + 0.0055, -0.0225), 0.0024, 6).material('steel', 'steel', 0.4)
    anvil = box(0.004, 0.006, 0.0022, r=0, wobble=0).move(0.0195, y + 0.001, -0.0235).material('steel', 'zinc')
    return standing(join(base, arm, spring_, tips, anvil))


def rotor_arm() -> Shape:
    y = BOWL - 0.004
    body = lump(0.0016, ('bakelite', 'tomato')).add(rod((0, y, 0), (0, y + 0.014, 0), 0.0098, flat=True),
                                                    slab(0.026, 0.006, 0.0105, 0.001).move(-0.008, y + 0.008, 0)).shape(140, detail=0.0012, uneven=0.0001)
    brass = box(0.026, 0.0018, 0.0068, r=0, wobble=0).move(-0.0145, y + 0.0142, 0).material('brass', 'brass')
    return standing(join(body, brass).turn(y=38))


TOWERS = {1: 150, 3: 60, 4: 330, 2: 240}            # degrees round the cap, in the order they fire
TOWER_R, TOWER_TOP = 0.0205, 0.042


def distributor_cap() -> Shape:
    c = lathe([(0.0335, 0.0), (0.0345, 0.002), (0.0345, 0.008), (0.0325, 0.01), (0.0315, 0.021), (0.0285, 0.025), (0.012, 0.0265), (0, 0.0265)], sides=24,
              wobble=0).smooth(40)
    inside_ = lathe([(0, 0.0225), (0.0265, 0.0215), (0.0285, 0.0185), (0.0295, 0.0), (0.0335, 0.0)][::-1], sides=24, wobble=0)
    inside_._turn_inside_out()
    towers = []
    for a in TOWERS.values():
        t = np.radians(a)
        x, z = np.cos(t) * TOWER_R, -np.sin(t) * TOWER_R
        towers.append(lathe([(0.0092, 0.02), (0.0078, TOWER_TOP - 0.004), (0.0078, TOWER_TOP), (0.0052, TOWER_TOP), (0.0052, TOWER_TOP - 0.01),
                             (0, TOWER_TOP - 0.01)], sides=10, wobble=0).smooth(40).move(x, 0, z))
        towers.append(box(0.0045, 0.014, 0.003, r=0, wobble=0).move(0.0305, 0.008, 0).turn(y=a + 45))
    towers.append(lathe([(0.0098, 0.024), (0.0082, TOWER_TOP + 0.003), (0.0082, TOWER_TOP + 0.007), (0.0054, TOWER_TOP + 0.007), (0.0054, TOWER_TOP - 0.004),
                         (0, TOWER_TOP - 0.004)], sides=10, wobble=0).smooth(40))
    lugs = [box(0.006, 0.0095, 0.012, r=0, wobble=0).move(s * 0.0345, 0.0005, 0).turn(y=62) for s in (-1, 1)]
    return standing(join(join(c, *towers, *lugs), inside_).material('bakelite', 'rust', 0.25).move(0, BOWL, 0))


def cap_clip() -> Shape:
    """A spring that snaps over the cap; round its hook on the bowl, pulling inwards to +X."""
    line = path([(0.0035, -0.019, 0), (-0.0035, -0.017, 0), (-0.0045, 0.004, 0), (-0.0025, 0.0125, 0), (0.0035, 0.0112, 0), (0.0045, 0.008, 0)], 0.0025)
    return sweep(rect(0.0085, 0.0014, 0), line, up='z', angle=40, step=0.05).material('steel', 'steel', 0.2)


def tower(number=None) -> tuple[np.ndarray, np.ndarray]:
    """Where a lead goes into the cap, and which way out is. Without a number the middle one, for the coil."""
    if number is None:
        p = vec(0, BOWL + TOWER_TOP + 0.007, 0)
    else:
        t = np.radians(TOWERS[number])
        p = vec(np.cos(t) * TOWER_R, BOWL + TOWER_TOP, -np.sin(t) * TOWER_R)
    return standing(Shape(p[None], [], [])).v[0], DIST_WAY


def plug() -> Shape:
    """Round Y, its seat at the origin."""
    steel = join(prism(six(0.0215), [(1, 0.002), (1, 0.0125), (0.88, 0.0145)]).project(),
                 lathe([(0, 0), (0.0105, 0), (0.0105, 0.0022), (0, 0.0022)], sides=12, wobble=0),
                 lathe([(0.0092, 0.0142), (0.0088, 0.0185), (0.0065, 0.0195)], sides=12, wobble=0),
                 threaded(0.0135, 0.017, 7, turns=3)).material('steel', 'steel', 0.2)
    white = lathe([(0.0066, 0.0185), *[(0.0064 - 0.0008 * (i % 2), 0.0225 + i * 0.0045) for i in range(4)], (0.0048, 0.042), (0, 0.0425)], sides=9,
                  wobble=0).smooth(70).material('porcelain', 'white')
    top = lathe([(0.0032, 0.042), (0.0038, 0.043), (0.0038, 0.049), (0.0025, 0.0505), (0, 0.0505)], sides=6, wobble=0).material('steel', 'steel')
    nose = join(bar((0, -0.017, 0), (0, -0.0205, 0), 0.0028, 6).material('porcelain', 'beige'),
                tube(path([(0.0055, -0.0165, 0), (0.0055, -0.0245, 0), (-0.001, -0.0245, 0)], 0.002), 0.0013, sides=4, angle=50).material('steel', 'iron'))
    return join(steel, white, top, nose)


LEAD_R = 0.0042


def sleeve(profile, sides=9) -> Shape:
    return lathe(profile, sides=sides, wobble=0).smooth(60)


def lead(number: int, colour='charcoal') -> Shape:
    """A plug lead with its two boots. Cylinder 1 has the shortest way, 4 the longest."""
    at = PLUG_SEAT + (0, 0, CYLINDERS[number - 1])
    a, b = at + PLUG_WAY * 0.0635, tower(number)
    top, way = b
    boot = sleeve([(0.0082, 0.0225), (0.0098, 0.0225), (0.0098, 0.028), (0.0088, 0.031), (0.0085, 0.05), (0.0058, 0.0605), (LEAD_R + 0.0008, 0.066),
                   (LEAD_R, 0.0665)]).aim(PLUG_WAY).move(at)
    hood = sleeve([(0.0093, -0.0085), (0.0101, -0.0085), (0.0101, 0.0045), (0.0072, 0.012), (LEAD_R + 0.0008, 0.0205), (LEAD_R, 0.021)]).aim(way).move(top)
    line = LEAD_WAY[number](a, top + way * 0.018, way)
    wire = tube(line, LEAD_R, sides=6, angle=20, step=0.08)
    shape = join(boot, hood).material('rubber', 'rubber')
    return join(shape, wire.material('rubber', colour)), line


def _curl(*between, out=0.028):
    def line(a, b, way):
        return spline([a - PLUG_WAY * 0.006, a + PLUG_WAY * out * 0.6, *between, b + way * out * 0.55, b])
    return line


LEAD_WAY = {
    1: _curl((-0.224, 0.236, -0.156), (-0.236, 0.268, -0.138), out=0.022),
    2: _curl((-0.198, 0.246, -0.068), (-0.2, 0.268, -0.092), out=0.016),
    3: _curl((-0.212, 0.224, 0.028), (-0.226, 0.252, -0.026), (-0.227, 0.277, -0.078), out=0.022),
    4: _curl((-0.217, 0.213, 0.122), (-0.236, 0.218, 0.055), (-0.241, 0.238, -0.018), (-0.234, 0.262, -0.07), out=0.022),
}


# --- fuel and air ---------------------------------------------------------------------------------------------

def intake() -> Shape:
    m = lump(0.008, ALLOY)
    for z in INTAKE_Z:
        m.add(slice_of(lug((z - 0.027, 0.2375, 0.0132), (z + 0.027, 0.2375, 0.0132), (z, 0.2375, 0.0212)), 0.0095, 0.0015).aim('-x', 'y').move(-0.0992, 0, 0),
              r=0.003)
        m.add(rope(spline([(-0.103, 0.2385, z), (-0.128, 0.244, z * 0.94), (-0.165, 0.258, z * 0.55), (-0.197, 0.264, z * 0.12)]), 0.0185, 0.021), r=0.008)
    m.add(rod(CARB - (0, 0.026, 0), CARB - (0, 0.004, 0), 0.024, flat=True), r=0.01)
    m.add(slice_of(lug((-0.2, -0.0, 0.029), (-0.2, 0.034, 0.012), (-0.2, -0.034, 0.012)), 0.0085, 0.0015).move(0, CARB[1] - 0.0085, 0), r=0.003)
    m.add(rod((-0.148, 0.262, 0.054), (-0.148, 0.279, 0.062), 0.0085, flat=True), r=0.005)               # the vacuum pipe comes out here
    m.cut(rod(CARB - (0, 0.03, 0), CARB + (0, 0.1, 0), 0.0165, flat=True), r=0.001, material=('steel', 'soot'))
    m.cut(slab(0.02, 0.1, 0.4).move(-0.0891, 0.19, 0), r=0, material=BARE)
    shape = m.shape(780, detail=0.0026, uneven=0.0008)
    studs_ = [stud(0.0075, 0.022).move(CARB + (0, 0, z)) for z in (-0.034, 0.034)]
    throat = bore(0.0162, 0.02).move(*CARB)
    gaskets = [plate(lug((z - 0.027, 0.2375, 0.0138), (z + 0.027, 0.2375, 0.0138), (z, 0.2375, 0.0218)), 0.0016, edge=0,
                     wobble=0).aim('-x', 'y').move(-0.0976, 0, 0) for z in INTAKE_Z]
    nipple = bar((-0.148, 0.277, 0.061), VACUUM, 0.0038, 6).material('brass', 'brass')
    return join(shape, throat, *[s.material('steel', 'zinc') for s in studs_], join(gaskets).material('gasket', 'card'), nipple)


VACUUM = vec(-0.148, 0.291, 0.0675)                 # where the distributor's pipe gets its suction
CARB_TOP = AIR[1] - CARB[1] - 0.0012


def carburettor() -> Shape:
    """One throat, one float bowl in front of it. Made round the throat, standing on y = 0."""
    c = lump(0.003, ('cast', 'chalk'))
    c.add(slice_of(lug((0, 0, 0.027), (0, 0.034, 0.0115), (0, -0.034, 0.0115)), 0.0085, 0.0015))
    c.add(rod((0, 0.004, 0), (0, 0.045, 0), 0.0235, flat=True), r=0.005)
    c.add(slab(0.05, 0.034, 0.046, 0.005).move(-0.002, 0.026, -0.036), r=0.005)                                 # the float bowl
    c.add(rod((-0.012, 0.022, -0.03), (-0.012, 0.03, -0.03), 0.013), r=0.004)
    c.add(slab(0.06, 0.0095, 0.086, 0.004).move(-0.001, 0.0555, -0.016), r=0.002)                               # the lid over both
    c.add(rod((0, 0.056, 0), (0, CARB_TOP, 0), 0.0275, flat=True), r=0.004)
    c.add(rod((0.024, 0.02, 0.012), (0.034, 0.02, 0.012), 0.0115, flat=True), r=0.004)                            # accelerator pump
    c.add(rod((-0.026, 0.0165, 0), (-0.032, 0.0165, 0), 0.0075, flat=True), rod((-0.024, 0.066, 0), (-0.031, 0.066, 0), 0.006, flat=True), r=0.003)
    c.add(rod((-0.02, 0.0605, -0.05), (-0.034, 0.0605, -0.05), 0.0085, flat=True), r=0.003)                       # fuel comes in
    c.cut(rod((0, -0.02, 0), (0, 0.2, 0), 0.0185, flat=True), r=0.0012, material=('cast', 'grey_dark'))
    c.press(path([(0.0272, 0.0545, -0.058), (0.0272, 0.0545, 0.02)]), path([(-0.0292, 0.0545, -0.058), (-0.0292, 0.0545, 0.02)]),
            path([(-0.03, 0.0545, -0.059), (0.03, 0.0545, -0.059)]), deep=0.0014, width=0.0026)
    body = c.shape(920, detail=0.0017, uneven=0.0004)
    parts = [body, *[hexed(0.0042, 0, 'brass', washer=False).move(x, 0.0649, z)
                     for x, z in ((-0.024, -0.053), (0.022, -0.053), (0.0235, -0.022), (-0.0245, 0.0205))]]
    flap = lathe([(0.0, 0.0), (0.0178, 0.0), (0.0178, 0.0012), (0, 0.0012)], sides=14, wobble=0).turn(z=-58).move(0, 0.066, 0).material('brass', 'brass')
    spindle = bar((-0.041, 0.066, 0), (0.026, 0.066, 0), 0.0024, 6).material('brass', 'brass')
    choke = plate(lug((0, 0, 0.0062), (0.0, 0.0245, 0.0042)), 0.0022, edge=0,
                  wobble=0).aim('-x', 'y').turn_about('x', 90).move(-0.037, 0.066, 0).material('steel', 'zinc')
    shaft = bar((-0.047, 0.0165, 0), (0.026, 0.0165, 0), 0.003, 8).material('steel', 'zinc')
    lever = plate(rounded([(-0.012, -0.007), (0.006, -0.009), (0.026, 0.012), (0.022, 0.02), (0.004, 0.011), (-0.008, 0.016), (-0.013, 0.01)], 0.003), 0.0026,
                  edge=0, wobble=0).aim('-x', 'y').move(-0.0405, 0.0165, 0).material('steel', 'zinc')
    idle = join(bar((-0.034, 0.0305, 0.03), (-0.034, 0.0305, 0.013), 0.0024, 6),
                lathe([(0, 0), (0.0062, 0), (0.0062, 0.0065), (0, 0.0065)], sides=10,
                      wobble=0).aim('z').move(-0.034, 0.0305, 0.0285)).material('brass', 'brass')
    coil_ = tube(helix(0.0042, 0.012, 3.5).turn(x=90).move(-0.034, 0.0305, 0.0155), 0.001, sides=3, angle=52, step=0.2).material('steel', 'steel')
    ear = box(0.012, 0.009, 0.006, r=0, wobble=0).move(-0.03, 0.026, 0.0135).material('cast', 'chalk')
    back = tube(helix(0.0072, 0.007, 2.5).turn(z=90).move(-0.031, 0.0165, 0), 0.0012, sides=3, angle=52, step=0.2).material('steel', 'steel')
    inlet = join(prism(six(0.0125), [(1, 0), (1, 0.006)]).project(), bar((0, 0.005, 0), (0, 0.02, 0), 0.0042, 8),
                 ring(0.0042, 0.0016, 8, 4, wobble=0).move(0, 0.016, 0)).aim('-x').move(-0.0335, 0.0605, -0.05).material('brass', 'brass')
    stop = plate(rounded([(0.034, 0.0), (0.046, 0.0), (0.078, 0.022), (0.078, 0.076), (0.066, 0.076), (0.066, 0.026)], 0.004), 0.003, edge=0,
                 wobble=0).aim('-x', 'y').move(-0.0345, 0.0085, 0)
    tabs = [box(0.018, 0.013, 0.003, r=0, wobble=0).move(-0.0425, y - 0.0065, 0.0705) for y in (0.066, 0.0325)]
    stop = join(stop, *tabs).material('steel', 'zinc')
    jet = join(*[slotted(0.006, colour='brass').aim('-z').move(x, y, -0.0586) for x, y in ((-0.012, 0.036), (0.01, 0.036))])
    pump_ = plate(lug((0.0, 0.0, 0.013)), 0.003, edge=0, wobble=0).aim('x').move(0.0335, 0.02, 0.012).material('cast', 'chalk')
    return join(*parts, flap, spindle, choke, shaft, lever, idle, coil_, ear, back, inlet, jet, stop, pump_).move(CARB)


FUEL_IN = CARB + (-0.0335 - 0.0185, 0.0605, -0.05)
CHOKE_AT, THROTTLE_AT = CARB + (-0.0415, 0.066, 0.0245), CARB + (-0.0455, 0.0325, 0.0235)
# Where the sheaths of the two cables end, in a bracket on the carburettor's foot.
CABLE_STOP = {'choke_cable': CARB + (-0.0415, 0.066, 0.072), 'throttle_cable': CARB + (-0.0455, 0.0325, 0.072)}
AIR_NUTS = [(CARB[0] + np.cos(a) * 0.0235, CARB[2] - np.sin(a) * 0.0235) for a in np.radians((90, 210, 330))]


def air_box() -> Shape:
    r, h = 0.115, 0.037
    pan = lathe([(0.0, 0.0), (0.03, 0.0), (0.05, 0.0035), (r - 0.016, 0.0035), (r, 0.014), (r, h - 0.003), (r + 0.0035, h), (r + 0.001, h + 0.0015),
                 (r - 0.003, h - 0.003), (r - 0.003, 0.015),
                 (r - 0.015, 0.0055), (0.05, 0.0055), (0.03, 0.002), (0, 0.002)], [0, 0, 0.006, 0.01, 0.01, 0, 0, 0, 0, 0, 0, 0, 0, 0], 28, steps=1,
                 wobble=0.0006).smooth(42)
    pan.cut(cylinder(0.021, 0.1, edge=0, sides=16, wobble=0).move(CARB[0] - AIR[0], -0.05, CARB[2] - AIR[2]), r=0)
    a = np.radians(118)                                                       # towards the front and the left wing, for cool air
    way = vec(np.cos(a), 0, -np.sin(a))
    line = spline([way * (r - 0.006) + (0, 0.0205, 0), way * (r + 0.03) + (0, 0.0195, 0), way * (r + 0.075) + (0, 0.012, 0) + (-0.008, 0, 0),
                   way * (r + 0.1) + (0, 0.0045, 0) + (-0.014, 0, 0)])
    t = np.linspace(0, 1, 8)
    wide = np.stack([1 + 0.16 * (1 - t) ** 2 + 0.22 * np.clip((t - 0.86) / 0.14, 0, 1), 1 + 0.2 * np.clip((t - 0.86) / 0.14, 0, 1)], 1)
    outer = sweep(rounded(rect(0.05, 0.026, 0), 0.0105, 2), line, size=lambda s: np.array([np.interp(s, t, wide[:, 0]), np.interp(s, t, wide[:, 1])]), up='y',
                  caps=False)
    inner = sweep(rounded(rect(0.045, 0.021, 0), 0.0085, 2), line, size=lambda s: np.array([np.interp(s, t, wide[:, 0]), np.interp(s, t, wide[:, 1])]),
                  up='y', caps=False)
    inner._turn_inside_out()
    shape = join(pan, outer, inner).material('enamel', 'oil_black')
    return _rim_between(shape, outer, inner).move(AIR)


def _rim_between(shape: Shape, outer: Shape, inner: Shape) -> Shape:
    """Closes the open end of a double-walled duct."""
    k = len(rounded(rect(0.05, 0.026, 0), 0.0105, 2))
    a, b = outer.v[-k:], inner.v[-k:]
    ring_ = Shape.grid(np.stack([a, b], 1), True, False).material('enamel', 'oil_black')
    way = unit(a.mean(0) - outer.v[-2 * k:-k].mean(0))
    if (ring_.face_normals() @ way).mean() < 0:
        ring_._turn_inside_out()
    return join(shape, ring_)


def air_filter() -> Shape:
    """Folded paper between two rubber rings."""
    n, y0, y1 = 26, 0.0035, 0.0435
    a = np.arange(n * 2) / (n * 2) * 2 * np.pi
    r = np.where(np.arange(n * 2) % 2, 0.099, 0.078)
    outer = np.stack([np.cos(a) * r, 0 * a, -np.sin(a) * r], 1)
    wall = Shape.grid(np.stack([outer + (0, y0 + 0.004, 0), outer + (0, y1 - 0.004, 0)], 1), True, False).smooth(20).material('paper', 'paper_yellow')
    back = wall.copy()
    back._turn_inside_out()
    back.v = back.v * [0.99, 1, 0.99]
    rims = [lathe([(0.072, y), (0.1035, y), (0.1035, y + 0.0065), (0.072, y + 0.0065)], sides=22, closed=True, wobble=0) for y in (y0, y1 - 0.0065)]
    return join(wall, back, *[m.material('rubber', 'orange') for m in rims]).move(AIR + (0, 0.0021, 0))


def air_lid() -> Shape:
    r = 0.1165
    lid = lathe([(r - 0.0015, -0.009), (r, -0.009), (r, 0.0), (r - 0.012, 0.0125), (r - 0.028, 0.0135), (r - 0.036, 0.0075), (0.026, 0.0075), (0.02, 0.0125),
                 (0.0, 0.0135),
                 (0, 0.0055), (r - 0.036, 0.0055), (r - 0.026, 0.0118), (r - 0.0135, 0.0108), (r - 0.0015, -0.001)],
                [0, 0, 0.004, 0.007, 0.006, 0.005, 0.005, 0.004, 0, 0, 0, 0, 0, 0], 32, steps=1, wobble=0.0006).smooth(42).material('enamel', 'oil_black')
    label = plate(rounded([(-0.03, -0.0095), (0.03, -0.0095), (0.03, 0.0095), (-0.03, 0.0095)], 0.003), 0.0005, edge=0, wobble=0).material('paper', 'mustard')
    words = printed('HAVA FİLTRESİ', 0.0052).move(0, 0.0008, 0.0)
    lid.paint('dirt', lambda p, n: 0.42 * np.clip(n[:, 1], 0, 1) * np.clip((np.hypot(p[:, 0], p[:, 2]) - 0.03) / 0.05, 0, 1))
    label = join(label, words).turn(y=205).move(-0.0046, 0.0076, -0.0528)
    return join(lid, label).move(AIR + (0, 0.0465, 0))


def wing_nut() -> Shape:
    wing = plate(rounded([(-0.001, 0), (0.008, 0.0015), (0.0175, 0.0115), (0.0145, 0.0175), (0.007, 0.0105), (-0.001, 0.0095)], 0.0025), 0.0036, edge=0,
                 wobble=0).turn(x=90).move(0, 0, 0.0018)
    core = lathe([(0, 0), (0.0105, 0), (0.0105, 0.0016), (0.0075, 0.002), (0.0065, 0.0095), (0.0035, 0.0105), (0.0032, 0.0165), (0, 0.0165)], sides=9,
                 wobble=0)
    return join(core, wing.copy(), wing.copy().turn(y=180)).material('steel', 'zinc').turn(y=28)


FUEL_SUPPLY = vec(-0.1515, -0.064, 0.135)        # the car's own fuel line is pushed on here
PUMP_OUT = FUEL_PUMP + (-0.066, 0.0385, -0.012)
FILTER = vec(-0.271, 0.235, 0.004)              # its lower nipple; it hangs upright on the carburettor


def fuel_pump() -> Shape:
    """The camshaft nods a lever in here. Glass bowl on top, so you can see what the tank sends you."""
    p = lump(0.004, ('cast', 'aluminium'))
    c = vec(-0.042, 0, 0)
    p.add(slice_of(lug((-0.034, 0, 0.0125), (0.034, 0, 0.0125), (0, 0, 0.021)), 0.0085, 0.0015).aim('-x', 'y'))
    p.add(rod((-0.004, -0.004, 0), (-0.036, -0.01, 0), 0.0165), r=0.008)
    p.add(turned([(0.012, -0.034), (0.024, -0.024), (0.0315, -0.004), (0.0365, -0.002), (0.0365, 0.011), (0.0285, 0.013), (0.0265, 0.021)], 0.001).move(*c),
          r=0.006)
    p.add(rod(c + (-0.018, 0.0145, -0.012), c + (-0.034, 0.0165, -0.012), 0.0075, flat=True),
          rod(c + (-0.012, 0.0145, 0.018), c + (-0.022, 0.0145, 0.032), 0.0075, flat=True), r=0.004)
    p.cut(slab(0.02, 0.2, 0.2).move(0.0102, -0.1, 0), r=0, material=BARE)
    body = p.shape(470, detail=0.0021, uneven=0.0005)
    glass = lathe([(0.0225, 0.02), (0.024, 0.022), (0.0235, 0.036), (0.018, 0.0425), (0, 0.0435)], sides=16, wobble=0).smooth(50).material('lens', 'petrol')
    wire = tube(path([(0.0258, 0.015, 0), (0.0275, 0.04, 0), (0.01, 0.0515, 0), (-0.01, 0.0515, 0), (-0.0275, 0.04, 0), (-0.0258, 0.015, 0)], 0.008), 0.0014,
                sides=4, angle=40, step=0.08).turn(y=35).material('steel', 'zinc')
    knob = lathe([(0.003, 0.0435), (0.003, 0.05), (0.0075, 0.0505), (0.0075, 0.0555), (0.003, 0.057), (0, 0.057)], sides=8,
                 wobble=0).material('steel', 'zinc')
    screws = [hexed(0.0046, washer=False).move(0.0318, 0.0118, 0).turn(y=a) for a in (15, 165, 285)]
    stub = tube(path([c + (-0.03, 0.0165, -0.012), c + (-0.037, 0.0165, -0.012), PUMP_OUT - FUEL_PUMP + (0, 0.012, 0)], 0.005), 0.0042, sides=7,
                step=0.08).material('brass', 'brass')
    inlet = tube(path([c + (-0.02, 0.0145, 0.029), c + (-0.03, 0.0145, 0.043), c + (-0.024, -0.04, 0.05), FUEL_SUPPLY - FUEL_PUMP], 0.012), 0.0036, sides=6,
                 angle=20, step=0.2).material('steel', 'zinc')
    union = prism(six(0.013), [(1, 0), (1, 0.009)]).project().aim((-0.5, 0, 0.7)).move(c + (-0.021, 0.0145, 0.0305)).material('brass', 'brass')
    gasket = plate(lug((-0.034, 0, 0.0132), (0.034, 0, 0.0132), (0, 0, 0.0216)), 0.002, edge=0,
                   wobble=0).aim('-x', 'y').move(0.0015, 0, 0).material('gasket', 'pine')
    return join(body, join(glass, wire, knob, *screws).move(*c), stub, inlet, union, gasket).move(FUEL_PUMP)


def fuel_filter() -> Shape:
    body = lathe([(0.0042, 0.0), (0.0042, 0.012), (0.0125, 0.016), (0.0145, 0.02), (0.0145, 0.052), (0.0125, 0.056), (0.0042, 0.06), (0.0042, 0.0705)],
                 sides=14, wobble=0).smooth(35)
    body.material('lens', 'petrol', 0.2)
    body.material('bakelite', 'chalk', where=lambda p, n: (p[:, 1] < 0.02) | (p[:, 1] > 0.052))
    folds = [box(0.0005, 0.028, 0.0052, r=0, wobble=0).move(0, 0.022, 0.0125).turn(y=a).material('paper', 'paper_yellow') for a in range(0, 360, 36)]
    a, b = FILTER + (0, 0.062, 0), FUEL_IN
    elbow = tube(spline([a, a + (0, 0.016, 0), a + (0, 0.031, -0.010), a + (0.003, 0.0445, -0.034), b + (-0.006, 0.0, 0.006), b + (0.012, 0, 0)]), 0.0068,
                 sides=8, angle=26, step=0.08).material('rubber', 'hose')
    rings = [lathe([(0.0080, 0), (0.0083, 0), (0.0083, 0.0045), (0.0068, 0.0045)], sides=10, wobble=0).material('steel', 'zinc').aim(w).move(p)
             for p, w in ((a + (0, 0.0015, 0), 'y'), (b + (0.001, 0, 0), 'x'))]
    return join(join(body, *folds).move(FILTER), elbow, *rings)


def dipstick() -> Shape:
    foot, top = vec(-0.143, 0.146, -0.012), vec(-0.1465, 0.158, -0.012)
    way = unit(vec(-0.015, 0.056, 0))
    loop = tube(path([top, top + way * 0.008, top + way * 0.014 + (0, 0, -0.011), top + way * 0.033 + (0, 0, -0.011), top + way * 0.04,
                      top + way * 0.033 + (0, 0, 0.011), top + way * 0.014 + (0, 0, 0.011), top + way * 0.008], 0.007), 0.0021, sides=5, angle=30, step=0.08)
    stop = lathe([(0, -0.013), (0.0075, -0.013), (0.0078, -0.009), (0.0062, -0.004), (0.0035, 0.0), (0, 0.0)], sides=10,
                 wobble=0).aim(way).move(top).material('rubber', 'rubber')
    blade = tube(spline([top, foot, (-0.128, 0.09, -0.012), (-0.108, 0.041, -0.012), (-0.09, 0.005, -0.012)]), 0.0022, sides=5,
                 step=0.05).material('steel', 'steel')
    return join(loop.material('paint', 'yellow'), stop, blade)


OIL_FILTER = (vec(-0.1213, 0.0081, 0.178), unit(vec(-0.92, -0.39, 0)))


def oil_filter() -> Shape:
    can = lathe([(0.0, 0.0), (0.034, 0.0), (0.0395, 0.004), (0.04, 0.012), (0.0385, 0.014), (0.0385, 0.07), (0.034, 0.082), (0, 0.085)], sides=24,
                wobble=0.0004).smooth(48).material('enamel', 'mustard')
    flutes = [box(0.004, 0.016, 0.0048, r=0, wobble=0).move(0.0378, 0.062, 0).turn(y=a) for a in range(0, 360, 36)]
    seal = lathe([(0.031, -0.0022), (0.0355, -0.0022), (0.0355, 0.0012), (0.031, 0.0012)], sides=20, wobble=0).material('rubber', 'rubber')
    word = wrap(printed('LODOS', 0.013, colour='cream').dense(0.012), 0.0390).move(0, 0.036, 0).turn(y=165)
    band = lathe([(0.0387, 0.026), (0.0387, 0.046)], sides=24, wobble=0).material('paint', 'tomato')
    at, way = OIL_FILTER
    return join(can, seal, band, word, *[f.material('enamel', 'mustard') for f in flutes]).aim(way).move(at)


# --- hot side ---------------------------------------------------------------------------------------------------

EXIT = vec(0.188, 0.066, 0.064)                   # the manifold's flange looks down here
EXIT_BOLTS = [EXIT + (np.cos(a) * 0.034, 0, np.sin(a) * 0.034) for a in np.radians((20, 140, 260))]
SHIELD_POSTS = [(vec(0.187, 0.262, -0.055), unit(vec(0.55, 0.83, 0))), (vec(0.187, 0.262, 0.088), unit(vec(0.55, 0.83, 0))),
                (vec(0.232, 0.142, 0.02), vec(1.0, 0, 0))]


def manifold() -> Shape:
    m = lump(0.008, BURNT)
    for z in EXHAUST_Z:
        m.add(slice_of(lug(*seen('x', [(z - 0.031, 0.226, 0.0135), (z + 0.031, 0.226, 0.0135), (z, 0.226, 0.0235)])), 0.011,
                       0.002).aim('x', 'y').move(0.0995, 0, 0), r=0.004)
    m.add(rope(spline([(0.103, 0.226, -0.165), (0.14, 0.224, -0.158), (0.172, 0.198, -0.118), (0.184, 0.16, -0.05), (0.187, 0.132, 0.02)]), 0.0215, 0.025),
          r=0.01)
    m.add(rope(spline([(0.103, 0.226, 0.165), (0.14, 0.224, 0.16), (0.17, 0.2, 0.138), (0.185, 0.162, 0.102), (0.188, 0.132, 0.07)]), 0.0215, 0.025), r=0.01)
    m.add(rope(spline([(0.103, 0.226, 0.0), (0.145, 0.222, 0.008), (0.176, 0.19, 0.03), (0.188, 0.14, 0.05)]), 0.0255, 0.028), r=0.012)
    m.add(rod(EXIT + (0, 0.075, -0.006), EXIT + (0, 0.004, 0), 0.031, 0.0275, flat=True), r=0.012)
    m.add(slice_of(lug(*[(p[0], -p[2], 0.0125) for p in EXIT_BOLTS], (EXIT[0], -EXIT[2], 0.0285)), 0.0105, 0.002).move(0, EXIT[1], 0), r=0.004)
    for at, way in SHIELD_POSTS:
        root = at - way * (0.05 if way[1] > 0.1 else 0.03)
        m.add(rod(root, at, 0.0068, flat=True), r=0.006)
    m.cut(rod(EXIT + (0, 0.06, 0), EXIT - (0, 0.1, 0), 0.0215, flat=True), r=0.001, material=('rust', 'soot'))
    for z in EXHAUST_Z:
        m.cut(rod((0.05, 0.226, z), (0.125, 0.226, z), 0.0162, flat=True), r=0.001, material=('rust', 'soot'))
    m.cut(slab(0.04, 0.2, 0.6).move(0.0796, 0.13, 0), r=0, material=BARE)
    shape = m.shape(1280, detail=0.003, uneven=0.0014)
    studs_ = [stud(0.0085, 0.024).aim('-y').move(p) for p in EXIT_BOLTS]
    return join(shape, *[s.material('steel', 'rust') for s in studs_])


def manifold_gasket() -> Shape:
    parts = []
    for z in EXHAUST_Z:
        mine = seen('x', [(z - 0.031, 0.226, 0.0142), (z + 0.031, 0.226, 0.0142), (z, 0.226, 0.0242)])
        parts.append(plate(lug(*mine), 0.0026, [disc(0.0172, 12, (-z, 0.226)), *[disc(0.0045, 5, (-z + d, 0.226)) for d in (-0.031, 0.031)]], edge=0,
                           wobble=0))
    for a, b in zip(EXHAUST_Z, EXHAUST_Z[1:]):                                             # one piece, so it can't be laid in wrong
        parts.append(plate(rect(b - a - 0.084, 0.011, 0), 0.0022, edge=0, wobble=0).move(-(a + b) / 2, 0.0002, -0.226))
    return upright(join(parts), 'x', 0.097).material('gasket', 'grey_warm')


def heat_shield() -> Shape:
    """Pressed tin over the middle of the manifold; three screws, and it rattles when one is gone."""
    profile = [(0.146, 0.281), (0.162, 0.2795), (0.187, 0.264), (0.212, 0.239), (0.2285, 0.206), (0.2335, 0.17), (0.2335, 0.12), (0.238, 0.106)]
    line = Curve(np.array([(x, y, 0) for x, y in profile])).at(np.linspace(0, 1, 10))
    ahead = unit(np.gradient(line, axis=0))
    out = np.stack([-ahead[:, 1], ahead[:, 0], 0 * ahead[:, 0]], 1)
    rib, wide = np.array([0, 0.45, 1, 1, 0.45, 0]) * 0.004, np.array([-1, -0.55, -0.2, 0.2, 0.55, 1]) * 0.0125
    z, lift = [-0.098], [0]
    for at in (-0.072, -0.012, 0.042, 0.102):
        z, lift = [*z, *(at + wide)], [*lift, *rib]
    z, lift = np.array([*z, 0.128]), np.array([*lift, 0])
    fade = np.clip(np.minimum(np.arange(10), 9 - np.arange(10)) / 1.3, 0, 1)            # the ribs run out before the edge
    front = line[:, None] + [0, 0, 1] * z[None, :, None] + out[:, None] * (lift[None, :, None] * fade[:, None, None])
    s = Shape.grid(front)
    if (s.face_normals() * np.repeat(out[:-1], len(z) - 1, 0)).sum() < 0:
        s._turn_inside_out()
    s = s.smooth(60).thicken(0.0014)
    s.project().material('sheet', 'zinc', -0.2)
    return s.paint('dirt', near((0.2335, 0.15, 0.03), 0.09, 0.9) * 0.8)            # burnt where it is closest


def downpipe() -> Shape:
    f = plate(lug(*[(p[0], -p[2], 0.0135) for p in EXIT_BOLTS], (EXIT[0], -EXIT[2], 0.03)), 0.0095, [disc(0.02, 12, (EXIT[0], -EXIT[2]))], edge=0,
              wobble=0).move(0, EXIT[1] - 0.0125, 0).material('steel', 'iron')
    donut = lathe([(0.021, -0.0032), (0.0285, -0.0032), (0.0285, 0.0002), (0.021, 0.0002)], sides=18, wobble=0).move(EXIT).material('gasket', 'copper')
    line = spline([EXIT + (0, -0.006, 0), EXIT + (0, -0.05, 0.004), (0.203, -0.045, 0.092), (0.214, -0.135, 0.18), (0.2, -0.19, 0.31), (0.17, -0.2, 0.48)])
    pipe_ = tube(line, 0.0235, sides=12, step=0.2, angle=20).material(*BURNT)
    bead = ring(0.0245, 0.003, 14, 5, wobble=0.0005).move(EXIT + (0, -0.0142, 0)).material('steel', 'iron')
    return join(f, donut, pipe_, bead)


def starter() -> Shape:
    """Hangs on the bellhousing, its thick cable on top. Made along Z, looking forward."""
    x, y = STARTER
    body = lathe([(0, 0), (0.026, 0), (0.0315, 0.004), (0.0325, 0.012), (0.0355, 0.015), (0.0355, 0.115), (0.032, 0.119), (0.03, 0.15)], sides=22,
                 wobble=0).smooth(35).material('paint', 'oil_black')
    body.material(*ALLOY, where=lambda p, n: p[:, 1] < 0.014)
    band = lathe([(0.0368, 0.02), (0.0368, 0.036)], sides=22, wobble=0).material('steel', 'zinc')
    nose = lump(0.005, ALLOY)
    nose.add(turned([(0.034, 0.112), (0.036, 0.118), (0.036, 0.158)], 0.001),
             slice_of(lug((0, 0, 0.038), *[(x, y, 0.0135) for x, y in STARTER_LUGS]), 0.011, 0.002).move(0, 0.147, 0))
    nose.add(rod((-0.016, 0.118, -0.036), (-0.016, 0.15, -0.036), 0.021, flat=True), r=0.006)
    nose_ = nose.shape(280, detail=0.0026, uneven=0.0006)
    solenoid = lathe([(0, 0.046), (0.0155, 0.046), (0.0165, 0.05), (0.0205, 0.053), (0.0205, 0.112), (0.018, 0.12)], sides=16,
                     wobble=0).smooth(35).move(-0.018, 0, -0.0505).material('steel', 'zinc')
    pole = join(threaded(0.0075, 0.017).turn(x=180).move(-0.026, 0.047, -0.0505 + 0.004),
                nutted(0.0075, 'brass').turn(x=180).move(-0.026, 0.0465, -0.0465)).material('brass', 'copper')
    small = join(threaded(0.004, 0.012).turn(x=180).move(-0.009, 0.047, -0.055)).material('brass', 'brass')
    strap = tube(path([(-0.013, 0.041, -0.0425), (-0.013, 0.03, -0.036), (-0.011, 0.024, -0.031)], 0.005), 0.0042, sides=5,
                 step=0.08).material('brass', 'copper')
    long_ = [hexed(0.005, washer=False).turn(x=180).move(0.0225 * np.cos(a), 0.0008, 0.0225 * np.sin(a)) for a in (0.7, 0.7 + np.pi)]
    # +Y runs back to the gearbox, the solenoid is on top.
    return join(body, band, nose_, solenoid, pole, small, strap, *long_).aim('z', 'y').move(x, y, HALF - 0.158)




# --- water out, and what holds it all -------------------------------------------------------------------------------

TOP_OUTLET = (vec(0.026, 0.312, -0.262), unit(vec(0.42, 0.2, -0.885)))
HOUSING_BOLTS = [(-0.034, THERMO_Z), (0.034, THERMO_Z)]


def thermostat() -> Shape:
    y = HEAD_TOP
    flange_ = lathe([(0.0215, 0.0002), (0.0215, 0.0018), (0.013, 0.0024), (0.012, 0.007), (0.006, 0.0085), (0, 0.0085)], sides=18,
                    wobble=0).material('brass', 'brass')
    bridge = box(0.0035, 0.0022, 0.029, r=0, wobble=0).move(0, 0.0085, 0).turn(y=30).material('brass', 'brass')
    down = join(bar((0, -0.018, 0), (0, 0.002, 0), 0.0075, 10), tube(helix(0.0115, 0.013, 2.5).move(0, -0.013, 0), 0.0012, sides=3, angle=50,
                                                                     step=0.2)).material('brass', 'copper')
    return join(flange_, bridge, down).move(0, y - 0.0008, THERMO_Z)


def thermostat_housing() -> Shape:
    h = lump(0.006, ALLOY)
    y, z = HEAD_TOP + 0.0016, THERMO_Z
    h.add(slice_of(lug((0, -z, 0.0243), *[(x, -q, 0.0125) for x, q in HOUSING_BOLTS]), 0.0095, 0.002).move(0, y, 0))
    h.add(turned([(0.0238, 0.0), (0.0235, 0.012), (0.021, 0.03), (0.0, 0.041)], 0.002).move(0, y, z), r=0.006)
    at, way = TOP_OUTLET
    h.add(rod(vec(0, y + 0.026, z), at - way * 0.008, 0.0225, 0.0205), r=0.012)
    h.add(rod((-0.014, y + 0.022, z + 0.004), (-0.026, y + 0.036, z + 0.008), 0.0085, flat=True), r=0.005)
    h.cut(rod((0, y - 0.01, z), (0, y + 0.02, z), 0.0195, flat=True), r=0.001, material=('steel', 'soot'))
    shape = h.shape(500, detail=0.0021, uneven=0.0005)
    spigot = lathe([(0.0175, -0.008), (0.0175, 0.022), (0.0188, 0.026), (0.0175, 0.029), (0.0145, 0.029), (0.0145, 0.01)], sides=16,
                   wobble=0).aim(way).move(at).material(*ALLOY)
    sender = join(prism(six(0.014), [(1, 0), (1, 0.007), (0.85, 0.008)]).project().material('brass', 'brass'),
                  lathe([(0.0045, 0.008), (0.0045, 0.013), (0.0022, 0.0135), (0.0022, 0.018), (0, 0.018)], sides=7,
                        wobble=0).material('steel', 'zinc')).aim((-0.65, 0.76, 0.2)).move(-0.026, y + 0.036, z + 0.008)
    gasket = plate(lug((0, -z, 0.025), *[(x, -q, 0.0132) for x, q in HOUSING_BOLTS]), 0.0018, [disc(0.0205, 14, (0, -z))], edge=0,
                   wobble=0).move(0, HEAD_TOP - 0.0002, 0).material('gasket', 'card')
    return join(shape, spigot, sender, gasket)


HEATER_OUTLET = (vec(0.052, HEAD_TOP + 0.006, 0.216), unit(vec(0.1, 0.82, 0.56)))


def heater_stub() -> Shape:
    at = HEATER_OUTLET[0]
    nut_ = prism(six(0.0235), [(1, 0), (1, 0.009), (0.9, 0.011)]).project().move(*at)
    neck = tube(spline([at + (0, 0.004, 0), at + (0, 0.014, 0.002), at + (0.0018, 0.024, 0.009), at + (0.0045, 0.0365, 0.022), at + (0.007, 0.0455, 0.0305)]),
                0.0088, 0.0022, 10, step=0.08)
    return join(nut_, neck).material('brass', 'brass')


HEATER_END = (HEATER_OUTLET[0] + (0.007, 0.0455, 0.0305), unit(vec(0.18, 0.68, 0.71)))
CONDENSER = standing_at((-0.0385, 0.084, 0.012))  # the distributor's one low-tension wire ends here
SENDER = vec(-0.0375, 0.3135, -0.2004)            # and the thermometer's here
ALT_POLE = vec(ALT[0] + 0.018, ALT[1] - 0.034, ALT_BACK + 0.012)
EARTH = vec(-0.045, 0.216, HALF)
MOUNT_FOOT = {-1: vec(-0.215, -0.105, -0.09), 1: vec(0.215, -0.105, -0.09)}


def mount(s: int) -> Shape:
    """An arm on the block, a block of rubber on the slant, a foot on the cross-member. `s` is the side."""
    z = -0.09
    foot = MOUNT_FOOT[s]
    arm = lump(0.005, ('paint', 'oil_black'))
    arm.add(slab(0.0085, 0.056, 0.082, 0.002).move(s * 0.1125, -0.03, z), rod((s * 0.114, -0.006, z), (s * 0.166, -0.04, z), 0.013), r=0.008)
    way = unit(vec(s * 0.62, -0.78, 0))
    top = vec(s * 0.168, -0.046, z)
    arm.add(rod(top - way * 0.006, top, 0.029, flat=True), r=0.004)
    shape = arm.shape(220, detail=0.0032, uneven=0.0006)
    rubber = lathe([(0.0, 0.0), (0.0255, 0.0), (0.0285, 0.007), (0.0245, 0.0135), (0.0285, 0.02), (0.0265, 0.028)], sides=14,
                   wobble=0).smooth(50).aim(way).move(top - way * 0.0005).material('rubber', 'rubber')
    seat = lathe([(0, 0), (0.0295, 0), (0.0295, 0.0045), (0, 0.0045)], sides=14, wobble=0).aim(way).move(top + way * 0.027).material('paint', 'oil_black')
    base = plate(rounded([(-0.032, -0.03), (0.034, -0.03), (0.034, 0.03), (-0.032, 0.03)], 0.008), 0.005, edge=0.001,
                 wobble=0).move(foot).material('paint', 'oil_black')
    low = top + way * 0.03
    gusset = bar(low - way * 0.002, vec(low[0] + s * 0.006, foot[1] + 0.003, z), 0.02, 14, 0.024).material('paint', 'oil_black')
    return join(shape, rubber, seat, gusset, base)


# --- putting it together -----------------------------------------------------------------------------------------------

def build(pack: Pack, at=(0, 0, 0)) -> Kit:
    """The whole engine in a car. Hoses, cables and leads that go to the body belong to the car."""
    kit = Kit(pack, at)
    root = kit.add('engine').name
    kit.add('slot:block', block(), parent=root)
    kit.add('timing_cover', timing_cover(), (0, 0, -HALF), 'slot:block')
    kit.add('bellhousing', bellhousing(), (0, 0.022, HALF), 'slot:block')
    kit.add('crank_pulley', crank_pulley(), (0, 0, BELT_Z), 'slot:block', spins='z')
    kit.add('slot:sump', sump(), (0, -0.06, 0), root)
    kit.bolts('sump_bolt', hexed(0.0066, 0.009, washer=False), SUMP_BOLTS, '-y', 'slot:sump')
    plug_at = vec(0, -0.165, 0.2145)
    kit.add('slot:drain_plug', hexed(0.0125, 0.012, 'brass').aim('z').move(plug_at), plug_at, 'slot:sump')
    kit.bolt('drain_plug_thread', None, plug_at, 'z', 'slot:drain_plug')
    top_end(kit, root)
    belt_end(kit, root)
    left_side(kit, root)
    hot_side(kit, root)
    for s, id in ((-1, 'mount_l'), (1, 'mount_r')):
        foot = MOUNT_FOOT[s]
        kit.add(f'slot:{id}', mount(s), foot, root)
        kit.bolt(f'{id}_bolt_1', hexed(0.0105, 0.02), (s * 0.1168, 0.012, -0.112), 'x' if s > 0 else '-x', f'slot:{id}')
        kit.bolt(f'{id}_bolt_2', hexed(0.0105, 0.02), foot + (s * 0.021, 0.005, 0.0), 'y', f'slot:{id}')
    for id, p in dict(rocker=(0, 0.34, 0.04), head=(0.05, 0.25, 0.04), block=(0.08, 0.1, 0.04), sump=(0, -0.14, 0.09), front=(-0.02, 0.05, -0.265),
                      belt=(-0.09, 0.1, BELT_Z), pump=(*PUMP, -0.29), alternator=(*ALT, -0.25), dist=(-0.16, 0.16, -0.11), plugs=(-0.13, 0.21, 0),
                      carb=CARB + (0, 0.04, 0), manifold=(0.15, 0.225, 0), starter=(*STARTER, 0.15)).items():
        pack.sound(id, kit.at + p, parent='engine')
    return kit


def top_end(kit: Kit, root: str) -> None:
    kit.add('slot:head_gasket', head_gasket(), (0, DECK, 0), root)
    kit.add('slot:head', join(head(), heater_stub(), oil_runs()), (0, HEAD_FOOT, 0), root)
    kit.bolts('head_bolt', hexed(0.0092, 0.03), [(s * 0.077, HEAD_TOP, z) for z in HEAD_BOLT_Z for s in (-1, 1)], 'y', 'slot:head')
    kit.add('rocker_shaft', rocker_shaft(), (0, SHAFT, 0), 'slot:head')
    arm, spring_, lock = rocker(), valve(), nutted(0.0058, washer=False)
    for i, z in enumerate(VALVE_Z):
        n, p = i + 1, vec(0, SHAFT, z)
        kit.add(f'slot:tappet_{n}', arm.copy().move(p), p, 'slot:head')
        kit.bolt(f'tappet_{n}_nut', lock, p + (-0.032, 0.0066, 0), 'y', f'slot:tappet_{n}')
        foot = vec(0.031, HEAD_TOP - 0.0112, z)
        kit.add(f'slot:valve_{n}', spring_.copy().move(foot), foot, 'slot:head')
    kit.add('slot:rocker_gasket', rocker_gasket(), (0, HEAD_TOP, 0), root)
    kit.add('slot:rocker_cover', rocker_cover(), (0, HEAD_TOP, 0), root)
    # One nut went down the drain in 1981; the brass one is off a gas ring.
    for i, (x, y, z) in enumerate(COVER_STUDS):
        kit.bolt(f'cover_nut_{i + 1}', nutted(0.0062, 'brass' if i == 1 else 'steel'), (x, y + 0.0066, z), 'y', 'slot:rocker_cover')
    filler = vec(0, HEAD_TOP + 0.0787, FILLER_Z)
    kit.add('slot:oil_cap', oil_cap(), filler, 'slot:rocker_cover')
    kit.bolt('oil_cap_thread', None, filler, 'y', 'slot:oil_cap')
    kit.add('slot:thermostat', thermostat(), (0, HEAD_TOP, THERMO_Z), 'slot:head')
    kit.add('slot:thermostat_housing', thermostat_housing(), (0, HEAD_TOP, THERMO_Z), 'slot:head')
    kit.bolts('housing_bolt', hexed(0.0075, 0.02), [(x, HEAD_TOP + 0.0111, z) for x, z in HOUSING_BOLTS], 'y', 'slot:thermostat_housing')


def belt_end(kit: Kit, root: str) -> None:
    kit.add('slot:water_pump', water_pump(), (*PUMP, -HALF), root)
    kit.bolts('pump_bolt', hexed(0.0075, 0.018), [(x, y, -HALF - 0.0155) for x, y in PUMP_BOLTS], '-z', 'slot:water_pump')
    kit.add('pump_pulley', pump_pulley(), (*PUMP, BELT_Z), 'slot:water_pump', spins='z')
    kit.add('slot:fan', fan(), (*PUMP, FAN_Z), root, spins='z')
    kit.bolts('fan_bolt', hexed(0.006, 0.026), [(PUMP[0] + x, PUMP[1] + y, FAN_Z + 0.0013) for x, y in FAN_BOLTS], '-z', 'slot:fan')

    kit.add('alternator_bracket', alternator_bracket(), (*ALT_PIVOT, ALT_BACK), 'slot:block')
    kit.add('alternator_arm', slotted_arm(), (*ALT_EAR, ARM_Z), 'slot:block')
    # The node stands on the pivot bolt: turn it about Z and the alternator swings along its slot.
    pivot = vec(*ALT_PIVOT, ALT_BACK)
    body = alternator().aim('-z', 'y').move(*ALT, ALT_BACK)
    alt = kit.add('slot:alternator', body, pivot, root, swings='z', swing=(-6.0, 7.0), turns=vec(*ALT, BELT_Z) - pivot)
    kit.add('alternator_pulley', alternator_pulley().aim('-z', 'y').move(*ALT, BELT_Z), (*ALT, BELT_Z), alt, spins='z')
    kit.bolt('alt_pivot', join(hexed(0.0115, 0.026), bar((0, -0.112, 0), (0, -0.02, 0), 0.0058, 10).material('steel', 'steel')),
             (*ALT_PIVOT, ALT_BACK - 0.1036), '-z', alt)
    kit.bolt('alt_arm', nutted(0.0085), (*ALT_EAR, ARM_Z - 0.0042), '-z', alt)

    pulleys = [dict(slot=s, x=x, y=y, r=r) for s, (x, y), r in (('crank_pulley', CRANK, R_CRANK), ('water_pump', PUMP, R_PUMP), ('alternator', ALT, R_ALT))]
    kit.add('slot:belt', belt_shape(), (0, 0, BELT_Z), root, pulleys=pulleys, width=0.0142, thick=0.0105, swing_at=ALT_PIVOT)
    middle, way = _free_run()
    kit.pack.grip('belt', kit.at + (*middle, BELT_Z), aim=(-way[1], way[0], 0) if way[0] < 0 else (way[1], -way[0], 0), up='z', parent='slot:belt',
                  press=0.012)
    kit.pack.grip('alternator', kit.at + (ALT[0] - 0.052, ALT[1] + 0.03, ALT_BACK - 0.045), aim=(0.87, -0.5, 0), up='-z', parent=alt)


def _free_run() -> tuple[np.ndarray, np.ndarray]:
    """The middle of the belt's top run, between pump and alternator: that is where thumbs press."""
    a, b = vec(*PUMP), vec(*ALT)
    d = b - a
    n = unit(vec(d[1], -d[0]))
    n = n if n[1] > 0 else -n
    return (a + n * R_PUMP + b + n * R_ALT) / 2 + n * 0.005, unit(d)


def left_side(kit: Kit, root: str) -> None:
    kit.add('slot:dist_body', distributor(), DIST_FOOT, root)
    kit.bolt('dist_clamp', hexed(0.0075, 0.016), standing_at((0, 0.0092, 0.037)), DIST_WAY, 'slot:dist_body')
    kit.add('slot:points', distributor_points(), standing_at((0.012, BOWL - 0.015, -0.015)), 'slot:dist_body')
    kit.bolt('points_screw', slotted(0.0046, 0.004), standing_at((0.0075, BOWL - 0.0135, -0.0195)), DIST_WAY, 'slot:points')
    kit.add('slot:rotor', rotor_arm(), standing_at((0, BOWL, 0)), 'slot:dist_body', spins='y')
    kit.add('slot:dist_cap', distributor_cap(), standing_at((0, BOWL, 0)), root)
    for i, s in enumerate((-1, 1)):
        clip = standing(cap_clip().turn(y=0 if s < 0 else 180).move(s * 0.0385, BOWL, 0).turn(y=62))
        kit.add(f'bolt:dist_clip_{i + 1}', clip, standing_at(rotated((s * 0.0385, BOWL - 0.016, 0), 62)), 'slot:dist_body')

    one = plug()
    for n, z in enumerate(CYLINDERS, 1):
        seat = PLUG_SEAT + (0, 0, z)
        kit.pack.add(f'slot:plug_{n}', one, at=kit.at + seat, aim=PLUG_WAY, parent='slot:head')
        kit.bolt(f'plug_{n}_thread', None, seat, PLUG_WAY, f'slot:plug_{n}')
        # The third one was bought in another town, in the only colour they had.
        shape, line = lead(n, 'wire_red' if n == 3 else 'charcoal')
        kit.add(f'slot:lead_{n}', shape, seat + PLUG_WAY * 0.045, root)
        kit.pack.patch(f'lead_{n}', 'tube', kit.at + line.at(0.5), line.tangent(0.5), parent=f'slot:lead_{n}', r=LEAD_R, length=0.05)

    kit.add('slot:intake', intake(), (-0.099, 0.2375, 0), root)
    kit.bolts('intake_nut', nutted(0.0075), [(-0.1087, 0.2375, z) for z in INTAKE_NUT_Z], '-x', 'slot:intake')
    kit.add('slot:carb', carburettor(), CARB, root)
    kit.bolts('carb_nut', nutted(0.0075), [CARB + (0, 0.0085, z) for z in (-0.034, 0.034)], 'y', 'slot:carb')
    kit.add('slot:air_box', air_box(), AIR, root)
    kit.bolts('air_box_nut', nutted(0.005, washer=False), [(x, AIR[1] + 0.002, z) for x, z in AIR_NUTS], 'y', 'slot:air_box')
    kit.add('slot:air_filter', air_filter(), AIR, 'slot:air_box')
    kit.add('slot:air_lid', air_lid(), AIR + (0, 0.045, 0), root)
    kit.bolt('air_lid_wing', wing_nut(), AIR + (0, 0.0465 + 0.0132, 0), 'y', 'slot:air_lid')

    kit.add('slot:fuel_pump', fuel_pump(), FUEL_PUMP, root)
    kit.bolts('fuel_pump_nut', nutted(0.0075), [FUEL_PUMP + (-0.0085, 0, z) for z in (-0.034, 0.034)], '-x', 'slot:fuel_pump')
    kit.add('slot:fuel_filter', fuel_filter(), FILTER, 'slot:carb')
    line = spline([PUMP_OUT + (0, 0.0, 0), PUMP_OUT + (0, 0.02, 0), PUMP_OUT + (-0.03, 0.06, -0.014), FILTER + (-0.002, -0.035, 0.008),
                   FILTER + (0, -0.006, 0), FILTER + (0, 0.0095, 0)])
    kit.add('slot:fuel_hose', tube(line, 0.0072, 0.0026, 9, angle=20, step=0.08).material('rubber', 'hose'), PUMP_OUT, root)
    for i, t in enumerate((0.055, 0.945)):
        kit.bolt(f'fuel_clip_{i + 1}', clipped(0.0074, 0.0075).turn(y=150 * i), line.at(t), line.tangent(t), 'slot:fuel_hose')
    kit.pack.patch('fuel_hose', 'tube', kit.at + line.at(0.5), line.tangent(0.5), parent='slot:fuel_hose', r=0.0072, length=0.05)

    out = unit(vec(0.35, 0, 1))
    can = standing_at(out * 0.056 + (0, 0.068, 0))
    can_way = standing_at(out * 1.056 + (0, 0.068, 0)) - can
    line = spline([can - can_way * 0.007, can + can_way * 0.012, (-0.128, 0.176, -0.012), (-0.119, 0.2, 0.03), (-0.128, 0.246, 0.052), (-0.142, 0.29, 0.064),
                   VACUUM - (0, 0.007, 0.0032)])
    kit.add('slot:vac_pipe', tube(line, 0.0042, sides=6, angle=20, step=0.08).material('rubber', 'grey_dark'), can, root)
    kit.pack.patch('vac_pipe', 'tube', kit.at + line.at(0.5), line.tangent(0.5), parent='slot:vac_pipe', r=0.0042, length=0.04)

    kit.add('slot:dipstick', dipstick(), (-0.143, 0.146, -0.012), root)
    at, way = OIL_FILTER
    kit.add('slot:oil_filter', oil_filter(), at, root)
    kit.bolt('oil_filter_thread', None, at, way, 'slot:oil_filter')


def hot_side(kit: Kit, root: str) -> None:
    kit.add('slot:manifold_gasket', manifold_gasket(), (0.0972, 0.226, 0), root)
    kit.add('slot:manifold', manifold(), (0.0996, 0.226, 0), root)
    kit.bolts('manifold_nut', nutted(0.0085, 'brass'), [(0.1105, 0.226, z) for z in EXHAUST_NUT_Z], 'x', 'slot:manifold')
    kit.add('slot:heat_shield', heat_shield(), SHIELD_POSTS[2][0], root)
    for i, (p, way) in enumerate(SHIELD_POSTS):
        kit.bolt(f'shield_screw_{i + 1}', hexed(0.0062, 0.01), p + way * 0.0034, way, 'slot:heat_shield')
    kit.add('slot:downpipe', downpipe(), EXIT, root)
    kit.bolts('downpipe_nut', nutted(0.0085, 'brass'), [p + (0, -0.0126, 0) for p in EXIT_BOLTS], '-y', 'slot:downpipe')
    kit.add('slot:starter', starter(), (*STARTER, HALF), root)
    kit.bolts('starter_bolt', hexed(0.0105, 0.022), [(x, y, HALF - 0.011) for x, y in STARTER_BOLTS], '-z', 'slot:starter')
