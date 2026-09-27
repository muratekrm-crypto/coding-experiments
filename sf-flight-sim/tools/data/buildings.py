"""Stage 4a: buildings -> data/buildings.bin (column table, see src/data/index.js buildBuildings)."""
from __future__ import annotations

import colorsys
import hashlib

import numpy as np
import pyarrow.compute as pc
import pyarrow.parquet as pq
import shapely
from PIL import Image

import codec
from common import CACHE, DATA, INNER, bilinear, log, fmt_mb, write_bytes
from geom import to_local

OUT = DATA / 'buildings.bin'
S1 = CACHE / 'stage1'
CELL = 250.0
GRID = {'cellSize': CELL, 'cols': 144, 'rows': 144, 'minX': INNER['minX'], 'minZ': INNER['minZ']}

GENERIC, HOUSE, APARTMENTS, OFFICE, RETAIL, INDUSTRIAL, CIVIC, EDUCATION, RELIGIOUS, HOSPITAL, TRANSPORT, HANGAR, \
    PARKING, SHED, STADIUM, HOTEL, SKYSCRAPER, HISTORIC = range(18)
ROOFS = {'flat': 0, 'gabled': 1, 'hipped': 2, 'pyramidal': 3, 'dome': 4, 'skillion': 5, 'gambrel': 6, 'mansard': 7,
         'round': 8, 'onion': 9, 'half_hipped': 2, 'saltbox': 1, 'butterfly': 0, 'sawtooth': 5, 'cone': 3, 'spherical': 4,
         'quadruple_saltbox': 2, 'crosspitched': 2}
CLASS_MAP = {
    'house': HOUSE, 'detached': HOUSE, 'semidetached_house': HOUSE, 'bungalow': HOUSE, 'cabin': HOUSE, 'farm': HOUSE,
    'houseboat': HOUSE, 'static_caravan': SHED, 'allotment_house': SHED,
    'apartments': APARTMENTS, 'residential': APARTMENTS, 'dormitory': APARTMENTS, 'terrace': APARTMENTS,
    'office': OFFICE, 'commercial': OFFICE, 'retail': RETAIL, 'supermarket': RETAIL, 'kiosk': RETAIL,
    'industrial': INDUSTRIAL, 'warehouse': INDUSTRIAL, 'factory': INDUSTRIAL, 'manufacture': INDUSTRIAL, 'service': INDUSTRIAL,
    'storage_tank': INDUSTRIAL, 'silo': INDUSTRIAL, 'digester': INDUSTRIAL, 'barn': SHED, 'stable': SHED, 'cowshed': SHED,
    'civic': CIVIC, 'government': CIVIC, 'public': CIVIC, 'townhall': CIVIC, 'fire_station': CIVIC, 'police': CIVIC,
    'courthouse': CIVIC, 'library': CIVIC, 'post_office': CIVIC, 'museum': CIVIC, 'community_centre': CIVIC,
    'school': EDUCATION, 'university': EDUCATION, 'college': EDUCATION, 'kindergarten': EDUCATION,
    'church': RELIGIOUS, 'cathedral': RELIGIOUS, 'chapel': RELIGIOUS, 'mosque': RELIGIOUS, 'synagogue': RELIGIOUS,
    'temple': RELIGIOUS, 'religious': RELIGIOUS, 'shrine': RELIGIOUS, 'monastery': RELIGIOUS,
    'hospital': HOSPITAL, 'clinic': HOSPITAL,
    'train_station': TRANSPORT, 'transportation': TRANSPORT, 'terminal': TRANSPORT, 'hangar': HANGAR,
    'parking': PARKING, 'garages': PARKING, 'carport': SHED, 'garage': SHED,
    'shed': SHED, 'hut': SHED, 'roof': SHED, 'greenhouse': SHED, 'shelter': SHED, 'toilets': SHED, 'bunker': SHED,
    'stadium': STADIUM, 'grandstand': STADIUM, 'sports_hall': STADIUM, 'sports_centre': STADIUM, 'pavilion': SHED,
    'hotel': HOTEL, 'historic': HISTORIC, 'castle': HISTORIC, 'lighthouse': CIVIC, 'bridge': GENERIC,
}
SUBTYPE_MAP = {'residential': APARTMENTS, 'commercial': RETAIL, 'outbuilding': SHED, 'education': EDUCATION,
               'religious': RELIGIOUS, 'industrial': INDUSTRIAL, 'civic': CIVIC, 'transportation': TRANSPORT,
               'entertainment': CIVIC, 'medical': HOSPITAL, 'service': INDUSTRIAL, 'agricultural': SHED, 'military': CIVIC}
# default roof colours (sRGB) per class, used to normalise imagery samples
CLASS_ROOF = {HOUSE: (150, 120, 105), APARTMENTS: (150, 145, 140), OFFICE: (140, 142, 145), RETAIL: (160, 158, 152),
              INDUSTRIAL: (170, 170, 168), SHED: (130, 120, 110), PARKING: (125, 125, 125), HANGAR: (185, 185, 185)}
NAMED_CLASSES = {CIVIC, RELIGIOUS, STADIUM, TRANSPORT, HOSPITAL, EDUCATION, HOTEL, HISTORIC, SKYSCRAPER}


def h01(ids):
    """Deterministic pseudo random [0,1) per id string."""
    return np.array([int(hashlib.md5(s.encode()).hexdigest()[:8], 16) / 2 ** 32 for s in ids])


def parse_color(s):
    if not s:
        return None
    s = s.strip().lower()
    named = {'red': (190, 60, 50), 'black': (40, 40, 40), 'white': (235, 235, 230), 'grey': (140, 140, 140), 'gray': (140, 140, 140),
             'silver': (190, 190, 190), 'brown': (120, 80, 50), 'green': (80, 120, 70), 'blue': (70, 90, 140), 'beige': (215, 200, 170),
             'yellow': (220, 200, 90), 'orange': (210, 120, 50), 'tan': (200, 170, 130), 'maroon': (110, 40, 40)}
    if s in named:
        return named[s]
    if s.startswith('#') and len(s) in (4, 7):
        if len(s) == 4:
            s = '#' + ''.join(ch * 2 for ch in s[1:])
        try:
            return tuple(int(s[i:i + 2], 16) for i in (1, 3, 5))
        except ValueError:
            return None
    return None


def load_table(name, cols):
    have = set(pq.read_schema(CACHE / 'overture' / f'{name}.parquet').names)
    t = pq.read_table(CACHE / 'overture' / f'{name}.parquet', columns=[c for c in cols if c in have])
    g = to_local(shapely.from_wkb(t.column('geometry').to_numpy(zero_copy_only=False)))
    return t, g


def col(t, name):
    return t.column(name).to_pylist() if name in t.column_names else [None] * t.num_rows


def build(force=False):
    if OUT.exists() and not force:
        log('buildings: exists')
        return
    cols = ['id', 'names', 'height', 'min_height', 'num_floors', 'min_floor', 'subtype', 'class', 'roof_shape', 'roof_height',
            'roof_color', 'facade_color', 'is_underground', 'geometry']
    tb, gb = load_table('building_inner', cols + ['has_parts'])
    tp, gp = load_table('building_part_inner', cols + ['building_id'])
    log(f'buildings: {tb.num_rows} outlines, {tp.num_rows} parts')
    # ---------------- parts replace outlines when they cover most of it
    parent_ids = col(tp, 'building_id')
    b_ids = col(tb, 'id')
    idx_of = {k: i for i, k in enumerate(b_ids)}
    parts_by = {}
    for j, pid in enumerate(parent_ids):
        if pid in idx_of:
            parts_by.setdefault(idx_of[pid], []).append(j)
    rec = []   # (geom, source 'b'|'p', row index, parent row or -1)
    replaced = remainder_n = 0
    for i in range(tb.num_rows):
        if i in parts_by:
            pu = shapely.union_all([gp[j] for j in parts_by[i]])
            cov = pu.intersection(gb[i]).area / max(gb[i].area, 1e-6)
            for j in parts_by[i]:
                rec.append((gp[j], 'p', j, i))
            replaced += 1
            if cov < 0.8:
                rem = shapely.difference(gb[i], pu.buffer(0.2))
                for q in getattr(rem, 'geoms', [rem]):
                    if q.geom_type == 'Polygon' and q.area > 30:
                        rec.append((q, 'r', i, i))
                        remainder_n += 1
        else:
            rec.append((gb[i], 'b', i, -1))
    # parts whose parent is outside the extract: keep them as standalone
    used = {r[2] for r in rec if r[1] == 'p'}
    for j in range(tp.num_rows):
        if j not in used:
            rec.append((gp[j], 'p', j, -1))
    log(f'  {replaced} outlines replaced by parts ({remainder_n} remainder pieces)')
    # ---------------- attributes (from part row, falling back to the parent outline)
    B = {k: col(tb, k) for k in cols if k != 'geometry'}
    P = {k: col(tp, k) for k in cols if k != 'geometry'}
    bnames = [n['primary'] if n else None for n in B['names']]
    pnames = [n['primary'] if n else None for n in P['names']]

    def attr(r, k):
        src, i, par = r[1], r[2], r[3]
        if src == 'p':
            v = P[k][i]
            if (v is None) and par >= 0 and k in ('class', 'subtype', 'roof_color', 'facade_color', 'names'):
                v = B[k][par]
            return v
        if src == 'r' and k in ('height', 'num_floors', 'roof_shape', 'roof_height', 'min_height', 'min_floor'):
            return None
        return B[k][i]

    parents = []
    geoms, ids, height, minh, roofh, roofs, clsv, levels, realf, partf, namev, rcol, wcol = [], [], [], [], [], [], [], [], [], [], [], [], []
    for r in rec:
        if attr(r, 'is_underground'):
            continue
        g = r[0]
        polys = [g] if g.geom_type == 'Polygon' else [q for q in getattr(g, 'geoms', []) if q.geom_type == 'Polygon']
        for q in polys:
            geoms.append(q)
            ids.append((P['id'][r[2]] if r[1] == 'p' else B['id'][r[2]]) + ('' if r[1] != 'r' else '#r') + ('' if len(polys) == 1 else f'#{len(geoms)}'))
            parents.append(B['id'][r[3]] if r[3] >= 0 else ids[-1].split('#')[0])
            h = attr(r, 'height'); nf = attr(r, 'num_floors'); mh = attr(r, 'min_height'); mf = attr(r, 'min_floor')
            height.append(h if h is not None and h == h and h > 0 else np.nan)
            levels.append(nf if nf is not None and nf > 0 else 0)
            minh.append(mh if mh is not None and mh == mh and mh > 0 else (mf * 3.2 if mf else 0.0))
            rh = attr(r, 'roof_height')
            roofh.append(rh if rh is not None and rh == rh and rh > 0 else np.nan)
            roofs.append(ROOFS.get((attr(r, 'roof_shape') or '').lower(), -1))
            c = attr(r, 'class'); st = attr(r, 'subtype')
            clsv.append(CLASS_MAP.get(c, SUBTYPE_MAP.get(st, -1)))
            partf.append(r[1] == 'p')
            nm = (pnames[r[2]] if r[1] == 'p' else bnames[r[2]]) or (bnames[r[3]] if r[3] >= 0 and r[1] != 'b' else None)
            namev.append(nm)
            rc = parse_color(attr(r, 'roof_color')); wc = parse_color(attr(r, 'facade_color'))
            rcol.append(rc or (0, 0, 0)); wcol.append(wc or (0, 0, 0))
    n0 = len(geoms)
    geoms = np.array(geoms, dtype=object)
    # ---------------- footprint cleanup: simplify 0.3 m, orient, drop < 12 m2, dedupe
    geoms = shapely.simplify(geoms, 0.3, preserve_topology=True)
    geoms = shapely.orient_polygons(geoms, exterior_cw=False) if hasattr(shapely, 'orient_polygons') else np.array([shapely.geometry.polygon.orient(p, 1.0) for p in geoms], dtype=object)
    area = shapely.area(geoms)
    cen = shapely.centroid(geoms)
    cx, cz = shapely.get_x(cen), shapely.get_y(cen)
    keep = (area >= 12.0) & (np.abs(cx) < 18000) & (np.abs(cz) < 18000) & shapely.is_valid(geoms)
    # dedupe: same rounded centroid (1 m) and similar area -> keep first (parts win over remainders)
    key = {}
    height_a = np.array(height, np.float64)
    for i in np.where(keep)[0]:
        k = (int(round(cx[i])), int(round(cz[i])), int(round(np.log(area[i]) * 10)))
        if k in key:
            j = key[k]
            # keep the one with a real height (or the taller)
            if (np.isnan(height_a[j]) and not np.isnan(height_a[i])) or (height_a[i] > height_a[j]):
                keep[j] = False
                key[k] = i
            else:
                keep[i] = False
        else:
            key[k] = i
    sel = np.where(keep)[0]
    log(f'  {n0} footprints -> {len(sel)} after cleanup/dedupe')
    geoms, area, cx, cz = geoms[sel], area[sel], cx[sel], cz[sel]
    pick = lambda a: [a[i] for i in sel]
    parents = pick(parents)
    ids, namev, rcol, wcol = pick(ids), pick(namev), np.array(pick(rcol), np.float64), np.array(pick(wcol), np.uint8)
    height = height_a[sel]; levels = np.array(pick(levels), np.float64); minh = np.array(pick(minh), np.float64)
    roofh = np.array(pick(roofh), np.float64); roofs = np.array(pick(roofs), np.int64); clsv = np.array(pick(clsv), np.int64)
    partf = np.array(pick(partf), bool)
    N = len(sel)
    rnd = h01(ids)
    # ---------------- terrain / landclass context
    th = np.load(S1 / 'terrain_inner.npy')
    lc = np.load(S1 / 'landclass_inner.npy')
    ring = shapely.get_exterior_ring(geoms)
    coords, cidx = shapely.get_coordinates(ring, return_index=True)
    hv = bilinear(th, INNER, coords[:, 0], coords[:, 1])
    baseY = np.full(N, np.inf)
    np.minimum.at(baseY, cidx, hv)
    baseY = np.minimum(baseY, bilinear(th, INNER, cx, cz))
    n = lc.shape[0]
    ci = np.clip(((cx - INNER['minX']) / (INNER['maxX'] - INNER['minX']) * n).astype(int), 0, n - 1)
    ri = np.clip(((cz - INNER['minZ']) / (INNER['maxZ'] - INNER['minZ']) * n).astype(int), 0, n - 1)
    lcl = lc[ri, ci]
    in_sf = (cz < 1890) & (cx < 2500) & (cx > -12500) & (cz > -12000)
    # airports
    import json
    feats = json.loads((DATA / 'features.json').read_text()) if (DATA / 'features.json').exists() else {}
    ap_poly = shapely.Polygon(feats['airport']['boundary']) if feats.get('airport', {}).get('boundary') else None
    airportf = shapely.contains_xy(ap_poly, cx, cz) if ap_poly is not None else np.zeros(N, bool)
    # ---------------- classes for unknowns
    unk = clsv < 0
    clsv[unk & (area < 40)] = SHED
    clsv[unk & (clsv < 0) & (lcl == 12)] = INDUSTRIAL
    clsv[unk & (clsv < 0) & airportf & (area > 3000)] = HANGAR
    clsv[unk & (clsv < 0) & (lcl == 1)] = RETAIL
    clsv[unk & (clsv < 0) & (area < 260)] = HOUSE
    clsv[unk & (clsv < 0)] = APARTMENTS
    # ---------------- heights
    real = ~np.isnan(height) | (levels > 0)
    est_floors = np.select(
        [clsv == HOUSE, clsv == APARTMENTS, clsv == OFFICE, clsv == RETAIL, clsv == HOTEL, clsv == HOSPITAL, clsv == EDUCATION,
         clsv == PARKING, clsv == CIVIC],
        [2 + (rnd > 0.55) * 1, 3 + np.floor(rnd * 2.99), 5 + np.floor(rnd * 4), 1 + (rnd > 0.5) * 1, 6 + np.floor(rnd * 4),
         4 + np.floor(rnd * 3), 2 + (rnd > 0.6) * 1, 3 + np.floor(rnd * 2), 2 + (rnd > 0.5)], 1)
    est_h = est_floors * 3.2 + 0.8
    est_h = np.where(clsv == SHED, 2.6 + rnd * 1.2, est_h)
    est_h = np.where(clsv == INDUSTRIAL, 7 + rnd * 6, est_h)
    est_h = np.where(clsv == HANGAR, 14 + rnd * 8, est_h)
    est_h = np.where(clsv == TRANSPORT, 10 + rnd * 8, est_h)
    est_h = np.where(clsv == STADIUM, 18 + rnd * 12, est_h)
    est_h = np.where(clsv == RELIGIOUS, 10 + rnd * 8, est_h)
    wall_from_levels = levels * 3.2 + 0.6
    H = np.where(~np.isnan(height), height, np.where(levels > 0, wall_from_levels, est_h))
    H = np.clip(H, 2.0, 400.0)
    minh = np.minimum(minh, H - 1.0).clip(0)
    lev = np.where(levels > 0, levels, np.maximum(1, np.round((H - minh) / 3.2))).clip(1, 255)
    # skyscrapers
    clsv[(H >= 90) & np.isin(clsv, [GENERIC, APARTMENTS, OFFICE, HOTEL, RETAIL])] = SKYSCRAPER
    # ---------------- roofs: untagged small residential outside SF -> pitched (deterministic)
    b = shapely.bounds(geoms)
    short = np.minimum(b[:, 2] - b[:, 0], b[:, 3] - b[:, 1])
    pitched_p = np.where(in_sf, 0.15, 0.7)
    auto = (roofs < 0) & np.isin(clsv, [HOUSE, SHED]) & (area < 400) & (rnd < pitched_p)
    roofs = np.where(auto, np.where(h01([s + 'r' for s in ids]) < 0.55, 2, 1), roofs)
    roofs = np.where(roofs < 0, 0, roofs)
    rh_est = np.where(np.isin(roofs, [1, 2, 6, 7]), np.clip(short * 0.3, 1.2, 6.0),
                      np.where(np.isin(roofs, [3, 4, 8, 9]), np.clip(short * 0.45, 1.5, 12.0), np.where(roofs == 5, np.clip(short * 0.15, 0.8, 3), 0)))
    RH = np.where(~np.isnan(roofh), roofh, rh_est)
    # if the height came from floors only, the roof sits on top of the walls
    H = np.where(np.isnan(height) & (RH > 0), H + RH, H)
    RH = np.minimum(RH, (H - minh) * 0.8)
    # ---------------- roof colours: tagged, else imagery sample (normalised)
    img = np.asarray(Image.open(DATA / 'imagery_inner.jpg').convert('RGB')).astype(np.float32)
    rep = shapely.point_on_surface(geoms)
    rx, rz = shapely.get_x(rep), shapely.get_y(rep)
    samp = np.zeros((N, 3))
    cnt = np.zeros(N)
    # samples: representative point + midpoints toward the first 4 ring vertices (if inside)
    first = np.searchsorted(cidx, np.arange(N))
    pts = [(rx, rz)]
    for k in range(4):
        vi = np.minimum(first + k, len(coords) - 1)
        mx = (coords[vi, 0] + rx) / 2
        mz = (coords[vi, 1] + rz) / 2
        pts.append((mx, mz))
    for (px, pz) in pts:
        ok = shapely.contains_xy(geoms, px, pz) if (px is not rx) else np.ones(N, bool)
        for ch in range(3):
            v = bilinear(img[..., ch], INNER, px, pz)
            samp[:, ch] += np.where(ok, v, 0)
        cnt += ok
    samp /= np.maximum(cnt, 1)[:, None]
    out_rc = np.zeros((N, 3), np.uint8)
    base = np.array([CLASS_ROOF.get(c, (150, 148, 145)) for c in clsv], np.float64)
    small = np.clip((250 - area) / 200, 0, 1)[:, None]            # small roofs mix with streets in 10 m imagery
    mixed = samp * (0.75 - 0.35 * small) + base * (0.25 + 0.35 * small)
    for i in range(N):
        r_, g_, b_ = mixed[i] / 255
        hh, ss, vv = colorsys.rgb_to_hsv(r_, g_, b_)
        ss = min(ss * 0.75, 0.35)
        vv = min(max(vv, 0.28), 0.86)
        out_rc[i] = np.array(colorsys.hsv_to_rgb(hh, ss, vv)) * 255 + 0.5
    tagged = rcol.sum(1) > 0
    out_rc[tagged] = rcol[tagged].astype(np.uint8)
    out_rc = (out_rc // 4) * 4 + 2          # 6-bit quantisation (compresses better, invisible)
    # ---------------- flags, names
    landmark_ids = {v.get('id') for v in feats.get('landmarks', {}).get('features', {}).values() if v.get('id')}
    notable = np.array([bool(nm) and (H[i] >= 45 or clsv[i] in NAMED_CLASSES or ids[i].split('#')[0] in landmark_ids) for i, nm in enumerate(namev)])
    flags = (real.astype(np.uint8) * 1) | (partf.astype(np.uint8) * 2) | (notable.astype(np.uint8) * 4) | (airportf.astype(np.uint8) * 8)
    names, name_idx = [], np.full(N, -1, np.int64)
    nd = {}
    for i in np.where(notable)[0]:
        nm = namev[i]
        if nm not in nd:
            nd[nm] = len(names)
            names.append(nm)
        name_idx[i] = nd[nm]
    # ---------------- spatial order (grid cell, then x)
    cell = (np.clip(((cz - GRID['minZ']) // CELL), 0, GRID['rows'] - 1) * GRID['cols'] + np.clip(((cx - GRID['minX']) // CELL), 0, GRID['cols'] - 1)).astype(np.int64)
    order = np.lexsort((cx, cell))
    # ring vertices (drop closing duplicate)
    ring = shapely.get_exterior_ring(geoms[order])
    coords, cidx = shapely.get_coordinates(ring, return_index=True)
    last = np.r_[cidx[1:] != cidx[:-1], True]
    keepv = ~last
    coords, cidx = coords[keepv], cidx[keepv]
    ringCount = np.bincount(cidx, minlength=N)
    assert ringCount.min() >= 3 and ringCount.max() < 65535
    o = order
    columns = [
        codec.column('ringCount', ringCount, 'uvarint'),
        codec.column('vx', coords[:, 0], 'dvarint', scale=0.1),
        codec.column('vz', coords[:, 1], 'dvarint', scale=0.1),
        codec.column('height', H[o], 'uvarint', scale=0.1),
        codec.column('minHeight', minh[o], 'uvarint', scale=0.1),
        codec.column('roofHeight', RH[o], 'uvarint', scale=0.1),
        codec.column('roofShape', roofs[o].astype(np.uint8)),
        codec.column('baseY', baseY[o], 'dvarint', scale=0.1),
        codec.column('cls', clsv[o].astype(np.uint8)),
        codec.column('levels', lev[o].astype(np.uint8)),
        codec.column('roofColor', out_rc[o].ravel()),
        codec.column('wallColor', wcol[o].ravel()),
        codec.column('flags', flags[o].astype(np.uint8)),
        codec.column('name', name_idx[o], 'varint'),
    ]
    blob = codec.table_file('buildings', columns, {'count': int(N), 'names': names, 'grid': GRID,
                                                    'winding': 'signed area sum(x_i*z_i+1 - x_i+1*z_i) > 0'})
    write_bytes(OUT, blob)
    sizes = {m['name']: len(c) for m, c in columns}
    log(f'buildings.bin: {N} buildings, {len(coords)} verts, {fmt_mb(len(blob))}; ' + ', '.join(f'{k} {v / 1e6:.2f}' for k, v in sizes.items()))
    # map Overture ids -> output index for landmarks
    import features
    id_to_index = {}
    for new_i, old_i in enumerate(o):
        id_to_index.setdefault(ids[old_i].split('#')[0], new_i)
    # an outline replaced by parts maps to its tallest part
    tallest = {}
    for new_i, old_i in enumerate(o):
        pid = parents[old_i]
        if pid not in tallest or H[old_i] > H[o[tallest[pid]]]:
            tallest[pid] = new_i
    for pid, k in tallest.items():
        id_to_index.setdefault(pid, k)
    features.set_building_indices(id_to_index)
    import json as _j
    (CACHE / 'buildings_ids.json').write_text(_j.dumps({k: int(v) for k, v in id_to_index.items()}))
    np.save(CACHE / 'buildings_stats.npy', np.stack([cx[o], cz[o], H[o], area[o]], 1).astype(np.float32))


def report(res):
    import zlib
    h, chunks = codec.unpack(OUT.read_bytes())
    n = h['count']
    cols = {c['name']: c for c in h['columns']}
    st = np.load(CACHE / 'buildings_stats.npy')
    cx, cz, H, A = st.T
    in_sf = (cz < 1890) & (cx < 2500) & (cx > -12500) & (cz > -12000)
    log(f'  buildings: {n} total, {in_sf.sum()} in SF (approx city box), names {len(h["names"])}, file {fmt_mb(OUT.stat().st_size)}')
    ok = 120000 <= in_sf.sum() <= 260000
    res['checks'].append({'name': 'SF building count', 'value': int(in_sf.sum()), 'ok': bool(ok)})
    log(f"  [{'OK ' if ok else 'BAD'}] SF building count {in_sf.sum()} (expect 150-180k +/-)")
    for name, x, z, exp in (('Salesforce Tower', -1492, -7190, 326), ('Transamerica Pyramid', -2009, -7788, 260)):
        d = np.hypot(cx - x, cz - z)
        near = d < 40
        v = float(H[near].max()) if near.any() else 0
        okk = abs(v - exp) < 15
        res['checks'].append({'name': f'{name} height (buildings)', 'value': v, 'ok': bool(okk)})
        log(f"  [{'OK ' if okk else 'BAD'}] {name}: max height near {v:.1f} (expect {exp})")


if __name__ == '__main__':
    import sys
    build(force='--force' in sys.argv)
