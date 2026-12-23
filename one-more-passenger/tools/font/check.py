#!/usr/bin/env python3
"""Checks the built fonts: coverage, clean contours, tabular figures, kerning, size."""
import os
import sys
import numpy as np
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import RecordingPen
from shapely.geometry import Polygon
from shapely.validation import explain_validity

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '../../assets/font'))
NEED = ('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789ÇĞİıÖŞÜçğöşü \u00a0.,;:!?\'"‘’“”()/\\+−-–—×%&#@*=<>…·•°→←\u20af')
bad = []
total = 0
for name in ('TabelaDisplay', 'TabelaText'):
    path = os.path.join(OUT, name + '.woff2')
    total += os.path.getsize(path)
    f = TTFont(path)
    cm = f.getBestCmap()
    miss = [c for c in NEED if ord(c) not in cm]
    if miss:
        bad.append(f'{name}: missing {miss}')
    gs = f.getGlyphSet()
    for g in f.getGlyphOrder():
        rp = RecordingPen()
        gs[g].draw(rp)
        rings, cur, p0 = [], [], None
        for op, a in rp.value:
            if op == 'moveTo':
                cur = [a[0]]
            elif op == 'lineTo':
                cur.append(a[0])
            elif op == 'curveTo':
                p = np.array([cur[-1], *a], float)
                t = np.linspace(0, 1, 13)[1:, None]
                cur += [tuple(q) for q in (1 - t) ** 3 * p[0] + 3 * t * (1 - t) ** 2 * p[1] + 3 * t * t * (1 - t) * p[2] + t ** 3 * p[3]]
            else:
                rings.append(cur)
        polys = [Polygon(r) for r in rings]
        for i, p in enumerate(polys):
            if not p.is_valid:
                bad.append(f'{name} {g}: contour {i}: {explain_validity(p)}')
                continue
            depth = sum(q.is_valid and q.contains(p) for j, q in enumerate(polys) if j != i)
            if p.exterior.is_ccw != (depth % 2 == 0):
                bad.append(f'{name} {g}: contour {i} winds the wrong way')
            for j, q in enumerate(polys[:i]):
                if q.is_valid and p.exterior.intersects(q.exterior):
                    bad.append(f'{name} {g}: contours {j} and {i} touch')
    adv = {f['hmtx'][g][0] for g in f.getGlyphOrder() if g.split('.')[0] in ('zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine')}
    if len(adv) != 1:
        bad.append(f'{name}: figures are not tabular {adv}')
    font = hb.Font(hb.Face(hb.Blob.from_file_path(os.path.join(HERE, 'work', name + '.otf'))))

    def width(t):
        b = hb.Buffer()
        b.add_str(t)
        b.guess_segment_properties()
        hb.shape(font, b)
        return sum(p.x_advance for p in b.glyph_positions), [font.glyph_to_string(i.codepoint) for i in b.glyph_infos]
    for pair in ('AV', 'To', 'Ta', 'LT', 'P.', 'r.', 'Yo', 'VA'):
        if width(pair)[0] >= width(pair[0])[0] + width(pair[1])[0]:
            bad.append(f'{name}: {pair} is not kerned')
    if width('1,000,000')[0] != width('7,111,741')[0]:
        bad.append(f'{name}: the counter changes width')
    print(name, 'figure width', adv, ' 1,000,000 ->', ' '.join(width('1,000,000')[1]))
print(f'{total / 1024:.1f} KB in all')
if total > 80 * 1024:
    bad.append('too big')
print('\n'.join(bad) or 'all good')
sys.exit(bool(bad))
