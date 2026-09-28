"""Imagery tiles from the Sentinel-2 median mosaic (levels 0..maxL) -> WORK/stage/i/<L>_<i>_<j>.webp
Colour: linear BOA reflectance -> residual path-radiance removal -> white balance/gain -> soft shoulder -> sRGB -> saturation.
Usage: python3 imagery_s2.py [maxL=5] [--only-rect x0,z0,x1,z1]
"""
import os, sys, json, math
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from pyproj import Transformer
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

S2 = f'{WORK}/s2'
ST = f'{WORK}/stage/i'
TR = Transformer.from_crs(4326, 32610, always_xy=True)
QUALITY = {0: 70, 1: 70, 2: 70, 3: 68, 4: 66, 5: 68, 6: 70, 7: 74, 8: 76, 9: 76}
COLOR = dict(dark=[0.0052, 0.0085, 0.0125], gain=[3.6, 3.67, 3.89], shoulder=0.25, sat=1.25)

def srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(x, 1 / 2.4) - 0.055)

def tone(rgb_lin, c=COLOR):
    """rgb_lin: (...,3) reflectance -> sRGB 0..1 'aerial photo' look."""
    d = np.array(c['dark'], np.float32); g = np.array(c['gain'], np.float32)
    x = np.maximum(rgb_lin - d, 0) * g
    x = x / (1 + c['shoulder'] * x)
    out = srgb(x)
    L = out.mean(-1, keepdims=True)
    return np.clip(L + (out - L) * c['sat'], 0, 1)

class S2Pyramid:
    """S2 mosaic (R,G,B,NIR reflectance) + 2x box pyramid, sampled by UTM coords."""
    def __init__(self):
        g = json.load(open(f'{S2}/grid.json'))
        self.E0, self.N0 = g['E0'], g['N0']
        mm = [np.load(f'{S2}/mosaic_{b}.npy', mmap_mode='r') for b in ('B04', 'B03', 'B02', 'B08')]
        self.levels = []
        cur = None
        # level 0 kept as memmaps; coarser levels computed lazily in memory
        self.mm = mm
        self.lv = {}
    def level(self, k):
        if k == 0: return None
        if k in self.lv: return self.lv[k]
        prev = self.level(k - 1)
        if prev is None:
            H, W = self.mm[0].shape
            out = np.zeros((4, H // 2, W // 2), np.float16)
            for b in range(4):
                for r in range(0, H // 2, 1024):
                    a = np.asarray(self.mm[b][2 * r:2 * r + 2048, :W // 2 * 2]).astype(np.float32) / 10000
                    a = a[:a.shape[0] // 2 * 2]
                    out[b, r:r + a.shape[0] // 2] = a.reshape(a.shape[0] // 2, 2, W // 2, 2).mean((1, 3))
        else:
            C, H, W = prev.shape
            out = prev[:, :H // 2 * 2, :W // 2 * 2].astype(np.float32).reshape(C, H // 2, 2, W // 2, 2).mean((2, 4)).astype(np.float16)
        self.lv[k] = out
        return out
    def sample(self, E, N, px_m, order=1):
        """bilinear sample at UTM coords arrays (h,w) with prefilter level for pixel size px_m."""
        k = max(0, int(math.floor(math.log2(max(px_m / 10.0, 1.0)))))
        k = min(k, 6)
        res = 10.0 * (1 << k)
        cols = (E - self.E0) / res - 0.5; rows = (self.N0 - N) / res - 0.5
        out = np.zeros(E.shape + (4,), np.float32)
        if k == 0:
            r0 = max(int(np.floor(rows.min())) - 2, 0); c0 = max(int(np.floor(cols.min())) - 2, 0)
            r1 = int(np.ceil(rows.max())) + 3; c1 = int(np.ceil(cols.max())) + 3
            for b in range(4):
                a = np.asarray(self.mm[b][r0:r1, c0:c1]).astype(np.float32) / 10000
                out[..., b] = ndi.map_coordinates(a, [rows - r0, cols - c0], order=order, mode='nearest')
        else:
            lv = self.level(k)
            for b in range(4):
                out[..., b] = ndi.map_coordinates(lv[b].astype(np.float32), [rows, cols], order=1, mode="nearest")
        return out

def tile_utm(L, i, j, size=512, border=2):
    """UTM coords of the pixel centres of tile (L,i,j) with `border` extra pixels on each side."""
    x0, z0, x1, z1 = tile_bounds(L, i, j)
    S = x1 - x0; px = S / size
    n = size + 2 * border
    # coarse grid of exact transforms, bilinear in between
    m = 17
    t = (np.arange(m) / (m - 1)) * (n - 1)
    xs = x0 + (t - border + 0.5) * px; zs = z0 + (t - border + 0.5) * px
    XX, ZZ = np.meshgrid(xs, zs)
    lon, lat = local_to_lonlat(XX, ZZ)
    E, N = TR.transform(lon, lat)
    f = np.arange(n) / (n - 1) * (m - 1)
    RR, CC = np.meshgrid(f, f, indexing='ij')
    Ef = ndi.map_coordinates(np.asarray(E), [RR, CC], order=1); Nf = ndi.map_coordinates(np.asarray(N), [RR, CC], order=1)
    return Ef, Nf, px

def main():
    maxL = int(sys.argv[1]) if len(sys.argv) > 1 else 5
    os.makedirs(ST, exist_ok=True)
    pyr = S2Pyramid()
    tot = 0; cnt = 0
    for L in range(0, maxL + 1):
        nt = 1 << L
        for i in range(nt):
            for j in range(nt):
                x0, z0, x1, z1 = tile_bounds(L, i, j)
                if L == 5 and max(abs((x0 + x1) / 2), abs((z0 + z1) / 2)) > 36000: continue
                E, N, px = tile_utm(L, i, j)
                lin = pyr.sample(E, N, px)
                rgb = tone(lin[..., :3])
                im = Image.fromarray(np.round(rgb * 255).astype(np.uint8))
                p = f'{ST}/{L}_{i}_{j}.webp'
                im.save(p, 'WEBP', quality=QUALITY[L], method=6)
                tot += os.path.getsize(p); cnt += 1
        print(f'L{L} done: {cnt} tiles {tot/1e6:.1f} MB', flush=True)

if __name__ == '__main__':
    main()
