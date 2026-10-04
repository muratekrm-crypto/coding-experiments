#!/usr/bin/env python3
"""Cross-check: draws the baked landmark references (refData.js) over the Sentinel-2 imagery
(public/data/imagery-hi.jpg) so the alignment can be inspected by eye.
Usage: python3 src/world/landmarks/pipeline/check_overlay.py <out.png> [x0 z0 x1 z1] [scale]"""
import json, os, re, sys
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
meta = json.load(open(os.path.join(ROOT, 'public', 'data', 'imagery.json')))
src = open(os.path.join(ROOT, 'src', 'world', 'landmarks', 'refData.js')).read()
ref = {m.group(1): json.loads(m.group(2)) for m in re.finditer(r'export const (\w+) = (.*?);\n', src)}

out = sys.argv[1] if len(sys.argv) > 1 else 'overlay.png'
x0, z0, x1, z1 = map(float, sys.argv[2:6]) if len(sys.argv) >= 6 else (-9300, -23600, -8300, -20600)
S = float(sys.argv[6]) if len(sys.argv) >= 7 else 4
hi = meta['hi']
b = hi['bounds']
im = Image.open(os.path.join(ROOT, 'public', 'data', hi['file']))
px = lambda x, z: ((x - b['minX']) / hi['pixelSizeX'], (z - b['minZ']) / hi['pixelSizeZ'])
a, c = px(x0, z0), px(x1, z1)
crop = im.crop((int(a[0]), int(a[1]), int(c[0]), int(c[1]))).resize((int((c[0] - a[0]) * S), int((c[1] - a[1]) * S)), Image.BICUBIC)
d = ImageDraw.Draw(crop)
P = lambda x, z: ((px(x, z)[0] - int(a[0])) * S, (px(x, z)[1] - int(a[1])) * S)
line = lambda pts, col, w=2: d.line([P(*p) for p in pts], fill=col, width=w)
dot = lambda x, z, col, r=4: d.ellipse([P(x, z)[0] - r, P(x, z)[1] - r, P(x, z)[0] + r, P(x, z)[1] + r], outline=col, width=2)
gg = ref['GG_REF']
line(gg['centerline'], (0, 255, 255))
for t in ('southTower', 'northTower'):
    dot(gg[t]['x'], gg[t]['z'], (255, 0, 255), 6)
bb = ref['BB_REF']
for k in ('upper', 'lower', 'eastEB', 'eastWB', 'tunnelEB', 'tunnelWB'):
    line(bb[k], (0, 255, 255))
for k, (x, z) in bb['west'].items():
    dot(x, z, (255, 0, 255), 6)
for k in ('W2', 'T1', 'E2'):
    dot(*bb['east'][k], (255, 255, 0), 6)
for k, s in ref['SITES_REF'].items():
    if 'footprint' in s:
        d.polygon([P(*p) for p in s['footprint']], outline=(255, 255, 0))
    elif k == 'alcatraz':
        for v in s.values():
            d.polygon([P(*p) for p in v['footprint']], outline=(255, 255, 0))
for x, z, h in ref['CRANES_REF']:
    dot(x, z, (255, 80, 0), 3)
crop.save(out)
print('wrote', out, crop.size)
