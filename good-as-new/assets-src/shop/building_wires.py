"""Light, current and water. Everything starts somewhere, ends somewhere and was added in a hurry."""
import numpy as np

from lib import *
from lib.lean import bar, brick, cut_out, face, wire

from shop.building_hand import write
from shop.building_parts import chain, clip, cord, nail, pipe_joint, pipe_run, screw, tile
from shop.building_plan import (BACK_WALL, BEAM_HIGH, BEAM_LOW, BEAM_WIDE, BEAMS, DOOR_WALL, LEFT_WALL, NICHE, PIT, PURLINS,
                                RIGHT, RIGHT_WALL)

W = RIGHT_WALL
NICHE_LAMP = (PIT[0] - NICHE[4] + 0.004, (NICHE[2] + NICHE[3]) / 2 - 0.02, (NICHE[0] + NICHE[1]) / 2)


# --- on the wall ---------------------------------------------------------------------------------------------------

def fuse_board() -> Shape:
    """Four porcelain fuses on a board of bakelite. One is a real one. One is foil from a chocolate."""
    slab_ = cut_out(rounded(rect(0.34, 0.44, 0.0), 0.022, 2), 0.026, 0.005, back=False).material('wood_painted', 'grey_dark')
    meter = join(
        lathe([(0.076, 0), (0.076, 0.055), (0.066, 0.068), (0, 0.068)], sides=14, wobble=0).smooth(30).material('bakelite', 'bakelite_black'),
        lathe([(0.056, 0.068), (0.051, 0.077), (0, 0.079)], sides=14, wobble=0).smooth(60).material('lens', 'chalk'),
        face(rect(0.064, 0.02, 0.0), 0.0805).move(0, 0, -0.012).material('paint', 'oil_black'), face(rect(0.013, 0.02, 0.0), 0.0809).move(0.0255, 0, -0.012).material('paint', 'tomato'),
        *[face(rect(0.0055, 0.011, 0.0), 0.0812).move(-0.024 + k * 0.0115, 0, -0.012).material('paint', 'white') for k in range(4)],
        face(rect(0.05, 0.006, 0.0), 0.0805).move(0, 0, 0.016).material('steel', 'steel')).move(-0.068, 0.024, -0.112)
    fuses = []
    for i in range(4):
        x, z = -0.123 + i * 0.062, 0.05
        fuses.append(brick(0.048, 0.022, 0.09, 0.005, open_=('-y',)).move(x, 0.025, z).material('porcelain', 'cream'))
        if i != 2:
            fuses.append(lathe([(0.0185, 0), (0.0185, 0.012), (0.012, 0.031), (0, 0.032)], sides=10, wobble=0).smooth(50).move(x, 0.046, z).material('porcelain', 'white' if i else 'cream'))
            fuses.append(lathe([(0.006, 0.0322), (0.0045, 0.034), (0, 0.034)], sides=6, wobble=0).move(x, 0.046, z).material('paint', ('red', 'green', '', 'blue')[i]))
        else:
            foil = tile(np.array([(-0.014, -0.036), (0.013, -0.034), (0.016, 0.0), (0.012, 0.037), (-0.013, 0.034), (-0.016, 0.004)]), (2, 3), 0, 0.012, 0.005)
            foil.dense(0.012).crumple(0.0035, 0.012, 3)
            fuses.append(foil.move(x, 0.046, z).material('foil', 'aluminium', 0.4))
    knife = join(
        brick(0.066, 0.012, 0.14, 0.003).move(0.105, 0.025, -0.105).material('porcelain', 'white'), brick(0.011, 0.045, 0.006, 0).move(0.105, 0.033, -0.153).material('brass', 'copper'),
        brick(0.011, 0.03, 0.012, 0).move(0.105, 0.033, -0.057).material('brass', 'copper'), brick(0.009, 0.01, 0.126, 0).turn(x=-14).move(0.105, 0.062, -0.105).material('brass', 'copper'),
        lathe([(0.009, 0), (0.0135, 0.015), (0.0125, 0.048), (0, 0.054)], sides=8, wobble=0).turn(x=-90).move(0.105, 0.083, -0.163).material('bakelite', 'bakelite_black'))
    note = join(face(np.array([(-0.075, -0.024), (0.076, -0.027), (0.073, 0.025), (-0.077, 0.022)]), 0.0268).material('paper', 'paper_yellow'),
                write('SAKIN ELLEME', 0.0145, 0.0022, 2, 0.7).move(0, 0.0273, 0.001).material('paper', 'red')).turn(y=3).move(-0.03, 0, 0.165)
    names = [write(w, 0.011, 0.0017, 5 + i, 0.7).move(-0.123 + i * 0.062, 0.0266, 0.111).material('plaster', 'chalk') for i, w in enumerate(('ön', 'arka', 'çay', '?'))]
    return join(slab_, meter, *fuses, knife, note, *names, *[screw(0.01).move(x, 0.026, z) for x in (-0.15, 0.15) for z in (-0.2, 0.2)])


def switch(colour='bakelite_brown', hanging=False) -> Shape:
    base = lathe([(0.041, 0), (0.041, 0.013), (0.031, 0.023), (0, 0.024)], sides=14, wobble=0).smooth(40).material('bakelite', colour)
    lever = brick(0.013, 0.032, 0.011, 0.003).turn(x=26).move(0, 0.018, 0).material('bakelite', 'cream')
    parts = [base, lever]
    if hanging:
        parts.append(lathe([(0.0, -0.002), (0.041, 0.0)], sides=14, wobble=0).material('bakelite', 'bakelite_black'))
    return join(parts)


def socket() -> Shape:
    base = cut_out(rounded(rect(0.092, 0.092, 0.0), 0.022, 2), 0.026, 0.006, back=False).material('bakelite', 'cream').paint('dirt', 0.35)
    return join(base, face(disc(0.028, 12), 0.0264).material('bakelite', 'bakelite_brown'), *[face(disc(0.005, 6, (x, 0)), 0.0268).material('bakelite', 'bakelite_black') for x in (-0.012, 0.012)])


def on(side, *points, out=0.012) -> list:
    """Places on a wall, a cable's thickness in front of it. Over the tiles it stands further out."""
    return [side.world(a, b, out + (0.008 if b < 1.5 else 0)) for a, b in points]


def clips(side, *places) -> list[Shape]:
    """A nailed tin clip at (a, b, angle), the angle being that of the cable."""
    out = []
    for a, b, turn in places:
        s = clip(0.021).turn(y=turn).move(0, 0.0095 if b < 1.5 else 0.0, 0)
        out.append(side.hang(s, a, b))
    return out


def knot(a: float, b: float, r=0.052, left=True) -> list:
    """Where the cable was too long. Better a knot than a cut; one never knows."""
    s = 1 if left else -1
    q = [(0.19, 0.0, 0.0), (0.09, 0.004, 0.002), (0.02, -0.02, 0.012), (-0.052, 0.018, 0.02), (-0.045, 0.085, 0.012), (0.02, 0.11, 0.006), (0.07, 0.07, 0.012), (0.05, 0.012, 0.024),
         (-0.005, 0.01, 0.026), (-0.024, 0.05, 0.022), (0.01, 0.075, 0.018), (0.034, 0.045, 0.01), (0.012, -0.012, 0.004), (-0.08, -0.006, 0.002), (-0.19, 0.0, 0.0)]
    return [W.world(a + s * u * r / 0.052, b + v * r / 0.052, 0.012 + w) for u, v, w in q]


def cables(pack: Pack) -> None:
    board_a, board_b = 4.42, 1.86
    parts = [W.hang(fuse_board(), board_a, board_b, 0.002, 1.2)]
    black, grey, brown = ('hose', 'rubber'), ('grey_warm', 'vinyl'), ('bakelite_brown', 'rubber')

    def run(points, r, look, sides=3):
        parts.append(cord(points, r, look[0], sides, look[1]))

    zb, yb = BEAMS[3] - BEAM_WIDE / 2 - 0.012, BEAM_LOW + 0.1       # along the beam nearest to the door
    tube_2 = [(0.92, yb + 0.02, zb), (0.9, BEAM_HIGH - 0.02, zb - 0.1), (0.868, BEAM_HIGH - 0.012, 2.9), (0.87, BEAM_HIGH - 0.02, 2.1), (0.6, 3.7, 1.95), (0.42, 3.36, 1.9), (0.33, 3.2, 1.9)]
    run([*on(W, (4.36, 2.08), (4.3, 2.2), (3.93, 2.26), (3.86, 2.5), (3.87, 3.1), (3.84, 3.45), (3.6, 3.62)), (RIGHT - 0.05, yb, zb + 0.004), (2.4, yb + 0.01, zb), (1.6, yb - 0.012, zb), *tube_2], 0.0075, black)
    za = BEAMS[1] + BEAM_WIDE / 2 + 0.012
    long_run = on(W, (4.4, 2.08), (4.36, 2.24), (3.99, 2.3), (3.92, 2.56), (3.6, 2.6), (3.1, 2.585), (2.55, 2.61), (2.12, 2.6))
    run([*long_run, *knot(1.78, 2.6), *on(W, (1.4, 2.61), (0.8, 2.58), (0.25, 2.62), (-0.3, 2.6), (-0.78, 2.62), (-0.92, 2.72), (-0.95, 3.2), (-0.97, 3.5)), (RIGHT - 0.05, 3.63, za), (2.2, 3.62, za),
         (1.5, 3.66, za), (0.97, 3.64, za), (0.86, 3.6, za - 0.02), (0.78, 3.4, -1.12), (0.69, 3.19, -1.16)], 0.0075, grey, 4)
    # On to the bench and the back, thinner and thinner.
    run([*on(W, (-0.7, 2.63), (-0.94, 2.655), (-1.5, 2.64), (-2.1, 2.66), (-2.5, 2.64), (-2.58, 2.76), (-2.59, 3.3), (-2.6, 3.8)), (2.66, 3.86, -2.6), (2.48, 3.87, -2.6), (2.36, 3.8, -2.6), (2.35, 3.4, -2.6), (2.352, 2.95, -2.6)], 0.006, brown)
    run([*on(W, (-2.45, 2.655), (-2.62, 2.63), (-3.2, 2.65), (-3.9, 2.62), (-4.5, 2.64), (-4.92, 2.5), (-5.05, 2.16)), (RIGHT - 0.06, 2.145, -5.4), (2.4, 2.15, -5.95), (1.9, 2.155, -6.18), (1.52, 2.155, -6.2)], 0.006, black)
    run([*on(W, (-4.86, 2.55), (-5.0, 2.8), (-5.6, 3.3), (-6.1, 3.8)), (2.6, 3.86, -6.2), (1.7, 3.84, -6.2), (0.98, 3.86, -6.2), (0.9, 3.8, -6.2), (0.9, 3.66, -6.2)], 0.0055, brown)
    # The switches by the door, and a third that nobody ever screwed down.
    run([*on(W, (4.5, 1.64), (4.52, 1.55), (4.66, 1.42), (4.93, 1.36)), *[DOOR_WALL.world(a, 1.35 + 0.012 * k, 0.02) for k, a in enumerate((-2.83, -2.3, -1.86))]], 0.0065, grey)
    run([DOOR_WALL.world(-2.02, 1.36, 0.03), DOOR_WALL.world(-2.04, 1.3, 0.05), DOOR_WALL.world(-2.0, 1.12, 0.045), DOOR_WALL.world(-2.02, 1.05, 0.04)], 0.005, brown, 4)
    parts += [DOOR_WALL.hang(switch(), a, 1.36, 0.009, t) for a, t in ((-1.86, 4), (-2.16, -7))]
    parts.append(DOOR_WALL.hang(switch('bakelite_black', True).turn(x=14, z=-9), -2.02, 1.01, 0.03, 24))
    # Down into the floor and over to the pit: iron pipe, and a strip of new cement where it went.
    run([*on(W, (0.5, 2.6), (0.47, 2.52), (0.455, 2.0), (0.45, 1.32))], 0.006, black)
    parts.append(pipe_run([W.world(0.45, 1.33, 0.022), W.world(0.45, 0.055, 0.022), (2.2, 0.004, 0.45)], 0.013, ('sheet', 'iron'), 7, False))
    parts.append(cord([(PIT[1] + 0.02, -0.005, 0.45), (PIT[1] - 0.012, -0.06, 0.45), (PIT[1] - 0.012, -0.24, 0.43)], 0.0065))
    # By the stairs, and beside the back door.
    run([LEFT_WALL.world(a, b, 0.012 + 0.008 * (b < 1.5)) for a, b in ((2.46, 1.36), (2.47, 1.9), (2.44, 2.6), (2.46, 3.3), (2.42, 3.6))], 0.006, black)
    run([BACK_WALL.world(a, b, 0.012) for a, b in ((1.24, 1.36), (1.235, 1.8), (1.25, 2.14))], 0.0055, brown)
    parts += [LEFT_WALL.hang(switch('bakelite_black'), 2.46, 1.36, 0.009, 5), BACK_WALL.hang(switch(), 1.24, 1.36, 0.0, -4)]
    parts += [W.hang(socket(), a, 1.19, 0.009, t) for a, t in ((-0.42, -3), (-3.78, 2))]
    run(on(W, (-0.42, 1.22), (-0.43, 1.8), (-0.41, 2.6)), 0.006, black)
    parts += clips(W, (3.87, 2.75, 0), (3.865, 3.15, 0), (3.4, 2.592, 90), (2.75, 2.6, 90), (2.18, 2.6, 90), (1.38, 2.61, 90), (0.72, 2.582, 90), (0.2, 2.62, 90), (-0.5, 2.62, 90), (-0.95, 3.0, 0), (-1.3, 2.645, 90),
                   (-1.95, 2.655, 90), (-2.59, 3.05, 0), (-3.1, 2.647, 90), (-3.8, 2.624, 90), (-4.4, 2.637, 90), (0.452, 1.8, 0), (-0.43, 1.95, 0))
    parts += clips(LEFT_WALL, (2.468, 1.75, 0), (2.45, 2.5, 0), (2.458, 3.2, 0))
    pack.add('right_wall-cables', join(parts))


def water(pack: Pack) -> None:
    """One pipe, from the street to the basin. It burst in a frost; since then two metres of it are garden."""
    x = RIGHT - 0.034
    look = ('sheet', 'zinc')
    y = lambda z: 2.335 + 0.012 * np.sin(z * 0.8)
    parts = [pipe_run([(x, -0.03, 4.88), (x, y(4.88), 4.88), (x, y(3.0), 3.0), (x, y(0.92), 0.92)], 0.0165, look),
             pipe_run([(x, y(-0.62), -0.62), (x, y(-2.4), -2.4), (x, y(-4.45), -4.45), (x, 1.2, -4.45)], 0.0165, look), pipe_joint((x, y(3.0), 3.0), 'z', 0.0165, look), pipe_joint((x, y(-2.4), -2.4), 'z', 0.0165, look)]
    hose_ = tube(spline([(x, y(0.92), 1.02), (x, y(0.9), 0.86), (x, 2.29, 0.5), (x, 2.262, 0.12), (x, 2.29, -0.28), (x, y(-0.6), -0.56), (x, y(-0.62), -0.72)]), 0.0215, sides=8, step=0.3).material('rubber', 'green', 0.2)
    bands = []
    for z in (0.96, -0.64):
        bands.append(lathe([(0.0215, 0), (0.026, 0.002), (0.026, 0.009), (0.0215, 0.011)], sides=9, wobble=0).turn(x=90).move(x, y(z), z))
        bands.append(brick(0.012, 0.013, 0.014, 0.002).move(x - 0.028, y(z) - 0.004, z + 0.005))
    drop = [wire([(x, 2.25, 0.13), (x - 0.028, 2.27, 0.12), (x - 0.03, 2.31, 0.12), (x + 0.03, 2.36, 0.12)], 0.0018, 3)]
    hooks = [wire([(RIGHT + 0.005, y(z) + 0.034, z), (x - 0.004, y(z) + 0.027, z), (x - 0.024, y(z), z), (x - 0.004, y(z) - 0.024, z), (RIGHT + 0.005, y(z) - 0.02, z)], 0.0055, 4, bend=0) for z in (4.2, 2.35, 1.3, -1.3, -3.3, -4.2)]
    hooks += [wire([(RIGHT + 0.005, h, 4.88 - 0.03), (x - 0.02, h, 4.88 - 0.02), (x - 0.02, h, 4.88 + 0.02), (RIGHT + 0.005, h, 4.88 + 0.03)], 0.0055, 4, bend=0) for h in (0.7, 1.75)]
    cock = join(lathe([(0.0, -0.034), (0.022, -0.034), (0.027, -0.01), (0.027, 0.01), (0.022, 0.034), (0, 0.034)], sides=9, wobble=0).move(x, 1.05, 4.88), bar((x, 1.05, 4.88), (x - 0.05, 1.05, 4.88), 0.011, 7)).material('brass', 'brass')
    wheel = join(*[bar((x - 0.055, 1.05 + np.sin(a) * 0.03, 4.88 + np.cos(a) * 0.03), (x - 0.055, 1.05 - np.sin(a) * 0.03, 4.88 - np.cos(a) * 0.03), 0.0065, 6) for a in (0.4, 1.97)]).material('paint', 'red').wear(bare=2)
    pack.add('right_wall-pipe', join(*parts, hose_, join(*bands, *drop, *hooks).material('steel', 'iron'), cock, wheel))


# --- lamps ---------------------------------------------------------------------------------------------------------

def tube_fitting(long: float, colour: str) -> Shape:
    """A pan for two tubes, lying along x with the tubes below; its middle is the middle of the lit one."""
    pan = cut_out(rect(long, 0.15, 0.0), 0.026, 0.007).move(0, 0.022, 0)
    ridge = brick(long * 0.96, 0.05, 0.055, 0.008).move(0, 0.044, 0)
    caps = [brick(0.03, 0.05, 0.12, 0.005).move(s * (long / 2 - 0.02), -0.022, 0) for s in (-1, 1)]
    dead = lathe([(0, 0), (0.0145, 0), (0.0145, long - 0.06), (0, long - 0.06)], sides=8, wobble=0).turn(z=-90).move(-(long - 0.06) / 2, 0, -0.036)
    dead.material('lens', 'chalk').paint('dirt', near((-(long / 2 - 0.04), 0, -0.036), 0.13) + near((long / 2 - 0.04, 0, -0.036), 0.1))
    return join(join(pan, ridge, *caps).material('paint', colour, -0.1).wear(bare=1.6).paint('dirt', 0.35), dead)


def tube_glass(long: float) -> Shape:
    return lathe([(0, 0), (0.0145, 0), (0.0145, long - 0.06), (0, long - 0.06)], sides=9, wobble=0).turn(z=-90).move(-(long - 0.06) / 2, 0, 0.036).material('glow', 'glow_cool', glow=True)


def hung(shape: Shape, at, turn) -> Shape:
    return shape.turn(*turn).move(*at)


def lamps(pack: Pack) -> None:
    still = []
    # Over the engine, in line with the rail so that the hook gets past.
    at, turn, long = (0.68, 3.1, -1.42), (0, 90, 0.8), 1.25
    still.append(hung(tube_fitting(long, 'cream'), at, turn))
    pack.add('lamp:tube_1', tube_glass(long), at=at, turn=turn, allow=('name', 'floating'))
    for d in (-0.52, 0.52):
        still.append(chain(Curve(np.array([(at[0], at[1] + 0.085, at[2] + d), (PURLINS[2] - 0.045, BEAM_HIGH + 0.02, at[2] + d * 1.02)])), 0.115, 0.0065, seed=int(d * 10)).material('sheet', 'zinc'))
    # Over the tail. One chain went into something more urgent; the fan belt has held ever since.
    at, turn = (-0.24, 3.12, 1.9), (0, 0, -3.4)
    still.append(hung(tube_fitting(long, 'cream'), at, turn))
    pack.add('lamp:tube_2', tube_glass(long), at=at, turn=turn, allow=('name', 'floating'))
    still.append(chain(Curve(np.array([(at[0] - 0.5, at[1] + 0.12, at[2]), (PURLINS[1] - 0.05, BEAM_HIGH + 0.02, at[2] + 0.02)])), 0.115, 0.0065, seed=8).material('sheet', 'zinc'))
    x, y0, y1 = at[0] + 0.52, at[1] + 0.03, BEAM_HIGH - 0.03
    belt_ = np.array([(x - 0.045, y0, 1.9), (x + 0.045, y0, 1.9), (x + 0.03, (y0 + y1) / 2, 1.905), (x + 0.026, y1, 1.905), (x - 0.026, y1, 1.905), (x - 0.034, (y0 + y1) / 2, 1.905)])
    still.append(sweep(rounded([(-0.007, -0.005), (0.007, -0.005), (0.0045, 0.006), (-0.0045, 0.006)], 0.0), path(belt_, 0.024, closed=True), up='z', step=1, angle=30).material('rubber', 'belt'))
    still.append(nail(0.007, 0.05).turn(x=90).move(x, y1 - 0.005, 1.895))
    # In the office, right under the joists.
    at, turn, long = (1.22, 2.09, -6.2), (0, 0.8, 0), 0.62
    still.append(hung(tube_fitting(long, 'grey_warm'), at, turn))
    pack.add('lamp:tube_office', tube_glass(long), at=at, turn=turn, allow=('name', 'floating'))

    bulb = lathe([(0, -0.03), (0.021, -0.024), (0.036, 0.0), (0.036, 0.012), (0.024, 0.044), (0.015, 0.064), (0, 0.064)], sides=12, wobble=0).smooth(80).material('glow', 'glow_warm', glow=True)
    holder = lathe([(0, 0.062), (0.018, 0.062), (0.0215, 0.064), (0.0205, 0.107), (0.012, 0.118), (0.0065, 0.13), (0, 0.132)], sides=9, wobble=0).material('bakelite', 'bakelite_black')
    # Over the bench, in an enamel hat that was dropped once.
    at = np.array([2.352, 2.24, -2.6])
    shade = lathe([(0.02, 0.097), (0.048, 0.077), (0.149, 0.016), (0.155, 0.014), (0.15, 0.022), (0.05, 0.085), (0.03, 0.103), (0.02, 0.105)], sides=14, closed=True, wobble=0).smooth(40)
    shade.dent((0.13, 0.036, 0.02), 0.06, 0.012, '-y').material('enamel', 'green_dark').material('enamel', 'cream', where=lambda p, n: n[:, 1] < -0.2).wear(bare=1.8)
    still.append(join(shade, holder).turn(z=4, x=-3).move(at))
    pack.add('lamp:bulb_bench', bulb.copy(), at=at, turn=(-3, 0, 4), allow=('name', 'floating'))
    x, y, z = at + [0, 0.13, 0]
    still.append(cord([(x, 2.955, z), (x + 0.004, 2.88, z), (x + 0.03, 2.8, z + 0.01), (x - 0.028, 2.75, z + 0.016), (x - 0.02, 2.82, z - 0.012), (x + 0.034, 2.84, z - 0.004), (x + 0.012, 2.74, z + 0.004), (x, 2.62, z), (x, y - 0.005, z)], 0.006, 'bakelite_brown'))
    # Its cord, with a spark plug on it so that one finds it in the dark.
    px, pz = x + 0.075, z + 0.055
    still.append(cord([(px - 0.05, y - 0.035, pz - 0.04), (px, y - 0.09, pz), (px + 0.004, y - 0.3, pz), (px, 1.83, pz)], 0.0028, 'wool_cream', 4, 'rope'))
    plug = lathe([(0, 0.0), (0.005, 0.0), (0.0068, 0.004), (0.0068, 0.02), (0.0105, 0.023), (0.0105, 0.033), (0.0075, 0.037), (0.0065, 0.062), (0.004, 0.064), (0.004, 0.073), (0, 0.074)], sides=8, wobble=0)
    plug.material('steel', 'steel').material('porcelain', 'white', where=lambda p, n: (p[:, 1] > 0.036) & (p[:, 1] < 0.0635)).turn(z=6).scale(1.25).move(px, 1.745, pz)
    still.append(plug)
    # In the loft, naked.
    at = np.array([0.9, 3.42, -6.2])
    still.append(holder.copy().move(at))
    pack.add('lamp:bulb_loft', bulb.copy(), at=at, allow=('name', 'floating'))
    still.append(cord([(0.9, 3.7, -6.2), (0.904, 3.62, -6.2), (0.9, 3.545, -6.2)], 0.0055, 'bakelite_brown'))
    pack.add('ceiling-lamps', join(still))
    glass = lathe([(0.04, 0.026), (0.043, 0.06), (0.03, 0.098), (0, 0.108)], sides=10, wobble=0).smooth(80).material('glow', 'glow_warm', glow=True)
    pack.add('lamp:pit', glass.aim('x'), at=NICHE_LAMP, allow=('name', 'floating'))


def niche_lamp() -> Shape:
    """In its niche in the pit, behind a basket. Everything but the glass."""
    x, y, z = NICHE_LAMP
    foot = lathe([(0.064, 0), (0.064, 0.016), (0.05, 0.026), (0, 0.026)], sides=14, wobble=0).smooth(40).material('cast', 'grey_dark')
    ribs = [wire([(np.cos(a) * 0.052, 0.022, np.sin(a) * 0.052), (np.cos(a) * 0.054, 0.075, np.sin(a) * 0.054), (np.cos(a) * 0.028, 0.115, np.sin(a) * 0.028), (0, 0.122, 0)], 0.0032, 4, 'soft', angle=50) for a in np.arange(5) / 5 * 2 * np.pi]
    hoop = tube(Curve(np.array([(np.cos(a) * 0.055, 0.07, np.sin(a) * 0.055) for a in np.arange(10) / 10 * 2 * np.pi]), True), 0.0032, sides=4, step=1)
    fitting = join(foot, join(*ribs, hoop).material('sheet', 'zinc').paint('dirt', 0.4)).aim('x').move(x, y, z)
    lead = cord([(x + 0.02, y + 0.06, z), (x + 0.05, y + 0.15, z), (PIT[0] + 0.012, NICHE[3] + 0.03, z), (PIT[0] + 0.012, -0.14, z + 0.02), (PIT[0] + 0.012, -0.075, z + 0.1)], 0.006)
    return join(fitting, lead)


def build(pack: Pack) -> None:
    cables(pack)
    water(pack)
    lamps(pack)
