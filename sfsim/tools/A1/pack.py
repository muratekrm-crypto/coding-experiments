"""Assemble stage tiles into packs + data/tiles.json.
stage/h/<L>_<i>_<j>.bin (kind 0), stage/i/<L>_<i>_<j>.webp (kind 1), stage/m/<L>_<i>_<j>.png + stage/m/uniform.json (kind 2)
"""
import os, sys, json, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

STG = f'{WORK}/stage'
MAXP = 13_500_000
MINP = 2_000_000

def morton(i, j):
    k = 0
    for b in range(16):
        k |= ((i >> b) & 1) << (2 * b) | ((j >> b) & 1) << (2 * b + 1)
    return k

def scan(kind, ext):
    d = f'{STG}/{"him"[kind]}'
    out = []
    for p in glob.glob(f'{d}/*.{ext}'):
        L, i, j = map(int, os.path.basename(p).split('.')[0].split('_'))
        out.append((L, i, j, p))
    return out

def main():
    tiles = []; packs = []
    for sub in ('terrain', 'imagery'):
        os.makedirs(f'{REPO}/data/{sub}', exist_ok=True)
        for f in glob.glob(f'{REPO}/data/{sub}/*.pak'): os.remove(f)

    def write_pack(name, items, kind, preload):
        pi = len(packs)
        path = f'data/{"imagery" if kind == 1 else "terrain"}/{name}.pak'
        off = 0
        with open(f'{REPO}/{path}', 'wb') as f:
            for L, i, j, p in items:
                b = open(p, 'rb').read()
                f.write(b)
                tiles.append([kind, L, i, j, pi, off, len(b)])
                off += len(b)
        packs.append({'file': path, 'bytes': off, 'preload': preload, 'kind': kind})

    def pack_simple(items, kind, prefix, preload):
        items.sort(key=lambda t: (t[0], morton(t[1], t[2])))
        cur, size, n = [], 0, 0
        for it in items:
            s = os.path.getsize(it[3])
            if cur and size + s > MAXP:
                write_pack(f'{prefix}{n}', cur, kind, preload); n += 1; cur, size = [], 0
            cur.append(it); size += s
        if cur: write_pack(f'{prefix}{n}', cur, kind, preload)

    # heights + masks: preload
    pack_simple(scan(0, 'bin'), 0, 'h', True)
    pack_simple(scan(2, 'png'), 2, 'm', True)
    uni = f'{STG}/m/uniform.json'
    if os.path.exists(uni):
        for L, i, j, rgba in json.load(open(uni)):
            tiles.append([2, L, i, j, -1, rgba, 0])
    # imagery: spatial groups per level (ancestor at L-3), merged in Morton order to >= MINP
    im = scan(1, 'webp')
    bylev = {}
    for t in im: bylev.setdefault(t[0], []).append(t)
    low = [t for t in im if t[0] <= 3]
    if low: pack_simple(low, 1, 'i_0_', False)
    for L in sorted(bylev):
        if L <= 3: continue
        A = L - 3
        groups = {}
        for t in bylev[L]: groups.setdefault((t[1] >> 3, t[2] >> 3), []).append(t)
        keys = sorted(groups, key=lambda k: morton(*k))
        cur, size, n = [], 0, 0
        for k in keys:
            g = sorted(groups[k], key=lambda t: morton(t[1], t[2]))
            gs = sum(os.path.getsize(t[3]) for t in g)
            if cur and (size + gs > MAXP or size >= MINP):
                write_pack(f'i_{L}_{n}', cur, 1, False); n += 1; cur, size = [], 0
            for t in g:
                s = os.path.getsize(t[3])
                if cur and size + s > MAXP:
                    write_pack(f'i_{L}_{n}', cur, 1, False); n += 1; cur, size = [], 0
                cur.append(t); size += s
        if cur: write_pack(f'i_{L}_{n}', cur, 1, False)
    maxl = lambda k: max([t[1] for t in tiles if t[0] == k] or [0])
    from masks import CLASSES
    man = {
        'version': 1,
        'root': {'x0': ROOT_X0, 'z0': ROOT_Z0, 'size': ROOT_SIZE},
        'height': {'samples': 129, 'offset': H_OFF, 'scale': H_SCALE, 'maxLevel': maxl(0), 'encoding': 'h1/h2 (see docs/agents/A1.md)'},
        'imagery': {'size': 512, 'border': 2, 'format': 'webp', 'maxLevel': maxl(1)},
        'mask': {'size': 256, 'border': 2, 'maxLevel': maxl(2), 'format': 'png', 'channels': 'R water fraction, G landcover class, B canopy fraction, A built-up fraction',
                 'classes': {str(k): v for k, v in CLASSES.items()}, 'uniform': 'tiles with packIndex -1: all pixels = RGBA packed in offset (R | G<<8 | B<<16 | A<<24)'},
        'packs': packs,
        'tiles': tiles,
        'attribution': [
            'Contains modified Copernicus Sentinel-2 data (2023-2025), ESA',
            'Imagery: Satellogic EarthView (CC BY 4.0)',
            'Elevation: USGS 3D Elevation Program (3DEP) DEMs and lidar point clouds (public domain)',
            'Bathymetry/topobathy: NOAA NCEI Continuously Updated DEM (CUDEM); Mapzen/AWS Terrain Tiles',
            'Land cover: ESA WorldCover 2021 (CC BY 4.0)',
            'Water, land use: Overture Maps Foundation / OpenStreetMap contributors (ODbL)',
            'Airport data: X-Plane Scenery Gateway (GPL)'],
    }
    if os.path.exists(f'{REPO}/data/airport/ksfo.json'): man['airport'] = 'data/airport/ksfo.json'
    far = f'{REPO}/data/terrain/far.json'
    if os.path.exists(far): man['far'] = json.load(open(far))
    json.dump(man, open(f'{REPO}/data/tiles.json', 'w'), separators=(',', ':'))
    tot = {}
    for p in packs: tot[(p['kind'])] = tot.get(p['kind'], 0) + p['bytes']
    print('packs', len(packs), 'tiles', len(tiles), {k: f'{v/1e6:.2f} MB' for k, v in tot.items()}, 'json', os.path.getsize(f'{REPO}/data/tiles.json') / 1e3, 'KB')

if __name__ == '__main__':
    main()
