"""Everything that is screwed, clipped or glued to the painted body: the face, bumpers, trims, seals,
handles, wipers, plates and badges. What shines is in `lamps.py`."""
import numpy as np

from cars.keklik import form
from cars.keklik.form import BELT, FRONT, HOUSE, RAIL, SCREEN
from cars.keklik.lamps import LAMP, LAMP_R, PAN
from cars.keklik.skin import feather, pillow, spun, strip, swept
from lib import *
from lib.lean import bar, stroke
from lib.shape import unit
from lib.curves import area
from lib.solids import inset

WAIST_TRIM = [(-0.0058, 0.000), (0.0058, 0.000), (0.0070, 0.0030), (0.0030, 0.0066), (-0.0035, 0.0062), (-0.0070, 0.0025)]


# --- the face ---------------------------------------------------------------------------------------------

def face_outline(grow=0.0, count=11) -> np.ndarray:
    """The one wide pressed panel both lamps sit in, seen from the front: a long egg that arches its
    back a little and sags a little, so it looks up at you."""
    half, r = 0.664 + grow, 0.119 + grow
    x = half - r
    a = np.linspace(-np.pi / 2, np.pi / 2, count)
    t = np.linspace(-1, 1, 15)[1:-1]
    right = np.stack([x + np.cos(a) * r, LAMP[1] + np.sin(a) * r], 1)
    top = np.stack([-t * x, LAMP[1] + r + 0.013 * (1 - t * t)], 1)
    low = np.stack([t * x, LAMP[1] - r - 0.007 * (1 - t * t)], 1)
    return np.concatenate([right, top, right[::-1] * [-1, 1], low])


def face_slots() -> list:
    """Twelve feathers like a fanned tail, as holes for `panel`."""
    slots = []
    for side in (-1, 1):
        for k in range(6):
            lean = -(4 + 4.2 * k) * side
            long = 0.142 + 0.006 * np.sin(k * 1.9)
            c, s = np.cos(np.radians(lean)), np.sin(np.radians(lean))
            q = feather(long, 0.0225, 0.06 * side, points=10) - [0, long * 0.52]
            x = side * (0.092 + 0.0575 * k)
            slots.append((np.stack([x + q[:, 0] * c - q[:, 1] * s, LAMP[1] + 0.003 + q[:, 0] * s + q[:, 1] * c], 1), 0, 0.013))
    return slots


def face() -> Shape:
    """The floor of that panel: its slots, a hole for each lamp, a dark sheet behind."""
    pan = FRONT.under(PAN)
    # One for the badge too: a point hidden behind it would throw its shade over the whole panel.
    holes = [(disc(LAMP_R - 0.004, 18, (side * LAMP[0], LAMP[1])), 0, 0.008) for side in (-1, 1)] + [(disc(0.0535, 12, (0, LAMP[1] + 0.004)), 0, 0.012)]
    floor = pan.panel([(face_outline(0.004), 'weld')], holes=[*face_slots(), *holes], bend=0.0035, step=0.3, angle=13).material('enamel', 'paint_a').wear(dirt=0.5)
    dark = FRONT.under(PAN + 0.0165).sheet(np.array([[-0.45, 0.56], [0.45, 0.56], [0.45, 0.745], [-0.45, 0.745]]), inner=False)
    return join(floor, dark.material('paint', 'oil_black', -0.6).wear(dirt=0))


def face_trim() -> Shape:
    """A broad plated frame: a bead outside, a slope that leads in to the lamps."""
    p, n, side = FRONT.line([face_outline(0.0, 25)], closed=True, step=0.30, angle=8)
    section = [(0.0100, -0.0040), (0.0105, 0.0040), (0.0045, 0.0125, 0.005), (-0.0035, 0.0110, 0.003), (-0.0130, -0.0040), (-0.0135, -0.0120)]
    return swept(section, p, n, side, closed=True, open_=True).material('chrome', 'trim').wear(bare=0.4)


# --- bumpers ----------------------------------------------------------------------------------------------------

BLADE = [(-0.045, -0.008), (-0.0480, 0.012, 0.010), (-0.0350, 0.0335, 0.016), (-0.0060, 0.0385), (0.0, 0.0325), (0.0060, 0.0395),
         (0.0340, 0.0340, 0.018), (0.0480, 0.0100, 0.012), (0.044, -0.008)]
BUMPER = {-1: (0.411, 0.050, -1.590), 1: (0.436, 0.016, 1.610)}       # height in the middle, how much the ends rise, where they end


def _grin(way: int, u, middle):
    low, rise, end = BUMPER[way]
    return low + rise * (np.abs(u - middle) / abs(end - middle)) ** 2.4


def bumper_line(way: int, straight_=4, round_=15) -> tuple:
    """Where a bumper runs: places, the ways out and up, and how tall it is there."""
    c = RAIL.chart
    corner, end = (c.front, BUMPER[way][2]) if way < 0 else (c.rear, BUMPER[way][2])
    middle = corner + way * (c.quarter + c.core)
    # Up to the corner it needs few points, round it many, and at the end some for the round tip.
    tip = 0.045 * (1 - np.cos(np.linspace(0, np.pi / 2, 4)))
    bend, straight = corner + way * c.quarter * 1.25, end + way * 0.045
    u = np.concatenate([np.linspace(middle, bend, straight_)[:-1], np.linspace(bend, straight, round_)[:-1], (end + way * tip)[::-1]])
    p, n = RAIL.lift(np.stack([u, _grin(way, u, middle)], 1))
    n = unit(n * [1, 0, 1])
    k = np.concatenate([np.ones(len(u) - 4), np.sqrt(np.clip(1 - (1 - tip[::-1] / 0.045) ** 2, 0.0004, 1))])
    p, n, k = np.concatenate([p[:0:-1] * [-1, 1, 1], p]), np.concatenate([n[:0:-1] * [-1, 1, 1], n]), np.concatenate([k[:0:-1], k])
    ahead = unit(np.gradient(p, axis=0))
    up = np.cross(n, ahead)
    return p, n, up * np.sign(up[:, 1:2]), k


def bumper(way: int) -> Shape:
    """A blade with a groove that follows the body round both corners. In front its ends turn up: it
    nearly smiles."""
    p, n, up, k = bumper_line(way)
    parts = [swept(BLADE, p, n, up, size=k, caps=False).material('chrome', 'trim')]
    for x in (-0.285, 0.285):           # horns with a rubber, a bolt beside each, and the irons behind
        k = int(np.argmin(np.abs(p[:, 0] - x)))
        at, out = _on(p, n, x)
        horn = pillow(rounded([(-0.026, -0.060), (0.026, -0.060), (0.021, 0.072), (-0.021, 0.072)], 0.018, 3), 0.030,
                      ((1.0, -0.85), (0.985, 0.55), (0.90, 0.86), (0.62, 1.0))).smooth(70).material('chrome', 'trim')
        pad = pillow(rounded([(-0.0125, -0.043), (0.0125, -0.043), (0.010, 0.050), (-0.010, 0.050)], 0.0095, 2), 0.008, ((1.0, -0.4), (0.92, 0.7), (0.65, 1.0)))
        parts.append(join(horn, pad.smooth(50).material('rubber', 'rubber').move(0, 0.0300, 0)).aim(out, up='y').move(at + out * 0.032))
        iron = box(0.045, 0.060, 0.075, 0, wobble=0).turn(x=90).aim(out, up='y')
        parts.append(iron.move(at - out * 0.040).material('paint', 'charcoal'))
    for x in (-0.60, 0.60):
        at, out = _on(p, n, x)
        up_ = np.cross(np.cross(out, [0, 1.0, 0]), out)
        dome = spun([(0.0125, -0.003), (0.0125, 0.003, 0.003), (0.0, 0.0075)], 10).material('chrome', 'trim')
        parts.append(dome.aim(out).move(at + out * 0.0355 + up_ * 0.020))
    return join(parts).wear(bare=0.4, dirt=0.8)


def _on(p, n, x):
    """The place on a bumper's line over an x, and which way is out there."""
    return np.array([np.interp(x, p[:, 0], p[:, i]) for i in range(3)]), unit(np.array([[np.interp(x, p[:, 0], n[:, i]) for i in range(3)]]))[0]


# --- seals and trims ---------------------------------------------------------------------------------------------------

def screen_seal(skin, places) -> Shape:
    """Black rubber round a screen with a thin bright strip pressed into it."""
    p, n, side = skin.line([skin.chart.back(places)], 0.03, closed=True, step=0.30, angle=22)
    rubber = strip([(-0.015, -0.004), (0.013, -0.002), (0.012, 0.007), (-0.010, 0.0090), (-0.0165, 0.003)], p, n, side, closed=True)
    bright = strip([(-0.0035, 0.0075), (0.0042, 0.0075), (0.0030, 0.0118), (-0.0022, 0.0118)], p, n, side, closed=True)
    return join(rubber.material('rubber', 'rubber'), bright.material('chrome', 'trim').wear(dirt=0.5, bare=0.2))


def gutter(line) -> Shape:
    """The rain gutter: it runs up the front pillar, over the doors and down the back one."""
    p, n, side = HOUSE.line(line, step=0.22, angle=12)
    if side[len(side) // 2] @ [0, 1, 0] < 0:
        side = -side
    section = [(-0.0070, -0.004), (-0.0070, 0.0085), (-0.0010, 0.0130), (0.0050, 0.0095), (0.0100, -0.004)]
    return strip(section, p, n, side).smooth(48).material('chrome', 'trim').wear(bare=0.4)


def waist_trim(line) -> Shape:
    p, n, side = BELT.line(line, step=0.2, angle=12)
    return strip(WAIST_TRIM, p, n, side).smooth(60).material('chrome', 'trim').wear(bare=0.4, dirt=0.7)


def behind(skin, line, wide=0.026, depth=0.0155) -> Shape:
    """The rubber you see at the bottom of a gap."""
    p, n, side = skin.under(depth).line(line, step=0.16, angle=16)
    grid = np.stack([p - side * wide / 2, p + side * wide / 2], 1)
    s = Shape.grid(grid, False, False)
    s.hint = np.repeat(n[:, None], 2, 1).reshape(-1, 3)
    if (s.face_normals() * s.hint[s.corners[s.starts]]).sum() < 0:
        s._turn_inside_out()
    return s.project(seed=8).material('rubber', 'rubber').wear(bare=0)


def window_seal(line, r) -> Shape:
    p, n, side = HOUSE.under(0.010).line(line, r, closed=True, step=0.4, angle=28)
    return strip([(-0.012, -0.002), (0.004, -0.004), (0.004, 0.005), (-0.009, 0.005)], p, n, side, closed=True).material('rubber', 'rubber')


# --- small things ------------------------------------------------------------------------------------------------------------

def screw(r: float) -> Shape:
    """A round head with a slot, lying on y = 0."""
    head = spun([(r, 0.0), (r * 0.94, r * 0.42), (0.0, r * 0.62)], 8).material('steel', 'chrome')
    return join(head, box(r * 1.6, r * 0.1, r * 0.30, 0, wobble=0).turn(y=37).move(0, r * 0.52, 0).material('paint', 'charcoal', clean=True))


def bolt(size: float) -> Shape:
    """A six-sided head on a washer, a third too big, lying on y = 0."""
    o = np.stack([np.cos(np.arange(6) * np.pi / 3 + 0.4), np.sin(np.arange(6) * np.pi / 3 + 0.4)], 1) * size * 1.22
    rows = [(o, size * 0.15), (o, size * 0.88), (o * 0.84, size * 1.04)]
    p = np.stack([np.column_stack([q[:, 0], np.full(6, y), -q[:, 1]]) for q, y in rows], 1)
    washer = lathe([(size * 1.55, 0), (size * 1.50, size * 0.16), (size * 0.9, size * 0.17)], 0, 8, wobble=0)
    return join(Shape.grid(p, True, False), Shape.from_faces(p[:, 2], [np.arange(6)]), washer).project(seed=1).material('steel', 'zinc')


def handle(z: float, y: float) -> dict:
    """A bar to pull with four fingers, a button for the thumb, and the hollow behind it where thousands
    of fingers have been. The bar turns about its front foot."""
    line = spline([(-0.070, 0.000, 0), (-0.062, 0.0225, 0), (-0.030, 0.0315, 0), (0.030, 0.0320, 0), (0.060, 0.0230, 0), (0.068, 0.000, 0)])
    t = line.stations(0.04, 26)
    p, inwards, across, _ = line.frames(t, up='z')
    bar = swept([(-0.0100, -0.0055), (0.0100, -0.0055), (0.0115, 0.0045, 0.006), (-0.0115, 0.0045, 0.006)], p, -inwards, across,
                size=1.0 + 0.22 * np.sin(np.pi * t))
    foot = lambda x, w: pillow(rounded(rect(w, 0.036, 0.0), 0.012, 2), 0.0060, ((1.0, -0.3), (0.94, 0.6), (0.72, 1.0))).smooth(70).move(x, 0, 0)
    button = spun([(0.0112, 0.004), (0.0112, 0.0165, 0.003), (0.0, 0.0185)], 12).move(-0.092, 0, 0)
    ring_ = spun([(0.0148, 0.003), (0.0135, 0.0085, 0.002), (0.0112, 0.0085)], 12).move(-0.092, 0, 0)
    put = lambda shape: BELT.drape(shape.material('chrome', 'trim'), z, y, 1.5)
    pivot = put(Shape.from_faces([(-0.066, 0, 0), (-0.05, 0, 0), (-0.066, 0, 0.01)], [(0, 1, 2)])).v[0]
    return {'bar': put(bar).wear(bare=0.6), 'feet': put(join(foot(0.068, 0.032), foot(-0.081, 0.056), button, ring_)).wear(bare=0.5), 'pivot': pivot, 'way': BELT.at(z, y)[1]}


def mirror() -> Shape:
    """A round one on a stalk, at the front corner of the door."""
    p, n = BELT.at(-0.440, 0.902)
    foot = pillow(disc(0.021, 10), 0.007, ((1.0, -0.4), (0.7, 1.0))).aim(n).move(p)
    head = np.array([p[0] + 0.072, p[1] + 0.090, p[2] - 0.020])
    stalk = sweep(disc(0.0062, 6), spline([p, p + n * 0.030 + [0.004, 0.006, -0.004], head + [-0.012, -0.036, -0.004]]), step=0.08, angle=30)
    shell = spun([(0, -0.032), (0.0330, -0.0255, 0.03), (0.0540, -0.002, 0.03), (0.0540, 0.0045), (0.0465, 0.0055)], 28).material('chrome', 'trim')
    pane = lathe([(0.0465, 0.004), (0, 0.0055)], 0, 28, wobble=0).material('chrome', 'chrome', 0.6, clean=True)
    pane = pane if pane.face_normals()[:, 1].sum() > 0 else pane.flip('y')
    round_ = join(shell, pane).turn(x=90).turn(y=-14).move(head)
    return join(foot.material('chrome', 'trim'), stalk.material('chrome', 'trim'), round_)


WIPERS = {'l': -0.40, 'r': 0.10}


def wiper(x: float) -> dict:
    """Arm and blade, parked; the spindle stands on the scuttle. The arm is sprung: it has a knee."""
    y = lambda a: 0.997 - 0.045 * a * a
    a = np.linspace(x + 0.045, x + 0.430, 9)
    p, n, side = SCREEN.line(np.stack([a, y(a)], 1), out=0.0008, step=0.13)
    rubber = strip([(-0.0016, 0.0), (0.0016, 0.0), (0.0022, 0.006), (0.0045, 0.0065), (0.0045, 0.0105), (-0.0045, 0.0105), (-0.0045, 0.0065), (-0.0022, 0.006)], p, n, side)
    ragged = rubber.copy().warp(lambda v: v + _torn(v, p, n))
    spine = strip([(-0.0045, 0.0100), (0.0045, 0.0100), (0.0025, 0.0155), (-0.0025, 0.0155)], p, n, side)
    foot, up = form.BONNET.at(x, -0.640)
    q, m = SCREEN.at(x + 0.24, y(x + 0.24))
    boss = spun([(0.0175, -0.004), (0.0170, 0.010, 0.003), (0.0095, 0.0125)], 12).aim(up).move(foot)
    line = spline([foot + up * 0.011, foot + up * 0.019 + [0.05, 0.005, 0.005], q + m * 0.0185])
    arm = sweep(rounded(rect(0.014, 0.0065, 0.0), 0.002, 1), line, size=lambda t: 1 - 0.40 * t, up=m, step=0.10, angle=22)
    saddle = pillow(rounded(rect(0.030, 0.013, 0.0), 0.004, 1), 0.009, ((1.0, 0.0), (0.7, 1.0))).aim(m, up=[0, 1, 0]).move(q + m * 0.0135)
    metal = join(spine, boss, arm, saddle).material('steel', 'steel', 0.2).wear(bare=0.3)
    return {'arm': metal, 'rubber': rubber.material('rubber', 'rubber'), 'torn': ragged.material('rubber', 'grey_dark', -0.5).wear(bare=0.6), 'foot': foot, 'up': up, 'axis': unit((up + m)[None])[0]}


def spindle(x: float) -> Shape:
    """What a wiper is put on, and what its nut leaves behind."""
    foot, up = form.BONNET.at(x, -0.640)
    return bar(foot, foot + up * 0.0205, 0.0032, 6).material('steel', 'steel')


def _torn(v, p, n) -> np.ndarray:
    """A lip that has gone hard: it stands away from the glass in waves and hangs down at one end."""
    k = np.argmin(np.linalg.norm(v[:, None] - p[None], axis=2), 1)
    lip = np.clip(1 - ((v - p[k]) * n[k]).sum(1) / 0.0075, 0, 1)
    t = k / (len(p) - 1)
    return np.outer(lip * (0.0030 * np.sin(t * 23) + 0.004 * t), [0, 1, 0]) + n[k] * (lip * 0.0035 * np.sin(t * 17 + 1) ** 2)[:, None]


def _flat(outline, y: float) -> Shape:
    """One face, looking up. It has no point in its middle, where something may stand on it and leave its shade."""
    face = Shape.from_faces(np.column_stack([outline[:, 0], np.full(len(outline), y), -outline[:, 1]]), [np.arange(len(outline))]).project()
    if face.face_normals()[0, 1] < 0:
        face._turn_inside_out()
    return face


def scuttle_slots() -> Shape:
    """Air for the cabin, six slots a side."""
    out = []
    for side in (-1, 1):
        for k in range(6):
            q = feather(0.046, 0.0105, 0.05, 3)
            out.append(form.BONNET.drape(_flat(q, 0.0006), side * (0.33 + 0.030 * k) + 0.02, -0.625, -4 * k * side))
    return join(out).material('paint', 'oil_black', -0.6).wear(dirt=0, bare=0)


def number_plate(words: str) -> Shape:
    """Pressed tin, lying on y = 0, with a raised rim and raised letters somebody has gone over with a brush."""
    return join(plate_sheet(), plate_letters(words, 0.062)).wear(bare=0.4)


def plate_sheet() -> Shape:
    wide, tall = 0.430, 0.104
    sheet = pillow(rounded(rect(wide, tall, 0.0), 0.012, 2), 0.0038, ((1.0, 0.0), (0.990, 1.0), (0.974, 1.0), (0.966, 0.45))).material('enamel', 'white')
    bracket = [box(0.05, 0.010, 0.030, 0, wobble=0).move(x, -0.0098, 0).material('paint', 'charcoal') for x in PLATE_SCREWS]
    return join(sheet, *bracket).wear(bare=0.4)


def plate_letters(words: str, high: float) -> Shape:
    """As they lie on the sheet."""
    return text(words, high, 0.0016, 'plate', style='flat', fine=0.25).move(0, 0.0016, 0.001).material('paint', 'oil_black', clean=True).wear(bare=0.4)


PLATE_SCREWS = (-0.193, 0.193)

# The partridge, plump and pleased with itself, looking to the left over its shoulder of dark bars.
BIRD = [(-0.96, 0.46), (-0.82, 0.57), (-0.76, 0.70), (-0.64, 0.80), (-0.48, 0.82), (-0.35, 0.74), (-0.28, 0.58), (-0.16, 0.44), (0.06, 0.38), (0.36, 0.28), (0.62, 0.12),
        (1.02, -0.08), (0.99, -0.17), (0.72, -0.20), (0.52, -0.32), (0.30, -0.50), (0.02, -0.58), (-0.28, -0.55), (-0.52, -0.38), (-0.66, -0.08), (-0.66, 0.18), (-0.70, 0.36), (-0.82, 0.42)]
BIB = [(-0.70, 0.64), (-0.60, 0.61), (-0.44, 0.55), (-0.38, 0.36), (-0.44, 0.10), (-0.36, 0.08), (-0.29, 0.36), (-0.34, 0.60), (-0.50, 0.68), (-0.64, 0.70)]


def badge(r=0.054) -> Shape:
    """The maker's sign: the bird in relief on red enamel, rays behind it like a fanned tail, a plated ring."""
    ring_ = spun([(r + 0.0040, -0.020), (r + 0.0065, 0.0060, 0.003), (r + 0.0005, 0.0115, 0.004), (r - 0.0062, 0.0030)], 40)
    ring_.material('chrome', 'trim')
    ground = spun([(r - 0.0055, 0.0042), (0.0, 0.0066)], 40).material('enamel', 'tomato', 0.3, clean=True)
    k = r * 0.70
    at = lambda points: np.array(points) * k + [0, 0.004]
    rays = [face_up(_ray(np.radians(a), r * 0.40, r * 0.84, 0.0040), 0.0070) for a in range(-84, 85, 24)]
    legs = [face_up(at([(x, -0.50), (x + 0.05, -0.50), (x + 0.05, -0.86), (x + 0.13, -0.95), (x - 0.13, -0.95), (x - 0.01, -0.86)]), 0.0074) for x in (-0.12, 0.12)]
    wire = pillow(inset(at(BIRD), -0.0014), 0.0030, ((1.0, 0.2), (0.985, 1.0))).move(0, 0.0052, 0)
    mark = pillow(at(BIRD), 0.0030, ((1.0, 0.0), (0.94, 0.75), (0.5, 1.0))).smooth(60).move(0, 0.0074, 0).material('enamel', 'cream', 0.3, clean=True)
    dark = [face_up(at(BIB), 0.01065)]
    for i in range(4):          # bars on the flank
        a = np.radians(128 + 9 * i)
        q = feather(k * 0.50, k * 0.115, 0.14, 4) @ np.array([[np.cos(a), np.sin(a)], [-np.sin(a), np.cos(a)]])
        dark.append(face_up(q + at([(-0.12 + 0.165 * i, 0.10 - 0.045 * i)])[0], 0.01075))
    dark.append(face_up(disc(k * 0.050, 7) + at([(-0.60, 0.635)])[0], 0.0108))
    wing = face_up(at([(-0.18, 0.20), (0.06, 0.26), (0.38, 0.16), (0.62, 0.02), (0.36, 0.02), (0.10, 0.06)]), 0.0109)
    beak = face_up(at([(-1.04, 0.42), (-0.80, 0.38), (-0.74, 0.52), (-0.84, 0.60)]), 0.0106)
    return join(ring_, ground, join(*rays, wire, *legs).material('brass', 'brass', clean=True), mark, join(*dark).material('enamel', 'oil_black', clean=True),
                wing.material('enamel', 'mustard', clean=True), beak.material('enamel', 'orange', clean=True)).wear(bare=0.2, dirt=0.4)


def _ray(a: float, r0: float, r1: float, w: float) -> np.ndarray:
    d, s = np.array([np.sin(a), np.cos(a)]), np.array([np.cos(a), -np.sin(a)])
    return np.stack([d * r0 + s * w * 0.25, d * r1 + s * w * 0.5, d * (r1 + w * 0.5), d * r1 - s * w * 0.5, d * r0 - s * w * 0.25])


def face_up(outline, y: float) -> Shape:
    """One flat face that looks up: enamel fields, ink."""
    q = np.asarray(outline, float)
    return _flat(q if area(q) > 0 else q[::-1], y)


def quarter_light(opening, x: float) -> Shape:
    """The bar between the front window and its little triangular one, with the catch."""
    line = opening[0]
    top = np.interp(x, line[:, 0], line[:, 1])
    p, n, side = HOUSE.under(0.010).line(np.linspace((x - 0.012, 0.930), (x, top + 0.006), 7), step=0.3)
    rubber = strip([(-0.012, -0.003), (0.012, -0.003), (0.010, 0.005), (-0.010, 0.005)], p, n, side).material('rubber', 'rubber')
    bar = strip([(-0.0055, 0.004), (0.0055, 0.004), (0.0040, 0.0095), (-0.0040, 0.0095)], p, n, side).material('chrome', 'trim')
    return join(rubber, bar).wear(bare=0.3)


def boot_fittings() -> dict:
    """A plated hood with the plate's lamp in it, the lock, and the name in the maker's handwriting."""
    skin, down = form.BOOT, form.BOOT.chart.down
    hood = pillow(rounded([(-0.150, -0.017), (0.150, -0.017), (0.132, 0.017), (-0.132, 0.017)], 0.013, 3), 0.030, ((1.0, -0.2), (0.985, 0.55), (0.93, 0.85), (0.72, 1.0))).smooth(70)
    lock = spun([(0.0185, -0.002), (0.0180, 0.0065, 0.003), (0.0125, 0.0085, 0.002), (0.0110, 0.0055), (0, 0.0055)], 18)
    slot = box(0.0022, 0.0012, 0.011, 0, wobble=0).move(0, 0.0056, 0).material('paint', 'oil_black')
    name = text('Keklik', 0.060, 0.0050, 'brush', fine=0.25, edge=0.0011)
    size = text('1300', 0.030, 0.0035, 'badge', fine=0.25, edge=0.0)
    under = pillow(stroke([(-0.118, -0.043), (-0.02, -0.047), (0.128, -0.036)], 0.0052), 0.0042, ((1.0, -0.2), (0.7, 1.0)))
    plated = lambda x, a, y, turn=0: skin.drape(x.material('chrome', 'trim', clean=turn > 0), a, down(y), turn, 0.0003)
    letters = join(plated(join(name, under), 0.395, 0.715, 180), plated(size, -0.435, 0.712, 180)).wear(bare=0.4)
    p, n = skin.at(0, down(0.7030))
    pane = box(0.170, 0.0050, 0.016, 0.0015, wobble=0).move(*(p + n * 0.012))
    fittings = join(plated(hood, 0, 0.7205), plated(lock, 0, 0.7625), skin.drape(slot, 0, down(0.7625))).wear(bare=0.4)
    return {'bright': fittings, 'letters': letters, 'pane': pane.copy().material('lens', 'white', clean=True),
            'lit': pane.move(0, -0.0012, 0).material('glow', 'glow_warm', glow=True, clean=True)}


# --- the fuel flap ------------------------------------------------------------------------------------------------------------

FLAP = (1.585, 0.700, 0.060)        # z, y and radius


def flap_line(r=FLAP[2]) -> np.ndarray:
    return disc(r, 40, FLAP[:2])


def fuel_cap() -> Shape:
    """Behind the flap: a tin cup with a drain, and a plated cap with two ears."""
    cup = spun([(FLAP[2] + 0.004, -0.010), (FLAP[2] - 0.004, -0.030), (FLAP[2] - 0.014, -0.044), (0.0, -0.044)], 16).material('paint', 'paint_a', -0.5).wear(dirt=2.0)
    cap = spun([(0.034, -0.046), (0.0345, -0.026, 0.004), (0.026, -0.0215), (0.0, -0.0200)], 14)
    ears = box(0.050, 0.009, 0.010, 0.002, wobble=0).move(0, -0.017, 0)
    return BELT.drape(join(cup, join(cap, ears).material('sheet', 'zinc')), FLAP[0], FLAP[1]).wear(bare=0.8)


def fuel_flap() -> Shape:
    """The round lid over it, with a little lip for a fingernail and a spring leaf behind."""
    lid = BELT.panel([flap_line()], fold=0.009, back=0.0012, step=0.2)
    lip = BELT.drape(pillow(rounded(rect(0.010, 0.026, 0.0), 0.004, 1), 0.0040, ((1.0, -0.2), (0.7, 1.0))), FLAP[0] + FLAP[2] - 0.014, FLAP[1])
    leaf = BELT.under(0.006).drape(box(0.050, 0.0025, 0.018, 0, wobble=0), FLAP[0] - FLAP[2] + 0.026, FLAP[1])
    return join(lid, lip, leaf)


def aerial() -> Shape:
    p, _ = BELT.at(-0.640, 0.925)
    foot = lathe([(0.015, -0.003), (0.014, 0.008), (0.006, 0.018), (0, 0.018)], 0, 10, wobble=0).move(p)
    rod = tube(spline([p + [0, 0.01, 0], p + [0.006, 0.30, 0.06], p + [0.010, 0.62, 0.155]]), 0.0026, sides=4, step=0.4)
    return join(foot, rod, ball(0.0055, 5, wobble=0).move(*(p + [0.010, 0.615, 0.154]))).material('steel', 'steel', 0.4)
