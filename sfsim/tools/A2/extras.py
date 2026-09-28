"""Stage X: land-use / park / forest / pier / parking / sports polygons (clipped per tile) and street lights.

  python3 tools/A2/extras.py      -> $A2_WORK/stage/areas.parquet, lights.parquet, osm_trees.parquet
Requires stage/roads.parquet (lights follow the road polylines) and stage/buildings.parquet (no lights inside buildings).
"""
import os, sys, time, zlib
import numpy as np, pyarrow as pa, pyarrow.parquet as pq, shapely
sys.path.insert(0, os.path.dirname(__file__))
from common import *
from layers import AREA_CLASSES, ROAD_CLASSES, LIGHT_TYPES
import ground as G

AC = {n: i for i, n in enumerate(AREA_CLASSES)}
LU = {'park': 'park', 'recreation_ground': 'park', 'nature_reserve': 'park', 'village_green': 'grass', 'grass': 'grass', 'meadow': 'grass',
      'garden': 'garden', 'flowerbed': 'garden', 'allotments': 'garden', 'plant_nursery': 'garden', 'pitch': 'pitch', 'track': 'track',
      'playground': 'playground', 'fairway': 'golf', 'rough': 'golf', 'tee': 'golf', 'golf_course': 'golf', 'driving_range': 'golf',
      'green': 'golf_green', 'bunker': 'golf_bunker', 'water_hazard': 'water', 'cemetery': 'cemetery', 'grave_yard': 'cemetery',
      'marina': 'marina', 'plaza': 'plaza', 'pedestrian': 'plaza', 'stadium': 'stadium', 'school': 'school', 'university': 'school',
      'college': 'school', 'kindergarten': 'school', 'schoolyard': 'school', 'military': 'military', 'construction': 'construction',
      'brownfield': 'construction', 'dog_park': 'dog_park', 'farmland': 'farmland', 'railway': 'railway', 'zoo': 'zoo',
      'protected_landscape_seascape': None, 'species_management_area': None}
LAND = {'wood': 'forest', 'forest': 'forest', 'scrub': 'scrub', 'shrub': 'scrub', 'shrubbery': 'scrub', 'heath': 'scrub',
        'grassland': 'grass', 'grass': 'grass', 'beach': 'beach', 'sand': 'beach', 'wetland': 'wetland'}
SPORT = {'baseball': 'baseball', 'softball': 'baseball', 'tennis': 'tennis', 'pickleball': 'tennis', 'basketball': 'basketball',
         'soccer': 'soccer', 'american_football': 'soccer', 'multi': 'pitch'}


def tags(x): return dict(x) if isinstance(x, list) else (x or {})


def to_local(g): return shapely.transform(g, lambda c: np.column_stack(lonlat_to_local(c[:, 0], c[:, 1])))


def areas(gm):
    rows = []  # (geom, cls)
    T = pq.read_table(f'{WORK}/overture/land_use.parquet', columns=['class', 'source_tags', 'geometry'])
    g = to_local(shapely.from_wkb(T.column('geometry').to_numpy(zero_copy_only=False)))
    for k, (c, st) in enumerate(zip(T.column('class').to_pylist(), T.column('source_tags').to_pylist())):
        m = LU.get(c)
        if c == 'pitch': m = SPORT.get(tags(st).get('sport'), 'pitch')
        if m: rows.append((g[k], m))
    T = pq.read_table(f'{WORK}/overture/land.parquet', columns=['class', 'geometry'])
    g = to_local(shapely.from_wkb(T.column('geometry').to_numpy(zero_copy_only=False)))
    for k, c in enumerate(T.column('class').to_pylist()):
        m = LAND.get(c)
        if m: rows.append((g[k], m))
    T = pq.read_table(f'{WORK}/overture/infrastructure.parquet', columns=['class', 'geometry', 'source_tags'])
    g = to_local(shapely.from_wkb(T.column('geometry').to_numpy(zero_copy_only=False)))
    gt = shapely.get_type_id(g)
    for k, c in enumerate(T.column('class').to_pylist()):
        if c == 'pier':
            if gt[k] in (3, 6): rows.append((g[k], 'pier'))
            elif gt[k] == 1:
                w = 3.0
                try: w = float(tags(T.column('source_tags')[k].as_py()).get('width', 3.0))
                except Exception: pass
                rows.append((shapely.buffer(g[k], max(1.0, min(w, 12)) / 2, cap_style='flat', join_style='mitre'), 'pier'))
        elif c == 'parking' and gt[k] in (3, 6): rows.append((g[k], 'parking'))
        elif c == 'breakwater' and gt[k] in (3, 6): rows.append((g[k], 'breakwater'))
    T = pq.read_table(f'{WORK}/overture/water.parquet', columns=['class', 'geometry'])
    g = to_local(shapely.from_wkb(T.column('geometry').to_numpy(zero_copy_only=False)))
    for k, c in enumerate(T.column('class').to_pylist()):
        if c == 'swimming_pool' and shapely.get_type_id(g[k]) in (3, 6): rows.append((g[k], 'swimming_pool'))
    geoms = np.array([r[0] for r in rows]); cls = np.array([AC[r[1]] for r in rows], np.uint8)
    ok = np.isin(shapely.get_type_id(geoms), [3, 6])
    geoms, cls = geoms[ok], cls[ok]
    bad = ~shapely.is_valid(geoms)
    geoms[bad] = shapely.make_valid(geoms[bad])
    geoms = shapely.simplify(geoms, 0.5, preserve_topology=True)
    bx0, bz1 = lonlat_to_local(FETCH_BBOX[0], FETCH_BBOX[1]); bx1, bz0 = lonlat_to_local(FETCH_BBOX[2], FETCH_BBOX[3])
    geoms = shapely.clip_by_rect(geoms, float(bx0), float(bz0), float(bx1), float(bz1))
    ok = ~shapely.is_empty(geoms); geoms, cls = geoms[ok], cls[ok]
    print('area features', len(geoms), flush=True)
    # clip per tile
    out_g, out_c, out_t = [], [], []
    b = shapely.bounds(geoms)
    S = tile_size(7)
    for k in range(len(geoms)):
        i0, j0 = tile_of(b[k, 0], b[k, 1]); i1, j1 = tile_of(b[k, 2], b[k, 3])
        for i in range(int(i0), int(i1) + 1):
            for j in range(int(j0), int(j1) + 1):
                x0, z0 = tile_origin(i, j)
                if i0 == i1 and j0 == j1: piece = geoms[k]
                else: piece = shapely.clip_by_rect(geoms[k], x0, z0, x0 + S, z0 + S)
                for p in shapely.get_parts(piece):
                    if shapely.get_type_id(p) != 3 or shapely.area(p) < 4: continue
                    out_g.append(p); out_c.append(cls[k]); out_t.append((i, j))
    out_g = shapely.orient_polygons(shapely.segmentize(np.array(out_g), 300.0), exterior_cw=True)
    rp = shapely.point_on_surface(out_g)
    y = gm.ground(np.column_stack([shapely.get_x(rp), shapely.get_y(rp)])).astype(np.float32)
    # piers: deck height from the LiDAR DSM median (else +3.5 m)
    pier = np.array(out_c) == AC['pier']
    for k in np.nonzero(pier)[0]:
        y[k] = pier_height(gm, out_g[k])
    t = np.array(out_t)
    pq.write_table(pa.table({'geom': pa.array(shapely.to_wkb(out_g)), 'cls': pa.array(np.array(out_c, np.uint8)), 'y': pa.array(y),
                             'ti': pa.array(t[:, 0].astype(np.int32)), 'tj': pa.array(t[:, 1].astype(np.int32))}), f'{WORK}/stage/areas.parquet')
    print('area pieces', len(out_g), flush=True)


def pier_height(gm, poly):
    pts = sample_points(poly, 3.0, 60)
    if len(pts) == 0: return 3.5
    if gm.has_deck:
        d = gm.surface(pts)
        d = d[np.isfinite(d)]
        if len(d) >= 3:
            h = float(np.percentile(d, 35))
            if -2 < h < 25: return h
    return 3.5


def sample_points(poly, step, maxn):
    x0, z0, x1, z1 = shapely.bounds(poly)
    xs = np.arange(x0 + step / 2, x1, step); zs = np.arange(z0 + step / 2, z1, step)
    if len(xs) == 0 or len(zs) == 0: return np.zeros((0, 2))
    X, Z = np.meshgrid(xs, zs)
    P = np.column_stack([X.ravel(), Z.ravel()])
    P = P[shapely.contains_xy(poly, P[:, 0], P[:, 1])]
    if len(P) > maxn: P = P[np.linspace(0, len(P) - 1, maxn).astype(int)]
    return P


# ------------------------------------------------------------------ street lights
SPACING = {'motorway': (48, 'right', 12.0, 2), 'trunk': (40, 'right', 11.0, 2), 'primary': (32, 'both', 10.0, 1), 'secondary': (34, 'both', 9.5, 1),
           'tertiary': (38, 'alt', 9.0, 1), 'residential': (42, 'alt', 8.0, 0), 'unclassified': (46, 'alt', 8.0, 0),
           'living_street': (26, 'alt', 5.0, 3), 'pedestrian': (22, 'alt', 4.5, 3)}


def lights(gm):
    R = pq.read_table(f'{WORK}/stage/roads.parquet', columns=['x', 'z', 'y', 'cls', 'flags', 'width', 'name'])
    xs, zs, ys = R.column('x').to_pylist(), R.column('z').to_pylist(), R.column('y').to_pylist()
    cls = R.column('cls').to_numpy(); fl = R.column('flags').to_numpy(); wd = R.column('width').to_numpy() * 0.25
    out = []  # x, z, y, type
    for k in range(len(xs)):
        cname = ROAD_CLASSES[cls[k]]
        if cname not in SPACING or fl[k] & 8: continue      # no lights in tunnels
        spacing, side, hgt, typ = SPACING[cname]
        c = np.column_stack([xs[k], zs[k]]); y = np.array(ys[k])
        seg = np.hypot(np.diff(c[:, 0]), np.diff(c[:, 1]))
        s = np.concatenate([[0], np.cumsum(seg)]); L = s[-1]
        if L < spacing * 0.5: continue
        # deterministic phase per polyline so tile-split pieces do not all start at 0
        ph = (zlib.crc32(np.round(c[0] * 10).astype(np.int64).tobytes()) % 1000) / 1000.0
        d = np.arange(ph * spacing, L, spacing)
        if len(d) == 0: continue
        def place(dd, sgn):
            px = np.interp(dd, s, c[:, 0]); pz = np.interp(dd, s, c[:, 1]); py = np.interp(dd, s, y)
            si = np.clip(np.searchsorted(s, dd) - 1, 0, len(seg) - 1)
            dx = (c[si + 1, 0] - c[si, 0]) / np.maximum(seg[si], 1e-6); dz = (c[si + 1, 1] - c[si, 1]) / np.maximum(seg[si], 1e-6)
            rx, rz = -dz, dx    # right-hand normal (x east, z south)
            return px + rx * off * sgn, pz + rz * off * sgn, py
        off = wd[k] / 2 + 1.2
        if side == 'right': sets = [(d, 1.0)]
        elif side == 'both': sets = [(d, 1.0), (d[d + spacing / 2 < L] + spacing / 2, -1.0)]
        else: sets = [(d[0::2], 1.0), (d[1::2], -1.0)]
        for dd, sgn in sets:
            if len(dd) == 0: continue
            lx, lz, py = place(dd, sgn)
            for a, b_, h in zip(lx, lz, py): out.append((a, b_, h + hgt, typ))
    out = np.array(out)
    print('road lights (raw)', len(out), flush=True)
    # OSM street lamps
    T = pq.read_table(f'{WORK}/overture/infrastructure.parquet', columns=['class', 'geometry'])
    cl = np.array(T.column('class').to_pylist(), object)
    g = shapely.from_wkb(T.column('geometry').to_numpy(zero_copy_only=False)[cl == 'street_lamp'])
    lx, lz = lonlat_to_local(shapely.get_x(g), shapely.get_y(g))
    osm = np.column_stack([lx, lz]); oy = gm.ground(osm) + 7.0
    out = np.concatenate([out, np.column_stack([lx, lz, oy, np.full(len(lx), 4)])])
    # remove lights inside buildings, dedupe within 7 m (keep first = OSM last? prefer road-generated order)
    B = pq.read_table(f'{WORK}/stage/buildings.parquet', columns=['geom'])
    bg = shapely.from_wkb(B.column('geom').to_numpy(zero_copy_only=False))
    tree = shapely.STRtree(bg)
    inside, _ = tree.query(shapely.points(out[:, :2]), predicate='intersects')
    keep = np.ones(len(out), bool); keep[inside] = False
    out = out[keep]
    cell = np.floor(out[:, :2] / 7.0).astype(np.int64)
    _, first = np.unique(cell[:, 0] * 10_000_000 + cell[:, 1], return_index=True)
    out = out[np.sort(first)]
    pq.write_table(pa.table({'x': pa.array(out[:, 0]), 'z': pa.array(out[:, 1]), 'y': pa.array(out[:, 2].astype(np.float32)),
                             'type': pa.array(out[:, 3].astype(np.uint8))}), f'{WORK}/stage/lights.parquet')
    print('lights', len(out), flush=True)


def main():
    t0 = time.time()
    gm = G.GroundModel()
    what = sys.argv[1:] or ['areas', 'lights']
    if 'areas' in what: areas(gm)
    if 'lights' in what: lights(gm)
    print('done', f'{time.time()-t0:.0f}s')


if __name__ == '__main__':
    main()
