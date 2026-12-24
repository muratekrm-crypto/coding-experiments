"""What stands about in a workshop: jack, stand, dish for the bolts, cloth, chalk, and the matches that are a gauge."""
import numpy as np

from lib import Cloth, Shape, chance, join, near, patchy, path, spline, sweep, tube
from lib.curves import disc, rect, rounded
from lib.lean import bar, brick, cut_out, face, hexed, nutted, showing, slotted, wire
from tools.common import Grip, Part, Tool, flat, lying, paper, printed, rings, scratched


# --- up with the car ------------------------------------------------------------------------------------------

def jack() -> Tool:
    """TOSUN means a young bull. It lifts two tons, and has been painted by people who didn't clean it first."""
    side = rounded([(-0.225, 0.018), (0.205, 0.012), (0.228, 0.03), (0.215, 0.055), (0.13, 0.072), (-0.02, 0.098), (-0.16, 0.104), (-0.228, 0.07)], 0.012, 2)
    plates = [cut_out(side, 0.006, 0.0015).aim('z', 'y').move(0, 0, z - 0.003) for z in (-0.056, 0.056)]
    lips = [bar((-0.21, 0.02, s * 0.063), (0.2, 0.0155, s * 0.063), 0.0045, 5) for s in (-1, 1)]
    cross = [bar((x, y, -0.056), (x, y, 0.056), 0.008, 8) for x, y in ((-0.2, 0.045), (0.12, 0.04))]
    frame = join(*plates, *lips, *cross).project(seed=3).material('paint', 'sanayi_blue')
    frame.material('steel', 'iron', where=lambda p, n: (p[:, 0] < -0.19) & (np.abs(p[:, 2]) < 0.0555))
    ram = lying(rings([(0, -0.165), (0.026, -0.165), (0.0275, -0.16), (0.0275, -0.02), (0.022, -0.012), (0.0118, -0.01), (0.0118, 0.06), (0, 0.06)], 14, ('steel', 'steel'), 40)).move(0, 0.052, 0)
    ram.material('enamel', 'orange', where=lambda p, n: p[:, 0] < -0.015)
    name = join(printed('TOSUN', 0.026, 'wool_cream', -0.055, 0.0, 'badge', craft='paint', fine=0.4), printed('2 TON', 0.017, 'wool_cream', 0.062, -0.004, 'slab', craft='paint')).aim('z', 'y').move(-0.03, 0.044, 0.0596)
    front = [lying(rings([(0.012, -0.012), (0.028, -0.012), (0.0315, -0.009), (0.0315, 0.009), (0.028, 0.012), (0.012, 0.012), (0.012, 0.015), (0, 0.016)], 16, ('cast', 'charcoal'), 40)).turn(y=-90 * s).move(0.19, 0.0317, s * 0.0755) for s in (-1, 1)]
    axle = bar((0.19, 0.0317, -0.07), (0.19, 0.0317, 0.07), 0.007, 7).material('steel', 'steel')
    casters = []
    for s in (-1, 1):
        casters.append(lying(rings([(0, -0.0085), (0.017, -0.0085), (0.0185, -0.006), (0.0185, 0.006), (0.017, 0.0085), (0, 0.0085)], 12, ('cast', 'iron'), 40)).turn(y=-90 + 14 * s).move(-0.205, 0.0187, s * 0.082))
        casters.append(join(*[cut_out([(-0.013, 0), (0.013, 0), (0.011, 0.034), (-0.011, 0.034)], 0.003, 0).aim('z', 'y').move(0, 0, q) for q in (-0.0135, 0.0105)], brick(0.028, 0.004, 0.028, 0.001).move(0, 0.033, 0)).turn(y=14 * s).move(-0.205, 0.0165, s * 0.082).material('steel', 'zinc'))
    socket = join(rings([(0.0205, -0.035), (0.0205, 0.045), (0.018, 0.045), (0.018, -0.02)], 12, ('paint', 'sanayi_blue'), 40), bar((0, -0.022, -0.05), (0, -0.022, 0.05), 0.009, 8).material('steel', 'steel'))
    # The lifting arm turns about a shaft at the back third, and the saucer stays level.
    pivot, head = np.array([-0.07, 0.074, 0.0]), np.array([0.172, 0.085, 0.0])
    beam = join(*[cut_out(rounded([(-0.09, 0.056), (-0.052, 0.090), (0.06, 0.098), (0.19, 0.094), (0.19, 0.073), (0.06, 0.062), (-0.052, 0.054)], 0.006, 1), 0.007, 0.0015).aim('z', 'y').move(0, 0, z) for z in (-0.034, 0.027)],
                cut_out([(-0.03, -0.033), (0.13, -0.031), (0.13, 0.031), (-0.03, 0.033)], 0.005, 0.0012).move(0, 0.089, 0)).project(seed=5).material('paint', 'sanayi_blue')
    pin = [bar((*q[:2], -0.05), (*q[:2], 0.05), 0.0085, 8).material('steel', 'steel') for q in (pivot, head)]
    saucer = join(rings([(0, -0.004), (0.014, -0.004), (0.014, 0.017), (0.027, 0.021), (0.0325, 0.0265), (0.0325, 0.032), (0.0275, 0.032), (0.0255, 0.0265), (0, 0.0265)], 14, ('cast', 'iron'), 40)).move(head)
    saucer.paint('bare', near(head + [0, 0.034, 0], 0.035) * 0.9)
    pad = rings([(0.0248, 0.0262), (0.0246, 0.0325), (0.02, 0.0345), (0, 0.0342)], 12, ('rubber', 'hose'), 60, 0.0012, 4).move(head)        # cut from the tyre of a Kirpi
    arm = join(beam, *pin).paint('dirt', patchy(0.04, 0.45, 2) * 0.6)
    lever = join(rings([(0, -0.02), (0.0148, -0.02), (0.0148, 0.35), (0, 0.35)], 12, ('steel', 'zinc'), 40), rings([(0.0165, 0.232), (0.0185, 0.236), (0.0185, 0.352), (0.0165, 0.358), (0, 0.359)], 12, ('rubber', 'hose'), 45),
                 *[rings([(0.0184, h), (0.0198, h + 0.003), (0.0184, h + 0.006)], 12, ('rubber', 'hose'), 45) for h in (0.25, 0.27, 0.29, 0.31, 0.33)])
    body = join(frame, ram, name, *front, axle, *casters)
    body.paint('dirt', near((-0.05, 0.05, 0.0), 0.12) * 0.7 + patchy(0.05, 0.42, 3) * 0.6).paint('wet', near((-0.02, 0.05, 0.02), 0.05) * 0.8).wear(bare=1.6)
    foot = np.array([-0.2, 0.067, 0.0])
    lean_ = 38
    handle = join(socket, lever).turn(z=lean_).move(foot + [0, 0.022, 0])
    out = np.array([-np.sin(np.radians(lean_)), np.cos(np.radians(lean_)), 0])
    at = foot + [0, 0.022, 0] + out * 0.295
    side_ = np.array([out[1], -out[0], 0])
    return Tool(body, 9.5, (), (
        Part('turn:jack.handle', handle.wear(bare=1.2), foot, 'z', (-10, 45), grips=(Grip('hose', at + side_ * 0.0188, -side_, -out),)),
        Part('turn:jack.arm', arm.wear(bare=1.6), pivot, 'z', (0, 52), parts=(Part('turn:jack.saucer', join(saucer, pad), head, 'z', (-52, 0)),))),
        dict(lift=head + [0, 0.0345, 0]), allow=('floating',))


def stand() -> Tool:
    """Welded by Vahit out of a bed. It has never given way, but nobody lies under it without looking at it first."""
    top = np.array([0, 0.205, 0])
    legs = []
    angle = np.array([(-0.014, -0.0015), (0.0, 0.0125), (0.014, -0.0015), (0.0118, -0.0036), (0.0, 0.0082), (-0.0118, -0.0036)])
    for a in np.radians((90, 210, 330)):
        way = np.array([np.cos(a), 0, np.sin(a)])
        foot = way * 0.132
        legs.append(sweep(angle, path([foot + [0, 0.004, 0], top + way * 0.017]), up=tuple(way), edge=0).smooth(30))
        legs.append(cut_out(rounded(rect(0.042, 0.032, 0), 0.006, 1), 0.005, 0.0012).turn(y=-np.degrees(a)).move(foot))
    ring = [bar(*[np.array([np.cos(a), 0, np.sin(a)]) * 0.083 + [0, 0.080, 0] for a in np.radians(q)], 0.0055, 5) for q in ((90, 210), (210, 330), (330, 90))]
    tube_ = rings([(0.0195, 0.155), (0.0225, 0.155), (0.0225, 0.232), (0.0195, 0.232), (0.0195, 0.155)], 14, None, 40)
    frame = join(*legs, *ring, tube_).project(seed=2).material('paint', 'yellow')
    beads = [rings([(0.0225, 0.0), (0.0268, 0.003), (0.0225, 0.007)], 12, ('steel', 'iron'), 60, 0.0016, 7).move(0, 0.2, 0)]
    frame.paint('bare', near((0, 0.2, 0), 0.03) * 0.6 + patchy(0.02, 0.32, 3) * 0.8).wear(bare=1.8)
    post = join(rings([(0, 0.075), (0.0165, 0.075), (0.0168, 0.078), (0.0168, 0.262), (0, 0.262)], 12, ('steel', 'steel'), 40),
                *[face(disc(0.0056, 8)).aim(s).move(0, h, z) for h in (0.105, 0.135, 0.238, 0.252) for s, z in (('z', 0.0169), ('-z', -0.0169))]).material('steel', 'steel')
    post.material('rubber', 'soot', where=lambda p, n: np.abs(p[:, 2]) > 0.01685)
    crown = join(cut_out(rounded([(-0.034, 0.0), (0.034, 0.0), (0.041, 0.034), (0.033, 0.036), (0.017, 0.013), (-0.017, 0.013), (-0.033, 0.036), (-0.041, 0.034)], 0.0025, 1), 0.036, 0.003).aim('z', 'y').move(0, 0.258, -0.018)).material('steel', 'iron')
    crown.paint('bare', near((0, 0.272, 0), 0.03))
    pin = join(bar((0, 0.219, -0.034), (0, 0.219, 0.036), 0.0062, 8), wire([(0, 0.219, 0.034), (0, 0.229, 0.045), (0, 0.218, 0.056), (0, 0.207, 0.046), (0, 0.217, 0.035)], 0.0021, 4)).material('steel', 'zinc')
    chain = wire([(0, 0.207, 0.046), (0.012, 0.172, 0.05), (0.02, 0.166, 0.036), (0.018, 0.18, 0.024)], 0.0017, 4, 'soft').material('steel', 'zinc')
    return Tool(join(frame, *beads, chain), 2.6, (Grip('lamp', (0.0, 0.17, 0.0225), '-z', '-y'),), (
        Part('turn:stand.post', join(post, crown), (0, 0.262, 0), 'y', None, (0, 0.09)), Part('turn:stand.pin', pin, (0, 0.219, 0), 'z', None, (0, 0.09))), dict(top=(0, 0.271, 0)), allow=('floating',))


def bolt_tray() -> Tool:
    """A kidney dish. Nobody asks how it came here from the hospital, and it has never lost a nut."""
    a = np.linspace(0, 2 * np.pi, 33)[:-1]
    x, y = np.cos(a) * 0.128, np.sin(a) * 0.0605
    outline = np.stack([x, y + 0.030 * (1 - (x / 0.128) ** 2) - 0.016], 1)
    outline[:, 1] = np.where(np.sin(a) > 0, outline[:, 1] - 0.012 * np.exp(-(x / 0.045) ** 2), outline[:, 1] + 0.024 * np.exp(-(x / 0.05) ** 2))
    # Rings of the same outline drawn together: a fixed step inwards would cross itself in the narrow ends.
    def ring(q, h):
        return np.column_stack([outline[:, 0] * q, np.full(len(outline), h), -(0.012 + (outline[:, 1] - 0.012) * q)])
    skin = Shape.grid(np.array([ring(*r) for r in ((0.86, 0.0), (0.915, 0.003), (0.985, 0.029), (1.0, 0.0325), (0.97, 0.0325), (0.895, 0.005), (0.845, 0.0022))]), False, True)
    if (skin.face_vectors()[:32, 1]).sum() > 0:
        skin._turn_inside_out()
    floors = [showing(face(ring(q, 0)[:, [0, 2]] * [1, -1]), (0, s, 0)).move(0, h, 0) for q, h, s in ((0.86, 0.0, -1), (0.845, 0.0022, 1))]
    pan = join(skin, *floors).smooth(60).project().material('enamel', 'white')
    rim = tube(spline([(p, 0.0332, -q) for p, q in outline * 0.985], True), 0.0021, sides=4, step=0.06, angle=32).material('enamel', 'navy')
    word = printed('DEVLET HASTANESİ', 0.0068, 'navy', 0.0, 0.016, 'plate', 0.012, 'enamel', level=0.0028, fine=0.3)
    chips = join(pan, rim)
    chips.paint('bare', near((0.118, 0.03, -0.004), 0.012) + near((-0.05, 0.03, 0.06), 0.009) + near((-0.09, 0.004, -0.01), 0.01)).paint('dirt', near((0.0, 0.0, 0), 0.09) * patchy(0.03, 0.5, 2) * 0.55)
    small = [hexed(0.0062, 0.021, 'zinc', True).aim((1, 0.18, 0.3)).move(-0.052, 0.0085, -0.018), nutted(0.0062, 'steel', False).move(0.028, 0.0025, -0.024),
             hexed(0.005, 0.026, 'steel', False).aim((-0.4, 0.12, -1)).move(0.078, 0.0085, 0.006), slotted(0.005, 0.012, 'brass').turn(x=180).turn(y=50).move(-0.018, 0.0052, -0.030)]
    return Tool(join(chips, word, *small), 0.21, (Grip('key', (0.121, 0.034, 0.0), '-y', 'z'),), points=dict(floor=(0, 0.0025, -0.012)), lods=())


def cloth() -> Tool:
    """The good one, for windscreens and for faces. Washed so often that nobody can say what blue it was."""
    sheet = Cloth(0.40, 0.34, 34, 0.0026, seed=5).fold('x', 0.5).fold('z', 0.46)
    sheet.p -= sheet.p.mean((0, 1)) * [1, 0, 1]
    s = sheet.drop(steps=110).shape().material('weave', 'blue_pale')
    s.uv *= 2.5
    return Tool(s.stand().simplify(0.17).paint('dirt', patchy(0.05, 0.4, 3) * 0.5).wear(bare=0), 0.05, (Grip('rag', (0.02, float(s.high[1]), 0.01), '-y', '-z'),), lods=())


# --- small ------------------------------------------------------------------------------------------------------

def chalk() -> Tool:
    """Worn off at a slant by somebody who writes on tyres."""
    s = rings([(0, -0.026), (0.0046, -0.026), (0.0056, -0.0245), (0.0056, 0.024), (0.0036, 0.030), (0, 0.0312)], 10, ('plaster', 'chalk'), 45, 0.0004, 3).turn(x=90).wear(bare=0)
    s.warp(lambda p: p - np.outer(np.clip(p[:, 2] - 0.012, 0, 1) * np.clip(p[:, 1] / 0.0056, 0, 1), [0, 0, 0.75]))
    cuff = rings([(0.0058, -0.020), (0.0063, -0.0195), (0.0063, -0.0035), (0.0058, -0.003)], 10, ('paper', 'turquoise'), 50, 0.0003, 2).turn(x=90)
    return Tool(join(s, cuff).move(0, 0.0063, 0), 0.008, (Grip('chalk', (0, 0.0119, 0.001), '-y', '-x'),), points=dict(tip=(0, 0.004, 0.0305)), lods=())


def matchbox() -> Tool:
    """The gauge for the points: the cardboard of this box is exactly as thick as the gap has to be. Sabri tried them all."""
    w, h, d = 0.062, 0.0185, 0.043
    sleeve = join(*[brick(*size, 0.0006).move(*at) for size, at in (((w, 0.0011, d), (0, 0, 0)), ((w, 0.0011, d), (0, h - 0.0011, 0)), ((w, h - 0.0022, 0.0011), (0, 0.0011, d / 2 - 0.00055)), ((w, h - 0.0022, 0.0011), (0, 0.0011, -d / 2 + 0.00055)))])
    sleeve.material('cardboard', 'yellow').wear(bare=0.4)
    a = np.linspace(0, 2 * np.pi, 9)[:-1]
    glow = np.array([(np.cos(q) * r, np.sin(q) * r) for i, q in enumerate(np.linspace(0, 2 * np.pi, 17)[:-1]) for r in ((0.0112 if i % 2 else 0.0066),)])
    beetle = [flat(rect(0.052, 0.033, 0), 'green_dark', level=0.0002), flat(glow, 'yellow', -0.014, 0.0005, 0.0004), flat(np.stack([np.cos(a) * 0.0032, np.sin(a) * 0.0048], 1), 'soot', -0.014, 0.0022, 0.0006), flat(np.stack([np.cos(a) * 0.0024, np.sin(a) * 0.0026], 1), 'orange', -0.014, -0.0035, 0.0007),
              printed('ATEŞ', 0.0080, 'cream', 0.0115, 0.0035, 'badge', level=0.0005), printed('BÖCEĞİ', 0.0056, 'cream', 0.0115, -0.0065, 'badge', level=0.0005)]
    label = join(*beetle).move(0, h, 0)
    strike = [face(rect(w - 0.004, h - 0.006, 0)).aim((0, 0, s), 'y').move(0, h / 2, s * (d / 2 + 0.0002)).material('asphalt', 'brown') for s in (-1, 1)]
    strike[1].paint('bare', patchy(0.01, 0.6, 2))
    box_ = join(sleeve, label, *strike)
    # The drawer. Out of its side somebody has cut a neat little strip.
    iw, id_, ih = w - 0.001, d - 0.0030, h - 0.0034
    drawer = join(brick(iw, 0.0010, id_, 0.0004), *[brick(0.0010, ih, id_, 0.0004).move(s * (iw / 2 - 0.0005), 0, 0) for s in (-1, 1)], brick(iw, ih, 0.0010, 0.0004).move(0, 0, -id_ / 2 + 0.0005),
                  *[brick(l, q, 0.0010, 0.0004).move(x, 0, id_ / 2 - 0.0005) for l, x, q in ((iw, 0, ih * 0.42), (iw * 0.42, -iw * 0.29, ih), (iw * 0.2, iw * 0.4, ih))]).material('cardboard', 'card')
    rng = chance('matches')
    sticks = []
    for i in range(10):
        z = -id_ / 2 + 0.004 + (i % 7) * 0.0053 + rng.normal() * 0.0004
        y = 0.0024 if i < 7 else 0.0052
        turn = rng.normal() * (2 if i < 7 else 7)
        m = join(brick(0.046, 0.0022, 0.0022, 0).material('wood', 'pine'), rings([(0.0013, -0.0002), (0.0021, 0.0026), (0, 0.006)], 5, ('plaster', 'red' if i != 8 else 'soot'), 70).turn(z=-90).move(0.0215, 0.0011, 0))
        sticks.append(m.turn(y=turn).move(-0.003, y - 0.0011, z))
    drawer = join(drawer, *sticks).move(0.030, 0.0017, 0)
    return Tool(box_, 0.012, (Grip('key', (-0.012, h, 0.0), '-y', '-z'),), (Part('turn:matchbox.drawer', drawer, (0.0, 0.0017, 0), 'x', None, (-0.030, 0.008)),), dict(strike=(0, h / 2, d / 2)), lods=(), allow=('floating',))


def gauge() -> Tool:
    """The strip itself, 0.4 mm, with the number on it so that nobody lights the stove with it."""
    s = cut_out(rounded([(-0.027, -0.0062), (0.021, -0.0064), (0.027, -0.0025), (0.0268, 0.006), (-0.027, 0.0064)], [0.0004, 0.001, 0.001, 0.0006, 0.0004], 1), 0.0009, 0).dense(0.012).material('cardboard', 'card')
    s.bend(9, 'x', 'y', 0.0, 0.05)
    words = join(printed('0,4', 0.0086, 'carbon_blue', -0.012, 0.0, 'brush', 0.006), scratched([[(-0.0215, -0.0052), (-0.004, -0.0048)]], 0.0007, 'carbon_blue').move(0, 0.0004, 0)).move(0, 0.0010, 0).bend(9, 'x', 'y', 0.0, 0.05)
    s.paint('wet', near((0.022, 0, 0), 0.012) * 0.8).paint('dirt', near((0.022, 0, 0), 0.014) * 0.6)
    return Tool(join(s, words), 0.0005, (Grip('key', (-0.017, 0.0016, 0), '-y', '-z'),), points=dict(tip=(0.027, 0.001, 0), mm=0.4), lods=())
