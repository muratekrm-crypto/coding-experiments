"""Building footprints for the sim: public/data/buildings.bin + buildings.json.

  python3 tools/data/buildings.py

Source: Overture Maps buildings/building (release in overture.py; ODbL — OpenStreetMap, plus
Microsoft/Google/Esri ML footprints as conflated by Overture).

Selection: EVERY building whose centroid is inside the City & County of San Francisco (land) or
inside the SFO / OAK airport boxes; elsewhere in the world box the largest footprints (and every
building >= 15 m tall) up to the count budget, so suburbs still read from the air.
Excluded: underground (is_underground / negative level), bridge structures, Sutro Tower, the
Hunters Point gantry crane, slivers < 15 m2.

Geometry: outer ring only (holes dropped; multipolygons split), simplified with ~0.6 m tolerance,
quantised on a global 0.25 m grid, wound COUNTER-CLOCKWISE in a north-up map view (see
src/data/buildings.js for the exact convention), sorted along a Morton curve.
Heights: Overture `height`, else num_floors x 3.3 + 1, else a kind/area heuristic; SF houses get
an 8-12 m minimum (OSM-imported SF residential heights are eave heights, too low) with a
deterministic per-building jitter.
Roof colour: robust (60th-percentile-by-luminance) sample of the graded imagery inside the footprint.
"""
from __future__ import annotations

import collections
import json
import os
import re

import numpy as np
import shapely
from PIL import Image

from common import CACHE, HI, PUBLIC, WORLD, Grid, hash01, log, to_local, write_json, atomic_save
import overture
from binio import Writer, pack_header, strings_section, varint, zigzag

QUANTUM = 0.25           # m, coordinate grid
SIMPLIFY = 0.8           # m, Douglas-Peucker tolerance
MIN_AREA = 15.0          # m2
MAX_COUNT = 255_000
MAX_BYTES = 8_900_000
TALL = 15.0              # m: always kept outside SF

# airport aerodrome polygons (Overture base/infrastructure), lat/lon boxes as a fallback
AIRPORT_NAMES = {'SFO': 'San Francisco International Airport', 'OAK': 'Oakland International Airport'}
AIRPORT_BOXES = {
    'SFO': (37.598, 37.6425, -122.402, -122.350),
    'OAK': (37.695, 37.740, -122.252, -122.195),
}
EXCLUDE_CIRCLES = [  # (lat, lon, radius m, min height) — structures, not buildings
    (37.75524, -122.45285, 60, 0, 'Sutro Tower'),
    (37.71990, -122.36125, 80, 100, 'Hunters Point gantry crane'),
]
SHIP_NAME = re.compile(r'^(USS|SS|USCGC|HMS|MV|SV|RV|FV|Lightship) ')
SHIP_NAMES = {'San Francisco Belle', 'Santa Rosa', 'Balclutha', 'Eureka', 'C.A. Thayer', 'Hercules', 'Alma',
              'Pampanito', 'Jeremiah O\'Brien', 'Potomac', 'Hornet'}
EXCLUDE_CLASSES = {'bridge_structure', 'bridge', 'crane', 'tower', 'transformer_tower', 'communications_tower', 'mast'}

KIND_GENERIC, KIND_RES, KIND_COM, KIND_IND, KIND_CIVIC, KIND_TRANSPORT, KIND_OTHER = range(7)
KIND_NAMES = ['generic', 'residential', 'commercial', 'industrial', 'civic', 'transport', 'other']

CLASS_KIND = {
    KIND_RES: {'house', 'detached', 'residential', 'apartments', 'terrace', 'semidetached_house', 'dormitory',
               'houseboat', 'static_caravan', 'bungalow', 'cabin', 'farm', 'trullo', 'stilt_house'},
    KIND_COM: {'commercial', 'retail', 'office', 'hotel', 'supermarket', 'kiosk', 'restaurant', 'bank'},
    KIND_IND: {'industrial', 'warehouse', 'factory', 'manufacture', 'storage_tank', 'silo', 'digester', 'works'},
    KIND_CIVIC: {'school', 'church', 'government', 'hospital', 'library', 'university', 'college', 'public',
                 'civic', 'post_office', 'fire_station', 'museum', 'cathedral', 'chapel', 'mosque', 'temple',
                 'synagogue', 'stadium', 'grandstand', 'sports_hall', 'sports_centre', 'kindergarten',
                 'religious', 'courthouse', 'police', 'townhall', 'military', 'barracks', 'pavilion'},
    KIND_TRANSPORT: {'train_station', 'hangar', 'transportation', 'parking', 'terminal', 'control_tower',
                     'bus_station', 'ferry_terminal'},
    KIND_OTHER: {'shed', 'garage', 'garages', 'carport', 'hut', 'shelter', 'roof', 'stable', 'greenhouse',
                 'outbuilding', 'barn', 'cowshed', 'toilets', 'boathouse', 'service', 'container'},
}
SUBTYPE_KIND = {'residential': KIND_RES, 'commercial': KIND_COM, 'entertainment': KIND_COM, 'industrial': KIND_IND,
                'agricultural': KIND_IND, 'civic': KIND_CIVIC, 'education': KIND_CIVIC, 'religious': KIND_CIVIC,
                'medical': KIND_CIVIC, 'military': KIND_CIVIC, 'transportation': KIND_TRANSPORT,
                'outbuilding': KIND_OTHER, 'service': KIND_OTHER}
LANDUSE_KIND = {('residential', None): KIND_RES, ('developed', 'retail'): KIND_COM, ('developed', 'commercial'): KIND_COM,
                ('developed', 'industrial'): KIND_IND, ('developed', 'works'): KIND_IND, ('developed', 'brownfield'): KIND_IND,
                ('developed', 'institutional'): KIND_CIVIC, ('education', None): KIND_CIVIC, ('medical', None): KIND_CIVIC,
                ('religious', None): KIND_CIVIC, ('military', None): KIND_CIVIC, ('transportation', None): KIND_TRANSPORT}


def latlon_box(b):
    s, n, w, e = b
    return shapely.box(w, s, e, n)


def airport_polygons():
    """{code: lon/lat polygon} of SFO / OAK (aerodrome outline buffered ~40 m)."""
    out = {k: latlon_box(b) for k, b in AIRPORT_BOXES.items()}
    try:
        t = overture.load('base', 'infrastructure', ['id', 'geometry', 'subtype', 'class', 'names'])
        nm = overture.primary_name(t['names'])
        g = overture.geoms(t)
        for code, name in AIRPORT_NAMES.items():
            for i, n in enumerate(nm):
                if n == name and shapely.get_type_id(g[i]) in (3, 6):
                    out[code] = shapely.buffer(g[i], 0.0004)
                    break
    except Exception as e:  # pragma: no cover - fallback to boxes
        log('airport polygons unavailable, using boxes:', e)
    return out


def water_at(x, z):
    """Open-water fraction (0..1) from the shipped land-cover rasters (hi where available), 0 if missing."""
    out = np.zeros(np.shape(x))
    for name in ('landcover', 'landcover-hi'):
        p = os.path.join(PUBLIC, name + '.json')
        if not os.path.exists(p):
            continue
        m = json.load(open(p))
        b = m['bounds']
        g = Grid(b['minX'], b['maxX'], b['minZ'], b['maxZ'], m['width'], m['height'])
        r = np.asarray(Image.open(os.path.join(PUBLIC, m['file'])))[..., 0]
        c, rr = g.to_pixel(x, z)
        inside = (c >= 0) & (c < g.width) & (rr >= 0) & (rr < g.height)
        out = np.where(inside, r[np.clip(rr.astype(np.int64), 0, g.height - 1), np.clip(c.astype(np.int64), 0, g.width - 1)] / 255, out)
    return out


def classify(subtypes, classes):
    lut = {}
    for k, cls in CLASS_KIND.items():
        for c in cls:
            lut[c] = k
    out = np.zeros(len(classes), np.uint8)
    for i, (s, c) in enumerate(zip(subtypes, classes)):
        if c in lut:
            out[i] = lut[c]
        elif s in SUBTYPE_KIND:
            out[i] = SUBTYPE_KIND[s]
    return out


def landuse_kind(points_ll):
    """Kind from the Overture land-use polygon containing each point (0 if none)."""
    lu = overture.load('base', 'land_use', ['id', 'geometry', 'subtype', 'class'])
    g = overture.geoms(lu)
    kinds = []
    keep = []
    for i, (s, c) in enumerate(zip(lu['subtype'].to_pylist(), lu['class'].to_pylist())):
        k = LANDUSE_KIND.get((s, c), LANDUSE_KIND.get((s, None), 0))
        if k and shapely.get_type_id(g[i]) in (3, 6):
            kinds.append(k)
            keep.append(i)
    polys = g[keep]
    kinds = np.array(kinds, np.uint8)
    tree = shapely.STRtree(polys)
    pi, gi = tree.query(points_ll, predicate='within')
    out = np.zeros(len(points_ll), np.uint8)
    # smallest containing polygon wins (e.g. a school inside a residential district)
    area = shapely.area(polys)
    order = np.argsort(-area[gi])
    out[pi[order]] = kinds[gi[order]]
    return out


def heuristic_height(kind, area, in_sf, j):
    h = np.empty(len(kind), np.float64)
    a = area
    def band(lo, hi):
        return lo + (hi - lo) * j
    res = kind == KIND_RES
    h[:] = np.where(a < 40, band(3, 4), np.where(a < 200, band(5.5, 8), np.where(a < 1000, band(7, 10), band(9, 14))))
    h = np.where(res, np.where(a < 150, band(5.5, 7.5), np.where(a < 400, band(6.5, 9), band(9, 15))), h)
    h = np.where(kind == KIND_COM, np.where(a < 500, band(5, 8), np.where(a < 3000, band(7, 11), band(9, 14))), h)
    h = np.where(kind == KIND_IND, np.where(a < 1000, band(6, 9), band(8, 13)), h)
    h = np.where(kind == KIND_CIVIC, np.where(a < 500, band(6, 9), band(8, 14)), h)
    h = np.where(kind == KIND_TRANSPORT, np.where(a < 1000, band(5, 8), band(12, 20)), h)
    h = np.where(kind == KIND_OTHER, band(2.8, 4.2), h)
    h = np.where(in_sf & ((kind == KIND_RES) | (kind == KIND_GENERIC)) & (a >= 40), band(8, 12), h)
    return h


def morton(xq, zq):
    def spread(v):
        v = v.astype(np.uint64) & np.uint64(0xFFFF)
        v = (v | (v << np.uint64(8))) & np.uint64(0x00FF00FF)
        v = (v | (v << np.uint64(4))) & np.uint64(0x0F0F0F0F)
        v = (v | (v << np.uint64(2))) & np.uint64(0x33333333)
        v = (v | (v << np.uint64(1))) & np.uint64(0x55555555)
        return v
    return spread(xq) | (spread(zq) << np.uint64(1))


# --- imagery sampling ---------------------------------------------------------------------------
def load_imagery():
    meta = json.load(open(os.path.join(PUBLIC, 'imagery.json')))
    out = []
    for key in ('hi', 'base'):
        m = meta[key]
        b = m['bounds']
        img = np.asarray(Image.open(os.path.join(PUBLIC, m['file'])).convert('RGB'), np.float32)
        out.append((img, Grid(b['minX'], b['maxX'], b['minZ'], b['maxZ'], m['width'], m['height'])))
    return out


def sample_bilinear(img, grid: Grid, x, z):
    fx, fz = grid.to_pixel(x, z)
    fx = np.clip(fx - 0.5, 0, grid.width - 1.001)
    fz = np.clip(fz - 0.5, 0, grid.height - 1.001)
    x0 = fx.astype(np.int64)
    z0 = fz.astype(np.int64)
    tx = (fx - x0)[:, None]
    tz = (fz - z0)[:, None]
    return (img[z0, x0] * (1 - tx) * (1 - tz) + img[z0, x0 + 1] * tx * (1 - tz) +
            img[z0 + 1, x0] * (1 - tx) * tz + img[z0 + 1, x0 + 1] * tx * tz)


def roof_colours(polys, imagery):
    """Robust roof RGB (uint8) per local-coordinate polygon."""
    (hi_img, hi_grid), (base_img, base_grid) = imagery
    n = len(polys)
    b = shapely.bounds(polys)
    fr = np.array([0.2, 0.4, 0.6, 0.8])
    FX, FZ = np.meshgrid(fr, fr)
    FX, FZ = FX.ravel(), FZ.ravel()
    K = FX.size
    idx = np.repeat(np.arange(n), K)
    px = (b[:, 0, None] + (b[:, 2] - b[:, 0])[:, None] * FX[None]).ravel()
    pz = (b[:, 1, None] + (b[:, 3] - b[:, 1])[:, None] * FZ[None]).ravel()
    shapely.prepare(polys)
    inside = shapely.contains_xy(polys[idx], px, pz)
    # fallback: one point on surface for buildings with no inner grid point
    has = np.bincount(idx[inside], minlength=n) > 0
    miss = np.where(~has)[0]
    pos = shapely.point_on_surface(polys[miss])
    idx = np.concatenate([idx[inside], miss])
    px = np.concatenate([px[inside], shapely.get_x(pos)])
    pz = np.concatenate([pz[inside], shapely.get_y(pos)])
    in_hi = (px > hi_grid.minX + 20) & (px < hi_grid.maxX - 20) & (pz > hi_grid.minZ + 20) & (pz < hi_grid.maxZ - 20)
    rgb = np.empty((len(px), 3), np.float32)
    rgb[in_hi] = sample_bilinear(hi_img, hi_grid, px[in_hi], pz[in_hi])
    rgb[~in_hi] = sample_bilinear(base_img, base_grid, px[~in_hi], pz[~in_hi])
    lum = rgb @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    order = np.lexsort((lum, idx))
    cnt = np.bincount(idx, minlength=n)
    start = np.cumsum(cnt) - cnt
    pick = order[start + np.floor(0.6 * (cnt - 1)).astype(np.int64)]
    col = rgb[pick]
    # plausibility: limit saturation (tree canopy / lawns bleed into small roofs) and luminance range
    l = (col @ np.array([0.2126, 0.7152, 0.0722], np.float32))[:, None]
    sat_cap = 0.35
    d = col - l
    mag = np.abs(d).max(1, keepdims=True) / np.maximum(l, 1)
    scale = np.minimum(1, sat_cap / np.maximum(mag, 1e-6))
    greenish = (col[:, 1] > col[:, 0] * 1.04) & (col[:, 1] > col[:, 2])
    scale[greenish] *= 0.5
    col = l + d * scale
    l2 = np.clip(l, 55, 225)
    col = col * (l2 / np.maximum(l, 1))
    return np.clip(col + 0.5, 0, 255).astype(np.uint8)


def main():
    log('loading Overture buildings')
    cols = ['id', 'geometry', 'subtype', 'class', 'names', 'height', 'num_floors', 'min_height', 'is_underground', 'level']
    t = overture.load('buildings', 'building', cols)
    N = t.num_rows
    g = overture.geoms(t)
    ids = t['id'].to_pylist()
    cls = t['class'].to_pylist()
    sub = t['subtype'].to_pylist()
    names = overture.primary_name(t['names'])
    height = np.array(t['height'].to_pylist(), dtype=np.float64)
    floors = np.array(t['num_floors'].to_pylist(), dtype=np.float64)
    min_h = np.nan_to_num(np.array(t['min_height'].to_pylist(), dtype=np.float64))
    under = np.array([bool(x) for x in t['is_underground'].to_pylist()])
    level = np.nan_to_num(np.array(t['level'].to_pylist(), dtype=np.float64))
    log(f'{N} buildings in the world box')

    # explode multipolygons, keep exterior rings only
    parts, src = shapely.get_parts(g, return_index=True)
    ext = shapely.polygons(shapely.get_exterior_ring(parts))
    loc = shapely.transform(ext, lambda xy: np.stack(to_local(xy[:, 1], xy[:, 0]), -1))
    area = shapely.area(loc)
    cen_ll = shapely.centroid(ext)
    lat, lon = shapely.get_y(cen_ll), shapely.get_x(cen_ll)

    divs = overture.load('divisions', 'division_area', ['id', 'geometry', 'subtype', 'names', 'is_land'])
    sf = [gg for n, s, il, gg in zip(overture.primary_name(divs['names']), divs['subtype'].to_pylist(),
                                     divs['is_land'].to_pylist(), overture.geoms(divs))
          if n == 'San Francisco' and s == 'county' and il][0]
    shapely.prepare(sf)
    in_sf = shapely.contains_xy(sf, lon, lat)
    in_air = np.zeros(len(parts), bool)
    airport_of = np.full(len(parts), '', object)
    for name, poly in airport_polygons().items():
        shapely.prepare(poly)
        m = shapely.contains_xy(poly, lon, lat)
        in_air |= m
        airport_of[m] = name
    in_world = (lat >= WORLD.south) & (lat <= WORLD.north) & (lon >= WORLD.west) & (lon <= WORLD.east)

    # exclusions
    cls_p = np.array([cls[i] for i in src], dtype=object)
    h_p = height[src]
    excl = under[src] | (level[src] < 0) | np.isin(cls_p, list(EXCLUDE_CLASSES))
    xs_c, zs_c = to_local(lat, lon)
    reasons = collections.Counter()
    for la, lo, r, hmin, label in EXCLUDE_CIRCLES:
        x0, z0 = to_local(la, lo)
        m = ((xs_c - x0) ** 2 + (zs_c - z0) ** 2 < r * r) & (np.nan_to_num(h_p) >= hmin)
        reasons[label] += int(m.sum())
        excl |= m
    reasons['underground'] = int((under[src] | (level[src] < 0)).sum())
    reasons['bridge/crane/tower class'] = int(np.isin(cls_p, list(EXCLUDE_CLASSES)).sum())
    # museum ships / moored vessels mapped as buildings (USS Hornet, SS Jeremiah O'Brien, ...):
    # a hull is not a box building; the ambient system owns boats
    names_p = np.array([names[i] or '' for i in src], dtype=object)
    on_water = water_at(xs_c, zs_c) > 0.5
    ship = on_water & np.array([bool(SHIP_NAME.match(n)) or n in SHIP_NAMES for n in names_p])
    reasons['moored ships'] = int(ship.sum())
    excl |= ship
    # explicit near-zero heights are slabs / platforms / bridge-pier caps (e.g. the Golden Gate
    # tower bases at 0.01 m), not buildings
    flat = np.nan_to_num(h_p, nan=99) < 1.0
    reasons['explicit height < 1 m'] = int(flat.sum())
    excl |= flat
    ok = ~excl & (area >= MIN_AREA) & in_world & (min_h[src] < np.nan_to_num(h_p, nan=1e9))
    log('excluded:', dict(reasons))

    # selection
    core = ok & (in_sf | in_air)
    tall = ok & ~core & (np.nan_to_num(h_p) >= TALL)
    rest = np.where(ok & ~core & ~tall)[0]
    budget = MAX_COUNT - int(core.sum()) - int(tall.sum())
    rest = rest[np.argsort(-area[rest], kind='stable')][:max(budget, 0)]
    sel = np.where(core | tall)[0]
    sel = np.sort(np.concatenate([sel, rest]))
    log(f'selected: core {core.sum()} (SF {int((core & in_sf).sum())}, airports {int((core & in_air).sum())}), '
        f'tall {tall.sum()}, others {len(rest)} (area >= {area[rest].min() if len(rest) else 0:.0f} m2)')

    # attributes
    si = src[sel]
    j = hash01([ids[i] for i in si])
    kind = classify([sub[i] for i in si], [cls[i] for i in si])
    lu = landuse_kind(cen_ll[sel])
    kind = np.where(kind == KIND_GENERIC, lu, kind).astype(np.uint8)
    kind = np.where(in_air[sel] & np.isin(kind, [KIND_GENERIC, KIND_COM, KIND_IND, KIND_OTHER]), KIND_TRANSPORT, kind).astype(np.uint8)
    a = area[sel]
    h = height[si].copy()
    fl = floors[si]
    h = np.where(np.isnan(h) & np.isfinite(fl) & (fl > 0), fl * 3.3 + 1.0, h)
    src_h = np.where(np.isfinite(height[si]), 'overture', np.where(np.isfinite(h), 'floors', 'heuristic'))
    heur = heuristic_height(kind, a, in_sf[sel], j)
    h = np.where(np.isnan(h), heur, h)
    # SF residential heights from the OSM import are eave heights -> sensible minimum 8-12 m
    sf_house = in_sf[sel] & np.isin(kind, [KIND_RES, KIND_GENERIC]) & (a >= 40)
    raised = sf_house & (h < 8 + 4 * j)
    h = np.where(sf_house, np.maximum(h, 8 + 4 * j), h)
    h = np.where(in_sf[sel] & ~sf_house & (kind != KIND_OTHER), np.maximum(h, 4.5 + j), h)
    h = np.maximum(h, 2.5)
    mh = np.minimum(min_h[si], h - 1)
    log(f'heights: overture {np.mean(src_h == "overture"):.2%}, floors {np.mean(src_h == "floors"):.2%}, '
        f'heuristic {np.mean(src_h == "heuristic"):.2%}; SF minimum raised {raised.sum()}')

    # geometry: simplify, orient, quantise
    geo = shapely.simplify(loc[sel], SIMPLIFY, preserve_topology=True)
    bad = shapely.is_empty(geo) | (shapely.area(geo) < MIN_AREA * 0.5) | (shapely.get_type_id(geo) != 3)
    geo = np.where(bad, loc[sel], geo)
    geo = shapely.orient_polygons(geo, exterior_cw=True) if hasattr(shapely, 'orient_polygons') else \
        np.array([shapely.geometry.polygon.orient(p, sign=-1.0) for p in geo])
    imagery = load_imagery()
    log('sampling roof colours')
    roof = roof_colours(geo, imagery)

    rings = [np.asarray(p.exterior.coords)[:-1] for p in geo]
    lens = np.array([len(r) for r in rings], np.int64)
    # Morton order of centroids (16 m cells)
    cx = np.array([r[:, 0].mean() for r in rings])
    cz = np.array([r[:, 1].mean() for r in rings])
    b = WORLD.local
    order = np.argsort(morton(((cx - b['minX']) / 16).astype(np.int64), ((cz - b['minZ']) / 16).astype(np.int64)), kind='stable')

    rings = [rings[i] for i in order]
    lens = lens[order]
    h, mh, kind, roof, a, j = h[order], mh[order], kind[order], roof[order], a[order], j[order]
    si = si[order]
    sel_o = sel[order]
    # dedupe consecutive identical vertices after quantisation, and enforce >= 3 vertices
    qr = []
    for r in rings:
        q = np.round(r / QUANTUM).astype(np.int64)
        keep = np.any(q != np.roll(q, 1, 0), 1)
        q = q[keep] if keep.sum() >= 3 else q
        qr.append(q)
    lens = np.array([len(q) for q in qr], np.int64)
    allq = np.concatenate(qr)
    # deltas: first vertex vs previous building's first vertex, others vs previous vertex
    d = np.diff(allq, axis=0, prepend=np.zeros((1, 2), np.int64))
    starts = np.cumsum(lens) - lens
    firsts = allq[starts]
    d[starts] = np.diff(firsts, axis=0, prepend=np.zeros((1, 2), np.int64))
    coords = varint(zigzag(d.ravel()))

    hdm = np.clip(np.round(h * 10), 1, 65535).astype('<u2')
    mh_dm = np.clip(np.round(mh * 10), 0, 65535).astype(np.int64)
    nz = np.where(mh_dm > 0)[0]
    minh = varint([len(nz)]) + varint(np.stack([np.diff(nz, prepend=0), mh_dm[nz]], 1).ravel())
    id32 = np.floor(j * 4294967296.0).astype('<u4')
    name_pairs = [(k, names[i]) for k, i in enumerate(si) if names[i]]

    count = len(qr)
    w = Writer(64)
    off_h = w.add(hdm.tobytes())
    off_k = w.add(kind.astype(np.uint8).tobytes())
    off_r = w.add(roof.astype(np.uint8).tobytes())
    off_id = w.add(id32.tobytes())
    off_mh = w.add(minh)
    off_len = w.add(varint(lens))
    off_c = w.add(coords)
    off_n = w.add(varint([len(name_pairs)]) + strings_section(name_pairs))
    header = pack_header('4sIIIffIIIIIIIIII', b'SFBL', 1, count, int(lens.sum()), QUANTUM, 0.1, len(name_pairs),
                         off_h, off_k, off_r, off_id, off_mh, off_len, off_c, off_n, 0)
    data = w.finish(header)
    data = data[:60] + len(data).to_bytes(4, 'little') + data[64:]
    log(f'buildings.bin: {count} buildings, {lens.sum()} vertices, {len(data) / 1e6:.2f} MB '
        f'(coords {len(coords) / 1e6:.2f} MB)')
    assert len(data) <= MAX_BYTES, 'buildings.bin over budget'
    out = os.path.join(PUBLIC, 'buildings.bin')
    atomic_save(out, lambda p: open(p, 'wb').write(data))

    # landmark sanity + stats
    def tallest_near(la, lo, r=60):
        x0, z0 = to_local(la, lo)
        bx = np.array([q[:, 0].mean() for q in qr]) * QUANTUM
        bz = np.array([q[:, 1].mean() for q in qr]) * QUANTUM
        m = (bx - x0) ** 2 + (bz - z0) ** 2 < r * r
        return round(float(h[m].max()), 1) if m.any() else None
    landmarks = {'Salesforce Tower': tallest_near(37.7897, -122.3972),
                 'Transamerica Pyramid': tallest_near(37.79517, -122.40279),
                 '181 Fremont': tallest_near(37.78977, -122.39533)}
    log('landmarks', landmarks)
    kinds = collections.Counter(int(k) for k in kind)
    stats = dict(
        version=1, file='buildings.bin', bytes=len(data), count=count, vertices=int(lens.sum()),
        quantum=QUANTUM, simplify=SIMPLIFY, minArea=MIN_AREA,
        inSanFrancisco=int(in_sf[sel_o].sum()), atAirports={k: int((airport_of[sel_o] == k).sum()) for k in AIRPORT_BOXES},
        kinds={KIND_NAMES[k]: kinds.get(k, 0) for k in range(7)},
        heightPercentiles={str(p): round(float(np.percentile(h, p)), 1) for p in (5, 25, 50, 75, 95, 99)},
        heightSources={'overture': int((src_h == 'overture').sum()), 'floors': int((src_h == 'floors').sum()),
                       'heuristic': int((src_h == 'heuristic').sum()), 'sfMinimumRaised': int(raised.sum())},
        named=len(name_pairs), landmarks=landmarks, excluded=dict(reasons),
        bounds=dict(minX=float(allq[:, 0].min() * QUANTUM), maxX=float(allq[:, 0].max() * QUANTUM),
                    minZ=float(allq[:, 1].min() * QUANTUM), maxZ=float(allq[:, 1].max() * QUANTUM)),
        winding='outer rings counter-clockwise in a north-up map view: signed area sum(x[i]*z[i+1]-x[i+1]*z[i])/2 < 0; outward normal of edge i->i+1 = (-dz, dx)/len',
        source='Overture Maps Foundation, buildings theme, release ' + overture.RELEASE + ' (ODbL)',
        format='see src/data/buildings.js',
    )
    write_json(os.path.join(PUBLIC, 'buildings.json'), stats)
    np.save(os.path.join(CACHE, 'v3_buildings_sel_ids.npy'), np.array([ids[i] for i in si], dtype=object))


if __name__ == '__main__':
    main()
