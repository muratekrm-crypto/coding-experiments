#!/usr/bin/env python3
"""Bakes landmark reference positions into src/world/landmarks/refData.js.

Sources (read from the local Overture cache, sf-flight-sim/.cache/data/overture_2026-09-23.1/,
row groups previously fetched by bbox from s3://overturemaps-us-west-2/release/2026-09-23.1/):
  * base/infrastructure  — bridge supports (tower legs, piers, anchorages), bridge outlines
  * transportation/segment — bridge road centrelines (is_bridge / is_tunnel flags, level rules)
  * buildings/building(+_part) — landmark footprints and heights
  * base/land — wharf edges at the Port of Oakland (crane rows)
Ground heights come from the cached Terrarium DEM tiles (.cache/terrain/terrarium/<z>).

Everything is converted with the project's local projection (CONTRACTS.md / tools/README.md).
Usage:  python3 src/world/landmarks/pipeline/extract_refs.py
"""
import glob
import json
import math
import os
import pickle
import sys

import numpy as np
import pyarrow.parquet as pq
import shapely
from shapely import wkb
from shapely.geometry import LineString, Point, Polygon, MultiPolygon

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
OVT = os.path.join(ROOT, '.cache', 'data', 'overture_2026-09-23.1')
TERR = os.path.join(ROOT, '.cache', 'terrain', 'terrarium')
CACHE = os.path.join(ROOT, '.cache', 'landmarks')
OUT = os.path.join(ROOT, 'src', 'world', 'landmarks', 'refData.js')

LAT0, LON0 = 37.6213, -122.3790
phi = math.radians(LAT0)
MLAT = 111132.954 - 559.822 * math.cos(2 * phi) + 1.175 * math.cos(4 * phi)
MLON = 111412.84 * math.cos(phi) - 93.5 * math.cos(3 * phi) + 0.118 * math.cos(5 * phi)


def to_local(lat, lon):
    return ((lon - LON0) * MLON, -(lat - LAT0) * MLAT)


def to_latlon(x, z):
    return (LAT0 - z / MLAT, LON0 + x / MLON)


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def r1(v):
    return round(float(v), 1)


def pts1(coords):
    return [[r1(x), r1(z)] for x, z in coords]


# --------------------------------------------------------------------------------------------
# Overture readers (cached as pickles in .cache/landmarks so reruns are fast)

def _proj(g):
    return shapely.transform(g, lambda a: np.column_stack(to_local(a[:, 1], a[:, 0])))


def load_infra():
    cp = os.path.join(CACHE, 'infra.pkl')
    if os.path.exists(cp):
        return pickle.load(open(cp, 'rb'))
    rows, seen = [], set()
    for f in glob.glob(os.path.join(OVT, 'base_infrastructure', '*.parquet')):
        t = pq.read_table(f, columns=['id', 'subtype', 'class', 'geometry', 'names']).to_pydict()
        for i in range(len(t['id'])):
            if t['id'][i] in seen:
                continue
            seen.add(t['id'][i])
            rows.append(dict(id=t['id'][i], subtype=t['subtype'][i], cls=t['class'][i],
                             name=(t['names'][i] or {}).get('primary'), geom=_proj(wkb.loads(t['geometry'][i]))))
    os.makedirs(CACHE, exist_ok=True)
    pickle.dump(rows, open(cp, 'wb'))
    return rows


def load_bridge_roads():
    cp = os.path.join(CACHE, 'roads.pkl')
    if os.path.exists(cp):
        return pickle.load(open(cp, 'rb'))
    rows, seen = [], set()
    for f in glob.glob(os.path.join(OVT, 'transportation_segment', '*.parquet')):
        names = pq.read_schema(f).names
        cols = [c for c in ['id', 'subtype', 'class', 'geometry', 'names', 'road_flags', 'level_rules'] if c in names]
        t = pq.read_table(f, columns=cols).to_pydict()
        for i in range(len(t['id'])):
            if t['id'][i] in seen or t['subtype'][i] != 'road':
                continue
            if t['class'][i] not in ('motorway', 'trunk', 'primary', 'secondary', 'tertiary'):
                continue
            flags = t['road_flags'][i] or []
            if not any(('is_bridge' in (fl['values'] or [])) or ('is_tunnel' in (fl['values'] or [])) for fl in flags):
                continue
            seen.add(t['id'][i])
            rows.append(dict(id=t['id'][i], cls=t['class'][i], name=(t['names'][i] or {}).get('primary'),
                             geom=_proj(wkb.loads(t['geometry'][i])), flags=flags, levels=t['level_rules'][i]))
    os.makedirs(CACHE, exist_ok=True)
    pickle.dump(rows, open(cp, 'wb'))
    return rows


def load_pitch(cx, cz, r=200):
    """Largest Overture land_use 'pitch' polygon within r m of (cx, cz): a ballpark's playing field."""
    best = None
    for f in glob.glob(os.path.join(OVT, 'base_land_use', '*.parquet')):
        t = pq.read_table(f, columns=['id', 'class', 'geometry', 'bbox']).to_pydict()
        for i in range(len(t['id'])):
            if t['class'][i] != 'pitch':
                continue
            bb = t['bbox'][i]
            x0, z1 = to_local(bb['ymin'], bb['xmin'])
            x1, z0 = to_local(bb['ymax'], bb['xmax'])
            if x1 < cx - r or x0 > cx + r or z1 < cz - r or z0 > cz + r:
                continue
            g = _proj(wkb.loads(t['geometry'][i]))
            if g.geom_type != 'Polygon' or g.centroid.distance(Point(cx, cz)) > r:
                continue
            if best is None or g.area > best.area:
                best = g
    return best


# landmark windows (lat, lon, half-size m): every building inside is kept (named or not)
WIN_LL = {
    'salesforce': (37.78975, -122.39693, 90), 'transamerica': (37.79519, -122.40279, 80),
    'coit': (37.80239, -122.40583, 80), 'cityhall': (37.77927, -122.41924, 150),
    'ferry': (37.79554, -122.39343, 200), 'palace': (37.80287, -122.44843, 220),
    'alcatraz': (37.8267, -122.4230, 450), 'oracle': (37.77857, -122.38927, 250),
    'chase': (37.76797, -122.38756, 200), 'fortpoint': (37.81063, -122.47710, 120),
    'sutro': (37.75523, -122.45277, 120), 'davidson': (37.73828, -122.45366, 120),
}
WIN = {k: (*to_local(a, b), r) for k, (a, b, r) in WIN_LL.items()}


def load_buildings():
    cp = os.path.join(CACHE, 'buildings_win.pkl')
    if os.path.exists(cp):
        rows = pickle.load(open(cp, 'rb'))
    else:
        rows = []
        files = glob.glob(os.path.join(OVT, 'buildings_building', '*.parquet')) + \
            glob.glob(os.path.join(OVT, 'buildings_building_part', '*.parquet'))
        for f in files:
            bb = pq.read_table(f, columns=['bbox'])['bbox'].to_pylist()
            keep = []
            for i, b in enumerate(bb):
                x0, z1 = to_local(b['ymin'], b['xmin'])
                x1, z0 = to_local(b['ymax'], b['xmax'])
                hit = [k for k, (cx, cz, r) in WIN.items() if x1 > cx - r and x0 < cx + r and z1 > cz - r and z0 < cz + r]
                if hit:
                    keep.append((i, hit))
            if not keep:
                continue
            names = pq.read_schema(f).names
            cols = [c for c in ['id', 'geometry', 'height', 'min_height', 'num_floors', 'roof_shape', 'class', 'names']
                    if c in names]
            sub = pq.read_table(f, columns=cols).take([i for i, _ in keep]).to_pydict()
            for j, (i, hit) in enumerate(keep):
                d = {c: sub[c][j] for c in cols if c != 'geometry'}
                d['names'] = (d.get('names') or {}).get('primary')
                d['geom'] = _proj(wkb.loads(sub['geometry'][j]))
                d['win'] = hit
                d['part'] = 'building_part' in f
                rows.append(d)
        os.makedirs(CACHE, exist_ok=True)
        pickle.dump(rows, open(cp, 'wb'))
    seen, out = set(), []
    for r in rows:  # the cache holds overlapping row groups: dedupe by id
        if r['id'] in seen:
            continue
        seen.add(r['id'])
        out.append(r)
    return out


# --------------------------------------------------------------------------------------------
# Terrain (Terrarium tiles)

_tiles = {}


def _tile(z, x, y):
    k = (z, x, y)
    if k not in _tiles:
        p = os.path.join(TERR, str(z), str(x), f'{y}.png')
        if os.path.exists(p):
            from PIL import Image
            a = np.array(Image.open(p).convert('RGB')).astype(np.float64)
            _tiles[k] = a[:, :, 0] * 256 + a[:, :, 1] + a[:, :, 2] / 256 - 32768
        else:
            _tiles[k] = None
    return _tiles[k]


def ground(x, zz):
    lat, lon = to_latlon(x, zz)
    for Z in (15, 14, 13, 12, 11, 10):
        n = 2 ** Z
        fx = (lon + 180) / 360 * n
        fy = (1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2 * n
        tx, ty = int(fx), int(fy)
        t = _tile(Z, tx, ty)
        if t is None:
            continue
        px = (fx - tx) * 256 - 0.5
        py = (fy - ty) * 256 - 0.5
        i = min(max(int(px), 0), 254)
        j = min(max(int(py), 0), 254)
        ax, ay = px - i, py - j
        return float(t[j, i] * (1 - ax) * (1 - ay) + t[j, i + 1] * ax * (1 - ay) + t[j + 1, i] * (1 - ax) * ay +
                     t[j + 1, i + 1] * ax * ay)
    return 0.0


# --------------------------------------------------------------------------------------------
# helpers

def chain(roads, picks, tol=6.0):
    """Concatenates road segments into one polyline. picks: [(start_xz, end_xz)] approximate
    endpoints of each wanted segment in travel order (matched within tol metres)."""
    out = []
    for a, b in picks:
        best = None
        for r in roads:
            c = np.array(r['geom'].coords)
            for cc in (c, c[::-1]):
                d = np.hypot(*(cc[0] - a)) + np.hypot(*(cc[-1] - b))
                if best is None or d < best[0]:
                    best = (d, cc)
        if best is None or best[0] > 2 * tol:
            raise RuntimeError(f'segment {a}->{b} not found (best {best and best[0]:.1f} m)')
        c = best[1]
        if out and np.hypot(*(out[-1] - c[0])) < tol:
            c = c[1:]
        out.extend(list(c))
    line = LineString(out).simplify(0.4)
    return np.array(line.coords)


def resample(c, step):
    line = LineString(c)
    n = max(2, int(math.ceil(line.length / step)) + 1)
    return np.array([line.interpolate(i / (n - 1), normalized=True).coords[0] for i in range(n)])


def min_rect(g):
    """Oriented minimum rectangle: centre, length (long side), width, heading of the long side (deg)."""
    r = g.minimum_rotated_rectangle
    c = np.array(r.exterior.coords)[:4]
    e1, e2 = c[1] - c[0], c[2] - c[1]
    if np.hypot(*e1) < np.hypot(*e2):
        e1, e2 = e2, e1
    head = (math.degrees(math.atan2(e1[0], -e1[1])) + 360) % 180
    cen = r.centroid
    return dict(x=r1(cen.x), z=r1(cen.y), length=r1(np.hypot(*e1)), width=r1(np.hypot(*e2)), heading=round(head, 2))


def footprint(g, tol=0.5):
    if g.geom_type == 'MultiPolygon':
        g = max(g.geoms, key=lambda p: p.area)
    g = g.simplify(tol)
    return pts1(list(g.exterior.coords)[:-1])


def site(b, pred, label):
    cands = [r for r in b if pred(r)]
    if not cands:
        raise RuntimeError(f'no footprint for {label}')
    r = max(cands, key=lambda r: r['geom'].area)
    g = r['geom']
    c = g.centroid
    d = dict(x=r1(c.x), z=r1(c.y), height=r.get('height'), footprint=footprint(g), rect=min_rect(g),
             ground=r1(ground(c.x, c.y)))
    log(f'{label}: {d["x"]},{d["z"]} h={d["height"]} rect={d["rect"]} ground={d["ground"]}')
    return d


# --------------------------------------------------------------------------------------------
# Golden Gate

def golden_gate(infra, roads):
    sup = [r for r in infra if r['cls'] == 'bridge_support' and r['geom'].geom_type == 'Polygon']

    def legs_near(cx, cz):
        # tower leg footprints: ~10 × 17 m polygons within 40 m of the tower
        def leglike(g):
            b = g.bounds
            w, h = b[2] - b[0], b[3] - b[1]
            return 7 < min(w, h) < 13 and 12 < max(w, h) < 20
        c = [r['geom'] for r in sup if leglike(r['geom']) and r['geom'].centroid.distance(Point(cx, cz)) < 40]
        pts = np.array([[g.centroid.x, g.centroid.y] for g in c])
        pts = pts[np.argsort(pts[:, 0])]
        gap = np.argmax(np.diff(pts[:, 0]))
        return pts[:gap + 1].mean(0), pts[gap + 1:].mean(0)

    sw, se = legs_near(-8731, -21389)
    nw, ne = legs_near(-8849, -22664)
    S = (sw + se) / 2
    N = (nw + ne) / 2
    A = (N - S) / np.linalg.norm(N - S)
    R = np.array([-A[1], A[0]])
    span = float(np.linalg.norm(N - S))
    heading = math.degrees(math.atan2(A[0], -A[1])) % 360
    log(f'GG towers S {S} N {N} span {span:.1f} heading {heading:.2f} leg sep {np.linalg.norm(se - sw):.1f}')

    def sv(p):
        d = np.asarray(p) - S
        return float(d @ A), float(d @ R)

    pyl = [r['geom'] for r in infra if r['cls'] == 'bridge_support' and r['geom'].geom_type == 'LineString'
           and 30 < r['geom'].length < 120 and r['geom'].centroid.distance(Point(*S)) < 2200]
    pylons = sorted([sv((g.centroid.x, g.centroid.y))[0] for g in pyl])
    log('GG pylon stations', [round(p, 1) for p in pylons])

    gg = [r for r in roads if r['name'] == 'Golden Gate Bridge' and r['geom'].length > 2000]
    lines = []
    for r in gg:
        c = np.array(r['geom'].coords)
        if c[0][1] < c[-1][1]:
            c = c[::-1]  # order south -> north
        lines.append(c)

    def v_of_s(c):
        s = np.array([sv(p)[0] for p in c])
        v = np.array([sv(p)[1] for p in c])
        o = np.argsort(s)
        return s[o], v[o]

    (s1, v1), (s2, v2) = v_of_s(lines[0]), v_of_s(lines[1])
    lo, hi = max(s1.min(), s2.min()), min(s1.max(), s2.max())
    ss = np.arange(math.ceil(lo / 5) * 5, hi, 5.0)
    vc = (np.interp(ss, s1, v1) + np.interp(ss, s2, v2)) / 2
    # straight between the curves: force v = 0 and remove each curve's constant offset
    off_s = float(np.interp(-450, ss, vc))
    off_n = float(np.interp(1750, ss, vc))
    vc = np.where(ss < 600, vc - off_s, vc - off_n)
    vc = np.where((ss > -470) & (ss < 1800), 0.0, vc)
    s_end_sf, s_end_marin = -665.0, 2045.0
    keep = (ss >= s_end_sf) & (ss <= s_end_marin)
    cl = []
    for s, v in zip(ss[keep], vc[keep]):
        if -470 < s < 1800 and abs(s % 100) > 1e-6 and s not in (-465, 1795):
            continue
        p = S + A * s + R * v
        cl.append([r1(p[0]), r1(p[1])])
    gs = []
    for s in np.arange(s_end_sf, s_end_marin + 1, 20.0):
        v = float(np.interp(s, ss, vc))
        p = S + A * s + R * v
        gs.append(r1(ground(p[0], p[1])))

    return dict(
        southTower=dict(x=r1(S[0]), z=r1(S[1]), legW=[r1(sw[0]), r1(sw[1])], legE=[r1(se[0]), r1(se[1])]),
        northTower=dict(x=r1(N[0]), z=r1(N[1]), legW=[r1(nw[0]), r1(nw[1])], legE=[r1(ne[0]), r1(ne[1])]),
        mainSpan=r1(span), heading=round(heading, 3),
        pylonStations=[r1(p) for p in pylons],
        centerline=cl, sEnds=[s_end_sf, s_end_marin],
        groundStep=20, groundFrom=s_end_sf, ground=gs,
        towerGround=[r1(ground(*S)), r1(ground(*N))],
    )


# --------------------------------------------------------------------------------------------
# Bay Bridge

def poly_centroid(infra, near, maxd=40, cls='bridge_support'):
    best = None
    for r in infra:
        if r['cls'] != cls:
            continue
        d = r['geom'].centroid.distance(Point(*near))
        if d < maxd and (best is None or d < best[0]):
            best = (d, r['geom'])
    if best is None:
        raise RuntimeError(f'no support near {near}')
    c = best[1].centroid
    return [r1(c.x), r1(c.y)]


def bay_bridge(infra, roads):
    bb = [r for r in roads if r['name'] in ('Dwight D. Eisenhower Highway', 'Route 80', None)]
    # west span: upper deck westbound (YBI -> SF), lower deck eastbound (SF -> YBI)
    upper = chain(bb, [((1034, -20730), (-1133, -18221)), ((-1134, -18220), (-1597, -17815))])
    lower = chain(bb, [((-1413, -17971), (-1111, -18234)), ((-1111, -18234), (-1051, -18282)),
                       ((-1051, -18282), (1042, -20735))])
    # YBI tunnel (both decks) + east span (side by side)
    tun_e = chain(bb, [((1042, -20735), (1263, -20994))])
    tun_w = chain(bb, [((1283, -21023), (1034, -20730))])
    east_eb = chain(bb, [((1263, -20994), (1551, -21309)), ((1551, -21309), (5104, -22335))])
    east_wb = chain(bb, [((4933, -22339), (1561, -21367)), ((1561, -21367), (1283, -21023))])
    west = dict(
        W1=poly_centroid(infra, (-834, -18536), cls='bridge_support'),
        W2=poly_centroid(infra, (-602, -18807)), W3=poly_centroid(infra, (-145, -19344)),
        W4=poly_centroid(infra, (101, -19633)), W5=poly_centroid(infra, (346, -19921)),
        W6=poly_centroid(infra, (803, -20458)), YBI=poly_centroid(infra, (1047, -20744)),
    )
    for k in west:
        log(f'BB {k}: {west[k]}')
    # SAS: transverse deck links every ~30 m ('bridge' polygons) + the tower support polygon
    links = [r['geom'].centroid for r in infra if r['cls'] == 'bridge' and r['geom'].geom_type == 'Polygon'
             and 100 < r['geom'].area < 260 and 1600 < r['geom'].centroid.x < 2200
             and -21850 < r['geom'].centroid.y < -21380]
    links = np.array(sorted([[p.x, p.y] for p in links]))
    T1 = poly_centroid(infra, (1809, -21528), maxd=10)
    a = links[0]
    b = links[-1]
    ax = (b - a) / np.linalg.norm(b - a)
    log(f'SAS links {len(links)} from {a} to {b}, axis heading {math.degrees(math.atan2(ax[0], -ax[1])) % 360:.2f}, '
        f'T1 {T1} back span {np.dot(np.array(T1) - a, ax):.1f}')
    W2e = np.array(T1) - ax * 180.0
    E2 = np.array(T1) + ax * 385.0
    east = dict(W2=[r1(W2e[0]), r1(W2e[1])], T1=T1, E2=[r1(E2[0]), r1(E2[1])],
                heading=round(math.degrees(math.atan2(ax[0], -ax[1])) % 360, 3))
    log('SAS', east)
    gr = {k: r1(ground(*v)) for k, v in west.items()}
    return dict(west=west, westGround=gr, east=east,
                upper=pts1(upper), lower=pts1(lower), tunnelEB=pts1(tun_e), tunnelWB=pts1(tun_w),
                eastEB=pts1(east_eb), eastWB=pts1(east_wb))


def simple_bridge(roads, name, picks_a, picks_b, step_ground=100):
    rr = [r for r in roads if r['name'] == name]
    a = chain(rr, picks_a)
    b = chain(rr, picks_b)
    la = LineString(a)
    gs = [r1(ground(*la.interpolate(d).coords[0])) for d in np.arange(0, la.length, step_ground)]
    return dict(a=pts1(a), b=pts1(b), groundStep=step_ground, groundA=gs)


# --------------------------------------------------------------------------------------------
# Port of Oakland container cranes: rows along wharf edges (Overture base/land edges)

WHARVES = [
    # name, edge polyline (land boundary), crane count
    ('OICT', [(4740, -19701), (5446, -19473), (6135, -19250)], 10),
    ('Matson', [(6135, -19250), (6484, -19137), (6794, -19123)], 4),
    ('TraPac', [(4055, -21058), (4515, -21003), (4919, -20954)], 5),
    ('TraPac-outer', [(4971, -20979), (5226, -21284)], 3),
    ('Everport', [(3316, -20166), (4032, -20328), (4498, -20580)], 7),
]


def cranes():
    out = []
    for name, edge, n in WHARVES:
        line = LineString(edge)
        L = line.length
        for i in range(n):
            d = L * (i + 0.5) / n
            p = np.array(line.interpolate(d).coords[0])
            q = np.array(line.interpolate(min(L, d + 5)).coords[0]) - np.array(line.interpolate(max(0, d - 5)).coords[0])
            t = q / np.linalg.norm(q)
            nrm = np.array([-t[1], t[0]])
            # water side: lower terrain
            if ground(*(p + nrm * 80)) > ground(*(p - nrm * 80)):
                nrm = -nrm
            c = p - nrm * 24  # crane rail centre ~24 m inland of the wharf edge
            head = math.degrees(math.atan2(nrm[0], -nrm[1])) % 360  # boom points to the water
            out.append([r1(c[0]), r1(c[1]), round(head, 1)])
        log(f'cranes {name}: {n}')
    return out


# --------------------------------------------------------------------------------------------

def sites(b):
    W = lambda k: (lambda r: k in r['win'])
    named = lambda k, n: (lambda r: k in r['win'] and r['names'] == n and not r['part'])
    out = {}
    out['salesforce'] = site(b, named('salesforce', 'Salesforce Tower'), 'Salesforce Tower')
    out['transamerica'] = site(b, named('transamerica', 'Transamerica Pyramid'), 'Transamerica Pyramid')
    out['coit'] = site(b, named('coit', 'Coit Tower'), 'Coit Tower')
    out['cityhall'] = site(b, named('cityhall', 'San Francisco City Hall'), 'City Hall')
    # City Hall dome: centre of the tallest parts
    dome = [r for r in b if 'cityhall' in r['win'] and r['part'] and (r.get('height') or 0) >= 75]
    dc = shapely.union_all([r['geom'] for r in dome]).centroid
    out['cityhall']['dome'] = [r1(dc.x), r1(dc.y)]
    out['ferry'] = site(b, named('ferry', 'San Francisco Ferry Building'), 'Ferry Building')
    tw = [r for r in b if 'ferry' in r['win'] and r['part'] and (r.get('height') or 0) > 40]
    tc = shapely.union_all([r['geom'] for r in tw]).centroid
    out['ferry']['tower'] = [r1(tc.x), r1(tc.y)]
    out['palace'] = site(b, named('palace', 'Palace of Fine Arts'), 'Palace of Fine Arts')
    hall = site(b, lambda r: 'palace' in r['win'] and not r['part'] and (r.get('height') or 0) == 20 and r['geom'].area > 10000,
                'Palace hall')
    out['palace']['hall'] = hall
    out['oracle'] = site(b, lambda r: 'oracle' in r['win'] and r.get('class') == 'stadium' and not r['part'], 'Oracle Park')
    # playing field (land_use class=pitch): fixes the diamond's position and orientation
    pitch = load_pitch(out['oracle']['x'], out['oracle']['z'])
    if pitch is not None:
        out['oracle']['pitch'] = footprint(pitch)
        log('Oracle Park pitch', len(out['oracle']['pitch']), 'vertices', round(pitch.area), 'm2')
    out['chase'] = site(b, named('chase', 'Chase Center'), 'Chase Center')
    out['fortpoint'] = site(b, named('fortpoint', 'Fort Point'), 'Fort Point')
    out['sutro'] = site(b, named('sutro', 'Sutro Tower'), 'Sutro Tower')
    alc = {}
    for n in ['Main Prison', 'New Industries Building', 'Building 64', 'Dining Hall', 'Model Industries Building',
              'Powerhouse', 'Administration Block', 'Quartermaster', "Warden's House", 'Post Exchange & Officers\' Club',
              'Water Tower', 'Alcatraz Island Lighthouse', 'Sally Port', 'Electric Shop']:
        try:
            alc[n] = site(b, named('alcatraz', n), n)
        except RuntimeError as e:
            log('WARN', e)
    out['alcatraz'] = alc
    # Mount Davidson summit (cross) — highest terrain point near the published location
    cx, cz = to_local(37.73828, -122.45366)
    best = max(((ground(cx + dx, cz + dz), cx + dx, cz + dz) for dx in range(-80, 81, 8) for dz in range(-80, 81, 8)))
    out['davidson'] = dict(x=r1(best[1]), z=r1(best[2]), ground=r1(best[0]))
    log('Mt Davidson summit', out['davidson'])
    return out


def main():
    infra = load_infra()
    roads = load_bridge_roads()
    b = load_buildings()
    data = {}
    data['GG_REF'] = golden_gate(infra, roads)
    data['BB_REF'] = bay_bridge(infra, roads)
    data['SM_REF'] = simple_bridge(roads, 'San Mateo - Hayward Bridge',
                                   [((10103, 5519), (22365, -582))], [((19780, 461), (10122, 5478))])
    data['RSR_REF'] = simple_bridge(roads, 'Richmond-San Rafael Bridge',
                                    [((-8830, -35682), (-1510, -34548))], [((-2260, -34546), (-8734, -35665))])
    data['DB_REF'] = simple_bridge(roads, 'Dumbarton Bridge',
                                   [((21764, 13957), (27205, 9289))], [((26716, 9581), (21418, 14327))])
    data['SITES_REF'] = sites(b)
    data['CRANES_REF'] = cranes()
    js = ['// GENERATED by src/world/landmarks/pipeline/extract_refs.py — do not edit by hand.',
          '// Landmark reference positions (local metres: +x east, +z south) from Overture Maps',
          '// 2026-09-23.1 (bridge supports, bridge road centrelines, building footprints, wharf edges)',
          '// and Terrarium DEM ground heights. See the pipeline for the derivation of each value.', '']
    for k, v in data.items():
        js.append(f'export const {k} = {json.dumps(v, separators=(",", ":"))};')
        js.append('')
    out = os.environ.get('LM_REFS_OUT', OUT)
    open(out, 'w').write('\n'.join(js))
    log('wrote', out, os.path.getsize(out), 'bytes')


if __name__ == '__main__':
    main()
