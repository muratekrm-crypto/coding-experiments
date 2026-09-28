"""Stage B2: LiDAR heights, roof shapes and level parts for buildings (A1 rasters, 0.5 m).

  python3 tools/A2/lidar_buildings.py [--workers 3]   (after buildings.py)  -> $A2_WORK/stage/buildings_lidar.parquet

Per block (footprint rasterised, shrunk by one cell): ground = low percentile of the DTM on/around the footprint;
roof cells = non-vegetation cells > 1.2 m above ground; top = p97; roof model fitted in the footprint's OBB frame
(flat | gabled along/across | hipped/pyramidal | skillion) by robust least squares on d = distance-to-eave basis.
Tall / large / multi-level buildings are segmented into height levels (1.5 m quantisation + region merging), vectorised
(rasterio shapes + shapely coverage_simplify), clipped to the footprint and emitted as parts (flag PART, parent =
outline, outline flagged OUTLINE). Overture parts keep their shapes and get LiDAR heights.
"""
import os, sys, time, json, argparse, multiprocessing as mp
import numpy as np, pyarrow as pa, pyarrow.parquet as pq, shapely, cv2
from scipy import ndimage as ndi
sys.path.insert(0, os.path.dirname(__file__))
from common import *

CELL = 0.5; N = 2048; M = 192          # window margin (cells) = 96 m
RS = {n: i for i, n in enumerate(ROOF_SHAPES)}
_cache = {}
_B = None


def tile_arrays(i, j):
    k = (i, j)
    if k in _cache: return _cache[k]
    p = f'{LIDAR}/tiles/{i}_{j}.npz'
    if not os.path.exists(p): v = None
    else:
        with np.load(p) as z: v = (z['dsm'], z['dtm'], z['cls'])
    _cache[k] = v
    if len(_cache) > 12: _cache.pop(next(iter(_cache)))
    return v


def window(i, j):
    S = N + 2 * M
    dsm = np.full((S, S), np.nan, np.float32); dtm = np.full((S, S), np.nan, np.float32); cls = np.zeros((S, S), np.uint8)
    for dj in (-1, 0, 1):
        for di in (-1, 0, 1):
            a = tile_arrays(i + di, j + dj)
            if a is None: continue
            # destination window rows/cols covered by this tile
            r0 = M + dj * N; c0 = M + di * N
            rr0, rr1 = max(r0, 0), min(r0 + N, S); cc0, cc1 = max(c0, 0), min(c0 + N, S)
            if rr0 >= rr1 or cc0 >= cc1: continue
            sr, sc = slice(rr0 - r0, rr1 - r0), slice(cc0 - c0, cc1 - c0)
            dsm[rr0:rr1, cc0:cc1] = -300 + 0.025 * a[0][sr, sc].astype(np.float32)
            dtm[rr0:rr1, cc0:cc1] = -300 + 0.025 * a[1][sr, sc].astype(np.float32)
            cls[rr0:rr1, cc0:cc1] = a[2][sr, sc]
    x0, z0 = tile_origin(i, j)
    return dsm, dtm, cls, x0 - M * CELL, z0 - M * CELL


def rasterize(geom, wx0, wz0, S):
    b = shapely.bounds(geom)
    c0 = max(int(np.floor((b[0] - wx0) / CELL)) - 3, 0); c1 = min(int(np.ceil((b[2] - wx0) / CELL)) + 3, S)
    r0 = max(int(np.floor((b[1] - wz0) / CELL)) - 3, 0); r1 = min(int(np.ceil((b[3] - wz0) / CELL)) + 3, S)
    if c1 - c0 < 2 or r1 - r0 < 2: return None
    mask = np.zeros((r1 - r0, c1 - c0), np.uint8)
    pts = []
    for ring in [shapely.get_exterior_ring(geom)] + list(shapely.get_interior_ring(geom, k) for k in range(shapely.get_num_interior_rings(geom))):
        c = shapely.get_coordinates(ring)
        u = ((c[:, 0] - wx0) / CELL - 0.5 - c0) * 8; v = ((c[:, 1] - wz0) / CELL - 0.5 - r0) * 8
        pts.append(np.round(np.column_stack([u, v])).astype(np.int32))
    cv2.fillPoly(mask, pts, 1, lineType=cv2.LINE_8, shift=3)
    return mask.astype(bool), r0, r1, c0, c1


def robust_fit(A, z):
    try:
        p, *_ = np.linalg.lstsq(A, z, rcond=None)
        r = z - A @ p
        mad = np.median(np.abs(r - np.median(r))) * 1.4826 + 0.15
        k = np.abs(r) < 2.5 * mad
        if k.sum() >= A.shape[1] + 5:
            p, *_ = np.linalg.lstsq(A[k], z[k], rcond=None)
            r = z - A @ p
        return p, float(np.sqrt(np.mean(np.clip(r, -3 * mad, 3 * mad) ** 2)))
    except Exception:
        return None, 1e9


def fit_roof(z, u, v, L2, W2):
    """-> (shape, eave, top, dir_offset(0 | pi/2 | angle for skillion), rmse_flat, rmse_best)"""
    zs = np.sort(z); n = len(zs)
    lo, hi = zs[int(0.05 * (n - 1))], zs[int(0.95 * (n - 1))]
    trim = z[(z >= lo) & (z <= hi)]
    rmse_flat = float(np.std(trim)) if len(trim) > 3 else 0.0
    p90 = float(zs[int(0.90 * (n - 1))])
    if hi - lo < 1.0 or n < 40:
        return 'flat', p90, p90, 0.0, rmse_flat, rmse_flat
    one = np.ones_like(z)
    cands = []
    dl = np.clip(W2 - np.abs(v), 0, None); ds = np.clip(L2 - np.abs(u), 0, None); dh = np.minimum(dl, ds)
    for name, d, dmax, off in (('gable_l', dl, W2, 0.0), ('gable_s', ds, L2, np.pi / 2), ('hip', dh, min(W2, L2), 0.0)):
        p, rm = robust_fit(np.column_stack([one, d]), z)
        if p is None: continue
        if 0.12 <= p[1] <= 3.0: cands.append((rm, name, p[0], p[0] + p[1] * dmax, off))
    p, rm = robust_fit(np.column_stack([one, u, v]), z)
    if p is not None:
        g = np.hypot(p[1], p[2])
        if 0.08 <= g <= 1.5:
            corners = [p[0] + p[1] * su * L2 + p[2] * sv * W2 for su in (-1, 1) for sv in (-1, 1)]
            cands.append((rm * 1.08, 'skillion', min(corners), max(corners), float(np.arctan2(-p[2], -p[1]))))
    if not cands: return 'flat', p90, p90, 0.0, rmse_flat, rmse_flat
    cands.sort()
    rm, name, e, t, off = cands[0]
    if rm < 0.55 * rmse_flat and rm < 1.2:
        return name, float(e), float(t), off, rmse_flat, rm
    return 'flat', p90, p90, 0.0, rmse_flat, rmse_flat


def levels_parts(poly, h, cells, r0, c0, wx0, wz0):
    """Segment roof heights (h: 2D array over the footprint mask `cells`) into level polygons."""
    from rasterio import features
    from affine import Affine
    from skimage.measure import label as sklabel
    hm = ndi.median_filter(h, size=5)
    q = np.where(cells, np.round(hm / 1.5).astype(np.int32), -99999)
    lab = sklabel(q, background=-99999, connectivity=1)
    for _ in range(3):
        ids = np.unique(lab[cells])
        if len(ids) <= 1: break
        med = {int(k): float(np.median(hm[lab == k])) for k in ids}
        area = {int(k): int((lab == k).sum()) for k in ids}
        changed = False
        for k in sorted(ids, key=lambda k: area[int(k)]):
            k = int(k)
            m = lab == k
            if not m.any(): continue
            ring = ndi.binary_dilation(m) & ~m & cells
            nb = np.unique(lab[ring]); nb = [int(x) for x in nb if x != k and x in med]
            if not nb: continue
            best = min(nb, key=lambda x: abs(med[x] - med[k]))
            small = area[k] < 160 or (len(ids) > 10 and area[k] == min(area.values()))
            if small or abs(med[best] - med[k]) < 1.8:
                lab[m] = best; area[best] += area[k]; area[k] = 0; changed = True
        if not changed: break
    ids = [int(k) for k in np.unique(lab[cells])]
    if len(ids) <= 1: return None
    tr = Affine(CELL, 0, wx0 + c0 * CELL, 0, CELL, wz0 + r0 * CELL)
    polys = {k: [] for k in ids}
    for geom, val in features.shapes(lab.astype(np.int32), mask=cells, connectivity=4, transform=tr):
        polys.setdefault(int(val), []).append(shapely.geometry.shape(geom))
    keys = [k for k in ids if polys.get(k)]
    parts = [shapely.union_all(polys[k]) for k in keys]
    try: parts = list(shapely.coverage_simplify(np.array(parts), 0.75))
    except Exception: parts = list(shapely.simplify(np.array(parts), 0.75, preserve_topology=True))
    out = []
    fp = poly
    for k, pg in zip(keys, parts):
        pg = shapely.intersection(shapely.make_valid(pg), fp)
        vals = h[lab == k]
        top = float(np.percentile(vals, 90)); eave = top; shape = 'flat'
        for g in shapely.get_parts(pg):
            if shapely.get_type_id(g) == 3 and shapely.area(g) >= 4: out.append([g, top, eave, shape, k, float(np.percentile(vals, 5))])
    if len(out) <= 1: return None
    # slivers of the footprint not covered by any part -> largest part
    left = shapely.difference(fp, shapely.union_all([o[0] for o in out]))
    if not shapely.is_empty(left) and shapely.area(left) > 0.5:
        big = max(range(len(out)), key=lambda q: shapely.area(out[q][0]))
        g = shapely.union(out[big][0], left)
        g = max(shapely.get_parts(g), key=shapely.area) if shapely.get_type_id(g) != 3 else g
        out[big][0] = g
    # pointed crown on the topmost small level
    top_i = max(range(len(out)), key=lambda q: out[q][1])
    vals = h[lab == out[top_i][4]]
    if shapely.area(out[top_i][0]) < 500 and np.percentile(vals, 95) - np.percentile(vals, 10) > 4:
        out[top_i][2] = float(np.percentile(vals, 10)); out[top_i][1] = float(np.percentile(vals, 98)); out[top_i][3] = 'pyramidal'
    return out


def process(key):
    i, j = map(int, key.split('_'))
    global _B
    if _B is None:
        _B = pq.read_table(f'{WORK}/stage/buildings.parquet', columns=['geom', 'cx', 'cz', 'flags', 'parent', 'roof_dir', 'obb_w', 'obb_l', 'top', 'ground', 'ground_mid', 'base', 'area'])
    B = _B
    cx = B.column('cx').to_numpy(); cz = B.column('cz').to_numpy()
    parent = B.column('parent').to_numpy()
    pcx = np.where(parent >= 0, cx[np.maximum(parent, 0)], cx); pcz = np.where(parent >= 0, cz[np.maximum(parent, 0)], cz)
    ti, tj = tile_of(pcx, pcz)
    sel = np.nonzero((ti == i) & (tj == j))[0]
    res = {'idx': [], 'ground': [], 'gmid': [], 'base': [], 'eave': [], 'top': [], 'roof': [], 'dir': [], 'ok': [], 'rmse': []}
    parts = []
    if len(sel) == 0: return key, res, parts
    dsm, dtm, cls, wx0, wz0 = window(i, j)
    S = dsm.shape[0]
    geoms = shapely.from_wkb(B.column('geom').to_numpy(zero_copy_only=False)[sel])
    fl = B.column('flags').to_numpy()[sel]; rd = B.column('roof_dir').to_numpy()[sel]
    ow = B.column('obb_w').to_numpy()[sel]; ol = B.column('obb_l').to_numpy()[sel]
    otop = B.column('top').to_numpy()[sel]; ogm = B.column('ground_mid').to_numpy()[sel]; obase = B.column('base').to_numpy()[sel]; oground = B.column('ground').to_numpy()[sel]
    area = B.column('area').to_numpy()[sel]
    env = shapely.oriented_envelope(geoms); ctr = shapely.centroid(env)
    ocx, ocz = shapely.get_x(ctr), shapely.get_y(ctr)
    has_children = set(parent[parent >= 0].tolist())
    for q, gi in enumerate(sel):
        g = geoms[q]
        r = rasterize(g, wx0, wz0, S)
        if r is None: continue
        mask, r0, r1, c0, c1 = r
        if mask.sum() < 3: continue
        sd = dsm[r0:r1, c0:c1]; st = dtm[r0:r1, c0:c1]; sc = cls[r0:r1, c0:c1]
        if not np.isfinite(st[mask]).any(): continue
        m8 = mask.astype(np.uint8)
        er = cv2.erode(m8, np.ones((3, 3), np.uint8)).astype(bool) if mask.sum() > 40 else mask
        ringm = cv2.dilate(m8, np.ones((5, 5), np.uint8)).astype(bool)
        gvals = st[ringm & np.isfinite(st)]
        ground = float(np.percentile(gvals, 3)); gmid = float(np.median(st[mask & np.isfinite(st)]))
        nd = sd - st
        roof = er & (sc != 4) & (sc != 5) & (sc != 0) & (nd > 1.2) & np.isfinite(sd)
        nr = int(roof.sum()); ne = int(er.sum())
        is_part = bool(fl[q] & BF_PART); is_outline = int(gi) in has_children
        res['idx'].append(int(gi)); res['ground'].append(ground); res['gmid'].append(gmid)
        if nr < max(6, 0.25 * ne):
            # roof not visible (trees, construction, demolished): keep source height relative to the new ground
            rel = float(otop[q] - ogm[q])
            res['base'].append(ground if obase[q] - oground[q] < 0.3 else gmid + float(obase[q] - ogm[q]))
            res['top'].append(gmid + rel); res['eave'].append(np.nan); res['roof'].append(-1); res['dir'].append(np.nan); res['ok'].append(False); res['rmse'].append(np.nan)
            continue
        z = sd[roof]
        rows, cols = np.nonzero(roof)
        x = wx0 + (c0 + cols + 0.5) * CELL; zz = wz0 + (r0 + rows + 0.5) * CELL
        a = float(rd[q]); ca, sa = np.cos(a), np.sin(a)
        u = (x - ocx[q]) * ca + (zz - ocz[q]) * sa; v = -(x - ocx[q]) * sa + (zz - ocz[q]) * ca
        shape, eave, top, off, rmf, rmb = fit_roof(z, u, v, ol[q] / 2, ow[q] / 2)
        top = min(top, float(np.percentile(z, 99.5)) + 0.3)
        H = top - ground
        rng = float(np.percentile(z, 95) - np.percentile(z, 5))
        complex_ = (not is_part and not is_outline and shape == 'flat' and nr >= 300 and
                    ((H > 25 and rng > 3.0) or (area[q] > 1500 and rng > 3.0) or (rmf > 1.5 and area[q] > 300 and rng > 4.0)))
        if complex_:
            h = np.where(roof, sd, np.nan)
            filled = mask & ~roof
            if filled.any() and roof.any():
                _, (ir, ic) = ndi.distance_transform_edt(~roof, return_indices=True)
                h = sd[ir, ic]
            try:
                lp = levels_parts(g, np.where(mask, h, 0).astype(np.float32), mask, r0, c0, wx0, wz0)
            except Exception as e:
                lp = None
            if lp:
                for pg, ptop, peave, pshape, _, _ in lp:
                    parts.append((int(gi), shapely.to_wkb(pg), ground, ptop, peave, RS[pshape]))
        base = ground if obase[q] - oground[q] < 0.3 else gmid + float(obase[q] - ogm[q])
        if shape == 'skillion': rdir = off
        else: rdir = (a + off) % np.pi
        res['base'].append(base); res['top'].append(top); res['eave'].append(eave)
        res['roof'].append(RS['gabled'] if shape.startswith('gable') else RS['hipped'] if shape == 'hip' else RS[shape])
        if shape == 'hip' and ol[q] / max(ow[q], 1e-3) < 1.15: res['roof'][-1] = RS['pyramidal']
        res['dir'].append(rdir); res['ok'].append(True); res['rmse'].append(rmb)
    return key, res, parts


def spire_fix(path=None):
    """Thin spires/crowns of small mapped parts are under-sampled at 0.5 m: keep the (higher) source height there."""
    path = path or f'{WORK}/stage/buildings_lidar.parquet'
    T = pq.read_table(path); O = pq.read_table(f'{WORK}/stage/buildings.parquet', columns=['top', 'ground_mid', 'flags', 'area'])
    n0 = O.num_rows
    top = T.column('top').to_numpy().copy(); gm = T.column('ground_mid').to_numpy(); eave = T.column('eave').to_numpy().copy()
    otop = O.column('top').to_numpy(); ogm = O.column('ground_mid').to_numpy(); ofl = O.column('flags').to_numpy(); oar = O.column('area').to_numpy()
    src = otop - ogm + gm[:n0]
    m = ((ofl & BF_PART) > 0) & ((ofl & BF_ESTIMATED) == 0) & (oar < 150) & (src > top[:n0] + 0.5) & (src < top[:n0] + 25)
    idx = np.nonzero(m)[0]
    eave[idx] = np.minimum(eave[idx], top[idx]); top[idx] = src[idx]
    T = T.set_column(T.schema.get_field_index('top'), 'top', pa.array(top.astype(np.float32)))
    T = T.set_column(T.schema.get_field_index('eave'), 'eave', pa.array(eave.astype(np.float32)))
    pq.write_table(T, path, compression='zstd')
    print('spire fix', len(idx))


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--workers', type=int, default=3); ap.add_argument('--tiles', default=None); a = ap.parse_args()
    t0 = time.time()
    st = json.load(open(f'{LIDAR}/STATUS.json'))['tiles']
    keys = [k for k, v in st.items() if not v.get('empty') and os.path.exists(f'{LIDAR}/tiles/{k}.npz')]
    if a.tiles: keys = a.tiles.split(',')
    keys.sort(key=lambda k: tuple(map(int, k.split('_')))[::-1])
    B = pq.read_table(f'{WORK}/stage/buildings.parquet')
    n = B.num_rows
    cols = {k: B.column(k).to_numpy(zero_copy_only=False).copy() for k in ('ground', 'ground_mid', 'base', 'eave', 'top', 'roof', 'roof_dir', 'flags', 'levels', 'style', 'cls')}
    old_top = cols['top'].copy(); old_eave = cols['eave'].copy()
    allparts = []; done = 0; nok = 0
    with mp.Pool(a.workers) as pool:
        for key, res, parts in pool.imap_unordered(process, keys, chunksize=6):
            done += 1
            idx = np.array(res['idx'], np.int64)
            if len(idx):
                ok = np.array(res['ok'])
                cols['ground'][idx] = res['ground']; cols['ground_mid'][idx] = res['gmid']
                cols['base'][idx] = res['base']; cols['top'][idx] = res['top']
                e = np.array(res['eave']); rf = np.array(res['roof']); dr = np.array(res['dir'])
                cols['eave'][idx[ok]] = e[ok]; cols['roof'][idx[ok]] = rf[ok]; cols['roof_dir'][idx[ok]] = dr[ok]
                # no LiDAR roof: keep the relative roof height
                nk = idx[~ok]
                cols['eave'][nk] = cols['top'][nk] - (old_top[nk] - old_eave[nk])
                cols['flags'][idx[ok]] = (cols['flags'][idx[ok]] | BF_LIDAR | BF_ROOF_FIT) & np.uint8(0xFF ^ BF_ESTIMATED)
                nok += int(ok.sum())
            allparts.extend(parts)
            if done % 25 == 0: print(f'{done}/{len(keys)} tiles, {nok} measured, {len(allparts)} level parts, {time.time()-t0:.0f}s', flush=True)
    # sanity: eave within [base+1, top]
    cols['top'] = np.maximum(cols['top'], cols['base'] + 1.0)
    cols['eave'] = np.clip(cols['eave'], cols['base'] + 0.5, cols['top'])
    H = cols['top'] - cols['ground']
    # levels from measured heights (keep source floors when consistent)
    lv = np.maximum(1, np.round((cols['eave'] - cols['base']) / 3.2)).astype(np.int64)
    old = cols['levels'].astype(np.int64)
    use = (cols['flags'] & BF_LIDAR) > 0
    keep_old = use & (old > 0) & (np.abs(old - lv) <= np.maximum(1, 0.3 * lv))
    cols['levels'] = np.where(use & ~keep_old, np.clip(lv, 0, 255), old).astype(np.uint8)
    # style fixes where LiDAR contradicts the heuristics
    S_ = {s: k for k, s in enumerate(FACADE_STYLES)}; C_ = {s: k for k, s in enumerate(BUILDING_CLASSES)}
    small_style = np.isin(cols['style'], [S_['victorian'], S_['stucco'], S_['suburban_house']])
    cols['style'][small_style & (H > 18)] = S_['apartment_block']
    cols['cls'][(cols['cls'] == C_['house']) & (H > 18)] = C_['apartments']
    tallfix = (H > 60) & ~np.isin(cols['style'], [S_['glass_tower'], S_['masonry_office'], S_['modern_midrise']])
    cols['style'][tallfix] = np.where(np.arange(n)[tallfix] % 2 == 0, S_['glass_tower'], S_['masonry_office'])
    # ---- append level parts ----
    T = {k: B.column(k).to_pylist() for k in B.schema.names}
    for k, v in cols.items(): T[k] = v.tolist()
    parent_of = {}
    for (pi, wkb, ground, ptop, peave, pshape) in allparts:
        T['flags'][pi] = int(T['flags'][pi]) | BF_OUTLINE | BF_MESH
        g = shapely.from_wkb(wkb)
        g = shapely.orient_polygons(shapely.segmentize(g, 300.0), exterior_cw=True)
        rp = shapely.point_on_surface(g)
        env = shapely.oriented_envelope(g); c = shapely.get_coordinates(shapely.get_exterior_ring(env))
        d1 = c[1] - c[0]; d2 = c[2] - c[1]; l1, l2 = np.hypot(*d1), np.hypot(*d2)
        dl = d1 if l1 >= l2 else d2
        for kk in B.schema.names:
            src = T[kk][pi]
            T[kk].append(src)
        T['geom'][-1] = shapely.to_wkb(g); T['parent'][-1] = pi
        T['flags'][-1] = (int(T['flags'][pi]) & ~(BF_OUTLINE | BF_MESH)) | BF_PART | BF_LIDAR | BF_ROOF_FIT
        T['ground'][-1] = ground; T['base'][-1] = T['base'][pi]; T['top'][-1] = ptop; T['eave'][-1] = min(peave, ptop)
        T['roof'][-1] = pshape; T['roof_dir'][-1] = float(np.arctan2(dl[1], dl[0]) % np.pi)
        T['levels'][-1] = int(max(1, round((ptop - T['base'][pi]) / 3.4)))
        T['area'][-1] = float(shapely.area(g)); T['obb_w'][-1] = float(min(l1, l2)); T['obb_l'][-1] = float(max(l1, l2))
        T['cx'][-1] = float(shapely.get_x(rp)); T['cz'][-1] = float(shapely.get_y(rp)); T['edge_flags'][-1] = None
        T['name'][-1] = None
    # party walls for everything (parts included)
    import buildings as BLD
    geoms = shapely.from_wkb(np.array(T['geom'], dtype=object))
    par = np.array(T['parent']); grp = np.where(par >= 0, par, np.arange(len(par)))
    ef, att = BLD.party_walls(geoms, grp)
    T['edge_flags'] = [f.tolist() for f in ef]
    T['flags'] = [(int(f) | BF_ATTACHED) if a_ else (int(f) & ~BF_ATTACHED) for f, a_ in zip(T['flags'], att)]
    out = pa.table({k: pa.array(v, B.schema.field(k).type) for k, v in T.items()})
    pq.write_table(out, f'{WORK}/stage/buildings_lidar.parquet', compression='zstd')
    json.dump({'tiles': len(keys), 'measured': nok, 'levelParts': len(allparts), 'datasets': sorted({st[k].get('dataset') for k in keys})},
              open(f'{WORK}/stage/lidar_note.json', 'w'))
    spire_fix()
    print(f'done: {nok} measured, {len(allparts)} level parts, {out.num_rows} rows, {time.time()-t0:.0f}s')


if __name__ == '__main__':
    main()
