"""High-resolution imagery tiles (L6-L9) for San Francisco / SFO / Golden Gate:
  base   = Sentinel-2 median mosaic (10 m, bicubic)                         [everywhere]
  colour = Satellogic EarthView 1 m (TOA -> linear fit to S2 -> low-pass colour match to S2, feathered) [two strips]
  detail = LiDAR intensity 0.5 m pseudo-panchromatic, vegetation-corrected, + synthetic DSM shadows (S2-only areas),
           injected with a high-pass modulation (HPM) ratio at the scale the colour source lacks.
Usage: python3 imagery_hr.py fields            # build colour-match fields (once)
       python3 imagery_hr.py crop <name>       # comparison crops -> shots/A1/
       python3 imagery_hr.py tiles [levels]    # write WORK/stage/i/<L>_<i>_<j>.webp
"""
import os, sys, json, math, glob, time
import numpy as np, rasterio
from PIL import Image
from scipy import ndimage as ndi
from pyproj import Transformer
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from imagery_s2 import S2Pyramid, tone, tile_utm, QUALITY, TR

SAT = f'{WORK}/sat'
ST = f'{WORK}/stage/i'
UE0, UN0, URES, UW, UH = 536000, 4214000, 8, 3750, 8500
LT = f'{LIDAR}/tiles'
SUN_AZ, SUN_EL = 160.0, 42.0
SH_LEN = float(os.environ.get('A1_SH_LEN', 340))
GF_R = float(os.environ.get('A1_GF_R', 18))
SH_S2 = float(os.environ.get('A1_SH_S2', 0.55))
SH_OUT = float(os.environ.get('A1_SH_OUT', 0.5))

# ------------------------------------------------------------------ Satellogic tiles
class SatTiles:
    def __init__(self):
        self.idx = {}
        for f in glob.glob(f'{SAT}/toa/*.tif'):
            e, n = map(int, os.path.basename(f)[:-4].split('_'))
            self.idx[(e, n)] = f
        self.cache = {}
        self.order = []
    def get(self, key):
        a = self.cache.get(key)
        if a is not None: return a
        with rasterio.open(self.idx[key]) as r:
            a = r.read().astype(np.float32) / 10000.0
        self.cache[key] = a; self.order.append(key)
        if len(self.order) > 160:
            k = self.order.pop(0); self.cache.pop(k, None)
        return a
    def window(self, e0, n1, w, h):
        """mosaic (4,h,w) at 1 m with UL corner (e0, n1) (integer metres), NaN where missing."""
        out = np.full((4, h, w), np.nan, np.float32)
        for (e, n), f in self.idx.items():
            if e >= e0 + w or e + 384 <= e0 or n <= n1 - h or n - 384 >= n1: continue
            a = self.get((e, n))
            c0, r0 = e - e0, n1 - n
            cs, rs = max(0, -c0), max(0, -r0)
            ce, re_ = min(384, w - c0), min(384, h - r0)
            if ce <= cs or re_ <= rs: continue
            sub = a[:, rs:re_, cs:ce]
            ok = (sub[:3] > 0).all(0)
            dst = out[:, r0 + rs:r0 + re_, c0 + cs:c0 + ce]
            dst[:, ok] = sub[:, ok]
        return out

# ------------------------------------------------------------------ colour-match fields (UTM 8 m)
def build_fields():
    st = SatTiles()
    acc = np.zeros((4, UH, UW), np.float32); cnt = np.zeros((UH, UW), np.float32)
    for (e, n), f in st.idx.items():
        with rasterio.open(f) as r: a = r.read().astype(np.float32) / 10000.0
        v = (a[:3] > 0).all(0).astype(np.float32)
        b = (a * v).reshape(4, 48, 8, 48, 8).sum((2, 4)); vc = v.reshape(48, 8, 48, 8).sum((1, 3))
        c0 = int(round((e - UE0) / URES)); r0 = int(round((UN0 - n) / URES))
        acc[:, r0:r0 + 48, c0:c0 + 48] += b; cnt[r0:r0 + 48, c0:c0 + 48] += vc
    sat = acc / np.maximum(cnt, 1)[None]
    cov = cnt / 64.0
    # S2 on the same grid
    g = json.load(open(f'{WORK}/s2/grid.json'))
    cols = (UE0 + URES * (np.arange(UW) + 0.5) - g['E0']) / 10 - 0.5
    rows = (g['N0'] - (UN0 - URES * (np.arange(UH) + 0.5))) / 10 - 0.5
    s2 = np.zeros((4, UH, UW), np.float32)
    for bi, b in enumerate(('B04', 'B03', 'B02', 'B08')):
        mm = np.load(f'{WORK}/s2/mosaic_{b}.npy', mmap_mode='r')
        r0, r1 = int(rows.min()) - 2, int(rows.max()) + 3; c0, c1 = int(cols.min()) - 2, int(cols.max()) + 3
        sub = np.asarray(mm[r0:r1, c0:c1]).astype(np.float32) / 10000
        for rs in range(0, UH, 1000):
            RR, CC = np.meshgrid(rows[rs:rs + 1000] - r0, cols - c0, indexing='ij')
            s2[bi, rs:rs + 1000] = ndi.map_coordinates(sub, [RR, CC], order=1)
    good = cov > 0.95
    # global linear fit per band: S2 = a*sat + b (robust: iterate, trim)
    lin = []
    rng = np.random.default_rng(0)
    idx = np.flatnonzero(good.ravel()); idx = rng.choice(idx, min(400000, len(idx)), replace=False)
    for b in range(4):
        xs = sat[b].ravel()[idx]; ys = s2[b].ravel()[idx]
        m = np.ones(len(xs), bool)
        for _ in range(4):
            A = np.vstack([xs[m], np.ones(m.sum())]).T
            ab = np.linalg.lstsq(A, ys[m], rcond=None)[0]
            res = ys - (ab[0] * xs + ab[1]); s = np.std(res[m])
            m = np.abs(res) < 2.5 * s
        lin.append([float(ab[0]), float(ab[1])])
    print('linear fit S2 = a*sat + b:', lin, flush=True)
    satc = np.stack([sat[b] * lin[b][0] + lin[b][1] for b in range(4)])
    wv = good.astype(np.float32)
    G = np.zeros((3, UH, UW), np.float16)
    sig = 10.0
    den = ndi.gaussian_filter(wv, sig)
    for b in range(3):
        num_s2 = ndi.gaussian_filter(np.maximum(s2[b], 1e-4) * wv, sig)
        num_sat = ndi.gaussian_filter(np.maximum(satc[b], 1e-4) * wv, sig)
        G[b] = np.clip(num_s2 / np.maximum(num_sat, 1e-6), 0.5, 2.0).astype(np.float16)
    # defect detection (clouds/fog): Satellogic much brighter/darker than S2 at the 80 m scale
    gm = np.exp(np.mean([np.log(G[b].astype(np.float32)) for b in range(3)], 0))
    dev = np.abs(np.log(gm))
    dist = ndi.distance_transform_edt(good) * URES
    edge = np.clip(dist / 160.0, 0, 1); edge = edge * edge * (3 - 2 * edge)
    bad = np.clip((dev - 0.45) / 0.25, 0, 1)
    bad = ndi.maximum_filter(bad, 5)
    wsat = (edge * (1 - bad)).astype(np.float16)
    np.savez(f'{SAT}/fields.npz', G=G, wsat=wsat, lin=np.array(lin, np.float32))
    print('fields: coverage', good.mean(), 'bad frac', (bad[good] > 0.5).mean(), flush=True)

# ------------------------------------------------------------------ LiDAR windows
class Lidar:
    def __init__(self):
        self.cache = {}; self.order = []
        try: self.status = json.load(open(f'{LIDAR}/STATUS.json'))['tiles']
        except Exception: self.status = {}
    def tile(self, i, j):
        k = (i, j)
        if k in self.cache: return self.cache[k]
        p = f'{LT}/{i}_{j}.npz'
        d = None
        if os.path.exists(p):
            z = np.load(p)
            d = {'int': z['intensity'], 'cls': z['cls'], 'dsm': z['dsm'], 'dtm': z['dtm']}
        self.cache[k] = d; self.order.append(k)
        if len(self.order) > 10:
            o = self.order.pop(0); self.cache.pop(o, None)
        return d
    def window(self, x0, z0, n):
        """0.5 m arrays (n x n) with NW corner (x0, z0) aligned to the 0.5 m grid. None if no LiDAR at all."""
        I = np.zeros((n, n), np.float32); C = np.zeros((n, n), np.uint8); D = np.zeros((n, n), np.float32); T = np.zeros((n, n), np.float32)
        any_ = False
        c0 = int(round((x0 - ROOT_X0) / 0.5)); r0 = int(round((z0 - ROOT_Z0) / 0.5))
        for tj in range(r0 // 2048, (r0 + n - 1) // 2048 + 1):
            for ti in range(c0 // 2048, (c0 + n - 1) // 2048 + 1):
                d = self.tile(ti, tj)
                if d is None: continue
                any_ = True
                a0, b0 = ti * 2048, tj * 2048
                cs, ce = max(c0, a0), min(c0 + n, a0 + 2048); rs, re_ = max(r0, b0), min(r0 + n, b0 + 2048)
                src = (slice(rs - b0, re_ - b0), slice(cs - a0, ce - a0)); dst = (slice(rs - r0, re_ - r0), slice(cs - c0, ce - c0))
                I[dst] = (d['int'][src].astype(np.float32) / 255) ** 2
                C[dst] = d['cls'][src]
                D[dst] = dec_h(d['dsm'][src]); T[dst] = dec_h(d['dtm'][src])
        return (I, C, D, T) if any_ else None

def pool(a, f, mode='mean'):
    if f == 1: return a
    h, w = a.shape[0] // f, a.shape[1] // f
    b = a[:h * f, :w * f].reshape(h, f, w, f)
    return b.max((1, 3)) if mode == 'max' else b.mean((1, 3))

def shadows(dsm, px, maxlen=150.0, stride=1):
    """1 = in shadow of the DSM for sun (SUN_AZ, SUN_EL); dsm rows north->south."""
    az = math.radians(SUN_AZ); tanel = math.tan(math.radians(SUN_EL))
    dx, dz = math.sin(az), -math.cos(az)            # towards the sun (x east, z south)
    steps = int(maxlen / px)
    H, W = dsm.shape
    best = np.full(dsm.shape, -1e9, np.float32)
    ks = list(range(1, min(steps, 40) + 1)) + list(range(41, steps + 1, 2))
    for k in ks:
        ox, oz = int(round(dx * k)), int(round(dz * k))
        rise = k * px * tanel
        src = np.full(dsm.shape, -1e9, np.float32)
        r0, r1 = max(0, -oz), min(H, H - oz); c0, c1 = max(0, -ox), min(W, W - ox)
        src[r0:r1, c0:c1] = dsm[r0 + oz:r1 + oz, c0 + ox:c1 + ox] - rise
        np.maximum(best, src, out=best)
    occl = best - dsm
    return np.clip(occl / 1.5, 0, 1)

# ------------------------------------------------------------------ tile synthesis
class HR:
    def __init__(self):
        self.s2 = S2Pyramid()
        self.sat = SatTiles()
        f = np.load(f'{SAT}/fields.npz')
        self.G = f['G'].astype(np.float32); self.wsat = f['wsat'].astype(np.float32); self.lin = f['lin']
        self.lidar = Lidar()

    def field(self, arr, E, N):
        cols = (E - UE0) / URES - 0.5; rows = (UN0 - N) / URES - 0.5
        if arr.ndim == 2: return ndi.map_coordinates(arr, [rows, cols], order=1, mode='constant', cval=0)
        return np.stack([ndi.map_coordinates(a, [rows, cols], order=1, mode='nearest') for a in arr], -1)

    def sat_sample(self, E, N, px):
        e0 = int(math.floor(E.min())) - 4; e1 = int(math.ceil(E.max())) + 4
        n0 = int(math.floor(N.min())) - 4; n1 = int(math.ceil(N.max())) + 4
        m = self.sat.window(e0, n1, e1 - e0, n1 - n0)
        valid = np.isfinite(m[0]).astype(np.float32)
        m = np.nan_to_num(m, nan=0.0)
        if px > 1.2:
            s = 0.45 * px
            m = np.stack([ndi.gaussian_filter(b, s) for b in m]); valid = ndi.gaussian_filter(valid, s)
            m = m / np.maximum(valid, 1e-3)[None]
        cols = E - e0 - 0.5; rows = n1 - N - 0.5
        order = 3 if px < 1.0 else 1
        out = np.stack([ndi.map_coordinates(b, [rows, cols], order=order, mode='nearest') for b in m], -1)
        v = ndi.map_coordinates(valid, [rows, cols], order=1, mode='constant', cval=0)
        out = np.maximum(out, 0)
        for b in range(4): out[..., b] = out[..., b] * self.lin[b][0] + self.lin[b][1]
        return np.maximum(out, 1e-4), v

    def make(self, L, i, j, variant='full'):
        x0, z0, x1, z1 = tile_bounds(L, i, j)
        px = (x1 - x0) / 512
        marg = int(math.ceil(SH_LEN / px))
        bd = 2 + marg
        E, N, _ = tile_utm(L, i, j, border=bd)
        n = E.shape[0]; S = slice(marg, n - marg)
        lin = self.s2.sample(E, N, px, order=3)                  # (n,n,4) R,G,B,NIR reflectance
        B2 = np.maximum(lin[..., :3], 1e-4)
        nir = lin[..., 3].copy()
        ws = self.field(self.wsat, E, N)
        if variant in ('s2', 's2lidar'): ws[:] = 0
        satm = None
        if ws.max() > 0.01:
            sat, v = self.sat_sample(E, N, px)
            ws = np.clip(ws * np.clip((v - 0.9) / 0.1, 0, 1), 0, 1)
            satm = sat[..., :3] * self.field(self.G, E, N)
            nir = nir * (1 - ws) + sat[..., 3] * ws
        red = B2[..., 0] if satm is None else B2[..., 0] * (1 - ws) + satm[..., 0] * ws
        ndvi = (nir - red) / np.maximum(nir + red, 1e-4)
        vegs = np.clip((ndvi - 0.18) / 0.3, 0, 1)
        wm = self.water_field(x0 - bd * px, z0 - bd * px, n, px)
        f = int(round(px / 0.5))
        lw = None if variant in ('nolidar', 's2') else self.lidar.window(x0 - bd * px, z0 - bd * px, n * f)
        out = B2.copy()
        if lw is not None:
            I, C, D, T = lw
            veg_l = ((C >= 3) & (C <= 5)).astype(np.float32)
            Ip = pool(I, f); vegp = pool(veg_l, f); nod = pool((C == 0).astype(np.float32), f)
            wat = pool((C == 9).astype(np.float32), f)
            sh = shadows(pool(D, f, 'max'), px, SH_LEN)
            V = np.clip(np.maximum(vegp, vegs * 0.8), 0, 1)
            P = Ip * (1 - 0.62 * V)
            P = np.sqrt(np.maximum(P, 1e-4))
            keep = np.clip(1 - np.maximum(nod, wat), 0, 1)
            # de-shadow the S2 base with the synthetic shadow map at S2 resolution, fit, then re-apply sharp shadows
            sg = max(4.0 / px, 0.8); r = max(int(round(GF_R / px)), 2)
            shw = sh * (1 - ws)
            sh_lr = ndi.gaussian_filter(shw, sg)
            B2d = B2 / np.maximum(1 - SH_S2 * sh_lr, 0.3)[..., None]
            g1d = ndi.gaussian_filter(P, sg); g2d = ndi.gaussian_filter(V, sg)
            box = lambda a: ndi.uniform_filter(a, 2 * r + 1)
            m1, m2 = box(g1d), box(g2d)
            C11 = box(g1d * g1d) - m1 * m1 + 2e-4; C22 = box(g2d * g2d) - m2 * m2 + 2e-2; C12 = box(g1d * g2d) - m1 * m2
            det = C11 * C22 - C12 * C12
            res = np.empty_like(B2)
            for c in range(3):
                Bc = np.log(B2d[..., c])
                mb = box(Bc)
                c1 = box(g1d * Bc) - m1 * mb; c2 = box(g2d * Bc) - m2 * mb
                a1 = (C22 * c1 - C12 * c2) / det; a2 = (C11 * c2 - C12 * c1) / det
                b = mb - a1 * m1 - a2 * m2
                a1, a2, b = box(a1), box(a2), box(b)
                res[..., c] = np.exp(a1 * P + a2 * V + b)
            res = res * (1 - SH_OUT * shw)[..., None]
            s2hr = B2 * (1 - keep[..., None]) + res * keep[..., None]
            if satm is not None:
                # Satellogic areas: HPM of the finest LiDAR detail (only below ~1 m)
                if px < 0.99:
                    lr = np.log(P * P) - np.log(ndi.gaussian_filter(P * P, 0.9 / px))
                    satm = satm * np.exp(np.clip(0.8 * lr * keep, -0.6, 0.4))[..., None]
                out = s2hr * (1 - ws[..., None]) + satm * ws[..., None]
            else:
                out = s2hr
        elif satm is not None:
            if px < 0.99:
                Y = satm.mean(-1)
                lr = np.log(np.maximum(Y, 1e-4)) - np.log(np.maximum(ndi.gaussian_filter(Y, 1.2), 1e-4))
                satm = satm * np.exp(np.clip(0.5 * lr, -0.3, 0.3))[..., None]
            out = B2 * (1 - ws[..., None]) + satm * ws[..., None]
        rgb = tone(out[S, S])
        return np.round(rgb * 255).astype(np.uint8)

    def water_field(self, x0, z0, n, px):
        """Overture/WorldCover water fraction (4 m mask raster) on the window grid."""
        if not hasattr(self, '_w4'):
            self._w4 = np.load(f'{WORK}/mask/m4_water.npy', mmap_mode='r')
        c = (x0 + (np.arange(n) + 0.5) * px - (-18432.0)) / 4.0 - 0.5
        r = (z0 + (np.arange(n) + 0.5) * px - (-18432.0)) / 4.0 - 0.5
        c0, c1 = max(int(c.min()) - 2, 0), min(int(c.max()) + 3, self._w4.shape[1]); r0, r1 = max(int(r.min()) - 2, 0), min(int(r.max()) + 3, self._w4.shape[0])
        if c1 <= c0 or r1 <= r0: return np.zeros((n, n), np.float32)
        sub = np.asarray(self._w4[r0:r1, c0:c1]).astype(np.float32) / 255
        RR, CC = np.meshgrid(r - r0, c - c0, indexing='ij')
        return ndi.map_coordinates(sub, [RR, CC], order=1, mode='nearest')

CROPS = {  # name: (L, i0, j0, ntiles)  -> mosaic of ntiles x ntiles tiles
    'downtown': (9, 250, 224, 3),     # Embarcadero / Ferry Building (Satellogic east strip + LiDAR)
    'ggpark': (9, 227, 235, 3),       # Golden Gate Park east (S2 + LiDAR only)
    'sfo': (9, 256, 301, 3),          # SFO runways (Satellogic; LiDAR when processed)
    'richmond': (9, 217, 231, 3),     # Satellogic west strip + LiDAR
    'fidi': (9, 249, 224, 2),         # Financial District towers (S2 + LiDAR)
}

def crop(name, variants=('s2', 's2lidar', 'full')):
    hr = HR()
    L, i0, j0, nt = CROPS[name]
    rows = []
    for v in variants:
        mos = np.zeros((nt * 512, nt * 512, 3), np.uint8)
        for a in range(nt):
            for b in range(nt):
                t = hr.make(L, i0 + a, j0 + b, v)
                mos[b * 512:(b + 1) * 512, a * 512:(a + 1) * 512] = t[2:-2, 2:-2]
        rows.append(mos)
    out = np.concatenate(rows, 1)
    Image.fromarray(out).save(f'{REPO}/shots/A1/crop_{name}.jpg', quality=90)
    print('wrote', name, out.shape)

RECT_L9 = [(-3400, -11000, 1200, -5600), (-1800, 9800, 2800, 13800), (-9400, -11000, -7600, -9500)]
RECT_L8 = [(-12900, -13300, 2800, 2000), (-3800, 7500, 3800, 15000), (-14200, -16600, -7200, -10600)]
RECT_L7 = [(-14600, -17000, 6000, 16000)]

def select(levels):
    import glob as _g
    lid = set()
    for p in _g.glob(f'{LT}/*.npz'):
        a, b = map(int, os.path.basename(p)[:-4].split('_')); lid.add((a, b))
    f = np.load(f'{SAT}/fields.npz'); ws = f['wsat'].astype(np.float32)
    w4 = np.load(f'{WORK}/mask/m4_water.npy', mmap_mode='r')
    jobs = []
    for L in levels:
        rects = RECT_L9 if L == 9 else RECT_L8 if L == 8 else RECT_L7
        s = tile_size(L); nt = 1 << L
        for i in range(nt):
            for j in range(nt):
                x0, z0, x1, z1 = tile_bounds(L, i, j)
                if not any(x1 > a and x0 < c and z1 > b and z0 < d for a, b, c, d in rects): continue
                # LiDAR coverage (L7 grid) and Satellogic weight
                li = [(a, b) for a in range(int((x0 - ROOT_X0) // 1024), int((x1 - 1 - ROOT_X0) // 1024) + 1)
                      for b in range(int((z0 - ROOT_Z0) // 1024), int((z1 - 1 - ROOT_Z0) // 1024) + 1)]
                has_l = any(t in lid for t in li)
                lon, lat = local_to_lonlat(np.array([x0, x1, x0, x1]), np.array([z0, z0, z1, z1]))
                E, N = TR.transform(lon, lat)
                c0, c1 = int((min(E) - UE0) / URES), int((max(E) - UE0) / URES) + 1
                r0, r1 = int((UN0 - max(N)) / URES), int((UN0 - min(N)) / URES) + 1
                has_s = 0 <= c0 < UW and 0 <= r0 < UH and ws[max(r0, 0):r1, max(c0, 0):c1].max() > 0.05
                if L == 9 and not has_l: continue
                if not (has_l or has_s): continue
                wc0, wc1 = int((x0 + 18432) / 4), int((x1 + 18432) / 4); wr0, wr1 = int((z0 + 18432) / 4), int((z1 + 18432) / 4)
                if 0 <= wc0 and wc1 <= w4.shape[1] and 0 <= wr0 and wr1 <= w4.shape[0]:
                    if np.asarray(w4[wr0:wr1, wc0:wc1]).mean() > 0.985 * 255: continue
                jobs.append((L, i, j))
    return jobs

RAW = f'{WORK}/stage/i_raw'

def srgb_to_lin(a):
    a = a.astype(np.float32) / 255
    return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)

def lin_to_srgb8(x):
    x = np.clip(x, 0, 1)
    return np.round(np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(x, 1 / 2.4) - 0.055) * 255).astype(np.uint8)

def from_children(L, i, j):
    """Parent tile from the 4 child raw tiles (+ neighbours' children for the border), area-averaged in linear light."""
    kids = {}
    for a in range(2 * i - 1, 2 * i + 3):
        for b in range(2 * j - 1, 2 * j + 3):
            p = f'{RAW}/{L + 1}_{a}_{b}.png'
            if os.path.exists(p): kids[(a, b)] = p
    if not all((2 * i + a, 2 * j + b) in kids for a in (0, 1) for b in (0, 1)): return None
    cv = np.full((1032, 1032, 3), np.nan, np.float32)
    for (a, b), p in kids.items():
        im = srgb_to_lin(np.asarray(Image.open(p))[2:-2, 2:-2])
        ox = (a - 2 * i) * 512 + 4; oz = (b - 2 * j) * 512 + 4
        xs0, xs1 = max(0, ox), min(1032, ox + 512); zs0, zs1 = max(0, oz), min(1032, oz + 512)
        if xs1 <= xs0 or zs1 <= zs0: continue
        cv[zs0:zs1, xs0:xs1] = im[zs0 - oz:zs1 - oz, xs0 - ox:xs1 - ox]
    for axis in (0, 1):
        for sl in (slice(0, 4), slice(1028, 1032)):
            idx = [slice(None)] * 2; idx[axis] = sl
            blk = cv[tuple(idx)]
            if np.isnan(blk).any():
                src = [slice(None)] * 2; src[axis] = slice(4, 5) if sl.start == 0 else slice(1027, 1028)
                rep = np.repeat(cv[tuple(src)], 4, axis=axis)
                cv[tuple(idx)] = np.where(np.isnan(blk), rep, blk)
    cv = np.where(np.isnan(cv), np.nanmean(cv, axis=(0, 1)), cv)
    down = cv.reshape(516, 2, 516, 2, 3).mean((1, 3))
    return lin_to_srgb8(down)

def tiles(levels, part=0, nparts=1):
    os.makedirs(RAW, exist_ok=True)
    jobs = select(levels)
    jobs.sort(key=lambda t: -t[0])
    jobs = jobs[part::nparts]
    hr = HR(); t = time.time(); tot = 0
    for k, (L, i, j) in enumerate(jobs):
        if os.path.exists(f'{RAW}/{L}_{i}_{j}.png') and os.path.exists(f'{ST}/{L}_{i}_{j}.webp'): continue
        img = from_children(L, i, j) if L <= 7 else None
        if img is None: img = hr.make(L, i, j)
        p = f'{ST}/{L}_{i}_{j}.webp'
        Image.fromarray(img).save(f'{WORK}/stage/i_raw/{L}_{i}_{j}.png', compress_level=1)
        Image.fromarray(img).save(p, 'WEBP', quality=QUALITY[L], method=6)
        tot += os.path.getsize(p)
        if k % 25 == 0: print(f'{k}/{len(jobs)} {tot/1e6:.1f} MB {time.time()-t:.0f}s', flush=True)
    print(f'done {len(jobs)} tiles {tot/1e6:.1f} MB {time.time()-t:.0f}s', flush=True)

if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'count':
        js = select([int(v) for v in sys.argv[2].split(',')]); import collections; print(collections.Counter(j[0] for j in js))
    if cmd == 'tiles': tiles([int(v) for v in sys.argv[2].split(',')], int(sys.argv[3]) if len(sys.argv) > 3 else 0, int(sys.argv[4]) if len(sys.argv) > 4 else 1)
    if cmd == 'fields': build_fields()
    elif cmd == 'crop': crop(sys.argv[2], tuple(sys.argv[3].split(',')) if len(sys.argv) > 3 else ('s2', 's2lidar', 'full'))
