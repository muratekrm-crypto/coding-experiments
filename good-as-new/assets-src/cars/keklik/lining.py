"""What covers the tin of the Keklik from inside: carpet, bulkhead, cards on the doors with winders and
handles, visors, mirror, straps, the shelf under the rear window.

The body's own numbers are used wherever something lies on it: `inner.pan_at` for the doors, a table for
the floor. Right-hand things are drawn and turned over for the left.
"""
import numpy as np

from lib import *
from lib.lean import bar, brick, cut_out, limb, slotted, wire
from lib.shape import unit
from cars.keklik import inner
from cars.keklik.board import CHROME
from cars.keklik.form import DOOR
from cars.keklik.seats import CLOTH, CORD, COVER
from cars.keklik.sewn import Skin, flat, loft, skin, stack, stitches

CARPET = ('felt', 'brown')


# --- floor and bulkhead --------------------------------------------------------------------------------------------

def carpet() -> Shape:
    """One piece over the tunnel and into the corners. Under the heels it has gone thin."""
    across = [(-0.692, 0.262), (-0.420, 0.262), (-0.166, 0.262), (-0.156, 0.266), (-0.100, 0.380), (-0.086, 0.3815)]
    across = np.array(across + [(0, 0.3820)] + [(-x, y) for x, y in across[::-1]])
    z = np.array([-0.545, -0.36, -0.10, 0.16, 0.40, 0.588])
    rows = np.stack([np.column_stack([across[:, 0], across[:, 1] + 0.0045, np.full(len(across), k)]) for k in z])
    rows[..., 1] += 0.0010 * np.sin(rows[..., 0] * 19 + rows[..., 2] * 23)
    main = skin(rows, towards=(0, 3, 0), angle=40)
    toes = []
    for s in (-1, 1):
        x = np.array([0.147, 0.42, 0.690]) * s
        toes.append(skin([np.column_stack([x, np.full(3, y), np.full(3, k)]) for y, k in ((0.2650, -0.538), (0.283, -0.572), (0.370, -0.632), (0.462, -0.694))], towards=(0, 1.0, 0.5), angle=40))
    # Its edge in front of the hump, and a strip of chrome that holds it there.
    body = join(main, *toes).material(*CARPET)
    for x, k, much in ((-0.36, -0.43, 0.9), (-0.24, -0.40, 0.6), (0.33, -0.36, 0.5)):
        body.paint('dirt', near((x, 0.265, k), 0.14) * much)
    hump = skin([[(-0.153, 0.268, -0.546), (-0.098, 0.383, -0.546), (0.098, 0.383, -0.546), (0.153, 0.268, -0.546)], [(-0.153, 0.268, -0.538), (-0.098, 0.3855, -0.538), (0.098, 0.3855, -0.538), (0.153, 0.268, -0.538)]], towards=(0, 3, 1), angle=30).material(*CHROME)
    pad = []
    for x in (0.355,):
        pad.append(cut_out(rect(0.300, 0.230, 0.02), 0.0040, 0.001, back=False).material('rubber', 'rubber').move(x, 0.2675, -0.400))
        pad += [flat(stadium(0.25, 0.007), 'soot', 0.0043, 'rubber').move(x, 0.2675, -0.400 + k * 0.022) for k in range(-4, 5)]
    return join(body, hump, *pad)


def bulkhead() -> Shape:
    """Tarred felt behind everything, held by clips; round the gearbox it is cut out."""
    x = [-0.676, -0.42, -0.168, 0.168, 0.42, 0.676]
    top = 0.932
    side = [skin([[(a, 0.462, -0.692), (b, 0.462, -0.692)], [(a, 0.60, -0.700), (b, 0.60, -0.700)], [(a, top, -0.676), (b, top, -0.676)]], towards=(0, 0.7, 2), angle=30) for a, b in ((x[0], x[2]), (x[3], x[5]))]
    middle = skin([[(x[2], 0.560, -0.700), (x[3], 0.560, -0.700)], [(x[2], 0.60, -0.700), (x[3], 0.60, -0.700)], [(x[2], top, -0.676), (x[3], top, -0.676)]], towards=(0, 0.7, 2), angle=30)
    roof_ = skin([[(x[0], 0.930, -0.680), (x[5], 0.930, -0.680)], [(x[0], 0.918, -0.560), (x[5], 0.918, -0.560)]], towards=(0, 0, -0.6)).material('paint', 'soot')
    clips = [lathe([(0.011, 0), (0.0095, 0.004), (0, 0.0055)], 0, 6, wobble=0).smooth(60).aim('z').move(a, b, -0.696) for a, b in ((-0.62, 0.70), (-0.43, 0.76), (0.30, 0.66), (0.62, 0.74), (0.55, 0.52), (-0.56, 0.54))]
    kick = []
    for s in (-1, 1):
        q = np.array([(0.664, -0.698), (0.683, -0.655), (0.700, -0.605), (0.716, -0.566)]) - [0.007, 0]
        rows = [np.column_stack([s * (q[:, 0] - (0.016 if y > 0.82 else 0)), np.full(4, y), q[:, 1]]) for y in (0.275, 0.60, 0.80, 0.905)]
        kick.append(skin(rows, towards=(0, 0.6, 0), angle=40).material(*COVER))
        kick += [slotted(0.0050, colour='zinc').aim((-s, 0, 0)).move(s * 0.700, y, -0.590) for y in (0.36, 0.66)]
    return join(join(*side, middle).material('felt', 'charcoal').paint('dirt', 0.5), roof_, join(clips).material('resin', 'oil_black'), *kick)


def heater_box() -> Shape:
    """What the levers move: a tin box that smells of hot dust, two hoses, a grille, a drain that drips on the carpet."""
    box_ = brick(0.250, 0.150, 0.128, 0.010, wobble=0, open_=('-y', '-z')).move(0, 0.555, -0.604).material('paint', 'grey_dark')
    slots = [flat(stadium(0.19, 0.006), 'soot', 0, 'rubber', clean=True).aim('z', up='y').move(0, 0.590 + k * 0.014, -0.5396) for k in range(6)]
    plate_ = flat(rect(0.060, 0.018, 0.003), 'zinc', 0, 'steel').aim('z', up='y').move(-0.080, 0.682, -0.5395)
    pipes = [wire([(x, 0.690, -0.600), (x * 1.1, 0.745, -0.600), (x * 1.25, 0.775, -0.690)], 0.0150, 6).material('rubber', 'rubber') for x in (0.055, 0.092)]
    wires = [wire(p, r, 4).material('rubber', c) for p, r, c in (
        ([(-0.60, 0.80, -0.60), (-0.42, 0.700, -0.52), (-0.22, 0.735, -0.50), (-0.05, 0.722, -0.52), (0.13, 0.75, -0.60)], 0.0065, 'soot'),
        ([(-0.12, 0.735, -0.50), (-0.105, 0.665, -0.47), (-0.085, 0.700, -0.50)], 0.0020, 'red'), ([(0.10, 0.76, -0.58), (0.28, 0.70, -0.54), (0.42, 0.78, -0.62)], 0.0040, 'soot'))]
    return join(box_, *slots, plate_, *pipes, *wires)


# --- doors ------------------------------------------------------------------------------------------------------------

def on_card(back: bool) -> Skin:
    """A right-hand door as one sees it from inside: (z, y) -> places on the back of its card. The tin of the
    front doors has a belly under the window, so the card bows there."""
    def out(q):
        if back:
            return np.full(len(q), 0.0052)
        z, y = q.T
        ends = np.clip(np.minimum((z + 0.525) / 0.095, (0.235 - z) / 0.15), 0.25, 1)
        return 0.0045 + 0.0140 * np.clip(np.minimum((y - 0.695) / 0.075, (0.945 - y) / 0.085), 0, 1) * ends

    def f(q):
        p = np.column_stack([np.zeros(len(q)), q[:, 1], q[:, 0]])
        return np.column_stack([inner.pan_at(p) - out(q), q[:, 1], q[:, 0]])
    return Skin(f, (-1, 0, 0))


CARDS = (on_card(False), on_card(True))
LEVELS = (0.63, 0.735, 0.775, 0.86)


def outline_of(back: bool) -> np.ndarray:
    from cars.keklik.body import door_way
    p, n, side = inner.level(door_way(back))
    rim = inner.rows(np.array([inner.DOOR_EDGE[0][:2]]), p, n, side)[:, 0][:, [2, 1]]
    z0, z1, top = rim[0, 0] + 0.016, rim[-1, 0] - 0.012, 0.918
    q = rim[(rim[:, 1] < 0.88)]
    keep = [q[0]]
    for one in q[1:]:
        if np.linalg.norm(one - keep[-1]) > 0.05:
            keep.append(one)
    q = np.array(keep)
    m = q.mean(0)
    q = np.column_stack([np.clip(q[:, 0] + np.sign(m[0] - q[:, 0]) * 0.010, z0, z1), np.maximum(q[:, 1], rim[:, 1].min() + 0.011)])
    return np.concatenate([[(z0, top)], q, [(z1, top)]])


def cut_at(q: np.ndarray, y0: float, y1: float) -> np.ndarray:
    """The part of an outline between two heights."""
    def half(q, y, s):
        out = []
        for a, b in zip(q, np.roll(q, -1, 0)):
            ina, inb = s * (a[1] - y) >= 0, s * (b[1] - y) >= 0
            if ina:
                out.append(a)
            if ina != inb:
                out.append(a + (b - a) * (y - a[1]) / (b[1] - a[1]))
        return np.array(out)
    return half(half(q, y0, 1), y1, -1)


def field(on: Skin, outline, y0, y1, thick: float, craft) -> Shape:
    q = cut_at(outline, y0, y1)
    s = cut_out(q, thick, min(0.003, thick * 0.6), back=False)
    for y in LEVELS:
        if y0 + 0.01 < y < y1 - 0.01:
            s = s.slice('z', [-y])
    for z in np.arange(-0.40, 0.9, 0.21):
        if q[:, 0].min() + 0.02 < z < q[:, 0].max() - 0.02 and y1 > 0.7:
            s = s.slice('x', [z])
    return on.drape(s).smooth(40).material(*craft)


def card(back: bool, worn=0.0) -> Shape:
    """Three fields one above the other: vinyl where the elbow is, cloth like the seats, and below a strip
    that takes the kicks. Two seams in silver, pressed in hot."""
    q, on = outline_of(back), CARDS[back]
    parts = [field(on, q, 0.762, 0.93, 0.0070, COVER), field(on, q, 0.505, 0.754, 0.0060, CLOTH), field(on, q, 0.30, 0.497, 0.0050, COVER)]
    for y in (0.758, 0.501):
        a, b = _span(q, y)
        line = np.column_stack([np.linspace(a + 0.002, b - 0.002, 9), np.full(9, y)])
        p, n = on.lift(line)
        parts.append(skin(np.stack([p + [0, k, 0] + n * h for k, h in ((-0.0046, 0.004), (0, 0.0095), (0.0046, 0.004))], 1), towards=(0, 0.6, 0), angle=70).material(*CHROME))
    a, b = _span(q, 0.80)
    p, n = on.lift(np.column_stack([np.linspace(a + 0.02, b - 0.02, 14), np.full(14, 0.8955)]))
    parts.append(stitches(p + n * 0.0070, n, 0.030, 0.0046, 'wool_cream'))
    parts[2].paint('dirt', 0.6).paint('bare', near(on.f(np.array([[a + 0.10 if not back else a + 0.08, 0.40]]))[0], 0.13) * 0.3)
    parts[0].paint('bare', near(on.f(np.array([[(a + b) / 2 + 0.05, 0.86]]))[0], 0.16) * 0.25)
    return join(parts)


def _span(q, y):
    c = cut_at(q, y - 1e-4, y + 1e-4)
    return c[:, 0].min(), c[:, 0].max()


def armrest(on: Skin, z0: float, z1: float, y: float) -> Shape:
    """Padded, with a hollow for the fingers that pull the door shut. The end one takes hold of is shiny."""
    x = lambda z: on.f(np.array([[z, y]]))[0, 0]
    line = [(x(z0) + 0.004, y - 0.012, z0), (x(z0) - 0.030, y, z0 + 0.030), (x(z0) - 0.046, y + 0.004, (z0 * 2 + z1) / 3), (x(z1) - 0.046, y + 0.004, (z0 + z1 * 2) / 3), (x(z1) - 0.032, y + 0.001, z1 - 0.030), (x(z1) + 0.004, y - 0.010, z1)]
    body = limb(line, [(0.010, 0.016), (0.019, 0.021), (0.021, 0.023), (0.019, 0.021), (0.010, 0.016)], 8, COVER)
    return body.smooth(70).paint('bare', near(line[-2], 0.05) * 0.3)


def winder(turned: float) -> Shape:
    """A window winder, lying on y = 0 with its shaft in the origin and its arm along z. Turned ten thousand
    times: the knob has lost its edge, and the shaft its chrome."""
    rose = lathe([(0.0250, 0), (0.0235, 0.0040), (0.0135, 0.0070), (0.0135, 0.0170), (0, 0.0190)], 0, 9, wobble=0).smooth(45).material(*CHROME)
    arm = loft([np.column_stack([np.array([-1, 1, 0.75, -0.75]) * w, np.array([0, 0, 1, 1]) * 0.0065 + y, np.full(4, z)]) for z, w, y in ((-0.010, 0.0085, 0.0115), (0.030, 0.0075, 0.0130), (0.074, 0.0062, 0.0205), (0.084, 0.0050, 0.0210))], angle=35).material(*CHROME)
    head = lathe([(0.0080, 0.0255), (0.0125, 0.0290), (0.0132, 0.0400), (0.0098, 0.0475), (0, 0.0490)], 0, 9, wobble=0).smooth(60).move(0, 0, 0.074).material('bakelite', 'bakelite_black')
    pin = bar((0, 0.018, 0.074), (0, 0.027, 0.074), 0.0055, 4).material('steel', 'steel')
    s = join(rose, arm, pin, head.paint('bare', near((0, 0.049, 0.074), 0.013) * 0.8)).paint('bare', near((0, 0.015, 0), 0.028) * 0.8)
    return s.turn(y=turned)


def opener() -> Shape:
    """The lever that lets one out, in its shell. Lies on y = 0; pulled at the end that points to -x."""
    shell = stack((0.104, 0.046, 0.016, 0.0), (0.104, 0.046, 0.016, 0.004), (0.094, 0.036, 0.012, 0.0062), (0.086, 0.028, 0.010, 0.0030)).material(*CHROME)
    return shell


def lever() -> Shape:
    s = loft([np.column_stack([np.full(4, x), np.array([0, 0, 1, 1]) * 0.0055 + y, np.array([1, -1, -1, 1]) * w]) for x, y, w in ((0.034, 0.0045, 0.0070), (0.0, 0.0085, 0.0085), (-0.034, 0.0165, 0.0100), (-0.044, 0.0165, 0.0085))], angle=35)
    return s.material(*CHROME)


def pocket(on: Skin, a: float, b: float) -> Shape:
    """Low in the card, of vinyl, its upper edge on a cord that has given up. It hangs open like a mouth."""
    t = np.linspace(-1, 1, 9)
    z = (a + b) / 2 + t * (b - a) / 2
    bulge = (1 - t ** 4)
    rows = []
    for y, k in ((0.395, 0.10), (0.410, 0.55), (0.46, 1.0), (0.572, 1.30), (0.575, 1.16), (0.560, 1.05)):
        q = np.column_stack([z, y - 0.012 * bulge * (y > 0.5) + 0.002 * np.sin(z * 60)])
        p, n = on.lift(q)
        rows.append(p + n * (0.007 + 0.030 * bulge * k)[:, None])
    bag = skin(rows, towards=(0, 0.5, z.mean()), angle=60).material(*COVER)
    inner_ = skin([rows[4], on.lift(np.column_stack([z, np.full(9, 0.42)]))[0] + [-0.008, 0, 0]], towards=(0.9, 1.2, z.mean())).material('vinyl', 'soot')
    cord = tube(Curve(rows[3] + [0, 0.002, 0]), 0.0046, sides=4, step=0.09, angle=50).material(*CORD)
    return join(bag, inner_, cord)


SIDES = {'l': -1, 'r': 1}


def cards(pack) -> None:
    """`card_fl` and so on: they belong onto the doors (`on`), and turn with them about the same hinge."""
    turned = iter((-38, 151, 24, -112))
    for back in (False, True):
        shape, on = card(back), CARDS[back]
        a = _span(outline_of(back), 0.7)[0]
        for hand, s in SIDES.items():
            door = f'{"r" if back else "f"}{hand}'
            other = (lambda q: q.copy()) if s > 0 else (lambda q: q.copy().flip('x'))
            hinge = inner.door_pivot(DOOR[back]) * [s, 1, 1]
            parts = [shape, armrest(on, -0.170 if not back else 0.470, 0.110 if not back else 0.700, 0.700)]
            if not back:
                parts.append(pocket(on, a + 0.045, a + 0.335))
            else:                       # an ashtray for whoever is driven
                parts.append(on.drape(stack((0.074, 0.040, 0.009, 0.004), (0.074, 0.040, 0.009, 0.013), (0.066, 0.032, 0.007, 0.0165)).material(*CHROME), 0.405, 0.700))
            node = pack.add(f'card_{door}', other(join(parts)), pivot=hinge, axis=(0, s, 0), open=62, on=f'slot:door_{door}')
            for name, piece, at, spin in ((f'winder_{door}', winder(next(turned)), (-0.262, 0.640) if not back else (0.520, 0.620), dict(axis=(0, 1, 0), ends=(0, 1080 * s))),
                                          (f'opener_{door}', join(opener(), lever()), (0.072, 0.806) if not back else (0.790, 0.806), None)):
                p, n = on.lift([at])
                p, n = p[0] + n[0] * 0.0055, n[0]
                p, n = p * [s, 1, 1], n * [s, 1, 1]
                if spin is None:
                    parts_ = opener().aim(n, up='y').move(p)
                    pack.add(f'shell_{door}', parts_ if s > 0 else opener().aim(n, up='y').move(p), parent=node, pivot=p)
                    lever_ = lever() if s > 0 else lever().flip('x')       # its free end looks to the rear, away from the hinge
                    lever_ = lever_.flip('x')
                    pack.add(name, lever_, at=p, aim=n, up='y', parent=node, axis=(0, 0, 1.0 if s > 0 else -1.0), ends=(0, 32))
                else:
                    pack.add(name, piece, at=p, aim=n, up='y', parent=node, **spin)
                pack.grip(name, p + n * 0.030, aim=n, up='y', parent=name)
            zed = (0.150, 0.880)[back]
            pin = lathe([(0.0052, -0.004), (0.0052, 0.014), (0.0070, 0.018), (0.0070, 0.026), (0, 0.029)], 0, 8, wobble=0).smooth(50).material('bakelite', 'bakelite_black')
            x = inner.HOUSE.under(inner.THIN).lift([[zed, 0.9345]])[0][0, 0]
            pack.add(f'lock_{door}', pin, at=(s * (x + (0.022 if not back else 0.014)), 0.9360, zed), parent=node, slides=(0, 1, 0), ends=(0, -0.018), allow=('floating',))


# --- above -------------------------------------------------------------------------------------------------------------

def visor(s: int) -> Shape:
    """A pad on a wire, folded up. The one on the left has been down so often that it hangs."""
    w, d, t = 0.340, 0.142, 0.0085
    rows = []
    for u in (-1, -0.93, 0, 0.93, 1):
        k = 0.72 if abs(u) == 1 else 1.0
        z = np.array([-1, -0.96, 0.96, 1, 1, 0.96, -0.96, -1]) * (0.5 * k)
        y = np.array([0.3, 1, 1, 0.3, -0.3, -1, -1, -0.3]) * t * (0.55 if abs(u) == 1 else 1)
        rows.append(np.column_stack([np.full(8, u * w / 2), y, z * d + d / 2]))
    pad = loft(rows, angle=50).material('vinyl', 'beige')
    seam = tube(Curve([(u * w / 2 * 0.985, 0, z) for u, z in ((-1, 0.012), (-1, d - 0.010), (1, d - 0.010), (1, 0.012))], False), 0.0026, sides=3, step=0.4, angle=60).material('vinyl', 'walnut')
    rod = bar((-w * 0.46, 0, 0.004), (w * 0.52, 0, 0.004), 0.0036, 4).material(*CHROME)
    return join(pad, seam, rod)


def behind(outline) -> Shape:
    """What the mirror shows whoever drives. Real glass would show the sky of the whole street in here, so it is
    painted: dim, the bright field of the rear window, under it the bench and the heads of the two seats."""
    rim = flat(outline, 'chrome', 0.0024, 'steel')
    dim = flat(outline * [0.982, 0.94], 'bakelite_brown', 0.0026, 'felt')
    sky = flat(rounded([(-0.058, -0.0075), (0.060, -0.0075), (0.050, 0.0175), (-0.048, 0.0175)], 0.0045, 2), 'white', 0.0029, 'paper')
    street = flat([(-0.0575, -0.0072), (0.0595, -0.0072), (0.0586, -0.0045), (0.030, -0.0010), (0.012, -0.0030), (-0.020, 0.0012), (-0.0565, -0.0020)], 'grey_cool', 0.0032, 'paper')
    bench = flat([(-0.080, -0.0290), (0.082, -0.0290), (0.074, -0.0100), (-0.072, -0.0100)], 'walnut', 0.0031, 'felt')
    heads = [flat(rounded([(x - 0.021, -0.0300), (x + 0.021, -0.0300), (x + 0.018, top), (x - 0.018, top)], 0.006, 2), 'soot', 0.0034, 'felt') for x, top in ((-0.073, 0.0060), (0.069, -0.0010))]
    return join(rim, dim, sky, street, bench, *heads)


def above(pack) -> None:
    for name, s, hangs in (('driver', -1, 9), ('passenger', 1, 0)):
        at = np.array([s * 0.310, 1.3955, -0.262])
        node = pack.add(f'visor_{name}', visor(s).turn(x=hangs + 3), at=at, axis=(1, 0, 0), ends=(0, 118), allow=('floating',))
        pack.grip(f'visor_{name}', at + [0, -0.012, 0.13], aim=(0, -1, 0), up='z', parent=node)
    holders = [join(bar((s * 0.478, 1.396, -0.258), (s * 0.505, 1.414, -0.250), 0.0040, 4), lathe([(0.012, 0), (0.010, 0.004), (0, 0.005)], 0, 7, wobble=0).aim((-s * 0.3, -1, 0)).move(s * 0.503, 1.4155, -0.248)) for s in (-1, 1)]
    holders += [wire([(s * 0.128, 1.412, -0.258), (s * 0.128, 1.392, -0.262), (s * 0.140, 1.3955, -0.258)], 0.0034, 3) for s in (-1, 1)]
    # The mirror, on a stem, with a few brown spots at its rim.
    stem = wire([(0, 1.418, -0.262), (0, 1.372, -0.258), (0, 1.345, -0.240)], 0.0062, 6)
    foot = lathe([(0.024, 0), (0.023, 0.004), (0.012, 0.009), (0, 0.010)], 0, 10, wobble=0).smooth(50).aim((0, -1, 0.1)).move(0, 1.4205, -0.262)
    pack.add('roof_irons', join(*holders, stem, foot).material(*CHROME))
    eye = np.array([-0.34, 1.20, 0.17])
    at = np.array([0, 1.330, -0.228])
    way = unit(unit(eye - at) + unit(np.array([0.0, 1.13, 1.18]) - at))
    shape = rounded([(-0.112, -0.024), (-0.098, -0.034), (0.098, -0.034), (0.112, -0.024), (0.106, 0.028), (-0.106, 0.028)], 0.010, 2)
    lay = lambda k, y: np.column_stack([shape[:, 0] * k, np.full(len(shape), y), -shape[:, 1] * k])
    back = loft([lay(0.72, -0.020), lay(0.94, -0.013), lay(1.0, -0.002), lay(1.0, 0.0018), lay(0.965, 0.0022)], angle=45).material('bakelite', 'bakelite_black')
    spots = [flat(disc(r, 6, q), 'brown', 0.0027, 'paint') for r, q in ((0.0021, (-0.094, -0.022)), (0.0012, (-0.088, -0.026)), (0.0016, (0.096, 0.018)))]
    node = pack.add('mirror', join(back, behind(shape * 0.955), *spots), at=at, aim=way, up='y', axis=(0, 0, 1), ends=(-14, 14))
    pack.grip('mirror', at + [0, -0.034, 0], aim=(0, -1, 0), up='z', parent=node)
    # Straps to hold on to, a hook for a jacket, the lamp.
    strap = lambda s, z: join(limb([(s * 0.560, 1.392, z - 0.105), (s * 0.548, 1.372, z - 0.080), (s * 0.543, 1.362, z), (s * 0.548, 1.372, z + 0.080), (s * 0.560, 1.392, z + 0.105)], [(0.0030, 0.010), (0.0055, 0.0115), (0.0055, 0.0115), (0.0030, 0.010)], 4, COVER),
                              *[lathe([(0.013, 0), (0.011, 0.005), (0, 0.006)], 0, 7, wobble=0).smooth(50).aim((-s * 0.5, -1, 0)).move(s * 0.562, 1.3935, z + k).material(*CHROME) for k in (-0.108, 0.108)])
    pack.add('straps', join(strap(1, 0.02), strap(1, 0.60), strap(-1, 0.60)), allow=('floating',))
    lamp = np.array([0, 1.4585, 0.18])
    body = stack((0.070, 0.128, 0.018, 0.0), (0.070, 0.128, 0.018, 0.006), (0.062, 0.120, 0.015, 0.010)).material(*CHROME)
    bowl = stack((0.054, 0.090, 0.014, 0.008), (0.052, 0.088, 0.014, 0.016), (0.036, 0.072, 0.010, 0.0215), angle=70)
    lay = lambda q: q.aim((0, -1, 0), up='-z').move(lamp)
    pack.add('roof_lamp', lay(join(body, bowl.copy().move(0, 0, -0.010).material('lens', 'wool_cream', clean=True), brick(0.010, 0.006, 0.014, 0.001, wobble=0).move(0, 0.009, 0.052).material('bakelite', 'bakelite_black'))), allow=('floating',))
    pack.add('glow:cabin', lay(bowl.copy().scale(1.012).move(0, 0, -0.010).material('glow', 'glow_warm', glow=True, clean=True)), parent='roof_lamp', allow=('floating',))


SHELF = 0.9150
ENDS = (-1, -0.88, 0.88, 1)


def shelf() -> Shape:
    """Card with holes for the loudspeakers it was never bought with, faded by the sun where nothing stood."""
    z0, z1 = 1.014, 1.186          # it hides the tin it lies on
    # Its ends lie on the trim beside the bench, or one would look past them at the floor of the shop.
    main = skin([[(k * 0.664, SHELF - 0.012, z0 - 0.004) for k in ENDS], [(k * 0.664, SHELF + 0.004, z0) for k in ENDS], [(k * 0.626, SHELF + 0.004, z1) for k in ENDS], [(k * 0.632, 0.967 + 0.005 * (abs(k) == 1), 1.192 + 0.008 * (abs(k) == 1)) for k in ENDS]], towards=(0, 1.4, 0.6), angle=40).slice('x', [-0.36, -0.12, 0.12, 0.36]).material('felt', 'felt_brown')
    # At the back it is bent up under the window, which is higher in the middle.
    main.warp(lambda p: p + np.outer(np.clip((p[:, 1] - 0.95) / 0.01, 0, 1) * 0.032 * np.maximum(1 - (p[:, 0] / 0.56) ** 2, 0), [0, 1, 0]))
    holes = []
    for s in (-1, 1):
        at = np.array([s * 0.390, SHELF + 0.0044, 1.098])
        holes.append(lathe([(0.062, 0), (0.060, 0.0034), (0, 0.0042)], 0, 14, wobble=0).smooth(45).material('bakelite', 'bakelite_black').move(at))
        for k in range(5):
            wide = 2 * np.sqrt(0.052 ** 2 - (0.0185 * (k - 2)) ** 2) - 0.004
            holes.append(flat(stadium(wide, 0.0075), 'soot', 0.0042, 'rubber', clean=True).move(*(at + [0, 0, 0.0185 * (k - 2)])))
    return join(main, *holes)


def hump() -> Shape:
    """Felt over the front of the gearbox, tacked down. It is what gets hot first."""
    half = np.array([(0, 0.594), (0.050, 0.587), (0.073, 0.577), (0.121, 0.546), (0.148, 0.515), (0.165, 0.482), (0.171, 0.450), (0.174, 0.420), (0.1745, 0.268)])
    arch = np.concatenate([half[:0:-1] * [-1, 1], half])
    x, y = arch.T
    foot = np.minimum(np.interp(np.abs(x), [0, 0.098, 0.157], [0.384, 0.384, 0.268]), y)
    row = lambda k, z, small=1.0: np.column_stack([x * small, foot + (y - foot) * k, np.full(len(x), z)])
    rows = [row(0, -0.5385), row(0.5, -0.5440), row(0.965, -0.5440, 0.985), row(1, -0.5540), row(1, -0.702)]
    return skin(rows, towards=(0, 2, 2), angle=50).material('felt', 'charcoal').paint('dirt', 0.4)


def quarters() -> Shape:
    """Vinyl on both sides of the bench, where the wheels come in."""
    z = np.array([0.946, 0.975, 1.005, 1.035, 1.070, 1.120, 1.172])
    table = {0.70: (0.740, 0.724, 0.707, 0.690, 0.669, 0.637, 0.607), 0.75: (0.744, 0.725, 0.706, 0.687, 0.665, 0.634, 0.605), 0.80: (0.730, 0.712, 0.694, 0.676, 0.656, 0.630, 0.604),
             0.86: (0.710, 0.692, 0.676, 0.659, 0.645, 0.623, 0.603), 0.905: (0.690, 0.678, 0.664, 0.643, 0.633, 0.614, 0.601)}
    top = np.array([0.552, 0.594, 0.606, 0.642, 0.652, 0.652, 0.652])          # of the box round the wheel
    rows = [np.column_stack([np.full(7, 0.5385), np.full(7, 0.42), z]), np.column_stack([np.full(7, 0.5385), top - 0.006, z]), np.column_stack([np.full(7, 0.546), top + 0.001, z]),
            np.column_stack([np.array(table[0.70]) - 0.022, top + 0.006, z]), *[np.column_stack([np.array(x) - 0.0075, np.full(7, y), z]) for y, x in table.items()]]
    wheel_, panel_ = skin(rows[:4], towards=(0, 0.9, 1.0), angle=50).material(*CARPET), skin(rows[3:], towards=(0, 0.9, 0.9), angle=50).material(*COVER)
    # From there out to the lining of the pillar, which ends a hand above it.
    edge = np.column_stack([np.interp(z, [0.965, 1.041, 1.088, 1.125, 1.160, 1.172], [0.720, 0.712, 0.707, 0.688, 0.674, 0.636]), np.full(7, 0.9500), z + np.array([-0.012, 0, 0, 0, 0, 0, 0.030])])
    sill = rows[-1] * [1, 0, 1] + [0.006, 0.9170, 0]
    ledge = skin([rows[-1], sill, edge], towards=(0, 2, 0.9), angle=50).material(*COVER)
    q = np.array(rows[5:7]).mean(0)
    cord = tube(Curve(q + [-0.0006, 0, 0]), 0.0040, sides=4, step=0.06).material(*CORD)
    right = join(wheel_, panel_, ledge, cord)
    return join(right, right.copy().flip('x'))


def lining(pack) -> None:
    pack.add('carpet', carpet())
    pack.add('hump', hump())
    pack.add('quarters', quarters())
    pack.add('bulkhead', bulkhead())
    pack.add('heater_box', heater_box(), allow=('floating',))
    cards(pack)
    above(pack)
    pack.add('shelf', shelf())
