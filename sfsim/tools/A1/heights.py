"""Height tiles L0..L8 from the DEM grids (g16 whole root, g4 core) -> stage/h/<L>_<i>_<j>.bin
Optional inputs: WORK/dem/g4_final.npy (g4 + LiDAR DTM + airport flattening), WORK/dem/g16_final.npy,
WORK/mask/water16.npy (water fraction on the g16 vertex grid) / water4.npy for land/water consistency.
"""
import os, sys, json
import numpy as np
from scipy import ndimage as ndi
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import hcodec

D = f'{WORK}/dem'
ST = f'{WORK}/stage/h'
G4_X0 = -18432.0
Q = {0: 64, 1: 64, 2: 64, 3: 64, 4: 64, 5: 64, 6: 32, 7: 20, 8: 12}
TOL = {6: 1.5, 7: 1.0, 8: 0.6}

# L8 regions (local rects) — SF city + TI, SFO, Marin Headlands/Sausalito, Oakland/Alameda waterfront
MUST_RECTS = [(-3500, 8800, 3800, 14600)]   # SFO airport: always full detail
L8_RECTS = [(-12900, -13200, 3300, 2300), (-4300, 6100, 4300, 15500)]

def decimate(g):
    k = np.array([0.25, 0.5, 0.25], np.float32)
    f = ndi.convolve1d(g, k, axis=0, mode='nearest')
    f = ndi.convolve1d(f, k, axis=1, mode='nearest')
    return f[::2, ::2].copy()

def smooth_bathy(g, sp):
    """Deep water detail is invisible: blend towards a smoothed surface below -6 m (keeps shores exact)."""
    sm = ndi.gaussian_filter(g, 120.0 / sp)
    w = np.clip((-g - 6.0) / 14.0, 0, 1) * np.clip((-sm - 4.0) / 10.0, 0, 1)
    return (g * (1 - w) + np.minimum(sm, -2.0) * w).astype(np.float32)

def load(name):
    p = f'{D}/{name}_final.npy'
    return np.load(p if os.path.exists(p) else f'{D}/{name}.npy').astype(np.float32)

def rect_hit(x0, z0, x1, z1, rects):
    for a, b, c, d in rects:
        if x1 > a and x0 < c and z1 > b and z0 < d: return True
    return False

REC = {}
def emit(L, i, j, h):
    u = enc_h(h)
    q = Q[L]
    x0, z0, x1, z1 = tile_bounds(L, i, j)
    if L == 5 and max(abs((x0 + x1) / 2), abs((z0 + z1) / 2)) > 36000: q = 64
    if L == 0:
        blob, rec = hcodec.encode(u, q)
    else:
        blob, rec = hcodec.encode2(u, REC[(L - 1, i // 2, j // 2)], i & 1, j & 1, q)
    REC[(L, i, j)] = rec
    with open(f'{ST}/{L}_{i}_{j}.bin', 'wb') as f: f.write(blob)
    return len(blob)

def main():
    os.makedirs(ST, exist_ok=True)
    for f in os.listdir(ST): os.remove(f'{ST}/{f}')
    g16 = load('g16'); g4 = load('g4')
    g16 = smooth_bathy(g16, 16.0); g4 = smooth_bathy(g4, 4.0)
    assert not np.isnan(g16).any() and not np.isnan(g4).any()
    g8 = decimate(g4)
    g4to16 = decimate(g8)                   # 2177^2, origin -18432, 16 m
    # merged L6 grid (16 m) with feathered paste of the core
    n = g4to16.shape[0]; o = int((G4_X0 - ROOT_X0) / 16)
    ramp = np.minimum(np.arange(n), np.arange(n)[::-1]).astype(np.float32)
    w1 = np.clip((ramp - 4) / 40.0, 0, 1)
    w = np.minimum.outer(w1, w1)
    g6 = g16.copy()
    g6[o:o + n, o:o + n] = g6[o:o + n, o:o + n] * (1 - w) + g4to16 * w
    sizes = {}
    grids = {6: g6}
    for L in range(5, -1, -1): grids[L] = decimate(grids[L + 1])
    grids[7] = (g8, G4_X0, 8.0); grids[8] = (g4, G4_X0, 4.0)
    def tile_h(L, i, j):
        if L <= 6:
            g = grids[L]; return g[j * 128:j * 128 + 129, i * 128:i * 128 + 129]
        g, gx0, sp = grids[L]
        x0, z0, _, _ = tile_bounds(L, i, j)
        c0 = (x0 - gx0) / sp; r0 = (z0 - gx0) / sp
        if c0 < 0 or r0 < 0 or c0 + 129 > g.shape[1] or r0 + 129 > g.shape[0]: return None
        c0, r0 = int(round(c0)), int(round(r0))
        return g[r0:r0 + 129, c0:c0 + 129]
    def upsample_err(h, hp, ci, cj):
        # parent hp (129x129) quadrant (ci,cj) bilinearly upsampled vs child h
        q = hp[cj * 64:cj * 64 + 65, ci * 64:ci * 64 + 65]
        up = np.zeros((129, 129), np.float32)
        up[::2, ::2] = q
        up[1::2, ::2] = (q[:-1] + q[1:]) / 2
        up[:, 1::2] = (up[:, :-2:2] + up[:, 2::2]) / 2
        return np.percentile(np.abs(h - up), 99)
    # bottom-up refinement decision for L6..L8: a tile is kept if it (or any descendant) adds detail
    need = {}
    for L in (8, 7, 6):
        nt = 1 << L; s = tile_size(L)
        for i in range(nt):
            for j in range(nt):
                x0, z0, x1, z1 = tile_bounds(L, i, j)
                if L == 6 and max(abs(x0 + s / 2), abs(z0 + s / 2)) > 33000: continue
                if L == 8 and not rect_hit(x0, z0, x1, z1, L8_RECTS): continue
                h = tile_h(L, i, j)
                if h is None or h.max() < -1.0: continue
                kids = any(need.get((L + 1, 2 * i + a, 2 * j + b)) for a in (0, 1) for b in (0, 1))
                own = rect_hit(x0, z0, x1, z1, MUST_RECTS) or upsample_err(h, tile_h(L - 1, i // 2, j // 2), i % 2, j % 2) >= TOL[L]
                if own or kids: need[(L, i, j)] = True
    present = set()
    for L in range(0, 9):
        nt = 1 << L
        for i in range(nt):
            for j in range(nt):
                if L > 0 and (L - 1, i // 2, j // 2) not in present: continue
                if L >= 6 and not need.get((L, i, j)): continue
                h = tile_h(L, i, j)
                if h is None: continue
                present.add((L, i, j))
                sizes[L] = sizes.get(L, 0) + emit(L, i, j, h)
    cnt = {}
    for f in os.listdir(ST): L = int(f.split('_')[0]); cnt[L] = cnt.get(L, 0) + 1
    for L in sorted(sizes): print(f'L{L}: {cnt[L]} tiles {sizes[L]/1e6:.2f} MB')
    print('total', sum(sizes.values()) / 1e6, 'MB')

if __name__ == '__main__':
    main()
