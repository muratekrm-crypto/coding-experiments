"""What the truck lives on: its bed, the crane with chain and hook, and the tools of a man who works alone."""
import numpy as np

from lib import *
from lib.chance import noise
from lib.curves import Curve
from lib.lean import brick, cut_out, ink, limb, peg, prism, showing, wire
from lib.shape import vec

from cars.tow_form import IRON, RUST

DECK = 0.94                             # the planks
BED = (0.70, 2.46)                      # its front and its rear end
FOOT = vec(0, 1.02, 1.05)               # where the crane turns
TIP = vec(0, 2.30, 2.92)                # and where its rope goes down
HOOK = vec(0, 0.75, 3.14)


def bed() -> Shape:
    rng = chance('planks', 1)
    z0, z1 = BED
    planks = []
    n = 7
    w = 1.70 / n
    for i in range(n):
        x = -0.85 + (i + 0.5) * w
        long = z1 - z0 - float(rng.uniform(0, 0.05))
        planks.append(brick(w - 0.012, 0.045, long, 0.006, (0, 0, 3), wobble=0.005).move(x, DECK - 0.045 + float(rng.normal(0, 0.003)), z0 + long / 2).material('wood', ('pine', 'oak', 'wool_grey', 'oak', 'walnut', 'oak', 'wool_grey')[i]))
    beams = [brick(1.74, 0.09, 0.08, 0.01).move(0, DECK - 0.135, z).material(*RUST) for z in (z0 + 0.08, 1.24, z1 - 0.10)]
    sides = []
    for s in (-1, 1):                   # low boards; the left one was a bed once and has kept its curve
        sides.append(brick(0.035, 0.26, z1 - z0 - 0.04, 0.008, (0, 0, 4), wobble=0.002).move(s * 0.868, DECK + 0.02, (z0 + z1) / 2).material('wood_painted', 'sanayi_blue'))
        sides += [brick(0.05, high, 0.055, 0.006).move(s * 0.905, DECK - 0.10, z).material(*IRON) for z, high in ((z0 + 0.04, 0.40), (1.55, 0.15), (z1 - 0.05, 0.42))]
    head = [brick(1.72, 0.34, 0.035, 0.008, (3, 0, 0), wobble=0.004).move(0, DECK, z0 + 0.0).material('wood_painted', 'sanayi_blue')]
    head += [peg((s * 0.70, DECK - 0.05, z0 + 0.03), (s * 0.70, 1.86, z0 + 0.03), 0.026, 7).material(*IRON) for s in (-1, 1)] + [peg((-0.76, 1.84, z0 + 0.03), (0.76, 1.86, z0 + 0.03), 0.026, 7).material(*IRON), peg((-0.72, 1.55, z0 + 0.03), (0.72, 1.55, z0 + 0.03), 0.016, 6).material(*IRON)]
    # Something soft at the end, so that the patient isn't hurt on the way to hospital.
    tyres = [_old_tyre(0.29).aim('z', 'y').move(x, 0.66, z1 + 0.05) for x in (-0.48, 0.48)]
    tail = brick(1.62, 0.13, 0.09, 0.012, (4, 0, 0), wobble=0.006).move(0, DECK - 0.17, z1 + 0.0).material('paint', 'yellow', -0.4)
    tail.slice('x', np.linspace(-0.7, 0.7, 8)).material('paint', 'charcoal', -0.4, where=lambda p, n: np.floor((p[:, 0] + 0.7) / 0.2) % 2 == 0)
    return join(*planks, *beams, *sides, *head, *tyres, tail)


def _old_tyre(r: float) -> Shape:
    s = lathe([(r * 0.58, 0.02), (r * 0.8, 0.0), (r, 0.035), (r, 0.11), (r * 0.8, 0.145), (r * 0.58, 0.12)], sides=14, wobble=0.003, closed=True).smooth(50)
    return s.material('rubber', 'grey_dark', -0.4)


def sayings() -> Shape:
    """On the boards, where other people have the names of their children."""
    parts = []
    for s in (-1, 1):
        w = ink('ACELEN VARSA YÜRÜ', 0.115, 'brush', fine=0.5)
        w.scale(1.56 / w.size[0], 1, 1).material('paint', 'cream', -0.2)
        parts.append(w.aim('x' if s > 0 else '-x', 'y').move(s * 0.8895, DECK + 0.155, 1.58))
    return join(*parts)


def crane() -> tuple[Shape, Shape]:
    """The post that stands on the bed, and the jib that turns at its foot. Welded from a school's swings."""
    y0 = DECK
    post = []
    for s in (-1, 1):
        post += [peg((s * 0.42, y0 - 0.04, 1.02), (s * 0.13, 2.02, 1.34), 0.036, 8), peg((s * 0.42, y0 - 0.04, 2.12), (s * 0.13, 2.02, 1.40), 0.030, 8), brick(0.16, 0.022, 0.16, 0.004).move(s * 0.42, y0 - 0.004, 1.02), brick(0.16, 0.022, 0.16, 0.004).move(s * 0.42, y0 - 0.004, 2.12)]
    post += [peg((-0.31, 1.32, 1.115), (0.31, 1.32, 1.115), 0.02, 6), peg((-0.18, 2.02, 1.37), (0.18, 2.02, 1.37), 0.045, 9), peg((-0.3, 1.45, 1.80), (0.3, 1.45, 1.80), 0.02, 6)]
    post = join(*post).material('paint', 'tomato', -0.4)
    # The winch: a drum, a gear and a handle that has broken three wrists, two of them his.
    drum = lathe([(0.0, -0.17), (0.115, -0.17), (0.115, -0.155), (0.062, -0.15), (0.075, -0.05), (0.071, 0.02), (0.078, 0.08), (0.062, 0.15), (0.115, 0.155), (0.115, 0.17), (0, 0.17)], sides=13, wobble=0).smooth(40).aim('x').move(0, 1.32, 1.02)
    drum.material('steel', 'iron').material('rope', 'grey_warm', where=lambda p, n: (np.abs(p[:, 0]) < 0.148) & (np.hypot(p[:, 1] - 1.32, p[:, 2] - 1.02) < 0.09))
    wheel_ = prism(_cog(0.17, 16), [(1, 0), (1, 0.025)]).aim('x').move(0.21, 1.32, 1.02).material('cast', 'iron')
    crank = join(wire([(0.18, 1.32, 1.02), (0.36, 1.32, 1.02), (0.36, 1.56, 1.10), (0.49, 1.56, 1.10)], 0.014, 7).material(*IRON), lathe([(0.0, 0), (0.024, 0.0), (0.028, 0.05), (0.024, 0.12), (0, 0.125)], sides=8, wobble=0).aim('x').move(0.39, 1.56, 1.10).material('wood', 'oak'))
    fixed = join(post, drum, wheel_, crank)

    side = vec(1, 0, 0)
    d = TIP - FOOT
    long = float(np.linalg.norm(d))
    ahead = d / long
    over = np.cross(ahead, side)
    over = over if over[1] > 0 else -over
    jib = []
    for s in (-1, 1):
        a, b = FOOT + side * s * 0.17, TIP + side * s * 0.055
        jib.append(peg(a, b, 0.034, 8))
        a2, b2 = a + over * 0.20 + ahead * 0.25, b + over * 0.05 - ahead * 0.10
        jib.append(peg(a2, b2, 0.022, 7))
        for i in range(6):
            t0, t1 = 0.12 + i * 0.145, 0.12 + (i + 1) * 0.145
            low, high = a + (b - a) * (t0 if i % 2 else t1), a2 + (b2 - a2) * (t1 - 0.06 if i % 2 else t0 - 0.06)
            jib.append(peg(low, high, 0.011, 5))
        jib.append(peg(a, a2, 0.016, 5))
    jib += [peg(FOOT + side * -0.42, FOOT + side * 0.42, 0.028, 8)] + [peg(FOOT + d * t - side * (0.17 - 0.115 * t), FOOT + d * t + side * (0.17 - 0.115 * t), 0.014, 5) for t in (0.3, 0.55, 0.8)]
    iron = join(*jib).material('paint', 'tomato', -0.4).material('rust', 'rust', where=lambda p, n: noise(p, 0.3, 21, 2) > 0.2)
    roller = lathe([(0, -0.045), (0.105, -0.045), (0.105, -0.03), (0.075, -0.012), (0.075, 0.012), (0.105, 0.03), (0.105, 0.045), (0, 0.045)], sides=13, wobble=0).smooth(30).aim('x').move(TIP).material('cast', 'iron')
    cheeks = [cut_out(np.array([(-0.12, -0.05), (-0.03, -0.10), (0.08, -0.05), (0.09, 0.07), (0, 0.13), (-0.10, 0.08)]), 0.014).aim('x', 'y').move(TIP + side * (s * 0.062 - 0.007)).material('paint', 'tomato', -0.4) for s in (-1, 1)]
    rope = join(peg(vec(0, 1.40, 1.03), TIP + over * 0.10 - ahead * 0.02, 0.011, 5), wire([TIP + over * 0.10, TIP + over * 0.07 + ahead * 0.08, TIP + vec(0, 0.0, 0.105), TIP + vec(0, -0.12, 0.108)], 0.011, 5)).material('rope', 'grey_warm')
    flag = _rag(TIP + vec(0.07, -0.10, 0.02))
    return fixed, join(iron, roller, *cheeks, rope, flag)


def _cog(r: float, teeth: int) -> np.ndarray:
    a = np.arange(teeth * 4) / (teeth * 4) * 2 * np.pi
    k = np.tile([0.90, 0.90, 1.0, 1.0], teeth) * r
    return np.column_stack([np.cos(a) * k, np.sin(a) * k])


def _rag(at) -> Shape:
    """What the law calls a warning flag."""
    u, v = np.meshgrid(np.linspace(0, 1, 4), np.linspace(0, 1, 5))
    g = np.stack([0.02 * np.sin(v * 5 + u * 3), -0.34 * v - 0.03 * u, 0.02 + 0.17 * u * (0.35 + 0.65 * v)], -1) + at
    s = showing(Shape.grid(g), (1, 0, 0))
    return join(s, showing(s.copy(), (-1, 0, 0)).move(-0.004, 0, 0)).smooth(80).project(seed=1).material('weave', 'red', -0.3)


def chain_and_hook() -> Shape:
    """Hangs from TIP; made with its upper end at the origin."""
    top = vec(0, -0.12, 0.108)
    low = vec(0, HOOK[1] - TIP[1] + 0.40, HOOK[2] - TIP[2] - 0.06)
    long = float(np.linalg.norm(low - top))
    n = 10
    line = path([top, low])
    q = np.array([(0.030, -0.036), (0.030, 0.036), (0.0, 0.062), (-0.030, 0.036), (-0.030, -0.036), (0.0, -0.062)])
    one = tube(Curve(np.column_stack([q[:, 0], q[:, 1], 0 * q[:, 0]]), True), 0.0145, sides=4, step=9, angle=75).smooth(75)
    chain_ = join(*[line.place(one.copy().scale(1, long / n / 0.094, 1), (i + 0.5) / n, 90 * (i % 2) + (3 if i % 3 else -8)) for i in range(n)]).material('steel', 'zinc', -0.3)
    # The hook. It is as old as the truck, and people who never owe anybody anything look away from it.
    c = low + vec(0, -0.03, 0)
    block = join(lathe([(0, 0.02), (0.05, 0.01), (0.062, -0.05), (0.05, -0.12), (0.03, -0.14), (0, -0.14)][::-1], sides=10, wobble=0).smooth(50).move(c), peg(c + [-0.08, -0.06, 0], c + [0.08, -0.06, 0], 0.016, 6)).material('paint', 'yellow', -0.4)
    t = [(0, -0.13, 0), (0, -0.20, 0.0), (0, -0.245, -0.045), (0, -0.315, -0.075), (0, -0.395, -0.045), (0, -0.425, 0.03), (0, -0.385, 0.10), (0, -0.315, 0.125), (0, -0.275, 0.118)]
    r = (0.026, 0.028, 0.034, 0.041, 0.047, 0.046, 0.037, 0.026, 0.012)
    hook = limb([c + p for p in t], r, 8).smooth(70).material('steel', 'iron', 0.1)
    latch = peg(c + [0, -0.20, 0.018], c + [0, -0.30, 0.112], 0.010, 5).material('brass', 'brass')
    return join(chain_, block, hook, latch)


def tools() -> Shape:
    """Everything has its place, and its place is wherever it fell at the last corner."""
    y = DECK
    out = []
    out.append(join(peg((-0.68, y + 0.05, 0.86), (-0.62, y + 0.05, 1.72), 0.021, 7).material('wood', 'oak'), brick(0.10, 0.11, 0.21, 0.016).turn(y=94).move(-0.62, y - 0.0, 1.74).material('cast', 'iron')))    # a sledge
    blade = join(peg((0.70, y + 0.30, 0.74), (0.60, y + 0.03, 1.95), 0.019, 6).material('wood', 'pine'), cut_out(np.array([(-0.11, 0), (0.11, 0), (0.12, 0.2), (0.0, 0.28), (-0.12, 0.2)]), 0.008).turn(y=180).move(0.60, y + 0.02, 1.92).material('sheet', 'iron'))
    out.append(blade)
    # Rope in a coil, a spare wheel for no car he owns, a can, a jack.
    a = np.linspace(0, 5.5 * 2 * np.pi, 62)
    r = 0.17 + 0.012 * np.sin(a * 0.37)
    out.append(wire(spline(np.column_stack([np.cos(a) * r - 0.62, y + 0.02 + 0.115 * a / a[-1] + 0.01 * np.sin(a * 1.3), np.sin(a) * r + 2.14])), 0.017, 4).material('rope', 'pine'))
    out.append(_old_tyre(0.29).turn(x=74).turn(y=14).move(0.58, y + 0.27, 0.92))
    can = join(brick(0.17, 0.42, 0.31, 0.035).material('paint', 'green_dark', -0.3), peg((0.02, 0.41, -0.09), (0.06, 0.47, -0.12), 0.026, 7).material('paint', 'green_dark', -0.3), wire([(0, 0.41, -0.02), (0, 0.465, 0.0), (0, 0.465, 0.09), (0, 0.41, 0.11)], 0.012, 5).material('paint', 'green_dark', -0.3), *[peg((s * 0.087, 0.08, -0.10), (s * 0.087, 0.34, 0.10), 0.008, 4).material('paint', 'green_dark', -0.3) for s in (-1, 1)])
    out.append(can.turn(y=8).move(-0.70, y, 0.92))
    jack = join(lathe([(0, 0), (0.085, 0), (0.08, 0.03), (0.045, 0.05), (0.04, 0.22), (0.026, 0.225), (0.026, 0.31), (0.04, 0.312), (0.038, 0.335), (0, 0.335)], sides=10, wobble=0).smooth(35).material('paint', 'blue', -0.4))
    out.append(jack.move(0.66, y, 2.24))
    chocks = [prism(np.array([(-0.1, -0.07), (0.1, -0.07), (0.1, 0.07), (-0.1, 0.07)]), [(1, 0), (0.98, 0.02), (0.3, 0.13)]).move(x, y, z).turn_about('y', t, at=(x, 0, z)).material('wood', 'oak') for x, z, t in ((0.25, 2.30, 20), (0.02, 2.33, -35))]
    out += chocks
    box_ = join(brick(0.56, 0.22, 0.26, 0.012).material('paint', 'red', -0.5), brick(0.58, 0.04, 0.28, 0.01).move(0, 0.215, 0).turn(x=-3).material('paint', 'red', -0.5), *[brick(0.05, 0.06, 0.012, 0.003, wobble=0).move(x, 0.17, 0.138).material('chrome', 'chrome') for x in (-0.16, 0.16)])
    out.append(box_.turn(y=97).move(-0.22, y, 1.66))
    # A cone the ministry is still looking for.
    cone_ = join(brick(0.30, 0.03, 0.30, 0.01).material('rubber', 'charcoal'), lathe([(0.115, 0.03), (0.024, 0.47), (0, 0.475)], sides=11, wobble=0.004).slice('y', [0.18, 0.31]).material('bakelite', 'orange', -0.4).material('bakelite', 'white', -0.4, where=lambda p, n: (p[:, 1] > 0.18) & (p[:, 1] < 0.31)))
    out.append(cone_.turn(z=6).move(0.20, y + 0.012, 0.93))
    broom = join(peg((-0.42, y + 0.1, 0.78), (-0.50, 2.02, 0.80), 0.016, 6).material('wood', 'pine'), limb([(-0.50, 2.02, 0.80), (-0.505, 2.12, 0.80), (-0.515, 2.36, 0.80)], ((0.03, 0.03), (0.10, 0.045), (0.135, 0.05)), 9).material('rope', 'pine'))
    out.append(broom)
    return join(*out)


def beacon() -> tuple[Shape, Shape]:
    """On the roof, a little to the left, from an ambulance that needed it less."""
    at = vec(-0.12, 2.035, 0.06)
    foot = lathe([(0, 0), (0.115, 0.0), (0.12, 0.012), (0.098, 0.05), (0.088, 0.055), (0, 0.055)], sides=14, wobble=0).smooth(40).material('chrome', 'chrome', -0.4)
    glass = lathe([(0.082, 0.052), (0.09, 0.07), (0.088, 0.13), (0.066, 0.19), (0.03, 0.215), (0, 0.22)], sides=14, wobble=0).smooth(70).material('lens', 'orange')
    return foot.turn(z=5).move(at), glass.turn(z=5).move(at)
