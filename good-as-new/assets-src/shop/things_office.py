"""Under the loft: the desk, the stove, the sink. Here the shop does its sums and washes its hands."""
from lib.solids import _lift, skin_along, tidy

from shop.things_parts import *
from shop.things_tins import round_tin
from shop.building_plan import BACK_WALL, RIGHT_WALL, STOVE_HOLE



def spike_of_bills() -> Shape:
    """Every unpaid bill of eleven years, on one nail."""
    rng = chance('bills')
    parts = [
        spun([(0.034, 0), (0.034, 0.008), (0.028, 0.012), (0, 0.012)], 10).material('wood', 'walnut'),
        spun([(0.0022, 0.01), (0.0022, 0.15), (0, 0.162)], 4).material('steel', 'steel')
    ]
    for i in range(9):
        w, d = rng.uniform(0.055, 0.09), rng.uniform(0.07, 0.11)
        s = Shape.grid(np.stack(np.meshgrid(np.linspace(-w / 2, w / 2, 4), [0.0], np.linspace(d / 2, -d / 2, 4), indexing='ij'), -1)[:, 0])
        showing(s, (0, 1, 0))
        k = rng.uniform(1, 5)
        s.warp(lambda p: p + np.outer(k * (p[:, 0]**2 + p[:, 2]**2), [0, 1 if i > 2 else 0.4, 0]))
        parts.append(
            s.turn(y=rng.uniform(0, 360)).move(rng.uniform(-0.01, 0.01), 0.014 + i * 0.0085,
                                               rng.uniform(-0.01,
                                                           0.01)).material('paper',
                                                                           ('paper', 'paper_yellow', 'pink', 'blue_pale', 'paper')[i % 5]))
    return join(parts)


def clock() -> Thing:
    """It goes, and has since the war, but it needs a knock on Mondays. The hands are its own nodes, for the game knows the time."""
    r = 0.15
    body = spun([(0, 0), (r, 0), (r + 0.006, 0.01), (r + 0.004, 0.038), (r - 0.012, 0.047), (r - 0.018, 0.034), (0, 0.034)], 24).smooth(40)
    body.material('enamel', 'sanayi_blue')
    body.material('enamel', 'cream', where=lambda p, n: (np.hypot(p[:, 0], p[:, 2]) < r - 0.02) & (p[:, 1] > 0.03))
    body.dent((0.11, 0.036, 0.1), 0.05, 0.007)
    marks = [face(rect(0.006 if i % 3 else 0.011, 0.017 if i % 3 else 0.028, 0.0), 0).move(0, 0.0348, -(r - 0.04)).turn(y=-30 * i) for i in range(12)]
    maker = ink('KEKLİK', 0.012, 'plate', fine=0.3, y=0.0348).move(0, 0, -0.05)
    hour = face([(-0.007, -0.02), (0.007, -0.02), (0.004, 0.068), (-0.004, 0.068)], 0).material('paint', 'oil_black').wear(bare=0)
    minute = join(face([(-0.005, -0.024), (0.005, -0.024), (0.0025, 0.1), (-0.0025, 0.1)], 0), face(disc(0.009, 8), 0.001)).material('paint', 'oil_black').wear(bare=0)
    return Thing(join(body, join(*marks, maker).material('paint', 'oil_black').wear(bare=0)), hour=(hour, {'at': (0, 0.037, 0), 'turn': (0, -65, 0)}),
                 minute=(minute, {'at': (0, 0.0385, 0), 'turn': (0, -60, 0)}))


def mirror() -> Shape:
    """For shaving in the morning and for black ears at night. The corner went the day the lift was brought in."""
    w, h = 0.27, 0.36
    frame = cut_out(rect(w, h, 0.0), 0.022, 0.006, [rect(w - 0.056, h - 0.056, 0.0)]).material('wood_painted', 'turquoise')
    glass = face(rect(w - 0.05, h - 0.05, 0.0), 0.011).material('chrome', 'chrome', 1.0).wear(bare=0, dirt=0.25)
    lines = [
        face(stroke(np.array(q), 0.0026, 0.3), 0.0116)
        for q in ([(0.11, 0.035), (0.05, 0.075), (0.02, 0.153)], [(0.05, 0.075), (0.109, 0.12)], [(0.11, 0.035), (0.02,
                                                                                                                  -0.02), (-0.03, -0.09)])
    ]
    photo = join(
        face(rect(0.062, 0.085, 0.0), 0).material('paper', 'white'),
        face(rect(0.052, 0.062, 0.0), 0.0004).move(0, 0, -0.006).material('paper', 'beige'),
        face(
            np.array([(-0.018, -0.024), (0.018, -0.024), (0.014, -0.002), (0.008, 0.002), (0.009, 0.014), (0.0, 0.021), (-0.009, 0.014),
                      (-0.008, 0.002), (-0.014, -0.002)]), 0.0008).move(0, 0, -0.006).material('paper', 'brown'))
    hook = join(
        wire([(-0.07, 0.012, -h / 2 + 0.01), (0, 0.012, -h / 2 - 0.06), (0.07, 0.012, -h / 2 + 0.01)], 0.0022, 4).material('steel', 'zinc'),
        nail().move(0, 0, -h / 2 - 0.056))
    return join(frame, glass,
                join(lines).material('paint', 'grey_dark'),
                photo.wear(bare=0).turn(x=-4, y=9).move(-0.08, 0.0245, 0.125), hook)


def basin() -> Shape:
    """A stone sink that has seen more oil than water, on two irons."""
    w, d, h = 0.46, 0.34, 0.17
    q = lambda k, r: rounded(rect(w * k[0], d * k[1], 0.0), r, 2)
    rows = [(q((0.9, 0.84), 0.05), 0.0), (q((1.0, 1.0), 0.05), 0.045), (q((1.0, 1.0), 0.05), h - 0.012), (q((0.97, 0.97), 0.045), h),
            (q((0.86, 0.84), 0.04), h), (q((0.83, 0.8), 0.04), h - 0.012), (q((0.7, 0.66), 0.04), 0.045), (q((0.2, 0.2), 0.02), 0.03)]
    body = Shape.grid(np.stack([_lift(o, y) for o, y in rows], 1), True, False)
    ends = [
        Shape.from_faces(_lift(rows[0][0], 0), [np.arange(len(rows[0][0]))[::-1]]),
        Shape.from_faces(_lift(rows[-1][0], 0.03), [np.arange(len(rows[0][0]))])
    ]
    body = tidy(join(body, *ends)).project().material('tile', 'white').paint('dirt',
                                                                             near((0, 0.03, 0.02), 0.2) * patchy(0.05, 0.8, 3) * 0.9).paint(
                                                                                 'bare', near((0.2, h, 0.16), 0.05))
    irons = [
        cut_out([(-0.17, -0.03), (0.13, -0.004), (0.13, 0.002), (-0.17, 0.002)], 0.008, 0).aim((1, 0, 0), up='y').move(x, -0.001, 0)
        for x in (-0.15, 0.15)
    ]
    hole = spun([(0.024, 0.0), (0.021, 0.004), (0.012, 0.002), (0, -0.002)], 9).move(0, 0.031, 0).material('brass', 'brass')
    trap = wire([(0, 0.0, 0), (0, -0.16, 0), (0, -0.25, 0.03), (0, -0.25, -0.07), (0, -0.16, -0.09), (0, -0.5, -0.1)], 0.021, 8, 0.05,
                30).material('rubber', 'grey_cool')
    return join(body, join(irons).material('steel', 'rust'), hole, trap)


def tap() -> Shape:
    """Brass, dripping, its handle replaced by a nut on a bolt."""
    spout = tube(path([(0, 0, 0), (0, 0, 0.06), (0, 0.022, 0.095), (0, 0.008, 0.135), (0, -0.03, 0.145)], 0.018), 0.0105, sides=8, step=1,
                 angle=28)
    bodies = [
        spun([(0.02, 0), (0.02, 0.01), (0.014, 0.014), (0, 0.014)], 8).aim('z'),
        spun([(0.016, 0), (0.016, 0.026), (0.01, 0.034), (0.006, 0.055), (0, 0.055)], 8).move(0, 0.008, 0.05)
    ]
    grip = join(brick(0.075, 0.011, 0.014, 0.003).turn(y=24).move(0, 0.058, 0.05).material('steel', 'iron'))
    drop = ball(0.0045, 6, wobble=0).move(0, -0.041, 0.1455).material('lens', 'white', 1.0)
    return join(join(spout, *bodies).material('brass', 'brass').wear(bare=1.6), grip, drop)


def plant_in_tin() -> Shape:
    """Basil in an olive tin. It gets the last of the tea water and is the healthiest thing in here."""
    tin = round_tin(0.085, 0.17, 'mustard', 'ZEYTİN', 0.03, 'cream', 'green_dark', lid=False, ribs=True, seed=5, sides=14)
    earth = face(jagged((0, 0), 0.158, 0.158, 5, 0.02, 12), 0.15).material('sponge', 'walnut')
    rng = chance('basil')
    leaf = np.array([(0, 0), (0.014, 0.016), (0.013, 0.034), (0, 0.05), (-0.013, 0.034), (-0.014, 0.016)])
    parts = []
    for i in range(7):
        a, r, h = i * 2.4 + rng.uniform(-0.3, 0.3), rng.uniform(0.01, 0.055), rng.uniform(0.08, 0.19)
        foot, head = np.array([np.cos(a) * r * 0.6, 0.15,
                               np.sin(a) * r * 0.6]), np.array([np.cos(a) * r * 2.1, 0.15 + h,
                                                                np.sin(a) * r * 2.1])
        parts.append(wire([foot, head], 0.003, 3).material('sponge', 'olive'))
        for k in range(8):
            t_ = 0.35 + 0.65 * (k // 2) / 3
            at = foot + (head - foot) * t_
            b = a + k * 1.57 + (k // 2) * 0.8
            s = Shape.from_faces(_lift(leaf * rng.uniform(0.8, 1.3), 0), [[0, 1, 5], [1, 2, 4, 5], [2, 3, 4]])
            s.v[[1, 2, 4, 5], 1] += 0.004
            s = join(s, under(s)).smooth(60)
            parts.append(
                s.turn(x=rng.uniform(5, 38)).turn(y=np.degrees(b)).move(at).material('sponge', 'green' if (i + k) % 3 else 'coolant'))
    return join(tin, earth, *parts).wear(bare=0.6)


def under(shape: Shape) -> Shape:
    return showing(shape.copy(), (0, -1, 0)).move(0, -0.0008, 0)


def stove() -> Thing:
    """The bucket stove: cold since April, and used as a shelf."""
    parts = []
    for a in (0.8, 2.35, 3.95, 5.5):
        parts.append(
            limb([(np.cos(a) * 0.2, 0.14, np.sin(a) * 0.2), (np.cos(a) * 0.225, 0.07, np.sin(a) * 0.225),
                  (np.cos(a) * 0.255, 0.0, np.sin(a) * 0.255)], [(0.02, 0.014), (0.014, 0.012), (0.02, 0.011)], 6).material('cast', 'iron'))
    body = spun([(0, 0.13), (0.215, 0.13), (0.225, 0.14), (0.225, 0.165), (0.205, 0.175), (0.2, 0.2), (0.205, 0.44), (0.2, 0.62),
                    (0.215, 0.632), (0.228, 0.64), (0.228, 0.665), (0.21, 0.675), (0, 0.678)], 20, wobble=0.002).smooth(48)
    body.material('enamel', 'brown').material('cast', 'iron', where=lambda p, n: (p[:, 1] > 0.628) | (p[:, 1] < 0.178))
    rings = [
        lathe([(r0, 0.676), (r0 + 0.009, 0.684), (r0 + 0.018, 0.676)], 0, 16, wobble=0).material('cast', 'iron') for r0 in (0.07, 0.125)
    ]
    door = cut_out(rounded(rect(0.17, 0.15, 0.0), 0.025, 2), 0.018, 0.004)
    door = join(
        door.material('cast', 'iron'),
        *[face(stadium(0.075, 0.011), 0.0185).move(0, 0, z).material('resin', 'soot') for z in (-0.028, 0.0, 0.028)],
        spun([(0.005, 0), (0.005, 0.02), (0.012, 0.025), (0.011, 0.045), (0, 0.047)], 7).move(0.066, 0.016,
                                                                                                 0).material('brass', 'brass'))
    frame = cut_out(rounded(rect(0.2, 0.18, 0.0), 0.03, 2), 0.02, 0.004,
                    [rounded(rect(0.16, 0.14, 0.0), 0.02, 2)]).aim('z').move(0, 0.4, 0.192).material('cast', 'iron')
    dark = face(rect(0.165, 0.145, 0.0), 0).aim('z').move(0, 0.4, 0.2045).material('resin', 'soot')
    ajar = door.move(0.088, 0, 0).aim('z').turn(y=-48).move(-0.088, 0.4, 0.213)
    ash = join(
        brick(0.18, 0.06, 0.04, 0.005).move(0, 0.225, 0.19),
        spun([(0.004, 0), (0.004, 0.012), (0.011, 0.017), (0, 0.024)], 6).aim('z').move(0, 0.255, 0.21)).material('cast', 'iron')
    collar = spun([(0.062, 0), (0.062, 0.03), (0.0, 0.03)], 12).move(0, 0.672, -0.135).material('sheet', 'iron')
    burnt = body.paint('dirt', near((0, 0.52, 0.2), 0.17) * 0.8)
    return Thing(join(burnt, *parts, *rings, frame, dark, ajar, ash, collar))


def stove_pipe(points, r=0.056) -> Shape:
    """Tin pipe in lengths pushed into each other, with folded elbows."""
    p = [np.asarray(q, float) for q in points]
    parts = []
    for i, (a, b) in enumerate(zip(p, p[1:])):
        d = (b - a) / np.linalg.norm(b - a)
        start = a + d * (r * 1.7 if i else 0)
        stop = b - d * (r * 1.7 if i < len(p) - 2 else 0)
        long = np.linalg.norm(stop - start)
        count = max(1, int(round(long / 0.62)))
        for k in range(count):
            piece = spun([(r, 0), (r, long / count - 0.03), (r * 1.06, long / count - 0.022), (r * 1.06, long / count)], 12,
                            wobble=0.0012, seed=i * 5 + k)
            parts.append(piece.aim(d).move(start + d * long / count * k))
        if i < len(p) - 2:
            e = (p[i + 2] - b) / np.linalg.norm(p[i + 2] - b)
            corner = path([b - d * r * 1.75, b, b + e * r * 1.75], r * 1.3)
            t_ = np.linspace(0, 1, 6)
            pos, side, up, fwd = corner.frames(t_)
            sections = np.stack([disc(r * (1.09 if k % 2 else 1.02), 12) for k in range(6)])
            parts.append(skin_along(sections, pos, side, up, fwd, False, caps=False).smooth(25))
    return join(parts).smooth(45).material('sheet', 'iron').paint('dirt', patchy(0.15, 0.5, 6) * 0.7)


def teapots() -> Shape:
    """One pot on the other: water below, tea above. Its lid is a jam-jar lid."""

    def pot(r, h, colour):
        body = spun([(0, 0.0), (r * 0.8, 0.0), (r, h * 0.3), (r * 0.96, h * 0.6), (r * 0.7, h * 0.92), (r * 0.66, h),
                        (r * 0.6, h * 0.98), (0, h * 0.97)], 20).smooth(55).material('enamel', colour)
        beak = tube(spline([(r * 0.85, h * 0.35, 0), (r * 1.35, h * 0.5, 0), (r * 1.6, h * 0.92, 0)]), r * 0.16, sides=8, step=1,
                    angle=16).taper(0.65, 'x').material('enamel', colour)
        grip = wire([(-r * 0.75, h * 0.86, 0), (-r * 1.45, h * 0.85, 0), (-r * 1.5, h * 0.4, 0), (-r * 0.92, h * 0.28, 0)], 0.0065, 5,
                    0.02).material('bakelite', 'bakelite_black')
        return join(body, beak, grip)

    low, high = pot(0.092, 0.13, 'tomato'), pot(0.064, 0.095, 'tomato').turn(y=14).move(0, 0.128, 0)
    lid = join(
        spun([(0.043, 0), (0.044, 0.009), (0.03, 0.013), (0, 0.013)], 18).material('enamel', 'mustard'),
        spun([(0.004, 0), (0.011, 0.009), (0, 0.018)], 7).move(0, 0.012, 0).material('bakelite', 'bakelite_black')).move(0, 0.221, 0)
    return join(low, high, lid).paint('dirt', between('y', -1, 0.03, 0.03) * 0.8)


def key_board() -> Shape:
    board = cut_out(rounded(rect(0.34, 0.2, 0.0), 0.01, 1), 0.016, 0.004, back=False).material('wood', 'oak')
    parts = [board, ink('ANAHTAR', 0.022, 'plate', fine=0.3, y=0.0165).move(0, 0, -0.07).material('paint', 'cream')]
    for i in range(5):
        x = -0.12 + i * 0.06
        parts.append(wire([(x, 0.012, -0.02), (x, 0.034, -0.02), (x, 0.036, -0.032)], 0.0028, 4).material('brass', 'brass'))
        if i in (0, 1, 3):
            ring_ = tube(Curve(circle(0.011).p, True), 0.0016, sides=3, step=1, angle=50).move(x, 0.026, -0.009)
            key = cut_out(
                np.array([(-0.0035, 0.0), (0.0035, 0.0), (0.0035, 0.034), (0.011, 0.038), (0.012, 0.05), (0, 0.058), (-0.012, 0.05),
                          (-0.011, 0.038), (-0.0035, 0.034), (-0.0035, 0.018), (-0.009, 0.018), (-0.009, 0.006),
                          (-0.0035, 0.006)]) + [0, -0.054], 0.003, 0, back=False).turn(y=(4, -8, 0, 10)[i]).move(x, 0.024, 0.0)
            parts += [
                join(ring_, key).material('steel', 'steel'),
                cut_out(rounded(rect(0.026, 0.044, 0.0), 0.005, 1), 0.003, 0,
                        back=False).turn(y=-14 + 9 * i).move(x + 0.012, 0.02, 0.034).material(('bakelite', 'cardboard', 'bakelite')[i % 3],
                                                                                              ('tomato', 'card', 'turquoise')[i % 3])
            ]
    return join(parts)


def desk() -> Shape:
    """A door laid on two things that hold it up: the first door of the shop, with its lock, its hinges' marks and
    a century of paint. On the left a chest of drawers, on the right the two halves of a trestle."""
    w, d, high = 1.24, 0.58, 0.75
    leaf = brick(w, 0.036, d, 0.006, (6, 0, 3), wobble=0.004, seed=6).move(0, high - 0.04, 0).material('wood_painted', 'plaster_green')
    leaf.paint('bare', (near((0.05, high, 0.2), 0.27) + near((-0.42, high, 0.25), 0.12)) * patchy(0.06, 0.8, 3)).paint('dirt', patchy(0.2, 0.45, 8) * 0.6)
    panels = []
    for x, wide in ((-0.31, 0.44), (0.27, 0.5)):
        panels.append(cut_out(rounded(rect(wide, d - 0.16, 0), 0.008, 1), 0.006, 0.004, [rounded(rect(wide - 0.036, d - 0.196, 0), 0.006, 1)], back=False).move(x, high - 0.0045, 0))
    panels = join(panels).material('wood_painted', 'plaster_green').wear(bare=1.6)
    lock = join(cut_out(rounded(rect(0.05, 0.15, 0), 0.008, 1), 0.003, 0.001).turn(y=3).move(0.575, high - 0.0035, 0.02).material('brass', 'brass'),
                face(disc(0.011, 8), high + 0.0003).move(0.575, 0, -0.012).material('wood', 'soot'), face(stadium(0.022, 0.007), high + 0.0003).turn(y=90).move(0.576, 0, 0.045).material('wood', 'soot'))
    chest = [brick(0.4, high - 0.045, d - 0.07, 0.007, (0, 0, 0), seed=3, open_=('y',)).move(-0.38, 0.0, -0.01).material('wood', 'oak')]
    handles = []
    for i, (y, h, out) in enumerate(((0.47, 0.2, 0.004), (0.255, 0.2, 0.035), (0.04, 0.2, 0.002))):
        front = brick(0.36, h, 0.03 + out, 0.005, (1, 0, 0), seed=i + 5).turn(y=(0.3, -1.2, 0)[i]).move(-0.38, y, d / 2 - 0.045 + out / 2 + 0.012).material('wood', ('oak', 'pine', 'oak')[i])
        chest.append(front.paint('dirt', near((-0.38, y + h / 2, 0.27), 0.08) * 0.7))
        handles.append(spun([(0.009, 0), (0.008, 0.012), (0.017, 0.02), (0.017, 0.028), (0, 0.033)], 9).aim('z').move(-0.38 + 0.004 * i, y + h * 0.55, d / 2 - 0.032 + out + 0.017).material('brass' if i != 1 else 'bakelite', ('brass', 'bakelite_brown', 'brass')[i]))
    legs = []
    for z in (-0.2, 0.2):
        for s in (-1, 1):
            legs.append(brick(0.042, high - 0.085, 0.034, 0.005, (0, 1, 0), seed=int(z * 10 + s + 5)).turn(z=s * 7.5).move(0.4 + s * 0.1, 0, z))
    legs += [brick(0.17, 0.05, 0.03, 0.004).move(0.4, high - 0.115, z) for z in (-0.17, 0.17)] + [brick(0.05, 0.045, 0.46, 0.005, (0, 0, 1)).move(0.4, high - 0.085, 0)]
    return join(leaf, panels, lock, *chest, *handles, join(legs).material('wood', 'pine'))


def telephone() -> Thing:
    """Bakelite, with a dial. He can't hear it, so he has run its bell wire to a red lamp on the wall."""
    s = lump(0.014, ('bakelite', 'bakelite_black'))
    s.add(slab(0.19, 0.03, 0.155, 0.014).move(0, 0.004, 0.0))
    s.add(slab(0.15, 0.06, 0.1, 0.02).move(0, 0.03, -0.012), r=0.03)
    s.add(slab(0.12, 0.025, 0.05, 0.01).move(0, 0.082, -0.022), r=0.014)
    for x in (-0.052, 0.052):
        s.add(slab(0.02, 0.036, 0.055, 0.007).move(x, 0.092, -0.022), r=0.008)
    body = s.shape(560, uneven=0.0005)
    tilt = dict(x=52)
    ring_ = spun([(0.042, 0), (0.042, 0.006), (0.0385, 0.0085), (0, 0.0085)], 20).material('chrome', 'chrome')
    plate_ = face(disc(0.036, 18), 0.0088).material('paper', 'cream')
    dial = cut_out(disc(0.0365, 20), 0.0035, 0.0008, [disc(0.0052, 7, (np.cos(a) * 0.026, np.sin(a) * 0.026)) for a in np.radians(60 + np.arange(10) * 28)], back=False).move(0, 0.0095, 0).material('bakelite', 'bakelite_black')
    middle = join(face(disc(0.013, 10), 0.0133).material('paper', 'paper_yellow'), write('14', 0.009, 0.0012, 3).move(0, 0.0136, 0).material('paper', 'ink'))
    stop = brick(0.004, 0.004, 0.014, 0.001).move(0.034, 0.0095, 0.024).turn(y=-14).material('chrome', 'chrome')
    face_ = join(ring_, plate_, dial, middle, stop).turn(**tilt).move(0, 0.052, 0.047)
    wedge = spun([(0.044, -0.03), (0.0425, 0.0005), (0, 0.0005)], 18).turn(**tilt).move(0, 0.052, 0.047).material('bakelite', 'bakelite_black')
    h = lump(0.012, ('bakelite', 'bakelite_black'))
    h.add(rod((-0.075, 0.028, 0), (0, 0.037, 0), 0.0115, 0.0125), rod((0, 0.037, 0), (0.075, 0.028, 0), 0.0125, 0.0115), r=0.012)
    for x in (-0.086, 0.086):
        h.add(rod((x, 0.031, 0), (x * 1.07, 0.004, 0), 0.014, 0.0275), r=0.012)
    handset = h.shape(420, uneven=0.0005)
    lead = cord([(-0.092, 0.118, -0.022), (-0.118, 0.07, -0.01), (-0.14, 0.006, 0.02), (-0.165, 0.005, 0.09), (-0.115, 0.005, 0.125), (-0.075, 0.005, 0.1), (-0.09, 0.012, 0.05), (-0.08, 0.02, 0.03)], 0.0033, 'beige', 5)
    tape = brick(0.024, 0.0012, 0.03, 0).turn(z=6).move(0.024, 0.0505, 0.0).material('paper', 'paper_yellow')
    return Thing(join(body, wedge, face_, lead), handset=(join(handset, tape.move(0, -0.0012, 0)), {'at': (0, 0.1005, -0.022), 'turn': (0, 3, 0)}))


def doily(r=0.17) -> Shape:
    """Crocheted by Melek: whatever stands still in here long enough gets one."""
    a = np.arange(36) / 36 * 2 * np.pi
    out = np.stack([np.cos(a), np.sin(a)], 1) * (r * np.resize((1.0, 0.95, 0.89), 36))[:, None]
    holes_ = [disc(0.011, 5, (np.cos(q) * r * 0.74, np.sin(q) * r * 0.74)) for q in np.arange(12) / 12 * 2 * np.pi]
    holes_ += [disc(0.007, 5, (np.cos(q) * r * 0.5, np.sin(q) * r * 0.5)) for q in (np.arange(9) + 0.3) / 9 * 2 * np.pi]
    return cut_out(out, 0.0022, 0, holes_, back=False).material('knit', 'wool_cream').wear(bare=0, dirt=0.1)


def ledger() -> Shape:
    """Who owes what since forever. VERESİYE: on credit. Held shut with a ring cut from an inner tube."""
    w, d, h = 0.2, 0.29, 0.045
    pages = brick(w - 0.012, h - 0.008, d - 0.014, 0.002, (2, 0, 2), seed=3).move(0.004, 0.004, 0).warp(lambda p: p + np.outer(0.006 * np.clip(p[:, 0] / w * 2, 0, 1), [0, 1, 0])).material('paper', 'paper_yellow')
    lines_ = [face(rect(d - 0.02, 0.0012, 0.0), 0).aim('x').turn(z=0).move(w / 2 - 0.0012, 0.012 + 0.0075 * i, 0) for i in range(4)]
    covers = []
    for y, k in ((0.0, 0), (h - 0.005, 1.8)):
        covers.append(brick(w, 0.005, d, 0.002, (2, 0, 2), wobble=0.001).turn(z=k).move(0, y + 0.003 * (k > 0), 0))
    spine = sweep(rect(0.004, d, 0.0), spline([(-w / 2 + 0.003, 0.002, 0), (-w / 2 - 0.006, h * 0.5, 0), (-w / 2 + 0.003, h - 0.0015, 0)]), up='z', step=0.2, edge=0)
    cover = join(*covers, spine).material('vinyl', 'navy').paint('bare', near((w / 2, h, d / 2), 0.04) + near((w / 2, h, -d / 2), 0.03))
    label_ = join(face(rounded(rect(0.13, 0.06, 0.0), 0.008, 1), 0).material('paper', 'paper'), write('VERESİYE', 0.0185, 0.0032, 7).move(0, 0.0005, 0.002).material('paper', 'ink'))
    label_.turn(z=1.8, y=1.5).move(0.0, h + 0.0072, -0.05)
    band = cut_out(rounded(rect(w + 0.012, h + 0.013, 0.0), 0.007, 2), 0.013, 0, [rounded(rect(w + 0.007, h + 0.008, 0.0), 0.005, 2)]).aim('z').turn(z=0.9).move(0.0, h / 2 + 0.0035, 0.06).material('rubber', 'rubber')
    marks = [brick(0.03, 0.0012, 0.016, 0).turn(y=k).move(0.106, 0.016 + i * 0.008, -0.07 + i * 0.05).material('paper', c) for i, (k, c) in enumerate(((4, 'pink'), (-6, 'blue_pale'), (9, 'paper')))]
    return join(pages, join(lines_).material('paper', 'beige').wear(bare=0), cover, label_, band, *marks)


def tied_pencil() -> Shape:
    """On a string, because pencils walk. Bitten at one end; the other was sharpened with a knife."""
    body = limb([(-0.05, 0.0045, 0), (0.035, 0.0045, 0)], [0.0045, 0.0045], 6, ('wood_painted', 'yellow'))
    cone_ = join(limb([(0.035, 0.0045, 0), (0.048, 0.004, 0)], [0.0045, 0.0016], 6, ('wood', 'pine')), limb([(0.048, 0.004, 0), (0.053, 0.0038, 0)], [0.0016, 0.0004], 5, ('paper', 'ink')))
    body.paint('bare', near((-0.05, 0.004, 0), 0.016))
    string = wire([(-0.044, 0.009, 0.0), (-0.06, 0.003, 0.02), (-0.03, 0.002, 0.05), (0.03, 0.002, 0.045), (0.06, 0.002, 0.075), (0.05, 0.002, 0.13), (0.055, -0.006, 0.17), (0.055, -0.05, 0.176)], 0.0015, 3, 'soft', 24)
    knot = ball(0.0036, 5, wobble=0).move(-0.044, 0.0055, 0)
    return join(body, cone_, join(string, knot).material('rope', 'wool_cream'))


def cash_tin() -> Shape:
    """The key was lost in the first week. It opens if you press on the left, and the whole street knows it."""
    w, h, d = 0.22, 0.09, 0.16
    body = brick(w, h * 0.68, d, 0.008, (2, 1, 1), seed=2).material('enamel', 'green_dark')
    lid = brick(w + 0.006, h * 0.34, d + 0.006, 0.01, (2, 0, 1), seed=3).turn(z=-1.4).move(0, h * 0.665, 0).material('enamel', 'green_dark')
    lid.dent((-0.07, h, 0.05), 0.04, 0.006).paint('bare', near((-0.08, h, 0.06), 0.03) * patchy(0.012, 0.6, 3))
    grip = wire([(-0.045, h, 0), (-0.04, h + 0.018, 0), (0.04, h + 0.016, 0), (0.045, h - 0.002, 0)], 0.0045, 6, 0.01).material('chrome', 'chrome')
    lock = join(spun([(0.0125, 0), (0.0125, 0.003), (0, 0.004)], 12).material('brass', 'brass'), face(stadium(0.012, 0.004), 0.0043).turn(y=90).material('wood', 'soot')).aim('z').move(0.01, h * 0.42, d / 2)
    slot = cut_out(stadium(0.05, 0.012), 0.002, 0.0005, [stadium(0.036, 0.004)]).turn(z=-1.4).move(0.065, h + 0.0005, 0.0).material('brass', 'brass')
    word = join(face(rect(0.07, 0.024, 0.0), 0).material('paper', 'paper'), write('KİRA', 0.0135, 0.0019, 5).move(0, 0.0004, 0).material('paper', 'ink')).aim('z').turn(z=-2).move(-0.055, h * 0.3, d / 2 + 0.001)
    return join(body, lid, grip, lock, slot, word)


def desk_lamp() -> Thing:
    """The left eye of a Leylek on the pipe of a wash basin, screwed to a brake disc. It gives a good light."""
    foot = spun([(0.028, 0.0), (0.075, 0.0), (0.075, 0.012), (0.044, 0.014), (0.04, 0.028), (0, 0.03)], 18).material('cast', 'iron').wear(bare=1.8)
    holes_ = [face(disc(0.0055, 6, (np.cos(a) * 0.058, np.sin(a) * 0.058)), 0.0135) for a in np.arange(5) / 5 * 6.283]
    neck = tube(spline([(0, 0.02, 0), (0.0, 0.16, -0.012), (0.01, 0.27, 0.0), (0.03, 0.315, 0.05)]), 0.0095, sides=8, step=0.1, angle=16).material('chrome', 'chrome')
    r = 0.075
    aim = dict(x=122, z=-16)
    bowl = spun([(0, 0), (r * 0.25, 0.0), (r * 0.34, r * 0.14), (r * 0.74, r * 0.44), (r * 0.95, r * 0.78), (r * 0.98, r * 0.9)], 16).smooth(60).material('paint', 'cream').wear(bare=1.8)
    rim = lathe([(r * 0.86, r * 0.86), (r * 1.0, r * 0.84), (r * 1.06, r * 0.94), (r * 1.0, r * 1.06), (r * 0.86, r * 1.02)], 0, 18, closed=True, wobble=0).smooth(70).material('chrome', 'chrome')
    glass = spun([(r * 0.9, r * 0.93), (r * 0.72, r * 1.1), (r * 0.4, r * 1.2), (0, r * 1.24)], 16).smooth(80).material('glow', 'glow_warm', glow=True)
    at = (0.037, 0.328, 0.056)
    for s in (bowl, rim, glass):
        s.move(0, -r * 0.3, 0).turn(**aim).move(*at)
    cord_ = cord([(-0.03, 0.006, -0.05), (-0.06, 0.004, -0.12), (0.0, 0.004, -0.17), (0.02, 0.004, -0.23)], 0.004)
    return Thing(join(foot, join(holes_).material('rubber', 'soot'), neck, bowl, rim, cord_), glass=glass)


def call_lamp() -> Shape:
    """It is red, and it means the telephone."""
    base = spun([(0.032, 0), (0.032, 0.012), (0.024, 0.018), (0.018, 0.019), (0, 0.019)], 14).material('bakelite', 'bakelite_brown')
    dome = spun([(0.019, 0.018), (0.02, 0.034), (0.015, 0.047), (0.006, 0.0535), (0, 0.054)], 12).smooth(80).material('glow', 'glow_red', glow=True)
    ring_ = lathe([(0.018, 0.018), (0.0235, 0.018), (0.0235, 0.023), (0.0195, 0.024)], 0, 14, closed=True, wobble=0).material('brass', 'brass')
    return join(base, dome, ring_)


def tear_off() -> Thing:
    """The calendar of the oil company: a leaf for every day, and today's is loose at the foot. It has hung on this
    nail every year; the pale edge round it belongs to a bigger one."""
    w, h = 0.21, 0.33
    card = cut_out(rounded(rect(w, h, 0.0), 0.006, 1), 0.004, 0).dense(0.06).warp(lambda p: p + np.outer(0.006 * (p[:, 0] / w * 2)**2, [0, 1, 0])).material('cardboard', 'turquoise')
    top = 0.0055
    hill = [face([(-0.085, -0.05), (-0.085, -0.02), (-0.04, 0.012), (0.0, -0.012), (0.045, 0.022), (0.085, -0.008), (0.085, -0.05)], top).move(0, 0, -0.068).material('paper', 'green')]
    fruit = [p.move(-0.02, top + 0.0006, -0.078).wear(bare=0) for p in quince(0.085)]
    words = [ink('AYVA', 0.03, 'slab', fine=0.4, y=top + 0.0014).move(0.0, 0, -0.147).material('paper', 'cream'), ink('MOTOR YAĞI', 0.0095, 'plate', fine=0.3, y=top + 0.0016).move(0.045, 0, -0.03).material('paper', 'cream')]
    bw, bh = 0.125, 0.15
    block = brick(bw, bh, 0.024, 0.0015, (0, 0, 0), wobble=0).turn(x=-90).move(0, 0.017, bh + 0.0).move(0, 0, -0.0).material('paper', 'paper')
    block.move(0, 0, 0.158 - block.high[2])
    y = block.high[1]
    pin = [spun([(0.004, 0), (0.0035, 0.003), (0, 0.0035)], 6).move(x, y + 0.0014, 0.018).material('steel', 'zinc') for x in (-0.03, 0.03)]
    bar = brick(bw + 0.006, 0.004, 0.012, 0.001).move(0, y - 0.0015, 0.015).material('sheet', 'tomato')
    leaf = sheet_of_paper(bw - 0.002, bh - 0.004, 'paper')
    print_ = [ink('27', 0.066, 'slab', fine=0.5, y=0.0006).move(0, 0, 0.0).material('paper', 'ink'), ink('EYLÜL', 0.0175, 'slab', fine=0.3, y=0.0006).move(0, 0, -0.049).material('paper', 'tomato'),
              ink('PAZARTESİ', 0.0115, 'plate', fine=0.3, y=0.0006).move(0, 0, 0.048).material('paper', 'ink'), *[face(rect(0.09 - 0.02 * i, 0.0014, 0.0), 0.0006).move(0, 0, 0.06 + 0.005 * i).material('paper', 'grey_warm') for i in range(2)]]
    leaf = join(leaf, *print_).move(0, 0, bh / 2 - 0.002)
    leaf.dense(0.04).warp(lambda p: p + np.outer(1.4 * np.clip(p[:, 2] - 0.095, 0, 1)**2 * (0.4 + (p[:, 0] / bw + 0.5)), [0, 1, 0]))
    stubs = [face(jagged((0, 0), 0.05, 0.007, k, 0.3, 9), y + 0.0006 + k * 0.0002).move(x, 0, 0.0235).material('paper', 'paper') for k, x in ((1, -0.03), (2, 0.026))]
    loop = join(wire([(-0.02, 0.004, -h / 2 + 0.012), (0, 0.005, -h / 2 - 0.022), (0.02, 0.004, -h / 2 + 0.012)], 0.0018, 4).material('rope', 'tomato'), nail().move(0, 0, -h / 2 - 0.019))
    return Thing(join(card, *hill, *fruit, *words, block, *pin, bar, *stubs, loop), leaf=(leaf, {'at': (0, y + 0.0006, 0.158 - bh)}))


def cabinet() -> Shape:
    """Four drawers: bills, taxes, guarantees, and the cat. The dent is as high as a knee, and as old as the tax office."""
    w, h, d = 0.46, 1.24, 0.56
    body = brick(w, h, d, 0.009, (0, 0, 0), wobble=0.002, seed=2, open_=('-y',)).move(0, 0, -0.012).material('paint', 'grey_cool')
    parts = [body]
    gap, each = 0.012, (h - 0.06) / 4
    for i, (word, out) in enumerate((('FATURA', 0.004), ('VERGİ', 0.0), ('GARANTİ', 0.1), ('KEDİ', 0.22))):
        y = h - 0.03 - each * (i + 1)
        front = brick(w - 0.035, each - gap, 0.022, 0.006, (0, 0, 0), wobble=0.0015, seed=i).dense(0.07 if i in (1, 2) else 0.3).move(0, y, d / 2 - 0.012 + out)
        if i == 1:
            front.dent((0.06, y + 0.11, d / 2 + 0.01), 0.13, 0.02)
        elif i == 2:
            front.dent((-0.1, y + 0.09, d / 2 + 0.11), 0.09, 0.012)
        front.material('paint', 'grey_cool').paint('dirt', near((0, y + each * 0.45, d / 2 + out), 0.09) * 0.6)
        parts.append(front)
        if out > 0.01:
            z = d / 2 - 0.012 + out / 2
            parts.append(join(*[brick(0.006, each - 0.09, out, 0.001).move(s * (w / 2 - 0.03), y + 0.012, z) for s in (-1, 1)], brick(w - 0.06, 0.006, out, 0.001).move(0, y + 0.012, z)).material('paint', 'grey_dark'))
            parts.append(face(rect(w - 0.04, each - 0.02, 0), 0).aim('z').move(0, y + each / 2 - 0.006, d / 2 - 0.0115).material('paint', 'soot'))
        # Handle, and a card in its frame.
        z = d / 2 + out + 0.01
        parts.append(wire([(-0.045, y + each * 0.36, z - 0.002), (-0.04, y + each * 0.36, z + 0.022), (0.04, y + each * 0.36, z + 0.022), (0.045, y + each * 0.36, z - 0.002)], 0.006, 6, 0.012).material('chrome', 'chrome'))
        dy = -0.012 if i == 1 else 0
        parts.append(join(cut_out(rect(0.096, 0.042, 0.0), 0.003, 0.0008, [rect(0.084, 0.03, 0.0)], back=False).material('chrome', 'chrome'), face(rect(0.086, 0.032, 0), 0.0012).material('paper', 'paper' if i < 3 else 'pink'),
                          fitted(write(word, 0.0165, 0.0022, i + 2).move(0, 0.0018, 0.001), 0.078).material('paper', 'ink')).aim('z').move(0, y + each * 0.72, z + 0.0012 + dy))
    # What sticks out of the third.
    y = h - 0.03 - each * 3
    for i in range(6):
        parts.append(brick(w - 0.09 - 0.012 * (i % 3), each - 0.075 + 0.012 * (i % 2) + 0.02 * (i == 3), 0.004, 0).turn(x=6 - 3 * i, z=(1, -2, 0.6, 3, -1, 0)[i]).move(0, y + 0.02, d / 2 + 0.008 + 0.0135 * i)
                     .material('paper' if i % 2 else 'cardboard', ('card', 'paper', 'pink', 'paper_yellow', 'card', 'blue_pale')[i]))
    return join(parts).wear(bare=1.6)


def cat_bed() -> Shape:
    """An overall that had had its day, trodden round by a cat until it fitted."""
    rng = chance('cat bed')
    a = np.arange(14) / 14 * 2 * np.pi
    roll = tube(Curve(np.stack([np.cos(a) * 0.15, 0.036 + 0.008 * np.sin(a * 3 + 1), np.sin(a) * 0.075], 1), True), 0.036, sides=8, step=0.5, angle=30)
    roll.warp(lambda p: p + np.outer(0.012 * noise(p, 0.05, 4), [0.4, 1, 0.4]))
    middle = face(np.stack([np.cos(a) * 0.15, np.sin(a) * 0.075], 1), 0.03).dense(0.06).warp(lambda p: p + np.outer(0.012 * noise(p, 0.06, 7), [0, 1, 0]))
    sleeve = limb([(-0.13, 0.05, 0.05), (-0.03, 0.082, 0.07), (0.06, 0.074, 0.055), (0.1, 0.05, 0.0)], [(0.03, 0.012), (0.034, 0.013), (0.032, 0.012), (0.024, 0.012)], 8)
    s = join(roll, middle, sleeve).smooth(80).material('weave', 'overall_worn').paint('dirt', patchy(0.05, 0.4, 3) * 0.4)
    button = spun([(0.008, 0), (0.007, 0.003), (0, 0.0025)], 8).move(0.03, 0.09, 0.066).material('brass', 'brass')
    hair = [wire([(x, 0.044, z), (x + 0.012, 0.05, z + 0.004), (x + 0.02, 0.044, z - 0.003)], 0.0009, 3) for x, z in rng.uniform((-0.09, -0.03), (0.07, 0.03), (6, 2))]
    return join(s, button, join(hair).material('hair', 'orange')).wear(bare=0)


def car_seat() -> Shape:
    """The passenger seat of a Leylek, on legs of water pipe. The best chair in the street; nobody ever got it out of here."""
    pad = cushion(0.48, 0.46, 0.15, piping=0.009, points=8, seed=4).simplify(0.3).move(0, 0.31, 0.0)
    back = cushion(0.47, 0.5, 0.13, piping=0.009, points=8, seed=6).simplify(0.28).turn(x=78).move(0, 0.62, 0.27)
    vinyl = join(pad, back).material('vinyl', 'bakelite_brown')
    tape = [face(rect(0.055, 0.15, 0.0), 0).dense(0.04).turn(y=k).move(0.15, 0.468, 0.07 + dz) for k, dz in ((34, 0.0), (-48, 0.004))]
    find = tree(vinyl).ray_cast
    for i, t in enumerate(tape):
        t.v[:, 1] = [(find((p[0], 1.0, p[2]), (0, -1, 0))[0] or (0, 0.45, 0))[1] + 0.0016 + 0.001 * i for p in t.v.tolist()]
    pipes = [wire([(s * 0.2, 0.0, -0.21), (s * 0.19, 0.3, -0.17), (s * 0.19, 0.31, 0.17), (s * 0.2, 0.0, 0.24)], 0.0145, 7, 0.05) for s in (-1, 1)]
    pipes += [wire([(-0.196, 0.09, z), (0.196, 0.094, z)], 0.0115, 6) for z in (-0.198, 0.219)]
    pipes += [wire([(s * 0.21, 0.33, 0.15), (s * 0.225, 0.42, 0.235), (s * 0.215, 0.7, 0.29)], 0.012, 6, 'soft') for s in (-1, 1)]
    knob = spun([(0, 0), (0.026, 0), (0.03, 0.006), (0.026, 0.016), (0, 0.018)], 10).turn(z=-90).move(0.232, 0.4, 0.22).material('bakelite', 'bakelite_black')
    return join(vinyl, join(tape).material('vinyl', 'grey_warm').wear(bare=0), join(pipes).material('steel', 'zinc'), knob)


def guest_towel() -> Shape:
    """White, ironed, embroidered, for guests. It has hung here for eleven years and no hand has dared."""
    w, long = 0.27, 0.44
    x = np.linspace(-w / 2, w / 2, 9)
    def fall(s, front):
        z = np.linspace(0, s, 6)
        return np.array([[(a, (0.034 if front else 0.012) + 0.004 * np.cos(a * 46) * min(1, q * 6), q) for q in z] for a in x])
    front, behind = Shape.grid(fall(long, True)), Shape.grid(fall(long - 0.09, False))
    over = Shape.grid(np.array([[(a, 0.023 + 0.011 * np.cos(t), -0.011 * np.sin(t)) for t in np.linspace(0, np.pi, 5)] for a in x]))
    for s in (front, behind):
        showing(s, (0, 1, 0))
    showing(over, (0, 0, -1))
    cloth = join(front, behind, over).smooth(70).project().thicken(0.004).material('weave', 'white')
    cloth.material('weave', 'tomato', where=lambda p, n: np.abs(p[:, 2] - long + 0.085) < 0.006)
    flower = []
    for cx in (-0.075, 0.0, 0.075):
        flower += [face(disc(0.012, 6, (cx + np.cos(a) * 0.014, -long + 0.048 + np.sin(a) * 0.014)), 0.0405).material('knit', ('tomato', 'pink', 'tomato')[int(round(cx / 0.075)) + 1]) for a in np.arange(5) / 5 * 6.283]
        flower.append(face(disc(0.008, 6, (cx, -long + 0.048)), 0.0412).material('knit', 'mustard'))
    lace = cut_out([(-w / 2, 0.0), *[(-w / 2 + (i + 0.5) * w / 9, -0.024 if i % 2 == 0 else -0.012) for i in range(9)], (w / 2, 0.0)], 0.003, 0, back=False).move(0, 0.0335, long).material('knit', 'wool_cream')
    rail = join(wire([(-w / 2 - 0.05, 0.022, 0.0), (w / 2 + 0.05, 0.022, 0.0)], 0.0085, 7).material('wood', 'oak'), *[wire([(s * (w / 2 + 0.035), -0.002, 0), (s * (w / 2 + 0.035), 0.034, 0)], 0.006, 6).material('brass', 'brass') for s in (-1, 1)])
    return join(cloth, *flower, lace, rail).wear(bare=0, dirt=0.0)


def work_towel() -> Shape:
    """The one everybody uses. It used to be yellow."""
    long = 0.4
    u, v = np.meshgrid(np.linspace(0, 1, 13), np.linspace(0, 1, 8), indexing='ij')
    x = (u - 0.5) * 2 * (0.03 + 0.12 * v**0.8) * (1 + 0.08 * np.sin(v * 5))
    y = 0.02 + 0.022 * np.cos(u * 21 + v * 1.4) * (0.45 + v * 0.6) + 0.014 * (1 - v)
    front = Shape.grid(np.stack([x, y, v * long * (1 - 0.3 * np.abs(u - 0.42)**1.3)], -1))
    showing(front, (0, 1, 0))
    s = front.smooth(80).project().thicken(0.006).material('weave', 'mustard').paint('dirt', patchy(0.07, 0.6, 6) * 0.9).paint('dirt', 0.35).paint('wet', patchy(0.05, 0.35, 4) * 0.7).wear(bare=0)
    return join(s, nail().move(0, 0, 0.002))


def soap_on_string() -> Shape:
    """Green soap with a hole drilled through, on a string from the tap: soap walks too. Hangs from the origin."""
    bar = limb([(-0.034, 0, 0), (0, 0.0005, 0.001), (0.034, 0, 0)], [(0.016, 0.0125), (0.0235, 0.015), (0.018, 0.0125)], 10, ('paper', 'green'))
    bar.paint('dirt', patchy(0.014, 0.5, 2) * 0.7)
    bar.turn(z=78, y=20).move(0.004, -0.155, 0.004)
    string = wire([(-0.012, 0.004, 0), (0, -0.012, 0.004), (0.002, -0.06, 0.0), (0.003, -0.125, 0.002)], 0.0017, 4).material('rope', 'tomato')
    return join(bar, string)


def cat_dish() -> Shape:
    """A hub cap with what is left of a sardine. CONTA, says the wall above it, and Conta means gasket."""
    dish_ = spun([(0, 0.006), (0.05, 0.004), (0.066, 0.0), (0.074, 0.004), (0.083, 0.02), (0.087, 0.021), (0.085, 0.024), (0.079, 0.022), (0.066, 0.007), (0.05, 0.009), (0, 0.01)], 18).smooth(50).material('chrome', 'chrome')
    bone = [wire([(-0.035, 0.0125, 0.004), (0.03, 0.0125, -0.004)], 0.0016, 4)] + [wire([(-0.02 + i * 0.012, 0.0125, 0.013 - i * 0.0018), (-0.016 + i * 0.012, 0.0125, -0.012 + i * 0.0012)], 0.0011, 3) for i in range(4)]
    tail = face([(0.028, 0.004), (0.046, 0.018), (0.042, 0.004), (0.047, -0.01)], 0.0128)
    head = ball(0.0095, 7, wobble=0).scale(1.4, 0.6, 1).move(-0.042, 0.009, 0.005)
    return join(dish_, join(*bone).material('porcelain', 'cream'), tail.material('foil', 'steel'), head.material('foil', 'grey_cool')).paint('wet', near((0, 0.01, 0), 0.05))


def hearth() -> Shape:
    """An oil drum, cut open and beaten flat, to keep the sparks off the floor. Half a word is still on it."""
    sheet = cut_out(rounded(rect(0.74, 0.72, 0.0), [0.02, 0.05, 0.02, 0.09], 2), 0.004, 0.001, back=False).dense(0.12)
    sheet.warp(lambda p: p + np.outer(0.004 * noise(p, 0.2, 3) + 0.004 + 0.012 * np.clip((p[:, 0] - 0.27) / 0.1, 0, 1) * np.clip((p[:, 2] - 0.2) / 0.16, 0, 1), [0, 1, 0])).material('sheet', 'zinc')
    sheet.material('paint', 'sanayi_blue').paint('bare', patchy(0.16, 0.95, 6)).paint('bare', patchy(0.045, 0.6, 3))
    ink_ = ink('AYV', 0.16, 'slab', fine=0.8, y=0.0).dense(0.08).turn(y=8).move(0.13, 0.012, 0.24)
    ink_.warp(lambda p: p + np.outer(0.004 * noise(p, 0.2, 3), [0, 1, 0]))
    return join(sheet, ink_.material('paint', 'mustard').wear(bare=1.5).paint('bare', patchy(0.05, 0.4, 3)))


def firewood() -> Shape:
    """For October. Slats of fruit boxes, a table leg, the backgammon board before this one."""
    rng = chance('firewood')
    parts = []
    for i in range(10):
        x, y = -0.17 + 0.075 * (i % 5) + 0.04 * (i // 5), 0.03 + 0.075 * (i // 5)
        w, h, long = rng.uniform(0.022, 0.05), rng.uniform(0.014, 0.034), rng.uniform(0.26, 0.42)
        look = (('wood', 'pine'), ('wood', 'oak'), ('wood', 'walnut'), ('wood_painted', 'turquoise'), ('wood', 'pine'), ('wood_painted', 'cream'))[i % 6]
        parts.append(brick(w, h, long, 0.003, seed=i, wobble=0.003).turn(y=rng.uniform(-9, 9), z=rng.uniform(-40, 40)).move(x, y, rng.uniform(-0.04, 0.05)).material(*look))
    leg = spun([(0, 0), (0.02, 0), (0.026, 0.05), (0.016, 0.07), (0.024, 0.12), (0.028, 0.3), (0.02, 0.32), (0.03, 0.36), (0, 0.36)], 10).turn(x=84, y=14).move(0.04, 0.19, -0.18).material('wood', 'walnut', 0.3)
    side = []
    for x in (-0.23, 0.23):
        side.append(wire([(x, 0.0, -0.13), (x * 1.02, 0.26, -0.13), (x * 1.02, 0.26, 0.13), (x, 0.0, 0.13)], 0.008, 6, 0.03))
    side += [wire([(-0.23, 0.02, z), (0.23, 0.02, z)], 0.008, 6) for z in (-0.1, 0.1)]
    return join(*parts, leg, join(side).material('steel', 'iron'))


def sofa_place() -> Shape:
    """The floor kept its red where a sofa stood until somebody needed one more than he did. Four feet have left their dents."""
    a = face(rounded(rect(0.74, 1.62, 0.0), 0.04, 2), 0.0016).dense(0.2)
    feet = [face(disc(0.032, 9, (x, z)), 0.0024) for x in (-0.31, 0.31) for z in (-0.73, 0.73)]
    return join(a.material('concrete', 'brick').wear(bare=0, dirt=0.2), join(feet).material('concrete', 'soot').wear(bare=0))


def build(things: Pack, small: Pack) -> None:
    region = things.add('office')
    # The desk, under its window.
    place = Spot((2.12, 0.0, -7.08), 0)
    place.put(things, 'office-desk', desk(), region, solid=True)
    top = 0.7465

    def lay(name, thing, x, z, turn=0.0, lift=0.0, pack=small, parent=None):
        return place.put(pack, name, thing, parent, x, top + lift, z, turn)

    lay('office-doily', doily(), -0.4, 0.02, 11, 0.0015, things, region)
    lay('telephone', telephone(), -0.4, 0.0, 14, 0.0)
    lay('take:ledger', ledger(), 0.05, 0.1, -7)
    lay('take:pencil', tied_pencil(), 0.2, 0.17, 24, 0.0015)
    lay('take:cash_tin', cash_tin(), 0.42, -0.12, -12)
    lamp = lay('lamp:desk', desk_lamp(), -0.08, -0.19, 12)
    lay('take:bills', spike_of_bills(), 0.2, -0.17, 0)
    seat = small.add('sit:desk', None, at=(2.08, float(ground(2.08, -6.36)[0]) + 0.46, -6.36), turn=(0, -9, 0))
    seat.add('desk_chair', car_seat(), at=(0, -0.46, 0), solid=True)

    red = hung(small, 'lamp:telephone', call_lamp(), None, BACK_WALL, 1.62, 1.62, 0.001)
    bell = wire([(1.62, 0.006, -1.6), (1.622, 0.005, -1.3), (1.66, 0.006, -0.95), (1.68, 0.02, -0.76)], 0.0035, 4, 'soft').material('rubber', 'wire_red')
    things.add('office-bell_wire', BACK_WALL.lay(join(bell, *[screw(0.006).move(x, 0.002, -y) for x, y in ((1.628, 1.42), (1.65, 1.05))])), parent=region)
    hung(small, 'calendar', tear_off(), None, BACK_WALL, 1.43, 1.86, 0.002, 1.2)
    hung(things, 'office-keys', key_board(), region, RIGHT_WALL, -6.75, 1.5, 0.002, -1)
    hung(small, 'clock', clock(), None, RIGHT_WALL, -6.13, 1.9, 0.002)

    # The cabinet and the sink.
    files = Spot((2.885 - 0.29, float(ground(2.6, -5.6)[0]), -5.62), -88.5)
    files.put(things, 'office-cabinet', cabinet(), region, solid=True)
    files.put(things, 'office-cat_bed', cat_bed().turn(y=0), region, 0.0, 0.055, 0.375, 0)
    files.put(small, 'take:basil', plant_in_tin(), None, -0.13, 1.2395, 0.05, -35)
    files.put(things, 'office-folders', join(*[brick(0.24, 0.022, 0.31, 0.003, (2, 0, 2), wobble=0.002, seed=i).turn(y=(4, -7, 12)[i]).move(0.004 * i, 0.021 * i, 0).material('cardboard', ('card', 'blue_pale', 'pink')[i]) for i in range(3)]),
              region, 0.13, 1.2395, 0.0, 82)
    W = RIGHT_WALL
    put(things, 'office-basin', basin(), region, at=W.world(-4.6, 0.66, 0.18), turn=(0, -90, 0), solid=True)
    put(things, 'office-tap', tap(), region, at=W.world(-4.45, 1.17, 0.012), turn=(0, -90, 0))
    put(small, 'take:soap', soap_on_string(), None, at=W.world(-4.45, 1.175, 0.075), turn=(0, -70, 0))
    hung(things, 'office-mirror', mirror(), region, W, -4.73, 1.66, 0.009, 1.5)
    hung(small, 'take:guest_towel', guest_towel(), None, W, -5.06, 1.42, 0.004)
    hung(things, 'office-guest_note', note(['MİSAFİR', 'HAVLUSU'], 0.13, 0.062, 0.0165, 3, 'paper', 'mustard'), region, W, -5.06, 1.55, 0.003, 2)
    hung(small, 'take:towel', work_towel(), None, W, -4.14, 1.3, 0.01)

    # The stove. It stands to the left of its hole, so that one can still see the orange.
    x, z = -1.52, -6.6
    fy = float(ground(x, z)[0])
    stood(things, 'office-hearth', hearth(), region, x + 0.02, z + 0.06, 4)
    fy += 0.0085
    stood(things, 'office-stove', stove(), region, x, z, 24, y=fy, solid='round')
    c = rotation(0, 24, 0) @ vec_(0, 0.7, -0.135) + [x, fy, z]
    hole = np.array([STOVE_HOLE[0], STOVE_HOLE[1], BACK_WALL.at - 0.05])
    things.add('office-stove_pipe', stove_pipe([c, (c[0], STOVE_HOLE[1], c[2]), hole]), parent=region)
    put(small, 'take:kettle', teapots(), None, at=(x + 0.05, fy + 0.6835, z + 0.045), turn=(0, 38, 0))
    stood(things, 'office-firewood', firewood(), region, -2.2, -7.02, 58)
    stood(small, 'cat_dish', cat_dish(), None, -0.86, -6.96, 0)
    things.add('office-sofa_place', on_ground(sofa_place().turn(y=1.5).move(-2.16, 0, -5.95)), parent=region)
