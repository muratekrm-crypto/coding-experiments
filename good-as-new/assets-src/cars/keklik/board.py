"""The Keklik's dashboard: one pressed sheet in the car's colour under a padded roll that thirty summers
have split, and in it whatever a hand looks for while the eyes are on the road.

Drawn as seen from the seats, (x, y). `sheet_z` says how far back the sheet stands there.
"""
import numpy as np

from cars.keklik.dials import POD
from cars.keklik.sewn import Skin, crack, flat, leaf, loft, skin, stack, stitches
from lib import *
from lib.lean import bar, brick, ink, prism, stroke, wire
from lib.shape import unit
from lib.sheet import Surface

HALF = 0.664                    # half as wide as the car is there, less the door cards
LOW = 0.724                     # its lower edge
PAINT, CHROME = ('enamel', 'paint_a'), ('chrome', 'trim')
SLOPE = 0.27                    # it leans away from whoever sits before it


def ease(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def droop(x):
    """Everything up here follows the scuttle, which is higher in the middle."""
    return -0.046 * np.asarray(x) ** 2


def hump(x):
    """The padding rises over the dials, so that no sun falls on them."""
    return 0.020 * (1 - ease((np.abs(np.asarray(x) - POD.at[0]) - 0.125) / 0.085))


def _within(x, y, box, r: float, edge: float):
    """1 well inside a rounded frame (x0, y0, x1, y1), 0 outside, and a soft step between."""
    x0, y0, x1, y1 = box
    dx, dy = np.abs(x - (x0 + x1) / 2) - (x1 - x0) / 2 + r, np.abs(y - (y0 + y1) / 2) - (y1 - y0) / 2 + r
    d = np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)) + np.minimum(np.maximum(dx, dy), 0) - r
    return ease(0.5 - d / edge)


MIDDLE = (-0.128, 0.748, 0.128, 0.918)          # the frame round wireless and heater stands proud
GLOVES = (0.196, 0.768, 0.588, 0.902)           # the lid
AROUND = (0.166, 0.742, 0.618, 0.916)           # and the field it lies in is pressed back


def sheet_z(x, y):
    flat_ = -0.392 + (0.935 - y) * SLOPE
    return flat_ + 0.009 * _within(x, y, MIDDLE, 0.022, 0.012) - 0.007 * _within(x, y, AROUND, 0.026, 0.012) + 0.006 * np.exp(-((y - LOW - 0.004) / 0.008) ** 2)


FACE = Skin(lambda q: np.column_stack([q, sheet_z(q[:, 0], q[:, 1])]), (0, 0, 1))
WAY = unit(np.array([0, SLOPE, 1.0]))            # where most of it looks


def on_face(shape: Shape, x: float, y: float, out=0.0) -> Shape:
    """Stands a thing on the sheet, its top up."""
    return shape.aim(WAY, up='y').move(x, y, sheet_z(x, y)).move(WAY * out)


def pressed() -> Shape:
    """The sheet itself, with the hole for the glove box and the one for the ashtray."""
    s = Surface([[(-0.70, b, 0), (0.70, b, 0)] for b in (0.70, 0.80, 0.90, 0.99)], out='z', fine=(260, 120))
    s.p[..., 2] = sheet_z(s.p[..., 0], s.p[..., 1])
    s._measure()
    x = np.linspace(-HALF, HALF, 45)
    top = np.column_stack([x, 0.946 + droop(x) + hump(x)])
    low = np.array([(HALF + 0.004, LOW + 0.022), (HALF - 0.016, LOW), (-HALF + 0.016, LOW), (-HALF - 0.004, LOW + 0.022)])
    x0, y0, x1, y1 = GLOVES
    hole = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    a0, b0, a1, b1 = TRAY
    return s.panel(np.concatenate([top[::-1], low[::-1]]), 0.0, gap=0, fold=0.016, bend=0.004, step=0.14, back=False,
                   holes=[(hole, 0.014), ([(a0, b0), (a1, b0), (a1, b1), (a0, b1)], 0.006)], skin=PAINT)


TRAY = (-0.056, 0.753, 0.056, 0.787)


# --- the padding ----------------------------------------------------------------------------------------------

# Its section at x = 0, from under the scuttle over the top and round the nose: (z, y), and how much it follows the hump.
ROLL = np.array([(-0.492, 0.9500, 0), (-0.486, 0.9615, 0), (-0.466, 0.9670, 0.12), (-0.434, 0.9705, 0.75), (-0.402, 0.9700, 1), (-0.378, 0.9650, 1),
                 (-0.3625, 0.9565, 1), (-0.3575, 0.9450, 1), (-0.3640, 0.9350, 1), (-0.3790, 0.9315, 1), (-0.402, 0.9330, 1)])
_line = spline([(z, y, w * 0.02) for z, y, w in ROLL])


def _pad(q):
    """(x, metres from its front edge) -> a place on the padding. It has sunk a little here and there."""
    x, s = q.T
    p = _line.at(np.clip(s / _line.length, 0, 1))
    slack = 0.0016 * np.sin(x * 23 + 1) * np.sin(np.pi * np.clip(s / 0.13, 0, 1)) + 0.0011 * np.sin(x * 51)
    return np.column_stack([x, p[:, 1] + droop(x) + hump(x) * p[:, 2] / 0.02 + slack, p[:, 0]])


PAD = Skin(_pad, (0, 1, 0.4))
PAD_HALF = 0.668


def padding() -> Shape:
    x = np.unique(np.concatenate([np.linspace(-PAD_HALF + 0.006, PAD_HALF - 0.006, 11), np.linspace(-0.56, -0.12, 10)]))
    s = np.concatenate([[0, 0.012, 0.036, 0.066, 0.098], np.linspace(0.122, 0.166, 5), [_line.length]])
    q = np.stack(np.meshgrid(x, s, indexing='ij'), -1)
    rows = _pad(q.reshape(-1, 2)).reshape(len(x), len(s), 3)
    # The ends are drawn in, as a cushion's are.
    ends = []
    for k, way in ((0, -1), (-1, 1)):
        middle = rows[k].mean(0)
        ends.append(np.stack([middle + (rows[k] - middle) * a + [way * d, 0, 0] for a, d in ((0.93, 0.0045), (0.70, 0.006))]))
    rows = np.concatenate([ends[0][::-1], rows, ends[1]])
    body = loft(rows, angle=70)
    p, n = PAD.lift(np.column_stack([np.linspace(-0.655, 0.655, 120), np.full(120, 0.1075)]))
    p = p + n * 0.0012
    return join(body.material('vinyl', 'oil_black', 0.1).wear(bare=0.3, dirt=1.2), stitches(p, n, 0.0170, 0.0032, 'beige', long=0.70))


def cracks() -> Shape:
    """Where the sun lies longest: over the dials, and in front of the passenger, from the glass towards the seats."""
    lines = [([(0.300, 0.016), (0.312, 0.040), (0.303, 0.066), (0.316, 0.098)], 0.0110, 1), ([(0.312, 0.052), (0.336, 0.060), (0.352, 0.056)], 0.0042, 2),
             ([(-0.236, 0.022), (-0.228, 0.044), (-0.240, 0.082)], 0.0080, 3), ([(-0.462, 0.030), (-0.449, 0.058), (-0.458, 0.094)], 0.0066, 4),
             ([(0.508, 0.020), (0.516, 0.038), (0.507, 0.052)], 0.0048, 5), ([(0.082, 0.018), (0.088, 0.034)], 0.0036, 6)]
    return join([PAD.drape(crack([(x, s) for x, s in p], w, seed), out=0.0030) for p, w, seed in lines])


def screen_foot() -> Shape:
    """Two grilles under the glass that the heater blows through, of black plastic, with the dust of years in them."""
    out = []
    for side in (-1, 1):
        plate_ = stack((0.330, 0.0300, 0.007, -0.002), (0.330, 0.0300, 0.007, 0.0020), (0.322, 0.0220, 0.005, 0.0042), steps=1).material('bakelite', 'bakelite_black')
        dark = flat(rect(0.312, 0.0150, 0.0), 'soot', 0.0044, 'rubber', clean=True)
        ribs = [skin([[(x + k, h, -0.0075), (x + k, h, 0.0075)] for k, h in ((-0.0026, 0.0045), (0, 0.0066), (0.0026, 0.0045))], towards=(x, 9, 0), angle=30).material('bakelite', 'grey_dark') for x in np.linspace(-0.143, 0.143, 12)]
        one = join(plate_, dark).slice('x', [-0.055, 0.055])
        out.append(join(one, *ribs).move(side * 0.285, 0, -0.530))
    return join(out).warp(lambda p: p + np.outer(0.9585 + droop(p[:, 0]) - 0.001 * np.abs(p[:, 0]), [0, 1, 0]))


def ends() -> Shape:
    """Its two cheeks, right to the bulkhead, painted like the sheet."""
    parts = []
    for s in (-1, 1):
        x = s * (HALF - 0.004)
        y = np.linspace(LOW + 0.012, 0.922, 7)
        front = [(x, b, sheet_z(np.array([x]), np.array([b]))[0] - 0.004) for b in y]
        parts.append(leaf([*front, (x, 0.922, -0.625), (x, LOW - 0.02, -0.655)], (s * 5, 0.8, -0.5)))
        parts.append(leaf([*front, (x, 0.922, -0.625), (x, LOW - 0.02, -0.655)], (0, 0.8, -0.5)).move(-s * 0.001, 0, 0))
    return join(parts).material(*PAINT)


def bright_line() -> Shape:
    """A bright bead that runs along under everything. Behind the handbrake it has come loose and been glued."""
    x = np.concatenate([[-0.652, -0.610, -0.560, -0.398], np.linspace(-0.282, -0.145, 3), [-0.128, -0.112, 0.112, 0.128], [0.150, 0.166, 0.186, 0.40, 0.600, 0.620, 0.652]])
    p, n = FACE.lift(np.column_stack([x, np.full(len(x), 0.7385)]))
    p[:3] += n[:3] * np.array([0.0045, 0.0022, 0.0006])[:, None]
    rows = np.stack([p + [0, a, 0] + n * d for a, d in ((-0.0062, -0.0004), (-0.0044, 0.0040), (0.0, 0.0058), (0.0044, 0.0040), (0.0062, -0.0004))], 1)
    # It stops short of the column, of the frame in the middle, and goes on behind both.
    runs = np.split(rows, [4, 7, 11])
    # Ground and not plated: chrome down here would only show the dark footwell.
    return join([skin(run, towards=(0, 0.75, 5), angle=80) for run in runs]).material('steel', 'chrome', 0.2)


# --- wireless, heater, ashtray, gloves -----------------------------------------------------------------------------

RADIO = (0.0, 0.8785)
SCALE = 0.050                   # half of what the needle runs along


def knob(r=0.0125, deep=0.017, colour='bakelite_black', dot='wool_cream') -> Shape:
    """Bakelite with flutes and a mark that says how far it is turned. The seat is at the origin."""
    n = 9
    a = np.arange(n * 2) / (n * 2) * 2 * np.pi
    wave = np.stack([np.cos(a), np.sin(a)], 1) * np.where(np.arange(n * 2) % 2, r * 0.93, r)[:, None]
    body = prism(wave, [(1.0, 0.0), (0.97, deep * 0.82), (0.80, deep)], bottom=False).smooth(35).project().material('bakelite', colour)
    return join(body, flat([(-0.0011, r * 0.25), (0.0011, r * 0.25), (0.0011, r * 0.74), (-0.0011, r * 0.74)], dot, deep + 0.0003), collar(r * 1.18))


def collar(r: float) -> Shape:
    return lathe([(r, 0), (r, 0.0014), (r * 0.8, 0.0030)], 0, 20, wobble=0).smooth(50).material(*CHROME)


def radio(pack, parent) -> None:
    """'Bülbül', three valves, medium wave. It has a face that can be lit, a needle and two knobs."""
    m = aim_matrix()
    at = np.array([*RADIO, sheet_z(np.array([RADIO[0]]), np.array([RADIO[1]]))[0]])
    lay = lambda s: s.transform(m).move(at)
    rim = stack((0.226, 0.066, 0.012, -0.002), (0.226, 0.066, 0.012, 0.006), (0.219, 0.059, 0.010, 0.0095), angle=40).material(*CHROME)
    plate_ = flat(rect(0.217, 0.057, 0.009), 'bakelite_brown', 0.0099, 'bakelite')
    frame_ = stack((0.126, 0.036, 0.007, 0.0098), (0.123, 0.033, 0.006, 0.0125), (0.116, 0.026, 0.004, 0.0106), ends=False, angle=40).move(0, 0, -0.004)
    if frame_.face_normals()[:, 1].mean() < 0:
        frame_._turn_inside_out()
    glass_ = flat(rect(0.117, 0.027, 0.004), 'cream', 0.0104, 'enamel').move(0, 0, -0.004)
    marks = []
    for i in range(17):
        long = 0.0068 if i % 4 == 0 else 0.0036
        x = (i / 16 * 2 - 1) * SCALE
        marks.append(flat([(x - 0.0005, 0), (x + 0.0005, 0), (x + 0.0005, long), (x - 0.0005, long)], 'ink', 0.0107).move(0, 0, -0.0005))
    for x, word in ((-SCALE, '55'), (-SCALE / 2, '70'), (0, '90'), (SCALE / 2, '120'), (SCALE, '160')):
        marks.append(ink(word, 0.0058, 'brush', 0.15).material('paper', 'ink').move(x * 0.94, 0.0107, -0.0115))
    name = ink('Bülbül', 0.0078, 'badge', 0.2).material('chrome', 'trim').move(0, 0.0102, 0.0205)
    pack.add('radio', lay(join(rim, plate_, frame_.material(*CHROME), glass_, *marks, name)), parent=parent)
    lit = lay(flat(rect(0.1165, 0.0265, 0.004), 'glow_warm', 0.01055, 'glow', glow=True, clean=True).move(0, 0, -0.004))
    pack.add('glow:radio', lit, parent=parent)
    needle = join(flat([(-0.0011, -0.0095), (0.0011, -0.0095), (0.0011, 0.0165), (-0.0011, 0.0165)], 'tomato', 0.0113, 'paint'))
    pack.add('needle:radio', needle, at=at, turn=(0, 0, 0), aim=WAY, up='y', parent=parent, slides=(1, 0, 0), ends=(-SCALE * 0.94, SCALE * 0.94), allow=('name', 'floating'))
    for name, x in (('volume', -0.0865), ('tune', 0.0865)):
        pack.add(f'node:radio_{name}', knob(), at=at + m @ np.array([x, 0.0100, 0.0005]), aim=WAY, up='y', parent=parent, axis=(0, -1, 0), ends=(0, 300))


def aim_matrix() -> np.ndarray:
    from lib.shape import aiming
    return aiming(WAY, 'y')


HEATER = (0.0, 0.8155)


def heater(pack, parent) -> None:
    """Three levers in three slots. The words went long ago, so somebody has painted a red and a blue dot."""
    m = aim_matrix()
    at = np.array([*HEATER, sheet_z(np.array([HEATER[0]]), np.array([HEATER[1]]))[0]])
    lay = lambda s: s.transform(m).move(at)
    bed = stack((0.192, 0.047, 0.008, -0.002), (0.192, 0.047, 0.008, 0.0030), (0.188, 0.043, 0.007, 0.0044), angle=40).material('paint', 'grey_dark')
    slots = [flat(stadium(0.138, 0.0045), 'soot', 0.0046, 'rubber', clean=True).move(-0.008, 0, z) for z in LEVERS]
    dots = [flat(disc(0.0043, 9), c, 0.0047, 'paint').move(x, 0, z) for x, c, z in ((-0.087, 'blue', LEVERS[0]), (0.0735, 'tomato', LEVERS[0]), (0.0735, 'white', LEVERS[1]), (0.0735, 'white', LEVERS[2]))]
    pack.add('heater', lay(join(bed, *slots, *dots)), parent=parent)
    for i, (z, x, colour) in enumerate(zip(LEVERS, (0.046, -0.062, -0.030), ('bakelite_black', 'bakelite_black', 'mustard'))):
        stem = brick(0.0045, 0.013, 0.0025, 0, wobble=0).material('steel', 'steel')
        tip = limb_knob().material('bakelite', colour) if i < 2 else limb_knob().material('resin', colour)      # one broke, and is now half a clothes peg
        what = ('heat', 'fan', 'screen')[i]
        pack.add(f'heater_{what}', join(stem, tip), at=at + m @ np.array([x, 0.0030, z]), aim=WAY, up='y', parent=parent,
                 slides=(1, 0, 0), ends=(round(-0.069 - x, 4), round(0.053 - x, 4)), stands=STAND[what])


LEVERS = (-0.0135, 0.0005, 0.0140)
# One is always a little cold and sees well; the other lives with his windows open and has the fan on all day.
STAND = {'heat': dict(hayri=0.72, taxi=0.04), 'fan': dict(hayri=0.34, taxi=0.96), 'screen': dict(hayri=0.88, taxi=0.12)}


def limb_knob() -> Shape:
    return stack((0.009, 0.0060, 0.0022, 0.0095), (0.0135, 0.0088, 0.003, 0.0125), (0.0135, 0.0088, 0.003, 0.0185), (0.0095, 0.006, 0.002, 0.0212), angle=55)


def ashtray(pack, parent) -> None:
    """It pulls out like a drawer. What is in it is whoever's who drives."""
    x0, y0, x1, y1 = TRAY
    y = (y0 + y1) / 2
    at = np.array([0, y, sheet_z(np.array([0.0]), np.array([y]))[0]])
    w, h, d = x1 - x0 - 0.004, y1 - y0 - 0.004, 0.066
    front = stack((w + 0.010, h + 0.009, 0.007, 0.0), (w + 0.010, h + 0.009, 0.007, 0.0035), (w + 0.004, h + 0.003, 0.005, 0.0060), angle=40).material(*CHROME)
    pull = loft([[(-0.022, 0.005, 0.004), (0.022, 0.005, 0.004), (0.022, 0.005, 0.009), (-0.022, 0.005, 0.009)],
                 [(-0.020, 0.0135, 0.0085), (0.020, 0.0135, 0.0085), (0.020, 0.0135, 0.0105), (-0.020, 0.0135, 0.0105)]]).material(*CHROME)
    a, b, z = w / 2 - 0.002, h / 2 - 0.004, -d
    side = [leaf([(-a, 0, -b), (-a, z, -b), (-a, z, b), (-a, 0, b)], q) for q in ((9, 0, 0), (-9, 0, 0))] + [leaf([(a, 0, -b), (a, z, -b), (a, z, b), (a, 0, b)], q) for q in ((9, 0, 0), (-9, 0, 0))]
    side += [leaf([(-a, 0, b), (a, 0, b), (a, z, b), (-a, z, b)], q) for q in ((0, 0, -9), (0, 0, 9))] + [leaf([(-a, z, -b), (a, z, -b), (a, z, b), (-a, z, b)], (0, 9, 0))]
    pack.add('ashtray', join(front, pull, join(side).material('sheet', 'zinc').paint('dirt', 0.7)), at=at, aim=WAY, up='y', parent=parent, slides=(0, 1, 0), ends=(0, 0.052), allow=('double',))


def gloves(pack, parent) -> None:
    """The box for gloves that never held any. Its lid hangs on two hinges below; the car's name is on it."""
    m = aim_matrix()
    x0, y0, x1, y1 = GLOVES
    middle = np.array([(x0 + x1) / 2, (y0 + y1) / 2])
    hinge = np.array([middle[0], y0 + 0.003, sheet_z(np.array([middle[0]]), np.array([y0]))[0] + 0.004])
    door = pack.door('glove', hinge, (1, 0, 0), 72, parent=parent)
    w, h = x1 - x0 - 0.0055, (y1 - y0) / np.cos(np.arctan(SLOPE)) - 0.0055
    at = np.array([*middle, sheet_z(np.array([middle[0]]), np.array([middle[1]]))[0]]) + WAY * 0.0045
    lid = stack((w, h, 0.012, -0.009), (w, h, 0.012, 0.0005), (w - 0.005, h - 0.005, 0.010, 0.0028), (w - 0.036, h - 0.036, 0.008, 0.0028),
                (w - 0.044, h - 0.044, 0.007, -0.0004), (w - 0.060, h - 0.060, 0.006, -0.0004)).material(*PAINT)
    name = text('Keklik', 0.030, 0.0022, 'badge', style='flat', fine=0.3).material(*CHROME).move(-0.066, -0.0004, 0.006)
    under = [bar((-0.140, -0.0004, 0.0215), (0.012, -0.0004, 0.0215), 0.0011, 4).material(*CHROME)]
    lock = join(lathe([(0.0145, 0), (0.0145, 0.005), (0.0120, 0.0105), (0, 0.0115)], 0, 16, wobble=0).smooth(40).material(*CHROME),
                flat([(-0.0010, -0.005), (0.0010, -0.005), (0.0010, 0.005), (-0.0010, 0.005)], 'soot', 0.0118, 'rubber', clean=True)).move(0.120, 0.0, -0.022)
    lid.paint('bare', near((0.120, 0.0, 0.004), 0.030) * 0.5)
    pack.add('glove_lid', join(lid, name, *under, lock).transform(m).move(at), parent=door, pivot=hinge)
    # The box: grey card, stapled, and nothing in it but an old fuse.
    a0, b0, a1, b1 = x0 + 0.010, y0 + 0.006, x1 - 0.010, y1 - 0.008
    z0, z1 = -0.372, -0.555
    c = lambda a, b, z: (a, b, z)
    eye = (middle[0], middle[1], -0.45)
    box_ = [leaf([c(a0, b0, z0 + 0.022), c(a1, b0, z0 + 0.022), c(a1, b0, z1), c(a0, b0, z1)], eye), leaf([c(a0, b1, z0 - 0.004), c(a1, b1, z0 - 0.004), c(a1, b1, z1), c(a0, b1, z1)], eye),
            leaf([c(a0, b0, z1), c(a1, b0, z1), c(a1, b1, z1), c(a0, b1, z1)], eye)]
    box_ += [leaf([c(a, b0, z0 + 0.022), c(a, b0, z1), c(a, b1, z1), c(a, b1, z0 - 0.004)], eye) for a in (a0, a1)]
    pack.add('glove_box', join(box_).material('cardboard', 'grey_warm').paint('dirt', 0.35), parent=parent)


# --- everything one pulls ---------------------------------------------------------------------------------------

def puller(glyph: Shape, r=0.0130, stem=0.019) -> Shape:
    """A knob on a rod, made for two fingers, with a sign on it that a thumb has half rubbed off."""
    head = lathe([(0.0045, stem * 0.55), (r * 0.72, stem * 0.62), (r, stem * 0.86), (r, stem * 1.12), (r * 0.80, stem * 1.27), (0, stem * 1.30)], 0, 20, wobble=0).smooth(48)
    return join(head.material('bakelite', 'bakelite_black'), bar((0, -0.030, 0), (0, stem * 0.6, 0), 0.0032, 7).material('steel', 'steel'), glyph.move(0, stem * 1.30 + 0.0004, 0))


def signs() -> dict:
    """What is on the knobs: a lamp with its rays, a wiper, a flap that shuts."""
    c = 'wool_cream'
    lamp = join(flat([(0.0010 + np.cos(a) * 0.0036, np.sin(a) * 0.0046) for a in np.linspace(-np.pi / 2, np.pi / 2, 7)], c),
                *[flat([(-0.0070, y - 0.0005), (-0.0012, y - 0.0005), (-0.0012, y + 0.0005), (-0.0070, y + 0.0005)], c) for y in (-0.0034, 0, 0.0034)])
    wipe = join(flat(stroke([(-0.0050, 0.0010), (0.0042, 0.0046)], 0.0013), c), flat(stroke([(0.0, 0.0020), (0.0030, -0.0062)], 0.0013), c))
    flap = join(flat(disc(0.0066, 20), c), flat(disc(0.0050, 20), 'bakelite_black', 0.0002, 'bakelite'), flat(stroke([(-0.0044, -0.0036), (0.0044, 0.0036)], 0.0020), c, 0.0004))
    return {'lights': lamp, 'wipers': wipe, 'choke': flap}


PULLS = {'lights': (-0.545, 0.800), 'wipers': (-0.545, 0.858), 'choke': (-0.153, 0.800)}


def pulls(pack, parent) -> None:
    for name, sign in signs().items():
        x, y = PULLS[name]
        at = np.array([x, y, sheet_z(np.array([x]), np.array([y]))[0]])
        pack.add(f'{name}_knob', join(puller(sign), ), at=at, aim=WAY, up='y', parent=parent, slides=(0, 1, 0), ends=(0, 0.046 if name == 'choke' else 0.014))
        pack.grip(name, at + WAY * 0.022, aim=WAY, up='y', parent=f'{name}_knob')
    rings = [on_face(collar(0.0118), *p) for p in PULLS.values()]
    # The choke's wire goes through the sheet to the engine. When it is pulled one sees that it is a wire.
    pack.add('collars', join(rings), parent=parent)


KEY = (-0.606, 0.826)


def ignition(pack, parent) -> None:
    """The lock with four words round it that nobody reads, and the key. Round the hole twenty thousand near misses."""
    x, y = KEY
    at = np.array([x, y, sheet_z(np.array([x]), np.array([y]))[0]])
    plate_ = lathe([(0.0265, 0), (0.0265, 0.0020), (0.0235, 0.0040), (0.0180, 0.0040), (0.0165, 0.0095), (0.0135, 0.0110), (0, 0.0110)], 0, 16, wobble=0).smooth(40)
    plate_.material(*CHROME).material('steel', 'grey_dark', where=lambda p, n: (np.hypot(p[:, 0], p[:, 2]) < 0.0125) & (p[:, 1] > 0.010))
    marks = [flat([(-0.0009, 0.0188), (0.0009, 0.0188), (0.0009, 0.0228), (-0.0009, 0.0228)], c, 0.0043, 'paint').turn(y=-a) for a, c in ((0, 'ink'), (54, 'ink'), (95, 'tomato'))]
    rng = chance('misses')
    miss = [flat(stroke([(0, 0), (rng.uniform(0.005, 0.013), rng.uniform(-0.002, 0.002))], 0.0007), 'grey_warm', 0.0006, 'steel').turn(y=rng.uniform(-150, -20)).move(rng.uniform(-0.003, 0.003), 0, 0).move(*(np.array([np.cos(a), 0, np.sin(a)]) * 0.0268))
            for a in rng.uniform(0.2, 2.4, 9)]
    pack.add('lock', join(plate_, *marks, *miss).aim(WAY, up='y').move(at), parent=parent)
    bow = tube(Curve([(np.cos(a) * 0.0135, 0.0300 + np.sin(a) * 0.0115, 0) for a in np.linspace(0, 2 * np.pi, 17)[:-1]], True), 0.0038, sides=6, step=1, angle=30).material('brass', 'brass')
    blade = brick(0.0100, 0.026, 0.0030, 0.0008, wobble=0).move(0, -0.006, 0).material('brass', 'brass')
    key = pack.add('key', join(bow, blade).turn(y=90), at=at + WAY * 0.0110, aim=WAY, up='y', parent=parent, axis=(0, -1, 0), ends=(0, 95), stops=(0, 54, 95))
    pack.add('key_ring', tube(Curve([(0, np.cos(a) * 0.0125 - 0.0125, np.sin(a) * 0.0125) for a in np.linspace(0, 2 * np.pi, 15)[:-1]], True), 0.0014, sides=4, step=1, angle=32).material('steel', 'steel'),
             at=at + WAY * 0.0465 + [0, -0.004, 0], parent=key, allow=('floating',))
    pack.add('dock:key_fob', None, at=at + WAY * 0.0465 + [0, -0.029, 0], parent='key_ring', reach=0)
    pack.grip('key', at + WAY * 0.043, aim=WAY, up='x', parent=key)


def held(pack, parent) -> None:
    """The strap a passenger holds on to, before the glove box: two brackets and a handle that has gone grey."""
    line = spline([(0.262, 0.916, -0.367), (0.275, 0.930, -0.322), (0.330, 0.934, -0.308), (0.450, 0.930, -0.308), (0.505, 0.924, -0.322), (0.518, 0.910, -0.367)])
    body = sweep(rounded(rect(0.017, 0.012, 0.0), 0.005, 1), line, up='y', step=0.12, angle=26).material('bakelite', 'bakelite_black')
    feet = []
    for x in (0.262, 0.518):
        feet.append(lathe([(0.0125, 0), (0.0125, 0.003), (0.0095, 0.012)], 0, 10, wobble=0).aim((0, 0.1, 1)).move(x, line.p[0][1] - (0.006 if x > 0.4 else 0), -0.372).material(*CHROME))
    pack.add('strap', join(body, *feet), parent=parent)


def board(pack) -> None:
    node = pack.add('dash', join(pressed(), ends(), bright_line(), screen_foot()).wear(dirt=0.8))
    pack.add('dash_pad', join(padding(), cracks()), parent=node)
    radio(pack, node)
    heater(pack, node)
    ashtray(pack, node)
    gloves(pack, node)
    pulls(pack, node)
    ignition(pack, node)
    held(pack, node)
