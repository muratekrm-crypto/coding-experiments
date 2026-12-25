"""Below and inside: frame, axles, wheels, the exhaust that is held up by a wire, and the bench two people share."""
import numpy as np

from lib import *
from lib.lean import brick, cut_out, face, ink, peg, prism, showing, wire

from cars.tow_form import FLOOR, FRONT, IRON, R, REAR, RUST, TRACK


def frame() -> Shape:
    parts = [brick(0.07, 0.13, 4.30, 0.012).move(s * 0.36, 0.52, 0.28).material(*RUST) for s in (-1, 1)]
    parts += [brick(0.70, 0.08, 0.07, 0.01).move(0, 0.54, z).material(*RUST) for z in (-1.8, -0.5, 0.75, 2.2)]
    parts.append(peg((0.05, R + 0.02, REAR), (0.02, 0.52, -0.6), 0.04, 7).material(*IRON))
    # Tank on the left, battery box on the right, and the exhaust on fence wire.
    parts.append(lathe([(0, 0), (0.15, 0.01), (0.165, 0.03), (0.165, 0.60), (0.15, 0.62), (0, 0.63)], sides=13, wobble=0.004).smooth(40).aim('z').move(-0.62, 0.50, 0.02).material('paint', 'grey_cool', -0.4))
    parts += [peg((-0.62, 0.50, z - 0.01), (-0.62, 0.50, z + 0.02), 0.172, 13).material(*RUST) for z in (0.14, 0.50)]
    parts.append(brick(0.26, 0.24, 0.42, 0.012).move(0.62, 0.38, 0.36).material('wood_painted', 'charcoal'))
    pipe_ = [wire([(0.22, 0.42, -0.9), (0.24, 0.36, -0.2), (0.24, 0.35, 0.9)], 0.026, 7), lathe([(0, 0), (0.07, 0.01), (0.085, 0.05), (0.085, 0.50), (0.07, 0.54), (0, 0.55)], sides=11, wobble=0.004).smooth(45).aim('z').move(0.24, 0.35, 0.60), wire([(0.24, 0.35, 1.13), (0.24, 0.50, 1.42), (0.30, 0.36, 1.9), (0.42, 0.30, 2.38), (0.45, 0.285, 2.50)], 0.026, 7)]
    parts.append(join(*pipe_).material('rust', 'rust'))
    parts.append(wire([(0.36, 0.55, 2.20), (0.37, 0.30, 2.24), (0.42, 0.265, 2.25), (0.45, 0.33, 2.24), (0.37, 0.55, 2.22)], 0.007, 4).material('steel', 'zinc'))
    for s in (-1, 1):                   # running boards, and mudguards at the back cut from a boiler
        parts.append(brick(0.26, 0.035, 1.04, 0.01, (0, 0, 2)).move(s * 0.75, 0.435, 0.08).material('rubber', 'grey_dark', -0.3))
        a = np.radians(np.linspace(8, 172, 11))
        g = np.stack([np.stack([np.full(11, s * x), R + np.sin(a) * rr, REAR + np.cos(a) * rr], 1) for x, rr in ((0.50, 0.50), (0.93, 0.50), (0.945, 0.465))])
        top = showing(Shape.grid(g), (0, 1, 0)).smooth(40)
        parts += [top.material('paint', 'charcoal', -0.4), showing(top.copy(), (0, -1, 0)).move(0, -0.01, 0).material(*RUST)]
        flap = cut_out(rect(0.36, 0.36, 0.02), 0.014, 0.004).turn(y=s * 2.0).aim('z', 'y').turn(x=5).move(s * 0.71, 0.34, REAR + 0.56).material('rubber', 'grey_dark', -0.2)
        word = ink('YA' if s < 0 else 'SABIR', 0.10, 'plate', fine=0.5)
        parts += [flap, word.aim('z', 'y').turn(x=5).move(s * 0.71, 0.35, REAR + 0.578).material('paint', 'white', -0.4)]      # "ya sabır": patience, O Lord
    return join(*parts)


def axles() -> Shape:
    """What stays level when the rest leans: two axles on springs."""
    parts = [ball(0.17, sides=10, wobble=0).scale(1, 1, 1.15).move(0.05, R, REAR).material('cast', 'iron')]
    for z, r in ((FRONT, 0.045), (REAR, 0.06)):
        parts.append(peg((-TRACK, R, z), (TRACK, R, z), r, 8).material('cast', 'iron'))
    for s in (-1, 1):                   # springs that were flat on the day he bought it
        for z in (FRONT, REAR):
            for k in range(3):
                w = 1.02 - 0.24 * k
                u = np.linspace(-1, 1, 6)
                y = R + 0.075 - 0.024 * k + 0.05 * u ** 2 * (w / 1.02) ** 2
                g = np.stack([np.column_stack([np.full(6, s * 0.44 + dx), y + dy, z + u * w / 2]) for dx, dy in ((-0.035, 0), (0.035, 0), (0.035, 0.018), (-0.035, 0.018))])
                leaf = showing(Shape.grid(g, True, False), (0, 0, 0))
                if (leaf.face_vectors() * (leaf.face_centres() - [s * 0.44, y.mean() + 0.009, z])).sum() < 0:
                    leaf._turn_inside_out()
                parts.append(leaf.smooth(30).material(*IRON))
    return join(*parts)


def wheel(double=False, hub='cream') -> Shape:
    """Lies on its axle along x, its outside towards +x. Blocks as deep as the potholes it was bought for."""
    n = 30
    wide = 0.105
    line = [(0.235, -wide * 0.9), (0.31, -wide * 1.12), (0.375, -wide * 1.05), (R - 0.012, -wide * 0.80), (R, -wide * 0.33), (R, wide * 0.33), (R - 0.012, wide * 0.80), (0.375, wide * 1.05), (0.31, wide * 1.12), (0.235, wide * 0.9)]
    a = np.arange(n) / n * 2 * np.pi
    rows = []
    for k, (r, x) in enumerate(line):
        notch = np.where(np.arange(n) % 2 == (0 if k < 5 else 1), 0.026, 0.0) if 2 <= k <= 7 else 0.0
        q = np.broadcast_to(r - notch, n)
        rows.append(np.column_stack([np.full(n, x), np.cos(a) * q, np.sin(a) * q]))
    tyre = showing(Shape.grid(np.stack(rows), False, True), (0, 0, 0))
    if (tyre.face_vectors() * (tyre.face_centres() * [0, 1, 1])).sum() < 0:
        tyre._turn_inside_out()
    tyre = tyre.smooth(28).project(seed=1).material('rubber', 'grey_dark', -0.3)
    disc_ = lathe([(0.238, 0.02), (0.246, 0.085), (0.232, 0.092), (0.216, 0.05), (0.18, 0.018), (0.10, 0.045), (0.085, 0.075), (0.066, 0.085), (0.058, 0.125), (0.03, 0.137), (0, 0.139)], sides=18, wobble=0).smooth(35).material('paint', hub, -0.3)
    disc_.aim('x')
    holes = [face(disc(0.024, 7)).aim('x').move(0.0285, np.cos(t) * 0.168, np.sin(t) * 0.168).material('rubber', 'soot') for t in np.arange(6) * 1.0472 + 0.3]
    nuts = [prism(disc(0.014, 6), [(1, 0), (1, 0.02)], bottom=False).aim('x').move(0.06, np.cos(t) * 0.115, np.sin(t) * 0.115).material(*IRON) for t in np.arange(5) * 1.2566]
    back = showing(lathe([(0.24, 0.0), (0, 0.0)], sides=12, wobble=0).aim('-x').move(-0.02, 0, 0), (-1, 0, 0)).material(*RUST)
    parts = [tyre, disc_, back, *holes, *nuts]
    if double:
        parts += [tyre.copy().turn(x=6).move(-0.235, 0, 0)]
        parts[1:2] = [disc_.copy()]
    return join(*parts).paint('dirt', lambda p, n: np.clip(0.75 - 0.9 * np.abs(np.hypot(p[:, 1], p[:, 2]) - 0.33) / 0.2, 0.25, 0.8))


def inside() -> Shape:
    """A bench under a rug, a wheel as thin as a bicycle's, one dial, and blue beads against the evil eye."""
    floor = brick(1.46, 0.03, 1.10, 0.006).move(0, FLOOR - 0.03, 0.02).material('rubber', 'grey_dark', -0.3)
    wall = brick(1.42, 0.62, 0.03, 0.006).move(0, FLOOR, -0.585).material('paint', 'charcoal', -0.4)
    dash = [brick(1.44, 0.17, 0.12, 0.03, (3, 0, 0)).move(0, 1.07, -0.53).material('paint', 'cream', -0.4), lathe([(0, 0), (0.085, 0), (0.09, 0.02), (0.078, 0.025), (0, 0.022)], sides=14, wobble=0).aim('z', 'y').move(-0.36, 1.155, -0.47).material('chrome', 'chrome'), face(disc(0.07, 14), 0.0).aim('z', 'y').move(-0.36, 1.155, -0.443).material('lens', 'cream'),
            peg((-0.36, 1.155, -0.441), (-0.325, 1.12, -0.441), 0.004, 3).material('paint', 'tomato')]
    seat = [brick(1.34, 0.17, 0.46, 0.05, (3, 0, 0)).move(0, FLOOR + 0.20, 0.20).material('vinyl', 'brown'), brick(1.34, 0.50, 0.12, 0.045, (3, 0, 0)).turn(x=9).move(0, FLOOR + 0.36, 0.44).material('vinyl', 'brown'), brick(1.28, 0.20, 0.40, 0.01, open_=('y',)).move(0, FLOOR, 0.22).material('paint', 'charcoal', -0.4)]
    u, v = np.meshgrid(np.linspace(-0.50, 0.42, 9), np.linspace(0, 1, 7))
    line = np.array([(FLOOR + 0.24, -0.052), (FLOOR + 0.375, -0.035), (FLOOR + 0.384, 0.12), (FLOOR + 0.386, 0.33), (FLOOR + 0.62, 0.332), (FLOOR + 0.80, 0.352), (FLOOR + 0.885, 0.395)])
    i = (v * 6).round().astype(int)
    rug = showing(Shape.grid(np.stack([u + 0.03 * v, line[i, 0] + 0.004 * np.sin(u * 23), line[i, 1] - 0.004], -1)), (0, 0.5, -1)).smooth(50).project(seed=2)
    rug.material('weave', 'tomato', -0.3).material('weave', 'navy', where=lambda p, n: np.abs(np.abs(p[:, 0] + 0.04) - 0.30) < 0.06).material('weave', 'mustard', where=lambda p, n: (np.abs(p[:, 0] + 0.04) < 0.07))
    column = peg((-0.36, 0.72, -0.50), (-0.36, 1.155, -0.19), 0.017, 7).material('paint', 'charcoal')
    rim = ring(0.205, 0.0125, sides=22, round_sides=6).material('bakelite', 'bakelite_black')
    spokes = [peg((0, 0, 0), (np.cos(t) * 0.205, 0, np.sin(t) * 0.205), 0.008, 4).material('chrome', 'chrome') for t in (0.2, 2.3, 4.4)]
    boss = lathe([(0, -0.02), (0.035, -0.01), (0.03, 0.02), (0, 0.028)], sides=9, wobble=0).material('bakelite', 'cream')
    helm = join(rim, *spokes, boss).aim((0, 0.435, 0.31)).move(-0.36, 1.165, -0.183)
    stick = join(wire([(0.05, FLOOR, -0.28), (0.06, 0.86, -0.20), (0.02, 1.02, -0.13)], 0.011, 6, 'soft').material(*IRON), ball(0.030, sides=8, wobble=0).move(0.02, 1.035, -0.125).material('bakelite', 'cream'))
    # Beads on the mirror. The mirror itself shows the driver.
    mirror_ = brick(0.24, 0.07, 0.018, 0.006, wobble=0).turn(y=9, z=-4).move(0.02, 1.765, -0.36).material('chrome', 'chrome')
    beads = join(wire([(0.04, 1.77, -0.36), (0.045, 1.62, -0.355)], 0.004, 3).material('rope', 'tomato'), *[lathe([(0, -h / 3), (r, 0), (0, h / 3)], sides=11, wobble=0).aim('z', 'y').move(0.045, y, -0.355 + dz).material('lens', c) for r, h, y, dz, c in ((0.036, 0.024, 1.575, 0, 'blue'), (0.022, 0.02, 1.575, 0.006, 'white'), (0.011, 0.02, 1.575, 0.009, 'oil_black'), (0.022, 0.02, 1.575, -0.006, 'white'), (0.011, 0.02, 1.575, -0.009, 'oil_black'))])
    return join(floor, wall, *dash, *seat, rug, column, helm, stick, mirror_, beads)
