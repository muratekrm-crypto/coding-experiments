"""Build height grids in the local frame from 3DEP 1/3", NOAA CUDEM 1/9" topobathy and terrarium tiles.

Outputs (float32 .npy, vertex grids, row = z (north->south), col = x (west->east)):
  WORK/dem/g16.npy : whole root, 8193x8193, spacing 16 m, origin (-65536,-65536)
  WORK/dem/g4.npy  : core rect, 8705x8705, spacing 4 m, origin (-18432,-18432)
Usage: python3 dem_build.py [terrarium|3dep|cudem|all]
"""
import os, sys, io, math, time, subprocess
import numpy as np
import requests, rasterio
from rasterio.windows import Window
from scipy import ndimage as ndi
from PIL import Image
import concurrent.futures as cf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

D = f'{WORK}/dem'
GRIDS = {'g16': dict(x0=-65536.0, z0=-65536.0, s=16.0, n=8193), 'g4': dict(x0=-18432.0, z0=-18432.0, s=4.0, n=8705)}
CUDEM_BASE = 'https://noaa-nos-coastal-lidar-pds.s3.amazonaws.com/dem/NCEI_ninth_Topobathy_2014_8483/CA/'
CUDEM = ['ncei19_n37x25_w121x75_2023v1', 'ncei19_n37x25_w122x00_2023v1', 'ncei19_n37x25_w122x25_2023v1', 'ncei19_n37x25_w122x50_2023v1',
         'ncei19_n37x50_w122x00_2022v1', 'ncei19_n37x50_w122x25_2022v1', 'ncei19_n37x50_w122x50_2022v1', 'ncei19_n37x50_w122x75_2022v1',
         'ncei19_n37x75_w122x00_2022v1', 'ncei19_n37x75_w122x25_2022v1', 'ncei19_n37x75_w122x50_2022v1', 'ncei19_n37x75_w122x75_2022v1',
         'ncei19_n38x00_w122x00_2022v1', 'ncei19_n38x00_w122x25_2022v1', 'ncei19_n38x00_w122x50_2022v1', 'ncei19_n38x00_w122x75_2022v1',
         'ncei19_n38x00_w123x00_2025v1', 'ncei19_n38x25_w122x00_2022v1', 'ncei19_n38x25_w122x25_2022v1', 'ncei19_n38x25_w122x50_2022v1',
         'ncei19_n38x25_w122x75_2022v1', 'ncei19_n38x25_w123x00_2025v1', 'ncei19_n38x50_w123x00_2025v1']

def grid_lonlat(g):
    k = np.arange(g['n'])
    lon = ORIGIN_LON + (g['x0'] + g['s'] * k) / M_PER_DEG_LON
    lat = ORIGIN_LAT - (g['z0'] + g['s'] * k) / M_PER_DEG_LAT
    return lon, lat

def load_grid(name):
    p = f'{D}/{name}.npy'
    if os.path.exists(p): return np.load(p)
    g = GRIDS[name]
    return np.full((g['n'], g['n']), np.nan, np.float32)

def apply_raster(path, grids, src_tag, reject=None):
    """Sample a geographic (lon/lat) raster into each grid (bilinear, prefiltered when downsampling)."""
    with rasterio.open(path) as r:
        left, bottom, right, top = r.bounds
        dlon, dlat = r.transform.a, -r.transform.e
        nod = r.nodata
        full = None
        for name, (arr, g) in grids.items():
            lon, lat = grid_lonlat(g)
            ci = np.where((lon >= left + dlon) & (lon <= right - dlon))[0]
            ri = np.where((lat >= bottom + dlat) & (lat <= top - dlat))[0]
            if len(ci) == 0 or len(ri) == 0: continue
            if full is None:
                full = r.read(1).astype(np.float32)
                valid = np.isfinite(full) & (full > -1e5) & (full < 1e5)
                if nod is not None: valid &= full != nod
                if reject is not None: valid &= ~reject(full)
                full[~valid] = 0
                validf = valid.astype(np.float32)
            src_m = dlat * M_PER_DEG_LAT
            f = g['s'] / src_m
            data, w = full, validf
            if f >= 2.0:
                k = int(round(f))
                w = ndi.uniform_filter(validf, k)
                data = ndi.uniform_filter(full * validf, k)
                data /= np.maximum(w, 1e-6)
            cols = (lon[ci] - left) / dlon - 0.5
            rows = (top - lat[ri]) / dlat - 0.5
            okn = 0
            for r0 in range(0, len(ri), 512):
                rr = rows[r0:r0 + 512]
                RR, CC = np.meshgrid(rr, cols, indexing='ij')
                v = ndi.map_coordinates(data, [RR, CC], order=1, mode='nearest').astype(np.float32)
                vw = ndi.map_coordinates(w, [RR, CC], order=1, mode='nearest')
                ok = vw > 0.999
                sub = arr[np.ix_(ri[r0:r0 + 512], ci)]
                sub[ok] = v[ok]
                arr[np.ix_(ri[r0:r0 + 512], ci)] = sub
                okn += int(ok.sum())
            del data, w
            ok = np.array([okn])
            print(f'  {os.path.basename(path)} -> {name}: {okn} samples', flush=True)

def terrarium(grids):
    z = 12
    lon0, lat1 = local_to_lonlat(-65536 - 200, -65536 - 200); lon1, lat0 = local_to_lonlat(65536 + 200, 65536 + 200)
    def tx(lon): return (lon + 180) / 360 * (1 << z)
    def ty(lat): return (1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2 * (1 << z)
    X0, X1 = int(tx(lon0)), int(tx(lon1)); Y0, Y1 = int(ty(lat1)), int(ty(lat0))
    W, H = (X1 - X0 + 1) * 256, (Y1 - Y0 + 1) * 256
    mos = np.zeros((H, W), np.float32)
    s = requests.Session()
    def get(xy):
        x, y = xy
        for k in range(5):
            try:
                r = s.get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png', timeout=60); r.raise_for_status()
                a = np.asarray(Image.open(io.BytesIO(r.content)).convert('RGB')).astype(np.float32)
                return x, y, a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
            except Exception:
                time.sleep(1 + k)
        raise RuntimeError(f'terrarium {x} {y}')
    with cf.ThreadPoolExecutor(16) as ex:
        for x, y, a in ex.map(get, [(x, y) for x in range(X0, X1 + 1) for y in range(Y0, Y1 + 1)]):
            mos[(y - Y0) * 256:(y - Y0 + 1) * 256, (x - X0) * 256:(x - X0 + 1) * 256] = a
    for name, (arr, g) in grids.items():
        lon, lat = grid_lonlat(g)
        cols = (tx(lon) - X0) * 256 - 0.5
        rows = (np.array([ty(v) for v in lat]) - Y0) * 256 - 0.5
        RR, CC = np.meshgrid(rows, cols, indexing='ij')
        v = ndi.map_coordinates(mos, [RR, CC], order=1, mode='nearest').astype(np.float32)
        m = np.isnan(arr)
        arr[m] = v[m]
        print(f'  terrarium -> {name}', flush=True)

def main():
    what = sys.argv[1] if len(sys.argv) > 1 else 'all'
    os.makedirs(D, exist_ok=True)
    grids = {n: (load_grid(n), GRIDS[n]) for n in GRIDS}
    if what in ('terrarium', 'all'):
        terrarium(grids)
    if what in ('3dep', 'all'):
        for t in ['n38w124', 'n38w123', 'n38w122', 'n39w123', 'n39w122']:
            p = f'{D}/USGS_13_{t}.tif'
            if os.path.exists(p): apply_raster(p, grids, '3dep', reject=lambda a: a <= 0.3)
    if what in ('cudem', 'all'):
        for t in CUDEM:
            p = f'{D}/{t}.tif'
            if not os.path.exists(p):
                subprocess.run(['curl', '-sS', '-o', p, CUDEM_BASE + t + '.tif'], check=True)
            apply_raster(p, grids, 'cudem')
            os.remove(p)
            for n, (a, g) in grids.items(): np.save(f'{D}/{n}.npy', a)
    for n, (a, g) in grids.items():
        np.save(f'{D}/{n}.npy', a)
        print(n, np.nanmin(a), np.nanmax(a), np.isnan(a).sum())

if __name__ == '__main__':
    main()
