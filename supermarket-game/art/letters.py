"""The alphabets the game writes with while it runs: every letter as a flat shape, into public/packs/letters.wasm.

    python art/build.py letters

A letter stands on its line at y = 0, begins at x = 0 and looks to +z; its capitals are 1 high. So whoever writes scales
it by the height of the capitals in metres (src/render/writing). It takes the colour of slot 1.

meta.meshes["caprasimo A"]   as in every pack of solids: near and far version, bounds
meta.faces.caprasimo = { advance: { A: … }, kern: { AV: … }, low: … }     in heights of the capitals; `low` is how deep letters hang
"""
from __future__ import annotations

import hashlib
import sys
from pathlib import Path

import numpy as np

ART = Path(__file__).resolve().parent
sys.path[:0] = [str(ART)]

ASCII = [chr(c) for c in range(33, 127)]
LATIN = [chr(c) for c in (*range(0xC0, 0xD7), *range(0xD8, 0xF7), *range(0xF8, 0x100))]
MARKS = list("·•–—‘’“”„…×½¼¾°§£€")
FACES = {"caprasimo": ASCII + LATIN + MARKS, "grotesk": ASCII + LATIN + MARKS, "hand": ASCII + LATIN + MARKS, "courier": ASCII + MARKS}
FINE = (0.007, 0.03)                     # how closely near and far version follow the curves
STEP = 1 / 2048
MATERIAL = "paint_sign"


def key():
    h = hashlib.sha256(Path(__file__).read_bytes())
    for p in sorted((ART / "kit" / "fonts").glob("*.woff2")):
        h.update(p.read_bytes())
    h.update((ART / "kit" / "letters.py").read_bytes())
    from kit import specs
    h.update(str(specs.material_number(MATERIAL)).encode())
    return h.hexdigest()[:20]


def _kerning(font, wanted):
    """Pairs of the kern feature among the wanted letters, in units of the font."""
    names = {n: c for c, n in font.getBestCmap().items() if chr(c) in wanted}
    out = {}
    if "GPOS" not in font:
        return out
    gpos = font["GPOS"].table
    use = {i for r in gpos.FeatureList.FeatureRecord if r.FeatureTag == "kern" for i in r.Feature.LookupListIndex}
    for i in sorted(use):
        for sub in gpos.LookupList.Lookup[i].SubTable:
            sub = getattr(sub, "ExtSubTable", sub)
            if sub.LookupType != 2:
                continue
            for k, first in enumerate(sub.Coverage.glyphs):
                if first not in names:
                    continue
                if sub.Format == 1:
                    pairs = [(r.SecondGlyph, r.Value1) for r in sub.PairSet[k].PairValueRecord]
                else:
                    row = sub.Class1Record[sub.ClassDef1.classDefs.get(first, 0)].Class2Record
                    pairs = [(n, row[sub.ClassDef2.classDefs.get(n, 0)].Value1) for n in names]
                for second, value in pairs:
                    by = getattr(value, "XAdvance", 0) if value else 0
                    pair = chr(names[first]) + chr(names[second]) if second in names else None
                    if by and pair and pair not in out:         # the first table that knows a pair decides
                        out[pair] = by
    return out


def _shape(char, face, fine, scale):
    """Points and triangles of one letter, or None if it has no ink."""
    from kit.letters import _area, _inside, _outline_mesh, _thin
    from mathutils import Vector
    from mathutils.geometry import tessellate_polygon
    loops = [_thin(l, fine / scale) for l in _outline_mesh(char, face)]
    loops = [l for l in loops if len(l) > 2 and abs(_area(l)) * scale * scale > 1e-4]
    groups = [[l] for l in loops if _area(l) > 0]
    for hole in (l for l in loops if _area(l) < 0):
        for g in groups:
            if _inside(hole[0], g[0]):
                g.append(hole)
                break
    points, corners = [], []
    for g in groups:
        first = len(points)
        flat = [p for l in g for p in l]
        points += [(round(x * scale / STEP) * STEP, round(y * scale / STEP) * STEP) for x, y in flat]
        for t in tessellate_polygon([[Vector((x, y, 0)) for x, y in l] for l in g]):
            a, b, c = (points[first + k] for k in t)
            turn = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
            if abs(turn) > 1e-7:
                corners += [first + k for k in (t if turn > 0 else t[::-1])]
    return (np.array(points), np.array(corners)) if corners else None


def make():
    """All letters as (blocks, meta), ready to be written."""
    from fontTools.ttLib import TTFont
    from kit import specs
    from kit.letters import FACES as FILES, FONTS, measure
    out = {k: [] for k in ("position", "normal", "uv", "mat", "index")}
    meshes, faces = {}, {}
    number = specs.material_number(MATERIAL)
    v = i = 0
    for face, wanted in FACES.items():
        font = TTFont(FONTS / FILES[face])
        cmap, widths = font.getBestCmap(), font["hmtx"]
        chars = [c for c in wanted if ord(c) in cmap]
        glyphs, h = font.getGlyphSet(), None
        from fontTools.pens.boundsPen import BoundsPen
        pen = BoundsPen(glyphs)
        glyphs[cmap[ord("H")]].draw(pen)
        h = pen.bounds[3]                                        # height of the capitals in units of the font
        _, _, low, high = measure("H", face)
        scale = 1 / (high - low)                                 # and in units of Blender
        advance = {c: round(widths[cmap[ord(c)]][0] / h, 4) for c in [*chars, " "]}
        lowest = 0.0
        for c in chars:
            lods, bounds = [], None
            for level, fine in enumerate(FINE):
                shape = _shape(c, face, fine, scale)
                if shape is None:
                    break
                points, corners = shape
                n = len(points)
                if level == 0:
                    lo, hi = points.min(0), points.max(0)
                    bounds = [[round(float(lo[0]), 4), round(float(lo[1]), 4), 0.0], [round(float(hi[0]), 4), round(float(hi[1]), 4), 0.0]]
                    if c.isascii():
                        lowest = min(lowest, float(lo[1]))
                out["position"].append(np.column_stack([points, np.zeros(n)]).astype(np.float32).reshape(-1))
                out["normal"].append(np.tile(np.array([0, 0, 32767, 32767], np.int16), n))
                out["uv"].append(np.zeros(2 * n, np.float32))        # no grain: a letter has no size of its own
                out["mat"].append(np.tile(np.array([number, 1, 0, 0], np.uint8), n))
                out["index"].append(corners.astype(np.uint16))
                lods.append({"v": [v, n], "i": [i, len(corners)], "glass": 0})
                v += n
                i += len(corners)
            if lods:
                meshes[f"{face} {c}"] = {"bounds": bounds, "lods": lods}
        kern = {pair: round(by / h, 4) for pair, by in sorted(_kerning(font, set(chars)).items()) if abs(by / h) >= 0.012 and pair.isascii()}
        faces[face] = {"advance": advance, "kern": kern, "low": round(lowest, 4)}
    return {k: np.concatenate(a) for k, a in out.items()}, {"meshes": meshes, "faces": faces}


def build(packs, cache, force=False):
    """Writes the pack if anything it depends on has changed. Returns a line for the report."""
    from kit.pack import write_pack
    path, mark = packs / "letters.wasm", cache / f"letters-{key()}.done"
    if path.exists() and mark.exists() and not force:
        return "letters.wasm: nothing changed"
    blocks, meta = make()
    size = write_pack(path, "solids", "letters", blocks, meta)
    for old in cache.glob("letters-*.done"):
        old.unlink()
    mark.touch()
    return f"letters.wasm: {len(meta['meshes'])} letters, {len(blocks['index']) // 3} triangles, {size / 1024:.0f} KB"
