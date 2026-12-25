"""Five clocks behind the wheel, and four lamps. They are what somebody drives by, and each has its own way
of not saying the whole truth, all of it on its face:

- water: it is red only where the paper of the gasket already burns, and what is boiled dry reads cold;
- charge: the green is so wide that a tired battery lives in it;
- oil: five kilos of pressure in thick cold oil look like health;
- petrol: a needle on a slow wire, and a stroke in pencil where it is empty in fact;
- speed: up to 160, in a car that has never seen 130.

Everything here is drawn flat as one looks at it and then stood up: `Pod.lay`.
"""
import numpy as np

from cars.keklik.sewn import flat, loft, strip, tick
from lib import *
from lib.lean import cut_out, ink, stroke
from lib.shape import aiming, unit


class Pod:
    """The casing the clocks sit in: where it is and how far it leans towards the eye."""
    at = np.array([-0.34, 0.848, -0.349])
    lean = 23.0

    def __init__(self):
        a = np.radians(self.lean)
        self.way = np.array([0, np.sin(a), np.cos(a)])
        self.m = aiming(self.way, 'y')

    def lay(self, shape: Shape) -> Shape:
        return shape.transform(self.m).move(self.at)

    def place(self, x: float, y: float, out=0.0) -> np.ndarray:
        """A place on it, as one sees it: to the right, up, towards the eye."""
        return self.at + self.m @ np.array([x, out, -y])


POD = Pod()
PIN = 0.048                     # the first stroke stands a little above the pin the needle rests on: dead isn't the same as nothing
SWEEP = 250.0                   # degrees from one pin to the other, the gap below
FROM = -SWEEP / 2
BIG, SMALL = 0.0630, 0.0325     # radii of the faces
DIALS = {'speed': (0.0, 0.0, BIG), 'temp': (-0.1030, 0.0365, SMALL), 'oil': (-0.1030, -0.0365, SMALL), 'charge': (0.1030, 0.0365, SMALL), 'fuel': (0.1030, -0.0365, SMALL)}
FACE, INK, HAND = ('enamel', 'cream'), 'ink', ('paint', 'tomato')
ROUND = {BIG: 40, SMALL: 28}     # corners of a rim, and of the face and the glass inside it
UP = 0.0016                     # how high the faces lie over the casing


def angle(share: float) -> float:
    return FROM + SWEEP * share


def casing() -> Shape:
    """One casting round all five, black, with a bright bead along its edge."""
    whole = lug((0, 0, BIG + 0.0125), *[(x, y, SMALL + 0.0115) for x, y, r in DIALS.values() if r == SMALL])
    q = _spread(whole, 38)
    ring_ = lambda d, h: _shrunk(q, d, h)
    body = loft([ring_(0.0, -0.075), ring_(0.0, -0.0030), ring_(0.0015, 0.0)], ends=False, angle=40).material('paint', 'grey_dark')
    bead = loft([ring_(0.0005, -0.0005), ring_(0.0005, 0.0026), ring_(0.0030, 0.0046), ring_(0.0055, 0.0026), ring_(0.0058, -0.0002)], ends=False, angle=60)
    if bead.face_normals()[:, 1].mean() < 0:
        bead._turn_inside_out()
    face_ = Shape.from_faces(ring_(0.0050, 0.0), [np.arange(len(q))])
    if face_.face_normals()[0, 1] < 0:
        face_._turn_inside_out()
    return join(body, bead.material('chrome', 'trim'), face_.project().material('paint', 'charcoal', -0.3))


def _spread(q, count: int) -> np.ndarray:
    """The same outline with fewer points, close together only where it bends."""
    turn = np.arccos(np.clip((unit(q - np.roll(q, 1, 0)) * unit(np.roll(q, -1, 0) - q)).sum(1), -1, 1))
    way = np.cumsum(turn + 1e-3)
    return q[np.unique(np.searchsorted(way, np.linspace(0, way[-1], count, endpoint=False), side='right'))]


def _shrunk(q, d: float, h: float) -> np.ndarray:
    from lib.solids import inset
    s = inset(q, d) if d else q
    return np.column_stack([s[:, 0], np.full(len(s), h), -s[:, 1]])


def bezel(r: float, sides: int) -> Shape:
    rows = [(r + 0.0056, -0.0002), (r + 0.0050, 0.0062), (r + 0.0016, 0.0074), (r - 0.0008, UP)]
    return lathe(rows, 0, sides, wobble=0).smooth(60).material('chrome', 'trim')


def number(words: str, size: float, a: float, r: float, colour=INK, font='brush') -> Shape:
    """Lettered by hand, upright, its middle `a` degrees clockwise from the top."""
    t = np.radians(a)
    return ink(words, size, font, 0.09).material('paper', colour).move(np.sin(t) * r, 0.0005, -np.cos(t) * r)


def small(marks, long, numbers, bands, sign, size=0.0102) -> Shape:
    """`marks`: shares with a stroke, `long` those with a long one; `numbers`: (words, degrees, how far out), none
    of them under the needle at rest; `bands`: (from, to, colour) along the rim."""
    r = SMALL
    out = [flat(disc(r, ROUND[r]), FACE[1], 0, FACE[0], clean=True)]
    out += [strip(angle(a), angle(b), r * 0.86, r * 0.975, c, 0.0003, 14, 'paint') for a, b, c in bands]
    out += [tick(angle(s), r * 0.95, r * (0.68 if s in long else 0.78), 0.0022 if s in long else 0.0013, y=0.0005) for s in marks]
    out += [number(w, size, a, r * k) for w, a, k in numbers]
    return join(*out, sign.move(0, 0.0005, r * 0.60))


def thermometer() -> Shape:
    return join(flat(disc(0.0032, 9, (0, -0.0040)), INK), flat(rounded([(-0.0014, -0.004), (0.0014, -0.004), (0.0014, 0.0058), (-0.0014, 0.0058)], 0.0010, 1), INK),
                *[flat([(0.0024, y), (0.0050, y), (0.0050, y + 0.0010), (0.0024, y + 0.0010)], INK) for y in (-0.0006, 0.0018, 0.0042)])


def bolt_of_light() -> Shape:
    return flat([(0.0026, 0.0066), (-0.0034, -0.0010), (-0.0004, -0.0010), (-0.0024, -0.0068), (0.0036, 0.0012), (0.0006, 0.0012)], INK)


def drop() -> Shape:
    """A can with a spout, and what comes out of it."""
    can = flat([(-0.0052, -0.0036), (0.0026, -0.0036), (0.0026, -0.0002), (0.0074, 0.0032), (0.0066, 0.0042), (0.0018, 0.0016), (-0.0052, 0.0016)], INK)
    return join(can, flat([(0.0078, 0.0010), (0.0090, -0.0014), (0.0078, -0.0028), (0.0066, -0.0014)], INK), flat([(-0.0030, 0.0016), (0.0004, 0.0016), (0.0004, 0.0030), (-0.0030, 0.0030)], INK))


def pump() -> Shape:
    body = flat([(-0.0046, -0.0050), (0.0022, -0.0050), (0.0022, 0.0056), (-0.0046, 0.0056)], INK)
    pane = flat([(-0.0030, 0.0010), (0.0006, 0.0010), (0.0006, 0.0040), (-0.0030, 0.0040)], FACE[1], 0.0003)
    return join(body, pane, flat(stroke([(0.0022, -0.0010), (0.0046, -0.0024), (0.0050, 0.0030), (0.0030, 0.0056)], 0.0013), INK))


def faces() -> dict:
    """What is printed on each. The scale is the simulation's: water 40 to 125 degrees, 8 to 16 volts, oil 0 to
    5, a tank from nothing to full, 0 to 160 kilometres an hour."""
    water = lambda c: (c - 40) / 85
    temp = small([water(c) for c in range(50, 125, 10)], {water(c) for c in (60, 90, 120)},
                 [('60', angle(water(60)), 0.46), ('90', angle(water(90)), 0.44), ('120', angle(water(116)), 0.40)], [(water(48), water(66), 'blue'), (water(112), 1, 'tomato')], thermometer())
    volt = lambda v: (v - 8) / 8
    charge = small([volt(v) for v in range(9, 17)], {volt(v) for v in (10, 12, 14, 16)},
                   [('10', angle(volt(10)), 0.44), ('12', 0, 0.42), ('14', angle(volt(14)), 0.44)], [(volt(8.7), volt(10.6), 'tomato'), (volt(11.6), volt(15), 'green')], bolt_of_light())
    oil = small([PIN, *[k / 10 for k in range(1, 11)]], {PIN, 0.2, 0.4, 0.6, 0.8, 1}, [('0', -96, 0.54), ('2', angle(0.4), 0.46), ('4', angle(0.8), 0.46)], [(PIN, 0.13, 'tomato')], drop(), 0.0108)
    fuel = small([PIN, *[k / 8 for k in range(1, 9)]], {PIN, 0.5, 1}, [('0', -96, 0.54), ('1/2', 0, 0.40), ('1', angle(1) - 8, 0.48)], [(PIN, 0.135, 'tomato')], pump(), 0.0108)
    pencil = tick(angle(0.19), SMALL * 1.0, SMALL * 0.50, 0.0009, 'grey_cool', 0.0007)        # so far, and no further
    return {'temp': temp, 'charge': charge, 'oil': oil, 'fuel': join(fuel, pencil), 'speed': speed()}


ODO = (0.0, -0.0300, 0.0086, 0.0116)        # the window for the kilometres: middle, width of a wheel, height


def speed() -> Shape:
    r = BIG
    x, y, wide, tall = ODO
    pane = rect(wide * 5 + 0.0016, tall, 0.0012) + [x, y]
    out = [cut_out(disc(r, ROUND[r]), 0.0004, 0, [pane], back=False).move(0, -0.0004, 0).material(*FACE, clean=True)]
    out += [strip(angle(100 / 160), angle(1), r * 0.925, r * 0.975, 'tomato', 0.0003, 14, 'paint')]
    for k in range(33):
        share = k / 32
        out.append(tick(angle(share), r * 0.96, r * (0.80 if k % 4 == 0 else 0.86 if k % 2 == 0 else 0.90), 0.0028 if k % 4 == 0 else 0.0014, y=0.0005))
    out += [number('0', 0.0124, angle(0) - 14, r * 0.73)]
    out += [number(str(20 * k), 0.0124, angle(k / 8), r * (0.655 if 20 * k < 100 else 0.625)) for k in range(1, 9)]
    frame_ = [flat(q, 'grey_dark', 0.0006, 'paint') for q in (
        [(x - wide * 2.5 - 0.0024, y + s * (tall / 2 + 0.0007) - 0.0007), (x + wide * 2.5 + 0.0024, y + s * (tall / 2 + 0.0007) - 0.0007), (x + wide * 2.5 + 0.0024, y + s * (tall / 2 + 0.0007) + 0.0007),
         (x - wide * 2.5 - 0.0024, y + s * (tall / 2 + 0.0007) + 0.0007)] for s in (-1, 1))]
    return join(*out, *frame_, ink('km', 0.0070, 'brush', 0.16).material('paper', INK).move(0, 0.0005, 0.0440))


def drum() -> Shape:
    """A wheel with ten numbers on its rim: turned by 36 degrees it shows the next one. It lies along x."""
    r, wide = 0.0165, ODO[2] - 0.0006
    a = np.arange(10) / 10 * 2 * np.pi + np.pi / 10
    ring_ = np.column_stack([0 * a, np.cos(a) * r, np.sin(a) * r])
    side = [Shape.grid(np.stack([ring_ - [wide / 2, 0, 0], ring_ + [wide / 2, 0, 0]], 1), True, False)]
    if (side[0].face_normals() * side[0].face_centres()).sum() < 0:
        side[0]._turn_inside_out()
    body = join(side).smooth(10).project().material('paint', 'charcoal', clean=True)
    digits = [ink(str(d), 0.0076, 'plate', 0.10, y=r * np.cos(np.pi / 10) + 0.0002).material('paper', 'cream', clean=True).turn(x=d * 36) for d in range(10)]
    return join(body, *digits)


def needle(long: float, back: float, wide: float, hub: float) -> Shape:
    """Sheet brass, red, bent a little towards the face at its tip. It rests on the pin where the scale begins."""
    y0, y1 = 0.0042, 0.0026
    v = [(-wide / 2, y0, back), (wide / 2, y0, back), (wide * 0.30, y1, -long), (-wide * 0.30, y1, -long)]
    blade = loft([[(x, y - 0.0009, z) for x, y, z in v], v], angle=20).material(*HAND, clean=True)
    cap = lathe([(hub, 0.0010), (hub, 0.0050), (hub * 0.72, 0.0068), (0, 0.0072)], 0, 12, wobble=0).smooth(50).material('bakelite', 'bakelite_black')
    return join(blade, cap).turn(y=-FROM)


LAMPS = (('charge', 'red', 'glow_red'), ('oil', 'orange', 'glow_orange'), ('hand', 'red', 'glow_red'), ('turn', 'green', 'glow_green'))


CORNERS = {'charge': (0.0595, 0.0632), 'oil': (-0.0595, -0.0632), 'hand': (-0.0595, 0.0632), 'turn': (0.0595, -0.0632)}


def signs() -> dict:
    """Cut into the glass of the lamps."""
    c = 'soot'
    battery = join(flat([(-0.0040, -0.0026), (0.0040, -0.0026), (0.0040, 0.0020), (-0.0040, 0.0020)], c), *[flat([(x - 0.0009, 0.0020), (x + 0.0009, 0.0020), (x + 0.0009, 0.0034), (x - 0.0009, 0.0034)], c) for x in (-0.0022, 0.0022)])
    oil = join(flat([(-0.0046, -0.0026), (0.0014, -0.0026), (0.0018, -0.0004), (0.0048, 0.0018), (0.0042, 0.0027), (0.0012, 0.0012), (-0.0046, 0.0012)], c), flat([(-0.0030, 0.0012), (-0.0004, 0.0012), (-0.0004, 0.0024), (-0.0030, 0.0024)], c),
               flat([(0.0052, 0.0006), (0.0061, -0.0014), (0.0052, -0.0025), (0.0043, -0.0014)], c)).move(-0.0006, 0, 0)
    brake = join(flat([(-0.0008, -0.0014), (0.0008, -0.0014), (0.0012, 0.0044), (-0.0012, 0.0044)], c), flat(disc(0.0012, 7, (0, -0.0034)), c))
    turn = join(*[flat([(s * 0.0054, 0), (s * 0.0016, 0.0032), (s * 0.0016, -0.0032)], c) for s in (-1, 1)])
    return {'charge': battery, 'oil': oil, 'hand': brake, 'turn': turn}


def clocks(pack, parent) -> None:
    pod = pack.add('clocks', None, at=POD.at, parent=parent)
    printed = faces()
    parts = [casing()]
    for name, (x, y, r) in DIALS.items():
        parts.append(join(bezel(r, ROUND[r]), printed[name].move(0, UP, 0)).move(x, 0, -y))
    pack.add('faces', POD.lay(join(parts)), parent=pod)
    for name, (x, y, r) in DIALS.items():
        big = r == BIG
        pack.add(f'needle:{name}', needle(r * 0.86, r * 0.24, 0.0042 if big else 0.0034, 0.0085 if big else 0.0056), at=POD.place(x, y, UP), aim=POD.way, up='y', parent=pod,
                 axis=(0, -1, 0), ends=(0, SWEEP), allow=('name', 'floating'))
    one = None
    x, y, wide, _ = ODO
    for k in range(5):
        spot = dict(at=POD.place(x + (k - 2) * wide, y, UP - 0.0166), aim=POD.way, up='y', parent=pod, touch=0, axis=(-1, 0, 0), counts=10 ** (4 - k), step=36)
        one = pack.add('kilometres_1', drum(), allow=('floating',), **spot) if one is None else pack.again(f'kilometres_{k + 1}', one, **spot)
    pane = []
    for x, y, r in DIALS.values():
        pane.append(lathe([(r + 0.0012, 0.0066), (r * 0.6, 0.0092), (0, 0.0100)], 0, ROUND[r], wobble=0).smooth(60).move(x, 0, -y))
    pack.add('glass_clocks', POD.lay(join(pane)).material('lens', 'white', clean=True), parent=pod, draw='glass')
    # By night a small bulb at the top of each face; it lights the strokes, and the rim more than the middle.
    lit = []
    for x, y, r in DIALS.values():
        lit.append(strip(-62, 62, r * 0.972, r * 1.004, 'glow_warm', 0.0030, 14, 'glow').move(x, 0, -y))
    shine = POD.lay(join(lit).material('glow', 'glow_warm', glow=True, clean=True))
    pack.add('glow:clocks', shine, parent=pod)
    pack.dock('dials', eye=(POD.at[0], 1.075, -0.02), target=tuple(POD.at), fov=34, parent=pod)


def lamps(pack, parent) -> None:
    """Four eyes of coloured glass, in the corners that the small clocks leave: each beside the clock it goes with."""
    cut, dull = signs(), []
    for name, glass, glow in LAMPS:
        x, y = CORNERS[name]
        lay = lambda s: POD.lay(s.move(x, 0, -y))
        rim = lathe([(0.0118, -0.0004), (0.0118, 0.0018), (0.0100, 0.0044), (0.0086, 0.0030)], 0, 16, wobble=0).smooth(50).material('chrome', 'trim')
        eye_ = lathe([(0.0090, 0.0028), (0.0060, 0.0048), (0, 0.0056)], 0, 16, wobble=0).smooth(60).material('lens', glass, -0.4, clean=True)
        dull += [lay(join(rim, eye_)), lay(cut[name].move(0, 0.0064, 0))]
        lit = lathe([(0.0089, 0.0033), (0.0060, 0.0053), (0, 0.0060)], 0, 16, wobble=0).smooth(60).material('glow', glow, glow=True, clean=True)
        pack.add(f'glow:{name}', lay(lit), parent=parent)
    pack.add('lamps', join(dull), parent=parent)
