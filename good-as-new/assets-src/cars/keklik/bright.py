"""Everything that is screwed, clipped or glued to the painted body: the face, lamps, bumpers,
trims, seals, handles, wipers, plates and badges."""
import numpy as np

from cars.keklik import form
from cars.keklik.form import BACK, BELT, FRONT, HOUSE, SCREEN
from cars.keklik.skin import feather, pillow, strip
from lib import *
from lib.shape import unit
from lib.solids import tidy

LAMP = (0.552, 0.650)       # middle of a headlamp
LAMP_R = 0.097
PAN = 0.030                 # how deep the face is pressed in
TAIL_LAMPS = ((0.625, 0.578, 0.163, -3), (0.661, 0.574, 0.188, 7), (0.700, 0.578, 0.206, 16))      # x, y, length, lean
WAIST_TRIM = [(-0.0058, 0.000), (0.0058, 0.000), (0.0070, 0.0030), (0.0030, 0.0066), (-0.0035, 0.0062), (-0.0070, 0.0025)]


# --- the face ---------------------------------------------------------------------------------------------

def face_outline(grow=0.0, count=11) -> np.ndarray:
    """The one wide pressed panel both lamps sit in, seen from the front: a long egg that arches its
    back a little and sags a little, so it looks up at you."""
    half, r = 0.662 + grow, 0.117 + grow
    x = half - r
    a = np.linspace(-np.pi / 2, np.pi / 2, count)
    t = np.linspace(-1, 1, 15)[1:-1]
    right = np.stack([x + np.cos(a) * r, LAMP[1] + np.sin(a) * r], 1)
    top = np.stack([-t * x, LAMP[1] + r + 0.013 * (1 - t * t)], 1)
    low = np.stack([t * x, LAMP[1] - r - 0.007 * (1 - t * t)], 1)
    return np.concatenate([right, top, right[::-1] * [-1, 1], low])


def face() -> Shape:
    """The floor of that panel: slots like a fanned tail, a hole for each lamp, a dark sheet behind."""
    pan = FRONT.under(PAN)
    slots = []
    for side in (-1, 1):
        for k in range(6):
            lean = -(4 + 4.2 * k) * side
            long = 0.142 + 0.006 * np.sin(k * 1.9)
            c, s = np.cos(np.radians(lean)), np.sin(np.radians(lean))
            q = feather(long, 0.0225, 0.06 * side, points=5) - [0, long * 0.52]
            x = side * (0.092 + 0.0575 * k)
            q = np.stack([x + q[:, 0] * c - q[:, 1] * s, LAMP[1] + 0.003 + q[:, 0] * s + q[:, 1] * c], 1)
            slots.append((q, 0, 0.013))
    # One for the badge too: a point hidden behind it would throw its shade over the whole panel.
    holes = [(disc(LAMP_R - 0.004, 22, (side * LAMP[0], LAMP[1])), 0, 0.008) for side in (-1, 1)] + [(disc(0.0535, 12, (0, LAMP[1] + 0.004)), 0, 0.012)]
    floor = pan.panel([(face_outline(0.004), 'weld')], holes=[*slots, *holes], bend=0.0035, step=0.2, angle=20).material('enamel', 'paint_a').wear(dirt=0.5)
    dark = FRONT.under(PAN + 0.0165).sheet(np.array([[-0.45, 0.56], [0.45, 0.56], [0.45, 0.745], [-0.45, 0.745]]), inner=False)
    return join(floor, dark.material('paint', 'oil_black', -0.6).wear(dirt=0))


def face_trim() -> Shape:
    p, n, side = FRONT.line([face_outline(0.0)], closed=True, step=0.20, angle=13)
    section = [(-0.0100, 0.0080), (-0.0060, -0.004), (0.0095, 0.000), (0.0095, 0.0045), (-0.001, 0.0115)]
    return strip(section, p, n, side, closed=True).material('chrome', 'trim').wear(bare=0.4)


def headlamp(side: int) -> tuple[Shape, Shape]:
    """Bezel, bowl and bulb, and the glass. The bezel has a small peak on top: an eyelid."""
    r = LAMP_R
    bezel = lathe([(r + 0.006, -PAN - 0.002), (r + 0.010, -0.012), (r + 0.007, 0.006), (r - 0.002, 0.0115), (r - 0.0125, 0.0)], 0, 32, wobble=0).smooth(60)
    bezel.material('chrome', 'trim')

    def lid(p):  # +Z is up here, before it is aimed
        up = np.clip(-p[:, 2] / r, 0, 1) ** 1.6
        front = np.clip((p[:, 1] - 0.002) / 0.009, 0, 1)
        return p + np.outer(up * front * 0.017, [0, 1, 0])
    bezel.warp(lid)
    a = np.arange(32) / 32 * 2 * np.pi
    rows = []
    for radius, height in ((r - 0.012, 0.0), (r * 0.78, -0.020), (r * 0.42, -0.044), (0.0, -0.051)):
        wave = 1 - 0.022 * (np.arange(32) % 2) * min(1, radius / r * 1.4)
        rows.append(np.stack([np.cos(a) * radius * wave, 0 * a + height, np.sin(a) * radius * wave], 1))
    bowl = Shape.grid(np.stack(rows, 1), True, False)
    if bowl.face_normals()[:, 1].sum() < 0:
        bowl._turn_inside_out()
    bowl = tidy(bowl, 1e-6).project(seed=1).smooth(30).material('steel', 'white', 0.5, clean=True).wear(dirt=0, bare=0)
    bulb = lathe([(0.020, -0.052), (0.019, -0.026), (0.013, -0.014), (0, -0.010)], 0, 12, wobble=0).smooth(70).material('lens', 'chalk', clean=True)
    glass = lathe([(r - 0.0105, 0.0035), (r - 0.016, 0.0135), (r * 0.55, 0.0240), (0, 0.0285)], 0, 32, wobble=0).smooth(80)
    x = LAMP[0] * side
    at = (x, LAMP[1], form.nose(np.array(x), np.array(LAMP[1])).item() + 0.001)

    def put(shape):
        return shape.aim('-z', up='y').turn(x=1.0).move(*at)
    return put(join(bezel, bowl, bulb)), put(glass.material('lens', 'white', clean=True))


# --- bumpers ----------------------------------------------------------------------------------------------------

BLADE = [(-0.047, -0.006), (-0.0485, 0.014), (-0.036, 0.030), (-0.0045, 0.0375), (0.0, 0.0315), (0.0045, 0.0385), (0.033, 0.032), (0.0475, 0.013),
         (0.045, -0.006)]


def bumper(way: int) -> Shape:
    """A blade that follows the body round both corners. In front its ends turn up: it nearly smiles."""
    c = BELT.chart
    end, corner = (c.front + 0.012, c.front) if way < 0 else (c.rear - 0.085, c.rear)
    middle = corner + way * (c.quarter + c.core)
    bend = corner + way * c.quarter * 1.15
    u = np.concatenate([np.linspace(middle, bend, 5)[:-1], np.linspace(bend, corner, 13 if way < 0 else 9), [(corner + end) / 2, end]])
    far = np.abs(u - middle) / abs(end - middle)
    low, rise = (0.413, 0.046) if way < 0 else (0.432, 0.012)
    p, n = BELT.lift(np.stack([u, low + rise * far ** 2.2], 1))
    n = unit(n * [1, 0, 1])
    p[:, 1] = low + rise * far ** 2.2
    p += n * 0.024
    p, n = np.concatenate([p[:0:-1] * [-1, 1, 1], p]), np.concatenate([n[:0:-1] * [-1, 1, 1], n])
    run = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    left = np.minimum(run, run[-1] - run)
    k = 0.80 + 0.20 * np.sqrt(np.clip(1 - (1 - np.clip(left / 0.05, 0, 1)) ** 2, 0, 1))
    section = np.array(BLADE)[None] * k[:, None, None]
    blade = strip(section, p, n, np.repeat([[0.0, 1, 0]], len(p), 0)).smooth(42).material('chrome', 'trim')
    parts = [blade]
    # Rubbers, and the irons that hold it to the body.
    for x in (-0.285, 0.285):
        k = int(np.argmin(np.abs(p[:, 0] - x)))
        at, out = p[k], n[k]
        stub = pillow(rounded(rect(0.050, 0.124, 0.0), 0.020, 2), 0.026, ((1.0, -0.8), (0.96, 0.75), (0.80, 1.0))).material('chrome', 'trim')
        pad = pillow(rounded(rect(0.030, 0.092, 0.0), 0.013, 1), 0.010, ((1.0, 0.0), (0.80, 1.0))).material('rubber', 'rubber')
        parts.append(join(stub, pad.move(0, 0.0255, 0)).aim(out, up='y').move(at + out * 0.030))
        iron = box(0.045, 0.060, 0.06, 0.004, wobble=0).turn(x=90).aim(out, up='y')
        parts.append(iron.move(at - out * 0.045).material('paint', 'charcoal'))
    return join(parts).wear(bare=0.4, dirt=0.8)


# --- lamps ---------------------------------------------------------------------------------------------------------

def rim_of(skin, flat, a, b, turn=0.0, wide=0.0065, tall=0.0085) -> Shape:
    """A plated frame round a flat outline, laid on a skin."""
    q = np.asarray(flat, float)
    ring_ = np.column_stack([q[:, 0], 0 * q[:, 0], -q[:, 1]])
    ahead = unit(np.roll(ring_, -1, 0) - np.roll(ring_, 1, 0))
    side = np.cross(ahead, [0, 1.0, 0])
    if (side * (ring_ - ring_.mean(0))).sum() < 0:
        side = -side
    section = [(-0.001, 0.0), (wide, 0.0), (wide * 0.7, tall * 0.8), (-0.001, tall)]
    shape = strip(section, ring_, np.repeat([[0, 1.0, 0]], len(q), 0), side, closed=True).smooth(60)
    return skin.drape(shape.material('chrome', 'trim'), a, b, turn)


def tail_lamp() -> Shape:
    """Three feathers, fanned like a partridge's tail: reversing, turning, braking."""
    parts = []
    for (x, y, long, lean), colour in zip(TAIL_LAMPS, ('chalk', 'orange', 'red')):
        q = feather(long, 0.0385, 0.05, 6)
        lens = pillow(q, 0.017, ((1.0, 0.1), (0.90, 0.80), (0.45, 1.0))).smooth(40).material('lens', colour, clean=True)
        parts += [BACK.drape(lens, x, y, -lean), rim_of(BACK, q, x, y, -lean)]
    return join(parts).wear(dirt=0.5, bare=0.3)


def blinker(side: int) -> Shape:
    q = rounded(rect(0.100, 0.044, 0.0), 0.0215, 3)
    lens = pillow(q, 0.018, ((1.0, 0.1), (0.86, 0.9))).material('lens', 'orange', clean=True)
    a, b = side * 0.520, 0.334
    return join(FRONT.drape(lens, a, b), rim_of(FRONT, q, a, b)).wear(dirt=0.6)


def repeater() -> Shape:
    q = feather(0.070, 0.021, 0.08, 5)
    lens = pillow(q, 0.009, ((1.0, 0.4), (0.7, 1.0)), foot=0.003).material('lens', 'orange', clean=True)
    return join(BELT.drape(lens, -0.700, 0.788, -84), rim_of(BELT, q, -0.700, 0.788, -84, 0.004, 0.005))


# --- seals and trims ---------------------------------------------------------------------------------------------------

def screen_seal(skin, places) -> Shape:
    """Black rubber round a screen with a thin bright strip pressed into it."""
    p, n, side = skin.line([skin.chart.back(places)], 0.03, closed=True, step=0.30, angle=22)
    rubber = strip([(-0.015, -0.004), (0.013, -0.002), (0.012, 0.007), (-0.010, 0.0090), (-0.0165, 0.003)], p, n, side, closed=True)
    bright = strip([(-0.0035, 0.0075), (0.0042, 0.0075), (0.0030, 0.0118), (-0.0022, 0.0118)], p, n, side, closed=True)
    return join(rubber.material('rubber', 'rubber'), bright.material('chrome', 'trim').wear(dirt=0.5, bare=0.2))


def gutter(line) -> Shape:
    """The rain gutter: it runs up the front pillar, over the doors and down the back one."""
    p, n, side = HOUSE.line(line, step=0.16, angle=12)
    if side[len(side) // 2] @ [0, 1, 0] < 0:
        side = -side
    section = [(-0.0070, -0.004), (-0.0070, 0.0070), (-0.0045, 0.0120), (0.0015, 0.0125), (0.0045, 0.0100), (0.0050, 0.0045), (0.0100, -0.004)]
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

def handle(z: float, y: float) -> Shape:
    """A bar to pull with four fingers and a button for the thumb."""
    line = spline([(-0.066, -0.002, 0), (-0.056, 0.020, 0), (0.0, 0.0285, 0), (0.054, 0.020, 0), (0.064, -0.002, 0)])
    bar = sweep(rect(0.020, 0.011, 0.0), line, size=lambda t: 1.0 + 0.25 * np.sin(np.pi * t), up='z', step=0.08, angle=38).smooth(100)
    feet = [pillow(rounded(rect(w, 0.030, 0.0), 0.009, 1), 0.0045, ((1.0, -0.4), (0.85, 1.0))).move(x, 0, 0) for x, w in ((0.062, 0.030), (-0.074, 0.044))]
    button = lathe([(0.0095, 0), (0.0090, 0.0125), (0, 0.0135)], 0, 8, wobble=0).move(-0.083, 0, 0)
    return BELT.drape(join(bar, *feet, button).material('chrome', 'trim'), z, y, 2.0).wear(bare=0.5)


def mirror() -> Shape:
    """A round one on a stalk, at the front corner of the door."""
    p, n = BELT.at(-0.440, 0.902)
    foot = pillow(disc(0.021, 10), 0.007, ((1.0, -0.4), (0.7, 1.0))).aim(n).move(p)
    head = np.array([p[0] + 0.072, p[1] + 0.090, p[2] - 0.020])
    stalk = sweep(disc(0.0062, 6), spline([p, p + n * 0.030 + [0.004, 0.006, -0.004], head + [-0.012, -0.036, -0.004]]), step=0.08, angle=30)
    shell = lathe([(0, -0.030), (0.028, -0.026), (0.047, -0.013), (0.053, 0.003), (0.046, 0.005)], 0, 16, wobble=0).smooth(70).material('chrome', 'trim')
    pane = lathe([(0.0465, 0.004), (0, 0.0055)], 0, 16, wobble=0).material('chrome', 'chrome', 0.6, clean=True)
    pane = pane if pane.face_normals()[:, 1].sum() > 0 else pane.flip('y')
    round_ = join(shell, pane).turn(x=90).turn(y=-14).move(head)
    return join(foot.material('chrome', 'trim'), stalk.material('chrome', 'trim'), round_)


def wiper(x: float) -> Shape:
    """Arm and blade, parked; the pivot stands on the scuttle."""
    y = lambda a: 0.997 - 0.045 * a * a
    a = np.linspace(x + 0.045, x + 0.425, 9)
    p, n, side = SCREEN.line(np.stack([a, y(a)], 1), out=0.0008, step=0.13)
    blade = strip([(-0.0022, 0.0), (0.0022, 0.0), (0.0045, 0.010), (-0.0045, 0.010)], p, n, side).material('rubber', 'rubber')
    spine = strip([(-0.0045, 0.0095), (0.0045, 0.0095), (0.0025, 0.0150), (-0.0025, 0.0150)], p, n, side).material('steel', 'steel')
    foot, up = form.BONNET.at(x, -0.640)
    q, m = SCREEN.at(x + 0.24, y(x + 0.24))
    pivot = lathe([(0.017, -0.004), (0.015, 0.014), (0, 0.022)], 0, 9, wobble=0).aim(up).move(foot)
    line = spline([foot + up * 0.015, foot + up * 0.022 + [0.05, 0.004, 0.006], q + m * 0.019])
    arm = sweep(rounded(rect(0.013, 0.006, 0.0), 0.002, 1), line, size=lambda t: 1 - 0.35 * t, up=m, step=0.12, angle=26)
    return join(blade, spine, join(pivot, arm).material('steel', 'steel', 0.2)).wear(bare=0.3)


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
    """Pressed tin, lying on y = 0."""
    wide, tall = 0.430, 0.104
    sheet = pillow(rounded(rect(wide, tall, 0.0), 0.012, 1), 0.003, ((1.0, 0.0), (0.985, 1.0), (0.965, 0.75))).material('enamel', 'white')
    letters = text(words, 0.060, 0.0012, 'plate', style='flat', fine=0.3).move(0, 0.0021, 0.001).material('paint', 'oil_black', clean=True)
    screws = [lathe([(0.006, 0.0), (0.0035, 0.0028), (0, 0.0032)], 0, 7, wobble=0).move(x, 0.0021, 0) for x in (-0.196, 0.196)]
    return join(sheet, letters, *[s.material('steel', 'steel') for s in screws]).wear(bare=0.3)


BIRD = [(-1.00, 0.40), (-0.80, 0.50), (-0.72, 0.66), (-0.55, 0.76), (-0.36, 0.67), (-0.24, 0.47), (0.05, 0.37), (0.40, 0.25), (0.66, 0.08),
        (1.04, -0.14), (0.78, -0.24), (0.50, -0.34), (0.24, -0.52), (0.18, -0.88), (0.02, -0.88), (0.02, -0.59), (-0.26, -0.54), (-0.52, -0.31),
        (-0.62, 0.00), (-0.60, 0.22), (-0.76, 0.35)]


def bird(size: float, thick: float) -> Shape:
    """A partridge, plump and pleased with itself. It looks to the left."""
    return pillow(np.array(BIRD) * size / 2, thick, ((1.0, 0.3), (0.93, 1.0)))


def badge(r=0.050) -> Shape:
    """The maker's sign: the bird on red enamel in a plated ring, with its dark collar and barred flank."""
    ring_ = lathe([(r + 0.002, -0.022), (r + 0.0045, 0.002), (r + 0.002, 0.0095), (r - 0.004, 0.0085), (r - 0.0065, 0.004)], 0, 24, wobble=0)
    ring_.smooth(60).material('chrome', 'trim')
    # The red ground has points between ring and bird, where light reaches them, and none under the bird.
    slope = lathe([(r - 0.005, 0.0045), (r * 0.82, 0.0062)], 0, 16, wobble=0)
    ground = join(slope, _flat(disc(r * 0.82, 16), 0.0062)).smooth(60).material('enamel', 'tomato', clean=True)
    size = r * 1.42
    mark = bird(size, 0.0026).move(0, 0.0060, 0).material('enamel', 'cream', clean=True)
    bar = pillow(feather(size * 0.30, size * 0.075, 0.10, 3), 0.0010, ((1.0, 1.0),)).turn(y=-62)
    black = [bar.copy().move(size * (-0.02 + 0.09 * k), 0.0088, size * (0.15 - 0.075 * k)) for k in range(3)]
    black.append(pillow(disc(size * 0.035, 6), 0.0012, ((1.0, 1.0),)).move(-size * 0.29, 0.0086, -size * 0.27))
    return join(ring_, ground, mark, *[b.material('enamel', 'oil_black', clean=True) for b in black]).wear(bare=0.2, dirt=0.4)


def quarter_light(opening) -> Shape:
    """The bar between the front window and its little triangular one, with the catch."""
    line = opening[0]
    x = -0.185
    top = np.interp(x, line[:, 0], line[:, 1])
    p, n, side = HOUSE.under(0.010).line(np.linspace((x - 0.012, 0.930), (x, top + 0.006), 7), step=0.3)
    rubber = strip([(-0.012, -0.003), (0.012, -0.003), (0.010, 0.005), (-0.010, 0.005)], p, n, side).material('rubber', 'rubber')
    bar = strip([(-0.0055, 0.004), (0.0055, 0.004), (0.0040, 0.0095), (-0.0040, 0.0095)], p, n, side).material('chrome', 'trim')
    return join(rubber, bar).wear(bare=0.3)


def boot_fittings() -> list:
    """Lock, plate lamp and the name in the maker's handwriting."""
    skin, down = form.BOOT, form.BOOT.chart.down
    lamp = pillow(rounded(rect(0.250, 0.030, 0.0), 0.012, 2), 0.022, ((1.0, -0.1), (0.95, 0.7), (0.70, 1.0))).material('chrome', 'trim')
    lock = lathe([(0.017, -0.002), (0.0165, 0.005), (0.011, 0.007), (0.010, 0.005), (0, 0.005)], 0, 14, wobble=0).material('chrome', 'trim')
    name = text('Keklik', 0.052, 0.0032, 'brush', style='flat', fine=0.3).material('chrome', 'trim', clean=True)
    size = text('1300', 0.026, 0.003, 'badge', style='flat', fine=0.3).material('chrome', 'trim', clean=True)
    # On the lid a drawing runs downwards, so everything that has a top is turned round.
    return [skin.drape(lamp, 0, down(0.722)), skin.drape(lock, 0, down(0.788)), skin.drape(name, 0.400, down(0.775), 180, 0.0004),
            skin.drape(size, -0.465, down(0.785), 180, 0.0004)]


def fuel_cap() -> Shape:
    """On the right, high up behind the wheel."""
    lid = lathe([(0.041, -0.002), (0.040, 0.008), (0.027, 0.009), (0, 0.012)], 0, 18, wobble=0).smooth(50).material('chrome', 'trim')
    grip = box(0.058, 0.010, 0.012, 0, wobble=0).turn(y=20).move(0, 0.010, 0).material('chrome', 'trim')
    return BELT.drape(join(lid, grip), 1.560, 0.842).wear(bare=0.5)


def aerial() -> Shape:
    p, _ = BELT.at(-0.640, 0.925)
    foot = lathe([(0.015, -0.003), (0.014, 0.008), (0.006, 0.018), (0, 0.018)], 0, 10, wobble=0).move(p)
    rod = tube(spline([p + [0, 0.01, 0], p + [0.006, 0.30, 0.06], p + [0.010, 0.62, 0.155]]), 0.0026, sides=5, step=0.4)
    return join(foot, rod, ball(0.0055, 5, wobble=0).move(*(p + [0.010, 0.615, 0.154]))).material('steel', 'steel', 0.4)
