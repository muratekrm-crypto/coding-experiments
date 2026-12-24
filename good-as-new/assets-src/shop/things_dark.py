"""The dark bay: what sleeps. Under the tarp the car of his wedding, and against the walls what is left of everybody else's."""
from shop.things_parts import *
from shop.things_right import tyre_worn
from shop.things_tins import crate
from shop.building_plan import DARK_BACK_WALL, DARK_LEFT, DARK_WALL



def compressor() -> Shape:
    """On two wheels and one wooden leg. When it runs, the old man whispers."""
    r, long = 0.17, 0.78
    tank = spun([(0, 0), (r * 0.6, 0.014), (r * 0.93, 0.06), (r, 0.1), (r, long - 0.1), (r * 0.93, long - 0.06), (r * 0.6, long - 0.014),
                    (0, long)], 18).smooth(60).turn(z=-90).move(-long / 2, 0, 0).dense(0.3)
    tank.dent((0.18, 0.05, 0.165), 0.11, 0.016)
    y0 = 0.335
    parts = [
        tank.move(0, y0, 0).material('paint', 'orange').paint('dirt',
                                                              patchy(0.16, 0.5, 5) * 0.6),
        weld_line(r, -long / 2 + 0.1, y0),
        weld_line(r, long / 2 - 0.1, y0)
    ]
    bed = cut_out(rect(0.56, 0.2, 0.0), 0.01, 0.002).move(0, y0 + r + 0.018, 0).material('paint', 'orange')
    feet = [brick(0.03, 0.05, 0.16, 0.003, open_=('-y', 'y')).move(x, y0 + r - 0.026, 0).material('paint', 'orange') for x in (-0.22, 0.22)]
    top = y0 + r + 0.028
    # The pump: a finned cylinder on a round case, with a head.
    case = spun([(0, 0), (0.062, 0), (0.066, 0.02), (0.066, 0.1), (0.055, 0.115), (0, 0.115)],
                   10).turn(x=90).move(-0.15, top + 0.068, -0.055).material('cast', 'iron')
    fins_ = []
    for i in range(4):
        fins_ += [(0.041, i * 0.025), (0.041, i * 0.025 + 0.012), (0.058, i * 0.025 + 0.013), (0.058, i * 0.025 + 0.023)]
    barrel = spun([(0, 0), *fins_, (0.045, 0.1), (0.045, 0.106), (0.059, 0.108), (0.059, 0.134), (0.05, 0.14), (0, 0.14)],
                     10).move(-0.15, top + 0.125, 0).material('cast', 'aluminium')
    motor = spun([(0, 0), (0.03, 0.0), (0.062, 0.02), (0.07, 0.03), (0.07, 0.17), (0.06, 0.182), (0.06, 0.2), (0, 0.202)],
                    14).turn(x=90).move(0.13, top + 0.08, -0.105).material('paint', 'green_dark')
    ribs = [
        brick(0.007, 0.012, 0.13, 0.002, open_=('-y', )).move(0, 0.068, 0).turn(z=k).move(0.13, top + 0.08,
                                                                                          -0.005).material('paint', 'green_dark')
        for k in (-70, -42, -14, 14, 42, 70)
    ]
    legs = brick(0.12, 0.022, 0.1, 0.003).move(0.13, top - 0.002, 0).material('paint', 'green_dark')
    wheel = lathe([(0.012, 0), (0.024, 0), (0.024, 0.008), (0.088, 0.008), (0.092, 0.0), (0.105, 0.0), (0.105, 0.024), (0.012, 0.024)], 0,
                  14, closed=True, wobble=0).turn(x=90).move(-0.15, top + 0.09, 0.068).material('cast', 'iron')
    small = spun([(0, 0), (0.036, 0), (0.028, 0.012), (0.036, 0.024), (0, 0.024)], 12).turn(x=90).move(0.13, top + 0.08,
                                                                                                          0.112).material('cast', 'iron')
    belt_ = v_belt(Curve(belt_line([(-0.15, top + 0.09, 0.104), (0.13, top + 0.08, 0.034)]).p + [0, 0, 0.08], True), 0.014, 0.011,
                   (0, 0, 1))
    # Only half a guard: the other half is a piece of chicken wire.
    guard = [
        tube(Curve(belt_line([(-0.15, top + 0.09, 0.125), (0.13, top + 0.08, 0.055)]).p + [0, 0, z], True), 0.0045, sides=3, step=0.4,
             angle=30) for z in (0.055, 0.115)
    ]
    mesh = [
        wire([(x, top + 0.09 - h_, 0.116), (x + 0.03, top + 0.09 + h_, 0.116)], 0.0022, 3)
        for x, h_ in ((-0.24, 0.07), (-0.19, 0.108), (-0.13, 0.115), (-0.07, 0.1), (-0.01, 0.085), (0.05, 0.07), (0.11, 0.056))
    ]
    pipe_ = wire([(-0.15, top + 0.25, 0), (-0.15, top + 0.285, 0), (-0.03, top + 0.285, -0.05), (-0.03, y0 + r - 0.01, -0.05)], 0.0095, 6,
                 0.03).material('brass', 'copper')
    gauge = [
        spun([(0.032, 0), (0.032, 0.018), (0.027, 0.018), (0.026, 0.014), (0, 0.014)], 12).aim(
            (0.3, 0.25, 1)).move(0.33, y0 + r + 0.05, 0.02).material('brass', 'brass'),
        face(disc(0.026, 12), 0.0145).aim((0.3, 0.25, 1)).move(0.33, y0 + r + 0.05, 0.02).material('paper', 'white'),
        face([(-0.002, 0), (0.002, 0), (0.0, 0.021)], 0.0155).turn(y=50).aim((0.3, 0.25, 1)).move(0.33, y0 + r + 0.05,
                                                                                                  0.02).material('paint', 'tomato'),
        wire([(0.33, y0 + r - 0.012, 0.0), (0.33, y0 + r + 0.05, 0.015)], 0.008, 6).material('brass', 'brass')
    ]
    tyres = [
        join(
            lathe([(0.05, 0), (0.075, -0.004), (0.095, 0.006), (0.098, 0.024), (0.095, 0.042), (0.075, 0.052), (0.05, 0.048)], 0, 12,
                  closed=True, wobble=0).smooth(50).material('rubber', 'rubber'),
            spun([(0, 0.004), (0.052, 0.008), (0.052, 0.04), (0.02, 0.045), (0, 0.055)],
                    12).material('paint', 'cream')).turn(x=90 * s).move(-0.25, 0.098, s * 0.17) for s in (-1, 1)
    ]
    axle = wire([(-0.25, 0.098, -0.19), (-0.25, 0.098, 0.19)], 0.011, 6).material('steel', 'iron')
    struts = [
        cut_out([(-0.03, 0), (0.03, 0), (0.05, 0.12), (-0.05, 0.12)], 0.01, 0).aim('z').move(-0.25, 0.09, z).material('paint', 'orange')
        for z in (-0.1, 0.09)
    ]
    peg = brick(0.075, 0.18, 0.07, 0.008).turn(z=2).move(0.27, 0, 0).material('wood', 'pine')
    handle = wire([(0.36, y0 + 0.02, -0.12), (0.5, y0 + 0.13, -0.12), (0.5, y0 + 0.13, 0.12), (0.36, y0 + 0.02, 0.12)], 0.0115, 6,
                  0.03).material('paint', 'orange')
    return join(*parts, bed, *feet, case, barrel, motor, *ribs, legs, wheel, small, belt_,
                join(*guard, *mesh).material('steel', 'zinc'), pipe_, *gauge, *tyres, axle, *struts, peg, handle).wear(bare=1.5)


def weld_line(r: float, x: float, y: float) -> Shape:
    return lathe([(r - 0.001, 0), (r + 0.005, 0.005), (r - 0.001, 0.011)], 0, 18,
                 wobble=0.0006).turn(z=-90).move(x, y, 0).material('cast', 'rust')


def air_hose() -> Shape:
    """Coiled over half a wheel rim, its end lying ready."""
    rng = chance('coil')
    parts = []
    for i in range(4):
        r = 0.135 + 0.012 * (i % 2)
        a = np.linspace(-0.3, 2 * np.pi - 0.3, 24)
        line = np.stack(
            [np.cos(a) * r * 0.93, 0.03 + i * 0.019 + 0.004 * np.sin(a * 2 + i), 0.04 + np.sin(a) * r * rng.uniform(1.15, 1.35) + 0.06], 1)
        parts.append(tube(Curve(line, True), 0.0095, sides=6, step=1, angle=22))
    parts.append(wire([(0.09, 0.05, -0.02), (0.15, 0.06, 0.12), (0.13, 0.05, 0.36), (0.17, 0.045, 0.52)], 0.0095, 6, 'soft'))
    gun = join(limb([(0.17, 0.045, 0.5), (0.175, 0.045, 0.56), (0.18, 0.045, 0.62)], [0.014, 0.017, 0.013], 7),
               wire([(0.18, 0.045, 0.61), (0.13, 0.045, 0.66)], 0.006, 5)).material('cast', 'aluminium')
    hook = [brick(0.1, 0.095, 0.012, 0.003).move(0, 0.0, -0.045), brick(0.1, 0.012, 0.05, 0.003).move(0, 0.095, -0.055)]
    return join(join(parts).material('rubber', 'tomato', -0.2), gun, *[h.material('sheet', 'zinc') for h in hook])


# --- the tarp ---------------------------------------------------------------------------------------------------
# The car stands with its nose towards -Z, 4.25 m long and 1.6 wide. Only its outline is known here.

LONG, WIDE = 4.25, 1.6


def asleep() -> Shape:
    """The bulk of the car, for the cloth to fall on: a long nose, a roof like a drawn breath, a short tail."""
    side = [(-2.12, 0.42, 0.6), (-2.08, 0.66, 0.68), (-1.5, 0.78, 0.76), (-0.55, 0.86, 0.79), (-0.35, 0.9, 0.76), (0.12, 1.27, 0.6), (0.45, 1.33, 0.58), (0.85, 1.28, 0.58), (1.45, 0.93, 0.7), (1.95, 0.84, 0.7), (2.12, 0.6, 0.64)]
    rows = []
    for z, top, half in side:
        shoulder = min(top * 0.93, 0.8)
        rows.append([(-0.8 * (half > 0.65) - half * (half <= 0.65), 0.3, z), (-max(half, 0.74), shoulder * 0.8, z), (-half, top * 0.96, z), (-half * 0.6, top, z), (0, top + 0.015, z),
                     (half * 0.6, top, z), (half, top * 0.96, z), (max(half, 0.74), shoulder * 0.8, z), (0.8 * (half > 0.65) + half * (half <= 0.65), 0.3, z)])
    p = np.array(rows)
    skin = Shape.grid(p)
    ends = [Shape.from_faces(p[0], [np.arange(9)]), Shape.from_faces(p[-1], [np.arange(9)[::-1]]), Shape.from_faces(p[:, [0, 8]].reshape(-1, 3), [[i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2] for i in range(len(p) - 1)])]
    body = join(skin, *ends)
    if (skin.face_vectors() * (skin.face_centres() - [0, 0.5, 0])).sum() < 0:
        body._turn_inside_out()
    return body


def tarp() -> tuple[Shape, Shape, Shape]:
    """Cloth, rope and the marks in the dust. It has lain here for eleven years, with one summer off."""
    body = asleep()
    cloth = Cloth(3.0, 5.2, 48, thick=0.012, seed=5)
    cloth.crumple(0.035).turn(y=2.5).move(-0.17, 1.5, 0.12).drop(on=body, steps=230, stiff=0.55)
    skin = draped(cloth, 0.009).material('weave', 'olive')
    find = tree(skin).ray_cast

    def on(x, z, off=0.0):
        hit, normal, _, _ = find((x, 3.0, z), (0, -1, 0))
        return (vec_(*hit) + vec_(*normal) * off) if hit is not None else vec_(x, 0.02, z)

    # A patch sewn on with sail thread, and the flap: behind it is a hole as wide as an arm, and that is how he polishes her.
    patches = []
    for x, z, w, d, k, colour in ((0.3, -1.2, 0.34, 0.26, 12, 'felt_brown'), (-0.42, 1.5, 0.24, 0.3, -20, 'overall_worn')):
        s = face(rounded(rect(w, d, 0.0), 0.02, 1), 0).dense(0.06).turn(y=k).move(x, 0, z)
        s.v = np.array([on(p[0], p[2], 0.004) for p in s.v])
        patches.append(s.material('weave', colour))
    skin = join(skin, *patches).paint('dirt', facing('y', 0.35) * patchy(0.5, 0.95, 4)).paint('dirt', facing('y', 0.75))
    ropes = []
    for z, lean in ((-1.05, 0.05), (1.28, -0.09)):
        xs = np.linspace(-1.0, 1.0, 41)
        line = []
        for x in xs:
            q = on(np.clip(x, -0.93, 0.93), z + lean * x, 0.017)
            line.append(q)
        line = [p for p in line if p[1] > 0.3]
        ends = [np.array([p[0] * 1.0, 0.2, p[2] + 0.03]) for p in (line[0], line[-1])]
        ropes.append(tube(spline([ends[0], *line, ends[1]]), 0.0095, sides=5, step=0.06, angle=12))
    knot = join(limb([(0, 0, -0.03), (0, 0.012, 0), (0, 0, 0.03)], [0.012, 0.022, 0.012], 6), wire([(0.0, 0.01, 0), (0.05, 0.0, 0.05), (0.07, -0.07, 0.07)], 0.0075, 5, 'soft'), wire([(0, 0.01, 0), (0.03, 0.0, -0.05), (0.06, -0.05, -0.07)], 0.0075, 5, 'soft'))
    q = on(0.5, 1.28 - 0.045, 0.012)
    ropes.append(knot.move(*q))
    # The cat goes this way every night: over the bonnet, up the glass, to the warm place under the lamp.
    paws = []
    way = spline([(0.62, 0, -1.85), (0.3, 0, -1.35), (0.25, 0, -0.8), (0.05, 0, -0.3), (-0.05, 0, 0.1), (0.02, 0, 0.42)])
    for i, t in enumerate(np.linspace(0.02, 1, 17)):
        c, d = way.at([t])[0], way.tangent([t])[0]
        side = np.array([-d[2], 0, d[0]]) * (0.032 if i % 2 else -0.032)
        for dx, dz, r in ((0, 0, 0.017), (-0.016, 0.024, 0.0085), (0.0, 0.03, 0.0085), (0.016, 0.024, 0.0085)):
            x, z = (c + side)[[0, 2]] + dx * np.array([-d[2], d[0]]) + dz * np.array([d[0], d[2]])
            spot = face(disc(r, 6), 0.0).move(x, 0, z)
            spot.v = np.array([on(p[0], p[2], 0.0035) for p in spot.v])
            paws.append(spot)
    return skin, join(ropes).material('rope', 'beige').wear(bare=0), join(paws).material('weave', 'green_dark', clean=True).wear(bare=0, dirt=0)


def wedding_wheel() -> Shape:
    """All one can see of her: a wheel, flat at the bottom, with a cap that still shines on one side."""
    t = tyre_worn(0.3, 0.155, 0.2, 21, 18).material('rubber', 'rubber')
    white = lathe([(0.208, 0.146), (0.216, 0.1535), (0.236, 0.1545), (0.243, 0.151)], 0, 18, wobble=0).smooth(60).material('rubber', 'cream').paint('dirt', 0.5)
    rim = spun([(0.0, 0.1), (0.1, 0.105), (0.15, 0.09), (0.19, 0.1), (0.203, 0.135), (0.207, 0.135), (0.207, 0.03), (0.0, 0.03)][::-1], 20).smooth(50).material('paint', 'grey_warm')
    cap = spun([(0.128, 0.098), (0.13, 0.112), (0.118, 0.128), (0.09, 0.137), (0.05, 0.139), (0.042, 0.147), (0.03, 0.152), (0, 0.153)], 20).smooth(60).material('chrome', 'chrome')
    cap.paint('dirt', near((-0.06, 0.13, 0.05), 0.12))
    wheel = join(t, white, rim, cap).turn(z=-90).move(0, 0.283, 0)
    return wheel.warp(lambda p: np.column_stack([p[:, 0] + 0.012 * np.sign(p[:, 0] - 0.07) * np.clip(0.06 - p[:, 1], 0, 1) / 0.06, np.maximum(p[:, 1], 0.0005 + 0.0 * p[:, 1]), p[:, 2]]))


def dark_under() -> Shape:
    """What one sees by crouching: nothing. A shadow with a floor pan."""
    pan = brick(1.44, 0.36, 3.9, 0.02, (0, 0, 0), wobble=0).move(0, 0.2, 0)
    return pan.material('felt', 'soot').wear(bare=0)


def wedding_tins() -> Shape:
    """Four tins on two strings, tied to the bumper one June. Whoever ties that on wants the whole town to hear."""
    parts = []
    for i, (x, z, k, r, h, colour) in enumerate(((0.16, 0.36, 24, 0.037, 0.09, 'rust'), (0.05, 0.62, -38, 0.05, 0.075, 'rust_light'), (-0.22, 0.44, 76, 0.037, 0.1, 'rust'), (-0.36, 0.66, 8, 0.034, 0.08, 'zinc'))):
        tin = spun([(0, 0.0), (r, 0.0), (r + 0.002, 0.003), (r, 0.006), (r, h * 0.38), (r + 0.002, h * 0.44), (r, h * 0.5), (r, h), (r - 0.003, h), (r - 0.003, 0.006), (0, 0.005)], 9, seed=i).material('rust' if colour != 'zinc' else 'sheet', colour)
        tin.dent((r, h * 0.6, 0), 0.03, 0.008)
        parts.append(tin.turn(x=90).turn(y=k).move(x, r + 0.002, z))
    for points in ([(0.05, 0.34, -0.1), (0.1, 0.12, 0.08), (0.13, 0.012, 0.22), (0.17, 0.03, 0.36), (0.1, 0.008, 0.5), (0.05, 0.04, 0.6)], [(-0.12, 0.34, -0.1), (-0.17, 0.1, 0.1), (-0.2, 0.01, 0.25), (-0.23, 0.03, 0.42), (-0.3, 0.008, 0.55), (-0.36, 0.03, 0.64)]):
        parts.append(tube(spline(points), 0.0028, sides=4, step=0.25, angle=30).material('rope', 'beige'))
    ribbon_ = [sweep(rect(0.0012, 0.03, 0.0), spline(q), up=(1, 0, 0.2), step=0.2, edge=0) for q in ([(0.05, 0.33, -0.08), (0.09, 0.2, 0.0), (0.06, 0.06, 0.03), (0.1, 0.006, 0.12), (0.14, 0.006, 0.2)], [(0.05, 0.33, -0.08), (-0.01, 0.22, 0.0), (0.02, 0.1, 0.04), (-0.03, 0.007, 0.1)])]
    return join(*parts, join(ribbon_).material('vinyl', 'white').paint('dirt', 0.5))


# --- along the walls ------------------------------------------------------------------------------------------------


def bicycle() -> Shape:
    """For somebody of about seven. A playing card in the spokes makes it a motorbike. Stands along x, its nose towards +x."""
    r, parts = 0.2, []
    a, b = np.array([-0.36, r, 0]), np.array([0.38, r, 0])
    def wheel(at, flat):
        t = tube(Curve(np.stack([np.cos(q := np.arange(20) / 20 * 2 * np.pi), 0 * q, np.sin(q)], 1) * (r - 0.017), True), 0.018, sides=6, step=1, angle=40).turn(x=90).material('rubber', 'rubber')
        t = t.warp(lambda p: np.column_stack([p[:, 0], np.maximum(p[:, 1], -r + (0.016 if flat else 0.004)), p[:, 2] * (1 + 0.5 * flat * np.clip(-p[:, 1] - r + 0.05, 0, 1) / 0.05)]))
        rim = lathe([(r - 0.036, -0.011), (r - 0.031, -0.011), (r - 0.031, 0.011), (r - 0.036, 0.011)], 0, 20, closed=True, wobble=0).turn(x=90).material('chrome', 'chrome')
        spokes = [wire([(np.cos(q) * 0.015, np.sin(q) * 0.015, 0.012 * (-1)**i), (np.cos(q + 0.3) * (r - 0.034), np.sin(q + 0.3) * (r - 0.034), 0)], 0.0013, 3) for i, q in enumerate(np.arange(9) / 9 * 6.283)]
        hub = spun([(0, 0), (0.014, 0), (0.014, 0.045), (0, 0.045)], 7).turn(x=90).move(0, 0, -0.0225)
        return join(t, rim, join(*spokes, hub).material('steel', 'zinc')).turn(z=flat * 40).move(*at)
    parts += [wheel(a, 0), wheel(b, 0).copy()]
    crank, seat, head = np.array([-0.04, 0.215, 0]), np.array([-0.16, 0.45, 0]), np.array([0.27, 0.475, 0])
    red = [wire([crank, seat + [0, 0.015, 0]], 0.0145, 6), wire([crank + [0, 0.01, 0], head - [0, 0.05, 0]], 0.017, 6), wire([seat, head + [0, 0.0, 0]], 0.0145, 6),
           wire([head - [-0.02, 0.07, 0], head + [-0.012, 0.045, 0]], 0.0185, 8)]
    for z in (-0.036, 0.036):
        red += [wire([a + [0, 0, z], crank + [0.0, 0.0, z * 0.4]], 0.0085, 5), wire([a + [0, 0, z], seat + [0, 0, z * 0.3]], 0.0085, 5)]
        red.append(wire([b + [0, 0, z], b + [-0.045, 0.12, z], head + [0.022, -0.075, z * 0.8]], 0.0095, 6, 'soft'))
    red.append(brick(0.05, 0.022, 0.085, 0.005).move(*(head + [0.02, -0.088, 0])))
    parts.append(join(red).material('paint', 'tomato').wear(bare=2))
    bars = spline([head + [-0.075, 0.18, -0.21], head + [-0.03, 0.185, -0.12], head + [0.0, 0.1, -0.03], head + [0.0, 0.1, 0.03], head + [-0.03, 0.185, 0.12], head + [-0.075, 0.18, 0.21]])
    parts.append(join(tube(bars, 0.0095, sides=5, step=0.12, angle=30), wire([head + [-0.012, 0.03, 0], head + [0.0, 0.105, 0]], 0.0105, 6)).material('chrome', 'chrome').wear(bare=1.6))
    for s in (-1, 1):
        g = head + [-0.045, 0.184, s * 0.145]
        e = head + [-0.077, 0.18, s * 0.216]
        parts.append(limb([g, (g + e) / 2, e], [0.0135, 0.0155, 0.0145], 7, ('rubber', 'cream')))
        for i in range(4 if s > 0 else 2):
            parts.append(wire([e, e + [-0.03 - 0.006 * i, -0.012 - 0.01 * i, s * 0.012], e + [-0.05 - 0.004 * i, -0.075 - 0.014 * (i % 2), s * (0.01 + 0.006 * i)]], 0.0021, 3, 'soft').material('vinyl', ('pink', 'white', 'turquoise', 'mustard')[i]))
    saddle = limb([seat + [-0.26, 0.075, 0], seat + [-0.15, 0.06, 0], seat + [0.0, 0.058, 0], seat + [0.12, 0.068, 0]], [(0.05, 0.02), (0.06, 0.026), (0.048, 0.024), (0.028, 0.017)], 9, ('vinyl', 'cream'))
    parts += [saddle.paint('bare', near(seat + [-0.16, 0.09, 0], 0.05)), join(wire([seat, seat + [-0.01, 0.045, 0]], 0.0105, 6), wire([a + [0, 0.02, 0.05], seat + [-0.24, 0.06, 0.035]], 0.006, 5), wire([a + [0, 0.02, -0.05], seat + [-0.24, 0.06, -0.035]], 0.006, 5)).material('chrome', 'chrome')]
    ring_ = cut_out(star(0.056, 0.05, 14), 0.004, 0, [disc(0.036, 14)]).turn(x=90).move(*(crank + [0, 0, 0.045])).material('chrome', 'chrome')
    arms = [wire([crank + [0, 0, s * 0.05], crank + [s * 0.075, -s * 0.055, s * 0.056]], 0.0075, 5) for s in (-1, 1)]
    pedals = [brick(0.05, 0.016, 0.055, 0.004).move(*(crank + [s * 0.075, -s * 0.055 - 0.008, s * 0.09])).material('rubber', 'rubber') for s in (-1, 1)]
    guard = cut_out([(-0.36, 0.17), (-0.2, 0.168), (0.02, 0.15), (0.045, 0.215), (0.02, 0.27), (-0.2, 0.25), (-0.36, 0.232)], 0.006, 0.002, back=False).turn(x=90).move(0, 0, 0.052).material('paint', 'white')
    parts += [ring_, join(*arms).material('steel', 'zinc'), *pedals, guard.wear(bare=2)]
    # The training wheel of the other side has been taken off. He was nearly there.
    small = join(lathe([(0.02, 0), (0.05, 0.0), (0.054, 0.008), (0.05, 0.016), (0.02, 0.016)], 0, 12, closed=True, wobble=0).turn(x=90).move(-0.36, 0.058, 0.16).material('rubber', 'cream'),
                 wire([a + [0, 0, 0.04], a + [0, -0.02, 0.1], a + [0, -0.142, 0.15], a + [0, -0.142, 0.165]], 0.006, 5, 0.012).material('steel', 'zinc'))
    card = join(cut_out(rounded(rect(0.05, 0.072, 0.0), 0.006, 1), 0.0014, 0).turn(x=90).material('paper', 'paper'), *[face(np.array([(0, -0.012), (0.012, 0.004), (0.006, 0.012), (0, 0.007), (-0.006, 0.012), (-0.012, 0.004)]), 0.0016).turn(x=90).material('paper', 'tomato')])
    peg = brick(0.04, 0.012, 0.01, 0.002).material('wood', 'pine')
    parts += [small, card.turn(y=20, z=60).move(-0.262, 0.262, 0.026), peg.turn(z=40).move(-0.235, 0.288, 0.03)]
    lamp = join(spun([(0, 0), (0.016, 0.004), (0.028, 0.03), (0.03, 0.04), (0, 0.04)], 10).material('chrome', 'chrome'), spun([(0.026, 0.04), (0.015, 0.047), (0, 0.049)], 10).material('lens', 'white')).turn(z=-90).move(*(head + [0.02, 0.05, 0]))
    return join(*parts, lamp).paint('dirt', facing('y', 0.6) * 0.6)


def car_door(colour: str, seed: int, words: str, w=0.98, square=False) -> Shape:
    """A door without a car. Lies on its back, its sill towards +Z. Chalked on each: which side it was, and what it would cost."""
    belt_, top = 0.52, 0.94
    panel = [(-w / 2, 0.03), (-w / 2 + 0.03, 0), (w / 2 - 0.05, 0), (w / 2, 0.05), (w / 2 + (0.0 if square else 0.012), belt_), (w / 2 - 0.05, top - 0.07 if square else top - 0.12), (w / 2 - 0.13, top), (-w * 0.12, top),
             (-w / 2 + 0.05 if square else -w * 0.27, top - (0.02 if square else 0.05)), (-w / 2, belt_ + 0.02)]
    glass = [(-w / 2 + 0.07, belt_ + 0.045), (w / 2 - 0.05, belt_ + 0.045), (w / 2 - 0.09, top - 0.13), (w / 2 - 0.15, top - 0.05), (-w * 0.1, top - 0.05), (-w / 2 + 0.1 if square else -w * 0.22, top - 0.085)]
    skin = cut_out(rounded(panel, 0.02, 1), 0.075, 0.012, [rounded(glass, 0.015, 1)]).material('paint', colour)
    skin.dense(0.22).warp(lambda p: p + np.outer((p[:, 1] > 0.05) * 0.02 * (1 - ((-p[:, 2] - 0.3) / 0.5)**2) * (-p[:, 2] < belt_ + 0.02), [0, 1, 0]))
    # They all go the same way: from below, where the water stood.
    rng = chance('rust of a door', seed=seed)
    rust = []
    for i in range(4):
        big = rng.uniform(0.7, 1.3)
        x, z = rng.uniform(-w * 0.3, w * 0.3), -rng.uniform(0.085, 0.105) if i < 3 else -rng.uniform(0.2, 0.36)
        spot = face(jagged((x, z), (0.2 if i < 3 else 0.09) * big, 0.075 * big, seed * 7 + i, 0.2, 13), 0.0).dense(0.07)
        rust.append(onto(spot, skin, 0.0015).material('rust', 'rust' if i % 2 else 'rust_light'))
    chalk = onto(fitted(write(words, 0.075, 0.011, seed), w * 0.72).dense(0.08).turn(y=rng.uniform(-6, 6)).move(-0.02, 0, -0.3), skin, 0.003).material('paint', 'chalk')
    line = brick(w - 0.03, 0.006, 0.014, 0.002).move(0.0, 0.079 + 0.0155, -belt_ + 0.075).material('chrome', 'chrome')
    handle_ = join(brick(0.13, 0.014, 0.022, 0.004).move(0, 0.012, 0), brick(0.03, 0.014, 0.024, 0.003).move(-0.055, 0, 0), spun([(0.0125, 0), (0.0125, 0.012), (0, 0.013)], 9).move(0.053, 0, 0)).move(w / 2 - 0.14, 0.088, -belt_ + 0.03).material('chrome', 'chrome')
    pane = [face(glass, 0.036).material('lens', 'blue_pale')] if seed % 3 == 1 else []
    hinges = [brick(0.03, 0.03, 0.05, 0.004).move(-w / 2 - 0.012, 0.02, -y).material('cast', 'iron') for y in (0.12, 0.42)]
    return join(skin, *rust, chalk.wear(bare=0), line, handle_, *hinges, *pane).paint('dirt', patchy(0.2, 0.5, seed) * 0.6).wear(bare=1.5)


def rolled_sign() -> Shape:
    """A sign that was painted, dried, rolled up, and never hung. What one can read of it says who it was for.
    Stands on its end; the writing runs up."""
    long, r = 1.86, 0.075
    n = 28
    a = np.linspace(-0.2, 2.15 * 2 * np.pi, n)
    k = np.interp(np.arange(n), [0, n - 1], [1.0, 0.62])
    y = np.linspace(0, long, 4)
    g = np.stack([np.stack([np.sin(a) * r * k, np.full(n, h), np.cos(a) * r * k], 1) for h in y])
    s = Shape.grid(g)
    out = s.face_centres() * [1, 0, 1]
    if (s.face_vectors() * out).sum() < 0:
        s._turn_inside_out()
    s = s.smooth(75).project(grain='y').thicken(0.004).material('vinyl', 'cream')
    rim = r + 0.003

    def bent(shape):
        """A drawing with its x along the roll."""
        shape.dense(0.06)
        t = shape.v[:, 2] / rim
        shape.v = np.column_stack([np.sin(t + 0.75) * (rim + shape.v[:, 1]), shape.v[:, 0] + long / 2, np.cos(t + 0.75) * (rim + shape.v[:, 1])])
        return shape

    words = bent(fitted(ink('SABRİ USTA ve CENGİZ', 0.098, 'slab', fine=1.4, y=0.0), 1.66)).material('paint', 'sanayi_blue')
    lines_ = [bent(face(rect(1.76, 0.008, 0.0), 0.0).move(0, 0, z)).material('paint', 'tomato') for z in (-0.066, 0.066)]
    if (words.face_vectors() * (words.face_centres() * [1, 0, 1])).sum() < 0:
        words._turn_inside_out()
        [q._turn_inside_out() for q in lines_]
    ties = [lathe([(r + 0.004, 0), (r + 0.0105, 0.005), (r + 0.004, 0.01)], 0, 14, wobble=0.0015, seed=i).turn(x=2 * i - 1).move(0, h, 0).material('rope', 'beige') for i, h in enumerate((0.3, 1.52))]
    return join(s, words.wear(bare=0.6), *lines_, *ties).paint('dirt', patchy(0.12, 0.4, 3) * 0.5)


def flat_ball() -> Shape:
    """A football. The goal is on the wall behind it. Nobody has pumped it up since the score was 9:7."""
    b = ball(0.105, 14, wobble=0)
    b.material('vinyl', 'white')
    phi = (1 + 5**0.5) / 2
    corners = [np.array(v) / np.linalg.norm(v) for v in ((0, 1, phi), (0, 1, -phi), (0, -1, phi), (0, -1, -phi), (1, phi, 0), (1, -phi, 0), (-1, phi, 0), (-1, -phi, 0), (phi, 0, 1), (-phi, 0, 1), (phi, 0, -1), (-phi, 0, -1))]
    marks = []
    for c in corners:
        s = face(disc(0.033, 5), 0).dense(0.035).aim(tuple(c))
        s.v = s.v + c * 0.105
        s.v = s.v / np.linalg.norm(s.v, axis=1)[:, None] * 0.1062
        marks.append(s.material('vinyl', 'oil_black'))
    mid = b.low[1] + b.size[1] / 2
    b.move(0, -mid, 0)
    whole = join(b, *marks)
    whole.warp(lambda p: p * [1.06, 1, 1.05] - np.outer(np.clip(p[:, 1] - 0.0, 0, 1) * 0.5 + 0.03 * np.exp(-((p[:, 0] - 0.02)**2 + p[:, 2]**2) / 0.002) * (p[:, 1] > 0), [0, 1, 0]))
    return whole.stand().paint('dirt', 0.4)


def lost_caps() -> Shape:
    """Hub caps that came off in the potholes of this street. Everybody knows where to ask."""
    parts = []
    for i, (x, y, z, r, tilt, k) in enumerate(((-0.08, 0.02, 0.0, 0.13, 6, 0), (0.05, 0.055, 0.02, 0.12, 24, 40), (0.09, 0.12, -0.02, 0.135, 38, 150), (-0.06, 0.09, 0.05, 0.1, -30, 80))):
        cap = spun([(r, 0.0), (r * 1.02, 0.006), (r * 0.94, 0.024), (r * 0.62, 0.036), (r * 0.5, 0.03), (r * 0.36, 0.034), (r * 0.26, 0.05), (0, 0.055), (0, 0.045), (r * 0.6, 0.026), (r * 0.99, 0.0)], 16, seed=i).smooth(50).material('chrome', 'chrome')
        cap.dent((r * 0.8, 0.03, 0), 0.04, 0.008).paint('dirt', patchy(0.05, 0.8, i) * 0.7)
        parts.append(cap.turn(x=tilt, y=k).move(x, y, z))
    return join(parts)


def build(things: Pack, small: Pack) -> None:
    # The car that isn't here yet.
    x, z = -4.4, 1.4
    y = float(ground(x, z)[0])
    cover = things.add('tarp', None, at=(x, y, z))
    skin, ropes, paws = tarp()
    cover.add('tarp-cloth', skin)
    cover.add('tarp-rope', ropes)
    cover.add('tarp-paws', paws)
    wheel = cover.add('tarp-wheel', wedding_wheel(), at=(0.58, 0, 1.22))
    things.again('tarp-wheel_front', wheel, parent=cover, at=cover.at + [0.58, 0, -1.28])
    cover.add('tarp-dark', dark_under(), solid=True)
    cover.add('tarp-tins', wedding_tins(), at=(0.12, 0, 2.2))

    region = things.add('dark')
    cx, cz = -3.3, -1.86
    stood(things, 'dark-compressor', compressor(), region, cx, cz, 4, solid=True)
    hung(things, 'dark-hose', air_hose(), region, DARK_BACK_WALL, -3.05, 1.72, 0.012)
    bike = bicycle().turn(x=-9).stand()
    put(small, 'bicycle', bike, None, at=(-4.42, float(ground(-4.4, -1.95)[0]), DARK_BACK_WALL.at + 0.13 - bike.low[2] * 0.2), turn=(0, 5, 0), solid=True)
    for i, (colour, seed, words, w, square, a, k) in enumerate((('green_dark', 2, 'SOL ÖN', 0.98, True, -1.02, 0.6), ('mustard', 4, 'SAĞ ARKA', 0.92, False, -0.6, -1.2), ('white', 7, 'KİMİN?', 1.02, True, -0.15, 0.4),
                                                                ('turquoise', 3, 'SOL 150', 0.94, False, 0.22, -2.0))):
        d = car_door(colour, seed, words, w, square)
        # They lean on the wall and on each other.
        lean, out = 9 + 1.2 * i, 0.03 + 0.092 * i
        d.turn(x=90 - lean).stand()
        d.move(0, 0, out - d.low[2]).turn(y=90 + k * 0.6)
        things.add(f'dark-door_{i + 1}', d.move(DARK_LEFT + 0.01, 0, -a), at=(0, float(ground(-5.8, -a)[0]), 0), parent=region)
    s = rolled_sign().turn(y=150, x=-6, z=5).stand()
    put(things, 'dark-sign', s, region, at=(-5.86, float(ground(-5.8, 4.6)[0]), 4.62), turn=(0, 135, 0))
    fy = float(ground(-5.75, 3.95)[0])
    put(things, 'dark-crate_1', crate(0.44, 0.32, 0.22, 2, 'pine', 'AYVA'), region, at=(-5.72, fy, 3.98), turn=(0, 84, 0))
    put(things, 'dark-crate_2', join(crate(0.42, 0.3, 0.2, 6, 'oak', 'AYVA'), lost_caps().move(0, 0.05, 0)), region, at=(-5.74, fy + 0.223, 3.95), turn=(0, 101, 0))
    stood(small, 'take:ball', flat_ball(), None, -5.55, 2.45, 30)
