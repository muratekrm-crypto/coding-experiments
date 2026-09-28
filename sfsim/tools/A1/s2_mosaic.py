"""Cloud-free Sentinel-2 L2A median mosaic (B02,B03,B04,B08) on the UTM 10N 10 m grid covering the root.
Output: WORK/s2/mosaic_<band>.npy (uint16 reflectance*10000, 0 = no data), grid in WORK/s2/grid.json
"""
import os, sys, json, time, math
import numpy as np, rasterio
from rasterio.windows import Window
import concurrent.futures as cf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

os.environ['CURL_CA_BUNDLE'] = '/root/.ccr/ca-bundle.crt'
S2 = f'{WORK}/s2'
B = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/'
E0, N0, W, H = 488000, 4244000, 13500, 13600      # UL corner, 10 m px
BANDS = ['B02', 'B03', 'B04', 'B08']
TILE_UL = {}   # filled from first open

def pick_scenes():
    sc = json.load(open(f'{S2}/scenes.json'))
    layers = {}
    for name, cc, nod, dt, hp, ci, pre in sc:
        if cc is None or dt is None: continue
        md = dt[5:7] + dt[8:10]
        if not ('0815' <= md <= '1110'): continue
        if cc > 1.5 or nod > 60: continue
        key = (dt[:10], name.split('_')[0])
        layers.setdefault(key, []).append(pre)
    # keep layers that include EG (SF) scenes, plus good fill-ins for others
    keys = sorted(layers)
    want = [('2023-09-21', 'S2B'), ('2023-10-06', 'S2A'), ('2023-10-11', 'S2B'), ('2023-10-26', 'S2A'), ('2024-08-16', 'S2B'),
            ('2024-09-30', 'S2A'), ('2024-11-04', 'S2B'), ('2025-10-20', 'S2B'), ('2025-10-20', 'S2A'), ('2024-08-19', 'S2B')]
    if len(sys.argv) > 1 and sys.argv[1] == 'all': want = keys
    return [(k, layers[k]) for k in keys if k in want]

def scene_window(pre, band, r0, nrows):
    """Return (url, window, dst_col0, dst_ncols) for mosaic rows r0..r0+nrows (10 m grid)."""
    return None

def read_layer(prefixes, r0, nrows):
    """Assemble one datatake layer for mosaic strip rows [r0, r0+nrows)."""
    out = np.zeros((len(BANDS), nrows, W), np.uint16)
    valid = np.zeros((nrows, W), bool)
    for pre in prefixes:
        name = pre.rstrip('/').split('/')[-1]
        tile = name.split('_')[1]
        try:
            with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif', GDAL_HTTP_MULTIRANGE='YES',
                              GDAL_HTTP_MERGE_CONSECUTIVE_RANGES='YES', GDAL_HTTP_MAX_RETRY='5', GDAL_HTTP_RETRY_DELAY='2', VSI_CACHE='FALSE'):
                with rasterio.open(f'/vsicurl/{B}{pre}SCL.tif') as scl_r:
                    ulx, uly = scl_r.transform.c, scl_r.transform.f
                    # mosaic strip in tile pixel coords (10 m)
                    c0 = int(round((E0 - ulx) / 10)); rr0 = int(round((uly - (N0 - r0 * 10)) / 10))
                    # intersection with tile (10980 px)
                    tc0, tc1 = max(0, c0), min(10980, c0 + W)
                    tr0, tr1 = max(0, rr0), min(10980, rr0 + nrows)
                    if tc1 <= tc0 or tr1 <= tr0: continue
                    # SCL (20 m) -> 10 m nearest
                    sw = Window(tc0 // 2, tr0 // 2, (tc1 + 1) // 2 - tc0 // 2, (tr1 + 1) // 2 - tr0 // 2)
                    scl = scl_r.read(1, window=sw)
                    scl = np.repeat(np.repeat(scl, 2, 0), 2, 1)
                    scl = scl[tr0 - (tr0 // 2) * 2: tr0 - (tr0 // 2) * 2 + (tr1 - tr0), tc0 - (tc0 // 2) * 2: tc0 - (tc0 // 2) * 2 + (tc1 - tc0)]
                ok = np.isin(scl, [2, 4, 5, 6, 7, 11])
                dr0, dc0 = tr0 - rr0, tc0 - c0
                need = ok & ~valid[dr0:dr0 + (tr1 - tr0), dc0:dc0 + (tc1 - tc0)]
                if not need.any(): continue
                for bi, b in enumerate(BANDS):
                    with rasterio.open(f'/vsicurl/{B}{pre}{b}.tif') as rb:
                        a = rb.read(1, window=Window(tc0, tr0, tc1 - tc0, tr1 - tr0))
                    sub = out[bi, dr0:dr0 + (tr1 - tr0), dc0:dc0 + (tc1 - tc0)]
                    sub[need] = a[need]
                valid[dr0:dr0 + (tr1 - tr0), dc0:dc0 + (tc1 - tc0)] |= need & (a > 0)
        except Exception as e:
            print('  fail', name, str(e)[:80], flush=True)
    return out, valid

def main():
    os.makedirs(S2, exist_ok=True)
    layers = pick_scenes()
    for k, v in layers: print(k, [p.split('/')[-2].split('_')[1] for p in v])
    mm = {b: np.lib.format.open_memmap(f'{S2}/mosaic_{b}.npy', mode='r+' if os.path.exists(f'{S2}/mosaic_{b}.npy') else 'w+', dtype=np.uint16, shape=(H, W)) for b in BANDS}
    json.dump({'E0': E0, 'N0': N0, 'W': W, 'H': H, 'res': 10, 'crs': 'EPSG:32610', 'layers': [k for k, _ in layers]}, open(f'{S2}/grid.json', 'w'))
    donef = f'{S2}/strips_done.json'
    done = set(json.load(open(donef))) if os.path.exists(donef) else set()
    off = ((N0 - 4200000) // 10) % 1024          # align strips with the EG COG block rows
    bounds = [0] + list(range(off, H, 1024)) + [H]
    for r0, r1 in zip(bounds[:-1], bounds[1:]):
        if r0 in done or r1 <= r0: continue
        t = time.time()
        n = r1 - r0
        with cf.ThreadPoolExecutor(5) as ex:
            res = list(ex.map(lambda kv: read_layer(kv[1], r0, n), layers))
        val = np.stack([r[1] for r in res])                             # L, n, W
        cnt = val.sum(0)
        for bi, b in enumerate(BANDS):
            st = np.stack([np.where(r[1], r[0][bi], 65535) for r in res])   # L, n, W  uint16
            st.sort(axis=0)
            lo = np.take_along_axis(st, np.maximum((cnt - 1) // 2, 0)[None], 0)[0].astype(np.float32)
            hi = np.take_along_axis(st, np.maximum(cnt // 2, 0)[None], 0)[0].astype(np.float32)
            med = np.where(cnt > 0, (lo + hi) / 2, 0)
            mm[b][r0:r1] = np.round(med).astype(np.uint16)
            mm[b].flush()
            del st
        done.add(r0); json.dump(sorted(done), open(donef, 'w'))
        print(f'strip {r0}-{r1}: {cnt.mean():.1f} obs/px, {np.mean(cnt==0)*100:.1f}% empty, {time.time()-t:.0f}s', flush=True)
        del res, val

if __name__ == '__main__':
    main()
