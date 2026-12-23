#!/usr/bin/env python3
"""Large view of outlines with their nodes. nodes.py <Display|Text> <glyph,glyph,...> <out.svg>"""
import os
import sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.recordingPen import RecordingPen
f = TTFont(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'work', f'Tabela{sys.argv[1]}.otf'))
gs = f.getGlyphSet()
cm = f.getBestCmap()
rev = {chr(k): v for k, v in cm.items()}
out, x = [], 40
names = [rev.get(n, n) for n in sys.argv[2].split(' ')]
cols = int(sys.argv[4]) if len(sys.argv) > 4 else 4
for i, n in enumerate(names):
    ox, oy = 40 + (i % cols) * 860, 1000 + (i // cols) * 1240
    p = SVGPathPen(gs)
    gs[n].draw(p)
    rp = RecordingPen()
    gs[n].draw(rp)
    out.append(f'<g transform="translate({ox},{oy}) scale(1,-1)"><path d="M-20 0H820M-20 750H820M-20 562H820" stroke="#e88" stroke-width="1.5" fill="none"/><path d="{p.getCommands()}" fill="#2B1638" fill-opacity=".82"/>')
    for op, a in rp.value:
        for k, (x_, y_) in enumerate(a):
            on = k == len(a) - 1
            out.append(f'<circle cx="{x_}" cy="{y_}" r="{6 if on else 3.5}" fill="{"#E8432E" if on else "#12A6A0"}"/>')
    out.append('</g>')
rows = (len(names) + cols - 1) // cols
W, H = 40 + cols * 860, rows * 1240 + 20
open(sys.argv[3], 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W // 2}" height="{H // 2}"><rect width="100%" height="100%" fill="#FFF3DC"/>{"".join(out)}</svg>')
