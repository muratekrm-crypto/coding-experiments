"""Finds a place in the lightmap for every still surface.

Walls, floor and roof are drawn as one picture each, looked at from the room, however many tiles they
are made of: no seams, and nothing wasted on the sides of a tile. Everything else is unwrapped by
Blender and its pieces are packed as rectangles.
"""
import types
from dataclasses import dataclass, field
from pathlib import Path

import bpy
import numpy as np
from PIL import Image, ImageDraw

from lib.packfile import VERSION, Writer
from lib.shape import unit

GUTTER = 2      # pixels between two pieces


@dataclass
class Piece:
    """A rectangle of the lightmap. Its size is in metres until it is packed."""
    wide: float
    high: float
    fine: float
    x: int = 0
    y: int = 0

    def pixels(self, scale: float) -> tuple[int, int]:
        # From the middle of the first pixel to the middle of the last, so that nothing is cut off.
        return tuple(int(np.ceil(max(1.0, s * self.fine * scale))) + 1 + GUTTER for s in (self.wide, self.high))

    def at(self, flat: np.ndarray, scale: float) -> np.ndarray:
        """From metres on the piece to pixels of the lightmap."""
        return np.array([self.x, self.y]) + 0.5 + GUTTER / 2 + flat * self.fine * scale


@dataclass
class Part:
    """A lit thing. `on` says which corners of its triangles lie where on which piece."""
    thing: object
    on: list[tuple[Piece, np.ndarray, np.ndarray]] = field(default_factory=list)
    sheets: list = field(default_factory=list)
    uv: np.ndarray | None = None           # per corner of the triangles, in pixels


def _smart(p: np.ndarray, faces: np.ndarray) -> np.ndarray:
    """Blender's own unwrapping. Returns a place for every corner, at no fixed scale."""
    mesh = bpy.data.meshes.new('unwrap')
    mesh.from_pydata(p.tolist(), [], faces.tolist())
    mesh.uv_layers.new(name='uv')
    thing = bpy.data.objects.new('unwrap', mesh)
    bpy.context.scene.collection.objects.link(thing)
    bpy.context.view_layer.objects.active = thing
    thing.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=np.radians(62), island_margin=0, area_weight=0.4, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    uv, corners = np.empty(len(faces) * 6, np.float32), np.empty(len(faces) * 3, np.int32)
    mesh.uv_layers['uv'].data.foreach_get('uv', uv)
    mesh.loops.foreach_get('vertex_index', corners)
    if not np.array_equal(corners, faces.ravel()):
        raise RuntimeError('Blender changed the order of the triangles')
    bpy.data.objects.remove(thing)
    bpy.data.meshes.remove(mesh)
    return uv.reshape(-1, 2).astype(float)


def _groups(count: int, a: np.ndarray, b: np.ndarray) -> np.ndarray:
    """Numbers what hangs together, from pairs that do."""
    label = np.arange(count)
    while True:
        low = np.minimum(label[a], label[b])
        new = label.copy()
        np.minimum.at(new, a, low)
        np.minimum.at(new, b, low)
        new = new[new]
        if np.array_equal(new, label):
            return np.unique(label, return_inverse=True)[1]
        label = new


def _upright(q: np.ndarray) -> np.ndarray:
    """Turns a flat piece so that the box round it is as small as can be, and lies on its long side."""
    turned = [q @ np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]]) for a in np.radians(np.arange(0, 90, 3))]
    best = min(turned, key=lambda r: round(float(np.prod(np.ptp(r, 0) + 1e-3)), 9))
    best = best - best.min(0)
    if np.ptp(best[:, 1]) > np.ptp(best[:, 0]):
        best = np.column_stack([best[:, 1], np.ptp(best[:, 0]) - best[:, 0]])
    return best


def unwrap(thing, fine: float) -> Part:
    weld, back = np.unique(np.round(thing.p / 2e-5).astype(np.int64), axis=0, return_inverse=True)
    faces = back.reshape(-1)[thing.faces]
    # Triangles that shrank to a line, or lie there twice, would upset Blender.
    good = (faces[:, 0] != faces[:, 1]) & (faces[:, 1] != faces[:, 2]) & (faces[:, 2] != faces[:, 0])
    first = np.zeros(len(faces), bool)
    first[np.unique(np.sort(faces, 1), axis=0, return_index=True)[1]] = True
    kept = np.flatnonzero(good & first)
    faces = faces[kept]
    p, uv = weld * 2e-5, _smart(weld * 2e-5, faces)
    # Triangles belong together where they share an edge that lies in the same place on the drawing.
    spots = np.column_stack([faces.ravel(), np.round(uv * 1e6).astype(np.int64)])
    spot = np.unique(spots, axis=0, return_inverse=True)[1].reshape(-1, 3)
    edges = np.concatenate([np.sort(spot[:, [i, (i + 1) % 3]], 1) for i in range(3)])
    owner = np.tile(np.arange(len(faces)), 3)
    order = np.lexsort((edges[:, 1], edges[:, 0]))
    same = np.all(edges[order][1:] == edges[order][:-1], 1)
    island = _groups(len(faces), owner[order][1:][same], owner[order][:-1][same])

    a, b, c = (p[faces[:, k]] for k in range(3))
    real = np.linalg.norm(np.cross(b - a, c - a), axis=1)
    flat = uv.reshape(-1, 3, 2)
    e, f = flat[:, 1] - flat[:, 0], flat[:, 2] - flat[:, 0]
    drawn = np.abs(e[:, 0] * f[:, 1] - e[:, 1] * f[:, 0])
    part = Part(thing)
    for i in range(island.max() + 1):
        mine = np.flatnonzero(island == i)
        q = _upright(flat[mine].reshape(-1, 2) * np.sqrt(real[mine].sum() / max(drawn[mine].sum(), 1e-12)))
        part.on.append((Piece(*np.ptp(q, 0), fine), (kept[mine, None] * 3 + np.arange(3)).ravel(), q))
    return part


def _pack(pieces: list[Piece], side: int, scale: float) -> bool:
    """Puts rectangles into a square, highest first, each as far up as it goes. False if they don't fit."""
    line = [(0, 0, side)]                 # x, height and width of the steps that the pile has so far
    sizes = [piece.pixels(scale) for piece in pieces]
    for i in sorted(range(len(pieces)), key=lambda i: (-sizes[i][1], -sizes[i][0], i)):
        w, h = sizes[i]
        best = None
        for k, (x, _, _) in enumerate(line):
            if x + w > side:
                break
            top, left, j = 0, w, k
            while left > 0:
                top, left, j = max(top, line[j][1]), left - line[j][2], j + 1
            if best is None or top < best[0]:
                best = top, x, k
        if best is None or best[0] + h > side:
            return False
        top, x, k = best
        pieces[i].x, pieces[i].y = x, top
        steps, end = [*line[:k], (x, top + h, w)], x + w
        for sx, sy, sw in line[k:]:
            if sx + sw > end:
                steps.append((max(sx, end), sy, sx + sw - max(sx, end)))
        line = [steps[0]]
        for step in steps[1:]:
            if step[1] == line[-1][1]:
                line[-1] = (line[-1][0], step[1], line[-1][2] + step[2])
            else:
                line.append(step)
    return True


def _by_sheet(thing, sheets) -> np.ndarray:
    """Which wall each triangle belongs to, by where it lies and the way it looks."""
    a, b, c = (thing.p[thing.faces[:, k]] for k in range(3))
    n, middle = unit(np.cross(b - a, c - a)), (a + b + c) / 3
    return np.argmin(np.stack([np.abs((middle - s.at) @ s.out) + 1.5 * (1 - n @ s.out) for s in sheets], 1), 1)


class Layout:
    """Where everything lies in the lightmap."""

    def __init__(self, scene, quality):
        self.scene, self.side = scene, quality.side
        self.sheets = {s.name: Piece(s.wide, s.high, s.fine) for s in scene.sheets}
        self.parts: list[Part] = []
        for thing in scene.things:
            if thing.draw != 'set' or not thing.fits(scene.lit):
                continue
            sheets = [s for s in scene.sheets if s.has(thing.node)]
            if sheets:
                self.parts.append(self._drawn(thing, sheets))
            elif thing.size >= scene.smallest and scene.fine_of(thing) > 0:
                self.parts.append(unwrap(thing, scene.fine_of(thing)))
        pieces = [*self.sheets.values(), *(piece for part in self.parts if not part.sheets for piece, _, _ in part.on)]
        self.scale = quality.fine
        while not _pack(pieces, self.side, self.scale):
            self.scale *= 0.97
        for part in self.parts:
            self._place(part)

    def _drawn(self, thing, sheets) -> Part:
        part = Part(thing, sheets=sheets)
        which = np.repeat(_by_sheet(thing, sheets), 3)
        corners = thing.p[thing.faces.ravel()]
        for i, sheet in enumerate(sheets):
            mine = np.flatnonzero(which == i)
            away = corners[mine] - sheet.at
            part.on.append((self.sheets[sheet.name], mine, np.column_stack([away @ sheet.right, away @ sheet.up])))
        return part

    def _place(self, part: Part) -> None:
        faces = part.thing.faces
        uv = np.full((faces.size, 2), np.nan)
        for piece, corners, flat in part.on:
            uv[corners] = piece.at(flat, self.scale)
        # The few triangles that weren't unwrapped lie where their points do on other ones.
        known = ~np.isnan(uv[:, 0])
        spot = np.tile(uv[known][0], (len(part.thing.p), 1))
        spot[faces.ravel()[known]] = uv[known]
        uv[~known] = spot[faces.ravel()[~known]]
        part.uv = uv

    def covered(self) -> tuple[np.ndarray, np.ndarray]:
        """Which pixels have a surface under their middle, and which of them more than one."""
        used, count = np.zeros((self.side, self.side), bool), np.zeros((self.side, self.side), np.uint8)
        fine = 4                # PIL fills whole pixels only
        for part in self.parts:
            for _, corners, _ in part.on:
                if len(corners) == 0:
                    continue
                uv = part.uv[corners]
                low = np.floor(uv.min(0)).astype(int)
                w, h = np.minimum(np.ceil(uv.max(0)).astype(int) + 1, self.side) - low
                picture = Image.new('1', (int(w) * fine, int(h) * fine))
                draw = ImageDraw.Draw(picture)
                for a, b, c in ((uv - low) * fine - 0.5).reshape(-1, 3, 2).tolist():
                    draw.polygon([tuple(a), tuple(b), tuple(c)], fill=1)
                hit = np.asarray(picture, bool).reshape(h, fine, w, fine)[:, 1:3, :, 1:3].all((1, 3))
                box = np.s_[low[1]:low[1] + h, low[0]:low[0] + w]
                used[box] |= hit
                if not part.sheets:
                    count[box] += hit
        return used, count > 1

    def write(self, path: Path, name: str) -> int:
        """The unwrapping as a pack of its own, which model.ts reads. A mesh in it says for each of its
        points which point of the pack it is (`position.x`) and where that lies in the lightmap (`uv1`),
        and has the triangles in the old order. Flat parts say how to work it out instead: two rows of
        four numbers that turn a place in the world into `uv1`. Returns the size in bytes."""
        writer, nodes, meshes = Writer(), [], []
        for part in self.parts:
            t = part.thing
            node = {'name': f'{t.pack}/{t.node}', 'parent': -1, 't': [round(float(x), 4) for x in t.at], 'r': [0, 0, 0, 1],
                    'props': {'points': len(t.p), 'triangles': len(t.faces), 'span': [round(float(x), 4) for x in t.span]}}
            if len(part.sheets) == 1:
                sheet, piece = part.sheets[0], self.sheets[part.sheets[0].name]
                start, scale = piece.at(np.zeros(2), self.scale) / self.side, piece.fine * self.scale / self.side
                node['props']['flat'] = [round(float(x), 7) for way, x0 in zip((sheet.right, sheet.up), start) for x in (*(way * scale), x0 - sheet.at @ way * scale)]
            else:
                rows, index = np.unique(np.column_stack([t.faces.ravel(), np.round(part.uv / self.side * 65535).astype(np.int64)]), axis=0, return_inverse=True)
                zero = np.zeros(len(rows))
                node['mesh'] = len(meshes)
                meshes.append(writer.mesh(types.SimpleNamespace(
                    position=np.column_stack([rows[:, 0], zero, zero]).astype(float), normal=np.tile([0.0, 1.0, 0.0], (len(rows), 1)),
                    uv=np.zeros((len(rows), 2)), surface=np.zeros(len(rows), int), mask=np.zeros((len(rows), 4)),
                    index=index.reshape(-1, 3), uv1=rows[:, 1:] / 65535, weights=None)))
            nodes.append(node)
        path.write_bytes(writer.finish({'v': VERSION, 'name': name, 'surfaces': [['paint', 'cream', 0, 0]], 'slots': {},
                                        'nodes': nodes, 'meshes': meshes, 'skins': [], 'poses': {}}))
        return path.stat().st_size
