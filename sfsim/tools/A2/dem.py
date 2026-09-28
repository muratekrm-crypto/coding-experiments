"""Ground-height sources for the A2 pipeline.

1. LiDAR DTM tiles from A1 (/home/user/work/lidar, 0.5 m) where finished  -> see lidar.py
2. Fallback: AWS Terrain Tiles (Terrarium PNG, z15 ~3.8 m/px here; USGS 3DEP-derived, public domain),
   mosaicked once to $A2_WORK/dem/terrarium_z15.npy (+ .json georef).
Heights are metres (NAVD88 ~ MSL).
"""
import os, sys, json, math, io, concurrent.futures as cf
import numpy as np, requests
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from common import WORK, FETCH_BBOX, local_to_lonlat

Z = 15
URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'

def lonlat_to_tilef(lon, lat, z=Z):
    n = 2 ** z
    x = (np.asarray(lon) + 180.0) / 360.0 * n
    lr = np.radians(np.asarray(lat))
    y = (1.0 - np.log(np.tan(lr) + 1.0 / np.cos(lr)) / math.pi) / 2.0 * n
    return x, y

def build_mosaic(bbox=FETCH_BBOX, z=Z):
    out = f'{WORK}/dem/terrarium_z{z}.npy'
    if os.path.exists(out): return
    os.makedirs(f'{WORK}/dem', exist_ok=True)
    x0, y1 = lonlat_to_tilef(bbox[0], bbox[1], z); x1, y0 = lonlat_to_tilef(bbox[2], bbox[3], z)
    tx0, tx1, ty0, ty1 = int(x0), int(x1), int(y0), int(y1)
    W, H = (tx1 - tx0 + 1) * 256, (ty1 - ty0 + 1) * 256
    mos = np.zeros((H, W), np.float32)
    sess = requests.Session()
    def get(t):
        tx, ty = t
        for _ in range(4):
            try:
                r = sess.get(URL.format(z=z, x=tx, y=ty), timeout=60)
                if r.status_code == 200:
                    im = np.asarray(Image.open(io.BytesIO(r.content)).convert('RGB')).astype(np.float32)
                    return tx, ty, im[..., 0] * 256 + im[..., 1] + im[..., 2] / 256 - 32768
            except Exception:
                pass
        return tx, ty, None
    tiles = [(tx, ty) for ty in range(ty0, ty1 + 1) for tx in range(tx0, tx1 + 1)]
    with cf.ThreadPoolExecutor(12) as ex:
        for tx, ty, h in ex.map(get, tiles):
            if h is None: print('missing', tx, ty); continue
            mos[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = h
    np.save(out, mos)
    json.dump({'z': z, 'tx0': tx0, 'ty0': ty0, 'W': W, 'H': H}, open(out.replace('.npy', '.json'), 'w'))
    print('mosaic', mos.shape, float(mos.min()), float(mos.max()))

class Terrarium:
    def __init__(self, z=Z):
        p = f'{WORK}/dem/terrarium_z{z}.npy'
        self.h = np.load(p, mmap_mode='r'); self.meta = json.load(open(p.replace('.npy', '.json'))); self.z = z
    def sample_lonlat(self, lon, lat):
        fx, fy = lonlat_to_tilef(lon, lat, self.z)
        px = (fx - self.meta['tx0']) * 256 - 0.5; py = (fy - self.meta['ty0']) * 256 - 0.5
        H, W = self.h.shape
        px = np.clip(px, 0, W - 1.001); py = np.clip(py, 0, H - 1.001)
        ix = px.astype(np.int64); iy = py.astype(np.int64); fx = px - ix; fy = py - iy
        h = self.h
        return ((h[iy, ix] * (1 - fx) + h[iy, ix + 1] * fx) * (1 - fy) + (h[iy + 1, ix] * (1 - fx) + h[iy + 1, ix + 1] * fx) * fy).astype(np.float32)
    def sample(self, x, z):
        lon, lat = local_to_lonlat(x, z)
        return self.sample_lonlat(lon, lat)

if __name__ == '__main__':
    build_mosaic()
