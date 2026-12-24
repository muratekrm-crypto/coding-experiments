"""Things to try the hands on, until the tools of 1.09 are there. The outlines and sizes are right, the rest is plain.

Every thing is made where a hand takes it: its `grip:` is the origin, +Y points out of the palm, −Z to the
knuckles, +X to the thumb of a right hand. Its skin touches the palm at the origin.
"""
import numpy as np

from hands.hand_first import spanner as ring_spanner
from hands.sculpt import CM, bead, egg, healed, limb, stroke
from lib import (Pack, Shape, ball, box, cylinder, hose, join, lathe, lump, nut, pipe, plate, rounded, spline, sweep, tube)
from lib.curves import disc, rect

PACK = 'hand_things'
LIMIT = 22_000


def build(pack: Pack) -> None:
    for name, make in THINGS.items():
        thing = make().wear()
        if thing.tris > 1600:
            thing = thing.simplify(1600 / thing.tris)
        node = pack.add(name, thing, touch=0, allow=('floating',))                      # they all lie in one place
        pack.grip(name, at=(0, 0, 0), aim='y', parent=node)
        if name == 'heavy':                                                           # the other hand comes from the other side
            pack.grip('heavy_left', at=(0, 12.9 * CM, 0), aim=(0, -1, 0), up=(0, 0, -1), parent=node)
    pack.finish(ground=None, grime=0.6, dust=0.2, reach=0.03)


def along(shape: Shape, axis='x') -> Shape:
    """Things are turned standing up; a hand takes them lying."""
    return shape.turn(z=-90) if axis == 'x' else shape.turn(x=-90)


def spanner() -> Shape:
    return ring_spanner().simplify(0.6).turn(x=90).move(0, 1.08 * CM, 0)


def ratchet() -> Shape:
    grip = along(lathe([(0.55, -7.2), (1.05, -6.8), (1.12, -4), (1.05, 0), (1.12, 3.2), (0.85, 4.2)], 0.1).scale(CM)).material('steel', 'steel')
    neck = tube(spline(np.array([(4, 0, 0), (6.5, 0, 0), (8.6, 0, 0)]) * CM), 0.6 * CM).material('chrome', 'chrome')
    head = cylinder(1.7 * CM, 2.4 * CM).turn(x=90).move(10 * CM, 0, -1.2 * CM).material('chrome', 'chrome')
    cap = cylinder(1.2 * CM, 0.3 * CM).turn(x=90).move(10 * CM, 0, 1.2 * CM).material('steel', 'iron')
    socket = cylinder(1.05 * CM, 2.6 * CM).turn(x=-90).move(10 * CM, 0, -1.1 * CM).material('chrome', 'steel')
    return join(grip, neck, head, cap, socket).move(0, 1.12 * CM, 0)


def screwdriver() -> Shape:
    a = np.arange(16) / 16 * 2 * np.pi
    rows = [(0.75, 0.0), (1.35, 0.5), (1.5, 2.2), (1.42, 5.0), (1.05, 6.6), (1.2, 7.6), (0.7, 8.3)]
    p = np.array([[(np.cos(t) * r * (1 - 0.06 * (i % 2) * (0 < k < 5)), z, np.sin(t) * r * (1 - 0.06 * (i % 2) * (0 < k < 5))) for i, t in enumerate(a)] for k, (r, z) in enumerate(rows)])
    handle = Shape.grid(p * CM, False, True).smooth(35)
    caps = Shape.from_faces(np.concatenate([p[0], p[-1]]) * CM, [np.arange(16), np.arange(16)[::-1] + 16])
    handle = _outwards(join(handle, caps)).material('bakelite', 'tomato')
    shaft = tube(spline(np.array([(0, 8, 0), (0, 14, 0), (0, 18.5, 0)]) * CM), 0.32 * CM).material('chrome', 'steel')
    return along(join(handle, shaft), 'z').move(0, 1.35 * CM, 1.6 * CM)


def pliers() -> Shape:
    parts = []
    for s in (-1, 1):
        line = spline(np.array([(-7.5, 2.5 + s * 2.45, 0), (-3.5, 2.5 + s * 2.15, 0), (1.5, 2.5 + s * 1.75, 0), (5.4, 2.5 + s * 0.8, 0), (7.6, 2.5 - s * 0.15, 0)]) * CM)
        parts.append(sweep(rounded(rect(1.0 * CM, 0.75 * CM, 0), 0.3 * CM, 2), line, up='z', step=0.012, size=lambda t: (1, 1)).material('vinyl', 'red'))
        jaw = spline(np.array([(7.2, 2.5 + s * 0.6, 0), (9.5, 2.5 + s * 0.75, 0), (12.0, 2.5 + s * 0.35, 0)]) * CM)
        parts.append(sweep(rect(0.8 * CM, 0.9 * CM), jaw, up='z', step=0.012, size=lambda t: (1 - 0.4 * t, 1 - 0.3 * t)).material('steel', 'iron'))
    parts.append(cylinder(1.3 * CM, 1.3 * CM).turn(x=90).move(7.4 * CM, 2.5 * CM, -0.65 * CM).material('steel', 'iron'))
    whole = join(parts)
    return whole.move(0, 0.42 * CM, 0)


def rod() -> Shape:
    """A screwdriver as long as a forearm. The wooden end has been held to an ear for forty years."""
    handle = along(lathe([(0.7, 0), (1.55, 0.4), (1.75, 2.0), (1.35, 4.5), (1.1, 6.6), (0.75, 7.4)], 0.15).scale(CM)).move(3.6 * CM, 0, 0).material('wood', 'walnut')
    shaft = tube(spline(np.array([(-26, 0, 0), (-10, 0, 0), (4, 0, 0)]) * CM), 0.42 * CM).material('steel', 'steel')
    return join(handle, shaft).move(0, 0.42 * CM, 0)


def lamp() -> Shape:
    grip = along(lathe([(0.8, -6.5), (1.5, -6), (1.62, -3), (1.5, 0), (1.62, 4), (2.0, 5.2), (1.6, 5.6)], 0.15).scale(CM)).material('rubber', 'rubber')
    bulb = ball(2.0 * CM).move(9.4 * CM, 0, 0).material('lens', 'cream')
    parts = [grip, bulb]
    for i in range(6):
        a = i / 6 * 2 * np.pi
        w = lambda x, r: (x, r * np.cos(a), r * np.sin(a))
        parts.append(tube(spline(np.array([w(5.2, 1.9), w(7.0, 3.1), w(10.5, 3.2), w(13.2, 1.5), w(13.8, 0.3)]) * CM), 0.16 * CM).material('steel', 'steel'))
    for x, r in ((7.4, 3.15), (10.4, 3.2)):
        parts.append(tube(spline(np.array([(x, r * np.cos(a), r * np.sin(a)) for a in np.linspace(0, 2 * np.pi, 13)[:-1]]) * CM, True), 0.15 * CM).material('steel', 'steel'))
    parts.append(tube(spline(np.array([(-6.2, 0, 0), (-10, -0.4, 0.5), (-16, -4, 2), (-20, -11, 1)]) * CM), 0.35 * CM).material('rubber', 'hose'))
    return join(parts).move(0, 1.55 * CM, 0)


def cloth() -> Shape:
    """A rag as a hand pushes it: a ball with corners."""
    s = lump(0.012, ('weave', 'rag_red'))
    s.add(egg((0, 1.5, 0.2), (4.4, 1.5, 3.4)))
    for at, r, turn in (((-3.4, 1.0, 1.6), (2.6, 0.6, 1.5), (10, 30, 8)), ((3.6, 1.1, -1.8), (2.6, 0.7, 1.7), (-8, 20, -12)), ((1.8, 0.9, 3.4), (1.9, 0.6, 2.2), (14, -10, 0)),
                        ((-2.2, 1.6, -3.0), (1.8, 0.7, 1.8), (-16, 24, 6))):
        s.add(egg(at, r, turn), r=0.006)
    rng = np.random.default_rng(3)
    for i in range(11):
        a, b = rng.uniform(-1, 1, 2), rng.uniform(-1, 1, 2)
        y = 2.9 if i % 2 else 0.2
        stroke(s, [(a[0] * 4, y, a[1] * 3), ((a[0] + b[0]) * 1.6, y + 0.2, (a[1] + b[1]) * 1.4), (b[0] * 4, y, b[1] * 3)], 0.42, 1.3, (0.3, 0.3), bank=0.5, soft=True)
    return healed(s.shape(1100, detail=0.0022, uneven=0.0006, seed=2))


def bottle() -> Shape:
    """Water for the battery and the screen: a lid with a hole made by a nail."""
    body = along(lathe([(2.4, -8.6), (3.3, -8.2), (3.35, -3), (3.15, 0), (3.35, 3), (3.3, 7.6), (2.2, 9.6), (1.35, 10.6), (1.35, 11.0)], 0.3).scale(CM)).material('bakelite', 'blue_pale')
    lid = along(cylinder(1.6 * CM, 1.7 * CM)).move(10.8 * CM, 0, 0).material('bakelite', 'mustard')
    return join(body, lid).move(0, 3.2 * CM, 0)


def tea() -> Shape:
    """Rim at the origin, the foot away along −Z; +Y points away from the hand that holds it by the rim."""
    outside = [(1.7, 0.0), (1.95, 0.25), (2.3, 1.2), (2.35, 2.2), (1.95, 3.6), (1.80, 4.6), (2.05, 6.0), (2.42, 7.0), (2.46, 7.3)]
    inside = [(r - 0.16, y) for r, y in outside[::-1] if y > 0.5] + [(0.01, 0.55)]
    glass = lathe(outside + inside, 0.04).scale(CM).material('lens', 'grey_cool')
    drink = lathe([(1.80, 5.4), (0.01, 5.42)], 0).scale(CM).material('resin', 'tea')
    return join(glass, drink).move(0, -7.3 * CM, 0).turn(x=90)


def nut_() -> Shape:
    return nut(0.008).centre().turn(x=90).scale(1.15)


def heavy() -> Shape:
    """As big and as round as an alternator."""
    body = along(lathe([(3.0, -6.0), (6.2, -5.2), (6.6, -2.5), (6.4, 0), (6.6, 2.8), (6.0, 5.2), (2.4, 6.0)], 0.4).scale(CM)).material('cast', 'aluminium')
    wheel = along(lathe([(1.5, 6.0), (3.9, 6.3), (3.2, 7.0), (3.9, 7.8), (1.5, 8.1)], 0.1).scale(CM)).material('steel', 'steel')
    return join(body, wheel).move(0, 6.4 * CM, 0)


def hose_() -> Shape:
    line = spline(np.array([(-13, -1.4, 3.6), (-6, 0, 0.5), (0, 0, 0), (6, 0, 0), (13, -0.6, 1.0)]) * CM)
    return join(hose(line, 1.85 * CM).material('rubber', 'hose'), along(pipe(2.05 * CM, 1.0 * CM, 0.12 * CM)).move(10 * CM, -0.35 * CM, 0.5 * CM).material('sheet', 'zinc')).move(0, 1.85 * CM, 0)


def belt() -> Shape:
    """A length of belt under the tip of a thumb."""
    line = spline(np.array([(-14, 0.75, 0), (-5, 0.5, 0), (0, 0.42, 0), (5, 0.5, 0), (14, 0.75, 0)]) * CM)
    return sweep(np.array([(-0.42, -0.42), (0.42, -0.42), (0.62, 0.42), (-0.62, 0.42)]) * CM, line, up='y', step=0.02).material('rubber', 'belt').turn(x=180).move(0, 0.84 * CM, 0)


def chalk() -> Shape:
    return along(lathe([(0.42, -4.2), (0.52, -4.0), (0.55, 0), (0.5, 3.3), (0.36, 3.6)], 0.05).scale(CM), 'z').material('plaster', 'white')


def key() -> Shape:
    """Flat side towards the thumb, its bit away along −Z."""
    bow = plate(disc(1.25 * CM, 20), 0.24 * CM, holes=[disc(0.35 * CM, 10, at=(0, -0.65 * CM))], edge=0.0005).material('bakelite', 'bakelite_black')
    blade = np.array([(-0.36, 1.0), (0.36, 1.0), (0.36, 4.6), (0.1, 4.9), (-0.1, 4.6), (-0.36, 4.3), (-0.12, 4.0), (-0.36, 3.6), (-0.1, 3.3), (-0.36, 2.9), (-0.36, 2.2)]) * CM
    return join(bow, plate(blade, 0.17 * CM, edge=0.0003).move(0, 0.035 * CM, 0).material('steel', 'steel')).move(0, -0.12 * CM, 0)


def rack() -> Shape:
    """Two notched blocks on a board, so that a long thing lies free in the middle and a hand gets round it."""
    board = box(34 * CM, 1.6 * CM, 13 * CM, 0.25 * CM).move(0, -5.6 * CM, 0).material('wood', 'pine')
    parts = [board]
    for s in (-1, 1):
        notch = rounded(np.array([(-2.6, -4.8), (2.6, -4.8), (2.4, 0.9), (1.0, 0.9), (0.85, -1.4), (-0.85, -1.4), (-1.0, 0.9), (-2.4, 0.9)]) * CM, 0.12 * CM, 2)
        parts.append(plate(notch, 2.0 * CM, edge=0.0008).turn(x=90).turn(y=90).move(s * 8.4 * CM - 1.0 * CM, 0, 0).material('wood', 'oak'))
    return join(parts)


def _outwards(shape: Shape) -> Shape:
    if ((shape.face_centres() - shape.middle) * shape.face_vectors()).sum() < 0:
        shape._turn_inside_out()
    return shape


THINGS = dict(spanner=spanner, ratchet=ratchet, screwdriver=screwdriver, pliers=pliers, rod=rod, lamp=lamp, rag=cloth, bottle=bottle, tea=tea, nut=nut_,
              heavy=heavy, hose=hose_, belt=belt, chalk=chalk, key=key, rack=rack)
