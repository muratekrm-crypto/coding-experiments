#!/usr/bin/env python3
"""Bake SFO + OAK airport geometry into src/world/airports/airport-data.js (airport agent).

Inputs (run tools/airport/fetch_overture.py first; cached in .cache/airport/):
  infrastructure.parquet  Overture base/infrastructure (OSM aeroways: taxiways, aprons, stopways, gates,
                          light masts, approach-light piers)
  buildings.parquet, building_parts.parquet   Overture buildings (terminals, control tower)
  water.parquet           Overture base/water (shoreline check for the flatten zones)

Runway ends are NOT taken from OSM: they come from FAA-derived sources (see RUNWAYS below):
  landing-threshold lat/lon, displacement and threshold elevation from the FAA CIFP (ARINC 424) records,
  published length/width from the FAA 5010 (via OurAirports), ILS ident/frequency from FAA NASR
  (via IVAO-US sector files), glideslope angle and TCH from the CIFP final approach legs.

    python3 tools/airport/build_airport.py            # writes src/world/airports/airport-data.js
    python3 tools/airport/build_airport.py --plot     # also writes .cache/airport/*.png previews
"""
import argparse
import base64
import json
import math
import os
import sys

import numpy as np
import pyarrow.parquet as pq
from shapely import wkb
from shapely.geometry import LineString, MultiLineString, Point, Polygon, MultiPolygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union, linemerge, substring

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
CACHE = os.path.join(ROOT, '.cache', 'airport')
OUT = os.path.join(ROOT, 'src', 'world', 'airports', 'airport-data.js')
OUT_GEOM = os.path.join(ROOT, 'src', 'world', 'airports', 'airport-geometry.js')

FT = 0.3048

# --- projection: identical to src/core/geo.js (see tools/README.md) ---------------------------------
LAT0, LON0 = 37.6213, -122.3790
_phi = math.radians(LAT0)
M_PER_DEG_LAT = 111132.954 - 559.822 * math.cos(2 * _phi) + 1.175 * math.cos(4 * _phi)
M_PER_DEG_LON = 111412.84 * math.cos(_phi) - 93.5 * math.cos(3 * _phi) + 0.118 * math.cos(5 * _phi)


def to_local(lat, lon):
    return ((lon - LON0) * M_PER_DEG_LON, -(lat - LAT0) * M_PER_DEG_LAT)


def to_latlon(x, z):
    return (LAT0 - z / M_PER_DEG_LAT, LON0 + x / M_PER_DEG_LON)


def dms(lat_s, lon_s):
    """'N37374346', 'W122233621' (ARINC 424 DDMMSSss / DDDMMSSss) -> (lat, lon)."""
    def conv(s, deg_digits):
        sign = -1 if s[0] in 'SW' else 1
        d = int(s[1:1 + deg_digits])
        m = int(s[1 + deg_digits:3 + deg_digits])
        sec = int(s[3 + deg_digits:]) / 100.0
        return sign * (d + m / 60 + sec / 3600)
    return conv(lat_s, 2), conv(lon_s, 3)


def heading_of(dx, dz):
    return (math.degrees(math.atan2(dx, -dz)) + 360) % 360


# --- authoritative runway table ---------------------------------------------------------------------
# thr: landing threshold (CIFP runway record), disp: displaced threshold distance (ft), elev: published
# threshold elevation (ft). ils: FAA NASR ident + frequency; gs/tch from the CIFP final approach leg
# (runway-fix altitude = threshold elevation + TCH, vertical angle). als: approach light system.
RUNWAYS = {
    'SFO': {
        'icao': 'KSFO', 'name': 'San Francisco International', 'fieldElevFt': 13, 'pavement': 4.0,
        'holdDist': 85.3,  # 280 ft runway holding position (ADG VI / approach cat D)
        'box': (-122.415, 37.585, -122.325, 37.648),
        'runways': [
            {'id': '10L/28R', 'widthFt': 200, 'publishedLengthFt': 11870, 'ends': [
                {'id': '10L', 'thr': dms('N37374346', 'W122233621'), 'disp': 0, 'elev': 6, 'ils': None,
                 'als': None, 'reil': True, 'tdz': False, 'papi': 3.0},
                {'id': '28R', 'thr': dms('N37365011', 'W122212901'), 'disp': 300, 'elev': 13,
                 'ils': {'ident': 'I-GWQ', 'freqMHz': 111.70, 'glideslopeDeg': 3.00, 'tchFt': 55, 'cat': 'III', 'courseMag': 284},
                 'als': 'ALSF2', 'reil': False, 'tdz': True, 'papi': 3.0},
            ]},
            {'id': '10R/28L', 'widthFt': 200, 'publishedLengthFt': 11381, 'ends': [
                {'id': '10R', 'thr': dms('N37373465', 'W122233518'), 'disp': 0, 'elev': 7, 'ils': None,
                 'als': None, 'reil': True, 'tdz': False, 'papi': 3.0},
                {'id': '28L', 'thr': dms('N37364355', 'W122213335'), 'disp': 300, 'elev': 13,
                 'ils': {'ident': 'I-SFO', 'freqMHz': 109.55, 'glideslopeDeg': 2.85, 'tchFt': 53, 'cat': 'II', 'courseMag': 284},
                 'als': 'ALSF2', 'reil': False, 'tdz': True, 'papi': 2.85},
            ]},
            {'id': '1R/19L', 'widthFt': 200, 'publishedLengthFt': 8650, 'ends': [
                {'id': '1R', 'thr': dms('N37362769', 'W122224850'), 'disp': 560, 'elev': 11, 'ils': None,
                 'als': None, 'reil': True, 'tdz': False, 'papi': 3.0},
                {'id': '19L', 'thr': dms('N37373843', 'W122220160'), 'disp': 0, 'elev': 11,
                 'ils': {'ident': 'I-SIA', 'freqMHz': 108.90, 'glideslopeDeg': 3.00, 'tchFt': 55, 'cat': 'I', 'courseMag': 194},
                 'als': 'MALSF', 'reil': False, 'tdz': True, 'papi': 3.0},
            ]},
            {'id': '1L/19R', 'widthFt': 200, 'publishedLengthFt': 7650, 'ends': [
                {'id': '1L', 'thr': dms('N37363403', 'W122225483'), 'disp': 640, 'elev': 10, 'ils': None,
                 'als': None, 'reil': True, 'tdz': False, 'papi': 3.0},
                {'id': '19R', 'thr': dms('N37373533', 'W122221419'), 'disp': 0, 'elev': 9, 'ils': None,
                 'als': None, 'reil': True, 'tdz': False, 'papi': 3.0},
            ]},
        ],
    },
    'OAK': {
        'icao': 'KOAK', 'name': 'Oakland International', 'fieldElevFt': 9, 'pavement': 2.8,
        'holdDist': 76.2,  # 250 ft
        'box': (-122.265, 37.690, -122.185, 37.745),
        'runways': [
            {'id': '12/30', 'widthFt': 150, 'publishedLengthFt': 10520, 'ends': [
                {'id': '12', 'thr': dms('N37431223', 'W122143161'), 'disp': 0, 'elev': 8,
                 'ils': {'ident': 'I-AAZ', 'freqMHz': 111.90, 'glideslopeDeg': 2.75, 'tchFt': 56, 'cat': 'I', 'courseMag': 116},
                 'als': 'MALSR', 'reil': False, 'tdz': False, 'papi': 2.75},
                {'id': '30', 'thr': dms('N37420610', 'W122125242'), 'disp': 114, 'elev': 9,
                 'ils': {'ident': 'I-INB', 'freqMHz': 108.70, 'glideslopeDeg': 3.00, 'tchFt': 55, 'cat': 'III', 'courseMag': 296},
                 'als': 'ALSF2', 'reil': False, 'tdz': True, 'papi': 3.0},
            ]},
            {'id': '10L/28R', 'widthFt': 150, 'publishedLengthFt': 5457, 'ends': [
                {'id': '10L', 'thr': dms('N37434969', 'W122131985'), 'disp': 0, 'elev': 6, 'ils': None,
                 'als': None, 'reil': True, 'tdz': False, 'papi': 3.0},
                {'id': '28R', 'thr': dms('N37432933', 'W122121695'), 'disp': 0, 'elev': 6,
                 'ils': {'ident': 'I-OAK', 'freqMHz': 109.90, 'glideslopeDeg': 3.00, 'tchFt': 53, 'cat': 'I', 'courseMag': 278},
                 'als': 'MALSR', 'reil': False, 'tdz': False, 'papi': 3.0},
            ]},
            {'id': '10R/28L', 'widthFt': 150, 'publishedLengthFt': 6213, 'ends': [
                {'id': '10R', 'thr': dms('N37434335', 'W122133325'), 'disp': 0, 'elev': 8, 'ils': None,
                 'als': None, 'reil': True, 'tdz': False, 'papi': 3.0},
                {'id': '28L', 'thr': dms('N37432019', 'W122122163'), 'disp': 0, 'elev': 8, 'ils': None,
                 'als': None, 'reil': True, 'tdz': False, 'papi': 3.0},
            ]},
            {'id': '15/33', 'widthFt': 75, 'publishedLengthFt': 3376, 'ends': [
                {'id': '15', 'thr': dms('N37442505', 'W122132211'), 'disp': 0, 'elev': 1, 'ils': None,
                 'als': None, 'reil': False, 'tdz': False, 'papi': None},
                {'id': '33', 'thr': dms('N37435291', 'W122131083'), 'disp': 0, 'elev': 4, 'ils': None,
                 'als': None, 'reil': False, 'tdz': False, 'papi': None},
            ]},
        ],
    },
}

# Overture building ids of the SFO terminals + tower that the airport system models itself (the city
# system skips them via AIRPORT_EXCLUSIONS).
SFO_TERMINALS = {
    'itb': ('0b96caa2-790e-4f13-aed5-b116abbac029', 'International Terminal'),
    'itb-a': ('33a5db7a-42d7-4496-9e5b-3dd044ccd712', 'International Boarding Area A'),
    'itb-g': ('a76f2fb3-163c-46f4-934d-69d7e29c44eb', 'International Boarding Area G'),
    't1': ('ff3cd931-503b-47c9-9e61-c87f7000761c', 'Harvey Milk Terminal 1'),
    't2': ('1c12ed61-edd9-461a-83bc-3da031583143', 'Terminal 2'),
    't3': ('748deda8-3543-4156-acc8-744104f78528', 'Terminal 3'),
}

TAXI_WIDTH = {'taxiway': 23.0, 'taxilane': 16.0}


def load(name):
    path = os.path.join(CACHE, f'{name}.parquet')
    if not os.path.exists(path):
        sys.exit(f'missing {path} - run tools/airport/fetch_overture.py first')
    return pq.read_table(path).to_pylist()


def geom_local(g):
    """Shapely geometry (lon/lat) -> same geometry in local x/z meters."""
    from shapely.ops import transform
    return transform(lambda lon, lat, z=None: ((np.asarray(lon) - LON0) * M_PER_DEG_LON,
                                               -(np.asarray(lat) - LAT0) * M_PER_DEG_LAT), g)


def polys_of(g):
    if g.is_empty:
        return []
    if isinstance(g, Polygon):
        return [g]
    if isinstance(g, MultiPolygon):
        return list(g.geoms)
    out = []
    for p in getattr(g, 'geoms', []):
        out.extend(polys_of(p))
    return out


def lines_of(g):
    if g.is_empty:
        return []
    if isinstance(g, LineString):
        return [g]
    if isinstance(g, MultiLineString):
        return list(g.geoms)
    out = []
    for p in getattr(g, 'geoms', []):
        out.extend(lines_of(p))
    return out


def rect(p0, p1, width):
    """Rectangle polygon of `width` around segment p0->p1 (local coords)."""
    dx, dz = p1[0] - p0[0], p1[1] - p0[1]
    L = math.hypot(dx, dz)
    nx, nz = -dz / L * width / 2, dx / L * width / 2
    return Polygon([(p0[0] + nx, p0[1] + nz), (p1[0] + nx, p1[1] + nz), (p1[0] - nx, p1[1] - nz), (p0[0] - nx, p0[1] - nz)])


def r1(v):
    return round(float(v), 1)


def r2(v):
    return round(float(v), 2)


# --- runway geometry --------------------------------------------------------------------------------
def build_runways(ap, infra_local):
    """Computes pavement ends, headings, lengths; matches OSM stopways (blast pads) to runway ends."""
    stopways = [(r, g) for r, g in infra_local if r['class'] == 'stopway' and isinstance(g, LineString)]
    out = []
    for rw in ap['runways']:
        a, b = rw['ends']
        ta = to_local(*a['thr'])
        tb = to_local(*b['thr'])
        dx, dz = tb[0] - ta[0], tb[1] - ta[1]
        L_thr = math.hypot(dx, dz)
        ux, uz = dx / L_thr, dz / L_thr
        pa = (ta[0] - ux * a['disp'] * FT, ta[1] - uz * a['disp'] * FT)
        pb = (tb[0] + ux * b['disp'] * FT, tb[1] + uz * b['disp'] * FT)
        length = math.hypot(pb[0] - pa[0], pb[1] - pa[1])
        width = rw['widthFt'] * FT
        hdg = heading_of(ux, uz)
        ends = []
        for end, pav, thr, sgn in ((a, pa, ta, 1), (b, pb, tb, -1)):
            # blast pad: OSM stopway touching this pavement end and running outward
            pad = 0.0
            for r, g in stopways:
                c = list(g.coords)
                for p, q in ((c[0], c[-1]), (c[-1], c[0])):
                    if math.hypot(p[0] - pav[0], p[1] - pav[1]) < 40:
                        ox, oz = q[0] - p[0], q[1] - p[1]
                        ol = math.hypot(ox, oz)
                        if ol > 10 and (ox * -ux * sgn + oz * -uz * sgn) / ol > 0.98:
                            pad = max(pad, ol)
            lat, lon = to_latlon(*thr)
            plat, plon = to_latlon(*pav)
            ends.append({
                'id': end['id'],
                'thr': [r2(thr[0]), r2(thr[1])], 'thrLatLon': [round(lat, 7), round(lon, 7)],
                'pav': [r2(pav[0]), r2(pav[1])], 'pavLatLon': [round(plat, 7), round(plon, 7)],
                'displacedM': r2(end['disp'] * FT), 'elevationFt': end['elev'],
                'headingTrue': round(hdg if sgn == 1 else (hdg + 180) % 360, 2),
                'ils': ({**{k: v for k, v in end['ils'].items() if k != 'tchFt'}, 'tchM': r2(end['ils']['tchFt'] * FT)}
                        if end['ils'] else None),
                'als': end['als'], 'reil': end['reil'], 'tdz': end['tdz'], 'papi': end['papi'],
                'blastPadM': r1(pad),
            })
        out.append({'id': rw['id'], 'lengthM': r2(length), 'widthM': r2(width), 'headingTrue': round(hdg, 2),
                     'publishedLengthFt': rw['publishedLengthFt'], 'ends': ends})
        print(f"  {rw['id']:8s} len {length / FT:8.0f} ft (pub {rw['publishedLengthFt']}) hdg {hdg:6.2f}/{(hdg + 180) % 360:6.2f} "
              f"pads {ends[0]['blastPadM']}/{ends[1]['blastPadM']} m", flush=True)
    return out


def runway_polys(runways):
    rws, pads = [], []
    for rw in runways:
        a, b = rw['ends']
        rws.append(rect(a['pav'], b['pav'], rw['widthM']))
        for e, o in ((a, b), (b, a)):
            if e['blastPadM'] > 1:
                dx, dz = e['pav'][0] - o['pav'][0], e['pav'][1] - o['pav'][1]
                L = math.hypot(dx, dz)
                q = (e['pav'][0] + dx / L * e['blastPadM'], e['pav'][1] + dz / L * e['blastPadM'])
                pads.append(rect(e['pav'], q, rw['widthM']))
    return rws, pads


# --- helpers for encoding ---------------------------------------------------------------------------
def ring_coords(ring, cx, cz):
    pts = list(ring.coords)[:-1]
    return [v for x, z in pts for v in (round(x - cx, 1), round(z - cz, 1))]


def poly_rings(p, cx, cz):
    p = orient(p, 1.0)
    return [ring_coords(p.exterior, cx, cz)] + [ring_coords(i, cx, cz) for i in p.interiors]


def b64_i16(values):
    """Flat list of 0.1 m values -> base64 of little-endian int16 (decimeters)."""
    arr = np.round(np.asarray(values, dtype=np.float64) * 10).astype(np.int64)
    assert arr.min() >= -32768 and arr.max() <= 32767, 'coordinate out of int16 range'
    return base64.b64encode(arr.astype('<i2').tobytes()).decode('ascii')


def encode_polys(polys, cx, cz):
    out = []
    for p in polys:
        rings = poly_rings(p, cx, cz)
        out.append([b64_i16(r) for r in rings if len(r) >= 6])
    return out


def encode_lines(lines, cx, cz):
    return [b64_i16([v for x, z in l.coords for v in (round(x - cx, 1), round(z - cz, 1))]) for l in lines]


# --- airport build ----------------------------------------------------------------------------------
def build_airport(code, ap, infra, buildings, parts, water, plot=False):
    print(f'[{code}]', flush=True)
    w, s, e, n = ap['box']
    bb = box(w, s, e, n)
    infra_local = []
    for r in infra:
        g = wkb.loads(r['geometry'])
        if g.intersects(bb):
            infra_local.append((r, geom_local(g)))
    runways = build_runways(ap, infra_local)
    rw_polys, pad_polys = runway_polys(runways)
    rw_union = unary_union(rw_polys)
    pad_union = unary_union(pad_polys) if pad_polys else Polygon()
    hard = unary_union([rw_union, pad_union])

    # taxiways: OSM centerlines buffered to their width; closing adds junction fillets
    taxi_lines = []
    for r, g in infra_local:
        if r['class'] in ('taxiway', 'taxilane') and isinstance(g, LineString) and g.length > 1:
            tags = dict(r['source_tags'] or [])
            taxi_lines.append({'ref': tags.get('ref'), 'cls': r['class'], 'geom': g,
                               'width': TAXI_WIDTH[r['class']]})
    taxi_raw = unary_union([t['geom'].buffer(t['width'] / 2, quad_segs=6) for t in taxi_lines])
    taxi_closed = taxi_raw.buffer(9, quad_segs=6).buffer(-9, quad_segs=6)
    aprons = [g for r, g in infra_local if r['class'] == 'apron' and isinstance(g, (Polygon, MultiPolygon))]
    apron_raw = unary_union(aprons) if aprons else Polygon()

    # gates (OSM door points)
    gates = []
    for r, g in infra_local:
        if r['class'] == 'airport_gate' and isinstance(g, Point):
            ref = dict(r['source_tags'] or []).get('ref')
            if ref:
                gates.append((ref, g))
    sfo = None
    if code == 'SFO':
        # terminals, tower, stands; the ramp around every stand is concrete (OSM aprons are incomplete)
        sfo = build_sfo_buildings(buildings, parts, gates, unary_union([taxi_closed, apron_raw, hard]))
        ga = sfo.pop('_gate_area')
        tu = sfo.pop('_term_union')
        fill = unary_union([apron_raw, taxi_closed, ga]).buffer(25, quad_segs=4).buffer(-25, quad_segs=4)
        fill = fill.intersection(ga.buffer(45, quad_segs=4))
        apron_raw = unary_union([apron_raw, ga, fill]).difference(tu.buffer(-1.0)).difference(hard.buffer(5))
    # close small slivers between aprons and taxiways (real ramps are continuous concrete)
    paved = unary_union([taxi_closed, apron_raw, hard]).buffer(6, quad_segs=4).buffer(-6, quad_segs=4)
    taxi = taxi_closed.difference(hard)
    apron = paved.difference(taxi_closed).difference(hard)
    # drop crumbs
    taxi = unary_union([p for p in polys_of(taxi) if p.area > 30])
    apron = unary_union([p for p in polys_of(apron) if p.area > 60])
    tol = 0.25
    taxi = taxi.simplify(tol)
    apron = apron.simplify(tol)
    print(f'  taxiway area {taxi.area / 1e6:.2f} km2, apron {apron.area / 1e6:.2f} km2, runway {rw_union.area / 1e6:.2f} km2',
          flush=True)

    # centre for int16 encoding
    allp = unary_union([taxi, apron, hard])
    minx, minz, maxx, maxz = allp.bounds
    cx, cz = round((minx + maxx) / 2), round((minz + maxz) / 2)

    # marking lines: taxiway centerlines outside runway pavement, merged per ref
    clines = []
    for t in taxi_lines:
        g = t['geom'].difference(hard.buffer(1.0))
        for l in lines_of(g):
            if l.length > 3:
                clines.append({'ref': t['ref'], 'cls': t['cls'], 'geom': l.simplify(0.15)})
    # taxiway edge lines: taxiway boundary not shared with runways/aprons
    shared = unary_union([hard, apron]).buffer(0.6)
    edge_lines = [l.simplify(0.3) for l in lines_of(linemerge(lines_of(taxi.boundary.difference(shared))))
                  if l.length > 4]
    apron_edges = [l.simplify(0.3) for l in lines_of(linemerge(lines_of(apron.boundary.difference(
        unary_union([hard, taxi]).buffer(0.6))))) if l.length > 4]

    # runway holding positions: taxiway centerlines crossing the hold offset lines
    holds = []
    hd = ap['holdDist']
    for rw in runways:
        a, b = rw['ends']
        ax_, az_ = a['pav']
        bx_, bz_ = b['pav']
        L = math.hypot(bx_ - ax_, bz_ - az_)
        ux, uz = (bx_ - ax_) / L, (bz_ - az_) / L
        nx, nz = -uz, ux
        for side in (1, -1):
            off = LineString([(ax_ + nx * hd * side - ux * 60, az_ + nz * hd * side - uz * 60),
                              (bx_ + nx * hd * side + ux * 60, bz_ + nz * hd * side + uz * 60)])
            for t in taxi_lines:
                inter = t['geom'].intersection(off)
                pts = [inter] if isinstance(inter, Point) else [p for p in getattr(inter, 'geoms', []) if isinstance(p, Point)]
                for p in pts:
                    # taxiway direction at p, pointing toward the runway
                    d = t['geom'].project(p)
                    q0 = t['geom'].interpolate(max(d - 3, 0))
                    q1 = t['geom'].interpolate(min(d + 3, t['geom'].length))
                    tx, tz = q1.x - q0.x, q1.y - q0.y
                    tl = math.hypot(tx, tz)
                    if tl < 1e-6:
                        continue
                    tx, tz = tx / tl, tz / tl
                    toward = -(nx * side) * tx + -(nz * side) * tz  # component toward runway centerline
                    if abs(toward) < 0.35:
                        continue  # nearly parallel: not a runway entrance
                    if toward < 0:
                        tx, tz = -tx, -tz
                    # which runway end is to the left when facing the runway:
                    # left normal of facing direction (tx,tz) in x/z (+z south): left = (tz, -tx)
                    la = tz * (ax_ - p.x) - tx * (az_ - p.y)
                    left_id = a['id'] if la > 0 else b['id']
                    right_id = b['id'] if left_id == a['id'] else a['id']
                    if any(math.hypot(h['x'] - p.x, h['z'] - p.y) < 8 for h in holds):
                        continue
                    # enhanced centerline: the 150 ft of taxiway centerline before the hold line
                    g_ = t['geom']
                    forward = (q1.x - q0.x) * tx + (q1.y - q0.y) * tz > 0  # line direction runs toward the runway
                    enh = substring(g_, d - 45.7, d - 1.5) if forward else substring(g_, d + 45.7, d + 1.5)
                    enh_pts = [[r1(x), r1(z)] for x, z in enh.coords] if enh.length > 5 else []
                    holds.append({'x': r1(p.x), 'z': r1(p.y), 'dx': round(tx, 4), 'dz': round(tz, 4),
                                  'w': t['width'], 'sign': f'{left_id}-{right_id}', 'taxiway': t['ref'] or '',
                                  'runway': rw['id'], 'enh': enh_pts})
    print(f'  {len(holds)} holding positions, {len(clines)} centerline pieces, {len(edge_lines)} taxiway edges',
          flush=True)

    # lighting masts
    masts = []
    for r, g in infra_local:
        tags = dict(r['source_tags'] or [])
        if tags.get('tower:type') == 'lighting' and isinstance(g, Point):
            masts.append([r1(g.x), r1(g.y)])
    # approach-light piers: OSM piers aligned with a runway's extended centerline
    piers = []
    for r, g in infra_local:
        if r['class'] != 'pier' or not isinstance(g, LineString) or g.length < 15:
            continue
        c = list(g.coords)
        for rw in runways:
            for e, o in ((rw['ends'][0], rw['ends'][1]), (rw['ends'][1], rw['ends'][0])):
                ex, ez = e['pav']
                dx, dz = ex - o['pav'][0], ez - o['pav'][1]
                L = math.hypot(dx, dz)
                ux, uz = dx / L, dz / L
                ok = True
                maxs = 0
                for (px, pz) in c:
                    s_ = (px - ex) * ux + (pz - ez) * uz
                    t_ = abs(-(px - ex) * uz + (pz - ez) * ux)
                    if s_ < -5 or s_ > 1500 or t_ > 25:
                        ok = False
                        break
                    maxs = max(maxs, s_)
                if ok and g.length > 60:
                    piers.append({'end': e['id'], 'pts': [[r1(x), r1(z)] for x, z in c], 'len': r1(maxs)})
    for p in piers:
        print(f"  ALS pier for {p['end']}: reaches {p['len']} m beyond pavement end", flush=True)

    out = {
        'icao': ap['icao'], 'name': ap['name'], 'fieldElevFt': ap['fieldElevFt'], 'pavement': ap['pavement'],
        'holdDist': hd, 'center': [cx, cz],
        'runways': runways,
        'taxiways': encode_polys(polys_of(taxi), cx, cz),
        'aprons': encode_polys(polys_of(apron), cx, cz),
        'centerlines': [{'ref': c['ref'] or '', 'lane': c['cls'] == 'taxilane',
                         'pts': encode_lines([c['geom']], cx, cz)[0]} for c in clines],
        'edges': encode_lines(edge_lines, cx, cz),
        'apronEdges': encode_lines(apron_edges, cx, cz),
        'holds': holds,
        'masts': masts,
        'piers': piers,
    }

    # stands (SFO): gate door points -> outward normal from the terminal facade
    if sfo:
        out.update(sfo)
        # apron floodlight masts are only partly mapped in OSM: add one behind the tail of every
        # stand that has no mapped mast within 60 m (real SFO ramps are lit throughout)
        added = 0
        for st in sfo['stands']:
            fx, fz = st['door']
            h = math.radians(st['heading'])
            nx, nz = -math.sin(h), math.cos(h)
            mx, mz = fx + nx * (7 + st['length'] + 14), fz + nz * (7 + st['length'] + 14)
            # offset sideways so the mast stands between stands, not on the lead-in line
            mx += -nz * (st['span'] * 0.5 + 4)
            mz += nx * (st['span'] * 0.5 + 4)
            if not allp.buffer(-2).contains(Point(mx, mz)):
                continue
            if any(math.hypot(mx - a, mz - b) < 60 for a, b in out['masts']):
                continue
            out['masts'].append([r1(mx), r1(mz)])
            added += 1
        print(f'  {added} synthetic apron light masts', flush=True)
        # gate lead-in lines along each stand axis, clipped to the pavement
        pav_in = allp.buffer(-1.0)
        leadins = []
        for st in sfo['stands']:
            fx, fz = st['door']
            h = math.radians(st['heading'])
            nx, nz = -math.sin(h), math.cos(h)  # outward (away from the terminal)
            a = (fx + nx * 4.0, fz + nz * 4.0)
            b = (fx + nx * (7 + st['length'] + 48), fz + nz * (7 + st['length'] + 48))
            seg = LineString([a, b]).intersection(pav_in)
            pieces = [l for l in lines_of(seg) if l.distance(Point(fx + nx * 9, fz + nz * 9)) < 1.0]
            if pieces:
                leadins.append(pieces[0])
        out['leadins'] = encode_lines(leadins, cx, cz)

    # flatten zone: all pavement (+ terminal core), generously closed, minus open water
    extra = []
    if code == 'SFO':
        for key, (bid, _) in SFO_TERMINALS.items():
            for r in buildings:
                if r['id'] == bid:
                    extra.append(geom_local(wkb.loads(r['geometry'])))
    core = unary_union([allp] + extra)
    zone = core.buffer(45, quad_segs=4).buffer(160, quad_segs=4).buffer(-160, quad_segs=4)
    wat = []
    for r in water:
        g = wkb.loads(r['geometry'])
        if g.intersects(bb) and r['subtype'] in ('ocean', 'lake', 'reservoir', 'water', 'lagoon', 'canal', 'river', 'stream', 'pond'):
            gl = geom_local(g)
            if isinstance(gl, (Polygon, MultiPolygon)):
                wat.append(gl)
    if wat:
        water_u = unary_union(wat)
        # never flatten open water more than 40 m away from pavement (runway ends on bay fill keep a margin)
        zone = zone.difference(water_u.difference(core.buffer(40)))
    zone = max(polys_of(zone), key=lambda p: p.area)
    zone = Polygon(zone.exterior).simplify(4)
    assert zone.contains(allp.buffer(10)), 'flatten zone must contain all pavement'
    out['flatten'] = [[r1(x), r1(z)] for x, z in list(orient(zone, 1.0).exterior.coords)[:-1]]
    print(f'  flatten polygon: {len(out["flatten"])} vertices, {zone.area / 1e6:.2f} km2', flush=True)

    if plot:
        plot_airport(code, runways, taxi, apron, hard, zone, clines, edge_lines, holds, out, wat)
    return out


def build_sfo_buildings(buildings, parts, gates, paved):
    terms = {}
    for key, (bid, name) in SFO_TERMINALS.items():
        for r in buildings:
            if r['id'] == bid:
                g = geom_local(wkb.loads(r['geometry']))
                g = max(polys_of(g), key=lambda p: p.area)
                terms[key] = {'name': name, 'poly': g, 'height': r['height'] or 20}
    term_union = unary_union([t['poly'] for t in terms.values()])
    # tower (Overture building parts of Terminal 2)
    tower = None
    shaft = None
    for r in parts:
        nm = (r['names'] or {}).get('primary') or ''
        g = geom_local(wkb.loads(r['geometry']))
        if r['building_id'] != SFO_TERMINALS['t2'][0]:
            continue
        if 'Control Tower' in nm:
            tower = (g, r['height'], r['min_height'])
        elif r['building_id'] == SFO_TERMINALS['t2'][0] and (r['height'] or 0) == 60.0:
            shaft = g
    tg, th, tmin = tower
    c = tg.centroid
    cab_r = math.sqrt(tg.area / math.pi)
    shaft_r = math.sqrt(shaft.area / math.pi) if shaft is not None else 7
    print(f'  tower at ({c.x:.1f}, {c.y:.1f}) h {th} cab from {tmin} r {cab_r:.1f}, shaft r {shaft_r:.1f}', flush=True)

    # stands: gate points on terminal facades -> outward normal
    stands = []
    for ref, g in gates:
        # nearest facade edge
        best = None
        for t in terms.values():
            p = orient(t['poly'], 1.0)
            cs = list(p.exterior.coords)
            for i in range(len(cs) - 1):
                seg = LineString([cs[i], cs[i + 1]])
                d = seg.distance(g)
                if best is None or d < best[0]:
                    best = (d, cs[i], cs[i + 1])
        d, p0, p1 = best
        if d > 25:
            continue
        ex, ez = p1[0] - p0[0], p1[1] - p0[1]
        el = math.hypot(ex, ez)
        nx, nz = ez / el, -ex / el
        # make sure the normal points out of the building
        probe = Point(g.x + nx * 3, g.y + nz * 3)
        if term_union.contains(probe):
            nx, nz = -nx, -nz
        # facade point: project gate onto the edge
        seg = LineString([p0, p1])
        fp = seg.interpolate(seg.project(g))
        stands.append({'ref': ref, 'fx': fp.x, 'fz': fp.y, 'nx': nx, 'nz': nz})
    # de-duplicate gates with the same ref (OSM has doubles)
    uniq = {}
    for s_ in stands:
        uniq.setdefault(s_['ref'], s_)
    stands = list(uniq.values())
    # fit aircraft: widebody at the International Terminal piers (A/G), narrowbody elsewhere
    placed = []
    areas = []
    out_stands = []
    for s_ in sorted(stands, key=lambda s: s['ref']):
        intl = s_['ref'][0] in 'AG'
        for kind, L, span in ((('wide', 63.7, 60.9),) if intl else ()) + (('narrow', 37.6, 35.8),):
            nose_gap = 7.0
            cx_ = s_['fx'] + s_['nx'] * (nose_gap + L / 2)
            cz_ = s_['fz'] + s_['nz'] * (nose_gap + L / 2)
            # footprint rectangle (fuselage + wings)
            fus = rect((s_['fx'] + s_['nx'] * nose_gap, s_['fz'] + s_['nz'] * nose_gap),
                       (s_['fx'] + s_['nx'] * (nose_gap + L), s_['fz'] + s_['nz'] * (nose_gap + L)), 6)
            wc = (s_['fx'] + s_['nx'] * (nose_gap + L * 0.52), s_['fz'] + s_['nz'] * (nose_gap + L * 0.52))
            wing = rect((wc[0] - s_['nz'] * span / 2, wc[1] + s_['nx'] * span / 2),
                        (wc[0] + s_['nz'] * span / 2, wc[1] - s_['nx'] * span / 2), L * 0.22)
            fp = unary_union([fus, wing])
            if fp.intersects(term_union.buffer(-0.5)):
                continue
            if any(fp.buffer(2.5).intersects(o) for o in placed):
                continue
            if fp.difference(paved.buffer(4)).area > 25:
                continue
            placed.append(fp)
            areas.append(rect((s_['fx'] + s_['nx'] * 1.0, s_['fz'] + s_['nz'] * 1.0),
                              (s_['fx'] + s_['nx'] * (nose_gap + L + 40), s_['fz'] + s_['nz'] * (nose_gap + L + 40)),
                              span + 10))
            heading = heading_of(-s_['nx'], -s_['nz'])  # nose toward the terminal
            out_stands.append({'ref': s_['ref'], 'x': r1(cx_), 'z': r1(cz_), 'heading': round(heading, 1),
                               'kind': kind, 'length': L, 'span': span,
                               'door': [r1(s_['fx']), r1(s_['fz'])]})
            break
    print(f'  {len(out_stands)} stands fitted from {len(stands)} gates', flush=True)

    def ring_out(p):
        p = orient(p.simplify(0.4), 1.0)
        return ([[r1(x), r1(z)] for x, z in list(p.exterior.coords)[:-1]],
                [[[r1(x), r1(z)] for x, z in list(i.coords)[:-1]] for i in p.interiors])

    term_out = {}
    for key, t in terms.items():
        poly, holes = ring_out(t['poly'])
        term_out[key] = {'name': t['name'], 'height': t['height'], 'id': SFO_TERMINALS[key][0],
                         'poly': poly, 'holes': holes, 'exclusion': poly}
    # International Terminal: split the main hall from the narrow connector bridges to T1/T3 and give
    # the hall an oriented frame (long axis p, short axis q toward the landside curb)
    itb = terms['itb']['poly']
    main = max(polys_of(itb.buffer(-12, quad_segs=4).buffer(12, quad_segs=4)), key=lambda q: q.area)
    main = main.intersection(itb)
    main = max(polys_of(main), key=lambda q: q.area)
    links = [q for q in polys_of(itb.difference(main.buffer(0.3))) if q.area > 150]
    mrr = list(main.minimum_rotated_rectangle.exterior.coords)[:4]
    e0 = (mrr[1][0] - mrr[0][0], mrr[1][1] - mrr[0][1])
    e1 = (mrr[2][0] - mrr[1][0], mrr[2][1] - mrr[1][1])
    long_e = e0 if math.hypot(*e0) >= math.hypot(*e1) else e1
    L_ = math.hypot(*long_e)
    ax_ = (long_e[0] / L_, long_e[1] / L_)
    bx_ = (-ax_[1], ax_[0])
    c_ = main.centroid
    land = (-630.0, 548.0)  # terminal ring centre (landside)
    if (land[0] - c_.x) * bx_[0] + (land[1] - c_.y) * bx_[1] < 0:
        bx_ = (-bx_[0], -bx_[1])
    if ax_[0] * bx_[1] - ax_[1] * bx_[0] < 0:
        ax_ = (-ax_[0], -ax_[1])
    ps = [(x - c_.x) * ax_[0] + (z - c_.y) * ax_[1] for x, z in main.exterior.coords]
    qs = [(x - c_.x) * bx_[0] + (z - c_.y) * bx_[1] for x, z in main.exterior.coords]
    poly, holes = ring_out(main)
    term_out['itb'].update({'poly': poly, 'holes': holes,
                            'frame': {'cx': r1(c_.x), 'cz': r1(c_.y), 'ax': [round(ax_[0], 5), round(ax_[1], 5)],
                                      'bx': [round(bx_[0], 5), round(bx_[1], 5)], 'p0': r1(min(ps)), 'p1': r1(max(ps)),
                                      'q0': r1(min(qs)), 'q1': r1(max(qs))}})
    for k, q in enumerate(links):
        poly, holes = ring_out(q)
        term_out[f'itb-link{k + 1}'] = {'name': 'International Terminal', 'height': 14, 'id': SFO_TERMINALS['itb'][0],
                                        'poly': poly, 'holes': holes, 'link': True}
    print(f"  ITB main hall {main.area:.0f} m2, {len(links)} connector(s), frame {term_out['itb']['frame']}", flush=True)
    return {
        'tower': {'x': r1(c.x), 'z': r1(c.y), 'height': th, 'cabBase': tmin, 'cabR': r1(cab_r), 'shaftR': r1(shaft_r)},
        'stands': out_stands,
        'terminals': term_out,
        '_gate_area': unary_union(areas),
        '_term_union': term_union,
    }


def plot_airport(code, runways, taxi, apron, hard, zone, clines, edges, holds, out, water):
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    fig, ax = plt.subplots(figsize=(16, 16))

    def fill(g, **kw):
        for p in polys_of(g):
            xs, zs = p.exterior.xy
            ax.fill(xs, zs, **kw)
    for wg in water:
        fill(wg, color='#bde', alpha=0.6)
    xs, zs = zone.exterior.xy
    ax.plot(xs, zs, 'g-', lw=1)
    fill(apron, color='#aab', alpha=0.9)
    fill(taxi, color='#665', alpha=0.9)
    fill(hard, color='#222', alpha=0.9)
    for c in clines:
        xs, zs = c['geom'].xy
        ax.plot(xs, zs, color='#fc0', lw=0.6)
    for l in edges:
        xs, zs = l.xy
        ax.plot(xs, zs, color='#08f', lw=0.4)
    for h in holds:
        ax.plot([h['x']], [h['z']], 'r.', ms=4)
    for s in out.get('stands', []):
        ax.plot([s['x']], [s['z']], 'm^' if s['kind'] == 'wide' else 'mo', ms=4)
    for p in out['piers']:
        pts = np.array(p['pts'])
        ax.plot(pts[:, 0], pts[:, 1], 'c-', lw=2)
    if 'tower' in out:
        ax.plot([out['tower']['x']], [out['tower']['z']], 'r*', ms=12)
    minx, minz, maxx, maxz = zone.bounds
    ax.set_xlim(minx - 200, maxx + 200)
    ax.set_ylim(maxz + 200, minz - 200)
    ax.set_aspect('equal')
    plt.savefig(os.path.join(CACHE, f'{code}.png'), dpi=110, bbox_inches='tight')
    plt.close(fig)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--plot', action='store_true')
    args = ap.parse_args()
    infra = load('infrastructure')
    buildings = load('buildings')
    parts = load('building_parts')
    water = load('water')
    data = {}
    for code, apd in RUNWAYS.items():
        data[code] = build_airport(code, apd, infra, buildings, parts, water, plot=args.plot)
    core_keys = ('icao', 'name', 'fieldElevFt', 'pavement', 'holdDist', 'center', 'runways', 'flatten', 'tower',
                 'stands', 'terminals')
    core = {k: {kk: v for kk, v in apd.items() if kk in core_keys} for k, apd in data.items()}
    geom = {k: {kk: v for kk, v in apd.items() if kk not in core_keys or kk == 'center'} for k, apd in data.items()}
    header = ('// AUTO-GENERATED by tools/airport/build_airport.py - do not edit by hand.\n'
              '// Sources: FAA CIFP runway records + NASR ILS data (runway ends, displaced thresholds, ILS),\n'
              '// Overture Maps 2026-09-23.1 (OSM aeroways: taxiways, aprons, stopways, gates, masts, ALS piers;\n'
              '// buildings: terminals, control tower). Local coordinates in meters (src/core/geo.js).\n')
    write_js(OUT, header, 'AIRPORT_DATA', core)
    write_js(OUT_GEOM, header + '// Polygon/line coordinates: base64 little-endian int16 decimeters relative to `center`.\n',
             'AIRPORT_GEOMETRY', geom)


def write_js(path, header, name, obj):
    with open(path, 'w') as f:
        f.write(header)
        f.write(f'export const {name} = ')
        f.write(json.dumps(obj, separators=(',', ':')))
        f.write(';\n')
    print(f'wrote {path} ({os.path.getsize(path) / 1024:.0f} KB)')


if __name__ == '__main__':
    main()
