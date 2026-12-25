"""What houses in this street are covered with: windows, washing, water tanks, aerials, chimneys, cold boxes.

All of it is seen from ten metres or more. Panes are drawn opaque, with whatever hangs behind them painted
on the same glass; through real panes one would look into rooms nobody has built.
"""
import numpy as np

from lib import *
from lib.lean import brick, cut_out, face, peg, showing, wire
from lib.shape import vec
from shop.building_parts import strip
from shop.building_skin import box_, smear

from street.front_plan import Front, low_ball, quad, rope_line


# --- windows ---------------------------------------------------------------------------------------------------

def drape(x0, x1, y0, y1, look, y=0.0, folds=5, seed=1, scallop=0.0) -> Shape:
    """A curtain as one sees it through a pane, lying on its back."""
    n = folds * 2
    rng = chance('drape', folds, seed=seed)
    x = np.linspace(x0, x1, n + 1) + rng.normal(0, 0.006, n + 1)
    x[0], x[-1] = x0, x1
    deep = y + 0.012 * (np.arange(n + 1) % 2)
    low = y0 + scallop * (np.arange(n + 1) % 2) + rng.normal(0, 0.004, n + 1)
    return showing(Shape.grid(np.stack([np.column_stack([x, deep, -low]), np.column_stack([x, deep, np.full(n + 1, -y1)])])), (0, 1, 0)).smooth(20).project(grain='z', seed=seed).material(*look)


def window(front: Front, x, y, w, h, frame=('paint', 'white', -0.3), dark='ink', behind=(), bars=(0.5,), rails=(), deep=0.10, sill=('concrete', 'concrete'), wide=0.055, seed=1, lintel=None) -> tuple[tuple, Shape]:
    """The hole for the wall, and what is in it. `behind` holds drawings on a field from 0 to 1 each way,
    already made; `bars` and `rails` are where the frame divides, as shares."""
    parts = [face(box_(-w / 2, w / 2, 0, h), 0.0).material('lens', dark, 0.2)]
    parts += list(behind)
    lines = [((-w / 2, 0), (-w / 2, h)), ((w / 2, 0), (w / 2, h)), ((-w / 2, 0), (w / 2, 0)), ((-w / 2, h), (w / 2, h))]
    lines += [((-w / 2 + w * k, 0), (-w / 2 + w * k, h)) for k in bars] + [((-w / 2, h * k), (w / 2, h * k)) for k in rails]
    iron = join(*[strip(p, q, wide * (1.5 if i < 4 else 1.0), 0.045, 0.045) for i, (p, q) in enumerate(lines)])
    parts.append(iron.material(*frame).project(seed=seed))
    s = [front.lay(join(*parts), x, y, -deep)]
    if sill:
        s.append(front.block(x - w / 2 - 0.09, x + w / 2 + 0.09, y - 0.075, y + 0.005, -deep, 0.075, 0.01, open_=(front.back,)).turn(z=float(chance('sill', seed).normal(0, 0.4)), at=(x, y, 0)).material(*sill))
    if lintel:
        s.append(front.block(x - w / 2 - 0.16, x + w / 2 + 0.16, y + h + 0.01, y + h + 0.16, -0.02, 0.03, 0.008, open_=(front.back,)).material(*lintel))
    return (x - w / 2, x + w / 2, y, y + h), join(*s)


def lit(pack: Pack, name: str, front: Front, *panes) -> None:
    """Somebody is at home: a pane that shines between the glass and the curtain of windows (x, y, w, h). Like
    every `glow:` it is hidden until the game shows it."""
    shine = join(*[front.lay(face(box_(-w / 2, w / 2, 0, h)), x, y, -0.0955) for x, y, w, h in panes])
    pack.add(f'glow:{name}', shine.material('glow', 'glow_warm', glow=True), allow=('floating',))


def shutters(front: Front, x, y, w, h, look=('wood_painted', 'green'), seed=1, gap=0.012, fallen=0.0) -> Shape:
    """Two leaves of boards, closed. `fallen` degrees for a leaf that hangs from one hinge."""
    parts = []
    for s in (-1, 1):
        leaf = [cut_out(rect(w / 2 - gap, h, 0.004), 0.03, 0.004, back=False)]
        leaf += [strip((-w / 4 + 0.05, h * k), (w / 4 - 0.05, h * k), 0.09, 0.052, 0.024) for k in (-0.34, 0.34)]
        leaf.append(strip((-w / 4 + 0.07, -h * 0.32), (w / 4 - 0.07, h * 0.32 * s), 0.07, 0.048, 0.02))
        leaf = join(*leaf)
        if s > 0 and fallen:
            leaf.turn(y=fallen, at=(w / 4, 0, -h / 2))
        parts.append(leaf.move(s * w / 4, 0, -h / 2))
    return front.lay(join(*parts).material(*look).project(grain='z', seed=seed).paint('bare', lambda p, n: 0.35 * (np.sin(p[:, 0] * 31 + p[:, 1] * 9) > 0.4)), x, y, 0.004)


# --- on ropes and roofs ----------------------------------------------------------------------------------------

def _garment(kind: str, look, size: float, seed: int) -> Shape:
    """One thing on a line, hanging from y = 0 in the plane of x and y."""
    q = {
        'shirt': [(-.24, 0), (-.08, -.02), (0, -.05), (.08, -.02), (.24, 0), (.42, -.36), (.31, -.42), (.22, -.22), (.23, -.66), (0, -.68), (-.23, -.65), (-.22, -.22), (-.31, -.42), (-.42, -.36)],
        'vest': [(-.15, 0), (-.11, -.14), (0, -.2), (.11, -.14), (.15, 0), (.2, 0), (.2, -.2), (.24, -.3), (.24, -.7), (-.24, -.7), (-.24, -.3), (-.2, -.2), (-.2, 0)],
        'trousers': [(-.2, 0), (.2, 0), (.25, -.92), (.08, -.94), (0, -.36), (-.08, -.94), (-.25, -.92)],
        'overall': [(-.12, 0), (-.13, -.18), (.13, -.18), (.12, 0), (.17, 0), (.2, -.3), (.25, -1.1), (.08, -1.12), (0, -.6), (-.08, -1.12), (-.25, -1.1), (-.2, -.3), (-.17, 0)],
        'sock': [(-.05, 0), (.05, 0), (.05, -.2), (.16, -.27), (.13, -.33), (-.02, -.31), (-.05, -.24)],
        'pants': [(-.2, 0), (.2, 0), (.23, -.2), (.09, -.26), (0, -.2), (-.09, -.26), (-.23, -.2)],
    }.get(kind)
    rng = chance('garment', kind, seed=seed)
    if q is None:                       # a sheet, a towel, a rug: a width and a height
        w, h = (float(v) for v in kind.split('x'))
        n = max(2, int(w / 0.22))
        u, v = np.meshgrid(np.linspace(-w / 2, w / 2, n + 1), np.linspace(0, -h, 3))
        g = np.stack([u, v + 0.02 * np.cos(u / w * np.pi * 4), 0.05 * np.sin(u * 7 + seed) * (v / -h)], -1)
        s = Shape.grid(g)
    else:
        s = face(np.array(q, float) * size).aim('z', 'y')
        lean = rng.uniform(-0.12, 0.12)
        s.warp(lambda p: p + np.column_stack([p[:, 1] * lean * 0.4, 0 * p[:, 0], 0.09 * np.sin(p[:, 0] * 8 + seed) * -p[:, 1]]))
    s = showing(s, (0, 0, 1))
    return join(s, showing(s.copy(), (0, 0, -1)).move(0, 0, -0.006)).smooth(60).project(seed=seed).material(*look)


def washing(a, b, things, sag=0.12, seed=1, rope='wool_cream') -> Shape:
    """A line from a to b with (share, kind, look, size) pegged on it."""
    a, b = vec(a), vec(b)
    d = b - a
    turn = np.degrees(np.arctan2(-d[2], d[0]))
    parts = [rope_line(a, b, sag, 0.006, rope, 3, 8, 'rope')]
    for i, (t, kind, look, size) in enumerate(things):
        at = a + d * t - np.array([0, 1, 0]) * sag * (1 - (2 * t - 1) ** 2)
        parts.append(_garment(kind, look, size, seed * 17 + i).turn(y=turn).move(at + [0, 0.012, 0]))
    return join(*parts)


def tank(at, r=0.5, long=1.25, look=('sheet', 'zinc'), legs=0.55, turn=0.0, seed=1, upright=False) -> Shape:
    """A water tank on a trestle, because pressure is a matter of height."""
    if upright:
        body = lathe([(0, 0), (r, 0.0), (r * 1.02, 0.06), (r, 0.1), *[(r * (1.0 if i % 2 else 1.035), 0.1 + (long - 0.3) * i / 6) for i in range(7)], (r * 0.93, long - 0.1), (r * 0.42, long), (r * 0.4, long + 0.07), (0, long + 0.08)], sides=14, wobble=0.006).smooth(50)
        body.move(0, legs, 0).material(*look)
    else:
        body = lathe([(0, 0), (r * 0.6, 0.02), (r * 0.95, 0.07), (r, 0.12), (r, long * 0.5 - 0.02), (r * 1.03, long * 0.5), (r, long * 0.5 + 0.02), (r, long - 0.12), (r * 0.95, long - 0.07), (r * 0.6, long - 0.02), (0, long)], sides=14, wobble=0.005).smooth(50)
        body.aim('x', 'y').move(-long / 2, legs + r, 0).material(*look)
        body = join(body, lathe([(r * 0.34, 0), (r * 0.34, 0.09), (0, 0.11)], sides=8, wobble=0).move(-long * 0.15, legs + r * 1.97, 0).material(*look))
    foot = r * 0.75
    legs_ = [peg((sx * long * 0.36 if not upright else sx * foot, -0.05, sz * foot), (sx * (long * 0.33 if not upright else foot * 0.9), legs + (0.12 if not upright else 0), sz * foot * 0.8), 0.022, 4) for sx in (-1, 1) for sz in (-1, 1)]
    legs_ += [peg((-long * 0.35 if not upright else -foot, legs * 0.4, s * foot * 0.92), (long * 0.35 if not upright else foot, legs * 0.75, s * foot * 0.86), 0.014, 4) for s in (-1, 1)]
    run = wire([(long * 0.2 if not upright else r * 0.7, legs + 0.1, 0), (long * 0.2 if not upright else r * 0.7, 0.12, 0.02), (long * 0.2 if not upright else r * 0.7, 0.05, r * 1.6)], 0.018, 5)
    s = join(body, join(*legs_).material('steel', 'iron', -0.3), run.material('sheet', 'zinc'))
    return s.turn(y=turn).move(at).paint('dirt', lambda p, n: 0.45 * (n[:, 1] > 0.3))


def sun_heater(at, turn=0.0, seed=1) -> Shape:
    """Hot water from the sun: a pane full of pipes with a barrel on top. There is one on every roof."""
    panel = cut_out(rect(1.0, 1.7, 0.02), 0.07, 0.01).material('sheet', 'aluminium')
    glass = [cut_out(rect(0.42, 1.55, 0.01), 0.012, 0.0, back=False).move(s * 0.225, 0.066, 0).material('lens', 'navy') for s in (-1, 1)]
    flat = join(panel, *glass).turn(x=48).move(0, 0.72, 0.35)
    barrel = lathe([(0, 0), (0.2, 0.02), (0.22, 0.06), (0.22, 1.14), (0.2, 1.18), (0, 1.2)], sides=12, wobble=0.003).smooth(50).aim('x', 'y').move(-0.6, 1.5, -0.32).material('sheet', 'aluminium')
    legs = [peg((s * 0.46, -0.05, -0.42), (s * 0.46, 1.42, -0.36), 0.018, 4) for s in (-1, 1)] + [peg((s * 0.46, -0.05, 0.86), (s * 0.46, 0.2, 0.8), 0.018, 4) for s in (-1, 1)] + [peg((-0.46, 0.35, -0.41), (0.46, 0.9, -0.39), 0.012, 4)]
    return join(flat, barrel, join(*legs).material('steel', 'iron')).turn(y=turn).move(at).paint('dirt', lambda p, n: 0.4 * (n[:, 1] > 0.3))


def aerial(at, high=2.2, turn=0.0, seed=1, combs=6) -> Shape:
    """Turned until the picture stood still, then not touched again."""
    rng = chance('aerial', seed)
    parts = [peg((0, -0.1, 0), (0.03, high, 0.02), 0.018, 4), peg((-0.55, high - 0.12, 0), (0.75, high - 0.05, 0), 0.012, 4)]
    for i in range(combs):
        x = -0.5 + i * 1.2 / (combs - 1)
        long = 0.42 - 0.045 * i
        parts.append(peg((x, high - 0.11 + 0.05 * (x + 0.5), -long), (x, high - 0.11 + 0.05 * (x + 0.5) + rng.normal(0, 0.03), long), 0.007, 3))
    return join(*parts).turn(y=turn).move(at).material('sheet', 'aluminium')


def dish(at, turn=0.0, r=0.42, colour='grey_warm') -> Shape:
    q = lathe([(0, 0), (r * 0.5, 0.035), (r, 0.15), (r * 0.985, 0.165), (r * 0.5, 0.05), (0, 0.016)], sides=14, wobble=0).smooth(60)
    bowl = join(q.material('paint', colour, -0.2), wire([(0, 0.0, r * 0.95), (0, 0.42, 0.06)], 0.011, 4).material('steel', 'iron'), low_ball(0.045, 6, 4).move(0, 0.43, 0.05).material('paint', 'charcoal'))
    return join(bowl.turn(x=52).move(0, 0.62, 0.1), peg((0, -0.05, 0), (0, 0.66, 0.02), 0.024, 4).material('steel', 'iron')).turn(y=turn).move(at)


def chimney(at, w=0.42, high=1.1, look=('plaster', 'brick'), hat=True, seed=1) -> Shape:
    s = [brick(w, high, w * 0.85, 0.015, wobble=0.006, seed=seed, open_=('-y',)).material(*look), brick(w + 0.12, 0.09, w * 0.85 + 0.12, 0.014, seed=seed).move(0, high - 0.01, 0).material('concrete', 'concrete')]
    if hat:
        s += [peg((dx * w * 0.35, high + 0.06, 0), (dx * w * 0.3, high + 0.34, 0), 0.016, 4).material('steel', 'iron') for dx in (-1, 1)]
        s.append(lathe([(0, 0.0), (w * 0.62, 0), (0, 0.17)], sides=9, wobble=0.004).move(0, high + 0.32, 0).material('rust', 'rust'))
    return join(*s).move(at).paint('dirt', lambda p, n: np.clip((p[:, 1] - at[1] - high * 0.5) / high, 0, 0.8))


def pipe_chimney(at, high=1.4, r=0.075, look=('rust', 'rust')) -> Shape:
    """A stove pipe that comes out of a wall, goes up and puts on a hat."""
    x, y, z = at
    s = join(peg((x, y, z), (x, y + high, z), r, 9), lathe([(0, 0), (r * 2.1, 0), (0, r * 1.5)], sides=9, wobble=0).move(x + 0.01, y + high + 0.07, z), *[peg((x + d * r, y + high - 0.03, z), (x + d * r * 1.1, y + high + 0.09, z), 0.007, 3) for d in (-1, 1)])
    return s.material(*look)


def cold_box(front: Front, x, y, seed=1, colour='chalk') -> Shape:
    """An air conditioner on two irons, dripping on whoever waits below."""
    fan = join(face(disc(0.19, 14), 0.0).material('rubber', 'charcoal'), *[face(rect(0.37, 0.012, 0), 0.006).turn(y=a).material('paint', 'grey_warm') for a in (0, 45, 90, 135)])
    body = front.block(x - 0.4, x + 0.4, y, y + 0.55, 0.12, 0.42, 0.016, open_=(front.back,)).material('paint', colour, -0.3)
    irons = [front.block(x + s * 0.28 - 0.02, x + s * 0.28 + 0.02, y - 0.05, y - 0.005, 0.0, 0.46, 0.004).material('rust', 'rust') for s in (-1, 1)]
    return join(body, front.lay(fan, x + 0.1 * front.s, y + 0.27, 0.426), *irons).paint('dirt', lambda p, n: 0.35 + 0.3 * (n[:, 1] > 0.5))


def flowerpot(at, r=0.1, plant='green', colour=('paint', 'orange', -0.4), seed=1, high=0.28) -> Shape:
    pot = lathe([(0, 0), (r * 0.75, 0), (r, r * 1.5), (r * 1.08, r * 1.5), (r * 1.08, r * 1.8), (0, r * 1.7)], sides=9, wobble=0.003).material(*colour)
    rng = chance('pot', seed)
    leaves = [low_ball(r * rng.uniform(0.6, 1.0), 6, 4).wobble(r * 0.25, r, seed + i).move(*(rng.normal(0, r * 0.5, 3) * [1, 0, 1]), ).move(0, r * 1.7 + high * rng.uniform(0.2, 0.7), 0) for i in range(4)]
    return join(pot, join(*leaves).smooth(40).project(seed=seed).material('sponge', plant)).move(at)


def gutter(front: Front, x, y0, y1, out=0.07, r=0.045, look=('sheet', 'zinc'), kink=0.0) -> Shape:
    z = front.z + front.s * out
    s = wire([(x, y1, z - front.s * 0.12), (x, y1 - 0.12, z), (x, (y0 + y1) / 2, z), (x + kink, (y0 + y1) / 2 - 0.2, z), (x + kink, y0 + 0.12, z), (x + kink, y0, z + front.s * 0.14)], r, 7)
    ties = [front.block(x + (kink if h < (y0 + y1) / 2 - 0.2 else 0) - r * 1.3, x + (kink if h < (y0 + y1) / 2 - 0.2 else 0) + r * 1.3, h, h + 0.03, 0.0, out + r * 1.05, 0.004) for h in (y0 + 0.6, y1 - 0.5)]
    return join(s, *ties).material(*look)


def balcony(front: Front, x0, x1, y, deep=0.9, rail=('paint', 'green_dark', -0.3), slab=('concrete', 'concrete'), kind=0, seed=1) -> Shape:
    """A slab and a rail. `kind`: 0 upright bars, 1 crosses, 2 sheet metal below and one bar above."""
    parts = [front.block(x0, x1, y - 0.14, y, -0.02, deep, 0.016, (2, 0, 0), open_=(front.back,), wobble=0.006).material(*slab)]
    z = lambda out: front.z + front.s * out
    iron = [peg((x0 + 0.04, y + 0.9, z(deep - 0.04)), (x1 - 0.04, y + 0.9, z(deep - 0.04)), 0.02, 4)]
    iron += [peg((x, y + 0.9, z(0)), (x, y + 0.9, z(deep - 0.04)), 0.018, 4) for x in (x0 + 0.04, x1 - 0.04)]
    w = x1 - x0 - 0.08
    if kind == 2:
        tin = [front.lay(cut_out(rect(w, 0.62, 0.01), 0.012, 0.003), (x0 + x1) / 2, y + 0.42, deep - 0.045)]
        iron += [peg((x, y - 0.02, z(deep - 0.04)), (x, y + 0.9, z(deep - 0.04)), 0.014, 4) for x in np.linspace(x0 + 0.04, x1 - 0.04, 4)]
        parts.append(join(*tin).material('paint', rail[1], -0.4))
    else:
        n = max(5, int(w / 0.17))
        for i in range(n + 1):
            x = x0 + 0.04 + w * i / n
            iron.append(peg((x, y - 0.02, z(deep - 0.04)), (x if kind == 0 or i in (0, n) else x + w / n * (1 if i % 2 else -1), y + 0.9, z(deep - 0.04)), 0.009, 4))
        for k in (1, 2, 3, 4):
            iron += [peg((x, y - 0.02, z((deep - 0.04) * k / 5)), (x, y + 0.9, z((deep - 0.04) * k / 5)), 0.009, 3) for x in (x0 + 0.04, x1 - 0.04)]
        iron.append(peg((x0 + 0.04, y + 0.1, z(deep - 0.04)), (x1 - 0.04, y + 0.1, z(deep - 0.04)), 0.012, 4))
    return join(*parts, join(*iron).material(*rail))


def newspaper(w, h, seed=1) -> list[Shape]:
    """Panes papered over from inside, one sheet at a time."""
    rng = chance('newspaper', w, seed=seed)
    out = []
    for i in range(3):
        for j in range(2):
            if rng.random() < 0.9:
                q = smear(((j - 0.5) * w * 0.48, h * (i + 0.5) / 3), w * 0.5, h * 0.35, seed * 7 + i * 2 + j, rng.uniform(-6, 6))
                q = np.clip(q, (-w / 2, 0), (w / 2, h))
                out.append(face(q, 0.008 + 0.004 * ((i + j) % 2)).material('lens', ('paper_yellow', 'paper', 'chalk')[int(rng.integers(3))], -0.6))
    return out


def roof_edge(front: Front, x0, x1, y, deep=0.3, over=0.12, look=('concrete', 'concrete'), seed=1) -> Shape:
    return front.block(x0, x1, y, y + 0.09, -deep, over, 0.015, (3, 0, 0), wobble=0.008).material(*look)


def slab_roof(front: Front, x0, x1, y, deep, look=('concrete', 'concrete_dark')) -> Shape:
    """The flat top of a house, for whoever looks down from the hill."""
    a, b = front.z, front.z - front.s * deep
    return showing(quad((x0, y, a), (x1, y, a), (x1, y, b), (x0, y, b)), (0, 1, 0)).material(*look)


def body(front: Front, x0, x1, y1, deep, look, y0=0.0) -> Shape:
    """The sides and the back of a house. Its front is a wall of its own."""
    a, b = front.z, front.z - front.s * deep
    return join(showing(quad((x0, y0, a), (x0, y0, b), (x0, y1, b), (x0, y1, a)), (-1, 0, 0)), showing(quad((x1, y0, a), (x1, y0, b), (x1, y1, b), (x1, y1, a)), (1, 0, 0)),
                showing(quad((x0, y0, b), (x1, y0, b), (x1, y1, b), (x0, y1, b)), (0, 0, -front.s))).material(*look)
