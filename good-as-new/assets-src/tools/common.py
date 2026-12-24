"""How a tool gets into the pack: lying as it rests on a table, with its weight, its shadow and the ways a hand takes it.

Everything is modelled in metres where it lies: on y = 0, long side along x, working end towards +x. `lay` moves
its origin under its middle, so a node of the pack can be set down anywhere as it is.
"""
from dataclasses import dataclass, field

import numpy as np

from lib import Pack, Shape, chance, join, lathe, near
from lib.lean import face, ink, showing, stroke
from lib.shape import direction, unit, vec

# Grips of src/hands/grips.ts a tool may ask for.
HOLDS = ('rest', 'spanner', 'ratchet', 'screwdriver', 'pliers', 'rod', 'lamp', 'rag', 'bottle', 'tea', 'nut', 'heavy', 'hose',
         'belt', 'warmth', 'point', 'press', 'shake', 'chalk', 'key')


@dataclass
class Grip:
    """A hand lies against `at`. `out` leads from its palm into the thing, `thumb` is the side its thumb is on."""
    hold: str
    at: tuple
    out: object = '-y'
    thumb: object = 'x'
    name: str = ''


@dataclass
class Part:
    """What moves on a tool: about `axis` through `at` between two angles, or along it between two lengths."""
    name: str
    shape: Shape
    at: tuple
    axis: object = 'y'
    turns: tuple | None = None
    slides: tuple | None = None
    draw: str = 'set'
    props: dict = field(default_factory=dict)
    parts: tuple = ()
    grips: tuple = ()


@dataclass
class Tool:
    body: Shape
    kg: float
    grips: tuple = ()
    parts: tuple = ()
    points: dict = field(default_factory=dict)
    lods: tuple = (0.4,)
    allow: tuple = ()
    draw: str = 'set'
    props: dict = field(default_factory=dict)


def _all(parts):
    for p in parts:
        yield p.shape
        yield from _all(p.parts)


def lay(pack: Pack, id: str, tool: Tool, x=0.0, z=0.0, turn=0.0, y=0.0, tilt=(0, 0), prefix='take:', parent=None, touch=0.7, **props):
    """Puts a tool down with its middle at (x, y, z). `points` are places the game needs, such as the middle of a ring;
    `shade` is half the width and half the depth of the shadow under it."""
    whole = join(tool.body, *_all(tool.parts))
    low = whole.v[whole.v[:, 1] < whole.low[1] + max(0.02, whole.size[1] * 0.3)]
    middle = (low.min(0) + low.max(0)) / 2
    off = -vec(middle[0], whole.low[1], middle[2])
    half = np.ptp(low, 0)[[0, 2]] / 2
    points = {k: np.round(vec(p) + off, 5) if np.size(p) == 3 else p for k, p in tool.points.items()}
    node = pack.add(f'{prefix}{id}', tool.body.copy().move(off), at=(x, y, z), turn=(tilt[0], turn, tilt[1]), parent=parent, lods=tool.lods,
                    touch=touch, allow=tool.allow, draw=tool.draw, kg=tool.kg, shade=np.round(half, 4), tall=round(float(whole.size[1]), 4), **points, **tool.props, **props)
    _hold(node, id, tool.grips, off)
    _move(node, id, tool.parts, off, tool.allow)
    return node


def _hold(node, id, grips, off) -> None:
    for g in grips:
        if g.hold not in HOLDS:
            raise ValueError(f"no hold '{g.hold}'")
        out, thumb = direction(g.out), direction(g.thumb)
        thumb = unit(thumb - out * (out @ thumb))
        node.add(f'grip:{id}{g.name}', at=vec(g.at) + off, aim=out, up=np.cross(out, thumb), hold=g.hold)


def _move(node, id, parts, off, allow) -> None:
    for p in parts:
        how = dict(p.props)
        if p.turns is not None or p.slides is not None:
            how['axis'] = np.round(direction(p.axis), 5)
        if p.turns is not None:
            how['turns'] = p.turns
        if p.slides is not None:
            how['slides'] = p.slides
        at = vec(p.at) + off
        child = node.add(p.name, p.shape.copy().move(off), pivot=at, draw=p.draw, touch=0.7, allow=('floating', *allow), **how)
        _hold(child, id, p.grips, off - at)
        _move(child, id, p.parts, off - at, allow)


# --- how old things look ------------------------------------------------------------------------------------

def digits(words: str, size: float, colour='charcoal', font='plate') -> Shape:
    """Stamped with a hammer and black with old dirt: only the dirt is modelled."""
    return ink(words, size, font, fine=0.25).material('paint', colour, clean=True)


def scratched(lines, wide=0.0007, colour='charcoal') -> Shape:
    """Scratched in with a nail, when tools still had owners. Lines of (x, y) lying on y = 0."""
    return join([face(stroke(line, wide)) for line in lines]).material('paint', colour, clean=True)


def bound(curve, r: float, start: float, end: float, turns: int, thick: float, material, seed=1) -> Shape:
    """Tape, twine or wire wound round a handle: turns that overlap and don't quite agree."""
    rng = chance('bound', r, start, end, seed=seed)
    length = curve.length * (end - start)
    n = 9
    a = np.linspace(0, turns * 2 * np.pi, turns * n + 1)
    t = start + (end - start) * np.clip(np.linspace(0, 1, len(a)) + 0.02 * np.sin(a * 0.21 + rng.uniform(0, 6)), 0, 1)
    pos, side, up, _ = curve.frames(np.sort(t))
    lay_ = r + thick * (0.55 + 0.25 * np.sin(a * 0.37 + 1))
    line = pos + side * (np.cos(a) * lay_)[:, None] + up * (np.sin(a) * lay_)[:, None]
    wide = length / turns * 1.25
    ahead = curve.tangent(np.sort(t))
    out = side * np.cos(a)[:, None] + up * np.sin(a)[:, None]
    # A flat band seen from outside: two rims that go down, a back between them.
    rows = np.stack([line - ahead * wide / 2 - out * thick * 0.7, line - ahead * wide * 0.36 + out * thick * 0.5,
                     line + ahead * wide * 0.36 + out * thick * 0.2, line + ahead * wide / 2 - out * thick * 0.9], 1)
    shape = Shape.grid(rows)
    if ((shape.face_centres() - curve.at((start + end) / 2)) * shape.face_vectors()).sum() < 0:
        shape._turn_inside_out()
    return shape.smooth(38).project().material(*material).wear(bare=0.15)


def lying(shape: Shape, axis='x') -> Shape:
    """Turned things are made standing up. This lays them down with their top towards +x, or -z."""
    return shape.turn(z=-90) if axis == 'x' else shape.turn(x=-90)


def rings(rows, sides=14, material=None, smooth=55, wobble=None, seed=None) -> Shape:
    """`lathe` with so many sides and no rounding: for things that need few triangles. Radius and height in metres."""
    shape = lathe(rows, sides=sides, wobble=wobble, seed=seed).smooth(smooth)
    return shape.material(*material) if material else shape


def turned_wood(rows, sides=14, squash=1.0, seed=1, colour='oak', shine=0.25) -> Shape:
    """A handle: wood on a lathe, then a few ten thousand hands. `squash` makes it oval."""
    shape = rings(rows, sides, wobble=0.0008, seed=seed).scale(1, 1, squash)
    shape.project(grain='y')
    return shape.material('wood', colour, shine).wear(bare=0.2, dirt=0.7)


def held(shape: Shape, at, r: float, much=0.8, dark=0.35) -> Shape:
    """Where the hand has always been: the dirt went into the pores and then got polished."""
    return shape.paint('wet', near(at, r) * (much * 0.5)).paint('dirt', near(at, r) * dark)


def label(flat: Shape, r, squash=1.0, lift=0.0004) -> Shape:
    """Lays paper or print round something turned, its middle towards +z. `r` is its radius, or tells it for a height."""
    radius = r if callable(r) else (lambda y: np.full(len(y), float(r)))

    def f(p):
        y = -p[:, 2]
        k = radius(y) + lift + p[:, 1]
        a = p[:, 0] / np.maximum(radius(y), 1e-4)
        return np.stack([np.sin(a) * k, y, np.cos(a) * k * squash], 1)
    return flat.warp(f)


def paper(w: float, h: float, colour, y=0.0, craft='paper', cuts=8, torn=0.0, seed=1) -> Shape:
    """A flat piece of paper around (0, y), fine enough to be laid round a tin. `torn` eats into its edges."""
    x, z = np.meshgrid(np.linspace(-w / 2, w / 2, cuts + 1), np.linspace(-h / 2, h / 2, 5))
    p = np.stack([x, 0 * x, z - y], -1)
    if torn:
        rng = chance('torn', w, h, seed=seed)
        p[0, :, 2] += rng.uniform(0, torn, cuts + 1) * (rng.random(cuts + 1) > 0.4)
        p[:, -1, 0] -= rng.uniform(0, torn * 1.6, 5)
        p[-1, :, 2] -= rng.uniform(0, torn * 0.6, cuts + 1)
    return showing(Shape.grid(p), (0, 1, 0)).project(seed=seed).material(craft, colour).wear(bare=0)


def printed(words: str, size: float, colour: str, x=0.0, y=0.0, font='slab', step=None, craft='paper', turn=0.0, fine=None, level=0.0004) -> Shape:
    """Print on a label: read from the front once the label is wrapped."""
    w = ink(words, size, font, fine=fine or (0.35 if size > 0.0065 else 0.15))
    if step:
        w.dense(step)
    return w.turn(y=turn).move(x, level, -y).material(craft, colour, clean=True).wear(bare=0)


def flat(outline, colour, x=0.0, y=0.0, level=0.0003, craft='paper', step=None) -> Shape:
    """A printed patch of one colour. One that will be laid round something needs a `step`."""
    s = face(np.asarray(outline, float) + [x, y])
    return (s.dense(step) if step else s).move(0, level, 0).material(craft, colour, clean=True).wear(bare=0)
