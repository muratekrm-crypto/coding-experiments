#!/usr/bin/env python3
"""Bakes landmark reference positions into src/world/landmarks/refData.js.

Sources (read from the local Overture cache, sf-flight-sim/.cache/data/overture_2026-09-23.1/,
row groups previously fetched by bbox from s3://overturemaps-us-west-2/release/2026-09-23.1/):
  * base/infrastructure  — bridge supports (tower legs, piers, anchorages), bridge outlines
  * transportation/segment — bridge road centrelines (is_bridge / is_tunnel flags, level rules)
  * buildings/building(+_part) — landmark footprints and heights
Ground heights come from the cached Terrarium DEM tiles (.cache/terrain/terrarium/15).

Everything is converted with the project's local projection (CONTRACTS.md / tools/README.md).
Usage:  python3 src/world/landmarks/pipeline/extract_refs.py
"""
import glob
import json
import math
import os
import pickle
import re
import sys

import numpy as np
import pyarrow.parquet as pq
import shapely
from shapely import wkb
from shapely.geometry import LineString, Point, Polygon, MultiPolygon
from shapely.ops import unary_union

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
            if t['id'][i] in seen or t['subtype'][i] not in ('bridge', 'tower', 'communication', 'pier'):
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
            if t['class'][i] not in ('motorway', 'trunk', 'primary'):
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


KW = re.compile(r'salesforce|transamerica|coit|city hall|ferry building|palace of fine arts|alcatraz|cellhouse|'
                r'oracle park|chase center|fort point|sutro|davidson|lighthouse|water tower|warden|'
                r'rotunda|exploratorium|clock tower', re.I)


def load_buildings():
    """Named landmark buildings plus everything inside a few small windows (Alcatraz, Fort Point…)."""
    cp = os.path.join(CACHE, 'buildings.pkl')
    if os.path.exists(cp):
        return pickle.load(open(cp, 'rb'))
    WIN = {k: v for k, v in WINDOWS.items()}
    rows, seen = [], set()
    files = glob.glob(os.path.join(OVT, 'buildings_building', '*.parquet')) + \
        glob.glob(os.path.join(OVT, 'buildings_building_part', '*.parquet'))
    for f in files:
        names = pq.read_schema(f).names
        # read the cheap columns first, then fetch geometry only for the matching rows
        t = pq.read_table(f, columns=['id', 'bbox', 'names'])
        ids = t['id'].to_pylist()
        bb = t['bbox'].to_pylist()
        nm = [(n or {}).get('primary') for n in t['names'].to_pylist()]
        keep = []
        for i in range(len(ids)):
            if ids[i] in seen:
                continue
            b = bb[i]
            x0, z1 = to_local(b['ymin'], b['xmin'])
            x1, z0 = to_local(b['ymax'], b['xmax'])
            hit = [k for k, (a, bx, c, e) in WIN.items() if x1 > a and x0 < bx and z1 > c and z0 < e]
            if (nm[i] and KW.search(nm[i])) or hit:
                keep.append((i, hit))
        if not keep:
            continue
        cols = [c for c in ['geometry', 'height', 'min_height', 'num_floors', 'roof_shape', 'class'] if c in names]
        full = pq.read_table(f, columns=cols).to_pydict()
        for i, hit in keep:
            seen.add(ids[i])
            rows.append(dict(id=ids[i], name=nm[i], part='building_part' in f, win=hit,
                             geom=_proj(wkb.loads(full['geometry'][i])),
                             height=full.get('height', [None] * (i + 1))[i],
                             min_height=full.get('min_height', [None] * (i + 1))[i],
                             cls=full.get('class', [None] * (i + 1))[i]))
    os.makedirs(CACHE, exist_ok=True)
    pickle.dump(rows, open(cp, 'wb'))
    return rows


# local x0, x1, z0, z1 windows where we keep every building (to find unnamed parts)
WINDOWS = {
    'alcatraz': (-3600, -2700, -23300, -22600),
    'fortpoint': (-8800, -8550, -21150, -20850),
    'ferry': (-1350, -1050, -19650, -19300),
    'cityhall': (-3800, -3400, -17950, -17650),
    'palace': (-6250, -5850, -20950, -20650),
    'coit': (-2900, -2600, -21000, -20700),
    'salesforce': (-1700, -1450, -18800, -18550),
    'transamerica': (-2250, -2050, -19750, -19550),
    'oracle': (-1300, -650, -17700, -17150),
    'chase': (-700, -250, -16600, -16150),
}


# --------------------------------------------------------------------------------------------
# Terrain (Terrarium z15 tiles)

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
    for Z in (15, 14, 13, 12):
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


def r1(v):
    return round(float(v), 1)


# --------------------------------------------------------------------------------------------
# Golden Gate

def golden_gate(infra, roads):
    sup = [r for r in infra if r['cls'] == 'bridge_support' and r['geom'].geom_type == 'Polygon']

    def legs_near(cx, cz):
        # tower leg footprints: ~10 × 17 m polygons, area 100–130 m², within 40 m
        def leglike(g):
            b = g.bounds
            w, h = b[2] - b[0], b[3] - b[1]
            return 7 < min(w, h) < 13 and 12 < max(w, h) < 20
        c = [r['geom'] for r in sup if leglike(r['geom']) and r['geom'].centroid.distance(Point(cx, cz)) < 40]
        pts = np.array([[g.centroid.x, g.centroid.y] for g in c])
        # two clusters by x
        order = np.argsort(pts[:, 0])
        pts = pts[order]
        gap = np.argmax(np.diff(pts[:, 0]))
        a, b = pts[:gap + 1].mean(0), pts[gap + 1:].mean(0)
        return a, b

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

    # pylons (bridge_support LineStrings ~40 m long across the deck)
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
    # thin the straight part: keep only every 100 m there
    cl = []
    for s, v in zip(ss[keep], vc[keep]):
        if -470 < s < 1800 and abs(s % 100) > 1e-6 and s not in (-465, 1795):
            continue
        p = S + A * s + R * v
        cl.append([r1(p[0]), r1(p[1])])
    log(f'GG centreline {len(cl)} pts')

    # ground samples along the centreline every 20 m (for bents)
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

def main():
    infra = load_infra()
    roads = load_bridge_roads()
    data = {}
    data['GG_REF'] = golden_gate(infra, roads)
    js = ['// GENERATED by src/world/landmarks/pipeline/extract_refs.py — do not edit by hand.',
          '// Landmark reference positions (local metres: +x east, +z south) from Overture Maps',
          '// 2026-09-23.1 (bridge supports, bridge road centrelines, building footprints) and',
          '// Terrarium DEM ground heights. See the pipeline for the derivation of each value.', '']
    for k, v in data.items():
        js.append(f'export const {k} = {json.dumps(v, separators=(",", ":"))};')
        js.append('')
    open(OUT, 'w').write('\n'.join(js))
    log('wrote', OUT, os.path.getsize(OUT), 'bytes')


if __name__ == '__main__':
    main()
