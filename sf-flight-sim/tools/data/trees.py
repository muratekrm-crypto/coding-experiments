"""Stage 5: trees -> data/trees.bin (OSM tree points/rows + generated forest/park trees, species by area)."""
from __future__ import annotations

import numpy as np
import pyarrow.compute as pc
import pyarrow.parquet as pq
import shapely

import codec
from common import CACHE, DATA, INNER, bilinear, fmt_mb, lonlat_to_local, log, write_bytes
from geom import load, tag, to_local

OUT = DATA / 'trees.bin'
S1 = CACHE / 'stage1'
GRID = {'cellSize': 250.0, 'cols': 144, 'rows': 144, 'minX': INNER['minX'], 'minZ': INNER['minZ']}
BROADLEAF, CYPRESS, PINE, EUCALYPTUS, PALM, SHRUB = range(6)
CAP = 250000


def ll_box(lat0, lon0, lat1, lon1):
    x0, z1 = lonlat_to_local(lon0, lat0)
    x1, z0 = lonlat_to_local(lon1, lat1)
    return float(min(x0, x1)), float(min(z0, z1)), float(max(x0, x1)), float(max(z0, z1))


# species mixes by area: (box, probabilities over [BROADLEAF, CYPRESS, PINE, EUCALYPTUS, PALM, SHRUB])
AREAS = [
    ('mtSutro', ll_box(37.7535, -122.4640, 37.7625, -122.4495), [0.05, 0.03, 0.02, 0.90, 0, 0]),
    ('presidio', ll_box(37.7860, -122.4850, 37.8110, -122.4450), [0.12, 0.35, 0.28, 0.25, 0, 0]),
    ('ggPark', ll_box(37.7640, -122.5115, 37.7745, -122.4520), [0.15, 0.30, 0.25, 0.30, 0, 0]),
    ('sutroHeights', ll_box(37.7760, -122.5140, 37.7820, -122.5050), [0.1, 0.5, 0.3, 0.1, 0, 0]),
    ('lincolnPark', ll_box(37.7800, -122.5080, 37.7900, -122.4900), [0.1, 0.55, 0.25, 0.1, 0, 0]),
    ('oaklandHills', ll_box(37.7700, -122.2400, 37.8900, -122.1500), [0.40, 0.05, 0.25, 0.30, 0, 0]),
    ('sanBruno', ll_box(37.6700, -122.4700, 37.7000, -122.4000), [0.3, 0.1, 0.1, 0.5, 0, 0]),
]
DEFAULT_MIX = [0.62, 0.12, 0.14, 0.12, 0, 0]
HEIGHT = {BROADLEAF: (7, 16), CYPRESS: (10, 24), PINE: (14, 30), EUCALYPTUS: (20, 42), PALM: (9, 17), SHRUB: (1.5, 3.5)}


def species_mix(x, z, rng):
    out = np.zeros(len(x), np.int64)
    done = np.zeros(len(x), bool)
    for _, (x0, z0, x1, z1), p in AREAS:
        m = ~done & (x >= x0) & (x <= x1) & (z >= z0) & (z <= z1)
        if m.any():
            out[m] = rng.choice(6, m.sum(), p=np.array(p) / sum(p))
            done |= m
    m = ~done
    out[m] = rng.choice(6, m.sum(), p=np.array(DEFAULT_MIX) / sum(DEFAULT_MIX))
    return out


def species_from_tags(tags):
    genus = (tag(tags, 'genus') or tag(tags, 'species') or tag(tags, 'taxon') or '').lower()
    lt = (tag(tags, 'leaf_type') or '').lower()
    if any(k in genus for k in ('phoenix', 'washingtonia', 'syagrus', 'palm', 'trachycarpus', 'butia', 'archontophoenix')):
        return PALM
    if 'eucalyptus' in genus or 'corymbia' in genus:
        return EUCALYPTUS
    if any(k in genus for k in ('pinus', 'pine')):
        return PINE
    if any(k in genus for k in ('cupressus', 'hesperocyparis', 'cypress', 'sequoia', 'cedrus', 'juniperus', 'thuja', 'araucaria', 'podocarpus')):
        return CYPRESS
    if lt == 'needleleaved':
        return PINE
    return -1


def build(force=False):
    if OUT.exists() and not force:
        log('trees: exists')
        return
    rng = np.random.default_rng(1234)
    th = np.load(S1 / 'terrain_inner.npy')
    lc = np.load(S1 / 'landclass_inner.npy')
    sdf = np.load(S1 / 'sdf_inner.npy')
    n = lc.shape[0]
    px = (INNER['maxX'] - INNER['minX']) / n
    groups = []   # (x, z, type, height or nan, priority)
    # ---- 1) OSM tree points and rows
    df, g = load('land_outer', ['class', 'source_tags', 'geometry'])
    pts_x, pts_z, pts_t, pts_h = [], [], [], []
    for i in np.where(np.isin(df['class'].values, ['tree', 'tree_row']))[0]:
        gi = g[i]
        tags = df['source_tags'].values[i]
        sp = species_from_tags(tags)
        try:
            hh = float(tag(tags, 'height') or 'nan')
        except ValueError:
            hh = np.nan
        if gi.geom_type == 'Point':
            xs, zs = np.array([gi.x]), np.array([gi.y])
        elif gi.geom_type == 'LineString':
            L = gi.length
            k = max(2, int(L / 8) + 1)
            pp = [gi.interpolate(d) for d in np.linspace(0, L, k)]
            xs, zs = np.array([p.x for p in pp]), np.array([p.y for p in pp])
        else:
            continue
        m = (np.abs(xs) < 18000) & (np.abs(zs) < 18000)
        if not m.any():
            continue
        pts_x.append(xs[m]); pts_z.append(zs[m]); pts_t.append(np.full(m.sum(), sp)); pts_h.append(np.full(m.sum(), hh))
    ox, oz, ot, oh = (np.concatenate(a) for a in (pts_x, pts_z, pts_t, pts_h))
    unk = ot < 0
    ot[unk] = species_mix(ox[unk], oz[unk], rng)
    ot[unk & (rng.random(len(ot)) < 0.8) & ~np.isin(ot, [BROADLEAF])] = BROADLEAF   # street trees mostly broadleaf
    groups.append((ox, oz, ot, oh, 0))
    log(f'trees: {len(ox)} OSM tree points/rows')
    # ---- 2) palms along The Embarcadero and Dolores Street medians
    t = pq.read_table(CACHE / 'overture' / 'segment_inner.parquet', columns=['names', 'class', 'geometry'])
    nm = pc.struct_field(t.column('names'), 'primary').to_pylist()
    sg = to_local(shapely.from_wkb(t.column('geometry').to_numpy(zero_copy_only=False)))
    px_, pz_ = [], []
    for i, name in enumerate(nm):
        if name in ('The Embarcadero', 'Dolores Street') and sg[i].geom_type == 'LineString' and t.column('class')[i].as_py() not in ('footway', 'cycleway', 'path'):
            L = sg[i].length
            for d in np.arange(6, L - 3, 13.0 if name == 'Dolores Street' else 16.0):
                p = sg[i].interpolate(d)
                px_.append(p.x); pz_.append(p.y)
    if px_:
        px_, pz_ = np.array(px_), np.array(pz_)
        # merge carriageway duplicates (divided roads): keep one per 6 m cell
        key = np.round(px_ / 6).astype(np.int64) * 100000 + np.round(pz_ / 6).astype(np.int64)
        _, u = np.unique(key, return_index=True)
        groups.append((px_[u], pz_[u], np.full(len(u), PALM), np.full(len(u), np.nan), 0))
        log(f'trees: {len(u)} palms (Embarcadero, Dolores St)')
    # ---- 3) generated: forest texels (dense in SF parks, sparse elsewhere), scattered trees on SF grass
    rr, cc = np.nonzero(lc == 4)
    fx = INNER['minX'] + (cc + rng.random(len(cc))) * px
    fz = INNER['minZ'] + (rr + rng.random(len(rr))) * px
    in_sf = (fz < 1890) & (fx < 2500) & (fx > -12500) & (fz > -12000)
    dens = np.where(in_sf, px * px / 75.0, px * px / 450.0)     # trees per texel
    k = rng.poisson(dens)
    fx = np.repeat(fx, k) + rng.normal(0, px * 0.3, k.sum())
    fz = np.repeat(fz, k) + rng.normal(0, px * 0.3, k.sum())
    in_sf = (fz < 1890) & (fx < 2500) & (fx > -12500) & (fz > -12000)
    groups.append((fx[in_sf], fz[in_sf], species_mix(fx[in_sf], fz[in_sf], rng), np.full(in_sf.sum(), np.nan), 1))
    groups.append((fx[~in_sf], fz[~in_sf], species_mix(fx[~in_sf], fz[~in_sf], rng), np.full((~in_sf).sum(), np.nan), 3))
    rr, cc = np.nonzero(lc == 3)
    gx = INNER['minX'] + (cc + rng.random(len(cc))) * px
    gz = INNER['minZ'] + (rr + rng.random(len(rr))) * px
    m = (gz < 1890) & (gx < 2500) & (gx > -12500) & (gz > -12000) & (rng.random(len(gx)) < px * px / 900.0)
    groups.append((gx[m], gz[m], species_mix(gx[m], gz[m], rng), np.full(m.sum(), np.nan), 2))
    # ---- merge + filter generated trees against buildings / roads / water
    X = np.concatenate([a[0] for a in groups]); Z = np.concatenate([a[1] for a in groups])
    T = np.concatenate([a[2] for a in groups]).astype(np.int64); Hh = np.concatenate([a[3] for a in groups])
    PR = np.concatenate([np.full(len(a[0]), a[4]) for a in groups])
    ok = (np.abs(X) < 18000) & (np.abs(Z) < 18000)
    ok &= bilinear(sdf, INNER, X, Z) > 2.0
    gen = PR > 0
    bt = pq.read_table(CACHE / 'overture' / 'building_inner.parquet', columns=['geometry'])
    bg = to_local(shapely.from_wkb(bt.column('geometry').to_numpy(zero_copy_only=False)))
    tree = shapely.STRtree(bg)
    pts = shapely.points(X, Z)
    hit = tree.query(pts, predicate='within')
    ok[np.unique(hit[0])] = False
    road_cls = np.array([c in ('motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'service', 'unclassified', 'living_street')
                         for c in t.column('class').to_pylist()])
    rtree = shapely.STRtree(sg[road_cls])
    idx = np.where(gen & ok)[0]
    near = rtree.query(pts[idx], predicate='dwithin', distance=5.0)
    ok[idx[np.unique(near[0])]] = False
    X, Z, T, Hh, PR = X[ok], Z[ok], T[ok], Hh[ok], PR[ok]
    # ---- cap by priority (random thinning within the lowest priorities)
    total = len(X)
    if total > CAP:
        keep = np.zeros(total, bool)
        budget = CAP
        for p in (0, 1, 2, 3):
            m = np.where(PR == p)[0]
            if len(m) <= budget:
                keep[m] = True
                budget -= len(m)
            else:
                keep[rng.choice(m, budget, replace=False)] = True
                budget = 0
        X, Z, T, Hh, PR = X[keep], Z[keep], T[keep], Hh[keep], PR[keep]
    lo = np.array([HEIGHT[k][0] for k in T]); hi = np.array([HEIGHT[k][1] for k in T])
    r = rng.random(len(T))
    H = np.where(np.isnan(Hh) | (Hh <= 0) | (Hh > 90), lo + (hi - lo) * r ** 0.8, Hh)
    street = PR == 0
    H = np.where(street & (T == BROADLEAF) & np.isnan(Hh), 5 + 7 * r, H)   # street trees are smaller
    Y = bilinear(th, INNER, X, Z)
    cell = (np.clip((Z - GRID['minZ']) // 250, 0, 143) * 144 + np.clip((X - GRID['minX']) // 250, 0, 143)).astype(np.int64)
    o = np.lexsort((X, cell))
    columns = [
        codec.column('x', X[o], 'dvarint', scale=0.1),
        codec.column('z', Z[o], 'dvarint', scale=0.1),
        codec.column('y', Y[o], 'dvarint', scale=0.1),
        codec.column('height', H[o], 'uvarint', scale=0.1),
        codec.column('type', T[o].astype(np.uint8)),
    ]
    blob = codec.table_file('trees', columns, {'count': int(len(X)), 'grid': GRID})
    write_bytes(OUT, blob)
    cnt = np.bincount(T, minlength=6)
    log(f'trees.bin: {len(X)} trees (from {total}), types {cnt.tolist()}, {fmt_mb(len(blob))}')


def report(res):
    h, _ = codec.unpack(OUT.read_bytes())
    log(f"  trees: {h['count']}, file {fmt_mb(OUT.stat().st_size)}")
    res['checks'].append({'name': 'tree count <= 250k', 'value': h['count'], 'ok': h['count'] <= 250000})


if __name__ == '__main__':
    import sys
    build(force='--force' in sys.argv)
