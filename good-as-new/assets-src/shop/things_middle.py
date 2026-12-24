"""The room itself: the trolley, what lies on the floor, what hangs under the roof, and the wall one has at one's back."""
from lib.solids import tidy

from shop.things_parts import *
from shop.building_plan import BEAM_LOW, BEAM_WIDE, BEAMS, DOOR_WALL, PIT, RIGHT_WALL



def cardboard() -> Shape:
    """A box laid flat to lie on: it has the print of a back, in oil."""
    outline = [(-0.36, -0.55), (0.36, -0.53), (0.37, 0.2), (0.35, 0.52), (-0.02, 0.5), (-0.03, 0.42), (-0.05, 0.51), (-0.35, 0.53),
               (-0.37, 0.22)]
    s = cut_out(outline, 0.006, 0).dense(0.12)
    s.warp(lambda p: p + np.outer(
        0.045 * np.clip((np.abs(p[:, 2]) - 0.34) / 0.2, 0, 1)**1.5 *
        (np.sin(p[:, 0] * 9 + 1) * 0.5 + 0.5) + 0.0025 * noise(p, 0.12, 4) + 0.002, [0, 1, 0]))
    s.material('cardboard', 'card')
    back = near((0.02, 0, -0.1), 0.24) + near((0.03, 0, 0.16), 0.17) + near((-0.12, 0, -0.16), 0.13) + near((0.16, 0, -0.17), 0.13)
    s.paint('dirt', back * patchy(0.09, 0.75, 3) * 0.85).paint('wet', back * patchy(0.07, 0.5, 5) * 0.8)
    folds = [face(stroke([(-0.36, z), (0, z + 0.003), (0.36, z - 0.002)], 0.008, 1), 0.0095) for z in (0.24, -0.3)]
    words = join(
        ink('KİRPİ CIVATA', 0.05, 'plate', fine=0.4, y=0.0105).turn(y=90).move(-0.27, 0, 0.0),
        *[p.turn(y=90).move(0.27, 0.0105, 0.02) for p in hedgehog(0.11)])
    return join(s, join(folds).material('cardboard', 'brown').wear(bare=0), words.material('paint', 'ink').wear(bare=0))


def exhaust() -> Shape:
    """Kept 'because the back half is still good'."""
    line = path([(-1.25, 0.06, 0.0), (-0.72, 0.06, 0.02), (-0.5, 0.13, 0.1), (0.1, 0.13, 0.1), (0.28, 0.06, 0.0), (1.15, 0.06, 0.0)], 0.09)
    pipe_ = tube(line, 0.024, sides=8, step=0.8, angle=24).material('rust', 'rust')
    box_ = sweep(np.stack(
        [np.cos(q := np.arange(12) / 12 * 2 * np.pi) * 0.105, np.sin(q) * 0.066], 1), Curve(np.array([(0.42, 0.066, 0), (0.95, 0.066, 0)])),
                 step=0.3, edge=0.014).material('sheet', 'zinc').dense(0.13).dent((0.7, 0.1, 0.09), 0.09, 0.014)
    box_.material('rust', 'rust', where=lambda p, n: noise(p, 0.16, 5) > 0.15)
    seams_ = [
        lathe([(1.0, 0), (1.06, 0.006), (1.0, 0.012)], 0, 12,
              wobble=0).scale(0.105, 1, 0.066).turn(z=-90, x=0).turn(x=90).move(x, 0.066, 0).material('steel', 'iron') for x in (0.44, 0.92)
    ]
    flange_ = cut_out(lug((0, 0, 0.038), (-0.055, 0, 0.018), (0.055, 0, 0.018)), 0.012, 0.002,
                      [disc(0.02, 8)]).aim('-x').move(-1.25, 0.06, 0).material('steel', 'iron')
    return join(pipe_, box_, *seams_, flange_)


def inspection_lamp() -> Thing:
    """The lamp of the pit: a cage, a hook, a handle bound with tape."""
    grip = spun([(0, 0), (0.014, 0), (0.0185, 0.012), (0.016, 0.06), (0.019, 0.105), (0.026, 0.11), (0.026, 0.122), (0, 0.122)],
                   9).material('rubber', 'rubber')
    bars = [
        wire([(np.cos(a) * 0.026, 0.12, np.sin(a) * 0.026), (np.cos(a) * 0.04, 0.155, np.sin(a) * 0.04),
              (np.cos(a) * 0.04, 0.215, np.sin(a) * 0.04), (0, 0.262, 0)], 0.0022, 3) for a in np.arange(6) / 6 * 6.283
    ]
    ring_ = tube(Curve(circle(0.04).p, True), 0.0026, sides=3, step=1, angle=32).move(0, 0.185, 0)
    hook = wire([(0, 0.258, 0), (0, 0.29, 0), (0.02, 0.31, 0), (0.036, 0.294, 0), (0.034, 0.28, 0)], 0.0036, 4, 0.01)
    bulb = spun([(0.012, 0.12), (0.016, 0.14), (0.027, 0.17), (0.026, 0.19), (0.014, 0.21), (0, 0.213)],
                   9).smooth(70).material('lens', 'glow_warm')
    return Thing(join(grip, join(*bars, ring_, hook).material('steel', 'zinc'), bulb))


def dustpan() -> Shape:
    """Cut from an oil tin; you can still read half a word."""
    pan = np.array([[(-0.135, 0.045, 0.1), (-0.13, 0.002, 0.1), (0.13, 0.002, 0.1), (0.135, 0.045, 0.1)],
                    [(-0.125, 0.06, -0.09), (-0.12, 0.004, -0.085), (0.12, 0.004, -0.085), (0.125, 0.06, -0.09)]])
    sheet = Shape.grid(pan)
    showing(sheet, (0, 1, 0))
    back = Shape.from_faces(np.array([(-0.125, 0.06, -0.09), (-0.12, 0.004, -0.085), (0.12, 0.004, -0.085), (0.125, 0.06, -0.09)]),
                            [[0, 1, 2, 3]])
    body = join(sheet, back).project().thicken(0.003).material('sheet', 'zinc')
    word = ink('AYV', 0.075, 'slab', fine=0.4,
               y=0.0045).move(0.01, 0, 0.01).material('paint', 'mustard').wear(bare=1).paint('bare', patchy(0.04, 0.5, 3))
    grip = wire([(0, 0.04, -0.085), (0, 0.055, -0.13), (0, 0.075, -0.27)], 0.0115, 6, 0.03).material('wood', 'pine')
    return join(body, word, grip)


def cone() -> Shape:
    foot = cut_out(rounded(rect(0.26, 0.26, 0.0), 0.03, 1), 0.022, 0.006, back=False).material('rubber', 'orange')
    body = spun([(0.098, 0.018), (0.07, 0.15), (0.0665, 0.152), (0.045, 0.27), (0.042, 0.272), (0.02, 0.4), (0.013, 0.4)],
                   12).smooth(50).material('rubber', 'orange')
    body.material('rubber', 'cream', where=lambda p, n: (p[:, 1] > 0.151) & (p[:, 1] < 0.2715))
    return join(foot, body.warp(lambda p: p + np.outer(0.05 * (p[:, 1] / 0.4)**2, [1, 0, 0.3]))).paint('dirt', patchy(0.08, 0.6, 5) * 0.8)


# --- the trolley ----------------------------------------------------------------------------------------------------

W, D, HIGH = 0.68, 0.44, 0.78


def castor(brake=False) -> Shape:
    """One of these came from a hospital bed, one from a tea trolley, and two from the scrap man. The hospital's doesn't squeak.
    Its pin stands at the origin."""
    r = 0.042
    wheel = join(lathe([(0.012, -0.011), (r - 0.006, -0.011), (r, -0.006), (r, 0.006), (r - 0.006, 0.011), (0.012, 0.011)], 0, 14, closed=True, wobble=0).smooth(50).material('rubber', 'rubber' if brake else 'grey_dark'),
                 spun([(0, -0.013), (0.014, -0.013), (0.014, 0.013), (0, 0.013)], 8).material('steel', 'zinc')).turn(z=90).move(0, r, -0.022)
    fork = [cut_out([(-0.016, 0.0), (0.016, 0.0), (0.01, 0.062), (-0.01, 0.062)], 0.004, 0.001).turn(z=90).turn(x=0).move(s * 0.016 + 0.002, 0.098, -0.022) for s in (-1, 1)]
    top = brick(0.04, 0.006, 0.05, 0.002).move(0, 0.094, -0.012)
    pin = spun([(0.012, 0.1), (0.012, 0.115), (0, 0.115)], 8)
    pedal = [brick(0.05, 0.005, 0.028, 0.002).turn(x=16).move(0, 0.07, -0.076).material('paint', 'tomato')] if brake else []
    return join(wheel, join(*fork, top, pin).material('steel', 'zinc'), *pedal)


def cart() -> Shape:
    """Two trays from a baker's rack, welded to water pipe. The upper one still says what it was for, if one lifts the cloth."""
    legs = []
    for x in (-1, 1):
        for z in (-1, 1):
            legs.append(wire([(x * (W / 2 - 0.018), 0.112, z * (D / 2 - 0.018)), (x * (W / 2 - 0.018), HIGH + (0.012 if z > 0 or x < 0 else 0.0), z * (D / 2 - 0.018))], 0.0135, 7))
    push = wire([(W / 2 - 0.018, HIGH - 0.02, -D / 2 + 0.018), (W / 2 + 0.03, HIGH + 0.09, -D / 2 + 0.03), (W / 2 + 0.075, HIGH + 0.1, 0.0), (W / 2 + 0.03, HIGH + 0.09, D / 2 - 0.03), (W / 2 - 0.018, HIGH - 0.02, D / 2 - 0.018)], 0.0125, 7, 0.05)
    trays = []
    for y, colour, seed in ((HIGH - 0.045, 'sanayi_blue', 3), (0.24, 'sanayi_blue', 7)):
        deep = 0.045
        pan = brick(W - 0.02, 0.006, D - 0.02, 0.002, (4, 0, 3), wobble=0.003, seed=seed).move(0, y, 0)
        rim = cut_out(rounded(rect(W, D, 0.0), 0.02, 2), deep, 0.002, [rounded(rect(W - 0.011, D - 0.011, 0.0), 0.015, 2)]).move(0, y, 0)
        lip = tube(Curve(np.insert(rounded(rect(W, D, 0.0), 0.02, 2), 1, y + deep, 1), True), 0.0052, sides=5, step=1, angle=50)
        trays.append(join(pan, rim, lip).material('paint', colour).paint('bare', facing('y', 0.5) * patchy(0.07, 0.75, seed)))
        if seed == 7:
            trays[-1].dent((-0.34, y + 0.02, 0.1), 0.09, 0.02)
    tape = lathe([(0.0134, 0), (0.0165, 0.004), (0.0165, 0.12), (0.0134, 0.124)], 0, 8, wobble=0.0008).turn(x=90).move(W / 2 + 0.075, HIGH + 0.1, -0.05).material('rubber', 'wire_yellow')
    welds = [ball(0.013, 5, wobble=0.003, seed=i).scale(1, 0.6, 1).move(x * (W / 2 - 0.013), y + 0.006, z * (D / 2 - 0.013)) for i, (x, z, y) in enumerate(((-1, -1, 0.24), (1, 1, 0.24), (1, -1, HIGH - 0.045), (-1, 1, HIGH - 0.045)))]
    return join(join(*legs, push).material('paint', 'grey_cool').wear(bare=2), *trays, tape, join(welds).material('steel', 'iron'))


def cloth_on_top() -> Shape:
    """What parts are laid on, in the order they came off. It was a bed sheet with a stripe; it is washed on Saturdays."""
    y = HIGH + 0.0082
    def edge(q, half):
        over = np.clip(np.abs(q) - half, 0, None)
        return np.sign(q) * np.minimum(np.abs(q), half + 0.0095), over
    x, z = np.meshgrid(np.linspace(-0.36, 0.42, 20), np.linspace(-0.3, 0.255, 14), indexing='ij')
    fx, ox = edge(x - 0.0, W / 2)
    fz, oz = edge(z, D / 2)
    over = np.maximum(ox, oz)
    wave = 0.006 * np.sin(x * 27 + 1) * np.clip(oz / 0.03, 0, 1) + 0.0
    p = np.stack([fx, y - over + 0.0026 * noise(np.stack([x, 0 * x, z], -1).reshape(-1, 3), 0.12, 6).reshape(x.shape) - 0.004 * (over <= 0) * np.exp(-((x / 0.3)**2 + (z / 0.18)**2)), fz + np.sign(z) * (wave + 0.004 * (oz > 0))], -1)
    s = Shape.grid(p)
    showing(s, (0, 1, 0))
    s = s.smooth(70).project().thicken(0.0032)
    s.material('weave', 'wool_cream').material('weave', 'carbon_blue', where=lambda q, n: (np.abs(q[:, 0] + 0.27) < 0.011) | (np.abs(q[:, 0] + 0.235) < 0.005))
    stains = near((0.12, y, 0.04), 0.09) + near((-0.05, y, -0.1), 0.055) + near((0.23, y, -0.12), 0.05)
    return s.paint('dirt', stains * patchy(0.05, 0.9, 5)).paint('dirt', patchy(0.15, 0.25, 2)).wear(bare=0)


def bolt_tray() -> Shape:
    """Enamel, white with a blue edge, from a dentist. A bolt that falls into it says so."""
    w, d, h = 0.24, 0.15, 0.024
    n = 24
    a = (np.arange(n) + 0.5) / n * 2 * np.pi
    def loop(k, y):
        c, s = np.cos(a), np.sin(a)
        return np.stack([np.sign(c) * np.abs(c)**0.45 * w / 2 * k, np.full(n, y), np.sign(s) * np.abs(s)**0.45 * d / 2 * k * (1 if k > 0.9 else 1.0)], 1)
    rows = [loop(0.0, 0.0), loop(0.84, 0.0), loop(0.89, 0.003), loop(0.95, h - 0.003), loop(0.99, h), loop(1.0, h + 0.0015), loop(0.985, h + 0.004), loop(0.93, h + 0.002), loop(0.87, 0.0065), loop(0.82, 0.004), loop(0.0, 0.004)]
    s = Shape.grid(np.stack(rows), False, True)
    if (s.face_vectors() * (s.face_centres() - [0, 0.012, 0])).sum() < 0:
        s._turn_inside_out()
    s = tidy(s).smooth(55).material('enamel', 'white')
    s.material('enamel', 'sanayi_blue', where=lambda p, n: p[:, 1] > h - 0.0015)
    s.material('steel', 'soot', where=lambda p, n: (np.linalg.norm((p - [0.112, h, 0.035]) * [1, 1, 0.6], axis=1) < 0.012) | (np.linalg.norm(p - [-0.06, 0, -0.072], axis=1) < 0.012))
    return s


# --- under the roof -------------------------------------------------------------------------------------------------


def flags() -> list[Shape]:
    """Paper flags from an opening, 1973. Whose shop opened that day is painted over in the pit light: SABRİ and somebody."""
    rng = chance('flags')
    a, b = np.array([-2.38, BEAM_LOW - 0.02, 1.4]), np.array([2.82, BEAM_LOW - 0.12, 3.5])
    t = np.linspace(0, 1, 27)
    line = a + np.outer(t, b - a) - np.outer(4 * t * (1 - t) * 0.42, [0, 1, 0])
    string = tube(Curve(line), 0.0032, sides=3, step=0.24, angle=8).material('rope', 'beige')
    out = [string]
    way = (b - a) * [1, 0, 1]
    turn = np.degrees(np.arctan2(-way[2], way[0]))
    colours = ('tomato', 'cream', 'turquoise', 'mustard', 'pink', 'cream', 'green')
    for i in range(1, 26):
        if i in (4, 11, 12, 13, 20):        # torn off in the storm of the big hail
            continue
        w, h = 0.15 + rng.uniform(-0.01, 0.01), 0.2 + rng.uniform(-0.02, 0.01)
        shape_ = [(-w / 2, 0), (w / 2, 0), (w / 2, h), (0, h * 0.72), (-w / 2, h)] if i % 5 else [(-w / 2, 0), (w / 2, 0), (w / 2 - 0.02, h * 0.45), (0.01, h * 0.38), (-w / 2, h * 0.6)]
        s = cut_out(shape_, 0.0012, 0).dense(0.11).warp(lambda p, k=rng.uniform(1.5, 4.5) * rng.choice((-1, 1)): p + np.outer(k * p[:, 2]**2 * (0.4 + 3 * p[:, 0]), [0, 1, 0]))
        c = colours[int(rng.integers(7))]
        s.material('paper', c, 0.8 if c not in ('cream',) else 0.0)
        s.aim('z').move(0, 0.004, 0).turn(x=rng.uniform(-12, 12), y=turn + rng.uniform(-14, 14)).move(*line[i])
        out.append(s)
    return [join(out).wear(bare=0).paint('dirt', 0.25)]


def long_things() -> Shape:
    """Laid across two hooks where the beam is: what is too long for everywhere else. Along x, its underside at y = 0."""
    parts = []
    for i, (y, z, r, a, b, look) in enumerate(((0.017, -0.05, 0.017, -1.5, 1.2, ('steel', 'zinc')), (0.013, 0.012, 0.013, -1.2, 1.75, ('brass', 'copper')), (0.014, 0.062, 0.014, -1.7, 0.8, ('rust', 'rust')))):
        parts.append(wire([(a, y, z), (0, y - 0.004, z + 0.01), (b, y, z - 0.012 * i)], r, 7, 'soft').material(*look))
    parts.append(brick(2.2, 0.022, 0.05, 0.003, (4, 0, 0), wobble=0.004, seed=4).turn(z=0.4).move(0.35, 0.036, -0.03).material('wood', 'pine'))
    oar = join(limb([(-1.6, 0.052, 0.03), (0.6, 0.052, 0.03)], [0.016, 0.018], 7), cut_out(rounded([(0.0, -0.02), (0.18, -0.062), (0.62, -0.055), (0.62, 0.055), (0.18, 0.062), (0.0, 0.02)], 0.02, 1), 0.018, 0.005).move(0.55, 0.044, 0.03)).material('wood', 'oak')
    oar.material('wood_painted', 'tomato', where=lambda p, n: (p[:, 0] > 0.86) & (p[:, 0] < 1.0))
    return join(*parts, oar)


def hanger() -> Shape:
    """A hook bent from a crowbar. Its bolt end is at y = 0.2, what lies in it lies at y = 0; the wall is towards -Z."""
    return join(wire([(0, 0.2, -0.12), (0, 0.02, -0.12), (0, -0.012, -0.1), (0, -0.012, 0.09), (0, 0.045, 0.115)], 0.011, 6, 0.03),
                *[hex_head(0.013).aim('z').move(0, y, -0.112) for y in (0.17, 0.09)]).material('steel', 'iron')


# --- at one's back ---------------------------------------------------------------------------------------------------


def closed_sign() -> Shape:
    """Hangs from a string, and the other side says OPEN. It is only ever turned by Melek."""
    card = cut_out(rounded(rect(0.3, 0.16, 0.0), 0.012, 2), 0.006, 0.0015).material('enamel', 'cream')
    rim = cut_out(rounded(rect(0.284, 0.144, 0.0), 0.01, 2), 0.0008, 0, [rounded(rect(0.274, 0.134, 0.0), 0.008, 2)], back=False).move(0, 0.006, 0).material('enamel', 'sanayi_blue')
    words = [fitted(ink('KAPALIYIZ', 0.045, 'slab', fine=0.5, y=0.0066), 0.235).move(0, 0, -0.018).material('enamel', 'tomato'), write('YEMEKTE', 0.02, 0.0026, 4).move(0.0, 0.0068, 0.04).material('paint', 'ink')]
    string = wire([(-0.12, 0.003, -0.074), (0.0, 0.004, -0.19), (0.12, 0.003, -0.074)], 0.002, 4, 0.004).material('rope', 'beige')
    return join(card, rim, *words, string, nail().move(0, 0, -0.188))


def umbrella() -> Shape:
    """Left behind in March 1991 by a gentleman with a cough. It is still his. Hangs from its crook at the origin."""
    crook = wire([(-0.04, -0.03, 0), (-0.036, 0.014, 0), (0.0, 0.026, 0), (0.026, 0.008, 0), (0.028, -0.12, 0)], 0.0095, 7, 0.02).material('wood', 'walnut')
    n = 16
    rows = []
    for t, r in ((0.0, 0.018), (0.08, 0.03), (0.3, 0.036), (0.55, 0.026), (0.66, 0.009)):
        rows.append([(0.028 + np.cos(q) * r * (1 + 0.3 * (i % 2)), -0.13 - t, np.sin(q) * r * (1 + 0.3 * (i % 2))) for i, q in enumerate(np.arange(n) / n * 2 * np.pi + t * 1.3)])
    folds = Shape.grid(np.array(rows), False, True)
    if (folds.face_vectors() * (folds.face_centres() - [0.028, -0.4, 0])).sum() < 0:
        folds._turn_inside_out()
    folds.smooth(30).material('weave', 'navy')
    strap = lathe([(0.0405, 0), (0.0475, 0.003), (0.0475, 0.013), (0.0405, 0.016)], 0, 12, wobble=0.001).move(0.028, -0.43, 0).material('weave', 'charcoal')
    tip = limb([(0.028, -0.785, 0), (0.028, -0.85, 0)], [0.0065, 0.004], 6, ('brass', 'brass'))
    tag = [join(sheet_of_paper(0.055, 0.032, 'card'), write('1991', 0.0135, 0.0018, 3).move(0, 0.0006, 0).material('paper', 'ink')).aim('z').turn(z=18).move(0.066, -0.06, 0.012), wire([(0.035, -0.03, 0.006), (0.05, -0.042, 0.012)], 0.0012, 3).material('rope', 'beige')]
    return join(crook, folds, strap, tip, *tag).wear(bare=0)


def crowbar() -> Shape:
    """Stands by the door, for the shutter, on days when the chain sulks."""
    s = wire([(0, 0.0, 0), (0.0, 0.95, 0), (0.012, 1.05, 0), (0.06, 1.075, 0), (0.095, 1.03, 0)], 0.0125, 6, 0.04).material('steel', 'iron')
    tape = lathe([(0.0122, 0), (0.0158, 0.004), (0.0158, 0.13), (0.0122, 0.134)], 0, 8, wobble=0.0008).move(0, 0.6, 0).material('rubber', 'wire_red')
    return join(s, tape)


def build(things: Pack, small: Pack) -> None:
    # The trolley, where the game expects it first.
    x, z = 0.98, -2.5
    trolley = small.add('trolley', None, at=(x, float(ground(x, z)[0]), z))
    trolley.add('trolley_frame', cart(), solid=True)
    first = None
    for i, (sx, sz, k) in enumerate(((-1, 1, 20), (1, 1, 74), (-1, -1, -12), (1, -1, 155))):
        at = (sx * (W / 2 - 0.018), 0, sz * (D / 2 - 0.018))
        if i in (0, 3):
            trolley.add(f'trolley_wheel_{i + 1}', castor(brake=i == 0), at=at, turn=(0, k, 0))
        elif first is None:
            first = trolley.add(f'trolley_wheel_{i + 1}', castor(), at=at, turn=(0, k, 0))
        else:
            small.again(f'trolley_wheel_{i + 1}', first, parent=trolley, at=trolley.at + vec_(at), turn=(0, k, 0))
    trolley.add('trolley_cloth', cloth_on_top())
    trolley.add('tray', bolt_tray(), at=(0.18, HIGH + 0.0115, 0.115), turn=(0, -7, 0))
    small.again('take:tin_ayva_3', 'take:tin_ayva_1', parent=trolley, at=trolley.at + vec_((-0.14, 0.2425, 0.04)), turn=(0, 33, 0))

    region = things.add('floor')
    stood(things, 'floor-cardboard', cardboard(), region, -1.45, 0.75, 84)
    small_lamp = inspection_lamp()
    lamp_at = (PIT[1] + 0.2, float(ground(0.62, 1.9)[0]) + 0.04, 1.95)
    put(small, 'take:hand_lamp', small_lamp, None, at=lamp_at, turn=(90, 130, 0))
    lead = cord([(0.66, 0.045, 1.9), (0.74, 0.012, 1.82), (0.86, 0.012, 2.0), (1.0, 0.012, 1.88), (0.9, 0.012, 1.66), (1.1, 0.012, 1.5), (1.5, 0.012, 1.4), (2.0, 0.012, 1.62), (2.3, 0.012, 1.7)], 0.0062, 'wire_yellow')
    things.add('floor-lamp_cord', on_ground(lead), parent=region)
    stood(things, 'floor-cone', cone(), region, -1.72, 4.62, 15)

    region = things.add('ceiling')
    beam_z = BEAMS[1] + BEAM_WIDE / 2
    for i, bx in enumerate((-1.55, 0.55)):
        put(things, f'ceiling-hook_{i + 1}', hanger(), region, at=(bx, BEAM_LOW + 0.05, beam_z + 0.128))
    put(things, 'ceiling-long_things', long_things(), region, at=(-0.45, BEAM_LOW + 0.05, beam_z + 0.12))
    things.add('ceiling-flags', flags()[0], parent=region)
    # An exhaust on two loops of wire, 'because the back half is still good'.
    ez = BEAMS[2] - BEAM_WIDE / 2 - 0.2
    put(things, 'ceiling-exhaust', exhaust(), region, at=(1.2, 2.96, ez), turn=(0, 3, 0))
    loops = [wire([(q, 2.955, ez - 0.02), (q, 3.02, ez + 0.13), (q, BEAM_LOW + 0.16, ez + 0.196), (q, 3.1, ez - 0.11), (q, 2.955, ez - 0.02)], 0.0032, 4, 'soft') for q in (0.3, 1.95)]
    things.add('ceiling-wires', join(loops).material('steel', 'zinc'), parent=region)

    region = things.add('door_wall')
    hung(small, 'closed_sign', closed_sign(), None, DOOR_WALL, -2.32, 1.72, 0.002, -2)
    hung(things, 'door_wall-umbrella_nail', nail(0.06), region, DOOR_WALL, -2.66, 1.62, 0.0)
    put(small, 'umbrella', umbrella(), None, at=DOOR_WALL.world(-2.66, 1.6, 0.045), turn=(0, 168, 0))
    bar = crowbar().turn(x=-6).stand()
    put(things, 'door_wall-crowbar', bar, region, at=(1.72, float(ground(1.72, 4.85)[0]), 4.87), turn=(0, 185, 0))
    pan = dustpan()
    stood(things, 'door_wall-dustpan', pan, region, 2.42, 4.72, 200)
