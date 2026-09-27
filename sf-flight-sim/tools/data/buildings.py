"""Building footprints + heights + roof colours for the simulator (public/data/buildings.bin + .json).

Source: Overture Maps buildings theme (building + building_part), release common.OVERTURE_RELEASE.

Selection
  * every building inside the City & County of San Francisco (land) and on SFO / OAK airport property
  * elsewhere in WORLD_BOUNDS: everything >= 12 m tall or >= 350 m^2 or named, plus a deterministic,
    spatially uniform sample of the remaining houses (denser near SF) up to the budget
  * dropped: underground (is_underground / level < 0), bridge structures (Bay Bridge / Golden Gate
    towers, anchorages), Sutro Tower, cranes, museum ships, slivers < 15 m^2 (parts < 4 m^2)
  * buildings whose Overture parts all carry heights are replaced by their parts (stepped towers,
    Coit Tower, Palace of Fine Arts...); the parent's name goes to its tallest part

Heights (m above ground): Overture height -> num_floors x 3.3 -> heuristic by kind/area, then minima
(SF rowhouses 7.8-11 m, suburban houses >= 4.2-6 m) with deterministic per-building jitter.

Footprints: outer ring only (holes dropped), simplified 0.5 m, collinear points removed, quantised to
0.1 m, COUNTER-CLOCKWISE seen from above (x east, z south => signed shoelace area in (x, z) < 0).

Roof colour: robust median of the imagery (the graded JPEGs) inside the footprint, shadows lifted,
saturation clamped.

Binary format: see write_bin() / src/data/buildings.js.
Run:  python3 tools/data/buildings.py
"""
from __future__ import annotations

import json
import re
import struct
import sys
import zlib
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import (CACHE, HI_BOUNDS, PUBLIC_DATA, WORLD_BOUNDS, Grid, hash01, log, overture_read,  # noqa: E402
                    to_local, write_json)

MAGIC = b'SFBL'
VERSION = 1
Q = 0.1                     # coordinate / height quantum (m)
MAX_BUILDINGS = 262_000
MAX_BYTES = 9_000_000
SIMPLIFY = 0.5              # m (San Francisco, SFO, OAK)
SIMPLIFY_FAR = 1.0          # m (elsewhere)
MIN_AREA = 15.0             # m^2 (buildings)
MIN_PART_AREA = 4.0         # m^2 (building parts)

KIND = dict(generic=0, residential=1, commercial=2, industrial=3, civic=4, transport=5, other=6)

B_COLS = ['id', 'names', 'height', 'min_height', 'is_underground', 'num_floors', 'min_floor', 'subtype',
          'class', 'has_parts', 'level', 'geometry']
P_COLS = ['id', 'names', 'height', 'min_height', 'num_floors', 'min_floor', 'building_id', 'geometry', 'level',
          'is_underground']

CLASS_KIND = {
    'residential': ['house', 'detached', 'residential', 'apartments', 'terrace', 'semidetached_house', 'houseboat',
                    'dormitory', 'static_caravan', 'bungalow', 'cabin', 'farm', 'allotment_house'],
    'commercial': ['commercial', 'retail', 'office', 'hotel', 'supermarket', 'kiosk'],
    'industrial': ['industrial', 'warehouse', 'factory', 'manufacture', 'storage_tank', 'service'],
    'civic': ['school', 'university', 'college', 'kindergarten', 'church', 'cathedral', 'chapel', 'mosque',
              'synagogue', 'temple', 'religious', 'monastery', 'government', 'public', 'civic', 'hospital', 'library',
              'post_office', 'fire_station', 'museum', 'townhall', 'courthouse', 'police', 'sports_centre',
              'sports_hall', 'stadium', 'grandstand', 'pavilion'],
    'transport': ['train_station', 'transportation', 'hangar', 'parking', 'boathouse'],
    'other': ['garage', 'garages', 'shed', 'carport', 'roof', 'greenhouse', 'stable', 'barn', 'hut', 'shelter',
              'toilets', 'bunker', 'farm_auxiliary', 'sty', 'guardhouse', 'outbuilding'],
}
SUBTYPE_KIND = {'residential': 'residential', 'commercial': 'commercial', 'entertainment': 'commercial',
                'industrial': 'industrial', 'agricultural': 'industrial', 'education': 'civic', 'religious': 'civic',
                'civic': 'civic', 'medical': 'civic', 'military': 'civic', 'transportation': 'transport',
                'outbuilding': 'other', 'service': 'industrial'}
LANDUSE_KIND = {  # (subtype, class) of the Overture land use polygon containing the centroid
    'residential': 'residential', 'retail': 'commercial', 'commercial': 'commercial',
    'industrial': 'industrial', 'works': 'industrial', 'brownfield': 'industrial',
    'institutional': 'civic', 'education': 'civic', 'religious': 'civic', 'medical': 'civic', 'military': 'civic',
}
SHIP_RE = re.compile(r'^(USS|SS|USNS|USCGC|RV|MV|HMS)\s|^Lightship|^(Alma|Santa Rosa|San Francisco Belle|Eureka|'
                     r'C\.A\. Thayer|Hercules|Balclutha)$')
EXCLUDE_NAME_RE = re.compile(r'Sutro Tower|Center Anchorage|crane', re.I)
# Golden Gate Bridge tower bases (the tower tops are Overture parts of an unnamed 0.01 m "building");
# the landmarks agent models the bridge. (x, z, radius) in local meters.
EXCLUDE_ZONES = [(-8737.0, -21389.0, 45.0), (-8849.0, -22664.0, 45.0)]


# ----------------------------------------------------------------------------------------------
def _num(col):
    return np.array([np.nan if v is None else v for v in col.to_pylist()], dtype=np.float64)


def _str(col):
    return np.array(col.to_pylist(), dtype=object)


def _names(col):
    return np.array([(n or {}).get('primary') for n in col.to_pylist()], dtype=object)


def local_polys(wkb):
    """WKB lon/lat -> shapely geometries in local meters."""
    import shapely
    g = shapely.from_wkb(wkb)

    def f(c):
        x, z = to_local(c[:, 1], c[:, 0])
        return np.column_stack([x, z])
    return shapely.transform(g, f)


def fnv1a32(s):
    h = 0x811C9DC5
    for b in s.encode():
        h = ((h ^ b) * 0x01000193) & 0xFFFFFFFF
    return h


def area_polys(names):
    """Local-meter (Multi)Polygons used for selection and classification."""
    import shapely
    div = overture_read('divisions', 'division_area', ['id', 'names', 'subtype', 'class', 'geometry'])
    sf = [g for g, n, s, c in zip(local_polys(div.column('geometry').to_numpy(zero_copy_only=False)),
                                  _names(div.column('names')), _str(div.column('subtype')), _str(div.column('class')))
          if s == 'county' and c == 'land' and n == 'San Francisco']
    infra = overture_read('base', 'infrastructure', ['id', 'names', 'subtype', 'class', 'geometry'])
    ig = local_polys(infra.column('geometry').to_numpy(zero_copy_only=False))
    inames = _names(infra.column('names'))
    icls = _str(infra.column('class'))
    airports = {n: g for g, n, c in zip(ig, inames, icls) if c == 'international_airport'
                and n in ('San Francisco International Airport', 'Oakland International Airport')}
    assert sf and len(airports) == 2, (len(sf), list(airports))
    lu = overture_read('base', 'land_use', ['id', 'subtype', 'class', 'geometry'])
    lug = local_polys(lu.column('geometry').to_numpy(zero_copy_only=False))
    luk = []
    for g, s, c in zip(lug, _str(lu.column('subtype')), _str(lu.column('class'))):
        k = LANDUSE_KIND.get(c) or LANDUSE_KIND.get(s)
        if k and g is not None and g.geom_type in ('Polygon', 'MultiPolygon'):
            luk.append((g, k))
    return dict(sf=sf[0], sfo=airports['San Francisco International Airport'],
                oak=airports['Oakland International Airport'], landuse=luk)


def points_in(poly, xs, zs):
    import shapely
    shapely.prepare(poly)
    return shapely.contains_xy(poly, xs, zs)


# ----------------------------------------------------------------------------------------------
def load():
    import shapely
    t = overture_read('buildings', 'building', B_COLS, threads=12)
    p = overture_read('buildings', 'building_part', P_COLS)
    log(f'buildings {t.num_rows}, parts {p.num_rows}')
    B = dict(
        gid=_str(t.column('id')), name=_names(t.column('names')), height=_num(t.column('height')),
        min_height=_num(t.column('min_height')), floors=_num(t.column('num_floors')),
        underground=np.array([bool(v) for v in t.column('is_underground').to_pylist()]),
        level=_num(t.column('level')), subtype=_str(t.column('subtype')), cls=_str(t.column('class')),
        has_parts=np.array([bool(v) for v in t.column('has_parts').to_pylist()]),
        geom=local_polys(t.column('geometry').to_numpy(zero_copy_only=False)),
    )
    P = dict(
        gid=_str(p.column('id')), name=_names(p.column('names')), height=_num(p.column('height')),
        min_height=_num(p.column('min_height')), floors=_num(p.column('num_floors')),
        min_floor=_num(p.column('min_floor')), parent=_str(p.column('building_id')),
        level=_num(p.column('level')),
        underground=np.array([bool(v) for v in p.column('is_underground').to_pylist()]),
        geom=local_polys(p.column('geometry').to_numpy(zero_copy_only=False)),
    )
    B['area'] = shapely.area(B['geom'])
    P['area'] = shapely.area(P['geom'])
    return B, P


def kind_of(subtype, cls):
    if cls is not None:
        for k, v in CLASS_KIND.items():
            if cls in v:
                return KIND[k]
    if subtype is not None and subtype in SUBTYPE_KIND:
        return KIND[SUBTYPE_KIND[subtype]]
    return -1


def build_records(B, P, areas):
    """Flattens buildings (and parts) into footprint records with attributes. Returns dict of arrays
    + list of shapely polygons."""
    import shapely
    n = len(B['gid'])
    cent = shapely.centroid(B['geom'])
    bx, bz = shapely.get_x(cent), shapely.get_y(cent)

    # --- exclusions ---------------------------------------------------------------------------
    names = B['name']
    excl = B['underground'] | (np.nan_to_num(B['level'], nan=0) < 0) | (B['cls'] == 'bridge_structure')
    excl |= np.array([bool(nm and (EXCLUDE_NAME_RE.search(nm) or SHIP_RE.search(nm))) for nm in names])
    excl |= np.array([g is None or g.is_empty for g in B['geom']])
    for zx, zz, zr in EXCLUDE_ZONES:
        excl |= np.hypot(bx - zx, bz - zz) < zr
    excl |= np.isfinite(B['height']) & (B['height'] < 0.5)   # placeholder outlines (e.g. bridge towers)
    log(f'excluded {excl.sum()} (underground/bridge structures/named exclusions/ships)')

    # --- kind ---------------------------------------------------------------------------------
    kind = np.array([kind_of(s, c) for s, c in zip(B['subtype'], B['cls'])], dtype=np.int16)
    unk = np.nonzero(kind < 0)[0]
    lu_kind = np.full(n, -1, np.int16)
    polys = [g for g, k in areas['landuse']]
    kinds = np.array([KIND[k] for g, k in areas['landuse']], np.int16)
    tree = shapely.STRtree(polys)
    pi, gi = tree.query(shapely.points(bx[unk], bz[unk]), predicate='within')
    # several land uses may contain a point: the smallest (most specific) wins
    parea = shapely.area(np.array(polys, dtype=object))
    o = np.argsort(-parea[gi])
    lu_kind[unk[pi[o]]] = kinds[gi[o]]
    in_sf = points_in(areas['sf'], bx, bz)
    in_air = points_in(areas['sfo'].buffer(150), bx, bz) | points_in(areas['oak'].buffer(150), bx, bz)
    kind = np.where(kind < 0, lu_kind, kind)
    kind = np.where(in_air & ((kind < 0) | (kind == KIND['generic'])), KIND['transport'], kind)
    kind = np.where(kind < 0, KIND['generic'], kind).astype(np.uint8)

    # --- heights ------------------------------------------------------------------------------
    h, jit = compute_heights(B, kind, in_sf)

    # --- parts --------------------------------------------------------------------------------
    by_parent = {}
    for j, par in enumerate(P['parent']):
        by_parent.setdefault(par, []).append(j)
    recs = dict(geom=[], height=[], minh=[], kind=[], name=[], gid=[], mand=[], src=[], part=[])
    n_part_bld = 0
    for i in range(n):
        if excl[i]:
            continue
        parts = by_parent.get(B['gid'][i]) if B['has_parts'][i] else None
        if parts:
            ok = [j for j in parts if not P['underground'][j] and np.nan_to_num(P['level'][j], nan=0) >= 0]
            ph = [P['height'][j] if np.isfinite(P['height'][j]) else (P['floors'][j] * 3.3 if np.isfinite(P['floors'][j]) else np.nan) for j in ok]
            pmin = [P['min_height'][j] if np.isfinite(P['min_height'][j]) else 0.0 for j in ok]
            informative = ok and (max(ph) - min(ph) > 2.0 or max(pmin) > 0.5)
            if ok and min(pmin) > 20:       # nothing touches the ground: a structure, not a building
                continue
            if informative and all(np.isfinite(v) and v > 0 for v in ph) and max(ph) >= 0.6 * h[i]:
                n_part_bld += 1
                top = int(np.argmax(ph))
                for m, j in enumerate(ok):
                    mh = P['min_height'][j]
                    if not np.isfinite(mh):
                        mh = P['min_floor'][j] * 3.3 if np.isfinite(P['min_floor'][j]) else 0.0
                    if mh <= 0.0 and ph[m] < 2.0:
                        ph[m] = 2.0                 # ground-level parts are at least 2 m tall
                    if ph[m] - mh < 1.0 or P['area'][j] < MIN_PART_AREA:
                        continue
                    recs['geom'].append(P['geom'][j])
                    recs['height'].append(ph[m])
                    recs['minh'].append(mh)
                    recs['kind'].append(kind[i])
                    recs['name'].append(names[i])  # every part carries the parent's name
                    recs['gid'].append(P['gid'][j])
                    recs['mand'].append(in_sf[i] or in_air[i])
                    recs['src'].append(i)
                    recs['part'].append(True)
                continue
        mh = B['min_height'][i] if np.isfinite(B['min_height'][i]) else 0.0
        if h[i] - mh < 1.0:
            mh = 0.0
        recs['geom'].append(B['geom'][i])
        recs['height'].append(h[i])
        recs['minh'].append(mh)
        recs['kind'].append(kind[i])
        recs['name'].append(names[i])
        recs['gid'].append(B['gid'][i])
        recs['mand'].append(in_sf[i] or in_air[i])
        recs['src'].append(i)
        recs['part'].append(False)
    log(f'{n_part_bld} buildings replaced by their parts; {len(recs["geom"])} footprint records')
    out = {k: np.array(v, dtype=object if k in ('geom', 'name', 'gid') else None) for k, v in recs.items()}
    out['height'] = out['height'].astype(np.float64)
    out['minh'] = out['minh'].astype(np.float64)
    out['kind'] = out['kind'].astype(np.uint8)
    out['mand'] = out['mand'].astype(bool)
    out['part'] = out['part'].astype(bool)
    out['in_sf'] = in_sf[out['src']]
    return out


def compute_heights(B, kind, in_sf):
    """Height (m) per building: data -> floors -> heuristic, then sensible minima with jitter."""
    n = len(B['gid'])
    idh = np.array([fnv1a32(g) for g in B['gid']], dtype=np.uint64)
    jit = hash01(idh, 1)
    jit2 = hash01(idh, 2)
    area = B['area']
    cls = B['cls']
    h = B['height'].copy()
    bad = ~np.isfinite(h) | (h <= 0)
    fl = B['floors']
    use_fl = bad & np.isfinite(fl) & (fl > 0)
    h[use_fl] = fl[use_fl] * 3.3 + 1.0
    bad &= ~use_fl
    # heuristic for unknown heights
    heur = np.where(area < 250, 5.5 + 3.0 * jit, np.where(area < 1000, 8.0 + 4.0 * jit, 10.0 + 6.0 * jit))
    heur = np.where(kind == KIND['commercial'], 8.0 + 6.0 * jit, heur)
    heur = np.where(kind == KIND['industrial'], 7.5 + 4.5 * jit, heur)
    heur = np.where(kind == KIND['civic'], 8.0 + 6.0 * jit, heur)
    heur = np.where(kind == KIND['transport'], 8.0 + 7.0 * jit, heur)
    heur = np.where(in_sf, np.maximum(heur, 8.5 + 3.5 * jit), heur)
    small_other = np.isin(cls, CLASS_KIND['other']) | (area < 40)
    heur = np.where(small_other, 2.6 + 1.2 * jit, heur)
    h[bad] = heur[bad]
    # minima: OSM / ML heights are often eaves heights or simply too low for SF rowhouses
    houseish = ((kind == KIND['residential']) | (kind == KIND['generic'])) & ~small_other
    sf_row = in_sf & houseish & (area < 600)
    h = np.where(sf_row, np.maximum(h, 7.8 + 3.2 * jit2), h)
    sf_big = in_sf & ~small_other & ~sf_row
    h = np.where(sf_big, np.maximum(h, 5.0 + 2.0 * jit2), h)
    sub_house = ~in_sf & houseish & (area < 600)
    h = np.where(sub_house, np.maximum(h, 4.2 + 1.8 * jit2), h)
    h = np.where(~in_sf & ~small_other & ~sub_house, np.maximum(h, 4.0 + 1.5 * jit2), h)
    h = np.where(small_other, np.maximum(h, 2.4), h)
    h = np.clip(h, 2.4, 340.0)
    log(f'heights: data {np.isfinite(B["height"]).mean():.1%}, floors {use_fl.mean():.1%}, heuristic {bad.mean():.1%}')
    return h, jit


# ----------------------------------------------------------------------------------------------
def clean_rings(geoms, tol=None):
    """Simplify, drop holes, split multipolygons, orient CCW-from-above, drop slivers.
    Returns (list of (k,2) float arrays without closing vertex, index of source record)."""
    import shapely
    geoms = np.asarray(geoms, dtype=object)
    parts, idx = shapely.get_parts(geoms, return_index=True)
    ext = shapely.polygons(shapely.get_exterior_ring(parts))
    t = SIMPLIFY if tol is None else np.asarray(tol)[idx]
    simp = shapely.simplify(ext, t, preserve_topology=True)
    simp = shapely.make_valid(simp)
    # make_valid may return collections: keep the largest polygon of each
    out, src = [], []
    for g, i in zip(simp, idx):
        if g is None or g.is_empty:
            continue
        if g.geom_type != 'Polygon':
            polys = [p for p in getattr(g, 'geoms', []) if p.geom_type == 'Polygon']
            if not polys:
                continue
            g = max(polys, key=lambda p: p.area)
        c = np.asarray(g.exterior.coords)[:-1]
        c = drop_collinear(c)
        if len(c) < 3:
            continue
        a = shoelace(c)
        if a > 0:          # (x, z) shoelace > 0 == clockwise seen from above -> reverse
            c = c[::-1]
        out.append(c)
        src.append(i)
    return out, np.array(src)


def shoelace(c):
    x, z = c[:, 0], c[:, 1]
    return 0.5 * float(np.sum(x * np.roll(z, -1) - np.roll(x, -1) * z))


def drop_collinear(c, eps=0.05):
    """Removes vertices whose distance to the chord of their neighbours is < eps (m) and duplicates."""
    changed = True
    while changed and len(c) > 3:
        changed = False
        p, q = np.roll(c, 1, 0), np.roll(c, -1, 0)
        d = q - p
        L = np.hypot(d[:, 0], d[:, 1])
        cross = np.abs(d[:, 0] * (c[:, 1] - p[:, 1]) - d[:, 1] * (c[:, 0] - p[:, 0])) / np.maximum(L, 1e-9)
        dup = np.hypot(*(c - p).T) < 1e-3
        kill = (cross < eps) | dup
        if kill.any() and (~kill).sum() >= 3:
            # remove every other flagged vertex per pass (neighbours of a removed one change)
            k = np.nonzero(kill)[0]
            k = k[::2] if len(k) > 1 else k
            keep = np.ones(len(c), bool)
            keep[k] = False
            c = c[keep]
            changed = True
    return c


# ----------------------------------------------------------------------------------------------
def select(recs, rings, src):
    """Chooses which footprints to keep (mandatory + budgeted optional)."""
    n = len(rings)
    rid = src
    area = np.array([-shoelace(r) for r in rings])
    h = recs['height'][rid]
    mand = recs['mand'][rid]
    named = np.array([bool(v) for v in recs['name'][rid]])
    is_part = recs['part'][rid]
    ok = area >= np.where(is_part, MIN_PART_AREA, MIN_AREA)
    cx = np.array([r[:, 0].mean() for r in rings])
    cz = np.array([r[:, 1].mean() for r in rings])
    wb = WORLD_BOUNDS
    ok &= (cx >= wb['minX']) & (cx <= wb['maxX']) & (cz >= wb['minZ']) & (cz <= wb['maxZ'])
    big = (h >= 12) | (area >= 350) | (named & (area >= 60)) | is_part
    keep = ok & (mand | big)
    rest = np.nonzero(ok & ~keep)[0]
    budget = MAX_BUILDINGS - keep.sum()
    log(f'mandatory {int((ok & mand).sum())}, big/tall/named elsewhere {int((ok & big & ~mand).sum())}, '
        f'optional small {len(rest)}, budget left {budget}')
    if budget > 0 and len(rest):
        # denser near the San Francisco core: weight by distance to HI_BOUNDS
        hb = HI_BOUNDS
        dx = np.maximum(0, np.maximum(hb['minX'] - cx[rest], cx[rest] - hb['maxX']))
        dz = np.maximum(0, np.maximum(hb['minZ'] - cz[rest], cz[rest] - hb['maxZ']))
        d = np.hypot(dx, dz)
        w = np.clip(1.0 - d / 30000.0, 0.25, 1.0) * np.clip(area[rest] / 150.0, 0.5, 1.5)
        gid = recs['gid'][rid[rest]]
        r = hash01(np.array([fnv1a32(g) for g in gid], dtype=np.uint64), 7)
        # choose the threshold t so that sum(r < t*w) == budget
        score = r / w
        order = np.argsort(score)
        take = rest[order[:budget]]
        keep[take] = True
    return keep


# ----------------------------------------------------------------------------------------------
def roof_colours(rings):
    """Median imagery colour inside each footprint (hi imagery inside HI_BOUNDS, base elsewhere)."""
    from PIL import Image
    from affine import Affine
    from rasterio import features
    import shapely
    meta = json.loads((PUBLIC_DATA / 'imagery.json').read_text())['images']
    n = len(rings)
    out = np.zeros((n, 3), np.float32)
    got = np.zeros(n, bool)
    cx = np.array([r[:, 0].mean() for r in rings])
    cz = np.array([r[:, 1].mean() for r in rings])
    for which in ('hi', 'base'):
        m = meta[which]
        g = Grid(m['bounds'], m['width'], m['height'])
        img = np.asarray(Image.open(PUBLIC_DATA / m['file']).convert('RGB'))
        b = g.bounds
        inside = (~got) & (cx > b['minX'] + 30) & (cx < b['maxX'] - 30) & (cz > b['minZ'] + 30) & (cz < b['maxZ'] - 30)
        idx = np.nonzero(inside)[0]
        if not len(idx):
            continue
        polys = [shapely.Polygon(rings[i]) for i in idx]
        tr = Affine(g.px, 0, b['minX'], 0, g.pz, b['minZ'])
        lab = features.rasterize(((p, k + 1) for k, p in enumerate(polys)), out_shape=(g.height, g.width),
                                 transform=tr, fill=0, dtype='int32', all_touched=False)
        flat = lab.ravel()
        sel = np.nonzero(flat)[0]
        labs = flat[sel] - 1
        pix = img.reshape(-1, 3)[sel].astype(np.float32)
        # per-label median via lexsort on (value, label) per channel
        counts = np.bincount(labs, minlength=len(idx))
        order0 = np.argsort(labs, kind='stable')
        starts = np.concatenate([[0], np.cumsum(counts)[:-1]])
        med = np.zeros((len(idx), 3), np.float32)
        for ch in range(3):
            o = np.lexsort((pix[:, ch], labs))
            vals = pix[o, ch]
            mid = starts + np.maximum(counts - 1, 0) // 2
            med[:, ch] = np.where(counts > 0, vals[np.minimum(mid, len(vals) - 1)], np.nan)
        # tiny footprints (no pixel centre inside): bilinear sample at the centroid
        small = counts == 0
        if small.any():
            c, r = g.to_pixel(cx[idx[small]], cz[idx[small]])
            med[small] = bilinear(img, c - 0.5, r - 0.5)
        out[idx] = med
        got[idx] = True
        log(f'roof colours from imagery-{which}: {len(idx)} footprints, {int(small.sum())} via centroid sample')
    return grade_roofs(out)


def bilinear(img, c, r):
    H, W, _ = img.shape
    c = np.clip(c, 0, W - 1.001)
    r = np.clip(r, 0, H - 1.001)
    c0, r0 = np.floor(c).astype(int), np.floor(r).astype(int)
    fc, fr = (c - c0)[:, None], (r - r0)[:, None]
    f = img.astype(np.float32)
    return (f[r0, c0] * (1 - fc) * (1 - fr) + f[r0, c0 + 1] * fc * (1 - fr) +
            f[r0 + 1, c0] * (1 - fc) * fr + f[r0 + 1, c0 + 1] * fc * fr)


def grade_roofs(rgb):
    """Lift deep shadows, clamp saturation, pull greens (trees over small roofs) towards grey."""
    x = np.clip(rgb / 255.0, 0, 1)
    lum = x @ np.array([0.299, 0.587, 0.114], np.float32)
    mx, mn = x.max(1), x.min(1)
    sat = np.where(mx > 1e-6, (mx - mn) / np.maximum(mx, 1e-6), 0)
    green = (x[:, 1] > x[:, 0]) & (x[:, 1] > x[:, 2])
    smax = np.where(green, 0.10, 0.30)
    k = np.where(sat > smax, smax / np.maximum(sat, 1e-6), 1.0)[:, None]
    x = lum[:, None] + (x - lum[:, None]) * k
    # shadows: lift luminance to at least 0.30 with a soft curve, keep hue
    lum2 = x @ np.array([0.299, 0.587, 0.114], np.float32)
    target = np.where(lum2 < 0.42, 0.30 + (lum2 / 0.42) * 0.12, lum2)
    x = x * (target / np.maximum(lum2, 1e-4))[:, None]
    return np.clip(x * 255 + 0.5, 0, 255).astype(np.uint8)


# ----------------------------------------------------------------------------------------------
def shuffle_bytes(a):
    """Byte-plane shuffle of a numeric array (improves deflate on small integers)."""
    b = np.ascontiguousarray(a).view(np.uint8).reshape(-1, a.dtype.itemsize)
    return b.T.copy().tobytes()


def unshuffle_bytes(buf, dtype, n):
    dt = np.dtype(dtype)
    b = np.frombuffer(buf, np.uint8, n * dt.itemsize).reshape(dt.itemsize, n)
    return b.T.copy().view(dt).reshape(n)


def morton_order(x, z, cell=64.0):
    """Spatial sort key (Z-order curve on a `cell` m grid)."""
    ix = ((x - WORLD_BOUNDS['minX']) / cell).astype(np.int64).clip(0, 65535)
    iz = ((z - WORLD_BOUNDS['minZ']) / cell).astype(np.int64).clip(0, 65535)

    def spread(v):
        v = (v | (v << 8)) & 0x00FF00FF
        v = (v | (v << 4)) & 0x0F0F0F0F
        v = (v | (v << 2)) & 0x33333333
        v = (v | (v << 1)) & 0x55555555
        return v
    return np.argsort(spread(ix) | (spread(iz) << 1), kind='stable')


def write_bin(path, rings, height, minh, kind, roof, ids, names):
    """Binary layout (little-endian). Header 32 bytes, uncompressed:
         magic 'SFBL', u32 version, u32 count N, u32 vertexCount V, u32 nameCount K,
         u32 rawPayloadBytes, u32 zlibPayloadBytes, u32 flags (1 = zlib)
       Payload (zlib), each array byte-plane shuffled (all bytes 0 of every element, then bytes 1, ...):
         f32[4]  bounds minX, maxX, minZ, maxZ (m)
         i32[N]  cx delta-coded in 0.1 m (running sum = centroid x / 0.1)
         i32[N]  cz delta-coded in 0.1 m
         u16[N]  vertex count of the outer ring (no closing duplicate)
         u16[N]  height above ground, 0.1 m
         u16[N]  minHeight above ground, 0.1 m
         u8[N]   kind
         u8[3N]  roof RGB (sRGB), interleaved
         u32[N]  id (FNV-1a hash of the Overture GERS id)
         i16[V]  vertex x offset from the (quantised) centroid, 0.1 m
         i16[V]  vertex z offset from the (quantised) centroid, 0.1 m
         u32[K]  building index of each name
         u32     byte length L of the names JSON, then L bytes UTF-8 JSON array of K strings
    """
    N = len(rings)
    lengths = np.array([len(r) for r in rings], np.uint16)
    cxq = np.array([np.round(r[:, 0].mean() / Q) for r in rings], np.int64)
    czq = np.array([np.round(r[:, 1].mean() / Q) for r in rings], np.int64)
    allv = np.concatenate(rings)
    vq = np.round(allv / Q).astype(np.int64)
    rep = np.repeat(np.arange(N), lengths)
    dx = vq[:, 0] - cxq[rep]
    dz = vq[:, 1] - czq[rep]
    assert np.abs(dx).max() < 32767 and np.abs(dz).max() < 32767, 'footprint too large for i16 offsets'
    xs = vq[:, 0] * Q
    zs = vq[:, 1] * Q
    bounds = np.array([xs.min(), xs.max(), zs.min(), zs.max()], np.float32)
    dcx = np.diff(cxq, prepend=0).astype(np.int32)
    dcz = np.diff(czq, prepend=0).astype(np.int32)
    hq = np.clip(np.round(height / Q), 0, 65535).astype(np.uint16)
    mq = np.clip(np.round(minh / Q), 0, 65535).astype(np.uint16)
    name_idx = np.array(sorted(names), np.uint32)
    name_json = json.dumps([names[i] for i in name_idx.tolist()], ensure_ascii=False).encode()
    parts = [bounds.tobytes(), shuffle_bytes(dcx), shuffle_bytes(dcz), shuffle_bytes(lengths), shuffle_bytes(hq),
             shuffle_bytes(mq), kind.astype(np.uint8).tobytes(), roof.astype(np.uint8).reshape(-1).tobytes(),
             shuffle_bytes(ids.astype(np.uint32)), shuffle_bytes(dx.astype(np.int16)), shuffle_bytes(dz.astype(np.int16)),
             shuffle_bytes(name_idx), struct.pack('<I', len(name_json)), name_json]
    raw = b''.join(parts)
    comp = zlib.compress(raw, 9)
    header = MAGIC + struct.pack('<7I', VERSION, N, len(allv), len(name_idx), len(raw), len(comp), 1)
    data = header + comp
    Path(path).write_bytes(data)
    return len(data), len(raw)


def read_buildings_bin(path):
    """Python reader (tests / quick-looks) mirroring src/data/buildings.js."""
    data = Path(path).read_bytes()
    assert data[:4] == MAGIC
    version, N, V, K, rawn, compn, flags = struct.unpack('<7I', data[4:32])
    raw = zlib.decompress(data[32:32 + compn])
    assert len(raw) == rawn
    o = 0

    def take(dtype, n, shuffled=True):
        nonlocal o
        dt = np.dtype(dtype)
        nb = dt.itemsize * n
        buf = raw[o:o + nb]
        o += nb
        return unshuffle_bytes(buf, dt, n) if shuffled else np.frombuffer(buf, dt, n).copy()
    bounds = take('<f4', 4, False)
    cxq = np.cumsum(take('<i4', N).astype(np.int64))
    czq = np.cumsum(take('<i4', N).astype(np.int64))
    length = take('<u2', N)
    height = take('<u2', N) * Q
    minh = take('<u2', N) * Q
    kind = take('u1', N, False)
    roof = take('u1', 3 * N, False).reshape(N, 3)
    ids = take('<u4', N)
    dx = take('<i2', V)
    dz = take('<i2', V)
    name_idx = take('<u4', K)
    L = struct.unpack('<I', raw[o:o + 4])[0]
    o += 4
    names = json.loads(raw[o:o + L].decode())
    start = np.concatenate([[0], np.cumsum(length.astype(np.int64))[:-1]]).astype(np.uint32)
    rep = np.repeat(np.arange(N), length)
    xs = ((cxq[rep] + dx) * Q).astype(np.float32)
    zs = ((czq[rep] + dz) * Q).astype(np.float32)
    return dict(count=N, cx=(cxq * Q).astype(np.float32), cz=(czq * Q).astype(np.float32),
                height=height.astype(np.float32), minHeight=minh.astype(np.float32), start=start,
                length=length, xs=xs, zs=zs, kind=kind, roof=roof, id=ids, bounds=bounds,
                names=dict(zip(name_idx.tolist(), names)))


# ----------------------------------------------------------------------------------------------
def stage1(force=False):
    """Records -> cleaned rings -> selection (cached: the slow part)."""
    import pickle
    path = CACHE / 'buildings_stage1.pkl'
    if path.exists() and not force:
        return pickle.loads(path.read_bytes())
    areas = area_polys(None)
    B, P = load()
    recs = build_records(B, P, areas)
    rings, src = clean_rings(recs['geom'], np.where(recs['mand'], SIMPLIFY, SIMPLIFY_FAR))
    log(f'{len(rings)} cleaned footprints')
    keep = select(recs, rings, src)
    rings = [r for r, k in zip(rings, keep) if k]
    rid = src[keep]
    # spatial order (compressibility + locality for consumers)
    cx = np.array([r[:, 0].mean() for r in rings])
    cz = np.array([r[:, 1].mean() for r in rings])
    order = morton_order(cx, cz)
    rings = [rings[i] for i in order]
    rid = rid[order]
    out = dict(rings=rings, height=recs['height'][rid], minh=recs['minh'][rid], kind=recs['kind'][rid],
               name=recs['name'][rid], gid=recs['gid'][rid], in_sf=recs['in_sf'][rid],
               parent=recs['src'][rid])
    path.write_bytes(pickle.dumps(out, protocol=pickle.HIGHEST_PROTOCOL))
    return out


def main():
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument('--force', action='store_true', help='recompute selection (else cached)')
    args = ap.parse_args()
    st = stage1(args.force)
    rings = st['rings']
    height, minh, kind = st['height'], st['minh'], st['kind']
    names = {i: nm for i, nm in enumerate(st['name']) if nm}
    ids = np.array([fnv1a32(g) for g in st['gid']], np.uint32)
    roof = roof_colours(rings)
    nbytes, raw = write_bin(PUBLIC_DATA / 'buildings.bin', rings, height, minh, kind, roof, ids, names)
    V = sum(len(r) for r in rings)
    log(f'buildings.bin: {len(rings)} footprints, {V} vertices, {nbytes/1e6:.2f} MB (raw {raw/1e6:.2f} MB)')
    assert nbytes <= MAX_BYTES, 'over the size budget'
    # stats
    in_sf = st['in_sf']
    tallest, seen = [], set()
    for i in np.argsort(-height):
        key = st['parent'][i]          # one entry per Overture building (parts share the parent)
        if key in seen:
            continue
        seen.add(key)
        tallest.append({'name': names.get(int(i)), 'height': round(float(height[i]), 1),
                        'minHeight': round(float(minh[i]), 1),
                        'x': round(float(rings[i][:, 0].mean()), 1), 'z': round(float(rings[i][:, 1].mean()), 1)})
        if len(tallest) == 20:
            break
    for t in tallest:
        log(f"  {t['height']:6.1f} m  {t['name']}  ({t['x']}, {t['z']})")
    kinds = {k: int((kind == v).sum()) for k, v in KIND.items()}
    stats = {
        'format': 'sf-flight-sim buildings v1 (see src/data/buildings.js)',
        'count': len(rings), 'vertexCount': int(V), 'bytes': nbytes,
        'inSanFrancisco': int(in_sf.sum()),
        'kinds': kinds,
        'heightPercentiles': {str(p): round(float(np.percentile(height, p)), 1) for p in (5, 25, 50, 75, 95, 99)},
        'sfHeightPercentiles': {str(p): round(float(np.percentile(height[in_sf], p)), 1) for p in (5, 25, 50, 75, 95)},
        'named': len(names),
        'tallest': tallest,
        'winding': 'outer rings counter-clockwise seen from above (x east, z south): signed area '
                   'sum(x_i*z_(i+1) - x_(i+1)*z_i)/2 < 0; outward wall normal of edge i->i+1 = '
                   'normalize(-(z_(i+1)-z_i), 0, x_(i+1)-x_i)',
        'kindCodes': KIND,
        'source': 'Overture Maps Foundation buildings theme release ' + __import__('common').OVERTURE_RELEASE +
                  ' (ODbL; (c) OpenStreetMap contributors, Microsoft ML Buildings (ODbL), Esri Community Maps and others)',
        'roofColourSource': 'Contains modified Copernicus Sentinel data 2025 (imagery-hi/base)',
    }
    write_json(PUBLIC_DATA / 'buildings.json', stats)


if __name__ == '__main__':
    main()
