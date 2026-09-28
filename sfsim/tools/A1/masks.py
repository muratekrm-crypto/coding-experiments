"""Surface masks: water fraction, landcover class, canopy fraction, built-up fraction.
Rasters: WORK/mask/m16_*.npy (whole root, 16 m px, 8192^2) and m4_*.npy (core, 4 m px, 8704^2, origin -18432).
Then tiles L0..L7 -> WORK/stage/m/<L>_<i>_<j>.png (260x260 RGBA) or uniform list.
Usage: python3 masks.py [raster|tiles|all]
"""
import os, sys, json, math
import numpy as np, cv2, rasterio
import pyarrow.parquet as pq
import shapely, shapely.wkb
from scipy import ndimage as ndi
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

MD = f'{WORK}/mask'
MASK_MAXL = 6
ST = f'{WORK}/stage/m'
OV = f'{WORK}/ov'
RASTERS = {'m16': dict(x0=-65536.0, z0=-65536.0, res=16.0, n=8192), 'm4': dict(x0=-18432.0, z0=-18432.0, res=4.0, n=8704)}

# landcover class table (ESA WorldCover codes + extras)
CLASSES = {10: 'tree cover', 20: 'shrubland', 30: 'grassland', 40: 'cropland', 50: 'built-up', 60: 'bare / sparse vegetation',
           80: 'water', 90: 'herbaceous wetland', 95: 'mangroves', 100: 'moss and lichen',
           101: 'paved (runway, taxiway, apron, parking)', 102: 'sand / beach', 103: 'rock / cliff', 104: 'lawn / park / golf / sports field',
           105: 'salt pond', 106: 'mud flat / tidal'}

WATER_OK = {('ocean', 'ocean'), ('water', 'water'), ('pond', 'pond'), ('lake', 'lake'), ('lake', 'lagoon'), ('reservoir', 'reservoir'),
            ('reservoir', 'basin'), ('river', 'river'), ('canal', 'canal'), ('canal', 'drain'), ('canal', 'ditch'), ('water', 'dock'),
            ('water', 'tidal_channel'), ('water', 'wastewater'), ('human_made', 'salt_pond'), ('physical', 'bay'), ('physical', 'strait'),
            ('golf', 'water_hazard')}

def load_polys(path, keep):
    t = pq.read_table(path, columns=['subtype', 'class', 'geometry'])
    out = {}
    for s, c, g in zip(t.column('subtype').to_pylist(), t.column('class').to_pylist(), t.column('geometry').to_pylist()):
        k = keep(s, c)
        if not k or g is None or g[1] not in (3, 6): continue
        out.setdefault(k, []).append(shapely.wkb.loads(g))
    return out

def to_px_rings(geom, R, ss):
    """shapely (Multi)Polygon in lon/lat -> list of int32 rings in supersampled pixel coords (shift=4)."""
    rings = []
    polys = geom.geoms if geom.geom_type == 'MultiPolygon' else [geom]
    for p in polys:
        for ring in [p.exterior] + list(p.interiors):
            a = np.asarray(ring.coords)
            x, z = lonlat_to_local(a[:, 0], a[:, 1])
            px = ((x - R['x0']) / R['res'] * ss - 0.5) * 16
            pz = ((z - R['z0']) / R['res'] * ss - 0.5) * 16
            rings.append(np.stack([px, pz], 1).round().astype(np.int32))
    return rings

def raster_polys(geoms, R, ss=4, chunk=2048):
    n = R['n']
    frac = np.zeros((n, n), np.uint8)
    allrings = []
    for g in geoms:
        b = g.bounds
        allrings.append((b, to_px_rings(g, R, ss)))
    for r0 in range(0, n, chunk):
        for c0 in range(0, n, chunk):
            h, w = min(chunk, n - r0), min(chunk, n - c0)
            img = np.zeros((h * ss, w * ss), np.uint8)
            off = np.array([c0 * ss * 16, r0 * ss * 16], np.int32)
            for b, rings in allrings:
                rr = [q - off for q in rings]
                # quick reject
                mn = np.min([q.min(0) for q in rr], 0); mx = np.max([q.max(0) for q in rr], 0)
                if mx[0] < 0 or mx[1] < 0 or mn[0] > w * ss * 16 or mn[1] > h * ss * 16: continue
                # fill exterior+holes of each polygon together (even-odd)
                cv2.fillPoly(img, rr, 255, lineType=cv2.LINE_8, shift=4) if len(rr) == 1 else _fill_evenodd(img, rr)
            frac[r0:r0 + h, c0:c0 + w] = np.round(img.reshape(h, ss, w, ss).mean((1, 3))).astype(np.uint8)
    return frac

def _fill_evenodd(img, rings):
    tmp = np.zeros_like(img)
    cv2.fillPoly(tmp, rings, 255, lineType=cv2.LINE_8, shift=4)
    img |= tmp

def worldcover(R):
    """nearest class + smooth tree/built fractions on raster R."""
    n = R['n']; res = R['res']
    cls = np.zeros((n, n), np.uint8)
    tree = np.zeros((n, n), np.float32); built = np.zeros((n, n), np.float32)
    xs = R['x0'] + res * (np.arange(n) + 0.5)
    lon, _ = local_to_lonlat(xs, 0 * xs); _, lat = local_to_lonlat(0 * xs, xs - R['x0'] + R['z0'])
    for f in ['wc_N36W123.tif', 'wc_N36W126.tif']:
        with rasterio.open(f'{WORK}/wc/{f}') as r:
            left, bottom, right, top = r.bounds; d = r.transform.a
            ci = np.where((lon >= left) & (lon < right))[0]; ri = np.where((lat > bottom) & (lat <= top))[0]
            if not len(ci) or not len(ri): continue
            c0 = int((lon[ci[0]] - left) / d) - 8; c1 = int((lon[ci[-1]] - left) / d) + 8
            r0 = int((top - lat[ri[0]]) / d) - 8; r1 = int((top - lat[ri[-1]]) / d) + 8
            c0 = max(c0, 0); r0 = max(r0, 0)
            a = r.read(1, window=rasterio.windows.Window(c0, r0, c1 - c0, r1 - r0))
            cols = (lon[ci] - left) / d - c0 - 0.5; rows = (top - lat[ri]) / d - r0 - 0.5
            k = max(1, int(round(res / (d * M_PER_DEG_LAT))))
            for rs in range(0, len(ri), 1024):
                RR, CC = np.meshgrid(rows[rs:rs + 1024], cols, indexing='ij')
                v = ndi.map_coordinates(a, [RR, CC], order=0, mode='nearest')
                cls[np.ix_(ri[rs:rs + 1024], ci)] = v
            for name, arr, code in (('tree', tree, 10), ('built', built, 50)):
                ind = (a == code).astype(np.float32)
                if k > 1: ind = ndi.uniform_filter(ind, k)
                for rs in range(0, len(ri), 1024):
                    RR, CC = np.meshgrid(rows[rs:rs + 1024], cols, indexing='ij')
                    arr[np.ix_(ri[rs:rs + 1024], ci)] = ndi.map_coordinates(ind, [RR, CC], order=1, mode='nearest')
    return cls, tree, built

def build_raster(name):
    R = RASTERS[name]
    os.makedirs(MD, exist_ok=True)
    print(name, 'worldcover', flush=True)
    cls, tree, built = worldcover(R)
    ss = 4 if name == 'm16' else 2
    print(name, 'water', flush=True)
    wp = load_polys(f'{OV}/water.parquet', lambda s, c: 'water' if (s, c) in WATER_OK and c != 'salt_pond' else ('salt' if c == 'salt_pond' else None))
    water = raster_polys(wp.get('water', []) + wp.get('salt', []), R, ss)
    salt = raster_polys(wp.get('salt', []), R, ss) if wp.get('salt') else np.zeros_like(water)
    print(name, 'landuse', flush=True)
    lu = load_polys(f'{OV}/land_use.parquet', lambda s, c: 'lawn' if (s in ('golf',) and c in ('fairway', 'green', 'tee', 'rough', 'golf_course', 'driving_range')) or (s, c) in (('managed', 'grass'), ('recreation', 'pitch'), ('recreation', 'recreation_ground'), ('park', 'dog_park'), ('cemetery', 'cemetery')) else ('sand' if c == 'bunker' else None))
    lawn = raster_polys(lu.get('lawn', []), R, ss); sand1 = raster_polys(lu.get('sand', []), R, ss)
    ld = load_polys(f'{OV}/land.parquet', lambda s, c: 'sand' if s == 'sand' else ('rock' if s == 'rock' else ('wet' if s == 'wetland' else None)))
    sand = np.maximum(sand1, raster_polys(ld.get('sand', []), R, ss)); rock = raster_polys(ld.get('rock', []), R, ss)
    wet = raster_polys(ld.get('wet', []), R, ss)
    inf = load_polys(f'{OV}/infra.parquet', lambda s, c: 'paved' if (s == 'airport' and c in ('apron', 'runway', 'taxiway')) or (s, c) == ('transit', 'parking') else None)
    paved = raster_polys(inf.get('paved', []), R, ss)
    # compose landcover
    out = cls.copy()
    out[out == 0] = 80
    land_ok = (out != 10)
    out[(lawn > 127) & land_ok] = 104
    out[wet > 127] = 90
    out[rock > 127] = 103
    out[sand > 127] = 102
    out[paved > 127] = 101
    out[water >= 128] = 80
    out[(salt >= 128)] = 105
    # WorldCover water where Overture says land -> tidal flats / marsh edge
    out[(cls == 80) & (water < 128)] = 106
    wf = water.astype(np.float32) / 255
    np.save(f'{MD}/{name}_water.npy', water)
    np.save(f'{MD}/{name}_cls.npy', out)
    np.save(f'{MD}/{name}_canopy.npy', np.round(np.clip(tree * (1 - wf), 0, 1) * 255).astype(np.uint8))
    np.save(f'{MD}/{name}_built.npy', np.round(np.clip(np.maximum(built, paved / 255.0) * (1 - wf), 0, 1) * 255).astype(np.uint8))
    print(name, 'done; water frac', wf.mean(), flush=True)

def down2(a, mode=False):
    H, W = a.shape[0] // 2 * 2, a.shape[1] // 2 * 2
    b = a[:H, :W]
    if not mode:
        return np.round(b.reshape(H // 2, 2, W // 2, 2).astype(np.float32).mean((1, 3))).astype(np.uint8)
    q = b.reshape(H // 2, 2, W // 2, 2).transpose(0, 2, 1, 3).reshape(H // 2, W // 2, 4)
    best = q[..., 0].copy(); bestn = np.zeros(best.shape, np.int8)
    for k in range(4):
        n = (q == q[..., k:k + 1]).sum(-1).astype(np.int8)
        upd = n > bestn
        best[upd] = q[..., k][upd]; bestn[upd] = n[upd]
    return best

def majority(c, k):
    vals = np.unique(c); best = c.copy(); bestn = np.zeros(c.shape, np.float32)
    for v in vals:
        n = ndi.uniform_filter((c == v).astype(np.float32), k)
        upd = n > bestn + 1e-6; best[upd] = v; bestn[upd] = n[upd]
    return best

def crop(a, r0, c0, n=260):
    H, W = a.shape
    rr = np.clip(np.arange(r0, r0 + n), 0, H - 1); cc = np.clip(np.arange(c0, c0 + n), 0, W - 1)
    return a[np.ix_(rr, cc)]

def build_tiles():
    os.makedirs(ST, exist_ok=True)
    for f in os.listdir(ST): os.remove(f'{ST}/{f}')
    lay = ('water', 'cls', 'canopy', 'built')
    m16 = {k: np.load(f'{MD}/m16_{k}.npy') for k in lay}
    m4 = {k: np.load(f'{MD}/m4_{k}.npy') for k in lay}
    pyr = {5: (m16, -65536.0, 16.0)}
    cur = m16
    for L in range(4, -1, -1):
        cur = {k: down2(v, k == 'cls') for k, v in cur.items()}
        pyr[L] = (cur, -65536.0, 16.0 * (1 << (5 - L)))
    pyr[7] = (m4, -18432.0, 4.0)
    pyr[6] = ({k: down2(v, k == 'cls') for k, v in m4.items()}, -18432.0, 8.0)
    # per-level simplification (PNG size): smooth + quantise canopy/built, majority-filter classes
    SIMP = {0: (2.0, 3, 5), 1: (2.0, 3, 5), 2: (2.0, 3, 5), 3: (2.0, 3, 5), 4: (2.0, 3, 5), 5: (1.5, 3, 5), 6: (1.2, 4, 3), 7: (1.0, 5, 3)}
    for L in range(0, 8):
        R = pyr[L][0]; sig, lev, mk = SIMP[L]
        for k in ('canopy', 'built'):
            v = ndi.gaussian_filter(R[k].astype(np.float32), sig) / 255
            R[k] = (np.round(v * (lev - 1)) / (lev - 1) * 255).astype(np.uint8)
        R['cls'] = majority(R['cls'], mk)
        w = R['water'].astype(np.int16)
        R['water'] = np.where(w < 6, 0, np.where(w > 249, 255, w)).astype(np.uint8)
    L7_RECTS = [(-12900, -13200, 3300, 2300), (-4300, 6100, 4300, 15500), (-15400, -17400, -7200, -11200), (3300, -10600, 10300, -4400)]
    uniform = []; present = {}; tot = 0; cnt = 0
    for L in range(0, MASK_MAXL + 1):
        R, gx0, res = pyr[L]; nt = 1 << L; S = tile_size(L)
        for i in range(nt):
            for j in range(nt):
                if L > 0 and (L - 1, i // 2, j // 2) not in present: continue
                x0, z0, x1, z1 = tile_bounds(L, i, j)
                if L == 5 and max(abs((x0 + x1) / 2), abs((z0 + z1) / 2)) > 36000: continue
                if L == 7 and not any(x1 > a and x0 < c and z1 > b and z0 < d for a, b, c, d in L7_RECTS): continue
                c0 = (x0 - gx0) / res; r0 = (z0 - gx0) / res
                n = R['water'].shape[0]
                if c0 < 0 or r0 < 0 or c0 + 256 > n or r0 + 256 > n: continue
                c0, r0 = int(round(c0)) - 2, int(round(r0)) - 2
                rgba = np.dstack([crop(R[k], r0, c0) for k in lay])
                first = rgba[0, 0]
                uni = (rgba == first).all()
                if uni:
                    val = int(first[0]) | int(first[1]) << 8 | int(first[2]) << 16 | int(first[3]) << 24
                    par = present.get((L - 1, i // 2, j // 2))
                    if L >= 6 and par == ('u', val): continue
                    uniform.append([L, i, j, val]); present[(L, i, j)] = ('u', val)
                    continue
                p = f'{ST}/{L}_{i}_{j}.png'
                Image.fromarray(rgba, 'RGBA').save(p, optimize=True)
                present[(L, i, j)] = 'png'; tot += os.path.getsize(p); cnt += 1
        print(f'L{L}: png {cnt} ({tot/1e6:.2f} MB) uniform {len(uniform)}', flush=True)
    json.dump(uniform, open(f'{ST}/uniform.json', 'w'))

if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else 'all'
    if what in ('raster', 'all'):
        for n in ('m16', 'm4'): build_raster(n)
    if what in ('tiles', 'all'):
        build_tiles()
