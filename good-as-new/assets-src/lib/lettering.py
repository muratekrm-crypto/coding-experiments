"""Letters as solid things, from open font files in lib/fonts (their licences lie beside them)."""
from pathlib import Path

import bpy
import numpy as np

from .curves import area
from .shape import Shape, join
from .solids import _lift, fill, inset, inside, tidy

FONTS = Path(__file__).parent / 'fonts'
_fonts: dict[str, bpy.types.VectorFont] = {}


def _font(name: str):
    if name not in _fonts:
        file = FONTS / f'{name}.ttf'
        if not file.exists():
            raise ValueError(f"no font '{name}'. There are: {', '.join(sorted(f.stem for f in FONTS.glob('*.ttf')))}")
        _fonts[name] = bpy.data.fonts.load(str(file))
    return _fonts[name]


def outlines(words: str, size: float, font='plate', spacing=1.0, line=1.1, align='centre', fine=1.0) -> list[list[np.ndarray]]:
    """Every separate piece of ink as [outside, hole, hole …], flat, around the origin. `size` is the
    height of a capital letter."""
    face = _font(font)
    curve = bpy.data.curves.new('text', 'FONT')
    curve.font, curve.body = face, words
    curve.space_character, curve.space_line = spacing, line
    curve.align_x = {'left': 'LEFT', 'centre': 'CENTER', 'right': 'RIGHT'}[align]
    curve.fill_mode = 'NONE'
    curve.resolution_u = 4
    loops = _loops(curve)
    curve.body = 'H'
    high = np.ptp(np.concatenate(_loops(curve))[:, 1])
    bpy.data.curves.remove(curve)
    k = size / high
    loops = [_thin(q * k, size * 0.006 / fine) for q in loops]
    loops = [q for q in loops if len(q) > 2 and abs(area(q)) > size * size * 1e-5]
    # A font may wind its shapes either way, so what is a hole is decided by what it lies in.
    depth = [sum(bool(inside(q[:1], [o])[0]) for j, o in enumerate(loops) if j != i) for i, q in enumerate(loops)]
    pieces = []
    for i, q in enumerate(loops):
        if depth[i] % 2 == 0:
            holes = [o for j, o in enumerate(loops) if depth[j] == depth[i] + 1 and inside(o[:1], [q])[0]]
            pieces.append([q if area(q) > 0 else q[::-1], *[h if area(h) < 0 else h[::-1] for h in holes]])
    flat = np.concatenate([p[0] for p in pieces])
    middle = np.array([(flat[:, 0].min() + flat[:, 0].max()) / 2 if align == 'centre' else 0.0, 0.0])
    lines = words.count('\n')
    middle[1] = size / 2 - lines * line * size * 0.7 if lines == 0 else (flat[:, 1].min() + flat[:, 1].max()) / 2
    return [[c - middle for c in p] for p in pieces]


def _loops(curve) -> list[np.ndarray]:
    o = bpy.data.objects.new('text', curve)
    mesh = bpy.data.meshes.new_from_object(o)
    bpy.data.objects.remove(o)
    v = np.empty(len(mesh.vertices) * 3, np.float32)
    mesh.vertices.foreach_get('co', v)
    e = np.empty(len(mesh.edges) * 2, np.int32)
    mesh.edges.foreach_get('vertices', e)
    bpy.data.meshes.remove(mesh)
    v = v.reshape(-1, 3)[:, :2].astype(float)
    beside: dict[int, list[int]] = {}
    for a, b in e.reshape(-1, 2).tolist():
        beside.setdefault(a, []).append(b)
        beside.setdefault(b, []).append(a)
    loops, seen = [], set()
    for start in sorted(beside):
        if start in seen:
            continue
        loop, at, last = [], start, None
        while at not in seen:
            seen.add(at)
            loop.append(at)
            last, at = at, next((n for n in beside[at] if n != last and n not in seen), start)
        loops.append(v[loop])
    return loops


def _thin(q: np.ndarray, miss: float) -> np.ndarray:
    """Leaves out points of a closed outline that nobody would miss (Douglas and Peucker)."""
    keep = np.ones(len(q), bool)
    keep[1:] = np.linalg.norm(np.diff(q, axis=0), axis=1) > miss * 0.1
    q = q[keep]
    if len(q) < 4:
        return q
    a = int(np.argmin(q[:, 0] + q[:, 1]))
    q = np.roll(q, -a, 0)
    b = int(np.argmax(np.linalg.norm(q - q[0], axis=1)))
    closed = np.concatenate([q, q[:1]])
    chosen = {0, b}
    stack = [(0, b), (b, len(q))]
    while stack:
        i, j = stack.pop()
        if j - i < 2:
            continue
        d = closed[j] - closed[i]
        away = np.abs(np.cross(np.append(d, 0), np.column_stack([closed[i + 1:j] - closed[i], np.zeros(j - i - 1)]))[:, 2]) / max(np.linalg.norm(d), 1e-12)
        k = int(np.argmax(away))
        if away[k] > miss:
            k += i + 1
            chosen.add(k)
            stack += [(i, k), (k, j)]
    return q[sorted(chosen)]


def text(words: str, size: float, depth=None, font='plate', style='raised', spacing=1.0, line=1.1, align='centre',
         edge=None, fine=1.0) -> Shape:
    """Letters lying on y = 0, to be read from above with their top towards -Z.

    style     'raised' with rounded edges and no underside, 'flat' like thick paint, or 'cutter',
              closed, for `sign.cut(text(…, style='cutter').move(…), r=.0004)`
    font      'plate' narrow and plain, 'slab' heavy like an old sign, 'brush' painted by hand,
              'badge' a slanted car badge
    size      height of a capital letter; `fine` 0.5 saves triangles on small print, 2 is for close up
    Letters face up; `.aim('z')` stands them up, `wrap(shape, r)` lays them round a cylinder.
    """
    if style not in ('raised', 'flat', 'cutter'):
        raise ValueError(f"no style '{style}': raised, flat or cutter")
    depth = depth or {'raised': size * 0.09, 'flat': size * 0.012, 'cutter': size * 0.12}[style]
    edge = min(depth * 0.45, size * 0.018) if edge is None else edge
    parts = []
    for contours in outlines(words, size, font, spacing, line, align, fine):
        if style == 'raised':
            rims = [(0, 0.0), (0, depth - edge), (edge * 0.35, depth - edge * 0.25), (edge, depth)]
        elif style == 'flat':
            rims = [(0, 0.0), (0, depth)]
        else:
            rims = [(0, -depth), (0, depth)]
        for c in contours:
            parts.append(Shape.grid(np.stack([_lift(inset(c, d), y) for d, y in rims], 1), True, False))
        top = [inset(c, rims[-1][0]) for c in contours]
        face, tris = fill(top)
        parts.append(Shape.from_faces(_lift(face, depth), tris))
        if style == 'cutter':
            parts.append(Shape.from_faces(_lift(face, -depth), [t[::-1] for t in tris]))
    shape = tidy(join(parts)).project(seed=1)
    return shape.wear(bare=0) if style == 'flat' else shape  # paint this thin has no edge to rub


def wrap(shape: Shape, r: float) -> Shape:
    """Lays something flat, such as a text, round a cylinder of radius `r` that stands on Y. It ends
    up on the +Z side."""
    def f(p):
        a = p[:, 0] / r
        return np.stack([np.sin(a) * (r + p[:, 1]), -p[:, 2], np.cos(a) * (r + p[:, 1])], 1)
    return shape.warp(f)
