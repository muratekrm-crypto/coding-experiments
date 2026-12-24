"""Tea: the glass with the waist, its saucer, a spoon, two lumps, and the tray that hangs from three arms."""
import numpy as np

from lib import Shape, chance, join, near, patchy, spline, sweep, tube
from lib.curves import disc, rect
from lib.lean import brick, face, showing
from tools.common import Grip, Part, Tool, rings

INSIDE = [(0.0, 0.0085), (0.0165, 0.0092), (0.0215, 0.016), (0.0232, 0.024), (0.0212, 0.036), (0.0186, 0.047), (0.0184, 0.054), (0.0206, 0.066), (0.0252, 0.082), (0.0272, 0.0905)]
FULL = 0.0765


def glass() -> Tool:
    """The waist keeps the lower half hot and the upper half cool enough to hold."""
    out = [(0.0, 0.0015), (0.0165, 0.0), (0.0192, 0.0012), (0.0202, 0.0045), (0.0222, 0.0105), (0.0248, 0.0185), (0.0252, 0.026), (0.0230, 0.037), (0.0202, 0.048), (0.0200, 0.0545), (0.0222, 0.0665), (0.0266, 0.082), (0.0284, 0.0905), (0.0280, 0.0918), (0.0272, 0.0912)]
    body = rings([*out, *INSIDE[::-1]], 18, ('lens', 'white'), 80)
    r, y = np.array(INSIDE).T
    rim = float(np.interp(FULL, y, r))
    levels = [(a - 0.0004, h + 0.0003) for a, h in INSIDE if 0 < a and h < FULL - 0.004] + [(rim - 0.0004, FULL)]
    tea = rings([(0.0, INSIDE[0][1] + 0.0004), *levels], 20, ('lens', 'tea'), 80)
    top = face(disc(rim - 0.0004, 20)).move(0, FULL, 0).material('lens', 'tea')
    a = np.linspace(0.3, 5.1, 20)                                           # the gold rim, what the washing up has left of it
    line = showing(Shape.grid(np.array([np.stack([np.cos(a) * q, np.full(20, h), np.sin(a) * q], 1) for q, h in ((0.0270, 0.0826), (0.0277, 0.0852))])), (0, 1, 0)).project().material('paint', 'brass').wear(bare=0)
    if (line.face_vectors() * line.face_centres() * [1, 0, 1]).sum() < 0:
        line._turn_inside_out()
    return Tool(line, 0.19, (Grip('tea', (0.0, 0.0915, 0.0), '-y', 'x'),), (
        Part('tea_glass.tea', tea, (0, 0, 0), draw='liquid', props={'murk': 3.2, 'stir': 0.05, 'radii': [[round(a, 4), round(b, 4)] for a, b in levels]}),
        Part('surface', top, (0, FULL, 0), draw='liquid', props={'murk': 8.0, 'stir': 0.12, 'full': FULL, 'r': round(rim, 4)}),
        Part('tea_glass.glass', body, (0, 0, 0), draw='glass', props={'tint': 0.05, 'clean': 0.9})), dict(rim=(0, 0.0915, 0)), allow=('floating',))


def saucer() -> Tool:
    """White, a red ring, a chip where the ring is oldest."""
    body = rings([(0, 0.0022), (0.024, 0.0018), (0.027, 0.0), (0.0295, 0.0012), (0.045, 0.0075), (0.057, 0.0125), (0.0585, 0.0142), (0.0572, 0.0150), (0.044, 0.0100), (0.0315, 0.0056), (0.0285, 0.0062), (0.026, 0.0050), (0, 0.0050)], 24, ('porcelain', 'white'), 60)
    band = [rings([(0.0482, 0.0118), (0.0522, 0.01340)], 24, ('porcelain', 'red'), 60).move(0, 0.0003, 0), rings([(0.0536, 0.0139), (0.0545, 0.0142)], 24, ('porcelain', 'red'), 60).move(0, 0.0003, 0)]
    marks = [face(disc(0.0021, 6) * [1, 1.6]).aim((-np.cos(a) * 0.36, 1, np.sin(a) * 0.36), (np.cos(a), 0, -np.sin(a))).move(np.cos(a) * 0.0425, 0.0102, -np.sin(a) * 0.0425).material('porcelain', 'red') for a in np.linspace(0, 2 * np.pi, 13)[:-1]]
    whole = join(body, *band, *marks)
    ang = np.arctan2(whole.v[:, 2], whole.v[:, 0])
    far = np.hypot(whole.v[:, 0], whole.v[:, 2])
    whole.v[(np.abs(ang - 0.7) < 0.12) & (far > 0.05)] *= [0.93, 0.9, 0.93]
    drop = near((-0.02, 0.005, 0.018), 0.013)
    return Tool(whole.paint('wet', drop * 0.6), 0.14, (Grip('key', (0.05, 0.0145, 0.0), '-y', 'z'),), points=dict(seat=(0, 0.0055, 0)))


def spoon() -> Tool:
    line = spline([(-0.066, 0.0062, 0), (-0.05, 0.0048, 0), (-0.02, 0.0036, 0), (0.012, 0.0042, 0), (0.028, 0.0052, 0)])
    t = np.array([0, 0.06, 0.2, 0.5, 0.85, 1])
    handle = sweep(rect(0.0066, 0.0016, 0), line, up='y', step=0.014, edge=0, size=lambda q: (np.interp(q, t, (0.7, 1.35, 1.1, 0.62, 0.6, 0.8)), 1)).smooth(50)
    grid = []
    for k in np.linspace(0, 1, 4):
        a = np.linspace(0, 2 * np.pi, 13)[:-1]
        grid.append(np.stack([0.043 + np.cos(a) * 0.0165 * k, np.full(12, 0.0014 + 0.0042 * k ** 2.2), np.sin(a) * 0.0105 * k * (1 - 0.12 * np.cos(a))], 1))
    bowl = Shape.grid(np.array(grid), False, True).thicken(0.0009).smooth(60)
    return Tool(join(handle, bowl).project().material('steel', 'chrome').wear(bare=0.8), 0.02, (Grip('key', (-0.045, 0.0056, 0), '-y', '-z'),), points=dict(tip=(0.058, 0.004, 0)), lods=())


def sugar(i: int) -> Tool:
    """The second has been dipped, and thought better of."""
    s = brick(0.0215, 0.0125, 0.0155, 0.0016, (2, 1, 1), wobble=0.0006, seed=20 + i).material('plaster', 'white')
    s.wear(bare=0).dent((-0.010, 0.012, -0.007), 0.007, 0.003) if i == 1 else s.wear(bare=0).dent((0.011, 0.012, 0.008), 0.009, 0.0045)
    if i == 2:
        s.paint('wet', near((0.011, 0.004, 0.006), 0.009) * 0.6)
    return Tool(s, 0.004, (Grip('key', (0, 0.0125, 0), '-y', '-z'),), lods=())


def tray() -> Tool:
    """The boy who carries it can swing it over his head with six full glasses. This one has."""
    R = 0.152
    body = rings([(0, 0.0022), (0.128, 0.0018), (0.134, 0.003), (R - 0.004, 0.0205), (R, 0.0238), (R + 0.0032, 0.0240), (R + 0.0036, 0.0222), (R + 0.0012, 0.0212), (0.1375, 0.0), (0, 0.0)][::-1], 30, ('sheet', 'aluminium'), 45, 0.0006, 8)
    body = body.dense(0.07).dent((0.12, 0.002, 0.06), 0.03, 0.004, '-y').simplify(0.6).project()
    lines = [rings([(q, 0.0024), (q + 0.0014, 0.0029), (q + 0.0028, 0.0024)], 30, ('steel', 'aluminium'), 50) for q in (0.055, 0.112)]
    stains = [rings([(0.0193, 0.0026), (0.0215, 0.0029), (0.0225, 0.0026)], 20, ('paint', 'tea')).move(x, 0, z) for x, z in ((-0.062, 0.03), (0.03, -0.07))]
    top = np.array([0, 0.262, 0.0])
    arms = [sweep(rect(0.0105, 0.0024, 0), spline([(np.cos(a) * (R - 0.006), 0.0165, np.sin(a) * (R - 0.006)), (np.cos(a) * (R + 0.007), 0.047, np.sin(a) * (R + 0.007)), (np.cos(a) * 0.129, 0.128, np.sin(a) * 0.129), (np.cos(a) * 0.055, 0.219, np.sin(a) * 0.055), (np.cos(a) * 0.007, 0.252, np.sin(a) * 0.007)]),
                  up=(-np.sin(a), 0, np.cos(a)), step=0.08, edge=0, angle=22).smooth(50).material('steel', 'aluminium') for a in np.radians((90, 210, 330))]
    rivets = [rings([(0.0042, 0), (0.0038, 0.0014), (0, 0.0024)], 7, ('brass', 'brass')).aim((np.cos(a), 0.4, np.sin(a))).move(np.cos(a) * (R + 0.0012), 0.027, np.sin(a) * (R + 0.0012)) for a in np.radians((90, 210, 330))]
    cap = rings([(0.0125, 0.247), (0.0135, 0.2505), (0.0125, 0.2565), (0.005, 0.2615), (0, 0.262)], 14, ('brass', 'brass'), 40)
    ring = tube(spline([(np.cos(a) * 0.0195, 0.2805 + np.sin(a) * 0.0195, 0) for a in np.linspace(0, 2 * np.pi, 13)[:-1]], True), 0.0028, sides=7, step=0.02, angle=24).material('steel', 'chrome')
    thread = [ring] + [rings([(0.0036, -0.0065), (0.0044, 0), (0.0036, 0.0065)], 7, ('weave', 'pink'), 60).aim('x').move(0, 0.3, 0)]        # so that nobody at the coffee house takes it for theirs
    rng = chance('grain')
    grains = [brick(0.0026, 0.0016, 0.002, 0).turn(y=rng.uniform(0, 90)).move(0.07 + rng.normal() * 0.012, 0.0022, 0.05 + rng.normal() * 0.012).material('plaster', 'white') for _ in range(7)]
    whole = join(body, *lines, *stains, *arms, *rivets, cap, *grains)
    whole.paint('dirt', patchy(0.04, 0.3, 4) * 0.35)
    return Tool(whole, 0.62, (Grip('hose', (0, 0.2965, 0), '-y', 'x'),), (Part('turn:tea_tray.ring', join(*thread), tuple(top), 'x', (-80, 80)),),
                dict(glass_1=(-0.062, 0.0025, 0.03), glass_2=(0.03, 0.0025, -0.07), glass_3=(0.07, 0.0025, 0.03)), allow=('floating',))

