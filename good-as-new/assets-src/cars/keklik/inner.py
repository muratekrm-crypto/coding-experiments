"""What the Keklik shows when something stands open: the inner side of doors and lids, the posts they
close against, hinges, locks, seals, the boot, the tin over the wheels, and a plain floor.

Sections along an edge are drawn as (outwards from the lid or door, up from the skin). A door and its
frame share the gap in the middle: the door has its wall 30 mm inside, the post 8 mm.
"""
import numpy as np

from cars.keklik import bright, form
from cars.keklik.form import BELT, BONNET, BOOT, HOUSE, REAR_AXLE
from cars.keklik.sewn import loft
from cars.keklik.skin import Chart, Skin, outline, pillow, rows, spun, strip, swept
from lib import *
from lib.lean import bar, brick
from lib.shape import unit

PAINT, TIN = ('enamel', 'paint_a'), ('paint', 'charcoal')
DEEP, THIN = 0.070, 0.022           # thickness of a door below the waist and round the window
FLOOR = 0.262

HEM = [(-0.0062, -0.0022), (-0.0062, -0.0100), (-0.0031, -0.0100)]
DOOR_EDGE = [(-0.036, -DEEP), (-0.030, -DEEP, 0.004), (-0.030, -0.0145, 0.003), (-0.0032, -0.0128)]
POST = [(0.0040, -0.0130), (0.0210, -0.0130), (0.0210, -0.0310), (-0.0080, -0.0310, 0.003), (-0.0080, -0.0780), (-0.0360, -0.0780), (-0.0360, -0.0830), (0.030, -0.0830)]
TOP_POST = [(0.0040, -0.0130), (0.0040, -0.0270), (-0.0200, -0.0270), (-0.0200, -0.0320), (0.0200, -0.0320), (0.0200, -0.0125)]
GUTTER = [(0.0040, -0.0125), (0.0040, -0.0320), (-0.0150, -0.0320), (-0.0150, -0.0215), (-0.0185, -0.0215), (-0.0185, -0.0400)]


class Flat(Chart):
    """A side view as it is: (z, y)."""

    def ray(self, q):
        return np.column_stack([np.full(len(q), 0.40), q[:, 1], q[:, 0]]), np.tile([1.0, 0, 0], (len(q), 1))

    def back(self, p):
        return p[:, [2, 1]]

    def level(self, q):
        return q[:, 1]

    def flow(self, q):
        return q

    unflow = flow


def pan_at(p) -> np.ndarray:
    """How far out the inner tin of the doors lies: a calmer curve than the skin's, 70 mm inside it at
    most, that rises with the crease over the rear wheel."""
    y = p[:, 1] - np.maximum(form.crease(p[:, 2]) - form.crease(0.0), 0)
    return 0.769 - np.where(y > 0.67, 1.1, 0.4) * (y - 0.67) ** 2


PAN = Skin(lambda p: p[:, 0] - pan_at(p), Flat(), facing=-1)
PAN_BACK = Skin(lambda p: p[:, 0] - pan_at(p) - 0.026, Flat(), facing=-1)


def level(way, sunk=0.0, step=0.40) -> tuple:
    """A line round a doorway; up at the waist, where the skin bends in, its depth stays level, and it
    may be `sunk` to stay under the skin."""
    p, n, side = BELT.line([way], step=step, angle=30)
    p = p - [0, sunk, 0] * np.maximum(n[:, 1:2], 0)
    return p, unit(np.where(n[:, 1:2] > 0.2, [1.0, 0, 0], n)), side


def tube_on(p, n, side, u: float, v: float, r: float) -> Shape:
    """A rubber seal, soft and squeezed a little flat. It lies on metal, so it has no underside."""
    return swept(half_round(u, v, r), p, n, side, open_=True).material('rubber', 'rubber').wear(bare=0)


def half_round(u: float, v: float, r: float) -> np.ndarray:
    a = np.radians([-25, 45, 135, 205])
    return np.column_stack([u + np.cos(a) * r, v + np.sin(a) * r * 0.85, np.cos(a), np.sin(a)])


# --- doors ------------------------------------------------------------------------------------------------------

def door_shell(way, back: bool) -> Shape:
    """The inner tin of a right-hand door below the window. `way` is the line round it, from the waist
    in front down, along the sill and up again behind."""
    p, n, side = level(way)
    wall = swept(DOOR_EDGE, p, n, side, open_=True)
    wall.v[:, 0] = np.maximum(wall.v[:, 0], pan_at(wall.v))
    rim = rows(np.array([DOOR_EDGE[0][:2]]), p, n, side)[:, 0][:, [2, 1]]
    z0, z1, low, high = rim[0, 0], rim[-1, 0], rim[:, 1].min(), 0.9345
    rim = np.concatenate([rim[::-1], [[z0, high], [z1, high]]])
    keep = np.linalg.norm(rim - np.roll(rim, 1, 0), axis=1) > 1e-5
    a, b = z0 + 0.075, z1 - (0.13 if back else 0.075)
    middle = (a + b) / 2
    holes = [rounded([(a, low + 0.085), (middle - 0.040, low + 0.085), (middle - 0.040, 0.70), (a, 0.70)], 0.045, 2),
             rounded([(middle + 0.040, low + 0.085), (b, low + 0.085 + (0.12 if back else 0)), (b, 0.70), (middle + 0.040, 0.70)], 0.045, 2)]
    pan = PAN.panel([(rim[keep], 'weld')], 0.0, holes=[(h, 0.0, 0.010) for h in holes], step=0.5, angle=12)
    behind = [np.concatenate([h.min(0) - 0.04, h.max(0) + 0.04]) for h in holes]
    dark = [PAN_BACK.sheet(np.array([(p0, q0), (p1, q0), (p1, q1), (p0, q1)]), step=0.6, angle=12) for p0, q0, p1, q1 in behind]
    # From there to the window, and the slot the glass goes down in.
    z = np.linspace(z0, z1, 5)
    edge = HOUSE.under(THIN).lift(np.stack([z, np.full(5, high)], 1))[0]
    ledge = Shape.grid(np.stack([PAN.lift(np.stack([z, np.full(5, high)], 1))[0], edge + [0.004, 0.003, 0]], 1), False, False)
    if ledge.face_vectors().sum(0)[1] < 0:
        ledge._turn_inside_out()
    ends = []
    for k, way_ in ((0, 1), (-1, -1)):
        at = p[k] - side[k] * 0.030
        low_ = PAN.lift([[at[2], min(at[1] - 0.004, high - 0.010)], [at[2], high]])[0]
        # Up behind the foot of the window frame, or one looks past it when one sits inside.
        up = HOUSE.under(THIN).lift([[at[2], high + 0.0225]])[0][0]
        beyond = lambda x, more: max(x, low_[1][0] + more)
        ends.append(_sheet([at - [0.012, 0.004, 0], low_[0], low_[1], [beyond(edge[k, 0] - 0.012, 0.001), high + 0.003, at[2]], [beyond(up[0] - 0.020, 0.002), *up[1:]],
                            [beyond(up[0], 0.004), *up[1:]], [at[0] - 0.012, high + 0.003, at[2]]], at - [0, 0, way_]))
        # And round the corner to where pan and ledge begin.
        begin = (z0, z1)[k] + 0.002 * way_
        inner_, over = low_[1], np.array([beyond(edge[k, 0], 0.003), high + 0.003, at[2]])
        for one, two, seen in ((low_[0], inner_, [-1, 0, 0]), (inner_, over, [0, 1, 0])):
            ends.append(_sheet([one, two, [*two[:2], begin], [*one[:2], begin]], one + seen))
    slot = strip([(-0.006, 0.001), (0.004, 0.001), (0.004, 0.009), (-0.006, 0.009)], edge + [-0.008, 0, 0], np.repeat([[0, 1.0, 0]], 5, 0), np.repeat([[1.0, 0, 0]], 5, 0))
    return join(join(wall, pan, ledge.project(seed=2), *ends).material(*PAINT), join(dark).material('paint', 'soot', -0.8).wear(dirt=1.4), slot.material('rubber', 'rubber'), *_drains(way))


def _dark(q) -> Shape:
    s = Shape.from_faces(np.column_stack([q[:, 0], 0 * q[:, 0], -q[:, 1]]), [np.arange(len(q))])
    if s.face_normals()[0, 1] < 0:
        s._turn_inside_out()
    return s.project().material('paint', 'soot', -0.9).wear(dirt=0, bare=0)


def _drains(way) -> list:
    """Three holes along the lower edge, where the rain that ran down the glass gets out again."""
    low = way[:, 1].min()
    flat = way[way[:, 1] < low + 0.002]
    p, n, side = BELT.line([np.linspace(flat[0], flat[-1], 5)], step=9, angle=90)
    out = []
    for k in (0.18, 0.5, 0.82):
        at = p[0] + (p[-1] - p[0]) * k - side[0] * 0.0296 - n[0] * 0.045
        out.append(_dark(rounded(rect(0.011, 0.026, 0.0), 0.005, 2)).aim(side[0], up=(0, 0, 1)).move(at))
    return out


def window_frame(runs, r, opening, corners) -> Shape:
    """The inner half of the frame round a window, with the flange that hides behind the outer half."""
    step = ((0.0015, -0.0008), (0.0022, -0.0072), (0.0200, -0.0074))
    runs = [x if isinstance(x, tuple) else (x, step) for x in runs]
    return HOUSE.under(THIN, -1).panel(runs, r, holes=[(opening, corners, 0.011)], bend=0.003, step=0.3, angle=24)


HINGES = (0.445, 0.690)             # heights of a door's two hinges


def door_pivot(z: float):
    """Where a right-hand door turns, close under the skin and right behind the gap, so that its edge
    swings clear of the panel in front."""
    p, n = BELT.at(z, 0.60)
    return p - n * 0.0095 + [0, 0, -0.0035]


def ribbon(points, across, width: float, thick: float) -> Shape:
    """A strap of flat iron bent along a line, its width along `across`."""
    q, across = np.asarray(points, float), unit(np.asarray(across, float)[None])[0]
    ahead = unit(np.diff(q, axis=0))
    up = unit(np.cross(across, ahead))
    m = np.concatenate([up[:1], unit(up[:-1] + up[1:]), up[-1:]])
    k = 1 / np.maximum((m * np.concatenate([up, up[-1:]])).sum(1), 0.5)
    m = m * k[:, None] * thick / 2
    w = across * width / 2
    rows_ = np.stack([q - w - m, q + w - m, q + w + m, q - w + m], 1)
    ends = Shape.from_faces(np.concatenate([rows_[0], rows_[-1]]), [(0, 1, 2, 3), (7, 6, 5, 4)])
    body = Shape.grid(rows_, False, True)
    if (body.face_vectors() * (body.face_centres() - np.repeat((q[1:] + q[:-1]) / 2, 4, 0))).sum() < 0:
        body._turn_inside_out()
    if ends.face_vectors()[0] @ (q[0] - q[1]) < 0:
        ends._turn_inside_out()
    return join(body.smooth(35), ends).project(seed=2)


def _strap(z: float, y: float, line, tall: float) -> Shape:
    """A bent strap of 4 mm: `line` as (u, v) from the skin at the gap."""
    p, n = BELT.at(z, 0.60)
    q = np.array([p + n * v + np.array([0, 0, u]) for u, v in line])
    q[:, 1] = y
    return ribbon(q, (0, 1, 0), tall, 0.0040).material('steel', 'zinc')


def door_hinges(z: float) -> tuple[Shape, Shape, list]:
    """What sits on the post, what sits on the door, and where the door's four bolts go."""
    pivot = door_pivot(z)
    post, leaf, bolts = [], [], []
    for y in HINGES:
        pin = np.array([pivot[0], y, pivot[2]])
        post.append(bar(pin - [0, 0.031, 0], pin + [0, 0.031, 0], 0.0050, 6).material('steel', 'steel'))
        post.append(_strap(z, y, [(-0.0035, -0.013), (0.0, -0.0245), (0.0098, -0.0340), (0.0098, -0.068)], 0.030))
        for s in (-1, 1):
            leaf.append(bar(pin + [0, s * 0.017, 0], pin + [0, s * 0.029, 0], 0.0072, 7).material('steel', 'zinc'))
        # The door's half hangs from the pin; the bolts go in from the gap, one above the other's shoulder.
        leaf.append(_strap(z, y, [(-0.0035, -0.012), (0.0060, -0.0200), (0.0260, -0.0225), (0.0280, -0.0300), (0.0280, -0.0690)], 0.056))
        for s in (-1, 1):
            p, n = BELT.at(z, 0.60)
            bolts.append((p - n * 0.049 + np.array([0, y - 0.60 + s * 0.0155, 0.0258]), (0, 0, -1)))
    return join(post), join(leaf), bolts


def latch(z: float) -> tuple[Shape, Shape]:
    """The claw in the door's edge and the loop on the post it bites into."""
    p, n = BELT.at(z, 0.735)
    face = p - n * 0.046
    lay = lambda x, y, z_, *size: box(*size, 0, wobble=0).move(face[0] + x, y, face[2] + z_)
    plate_ = pillow(rounded(rect(0.044, 0.105, 0.0), 0.006, 1), 0.0035, ((1.0, 0.0), (0.95, 1.0))).aim('z', up='y').move(face[0], 0.735, face[2] - 0.0285)
    claw = [lay(0.004, 0.735 + d, -0.0265, 0.020, 0.010, 0.012) for d in (-0.024, 0.012)]
    ears = [bright.screw(0.0055).aim('z').move(face[0] + x, 0.735 + y, face[2] - 0.0250) for x, y in ((-0.012, -0.040), (0.012, 0.040))]
    loop = ribbon([(face[0] + x, 0.735, face[2] + w) for x, w in ((-0.012, -0.0075), (-0.012, -0.0185), (0.012, -0.0185), (0.012, -0.0075))], (0, 1, 0), 0.007, 0.006)
    base = pillow(rounded(rect(0.046, 0.040, 0.0), 0.004, 1), 0.0032, ((1.0, 0.0), (0.95, 1.0))).aim('-z', up='y').move(face[0], 0.735, face[2] - 0.0082)
    return join(join(plate_, *claw).material('steel', 'zinc'), *ears), join(loop, base).material('steel', 'steel').wear(bare=0.8)


# --- the posts --------------------------------------------------------------------------------------------------

def posts(ways, over, middle: float) -> Shape:
    """The frame the doors of the right side close against, with its rubbers. `ways` are the lines
    round both doors, `over` that of the window frames from the front foot over the top to the back."""
    front, back = ways
    foot = lambda way: int(np.argmax(way[:, 1] < way[:, 1].min() + 1e-6))
    last = len(front) - 1 - foot(front[::-1])
    whole = np.concatenate([front[:last], back[foot(back) + 1:]])
    p, n, side = level(whole, 0.014)
    parts = [swept(POST, p, n, side, open_=True)]
    for k in (0, -1):       # what one looks down on at the feet of the pillars
        parts.append(_sheet([p[k] + side[k] * c[0] + n[k] * c[1] for c in POST[:-1]] + [p[k] + side[k] * 0.021 - n[k] * 0.083], p[k] + [0, 1, 0]))
    rubber = [tube_on(*level(way, 0.014), -0.0270, -0.0735, 0.0052) for way in ways]
    p, n, side = level(np.concatenate([[[middle, 0.325]], front[-1:]]), 0.014)
    parts.append(swept([(-0.036, -0.086), (0.036, -0.086), (0.036, -0.078), (0.008, -0.078), (0.008, -0.031, 0.003), (-0.008, -0.031, 0.003), (-0.008, -0.078), (-0.036, -0.078)], p, n, side))
    # The lower half is a T of folded tin and ends at the waist. A cap of tin closes it, and a block
    # behind it the way out between the two doors.
    wide, slim, top = 0.0365, 0.0262, 0.9142
    lid = [(0.6665, -wide), (0.6665, wide), (0.6910, wide), (0.6910, slim), (0.7345, slim), (0.7345, -slim), (0.6910, -slim), (0.6910, -wide)]
    parts.append(loft([[(x + k, y, middle + z * s_) for x, z in lid] for y, s_, k in ((0.8900, 1.0, 0), (top - 0.0018, 1.0, 0), (top, 0.955, 0.0012))], angle=30))
    p, n, side = HOUSE.line([over], step=0.34, angle=24)
    if side[len(side) // 2] @ [0, 1, 0] < 0:
        side = -side
    parts.append(swept(TOP_POST, p, n, side, open_=True))
    rubber.append(tube_on(p, n, side, -0.0135, -0.0248, 0.0036))
    top = float(np.interp(middle, over[:, 0], over[:, 1]))
    p, n, side = HOUSE.line([np.array([[middle, 0.905], [middle, top]])], step=0.3, angle=20)
    parts.append(swept([(-0.024, -0.033), (0.024, -0.033), (0.024, -0.027), (-0.024, -0.027)], p, n, side))
    return join(join(parts).material(*PAINT), *rubber)


# --- lids -------------------------------------------------------------------------------------------------------

def lid_back(skin, runs, r, border, windows, deep: float, calm=1.0) -> Shape:
    """The inner side of a lid: the back of its skin, a folded hem all round, and a pressed frame. Less
    than `calm` it has the points to be bent."""
    p, n, side = skin.line(runs, r, closed=True, step=0.30, angle=30)
    hem = swept(HEM, p, n, side, closed=True, open_=True)
    q = skin.under(0.0025, -1)
    back = q.sheet(q._rim(outline(runs, r), 0.0055, 0.05, 14)[0], step=0.4 * calm, angle=24 * calm)
    inner = skin.under(deep, -1)
    frame = inner.panel([(border, deep - 0.003)], 0.0, holes=[(w, 0.0, deep - 0.0045) for w in windows], gap=0.0, bend=0.004, step=0.5 * calm, angle=26 * calm)
    return join(hem, back, frame)


def bonnet_windows(side: float, z0: float) -> tuple[np.ndarray, list]:
    """The frame's own edge, and the holes that leave its ribs standing: a fan that opens from the lock."""
    a, z1 = side - 0.112, -1.700
    border = rounded([(-a, z0 - 0.018), (a, z0 - 0.018), (a, z1 + 0.06), (a - 0.10, z1), (-a + 0.10, z1), (-a, z1 + 0.06)], 0.030, 2)
    holes = []
    for s in (-1, 1):
        for q in ([(0.030, -1.600), (0.048, z0 - 0.090), (0.235, z0 - 0.090)], [(0.115, -1.630), (0.305, z0 - 0.090), (0.505, z0 - 0.090), (0.505, -1.58), (0.43, -1.630)]):
            holes.append(rounded([(x * s, z) for x, z in q], 0.030, 2))
    return border, holes


BONNET_HINGE = 0.545                # x of the arms


def bonnet_hinges(axis, z0: float) -> tuple[Shape, Shape, list]:
    """Two cranked arms, their brackets on the scuttle, and the four places for the bonnet's bolts."""
    fixed, moving, bolts = [], [], []
    for s in (-1, 1):
        x = s * BONNET_HINGE
        under = BONNET.under(0.0225)
        a, b = under.at(x, z0 - 0.028), under.at(x, z0 - 0.118)
        pin = np.array([x, axis[1] - 0.030, axis[2] + 0.004])
        line = [pin, pin + [0, 0.008, -0.020], a[0] - a[1] * 0.006 + [0, 0, 0.010], a[0] - a[1] * 0.002, b[0] - b[1] * 0.002]
        moving.append(ribbon(line, (1, 0, 0), 0.030, 0.0045))
        fixed.append(ribbon([pin + [0, -0.018, 0.014], pin + [0, 0.010, 0.014], pin + [0, 0.018, 0.030]], (1, 0, 0), 0.052, 0.004))
        fixed += [ribbon([pin + [d, 0, 0.014], pin + [d, 0, -0.012]], (0, 1, 0), 0.030, 0.004) for d in (-0.021, 0.021)]
        fixed.append(bar(pin - [0.026, 0, 0], pin + [0.026, 0, 0], 0.0055, 7))
        bolts += [(under.at(x, z0 - k)[0] - under.at(x, z0 - k)[1] * 0.0045, -under.at(x, z0 - k)[1]) for k in (0.052, 0.098)]
    return join(fixed).material('steel', 'zinc'), join(moving).material('steel', 'zinc'), bolts


def bonnet_lock(z: float) -> Shape:
    """The pin that goes into the catch, with its spring, and two rubber stops."""
    under = BONNET.under(0.0225, -1)
    p, n = under.at(0, z)
    t = np.linspace(0, 3 * 2 * np.pi, 16)
    coil = tube(Curve(np.column_stack([np.cos(t) * 0.0105, t / t[-1] * 0.036, np.sin(t) * 0.0105])), 0.0018, sides=3, step=1, angle=45).aim(n).move(p)
    pin = spun([(0.0050, 0.0), (0.0050, 0.050), (0.0080, 0.053), (0.0070, 0.061), (0.0, 0.0640)], 9).aim(n).move(p)
    foot = spun([(0.0230, 0.0), (0.0225, 0.0035), (0.0110, 0.0045)], 12).aim(n).move(p)
    stops = []
    for s in (-1, 1):
        q, m = under.at(s * 0.50, z + 0.030)
        stops.append(spun([(0.0105, 0.0), (0.0125, 0.008, 0.004), (0.0085, 0.017), (0.0, 0.018)], 9).aim(m).move(q))
    return join(join(coil, pin, foot).material('steel', 'zinc'), *[x.material('rubber', 'rubber') for x in stops])


def boot_windows(side: float, front: float, rear: float) -> tuple[np.ndarray, list]:
    a = side - 0.050
    border = rounded([(-a, front + 0.045), (a, front + 0.045), (a, rear - 0.040), (-a, rear - 0.040)], 0.030, 2)
    down = BOOT.chart.down
    holes = []
    for s in (-1, 1):
        holes.append(rounded([(s * x, z) for x, z in ((0.045, front + 0.095), (0.33, front + 0.095), (a - 0.05, front + 0.21), (a - 0.05, down(0.865)), (0.045, down(0.865)))], 0.032, 2))
        holes.append(rounded([(s * x, z) for x, z in ((0.075, down(0.775)), (a - 0.05, down(0.775)), (a - 0.05, rear - 0.085), (0.075, rear - 0.085))], 0.028, 2))
    return border, holes


BOOT_HINGE = 0.405


def boot_hinges(axis) -> tuple[Shape, Shape, list]:
    """Goose-necks: they reach down into the boot and round the edge of the opening."""
    fixed, moving, bolts = [], [], []
    for s in (-1, 1):
        x = s * BOOT_HINGE
        under = BOOT.under(0.0205)
        a, b = under.at(x, axis[2] + 0.058)[0], under.at(x, axis[2] + 0.145)[0]
        pin = np.array([x, axis[1], axis[2]])
        neck = [pin, pin + [0, -0.040, 0.008], pin + [0, -0.058, 0.020], pin + [0, -0.060, 0.040], a + [0, -0.014, -0.004], a + [0, -0.004, 0.012], b + [0, -0.003, 0]]
        moving.append(ribbon(neck, (1, 0, 0), 0.026, 0.0065))
        moving.append(pillow(rounded(rect(0.050, 0.118, 0.0), 0.010, 1), 0.0035, ((1.0, 0.0), (0.93, 1.0))).turn(x=180).move(*((a + b) / 2 - [0, 0.0005, 0])))
        fixed += [bar(pin - [0.030, 0, 0], pin + [0.030, 0, 0], 0.0055, 7), *[ribbon([pin + [d, 0.014, 0], pin + [d, -0.018, 0]], (0, 0, 1), 0.034, 0.004) for d in (-0.021, 0.021)]]
        for k in (0.066, 0.137):
            p, n = under.at(x + s * 0.0, axis[2] + k)
            bolts.append((p - n * 0.0045 + [s * 0.017 * (1 if k < 0.1 else -1), 0, 0], -n))
    return join(fixed).material('steel', 'zinc'), join(moving).material('paint', 'charcoal', 0.3), bolts


def boot_catch(z: float) -> Shape:
    """The lock's inner half: a claw on a plate."""
    p, n = BOOT.under(0.0205, -1).at(0, z)
    plate_ = pillow(rounded(rect(0.085, 0.060, 0.0), 0.008, 1), 0.004, ((1.0, 0.0), (0.95, 1.0)))
    claw = brick(0.018, 0.030, 0.012, 0.003, wobble=0).move(0, 0.002, 0.012)
    return join(plate_, claw).aim(n, up='y').move(p).material('steel', 'zinc')


def boot_frame(runs) -> Shape:
    """The gutter round the boot's opening: rain that gets past the gap runs along it and out at the corners."""
    p, n, side = BOOT.line(runs, 0.012, closed=True, step=0.32, angle=30)
    metal = swept(GUTTER, p, n, side, closed=True, open_=True).material(*PAINT).wear(dirt=1.8)
    seal = swept(half_round(-0.0167, -0.0185, 0.0062), p, n, side, closed=True, open_=True)
    return join(metal, seal.material('rubber', 'rubber').wear(bare=0))


def boot_tub(runs, low: float, side: float, back_z: float, seat_z: float) -> Shape:
    """Walls that hang from the gutter all round, and a floor with ribs: in the car's own colour,
    because nobody paid for another."""
    p, n, out = BOOT.line(runs, 0.012, closed=True, step=0.3, angle=26)
    top = p - out * 0.0185 - n * 0.0385
    foot = np.column_stack([np.clip(top[:, 0], -side, side), np.full(len(top), low), np.clip(top[:, 2], seat_z, back_z)])
    foot[np.abs(top[:, 0]) > side - 0.03, 0] = np.sign(top[np.abs(top[:, 0]) > side - 0.03, 0]) * side
    walls = Shape.grid(np.stack([top, foot], 1), True, False)
    if (walls.face_vectors() * ([0, 0.6, 1.5] - walls.face_centres())).sum() < 0:
        walls._turn_inside_out()
    base = _sheet([(-side, low, seat_z), (-side, low, back_z), (side, low, back_z), (side, low, seat_z)], (0, 1, 1.5))
    ribs = [brick(0.030, 0.006, back_z - seat_z - 0.10, 0.002, open_=('-y',), wobble=0).move(x, low, (seat_z + back_z) / 2) for x in (-0.36, -0.12, 0.12, 0.36)]
    return join(walls.smooth(40).project(seed=8), base, *ribs).material(*PAINT).wear(dirt=1.5)


def _sheet(points, seen_from) -> Shape:
    """One flat piece of tin that shows its face to the point `seen_from`."""
    s = Shape.from_faces(np.array(points, float), [np.arange(len(points))])
    if s.face_normals()[0] @ (np.asarray(seen_from) - s.v[0]) < 0:
        s._turn_inside_out()
    return s.project(seed=1)


# --- below and inside ------------------------------------------------------------------------------------------------

def wheel_house(axle: float, arch, inner: float) -> Shape:
    """The tin over a wheel on the right: a barrel along the arch, closed towards the car, with a seam and
    stones flung against it for twenty years."""
    a = arch[::4] if len(arch) % 4 == 1 else np.concatenate([arch[::4], arch[-1:]])
    c = np.array([axle, 0.30])
    a = c + (a - c) * 1.015
    skin = BELT.lift(np.stack([a[:, 0], np.maximum(a[:, 1], 0.25)], 1))[0][:, 0] - 0.017
    rows = [np.column_stack([skin, a[:, 1], a[:, 0]])]
    for x, k in ((0.715, 1.0), (0.700, 1.035), (inner + 0.03, 1.035), (inner, 1.0)):
        q = c + (a - c) * k
        rows.append(np.column_stack([np.full(len(a), x), np.maximum(q[:, 1], a[:, 1].min()), q[:, 0]]))
    barrel = Shape.grid(np.stack(rows, 1), False, False)
    if (barrel.face_vectors() * ([0, c[1], axle] - barrel.face_centres()) * [0, 1, 1]).sum() < 0:
        barrel._turn_inside_out()
    wall = Shape.from_faces(rows[-1], [np.arange(len(a))])
    if wall.face_normals()[0, 0] < 0:
        wall._turn_inside_out()
    return join(barrel.smooth(50), wall).project(seed=4).material('paint', 'charcoal', -0.4).wear(dirt=2.0)


def cabin_sides(ways, arch, seat_z: float, side: float) -> Shape:
    """Plain painted tin beside the feet, behind the back door and under the rear screen, up to where the
    cabin's own trim begins, and the bulges of the rear wheels in cabin and boot."""
    parts, line = [], np.array([REAR_AXLE, 0.30]) + (arch[::5] - [REAR_AXLE, 0.30]) * 1.075
    z, y = line[:, 0].copy(), np.maximum(line[:, 1], 0.285)
    z[np.argmin(np.abs(z - seat_z))] = seat_z
    walls = []
    for way, place, far in ((ways[0], ways[0][0, 0], (0.665, -0.70)), (ways[1], ways[1][-1, 0], (side, seat_z))):
        p, n, _ = level(way, 0.014, 0.10)
        near = (p - n * 0.0826)[(np.abs(p[:, 2] - place) < 0.12) & (p[:, 1] > 0.305)]
        near = near[np.argsort(near[:, 1])]
        near = np.concatenate([near[:1] * [1, 0, 1] + [0, FLOOR, 0], near[:-1:2], near[-1:]])
        columns = []
        for t in np.linspace(0, 1, 5 if far[1] > 0 else 2):
            x, y_, z_ = near.T
            z_ = z_ + (far[1] - z_) * t
            y_ = y_ + (np.linspace(FLOOR, 0.92, len(near)) - y_) * t
            over = np.interp(z_, z, y) + np.arange(len(near)) * 0.0006 if far[1] > 0 else 0
            columns.append(np.column_stack([x + (far[0] - x) * t, np.maximum(y_, over), z_]))
        walls.append(np.stack(columns, 1))
    outer = np.interp(z, [0.86, seat_z], [0.745, side])
    for s in (-1, 1):
        for wall in walls:
            sheet = Shape.grid(wall * [s, 1, 1], False, False)
            if sheet.face_vectors().sum(0)[0] * s > 0:
                sheet._turn_inside_out()
            parts.append(sheet.smooth(40).project(seed=6))
        rows = np.stack([np.column_stack([s * np.full(len(z), a) if np.isscalar(a) else s * a, y * k + 0.3 * (1 - k), z]) for a, k in ((outer, 1.0), (0.558, 1.0), (0.546, 0.965))], 1)
        bulge = Shape.grid(rows, False, False)
        if bulge.face_vectors().sum(0)[1] < 0:
            bulge._turn_inside_out()
        parts.append(join(bulge.smooth(50), _sheet(rows[:, 2], (0, 0.4, REAR_AXLE))).project(seed=7))
        parts.append(_sheet([(s * 0.702, b, c) for b, c in ((0.255, -0.56), (0.315, -0.56), (0.315, 0.86), (0.255, 0.86))], (0, 0.3, 0)))
    parts.append(_sheet([(-side, FLOOR, seat_z - 0.003), (side, FLOOR, seat_z - 0.003), (side, 0.915, seat_z - 0.003), (-side, 0.915, seat_z - 0.003)], (0, 0.6, 0)))
    shelf = _sheet([(-0.60, 0.915, 1.02), (-0.56, 0.915, 1.240), (0.56, 0.915, 1.240), (0.60, 0.915, 1.02)], (0, 1.2, 1.1))
    return join(*parts, shelf).material(*PAINT)


def floor() -> Shape:
    """One pressed sheet from the bulkhead to the back seat, tunnel and all, seen from above and below. It
    is only here until the car has its real underside."""
    wide = 0.742
    line = [(-0.700, 0.46), (-0.560, FLOOR), (0.62, FLOOR), (0.72, 0.33), (1.10, 0.40), (1.185, 0.30)]
    half = [0.665, wide, wide, 0.60, 0.60, 0.60]
    across = [(-1.0, 0.0), (-0.21, 0.0), (-0.13, 0.115), (0.13, 0.115), (0.21, 0.0), (1.0, 0.0)]
    rows = [[(h * u if abs(u) == 1 else u * 0.72, y + v * (1.0 if y < 0.31 else 0.75 if z < 0 else 0.15), z) for u, v in across] for (z, y), h in zip(line, half)]
    up = Shape.grid(np.array(rows), False, False).smooth(35)
    if up.face_normals()[:, 1].sum() < 0:
        up._turn_inside_out()
    down = up.copy().move(0, -0.0015, 0)
    down._turn_inside_out()
    tail = _sheet([(-0.60, 0.2985, 1.185), (0.60, 0.2985, 1.185), (0.60, 0.2985, 1.875), (-0.60, 0.2985, 1.875)], (0, 0, 1.5))
    return join(up.project(seed=1).material(*PAINT), join(down.project(seed=2), tail).material(*TIN).wear(dirt=1.8))
