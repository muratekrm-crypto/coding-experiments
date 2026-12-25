"""No. 14 from the street: rendered wall, sign, tin canopy, housings over the shutters, lamp, bell and cables.

Under SABRİ USTA one can still read GARANTİLİ TAMİR, "repairs with a guarantee". He painted over that himself.
"""
import numpy as np

from lib import *
from lib.chance import noise
from lib.lean import bar, brick, cut_out, face, peg, showing, wire
from lib.shape import vec
from shop.building_parts import clip, cord
from shop.building_skin import Spot, blot, box_, crack, fallen, smear

from street.front_plan import DARK_DOOR, DOOR, HERE, OURS, corrugated, letters, low_ball, quad, shutter

LEFT, RIGHT, TOP = -6.3, 3.2, 4.86
OUT = 0.035                 # how far the render stands before the wall of the building
SIGN = (-3.0, 2.72, 3.86, 4.66)
CANOPY = (-2.45, 2.05)


def wall(pack: Pack) -> None:
    blue, raw = ('plaster', 'sanayi_blue', -0.3), ('plaster', 'concrete', -0.2)
    g = 0.03
    rng = chance('plinth', 2)

    def plinth(a, b, high):
        """Blue as far as a man reaches who will not fetch a ladder."""
        x = np.linspace(b, a, 5)
        return Spot(np.concatenate([[(a, 0.02), (b, 0.02)], np.column_stack([x, high + rng.normal(0, 0.018, 5)])]), blue, step=0.4)

    spots = [plinth(LEFT + 0.02, DARK_DOOR[0] - g, 1.16), plinth(DARK_DOOR[1] + g, DOOR[0] - g, 1.12), plinth(DOOR[1] + g, RIGHT - 0.02, 1.18),
             Spot(fallen((2.72, 2.72), 0.62, 0.42, 4), ('concrete', 'brick', -0.3), -0.014, 0.012), Spot(smear((-2.5, 2.25), 0.5, 0.62, 5), raw, 0.006, 0.02),
             Spot(fallen((-6.05, 3.62), 0.28, 0.5, 8), ('concrete', 'brick', -0.3), -0.014, 0.012), Spot(smear((2.35, 3.42), 0.8, 0.28, 9), ('plaster', 'plaster_blue', -0.2), 0.005, 0.02),
             crack([(2.95, 4.82), (2.88, 4.1), (3.0, 3.5), (2.8, 2.98)], 0.018, 3), crack([(-2.62, 3.82), (-2.48, 3.3), (-2.6, 2.62)], 0.014, 6), crack([(-3.75, 4.8), (-3.9, 4.2), (-3.72, 3.4), (-3.86, 3.14)], 0.016, 7),
             Spot(blot((-4.55, 3.55), 1.0, 0.5, 11), ('plaster', 'cream', -0.2), 0.004, 0.03)]
    top = [(LEFT, TOP - 0.03), (-4.6, TOP + 0.01), (-2.0, TOP - 0.012), (0.6, TOP + 0.014), (RIGHT, TOP - 0.02)]
    front = HERE.wall(LEFT, RIGHT, 0, TOP, gates=(DARK_DOOR, DOOR), spots=spots, look=('plaster', 'cream', -0.2), step=0.8, top=top, seed=4, out=OUT)
    # Rain takes dirt down from the coping and from every corner of a window sill; the road throws mud up.
    front.paint('dirt', lambda p, n: np.clip(0.75 * np.exp(-(p[:, 1] - 0.0) / 0.32) + (0.25 + 0.5 * noise(p * [1, 0.12, 1], 0.22, 5)) * np.clip((p[:, 1] - 4.0) / 0.9, 0, 1) + 0.12, 0, 0.9))
    back = showing(quad((LEFT, 3.9, 5.18), (RIGHT, 3.9, 5.18), (RIGHT, TOP, 5.18), (LEFT, TOP, 5.18)), (0, 0, -1)).material('plaster', 'concrete')
    ends = [showing(quad((x, 0.0 if x > 0 else 0.0, OURS + OUT), (x, 0, 5.18), (x, TOP - 0.02, 5.18), (x, TOP - 0.02, OURS + OUT)), (s, 0, 0)).material('plaster', 'grey_warm') for x, s in ((LEFT, -1), (RIGHT, 1))]
    coping, x = [], LEFT - 0.03
    for i, long in enumerate((0.92, 0.9, 0.95, 0.9, 0.93, 0.62, 0.9, 0.94, 0.9, 0.92, 0.68)):
        if i != 6:                      # it lies in the yard of the tyre shop and nobody will say how
            coping.append(brick(long - 0.012, 0.055, 0.24, 0.012, wobble=0.004).turn(y=rng.normal(0, 0.8), z=rng.normal(0, 0.5)).move(x + long / 2, TOP - 0.008, 5.235).material('concrete', 'concrete' if i % 3 else 'grey_warm'))
        x += long
    pack.add('front-wall', join(front, back, *ends))
    pack.add('front-coping', join(coping))

    # Where the two gates meet the wall: angle iron, kicked, driven into and painted over.
    iron = []
    for x0, x1, high in (DARK_DOOR, DOOR):
        for x in (x0, x1):
            s = 1 if x == x1 else -1
            post = brick(0.075, high + 0.05, 0.014, 0.004, (0, 5, 0), open_=('-y', '-z'), wobble=0.002).move(x + s * 0.036, 0, OURS + OUT + 0.006)
            post.dent((x + s * 0.03, 0.55 + 0.2 * s, OURS + OUT + 0.02), 0.16, 0.012, towards=(0, 0, -1))
            iron.append(post.material('paint', 'sanayi_blue', -0.3).paint('bare', lambda p, n: np.clip(1.1 * np.exp(-((p[:, 1] - 0.62) / 0.3) ** 2) + 0.25 * noise(p, 0.2, 8), 0, 1)))
    pack.add('front-irons', join(iron))


def housings(pack: Pack) -> None:
    """The boxes over both gates. The drum hangs inside; what is out here keeps the rain off its bearings."""
    def housing(x0, x1, y, high, colour, seed):
        n = 5
        x = np.linspace(x0, x1, n + 1)
        rng = chance('housing', seed)
        line = np.array([(y + high, 0.0), (y + high - 0.03, 0.2), (y + high - 0.07, 0.23), (y + 0.02, 0.235), (y, 0.2)])
        g = np.stack([np.column_stack([x, np.full(n + 1, a) + rng.normal(0, 0.004, n + 1), OURS + OUT + b + rng.normal(0, 0.006, n + 1) * (b > 0)]) for a, b in line])
        tin = showing(Shape.grid(g), (0, 0.4, 1)).smooth(40).project(grain='x', seed=seed)
        caps = [showing(Shape.from_faces([(xx, a, OURS + OUT + b) for a, b in [*line, (y, 0.0)]], [np.arange(6)]).project(), (s, 0, 0)) for xx, s in ((x0, -1), (x1, 1))]
        s = join(tin, *caps).material('paint', colour, -0.2)
        seams = [brick(0.03, high * 0.8, 0.012, 0.003, open_=('-z',), wobble=0).move(xx, y + 0.02, OURS + OUT + 0.234).material('paint', colour, -0.3) for xx in x[1:-1:2]]
        return join(s, *seams).paint('bare', lambda p, n: np.clip(0.75 * noise(p, 0.24, seed, 2) + 0.35 * near((x0 + 0.8, y + 0.1, OURS + 0.3), 0.5)(p, n), 0, 1))
    pack.add('front-housings', join(housing(DARK_DOOR[0] - 0.12, DARK_DOOR[1] + 0.12, 2.83, 0.33, 'grey_cool', 5), housing(DOOR[0] - 0.14, DOOR[1] + 0.14, 3.03, 0.30, 'sanayi_blue', 6)))


def canopy(pack: Pack) -> None:
    """Corrugated tin on three brackets. Somebody came in with a ladder on the roof."""
    line = [(3.66, OURS + OUT), (3.57, 5.62), (3.44, 6.05), (3.31, 6.62)]
    tin = corrugated(*CANOPY, line, 0.16, 0.017, seed=4, both=True)
    tin.dent((0.95, 3.31, 6.6), 0.62, 0.17, towards=(0.1, -1, -0.25)).sag(0.02, 'x')
    tin.material('sheet', 'tin_roof').material('paint', 'plaster_green', -0.5, where=lambda p, n: (p[:, 0] < -1.45) & (n[:, 1] > 0))
    tin.material('rust', 'rust_light', where=lambda p, n: noise(p, 0.5, 21) + 0.5 * (p[:, 2] > 6.4) - 0.2 * (n[:, 1] < 0) > 0.42)
    parts = []
    for i, x in enumerate((-2.2, -0.1, 1.86)):
        parts += [wire([(x, 3.56, OURS + OUT + 0.01), (x, 3.29 - (0.03 if i == 2 else 0), 6.5)], 0.016, 5), wire([(x, 3.0 if i == 1 else 2.99, OURS + OUT + (0.25 if -2 < x < 1.7 else 0.01)), (x + 0.01, 3.33, 6.15)], 0.013, 5)]
    parts.append(wire([(CANOPY[0] + 0.06, 3.285, 6.52), (0.2, 3.275, 6.53), (0.95, 3.20, 6.50), (1.5, 3.27, 6.53), (CANOPY[1] - 0.05, 3.28, 6.52)], 0.015, 5, 'soft'))
    pack.add('front-canopy', join(tin, join(parts).material('paint', 'sanayi_blue', -0.4).wear(bare=1.8)))


def sign(pack: Pack) -> None:
    x0, x1, y0, y1 = SIGN
    w, h, mid = x1 - x0, y1 - y0, (x0 + x1) / 2
    board = skin_board(w, h)
    # What was there before shows through its own coat, a shade darker where the letters lay thick.
    ghost = letters('GARANTİLİ TAMİR', 0.66, w * 0.95, 'plate', 0.3).move(0, 0.0178, 0.0).material('enamel', 'beige', -0.5)
    name = letters('SABRİ USTA', 0.42, w * 0.74, 'slab', 0.5).move(0.1, 0, -0.02)
    shade = name.copy().move(0.022, 0.0216, 0.024).material('paint', 'oil_black', -0.4)
    name.move(0, 0.0230, 0).material('paint', 'tomato', 0.1)
    under = join(*[face(box_(-w * 0.37 + a, -w * 0.37 + b, -0.335, -0.318 + c)) for a, b, c in ((0, 1.2, 0.002), (3.0, 4.2, 0.0))]).move(0, 0.0216, 0).material('paint', 'sanayi_blue')
    small = letters('MOTOR · FREN · ŞANZIMAN', 0.082, 1.55, 'plate', 0.5).move(0.05, 0.0217, 0.327).material('paint', 'sanayi_blue')
    rim = []
    for a, b, long, up in ((0, h / 2, w, False), (0, -h / 2, w, False), (-w / 2, 0, h, True), (w / 2, 0, h, True)):
        s = brick(long + 0.03, 0.034, 0.045, 0.006, open_=('-y',), wobble=0.002)
        rim.append((s.turn(y=90) if up else s).move(a, 0, -b).material('paint', 'sanayi_blue', -0.2))
    drawing = join(board, ghost, shade, name, under, small, *rim)
    drawing.paint('dirt', lambda p, n: np.clip(0.55 * np.clip((-p[:, 2] - h * 0.18) / 0.3, 0, 1) * (0.4 + noise(p * [1, 1, 0.1], 0.16, 7)) + 0.1, 0, 0.7))
    # In the evening the lamp on its arm lights the board: his name stands dark before it, and what
    # was there before drowns in the light.
    shine = face(box_(-w / 2 + 0.02, w / 2 - 0.02, -h / 2 + 0.02, h / 2 - 0.02)).move(0, 0.0188, 0).material('glow', 'glow_warm', glow=True)
    pack.add('glow:sign', HERE.lay(shine, mid, (y0 + y1) / 2, 0.085, turn=0.45), allow=('floating',))
    ties = [bar((x, y0 + 0.12, OURS + OUT), (x, y0 + 0.12, OURS + 0.1), 0.012, 5).material('steel', 'iron') for x in np.linspace(x0 + 0.2, x1 - 0.2, 4)]
    pack.add('front-sign', join(HERE.lay(drawing, mid, (y0 + y1) / 2, 0.085, turn=0.45), *ties), touch=0)       # or the light in front of it would shade it


def skin_board(w, h) -> Shape:
    """A sheet of enamelled tin with rust where its screws are."""
    from shop.building_skin import skin
    spots = [Spot(blot((-w / 2 + 0.09, h / 2 - 0.09), 0.15, 0.13, 3), ('rust', 'rust')), Spot(blot((w / 2 - 0.12, -h / 2 + 0.10), 0.24, 0.17, 4), ('rust', 'rust')), Spot(blot((w / 2 - 0.08, h / 2 - 0.08), 0.12, 0.11, 6), ('rust', 'rust')),
             Spot(blot((-w * 0.17, -h / 2 + 0.05), 0.2, 0.08, 5), ('rust', 'rust_light'))]
    s = skin(box_(-w / 2, w / 2, -h / 2, h / 2), (), spots, ('enamel', 'cream', -0.2), 0.55, seed=3)
    s.warp(lambda p: p + np.outer(0.004 * np.sin(p[:, 0] * 2.3) + 0.013, [0, 1, 0]))
    back = showing(face(box_(-w / 2, w / 2, -h / 2, h / 2)), (0, -1, 0)).material('sheet', 'rust')
    return join(s, back)


def lamp(pack: Pack) -> None:
    """On an arm over the gate, so that the forecourt has its own evening."""
    z = OURS + OUT
    at = vec(0.62, 4.98, 6.36)
    plate_ = HERE.lay(cut_out(disc(0.075, 10), 0.012).material('cast', 'iron'), 0.62, 4.62, OUT + 0.06)
    arm = wire([(0.62, 4.62, z + 0.04), (0.62, 4.68, z + 0.22), (0.62, 5.05, z + 0.5), (0.62, 5.22, z + 0.8), (0.62, 5.16, 6.24), (0.62, 5.04, 6.36)], 0.019, 7, 'soft').material('paint', 'green_dark', -0.2)
    stay = wire([(0.62, 4.66, z + 0.03), (0.62, 5.13, z + 0.62)], 0.007, 4).material('steel', 'iron')
    shade = lathe([(0.0, 0.05), (0.06, 0.045), (0.14, 0.004), (0.215, -0.062), (0.232, -0.066), (0.225, -0.06), (0.15, 0.015), (0.075, 0.06), (0.05, 0.1), (0.036, 0.13)], sides=16, wobble=0)
    shade.dent((0.2, -0.04, 0.06), 0.1, 0.03, towards=(-1, 0.2, 0))
    white = shade.point_normals()[shade.corners[shade.starts]][:, 1] < -0.1
    shade.material('enamel', 'green_dark').material('enamel', 'white', where=lambda p, n: white)
    pack.add('front-lamp_arm', join(plate_, arm, stay, shade.turn(x=-6).move(at)))
    bulb = lathe([(0, -0.085), (0.03, -0.077), (0.047, -0.05), (0.044, -0.022), (0.022, 0.012), (0.02, 0.045)], sides=10, wobble=0).smooth(180).material('glow', 'glow_warm', glow=True)
    pack.add('lamp:front', bulb.turn(x=-6).move(at), allow=('floating',))


def dark_curtain(pack: Pack) -> None:
    """The outside of the shutter that nobody has opened for years. The building has made its inside; this
    has to go up together with it, so it is a door of the same kind and in the same place."""
    x0, x1, high = DARK_DOOR
    z = 4.945
    tin = shutter(HERE, x0 - 0.03, x1 + 0.03, 0.05, high + 0.06, z - OURS, 24, ('paint', 'green_dark', -0.4), 0.018, 5, segments=7)
    tin.material('rust', 'rust', where=lambda p, n: noise(p * [1, 1.5, 1], 0.55, 31, 2) - 0.42 * p[:, 1] + 0.22 > 0.1)
    tin.dent((-3.8, 0.88, z), 0.55, 0.05, towards=(0, 0, -1))       # a lorry leaned on it
    words = letters('PARK ETME', 0.24, 1.75, 'plate', 0.4).move(0, 0, -0.2)
    more = letters('ETTİYSEN GEL ÇAY İÇ', 0.105, 1.75, 'plate', 0.4).move(0, 0, 0.06)     # don't park here; if you did, come in for a tea
    hand = HERE.lay(join(words, more).material('paint', 'cream', -0.6), (x0 + x1) / 2, 1.55, z - OURS + 0.0195)
    foot = HERE.block(x0 - 0.03, x1 + 0.03, 0.005, 0.06, z - OURS, z - OURS + 0.03, 0.005).material('rust', 'iron')
    home = pack.door('dark_outside', ((x0 + x1) / 2, high, 4.92), 'x', 0.0, unit='m')
    pack.add('front-dark_curtain', join(tin, hand, foot), parent=home, allow=('floating',))


def small_things(pack: Pack) -> None:
    """The number, the bell, a tin plate about dogs, the box where the meter lives."""
    z = OUT + 0.0015
    number = join(face(smear((0, 0), 0.62, 0.52, 14)).material('paint', 'navy', -0.4), letters('14', 0.36, None, 'brush').centre('xz').move(0, 0.0014, 0).material('paint', 'white', -0.3))
    pack.add('front-number', HERE.lay(number, 1.98, 2.12, z), allow=('floating',))

    home = vec(-2.45, 2.72, OURS + OUT)     # a bell off a school that closed
    bracket = join(wire([home + [0, 0.1, 0], home + [0, 0.14, 0.12], home + [0, 0.09, 0.26]], 0.011, 5, 'soft'), wire([home + [0, -0.06, 0], home + [0, 0.1, 0.17]], 0.007, 4), HERE.lay(cut_out(rect(0.07, 0.26, 0.012), 0.008), home[0], home[1] + 0.02, OUT)).material('cast', 'iron')
    pack.add('front-bell_arm', bracket)
    bell = lathe([(0.0, -0.06), (0.05, -0.1), (0.086, -0.139), (0.092, -0.135), (0.066, -0.105), (0.056, -0.06), (0.045, -0.02), (0.022, -0.004), (0, 0.0)], sides=14, wobble=0).smooth(50).material('brass', 'brass')
    tongue = join(peg((0, -0.05, 0), (0, -0.15, 0), 0.005, 5), low_ball(0.017, 7, 4).move(0, -0.158, 0)).material('cast', 'iron')
    string = join(wire([(0, -0.17, 0), (0.012, -0.42, 0.004), (0.0, -0.72, 0)], 0.0045, 3, 'soft'), low_ball(0.016, 6, 3).move(0, -0.73, 0)).material('rope', 'pine')
    pack.add('front-bell', join(bell, tongue, string), at=tuple(home + [0, 0.085, 0.255]), swings=True, allow=('floating',))

    meter = join(brick(0.36, 0.5, 0.15, 0.012, (1, 1, 0), open_=('-z',)).material('paint', 'grey_cool', -0.2), brick(0.29, 0.42, 0.012, 0.004, open_=('-z',)).move(0.008, 0.035, 0.078).turn(y=2.5).material('paint', 'grey_cool'),
                 face(rect(0.11, 0.08, 0.01)).aim('z', 'y').move(0.01, 0.33, 0.093).material('lens', 'grey_dark'))
    pack.add('front-meter', meter.move(-6.0, 1.42, OURS + OUT + 0.074).wear(bare=1.5), solid=True)
    warn = join(cut_out(rect(0.5, 0.3, 0.02), 0.005, 0.0015).material('enamel', 'yellow', -0.2), letters('DİKKAT', 0.075, 0.40, 'plate').move(0, 0.0056, -0.055).material('paint', 'oil_black'), letters('USTA VAR', 0.062, 0.40, 'plate').move(0, 0.0056, 0.062).material('paint', 'oil_black'))
    warn.wear(bare=1.6)
    pack.add('front-beware', HERE.lay(warn, 2.55, 1.62, OUT + 0.008, turn=-2.4), allow=('floating',))


def cables(pack: Pack) -> None:
    """The current comes over the road, looks for its bracket and then for its meter."""
    z = OURS + OUT
    y = 4.35
    mast = join(bar((-5.4, 4.0, z + 0.03), (-5.4, 5.75, z + 0.03), 0.024, 7), bar((-5.68, 5.6, z + 0.03), (-5.12, 5.6, z + 0.03), 0.016, 6),
                *[HERE.lay(brick(0.12, 0.012, 0.03, 0.003, wobble=0), -5.4, h, OUT + 0.05) for h in (4.7, 4.1)]).material('sheet', 'zinc').wear(bare=1.4)
    cups = [lathe([(0.012, 0), (0.026, 0.004), (0.022, 0.03), (0.028, 0.034), (0.02, 0.062), (0, 0.066)], sides=8, wobble=0).move(x, 5.612, z + 0.03).material('porcelain', 'white') for x in (-5.62, -5.18)]
    down = [cord([(-5.62, 5.64, z + 0.04), (-5.5, 5.4, z + 0.12), (-5.46, 5.1, z + 0.09), (-5.47, 4.9, z + 0.12), (-5.48, 4.3, z + 0.03), (-5.62, 3.4, z + 0.02), (-5.95, 3.1, z + 0.02), (-6.0, 1.93, z + 0.04)], 0.009, 'hose', 4),
            cord([(-5.18, 5.64, z + 0.04), (-5.3, 5.3, z + 0.13), (-5.42, 5.0, z + 0.12), (-5.3, 4.4, z + 0.05), (-5.05, 4.28, z + 0.02), (-3.4, 4.30, z + 0.02), (-2.9, 4.72, z + 0.02), (0.3, 4.74, z + 0.02), (0.62, 4.66, z + 0.05)], 0.007, 'grey_dark', 4)]
    pack.add('front-mast', join(mast, *cups, *down))


def build(pack: Pack) -> None:
    wall(pack)
    housings(pack)
    canopy(pack)
    sign(pack)
    lamp(pack)
    dark_curtain(pack)
    small_things(pack)
    cables(pack)
