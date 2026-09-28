"""Stage T: individual trees from A1's LiDAR rasters (canopy height model -> local maxima -> watershed crowns).

  python3 tools/A2/trees.py [--workers 3]     -> $A2_WORK/trees/<i>_<j>.npz per tile, then $A2_WORK/stage/trees.parquet

Per tree: x, z (local metres), y = ground (DTM, m MSL), h = tree height (m), r = crown radius (m), type (layers.TREE_TYPES).
Type guess from crown shape (fill = mean CHM / max CHM inside the crown), height, radius, relative LiDAR intensity and
location (palm-lined streets).
"""
import os, sys, time, json, argparse, multiprocessing as mp
import numpy as np
from scipy import ndimage as ndi
sys.path.insert(0, os.path.dirname(__file__))
from common import *

CELL = 0.5
TYPES = {'broadleaf': 0, 'conifer': 1, 'cypress': 2, 'palm': 3, 'eucalyptus': 4, 'shrub': 5}
# palm-lined places (lon/lat boxes): Embarcadero, Dolores St, Mission Bay/King St, Treasure Island, Great Highway, Market St (upper), SFO
PALM_BOXES = [(-122.3990, 37.7780, -122.3860, 37.8080), (-122.4270, 37.7480, -122.4235, 37.7700), (-122.3990, 37.7660, -122.3860, 37.7800),
              (-122.3800, 37.8150, -122.3600, 37.8330), (-122.5120, 37.7350, -122.5060, 37.7720), (-122.3950, 37.6050, -122.3700, 37.6250),
              (-122.4400, 37.8010, -122.4250, 37.8080)]


def palm_zone(x, z):
    lon, lat = local_to_lonlat(x, z)
    m = np.zeros(len(x), bool)
    for a, b, c, d in PALM_BOXES: m |= (lon >= a) & (lon <= c) & (lat >= b) & (lat <= d)
    return m


def process(key):
    out = f'{WORK}/trees/{key}.npz'
    if os.path.exists(out): return key, -1
    i, j = map(int, key.split('_'))
    from skimage.segmentation import watershed
    with np.load(f'{LIDAR}/tiles/{key}.npz') as zf:
        hag = zf['hag'].astype(np.float32) / 10.0
        cls = zf['cls']; dtm = zf['dtm']; inten = zf['intensity']
    veg = ((cls == 5) | (cls == 4)) & (hag >= 2.0)
    chm = np.where(veg, hag, 0).astype(np.float32)
    chm_s = ndi.gaussian_filter(chm, 1.2)
    # variable-window local maxima (window grows with height)
    mx_s = ndi.maximum_filter(chm_s, size=5)     # 2.5 m
    mx_m = ndi.maximum_filter(chm_s, size=9)     # 4.5 m
    mx_l = ndi.maximum_filter(chm_s, size=15)    # 7.5 m
    win = np.where(chm_s < 8, mx_s, np.where(chm_s < 20, mx_m, mx_l))
    peak = veg & (chm_s >= 3.0) & (chm_s >= win - 1e-4) & (chm >= 3.0)
    peak[:2, :] = peak[-2:, :] = False; peak[:, :2] = peak[:, -2:] = False
    lab, n = ndi.label(peak)      # plateaus -> one marker
    if n == 0:
        np.savez(out, x=np.zeros(0), z=np.zeros(0), y=np.zeros(0, np.float32), h=np.zeros(0, np.float32), r=np.zeros(0, np.float32), t=np.zeros(0, np.uint8))
        return key, 0
    crowns = watershed(-chm_s, lab, mask=veg & (chm >= 2.0))
    idx = np.arange(1, n + 1)
    area = ndi.sum_labels(np.ones_like(chm), crowns, idx) * CELL * CELL
    hmax = ndi.maximum(chm, crowns, idx)
    hmean = ndi.mean(chm, crowns, idx)
    imean = ndi.mean(inten.astype(np.float32), crowns, idx)
    pos = ndi.center_of_mass(peak, lab, idx)
    pos = np.array(pos, np.float64).reshape(-1, 2)
    ok = np.isfinite(pos).all(1) & (area >= 1.0) & (hmax >= 3.0)
    pos, area, hmax, hmean, imean = pos[ok], area[ok], hmax[ok], hmean[ok], imean[ok]
    x0, z0 = tile_origin(i, j)
    x = x0 + (pos[:, 1] + 0.5) * CELL; z = z0 + (pos[:, 0] + 0.5) * CELL
    r = np.sqrt(area / np.pi)
    rr = np.clip(np.round(pos[:, 0]).astype(int), 0, 2047); cc = np.clip(np.round(pos[:, 1]).astype(int), 0, 2047)
    ground = (-300.0 + 0.025 * dtm[rr, cc].astype(np.float32))
    fill = hmean / np.maximum(hmax, 1e-3)
    ip = np.argsort(np.argsort(imean)) / max(len(imean) - 1, 1)    # intensity rank within tile (0 dark .. 1 bright)
    t = np.full(len(x), TYPES['broadleaf'], np.uint8)
    t[(hmax < 4.5) & (r < 2.0)] = TYPES['shrub']
    t[(fill < 0.6) & (hmax >= 6)] = TYPES['conifer']
    t[(hmax >= 10) & (r >= 4.5) & (ip < 0.35) & (fill >= 0.6)] = TYPES['cypress']
    t[(hmax >= 22) & (r / hmax < 0.32) & (fill >= 0.55)] = TYPES['eucalyptus']
    pz = palm_zone(x, z)
    dens = ndi.uniform_filter(veg.astype(np.float32), size=41)[rr, cc]     # canopy fraction within ~20 m
    palm = (r >= 1.5) & (r <= 4.5) & (hmax >= 8) & (fill >= 0.75) & (r / hmax <= 0.3) & pz & (dens < 0.3)
    palm |= (r >= 1.4) & (r <= 2.4) & (hmax >= 13) & (fill >= 0.82) & (dens < 0.08)
    t[palm] = TYPES['palm']
    np.savez(out, x=x, z=z, y=ground, h=hmax.astype(np.float32), r=r.astype(np.float32), t=t)
    return key, len(x)


def merge():
    import pyarrow as pa, pyarrow.parquet as pq
    xs, zs, ys, hs, rs, ts = [], [], [], [], [], []
    for f in sorted(os.listdir(f'{WORK}/trees')):
        if not f.endswith('.npz'): continue
        with np.load(f'{WORK}/trees/{f}') as z:
            xs.append(z['x']); zs.append(z['z']); ys.append(z['y']); hs.append(z['h']); rs.append(z['r']); ts.append(z['t'])
    x = np.concatenate(xs); z = np.concatenate(zs); y = np.concatenate(ys); h = np.concatenate(hs); r = np.concatenate(rs); t = np.concatenate(ts)
    keep = t != TYPES['shrub']
    # rooftop trees (e.g. Salesforce Park): stand them on the roof of the building they grow on
    try:
        import shapely
        B = pq.read_table(f'{WORK}/stage/buildings_lidar.parquet', columns=['geom', 'eave', 'flags'])
        bg = shapely.from_wkb(B.column('geom').to_numpy(zero_copy_only=False)); be = B.column('eave').to_numpy()
        fl = B.column('flags').to_numpy(); use = (fl & BF_OUTLINE) == 0
        tree = shapely.STRtree(bg[use]); beu = be[use]
        pi, bi = tree.query(shapely.points(np.column_stack([x, z])), predicate='within')
        top = y[pi] + h[pi]
        roof = beu[bi]
        inner = shapely.distance(shapely.points(np.column_stack([x[pi], z[pi]])), shapely.get_exterior_ring(bg[use][bi])) > np.maximum(1.5, 0.7 * r[pi])
        ok = (roof > y[pi] + 2.5) & (top > roof + 2.0) & inner     # whole crown on the roof (not overhanging)
        pi, roof = pi[ok], roof[ok]
        # a tree may fall in several (part) footprints: take the highest roof below its top
        o = np.lexsort((roof, pi)); pi, roof = pi[o], roof[o]
        last = np.r_[pi[1:] != pi[:-1], True]
        pi, roof = pi[last], roof[last]
        h[pi] = y[pi] + h[pi] - roof; y[pi] = roof
        print('rooftop trees', len(pi))
    except Exception as e:
        print('rooftop fix skipped', e)
    T = pa.table({'x': x[keep], 'z': z[keep], 'y': y[keep].astype(np.float32),
                  'h': np.clip(np.round(h[keep] / 0.25), 0, 255).astype(np.uint8),
                  'r': np.clip(np.round(r[keep] / 0.1), 1, 255).astype(np.uint8), 'type': t[keep]})
    pq.write_table(T, f'{WORK}/stage/trees.parquet')
    print('trees', T.num_rows, 'types', np.bincount(t[keep], minlength=6).tolist(), 'mean h', float(h[keep].mean()))


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--workers', type=int, default=3); ap.add_argument('--merge-only', action='store_true'); a = ap.parse_args()
    os.makedirs(f'{WORK}/trees', exist_ok=True)
    if not a.merge_only:
        st = json.load(open(f'{LIDAR}/STATUS.json'))['tiles']
        keys = [k for k, v in st.items() if not v.get('empty') and os.path.exists(f'{LIDAR}/tiles/{k}.npz')]
        # SF first
        keys.sort(key=lambda k: (st[k].get('dataset') != 'CA_SanFrancisco_1_B23', k))
        t0 = time.time(); n = 0; tot = 0
        with mp.Pool(a.workers) as pool:
            for key, c in pool.imap_unordered(process, keys):
                n += 1; tot += max(c, 0)
                if n % 20 == 0: print(f'{n}/{len(keys)} tiles, {tot} trees, {time.time()-t0:.0f}s', flush=True)
    merge()


if __name__ == '__main__':
    main()
