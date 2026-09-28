"""Far ring (horizon) data outside the root: 524,288 m square centred on the origin.
data/terrain/far.bin  : uint16 257x257 (row = z north->south), h = -300 + 0.025*u, spacing 2048 m, NW corner (-262144,-262144)
data/imagery/far.webp : 2048x2048 north-up (256 m/px), same square. Inner part from the S2 median mosaic (same colour
                        pipeline as the tiles), outside from ESA WorldCover 2021 S2 RGBNIR composites; ocean filled.
"""
import os, sys, io, json, math, time
import numpy as np, requests, rasterio
from PIL import Image
from scipy import ndimage as ndi
import concurrent.futures as cf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from imagery_s2 import S2Pyramid, tone, TR

os.environ['CURL_CA_BUNDLE'] = '/root/.ccr/ca-bundle.crt'
HALF = 262144.0
NH, NI = 257, 2048

def terrarium_grid(xs, zs, z=8):
    lon, _ = local_to_lonlat(xs, 0 * xs); _, lat = local_to_lonlat(0 * zs, zs)
    tx = lambda lo: (lo + 180) / 360 * (1 << z)
    ty = lambda la: (1 - np.log(np.tan(np.radians(la)) + 1 / np.cos(np.radians(la))) / math.pi) / 2 * (1 << z)
    X0, X1 = int(tx(lon.min())), int(tx(lon.max())); Y0, Y1 = int(ty(lat.max())), int(ty(lat.min()))
    mos = np.zeros(((Y1 - Y0 + 1) * 256, (X1 - X0 + 1) * 256), np.float32)
    s = requests.Session()
    def get(xy):
        x, y = xy
        for k in range(5):
            try:
                r = s.get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png', timeout=60); r.raise_for_status()
                a = np.asarray(Image.open(io.BytesIO(r.content)).convert('RGB')).astype(np.float32)
                return x, y, a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
            except Exception: time.sleep(1 + k)
        raise RuntimeError('terrarium')
    with cf.ThreadPoolExecutor(8) as ex:
        for x, y, a in ex.map(get, [(x, y) for x in range(X0, X1 + 1) for y in range(Y0, Y1 + 1)]):
            mos[(y - Y0) * 256:(y - Y0 + 1) * 256, (x - X0) * 256:(x - X0 + 1) * 256] = a
    cols = (tx(lon) - X0) * 256 - 0.5; rows = (ty(lat) - Y0) * 256 - 0.5
    RR, CC = np.meshgrid(rows, cols, indexing='ij')
    sm = ndi.uniform_filter(mos, 3)
    return ndi.map_coordinates(sm, [RR, CC], order=1, mode='nearest')

def far_heights():
    xs = -HALF + 2048.0 * np.arange(NH); zs = xs.copy()
    h = terrarium_grid(xs, zs)
    # inside the root: use our own DEM so the ring meets the root seamlessly
    g16 = np.load(f'{WORK}/dem/g16.npy', mmap_mode='r')
    for r in range(NH):
        for c in range(NH):
            x, z = xs[c], zs[r]
            if -65536 <= x <= 65536 and -65536 <= z <= 65536:
                h[r, c] = g16[min(int((z + 65536) / 16), 8192), min(int((x + 65536) / 16), 8192)]
    u = enc_h(h)
    u.astype('<u2').tofile(f'{REPO}/data/terrain/far.bin')
    print('far heights', float(h.min()), float(h.max()))

def far_imagery():
    px = 2 * HALF / NI
    xs = -HALF + px * (np.arange(NI) + 0.5)
    XX, ZZ = np.meshgrid(xs, xs)
    lon, lat = local_to_lonlat(XX, ZZ)
    out = np.zeros((NI, NI, 3), np.float32); w = np.zeros((NI, NI), np.float32)
    # 1) WorldCover S2 composites (1 deg tiles), overview read at ~160 m
    tiles = [(la, lo) for la in range(int(math.floor(lat.min())), int(math.floor(lat.max())) + 1) for lo in range(int(math.floor(lon.min())), int(math.floor(lon.max())) + 1)]
    def read(t):
        la, lo = t
        name = f'N{la:02d}W{-lo:03d}'
        url = f'/vsicurl/https://esa-worldcover-s2.s3.eu-central-1.amazonaws.com/rgbnir/2021/N{la:02d}/ESA_WorldCover_10m_2021_v200_{name}_S2RGBNIR.tif'
        try:
            with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_MAX_RETRY='4', GDAL_HTTP_RETRY_DELAY='2'):
                with rasterio.open(url) as r:
                    a = r.read(out_shape=(4, r.height // 16, r.width // 16)).astype(np.float32) / 10000
                    return t, a
        except Exception:
            return t, None
    with cf.ThreadPoolExecutor(8) as ex:
        res = list(ex.map(read, tiles))
    for (la, lo), a in res:
        if a is None: continue
        n = a.shape[1]
        m = (lon >= lo) & (lon < lo + 1) & (lat >= la) & (lat < la + 1)
        if not m.any(): continue
        cc = (lon[m] - lo) * n - 0.5; rr = (la + 1 - lat[m]) * n - 0.5
        v = np.stack([ndi.map_coordinates(a[b], [rr, cc], order=1, mode='nearest') for b in range(3)], -1)
        ok = (v > 0).all(-1)
        nir = ndi.map_coordinates(a[3], [rr, cc], order=1, mode='nearest')
        ok &= nir > 0.06          # water (dark NIR) -> ocean fill
        idx = np.flatnonzero(m)[ok]
        out.reshape(-1, 3)[idx] = v[ok]; w.reshape(-1)[idx] = 1
    # 2) inner part from our S2 median mosaic (consistent with the tiles)
    s2 = S2Pyramid()
    E, N = TR.transform(lon, lat)
    g = json.load(open(f'{WORK}/s2/grid.json'))
    inside = (E > g['E0'] + 300) & (E < g['E0'] + g['W'] * 10 - 300) & (N < g['N0'] - 300) & (N > g['N0'] - g['H'] * 10 + 300)
    ii = np.nonzero(inside.any(1))[0]; jj = np.nonzero(inside.any(0))[0]
    sub = s2.sample(np.asarray(E)[ii[0]:ii[-1] + 1, jj[0]:jj[-1] + 1], np.asarray(N)[ii[0]:ii[-1] + 1, jj[0]:jj[-1] + 1], px)[..., :3]
    m = inside[ii[0]:ii[-1] + 1, jj[0]:jj[-1] + 1]
    blk = out[ii[0]:ii[-1] + 1, jj[0]:jj[-1] + 1]; blk[m] = sub[m]
    wb = w[ii[0]:ii[-1] + 1, jj[0]:jj[-1] + 1]; wb[m] = 1
    # 3) ocean / missing: deep-water colour from the mosaic's open ocean, gentle blend at coasts
    ocean = np.median(sub[m & (sub[..., 2] > sub[..., 0]) & (sub.sum(-1) < 0.12)], 0) if m.any() else np.array([0.012, 0.03, 0.045])
    miss = w < 0.5
    # extrapolate the mosaic's own water colour outward (normalised convolution) so the ring meets the root seamlessly
    wat = (~miss) & (out[..., 2] >= out[..., 0]) & (out.sum(-1) < 0.15) & inside
    wv = ndi.gaussian_filter(wat.astype(np.float32), 40)
    ext = np.stack([ndi.gaussian_filter(out[..., c] * wat, 40) for c in range(3)], -1) / np.maximum(wv, 1e-6)[..., None]
    a = np.clip(wv / 0.05, 0, 1)[..., None]
    fillc = ext * a + ocean * (1 - a)
    out[miss] = fillc[miss]
    rgb = tone(out)
    Image.fromarray(np.round(rgb * 255).astype(np.uint8)).save(f'{REPO}/data/imagery/far.webp', 'WEBP', quality=72, method=6)
    print('far imagery ocean', ocean, os.path.getsize(f'{REPO}/data/imagery/far.webp') / 1e6, 'MB')

def main():
    if len(sys.argv) < 2 or sys.argv[1] != 'imagery': far_heights()
    far_imagery()
    meta = {'x0': -HALF, 'z0': -HALF, 'size': 2 * HALF, 'height': 'data/terrain/far.bin', 'samples': NH, 'offset': H_OFF, 'scale': H_SCALE,
            'imagery': 'data/imagery/far.webp', 'imageSize': NI,
            'note': 'uint16 LE heights, row-major north->south, vertex-centred (sample k at x0 + k*size/256); image north-up covering the same square'}
    json.dump(meta, open(f'{REPO}/data/terrain/far.json', 'w'), indent=1)

if __name__ == '__main__':
    main()
