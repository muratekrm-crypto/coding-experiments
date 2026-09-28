"""LiDAR (USGS 3DEP EPT) -> 0.5 m rasters per L7 tile (1024 m) in the local frame.

Usage: nice -n 10 python3 lidar_tiles.py <dataset> [--region name] [--calib-only] [--tiles i_j,...]
Outputs /home/user/work/lidar/tiles/<i>_<j>.npz  (see /home/user/work/lidar/README.md)
"""
import os, sys, json, math, time, argparse, io, gc
import concurrent.futures as cf
import numpy as np
import laspy
from numba import njit
from scipy import ndimage as ndi

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *  # noqa
from ept import EPT, local_rect_to_merc

CELL = 0.5
TILE = 1024.0
NPX = int(TILE / CELL)       # 2048
MARG = 16                    # cells of margin (8 m)
NG = NPX + 2 * MARG
OUT = f'{LIDAR}/tiles'
STATUS = f'{LIDAR}/STATUS.json'

# ----------------------------------------------------------------------------- regions
# local-frame rectangles (x0, z0, x1, z1) per dataset, plus priority point (x, z)
REGIONS = {
    'CA_SanFrancisco_1_B23': dict(rect=(-12800, -13400, 3200, 2200), prio=(-1500, -7200), dmax=8),
    'CA_CaliforniaGaps_3_B23': dict(rect=(-4200, 6200, 4200, 15400), prio=(300, 11600), dmax=None),
    'USGS_LPC_CA_NoCal_Wildfires_B5b_QL1_2018': dict(rect=(-15400, -17400, -7200, -11300), prio=(-9500, -13500), dmax=None),
    'CA_AlamedaCo_3_2021': dict(rect=(3300, -10500, 14400, -2900), prio=(9000, -8500), dmax=None),
}

def load_status():
    try: return json.load(open(STATUS))
    except Exception: return {'tiles': {}, 'datasets': {}}

def save_status(st):
    tmp = STATUS + '.tmp'
    json.dump(st, open(tmp, 'w'), indent=0)
    os.replace(tmp, STATUS)

# ----------------------------------------------------------------------------- decoding
def decode(buf, keep_fields=True):
    las = laspy.read(io.BytesIO(buf))
    X = np.asarray(las.x); Y = np.asarray(las.y); Z = np.asarray(las.z, dtype=np.float32)
    lon, lat = merc_to_lonlat(X, Y)
    x, z = lonlat_to_local(lon, lat)
    cls = np.asarray(las.classification).astype(np.uint8)
    flags = np.zeros(len(cls), np.uint8)
    try: flags = np.asarray(las['ClassFlags']).astype(np.uint8)
    except Exception:
        try: flags = (np.asarray(las.withheld).astype(np.uint8) << 2)
        except Exception: pass
    rn = np.asarray(las.return_number).astype(np.uint8)
    nr = np.asarray(las.number_of_returns).astype(np.uint8)
    it = np.asarray(las.intensity).astype(np.float32)
    ps = np.asarray(las.point_source_id).astype(np.int32)
    keep = (cls != 7) & (cls != 18) & ((flags & 4) == 0) & (Z > -60) & (Z < 1200)
    return (x[keep].astype(np.float32), z[keep].astype(np.float32), Z[keep], cls[keep], rn[keep], nr[keep], it[keep], ps[keep])

# ----------------------------------------------------------------------------- calibration
def calibrate(e, rect, dmax):
    """Per flight line (point source id) intensity gains from overlaps (single returns, 8 m cells)
    + global intensity scale (p99.5 of corrected intensity)."""
    bbox = local_rect_to_merc(*rect)
    d_cal = max(0, dmax - 2)
    keys = [k for k in e.nodes_in(bbox, d_cal) if int(k.split('-')[0]) >= d_cal - 1]
    print(f'[calib] {len(keys)} nodes at depth {d_cal-1}..{d_cal}', flush=True)
    acc = {}; line_n = {}; samples = []
    def work(k):
        buf = e.fetch(k)
        if buf is None: return None
        x, z, y, cls, rn, nr, it, ps = decode(buf)
        m = (nr == 1) & ((cls == 1) | (cls == 2) | (cls == 6)) & (it > 0)
        x, z, it, ps = x[m], z[m], it[m], ps[m]
        if len(x) < 100: return None
        cell = (np.floor(x / 8).astype(np.int64) + 100000) * 1000003 + (np.floor(z / 8).astype(np.int64) + 100000)
        key = cell * 65536 + ps
        o = np.argsort(key, kind='stable'); key = key[o]; lit = np.log(it[o])
        u, idx, cnt = np.unique(key, return_index=True, return_counts=True)
        s = np.add.reduceat(lit, idx)
        good = cnt >= 2
        u, s, cnt = u[good], s[good], cnt[good]
        mean = s / cnt
        c = u // 65536; p = (u % 65536).astype(np.int64)
        pk, dv = [], []
        for sh in (1, 2):
            if len(c) <= sh: continue
            same = c[:-sh] == c[sh:]
            a, b = p[:-sh][same], p[sh:][same]
            d = mean[:-sh][same] - mean[sh:][same]
            ok = np.abs(d) < 1.2
            pk.append(a[ok] * 65536 + b[ok]); dv.append(d[ok])
        pk = np.concatenate(pk) if pk else np.zeros(0, np.int64); dv = np.concatenate(dv) if dv else np.zeros(0)
        up, inv = np.unique(pk, return_inverse=True)
        sums = np.bincount(inv, weights=dv, minlength=len(up)); ns = np.bincount(inv, minlength=len(up))
        lp, lc = np.unique(ps, return_counts=True)
        sub = np.random.default_rng(0).choice(len(it), min(2000, len(it)), replace=False)
        return up, sums, ns, lp, lc, it[sub], ps[sub]
    with cf.ThreadPoolExecutor(6) as ex:
        for out in ex.map(work, keys):
            if not out: continue
            up, sums, ns, lp, lc, its, pss = out
            for q, sm, n in zip(up.tolist(), sums.tolist(), ns.tolist()):
                t = acc.get(q)
                if t is None: acc[q] = [sm, n]
                else: t[0] += sm; t[1] += n
            for a, n in zip(lp.tolist(), lc.tolist()): line_n[a] = line_n.get(a, 0) + n
            samples.append((its, pss))
    lines = sorted(line_n)
    li = {p: n for n, p in enumerate(lines)}
    rows, rhs, w = [], [], []
    for q, (sm, n) in acc.items():
        if n < 30: continue
        a, b = q // 65536, q % 65536
        rows.append((li[a], li[b])); rhs.append(sm / n); w.append(math.sqrt(n))
    tot = sum(line_n.values())
    A = np.zeros((len(rows) + 1, len(lines)))
    for r, (a, b) in enumerate(rows): A[r, a] = w[r]; A[r, b] = -w[r]
    A[-1, :] = [line_n[p] / tot * 100 for p in lines]
    bvec = np.array([rhs[r] * w[r] for r in range(len(rows))] + [0.0])
    g = np.linalg.lstsq(A, bvec, rcond=None)[0] if rows else np.zeros(len(lines))
    # lines never paired keep gain 1
    paired = set()
    for a, b in rows: paired.add(a); paired.add(b)
    gains = {int(p): (float(math.exp(-g[li[p]])) if li[p] in paired else 1.0) for p in lines}
    its = np.concatenate([s[0] for s in samples]); pss = np.concatenate([s[1] for s in samples])
    corr = its * np.array([gains.get(int(p), 1.0) for p in pss], np.float32)
    imax = float(np.percentile(corr, 99.5))
    print(f'[calib] {len(lines)} lines, {len(rows)} pairs, gain range {min(gains.values()):.3f}..{max(gains.values()):.3f}, imax {imax:.0f}', flush=True)
    return gains, imax

# ----------------------------------------------------------------------------- rasterisation
@njit(cache=True)
def accum(ix, iz, y, cls, rn, nr, it, n, dsm, top, topm, gs, gc, ws, wc, isum, ic, fc, mc, cnt):
    for k in range(len(ix)):
        c = ix[k]; r = iz[k]
        if c < 0 or r < 0 or c >= n or r >= n: continue
        cnt[r, c] += 1
        v = y[k]; cl = cls[k]
        if v > dsm[r, c]:
            dsm[r, c] = v; top[r, c] = cl; topm[r, c] = 1 if nr[k] > 1 else 0
        if cl == 2 or cl == 20 or cl == 8 or cl == 11:
            gs[r, c] += v; gc[r, c] += 1
        elif cl == 9:
            ws[r, c] += v; wc[r, c] += 1
        if rn[k] == 1:
            fc[r, c] += 1
            if nr[k] > 1: mc[r, c] += 1
            if it[k] > 0:
                isum[r, c] += it[k]; ic[r, c] += 1

def pullpush(val, w, levels=12):
    """Fill where w==0 by pyramid pull-push (weighted). val,w float32 arrays (same shape)."""
    vs, ws = [val * w], [w.copy()]
    for _ in range(levels):
        a, b = vs[-1], ws[-1]
        if min(a.shape) < 2: break
        h, wd = a.shape[0] // 2 * 2, a.shape[1] // 2 * 2
        a = a[:h, :wd]; b = b[:h, :wd]
        a2 = a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]
        b2 = b[0::2, 0::2] + b[1::2, 0::2] + b[0::2, 1::2] + b[1::2, 1::2]
        vs.append(a2); ws.append(b2)
    # push: from coarsest to finest
    est = np.where(ws[-1] > 0, vs[-1] / np.maximum(ws[-1], 1e-9), 0).astype(np.float32)
    for lv in range(len(vs) - 2, -1, -1):
        a, b = vs[lv], ws[lv]
        up = ndi.zoom(est, 2, order=1, mode='nearest', grid_mode=True)
        up2 = np.zeros(a.shape, np.float32)
        hh, ww = min(up.shape[0], a.shape[0]), min(up.shape[1], a.shape[1])
        up2[:hh, :ww] = up[:hh, :ww]
        if hh < a.shape[0]: up2[hh:, :] = up2[hh - 1:hh, :]
        if ww < a.shape[1]: up2[:, ww:] = up2[:, ww - 1:ww]
        bb = np.minimum(b, 1.0)
        est = (np.where(b > 0, a / np.maximum(b, 1e-9), 0) * bb + up2 * (1 - bb)).astype(np.float32)
    return est

def classify(top, topm, hag, mrf_s, rough, cnt_any, water_near):
    """Top-surface class. LAS classes kept when present (2 ground, 9 water, 17 bridge, 6 building, 3-5 veg).
    Unclassified (1) tops: vegetation = compact blobs of multi-return first pulses; building = the rest."""
    cls = top.copy()
    un = (top == 1) | (top == 0)
    cls[un & (hag < 0.4)] = 2
    tall = un & (hag >= 2.0)
    veg0 = tall & (mrf_s > 0.25)
    disk = np.hypot(*np.mgrid[-3:4, -3:4]) <= 3.2
    core = ndi.binary_opening(veg0, structure=disk)
    veg = ndi.binary_propagation(core, mask=veg0)
    bld = tall & ~veg
    bld = ndi.binary_opening(bld, structure=np.ones((3, 3), bool))
    lab, nl = ndi.label(bld)
    if nl:
        sizes = ndi.sum(bld, lab, index=np.arange(1, nl + 1))
        small = np.zeros(nl + 1, bool); small[1:] = sizes < 60   # < 15 m2
        bld[small[lab]] = False
    near_b = ndi.binary_dilation(bld, iterations=2)
    rest = tall & ~veg & ~bld
    cls[tall & veg] = 5
    cls[bld | (rest & near_b)] = 6
    cls[rest & ~near_b] = 5
    mid = un & (hag >= 0.4) & (hag < 2.0)
    cls[mid & (mrf_s >= 0.2)] = 4
    cls[mid & (mrf_s < 0.2)] = 1
    return cls

def process_tile(e, i, j, dmax, gains, imax):
    x0 = ROOT_X0 + i * TILE; z0 = ROOT_Z0 + j * TILE
    gx0, gz0 = x0 - MARG * CELL, z0 - MARG * CELL
    bbox = local_rect_to_merc(gx0 - 2, gz0 - 2, gx0 + NG * CELL + 2, gz0 + NG * CELL + 2)
    keys = e.nodes_in(bbox, dmax)
    npts = sum(e.hier[k] for k in keys)
    if npts < 20000: return None, 0, 0
    dsm = np.full((NG, NG), -1e9, np.float32); top = np.zeros((NG, NG), np.uint8); topm = np.zeros((NG, NG), np.uint8)
    gs = np.zeros((NG, NG), np.float32); gc = np.zeros((NG, NG), np.uint16)
    ws = np.zeros((NG, NG), np.float32); wc = np.zeros((NG, NG), np.uint16)
    isum = np.zeros((NG, NG), np.float32); ic = np.zeros((NG, NG), np.uint16)
    fc = np.zeros((NG, NG), np.uint16); mc = np.zeros((NG, NG), np.uint16); cnt = np.zeros((NG, NG), np.uint16)
    gl = np.ones(70000, np.float32)
    for p, g in gains.items():
        if 0 <= p < 70000: gl[p] = g
    nbytes = 0
    with cf.ThreadPoolExecutor(24) as ex:
        futs = [ex.submit(e.fetch, k) for k in keys]
        for f in cf.as_completed(futs):
            buf = f.result()
            if buf is None: continue
            nbytes += len(buf)
            x, z, y, cls, rn, nr, it, ps = decode(buf)
            del buf
            ix = np.floor((x - gx0) / CELL).astype(np.int32); iz = np.floor((z - gz0) / CELL).astype(np.int32)
            itc = it * gl[np.clip(ps, 0, 69999)]
            accum(ix, iz, y, cls, rn, nr, itc, NG, dsm, top, topm, gs, gc, ws, wc, isum, ic, fc, mc, cnt)
    has = cnt > 0
    if has.sum() < 0.002 * NG * NG: return None, npts, nbytes
    # --- DTM: ground + water samples, pull-push fill
    gw = (gc > 0).astype(np.float32)
    gval = np.where(gc > 0, gs / np.maximum(gc, 1), 0).astype(np.float32)
    wat = (wc > 0) & (gc == 0)
    gval[wat] = (ws[wat] / wc[wat]); gw[wat] = 0.5
    dtm = pullpush(gval, gw)
    # --- DSM fill
    dv = has.astype(np.float32)
    dsmv = np.where(has, dsm, 0).astype(np.float32)
    dsm_f = pullpush(dsmv, dv)
    waterish = ndi.uniform_filter(((wc > 0) & (gc == 0)).astype(np.float32), 9) > 0.35
    hole = ~has
    dsm_f[hole & waterish] = dtm[hole & waterish]
    dsm_f = np.maximum(dsm_f, dtm)
    hag = np.maximum(dsm_f - dtm, 0)
    # --- features
    fcs = ndi.uniform_filter(fc.astype(np.float32), 5); mcs = ndi.uniform_filter(mc.astype(np.float32), 5)
    mrf_s = np.where(fcs > 0, mcs / np.maximum(fcs, 1e-6), 0).astype(np.float32)
    rough = np.abs(dsm_f - ndi.median_filter(dsm_f, 5))
    rough = ndi.uniform_filter(rough, 3)
    cover = ndi.maximum_filter(has, 11)
    top2 = top.copy(); top2[~has] = 0
    # fill top class of holes from neighbours (mode approx via max-filter of class codes for small holes)
    cls = classify(top2, topm, hag, mrf_s, rough, has, waterish)
    hole_cls = ndi.maximum_filter(np.where(has, cls, 0), 5)
    cls = np.where(has, cls, np.where(waterish, 9, hole_cls)).astype(np.uint8)
    cls[~cover] = 0
    # --- intensity
    ival = np.where(ic > 0, isum / np.maximum(ic, 1), 0).astype(np.float32)
    ifill = pullpush(ival, (ic > 0).astype(np.float32))
    inten = np.round(255 * np.sqrt(np.clip(ifill / imax, 0, 1))).astype(np.uint8)   # sqrt-encoded
    S = slice(MARG, MARG + NPX)
    hq = hag[S, S]
    out = dict(dtm=enc_h(dtm[S, S]), dsm=enc_h(dsm_f[S, S]),
               hag=np.where(hq < 0.25, 0, np.round(hq * 10)).astype(np.uint16), cls=cls[S, S],
               intensity=inten[S, S], mrf=np.clip(np.round(mrf_s[S, S] * 15), 0, 15).astype(np.uint8))
    return out, npts, nbytes

def tile_list(e, reg, dmax):
    x0, z0, x1, z1 = reg['rect']
    i0, i1 = int((x0 - ROOT_X0) // TILE), int((x1 - ROOT_X0) // TILE)
    j0, j1 = int((z0 - ROOT_Z0) // TILE), int((z1 - ROOT_Z0) // TILE)
    px, pz = reg['prio']
    out = []
    # quick point counts from hierarchy at depth == dmax
    for i in range(i0, i1 + 1):
        for j in range(j0, j1 + 1):
            cx, cz = ROOT_X0 + (i + 0.5) * TILE, ROOT_Z0 + (j + 0.5) * TILE
            out.append(((cx - px) ** 2 + (cz - pz) ** 2, i, j))
    out.sort()
    return [(i, j) for _, i, j in out]

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('dataset'); ap.add_argument('--tiles', default=''); ap.add_argument('--calib-only', action='store_true')
    ap.add_argument('--max-tiles', type=int, default=100000)
    a = ap.parse_args()
    reg = REGIONS[a.dataset]
    os.makedirs(OUT, exist_ok=True)
    e = EPT(a.dataset)
    bb = local_rect_to_merc(*reg['rect'])
    e.load_hierarchy(bb)
    dmax = reg['dmax'] or round(math.log2(e.W / (e.meta['span'] * 0.64)))
    print(f'[{a.dataset}] nodes {len(e.hier)} dmax {dmax}', flush=True)
    calf = f'{WORK}/ept/{a.dataset}_gains.json'
    if os.path.exists(calf):
        cal = json.load(open(calf))
    else:
        gains, imax = calibrate(e, reg['rect'], dmax)
        cal = {'gains': gains, 'imax': imax}
        json.dump(cal, open(calf, 'w'))
    gains = {int(k): v for k, v in cal['gains'].items()}
    if a.calib_only: return
    imax = cal['imax']
    tiles = tile_list(e, reg, dmax)
    if a.tiles:
        tiles = [tuple(map(int, t.split('_'))) for t in a.tiles.split(',')]
    st = load_status()
    done = 0
    for (i, j) in tiles:
        name = f'{i}_{j}'
        if name in st['tiles'] and not a.tiles: continue
        t = time.time()
        out, npts, nb = process_tile(e, i, j, dmax, gains, imax)
        st = load_status()
        if out is None:
            st['tiles'][name] = {'empty': True, 'dataset': a.dataset}
        else:
            np.savez_compressed(f'{OUT}/{name}.npz', **out)
            land = float(np.mean((out['cls'] != 9) & (out['cls'] != 0)))
            st['tiles'][name] = {'dataset': a.dataset, 'land': round(land, 3), 'x0': ROOT_X0 + i * TILE, 'z0': ROOT_Z0 + j * TILE,
                                 'bytes': os.path.getsize(f'{OUT}/{name}.npz'), 'time': time.strftime('%H:%M:%S')}
        save_status(st)
        print(f'[{a.dataset}] tile {name}: {npts/1e6:.1f} Mpts {nb/1e6:.0f} MB {time.time()-t:.0f}s {"empty" if out is None else ""}', flush=True)
        gc.collect()
        done += 1
        if done >= a.max_tiles: break

if __name__ == '__main__':
    main()
