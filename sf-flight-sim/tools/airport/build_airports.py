#!/usr/bin/env python3
"""Bakes SFO + OAK airfield data into JS modules under src/world/airports/data/.

Sources (raw, cached in .cache/airport/ — see fetch_overture.py):
  * FAA CIFP (X-Plane format) KSFO.cifp / KOAK.cifp: landing thresholds, displacements, ILS idents,
    glide-path angles and threshold crossing heights (RWxx fix altitude - threshold elevation).
  * K.vor: localizer frequencies.
  * Overture Maps 2026-09-23.1 base/infrastructure: taxiway + taxilane centerlines, aprons,
    stopways (blast pads), gates, lighting masts, ALS piers; buildings + building_parts: terminals
    and the control tower.

Outputs (generated, do not edit by hand):
  src/world/airports/data/runway-source.js   thresholds / ILS per runway end (+ FAA lengths)
  src/world/airports/data/sfo.js, oak.js     pavement polygons, taxi lines, holds, lights, gates,
                                             masts, piers, terminal footprints, flatten polygon

Usage: python3 tools/airport/build_airports.py [--plot]
"""
import json
import math
import os
import sys

import numpy as np
import pyarrow.parquet as pq
import shapely
from shapely import wkb
from shapely.geometry import LineString, MultiLineString, MultiPolygon, Point, Polygon, box
from shapely.ops import transform, unary_union

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CACHE = os.path.join(ROOT, '.cache', 'airport')
OUT = os.path.join(ROOT, 'src', 'world', 'airports', 'data')
FT = 0.3048

# --- projection: identical to src/core/geo.js ---------------------------------------------------
LAT0, LON0 = 37.6213, -122.3790
_phi = math.radians(LAT0)
M_PER_DEG_LAT = 111132.954 - 559.822 * math.cos(2 * _phi) + 1.175 * math.cos(4 * _phi)
M_PER_DEG_LON = 111412.84 * math.cos(_phi) - 93.5 * math.cos(3 * _phi) + 0.118 * math.cos(5 * _phi)


def to_local(lat, lon):
    return ((lon - LON0) * M_PER_DEG_LON, -(lat - LAT0) * M_PER_DEG_LAT)


def to_latlon(x, z):
    return (LAT0 - z / M_PER_DEG_LAT, LON0 + x / M_PER_DEG_LON)


def geom_local(g):
    return transform(lambda lon, lat, *_: ((np.asarray(lon) - LON0) * M_PER_DEG_LON, -(np.asarray(lat) - LAT0) * M_PER_DEG_LAT), g)


# --- airport definitions --------------------------------------------------------------------------
# FAA lengths/widths (ft) from the Chart Supplement; pairs are (low end, high end).
AIRPORTS = {
    'SFO': dict(
        icao='KSFO', name='San Francisco International', elevFt=13,
        bbox=(-2700, 3300, -2600, 2500),
        # listed in marking priority: at intersections the earlier runway's markings continue
        runways=[('10L', '28R', 11870, 200), ('10R', '28L', 11381, 200), ('01R', '19L', 8650, 200), ('01L', '19R', 7650, 200)],
        taxiCore=23.0, taxiTotal=38.0, holdDist=85.0,
        terminals={  # Overture building ids (prefix) -> role
            '0b96caa2': 'itb', '33a5db7a': 'itb-a', 'a76f2fb3': 'itb-g',
            'ff3cd931': 't1', '1c12ed61': 't2', '748deda8': 't3',
        },
        towerPart='San Francisco International Airport Control Tower',
        # `sfo-gate` spawn: pushed back from International Terminal gate A6 onto taxiway M5 (between
        # Boarding Areas A and B), nose toward the runways. The stand stays empty. On the lane, a
        # 737's chase camera (~60 m behind) stays outside every building.
        spawnGate=dict(ref='A6', lane='M5', heading=208.0),
        # runway shoulders (paved, each side; FAA AC 150/5300-13 ADG V/VI: 35-40 ft)
        runwayShoulder=12.0,
    ),
    'OAK': dict(
        icao='KOAK', name='Oakland International', elevFt=9,
        bbox=(11500, 17000, -14000, -8400),
        runways=[('12', '30', 10520, 150), ('10L', '28R', 5457, 150), ('10R', '28L', 6213, 150), ('15', '33', 3376, 75)],
        taxiCore=23.0, taxiTotal=34.0, holdDist=75.0,
        northCore=15.0, northTotal=22.0, northZ=-11450.0,  # north field (GA): narrower taxiways
        terminals={},
        towerPart='Oakland International Airport Control Tower',
        runwayShoulder={'12/30': 7.5, '15/33': 0.0, '*': 3.0},
    ),
}

# ILS glide-path angles / TCH from the CIFP final approach legs (verified below), freqs from K.vor.
ILS_APPROACH = {'KSFO': {'28R': 'I28R', '28L': 'I28L', '19L': 'I19L'}, 'KOAK': {'30': 'I30', '12': 'I12', '28R': 'I28R'}}


def r1(v):
    return round(float(v), 1)


def dms(s):
    h, s = s[0], s[1:]
    if h in 'NS':
        d, m, sec = int(s[0:2]), int(s[2:4]), int(s[4:8]) / 100
    else:
        d, m, sec = int(s[0:3]), int(s[3:5]), int(s[5:9]) / 100
    v = d + m / 60 + sec / 3600
    return -v if h in 'SW' else v


def read_cifp(icao):
    ends, apps = {}, {}
    with open(os.path.join(CACHE, f'{icao}.cifp')) as f:
        for line in f:
            line = line.strip()
            if line.startswith('RWY:'):
                a, b = line.rstrip(';').split(';')
                fa = a[4:].split(',')
                rid = fa[0].strip()[2:]
                lat, lon, disp = b.split(',')
                ends[rid] = dict(lat=dms(lat), lon=dms(lon), dispFt=int(disp), elevFt=int(fa[3]), loc=fa[5].strip())
            elif line.startswith('APPCH:'):
                fa = line[6:].rstrip(';').split(',')
                if fa[1] == 'I' and fa[4].startswith('RW'):
                    # final (runway) fix of an ILS approach: altitude = TCH + threshold elevation
                    apps[fa[2]] = dict(alt=int(fa[23]), vpa=-int(fa[28]) / 100, course=int(fa[20]) / 10)
    return ends, apps


def read_vor():
    out = {}
    with open(os.path.join(CACHE, 'K.vor'), encoding='utf-8-sig') as f:
        for line in f:
            p = line.strip().split(';')
            if len(p) >= 4 and not line.startswith('//'):
                try:
                    out[p[0]] = (float(p[1]), float(p[2]), float(p[3]))
                except ValueError:
                    pass
    return out


def load(name):
    t = pq.read_table(os.path.join(CACHE, name)).to_pylist()
    for r in t:
        r['geom'] = geom_local(wkb.loads(r['geometry']))
        r['tags'] = dict(r.get('source_tags') or [])
        r['name'] = (r.get('names') or {}).get('primary') or ''
    return t


def in_bbox(g, bb):
    x0, x1, z0, z1 = bb
    return g.intersects(box(x0, z0, x1, z1))


def polys(g):
    if g.is_empty:
        return []
    if isinstance(g, Polygon):
        return [g]
    if isinstance(g, MultiPolygon):
        return list(g.geoms)
    return [p for p in getattr(g, 'geoms', []) if isinstance(p, Polygon)]


def lines(g):
    if g.is_empty:
        return []
    if isinstance(g, LineString):
        return [g]
    if isinstance(g, MultiLineString):
        return list(g.geoms)
    out = []
    for p in getattr(g, 'geoms', []):
        out += lines(p)
    return out


def ring_flat(coords):
    c = list(coords)
    if len(c) > 1 and c[0] == c[-1]:
        c = c[:-1]
    out = []
    for x, z in c:
        out += [r1(x), r1(z)]
    return out


def poly_out(p, min_area=4.0):
    p = shapely.make_valid(p)
    res = []
    for q in polys(p):
        if q.area < min_area:
            continue
        q = shapely.geometry.polygon.orient(q, 1.0)
        rings = [ring_flat(q.exterior.coords)] + [ring_flat(h.coords) for h in q.interiors if Polygon(h).area > 2.0]
        res.append(rings)
    return res


def line_out(l):
    return ring_flat(l.coords) if not l.is_closed else ring_flat(l.coords) + ring_flat(l.coords)[:2]


# --- runway geometry --------------------------------------------------------------------------------
def runway_geometry(ap, ends):
    rws = []
    for lo, hi, lenFt, widFt in ap['runways']:
        A, B = ends[lo], ends[hi]
        ax, az = to_local(A['lat'], A['lon'])
        bx, bz = to_local(B['lat'], B['lon'])
        d = math.hypot(bx - ax, bz - az)
        ux, uz = (bx - ax) / d, (bz - az) / d
        pa = (ax - ux * A['dispFt'] * FT, az - uz * A['dispFt'] * FT)
        pb = (bx + ux * B['dispFt'] * FT, bz + uz * B['dispFt'] * FT)
        rws.append(dict(lo=lo, hi=hi, ux=ux, uz=uz, pa=pa, pb=pb, length=math.hypot(pb[0] - pa[0], pb[1] - pa[1]), width=widFt * FT, lenFt=lenFt))
    return rws


def runway_rect(rw, extra_len=0.0, extra_w=0.0, ext_lo=0.0, ext_hi=0.0):
    ux, uz = rw['ux'], rw['uz']
    vx, vz = -uz, ux
    hw = rw['width'] / 2 + extra_w
    a = (rw['pa'][0] - ux * (extra_len + ext_lo), rw['pa'][1] - uz * (extra_len + ext_lo))
    b = (rw['pb'][0] + ux * (extra_len + ext_hi), rw['pb'][1] + uz * (extra_len + ext_hi))
    return Polygon([(a[0] + vx * hw, a[1] + vz * hw), (b[0] + vx * hw, b[1] + vz * hw), (b[0] - vx * hw, b[1] - vz * hw), (a[0] - vx * hw, a[1] - vz * hw)])


def runway_shoulder(ap, rw):
    """Paved shoulder width (m, each side) of a runway: airport-wide number or {'lo/hi': w, '*': default}."""
    cfg = ap.get('runwayShoulder', 0.0)
    if isinstance(cfg, dict):
        return cfg.get(f"{rw['lo']}/{rw['hi']}", cfg.get('*', 0.0))
    return cfg


def stopway_lengths(rw, infra):
    """Blast pad / stopway length beyond each physical end, from Overture stopway lines."""
    lo, hi = 0.0, 0.0
    ux, uz = rw['ux'], rw['uz']
    for r in infra:
        if r['class'] != 'stopway':
            continue
        for x, z in r['geom'].coords:
            dx, dz = x - rw['pa'][0], z - rw['pa'][1]
            along = dx * ux + dz * uz
            perp = abs(-dx * uz + dz * ux)
            if perp > 12:
                continue
            if along < -1:
                lo = max(lo, -along)
            elif along > rw['length'] + 1:
                hi = max(hi, along - rw['length'])
    return round(min(lo, 300.0), 1), round(min(hi, 300.0), 1)


# --- gates / stands -----------------------------------------------------------------------------------
def nearest_boundary(poly, pt):
    ring = poly.exterior
    d = ring.project(pt)
    p = ring.interpolate(d)
    # segment direction at p for the outward normal
    p2 = ring.interpolate(min(d + 1.0, ring.length))
    p1 = ring.interpolate(max(d - 1.0, 0))
    tx, tz = p2.x - p1.x, p2.y - p1.y
    tl = math.hypot(tx, tz) or 1
    nx, nz = -tz / tl, tx / tl
    if poly.contains(Point(p.x + nx * 1.5, p.y + nz * 1.5)):
        nx, nz = -nx, -nz
    return p, (nx, nz)


AIRCRAFT_TYPES = {  # generic airliners: length, span (m) — the renderer scales one model
    'wide': dict(length=64.0, span=61.0, scale=1.65),
    'narrow': dict(length=39.0, span=36.0, scale=1.0),
}


def aircraft_footprint(nose, hdg_dir, kind):
    """Footprint polygon of a parked generic airliner: fuselage + wing + tail."""
    t = AIRCRAFT_TYPES[kind]
    fx, fz = hdg_dir  # nose direction
    sx, sz = -fz, fx  # right
    L, S = t['length'], t['span']

    def P(a, s):  # a: metres aft of nose, s: metres right
        return (nose[0] - fx * a + sx * s, nose[1] - fz * a + sz * s)

    fus = Polygon([P(0, -2.2 * t['scale']), P(0, 2.2 * t['scale']), P(L, 2.2 * t['scale']), P(L, -2.2 * t['scale'])])
    wing = Polygon([P(0.38 * L, -S / 2), P(0.38 * L, S / 2), P(0.58 * L, S / 2), P(0.58 * L, -S / 2)])
    tail = Polygon([P(0.86 * L, -0.17 * S), P(0.86 * L, 0.17 * S), P(L, 0.17 * S), P(L, -0.17 * S)])
    return unary_union([fus, wing, tail])


def build_gates(infra, buildings, bb, aprons, rects, spawn_ref):
    term_polys = []
    for b in buildings:
        nm = b['name']
        if b['class'] == 'transportation' or 'Terminal' in nm or 'Boarding' in nm:
            if in_bbox(b['geom'], bb):
                term_polys += polys(b['geom'])
    all_build = unary_union([b['geom'] for b in buildings if in_bbox(b['geom'], bb)])
    raw = {}
    for r in infra:
        if r['class'] != 'airport_gate' or not in_bbox(r['geom'], bb):
            continue
        ref = r['tags'].get('ref') or r['name']
        if not ref:
            continue
        raw.setdefault(ref, []).append((r['geom'].x, r['geom'].y))
    gates = []
    for ref, pts in raw.items():
        x = sum(p[0] for p in pts) / len(pts)
        z = sum(p[1] for p in pts) / len(pts)
        if any(math.hypot(x - g['gx'], z - g['gz']) < 10 for g in gates):
            continue
        pt = Point(x, z)
        best = None
        for tp in term_polys:
            d = tp.exterior.distance(pt)
            if d < 40 and (best is None or d < best[0]):
                best = (d, tp)
        if best is None:
            continue
        p, n = nearest_boundary(best[1], pt)
        gates.append(dict(ref=ref, gx=x, gz=z, px=p.x, pz=p.y, nx=n[0], nz=n[1]))
    gates.sort(key=lambda g: (g['ref'][0], int(''.join(c for c in g['ref'][1:] if c.isdigit()) or 0)))

    # parked aircraft: greedy, widebody first where it fits, deterministic sparse vacancies
    placed = []
    occupied = []
    rng = np.random.default_rng(7)
    obstacles_poly = all_build.buffer(1.0)
    rw_union = unary_union(rects)
    for g in gates:
        g['standOff'] = 9.0
        g['kind'] = None
        if g['ref'] == spawn_ref:  # keep the player's stand (and its 737-sized footprint) clear
            nose = (g['px'] + g['nx'] * g['standOff'], g['pz'] + g['nz'] * g['standOff'])
            occupied.append(aircraft_footprint(nose, (-g['nx'], -g['nz']), 'narrow'))
    for g in gates:
        nose = (g['px'] + g['nx'] * g['standOff'], g['pz'] + g['nz'] * g['standOff'])
        hdg = (-g['nx'], -g['nz'])
        if g['ref'] == spawn_ref:
            continue
        if rng.random() < 0.18:
            continue
        for kind in ('wide', 'narrow'):
            fp = aircraft_footprint(nose, hdg, kind)
            if fp.intersects(obstacles_poly) or fp.intersects(rw_union):
                continue
            if any(fp.distance(o) < 4.0 for o in occupied):
                continue
            # must sit on the apron (mostly)
            if aprons is not None and fp.difference(aprons.buffer(15)).area > 0.05 * fp.area:
                continue
            g['kind'] = kind
            occupied.append(fp)
            break
        if g['kind']:
            placed.append(g)
    return gates, term_polys


def pushed_back(gates, taxi, cfg):
    """Gate spawn: where the stand's lead-in line (the facade normal) meets the taxi lane centreline,
    i.e. the position of an aircraft pushed back from the gate, heading along the lane toward cfg['heading']."""
    g = next(q for q in gates if q['ref'] == cfg['ref'])
    ray = LineString([(g['px'], g['pz']), (g['px'] + g['nx'] * 400, g['pz'] + g['nz'] * 400)])
    best = None
    for t in taxi:
        if t['ref'] != cfg['lane']:
            continue
        inter = t['geom'].intersection(ray)
        pts = [inter] if isinstance(inter, Point) else [q for q in getattr(inter, 'geoms', []) if isinstance(q, Point)]
        for p in pts:
            d = math.hypot(p.x - g['px'], p.y - g['pz'])
            if best is None or d < best[0]:
                best = (d, p, t['geom'])
    if best is None:
        raise SystemExit(f"spawn gate {cfg['ref']}: lead-in line never meets taxiway {cfg['lane']}")
    _, p, geom = best
    s = geom.project(p)
    a = geom.interpolate(max(s - 8, 0))
    b = geom.interpolate(min(s + 8, geom.length))
    hdg = (math.degrees(math.atan2(b.x - a.x, -(b.y - a.y))) + 360) % 360
    if abs(((hdg - cfg['heading'] + 540) % 360) - 180) > 90:
        hdg = (hdg + 180) % 360
    return dict(ref=g['ref'], lane=cfg['lane'], x=r1(p.x), z=r1(p.y), heading=round(hdg, 1),
                standDist=r1(best[0]))


# --- main per-airport build --------------------------------------------------------------------------
def build_airport(code, ap, infra, buildings, parts, ends, apps):
    bb = ap['bbox']
    elev = ap['elevFt'] * FT
    rws = runway_geometry(ap, ends)
    for rw in rws:
        rw['stop'] = stopway_lengths(rw, [r for r in infra if in_bbox(r['geom'], bb)])
    rects = [runway_rect(rw) for rw in rws]
    rects_ext = [runway_rect(rw, ext_lo=rw['stop'][0], ext_hi=rw['stop'][1]) for rw in rws]

    feats = [r for r in infra if in_bbox(r['geom'], bb)]
    # taxiway centerlines
    taxi = []
    for r in feats:
        if r['class'] in ('taxiway', 'taxilane') and r['geom'].geom_type == 'LineString':
            g = r['geom'].simplify(0.4)
            if g.length < 5:
                continue
            north = 'northZ' in ap and g.centroid.y < ap['northZ']
            taxi.append(dict(geom=g, ref=r['tags'].get('ref', ''), kind=r['class'], north=north))
    aprons = unary_union([shapely.make_valid(r['geom']) for r in feats if r['class'] == 'apron' and r['geom'].geom_type == 'Polygon'])
    aprons = aprons.buffer(0.5).buffer(-0.5).simplify(0.3)

    def tw_buffer(width_key, north_key):
        parts_ = []
        for t in taxi:
            if t['kind'] != 'taxiway':
                continue
            w = ap[north_key] if (t['north'] and north_key in ap) else ap[width_key]
            parts_.append(t['geom'].buffer(w / 2, quad_segs=6, cap_style='round', join_style='round'))
        return unary_union(parts_)

    core = tw_buffer('taxiCore', 'northCore')
    total = tw_buffer('taxiTotal', 'northTotal')
    # fillets: close small concave corners at junctions (closing = buffer out then in)
    core = core.buffer(6, quad_segs=6).buffer(-6, quad_segs=6)
    total = total.buffer(6, quad_segs=6).buffer(-6, quad_segs=6)
    rw_union = unary_union(rects_ext)
    core_vis = core.difference(aprons).difference(rw_union).simplify(0.25)
    # paved runway shoulders (incl. alongside the blast pads): the Sentinel-2 imagery shows them as
    # a bright band beside the runway, which looked like a smear next to the modelled pavement
    rw_shoulders = []
    for rw in rws:
        w = runway_shoulder(ap, rw)
        if w > 0:
            rw_shoulders.append(runway_rect(rw, extra_w=w, ext_lo=rw['stop'][0], ext_hi=rw['stop'][1]))
    shoulders = unary_union([total] + rw_shoulders).simplify(0.3)
    # NON-OVERLAPPING render layers (everything is drawn at the same height, so overlaps would
    # z-fight): runways (priority-clipped) > taxiway core > apron > shoulder
    aprons_vis = aprons.difference(rw_union).simplify(0.25)
    shoulders_vis = shoulders.difference(core).difference(aprons).difference(rw_union).simplify(0.25)
    runway_polys = []
    taken = None
    for rw, rect in zip(rws, rects_ext):
        g = rect if taken is None else rect.difference(taken)
        taken = rect if taken is None else taken.union(rect)
        runway_polys.append(dict(key=f"{rw['lo']}/{rw['hi']}", polys=[q for p in polys(g) for q in poly_out(p, 4)]))

    # painted taxiway / taxilane centrelines stop at the runway edge (FAA: no taxiway paint on runways)
    paint_cut = rw_union.buffer(0.5)
    taxi_paint = []
    for t in taxi:
        for l in lines(t['geom'].difference(paint_cut)):
            if l.length > 4:
                taxi_paint.append(dict(ref=t['ref'], kind=t['kind'], geom=l))

    # taxiway edge markings: core boundary away from aprons/runways
    edge_cut = unary_union([aprons.buffer(2.0), rw_union.buffer(3.0)])
    edge_lines = []
    for p in polys(core):
        for ring in [p.exterior] + list(p.interiors):
            for l in lines(LineString(ring.coords).difference(edge_cut)):
                if l.length > 8:
                    edge_lines.append(l.simplify(0.3))

    # hold-short positions: taxiway centerline crossing the hold line around each runway
    holds = []
    for rw, rect in zip(rws, rects):
        hold_rect = runway_rect(rw, extra_w=ap['holdDist'] - rw['width'] / 2)
        ring = LineString(hold_rect.exterior.coords)
        for t in taxi:
            if t['kind'] != 'taxiway':
                continue
            inter = t['geom'].intersection(ring)
            pts = [inter] if isinstance(inter, Point) else [g for g in getattr(inter, 'geoms', []) if isinstance(g, Point)]
            for p in pts:
                # skip crossings at the runway ends (beyond the physical length) and those inside other runways' areas
                dx, dz = p.x - rw['pa'][0], p.y - rw['pa'][1]
                along = dx * rw['ux'] + dz * rw['uz']
                if along < 20 or along > rw['length'] - 20:
                    continue
                if any(rect2.buffer(10).contains(p) for rect2 in rects):
                    continue
                if aprons.buffer(-1).contains(p):
                    continue
                # direction along the taxiway at p, pointing toward the runway
                d = t['geom'].project(p)
                a = t['geom'].interpolate(max(d - 2, 0))
                b = t['geom'].interpolate(min(d + 2, t['geom'].length))
                tx, tz = b.x - a.x, b.y - a.y
                tl = math.hypot(tx, tz) or 1
                tx, tz = tx / tl, tz / tl
                side = -dx * rw['uz'] + dz * rw['ux']  # >0: right of the runway axis (lo->hi)
                # toward the runway centerline = -sign(side) * v
                vx, vz = -rw['uz'], rw['ux']
                if (tx * vx + tz * vz) * side > 0:
                    tx, tz = -tx, -tz
                if any(math.hypot(p.x - h['x'], p.y - h['z']) < 15 for h in holds):
                    continue
                # sign label as read from the hold position: left designator - right designator
                # Facing the runway, the low end ('10L') lies to the left when the runway's
                # direction lo->hi points to our right.
                right_x, right_z = -tz, tx  # our right when facing (tx, tz)... (x east, z south)
                # in x/z (z south) the right of heading vector (tx,tz) is (-tz, tx)
                lo_left = (rw['ux'] * right_x + rw['uz'] * right_z) > 0
                label = f"{rw['lo']}-{rw['hi']}" if lo_left else f"{rw['hi']}-{rw['lo']}"
                holds.append(dict(x=r1(p.x), z=r1(p.y), dx=round(tx, 4), dz=round(tz, 4), ref=t['ref'], w=ap['taxiCore'] if not (t['north']) else ap.get('northCore', ap['taxiCore']), label=label, rw=f"{rw['lo']}/{rw['hi']}"))

    # taxiway centerline lights (green, every 30 m) and edge lights (blue, every 45 m)
    no_light = unary_union([rw_union.buffer(4), aprons.buffer(-3)])
    cl_lights = []
    for t in taxi:
        if t['kind'] != 'taxiway' or t['north']:
            continue
        g = t['geom']
        n = int(g.length // 30)
        for i in range(n + 1):
            p = g.interpolate(i * 30 + (g.length - n * 30) / 2)
            if not no_light.contains(p) and not any(abs(p.x - q[0]) < 6 and abs(p.y - q[1]) < 6 for q in cl_lights[-40:]):
                cl_lights.append((r1(p.x), r1(p.y)))
    edge_light_cut = unary_union([aprons.buffer(4), rw_union.buffer(6)])
    edge_lights = []
    for p in polys(core):
        for ring in [p.exterior] + list(p.interiors):
            for l in lines(LineString(ring.coords).difference(edge_light_cut)):
                n = int(l.length // 45)
                for i in range(n + 1):
                    q = l.interpolate(min(i * 45 + 5, l.length))
                    # place the light 1.5 m outside the core edge (on the shoulder)
                    edge_lights.append((r1(q.x), r1(q.y)))

    # gates and parked aircraft
    spawn_ref = ap['spawnGate']['ref'] if 'spawnGate' in ap else None
    gates, term_polys = build_gates(infra, buildings, bb, aprons, rects, spawn_ref)

    # apron lead-in lines + stop bars
    lead_in = []
    for g in gates:
        nose = (g['px'] + g['nx'] * g['standOff'], g['pz'] + g['nz'] * g['standOff'])
        end = (nose[0] + g['nx'] * 75, nose[1] + g['nz'] * 75)
        l = LineString([(g['px'] + g['nx'] * 4, g['pz'] + g['nz'] * 4), end]).intersection(aprons.buffer(2))
        for seg in lines(l):
            if seg.length > 10:
                lead_in.append(seg)

    # lighting masts, comm masts
    masts = []
    for r in feats:
        if r['class'] == 'lighting' and r['geom'].geom_type == 'Point':
            masts.append(dict(x=r1(r['geom'].x), z=r1(r['geom'].y), h=24.0, kind='flood'))
        elif r['subtype'] == 'communication' and r['geom'].geom_type == 'Point':
            masts.append(dict(x=r1(r['geom'].x), z=r1(r['geom'].y), h=18.0, kind='mast'))

    # ALS piers
    piers = []
    for r in feats:
        if r['subtype'] == 'pier' and r['geom'].geom_type == 'LineString' and 'approach' in r['tags'].get('note', '').lower():
            piers.append(r['geom'])
    # stubs that continue the ALS piers to the runway (untagged connectors)
    for r in feats:
        if r['subtype'] == 'pier' and r['geom'].geom_type == 'LineString' and not r['tags'].get('note') and r['geom'].length < 20:
            if any(r['geom'].distance(p) < 1 for p in piers):
                piers.append(r['geom'])

    # terminals (modelled by the airport system, excluded from the city)
    terms = []
    tower = None
    for b in buildings:
        role = None
        for pre, rl in ap['terminals'].items():
            if b['id'].startswith(pre):
                role = rl
        if role is None:
            continue
        ps = []
        for p in parts:
            if p['building_id'] == b['id']:
                if p['name'] == ap['towerPart']:
                    continue
                tp = next((q for q in parts if q['name'] == ap['towerPart']), None)
                if tp is not None and p['geom'].centroid.distance(tp['geom'].centroid) < 20:
                    continue  # tower shaft: modelled by the airport system
                ps.append(dict(poly=poly_out(p['geom'].simplify(0.4))[0] if poly_out(p['geom'].simplify(0.4)) else None, h=p['height'], minH=p['min_height'] or 0.0))
        terms.append(dict(id=b['id'][:8], role=role, name=b['name'], h=b['height'] or 20.0, poly=poly_out(b['geom'].simplify(0.5)), parts=[q for q in ps if q['poly'] and q['h']]))
    for p in parts:
        if p['name'] == ap['towerPart']:
            c = p['geom'].centroid
            tower = dict(x=r1(c.x), z=r1(c.y), h=round(float(p['height']), 2), cabBase=round(float(p['min_height'] or 0), 2))

    # flatten polygon: everything paved + terminals, closed, holes filled
    pav = unary_union([shoulders, core, aprons, unary_union(rects_ext).buffer(25)] + [Polygon(t['poly'][0][0][i:i + 2] for i in range(0, len(t['poly'][0][0]), 2)) for t in terms if t['poly']])
    fl = pav.buffer(45, quad_segs=4).buffer(-25, quad_segs=4)
    fl_polys = []
    for p in polys(fl):
        if p.area < 20000:
            continue
        q = Polygon(p.exterior).simplify(3.0)
        fl_polys.append(ring_flat(shapely.geometry.polygon.orient(q, 1.0).exterior.coords))

    # bounds for the surface grid
    allpav = unary_union([shoulders, aprons, unary_union(rects_ext)])
    x0, z0, x1, z1 = allpav.bounds

    # stats
    print(f'{code}: taxi {len(taxi)} lines, core {sum(len(p.exterior.coords) for p in polys(core_vis))} v, holds {len(holds)}, '
          f'cl lights {len(cl_lights)}, edge lights {len(edge_lights)}, gates {len(gates)} ({sum(1 for g in gates if g["kind"])} parked), '
          f'masts {len(masts)}, piers {len(piers)}, terminals {len(terms)}, flatten {len(fl_polys)} polys')
    for rw in rws:
        print(f"   {rw['lo']}/{rw['hi']}: length {rw['length']:.1f} m ({rw['length'] / FT:.0f} ft, FAA {rw['lenFt']}), stopways {rw['stop']}")

    data = dict(
        id=code, elevation=round(elev, 4),
        bounds=dict(minX=r1(x0 - 10), maxX=r1(x1 + 10), minZ=r1(z0 - 10), maxZ=r1(z1 + 10)),
        stopways={f"{rw['lo']}/{rw['hi']}": list(rw['stop']) for rw in rws},
        # render layers: mutually exclusive polygons ([outer, hole…] rings of flat x,z)
        runwayPolys=runway_polys,
        aprons=[q for p in polys(aprons_vis) for q in poly_out(p, 8)],
        taxiways=[q for p in polys(core_vis) for q in poly_out(p, 8)],
        shoulders=[q for p in polys(shoulders_vis) for q in poly_out(p, 8)],
        # raw Overture centrelines (taxi routing) and the painted (runway-clipped) ones
        taxiLines=[dict(ref=t['ref'], kind=t['kind'], pts=line_out(t['geom'])) for t in taxi],
        taxiPaint=[dict(ref=t['ref'], kind=t['kind'], pts=line_out(t['geom'])) for t in taxi_paint],
        edgeLines=[line_out(l) for l in edge_lines],
        leadIn=[line_out(l) for l in lead_in],
        holds=holds,
        taxiCenterLights=[v for p in cl_lights for v in p],
        taxiEdgeLights=[v for p in edge_lights for v in p],
        spawnGate=pushed_back(gates, taxi, ap['spawnGate']) if 'spawnGate' in ap else None,
        gates=[dict(ref=g['ref'], x=r1(g['px']), z=r1(g['pz']), nx=round(g['nx'], 4), nz=round(g['nz'], 4), standOff=g['standOff'], parked=g['kind']) for g in gates],
        masts=masts,
        piers=[line_out(p) for p in piers],
        terminals=terms,
        tower=tower,
        flatten=fl_polys,
    )
    return data, rws, dict(aprons=aprons, core=core_vis, shoulders=shoulders, rects=rects_ext, taxi=taxi, holds=holds, gates=gates, fl=fl_polys, piers=piers, terms=terms, edge=edge_lines, lead=lead_in, cl=cl_lights, el=edge_lights, masts=masts)


def js_module(header, name, obj):
    body = json.dumps(obj, separators=(',', ':'))
    return f'{header}\nexport const {name} = {body};\nexport default {name};\n'


def main():
    os.makedirs(OUT, exist_ok=True)
    vor = read_vor()
    infra = load('infrastructure.parquet')
    buildings = load('buildings.parquet')
    parts = load('building_parts.parquet')
    src = {}
    src_data = {}
    plots = {}
    for code, ap in AIRPORTS.items():
        ends, apps = read_cifp(ap['icao'])
        data, rws, dbg = build_airport(code, ap, infra, buildings, parts, ends, apps)
        plots[code] = dbg
        src_data[code] = data
        hdr = (f'// GENERATED by tools/airport/build_airports.py from Overture Maps 2026-09-23.1 + FAA CIFP — do not edit.\n'
               f'// {ap["name"]} ({ap["icao"]}): local meters (x east, z south), see src/core/geo.js.')
        with open(os.path.join(OUT, f'{code.lower()}.js'), 'w') as f:
            f.write(js_module(hdr, code, data))
        # runway-end source data
        rlist = []
        for lo, hi, lenFt, widFt in ap['runways']:
            for me, other in ((lo, hi), (hi, lo)):
                e = ends[me]
                ils = None
                app_id = ILS_APPROACH[ap['icao']].get(me)
                if app_id and app_id in apps and e['loc'] in vor:
                    a = apps[app_id]
                    ils = dict(freqMHz=vor[e['loc']][0], ident=f"I-{e['loc'][1:]}", glideslopeDeg=a['vpa'],
                               tchFt=a['alt'] - e['elevFt'], courseMag=a['course'],
                               locLat=vor[e['loc']][1], locLon=vor[e['loc']][2])
                rlist.append(dict(airport=code, id=me, opposite=other, lat=round(e['lat'], 7), lon=round(e['lon'], 7),
                                  displacedFt=e['dispFt'], elevationFt=e['elevFt'], lengthFt=lenFt, widthFt=widFt, ils=ils))
        src[code] = dict(elevationFt=ap['elevFt'], ends=rlist, spawnGate=data['spawnGate'])
    hdr = ('// GENERATED by tools/airport/build_airports.py from FAA CIFP (KSFO/KOAK RWY + ILS final legs), K.vor\n'
           '// localizer frequencies and FAA Chart Supplement lengths/widths — do not edit.\n'
           '// lat/lon = LANDING threshold (displaced when displacedFt > 0); tchFt = RWxx fix altitude - threshold elevation.')
    with open(os.path.join(OUT, 'runway-source.js'), 'w') as f:
        f.write(js_module(hdr, 'RUNWAY_SOURCE', src))
    write_flatten(src_data)
    write_exclusions(src_data)
    if '--plot' in sys.argv:
        plot(plots)


def pts_js(flat):
    return '[' + ','.join(f'[{flat[i]},{flat[i + 1]}]' for i in range(0, len(flat), 2)) + ']'


def write_flatten(all_data):
    out = ['// Terrain flatten zones (OWNED BY THE AIRPORT AGENT) — GENERATED by tools/airport/build_airports.py.',
           '// The terrain system bakes these into the heightmap: inside `polygon` ([[x, z], ...] local metres,',
           '// counter-clockwise) terrain = `height` (m MSL) and is land (never water), blending smoothly over',
           '// `blend` metres outside the edge. The polygons hug every runway (incl. blast pads), taxiway,',
           '// apron and the terminals; the airport pavement is drawn exactly 0.1 m above `height`.',
           '',
           'export const FLATTEN_ZONES = [']
    for code, d in all_data.items():
        h = round(d['elevation'] - 0.1, 4)
        for i, poly in enumerate(d['flatten']):
            out.append(f"  {{ name: '{code} airfield{'' if i == 0 else f' {i + 1}'}', airport: '{code}', height: {h}, blend: 120, polygon: {pts_js(poly)} }},")
    out.append('];')
    out.append('')
    with open(os.path.join(ROOT, 'src', 'world', 'airports', 'flatten.js'), 'w') as f:
        f.write('\n'.join(out))


def write_exclusions(all_data):
    out = ['// Buildings modelled by the airport system (OWNED BY THE AIRPORT AGENT) — GENERATED by',
           '// tools/airport/build_airports.py. The city system must SKIP every Overture building / building part',
           '// whose footprint centroid lies inside one of these polygons ([[x, z], ...] local metres) or circles',
           '// ({x, z, r}: centroids of curved footprints that fall outside their own polygon): the',
           '// airport renders its own terminals and control tower there (and registers their obstacles).',
           '// `overtureIds` lists the Overture building ids (8-char prefixes) for pipelines that match by id.',
           '',
           'export const AIRPORT_EXCLUSIONS = [']
    for code, d in all_data.items():
        for t in d['terminals']:
            for poly in t['poly']:
                ring = poly[0]
                ex = Polygon([(ring[i], ring[i + 1]) for i in range(0, len(ring), 2)]).buffer(3.0, join_style='mitre').simplify(0.5)
                flat = ring_flat(shapely.geometry.polygon.orient(ex, 1.0).exterior.coords)
                name = t['name'].replace("'", "\\'")
                out.append(f"  {{ name: '{name}', airport: '{code}', overtureIds: ['{t['id']}'], polygon: {pts_js(flat)} }},")
                # curved footprints (Terminal 3's arc) have their area centroid OUTSIDE the polygon:
                # the city tests centroids, so add a small circle there too
                c = Polygon([(ring[i], ring[i + 1]) for i in range(0, len(ring), 2)]).centroid
                if not ex.contains(c):
                    out.append(f"  {{ name: '{name} (centroid)', airport: '{code}', overtureIds: ['{t['id']}'], x: {r1(c.x)}, z: {r1(c.y)}, r: 8 }},")
    out.append('];')
    out.append('')
    with open(os.path.join(ROOT, 'src', 'world', 'airports', 'exclusions.js'), 'w') as f:
        f.write('\n'.join(out))


def plot(plots):
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    for code, d in plots.items():
        fig, ax = plt.subplots(figsize=(16, 16))
        for p in polys(d['shoulders']):
            ax.fill(*p.exterior.xy, color='#bbb')
            for h in p.interiors:
                ax.fill(*h.xy, color='w')
        for p in polys(d['aprons']):
            ax.fill(*p.exterior.xy, color='#ddd')
            for h in p.interiors:
                ax.fill(*h.xy, color='w')
        for p in polys(d['core']):
            ax.fill(*p.exterior.xy, color='#777')
            for h in p.interiors:
                ax.fill(*h.xy, color='w')
        for r in d['rects']:
            ax.fill(*r.exterior.xy, color='#333')
        for l in d['edge']:
            ax.plot(*l.xy, color='y', lw=0.6)
        for l in d['lead']:
            ax.plot(*l.xy, color='orange', lw=0.6)
        for t in d['taxi']:
            ax.plot(*t['geom'].xy, color='gold', lw=0.5)
        for h in d['holds']:
            ax.plot([h['x']], [h['z']], 'r.', ms=4)
            ax.text(h['x'], h['z'], h['label'], fontsize=5, color='r')
        if d['cl']:
            ax.plot([p[0] for p in d['cl']], [p[1] for p in d['cl']], 'g.', ms=1)
        if d['el']:
            ax.plot([p[0] for p in d['el']], [p[1] for p in d['el']], 'b.', ms=1)
        for g in d['gates']:
            nose = (g['px'] + g['nx'] * g['standOff'], g['pz'] + g['nz'] * g['standOff'])
            if g['kind']:
                fp = aircraft_footprint(nose, (-g['nx'], -g['nz']), g['kind'])
                for p in polys(fp):
                    ax.fill(*p.exterior.xy, color='c', alpha=0.6)
            ax.text(g['px'], g['pz'], g['ref'], fontsize=5, color='m')
        for f in d['fl']:
            xs, zs = f[0::2] + f[0:1], f[1::2] + f[1:2]
            ax.plot(xs, zs, 'g-', lw=1)
        for p in d['piers']:
            ax.plot(*p.xy, 'c-', lw=1.5)
        for t in d['terms']:
            for poly in t['poly']:
                r = poly[0]
                ax.fill(r[0::2], r[1::2], color='#c9a', alpha=0.8)
        for m in d['masts']:
            ax.plot([m['x']], [m['z']], 'k^' if m['kind'] == 'flood' else 'rx', ms=3)
        ax.set_aspect('equal')
        ax.invert_yaxis()
        out = os.path.join(ROOT, 'shots', f'airport-plan-{code.lower()}.png')
        os.makedirs(os.path.dirname(out), exist_ok=True)
        plt.savefig(out, dpi=60, bbox_inches='tight')
        print('plot', out)
        if code == 'SFO':
            ax.set_xlim(-1350, -100)
            ax.set_ylim(1300, -50)
            out = os.path.join(ROOT, 'shots', 'airport-plan-sfo-gates.png')
            plt.savefig(out, dpi=60, bbox_inches='tight')
            print('plot', out)


if __name__ == '__main__':
    main()
