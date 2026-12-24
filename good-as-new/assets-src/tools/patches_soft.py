"""How the materials look, each three times over: as it lies on the shelf (`take_`), as the piece one tears, cuts or
chews off it (`piece_`), and as what it has become afterwards (`on_`).

What sits on something has its origin in the middle of the place. Round a hose it runs along x and leaves a hole of
`HOSE` metres; on something flat it lies on y = 0. The game scales it to whatever it finds."""
import numpy as np

from lib import Shape, chance, join, near, noise, patchy, spline, sweep, tube
from lib.cast import lump, rod
from lib.curves import disc, rect, rounded
from lib.lean import brick, cut_out, face, limb, showing, wire
from tools.common import Grip, Tool, bound, flat, label, lying, paper, printed, rings

HOSE = 0.020
PINCH = '-y'


def _sleeve(rows, material, sides=16, wobble=0.0006, seed=1, angle=60, open_=True, ragged=0.0) -> Shape:
    """Something wrapped round the hose. Rows of (thickness, x). `ragged`: how unevenly it ends."""
    rows = [(HOSE + t, x) for t, x in rows]
    if open_:
        rows = [(HOSE - 0.0004, rows[0][1]), *rows, (HOSE - 0.0004, rows[-1][1])]
    s = lying(rings(rows, sides, material, angle, wobble, seed))
    if ragged:
        half = np.abs(s.v[:, 0]).max()
        s.v[:, 0] *= 1 + ragged * noise(np.column_stack([np.sign(s.v[:, 0]) * 3, s.v[:, 1] / HOSE, s.v[:, 2] / HOSE]), 1.0, seed, 2) * np.abs(s.v[:, 0]) / half
    return s


def _knot(at, r: float, material, seed=0) -> Shape:
    """Two loops through each other. Close enough to one for a hand that is in a hurry."""
    rng = chance('knot', seed)
    k = lump(r * 0.25, material)
    a, b = rng.normal(size=3) * 0.15, rng.normal(size=3) * 0.15
    k.add(rod(np.array([-1.0, 0.1, -0.5]) * r + a * r, np.array([0.8, 0.5, 0.6]) * r, r * 0.62, r * 0.55))
    k.add(rod(np.array([-0.7, 0.5, 0.7]) * r, np.array([1.0, 0.1, -0.5]) * r + b * r, r * 0.55, r * 0.62))
    return k.shape(64).move(at)


def _tail(points, w: float, t: float, material, step=0.02) -> Shape:
    return sweep(rect(w, t, 0), spline(points), up='y', step=step, edge=0, angle=26).smooth(60).material(*material)


def _flow(points, sizes, material, sides=6, n=9) -> Shape:
    """Something thick that ran, or was drawn out. `sizes` are radii, or half width and half height, along the way."""
    k = np.array([(q, q) if np.isscalar(q) else q for q in sizes], float)
    t, at = np.linspace(0, 1, n), np.linspace(0, 1, len(k))
    return limb(points, [(np.interp(q, at, k[:, 0]), np.interp(q, at, k[:, 1])) for q in t], sides, material).smooth(75)


def _sheet(w: float, d: float, nx: int, nz: int, height, thick: float, material, ragged=0.0, seed=1, angle=50) -> Shape:
    """A soft sheet: `height(x, z)` says how it lies, `ragged` how it was torn off."""
    rng = chance('sheet', w, d, seed=seed)
    x, z = np.meshgrid(np.linspace(-w / 2, w / 2, nx + 1), np.linspace(-d / 2, d / 2, nz + 1))
    if ragged:
        x[:, 0] += rng.uniform(0, ragged, nz + 1)
        x[:, -1] -= rng.uniform(0, ragged, nz + 1)
        z[0] += rng.uniform(0, ragged, nx + 1)
        z[-1] -= rng.uniform(0, ragged, nx + 1)
    p = np.stack([x, height(x, z), z], -1)
    s = showing(Shape.grid(p), (0, 1, 0)).smooth(angle).project()
    return s.thicken(thick).material(*material).wear(bare=0)


def _curl(shape: Shape, r0: float, r1: float, a0: float, a1: float) -> Shape:
    """Winds a flat piece round x: from z = low to z = high the angle runs from a0 to a1 (degrees), the radius from r0 to r1."""
    lo, hi = shape.low[2], shape.high[2]

    def f(p):
        t = (p[:, 2] - lo) / (hi - lo)
        a, r = np.radians(a0 + (a1 - a0) * t), r0 + (r1 - r0) * t + p[:, 1]
        return np.stack([p[:, 0], np.cos(a) * r, np.sin(a) * r], 1)
    return shape.warp(f)


# --- tape -------------------------------------------------------------------------------------------------------

def take_tape() -> Tool:
    """Nobody has ever found the end of it at the first try."""
    r = 0.0365
    roll = rings([(0.0205, 0.0002), (0.031, 0.0), (r - 0.0008, 0.0003), (r, 0.0012), (r + 0.0002, 0.010), (r - 0.0002, 0.0193), (r - 0.001, 0.0201), (0.031, 0.0206), (0.0205, 0.0202)], 17, ('vinyl', 'wire_blue'), 40, 0.0004, 2)
    core = rings([(0.0205, 0.0206), (0.0182, 0.0208), (0.0180, 0.0), (0.0205, -0.0002)], 12, ('cardboard', 'card'), 40)
    a = np.radians(np.linspace(-32, 0, 5))
    end = [(np.cos(q) * (r + 0.0009), 0.0101, np.sin(q) * (r + 0.0009)) for q in a] + [(0.0385, 0.0106, 0.012), (0.044, 0.0112, 0.024), (0.054, 0.0116, 0.029), (0.0565, 0.0118, 0.022)]
    tail = sweep(rect(0.0009, 0.0186, 0), spline(end), up='y', step=0.012, edge=0, angle=18).smooth(60).material('vinyl', 'wire_blue')
    print_ = label(join(paper(0.052, 0.0165, 'yellow', 0.0102, cuts=8, torn=0.003, seed=5), printed('SARMAŞIK', 0.0078, 'red', 0, 0.0109, 'badge', 0.008)), r + 0.0002, lift=0.0006).turn(y=-22)
    thumb = near((0.045, 0.011, 0.024), 0.012)
    body = join(roll, core, tail.paint('dirt', thumb * 0.8), print_)
    return Tool(body.paint('dirt', patchy(0.015, 0.4, 3) * 0.6).wear(bare=0.1), 0.06, (Grip('key', (-0.028, 0.0205, 0.0), PINCH, '-z'),), points=dict(end=(0.0565, 0.0118, 0.022)), lods=())


def piece_tape() -> Tool:
    s = _sheet(0.105, 0.0186, 12, 1, lambda x, z: 0.0015 + 0.006 * np.clip((x + 0.02) / 0.07, 0, 1) ** 2 + 0.0012 * np.sin(x * 160), 0.0008, ('vinyl', 'wire_blue'), 0.0022, 3)
    s.paint('dirt', near((0.045, 0.005, 0.002), 0.012) * 0.85)
    s.v[:, 2] += 0.004 * np.sin(s.v[:, 0] * 22)
    return Tool(s, 0.002, (Grip('key', (0.043, 0.0070, 0.0), PINCH, '-z'),), lods=())


def on_tape() -> Tool:
    line = spline([(-0.036, 0, 0), (0.036, 0, 0)])
    wound = bound(line, HOSE + 0.0002, 0.02, 0.98, 6, 0.0017, ('vinyl', 'wire_blue'), 7)
    lifted = _curl(_sheet(0.0186, 0.026, 1, 5, lambda x, z: 0.0006 + 0.0052 * np.clip(z / 0.013, 0, 1) ** 2, 0.0009, ('vinyl', 'wire_blue'), 0.0012, 4), HOSE + 0.0022, HOSE + 0.0026, 40, 118).move(0.021, 0, 0)
    body = join(wound, lifted).paint('dirt', near((0.02, 0.008, 0.02), 0.016) * 0.8 + patchy(0.012, 0.35, 5) * 0.5)
    return Tool(body.wear(bare=0), 0.01, lods=(0.5,), props={'on': 'hose'})


# --- inner tube -------------------------------------------------------------------------------------------------

def take_tube() -> Tool:
    """Of a Kirpi, back wheel. It has been mended twice as a tyre before it was anything else."""
    line = spline([(-0.095, 0.0042, 0.004), (0.0, 0.0044, 0.0), (0.078, 0.0050, 0.0), (0.098, 0.0125, 0.001), (0.078, 0.0205, 0.003), (0.0, 0.0195, 0.004), (-0.072, 0.0200, 0.005), (-0.091, 0.0278, 0.006), (-0.070, 0.0350, 0.007), (0.012, 0.0325, 0.010), (0.062, 0.0375, 0.013), (0.079, 0.0455, 0.015)])
    body = sweep(rounded(rect(0.0075, 0.052, 0), 0.0030, 1), line, up='z', step=0.07, edge=0, angle=45).smooth(55)
    body.project(grain='x').material('rubber', 'hose')
    patch = [face(disc(0.0145, 14) * [1.15, 1]).move(-0.018, 0.0392, 0.0065).material('rubber', 'orange'), face(disc(0.0092, 12)).move(-0.018, 0.0397, 0.0065).material('rubber', 'red')]
    patch = [q.warp(lambda p: p + np.outer(-0.0018 * np.abs(p[:, 0] + 0.018) / 0.02, [0, 1, 0])) for q in patch]
    valve = join(rings([(0, -0.004), (0.0115, -0.0035), (0.0105, 0.0), (0.0058, 0.0018), (0.0052, 0.004)], 12, ('rubber', 'hose'), 50),
                 rings([(0.0046, 0.0035), (0.0046, 0.019), (0.0034, 0.0195), (0.0034, 0.026), (0, 0.0265)], 9, ('brass', 'brass'), 40), *[rings([(0.0047, h), (0.0056, h + 0.0009), (0.0047, h + 0.0018)], 9, ('brass', 'brass'), 60) for h in (0.007, 0.012)]).turn(z=-9).move(0.030, 0.0372, 0.011)
    band = sweep(rect(0.0075, 0.0024, 0.0008), spline([(-0.05, 0.0395, 0.034), (-0.05, 0.0395, -0.022), (-0.05, 0.02, -0.0262), (-0.05, 0.0012, -0.021), (-0.05, 0.0012, 0.032), (-0.05, 0.022, 0.0365)], closed=True), up='x', step=0.06, edge=0, angle=45).smooth(50).material('rubber', 'wire_red')
    chalky = patchy(0.03, 0.4, 5) * 0.8
    whole = join(body.paint('dirt', chalky), *patch, valve, band)
    return Tool(whole.wear(bare=0.2), 0.34, (Grip('rag', (0.0, 0.0365, 0.008), PINCH, '-z'),), lods=(0.5,))


def piece_tube() -> Tool:
    s = _sheet(0.125, 0.046, 8, 3, lambda x, z: 0.012 * (x / 0.0625) ** 2 + 0.004 - 0.0035 * (1 - (z / 0.023) ** 2), 0.0028, ('rubber', 'hose'), 0.0035, 6)
    s.paint('dirt', patchy(0.02, 0.45, 2) * 0.6)
    return Tool(s.stand(), 0.03, (Grip('key', (0.052, float(s.high[1]) - 0.002, 0), PINCH, '-z'),), lods=())


def on_tube() -> Tool:
    """Two turns, pulled so tight that the hose has a waist, and tied with a strip of itself."""
    body = _sleeve([(0.0016, -0.035), (0.0042, -0.034), (0.0062, -0.022), (0.0052, -0.013), (0.0016, -0.0085), (0.0052, -0.0035), (0.0074, 0.010), (0.0062, 0.024), (0.0045, 0.0335), (0.0018, 0.035)], ('rubber', 'hose'), 13, 0.0007, 3)
    flap = _curl(_sheet(0.052, 0.022, 3, 3, lambda x, z: 0.0008 + 0 * x, 0.0026, ('rubber', 'hose'), 0.002, 8), HOSE + 0.0062, HOSE + 0.0072, -20, 32).move(0.008, 0, 0)
    string = [_sleeve([(0.0046, x - 0.0022), (0.0056, x), (0.0046, x + 0.0022)], ('rubber', 'hose'), 11, 0.0004, i) for i, x in enumerate((-0.0112, -0.0070))]
    knot = _knot((-0.009, 0.0275, 0.004), 0.0046, ('rubber', 'hose'), 2)
    ends = [_tail([(-0.009, 0.028, 0.004), (-0.004 + s * 0.006, 0.037, 0.010), (0.000 + s * 0.016, 0.039 - s * 0.004, 0.020)], 0.0058, 0.0022, ('rubber', 'hose')) for s in (-1, 1)]
    return Tool(join(body, flap, *string, knot, *ends).paint('dirt', patchy(0.02, 0.42, 3) * 0.6).wear(bare=0.1), 0.04, lods=(0.5,), props={'on': 'hose'})


# --- wire -------------------------------------------------------------------------------------------------------

def take_wire() -> Tool:
    """What held the fence round the quince. The fence is still standing; nobody knows why."""
    rng = chance('coil')
    rings_ = []
    for i in range(4):
        r, y = 0.052 + rng.normal() * 0.0028, 0.0022 + i * 0.0029
        a = np.linspace(0, 2 * np.pi, 15)[:-1] + i
        rings_.append(tube(spline([(np.cos(q) * r + rng.normal() * 0.0012, y + rng.normal() * 0.0006, np.sin(q) * r * 0.95 + rng.normal() * 0.0012) for q in a], True), 0.0015, sides=4, step=0.05, angle=45))
    ties = [tube(spline([(np.cos(q) * (0.052 + np.cos(k) * 0.0066 ), 0.0085 + np.sin(k) * 0.0088, np.sin(q) * (0.0495 + np.cos(k) * 0.0066)) for q, k in ((q0 + 0.014 * j, j * 1.05) for j in range(14))]), 0.0013, sides=3, step=0.03, angle=75) for q0 in (0.5, 2.7)]
    loose = wire([(0.050, 0.014, 0.0), (0.060, 0.016, -0.020), (0.078, 0.022, -0.034), (0.092, 0.020, -0.031), (0.096, 0.012, -0.022)], 0.0014, 4, 'soft')
    body = join(*rings_, *ties, loose).project().material('steel', 'zinc')
    body.material('rust', 'rust', where=lambda p, n: (np.arctan2(p[:, 2], p[:, 0]) > 1.3) & (np.arctan2(p[:, 2], p[:, 0]) < 2.4))
    return Tool(body.wear(bare=0.6), 0.09, (Grip('hose', (0.0, 0.0160, -0.050), PINCH, 'x'),), lods=(0.5,))


def piece_wire() -> Tool:
    s = join(wire([(-0.062, 0.0016, 0.013), (-0.030, 0.0050, 0.016), (0.012, 0.0030, 0.015), (0.040, 0.0040, 0.009), (0.046, 0.0062, -0.002), (0.036, 0.0052, -0.012), (0.004, 0.0020, -0.014), (-0.028, 0.0032, -0.009), (-0.058, 0.0100, -0.012)], 0.0015, 5, 'soft')).material('steel', 'zinc')
    return Tool(s.wear(bare=0.8), 0.006, (Grip('key', (0.044, 0.0075, 0.0), PINCH, '-z'),), lods=())


def on_wire() -> Tool:
    """Three times round, and twisted until it squeaks. One turn more and it snaps, which he found out."""
    a = np.linspace(0, 3 * 2 * np.pi, 34)
    r = HOSE + 0.0009
    turns = tube(spline([(-0.0056 + 0.0112 * i / 33 + 0.0008 * np.sin(q * 2.3), np.cos(q) * r, np.sin(q) * r) for i, q in enumerate(a)]), 0.0015, sides=3, step=0.05, angle=40)
    t = np.linspace(0, 1, 15)
    twist = [tube(spline([(np.cos(q * 15 + k) * 0.0017 + q * 0.004, r + 0.001 + q * 0.021, np.sin(q * 15 + k) * 0.0017 + q * 0.0035) for q in t]), 0.0015, sides=3, step=0.05, angle=58) for k in (0, np.pi)]
    out = wire([(0.0045, r + 0.0215, 0.005), (0.010, r + 0.025, 0.010), (0.018, r + 0.0225, 0.012)], 0.0015, 4)
    return Tool(join(turns, *twist, out).material('steel', 'zinc').wear(bare=0.7), 0.008, lods=(0.5,), props={'on': 'hose'})


# --- cable ties ---------------------------------------------------------------------------------------------------

def _tie(points, up='y', colour='cream', seed=1) -> Shape:
    line = spline(points)
    strap = sweep(rect(0.0052, 0.0014, 0), line, up=up, step=0.09, edge=0, angle=30, size=lambda t: (1 if t < 0.9 else 1 - 5.5 * (t - 0.9), 1)).smooth(50)
    head = line.place(cut_out(rounded(rect(0.0092, 0.0088, 0), 0.0016, 1), 0.0062, 0).move(0, -0.0031, 0), 0.0, 0, up)
    return join(strap, head).material('bakelite', colour)


def take_tie() -> Tool:
    """They come in hundreds. There have been eleven of them since spring."""
    rng = chance('ties')
    ties = []
    for i in range(6):
        z = (i % 5 - 2) * 0.0062 + rng.normal() * 0.001 + (0.003 if i > 4 else 0)
        y = 0.0032 + (0.0062 if i > 4 else 0)
        fan = (i % 5 - 2) * 0.010 + rng.normal() * 0.004
        up = rng.uniform(0.0, 0.012)
        ties.append(_tie([(-0.082 + rng.normal() * 0.003, y, z), (-0.02, y, z), (0.03, y + 0.0005, z + fan * 0.3), (0.092 + rng.normal() * 0.006, y + up, z + fan * 1.6)], colour='cream' if i not in (3, 7) else 'charcoal'))
    band = sweep(rect(0.0030, 0.0016, 0), spline([(-0.026, 0.0148, 0.008), (-0.026, 0.0150, -0.010), (-0.026, 0.0075, -0.0168), (-0.026, 0.0008, -0.012), (-0.026, 0.0008, 0.012), (-0.026, 0.0075, 0.0168)], closed=True), up='x', step=0.05, edge=0, angle=34).smooth(50).material('rubber', 'wire_red')
    tag = join(cut_out(rounded(rect(0.043, 0.030, 0), 0.002, 1), 0.0009, 0).material('cardboard', 'yellow'), flat(rect(0.038, 0.013, 0), 'red', 0, 0.004, 0.0010), printed('SARMAŞIK', 0.0050, 'cream', 0, 0.0042, 'badge', level=0.0012), printed('100 ADET', 0.0036, 'ink', 0, -0.0085, 'plate', level=0.0011)).turn(z=4).turn(y=-9).move(-0.030, 0.0155, 0.004)
    return Tool(join(*ties, band, tag).wear(bare=0.05), 0.03, (Grip('lamp', (0.012, 0.0125, 0.0), PINCH, 'x'),), lods=(0.5,), allow=('floating',))


def piece_tie() -> Tool:
    s = _tie([(0.0, 0.0044, 0.022), (0.028, 0.0036, 0.017), (0.036, 0.0036, -0.008), (0.014, 0.0036, -0.025), (-0.018, 0.0040, -0.022), (-0.046, 0.0062, -0.004), (-0.066, 0.0105, 0.012)], up='y')
    return Tool(s.stand(), 0.002, (Grip('key', (0.034, 0.0060, -0.002), PINCH, '-z'),), lods=())


def on_tie() -> Tool:
    """Two, because one is what an amateur would use. The tail of the second was never cut off."""
    r = HOSE + 0.0009
    parts = []
    for x, long in ((-0.0095, 0.006), (0.0085, 0.052)):
        loop = _sleeve([(0.0001, x - 0.0027), (0.0017, x - 0.0025), (0.0017, x + 0.0025), (0.0001, x + 0.0027)], ('bakelite', 'cream'), 18, 0, angle=30, open_=False)
        head = cut_out(rounded(rect(0.0092, 0.0105, 0), 0.0016, 1), 0.0072, 0.0010).move(x, r + 0.0004, 0).material('bakelite', 'cream')
        end = _tail([(x, r + 0.0045, 0.003), (x, r + 0.0062, 0.0075), (x + long * 0.12, r + 0.008 + long * 0.35, 0.008 + long * 0.55), (x + long * 0.3, r + 0.006 + long * 0.40, 0.008 + long)][:4 if long > 0.01 else 2], 0.005, 0.0014, ('bakelite', 'cream'))
        parts += [loop, head, end]
    return Tool(join(*parts).paint('dirt', patchy(0.012, 0.4, 2) * 0.6).wear(bare=0), 0.004, lods=(0.5,), props={'on': 'hose'})


# --- tights -----------------------------------------------------------------------------------------------------

def _nylon(s: Shape, colour='brown') -> Shape:
    """Knitted, but by a machine with four thousand needles."""
    s.material('knit', colour).uv *= 3.5
    return s


def take_tights() -> Tool:
    """Bought at a kiosk by a man who said twice, without being asked, that they were for a car."""
    w, h = 0.092, 0.124
    pack_ = brick(w, 0.009, h, 0.0028, wobble=0).material('paper', 'pink')
    top = 0.0092
    leg = np.array([(-0.0105, 0.043), (0.0135, 0.041), (0.0155, 0.018), (0.0105, 0.000), (0.0118, -0.012), (0.0062, -0.034), (0.0072, -0.040), (0.021, -0.0465), (0.0225, -0.0505), (0.004, -0.0510), (-0.0025, -0.044), (-0.0015, -0.030), (-0.0058, -0.012), (-0.0048, 0.002), (-0.0095, 0.018)])
    front = join(flat(rounded(rect(0.078, 0.088, 0), 0.010, 2), 'cream', 0, -0.0105, top), flat(rounded(leg * 0.84, 0.004, 1), 'brown', -0.014, -0.012, top + 0.0002), flat([(-0.0140, 0.0215), (0.0050, 0.0225), (0.0045, 0.0165), (-0.0135, 0.0155)], 'sour_cherry', -0.0085, 0.0, top + 0.0004),
                 printed('SÜZGÜN', 0.0108, 'red', 0.0, 0.0435, 'badge', level=top), printed('20', 0.0135, 'sour_cherry', 0.0220, 0.0, 'slab', level=top + 0.0002), printed('DEN', 0.0050, 'sour_cherry', 0.0220, -0.0120, 'plate', level=top + 0.0002))
    # They have been out of the packet and never went back the way they came.
    def leg_out(points, seed):
        line = spline(points)
        return sweep(rounded([(-0.0125, -0.0016), (0.0125, -0.0016), (0.0125, 0.0016), (-0.0125, 0.0016)], 0.0014, 1), line, up='y', step=0.05, edge=0, angle=34, size=lambda t: (1 + 0.32 * np.sin(t * 19 + seed), 1)).smooth(70).material('knit', 'brown')
    legs = [leg_out([(-0.012, 0.0045, -0.050), (-0.016, 0.0055, -0.072), (-0.030, 0.0085, -0.088), (-0.056, 0.0040, -0.082), (-0.072, 0.0024, -0.052), (-0.064, 0.0024, -0.016), (-0.078, 0.0024, 0.018), (-0.070, 0.0024, 0.036)], 0),
            leg_out([(0.016, 0.0045, -0.050), (0.020, 0.0062, -0.078), (0.0, 0.0140, -0.094), (-0.024, 0.0135, -0.098), (-0.044, 0.0030, -0.106), (-0.074, 0.0024, -0.098)], 2)]
    return Tool(join(pack_, front, _nylon(join(*legs))).paint('dirt', near((0.03, 0.009, 0.04), 0.02) * 0.4).wear(bare=0), 0.05, (Grip('lamp', (0.026, 0.0092, 0.012), PINCH, '-x'),), lods=(0.5,))


def piece_tights() -> Tool:
    """The pair, held up. Nobody in this workshop says a word."""
    def leg(points):
        return sweep(rounded([(-0.017, -0.0018), (0.017, -0.0018), (0.017, 0.0018), (-0.017, 0.0018)], 0.0016, 1), spline(points), up='y', step=0.04, edge=0, angle=34,
                     size=lambda t: (np.interp(t, (0, 0.3, 0.62, 0.8, 0.9, 1), (1.25, 0.95, 0.72, 0.5, 0.62, 0.36)), 1)).smooth(70)
    legs = [leg([(0.030, 0.0050, 0.012), (0.066, 0.0036, 0.020), (0.108, 0.0026, 0.014), (0.150, 0.0024, 0.034), (0.186, 0.0024, 0.026)]), leg([(0.030, 0.0050, -0.014), (0.064, 0.0036, -0.024), (0.100, 0.0026, -0.020), (0.120, 0.0050, -0.002), (0.146, 0.0075, 0.020), (0.176, 0.0026, 0.054)])]
    hips = _sheet(0.076, 0.070, 4, 4, lambda x, z: 0.0055 + 0.0014 * np.sin(z * 260) * (x < 0.02), 0.0024, ('knit', 'brown'), 0.0, 5, 70).move(0.004, 0, 0)
    hips.v[:, 2] *= np.interp(hips.v[:, 0], (-0.036, -0.01, 0.042), (0.72, 1.0, 1.02))
    waist = _tail([(-0.034, 0.0066, -0.027), (-0.036, 0.0072, 0.0), (-0.034, 0.0066, 0.027)], 0.009, 0.0042, ('knit', 'sour_cherry'))
    return Tool(join(_nylon(join(*legs)), _nylon(hips), _nylon(waist, 'sour_cherry')).wear(bare=0), 0.03, (Grip('rag', (-0.018, 0.0080, 0.0), PINCH, '-z'),), lods=(0.5,))


def on_tights() -> Tool:
    """A fan belt. It runs over two pulleys, 12 cm apart and 4 and 6 cm across, and it will hold as far as the next town."""
    ra, rb, gap = 0.021, 0.031, 0.12
    tilt = np.arcsin((rb - ra) / gap)
    a = np.linspace(np.pi / 2 + tilt, 3 * np.pi / 2 - tilt, 7)
    b = np.linspace(-np.pi / 2 - tilt, np.pi / 2 + tilt, 8)
    loop = [(np.cos(q) * ra - gap / 2, np.sin(q) * ra, 0) for q in a] + [(np.cos(q) * rb + gap / 2, np.sin(q) * rb, 0) for q in b]
    line = spline(loop, closed=True)
    strands = []
    for k in range(2):
        n = 30
        t = np.arange(n) / n
        p, d = line.at(t), line.tangent(t)
        up = np.column_stack([d[:, 1], -d[:, 0], 0 * t])
        w = 2 * np.pi * (7 * t + k / 2)
        strands.append(tube(spline(p + up * (np.sin(w) * 0.0024)[:, None] + np.outer(np.cos(w) * 0.0022, [0, 0, 1]), True), 0.0036, sides=4, step=0.05, angle=40).smooth(80))
    top = np.array([-0.006, (ra + rb) / 2 + 0.0036, 0.0])
    knot = _knot(top, 0.0068, ('knit', 'brown'), 4)
    foot = _tail([top + [0.002, 0.004, 0.002], top + [0.014, 0.018, 0.006], top + [0.036, 0.021, 0.012], top + [0.054, 0.012, 0.015]], 0.0145, 0.0032, ('knit', 'brown'))
    other = _tail([top + [-0.002, 0.004, 0.0], top + [-0.012, 0.0135, -0.007], top + [-0.030, 0.013, -0.010]], 0.0165, 0.0032, ('knit', 'brown'))
    band = _tail([top + [-0.028, 0.0132, -0.0098], top + [-0.034, 0.0118, -0.0105]], 0.0185, 0.0048, ('knit', 'sour_cherry'))
    return Tool(join(_nylon(join(*strands, knot, foot, other)), _nylon(band, 'sour_cherry')).paint('dirt', patchy(0.02, 0.4, 3) * 0.7).wear(bare=0), 0.03, lods=(0.5,), props={'on': 'pulleys', 'radii': [ra, rb], 'gap': gap}, allow=('floating',))


# --- rope -------------------------------------------------------------------------------------------------------

def _strand(points, r=0.0036, closed=False, twist=70.0, step=0.05) -> Shape:
    """Rope as three humps that run round it. Cheap: the humps are its outline."""
    a = np.arange(5) / 5 * 2 * np.pi
    out = np.stack([np.cos(a), np.sin(a)], 1) * np.where(np.arange(5) % 2 == 0, r * 1.12, r * 0.84)[:, None]
    line = spline(points, closed=closed)
    long = line.length
    return sweep(out, line, step=step, edge=0, angle=40, roll=lambda t: t * long * 100 * twist).smooth(28).material('rope', 'beige')


def take_rope() -> Tool:
    """Washing line. There is still a peg on it."""
    rng = chance('hank')
    loops = []
    for i in range(3):
        k = 1 + rng.normal() * 0.05
        y, z = 0.0040 + (i // 2) * 0.0068, (i % 2 - 0.5) * 0.0100 + (0.0030 if i > 1 else 0)
        loops.append(_strand([(-0.076 * k, y, z * 1.6), (-0.066 * k, y, z * 1.6 - 0.017), (-0.03, y, z - 0.012), (0.0, y, z * 0.8), (0.034, y, z + 0.012), (0.070 * k, y, z * 1.6 + 0.017), (0.080 * k, y, z * 1.6), (0.068 * k, y, z * 1.6 - 0.016),
                              (0.034, y, z - 0.012), (0.0, y + 0.002, z * 0.8), (-0.03, y, z + 0.012), (-0.066 * k, y, z * 1.6 + 0.017)], closed=True, step=0.09))
    wrap = [tube(spline([(x, 0.0080 + np.sin(q) * 0.0098, np.cos(q) * 0.0168) for q in np.linspace(0, 2 * np.pi, 9)[:-1]], True), 0.0036, sides=4, step=0.04, angle=45).smooth(60).material('rope', 'beige') for x in (-0.0068, 0.0004, 0.0072)]
    end = _strand([(0.0075, 0.0175, 0.006), (0.020, 0.0215, 0.016), (0.040, 0.0120, 0.034), (0.062, 0.0040, 0.042)])
    fray = [limb([(0.062, 0.0040, 0.042), (0.071 + 0.002 * k, 0.0035 + 0.002 * abs(k), 0.0435 + 0.0035 * k)], [0.0016, 0.0007], 3, ('rope', 'beige')) for k in (-1, 0, 1)]
    peg = join(*[cut_out(rounded([(-0.030, -0.0045), (0.030, -0.0032), (0.030, 0.0028), (-0.030, 0.0045)], 0.001, 1), 0.0085, 0.0008).aim('z', 'y').turn(z=s * 4).move(0, s * 0.0042, -0.0042) for s in (-1, 1)],).material('wood', 'pine')
    clip = rings([(0.0062, -0.0014), (0.0072, 0.0), (0.0062, 0.0014)], 8, ('steel', 'zinc'), 60).aim('x').move(0.004, 0, 0)
    peg = join(peg, clip).turn(y=62).turn(x=8).move(-0.052, 0.0195, 0.012)
    return Tool(join(*loops, *wrap, end, *fray, peg).paint('dirt', patchy(0.04, 0.4, 4) * 0.6).wear(bare=0), 0.12, (Grip('hose', (0.0, 0.0205, 0.0), PINCH, 'x'),), lods=(0.5,), allow=('floating',))


def piece_rope() -> Tool:
    s = _strand([(-0.080, 0.0040, 0.018), (-0.045, 0.0040, -0.012), (-0.008, 0.0040, -0.006), (0.022, 0.0040, 0.020), (0.052, 0.0040, 0.012), (0.082, 0.0040, -0.016)], step=0.03)
    fray = [limb([(x, 0.004, z), (x + d * (0.010 + 0.001 * k), 0.0035 + 0.0014 * abs(k), z + e + 0.0036 * k)], [0.0017, 0.0007], 3, ('rope', 'beige')) for x, z, d, e in ((-0.080, 0.018, -1, 0.006), (0.082, -0.016, 1, -0.005)) for k in (-1, 0, 1)]
    return Tool(join(s, *fray).wear(bare=0), 0.012, (Grip('key', (0.030, 0.0082, 0.0195), PINCH, '-z'),), lods=())


def on_rope() -> Tool:
    """Four turns and a bow, because it was his shoes that taught him knots."""
    turns = []
    for i in range(4):
        x = -0.0111 + i * 0.0074
        a = np.linspace(0, 2 * np.pi, 11)[:-1]
        turns.append(tube(spline([(x + 0.0010 * np.sin(q + i * 2), np.cos(q) * (HOSE + 0.0034), np.sin(q) * (HOSE + 0.0034)) for q in a], True), 0.0037, sides=5, step=0.05, angle=36).smooth(60).material('rope', 'beige'))
    top = np.array([0.0, HOSE + 0.0102, 0.0])
    knot = _knot(top, 0.0056, ('rope', 'beige'), 6)
    bows = [_strand([top, top + [s * 0.012, 0.012, 0.006], top + [s * 0.030, 0.0135, 0.004], top + [s * 0.035, 0.0045, 0.000], top + [s * 0.022, 0.0005, -0.002], top], step=0.03) for s in (-1, 1)]
    ends = [_strand([top + [0, 0, 0.002], top + [s * 0.008, 0.002, 0.014], top + [s * 0.015, -0.010, 0.026]], step=0.03) for s in (-1, 1)]
    return Tool(join(*turns, knot, *bows, *ends).paint('dirt', patchy(0.02, 0.4, 5) * 0.6).wear(bare=0), 0.02, lods=(0.5,), props={'on': 'hose'})


# --- rag --------------------------------------------------------------------------------------------------------

def _striped(s: Shape, step: float) -> Shape:
    """Stripes as they were woven, wherever the cloth has gone since: they follow its own measure, not the room's."""
    lane = np.add.reduceat(s.uv[:, 0], s.starts) / s.counts
    red = np.floor((lane - lane.min()) / step + 0.5) % 4 == 1
    return s.material('weave', 'rag_grey').material('weave', 'rag_red', where=lambda p, n: red)


def _dropped() -> Shape:
    """Wiped with, squeezed, and thrown into its corner: folds that run together where the hand was."""
    n, m = 17, 13
    u, v = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, m), indexing='ij')
    a, far = np.arctan2(v, u), np.maximum(np.abs(u), np.abs(v))
    pleat = 0.5 + 0.5 * np.cos(a * 7 + 1.4 * np.sin(a * 2 + 1))
    # Pulled together in the middle, the cloth has to go somewhere: up into the pleats.
    out = far * (0.052 + 0.030 * (0.5 + 0.5 * np.cos(a * 3 + 0.6)) * far + 0.014 * (np.abs(u * v)) ** 1.5)
    tall = 0.004 + 0.020 * np.clip(1.15 - far, 0, 1) ** 0.8 + 0.017 * pleat * np.clip(far * 2.4, 0, 1) * (1.12 - 0.75 * far)
    p = np.stack([np.cos(a) * out * 1.12, tall, np.sin(a) * out], -1)
    p[..., 0] += 0.010 * (pleat - 0.5) * np.sin(a * 5) * far
    uv = np.stack([u * 0.14, v * 0.10], -1)
    top = showing(Shape.grid(p.transpose(1, 0, 2), uv=uv.transpose(1, 0, 2)), (0, 1, 0))
    return top.thicken(0.0024).smooth(65)


def take_rag() -> Tool:
    """A pyjama leg. Its stripes are the only thing on it that isn't oil."""
    s = _striped(_dropped(), 0.28 / 16)
    s.paint('wet', patchy(0.045, 0.5, 5) * 0.8).paint('dirt', patchy(0.045, 0.5, 5)).wear(bare=0).stand()
    return Tool(s, 0.05, (Grip('rag', (float(s.middle[0]), float(s.high[1]) - 0.002, float(s.middle[2])), PINCH, '-z'),), lods=(0.5,))


def piece_rag() -> Tool:
    s = _sheet(0.150, 0.026, 14, 2, lambda x, z: 0.0045 + 0.0035 * np.sin(x * 75) + 0.0016 * np.cos(z * 170), 0.0024, ('weave', 'rag_grey'), 0.004, 9, 60)
    s.v[:, 2] += 0.010 * np.sin(s.v[:, 0] * 28)
    s.material('weave', 'rag_red', where=lambda p, n: np.abs((p[:, 0] / 0.026) % 1 - 0.5) < 0.17)
    threads = [limb([(0.071, 0.006, 0.006 + q), (0.082, 0.004, 0.012 + q * 1.6), (0.088, 0.0015, 0.010 + q * 2.2)], [0.0008, 0.0007, 0.0004], 3, ('weave', 'rag_grey')) for q in (-0.006, 0.003)]
    return Tool(join(s.stand().paint('dirt', patchy(0.03, 0.45, 2) * 0.8), *threads).wear(bare=0), 0.01, (Grip('key', (-0.05, 0.0095, 0.0), PINCH, '-z'),), lods=())


def on_rag() -> Tool:
    """A bandage, as for a finger: wound, tied, and already wet through."""
    xs = np.array([-0.034, -0.030, -0.0225, -0.0165, -0.0085, -0.003, 0.0045, 0.0105, 0.018, 0.0235, 0.030, 0.034])
    body = _sleeve(list(zip((0.0020, 0.0050, 0.0036, 0.0064, 0.0046, 0.0076, 0.0054, 0.0080, 0.0056, 0.0072, 0.0056, 0.0022), xs)), ('weave', 'rag_grey'), 15, 0.0011, 5)
    body.material('weave', 'rag_red', where=lambda p, n: (np.searchsorted(xs, p[:, 0]) % 4 == 0))
    # Wound at a slant, as anybody would.
    body.v[:, 0] += body.v[:, 2] * 0.16
    top = np.array([0.004, HOSE + 0.0125, 0.003])
    knot = _knot(top, 0.0062, ('weave', 'rag_red'), 8)
    ears = [_tail([top, top + [s * 0.011, 0.010, 0.004], top + [s * 0.026, 0.0125 - s * 0.003, 0.010], top + [s * 0.036, 0.004, 0.014]], 0.0135, 0.0026, ('weave', 'rag_grey')) for s in (-1, 1)]
    whole = join(body, knot, *ears)
    return Tool(whole.paint('wet', near((0.0, -0.022, 0.0), 0.024) * 0.9).paint('dirt', near((0.0, -0.022, 0.0), 0.03) * 0.7 + patchy(0.02, 0.4, 5) * 0.5).wear(bare=0), 0.02, lods=(0.5,), props={'on': 'hose'})