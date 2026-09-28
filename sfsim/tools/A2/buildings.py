"""Stage B1: Overture buildings (+ building parts) -> cleaned local-frame footprints with attributes.

  python3 tools/A2/buildings.py           -> $A2_WORK/stage/buildings.parquet

Every output row is one renderable volume ("block"): a polygon (outer ring + holes, local x,z metres,
outer ring counter-clockwise seen from above) with base/eave/top heights (m MSL), roof shape, class,
facade style, colours and flags (see common.py enums). Heights come from Overture/OSM here and are
replaced by LiDAR measurements in lidar_buildings.py where A1's rasters exist.
"""
import os, sys, time, zlib
import numpy as np, pyarrow as pa, pyarrow.parquet as pq, pyarrow.compute as pc, shapely
sys.path.insert(0, os.path.dirname(__file__))
from common import *
from zones import in_zone
from dem import Terrarium

C = {n: i for i, n in enumerate(BUILDING_CLASSES)}
R = {n: i for i, n in enumerate(ROOF_SHAPES)}
S = {n: i for i, n in enumerate(FACADE_STYLES)}
CLASS_MAP = {
    'house': 'house', 'detached': 'house', 'semidetached_house': 'house', 'terrace': 'house', 'bungalow': 'house', 'cabin': 'house',
    'static_caravan': 'house', 'hut': 'outbuilding', 'houseboat': 'houseboat', 'apartments': 'apartments', 'residential': 'apartments',
    'dormitory': 'apartments', 'commercial': 'commercial', 'kiosk': 'commercial', 'retail': 'retail', 'supermarket': 'retail',
    'office': 'office', 'hotel': 'hotel', 'industrial': 'industrial', 'factory': 'industrial', 'manufacture': 'industrial',
    'warehouse': 'warehouse', 'civic': 'civic', 'government': 'civic', 'public': 'civic', 'library': 'civic', 'post_office': 'civic',
    'fire_station': 'civic', 'school': 'education', 'university': 'education', 'college': 'education', 'kindergarten': 'education',
    'church': 'religious', 'chapel': 'religious', 'cathedral': 'religious', 'mosque': 'religious', 'temple': 'religious',
    'synagogue': 'religious', 'monastery': 'religious', 'religious': 'religious', 'hospital': 'medical', 'clinic': 'medical',
    'train_station': 'transportation', 'transportation': 'transportation', 'bridge_structure': 'transportation', 'hangar': 'hangar',
    'parking': 'parking', 'garage': 'garage', 'garages': 'garage', 'carport': 'roof', 'shed': 'outbuilding',
    'allotment_house': 'outbuilding', 'shelter': 'outbuilding', 'toilets': 'outbuilding', 'guardhouse': 'outbuilding',
    'boathouse': 'outbuilding', 'roof': 'roof', 'stadium': 'entertainment', 'grandstand': 'entertainment',
    'sports_centre': 'entertainment', 'pavilion': 'entertainment', 'sports_hall': 'entertainment', 'bunker': 'military',
    'barn': 'agricultural', 'stable': 'agricultural', 'greenhouse': 'agricultural', 'farm_auxiliary': 'agricultural',
    'service': 'service', 'storage_tank': 'service', 'transformer_tower': 'service', 'water_tower': 'service',
}
SUBTYPE_MAP = {'residential': 'house', 'commercial': 'commercial', 'industrial': 'industrial', 'civic': 'civic', 'education': 'education',
               'religious': 'religious', 'medical': 'medical', 'transportation': 'transportation', 'entertainment': 'entertainment',
               'military': 'military', 'agricultural': 'agricultural', 'service': 'service', 'outbuilding': 'outbuilding'}
ROOF_MAP = {'flat': 'flat', 'gabled': 'gabled', 'hipped': 'hipped', 'pyramidal': 'pyramidal', 'dome': 'dome', 'skillion': 'skillion',
            'gambrel': 'gambrel', 'mansard': 'mansard', 'half_hipped': 'half_hipped', 'onion': 'onion', 'round': 'round',
            'saltbox': 'gabled', 'spherical': 'dome', 'conical': 'cone', 'quadruple_saltbox': 'hipped', 'crosspitched': 'hipped',
            'sawtooth': 'skillion', 'side_hipped': 'half_hipped', 'butterfly': 'flat', 'shed': 'skillion'}
DEFAULT_H = {'house': 7.5, 'apartments': 12, 'commercial': 7, 'retail': 7, 'office': 16, 'hotel': 20, 'industrial': 9, 'warehouse': 10,
             'civic': 10, 'education': 9, 'religious': 14, 'medical': 15, 'transportation': 10, 'hangar': 16, 'parking': 12, 'garage': 3,
             'outbuilding': 2.8, 'roof': 5, 'entertainment': 12, 'military': 5, 'agricultural': 5, 'service': 5, 'houseboat': 4}

PAL_WALL = {
    'victorian': [(222, 214, 196), (178, 196, 212), (232, 222, 168), (170, 190, 160), (212, 172, 160), (240, 239, 232), (150, 162, 174),
                  (196, 128, 96), (112, 132, 154), (226, 206, 160), (236, 226, 208), (140, 170, 150)],
    'stucco': [(238, 234, 222), (232, 222, 198), (228, 208, 182), (216, 198, 172), (222, 202, 192), (204, 218, 212), (198, 212, 228),
               (240, 228, 202), (208, 194, 172), (234, 230, 226), (224, 214, 206)],
    'glass_tower': [(122, 142, 156), (104, 122, 134), (142, 156, 166), (92, 112, 124), (160, 170, 176), (130, 150, 150)],
    'masonry_office': [(196, 186, 170), (172, 162, 152), (206, 196, 180), (152, 142, 132), (188, 172, 152), (166, 112, 92), (214, 208, 196)],
    'modern_midrise': [(214, 212, 206), (182, 182, 180), (152, 152, 152), (204, 192, 180), (122, 126, 132), (224, 218, 208), (170, 110, 90)],
    'brick_warehouse': [(152, 92, 72), (172, 106, 82), (132, 82, 66), (192, 172, 152), (160, 120, 96)],
    'industrial_shed': [(182, 186, 186), (202, 202, 196), (152, 162, 166), (172, 166, 152), (140, 150, 160)],
    'civic_classical': [(226, 222, 208), (212, 206, 196), (192, 186, 176)],
    'suburban_house': [(236, 230, 216), (216, 200, 176), (196, 180, 160), (176, 186, 190), (160, 150, 136), (222, 214, 196), (190, 170, 150)],
    'apartment_block': [(226, 220, 206), (206, 196, 180), (186, 176, 166), (216, 206, 196), (170, 160, 150), (200, 205, 210)],
    'mixed_use': [(206, 190, 170), (180, 150, 130), (220, 210, 196), (160, 120, 100), (196, 196, 190)],
    'airport': [(212, 214, 216), (190, 194, 198), (170, 176, 182)],
    'church': [(224, 216, 200), (200, 190, 176), (176, 120, 100)],
    'institutional': [(210, 204, 192), (192, 180, 164), (176, 150, 130)],
    'parking_garage': [(182, 180, 176), (160, 158, 154)],
    'houseboat': [(232, 230, 222), (180, 196, 206), (206, 186, 156), (150, 170, 160)],
    'military_historic': [(236, 232, 220), (226, 216, 196), (170, 96, 76)],
    'generic': [(206, 200, 190), (190, 184, 174), (176, 170, 164), (222, 216, 206)],
}
PAL_ROOF_FLAT = [(168, 168, 164), (192, 192, 188), (142, 142, 140), (208, 208, 204), (122, 120, 118), (180, 176, 168)]
PAL_ROOF_PITCH = [(92, 92, 98), (112, 102, 96), (132, 122, 112), (78, 78, 84), (150, 92, 66), (170, 104, 76)]
PAL_ROOF_TILE = [(170, 92, 64), (182, 110, 80), (158, 84, 60)]


def hexrgb(s):
    try:
        s = s.strip().lstrip('#')
        if len(s) == 3: s = ''.join(c * 2 for c in s)
        return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16))
    except Exception:
        return None


def to_local(g):
    return shapely.transform(g, lambda c: np.column_stack(lonlat_to_local(c[:, 0], c[:, 1])))


def clean(geoms, tol=0.3, min_area=3.0, min_width=1.0):
    """-> (polygons, source index). Explodes multipart, repairs, simplifies, drops slivers, orients."""
    g, idx = shapely.get_parts(geoms, return_index=True)
    bad = ~shapely.is_valid(g)
    if bad.any():
        g = g.copy(); g[bad] = shapely.make_valid(g[bad])
        g, i2 = shapely.get_parts(g, return_index=True); idx = idx[i2]
    keep = shapely.get_type_id(g) == 3
    g, idx = g[keep], idx[keep]
    g = shapely.simplify(g, tol, preserve_topology=True)
    g = shapely.remove_repeated_points(g, 0.05)
    ok = ~shapely.is_empty(g) & (shapely.get_type_id(g) == 3)
    g, idx = g[ok], idx[ok]
    bad = ~shapely.is_valid(g)
    if bad.any():
        g = g.copy(); g[bad] = shapely.make_valid(g[bad])
        g, i2 = shapely.get_parts(g, return_index=True); idx = idx[i2]
        keep = shapely.get_type_id(g) == 3; g, idx = g[keep], idx[keep]
    area = shapely.area(g)
    w, l, ang = obb(g)
    keep = (area >= min_area) & (w >= min_width)
    g, idx = g[keep], idx[keep]
    g = shapely.orient_polygons(g, exterior_cw=True)  # cw in (x,z) == ccw seen from above (north-up)
    return g, idx


def obb(g):
    """Oriented bounding box: (short side, long side, angle of long side in radians in [0, pi), (x,z) plane)."""
    env = shapely.oriented_envelope(g)
    c, gi = shapely.get_coordinates(shapely.get_exterior_ring(env), return_index=True)
    n = len(g)
    start = np.searchsorted(gi, np.arange(n))
    cnt = np.bincount(gi, minlength=n)
    w = np.zeros(n); l = np.zeros(n); a = np.zeros(n)
    ok = cnt >= 4
    s = start[ok]
    d1 = c[s + 1] - c[s]; d2 = c[s + 2] - c[s + 1]
    l1 = np.hypot(d1[:, 0], d1[:, 1]); l2 = np.hypot(d2[:, 0], d2[:, 1])
    long1 = l1 >= l2
    w[ok] = np.where(long1, l2, l1); l[ok] = np.where(long1, l1, l2)
    dl = np.where(long1[:, None], d1, d2)
    a[ok] = np.mod(np.arctan2(dl[:, 1], dl[:, 0]), np.pi)
    return w, l, a


def party_walls(g, owner_group):
    """Per exterior-ring vertex flags: bit0 = edge (v -> v+1) is shared with another building (row houses)."""
    tree = shapely.STRtree(g)
    ring = shapely.get_exterior_ring(g)
    c, gi = shapely.get_coordinates(ring, return_index=True)
    # edges: consecutive coords within the same ring (last coord == first coord, so edges = cnt-1)
    same = gi[1:] == gi[:-1]
    e0 = np.nonzero(same)[0]
    a = c[e0]; b = c[e0 + 1]; eg = gi[e0]
    elen = np.hypot(*(b - a).T)
    pts = []
    for t in (0.2, 0.5, 0.8):
        pts.append(a + (b - a) * t)
    P = np.concatenate(pts); PE = np.tile(np.arange(len(e0)), 3)
    hits = np.zeros(len(e0), np.int32)
    CH = 2_000_000
    for s in range(0, len(P), CH):
        pp = shapely.points(P[s:s + CH])
        pi, gj = tree.query(pp, predicate='dwithin', distance=0.35)
        e = PE[s + pi]
        other = owner_group[gj] != owner_group[eg[e]]
        # count each (sample point) once
        uniq = np.unique((s + pi)[other])
        np.add.at(hits, PE[uniq], 1)
    shared = (hits >= 2) & (elen >= 1.5)
    flags = np.zeros(len(c), np.uint8)
    flags[e0[shared]] = 1
    # split per geometry (drop the closing duplicate vertex)
    n = len(g)
    start = np.searchsorted(gi, np.arange(n)); cnt = np.bincount(gi, minlength=n)
    out = [flags[start[k]:start[k] + cnt[k] - 1] for k in range(n)]
    attached = np.array([f.any() for f in out])
    return out, attached


def main():
    t0 = time.time()
    cols = ['id', 'names', 'height', 'min_height', 'num_floors', 'class', 'subtype', 'roof_shape', 'roof_height', 'roof_color',
            'facade_color', 'facade_material', 'roof_material', 'has_parts', 'is_underground', 'geometry']
    B = pq.read_table(f'{WORK}/overture/building.parquet', columns=cols)
    B = B.filter(pc.invert(pc.fill_null(B.column('is_underground'), False)))
    P = pq.read_table(f'{WORK}/overture/building_part.parquet', columns=[c for c in cols if c not in ('has_parts', 'class', 'subtype')] + ['building_id'])
    P = P.filter(pc.invert(pc.fill_null(P.column('is_underground'), False)))
    print('overture', B.num_rows, 'buildings', P.num_rows, 'parts', flush=True)

    def col(T, n, fill=None):
        a = T.column(n)
        return a.to_numpy(zero_copy_only=False) if fill is None else pc.fill_null(a, fill).to_numpy(zero_copy_only=False)

    gB, iB = clean(to_local(shapely.from_wkb(col(B, 'geometry'))))
    gP, iP = clean(to_local(shapely.from_wkb(col(P, 'geometry'))), min_area=1.0, min_width=0.5)
    print('cleaned', len(gB), 'outline polys', len(gP), 'part polys', f'{time.time()-t0:.0f}s', flush=True)

    # ---- parts: which outlines are replaced by their parts ----
    bid = col(B, 'id'); pbid = col(P, 'building_id')
    id2row = {s: k for k, s in enumerate(bid)}
    p_parent_row = np.array([id2row.get(s, -1) for s in pbid[iP]])
    has_parts = col(B, 'has_parts', False)[iB]
    outline_only = np.zeros(len(gB), bool)
    parts_by_row = {}
    for k, r in enumerate(p_parent_row):
        if r >= 0: parts_by_row.setdefault(r, []).append(k)
    # outline polygon index for each Overture row (first polygon of that row)
    first_poly = {}
    for k, r in enumerate(iB):
        first_poly.setdefault(r, k)
    part_parent_poly = np.full(len(gP), -1)
    for r, ks in parts_by_row.items():
        if r not in first_poly: continue
        k0 = first_poly[r]
        polys = [k for k in range(k0, len(iB)) if iB[k] == r] if False else [k0]
        u = shapely.union_all(gP[ks])
        cover = shapely.area(shapely.intersection(u, gB[k0])) / max(shapely.area(gB[k0]), 1e-6)
        if cover >= 0.75: outline_only[k0] = True
        part_parent_poly[ks] = k0
    print('outlines replaced by parts', int(outline_only.sum()), flush=True)

    # ---- merge into one list of blocks ----
    geoms = np.concatenate([gB, gP])
    nB, n = len(gB), len(gB) + len(gP)
    src_row = np.concatenate([iB, iP])
    is_part = np.zeros(n, bool); is_part[nB:] = True
    parent = np.full(n, -1); parent[nB:] = part_parent_poly
    def attr(name, fill=None):
        a = col(B, name, fill) if name in B.schema.names else np.full(B.num_rows, fill, object)
        b = col(P, name, fill) if name in P.schema.names else np.full(P.num_rows, fill, object)
        return np.concatenate([a[iB], b[iP]])
    oid = attr('id')
    height = np.array(attr('height', np.nan), dtype=np.float64)
    min_h = np.array(attr('min_height', 0.0), dtype=np.float64)
    floors = np.array(attr('num_floors', 0), dtype=np.int64)
    roof_h = np.array(attr('roof_height', np.nan), dtype=np.float64)
    ocls = attr('class'); osub = attr('subtype'); oroof = attr('roof_shape')
    oroofc = attr('roof_color'); ofacc = attr('facade_color'); ofmat = attr('facade_material'); ormat = attr('roof_material')
    names = np.concatenate([np.array([ (d or {}).get('primary') if d else None for d in B.column('names').to_pylist()], object)[iB],
                            np.array([ (d or {}).get('primary') if d else None for d in P.column('names').to_pylist()], object)[iP]])
    # parts inherit class/subtype/name from parent
    for k in range(nB, n):
        pp = parent[k]
        if pp >= 0:
            if ocls[k] is None: ocls[k] = ocls[pp]
            if osub[k] is None: osub[k] = osub[pp]
    hsh = np.array([zlib.crc32(s.encode()) for s in oid], dtype=np.uint64)
    # multipolygon siblings get distinct hashes too
    hsh = (hsh + np.arange(n, dtype=np.uint64) * 0) & 0xffffffff

    area = shapely.area(geoms)
    wid, lng, ang = obb(geoms)
    rp = shapely.point_on_surface(geoms)
    cx, cz = shapely.get_x(rp), shapely.get_y(rp)

    # ---- ground (phase 1: Terrarium z15; lidar_buildings.py refines with the 0.5 m DTM) ----
    dem = Terrarium()
    c, gi = shapely.get_coordinates(shapely.get_exterior_ring(geoms), return_index=True)
    hv = dem.sample(c[:, 0], c[:, 1])
    gmin = np.full(n, np.inf); np.minimum.at(gmin, gi, hv)
    gmid = dem.sample(cx, cz)
    gmin = np.minimum(gmin, gmid)

    # ---- class ----
    cls = np.zeros(n, np.uint8)
    for k in range(n):
        m = CLASS_MAP.get(ocls[k]) or SUBTYPE_MAP.get(osub[k])
        if m: cls[k] = C[m]
    zone = {z: in_zone(z, cx, cz) for z in ('downtown', 'oakland_dt', 'victorian', 'chinatown', 'industrial', 'missionbay', 'marina', 'presidio', 'treasure', 'sfo', 'sf')}
    # lower detail outside San Francisco: coarser simplification, drop tiny sheds
    outside = ~zone['sf']
    geoms[outside] = shapely.orient_polygons(shapely.simplify(geoms[outside], 0.8, preserve_topology=True), exterior_cw=True)
    keep = ~(outside & (area < 30) & ~is_part)
    keep &= ~shapely.is_empty(geoms) & shapely.is_valid(geoms) & (shapely.get_type_id(geoms) == 3)
    known_h = np.isfinite(height) & (height > 0.5)
    unk = cls == 0
    # heuristics for unclassified buildings
    rel = np.where(known_h, height, np.nan)
    cls[unk & (area < 18)] = C['outbuilding']
    cls[unk & (area >= 18) & (area < 45) & ~(rel > 6)] = C['garage']
    res_like = unk & (area >= 45) & (area < 400) & ~(rel > 16)
    cls[res_like] = C['house']
    apt = unk & (area >= 150) & (rel > 12) & ~zone['downtown'] & ~zone['industrial']
    cls[apt] = C['apartments']
    cls[unk & (cls == 0) & zone['downtown'] & (rel > 25)] = C['office']
    cls[unk & (cls == 0) & (zone['industrial'] | zone['sfo']) & (area > 800)] = C['warehouse']
    cls[unk & (cls == 0) & (area > 4000) & ~(rel > 25)] = C['warehouse']
    cls[unk & (cls == 0) & zone['sfo']] = C['transportation']
    cls[unk & (cls == 0) & (area >= 400) & ~(rel > 25)] = C['commercial']
    cls[unk & (cls == 0) & (rel > 25)] = C['apartments']
    cls[(cls == 0)] = C['commercial']

    # ---- heights ----
    flags = np.zeros(n, np.uint8)
    top_rel = np.where(known_h, height, np.nan)
    fl_ok = ~known_h & (floors > 0)
    top_rel[fl_ok] = floors[fl_ok] * 3.2 + 1.0
    est = ~np.isfinite(top_rel)
    dh = np.array([DEFAULT_H.get(BUILDING_CLASSES[c_], 8) for c_ in cls], dtype=np.float64)
    # size-aware defaults
    dh = np.where((cls == C['house']) & (area < 70), 6.0, dh)
    dh = np.where((cls == C['house']) & ~zone['sf'], 6.5, dh)
    dh = np.where((cls == C['warehouse']) & (area > 10000), 12.0, dh)
    top_rel[est] = dh[est]
    flags[est] |= BF_ESTIMATED
    min_h = np.nan_to_num(min_h, nan=0.0)
    # parts without height: inherit parent
    for k in range(nB, n):
        if est[k] and parent[k] >= 0 and np.isfinite(top_rel[parent[k]]):
            top_rel[k] = top_rel[parent[k]]
    roofcls = cls == C['roof']
    min_h[roofcls & (min_h <= 0)] = np.maximum(top_rel[roofcls & (min_h <= 0)] - 0.8, 0)
    min_h = np.minimum(min_h, np.maximum(top_rel - 0.5, 0))
    top_rel = np.maximum(top_rel, min_h + 0.5)
    levels = np.where(floors > 0, floors, np.maximum(1, np.round((top_rel - min_h) / 3.3))).astype(np.int64)

    # ---- roof shape ----
    roof = np.zeros(n, np.uint8)
    for k in range(n):
        if oroof[k] in ROOF_MAP: roof[k] = R[ROOF_MAP[oroof[k]]]
    no_roof = np.array([o is None for o in oroof])
    small_res = (cls == C['house']) | ((cls == C['garage']) & ~zone['sf']) | (cls == C['outbuilding']) & ~zone['sf']
    pitched = no_roof & small_res & ~zone['sf'] & (area < 450)
    rnd = (hsh % 100).astype(np.int64)
    roof[pitched & (rnd < 55)] = R['hipped']
    roof[pitched & (rnd >= 55)] = R['gabled']
    # Presidio / historic military: gabled tile roofs
    pres = no_roof & (zone['presidio'] | zone['treasure']) & (area < 3000) & (top_rel < 16) & ~roofcls
    roof[pres] = np.where(rnd[pres] < 70, R['gabled'], R['hipped'])
    roof_dir = ang.copy()
    rh = np.where(np.isfinite(roof_h), roof_h, np.clip(0.3 * wid, 1.0, 4.5))
    rh = np.where(roof == R['flat'], 0.0, rh)
    rh = np.where(roof == R['dome'], np.where(np.isfinite(roof_h), roof_h, np.clip(0.5 * wid, 1, 30)), rh)
    rh = np.minimum(rh, 0.6 * (top_rel - min_h))

    top = gmid + top_rel
    top = np.maximum(top, gmin + 1.0)
    base = np.where(min_h > 0.3, gmid + min_h, gmin)
    flags[min_h > 0.3] |= BF_ELEVATED
    eave = top - rh
    flags[is_part] |= BF_PART
    flags[:nB][outline_only] |= BF_OUTLINE

    # ---- facade style ----
    st = np.full(n, S['generic'], np.uint8)
    H = top - gmin
    in_sf = zone['sf']
    st[(cls == C['house']) & in_sf] = S['stucco']
    st[(cls == C['house']) & ~in_sf] = S['suburban_house']
    st[(cls == C['house']) & (zone['victorian'] | zone['chinatown'])] = S['victorian']
    st[(cls == C['house']) & zone['marina']] = np.where(rnd[(cls == C['house']) & zone['marina']] < 55, S['stucco'], S['victorian'])
    apts = cls == C['apartments']
    st[apts] = S['apartment_block']
    st[apts & (zone['victorian'] | zone['marina']) & (H < 14)] = S['victorian']
    st[apts & in_sf & ~(zone['victorian'] | zone['marina'] | zone['downtown'] | zone['industrial']) & (H < 12)] = S['stucco']
    st[apts & (zone['missionbay'] | zone['industrial'] | zone['downtown']) & (H >= 12)] = S['modern_midrise']
    comm = np.isin(cls, [C['commercial'], C['retail'], C['hotel']])
    st[comm] = S['mixed_use']
    st[comm & (area > 2500) & (H < 14)] = S['industrial_shed']
    tall = H >= 40
    off = (cls == C['office']) | (tall & (zone['downtown'] | zone['oakland_dt']))
    st[off] = np.where(rnd[off] < 50, S['glass_tower'], S['masonry_office'])
    st[off & (H >= 150)] = S['glass_tower']
    st[(cls == C['office']) & (H < 25)] = S['masonry_office']
    st[tall & ~off & np.isin(cls, [C['apartments'], C['hotel'], C['commercial']])] = np.where(rnd[tall & ~off & np.isin(cls, [C['apartments'], C['hotel'], C['commercial']])] < 60, S['modern_midrise'], S['masonry_office'])
    ind = np.isin(cls, [C['industrial'], C['warehouse']])
    st[ind] = np.where(zone['industrial'][ind] & (rnd[ind] < 45), S['brick_warehouse'], S['industrial_shed'])
    st[np.isin(cls, [C['civic']])] = S['civic_classical']
    st[cls == C['religious']] = S['church']
    st[np.isin(cls, [C['education'], C['medical']])] = S['institutional']
    st[np.isin(cls, [C['parking'], C['garage']]) & (H > 6)] = S['parking_garage']
    st[np.isin(cls, [C['hangar'], C['transportation']]) & zone['sfo']] = S['airport']
    st[cls == C['hangar']] = S['airport']
    st[cls == C['houseboat']] = S['houseboat']
    st[(zone['presidio'] | zone['treasure']) & (H < 16) & ~np.isin(cls, [C['house']])] = S['military_historic']
    st[np.isin(cls, [C['outbuilding'], C['garage'], C['roof'], C['service'], C['agricultural'], C['military']]) & (st == S['generic'])] = S['industrial_shed']
    fm = {'brick': S['brick_warehouse'], 'glass': S['glass_tower']}
    for k in np.nonzero(np.array([m in fm for m in ofmat]))[0]:
        if ofmat[k] == 'glass' or H[k] > 20: st[k] = fm[ofmat[k]]

    # ---- colours ----
    wall = np.zeros((n, 3), np.uint8); roofc = np.zeros((n, 3), np.uint8)
    for k in range(n):
        fc = hexrgb(ofacc[k]) if ofacc[k] else None
        pal = PAL_WALL[FACADE_STYLES[st[k]]]
        wall[k] = fc if fc else pal[int(hsh[k] >> 8) % len(pal)]
        rc = hexrgb(oroofc[k]) if oroofc[k] else None
        if rc: roofc[k] = rc
        elif zone['presidio'][k] or zone['treasure'][k] and roof[k] != 0: roofc[k] = PAL_ROOF_TILE[int(hsh[k] >> 12) % 3]
        elif roof[k] == 0: roofc[k] = PAL_ROOF_FLAT[int(hsh[k] >> 12) % len(PAL_ROOF_FLAT)]
        else: roofc[k] = PAL_ROOF_PITCH[int(hsh[k] >> 12) % len(PAL_ROOF_PITCH)]

    # ---- party walls (row houses) ----

    # drop removed rows (remap parent indices)
    keep &= ~((parent >= 0) & ~np.isin(parent, np.nonzero(keep)[0]))
    remap = np.full(n, -1); remap[keep] = np.arange(int(keep.sum()))
    parent = np.where(parent >= 0, remap[np.maximum(parent, 0)], -1)
    sel = np.nonzero(keep)[0]
    geoms, oid, names, parent, cls, st, roof, roof_dir, flags, levels = geoms[sel], oid[sel], names[sel], parent[sel], cls[sel], st[sel], roof[sel], roof_dir[sel], flags[sel], levels[sel]
    gmin, gmid, base, eave, top, wall, roofc, area, wid, lng, cx, cz = gmin[sel], gmid[sel], base[sel], eave[sel], top[sel], wall[sel], roofc[sel], area[sel], wid[sel], lng[sel], cx[sel], cz[sel]
    zone = {k: v[sel] for k, v in zone.items()}
    geoms = shapely.segmentize(geoms, 300.0)   # no edge longer than 300 m (int16 cm deltas in the tile format)
    group = np.where(parent >= 0, parent, np.arange(len(sel)))
    ef, attached = party_walls(geoms, group)
    flags[attached] |= BF_ATTACHED
    print('kept', len(sel), 'attached', int(attached.sum()), f'{time.time()-t0:.0f}s', flush=True)
    os.makedirs(f'{WORK}/stage', exist_ok=True)
    T = pa.table({
        'geom': pa.array(shapely.to_wkb(geoms), pa.binary()), 'oid': pa.array(oid.astype(str)), 'name': pa.array(names.tolist(), pa.string()),
        'parent': pa.array(parent, pa.int32()), 'cls': pa.array(cls), 'style': pa.array(st), 'roof': pa.array(roof),
        'roof_dir': pa.array(roof_dir.astype(np.float32)), 'flags': pa.array(flags), 'levels': pa.array(np.clip(levels, 0, 255).astype(np.uint8)),
        'ground': pa.array(gmin.astype(np.float32)), 'ground_mid': pa.array(gmid.astype(np.float32)), 'base': pa.array(base.astype(np.float32)),
        'eave': pa.array(eave.astype(np.float32)), 'top': pa.array(top.astype(np.float32)),
        'wall_rgb': pa.array(wall.tolist(), pa.list_(pa.uint8(), 3)), 'roof_rgb': pa.array(roofc.tolist(), pa.list_(pa.uint8(), 3)),
        'edge_flags': pa.array([f.tolist() for f in ef], pa.list_(pa.uint8())),
        'area': pa.array(area.astype(np.float32)), 'obb_w': pa.array(wid.astype(np.float32)), 'obb_l': pa.array(lng.astype(np.float32)),
        'cx': pa.array(cx.astype(np.float32)), 'cz': pa.array(cz.astype(np.float32)), 'in_sf': pa.array(zone['sf']),
    })
    pq.write_table(T, f'{WORK}/stage/buildings.parquet', compression='zstd')
    print('wrote', T.num_rows, 'blocks', f'{time.time()-t0:.0f}s', flush=True)


if __name__ == '__main__':
    main()
