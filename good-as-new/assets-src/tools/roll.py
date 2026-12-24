"""The spanners, and the canvas roll they live in. Eight sizes, eight lives: no two are worn alike."""
import numpy as np

from lib import Pack, Shape, chance, join, near, noise, patchy, path, plate, spline, star, sweep
from lib.curves import disc, rounded
from lib.lean import cut_out, face, ink, showing
from tools.common import Grip, Tool, digits, lay, scratched


SIZES = (8, 10, 11, 12, 13, 14, 17, 19)
FLATS = 1.33 / 1000              # bolts here are a third too big, and so is what fits them


def long_of(size: int) -> float:
    return 0.085 + size * 0.0095


def spanner(size: int) -> Tool:
    """A ring at +x, a jaw at -x, a waist with a groove to save iron."""
    f, long = size * FLATS, long_of(size)
    ring, head = f * 0.5 + 0.0042 + size * 0.00016, f * 0.98
    tall = 0.0072 + size * 0.00028
    w, h = 0.0052 + size * 0.00031, tall * 0.34
    x0, x1 = -long / 2 + head * 0.98, long / 2 - ring
    rise = 0.0045
    middle = tall / 2
    way = {12: 0.0075, 14: -0.003}.get(size, 0.0012)                      # the 12 was bent by somebody proud
    line = spline([(x0 + head * 0.5, middle, 0), (x0 + long * 0.22, middle, way * 0.6), (0, middle, way), (x1 - long * 0.2, middle + rise * 0.3, way * 0.7),
                   (x1 - ring * 0.6, middle + rise, 0)])
    g = 0.42 if size != 10 else 0.97                                       # the 10 is of another make, without a groove
    cut = np.array([(w, -h * 0.7), (w, h * 0.7), (w * 0.8, h), (w * 0.58, h), (w * 0.5, h * g), (-w * 0.5, h * g), (-w * 0.58, h), (-w * 0.8, h),
                    (-w, h * 0.7), (-w, -h * 0.7), (-w * 0.8, -h), (w * 0.8, -h)])
    shaft = sweep(cut, line, up='y', step=long / 4, angle=34, size=lambda t: (1 + 0.55 * abs(2 * t - 1) ** 5, 1), edge=0).smooth(32)
    eye = cut_out(disc(ring, 16), tall, tall * 0.2, [star(f * 0.5 * 1.12, f * 0.5, 12)]).smooth(40)
    eye.move(0, -tall / 2, 0).turn(z=9).move(x1, middle + rise, 0)
    q, c = f / 2, 0.0014
    half = [(q * 0.62, -f * 0.42), (q, -f * 0.12), (q, head * 0.92), (q * 1.22, head * 1.0), (head * 0.98, head * 0.52), (head * 1.0, -head * 0.12),
            (head * 0.7, -head * 0.78), (w * 1.25, -head * 1.1)]
    jaw = np.array([*half, *[(-x, y) for x, y in half[::-1]]])
    mouth = cut_out(rounded(jaw, [0, 0, c * 0.6, c, c * 5, c * 6, c * 6, 0] + [0, c * 6, c * 6, c * 5, c, c * 0.6, 0, 0], 1), tall, tall * 0.2).smooth(40)
    mouth.turn(y=90 + 15).move(x0, 0, 0)
    metal = {8: ('chrome', 'steel'), 10: ('chrome', 'chrome'), 11: ('steel', 'zinc'), 12: ('steel', 'steel'), 13: ('steel', 'steel'), 14: ('chrome', 'steel'),
             17: ('steel', 'iron'), 19: ('cast', 'iron')}[size]
    body = join(shaft, eye, mouth).material(*metal)
    if size in (17, 19):                                                   # black from the forge, bright where it works
        body.material('steel', 'steel', where=lambda p, n: (p[:, 0] > x1 - ring * 0.7) | (p[:, 0] < x0 + head * 0.55))
    body = body.dense(0.024) if size in (11, 17) else body
    if size == 11:                                                         # nobody ever needs the 11, so it lay in the wet
        body.material('rust', 'rust', where=lambda p, n: noise(p, 0.03, 4, 2) + 0.9 * np.exp(-((p[:, 0] - 0.05) / 0.03) ** 2) > 0.42)
    if size == 17:                                                         # has been a hammer, on both cheeks
        for a in (-0.9, 0.1, 0.55):
            body.dent((x1 + np.cos(a) * ring, middle + rise, np.sin(a) * ring), 0.008, 0.0016, (-np.cos(a), 0, -np.sin(a)))
    grip = {8: 0.15, 10: 0.1, 11: 0.05, 12: 0.45, 13: 1.0, 14: 0.75, 17: 0.55, 19: 0.4}[size]
    body.paint('bare', near((x1 * 0.35, middle, 0), long * 0.33) * patchy(0.02, 0.62, size) * grip)
    body.paint('dirt', near((x0 * 0.4, middle, 0), long * 0.2) * patchy(0.012, 0.6, size + 3) * 0.7)
    body.wear(bare=0.5 + grip, dirt=1.0)
    top = middle + h * g + 0.00015
    stamp = digits(str(size), 0.0092).move(x1 - long * 0.27, top + rise * 0.22, way * 0.5)
    extra = [stamp]
    # The dab of shutter blue says whose they are. Some have been worn down to a memory of it.
    if size != 10:
        at, wide = {8: (0.0, 0.016), 11: (-0.1, 0.02), 12: (0.06, 0.017), 13: (-0.02, 0.012), 14: (0.05, 0.019), 17: (-0.08, 0.024), 19: (0.02, 0.022)}[size]
        band = sweep(cut * 1.045, line.part(0.42 + at, 0.42 + at + wide / long), up='y', step=0.03, edge=0).smooth(32).dense(0.009)
        extra.append(band.material('paint', 'sanayi_blue').paint('bare', patchy(0.006, 0.3 + grip * 0.3, size)).wear(bare=1.6))
    if size == 13:                                                          # the one that is always in the hand
        extra.append(scratched([[(0.0, 0.0), (0.0, 0.006)], [(0.0025, 0.006), (0.0045, 0.0), (0.0065, 0.006)]]).move(x0 + long * 0.27, top + 0.0001, way * 0.4))
    kg = round(0.02 + (size / 19) ** 2.2 * 0.24, 3)
    rolled = Grip('spanner', (x1 - long * 0.42 - 0.01, middle + h, way * 0.8))
    return Tool(join(body, *extra), kg, (rolled,), points=dict(ring=(x1, middle + rise, 0), jaw=(x0, middle, 0), flats=round(f, 5), size=size))


# --- the roll -------------------------------------------------------------------------------------------------

DEEP, MOUTH, FOOT = 0.335, 0.002, 0.152       # the canvas from front to back; where pockets open and where they end
CUT = -0.076                                  # there was a flap once. It is in the seat of a minibus now, and the heads look out


def pockets() -> list[tuple]:
    """(size, middle, half its width, is it empty). Whoever lost the 10 once too often bought a second one."""
    row, x = [], 0.0
    for size in (8, 10, 0, 11, 12, 13, 14, 17, 19):
        half = 0.0125 + (size or 10) * FLATS * 0.56
        row.append((size, x + half, half, size == 0))
        x += 2 * half
    return [(s, m - x / 2, h, e) for s, m, h, e in row]


def foot_of(size: int) -> float:
    """Where the end of a spanner lies in its pocket. Short ones have a seam across, or nobody would ever see them again."""
    return FOOT - 0.013 - max(0.0, 0.236 - long_of(size)) * 0.72


def bulge(p: np.ndarray) -> np.ndarray:
    """How high the front of the pockets lies over what is inside."""
    out = np.full(len(p), 0.0052)
    for size, m, half, empty in pockets():
        d, z = np.abs(p[:, 0] - m), p[:, 2]
        if empty:                                                          # it still remembers one
            up = 0.0068 * np.clip(1 - (d / (half * 0.85)) ** 2, 0, 1) * np.clip(1.25 - (z - MOUTH) / 0.07, 0.12, 1)
        else:
            long, ring = long_of(size), size * FLATS * 0.5 + 0.0046
            centre = foot_of(size) - ring
            wide = np.maximum(0.0085, np.sqrt(np.maximum((ring + 0.003) ** 2 - (z - centre) ** 2, 0)))
            wide = np.where(size == 12, np.maximum(wide, 0.013), wide)     # it is bent
            tall = 0.0085 + size * 0.00032 + 0.0062 * np.clip((z - centre + long * 0.3) / (long * 0.3), 0, 1)
            tall = tall * np.clip((FOOT - 0.002 - z) / 0.012, 0, 1) * np.where(z > centre, np.clip((centre + ring + 0.014 - z) / 0.012, 0.25, 1), 1)
            up = tall * np.clip(1 - (d - wide) / (half - wide + 1e-4), 0, 1) ** 0.6
        out = np.maximum(out, 0.0052 + up)
    return out + 0.0008 * noise(p * [1, 0, 1], 0.03, 5, 2) + 0.004 * np.clip((MOUTH + 0.012 - p[:, 2]) / 0.012, 0, 1) ** 2


def canvas(pack: Pack, x=0.0, z=0.0) -> None:
    row = pockets()
    left, right = row[0][1] - row[0][2] - 0.012, row[-1][1] + row[-1][2] + 0.006
    rng = chance('roll')
    base = plate(rounded([(left, -DEEP / 2 + 0.002), (right + 0.03, -DEEP / 2), (right + 0.03, -CUT - 0.002), (left, -CUT + 0.003)], [0.012, 0, 0, 0.006]), 0.003,
                 edge=0.001, step=0.03)
    base.warp(lambda p: p + np.outer(0.0016 * np.clip(noise(p * [1, 0, 1], 0.09, 3, 2), 0, 1) + 0.013 * np.clip((left + 0.05 - p[:, 0]) / 0.05, 0, 1) ** 2, [0, 1, 0]))
    # The end that never lies flat any more, because it has been rolled up every evening.
    a = np.linspace(0, 2.6 * 2 * np.pi, 23)
    r = 0.0245 - 0.0165 * a / a[-1]
    curl = np.stack([right + 0.03 + np.sin(a) * r, 0.0265 - np.cos(a) * r], 1)
    depth = np.linspace(CUT + 0.002, DEEP / 2, 5)
    spiral = Shape.grid(np.stack([np.column_stack([curl[:, 0] + 0.002 * np.sin(d * 21), curl[:, 1], np.full(len(a), d)]) for d in depth]))
    spiral = spiral.smooth(70).project().thicken(0.0024)
    # The front of the pockets, one piece of cloth over everything.
    xs = np.unique(np.concatenate([np.linspace(m - h, m + h, 7) for _, m, h, _ in row]).round(6))
    zs = np.array([MOUTH - 0.0002, MOUTH + 0.005, MOUTH + 0.018, 0.05, 0.08, 0.106, 0.124, 0.138, 0.147, FOOT])
    X, Z = np.meshgrid(xs, zs)
    p = np.stack([X, 0 * X, Z], -1)
    p[..., 1] = bulge(p.reshape(-1, 3)).reshape(X.shape)
    p[-1, :, 1] = 0.003
    front = Shape.grid(p)
    front = showing(front, (0, 1, 0)).smooth(70).project()
    cloth = join(base, spiral, front).material('weave', 'olive')
    cloth.uv *= 2                                                          # canvas, not matting
    oil = patchy(0.05, 0.42, 7) * 0.85
    cloth.paint('wet', oil * 0.7).paint('dirt', oil + near((row[5][1], 0.01, MOUTH), 0.06) * 0.8)

    hem = []
    for i, (size, m, h, empty) in enumerate(row):
        for x_ in ((m + h,) if i < len(row) - 1 else (m + h, row[0][1] - row[0][2])):
            count = 11
            for k in range(count):                                         # stitched by Melek on a machine with a limp
                z_ = MOUTH + 0.006 + (FOOT - MOUTH - 0.012) * (k + 0.5) / count + rng.normal() * 0.0008
                q = np.array([(-0.0009, -0.0034), (0.0009, -0.0034), (0.0011, 0.0034), (-0.0009, 0.0034)])
                s = face(q).turn(y=rng.normal() * 7)
                at = np.array([[x_, 0, z_]])
                hem.append(s.move(x_, float(bulge(at)[0]) + 0.0007, z_).material('weave', 'wool_cream'))
        words = str(size) if not empty else '10'
        for text_, tall, z_ in ((words, 0.0125, MOUTH + 0.019), *((('YEDEK', 0.0048, MOUTH + 0.034),) if empty else ())):
            word = ink(text_, tall, 'brush', fine=0.3).turn(y=rng.normal() * 3).move(m + rng.normal() * 0.001, 0, z_).dense(0.011)
            word.warp(lambda p: p * [1, 0, 1] + np.outer(bulge(p) + 0.0016, [0, 1, 0]))
            hem.append(word.material('paint', 'wool_cream').paint('dirt', patchy(0.01, 0.35, size) * 0.7))
    # Leather along the mouth of the pockets, and the strap that ties the lot together.
    lip = np.stack([np.column_stack([xs, bulge(np.column_stack([xs, 0 * xs, np.full(len(xs), z_)])) + up, np.full(len(xs), z_)])
                    for z_, up in ((MOUTH - 0.0014, -0.002), (MOUTH - 0.0012, 0.0014), (MOUTH + 0.007, 0.0014), (MOUTH + 0.0074, 0.0002))])
    lip = showing(Shape.grid(lip), (0, 1, 0)).smooth(40).project().material('vinyl', 'brown').paint('bare', patchy(0.03, 0.3, 5) * 0.4)
    band = rounded([(-0.0085, -0.0011), (0.0085, -0.0011), (0.0085, 0.0011), (-0.0085, 0.0011)])
    cx, cy, k = right + 0.03, 0.0265, 0.0262
    turn_ = [(cx + np.cos(q) * k, max(0.0012, cy + np.sin(q) * k), -0.05 + 0.002 * np.sin(q)) for q in np.radians(np.linspace(-120, 218, 13))]
    tail = [(right + 0.052, 0.0012, -0.046), (right + 0.085, 0.0012, -0.025), (right + 0.093, 0.0012, 0.03), (right + 0.076, 0.0012, 0.085)]
    strap = sweep(band, spline(tail), up='y', step=0.03, edge=0)
    over = sweep(band, spline(turn_), up='z', step=0.012, edge=0)
    frame = sweep(disc(0.0016, 5), path([(cx - 0.013, cy + 0.0262, -0.062), (cx + 0.009, cy + 0.0272, -0.062), (cx + 0.009, cy + 0.0272, -0.038), (cx - 0.013, cy + 0.0262, -0.038)],
                                        0.003, True), edge=0).material('brass', 'brass')
    strap, over = strap.material('vinyl', 'brown'), over.material('vinyl', 'brown')
    holes = [face(disc(0.0017, 6)).move(*(spline(tail).at(t) + [0, 0.0013, 0])).material('rubber', 'soot') for t in (0.62, 0.74, 0.86)]
    whole = join(cloth, *hem, lip, strap, over, frame, *holes).wear(bare=0.15, dirt=1.1)
    pack.add('take:roll', whole, at=(x, 0, z), kg=0.42, shade=((right - left) / 2, DEEP / 2), touch=0.8)
    pack.add('grip:roll', None, parent='take:roll', at=(x + right + 0.03, 0.052, z + 0.02), aim='-y', up='-x', hold='hose')
    for size, m, h, empty in row:
        name = f'pocket_{size}' if size else 'pocket_spare'
        if empty:
            pack.add(name, None, parent='take:roll', at=(x + m, 0.004, z + foot_of(10) - long_of(10) / 2), turn=(0, -90, 0))
            continue
        at = (x + m, 0.0035, z + foot_of(size) - long_of(size) / 2)
        pack.add(name, None, parent='take:roll', at=at, turn=(0, -90, 0))
        lay(pack, f'spanner_{size}', spanner(size), at[0], at[2], -90 + rng.normal() * 1.6, y=at[1], touch=0.9)
