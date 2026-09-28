"""Overlay E's landmark footprints on A1's imagery tiles (verification).
usage: python3 tools/E/check_imagery.py x0 z0 x1 z1 out.png [level]   (local metres, north up)"""
import sys, os, json, io
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(__file__))
from common import REPO
T = json.load(open(f'{REPO}/data/tiles.json')); ROOT = T['root']
idx = {(r[1], r[2], r[3]): r for r in T['tiles'] if r[0] == 1}
def tile(L, i, j):
    r = idx.get((L, i, j))
    if not r: return None
    pk = T['packs'][r[4]]['file']
    with open(f'{REPO}/{pk}', 'rb') as f: f.seek(r[5]); b = f.read(r[6])
    return Image.open(io.BytesIO(b)).convert('RGB').crop((2, 2, 514, 514))
def mosaic(x0, z0, x1, z1, L):
    S = ROOT['size'] / 2 ** L; px = S / 512
    i0, i1 = int((x0 - ROOT['x0']) // S), int((x1 - ROOT['x0']) // S); j0, j1 = int((z0 - ROOT['z0']) // S), int((z1 - ROOT['z0']) // S)
    im = Image.new('RGB', ((i1 - i0 + 1) * 512, (j1 - j0 + 1) * 512), (40, 40, 60))
    for i in range(i0, i1 + 1):
        for j in range(j0, j1 + 1):
            t = tile(L, i, j)
            if t: im.paste(t, ((i - i0) * 512, (j - j0) * 512))
    ox, oz = ROOT['x0'] + i0 * S, ROOT['z0'] + j0 * S
    cx0, cz0 = int((x0 - ox) / px), int((z0 - oz) / px); cx1, cz1 = int((x1 - ox) / px), int((z1 - oz) / px)
    return im.crop((cx0, cz0, cx1, cz1)), (lambda x, z: ((x - x0) / px, (z - z0) / px))
if __name__ == '__main__':
    x0, z0, x1, z1 = map(float, sys.argv[1:5]); out = sys.argv[5]; L = int(sys.argv[6]) if len(sys.argv) > 6 else 9
    im, P = mosaic(x0, z0, x1, z1, L)
    d = ImageDraw.Draw(im)
    R = json.load(open(f'{REPO}/models/landmarks/refs.json'))
    polys = []
    for k, v in R['sites'].items():
        if isinstance(v, dict) and v.get('poly'): polys.append(v['poly'])
    for b in R['sites'].get('alcatrazBuildings', []): polys.append(b['poly'])
    for p in R['bay'].get('towerPolys', []) + [R['bay'].get('anchorPoly', []), R['bay'].get('sasTowerPoly', [])]: polys.append(p)
    g = R['gg']; S = np.array(g['S']); N = np.array(g['N']); dd = (N - S) / np.linalg.norm(N - S); rt = np.array([-dd[1], dd[0]])
    for tu in (0, g['span']):
        for part in g['towerParts']:
            polys.append([list(S + dd * (tu + u) + rt * t) for u, t in part['poly']])
    for line in (g.get('nb', []), g.get('sb', []), R['bay'].get('westUpper', []), R['bay'].get('eastEB', []), R['bay'].get('eastWB', [])):
        if len(line) > 1: d.line([P(x, z) for x, z in line], fill=(0, 255, 255), width=1)
    for p in polys:
        if len(p) > 2: d.polygon([P(x, z) for x, z in p], outline=(255, 0, 255))
    im.save(out); print(out, im.size)
