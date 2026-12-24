"""The Keklik's engine bay with its engine (`engines/e1.py`), bonnet up.

Car coordinates: metres, nose to -Z, the origin on the ground between the axles. Left (-X) is the
driver's side and the cold side of the engine. The body around it is `body.py`; the two meet at the
ledge under the bonnet, 21 mm below its skin, whose inner edge is at x = ±0.60.
"""
import numpy as np

from engines import e1
from engines.e1 import ALLOY, DARK, printed
from lib import *
from lib.lean import (Stain, bar, blot, clipped, coarser, crack, crumbs, crust, dribble, fitted, hexed, holes, ink, laid, nutted, prints_apart, prism, ran, rubber_ring, showing, six,
                      slotted, soak, spread, state, stud, water_hose)
from lib.shape import direction, unit, vec

PACK = 'keklik_bay'
LIMIT = 250_000                                 # with every state of every part; what is fitted at one time is counted by engines/e1_check.py

ENGINE_AT = vec(0, 0.42, -1.19)
BULKHEAD, RADIATOR, FRONT = -0.72, -1.72, -1.768
WALL = 0.583                                    # inside of the inner wings
AXLE = vec(0, 0.31, -1.21)
BODY = ('enamel', 'paint_a')


def rim(x: float, z) -> np.ndarray:
    """How high the ledge of the body lies that the inner wings, bulkhead and slam panel meet."""
    skin = np.interp(z, [-1.95, -1.70, -1.30, -0.90, -0.60], [0.850, 0.876, 0.908, 0.933, 0.947])
    return skin - 0.047 * x * x - 0.0225


def build(pack: Pack) -> None:
    model(pack)
    prints_apart(pack)
    pack.finish(ground=0, reach=0.16, wear=0.8, grime=1.2)
    coarser(pack)
    for node in pack.meshes:                                                  # what has gone wrong with a part is drawn as it is, or not at all
        if node.name.startswith('is:') and not node.name.startswith('is:new:'):
            node.shares = ()


def model(pack: Pack) -> None:
    pack.slots(paint_a='cream')
    shell(pack)
    e1.build(pack, ENGINE_AT)
    cooling(pack)
    battery(pack)
    on_the_bulkhead(pack)
    on_the_wings(pack)
    wiring(pack)
    states(pack)
    from cars.keklik.bay_hold import holds                                 # which asks where everything ended up
    holds(pack)
    pack.dock('bay_front', eye=(0.03, 1.43, -2.00), target=(-0.03, 0.60, -1.40), fov=46)
    pack.dock('bay_left', eye=(-0.80, 1.34, -1.24), target=(-0.13, 0.62, -1.20), fov=46)
    pack.dock('bay_right', eye=(0.59, 1.41, -1.22), target=(0.13, 0.60, -1.18), fov=50)       # inside the bonnet's stay
    pack.dock('bay_belt', eye=(-0.50, 1.00, -1.66), target=(-0.08, 0.50, -1.52), fov=40)       # past the fan, down to the crank pulley


# --- sheet metal --------------------------------------------------------------------------------------------

def shell(pack: Pack) -> None:
    right = inner_wing()
    both = join(right.copy().flip('x'), right, bulkhead(), front_panel(), slam_panel(), rails())
    pack.add('bay', both.material(*BODY).wear(dirt=0.55))
    pack.add('bay_fittings', join(fittings(), splash_tray()), parent='bay')


def swage(line: Curve, out, wide=0.028, high=0.0045, closed=False) -> Shape:
    """A pressed bead in sheet metal, laid over the sheet: its feet lie just under the surface."""
    x = np.array([-1, -0.62, -0.22, 0.22, 0.62, 1]) * wide / 2
    y = np.array([0, 0.36, 1, 1, 0.36, 0]) * high
    if closed:
        t = np.linspace(0, 1, 20, endpoint=False)
    else:                                                       # it ends in a half round
        e = wide / line.length
        t = np.array([0, 0.25 * e, 0.6 * e, *np.linspace(1.1 * e, 1 - 1.1 * e, max(2, int(line.length / 0.09))), 1 - 0.6 * e, 1 - 0.25 * e, 1])
    p, out = line.at(t), unit(vec(out))
    side = unit(np.cross(line.tangent(t), out))
    ends = np.ones(len(t)) if closed else np.array([0.08, 0.68, 0.95, *np.ones(len(t) - 6), 0.95, 0.68, 0.08])
    q = p[:, None] + side[:, None] * (x[None, :] * ends[:, None])[...,
                                                                  None] + out * ((y[None] * np.clip(ends[:, None] * 1.4 - 0.3, 0, 1))[..., None] - 0.0004)
    strip = Shape.grid(q, closed, False)
    if (strip.face_normals() @ out).mean() < 0:
        strip._turn_inside_out()
    return strip.smooth(70).project()


def ring_of(x0, x1, y0, y1, z, r=0.03) -> Curve:
    return path([(x0, y1, z), (x1, y1, z), (x1, y0, z), (x0, y0, z)], r, closed=True)


def inner_wing() -> Shape:
    """The right one: a wall, a shelf over the wheel, and down to the chassis leg."""
    z = np.linspace(-1.803, BULKHEAD + 0.004, 40)
    arch = AXLE[1] + np.sqrt(np.maximum(0.338 ** 2 - (z - AXLE[2]) ** 2, 0))
    shelf = np.maximum(arch, 0.385)
    k = np.clip((arch - 0.36) / 0.12, 0, 1)                    # how much of the wheel is behind it
    inner = 0.425 + 0.043 * k
    top = rim(0.6, z)
    rows = [(0.612 + 0 * z, top - 0.001), (0.594 + 0 * z, top - 0.002), (WALL + 0.003, top - 0.012), (0 * z + WALL, top - 0.10),
            (0 * z + WALL - 0.002, shelf + 0.030), (0 * z + WALL - 0.012, shelf + 0.006), (inner + 0.03, shelf), (inner + 0.004, shelf - 0.012),
            (inner - 0.004, np.minimum(shelf - 0.04, 0.6)), (0 * z + 0.405, 0 * z + 0.352)]
    skin = Surface([Curve(np.stack([np.broadcast_to(x, z.shape), y, z], 1)) for x, y in rows], out=unit(vec(-1, 0.75, 0)), fine=(120, 60))
    # Nobody ever sees its back: that is where the body's wheel house is.
    u = np.searchsorted(skin.u, np.interp(np.linspace(0, 1, 23), np.linspace(0, 1, 11), (0, 0.10, 0.2, 0.27, 0.35, 0.5, 0.62, 0.70, 0.77, 0.88, 1)))
    v = np.unique([*[np.argmin(np.abs(skin.v - r)) for r in skin.at_rows], *np.linspace(0, len(skin.v) - 1, 9).astype(int)])
    wall = Shape.grid(skin.p[np.ix_(np.minimum(u, len(skin.u) - 1), v)])
    if (wall.face_normals() @ skin.out).mean() < 0:
        wall._turn_inside_out()
    wall = wall.smooth(60).project()
    beads = [swage(spline([(WALL + 0.0005, rim(0.6, q) - 0.045, q) for q in np.linspace(-1.70, -0.80, 7)]), (-1, 0, 0), 0.022, 0.004)]
    tower = lathe([(0.088, 0.62), (0.082, 0.632), (0.074, 0.69), (0.066, 0.702), (0.041, 0.704), (0.037, 0.699), (0, 0.699)], [0, 0, 0.012, 0.006, 0, 0, 0],
                  22, steps=1, wobble=0.0006).smooth(48).move(0.508, 0, AXLE[2])
    return join(wall, *beads, tower.project())


def bulkhead() -> Shape:
    """Pressed, with a step where the heater sits, and the hole for the gearbox."""
    xs = np.linspace(-0.62, 0.62, 25)
    rows = []
    for y, back in ((0.945, 0.030), (0.918, 0.030), (0.900, 0.004), (0.86, 0.0), (0.70, 0.0), (0.675, -0.002), (0.655, -0.018), (0.60, -0.020),
                    (0.30, -0.020)):
        rows.append(Curve(np.stack([xs, y - 0.047 * xs * xs * (y > 0.9), BULKHEAD + back + 0 * xs], 1)))
    skin = Surface(rows, out='-z', fine=(60, 60))
    a = np.radians(np.linspace(180, 0, 11))
    tunnel = np.stack([np.cos(a) * 0.165, 0.43 + np.sin(a) * 0.155], 1)
    outline = np.concatenate([[(-0.605, 0.31), (-0.165, 0.31)], tunnel, [(0.165, 0.31), (0.605, 0.31), (0.605, 0.92), (0.0, 0.94), (-0.605, 0.92)]])
    wall = skin.panel(outline, 0.0, gap=0, fold=0.02, bend=0.004, step=0.16, back=False)
    u, w = np.meshgrid(np.linspace(0, 1, 3), a, indexing='ij')
    pipe_ = np.stack([np.cos(w) * 0.166, 0.43 + np.sin(w) * 0.156, BULKHEAD - 0.018 + 0.19 * u], -1)
    legs = np.concatenate([pipe_[:, :1] * [1, 0, 1] + [0, 0.31, 0], pipe_, pipe_[:, -1:] * [1, 0, 1] + [0, 0.31, 0]], 1)
    hood = Shape.grid(legs)
    if (hood.face_normals() * (vec(0, 0.4, 0) - hood.face_centres())).sum() < 0:
        hood._turn_inside_out()
    beads = [swage(spline([(x, 0.87, BULKHEAD), (x, 0.79, BULKHEAD), (x, 0.705, BULKHEAD)]), (0, 0, -1)) for x in (-0.315, 0.045)]
    return join(wall, hood.project(), *beads)


def front_panel() -> Shape:
    """Between the wings, behind the grille. The radiator hangs in its opening."""
    hole = rounded([(-0.203, 0.345), (0.203, 0.345), (0.203, 0.705), (-0.203, 0.705)], 0.02, 2)
    sheet = plate([(-0.606, 0.30), (0.606, 0.30), (0.606, 0.80), (-0.606, 0.80)], 0.0014, [hole], edge=0, step=0.2,
                  wobble=0).aim('z').move(0, 0, FRONT - 0.0014)
    beads = []
    for s in (-1, 1):
        a, b = sorted((s * 0.29, s * 0.54))
        beads.append(swage(ring_of(a, b, 0.42, 0.72, FRONT), (0, 0, 1), closed=True))
    lip = Shape.grid(np.stack([np.column_stack([hole, np.full(len(hole), z)]) for z in (FRONT, FRONT - 0.012)], 1), True, False)
    middle = vec(0, 0.52, FRONT)
    if (lip.face_normals() * (middle - lip.face_centres())).sum() < 0:
        lip._turn_inside_out()
    return join(sheet.project(), lip.project(), *beads)


SLAM = 0.8145


def slam_panel() -> Shape:
    """The beam the bonnet locks into. The radiator's upper brackets are bolted on top of it."""
    beam = folded([(-1.800, 0.782), (-1.800, SLAM), (-1.746, SLAM), (-1.746, 0.790)], 1.20, 0.0018, 0.006, step=0.12, wobble=0)
    beam.warp(lambda p: p - np.outer(0.012 * (p[:, 0] / 0.6) ** 2, [0, 1, 0]))
    return beam


def rails() -> Shape:
    """Chassis legs, and the cross-member the engine stands on. It hangs so low in the middle that the sump comes out over it.
    A second one closes the frame below the radiator."""
    parts = [sweep(rounded(rect(0.062, 0.046, 0), 0.007, 1), path([(-0.34, 0.2835, -1.735), (0.34, 0.2835, -1.735)], 0), up='y', step=0.3)]
    for s in (-1, 1):
        line = spline([(s * 0.372, 0.322, -1.80), (s * 0.372, 0.318, -1.45), (s * 0.372, 0.318, -1.0), (s * 0.366, 0.312, -0.71)])
        parts.append(sweep(rounded(rect(0.085, 0.078, 0), 0.008, 1), line, up='y', step=0.3))
    line = path([(-0.36, 0.285, -1.28), (-0.175, 0.285, -1.28), (-0.118, 0.205, -1.28), (0.118, 0.205, -1.28), (0.175, 0.285, -1.28), (0.36, 0.285, -1.28)],
                0.03)
    parts.append(sweep(rounded(rect(0.085, 0.0585, 0), 0.008, 1), line, up='y', step=0.2))
    return join(parts)


def splash_tray() -> Shape:
    """Thin black sheet from the cross-member under the radiator to the sump, against the water of the street. Seen
    from above it is what makes the engine bay end somewhere."""
    trays = folded([(-1.7030, 0.3000), (-1.7010, 0.2700), (-1.6800, 0.2620), (-1.4760, 0.2480), (-1.4600, 0.2560)], 0.618, 0.0014, 0.012, step=0.16, wobble=0)
    beads = [swage(spline([(x, np.interp(z, [-1.68, -1.476], [0.2634, 0.2494]), z) for z in (-1.668, -1.60, -1.54, -1.488)]), (0, 1, 0.07), 0.030, 0.005)
             for x in (-0.16, 0.16)]
    sides = []
    for s in (-1, 1):                                                       # past the sump on either side, as far as the engine's own beam
        wing = plate(rounded([(0.138, 1.464), (0.309, 1.464), (0.309, 1.336), (0.200, 1.336), (0.138, 1.395)], 0.010, 1), 0.0014, edge=0, wobble=0)
        sides.append((wing if s > 0 else wing.flip('x')).move(0, 0.2545, 0))
    screws = [prism(six(0.0095), [(1, 0), (1, 0.0035)]).project().material('steel', 'zinc').move(s * x, 0.2585 if z > -1.5 else 0.2630, z) for s in (-1, 1) for x, z in ((0.292, -1.672), (0.292, -1.352))]
    return join(join(trays, *beads, *sides).material('paint', 'oil_black', -0.4).wear(dirt=0.5), *screws)


def fittings() -> Shape:
    """Small things that stay on the car: the bonnet's catch, buffers, rubber bungs, brackets, a plate."""
    parts = []
    catch = plate(rounded([(-0.042, -0.019), (0.042, -0.019), (0.042, 0.019), (-0.042, 0.019)], 0.006), 0.003, [stadium(0.03, 0.013)], edge=0,
                  wobble=0).move(0, SLAM - 0.0002, -1.774).material('steel', 'zinc')
    tongue = box(0.007, 0.004, 0.024, wobble=0).move(0.009, SLAM + 0.0025, -1.772).material('steel', 'steel')
    parts += [catch, tongue, *[slotted(0.0062).move(x, SLAM + 0.0026, -1.774) for x in (-0.032, 0.032)]]
    for s in (-1, 1):
        x = s * 0.50
        y = SLAM - 0.012 * (x / 0.6) ** 2
        parts.append(lathe([(0, 0), (0.013, 0), (0.0135, 0.004), (0.0095, 0.007), (0.012, 0.017), (0.009, 0.021), (0, 0.021)], sides=10,
                           wobble=0).smooth(60).move(x, y - 0.0003, -1.773).material('rubber', 'rubber'))
        top = vec(s * 0.508, 0.699, AXLE[2])
        parts.append(lathe([(0, 0), (0.033, 0.0), (0.034, 0.005), (0.026, 0.011), (0.012, 0.0125), (0, 0.0125)], sides=16,
                           wobble=0).smooth(60).move(top).material('rubber', 'rubber'))
        for a in (30, 150, 270):
            q = np.radians(a)
            parts.append(join(nutted(0.008, washer=False),
                              stud(0.008, 0.012).material('steel', 'zinc')).move(top + (np.cos(q) * 0.0535, 0.0032, np.sin(q) * 0.0535)))
    supply = e1.FUEL_SUPPLY + ENGINE_AT
    parts.append(tube(spline([supply + (-0.0006, 0.014, -0.002), supply + (0, -0.006, 0.004), (-0.158, 0.322, -1.02), (-0.172, 0.31, -0.93),
                              (-0.195, 0.306, -0.74)]), 0.0062, sides=7, step=0.12, angle=22).material('rubber', 'hose'))
    middle = COIL + COIL_WAY * 0.04
    studs = [stud(0.0085, 0.027).aim('-z').move(BRAKE + (s * 0.034, 0, 0)) for s in (-1, 1)]
    studs += [stud(0.0062, 0.0135).aim('x').move(-WALL, middle[1], middle[2] + s * 0.03) for s in (-1, 1)]
    parts.append(join(studs).material('steel', 'zinc'))
    parts.append(holes([(x, 0.832, BULKHEAD) for x in (-0.1225, 0.0325)] + [(-0.165, 0.722, BULKHEAD)], 0.0036, '-z'))
    parts.append(holes([(x, SLAM - 0.0012, -1.776) for x in (-0.178, 0.178)], 0.0042, 'y'))
    parts.append(holes([(-0.229, 0.44, FRONT), (0.229, 0.44, FRONT), (-0.425, 0.712, FRONT)], 0.0042, 'z'))
    return join(parts)


# --- water --------------------------------------------------------------------------------------------------------

TANK = (0.638, 0.712)                           # the upper tank, from the core to its top
FILLER = vec(-0.115, TANK[1] - 0.001, RADIATOR)
RAD_IN, RAD_OUT = vec(0.15, 0.680, RADIATOR + 0.030), vec(0.15, 0.342, RADIATOR + 0.026)


def radiator() -> Shape:
    # The upper tank was soldered new one winter, and nobody ever painted it.
    top, low = lump(0.006, ('paint', 'charcoal', -0.1)), lump(0.005, DARK)
    y0, y1 = TANK
    top.add(slab(0.408, y1 - y0, 0.056, 0.013).move(0, y0, RADIATOR), slab(0.422, 0.0075, 0.064, 0.002).move(0, y0 - 0.001, RADIATOR))
    for x in (-0.165, -0.055, 0.035, 0.092):                                                      # ribs, so that it doesn't blow up like a cushion
        top.add(rope(path([(x, y0 + 0.02, RADIATOR + 0.0275), (x, y1 - 0.001, RADIATOR + 0.0275), (x, y1 - 0.001, RADIATOR - 0.0275),
                           (x, y0 + 0.02, RADIATOR - 0.0275)], 0.012), 0.0062), r=0.005)
    top.add(rod(RAD_IN - (0, 0, 0.02), RAD_IN - (0, 0, 0.002), 0.024, flat=True), r=0.006)
    top.add(rod(FILLER - (0, 0.01, 0), FILLER + (0, 0.004, 0), 0.026, flat=True), r=0.004)
    low.add(slab(0.408, 0.044, 0.052, 0.010).move(0, 0.314, RADIATOR), slab(0.422, 0.0075, 0.064, 0.002).move(0, 0.3525, RADIATOR))
    low.add(rod(RAD_OUT - (0, 0, 0.02), RAD_OUT - (0, 0, 0.001), 0.022, flat=True), r=0.005)
    tank = top.shape(740, detail=0.0034, uneven=0.0008).paint('dirt', patchy(0.09, 0.6) * 0.4)
    TANK_TOP[:] = [tank]
    parts = [tank, trail(), low.shape(220, detail=0.004, uneven=0.0008)]
    core = box(0.392, 0.282, 0.034, r=0, wobble=0).move(0, 0.357, RADIATOR).material('sheet', 'black', -0.5)
    parts.append(core)
    rng = chance('fins')
    for i in range(27):                                                                                    # some fins are bent over, where a spanner slipped
        fin = box(0.396, 0.0011, 0.042, r=0, wobble=0).move(0, 0, RADIATOR)
        parts.append(fin.turn(x=rng.normal(0, 2.0), at=(0, 0, RADIATOR)).move(0, 0.3645 + i * 0.0102, 0).material('sheet', 'grey_dark', -0.2))
    for i in range(15):
        parts.append(box(0.0062, 0.284, 0.0445, r=0, wobble=0).move(-0.182 + i * 0.026, 0.356, RADIATOR).material('sheet', 'black', -0.1))
    for s in (-1, 1):                                                                                          # side plates with their ears
        edge = np.array([(0.2045, RADIATOR + 0.024), (0.2065, RADIATOR + 0.024), (0.2065, FRONT + 0.0055), (0.243, FRONT + 0.0055), (0.243, FRONT + 0.0032),
                         (0.2045, FRONT + 0.0032)])
        side = prism(edge * [1, -1], [(1, 0.35), (1, 0.65)])
        parts.append((side if s > 0 else side.flip('x')).project().material(*DARK))
        strap = path([(s * 0.178, y1 - 0.012, RADIATOR - 0.028), (s * 0.178, SLAM + 0.0016, RADIATOR - 0.029), (s * 0.178, SLAM + 0.0016, -1.79)], 0.006)
        parts.append(sweep(rect(0.032, 0.003, 0), strap, step=0.1, angle=30).material(*DARK))
    for at in (RAD_IN, RAD_OUT):
        parts.append(lathe([(0.0175, -0.004), (0.0175, 0.022), (0.0188, 0.026), (0.0175, 0.029), (0.0145, 0.029), (0.0145, 0.0004), (0, 0.0004)], sides=22,
                           wobble=0).smooth(35).material(*(DARK if at is RAD_OUT else ('brass', 'brass'))).material(
            'sheet', 'soot', clean=True, where=lambda p, _: (np.hypot(p[:, 0], p[:, 2]) < 0.0148) & (p[:, 1] < 0.018)).aim('z').move(at))
    neck = lathe([(0.0195, 0.0), (0.0195, 0.0105), (0.0232, 0.0118), (0.0248, 0.0142), (0.0238, 0.0165), (0.0195, 0.0160), (0.0182, 0.0120), (0.0170, 0.0050),
                  (0.0170, 0.0030), (0.0105, 0.0026), (0.0105, -0.012)], sides=24, wobble=0).smooth(40).move(FILLER).material('brass', 'brass', -0.2)
    deep = lathe([(0.0108, -0.0110), (0, -0.0110)], sides=12, wobble=0).move(FILLER).material('sheet', 'soot', clean=True)
    lime = crust(circle(0.0178, 20, 150).move(FILLER + (0, 0.0128, 0)), 0.0013, 12).material('plaster', 'chalk')
    neck = join(neck, deep, lime)
    pipe_ = bar(FILLER + (-0.018, 0.0095, 0.004), FILLER + (-0.040, 0.0100, 0.0080), 0.0033, 6).material('brass', 'brass')
    # The hose ends short of the rim of the cap, or that would lift it off as well.
    line = spline([FILLER + (-0.0310, 0.0095, 0.0065), FILLER + (-0.046, 0.0102, 0.009), FILLER + (-0.088, 0.007, 0.012), FILLER + (-0.1165, -0.035, 0.010),
                   FILLER + (-0.121, -0.12, 0.012), FILLER + (-0.1205, -0.32, 0.012)])
    spill = tube(line, 0.0052, sides=8, step=0.16, angle=26).material('rubber', 'beige', -0.3)
    tap = join(bar((-0.15, 0.332, RADIATOR + 0.02), (-0.15, 0.332, RADIATOR + 0.041), 0.0065, 8),
               box(0.022, 0.0055, 0.005, r=0, wobble=0).move(-0.15, 0.3295, RADIATOR + 0.043)).material('brass', 'brass')
    return join(*parts, neck, pipe_, spill, tap)


def rad_cap() -> Shape:
    """Pressed tin with two ears for a rag, and below it what does the work: a brass spring disc that
    lies on the rim, a coil and the plate that carries the rubber ring. The ring itself is a state.
    Made round its axis, standing on the filler."""
    lid = lathe([(0.0268, -0.0062), (0.0286, -0.0056), (0.029, 0.0035), (0.0268, 0.0072), (0.0208, 0.0064), (0.0168, 0.0096), (0.0062, 0.0102), (0.005, 0.0122),
                 (0, 0.0126), (0, 0.0086), (0.0155, 0.0082), (0.0196, 0.0048), (0.0258, 0.0054), (0.0272, 0.0025), (0.0272, -0.0056), (0.0268, -0.0062)],
                [0, 0.0006, 0.002, 0.002, 0.001, 0.0015, 0, 0.0008, 0, 0, 0, 0, 0, 0, 0, 0], 32, steps=1, wobble=0).smooth(42)
    ears = []
    for a in (35, 215):
        ear = plate(rounded([(0.024, -0.0135), (0.036, -0.0105), (0.0405, -0.0075), (0.0405, 0.0075), (0.036, 0.0105), (0.024, 0.0135)], 0.003), 0.0024, edge=0,
                    step=0.006, wobble=0)
        ear.warp(lambda p: p - np.outer(np.clip((p[:, 0] - 0.031) / 0.0095, 0, 1) ** 1.6 * 0.0052, [0, 1, 0]))      # bent down, where the thumb pushes
        ears.append(ear.move(0, 0.0024, 0).turn(y=a))
    # They pass the rim of the neck when it is turned.
    tongues = [box(0.0026, 0.0014, 0.0115, r=0, wobble=0).move(0.0263, -0.0062, 0).turn(y=a) for a in (125, 305)]
    shell = join(lid, *ears, *tongues).material('steel', 'zinc', 0.25)
    # Polished on top only. What one sees with the cap in one's hand is as the press left it.
    shell.material('sheet', 'zinc', -0.1, where=lambda p, n: (p[:, 1] < 0.0030) | (n[:, 1] < -0.2))
    words = [ink('SICAKKEN AÇMA', 0.0028, fine=0.3).move(0, 0.0105, -0.0096), ink('0,9', 0.0058, 'badge', fine=0.3).move(0, 0.0105, 0.0106)]
    words = join(*words).material('paint', 'tomato', clean=True)
    disc_ = lathe([(0.0035, 0.0036), (0.0118, 0.0022), (0.0205, 0.0006), (0.0205, 0.0013), (0.0118, 0.0030), (0.0035, 0.0044)], sides=24, closed=True,
                  wobble=0).smooth(50).material('brass', 'brass', 0.1)
    coil_ = tube(helix(0.0088, 0.0098, 2.6).move(0, -0.0085, 0), 0.0011, sides=5, angle=26, step=0.2).material('steel', 'steel', 0.2)
    stem = lathe([(0, -0.0128), (0.0042, -0.0128), (0.0052, -0.0118), (0.0052, -0.0096), (0.0148, -0.0096), (0.0152, -0.0090), (0.0148, -0.0083), (0.0034, -0.0083),
                  (0.0034, 0.0036)], sides=24, wobble=0).smooth(35).material('brass', 'brass', -0.2)
    valve_ = join(ring(0.0024, 0.0011, 10, 4, wobble=0).move(0, -0.0136, 0), lathe([(0.0016, -0.0131), (0, -0.0139)][::-1], sides=8,
                                                                                    wobble=0)).material('steel', 'steel')
    return join(shell, words, disc_, coil_, stem, valve_)


def cap_ring(what: str) -> Shape:
    """The rubber under the cap: full and black; hard, with the print of its seat; or perished."""
    size = dict(r0=0.0062, r1=0.0154, tall=0.0044)
    if what == 'new':
        ring_ = rubber_ring(**size, sides=26, colour=('rubber', 'black', 0.3))
    elif what == 'worn':
        ring_ = rubber_ring(**size, sides=26, groove=0.0014, cracks=6, colour=('rubber', 'charcoal', 0.0), seed=4)
    else:
        # It has gone as hard as coal: split all round, and in two places the splits have met and a piece is out.
        ring_ = rubber_ring(**size, sides=26, groove=0.0016, cracks=23, gone=((203, 231), (326, 337)), colour=('rubber', 'charcoal', -0.7), seed=9)
        ring_ = join(ring_, crumbs(ring_, [(np.cos(a) * 0.0108, 0.0030, -np.sin(a) * 0.0108) for a in np.radians((236, 280, 320))], 'y', 0.0045, 26, 0.0007,
                                   (('rubber', 'grey_dark', -0.8), ('rubber', 'charcoal', -0.7)), seed=3, high=0.3))
    return ring_.wear(bare=0).turn(x=180).move(0, -0.0092, 0)


def trail() -> Shape:
    """Where water that got past the cap runs: the skin of the upper tank once more, fine enough for its dirt to
    have a hem, and not to be seen before there is any. From under the rim across the top and a hand's breadth down the back, where one leans in."""
    back = RADIATOR + 0.0275
    fingers = []
    for x0, x1, z0, wide, low in ((-0.1015, -0.0985, 0.0205, 0.0075, 0.652), (-0.1115, -0.1125, 0.0225, 0.0105, 0.6465), (-0.1235, -0.1290, 0.0215, 0.0070, 0.6465),
                                  (-0.0930, -0.0855, 0.0150, 0.0050, 0.676)):
        path_ = path([(x0, 0.7135, RADIATOR + z0), (x0 * 0.6 + x1 * 0.4, 0.7122, back - 0.001), (x1, 0.700, back + 0.0012), (x1 - 0.002, low, back + 0.0012)], 0.010)
        n = 24
        t = np.linspace(0, 1, n)
        p, ahead = path_.at(t), path_.tangent(t)
        out = unit(np.cross(ahead, [1, 0, 0]))
        out = np.where((out @ [0, 1, 1])[:, None] < 0, -out, out)
        k = np.interp(t, [0, 0.2, 0.55, 0.86, 1], [1.7, 1.0, 0.8, 1.05, 0.25]) * (1 + 0.22 * np.sin(np.arange(n) * 1.9 + x0 * 900))
        rows = [laid(TANK_TOP[0], p + np.outer(k * wide * s, [1, 0, 0]), out, 0.0005 if abs(s) < 1 else 0.0001, 0.02)[0] for s in (-1, -0.45, 0.45, 1)]
        fingers.append(showing(Shape.grid(np.stack(rows, 1)), (0, 0.5, 1)))
    return join(fingers).project().smooth(60).material('paint', 'charcoal', -0.1).wear(bare=0)


TANK_TOP: list = []                              # the shape of the upper tank, for what lies on it


def cooling(pack: Pack) -> None:
    pack.add('slot:radiator', radiator(), pivot=(0, 0.52, RADIATOR))
    for i, (p, way) in enumerate((((-0.178, SLAM + 0.0032, -1.776), 'y'), ((0.178, SLAM + 0.0032, -1.776), 'y'), ((-0.229, 0.44, FRONT + 0.0058), 'z'),
                                  ((0.229, 0.44, FRONT + 0.0058), 'z'))):
        pack.add(f'bolt:radiator_bolt_{i + 1}', hexed(0.0075, 0.014), at=p, aim=way, parent='slot:radiator')
    at = FILLER + (0, 0.0168, 0)
    pack.add('slot:rad_cap', rad_cap(), at=at, parent='slot:radiator')
    for what in ('new', 'worn', 'broken'):
        state(pack, what, 'rad_cap', cap_ring(what).move(at))
    pack.add('bolt:rad_cap_thread', None, at=at, aim='y', parent='slot:rad_cap')
    pack.grip('rad_cap', at + (0, 0.012, 0), aim='-y', up='z', parent='slot:rad_cap')
    pack.sound('radiator', (0, 0.62, RADIATOR))
    pack.sound('hoses', (0.09, 0.745, -1.57))

    out, way = e1.TOP_OUTLET
    out = out + ENGINE_AT
    line = spline([out - way * 0.003, out + way * 0.022, out + way * 0.062 + (0.004, 0.004, 0), (0.118, 0.752, -1.585), (0.149, 0.700, -1.638),
                   RAD_IN + (0, 0.0005, 0.018), RAD_IN + (0, 0, 0.0035)], pull=0.5)
    hose_slot(pack, 'hose_top', line, 0.0236, 0.0178, ((0.05, 200), (0.948, 80)))

    out, way = e1.PUMP_INLET
    out = out + ENGINE_AT
    line = spline([out - way * 0.0075, out + way * 0.022, (0.142, 0.440, -1.510), (0.158, 0.385, -1.570), (0.152, 0.346, -1.632),
                   RAD_OUT + (0, 0.0005, 0.018), RAD_OUT + (0, 0, 0.0035)])
    hose_slot(pack, 'hose_bottom', line, 0.0226, 0.0168, ((0.055, 40), (0.94, 100)))

    out, way = e1.HEATER_END
    out = out + ENGINE_AT
    stub = vec(0.098, 0.748, BULKHEAD)
    line = spline([out - way * 0.021, out + way * 0.004, out + way * 0.034 + (0.002, 0.004, 0.0), (0.085, 0.796, -0.852), stub + (0.0, 0.014, -0.066),
                   stub + (0, 0.002, -0.034), stub + (0, 0, -0.012)])
    hose_slot(pack, 'hose_heater', line, 0.0140, 0.0094, ((0.07, 120), (0.93, 250)), width=0.009)
    fixed = [bar(stub + (0, 0, 0.01), stub + (0, 0, -0.036), 0.0098, 10).material('brass', 'copper'),
             lathe([(0.0105, 0), (0.021, 0.0), (0.019, 0.005), (0.0105, 0.0065)], sides=12,
                   wobble=0).smooth(60).aim('-z').move(stub + (0, 0, -0.0002)).material('rubber', 'rubber')]
    pack.add('heater_pipe', join(fixed), parent='bay')


def hose_slot(pack: Pack, id: str, line: Curve, r: float, on: float, clips, width=0.011) -> None:
    """`on` is the radius of the stub it is pushed over: no gap round it."""
    skin = water_hose(line, r, r - on)
    if id == 'hose_top':                                                    # it has been weeping there for years, and dried white
        way = line.tangent(0)
        skin = join(skin, crust(circle(r * 0.86, 0, 250), 0.0036, 3).aim(way, 'y').move(line.at(0) - way * 0.001),
                    crust(circle(r * 0.8, 40, 170), 0.0024, 5).aim(way, 'y').move(line.at(0) - way * 0.005))
    where = pack.add(f'slot:{id}', skin, pivot=line.at(0.0))
    for i, (t, roll) in enumerate(clips):
        pack.add(f'bolt:{id}_clip_{i + 1}', clipped(r * 1.068, width).turn(y=roll), at=line.at(t), aim=line.tangent(t), parent=where)
    pack.patch(id, 'tube', line.at(0.5), line.tangent(0.5), parent=where, r=r, length=min(0.1, line.length * 0.4))


# --- battery ----------------------------------------------------------------------------------------------------------

BATTERY = vec(0.432, 0.6215, -0.842)
POSTS = {'pos': vec(0.352, 0.7965, -0.892), 'neg': vec(0.505, 0.7965, -0.892)}


def battery_box() -> Shape:
    """Bakelite, six cells, six caps to lose."""
    w, d, h = 0.228, 0.158, 0.153
    b = lump(0.003, ('bakelite', 'bakelite_black'))
    b.add(slab(w, h, d, 0.006), slab(w + 0.008, 0.012, d + 0.008, 0.003).move(0, h - 0.014, 0))
    for x in (-0.076, -0.038, 0.0, 0.038, 0.076):
        for s in (-1, 1):
            b.add(slab(0.007, 0.105, 0.004, 0.0015).move(x, 0.012, s * (d / 2 + 0.0005)), r=0.002)
    body = b.shape(460, detail=0.0032, uneven=0.0006)
    lid = plate(rounded(rect(w - 0.004, d - 0.004, 0), 0.008, 1), 0.02, edge=0.003, wobble=0).move(0, h - 0.0025, 0).material('bakelite', 'grey_dark')
    caps = []
    for i in range(6):
        x = -0.09 + i * 0.036
        cap = join(lathe([(0, 0), (0.0142, 0), (0.0145, 0.004), (0.0125, 0.0085), (0, 0.0088)], sides=10, wobble=0),
                   box(0.019, 0.004, 0.0045, r=0, wobble=0).move(0, 0.008, 0).turn(y=[12, -20, 85, 5, 40, -8][i]))
        caps.append(cap.material('bakelite', 'mustard').move(x, h + 0.0172 + (0.002 if i == 2 else 0), 0.036))
    label = plate(rounded(rect(0.105, 0.058, 0), 0.005, 1), 0.0006, edge=0, wobble=0).dense(0.022).material('paper', 'tomato')     # it has to go along when the case bulges
    words = join(printed('LODOS', 0.0165, 'slab', 'cream').move(0, 0.0009, -0.0095), printed('AKÜ 12 V', 0.0105, colour='cream').move(0, 0.0009, 0.0135))
    label = join(label, words).aim('-z', 'y').move(0.004, 0.078, -d / 2 - 0.0026)
    posts = [lathe([(0, 0), (0.0145, 0.0), (0.0145, 0.003), (0.0095, 0.004), (0.0082, 0.021), (0.007, 0.022), (0, 0.022)], sides=12,
                   wobble=0).move(p - BATTERY + (0, -0.0052, 0)).material('sheet', 'grey_cool') for p in POSTS.values()]
    marks = [box(0.019, 0.0012, 0.0045, r=0, wobble=0).turn(y=a).move(x, h + 0.0172, -0.030) for x, a in ((-0.040, 0), (-0.040, 90), (0.036, 0))]
    return join(body, lid, *caps, label, *posts, join(marks).material('paint', 'cream', clean=True)).move(BATTERY)


def battery_strap() -> Shape:
    """An angle iron over the top, pulled down by two long hooks."""
    y = BATTERY[1] + 0.153 + 0.0204
    return folded([(0.011, 0), (-0.011, 0), (-0.011, 0.014)], 0.272, 0.0028, 0.003, wobble=0.0005).move(BATTERY[0], y, BATTERY[2]).material(*DARK)


def battery_tray() -> Shape:
    outline = rounded(rect(0.262, 0.184, 0), 0.014, 1)
    pan = dish(outline, [(0, 0.021), (0.0025, 0.021), (0.0035, 0.002), (0.011, 0.0)], 0.002, 0.0,
               wobble=0).move(BATTERY[0], BATTERY[1] - 0.0002, BATTERY[2]).material(*DARK)
    legs = []
    for x in (BATTERY[0] - 0.08, BATTERY[0] + 0.075):
        rib = plate(rounded([(-0.080, 0.0), (0.102, 0.0), (0.102, -0.13), (0.085, -0.13)], 0.006), 0.004, edge=0, wobble=0).aim('x', 'y')
        legs.append(rib.flip('z').move(x, BATTERY[1] - 0.002, BATTERY[2]).material(*DARK))
    hooks = []
    for s in (-1, 1):
        x = BATTERY[0] + s * 0.1275
        hooks.append(tube(path([(x - s * 0.004, BATTERY[1] + 0.012, BATTERY[2]), (x, BATTERY[1] + 0.004, BATTERY[2]), (x, BATTERY[1] + 0.19, BATTERY[2])],
                               0.003), 0.003, sides=6, angle=40, step=0.4).material('steel', 'zinc'))
    return join(pan, *legs, *hooks)


def clamp() -> Shape:
    """Lead, squeezed round the post by one bolt that always furs up. Round the post, the cable leaves
    towards -Z."""
    c = lump(0.0028, ('sheet', 'grey_cool'))
    c.add(rod((0, 0.004, 0), (0, 0.0175, 0), 0.0158, flat=True), slab(0.021, 0.0125, 0.022, 0.003).move(0, 0.0045, 0.0165), r=0.003)
    c.add(slab(0.017, 0.012, 0.026, 0.004).move(0, 0.0045, -0.021), r=0.004)
    c.cut(rod((0, -0.1, 0), (0, 0.1, 0), 0.0092, flat=True), slab(0.0032, 0.1, 0.05, 0.0005).move(0, -0.03, 0.028), r=0.0008)
    return join(c.shape(300, detail=0.0014, uneven=0.0003), stud(0.0062, 0.034).aim('x').move(-0.0145, 0.0108, 0.0205).material('steel', 'steel'))


def battery(pack: Pack) -> None:
    pack.add('battery_tray', battery_tray(), pivot=BATTERY, parent='bay')
    pack.add('slot:battery', battery_box(), pivot=BATTERY)
    pack.add('battery_strap', battery_strap(), pivot=BATTERY + (0, 0.17, 0), parent='slot:battery')
    for i, s in enumerate((-1, 1)):
        pack.add(f'bolt:battery_strap_{i + 1}', nutted(0.0068), at=BATTERY + (s * 0.1275, 0.1738, 0.0), aim='y', parent='slot:battery')
    pack.grip('battery', BATTERY + (0, 0.17, 0), aim='-y', up='-z', parent='slot:battery')
    pack.sound('battery', BATTERY + (0, 0.1, 0))

    pole = e1.STARTER_POLE + ENGINE_AT
    ways = {'pos': (-62, [(0.300, 0.812, -0.921), (0.255, 0.780, -0.925), (0.222, 0.690, -0.905), (0.185, 0.590, -0.892), (0.150, 0.535, -0.935),
                          (0.112, 0.512, -1.02), pole + (0.0, 0.034, -0.012), pole + (0, 0.012, -0.0165)], 0.0068),
            'neg': (52, [(0.545, 0.810, -0.927), (0.566, 0.786, -0.957), (0.571, 0.745, -0.985), (0.5745, 0.716, -1.0)], 0.0062)}
    body = clamp()
    for id, (turn, points, r) in ways.items():
        at = POSTS[id] + (0, -0.0008, 0)
        shape = body.copy().turn(y=turn)
        if id == 'pos':                                                                         # furred, but it holds
            fur = crust(circle(0.0145, 130, 330).move(0, 0.0185, 0), 0.0042, 4).material('plaster', 'plaster_green', clean=True)
            shape = join(shape, fur)
        pack.add(f'slot:clamp_{id}', shape, at=at)
        way = vec(np.sin(np.radians(turn + 90)), 0, np.cos(np.radians(turn + 90)))
        side = Shape(vec(0.0098, 0.0108, 0.0205)[None], [], []).turn(y=turn).v[0]
        pack.add(f'bolt:clamp_{id}_nut', nutted(0.0062), at=at + side, aim=way, parent=f'slot:clamp_{id}')
        pack.grip(f'clamp_{id}', at + (0, 0.02, 0), aim='-y', up=-way, parent=f'slot:clamp_{id}')
        out = Shape(vec(0, 0.0105, -0.031)[None], [], []).turn(y=turn).v[0]
        line = spline([at + out * (0.6, 1, 0.6), at + out * (1.15, 1, 1.15), *points])
        cable_ = tube(line, r, sides=8, step=0.12, angle=20).material('rubber', 'black' if id == 'pos' else 'charcoal')
        eye = plate(lug((0, 0, 0.0105), (0.0, 0.019, 0.0062)), 0.0028, [disc(0.0045, 8)], edge=0, wobble=0).material('brass', 'copper')
        if id == 'pos':
            eye = eye.aim('-z', 'y').move(pole + (0, -0.0075, -0.0145))
        else:
            eye = join(eye.aim('-x', 'y').move(WALL - 0.0018, 0.695, -1.0), hexed(0.0075).aim('-x').move(WALL - 0.0045, 0.695, -1.0))
        pack.add(f'battery_cable_{id}', join(cable_, eye), pivot=at + out, parent='bay')


# --- bulkhead ----------------------------------------------------------------------------------------------------------------

BRAKE = vec(-0.405, 0.742, BULKHEAD)


def brake_master() -> Shape:
    """Cast iron, with two white pots on its back. Made pointing to +Y, its flange at y = 0."""
    b = lump(0.004, ('cast', 'iron'))
    b.add(slice_of(lug((-0.034, 0, 0.0125), (0.034, 0, 0.0125), (0, 0, 0.0245)), 0.011, 0.002))
    b.add(turned([(0.0225, 0.0), (0.0225, 0.03), (0.019, 0.036), (0.019, 0.118), (0.016, 0.124)], 0.001))
    for y in (0.052, 0.098):
        b.add(rod((0, y, 0), (0, y, -0.026), 0.0115, flat=True), r=0.004)                                 # -Z of it is up
        b.add(rod((0, y - 0.012, 0), (0.024, y - 0.012, 0.004), 0.0085, flat=True), r=0.004)
    b.cut(slab(0.2, 0.05, 0.2).move(0, -0.05, 0), r=0)
    return b.shape(440, detail=0.0022, uneven=0.0006)


def brake_pots() -> Shape:
    y = 0.0265
    outline = rounded([(-0.02, -0.056), (0.02, -0.056), (0.0235, 0.056), (-0.0235, 0.056)], 0.012, 2)
    body = _stack(outline, [(0.5, 0.0), (0.93, 0.004), (1.0, 0.012), (1.0, 0.04), (1.05, 0.0405), (1.05, 0.0445), (1.0, 0.045), (0.96, 0.05), (0.3, 0.052)])
    body.material('bakelite', 'chalk', where=lambda p, n: p[:, 1] >= 0.026).material('bakelite', 'beige', 0.1, where=lambda p, n: p[:, 1] < 0.026)
    caps = []
    for z in (-0.028, 0.027):
        cap = join(lathe([(0, 0.05), (0.0165, 0.05), (0.017, 0.053), (0.0165, 0.063), (0.014, 0.0655), (0, 0.0655)], sides=16, wobble=0),
                   circle_of(box(0.0016, 0.01, 0.003, r=0, wobble=0).move(0.0168, 0.0525, 0), 8, loose=0))
        caps.append(cap.move(0, 0, z).material('bakelite', 'bakelite_black'))
    return join(body, *caps).move(0, y, 0)


def _stack(outline, rows) -> Shape:
    """A moulded body: one outline at several (size, height)."""
    p = np.stack([np.stack([outline[:, 0] * k, np.full(len(outline), y), -outline[:, 1] * k], 1) for k, y in rows], 1)
    ids = np.arange(len(outline))
    return join(Shape.grid(p, True, False), Shape.from_faces(p[:, -1], [ids]), Shape.from_faces(p[:, 0], [ids[::-1]])).project().material('bakelite', 'chalk')


FUSE_AT = [-0.0545 + i * 0.0156 for i in range(8)]
BURNT = 5                                        # which of them it always is


def fuse_box() -> Shape:
    """Eight little torpedoes of white and red ceramic in a dark box, each with its bright strip of metal. The strip
    of the one that burns is a state. Made looking to +Y."""
    base = lump(0.002, ('bakelite', 'bakelite_black'))
    base.add(slab(0.142, 0.014, 0.05, 0.003), slab(0.168, 0.0045, 0.022, 0.002))
    base.cut(slab(0.128, 0.02, 0.040, 0.002).move(0, 0.0095, 0), r=0.001)
    parts = [base.shape(200, detail=0.0024, uneven=0.0002)]
    for i, x in enumerate(FUSE_AT):
        # Its ends stand against the springs: nobody sees whether they are closed.
        body = lathe([(0.0033, -0.0146), (0.0033, -0.0126), (0.0046, -0.0088), (0.0046, 0.0088), (0.0033, 0.0126), (0.0033, 0.0146)], sides=8, wobble=0).smooth(40)
        body.material('porcelain', 'red' if i in (1, 4, 6) else 'white').material('brass', 'copper', 0.2, where=lambda p, _: np.abs(p[:, 1]) > 0.0126)
        springs_ = [box(0.0066, 0.0125, 0.0012, r=0, wobble=0).move(x, 0.0075, s * 0.0150).material('brass', 'brass') for s in (-1, 1)]
        parts += [body.aim('z').move(x, 0.0150, 0), *springs_]
        if i != BURNT:
            parts.append(fuse_strip(x))
    return join(parts).wear(bare=0)


def fuse_strip(x: float, z0=-0.0138, z1=0.0138) -> Shape:
    """The metal along the outside of a torpedo that melts, or a piece of it."""
    line = [(-0.0138, 0.0186), (-0.0088, 0.0203), (0.0088, 0.0203), (0.0138, 0.0186)]
    zs = [z0, *[z for z, _ in line if z0 < z < z1], z1]
    ys = np.interp(zs, *np.array(line).T)
    rows = [[(x + s * 0.0015, y + h, z) for s, h in ((-1, -0.0006), (-1, 0.0004), (1, 0.0004), (1, -0.0006))] for z, y in zip(zs, ys)]
    return showing(Shape.grid(np.array(rows)), 'y').project().material('brass', 'brass', 0.35)


FUSES = vec(-0.045, 0.832, BULKHEAD - 0.0002)


def on_the_bulkhead(pack: Pack) -> None:
    shape = join(brake_master().aim('-z', 'y'), brake_pots().move(0, 0, -0.075)).move(BRAKE + (0, 0, -0.0015))
    pack.add('slot:brake_master', shape, pivot=BRAKE)
    for i, s in enumerate((-1, 1)):
        pack.add(f'bolt:brake_master_nut_{i + 1}', nutted(0.0085), at=BRAKE + (s * 0.034, 0, -0.0127), aim='-z', parent='slot:brake_master')
    pipes = []
    for i, z in enumerate((-0.040, -0.086)):
        a = BRAKE + (-0.024, -0.004, z - 0.0015)
        pipes.append(_union().aim('-x').move(a))
        line = path([a, a + (-0.03 - 0.012 * i, 0, 0), a + (-0.03 - 0.012 * i, -0.07 - 0.02 * i, 0.012),
                     (BRAKE[0] - 0.054 - 0.012 * i, 0.58, BULKHEAD - 0.031), (BRAKE[0] - 0.054 - 0.012 * i, 0.365, BULKHEAD - 0.031)], 0.014)
        pipes.append(tube(line, 0.0034, sides=5, step=0.2, angle=26).material('brass', 'copper'))
    pack.add('brake_pipes', join(pipes), pivot=BRAKE, parent='bay')

    at = FUSES
    pack.add('slot:fuse_box', fuse_box().aim('-z', 'y').move(at), pivot=at)
    state(pack, 'new', 'fuse_box', fuse_strip(FUSE_AT[BURNT]).aim('-z', 'y').move(at))
    for i, s in enumerate((-1, 1)):
        pack.add(f'bolt:fuse_box_screw_{i + 1}', slotted(0.0058, 0.008), at=at + (s * 0.0775, 0, -0.0046), aim='-z', parent='slot:fuse_box')

    a, b = e1.EARTH + ENGINE_AT, EARTHED
    braid = _braid(earth_line())
    ends = [plate(lug((0, 0, 0.0115), (0, 0.012, 0.0095)), 0.0028, [disc(0.0048, 8)], edge=0, wobble=0) for _ in range(2)]
    ends = [ends[0].turn(y=140).aim('z', 'y').move(a + (0, 0, -0.0004)), ends[1].turn(y=-150).aim('-z', 'y').move(b + (0, 0, 0.0002))]
    pack.add('slot:earth_strap', join(braid, *[e.material('brass', 'copper') for e in ends]), pivot=a)
    pack.add('bolt:earth_engine', hexed(0.0085, 0.012), at=a + (0, 0, 0.0024), aim='z', parent='slot:earth_strap')
    pack.add('bolt:earth_body', hexed(0.0085, 0.012), at=b + (0, 0, -0.0026), aim='-z', parent='slot:earth_strap')
    pack.patch('earth_strap', 'link', a + (0, 0, 0.004), aim='z', parent='slot:earth_strap', to=b - a)

    cables(pack)
    pack.sound('bulkhead', (0.0, 0.80, BULKHEAD))


EARTHED = vec(-0.165, 0.722, BULKHEAD)


def earth_line() -> Curve:
    a, b = e1.EARTH + ENGINE_AT, EARTHED
    return spline([a + (0, 0, 0.0025), a + (-0.006, 0.010, 0.007), a + (-0.028, 0.002, 0.060), b + (0.054, -0.052, -0.066), b + (0.010, -0.010, -0.011), b + (0, 0, -0.0028)])


def _union() -> Shape:
    return prism(six(0.0135), [(1, -0.004), (1, 0.008), (0.6, 0.0095)]).project().material('brass', 'brass')


def _braid(line: Curve) -> Shape:
    """Flat woven copper: strands that cross over a flat core. It lies flat on whatever it is bolted to."""
    n = 30
    t = np.linspace(0, 1, n)
    pos, ahead = line.at(t), line.tangent(t)
    k = np.clip(np.minimum(t, 1 - t) / 0.3, 0, 1)[:, None]
    up = vec(0, 0, 1) * (1 - k) + vec(0, 1, 0) * k
    up = unit(up - ahead * (up * ahead).sum(1)[:, None])
    side = np.cross(ahead, up)
    core = Shape.grid(np.stack([pos + side * a + up * b for a, b in ((-0.007, -0.001), (0.007, -0.001), (0.007, 0.001), (-0.007, 0.001))], 1), False, True)
    if (core.face_normals() * (core.face_centres() - np.repeat((pos[1:] + pos[:-1]) / 2, 4, 0))).sum() < 0:
        core._turn_inside_out()
    ends = [Shape.from_faces(core.v[i:i + 4], [[0, 1, 2, 3]]) for i in (0, len(core.v) - 4)]
    for end, out in zip(ends, (-ahead[0], ahead[-1])):
        if end.face_normals()[0] @ out < 0:
            end._turn_inside_out()
    parts = [join(core, *ends).project().material('brass', 'copper', -0.4)]
    for i in range(4):
        way, phase = (1 if i % 2 else -1), i // 2 / 2
        s = np.abs(((np.arange(n) / 5 * way + phase) % 1) * 2 - 1) * 2 - 1
        parts.append(tube(Curve(pos + side * (s * 0.0066)[:, None] + up * way * 0.0011), 0.0018, sides=3, step=1, angle=60).material('brass', 'copper', -0.1))
    return join(parts)


def cables(pack: Pack) -> None:
    """Choke and throttle, each in its sheath from the bulkhead to the carburettor."""
    for id, hole, end, bend in (('throttle_cable', vec(-0.262, 0.800, BULKHEAD), e1.THROTTLE_AT + ENGINE_AT,
                                 [(-0.268, 0.792, -0.84), (-0.262, 0.758, -1.02)]),
                                ('choke_cable', vec(-0.215, 0.838, BULKHEAD), e1.CHOKE_AT + ENGINE_AT, [(-0.212, 0.822, -0.86), (-0.236, 0.782, -1.02)])):
        stop = e1.CABLE_STOP[id] + ENGINE_AT
        line = spline([hole + (0, 0, 0.012), hole + (0, 0, -0.03), *bend, stop + (0, 0, 0.03), stop])
        sheath = tube(line, 0.0043, sides=6, step=0.12, angle=20).material('rubber', 'oil_black' if id[0] == 't' else 'grey_dark')
        wire = bar(stop, end, 0.0012, 5).material('steel', 'steel')
        ferrule = bar(stop + (0, 0, 0.012), stop + (0, 0, -0.006), 0.0055, 8).material('steel', 'zinc')
        block_ = bar(end + (-0.005, 0, 0), end + (0.0035, 0, 0), 0.0042, 8).material('brass', 'brass')
        rubber = lathe([(0.0045, 0), (0.0135, 0.0), (0.0115, 0.006), (0.0045, 0.008)], sides=10,
                       wobble=0).smooth(60).aim('-z').move(hole + (0, 0, -0.0002)).material('rubber', 'rubber')
        pack.add(f'slot:{id}', join(sheath, wire, ferrule, block_, rubber), pivot=stop)
        pack.patch(id, 'link', line.at(0.55), aim=line.tangent(0.55), parent=f'slot:{id}', to=end - line.at(0.55))


# --- along the wings ------------------------------------------------------------------------------------------------------------

COIL, COIL_WAY = vec(-WALL + 0.037, 0.655, -1.395), unit(vec(0.10, 1.0, 0.16))


def coil() -> Shape:
    """Oil-filled tin with a bakelite hat, in a ring that is screwed to the wing. Round its own axis."""
    can = lathe([(0, 0), (0.021, 0), (0.0245, 0.004), (0.0245, 0.094), (0.0262, 0.097), (0.0262, 0.101), (0.024, 0.103)], sides=20,
                wobble=0.0003).smooth(50).material('sheet', 'aluminium')
    hat = lathe([(0.0243, 0.099), (0.0235, 0.107), (0.0195, 0.112), (0.0105, 0.115), (0.0088, 0.132), (0.0056, 0.132), (0.0056, 0.12), (0, 0.12)], sides=16,
                wobble=0).smooth(40).material('bakelite', 'bakelite_brown', 0.2)
    band = lathe([(0.0247, 0.026), (0.0263, 0.026), (0.0263, 0.054), (0.0247, 0.054)], sides=20, wobble=0).material('steel', 'zinc')
    label = coil_label(0.0247)
    poles = [join(stud(0.0045, 0.0125), nutted(0.0045, 'brass', washer=False).move(0, 0.0025,
                                                                                   0)).move(s * 0.0155, 0.1115, 0).material('brass', 'brass').turn(y=48)
             for s in (-1, 1)]
    return join(can, hat, band, label, *poles)


def coil_label(r: float) -> Shape:
    return wrap(join(plate(rect(0.05, 0.028, 0.002), 0.0004, step=0.008, edge=0, wobble=0).material('paper', 'yellow'),
                     printed('BOBİN', 0.009).dense(0.01).move(0, 0.0007, 0)), r).move(0, 0.075, 0).turn(y=118)


def coil_bracket() -> Shape:
    foot = plate(rounded(rect(0.076, 0.026, 0), 0.005, 2), 0.0026, edge=0, wobble=0)
    return foot.aim('x', 'y')


def washer_bottle() -> Shape:
    """Milky plastic, half full of blue. Standing on y = 0."""
    outline = rounded([(-0.052, -0.036), (0.052, -0.036), (0.056, 0.036), (-0.056, 0.036)], 0.016, 2)
    body = _stack(outline, [(0.86, 0.0), (0.97, 0.005), (1.0, 0.014), (1.0, 0.05), (0.965, 0.054), (0.965, 0.066), (1.0, 0.07), (1.0, 0.074), (1.0, 0.116),
                            (0.97, 0.132), (0.72, 0.147), (0.42, 0.152)])
    body.material('bakelite', 'blue_pale', 0.2, where=lambda p, n: p[:, 1] < 0.072)
    neck = lathe([(0.02, 0.148), (0.0195, 0.164), (0, 0.164)], sides=18, wobble=0).material('bakelite', 'chalk')
    cap = join(lathe([(0, 0.158), (0.0245, 0.158), (0.025, 0.161), (0.0245, 0.173), (0.022, 0.176), (0, 0.176)], sides=16, wobble=0),
               circle_of(box(0.002, 0.0125, 0.0036, r=0, wobble=0).move(0.0245, 0.1595, 0), 12, loose=0)).material('bakelite', 'sanayi_blue')
    return join(body, neck, cap)


def horn() -> Shape:
    """Two pressed plates and a snail. Round its axis, sounding to +Y."""
    back = lathe([(0, -0.024), (0.013, -0.024), (0.015, -0.016), (0.04, -0.009), (0.047, -0.001), (0.047, 0.003)], sides=18, wobble=0.0004).smooth(50)
    front = lathe([(0.047, 0.001), (0.047, 0.0045), (0.041, 0.006), (0.034, 0.013), (0.024, 0.013), (0.02, 0.006), (0.012, 0.0055), (0.01, 0.0105),
                   (0, 0.011)], sides=18, wobble=0.0004).smooth(50)
    screws = [hexed(0.0042, washer=False).move(0.0435, 0.0052, 0).turn(y=a) for a in range(20, 380, 120)]
    post = join(nutted(0.008), stud(0.008, 0.013).material('steel', 'zinc')).turn(x=180).move(0, -0.0262, 0)
    pins = [box(0.006, 0.012, 0.0012, r=0, wobble=0).move(x, -0.026, 0.018).material('brass', 'brass') for x in (-0.006, 0.006)]
    return join(join(back, front).material('paint', 'oil_black', 0.2), *screws, post, *pins)


def on_the_wings(pack: Pack) -> None:
    shape = coil().aim(COIL_WAY).move(COIL)
    middle = COIL + COIL_WAY * 0.04
    foot = coil_bracket().move(-WALL + 0.0002, middle[1], middle[2])
    neck = bar((-WALL + 0.001, middle[1], middle[2]), middle + (-0.02, 0, 0), 0.009, 8).material('steel', 'zinc')
    pack.add('slot:coil', join(shape, foot.material('steel', 'zinc'), neck), pivot=middle)
    for i, s in enumerate((-1, 1)):
        pack.add(f'bolt:coil_nut_{i + 1}', nutted(0.0062), at=(-WALL + 0.0028, middle[1], middle[2] - s * 0.03), aim='x', parent='slot:coil')
    a = COIL + COIL_WAY * 0.13
    top, way = e1.tower()
    top = top + ENGINE_AT
    line = spline([a, a + COIL_WAY * 0.022, a + COIL_WAY * 0.045 + (0.03, 0, 0.004), (-0.43, 0.795, -1.35), (-0.315, 0.752, -1.33),
                   top + way * 0.046 + (-0.012, 0.004, 0), top + way * 0.02, top + way * 0.004])
    wire = tube(line, 0.0045, sides=8, step=0.0095, angle=180).smooth(80).material('rubber', e1.LEAD)
    hoods = [e1.sleeve([(0, 0.008), (0.0086, 0.008), (0.0094, -0.010), (0.0103, -0.010), (0.0103, 0.006), (0.0074, 0.014), (0.0055, 0.024),
                        (0.0045, 0.0245)]).aim(w).move(p).material('rubber', 'rubber') for p, w in ((a, COIL_WAY), (top, way))]
    pack.add('slot:coil_lead', join(wire, *hoods), pivot=top)
    pack.patch('coil_lead', 'tube', line.at(0.5), line.tangent(0.5), parent='slot:coil_lead', r=0.0045, length=0.06)

    foot = vec(WALL - 0.047, 0.585, -1.635)
    pack.add('slot:washer_bottle', washer_bottle().turn(y=90).move(foot), pivot=foot)
    pack.add('washer_bracket', _hoop(foot), pivot=foot, parent='bay')
    pack.add('bolt:washer_screw', slotted(0.006, 0.01), at=(WALL - 0.0030, foot[1] + 0.06, foot[2] + 0.0668), aim='-x', parent='slot:washer_bottle')

    at, way = vec(-0.425, 0.60, -1.690), unit(vec(0.15, -0.35, 1.0))
    root, high = at - way * 0.0255, vec(-0.425, 0.712, FRONT + 0.0034)
    strap_ = sweep(rect(0.0195, 0.003, 0), path([root - (0, 0.012, 0.0042), root + (0, 0.034, 0.012), (-0.425, 0.688, high[2]), (-0.425, 0.728, high[2])],
                                                0.008), up='x', step=0.3, angle=25).material('steel', 'zinc')
    pack.add('slot:horn', join(horn().aim(way, 'y').move(at), strap_), pivot=at)
    pack.add('bolt:horn_bolt', hexed(0.0085, 0.0055), at=high + (0, 0, 0.0016), aim='z', parent='slot:horn')
    pack.sound('horn', at)


def _hoop(foot) -> Shape:
    """Bent wire the washer bottle stands in."""
    x0, x1, z0, z1 = foot[0] - 0.0395, WALL - 0.002, foot[2] - 0.0595, foot[2] + 0.0595
    rings = []
    for y in (foot[1] + 0.06, foot[1] - 0.003):
        rings.append(tube(path([(x1, y, z0 - 0.004), (x0, y, z0), (x0, y, z1), (x1, y, z1 + 0.004)], 0.014), 0.0026, sides=5, step=0.3, angle=40))
    rings += [bar((x0 + 0.002, foot[1] - 0.003, z), (x0 + 0.002, foot[1] + 0.06, z), 0.0024, 5) for z in (foot[2] - 0.03, foot[2] + 0.03)]
    rings += [bar((x0, foot[1] - 0.0035, z), (x1, foot[1] - 0.0035, z), 0.0024, 5) for z in (foot[2] - 0.03, foot[2] + 0.03)]
    return join(rings).material('steel', 'zinc')


# --- electrics --------------------------------------------------------------------------------------------------------------------

def wire(points, r: float, colour: str, sides=6, step=0.09, angle=11.0) -> Shape:
    return tube(spline(points), r, sides=sides, step=step, angle=angle).smooth(80).material('rubber', colour)


def strap(at, along, out, r: float) -> Shape:
    """A tin clip that holds a loom to the body, with its screw."""
    band = lathe([(r + 0.0012, 0), (r + 0.0012, 0.013)], sides=9, wobble=0).move(0, -0.0065, 0).aim(along).move(at)
    side = unit(np.cross(unit(vec(along)), vec(out)))
    foot = vec(at) + side * (r + 0.009) - vec(out) * (r + 0.0006)
    tab = box(0.013, 0.0016, 0.020, r=0, wobble=0).aim(out, side).move(foot - vec(out) * 0.0002)
    head = lathe([(0.0055, 0.0012), (0.0042, 0.0042), (0, 0.0046)], sides=7, wobble=0).aim(out).move(foot)
    return join(band, tab, head).material('steel', 'zinc')


def wiper_motor() -> Shape:
    at = vec(0.232, 0.838, BULKHEAD)
    can = lathe([(0, 0), (0.022, 0), (0.027, 0.004), (0.027, 0.07), (0.024, 0.074), (0, 0.0745)], sides=22,
                wobble=0).smooth(40).aim('x').move(at + (-0.004, 0.002, -0.034)).material(*DARK)
    case = lump(0.004, ALLOY).add(rod((0, 0, -0.004), (0, 0, -0.04), 0.031, flat=True), rod((0.02, 0.002, -0.034), (0.036, 0.002, -0.034), 0.0285, flat=True),
                                  rod((-0.01, 0, -0.04), (-0.01, 0, -0.046), 0.011, flat=True))
    case.add(*[rod((np.cos(a) * 0.038, np.sin(a) * 0.038, -0.002), (np.cos(a) * 0.038, np.sin(a) * 0.038, -0.013), 0.0095, flat=True)
               for a in np.radians((100, 220, 330))])
    case = case.shape(420, detail=0.0026, uneven=0.0004).move(at + (-0.03, 0, 0))
    screws = [hexed(0.0055, washer=False).aim('-z').move(at + (-0.03 + np.cos(a) * 0.038, np.sin(a) * 0.038, -0.013)) for a in np.radians((100, 220, 330))]
    return join(can, case, *screws)


def steering() -> Shape:
    """The shaft from the wheel, a rubber joint, and the box on the chassis leg."""
    a, b = vec(-0.300, 0.565, -0.735), vec(-0.300, 0.415, -0.995)
    way = unit(b - a)
    box_ = lump(0.006, ('cast', 'iron')).add(slab(0.056, 0.062, 0.085, 0.01).move(-0.300, 0.345, -1.055),
                                             rod(b - way * 0.004, b + way * 0.05, 0.021, flat=True),
                                             rod((-0.300, 0.40, -1.055), (-0.300, 0.414, -1.055), 0.024, flat=True)).shape(260, detail=0.0036, uneven=0.0008)
    joint = [lathe([(0.0, 0), (0.026, 0), (0.026, 0.009), (0, 0.009)], sides=14, wobble=0).aim(way).move(a + way * 0.19).material('rubber', 'rubber')]
    boot = lathe([(0.012, 0), (0.034, 0), (0.030, 0.008), (0.017, 0.016), (0.012, 0.018)], sides=14,
                 wobble=0).smooth(60).aim('-z').move(a[0], a[1] - 0.012, BULKHEAD - 0.0201).material('rubber', 'rubber')
    return join(bar(a, b, 0.0095, 10).material('steel', 'iron'), box_, boot, *joint)


def type_plate() -> Shape:
    tin = plate(rounded(rect(0.092, 0.046, 0), 0.004, 1), 0.0009, edge=0, wobble=0).material('sheet', 'aluminium')
    words = [printed('LODOS', 0.011, 'slab', 'sanayi_blue').move(-0.0155, 0.0012, -0.0125), printed('KEKLİK 1300', 0.0085).move(-0.008, 0.0012, 0.003),
             printed('ŞASİ', 0.0065).move(-0.0283, 0.0012, 0.0155)]
    pins = [lathe([(0.0024, 0.0008), (0.0018, 0.002), (0, 0.0024)], sides=6, wobble=0).material('steel', 'zinc').move(x, 0, z) for x in (-0.042, 0.042)
            for z in (-0.019, 0.019)]
    return join(tin, *words, *pins)


def wiring(pack: Pack) -> None:
    """One loom across the bulkhead and along the driver's wing to the lamps, with its branches."""
    r, back, side = 0.0072, BULKHEAD - 0.0085, -WALL + 0.0115
    trunk = [(0.255, 0.862, back - 0.012), (0.215, 0.879, back), (0.08, 0.880, back), (-0.16, 0.879, back), (-0.36, 0.880, back),
             (-0.50, 0.876, back - 0.003), (-0.558, 0.856, -0.775), (side, 0.815, -0.86),
             (side, 0.800, -1.02), (side, 0.802, -1.22), (side, 0.804, -1.40), (side, 0.782, -1.54), (side + 0.004, 0.735, -1.655), (-0.545, 0.690, -1.735),
             (-0.530, 0.672, FRONT + 0.001)]
    parts = [wire(trunk, r, 'black', sides=9)]
    parts += [strap(p, a, o, r) for p, a, o in (((0.13, 0.880, back), (-1, 0, 0), (0, 0, -1)), ((-0.32, 0.8802, back), (-1, 0, 0), (0, 0, -1)),
                                                ((side, 0.800, -0.985), (0, 0, -1), (1, 0, 0)), ((side, 0.8035, -1.30), (0, 0, -1), (1, 0, 0)),
                                                ((side, 0.773, -1.573), (0, -0.35, -1), (1, 0, 0)))]
    parts.append(lathe([(0.006, 0), (0.0155, 0.0), (0.0135, 0.006), (0.007, 0.0085)], sides=12,
                       wobble=0).smooth(60).aim('z').move(-0.530, 0.672, FRONT + 0.0004).material('rubber', 'rubber'))

    # out of the fuse box, into the loom
    for i, colour in enumerate(('red', 'wire_yellow', 'wire_blue', 'wire_green', 'white')):
        x, k = FUSES[0] - 0.0545 + (i * 1.4 + 0.3) * 0.0156, i * 0.0042
        parts.append(wire([(x, 0.811, BULKHEAD - 0.012), (x - 0.002, 0.797 - k * 0.6, BULKHEAD - 0.013), (-0.105 - k * 0.5, 0.787 - k, BULKHEAD - 0.006),
                           (-0.137 - k, 0.800, BULKHEAD - 0.005), (-0.148 - k, 0.852, BULKHEAD - 0.005), (-0.165 - k, 0.878, back)], 0.0021, colour))

    poles = coil_poles()
    parts.append(wire([poles[0], poles[0] + (0.0, 0.010, 0.0), (-0.558, 0.804, -1.372), (side + 0.004, 0.802, -1.33)], 0.0021, 'red'))
    low = e1.CONDENSER + ENGINE_AT
    parts.append(wire([poles[1], poles[1] + (0.004, 0.012, 0.002), (-0.47, 0.783, -1.375), (-0.40, 0.752, -1.345), (-0.315, 0.700, -1.318),
                       low + (-0.055, 0.052, 0.0), low + (-0.012, 0.022, 0.001), low], 0.0021, 'wire_green'))

    pole = e1.ALT_POLE + ENGINE_AT
    parts.append(wire([(side + 0.001, 0.788, -1.49), (side - 0.001, 0.745, -1.485), (side + 0.001, 0.60, -1.482), (-0.540, 0.529, -1.482),
                       (-0.462, 0.510, -1.480), (-0.420, 0.404, -1.478), (-0.375, 0.3675, -1.462), (-0.315, 0.392, -1.43), (-0.235, 0.470, -1.375),
                       (pole[0] - 0.014, pole[1] - 0.012, pole[2] + 0.030), pole + (0, 0, 0.004)], 0.0046, 'black', 8))
    parts.append(strap((side + 0.0002, 0.655, -1.4825), (0, 1, 0), (1, 0, 0), 0.0046))
    sensor = e1.SENSOR_PLUG + ENGINE_AT
    parts.append(wire([(-0.125, 0.874, back), (-0.118, 0.852, BULKHEAD - 0.018), (-0.098, 0.775, -0.80), (-0.084, 0.706, -0.952), (-0.0785, 0.7005, -1.03),
                       (-0.079, 0.7005, -1.22), sensor + (0, 0.001, 0.030), sensor + (0, 0, 0.012)], 0.0021, 'wire_yellow'))
    parts.append(bar(sensor + (0, 0, 0.0004), sensor + (0, 0, 0.0145), 0.0050, 8).material('bakelite', 'grey_cool'))
    pack.add('loom', join(parts), parent='bay')
    pack.add('wiper_motor', wiper_motor(), pivot=(0.202, 0.838, BULKHEAD), parent='bay')
    pack.add('steering_box', steering(), pivot=(-0.300, 0.36, -1.055), parent='bay')
    tin = pack.add('type_plate', None, turn=(0, 180, -1.1), at=(0.285, SLAM - 0.0012, -1.7735), parent='bay')
    tin.add('type_plate_tin', type_plate())
    # Every car has its own. The game sets it with the digits of `plates`, from this point to the right.
    tin.add('type_plate_number', None, at=(-0.0187, 0.0012, 0.0155))


def coil_poles() -> list:
    """Where the two thin wires go on."""
    return [Shape(vec(s * 0.0155, 0.123, 0)[None], [], []).turn(y=48).aim(COIL_WAY).move(COIL).v[0] for s in (-1, 1)]


# --- what has gone wrong --------------------------------------------------------------------------------------------------------------

SOOT, LIME, PALE = ('plaster', 'soot', -0.8), ('plaster', 'chalk', -0.4), ('plaster', 'white', -0.6)
FUR = ('plaster', 'plaster_green', -0.4)
TAR = ('resin', 'oil_black', 0.5)


def states(pack: Pack) -> None:
    """Children `is:<what>:<slot>`, as in `engines/e1_states.py`; these belong to the parts of the car."""
    state(pack, 'broken', 'coil', sick_coil())
    state(pack, 'broken', 'earth_strap', frayed())
    state(pack, 'corroded', 'earth_strap', *verdigris(fitted(pack, 'earth_strap')))
    core = fitted(pack, 'radiator')
    state(pack, 'broken', 'radiator', *leaking_core(core))
    state(pack, 'clogged', 'radiator', clogged_core(core))
    state(pack, 'soldered', 'radiator', *soldered(core))
    state(pack, 'broken', 'battery', *cracked_battery(fitted(pack, 'battery')))
    state(pack, 'broken', 'fuse_box', *burnt_fuse(fitted(pack, 'fuse_box')))


def state_pair(shape: Shape, stain: Shape) -> tuple:
    """What `state` wants after the slot: what lies on it, its name, and what has soaked in."""
    return shape, None, stain


def verdigris(strap_: Shape) -> tuple:
    """Copper goes green where water stays in it: at both lugs, up into the braid, and less and less towards the
    middle. In crumbs round the bolts, as a bloom between the strands."""
    line = earth_line()
    k = np.linspace(0, 1, 40)
    along = line.at(k)

    def green(p, n):
        t = k[((p[:, None] - along[None]) ** 2).sum(2).argmin(1)]
        end = np.minimum(t, 1 - t)
        return np.clip((1.05 - end / 0.30) * (1 + 0.55 * noise(p, 0.0045, 3, 2)) + 0.25 * noise(p, 0.012, 4), 0, 1)
    room = 0.03
    stain = soak(strap_, Stain(green, strap_.v.min(0) - room, strap_.v.max(0) + room), 0.0090, hue=('plaster_green', -0.8), much=1.15, dirt=0.25)
    parts = []
    for i, (ts, out, middle) in enumerate((((0.0, 0.05, 0.10, 0.16), 'z', e1.EARTH + ENGINE_AT), ((1.0, 0.94, 0.88, 0.80), '-z', EARTHED))):
        points = [line.at(t) for t in ts]
        ways = np.stack([direction(out), direction(out), unit(direction(out) + (0, 1, 0)), vec(0, 1, 0)])
        parts += [crumbs(strap_, points, ways, 0.0075, 120, 0.0011, (FUR, ('plaster', 'chalk', -0.6), FUR), seed=i, high=0.4),
                  crumbs(strap_, middle, out, 0.0115, 60, 0.0012, (FUR, FUR, ('plaster', 'chalk', -0.6)), seed=5 + i, high=0.4)]
    return state_pair(join(parts), stain)


def sick_coil() -> Shape:
    """It has boiled inside: the tin is blown up like a tired tyre, its seam open, and tar has come out under the hat
    and set on its way down."""
    line = [(0.0246, 0.056), (0.0262, 0.061), (0.0286, 0.069), (0.0293, 0.076), (0.0285, 0.084), (0.0262, 0.092), (0.0246, 0.096)]
    tin = lathe(line, sides=28, wobble=0.0004).smooth(60).material('sheet', 'aluminium', -0.2)
    skin = join(tin, lathe([(0.0246, 0.040), (0.0246, 0.056)], sides=28, wobble=0))
    a = np.radians(40)                                                     # towards whoever leans over the wing or the nose
    out = vec(np.cos(a), 0, -np.sin(a))
    side = vec(np.sin(a), 0, np.cos(a))
    parts = [tin, coil_label(0.0295), crack(tin, [out * 0.028 + side * d + (0, y, 0) for d, y in ((0.001, 0.0885), (-0.001, 0.078), (0.0015, 0.066), (0.0, 0.0605))], out, 0.0030,
                                            ('sheet', 'aluminium'), seed=2, high=0.5)]
    ooze = lathe([(0.0240, 0.0962), (0.0268, 0.0968), (0.0281, 0.0992), (0.0270, 0.1014), (0.0236, 0.1030)], sides=28, wobble=0.0009).smooth(60)
    parts.append(ooze.material(*TAR))
    for i, (d, low, wide) in enumerate(((-46, 0.081, 0.0036), (-28, 0.066, 0.0044), (-17, 0.086, 0.0030), (20, 0.090, 0.0032), (34, 0.073, 0.0042), (58, 0.084, 0.0034), (79, 0.069, 0.0040))):
        w = np.radians(40 + d)
        o = vec(np.cos(w), 0, -np.sin(w))
        parts.append(dribble(skin, [o * 0.027 + (0, y, 0) for y in (0.0985, 0.094, (0.094 + low) / 2, low)], o, wide, 0.0016, TAR, i, (1.7, 0.85), 1.5))
    return join(parts).aim(COIL_WAY).move(COIL)


def frayed() -> Shape:
    """The strap has worked itself to pieces beside the engine: most strands are gone, the rest are bent wires with burnt ends."""
    line = earth_line()
    rng = chance('frayed')
    lo, hi = 0.20, 0.30
    t = np.linspace(lo, hi, 5)
    pos, ahead = line.at(t), line.tangent(t)
    side = unit(np.cross(ahead, [0, 1, 0]))
    up = np.cross(side, ahead)
    around_ = [(-0.0085, -0.0024), (0.0085, -0.0024), (0.0085, 0.0024), (-0.0085, 0.0024)]
    gap = Shape.grid(np.stack([pos + side * a + up * b for a, b in around_], 1), False, True)
    if (gap.face_normals() * (gap.face_centres() - np.repeat((pos[1:] + pos[:-1]) / 2, 4, 0))).sum() < 0:
        gap._turn_inside_out()
    parts = [gap.project().material('rubber', 'black', -0.8, clean=True)]
    for i in range(36):
        s = -1 if i % 2 else 1
        at = line.at(lo if s < 0 else hi)
        d, across = line.tangent(lo if s < 0 else hi) * -s, side[0] * rng.uniform(-0.0075, 0.0075)
        long = rng.uniform(0.014, 0.044)
        away = unit(across * rng.uniform(0.2, 1.4) / 0.0075 + up[0] * rng.uniform(-0.5, 1.3) + d * 1.2)
        p = [at - d * 0.004 + across, at + d * 0.003 + across, at + across + away * long * 0.6, at + across * 1.3 + away * long + vec(0, rng.uniform(-0.007, 0.004), 0)]
        strand = tube(spline(p), 0.00085, sides=4, step=0.25, angle=25).material('brass', 'copper', 0.1)
        strand.material('steel', 'soot', clean=True, where=lambda q, _, e=p[-1]: np.linalg.norm(q - e, axis=1) < 0.0045)
        parts.append(strand)
    for d in (-0.0052, 0.0061):                                            # these two still carry everything
        parts.append(tube(spline([line.at(q) + side[0] * d + up[0] * (0.003 + 0.002 * (q == t[2])) for q in (lo - 0.01, t[2], hi + 0.01)]), 0.0009, sides=4, step=0.2,
                          angle=25).material('brass', 'copper', 0.2))
    for q in (lo - 0.022, hi + 0.022):
        parts.append(crust(Curve(np.stack([line.at(q) + side[0] * k + up[0] * 0.0022 for k in (-0.006, 0.006)])), 0.0013, 5).material(*SOOT, clean=True))
    return join(parts)


CORE_BACK, CORE_FRONT = RADIATOR + 0.0222, RADIATOR - 0.0222


def leaking_core(core: Shape) -> tuple:
    """A pinhole. Hot water has come through it for a season and dried on the fins: thickest at the hole, where it
    still weeps rust, and thinner and thinner down to the lower tank."""
    x, y = -0.062, 0.548
    parts, stains = [], []
    for z, way, s in ((CORE_BACK - 0.001, 'z', 1), (CORE_FRONT + 0.001, '-z', -1)):
        at = vec(x, y, z)
        wet = spread(at, 0.033, seed=2, rough=0.4, core=0.45)
        for i, (dx, low, wide) in enumerate(((-0.013, 0.415, 0.017), (0.001, 0.362, 0.026), (0.014, 0.450, 0.014))):
            wet = wet + ran([at + (dx * 0.4, 0, 0), at + (dx, -0.04, 0), (x + dx * 1.3, (y + low) / 2, z), (x + dx * 1.1, low, z)], wide, None, (1.0, 0.8), i, 0.35, 0.6)
        seen = (0, 1, s)
        if s > 0:                                                          # behind the grille nobody sees more than the crumbs
            stains.append(soak(core, wet, 0.0200, hue=('plaster_green', -0.8), much=1.5, facing=seen))
        stains.append(soak(core, spread(at - (0, 0.004, 0), 0.0135, seed=4, stretch=1.8, along='y', core=0.3), 0.0080, 0.0005, hue=('rust', -0.6), much=1.0, facing=seen))
        many = 0.85 if s > 0 else 0.2
        parts += [crumbs(core, at, way, 0.0145, int(190 * many), 0.0046, (LIME, LIME, PALE, FUR), '-y', 0.030, 1, 0.55, 1.0),
                  crumbs(core, [at + (0, -0.015, 0), at + (0.001, -0.10, 0)], way, 0.0105, int(210 * many), 0.0036, (LIME, FUR, LIME), '-y', 0.075, 2, 0.45),
                  crumbs(core, [at + (-0.008, -0.01, 0), at + (-0.013, -0.05, 0)], way, 0.0075, int(90 * many), 0.0030, (LIME, FUR), '-y', 0.060, 3, 0.45),
                  crumbs(core, at - (0, 0.002, 0), way, 0.0055, int(40 * many), 0.0024, (('rust', 'rust'), ('rust', 'rust_light'), LIME), '-y', 0.006, 4, 0.7)]
    return state_pair(join(parts), join(stains))


def clogged_core(core: Shape) -> Shape:
    """Fins laid flat by a hose somebody meant well with, and what ten summers have blown in between the others: dust,
    the wool of poplars, flies, a few leaves. It is densest where the fan pulls."""
    parts = []
    rng = chance('clogged')
    for x, y, w, h in ((0.098, 0.565, 0.034, 0.030), (0.062, 0.478, 0.045, 0.036), (-0.122, 0.585, 0.030, 0.022), (-0.035, 0.430, 0.040, 0.025)):
        for z, s in ((CORE_BACK, 1), (CORE_FRONT, -1)):
            for i in range(int(h / 0.0052)):                                 # each fin leans on the next like fallen dominoes
                a = plate(rounded(rect(w * rng.uniform(1.4, 1.9), 0.0068, 0), 0.002, 1), 0.0006, edge=0, wobble=0).aim('z' if s > 0 else '-z', 'y').turn(x=-s * 9, z=rng.normal(0, 1.4))
                parts.append(a.move(x + rng.uniform(-0.004, 0.004), y - h / 2 + i * 0.0052, z + s * 0.0006).material('sheet', 'iron', -0.2))
    lint = (('felt', 'wool_grey'), ('felt', 'concrete_dark'), ('plaster', 'concrete_dark', -0.7), ('felt', 'grey_dark'))
    # Packed cell by cell, from tube to tube and from fin to fin, some to the brim and some half.
    x, y = np.meshgrid(-0.169 + np.arange(14) * 0.026, 0.3696 + np.arange(26) * 0.0102)
    cells = np.stack([x.ravel(), y.ravel(), np.full(x.size, CORE_BACK)], 1)
    full = 1.30 - np.hypot((cells[:, 0] + 0.02) / 0.165, (cells[:, 1] - 0.500) / 0.120) + 0.55 * noise(cells, 0.05, 5, 2)
    for cell, much in zip(cells[full > 0.30], full[full > 0.30]):
        deep = np.clip(0.0075 - 0.0060 * much, 0.0006, 0.0075) + rng.uniform(0, 0.0022, (3, 3))
        deep[[0, 2]] += 0.0016
        parts.append(showing(Shape.grid(np.stack([cell + (dx, dy, 0) for dy in (-0.0046, 0, 0.0046) for dx in (-0.0099, rng.uniform(-0.004, 0.004), 0.0099)]).reshape(3, 3, 3) - deep[..., None] * (0, 0, 1)),
                             'z').smooth(70).project(seed=int(much * 99)).material(*lint[rng.choice(4, p=(0.34, 0.30, 0.20, 0.16))], clean=True))
    for i in range(12):
        a, r = rng.uniform(0, 2 * np.pi), 0.145 * rng.uniform(0, 1) ** 0.7
        at = vec(np.clip(-0.01 + np.cos(a) * r * 1.15, -0.175, 0.175), np.clip(0.505 + np.sin(a) * r, 0.372, 0.630), 0)
        for z, way, many in ((CORE_BACK, 'z', 14), (CORE_FRONT, '-z', 4)):
            wide = rng.uniform(0.022, 0.050)
            parts.append(crumbs(core, [at + (-wide, rng.uniform(-0.004, 0.004), z), at + (0, 0, z), at + (wide, rng.uniform(-0.004, 0.004), z)], way, 0.0095, many, 0.0088, lint,
                                '-y', 0.006, 30 + i, 0.30, 1.0))
    leaf = plate(rounded([(-0.016, 0), (-0.006, -0.008), (0.012, -0.004), (0.018, 0.001), (0.005, 0.0075)], 0.002, 1), 0.0006, edge=0, wobble=0).material('paper', 'oak')
    parts += [leaf.copy().turn(y=t).aim('-z', 'y').move(x, y, CORE_FRONT - 0.002) for t, x, y in ((20, -0.10, 0.50), (140, 0.03, 0.40), (250, 0.13, 0.545))]
    parts += [leaf.copy().scale(0.8).turn(y=t, x=r).aim('z', 'y').move(x, y, CORE_BACK + 0.001) for t, r, x, y in ((35, 12, -0.085, 0.455), (200, -8, 0.030, 0.585))]
    return join(parts)


def soldered(core: Shape) -> tuple:
    """Somebody could solder: a brass patch on the shoulder of the tank and three dead tubes, drowned in tin."""
    tin = ('sheet', 'chrome', 0.3)
    board = box(0.40, 0.29, 0.0444, r=0, wobble=0).move(0, 0.354, RADIATOR)
    high, low = vec(0.062, 0.688, RADIATOR + 0.030), vec(0.036, 0.470, CORE_BACK)
    p, _ = laid(core, high[None], 'z', 0.0)
    parts = [blot(core, high, 'z', 0.0290, tin, 2, 0.0014, 24, 0.09, (1.1, 0.68), 'y'),
             plate(rounded(rect(0.046, 0.026, 0), 0.004, 2), 0.0014, edge=0, wobble=0).aim('z', 'y').move(p[0] + (0, 0, 0.0008)).material('brass', 'brass', 0.2),
             blot(board, low, 'z', 0.0235, tin, 5, 0.0030, 22, 0.17, up='y'), dribble(board, [low + (0.008, -0.014, 0), low + (0.010, -0.032, 0), low + (0.009, -0.047, 0)], 'z', 0.0075, 0.0026, tin, 6),
             dribble(board, [low + (-0.011, -0.012, 0), low + (-0.013, -0.028, 0)], 'z', 0.0060, 0.0022, tin, 7)]
    # The flux has burnt brown round it, and the paint with it.
    burnt = join(soak(core, spread(high, 0.043, seed=1, rough=0.25, core=0.55, along='x', stretch=1.3), 0.0100, hue=('bakelite_brown', -0.6), much=1.1),
                 soak(core, spread(low, 0.040, seed=2, rough=0.3, core=0.5), 0.0140, hue=('bakelite_brown', -0.6), much=1.1, facing=(0, 1, 1)))
    return state_pair(join(parts), burnt)


def cracked_battery(case: Shape) -> tuple:
    """Frozen once: a split from the lid down its front. Acid weeps out of it, runs down and dries at the foot."""
    front = -0.079
    p = [BATTERY + q for q in ((0.077, 0.143, front), (0.071, 0.112, front), (0.080, 0.083, front), (0.072, 0.052, front))]
    wet = ran([p[1], p[2], p[3], BATTERY + (0.074, 0.004, front)], 0.017, '-z', (0.5, 1.4), 1, 0.3, 0.12)
    wet = wet + ran([p[2] + (0.001, 0, 0), BATTERY + (0.084, 0.04, front), BATTERY + (0.085, 0.004, front)], 0.010, '-z', (0.7, 1.3), 2, 0.3, 0.2)
    # Beside the split and along the hem of the run it has dried to a pale bloom.
    dried = ran(p, 0.021, '-z', (0.9, 1.0), 5, 0.45, 0.1) + ran([p[3], BATTERY + (0.075, 0.004, front)], 0.026, '-z', (0.7, 1.0), 6, 0.5, 0.1)
    foot = [BATTERY + (0.058, 0.004, front - 0.003), BATTERY + (0.097, 0.004, front - 0.003)]
    salt = [crumbs(case, foot, '-z', 0.0075, 130, 0.0021, (PALE, LIME, PALE), 'y', 0.018, 1, 0.5), crumbs(case, [q - (0, 0, 0.001) for q in p], '-z', 0.0060, 170, 0.0014, (PALE, LIME, PALE), '-y', 0.016, 2, 0.35)]
    return state_pair(join(crack(case, p, '-z', 0.0030, ('bakelite', 'bakelite_black'), seed=3), *salt), join(soak(case, wet, 0.0065, hue=('grey_dark', 0.5), much=0.8, wet=0.95), soak(case, dried, 0.0065, 0.0004, hue=('grey_warm', -0.6), much=0.75)))


def burnt_fuse(whole: Shape) -> tuple:
    """The strip has melted through in the middle, and the ceramic and the box behind it are scorched brown."""
    x = FUSE_AT[BURNT]
    place = lambda shape: shape.aim('-z', 'y').move(FUSES)
    spot = lambda q: place(Shape(vec(q)[None], [], [])).v[0]
    parts = [fuse_strip(x, -0.0138, -0.0052), fuse_strip(x, 0.0058, 0.0138)]
    # Melted metal draws back into a rounded end.
    parts += [ball(0.0011, sides=7, wobble=0).scale(1.3, 0.7, 1).move(x + d, 0.0207, z).material('brass', 'brown', 0.0) for d, z in ((0.0003, -0.0050), (-0.0004, 0.0056))]
    scorch = soak(whole, spread(spot((x, 0.0185, 0.0)), 0.0125, seed=1, rough=0.35, core=0.10, along='y', stretch=1.7), 0.0034, hue=('bakelite_brown', -0.5), much=1.0, dirt=0.35)
    black = soak(whole, spread(spot((x, 0.0196, 0.0)), 0.0056, seed=2, rough=0.4, core=0.35), 0.0022, 0.0004, hue=('soot', -0.6), much=1.1)
    box_ = soak(whole, spread(spot((x, 0.0125, 0.023)), 0.017, seed=3, rough=0.35, core=0.2, along='x', stretch=1.4), 0.0056, 0.0003, hue=('brown', -0.7), much=0.95)
    return state_pair(place(join(parts)), join(scorch, black, box_))
