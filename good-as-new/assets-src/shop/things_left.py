"""The left side: the radio, what is kept under the stairs, and between the post and the door the heavy stuff on wheels."""
from shop.things_parts import *
from shop.things_right import tyre_worn
from shop.things_office import doily
from shop.building_plan import DOOR_WALL, LEFT_WALL



def radio() -> Thing:
    """It has two stations and, since it fell, a third between them."""
    w, h, d = 0.3, 0.185, 0.115
    outline = rounded([(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)], [0.01, 0.01, 0.05, 0.05], 3)
    case = cut_out(outline, d, 0.012, back=False).aim('z').move(0, 0, -d / 2).material('wood', 'walnut', 0.5)
    front = d / 2
    cloth = face(rounded(rect(0.135, 0.115, 0.0), 0.02, 2), 0).aim('z').move(-0.06, 0.1, front + 0.0012).material('weave', 'beige')
    bars = [
        brick(0.007, 0.115, 0.006, 0.002, open_=('-z', )).move(-0.06 + (i - 1.5) * 0.031, 0.042,
                                                               front + 0.003).material('wood', 'walnut', 0.5) for i in range(4)
    ]
    dial = face(rounded(rect(0.1, 0.052, 0.0), 0.008, 1), 0).aim('z').move(0.078, 0.128,
                                                                           front + 0.001).material('lens', 'paper_yellow', glow=True)
    marks = [
        face(rect(0.0024, 0.018 if i % 3 else 0.028, 0.0), 0).aim('z').move(0.038 + i * 0.0114, 0.128, front + 0.0016) for i in range(8)
    ]
    needle = face(rect(0.0032, 0.044, 0.0), 0).aim('z').move(0.09, 0.128, front + 0.0022).material('paint', 'tomato')
    knobs = [
        spun([(0.019, 0), (0.017, 0.016), (0.012, 0.02), (0, 0.02)], 10).smooth(40).aim('z').move(x, 0.058,
                                                                                                     front).material('bakelite', c)
        for x, c in ((0.05, 'cream'), (0.106, 'bakelite_brown'))
    ]
    tape = [face(rect(0.02, 0.075, 0.0), 0).aim('z').turn(z=-62).move(-0.118, 0.158, front + 0.0016).material('paper', 'paper_yellow', 0.6)]
    return Thing(join(case, cloth, *bars, dial, join(marks).material('paint', 'ink'), needle, *knobs, *tape).wear(bare=1.2))


def trolley_jack() -> Shape:
    """Low, long and heavy, its handle thrown back like an arm."""
    side = np.array([(-0.3, 0.035), (0.27, 0.03), (0.3, 0.05), (0.29, 0.095), (0.1, 0.13), (-0.22, 0.12), (-0.31, 0.075)])
    parts = [cut_out(side, 0.012, 0.002).aim('z').move(0, 0, s * 0.098 - 0.006) for s in (-1, 1)]
    parts.append(brick(0.2, 0.012, 0.2, 0.002).move(0.15, 0.06, 0))
    red = join(parts).material('paint', 'tomato')
    arm = [
        limb([(0.15, 0.095, z), (-0.05, 0.15, z), (-0.245, 0.19, z)], [(0.012, 0.026), (0.012, 0.03), (0.012, 0.02)], 6)
        for z in (-0.045, 0.045)
    ]
    arm = join(*arm, brick(0.03, 0.02, 0.1, 0.003).move(-0.12, 0.15, 0)).material('paint', 'grey_dark')
    saddle = join(
        spun([(0, 0), (0.03, 0), (0.036, 0.012), (0.054, 0.018), (0.054, 0.034), (0.046, 0.034), (0.044, 0.026), (0, 0.024)], 12),
        *[brick(0.016, 0.012, 0.012, 0.002).move(0.048, 0.032, 0).turn(y=k * 90 + 45) for k in range(4)]).move(-0.255, 0.19,
                                                                                                               0).material('cast', 'iron')
    ram = spun([(0, 0), (0.034, 0), (0.034, 0.17), (0.022, 0.175), (0.022, 0.24), (0, 0.24)],
                  10).turn(z=82).move(0.27, 0.075, 0).material('steel', 'steel')
    big = [
        spun([(0, 0), (0.05, 0), (0.054, 0.006), (0.054, 0.03), (0.05, 0.036), (0.016, 0.037), (0, 0.04)],
                12).turn(x=90 * s).move(-0.245, 0.054, s * 0.106).material('cast', 'iron') for s in (-1, 1)
    ]
    small = [
        join(
            spun([(0, 0), (0.034, 0), (0.034, 0.024), (0, 0.024)], 10).turn(x=90).move(0, 0.034, -0.012).material('cast', 'iron'),
            brick(0.02, 0.05, 0.044, 0.003).move(0.0, 0.05, 0).material('paint', 'grey_dark')).move(0.29, 0, s * 0.112) for s in (-1, 1)
    ]
    a, b = np.array([0.24, 0.1, 0]), np.array([0.62, 0.86, 0.03])
    way = b - a
    handle = [
        wire([a, a + way * 0.55], 0.018, 7).material('paint', 'tomato'),
        wire([a + way * 0.5, b], 0.0145, 7).material('steel', 'zinc'),
        wire([a + way * 0.84, b + way * 0.012], 0.021, 8).material('rubber', 'rubber'),
        wire([a + way * 0.97 + [0, 0, -0.1], a + way * 0.97 + [0, 0, 0.1]], 0.011, 6).material('steel', 'zinc')
    ]
    yoke = brick(0.06, 0.05, 0.11, 0.006).move(0.24, 0.075, 0).material('cast', 'iron')
    return join(red, arm, saddle, ram, *big, *small, *handle, yoke).paint('wet', near((0.2, 0.1, 0), 0.1) * 0.7).wear(bare=1.6)


def axle_stand() -> Shape:
    legs = [
        cut_out([(-0.018, 0), (0.018, 0), (0.014, 0.28), (-0.014, 0.28)], 0.006,
                0).aim('z').turn(x=-21).move(0, 0, 0.12).turn(y=k * 90 + 45) for k in range(4)
    ]
    base = [brick(0.17, 0.022, 0.012, 0.002).move(0, 0.0, 0.085).turn(y=k * 90) for k in range(4)]
    tube_ = spun([(0.028, 0.2), (0.028, 0.29), (0.02, 0.29), (0.02, 0.38), (0, 0.38)], 9)
    top = cut_out([(-0.055, 0.0), (0.055, 0.0), (0.055, 0.045), (0.038, 0.045), (0.026, 0.02), (-0.026, 0.02), (-0.038, 0.045),
                   (-0.055, 0.045)], 0.05, 0.004).aim('z').move(0, 0.375, -0.025)
    pin = wire([(-0.05, 0.27, 0), (0.05, 0.27, 0), (0.06, 0.24, 0)], 0.006, 5).material('steel', 'steel')
    return join(join(*legs, *base, tube_).material('paint', 'mustard'), top.material('cast', 'iron'), pin).wear(bare=1.6)


def small_shelf(w=0.44, d=0.17, colour='sanayi_blue') -> Shape:
    """A plank on two pieces of bent pipe clamp."""
    board = brick(w, 0.028, d, 0.006, (3, 0, 0), wobble=0.003, seed=14).move(0, 0, d / 2 + 0.002).material('wood_painted', colour).wear(bare=1.7)
    irons = [sweep(rect(0.024, 0.006, 0.0), path([(x, -0.12, 0.004), (x, -0.004, 0.004), (x, -0.004, d - 0.02)], 0.012), up=(1, 0, 0), step=1, angle=40, edge=0) for x in (-w * 0.32, w * 0.34)]
    return join(board, join(irons).material('steel', 'iron'), *[screw(0.009).aim('z').move(x, -0.09, 0.006) for x in (-w * 0.32, w * 0.34)])


def carton(w: float, h: float, d: float, words: str, seed=1, flaps=(100, 128, None, None), size=0.05, fill=None) -> Shape:
    """A cardboard box. `flaps` says how far the front, back, left and right ones hang open; None is shut."""
    rng = chance('carton', w, h, d, seed=seed)
    walls = brick(w, h, d, 0.006, (3, 3, 2), wobble=0.006, seed=seed, open_=('y',))
    walls.warp(lambda p: p + np.stack([np.sign(p[:, 0]), 0 * p[:, 0], np.sign(p[:, 2])], 1) * (0.008 * np.sin(np.clip(p[:, 1] / h, 0, 1) * np.pi))[:, None])
    parts = [walls]
    top = face(rect(w - 0.01, d - 0.01, 0.0), h - (0.05 if fill else 0.004)).dense(0.12)
    parts.append(top)
    for i, bend in enumerate(flaps):
        if bend is None:
            continue
        long, deep = (w, d * 0.48) if i < 2 else (d, w * 0.4)
        flap = cut_out([(-long / 2 + 0.004, 0), (long / 2 - 0.004, 0), (long / 2 - 0.012, deep), (-long / 2 + 0.012, deep)], 0.004, 0).turn(x=bend + rng.uniform(-6, 6))
        flap.move(0, h - 0.003, -d / 2) if i < 2 else flap.move(0, h - 0.003, -w / 2)
        parts.append(flap.turn(y=(180, 0, 90, -90)[i]))
    body = join(parts).material('cardboard', 'card')
    body.material('cardboard', 'brown', where=lambda p, n: (n[:, 1] > 0.8) & (p[:, 1] < h - 0.0035) & (np.abs(p[:, 0]) < w / 2 - 0.004) & (np.abs(p[:, 2]) < d / 2 - 0.004))
    body.paint('dirt', patchy(0.12, 0.45, seed) * 0.4)
    front = walls.copy().turn(x=-90)
    strip = onto(face(rect(0.05, h * 0.3, 0.0), 0).dense(0.05).turn(y=rng.uniform(-2, 2)).move(0.02, 0, -h * 0.85), front, 0.001).turn(x=90).material('paper', 'mustard', 0.4) if flaps[0] is None else None
    word = onto(fitted(write(words, size, size * 0.15, seed + 2), w * 0.8).dense(0.05).turn(y=rng.uniform(-4, 4)).move(-w * 0.02, 0, -h * 0.45), front, 0.0025).turn(x=90).material('paint', 'ink')
    return join(body, word, *([strip] if strip is not None else []))


def rolled_carpet() -> Shape:
    """From somebody's mother. It was too good to lie on here and too worn to take back."""
    r = 0.085
    a = np.linspace(0, 2.1 * 2 * np.pi, 19)
    k = np.linspace(0.42, 1.0, 19)
    line = np.stack([np.cos(a) * r * k, np.sin(a) * r * k], 1)
    long = 1.25
    y = np.array([0, 0.06, 0.09, 0.14, 0.2, 0.5, 0.56, 0.7, 0.75, 1.08, 1.12, long])
    g = np.stack([np.stack([line[:, 0] + 0.01 * np.sin(h * 2.6), np.full(19, h), line[:, 1] + 0.012 * np.sin(h * 2)], 1) for h in y])
    s = Shape.grid(g)
    if (s.face_vectors() * (s.face_centres() - [0, long / 2, 0]) * [1, 0, 1]).sum() < 0:
        s._turn_inside_out()
    s = s.smooth(75).project(grain='y').thicken(0.009).material('knit', 'rag_red')
    for low, high, colour in ((0.06, 0.09, 'mustard'), (0.14, 0.2, 'navy'), (0.5, 0.56, 'mustard'), (0.7, 0.75, 'navy'), (1.08, 1.12, 'navy')):
        s.material('knit', colour, where=lambda p, n, a=low, b=high: (p[:, 1] > a) & (p[:, 1] < b))
    fringe = [limb([(line[i, 0], 0.004, line[i, 1]), (line[i, 0] * 1.04, -0.02, line[i, 1] * 1.05)], [0.006, 0.003], 3, ('knit', 'wool_cream')) for i in range(10, 19, 2)]
    band = lathe([(r + 0.012, 0), (r + 0.019, 0.006), (r + 0.012, 0.012)], 0, 12, wobble=0.002)
    return join(s, *fringe, band.copy().move(0, 0.36, 0).material('rope', 'beige'), band.move(0, 0.92, 0).turn(x=1).material('rope', 'beige')).move(0, 0.022, 0).wear(bare=0)


def gas_cart() -> Shape:
    """Oxygen and acetylene, one tall, one stout, strapped to their cart like two old aunts in a taxi. Vahit borrows them on Thursdays."""
    tall = spun([(0, 0), (0.092, 0), (0.098, 0.012), (0.098, 1.02), (0.088, 1.09), (0.055, 1.14), (0.032, 1.16), (0.032, 1.2), (0, 1.2)], 14).smooth(50).material('paint', 'sanayi_blue')
    tall.material('paint', 'white', where=lambda p, n: p[:, 1] > 1.03)
    stout = spun([(0, 0), (0.115, 0), (0.122, 0.012), (0.122, 0.76), (0.108, 0.84), (0.06, 0.9), (0.034, 0.915), (0.034, 0.95), (0, 0.95)], 14).smooth(50).material('paint', 'mustard')
    for s, y in ((tall, 0.6), (stout, 0.4)):
        s.paint('bare', (patchy(0.1, 0.35, 5) * 0.6)).paint('dirt', between('y', -1, 0.16, 0.12) * 0.7)
    base = 0.115
    parts = [tall.move(-0.13, base, 0), stout.move(0.125, base, 0)]
    for x, y in ((-0.13, base + 1.2), (0.125, base + 0.95)):
        parts.append(join(spun([(0.016, 0), (0.016, 0.05), (0.01, 0.055), (0, 0.055)], 8), brick(0.02, 0.02, 0.055, 0.003).move(0, 0.018, 0.02)).move(x, y - 0.004, 0).material('brass', 'brass'))
        parts.append(cut_out(star(0.03, 0.0245, 7), 0.01, 0.002).move(x, y + 0.05, 0).material('cast', 'iron'))
        for s in (-1, 1):
            g = join(spun([(0.026, 0), (0.026, 0.014), (0.022, 0.016), (0, 0.0145)], 12).material('brass', 'brass'), face(disc(0.021, 12), 0.0163).material('paper', 'white'),
                     face([(-0.0018, -0.004), (0.0018, -0.004), (0, 0.017)], 0.017).turn(y=30 * s + x * 200).material('paint', 'tomato'))
            parts.append(g.aim((s * 0.5, 0.3, 1)).move(x + s * 0.034, y + 0.055, 0.05))
        parts.append(wire([(x, y + 0.028, 0.045), (x + 0.03, y + 0.052, 0.05), (x - 0.03, y + 0.052, 0.05)], 0.005, 5).material('brass', 'brass'))
    bed = [brick(0.52, 0.014, 0.26, 0.003).move(0, base - 0.014, 0)]
    rails = [wire([(s * 0.255, base, -0.13), (s * 0.255, 0.85, -0.14), (s * 0.2, 1.12, -0.25), (0, 1.13, -0.26)], 0.0135, 7, 0.06) for s in (-1, 1)]
    bed += [brick(0.51, 0.03, 0.008, 0.001).move(0, y, -0.132) for y in (0.45, 0.83)]
    parts.append(join(*bed, *rails).material('paint', 'green_dark').wear(bare=1.7))
    tyre_ = lathe([(0.06, 0), (0.1, -0.003), (0.116, 0.008), (0.116, 0.034), (0.1, 0.045), (0.06, 0.042)], 0, 14, closed=True, wobble=0).smooth(50).material('rubber', 'rubber')
    hub = spun([(0, 0.004), (0.062, 0.008), (0.062, 0.034), (0.02, 0.04), (0, 0.05)], 12).material('paint', 'cream')
    parts += [join(tyre_.copy(), hub.copy()).turn(z=-90 * s).move(s * 0.275, 0.116, -0.06) for s in (-1, 1)]
    parts.append(wire([(-0.3, 0.116, -0.06), (0.3, 0.116, -0.06)], 0.011, 6).material('steel', 'iron'))
    parts.append(brick(0.06, 0.1, 0.03, 0.004).move(0, 0, 0.1).material('paint', 'green_dark'))
    # What holds them is the seat belt of a car that needed it less.
    belt_ = sweep(rect(0.003, 0.042, 0.0), spline([(-0.255, 0.84, -0.12), (-0.235, 0.83, 0.03), (-0.17, 0.82, 0.095), (-0.06, 0.8, 0.09), (0.03, 0.79, 0.09), (0.13, 0.79, 0.126), (0.22, 0.81, 0.085), (0.257, 0.83, -0.12)]), up='y', step=0.1, edge=0)
    parts.append(belt_.material('weave', 'charcoal').wear(bare=0))
    parts.append(join(brick(0.066, 0.05, 0.016, 0.004).material('chrome', 'chrome'), brick(0.02, 0.014, 0.004, 0.001).move(0, 0.018, 0.009).material('bakelite', 'tomato')).turn(z=-3).move(-0.02, 0.768, 0.098))
    # Two hoses, red and blue, over the handle.
    for i, colour in enumerate(('wire_red', 'wire_blue')):
        x = 0.05 + i * 0.05
        q = [(x * 2 - 0.23, 1.33 - 0.25 * i, 0.06), (x - 0.06, 1.24, 0.03), (x, 1.15, -0.25), (x + 0.02, 0.62, -0.31), (x + 0.1, 0.42, -0.29), (x + 0.15, 0.7, -0.3), (x + 0.08, 1.147, -0.262), (x + 0.08, 0.8, -0.2), (x + 0.07, 0.5, -0.17)]
        parts.append(tube(spline(q), 0.0072, sides=4, step=0.15, angle=30).material('rubber', colour))
    parts.append(join(limb([(0.17, 0.52, -0.17), (0.17, 0.4, -0.165)], [0.013, 0.011], 7), wire([(0.17, 0.41, -0.165), (0.168, 0.28, -0.16), (0.15, 0.25, -0.145)], 0.0055, 5, 'soft')).material('brass', 'brass'))
    return join(parts)


def build(things: Pack, small: Pack) -> None:
    region = things.add('left_wall')
    a, y = 2.68, 1.56
    shelf_ = Spot(LEFT_WALL.world(a, y, 0.009), 90)
    shelf_.put(things, 'left_wall-radio_shelf', small_shelf(), region)
    lace = doily(0.115)
    lace.warp(lambda p: p + np.outer(-0.04 * np.clip((p[:, 2] - 0.085) / 0.03, 0, 1)**2, [0, 1, 0]) - np.outer(np.clip(p[:, 2] - 0.085, 0, 1) * 0.6, [0, 0, 1]))
    shelf_.put(things, 'left_wall-radio_doily', lace, region, 0.0, 0.0285, 0.083)
    shelf_.put(small, 'take:radio', radio(), None, 0.0, 0.031, 0.084, 5)
    # The aerial: bell wire, up the wall and round whatever nail came next.
    way = [(a - 0.09, 0.05, -(y + 0.21)), (a - 0.13, 0.016, -(y + 0.32)), (a + 0.02, 0.008, -(y + 0.45)), (a + 0.24, 0.007, -2.5), (a + 0.55, 0.007, -2.86), (a + 0.64, 0.007, -3.2)]
    up = wire(way, 0.003, 3, 'soft').material('brass', 'copper')
    pins = [nail(0.02).move(x, 0, z) for x, _, z in (way[3], way[4])]
    things.add('left_wall-aerial', LEFT_WALL.lay(join(up, *pins)), parent=region)

    # Under the stairs: everything that has been put there for the time being.
    def under(name, thing, x, z, k, y=None, pack=things, parent=region):
        return stood(pack, f'left_wall-{name}', thing, parent, x, z, 90 + k, y=y)

    under('box_empty', carton(0.46, 0.36, 0.34, 'BOŞ', 2, (None,) * 4, 0.085), -2.3, -4.2, 6)
    fy = float(ground(-2.3, -4.2)[0])
    under('box_not_empty', carton(0.36, 0.25, 0.3, 'BOŞ DEĞİL', 3, (104, 128, None, 60), 0.042, fill=True), -2.33, -4.66, -9)
    under('box_winter', carton(0.4, 0.3, 0.32, 'KIŞ', 5, (None,) * 4, 0.08), -2.36, -4.62, 4, y=float(ground(-2.33, -4.66)[0]) + 0.62)
    under('box_lamps', carton(0.3, 0.22, 0.26, 'AMPUL', 7, (None, None, 70, None), 0.04), -2.34, -4.24, -14, y=fy + 0.357)
    carpet = rolled_carpet().turn(x=-15, z=3).stand()
    put(things, 'left_wall-carpet', carpet, region, at=(-2.22, float(ground(-2.2, -4.98)[0]), -5.02), turn=(0, 176, 0))

    # Between the post and the door.
    stood(things, 'left_wall-jack', trolley_jack(), region, -2.62, 2.03, 186, solid=True)
    stood(things, 'left_wall-stand_1', axle_stand(), region, -2.5, 2.58, 21)
    stood(things, 'left_wall-stand_2', axle_stand().turn(z=90).stand(), region, -2.76, 3.0, 200)
    cart = Spot((-2.44, float(ground(-2.44, 4.6)[0]), 4.64), 176)
    cart.put(things, 'left_wall-gas', gas_cart(), region, solid=True)

    # Zeyno's seat, though nobody knows that yet. A car mat lies on top, because owls like it warm.
    x, z = -2.2, 3.4
    y = float(ground(x, z)[0])
    seat = small.add('sit:tyres', None, at=(x, y + 0.66, z), turn=(0, -40, 0))
    low = 0.0
    for i, (r, w, dx, dz, k) in enumerate(((0.305, 0.17, 0.0, 0.0, 0), (0.29, 0.155, 0.018, -0.014, 50), (0.3, 0.165, -0.014, 0.012, 130), (0.285, 0.155, 0.006, 0.004, 200))):
        node = tyre_worn(r, w, 0.18, i + 11, 14).turn(y=k)
        seat.add(f'tyres_{i + 1}', node, at=(dx, low - 0.66, dz), **({'solid': 'round'} if i == 0 else {}))
        low += w - 0.0005
    mat = cut_out(rounded(rect(0.44, 0.4, 0.0), [0.03, 0.03, 0.09, 0.05], 2), 0.012, 0.003).dense(0.1)
    ribs = [face(rect(0.36, 0.006, 0.0), 0.0122).move(0, 0, -0.14 + 0.035 * i) for i in range(9)]
    mat = join(mat.material('rubber', 'rubber'), join(ribs).material('rubber', 'hose')).warp(lambda p: p - np.outer(0.012 * np.exp(-(p[:, 0]**2 + p[:, 2]**2) / 0.02), [0, 1, 0]))
    seat.add('tyres_mat', mat, at=(0, low - 0.6595, 0), turn=(0, 9, 0))
