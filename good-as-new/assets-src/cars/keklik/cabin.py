"""What you see of the inside through the windows, and the plain sheet underneath."""
import numpy as np

from cars.keklik.form import BELT, HOUSE
from lib import *
from lib.solids import tidy

SEAT, PIPING = ('vinyl', 'walnut'), ('vinyl', 'beige')
FLOOR_Y = 0.262


def upholstery(side_view, width: float, pleats: int, puff=0.012) -> Shape:
    """A stuffed form with an outline seen from the side, pleated across: seats and backs."""
    q = rounded(side_view, 0.045, 2)
    middle = q.mean(0)
    count = pleats * 2 + 1
    x = np.concatenate([[-0.5], np.linspace(-0.44, 0.44, count), [0.5]]) * width
    swell = np.concatenate([[-0.035], [0.0 if k % 2 == 0 else puff for k in range(count)], [-0.035]])
    d = q - middle
    out = d / np.linalg.norm(d, axis=1)[:, None]
    rows = np.stack([np.column_stack([np.full(len(q), a), (q + out * s)[:, 1], (q + out * s)[:, 0]]) for a, s in zip(x, swell)])
    body = Shape.grid(rows, False, True)
    ends = Shape.from_faces(np.concatenate([rows[0], rows[-1]]), [np.arange(len(q)), np.arange(len(q))[::-1] + len(q)])
    shape = tidy(join(body, ends))
    if np.einsum('ij,ij->', shape.face_vectors(), shape.face_centres() - shape.middle) < 0:
        shape._turn_inside_out()
    shape.project(seed=2).material(*SEAT)
    return shape.material(*PIPING, where=lambda p, n: (np.abs(p[:, 0]) > width * 0.443) & (np.abs(n[:, 0]) < 0.9))


def front_seat() -> Shape:
    cushion = upholstery([(-0.20, 0.38), (0.28, 0.33), (0.30, 0.46), (-0.18, 0.51)], 0.50, 3)
    back = upholstery([(0.20, 0.42), (0.33, 0.40), (0.50, 0.92), (0.40, 0.95)], 0.48, 3)
    rail = [box(0.03, 0.10, 0.42, 0, wobble=0).move(x, FLOOR_Y, 0.03) for x in (-0.17, 0.17)]
    return join(cushion, back, *[r.material('paint', 'charcoal') for r in rail])


def rear_seat() -> Shape:
    cushion = upholstery([(0.62, 0.36), (1.02, 0.31), (1.06, 0.45), (0.64, 0.50)], 1.16, 5)
    back = upholstery([(0.94, 0.42), (1.09, 0.40), (1.17, 0.87), (1.08, 0.90)], 1.16, 5)
    return join(cushion, back)


def dashboard() -> Shape:
    """A padded roll, a painted face below it, two round clocks under a hood."""
    profile = rounded([(-0.545, 0.915), (-0.545, 0.60), (-0.375, 0.60), (-0.345, 0.79), (-0.330, 0.872), (-0.42, 0.922)], [0, 0, 0.02, 0.01, 0.03, 0.05], 2)
    x = np.linspace(-0.68, 0.68, 6)
    rows = np.stack([np.column_stack([np.full(len(profile), a), profile[:, 1] - 0.03 * (a / 0.68) ** 2, profile[:, 0]]) for a in x])
    body = Shape.grid(rows, False, True)
    ends = Shape.from_faces(np.concatenate([rows[0], rows[-1]]), [np.arange(len(profile)), np.arange(len(profile))[::-1] + len(profile)])
    body = tidy(join(body, ends))
    if np.einsum('ij,ij->', body.face_vectors(), body.face_centres() - body.middle) < 0:
        body._turn_inside_out()
    body.project(seed=1).material('vinyl', 'charcoal')
    body.material('enamel', 'paint_a', where=lambda p, n: (p[:, 1] < 0.80) & (p[:, 1] > 0.61) & (n[:, 2] > 0.5))
    hood = rounded([(-0.17, -0.02), (0.17, -0.02), (0.15, 0.055), (-0.15, 0.055)], 0.035, 2)
    hood = sweep(hood, Curve(np.array([(-0.34, 0.90, -0.46), (-0.34, 0.895, -0.315)])), up='y', step=0.2)
    clocks = []
    for x, angle in ((-0.41, 35), (-0.27, -50)):
        rim = lathe([(0.059, 0), (0.052, 0.008)], 0, 14, wobble=0).material('chrome', 'trim')
        dial = lathe([(0.052, 0.003), (0, 0.003)], 0, 14, wobble=0).material('enamel', 'cream', clean=True)
        hand = plate(rect(0.006, 0.040, 0.0), 0.002, edge=0, back=False, wobble=0).turn(y=angle).move(0, 0.004, 0).material('paint', 'tomato')
        clocks.append(join(rim, dial, hand).aim('z').move(x, 0.905, -0.316))
    return join(body, hood.material('vinyl', 'charcoal'), *clocks)


def steering() -> Shape:
    r = 0.196
    rim_ = ring(r, 0.024, 22, 6, wobble=0).material('bakelite', 'cream')
    flat = rounded(rect(0.030, 0.010, 0.0), 0.004, 1)
    lines = [spline([(0.02 * s, -0.020, 0.0), (r * 0.5 * s, -0.012, 0.012), (r * s, 0.010, 0.010)]) for s in (-1, 1)]
    spoke = [sweep(flat, line, up='y', step=0.2, angle=30).material('bakelite', 'cream') for line in lines]
    boss = lathe([(0.046, -0.045), (0.048, -0.012), (0, 0.004)], 0, 12, wobble=0).smooth(60).material('bakelite', 'bakelite_black')
    horn = lathe([(0.028, -0.001), (0.024, 0.008), (0, 0.010)], 0, 10, wobble=0).material('chrome', 'trim')
    column = cone(0.040, 0.030, 0.34, 0, 8, wobble=0).move(0, -0.37, 0).material('vinyl', 'charcoal')
    return join(rim_, *spoke, boss, horn, column).turn(x=62).move(-0.34, 0.845, -0.165)


def beads() -> Shape:
    """The inside mirror, and the blue bead against the evil eye that hangs from it."""
    glass = sweep(stadium(0.215, 0.060), Curve(np.array([(0, 1.375, -0.205), (0, 1.372, -0.180)])), up='y', step=1).material('bakelite', 'bakelite_black')
    stem = tube(spline([(0, 1.44, -0.200), (0, 1.40, -0.205)]), 0.007, sides=6).material('steel', 'steel')
    string = tube(hang((-0.012, 1.352, -0.186), (0.004, 1.200, -0.184), 0.0), 0.0014, sides=3, step=1).material('rope', 'wool_cream')
    eye = join(lathe([(0.023, 0.000), (0.021, 0.008), (0, 0.012)], 0, 12, wobble=0).material('lens', 'navy'),
               lathe([(0.014, 0.0117), (0, 0.0140)], 0, 9, wobble=0).material('lens', 'white'),
               lathe([(0.0085, 0.0135), (0, 0.0155)], 0, 8, wobble=0).material('lens', 'turquoise'),
               lathe([(0.0042, 0.0152), (0, 0.0165)], 0, 6, wobble=0).material('lens', 'oil_black'))
    eye = join(eye.copy(), eye.copy().turn(x=180)).turn(x=90).turn(y=24).move(0.004, 1.180, -0.184)
    small = [ball(0.0095, 7, wobble=0).move(-0.006 + 0.008 * k, 1.236 - 0.020 * k, -0.184).material('lens', c)
             for k, c in enumerate(('sanayi_blue', 'mustard'))]
    tail = [tube(spline([(0.004, 1.158, -0.184), (0.004 + 0.007 * k, 1.110, -0.184 + 0.004 * k)]), 0.0024, sides=3, step=1)
            .material('rope', 'tomato') for k in (-1, 0, 1)]
    return join(glass, stem, string, eye, *small, *tail)


def shelf() -> Shape:
    """Behind the back seat."""
    q = [(-0.60, -0.86), (0.60, -0.86), (0.60, -1.12), (0.56, -1.20), (-0.56, -1.20), (-0.60, -1.12)][::-1]
    return plate(q, 0.012, back=False, wobble=0).move(0, 0.905, 0).material('vinyl', 'walnut')


def door_card(edge, depth: float) -> Shape:
    """The inside of a door: a panel right to its edges, a ledge under the window, an armrest."""
    inner = BELT.under(depth, -1)
    top = 0.912
    q = [x[0] if isinstance(x, tuple) else x for x in edge]
    q = [np.column_stack([x[:, 0], np.minimum(x[:, 1], top + 0.006)]) for x in q]
    card = inner.sheet(q, inset=0.0062, step=0.4, angle=24)
    z = np.concatenate(q)[:, 0]
    z = np.linspace(z.min() + 0.0062, z.max() - 0.0062, 5)
    low = inner.lift(np.stack([z, 0 * z + top], 1))[0]
    high = HOUSE.under(0.012).lift(np.stack([z, 0 * z + 0.924], 1))[0]
    ledge = Shape.grid(np.stack([low, high], 1), False, False)
    if ledge.face_normals()[0, 0] > 0:
        ledge._turn_inside_out()
    middle = z[2] - 0.02
    p, _ = inner.at(middle, 0.66)
    rest = box(0.055, 0.045, 0.26, 0.014, wobble=0).move(p[0] - 0.02, 0.63, middle).material(*PIPING)
    return join(join(card, ledge.project(seed=3)).material('vinyl', 'walnut'), rest)


def floor() -> Shape:
    """Floor, bulkhead and boot, from both sides: clean for now."""
    y, wide = FLOOR_Y, 0.735
    # Side view of the sheet from the bulkhead to the tail, as (z, y); across it is a plain fold.
    line = [(-0.700, 0.925), (-0.700, 0.46), (-0.560, y), (0.62, y), (0.72, 0.33), (1.10, 0.40), (1.16, 0.30), (1.865, 0.30)]
    half = [0.665, 0.665, wide, wide, 0.60, 0.60, 0.60, 0.60]
    points = np.array([[(-h, b, a), (h, b, a)] for (a, b), h in zip(line, half)]).reshape(-1, 3)
    up = Shape.from_faces(points, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(len(line) - 1)])
    down = up.copy().move(0, -0.001, -0.001)
    down._turn_inside_out()
    tunnel = rounded([(-0.13, -0.03), (0.13, -0.03), (0.09, 0.115), (-0.09, 0.115)], 0.04, 2)
    tunnel = sweep(tunnel, Curve(np.array([(0, y, -0.69), (0, y - 0.02, 0.66)])), up='y', step=2)
    lever = tube(spline([(0, 0.36, -0.10), (0, 0.50, -0.11), (0.01, 0.60, -0.07)]), 0.006, sides=6).material('steel', 'steel')
    knob = ball(0.020, 8, wobble=0).move(0.01, 0.59, -0.07).material('bakelite', 'bakelite_black')
    # Upright sheets: behind the seat, the boot's tail and sides, beside the driver's feet and beside the back seat.
    tin, trim = ('paint', 'grey_dark'), ('vinyl', 'walnut')
    walls = [_wall((-0.60, 1.185), (0.60, 1.185), 0.30, 0.91).material(*tin), _wall((0.60, 1.865), (-0.60, 1.865), 0.30, 0.56).material(*tin)]
    for s in (-1, 1):
        walls += [_wall((s * 0.60, 1.185), (s * 0.60, 1.865), 0.30, 0.88, s).material(*tin),
                  _wall((s * 0.665, -0.70), (s * 0.755, -0.545), FLOOR_Y, 0.91, s).material('paint', 'charcoal'),
                  _wall((s * 0.735, 0.92), (s * 0.60, 1.185), 0.30, 0.90, s).material(*trim)]
    return join(up.project(seed=1).material('vinyl', 'charcoal'), down.project(seed=2).material(*tin).wear(dirt=1.5),
                tunnel.material('vinyl', 'charcoal'), lever, knob, *walls)


def _wall(a, b, low: float, high: float, side=1) -> Shape:
    """An upright sheet over the line from a to b, both (x, z); `side` -1 turns it round."""
    (x0, z0), (x1, z1) = (a, b) if side > 0 else (b, a)
    return Shape.from_faces([(x0, low, z0), (x1, low, z1), (x1, high, z1), (x0, high, z0)], [(0, 1, 2, 3)]).project()


def wheel_house(axle: float, arch, inner: float) -> Shape:
    """The tin over a wheel (right side): a barrel along the arch, closed towards the car."""
    a = arch[::3] if len(arch) % 3 == 1 else np.concatenate([arch[::3], arch[-1:]])
    c = np.array([axle, 0.30])
    a = c + (a - c) * 1.015
    skin = BELT.lift(np.stack([a[:, 0], np.maximum(a[:, 1], 0.25)], 1))[0][:, 0] - 0.017
    outer, inside_ = np.column_stack([skin, a[:, 1], a[:, 0]]), np.column_stack([np.full(len(a), inner), a[:, 1], a[:, 0]])
    barrel = Shape.grid(np.stack([outer, inside_], 1), False, False)
    if (barrel.face_vectors() * ([0, c[1], axle] - barrel.face_centres()) * [0, 1, 1]).sum() < 0:
        barrel._turn_inside_out()
    wall = Shape.from_faces(inside_, [np.arange(len(a))])
    if wall.face_normals()[0, 0] < 0:
        wall._turn_inside_out()
    return join(barrel.smooth(60), wall).project(seed=4).material('paint', 'charcoal', -0.4).wear(dirt=2.0)
