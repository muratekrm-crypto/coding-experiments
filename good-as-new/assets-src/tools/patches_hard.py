"""The other half of the shelf: soap, gum, tin, card, foil, egg, putty and Engine Molasses. See `patches_soft`."""
import numpy as np

from lib import Shape, chance, join, near, noise, patchy, spline, tube
from lib.cast import blob, lump, slab
from lib.curves import disc, rect, rounded
from lib.lean import brick, clipped, cut_out, face, limb, showing
from tools.common import Grip, Tool, flat, label, paper, printed, rings, scratched
from tools.patches_soft import HOSE, PINCH, _curl, _flow, _sheet, _sleeve


def _smear(points, material, seed=1, tall=0.005, rough=0.0009) -> Shape:
    """Something pressed on a flat place with a thumb. `points` is its outline; it is highest where nobody pushed."""
    out = np.asarray(points, float)
    n = len(out)
    mid = out.mean(0)
    rows = []
    for k, h in ((1.0, 0.0), (0.97, 0.45), (0.84, 0.85), (0.58, 1.0), (0.28, 0.96)):
        q = mid + (out - mid) * k
        rows.append(np.column_stack([q[:, 0], np.full(n, tall * h), -q[:, 1]]))
    skin = Shape.grid(np.array(rows), False, True)
    centre = np.vstack([rows[-1], [[mid[0], tall * 0.95, -mid[1]]]])
    cap = Shape.from_faces(centre, [np.array([i, (i + 1) % n, n]) for i in range(n)])
    s = join(showing(skin, (0, 1, 0)), showing(cap, (0, 1, 0)))
    s.v[:, 1] += np.clip(s.v[:, 1] / tall, 0, 1) * rough * noise(s.v, 0.007, seed, 2)
    return s.smooth(75).project().material(*material).wear(bare=0)


def _blot(rx: float, ry: float, wild=0.12, n=18, seed=1) -> np.ndarray:
    a = np.linspace(0, 2 * np.pi, n + 1)[:-1]
    r = 1 + wild * noise(np.stack([np.cos(a), np.sin(a), 0 * a], 1) * 1.5, 1.0, seed, 2)
    return np.stack([np.cos(a) * rx * r, np.sin(a) * ry * r], 1)


# --- soap -------------------------------------------------------------------------------------------------------

def take_soap() -> Tool:
    """From the wash basin. It has the hollow of every thumb in the building, and a hair."""
    a = np.linspace(0, 2 * np.pi, 21)[:-1]
    power = lambda v: np.sign(v) * np.abs(v) ** 0.62
    out = np.stack([power(np.cos(a)) * 0.043, power(np.sin(a)) * 0.0275], 1)
    rows = [np.column_stack([out[:, 0] * k, np.full(20, h), -out[:, 1] * k]) for k, h in ((0.72, 0.0), (0.92, 0.0022), (1.0, 0.0085), (0.985, 0.0165), (0.90, 0.0212), (0.50, 0.0197))]
    skin = Shape.grid(np.array(rows), False, True)
    if ((skin.face_centres() - [0, 0.01, 0]) * skin.face_vectors()).sum() < 0:
        skin._turn_inside_out()
    lid = Shape.from_faces(np.vstack([rows[-1], [[0, 0.0174, 0]]]), [np.array([i, (i + 1) % 20, 20]) for i in range(20)])
    floor = Shape.from_faces(np.vstack([rows[0], [[0, 0.0, 0]]]), [np.array([i, (i + 1) % 20, 20]) for i in range(20)])
    s = join(skin, showing(lid, (0, 1, 0)), showing(floor, (0, -1, 0))).smooth(65).project().material('bakelite', 'plaster_green', 0.05)
    s.paint('dirt', near((0.024, 0.02, 0.010), 0.014) * 0.7 + near((-0.03, 0.02, -0.012), 0.010) * 0.55)
    word = printed('PIRPIR', 0.0105, 'green', 0.0, 0.0, 'badge', 0.007, 'bakelite')
    word.warp(lambda p: p * [1, 0, 1] + np.outer(0.0181 + 0.0028 * np.clip(np.hypot(p[:, 0] / 0.030, p[:, 2] / 0.018), 0, 1) ** 1.5, [0, 1, 0]))
    word.paint('wet', near((0.018, 0.02, 0.0), 0.012))
    cracks = scratched([[(-0.041, 0.004), (-0.034, 0.006), (-0.030, 0.0035)], [(0.036, -0.012), (0.029, -0.013), (0.026, -0.016)]], 0.0008, 'olive').warp(lambda p: p + [0, 0.0202, 0])
    hair = tube(spline([(-0.020, 0.0205, 0.016), (-0.005, 0.0202, 0.010), (0.006, 0.0195, 0.013), (0.018, 0.0206, 0.021), (0.030, 0.0190, 0.024)]), 0.00042, sides=3, step=0.02, angle=40).material('hair', 'hair_black')
    foam = [rings([(q, 0.0), (q * 0.9, q * 0.5), (q * 0.45, q * 0.86), (0, q * 0.95)], 7, ('plaster', 'white'), 80).move(x, 0.0, z) for q, x, z in ((0.0040, 0.043, 0.012), (0.0028, 0.046, 0.005), (0.0022, 0.0415, 0.019), (0.0030, -0.040, -0.017))]
    return Tool(join(s, word, cracks, hair, *[f.wear(bare=0) for f in foam]).wear(bare=0), 0.08, (Grip('key', (-0.028, 0.0195, 0.0), PINCH, '-z'),), lods=(0.5,))


def piece_soap() -> Tool:
    """Dug out with a thumbnail, and it shows."""
    s = lump(0.004, ('bakelite', 'plaster_green', 0.05)).add(slab(0.036, 0.015, 0.024, 0.005)).cut(blob((0.013, 0.020, 0.002), 0.011, 0.009)).cut(blob((-0.020, 0.012, 0.012), 0.009)).shape(190)
    nails = scratched([[(-0.012 + i * 0.005, -0.006), (-0.0105 + i * 0.005, 0.001), (-0.012 + i * 0.005, 0.007)] for i in range(3)], 0.0011, 'olive').move(0, 0.0152, 0)
    return Tool(join(s, nails).paint('dirt', near((0.012, 0.012, 0.0), 0.010) * 0.7).wear(bare=0), 0.01, (Grip('key', (-0.004, 0.0152, 0), PINCH, '-z'),), lods=())


def on_soap() -> Tool:
    """Rubbed over a crack until it gave in. It really does hold petrol."""
    out = np.array([(-0.046, -0.010), (-0.036, -0.017), (-0.010, -0.0155), (0.016, -0.019), (0.040, -0.014), (0.047, -0.006), (0.041, 0.001), (0.049, 0.008), (0.036, 0.0165), (0.012, 0.015), (-0.016, 0.0185), (-0.040, 0.014), (-0.049, 0.006), (-0.042, -0.001)])
    s = _smear(rounded(out, 0.004, 1), ('bakelite', 'plaster_green', 0.05), 5, 0.0046, rough=0.0006).dense(0.013).simplify(0.6)
    # Three fingers went along here.
    s.v[:, 1] *= 0.62 + 0.38 * np.cos(s.v[:, 2] * 2 * np.pi / 0.0115 + s.v[:, 0] * 14)
    crack = scratched([[(-0.060, 0.004), (-0.050, 0.001), (-0.044, 0.003)], [(0.046, 0.0), (0.053, 0.003), (0.062, 0.000)]], 0.0012, 'soot').move(0, 0.0004, 0)
    crumbs = [brick(0.0055, 0.0032, 0.004, 0.0012).turn(y=30 * i).move(x, 0.0, z).material('bakelite', 'plaster_green') for i, (x, z) in enumerate(((0.045, 0.017), (-0.040, 0.022), (0.038, -0.021)))]
    return Tool(join(s, crack, *crumbs).paint('dirt', near((0.02, 0.004, 0.0), 0.018) * 0.55).wear(bare=0), 0.01, lods=(0.5,), props={'on': 'flat'})


# --- gum --------------------------------------------------------------------------------------------------------

def _stick() -> Shape:
    s = brick(0.060, 0.0021, 0.0168, 0.0004).material('foil', 'aluminium')
    band = brick(0.040, 0.0024, 0.0172, 0.0004).move(0, -0.00012, 0).material('paper', 'pink')
    word = printed('LAKLAK', 0.0058, 'red', 0, 0, 'badge', level=0.0024)
    return join(s, band, word).wear(bare=0)


def take_gum() -> Tool:
    """LAKLAK is what storks do with their beaks all day, and what Cengiz does with this."""
    box = brick(0.052, 0.0128, 0.0192, 0.0008, wobble=0).material('paper', 'pink')
    stork = join(limb([(0.0, 0.0140, 0.0040), (0.0022, 0.0140, 0.0004), (0.0004, 0.0140, -0.0026), (0.0030, 0.0140, -0.0052)], [(0.0011, 0.0002)] * 4, 4, ('paper', 'white')), flat([(0.0036, 0.0062), (0.0110, 0.0050), (0.0036, 0.0042)], 'orange', level=0.0141),
                 flat(disc(0.0021, 8), 'white', 0.0036, 0.0054, 0.0142))
    top = join(flat(rect(0.052, 0.0050, 0), 'cream', 0, -0.0062, 0.0130), printed('LAKLAK', 0.0092, 'red', 0.0052, 0.0036, 'badge', level=0.0132), printed('5 SAKIZ', 0.0036, 'red', 0.0052, -0.0063, 'plate', level=0.0132), stork.move(-0.0195, -0.0008, -0.0012))
    face_ = printed('LAKLAK', 0.0076, 'red', 0, 0, 'badge').aim('z', 'y').move(0, 0.0066, 0.0098)
    torn = join(*[flat([(-0.003, -0.002), (0.003, -0.0026), (0.0022, 0.003), (-0.0018, 0.0022)], 'white').aim((1, 0.2, 0), 'y').move(0.0268, 0.0052 + q, z) for q, z in ((0.0, -0.004), (0.003, 0.005))])
    sticks = [brick(0.060, 0.0021, 0.0168, 0).material('foil', 'aluminium').wear(bare=0).move(0.0060 + k, 0.0014 + i * 0.0027, 0) for i, k in enumerate((0.0, 0.004, 0.001))]
    out = _stick().turn(z=4).turn(y=-24).move(0.052, 0.0022, 0.030)
    return Tool(join(box, top, face_, torn, *sticks, out).paint('dirt', near((-0.02, 0.012, 0.0), 0.02) * 0.4).wear(bare=0), 0.02, (Grip('key', (-0.012, 0.0133, 0.0), PINCH, '-z'),), lods=(0.5,))


def piece_gum() -> Tool:
    """Chewed. By whom isn't asked."""
    g = lump(0.003, ('bakelite', 'pink', 0.1)).add(blob((0, 0.0062, 0), 0.0125, 0.0064, 0.0095)).add(blob((0.0075, 0.0060, 0.0035), 0.0075, 0.0052, 0.006)).add(blob((-0.0075, 0.0068, -0.003), 0.007, 0.0055, 0.0065))
    for x, z in ((-0.005, 0.0050), (0.0, 0.0062), (0.005, 0.0056)):
        g.cut(blob((x, 0.0128, z - 0.004), 0.0025, 0.0030, 0.0042), r=0.0012)
    s = g.shape(200)
    string = limb([(0.013, 0.006, 0.004), (0.020, 0.0030, 0.007), (0.027, 0.0012, 0.006)], [0.0022, 0.0009, 0.0015], 5, ('bakelite', 'pink'))
    return Tool(join(s, string).wear(bare=0), 0.003, (Grip('key', (0, 0.0118, 0), PINCH, '-z'),), lods=())


def on_gum() -> Tool:
    """Pressed on with a thumb. If the police ever need the thumb, there it is."""
    s = _smear(_blot(0.0215, 0.0185, 0.17, 20, 4), ('bakelite', 'pink', 0.1), 3, 0.0062, rough=0.0007).dense(0.015).simplify(0.6)
    s.dent((0.001, 0.0066, 0.001), 0.0125, 0.0036, '-y')
    prints = scratched([[(np.cos(a) * r * 0.8 + 0.001, np.sin(a) * r * 1.15 - 0.001) for a in np.linspace(0.3 + r * 30, 3.4 + r * 60, 8)] for r in (0.0022, 0.0042, 0.0062)], 0.0006, 'sour_cherry').move(0, 0.0036, 0)
    prints.v[:, 1] += np.hypot(prints.v[:, 0], prints.v[:, 2]) * 0.16
    strings = [_flow([(np.cos(a) * 0.017, 0.003, np.sin(a) * 0.017), (np.cos(a) * 0.026, 0.0010, np.sin(a) * 0.026), (np.cos(a + 0.1) * long, 0.0008, np.sin(a + 0.1) * long)], [0.0030, 0.0013, 0.0018], ('bakelite', 'pink'), 5, 5) for a, long in ((0.4, 0.034), (2.5, 0.030), (4.4, 0.036))]
    return Tool(join(s, prints, *strings).paint('dirt', near((0, 0.004, 0), 0.012) * 0.5).wear(bare=0), 0.003, lods=(0.5,), props={'on': 'flat'})


# --- tin and clips ------------------------------------------------------------------------------------------------

def _peas(r, seed=1, torn=0.0) -> Shape:
    """The label of SERÇE: a sparrow, which is what the word means, that has stolen a pea."""
    bird = [flat(_blot(0.0085, 0.0062, 0.05, 10, 2), 'brown', -0.004, 0.0525), flat(disc(0.0046, 9), 'brown', 0.0045, 0.0580, 0.0006), flat([(-0.0105, 0.0545), (-0.0205, 0.0600), (-0.0185, 0.0510)], 'walnut', level=0.0005),
            flat([(0.0085, 0.0592), (0.0135, 0.0575), (0.0085, 0.0560)], 'orange', level=0.0008), flat(disc(0.0032, 8), 'green', 0.0155, 0.0570, 0.0009), flat(disc(0.0009, 5), 'ink', 0.0056, 0.0590, 0.0010)]
    return join(paper(0.118, 0.066, 'cream', 0.042, cuts=8, torn=torn, seed=seed), flat(rect(0.112, 0.0225, 0), 'green_dark', 0, 0.0305, 0.0004, step=0.014), printed('SERÇE', 0.0168, 'cream', 0, 0.0308, 'badge', 0.016, level=0.0009),
                printed('BEZELYE', 0.0068, 'green_dark', 0, 0.0142, 'plate', 0.016, level=0.0005), *bird)


def take_tin() -> Tool:
    """Peas, once. The clips came off the last car, which must be said if anybody asks."""
    r = 0.034
    ribs = [q for h in (0.0730,) for q in ((r, h), (r + 0.0012, h + 0.0014), (r, h + 0.0028))]
    can = rings([(0, 0.0024), (r - 0.003, 0.0022), (r - 0.0016, 0.0), (r + 0.0012, 0.0004), (r + 0.0012, 0.0036), (r, 0.0044), *ribs, (r, 0.0808), (r + 0.0013, 0.0815), (r + 0.0013, 0.0845), (r - 0.0008, 0.0848), (r - 0.0016, 0.080), (r - 0.0016, 0.0045), (0, 0.0045)], 16, ('sheet', 'zinc'), 40)
    can.dent((0.020, 0.0855, -0.026), 0.012, 0.0045)
    wrap = label(_peas(r, 5, 0.006), r, lift=0.0007)
    teeth = np.array([(np.cos(a) * q, np.sin(a) * q) for i in range(14) for a, q in ((i * 2 * np.pi / 14, r - 0.0024), ((i + 0.5) * 2 * np.pi / 14, r - 0.0042))])
    lid = join(cut_out(teeth, 0.0011, 0).material('sheet', 'zinc'), rings([(0.018, 0.0012), (0.0195, 0.0018), (0.021, 0.0012)], 18, ('sheet', 'zinc'), 60)).move(0, 0, r - 0.002).turn(x=-112).move(0, 0.0825, -r + 0.0030)
    clip = [clipped(0.0205, 0.0100).turn(y=30).move(0.056, 0.0050, 0.020), clipped(0.0205, 0.0100).turn(x=9, z=5).turn(y=145).move(0.060, 0.0168, 0.0175)]
    body = join(can, wrap, lid, *clip)
    return Tool(body.paint('dirt', patchy(0.03, 0.35, 5) * 0.6).wear(bare=0.4), 0.11, (Grip('bottle', (0.0, 0.043, -r - 0.0006), 'z', 'y'),), lods=(0.5,))


def piece_tin() -> Tool:
    """Cut out with the kitchen scissors of somebody who doesn't know yet."""
    sheet = _sheet(0.080, 0.066, 6, 2, lambda x, z: 0.0165 - 0.0155 * (1 - (x / 0.040) ** 2) + 0.0008 * np.sin(z * 190), 0.0011, ('sheet', 'zinc'), 0.0024, 6)
    wrap = _peas(0.034, 8, 0.012).scale(0.62, 1, 0.80, at=(0, 0, 0)).move(0, 0, 0.034)
    wrap.warp(lambda p: np.column_stack([p[:, 0], 0.0165 - 0.0155 * (1 - (p[:, 0] / 0.040) ** 2) + 0.0014 + 0.0008 * np.sin(p[:, 2] * 190) + p[:, 1], p[:, 2]]))
    return Tool(join(sheet.wear(bare=0.8), wrap).stand(), 0.02, (Grip('key', (0.036, 0.0150, 0.0), PINCH, '-z'),), lods=())


def on_tin() -> Tool:
    """BEZELYE, it says on the exhaust now."""
    a0, a1 = -205, 176
    sheet = _curl(_sheet(0.082, 0.120, 1, 13, lambda x, z: 0.0 * x, 0.0012, ('sheet', 'zinc'), 0.0014, 3), HOSE + 0.0010, HOSE + 0.0030, a0, a1)
    wrap = join(paper(0.050, 0.030, 'cream', 0, cuts=5, torn=0.007, seed=4), flat(rect(0.043, 0.0125, 0), 'green_dark', -0.002, 0.0035, 0.0006, step=0.007), printed('BEZELYE', 0.0074, 'cream', -0.002, 0.0036, 'badge', 0.008, level=0.0007))
    # It is read along the pipe, a little upside down, and scorched at one end.
    wrap = wrap.warp(lambda p: np.column_stack([p[:, 0], np.cos(p[:, 2] / HOSE + 0.45) * (HOSE + 0.0040 + p[:, 1]), np.sin(p[:, 2] / HOSE + 0.45) * (HOSE + 0.0040 + p[:, 1])]))
    wrap.paint('dirt', near((0.024, 0.02, 0.012), 0.018) * 0.9)
    clips = [clipped(HOSE + 0.0036, 0.0100).turn(z=-90).turn(x=a).move(x, 0, 0) for i, (x, a) in enumerate(((-0.0315, 25), (0.0325, 58)))]
    return Tool(join(sheet, *clips, wrap).wear(bare=0.8), 0.06, lods=(0.5,), props={'on': 'hose'})


# --- cardboard ----------------------------------------------------------------------------------------------------

def _board(outline, thick: float, seed=1, height=None) -> Shape:
    s = cut_out(outline, thick, 0).dense(0.030).material('cardboard', 'card')
    if height:
        s.warp(lambda p: p + np.outer(height(p[:, 0], p[:, 2]), [0, 1, 0]))
    return s.project(seed=seed).wear(bare=0)


def _wave(outline, thick: float, step=0.0072, height=None) -> Shape:
    """What one sees in the cut: a zigzag, drawn along the lower edge of a piece (the side towards +z)."""
    x = np.arange(outline[0], outline[1], step / 2)
    p = np.array([(q, (0.22 if i % 2 else 0.78) * thick) for i, q in enumerate(x)])
    line = np.stack([np.column_stack([p[:, 0], p[:, 1] - thick * 0.10, np.full(len(p), outline[2])]), np.column_stack([p[:, 0], p[:, 1] + thick * 0.10, np.full(len(p), outline[2])])])
    s = showing(Shape.grid(line), (0, 0, 1)).project().material('cardboard', 'walnut').wear(bare=0)
    if height:
        s.warp(lambda q: q + np.outer(height(q[:, 0], q[:, 2]), [0, 1, 0]))
    return s


def take_card() -> Tool:
    """From the box of a Leylek refrigerator. FRAGILE, it says, which will be true."""
    out = np.array([(-0.082, -0.054), (0.064, -0.054), (0.070, -0.036), (0.061, -0.022), (0.074, -0.004), (0.068, 0.018), (0.078, 0.032), (0.066, 0.052), (0.030, 0.0565), (0.012, 0.050), (-0.020, 0.058), (-0.050, 0.052), (-0.082, 0.056)])
    lift = lambda x, z: 0.016 * np.clip((x - 0.050) / 0.03, 0, 1) ** 1.5 + 0.0045 * np.clip((-x - 0.030) / 0.05, 0, 1) ** 2
    board = _board(out, 0.0048, 2, lift)
    red = [printed('KIRILIR', 0.0215, 'red', -0.016, 0.017, 'plate', 0.012, 'cardboard', level=0.0002), *[flat([(-0.0045, -0.017), (0.0045, -0.017), (0.0045, 0.002), (0.0115, 0.002), (0.0, 0.0155), (-0.0115, 0.002), (-0.0045, 0.002)], 'red', x, -0.026, 0.0002, 'cardboard') for x in (-0.060, -0.028)],
           printed('LEYLEK', 0.0100, 'sanayi_blue', 0.012, -0.028, 'badge', 0.012, 'cardboard', level=0.0002)]
    ink_ = join(*red).warp(lambda p: p + np.outer(0.0052 + lift(p[:, 0], p[:, 2]), [0, 1, 0]))
    tape = flat(rect(0.017, 0.040, 0), 'beige', -0.0735, 0.012, 0.0004, 'vinyl').warp(lambda p: p + np.outer(0.0050 + lift(p[:, 0], p[:, 2]), [0, 1, 0]))
    crease = scratched([[(0.050, -0.053), (0.052, 0.0), (0.049, 0.054)]], 0.0010, 'walnut').warp(lambda p: p + np.outer(0.0050 + lift(p[:, 0], p[:, 2]), [0, 1, 0]))
    cup = rings([(0.0165, 0.0052), (0.0190, 0.0054), (0.0185, 0.0052)], 16, ('cardboard', 'tea'), 60).move(0.022, 0, -0.030)
    return Tool(join(board, _wave((-0.080, 0.062, 0.0542), 0.0048, height=lift), ink_, tape, crease, cup).wear(bare=0), 0.03, (Grip('lamp', (0.040, 0.0062, 0.0), PINCH, '-x'),), lods=(0.5,))


def piece_card() -> Tool:
    """Drawn round a lid, cut with a knife, and a hole punched with the 13 spanner."""
    outer = np.array([(np.cos(a) * 0.027 * k, np.sin(a) * 0.027 * k) for a, k in zip(np.linspace(0, 2 * np.pi, 15)[:-1], (1, 0.99, 1.04, 0.98, 1, 1.03, 0.97, 1, 1.02, 0.98, 1.0, 1.04, 0.98, 1))])
    s = cut_out(outer, 0.0042, 0, [disc(0.0098, 10)]).material('cardboard', 'card').wear(bare=0)
    pencil = scratched([[(np.cos(a) * 0.0236, np.sin(a) * 0.0236) for a in np.linspace(0.3, 4.6, 14)]], 0.0007, 'grey_dark').move(0, 0.0044, 0)
    letter = printed('IR', 0.0135, 'red', -0.0125, 0.013, 'plate', None, 'cardboard', level=0.0044)
    return Tool(join(s, pencil, letter), 0.005, (Grip('key', (0.018, 0.0043, 0.0), PINCH, '-z'),), points=dict(hole=(0, 0.002, 0)), lods=())


def on_card() -> Tool:
    """Folded three times and hammered into the gap. What rattled doesn't, for now."""
    rng = chance('wad')
    leaves = []
    for i in range(4):
        w, d = 0.046 - i * 0.002 + rng.normal() * 0.001, 0.034 - i * 0.0015
        k = i * 0.0040
        squash = lambda x, z, k=k: (-0.42 * k) * np.clip((0.017 - z) / 0.034, 0, 1) + 0.0018 * np.sin(x * 130 + k * 900) * (z > 0.008)
        leaves.append(_board(rounded(rect(w, d, 0), 0.002, 1), 0.0036, i, squash).move(rng.normal() * 0.001, k, rng.normal() * 0.0008))
        leaves.append(_wave((-w / 2, w / 2, d / 2 + 0.0002), 0.0036, 0.0066, squash).move(0, k, 0))
    fold = [cut_out([(0, -0.016), (0.0045, -0.013), (0.0045, 0.013), (0, 0.016)], 0.0072, 0.001).move(0.0212, q, 0).material('cardboard', 'card') for q in (0.0004, 0.0078)]
    letter = printed('KIR', 0.0165, 'red', -0.002, -0.001, 'plate', 0.012, 'cardboard', level=0.0).warp(lambda p: p + np.outer(0.0166 - 0.42 * 0.012 * np.clip((0.017 - p[:, 2]) / 0.034, 0, 1) + 0.0018 * np.sin(p[:, 0] * 130 + 0.012 * 900) * (p[:, 2] > 0.008), [0, 1, 0]))
    return Tool(join(*leaves, *fold, letter).paint('dirt', patchy(0.02, 0.42, 3) * 0.5).wear(bare=0), 0.01, lods=(0.5,), props={'on': 'gap', 'tall': 0.016})


# --- foil -------------------------------------------------------------------------------------------------------

def take_foil() -> Tool:
    """AYIŞIĞI, moonlight. It was for the börek."""
    w, h, d = 0.160, 0.038, 0.040
    box = brick(w, h, d, 0.0012, (4, 1, 1), wobble=0.0008, seed=6).material('cardboard', 'navy')
    a = np.linspace(0.6, 5.4, 12)
    moon = np.concatenate([np.stack([np.cos(a) * 0.0115, np.sin(a) * 0.0115], 1), np.stack([np.cos(a[::-1]) * 0.0088 + 0.0040, np.sin(a[::-1]) * 0.0088], 1)[1:-1]])
    front = join(flat(moon, 'yellow', -0.055, 0.0005), printed('ALÜMİNYUM FOLYO  10 m', 0.0052, 'yellow', 0.018, -0.0095, 'plate')).aim('z', 'y').move(0, h / 2, d / 2 + 0.0001)
    teeth = np.array([q for i in range(14) for q in ((-0.076 + i * 0.01086, -0.0022), (-0.0706 + i * 0.01086, 0.0024))] + [(0.076, -0.0022), (0.076, -0.006), (-0.076, -0.006)])
    saw = face(teeth).aim('z', 'y').move(0, 0.0065, d / 2 + 0.0006).material('steel', 'zinc')
    wave = lambda x, z: 0.0022 * np.sin(x * 62 + z * 40) + 0.0014 * np.sin(x * 151 + 1)
    sheet = _sheet(0.146, 0.074, 9, 4, wave, 0.0006, ('foil', 'aluminium'), 0.009, 5, 24).crumple(0.0009, 0.014, 2)
    sheet = sheet.move(0, 0.0, 0.037)
    sheet.warp(lambda p: np.column_stack([p[:, 0], h + 0.0014 + p[:, 1] - np.clip(p[:, 2] - 0.012, 0, 1) ** 1.35 * 1.55, p[:, 2] + 0.0045]))
    sheet.v[:, 1] = np.maximum(sheet.v[:, 1], 0.0010)
    flap = _sheet(0.158, 0.034, 3, 2, lambda x, z: 0.018 * ((0.017 - z) / 0.034) ** 1.2, 0.0014, ('cardboard', 'navy'), 0.0015, 7).move(0, h + 0.0045, -0.001)
    title = printed('AYIŞIĞI', 0.0165, 'cream', 0.012, 0.001, 'badge', 0.02).warp(lambda p: p + np.outer(h + 0.0064 + 0.018 * np.clip((0.017 - p[:, 2]) / 0.034, 0, 1) ** 1.2, [0, 1, 0]))
    disc_ = flat(moon * 0.85, 'yellow', -0.055, 0.001, 0.0).warp(lambda p: p + np.outer(h + 0.0064 + 0.018 * np.clip((0.017 - p[:, 2]) / 0.034, 0, 1) ** 1.2, [0, 1, 0]))
    return Tool(join(box, front, saw, sheet, flap, title, disc_).wear(bare=0.15), 0.14, (Grip('lamp', (0.055, h + 0.012, -0.004), PINCH, '-x'),), lods=(0.5,))


def piece_foil() -> Tool:
    s = _sheet(0.098, 0.074, 9, 7, lambda x, z: 0.0050 + 0.0065 * np.abs(np.sin(x * 48 + z * 30)) * 0.6 + 0.006 * (np.abs(x) / 0.049) ** 3, 0.0006, ('foil', 'aluminium'), 0.009, 8, 20).crumple(0.0022, 0.016, 4)
    return Tool(s.stand().wear(bare=0), 0.002, (Grip('key', (0.040, float(s.high[1]) - 0.004, 0.0), PINCH, '-z'),), lods=())


def on_foil() -> Tool:
    s = _sleeve([(0.0012, -0.037), (0.0036, -0.032), (0.0024, -0.024), (0.0042, -0.016), (0.0030, -0.008), (0.0046, 0.0), (0.0028, 0.008), (0.0044, 0.017), (0.0026, 0.025), (0.0038, 0.032), (0.0010, 0.037)], ('foil', 'aluminium'), 14, 0.0011, 6, 18).crumple(0.0016, 0.011, 3)
    s.smooth(18)
    ear = _sheet(0.050, 0.016, 7, 2, lambda x, z: 0.0010 * np.sin(x * 300), 0.0007, ('foil', 'aluminium'), 0.003, 9, 18).crumple(0.0014, 0.010, 5).turn(x=-68).move(0.004, HOSE + 0.0085, 0.006)
    return Tool(join(s, ear).paint('dirt', patchy(0.02, 0.32, 3) * 0.5).wear(bare=0), 0.005, lods=(0.5,), props={'on': 'hose'})


# --- egg --------------------------------------------------------------------------------------------------------

def _shell():
    t = np.linspace(-1, 1, 11)
    return [(0.0226 * np.sqrt(max(0.0, 1 - q * q)) * (1 - 0.16 * q), 0.029 * (1 + q)) for q in t]


def take_egg() -> Tool:
    """Kıymet's hens lay for the whole street. The date is hers; the box has lost its other five."""
    shell = rings(_shell(), 16, ('porcelain', 'beige'), 80, 0).wear(bare=0)
    stamp = label(join(printed('24 EKİM', 0.0056, 'sour_cherry', 0, 0.033, 'brush', None, 'porcelain'), printed('KIYMET', 0.0044, 'sour_cherry', 0, 0.0255, 'brush', None, 'porcelain')), lambda y: np.interp(y, [q[1] for q in _shell()], [q[0] for q in _shell()]), lift=0.0002)
    speck = [face(disc(0.0007, 5)).aim((np.cos(a), 0.1, np.sin(a))).move(np.cos(a) * 0.0224, h, np.sin(a) * 0.0224).material('porcelain', 'brown') for a, h in ((0.3, 0.030), (0.9, 0.026), (2.4, 0.031), (3.9, 0.027), (5.0, 0.0285))]
    egg = join(shell, stamp, *speck).turn(z=-9, x=6).move(0.001, 0.0062, 0)
    # One cell torn off a grey box: four sides that lean out and a corner post that the paper pulled along.
    a = np.linspace(0, 2 * np.pi, 17)[:-1]
    square = lambda r, k: np.stack([np.cos(a) * r * (1 + k * np.cos(4 * a + np.pi)), np.sin(a) * r * (1 + k * np.cos(4 * a + np.pi))], 1)
    torn = chance('cell').uniform(-0.004, 0.0030, 16)
    rows = [(0.0145, 0.0, 0.05, 0), (0.0235, 0.0145, 0.09, 0), (0.0295, 0.0235, 0.13, 1), (0.0272, 0.0242, 0.13, 1), (0.0218, 0.0148, 0.09, 0), (0.0125, 0.0024, 0.05, 0)]
    grid = np.array([np.column_stack([square(r, k)[:, 0], np.full(16, h) + torn * up, square(r, k)[:, 1]]) for r, h, k, up in rows])
    cell = Shape.grid(grid, False, True)
    if ((cell.face_centres()[:16] - [0, 0.007, 0]) * cell.face_vectors()[:16]).sum() < 0:
        cell._turn_inside_out()
    floors = [showing(face(square(q, k)).move(0, h, 0), (0, s, 0)) for q, h, k, s in ((0.0145, 0.0, 0.05, -1), (0.0125, 0.0024, 0.05, 1))]
    cell = join(cell, *floors).smooth(55).project().material('cardboard', 'grey_warm')
    return Tool(join(egg, cell).wear(bare=0), 0.07, (Grip('key', (0.004, 0.0635, 0.0), PINCH, '-z'),), lods=(0.5,))


def piece_egg() -> Tool:
    """Into the radiator with it. The hot water does the rest, and so does the smell."""
    profile = [q for q in _shell() if q[1] < 0.031]
    teeth = np.tile([0.0, 0.0036, 0.0010, 0.0050], 4)
    p = np.array([[(np.cos(a) * r, h + (teeth[i] if j == len(profile) - 1 else 0), np.sin(a) * r) for i, a in enumerate(np.linspace(0, 2 * np.pi, 17)[:-1])] for j, (r, h) in enumerate(profile) if r > 1e-4])
    shell = Shape.grid(p, False, True)
    if ((shell.face_centres() - [0, 0.03, 0]) * shell.face_vectors()).sum() < 0:
        shell._turn_inside_out()
    shell.thicken(0.0009).smooth(70).project().material('porcelain', 'beige')
    white = rings([(0.0205, 0.0215), (0.0150, 0.0226), (0, 0.0228)], 14, ('lens', 'cream'), 80)
    yolk = rings([(0.0138, 0.0205), (0.0132, 0.0265), (0.0092, 0.0305), (0.0045, 0.0322), (0, 0.0326)], 14, ('lens', 'orange'), 80)
    half = join(shell, white, yolk).turn(z=14).move(0, 0.0012, 0)
    drip = _flow([(-0.0150, 0.0275, 0.008), (-0.0215, 0.0270, 0.010), (-0.0245, 0.015, 0.0115), (-0.0250, 0.006, 0.012), (-0.0275, 0.0012, 0.013), (-0.034, 0.0006, 0.015)], [(0.0045, 0.0016), 0.0026, 0.0016, 0.0018, (0.0042, 0.0014), (0.0012, 0.0006)], ('lens', 'cream'), 6, 9)
    return Tool(join(half, drip).wear(bare=0), 0.05, (Grip('key', (0.0205, 0.0245, 0.0), '-x', 'y'),), lods=())


def on_egg() -> Tool:
    """Fried on. The yolk has found the crack, as promised."""
    white = _smear(_blot(0.036, 0.024, 0.22, 24, 7), ('porcelain', 'cream'), 6, 0.0032, rough=0.0011)
    white.v[:, 1] += 0.0011 * (np.hypot(white.v[:, 0] / 0.036, white.v[:, 2] / 0.024) > 0.9)
    white.paint('dirt', lambda p, n: 0.75 * np.clip((np.hypot(p[:, 0] / 0.036, p[:, 2] / 0.024) - 0.80) / 0.2, 0, 1))
    yolk = _smear(_blot(0.0118, 0.0105, 0.07, 14, 3), ('lens', 'orange'), 4, 0.0066, rough=0.0003).move(-0.006, 0.0020, 0.002)
    run = _flow([(0.004, 0.0044, 0.002), (0.014, 0.0046, 0.0036), (0.024, 0.0042, 0.0010), (0.031, 0.0036, 0.0028)], [(0.0042, 0.0014), (0.0028, 0.0013), (0.0024, 0.0011), (0.0010, 0.0008)], ('lens', 'orange'), 6, 7)
    chips = [face([(-0.004, -0.002), (0.003, -0.003), (0.004, 0.0025), (-0.002, 0.003)]).turn(y=q * 50).move(x, 0.0050, z).thicken(0.0008).material('porcelain', 'beige') for q, x, z in ((1, 0.015, -0.010), (3, -0.022, 0.009))]
    return Tool(join(white, yolk, run, *chips).wear(bare=0), 0.02, lods=(0.5,), props={'on': 'flat'})


# --- putty -----------------------------------------------------------------------------------------------------

def take_putty() -> Tool:
    """İNATÇI, the stubborn one. A and B get on with each other for four minutes and then never again."""
    card = cut_out(rounded([(-0.043, -0.036), (0.043, -0.036), (0.043, 0.059), (-0.043, 0.059)], 0.005, 1), 0.0014, 0, [disc(0.0042, 8) + [0, 0.0515]]).material('cardboard', 'mustard').wear(bare=0)
    print_ = join(flat(rect(0.082, 0.0215, 0), 'red', 0, 0.0365, 0.0016), printed('İNATÇI', 0.0165, 'cream', 0, 0.0360, 'badge', level=0.0019), printed('2 BİLEŞENLİ MACUN', 0.0046, 'ink', 0, 0.0195, 'plate', level=0.0016), printed('A', 0.0100, 'ink', -0.0335, -0.020, 'plate', level=0.0016), printed('B', 0.0100, 'ink', 0.0335, -0.020, 'plate', level=0.0016))

    def stick(x, long, colour, cut):
        r = 0.0098
        s = rings([(0, 0), (r * 0.82, 0.0), (r, 0.0022), (r, long - 0.0026), (r * 0.86, long), (0, long - (0.002 if cut else 0))], 12, ('plaster', colour), 50, 0.0005, 3).turn(x=-90).scale(1, 0.92, 1)
        s.v[:, 1] = np.maximum(s.v[:, 1], -r * 0.78)
        return s.move(x, r * 0.78 + 0.0014, 0.0535)
    a, b = stick(-0.0135, 0.050, 'grey_warm', False), stick(0.0125, 0.034, 'turquoise', True)
    a.dent((-0.0135, 0.018, 0.012), 0.008, 0.0028, '-y')
    b.dent((0.0165, 0.017, 0.022), 0.007, 0.0026, '-y')
    skins = [cut_out(rounded([(x - 0.0118, -0.0340), (x + 0.0118, -0.0340), (x + 0.0118, -0.0010), (x - 0.0118, -0.0010)], 0.004, 1), 0.0009, 0).move(0, 0.0014, 0).material('paper', 'cream') for x in (-0.0135, 0.0125)]
    peel = _sheet(0.0225, 0.020, 2, 4, lambda x, z: 0.0012 + 0.014 * np.clip((0.010 - z) / 0.020, 0, 1) ** 1.4, 0.0007, ('paper', 'cream'), 0.002, 3).move(0.0125, 0.0165, 0.0135)
    return Tool(join(card, print_, *skins, a, b, peel).paint('dirt', near((0.014, 0.018, 0.02), 0.012) * 0.7).wear(bare=0), 0.09, (Grip('lamp', (0.032, 0.0030, 0.002), PINCH, '-x'),), lods=(0.5,))


def piece_putty() -> Tool:
    """Kneaded, but not enough: one can still see who is A and who is B."""
    g = lump(0.005, ('plaster', 'grey_warm')).add(blob((0, 0.013, 0), 0.0195, 0.0130, 0.0165)).add(blob((0.0115, 0.0110, 0.004), 0.011, 0.0100, 0.010))
    for x, z, r in ((-0.007, 0.004, 0.0085), (0.007, -0.003, 0.0080), (0.0, 0.0125, 0.007)):
        g.cut(blob((x, 0.0295, z), r, 0.0075, r * 1.2), r=0.003)
    s = g.shape(240)
    s.dense(0.0095).simplify(0.38)
    s.material('plaster', 'turquoise', where=lambda p, n: np.sin((p[:, 0] * 0.8 + p[:, 1] * 1.3 + 0.006 * noise(p, 0.012, 3, 2)) * 480) > 0.35)
    return Tool(s.wear(bare=0), 0.03, (Grip('key', (0.002, 0.0235, 0.0), PINCH, '-z'),), lods=())


def on_putty() -> Tool:
    """A collar with four fingers in it. They are Cengiz's; one can tell by the ring finger."""
    s = _sleeve([(0.0006, -0.032), (0.0046, -0.0285), (0.0082, -0.021), (0.0098, -0.0125), (0.0104, -0.004), (0.0104, 0.0045), (0.0098, 0.0125), (0.0082, 0.0205), (0.0046, 0.028), (0.0006, 0.032)], ('plaster', 'grey_warm'), 16, 0.0009, 9, 75, ragged=0.07)
    q = np.radians(64)
    for i, x in enumerate((-0.0205, -0.0070, 0.0070, 0.0205)):
        s.dent((x, np.sin(q) * (HOSE + 0.010), np.cos(q) * (HOSE + 0.010)), 0.0125, 0.0072 - 0.0012 * (i in (0, 3)), (0, -np.sin(q), -np.cos(q)))
    s.dense(0.0085).simplify(0.38)
    s.material('plaster', 'turquoise', where=lambda p, n: np.sin((p[:, 0] * 0.9 + np.arctan2(p[:, 2], p[:, 1]) * 0.006 + 0.007 * noise(p, 0.013, 3, 2)) * 400) > 0.72)
    return Tool(s.paint('dirt', patchy(0.016, 0.4, 4) * 0.6).wear(bare=0), 0.05, lods=(0.5,), props={'on': 'hose'})


# --- Engine Molasses ---------------------------------------------------------------------------------------------------

def take_honey() -> Tool:
    """MOTOR PEKMEZİ. Grapes, boiled down until nothing could harm them any more. The engine thanks you, says the label."""
    rows = [(0.0, 0.0016), (0.030, 0.0), (0.0345, 0.0016), (0.0365, 0.006), (0.0368, 0.060), (0.0352, 0.068), (0.0285, 0.0765), (0.0265, 0.080), (0.0265, 0.084)]
    jar = rings([*rows, (0, 0.084)], 16, ('porcelain', 'walnut', 0.35), 55)
    lid = rings([(0.0285, 0.0805), (0.0300, 0.0815), (0.0300, 0.0945), (0.0285, 0.0962), (0, 0.0958)], 16, ('enamel', 'mustard'), 42)
    ribs = [face(rect(0.0016, 0.0100, 0)).aim('z', 'y').move(0, 0.0880, 0.0302).turn(y=q).material('enamel', 'mustard') for q in range(0, 360, 60)]
    r = 0.0369
    grapes = [flat(disc(0.0041, 8), 'purple', -0.0195 + x, 0.0490 + y, 0.0005 + 0.0001 * i) for i, (x, y) in enumerate(((0, 0), (0.0062, 0.0004), (0.0122, 0), (0.0030, -0.0056), (0.0092, -0.0056), (0.0061, -0.0110)))]
    a = np.linspace(0, 2 * np.pi, 8)[:-1] + 0.2
    cog = np.concatenate([[(np.cos(q) * 0.0100, np.sin(q) * 0.0100), (np.cos(q + 0.22) * 0.0100, np.sin(q + 0.22) * 0.0100), (np.cos(q + 0.33) * 0.0075, np.sin(q + 0.33) * 0.0075), (np.cos(q + 0.68) * 0.0075, np.sin(q + 0.68) * 0.0075)] for q in a])
    front = label(join(paper(0.086, 0.050, 'cream', 0.034, cuts=8, torn=0.002, seed=3), flat(cog, 'charcoal', 0.0165, 0.0465, 0.0005), flat(disc(0.0035, 8), 'cream', 0.0165, 0.0465, 0.0008), *grapes,
                       printed('MOTOR', 0.0094, 'red', 0, 0.0300, 'badge', 0.010), printed('PEKMEZİ', 0.0094, 'sour_cherry', 0, 0.0190, 'badge', 0.010), printed('MOTORUNUZ TEŞEKKÜR EDER', 0.0030, 'ink', 0, 0.0118, 'plate', 0.012)), r, lift=0.0005)
    run = [_flow([(np.cos(q) * 0.0300, 0.0800, np.sin(q) * 0.0300), (np.cos(q) * 0.0368, 0.0650, np.sin(q) * 0.0368), (np.cos(q) * 0.0377, 0.045, np.sin(q) * 0.0377), (np.cos(q) * 0.0377, low, np.sin(q) * 0.0377)], [0.0014, 0.0019, 0.0021, 0.0034], ('lens', 'walnut'), 5, 6) for q, low in ((0.55, 0.018), (0.80, 0.036))]
    foot = rings([(0.0415, 0.0), (0.0400, 0.0016), (0.0360, 0.0020)], 16, ('lens', 'walnut'), 80, 0.0012, 4)
    return Tool(join(jar, lid, *ribs, front, *run, foot).wear(bare=0.3), 0.42, (Grip('bottle', (-r - 0.0004, 0.026, 0.0), 'x', 'y'),), lods=(0.5,))


def piece_honey() -> Tool:
    """The lid, full. It comes off its edge in one long thought."""
    lid = rings([(0.0285, 0.0), (0.0300, 0.0012), (0.0300, 0.0142), (0.0288, 0.0155), (0.0276, 0.0145), (0.0276, 0.0020), (0, 0.0020)], 20, ('enamel', 'mustard'), 42)
    under = rings([(0, 0.0), (0.0285, 0.0)], 20, ('enamel', 'mustard'))
    a = np.linspace(0, 2 * np.pi, 21)[:-1]
    full = showing(Shape.from_faces(np.vstack([np.column_stack([np.cos(a) * 0.0277, np.full(20, 0.0128), np.sin(a) * 0.0277]), np.column_stack([np.cos(a) * 0.0170, np.full(20, 0.0146), np.sin(a) * 0.0170]), [[0, 0.0150, 0]]]),
                                    [np.array([i, (i + 1) % 20, 20 + (i + 1) % 20, 20 + i]) for i in range(20)] + [np.array([20 + i, 20 + (i + 1) % 20, 40]) for i in range(20)]), (0, 1, 0)).smooth(80).project().material('lens', 'walnut')
    drip = _flow([(0.020, 0.0144, 0.009), (0.0275, 0.0166, 0.0124), (0.0316, 0.0125, 0.0142), (0.0322, 0.0060, 0.0145), (0.0340, 0.0014, 0.0153), (0.0420, 0.0006, 0.0190)], [(0.0062, 0.0010), (0.0050, 0.0018), 0.0026, 0.0022, (0.0050, 0.0018), (0.0014, 0.0006)], ('lens', 'walnut'), 6, 9)
    return Tool(join(lid, under, full, drip).wear(bare=0.4), 0.04, (Grip('tea', (0.0, 0.0155, 0.0), PINCH, 'x'),), lods=())


def on_honey() -> Tool:
    """It never dries. That is its strength, and also what is wrong with it."""
    s = _sleeve([(0.0004, -0.036), (0.0026, -0.031), (0.0036, -0.018), (0.0040, 0.0), (0.0034, 0.017), (0.0024, 0.029), (0.0004, 0.036)], ('lens', 'walnut'), 14, 0.0008, 4, 80, ragged=0.12)
    low = np.clip(-s.v[:, 1] / HOSE, 0, 1)
    s.v[:, 1] -= low ** 2 * 0.0045 * np.clip(1 - (s.v[:, 0] / 0.036) ** 2, 0, 1)
    drops = [_flow([(x, -HOSE - 0.0040, 0.0), (x, -HOSE - 0.0090, 0.0004), (x + 0.0004, -HOSE - 0.0095 - long * 0.7, 0.0), (x + 0.0004, -HOSE - 0.0110 - long, 0.0), (x + 0.0004, -HOSE - 0.0150 - long, 0.0)], [0.0066, 0.0024, 0.0013, 0.0034, 0.0012], ('lens', 'walnut'), 5, 7) for x, long in ((-0.017, 0.009), (0.003, 0.026), (0.020, 0.004))]
    return Tool(join(s, *drops).wear(bare=0), 0.02, lods=(0.5,), props={'on': 'hose'})
