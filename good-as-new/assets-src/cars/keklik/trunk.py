"""The boot of the Keklik: spare wheel, jack, a roll of tools, and between them a trough in which a bottle
can roll. Below: the empty places where the game puts what people leave.
"""
import numpy as np

from lib import *
from lib.lean import bar, brick, cut_out, limb, peg, wire
from lib.shape import unit
from cars.keklik.sewn import flat, loft, skin, stack
from cars.keklik.wheel import RADIUS, RIM, WIDTH

FLOOR = 0.3050            # just above the ribs of the boot
WELL = (-0.300, 1.225, 0.300, 1.800)        # x0, z0, x1, z1


def spare() -> Shape:
    """A wheel lying on y = 0 round its axle: a tyre worn down before it came here, a rim without a cap,
    and a yellow cross from the last time somebody thought of its air."""
    r, w = RADIUS - 0.004, WIDTH / 2
    q = [(RIM + 0.064, -w * 1.02), (r - 0.010, -w * 0.84), (r, -w * 0.62), (r, w * 0.62), (r - 0.010, w * 0.84), (RIM + 0.060, w * 1.02), (RIM + 0.030, w * 0.96), (RIM - 0.004, w * 0.72)]
    tyre = lathe(q, 0, 17, wobble=0).smooth(46).material('rubber', 'rubber')
    band = lathe([(RIM + 0.006, w * 0.86), (RIM - 0.007, w * 0.78), (RIM - 0.026, w * 0.10), (RIM - 0.050, w * 0.26), (0.120, w * 0.50), (0.098, w * 0.30), (0.036, w * 0.30), (0.030, w * 0.10)], 0, 14, wobble=0).smooth(38).material('paint', 'zinc')
    holes = [flat(disc(0.0150, 6, (np.cos(a) * 0.143, np.sin(a) * 0.143)), 'soot', w * 0.312, 'rubber', clean=True).warp(lambda p: p + np.outer((0.143 - np.hypot(p[:, 0], p[:, 2])) * 0.42, [0, 1, 0])) for a in np.arange(8) / 8 * 2 * np.pi]
    chalk = [flat([(-0.022, -0.004), (0.022, -0.004), (0.022, 0.004), (-0.022, 0.004)], 'yellow', w * 1.035, 'paint').turn(y=k).move(0, 0, -(RIM + 0.052)) for k in (45, -45)]
    return join(tyre, band.paint('dirt', 0.5), *holes, *chalk)


def jack() -> Shape:
    """A pillar on a foot, an arm that climbs along a screw, a crank. It carries a car, just."""
    iron, red = ('steel', 'iron'), ('paint', 'tomato')
    foot = stack((0.110, 0.090, 0.012, 0), (0.110, 0.090, 0.012, 0.008), (0.070, 0.055, 0.010, 0.020)).material(*red)
    pillar = brick(0.034, 0.330, 0.034, 0.004, wobble=0, open_=('-y',)).move(0, 0.018, 0).material(*red)
    screw = bar((0, 0.345, 0), (0, 0.372, 0), 0.0085, 6).material(*iron)
    slide = brick(0.050, 0.052, 0.052, 0.005, wobble=0).move(0, 0.150, 0).material(*iron)
    arm = loft([[(-0.013, 0.160, z), (0.013, 0.160, z), (0.013, 0.160 + h, z), (-0.013, 0.160 + h, z)] for z, h in ((-0.024, 0.032), (-0.080, 0.028), (-0.118, 0.018))]).material(*iron)
    crank = wire([(0, 0.368, 0), (0, 0.378, 0), (0.090, 0.382, 0.008), (0.098, 0.440, 0.010)], 0.0058, 5).material('steel', 'zinc')
    return join(foot, pillar, screw, slide, arm, crank, limb([(0.0975, 0.412, 0.009), (0.0985, 0.4400, 0.010), (0.0995, 0.462, 0.0105)], [0.0085, 0.0110, 0.0090], 7, ('wood', 'oak')))


def tools() -> Shape:
    """Sailcloth, sewn into pockets once, rolled round five spanners and tied with a bootlace."""
    n = 13
    a = np.linspace(0, 1.5 * 2 * np.pi, n)
    r = 0.022 + 0.0048 * a / (2 * np.pi) * 1.5
    y, z = np.cos(a) * r * 0.86, np.sin(a) * r * 1.08
    rows = [np.column_stack([np.full(n, x) + 0.002 * np.sin(a * 2 + x * 30), y * k, z * k]) for x, k in ((-0.140, 0.95), (-0.063, 1.03), (-0.045, 0.93), (-0.027, 1.02), (0.046, 1.02), (0.064, 0.93), (0.082, 1.02), (0.140, 0.97))]
    roll = skin(rows, away=(0, 0, 0), angle=60)
    in_ = skin(np.array(rows)[[-2, -1]] * [1, 0.97, 0.97], towards=(0.11, 0, 0))
    laces = [tube(Curve([(x, np.cos(t) * 0.0320, np.sin(t) * 0.0395) for t in np.linspace(0, 2 * np.pi, 10)[:-1]], True), 0.0026, sides=3, step=1, angle=40).material('rope', 'tomato') for x in (-0.045, 0.064)]
    ends = []
    for k, (dy, dz, out, w) in enumerate(((0.006, -0.012, 0.034, 0.013), (-0.004, 0.008, 0.050, 0.016))):
        q = rounded([(0.0, -w * 0.4), (out, -w * 0.4), (out + 0.012, -w), (out + 0.030, -w * 0.9), (out + 0.018, -w * 0.25), (out + 0.018, w * 0.25), (out + 0.030, w * 0.9), (out + 0.012, w), (out, w * 0.4), (0.0, w * 0.4)], 0.001, 1)
        ends.append(cut_out(q, 0.0055, 0.001).turn(x=70 + 15 * k).move(0.118, dy, dz).material('steel', 'steel'))
    return join(join(roll, in_).material('weave', 'olive'), *laces, *ends)


def lining() -> Shape:
    """Linoleum left over from a kitchen, and two battens that keep the trough: nothing gets out, everything rolls."""
    x0, z0, x1, z1 = WELL
    sheet_ = skin([[(x, FLOOR + 0.003 + (0.004 if x > 0.53 else 0), z) for x in np.linspace(-0.540, 0.540, 7)] for z in np.linspace(1.200, 1.835, 4)], towards=(0, 3, 1.5)).material('resin', 'green_dark', -0.6)
    lines = [flat([(x - 0.0022, -1.83), (x + 0.0022, -1.83), (x + 0.0022, -1.205), (x - 0.0022, -1.205)], 'wool_cream', FLOOR + 0.0036, 'paint') for x in np.arange(-0.48, 0.50, 0.12)]
    battens = [brick(0.024, 0.026, z1 - z0, 0.003, cuts=(0, 0, 2), open_=('-y',)).move(x, FLOOR + 0.002, (z0 + z1) / 2).material('wood', 'pine') for x in (x0 - 0.012, x1 + 0.012)]
    return join(sheet_.paint('dirt', 0.6), *lines, *battens).paint('bare', near((0.05, FLOOR, 1.55), 0.24) * 0.6)


def trunk(pack) -> None:
    pack.add('boot_mat', lining())
    at, way = np.array([-0.425, FLOOR + 0.306, 1.530]), unit(np.array([1.0, 0.16, 0]))
    slot = pack.add('slot:spare', spare(), at=at, aim=way, up=(0, 1, 0))
    pack.grip('spare', at + [0.05, 0.300, 0], aim='y', parent=slot)
    # What holds them: a wing nut each. A third too big, and still nobody finds it at night.
    ear = rounded([(0.004, 0.002), (0.030, 0.008), (0.034, 0.024), (0.024, 0.028), (0.008, 0.012)], 0.004, 1)
    wing = join(lathe([(0.0125, 0), (0.0115, 0.014), (0, 0.016)], 0, 8, wobble=0).smooth(50),
                *[cut_out(ear * [s, 1], 0.005, 0.001).move(0, -0.0025, 0).aim('z', up='y') for s in (1, -1)]).material('steel', 'zinc')
    bridge = join(brick(0.012, 0.030, 0.150, 0.003, wobble=0).centre().move(0.012, 0, 0).material('steel', 'zinc'), peg((-0.100, 0, 0), (0.030, 0, 0), 0.0055, 6).material('steel', 'steel'))
    hub = at + way * 0.026
    pack.add('spare_bridge', bridge, at=hub, turn=(0, 0, 9), parent=slot)
    first = pack.add('bolt:spare_wing', wing, at=hub + way * 0.020, aim=way, up='y', parent='spare_bridge', allow=('floating',))
    j = np.array([0.455, FLOOR + 0.006, 1.700])
    slot = pack.add('slot:jack', jack(), at=j, turn=(0, 0, 0))
    pack.grip('jack', j + [0, 0.26, 0], aim='x', parent=slot)
    strap = skin([[(j[0] + x, j[1] + 0.240 + h, j[2] + z) for h in (-0.011, 0.011)] for x, z in ((0.075, 0.060), (0.030, 0.0215), (-0.0215, 0.0205), (-0.0215, -0.0215), (0.030, -0.0225), (0.075, -0.060))], away=(j[0], j[1] + 0.24, j[2]), angle=30).material('rubber', 'rubber')
    pack.add('jack_strap', strap)
    pack.again('bolt:jack_wing', first, at=j + [-0.0225, 0.240, 0], aim=(-1, 0, 0), up='y', parent=slot)
    pack.add('tool_roll', tools(), at=(0.420, FLOOR + 0.042, 1.375), turn=(0, 68, 0), take='tools', allow=('floating', 'double'))
    x0, z0, x1, z1 = WELL
    pack.add('dock:boot_floor', None, at=((x0 + x1) / 2, FLOOR + 0.0035, (z0 + z1) / 2), reach=0, size=(x1 - x0, 0.026, z1 - z0))


# --- empty places ------------------------------------------------------------------------------------------------------

def places(pack) -> None:
    """Where the game may put things: they stand on the node, +Y up and +Z towards whoever looks. `size` is
    the room there is. `reach` 0: these are no places for an eye."""
    from cars.keklik.board import PAD
    from cars.keklik.lining import SHELF
    for k, (x, s, wide) in enumerate(((-0.060, 0.050, 0.17), (0.205, 0.050, 0.15), (0.440, 0.052, 0.19))):
        p, n = PAD.lift([[x, s]])
        pack.add(f'dock:dash_{k + 1}', None, at=p[0], aim=unit(n[0] + [0, 1.5, 0]), up='-z', reach=0, size=(wide, 0.20, 0.085))
    pack.add('dock:mirror_hang', None, at=(0, 1.345, -0.244), reach=0, size=(0.10, 0.24, 0.10))
    pack.add('dock:parcel_shelf', None, at=(0.0, SHELF + 0.0045, 1.098), turn=(0, 180, 0), reach=0, size=(0.50, 0.24, 0.12))
    for k, x in enumerate((-0.31, 0.31)):
        pack.add(f'dock:seat_rear_{k + 1}', None, at=(x, 0.472, 0.800), turn=(-4, 180, 0), parent='slot:seat_rear', reach=0, size=(0.40, 0.40, 0.32))
    pack.add('dock:floor_1', None, at=(0.36, 0.2725, -0.33), reach=0, size=(0.36, 0.30, 0.30))
    pack.add('dock:seat_passenger', None, at=(0.340, 0.470, 0.150), turn=(4, 180, 0), parent='slot:seat_passenger', reach=0, size=(0.34, 0.40, 0.34))
    # And for the eye: behind the wheel, beside it, and in the middle at the back.
    pack.dock('driver', eye=(-0.34, 1.20, 0.17), target=(-0.30, 0.98, -0.60), fov=62)
    pack.dock('passenger', eye=(0.34, 1.19, 0.17), target=(0.16, 0.90, -0.60), fov=62)
    pack.dock('back_seat', eye=(0.10, 1.17, 0.86), target=(-0.02, 0.92, -0.40), fov=62)
