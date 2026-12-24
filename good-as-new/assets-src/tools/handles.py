"""What has a handle: ratchet and sockets, screwdrivers, the rod, pliers, hammer, lever, scraper, brush, blades, magnet."""
import numpy as np

from lib import Shape, chance, facing, join, near, patchy, path, spline, star, sweep
from lib.curves import disc, rect, rounded, stadium
from lib.lean import bar, cut_out, face, hexed, limb, nutted, prism, six, wire
from tools.common import Grip, Part, Tool, bound, digits, held, lying, rings, scratched, turned_wood

FLATS = 1.33 / 1000


# --- ratchet and sockets ------------------------------------------------------------------------------------

def ratchet() -> Tool:
    """Lies on its back, the square up, as one puts it down with a socket on. The lever behind says which way it goes."""
    y = 0.0135
    grip = lying(rings([(0, -0.104), (0.0085, -0.103), (0.0118, -0.097), (0.0122, -0.03), (0.0105, -0.022), (0.0072, -0.016), (0.0066, 0.045), (0.0085, 0.062), (0, 0.064)],
                       14, ('chrome', 'steel'), 40)).move(0, y, 0)
    rolled = [lying(rings([(0.0124, h), (0.0132, h + 0.002), (0.0124, h + 0.004)], 14, ('steel', 'iron'), 20)).move(0, y, 0) for h in np.arange(-0.093, -0.034, 0.0066)]
    head = cut_out(_drop(0.021, 0.0082, 0.05), 0.0185, 0.0035)
    head.smooth(45).material('chrome', 'steel').move(0.083, 0.0042, 0)
    ring = rings([(0.0165, 0), (0.0165, 0.0022), (0.0105, 0.0022)], 20, ('steel', 'iron'), 40).move(0.083, 0.0225, 0)
    name = digits('LEYLEK', 0.0062, font='badge').move(0.02, y + 0.0068, 0.0)
    body = join(grip, *rolled, head, ring, name)
    body.paint('bare', near((0.083, 0.0, 0.0), 0.03) * 0.8).paint('dirt', near((-0.03, y, 0), 0.05) * patchy(0.01, 0.6, 2) * 0.8).wear(bare=1.1)
    square = join(cut_out(rounded(rect(0.0128, 0.0128, 0), 0.0014, 1), 0.0125, 0.0014, back=False), rings([(0.0024, 0), (0.0024, 0.0012), (0, 0.002)], 6).aim('x').move(0.0062, 0.0075, 0))
    square.material('steel', 'steel').move(0.083, 0.0245, 0)
    lever = join(cut_out(disc(0.0085, 12), 0.0034, 0.0008), cut_out(rounded([(-0.0035, 0), (0.0035, 0), (0.005, 0.017), (-0.005, 0.017)], 0.002, 1), 0.0034, 0.0008).turn(y=-90))
    lever.material('steel', 'steel').wear(bare=2).turn(y=24).move(0.083, 0.0008, 0)
    return Tool(body, 0.42, (Grip('ratchet', (-0.045, y + 0.0128, 0)),), (
        Part('turn:ratchet.drive', square, (0.083, 0.0245, 0), 'y', props={'free': True}),
        Part('turn:ratchet.lever', lever, (0.083, 0.0008, 0), 'y', (-48, 0))), dict(ring=(0.083, 0.037, 0)))


def _drop(r: float, w: float, long: float) -> np.ndarray:
    """A round head that runs out into its handle, which comes from -x."""
    a = np.radians(np.linspace(-138, 138, 20))
    return np.array([(np.cos(q) * r, np.sin(q) * r) for q in a] + [(-long * 0.62, w * 1.05), (-long, w * 0.7), (-long, -w * 0.7), (-long * 0.62, -w * 1.05)])


def socket(size: int) -> Tool:
    f = size * FLATS
    r, tall = f * 0.5 * 1.12 + 0.0028, 0.027 + size * 0.00035
    foot = max(0.0105, r * 0.86)
    low = rings([(0.0, 0.0), (foot - 0.0012, 0.0), (foot, 0.0012), (foot, tall * 0.42), (r, tall * 0.56)], 14, smooth=35)
    top = cut_out(disc(r, 14), tall * 0.44, 0.0010, [star(f * 0.5 * 1.1, f * 0.5, 12) if size == 10 else six(f)], back=False).smooth(35).move(0, tall * 0.56, 0)
    floor = face(disc(f * 0.56, 8), tall * 0.62).material('rubber', 'soot', clean=True)
    body = join(low, top).material(*{10: ('chrome', 'chrome'), 13: ('steel', 'steel'), 17: ('steel', 'iron'), 19: ('chrome', 'steel'), 21: ('steel', 'zinc')}.get(size, ('chrome', 'steel')))
    line = rings([(foot + 0.0001, tall * 0.2), (foot + 0.0003, tall * 0.23), (foot + 0.0001, tall * 0.26)], 14, ('paint', 'soot'), 20)
    number = digits(str(size), 0.006)
    number = number.warp(lambda p: np.stack([np.sin(p[:, 0] / r) * (r + 0.0002), tall * 0.76 - p[:, 2], np.cos(p[:, 0] / r) * (r + 0.0002)], 1))
    parts = [body.wear(bare=1.6 if size == 13 else 0.8), line, floor, number]
    if size == 21:                                                         # for plugs: a band of tape, because it lets go of them
        parts.append(rings([(r + 0.0002, tall * 0.62), (r + 0.0011, tall * 0.64), (r + 0.0009, tall * 0.88), (r + 0.0001, tall * 0.9)], 14, ('vinyl', 'wire_red'), 30))
    return Tool(join(*parts), 0.03 + size * 0.003, (Grip('nut', (0, tall * 0.6, 0), 'x', 'z'),), points=dict(jaw=(0, tall, 0), drive=(0, 0, 0), flats=round(f, 5), size=size), lods=())


def rail(places) -> Tool:
    """What the sockets sit on: a strip of tin with a spring for each."""
    x0, x1 = min(places) - 0.018, max(places) + 0.018
    strip = cut_out(rounded([(x0, -0.0085), (x1, -0.0085), (x1, 0.0085), (x0, 0.0085)], 0.004, 2), 0.0022, 0.0006)
    lips = [bar((x0 + 0.004, 0.0032, z), (x1 - 0.004, 0.0032, z), 0.0018, 6) for z in (-0.0078, 0.0078)]
    clips = [cut_out(rounded(rect(0.0095, 0.0095, 0), 0.002, 1), 0.007, 0.002, back=False).move(x, 0.002, 0) for x in places]
    return Tool(join(strip, *lips, *clips).material('sheet', 'zinc').wear(bare=1.2), 0.06, (Grip('key', (x0 + 0.02, 0.002, 0), '-y', 'z'),), lods=())


# --- screwdrivers and the rod -------------------------------------------------------------------------------

def fluted(rows, deep: float, count: int, material) -> Shape:
    """A moulded handle with grooves. Rows of (radius, height, how deep the grooves are there)."""
    a = np.arange(count * 4) / (count * 4) * 2 * np.pi
    wave = np.tile([0.0, 0.0, 0.72, 0.72], count)
    p = np.array([[(np.cos(t) * r * (1 - deep * k * w), y, -np.sin(t) * r * (1 - deep * k * w)) for t, w in zip(a, wave)] for r, y, k in rows])
    n = len(a)
    skin = Shape.grid(p.transpose(1, 0, 2), True, False)
    if ((skin.face_centres() - [0, rows[len(rows) // 2][1], 0]) * skin.face_vectors()).sum() < 0:
        skin._turn_inside_out()
    ends = Shape.from_faces(np.concatenate([p[0], p[-1]]), [np.arange(n)[::-1], np.arange(n) + n])
    return join(skin, ends).smooth(50).project(grain='y').material(*material)


def blade(x0: float, x1: float, r: float, tip: float, thin: float, sides=8, colour='steel') -> Shape:
    """A round shaft hammered flat and wide at its end, then ground."""
    line = path([(x0, 0, 0), (x1, 0, 0)])
    long = x1 - x0
    t = np.array([0, 0.5, 1 - 0.034 / long, 1 - 0.02 / long, 1 - 0.008 / long, 1])
    wide, high = np.array([1, 1, 1, tip / r, tip / r, tip / r * 0.94]), np.array([1, 1, 1, 0.62, 0.42, thin / r])
    pos = line.at(t)
    a = (np.arange(sides) + 0.5) / sides * 2 * np.pi
    rows = np.stack([np.column_stack([np.full(sides, p[0]), np.sin(a) * r * h, np.cos(a) * r * w]) for p, w, h in zip(pos, wide, high)])
    skin = Shape.grid(rows, False, True)
    if ((skin.face_centres() - pos.mean(0)) * [0, 1, 1] * skin.face_vectors()).sum() < 0:
        skin._turn_inside_out()
    end = Shape.from_faces(rows[-1], [np.arange(sides)])
    end = end if end.face_vectors()[0][0] > 0 else Shape.from_faces(rows[-1], [np.arange(sides)[::-1]])
    return join(skin, end).smooth(35).project(grain='x').material('steel', colour)


def driver_flat() -> Tool:
    """Older than the shop. Its cap has been hit with a hammer, which one doesn't do, every day."""
    r = 0.0165
    handle = turned_wood([(0.0135, -0.118), (0.0162, -0.108), (0.0165, -0.09), (0.0140, -0.066), (0.0150, -0.044), (0.0122, -0.024), (0.0098, -0.016)], 12, 0.88, 4, 'oak').dense(0.02)
    cap = rings([(0, -0.1275), (0.0135, -0.1272), (0.0155, -0.1245), (0.0142, -0.119), (0.0142, -0.113), (0.0, -0.112)], 12, ('steel', 'iron'), 40, 0.0012, 5)
    collar = rings([(0, -0.018), (0.0108, -0.0175), (0.0108, -0.005), (0.0075, -0.002), (0, -0.002)], 12, ('steel', 'steel'), 40)
    turned_ = lying(join(handle, cap, collar))
    pins = [bar((x, -0.0152, 0), (x, 0.0152, 0), 0.0022, 6).material('brass', 'brass') for x in (-0.096, -0.05)]
    shaft = blade(-0.006, 0.118, 0.0046, 0.0068, 0.0009)
    body = join(turned_, *pins, shaft)
    held(body, (-0.09, 0.012, 0), 0.05)
    body.paint('bare', near((-0.127, 0, 0), 0.02)).paint('dirt', facing('-y') * near((-0.06, 0, 0), 0.06) * 0.5)
    return Tool(body.move(0, r, 0), 0.16, (Grip('screwdriver', (-0.112, r + 0.0145, 0), '-y', '-z'),), points=dict(tip=(0.118, r, 0)))


def driver_cross() -> Tool:
    """Green plastic that smells of vinegar. Somebody lifted a hot lid with it, and it has the marks of pliers."""
    r = 0.0158
    handle = fluted([(0.0095, -0.1, 0), (0.0135, -0.098, 0.2), (0.0158, -0.09, 1), (0.0158, -0.05, 1), (0.0138, -0.032, 1), (0.0105, -0.02, 0.1), (0.0125, -0.012, 0), (0.0118, -0.004, 0), (0.0075, 0.0, 0)],
                    0.2, 6, ('bakelite', 'green', 0.2))
    handle.dense(0.02).dent((0.011, -0.088, 0.011), 0.012, 0.0032, (-1, 0.2, -1)).dent((0.0, -0.028, 0.0125), 0.007, 0.002).dent((0.004, -0.04, 0.0145), 0.006, 0.002)
    shaft = lying(rings([(0.0042, -0.004), (0.0042, 0.084), (0.0040, 0.086)], 8, ('chrome', 'steel'), 40))
    # The cross: four wings that run to a point.
    q = np.array([(np.cos(a) * k, np.sin(a) * k) for i in range(4) for a, k in ((i * np.pi / 2 - 0.42, 1.0), (i * np.pi / 2 + 0.42, 1.0), (i * np.pi / 2 + np.pi / 4, 0.42))]) * 0.0042
    tip = lying(prism(q, [(1, 0.0), (1, 0.006), (0.3, 0.013)], bottom=False)).move(0.084, 0, 0).smooth(20).project().material('steel', 'iron')
    body = join(lying(handle), shaft, tip)
    held(body, (-0.075, 0.012, 0.004), 0.04, 0.4, 0.5)
    return Tool(body.move(0, r, 0), 0.09, (Grip('screwdriver', (-0.086, r + 0.0145, 0), '-y', '-z'),), points=dict(tip=(0.097, r, 0)))


def driver_stub() -> Tool:
    """As thick as it is long: for the one screw behind the carburettor."""
    r = 0.019
    handle = fluted([(0.011, -0.05, 0), (0.0165, -0.0475, 0.2), (0.019, -0.04, 1), (0.019, -0.022, 1), (0.0155, -0.011, 0.7), (0.011, -0.003, 0), (0.008, 0.0, 0)], 0.17, 7, ('bakelite', 'mustard', 0.15))
    body = join(lying(handle), blade(-0.004, 0.032, 0.0046, 0.0066, 0.0009))
    collar = lying(rings([(0.0112, -0.0055), (0.0116, -0.004), (0.0098, 0.0005), (0.0, 0.0012)], 10, ('brass', 'brass'), 40))
    body = join(body, collar)
    held(body, (-0.03, 0.014, 0.006), 0.03, 0.5, 0.55)
    return Tool(body.move(0, r, 0), 0.07, (Grip('screwdriver', (-0.036, r + 0.0165, 0), '-y', '-z'),), points=dict(tip=(0.032, r, 0)))


def rod() -> Tool:
    """The one Sabri held to an engine and to his ear, for forty years. The wood has taken the shape of the ear, and the
    tip is as bright as a coin, because it has touched ten thousand housings and never turned a screw."""
    r = 0.0205
    rows = [(0.0, -0.1185), (0.0105, -0.1185), (0.0172, -0.121), (0.0205, -0.115), (0.0202, -0.103), (0.0158, -0.088), (0.0122, -0.07), (0.0128, -0.048), (0.0138, -0.03), (0.0112, -0.013), (0.0088, -0.006)]
    handle = rings(rows, 18, None, 70).project(grain='y').material('wood', 'oak', 0.5).dense(0.013)
    # The hollow for the ear, the flat that lay along the jaw, and the place of the thumb.
    handle.dent((0.002, -0.119, 0.0), 0.0165, 0.0052, 'y').dent((0.0, -0.1, 0.0205), 0.017, 0.0036, '-z').dent((0.0128, -0.052, 0.0), 0.014, 0.0026, '-x').simplify(0.7)
    handle.point['bare'][:] = 0
    ferrule = rings([(0, -0.014), (0.0118, -0.0135), (0.0122, -0.003), (0.0085, 0.003), (0, 0.003)], 14, ('brass', 'brass'), 40)
    body = lying(join(handle.wear(bare=0), ferrule))
    long = 0.335
    shaft = blade(0.0, long, 0.0050, 0.0062, 0.0016, 10)
    shaft.paint('dirt', patchy(0.04, 0.5, 3) * 0.45).paint('bare', near((long, 0, 0), 0.05))
    dark = near((-0.1, 0, 0), 0.05)
    body.paint('wet', dark * 0.55).paint('dirt', near((-0.112, 0, 0.0), 0.03) * 0.3 + near((-0.05, 0.012, 0), 0.025) * 0.35)
    # Two nicks on the shaft: here it touches the bonnet stay when the tip is on the third bearing.
    marks = [rings([(0.0051, x), (0.0053, x + 0.0008), (0.0051, x + 0.0016)], 10, ('paint', 'soot'), 20) for x in (0.05, 0.056)]
    letters = scratched([[(0.0055, 0.006), (0.001, 0.007), (0.0, 0.004), (0.005, 0.002), (0.0045, -0.002), (-0.0005, -0.002)]], 0.0011, 'soot').move(-0.058, 0.0128, -0.002)
    whole = join(body, shaft, lying(join(*marks)), letters)
    return Tool(whole.move(0, r, 0), 0.31, (Grip('rod', (0.034, r + 0.005, 0), '-y', '-x'),), points=dict(tip=(long, r, 0), ear=(-0.114, r, 0)))


# --- pliers, hammer -------------------------------------------------------------------------------------------

def pliers() -> Tool:
    """One handle still has its red skin. The other lost it on an exhaust, and tape does it just as well."""
    y = 0.0085

    def half(s: int) -> tuple[Shape, object]:
        jaw = np.array([(-0.012, -0.0105 * s), (0.006, -0.0125 * s), (0.022, -0.0118 * s), (0.044, -0.0072 * s), (0.0475, -0.0058 * s), (0.0475, -0.0006 * s),
                        (0.028, -0.0006 * s), (0.0255, -0.0034 * s), (0.0185, -0.0034 * s), (0.0165, -0.0006 * s), (0.010, 0.0004 * s), (0.002, 0.011 * s), (-0.012, 0.0118 * s)])
        iron = cut_out(jaw, 0.0125, 0.0022).smooth(35).material('steel', 'iron')
        teeth = [face(rect(0.0007, 0.0095, 0)).aim((0, 0, s), 'y').move(0.0305 + i * 0.0024, 0.0062, 0.00055 * s).material('paint', 'soot', clean=True) for i in range(7)]
        line = spline([(-0.004, y, -s * 0.0075), (-0.024, y, -s * 0.0165), (-0.052, y, -s * 0.0255), (-0.088, y, -s * 0.0262), (-0.118, y, -s * 0.0225)])
        return join(iron.move(0, y - 0.00625, 0), *teeth), line
    skin = rounded(rect(0.0125, 0.0165, 0), 0.0045, 2)
    below, line_b = half(1)
    above, line_a = half(-1)
    red = sweep(skin, line_a, up='y', step=0.02, angle=16, size=lambda t: (1 - 0.3 * max(0, 0.22 - t) / 0.22 + 0.1 * t, 1)).smooth(50).material('vinyl', 'red', 0.2)
    lip = sweep(skin * 1.16, line_a.part(0.1, 0.15), up='y').smooth(40).material('vinyl', 'red')
    core = sweep(skin * 0.8, line_b, up='y', step=0.02, angle=16).smooth(50).material('steel', 'iron')
    tape = bound(line_b, 0.0069, 0.22, 0.985, 11, 0.0011, ('vinyl', 'sanayi_blue'), 3)
    rivet = rings([(0.0082, 0.0145), (0.0086, 0.0158), (0.006, 0.0172), (0, 0.0174)], 14, ('steel', 'steel'), 45)
    red = join(red, lip).paint('dirt', patchy(0.02, 0.55, 4) * 0.6).paint('bare', near((-0.06, y, 0.032), 0.012) * 0.6)
    fixed = join(below, core, tape, rivet).wear(bare=1.3)
    moving = join(above, red).wear(bare=1.3)
    return Tool(fixed, 0.24, (Grip('pliers', (-0.062, y, -0.0338), 'z', 'x'),), (Part('turn:pliers.half', moving, (0, y, 0), 'y', (-14, 12)),),
                dict(tip=(0.047, y, 0)), allow=('double',))


def hammer() -> Tool:
    """Third handle, second head, the same hammer. The crack under the head has been bound with wire since the second."""
    y = 0.0175
    head = rings([(0, -0.0585), (0.0118, -0.0555), (0.0152, -0.047), (0.0140, -0.038), (0.0098, -0.031), (0.0102, -0.025), (0.0158, -0.018), (0.0165, 0.0), (0.0158, 0.014), (0.0118, 0.021),
                  (0.0122, 0.027), (0.0172, 0.033), (0.0180, 0.0475), (0.0165, 0.0505), (0, 0.0512)], 16, None, 38, 0.0006, 3)
    head.scale(1.0, 1.06, 1.0).turn(x=90).material('cast', 'iron')
    head.material('steel', 'steel', where=lambda p, n: (p[:, 2] > 0.050) | (p[:, 2] < -0.0445)).project()
    head.paint('bare', near((0, 0, 0.054), 0.017) + near((0, 0, -0.062), 0.015)).move(0.134, y, 0)
    stick = limb([(-0.166, y - 0.002, 0.004), (-0.14, y - 0.002, 0.003), (-0.09, y - 0.001, 0), (-0.03, y, -0.002), (0.05, y, 0), (0.1, y, 0), (0.158, y, 0)],
                 [(0.0125, 0.0115), (0.0178, 0.0148), (0.0162, 0.0135), (0.0128, 0.0115), (0.0112, 0.0108), (0.0112, 0.0108), (0.0098, 0.0095)], 11, ('wood', 'pine', 0.3)).dense(0.026)
    stick.project(grain='x').wear(bare=0, dirt=0.6)
    stick.paint('wet', near((-0.12, y, 0), 0.085) * 0.5).paint('dirt', near((-0.115, y, 0.0), 0.07) * 0.42 + near((0.1, y, 0), 0.03) * 0.6)
    wound = [rings([(0.0117, h), (0.0133, h + 0.0014), (0.0117, h + 0.0028)], 10, ('steel', 'zinc'), 60).turn(z=-90).move(0.06, y, 0) for h in (0.022, 0.0248, 0.0276, 0.0305, 0.0334)]
    tail = wire([(0.09, y + 0.012, 0.002), (0.084, y + 0.0165, 0.005), (0.078, y + 0.0155, 0.009)], 0.0011, 4).material('steel', 'zinc')
    wedge = join(cut_out(rect(0.0035, 0.013, 0), 0.0022, 0.0004).aim('x').move(0.1572, y, 0.0)).material('steel', 'iron')
    crack = scratched([[(0.0, 0.0), (0.012, 0.0008), (0.026, -0.0006), (0.04, 0.0)]], 0.0009, 'soot').move(0.045, y + 0.0109, 0.001)
    body = join(head, stick, *wound, tail, wedge, crack)
    return Tool(body, 0.62, (Grip('lamp', (-0.105, y + 0.0137, 0.001)),), points=dict(face=(0.134, y, 0.054)))


# --- iron that is only bent and ground ------------------------------------------------------------------------

def lever() -> Tool:
    """A tyre lever: a leaf of a lorry's spring, drawn out by Vahit. A spoon at one end, a hook at the other."""
    y = 0.0065
    line = spline([(-0.186, y + 0.034, 0), (-0.187, y + 0.016, 0), (-0.168, y + 0.0005, 0), (-0.08, y - 0.001, 0), (0.0, y + 0.0004, 0.0015), (0.1, y, 0), (0.15, y + 0.002, 0), (0.182, y + 0.013, 0), (0.196, y + 0.0215, 0)])
    t = np.array([0, 0.05, 0.12, 0.3, 0.55, 0.75, 0.86, 0.94, 1])
    wide, high = np.array([1.25, 1.35, 1.1, 0.95, 0.95, 1.0, 1.55, 1.95, 1.5]), np.array([0.3, 0.7, 1, 1, 1, 1, 0.72, 0.42, 0.26])
    bar_ = sweep(rounded(rect(0.021, 0.0115, 0), 0.0035, 2), line, up='y', step=0.03, angle=12, edge=0.0004,
                 size=lambda q: (np.interp(q, t, wide), np.interp(q, t, high))).smooth(45).project(grain='x').material('steel', 'iron')
    bar_.dense(0.05)
    bar_.paint('bare', near((0.196, y + 0.02, 0), 0.05) + near((-0.188, y + 0.016, 0), 0.025) + near((-0.05, y + 0.005, 0), 0.08) * patchy(0.02, 0.55, 2) * 0.8)
    paint = sweep(rounded(rect(0.0216, 0.0121, 0), 0.0036, 2), line.part(0.52, 0.64), up='y', step=0.02, edge=0).smooth(45).dense(0.02).material('paint', 'sanayi_blue').paint('bare', patchy(0.012, 0.5, 9)).wear(bare=1.5)
    mark = digits('S', 0.009).move(-0.115, y + 0.0056, 0)
    return Tool(join(bar_, paint, mark), 0.58, (Grip('lamp', (-0.09, y + 0.0055, 0)),), points=dict(tip=(0.195, y + 0.021, 0)))


def scraper() -> Tool:
    """A blade that has been sharpened to two thirds of itself, and never straight."""
    y = 0.0115
    blade_ = cut_out(rounded([(-0.004, -0.0085), (0.012, -0.0095), (0.03, -0.026), (0.074, -0.0315), (0.0795, -0.024), (0.0745, 0.0295), (0.066, 0.031), (0.03, 0.0255), (0.012, 0.0095), (-0.004, 0.0085)],
                             [0, 0.006, 0.012, 0.001, 0.0, 0.0, 0.004, 0.012, 0.006, 0], 2), 0.0019, 0.0005).smooth(30).material('steel', 'steel')
    edge = cut_out([(0.0722, -0.0308), (0.0785, -0.0236), (0.0738, 0.029), (0.0675, 0.0302)], 0.0003, 0).move(0, 0.0018, 0).material('steel', 'chrome', clean=True)
    flat = join(blade_, edge).turn(z=-5).move(0, y - 0.0004, 0)
    grip = limb([(-0.112, y, 0.001), (-0.095, y, 0), (-0.06, y - 0.0005, 0), (-0.03, y, 0), (0.0, y, 0)], [(0.0135, 0.0095), (0.0168, 0.0118), (0.0145, 0.0108), (0.0128, 0.0098), (0.0118, 0.0088)], 12, ('wood_painted', 'tomato'))
    grip.dense(0.013).project(grain='x').paint('bare', near((-0.08, y + 0.01, 0), 0.05) * patchy(0.014, 0.75, 3)).wear(bare=1.2, dirt=0.8)
    pins = [rings([(0.003, 0), (0.0026, 0.001), (0, 0.0014)], 7, ('brass', 'brass')).move(x, y + h, 0) for x, h in ((-0.014, 0.0089), (-0.036, 0.0096))]
    crust = patchy(0.014, 0.4, 7) * near((0.03, y, 0.008), 0.034)
    flat.paint('dirt', crust)
    return Tool(join(flat, grip, *pins), 0.11, (Grip('lamp', (-0.062, y + 0.0112, 0)),), points=dict(tip=(0.076, y - 0.006, 0)))


def wire_brush() -> Tool:
    """Lies on its side. It has scrubbed so much in one direction that all its hair stands that way."""
    y = 0.0135
    out = np.array([(-0.150, 0.004), (-0.140, -0.0075), (-0.115, -0.0095), (-0.08, -0.0015), (-0.045, 0.0035), (-0.02, 0.002), (0.0, -0.0005), (0.118, -0.0005), (0.130, 0.006),
                    (0.127, 0.0185), (0.115, 0.022), (0.0, 0.021), (-0.03, 0.0225), (-0.07, 0.021), (-0.11, 0.0125), (-0.138, 0.0135)])
    wood = cut_out(rounded(out, 0.006, 1), 0.027, 0.0055).smooth(42).move(0, y - 0.0135, 0).project(grain='x').material('wood', 'pine', 0.1)
    hang = rings([(0.0036, 0), (0.0034, 0.0004), (0, 0.0002)], 8, ('rubber', 'soot')).move(-0.135, y + 0.0137, -0.003)
    rng = chance('bristles')
    hair = []
    for j, h in enumerate((0.0045, 0.0105, 0.0165, 0.0225)):
        for i in range(12):
            if (i, j) in ((5, 3), (6, 3), (6, 2)):                        # burnt out by the grinder
                continue
            x = 0.006 + i * 0.0098 + rng.normal() * 0.0006
            lean_, long = 0.006 + rng.normal() * 0.003 + 0.008 * (i / 11) ** 2, 0.030 - 0.007 * (i / 11) ** 1.5 + rng.normal() * 0.0012
            a = np.arange(4) / 4 * 2 * np.pi + 0.6
            root = np.stack([x + np.cos(a) * 0.0017, h + np.sin(a) * 0.0017, np.zeros(4)], 1)
            tip = np.stack([x + lean_ + np.cos(a) * 0.0046, h + np.sin(a) * 0.0034 + (j - 1.5) * 0.0014, np.full(4, long) + 0.002 * np.cos(a * 2 + i)], 1)
            mid = root * 0.55 + tip * 0.45 - [lean_ * 0.2, 0, 0]
            tuft = Shape.grid(np.stack([root, mid, tip]), False, True)
            tuft = join(tuft, Shape.from_faces(tip, [np.arange(4)[::-1]]))
            tuft._turn_inside_out()
            hair.append(tuft)
    hair = join(hair)
    hair.smooth(70).project(grain='z').material('hair', 'brass', 0.3)
    hair.paint('dirt', patchy(0.03, 0.5, 5) * 0.8)
    body = join(wood, hang, hair)
    held(body, (-0.095, y + 0.012, -0.004), 0.05, 0.7, 0.4)
    return Tool(body, 0.17, (Grip('lamp', (-0.092, y, -0.0165), 'z', 'x'),), points=dict(face=(0.06, y, 0.034)))


def feeler() -> Tool:
    """A fan of steel leaves, each as thick as it says. The 0,40 is missing: that's what the matchbox is for."""
    sizes = ('0,05', '0,10', '0,15', '0,20', '0,30', '0,50', '0,60', '1,00')
    side = stadium(0.098, 0.0185)
    pin = (-0.0395, 0, 0)
    case = [cut_out(side, 0.0016, 0.0005).material('chrome', 'steel'), cut_out(side, 0.0016, 0.0005).move(0, 0.0128, 0).material('chrome', 'steel')]
    rivet = [rings([(0.0062, 0.0138), (0.0062, 0.0152), (0.0045, 0.0165), (0, 0.0168)], 12, ('brass', 'brass'), 40).move(-0.0395, 0, 0),
             rings([(0.0028, 0), (0.0028, 0.013)], 8, ('steel', 'steel')).move(0.040, 0.0004, 0)]
    word = digits('Lodos', 0.0066, font='badge').move(0.004, 0.0145, 0.0)
    body = join(*case, *rivet, word).wear(bare=1.2)
    parts = []
    for i, name in enumerate(sizes):
        y = 0.0022 + i * 0.00132
        leaf = cut_out(rounded([(-0.0465, -0.0062), (0.048, -0.0064), (0.052, 0.0), (0.048, 0.0064), (-0.0465, 0.0062)], [0.006, 0.004, 0.006, 0.004, 0.006], 1), 0.0009, 0)
        leaf = leaf.smooth(30).material('chrome' if i % 3 else 'steel', 'steel').move(0, y, 0)
        if i == 0:                                                          # the thinnest one got caught, once
            leaf.dense(0.012).warp(lambda p: p + np.outer(0.0035 * np.sin(np.clip((p[:, 0] - 0.012) / 0.012, 0, 3) * 2.1) * (p[:, 0] > 0.012), [0, 1, 0]))
        number = digits(name, 0.0058).move(0.030, y + 0.00098, 0)
        angle = (100, 84, 70, 57, 45, 25, 13, 3)[i]                         # a gap in the fan, where one is gone
        leaf = join(leaf, number).paint('wet', patchy(0.02, 0.5, i) * 0.4).turn_about('y', angle, pin)
        parts.append(Part(f'turn:feeler.{name.replace(",", "")}', leaf, (pin[0], y, pin[2]), 'y', (-angle, 180 - angle), props={'mm': float(name.replace(',', '.'))}))
    return Tool(body, 0.09, (Grip('key', (0.012, 0.0145, 0), '-y', '-z'),), tuple(parts), lods=())


def magnet() -> Tool:
    """The aerial of a Leylek and the magnet of its loudspeaker. It never comes back alone."""
    y = 0.0185
    grip = lying(rings([(0, -0.148), (0.0072, -0.147), (0.0078, -0.143), (0.0066, -0.12), (0.0072, -0.09), (0.0062, -0.082), (0, -0.081)], 10, ('rubber', 'hose', 0.2), 45))
    one = lying(rings([(0.0042, -0.084), (0.0042, -0.02), (0.0048, -0.0195), (0.0048, -0.0145), (0.0033, -0.014)], 10, ('chrome', 'chrome'), 40))
    two = lying(rings([(0.0031, -0.04), (0.0031, 0.05), (0.0037, 0.0505), (0.0037, 0.0545), (0.0023, 0.055)], 9, ('chrome', 'chrome'), 40))
    three = lying(rings([(0.0021, 0.03), (0.0021, 0.112)], 7, ('chrome', 'steel'), 40))
    puck = lying(rings([(0, 0.108), (0.0165, 0.108), (0.0183, 0.1098), (0.0183, 0.1195), (0.0165, 0.121), (0.0, 0.121)], 18, ('cast', 'charcoal'), 40))
    glue = lying(rings([(0.0075, 0.1078), (0.006, 0.106), (0.0021, 0.1035)], 9, ('resin', 'oil_fresh'), 70, 0.0008, 4))
    rng = chance('filings')
    beard = []
    for i in range(34):
        a, x = rng.uniform(0, 2 * np.pi), rng.choice([0.1095, 0.1205]) + rng.normal() * 0.0008
        at = np.array([x, np.cos(a) * 0.0178, np.sin(a) * 0.0178])
        way = np.array([(x - 0.115) * 90, np.cos(a), np.sin(a)]) + rng.normal(size=3) * 0.4
        beard.append(rings([(0.0009, 0), (0, rng.uniform(0.003, 0.0065))], 3, ('steel', 'iron')).aim(way).move(at))
    nut = nutted(0.007, 'zinc', False).aim('x').turn(x=20).move(0.1208, 0.0075, 0.004)
    screw = hexed(0.005, 0.014, 'steel', False).aim((0.5, 0.2, 1)).move(0.1225, -0.005, 0.0115)
    last = Part('turn:magnet.tube_2', join(three, puck, glue, *beard, nut, screw).move(0, y, 0), (0.03, y, 0), 'x', None, (-0.07, 0.01))
    middle = Part('turn:magnet.tube_1', two.move(0, y, 0), (-0.04, y, 0), 'x', None, (-0.055, 0.01), parts=(last,))
    return Tool(join(grip, one).move(0, y, 0).wear(bare=0.9), 0.12, (Grip('lamp', (-0.105, y + 0.0074, 0)),), (middle,), dict(tip=(0.121, y, 0)), lods=(), allow=('floating',))
