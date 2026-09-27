"""Stage 3: airport (KSFO), landmarks (bridge decks + named features), piers, places -> data/features.json"""
from __future__ import annotations

import json
import math
import re

import numpy as np
import pyarrow.compute as pc
import pyarrow.parquet as pq
import shapely

from common import CACHE, DATA, INNER, OUTER, bilinear, local_to_lonlat, lonlat_to_local, log, write_json
from geom import load, tag, to_local

MAG_VAR = 12.9
S1 = CACHE / 'stage1'
OUT = DATA / 'features.json'


class Terrain:
    def __init__(self):
        self.hi = np.load(S1 / 'terrain_inner.npy')
        self.ho = np.load(S1 / 'terrain_outer.npy')
        self.si = np.load(S1 / 'sdf_inner.npy')

    def h(self, x, z):
        x = np.atleast_1d(np.asarray(x, np.float64))
        z = np.atleast_1d(np.asarray(z, np.float64))
        inside = (np.abs(x) <= 18000) & (np.abs(z) <= 18000)
        out = bilinear(self.ho, OUTER, x, z)
        if inside.any():
            out[inside] = bilinear(self.hi, INNER, x[inside], z[inside])
        return out

    def sdf(self, x, z):
        return bilinear(self.si, INNER, np.atleast_1d(np.asarray(x, np.float64)), np.atleast_1d(np.asarray(z, np.float64)))


def heading(dx, dz):
    return (math.degrees(math.atan2(dx, -dz)) + 360) % 360


def rnd(v, d=2):
    return float(round(float(v), d))


def ring_xz(poly, tol=0.5):
    p = shapely.simplify(poly, tol)
    c = np.asarray(p.exterior.coords)[:-1]
    return [[rnd(x, 2), rnd(z, 2)] for x, z in c]


# ============================================================================== airport
def airport(T):
    df, g = load('infrastructure_inner', ['subtype', 'class', 'names', 'source_tags', 'geometry'])
    sub, cls = df['subtype'].values, df['class'].values
    names = [n['primary'] if n is not None else None for n in df['names'].values]
    tags = df['source_tags'].values
    sfo_i = [i for i in range(len(df)) if cls[i] == 'international_airport' and names[i] and 'San Francisco' in names[i]]
    area = shapely.make_valid(g[sfo_i[0]])
    area_b = area.buffer(50)
    shapely.prepare(area_b)
    inside = np.array([sub[i] == 'airport' and area_b.intersects(g[i]) for i in range(len(df))])
    elev = float(T.h(*area.representative_point().coords[0])[0])
    # ---- runways
    rws = {}
    for i in np.where(inside & (cls == 'runway'))[0]:
        ref = tag(tags[i], 'ref')
        if not ref or g[i].geom_type != 'LineString':
            continue
        rws.setdefault(ref, []).append((g[i], tag(tags[i], 'runway'), tags[i]))
    runways = []
    for ref, parts in sorted(rws.items()):
        merged = shapely.line_merge(shapely.union_all([p[0] for p in parts]))
        if merged.geom_type != 'LineString':
            merged = max(merged.geoms, key=lambda q: q.length)
        c = np.asarray(merged.coords)
        a, b = c[0], c[-1]
        L = float(np.hypot(*(b - a)))
        ids = ref.split('/')
        # which end is ident ids[0]? its takeoff direction ~ number*10 + MAG_VAR (true)
        n0 = int(re.match(r'\d+', ids[0]).group()) * 10
        h_ab = heading(*(b - a))
        if abs(((h_ab - (n0 + MAG_VAR)) + 180) % 360 - 180) > 90:
            a, b = b, a
        ends = []
        width = float(tag(parts[0][2], 'width', 61) or 61)
        surface = tag(parts[0][2], 'surface', 'asphalt')
        for ident, p, q in ((ids[0], a, b), (ids[1], b, a)):
            disp = 0.0
            for geom, kind, _ in parts:
                if kind == 'displaced_threshold':
                    cc = np.asarray(geom.coords)
                    if min(np.hypot(*(cc[0] - p)), np.hypot(*(cc[-1] - p))) < 5:
                        disp += geom.length
            ends.append({'ident': ident, 'x': rnd(p[0]), 'y': rnd(T.h(p[0], p[1])[0]), 'z': rnd(p[1]),
                         'heading': rnd(heading(*(q - p)), 3), 'displaced': rnd(disp, 1)})
        runways.append({'name': f'{ids[0]}/{ids[1]}', 'width': width, 'length': rnd(L, 1), 'surface': surface, 'ends': ends})
        log(f"runway {ref}: {L:.0f} m, hdg {ends[0]['heading']:.2f}/{ends[1]['heading']:.2f}, displaced {ends[0]['displaced']}/{ends[1]['displaced']}")
    # ---- taxiways
    taxiways = []
    for i in np.where(inside & np.isin(cls, ['taxiway', 'taxilane']))[0]:
        gi = g[i]
        if gi.geom_type != 'LineString':
            continue
        w = tag(tags[i], 'width')
        try:
            w = float(w)
        except (TypeError, ValueError):
            w = 23.0 if cls[i] == 'taxiway' else 15.0
        c = np.asarray(shapely.simplify(gi, 0.3).coords)
        y = T.h(c[:, 0], c[:, 1])
        taxiways.append({'ref': tag(tags[i], 'ref') or '', 'kind': cls[i], 'width': w,
                         'pts': [[rnd(x), rnd(yy), rnd(z)] for (x, z), yy in zip(c, y)]})
    # ---- aprons
    aprons = []
    for i in np.where(inside & (cls == 'apron'))[0]:
        for p in getattr(g[i], 'geoms', [g[i]]):
            if p.geom_type == 'Polygon':
                aprons.append({'poly': ring_xz(p), 'y': rnd(np.median(T.h(*np.asarray(p.exterior.coords).T))), 'name': names[i] or ''})
    # ---- terminals / tower from buildings
    bdf = pq.read_table(CACHE / 'overture' / 'building_inner.parquet', columns=['id', 'names', 'class', 'height', 'geometry'])
    bn = pc.struct_field(bdf.column('names'), 'primary').to_pylist()
    bg = to_local(shapely.from_wkb(bdf.column('geometry').to_numpy(zero_copy_only=False)))
    in_ap = shapely.intersects(bg, area)
    term_idx = [i for i in np.where(in_ap)[0] if (bdf.column('class')[i].as_py() in ('terminal', 'transportation') or
                                                  (bn[i] and ('Terminal' in bn[i] or 'Boarding Area' in bn[i])))]
    terminals = shapely.union_all([bg[i] for i in term_idx]) if term_idx else None
    tower = None
    pt = pq.read_table(CACHE / 'overture' / 'building_part_inner.parquet', columns=['names', 'height', 'geometry'])
    pn = pc.struct_field(pt.column('names'), 'primary').to_pylist()
    for j, n in enumerate(pn):
        if n and 'control tower' in n.lower() and 'san francisco' in n.lower():
            gj = to_local(shapely.from_wkb(pt.column('geometry')[j].as_py()))
            c = gj.centroid
            tower = {'x': rnd(c.x), 'y': rnd(T.h(c.x, c.y)[0]), 'z': rnd(c.y), 'height': rnd(pt.column('height')[j].as_py() or 67.0, 1), 'name': n,
                     'footprint': ring_xz(gj, 0.2) if gj.geom_type == 'Polygon' else None}
            break
    for i in (np.where(in_ap)[0] if tower is None else []):
        n = (bn[i] or '').lower()
        if 'tower' in n and ('control' in n or 'traffic' in n or 'atct' in n):
            c = bg[i].centroid
            h = bdf.column('height')[i].as_py() or 67.0
            tower = {'x': rnd(c.x), 'y': rnd(T.h(c.x, c.y)[0]), 'z': rnd(c.y), 'height': rnd(h, 1), 'name': bn[i]}
            break
    if tower is None:
        x, z = lonlat_to_local(-122.3834, 37.6162)
        tower = {'x': rnd(x), 'y': rnd(T.h(x, z)[0]), 'z': rnd(z), 'height': 67.0, 'name': 'SFO ATCT (approx.)'}
    # ---- gates (aeroway=gate nodes on the terminal outline); stand = 38 m out from the building
    gates = []
    for i in np.where(inside & (cls == 'airport_gate'))[0]:
        if g[i].geom_type != 'Point':
            continue
        px, pz = g[i].x, g[i].y
        hd = 0.0
        sx, sz = px, pz
        if terminals is not None:
            nb = shapely.ops.nearest_points(g[i], terminals.boundary)[1] if hasattr(shapely, 'ops') else None
            import shapely.ops as sops
            nb = sops.nearest_points(g[i], terminals.boundary)[1]
            dx, dz = nb.x - px, nb.y - pz
            if math.hypot(dx, dz) < 1.0:   # the gate node sits on the outline: use outward normal
                inside_t = terminals.contains(shapely.Point(px + 2, pz)) - terminals.contains(shapely.Point(px - 2, pz))
                inside_z = terminals.contains(shapely.Point(px, pz + 2)) - terminals.contains(shapely.Point(px, pz - 2))
                dx, dz = float(inside_t), float(inside_z)
            if math.hypot(dx, dz) > 0:
                hd = heading(dx, dz)
                ux, uz = dx / math.hypot(dx, dz), dz / math.hypot(dx, dz)
                sx, sz = px - ux * 38, pz - uz * 38
        gates.append({'ref': tag(tags[i], 'ref') or '', 'x': rnd(px), 'z': rnd(pz), 'heading': rnd(hd, 1),
                      'standX': rnd(sx), 'standZ': rnd(sz)})
    # ---- windsocks: 300 m past each threshold, 100 m left of the runway
    windsocks = []
    for rw in runways:
        for e in rw['ends']:
            r = math.radians(e['heading'])
            fx, fz = math.sin(r), -math.cos(r)
            d = e['displaced'] + 300
            windsocks.append({'x': rnd(e['x'] + fx * d + fz * 100), 'z': rnd(e['z'] + fz * d - fx * 100), 'runway': e['ident']})
    # ---- helipads / stopways
    stopways = []
    for i in np.where(inside & (cls == 'stopway'))[0]:
        if g[i].geom_type == 'LineString':
            stopways.append({'ref': tag(tags[i], 'ref') or '', 'width': float(tag(tags[i], 'width', 61) or 61),
                             'pts': [[rnd(x), rnd(z)] for x, z in np.asarray(g[i].coords)]})
    boundary = ring_xz(max(getattr(area, 'geoms', [area]), key=lambda p: p.area), 5.0)
    return {'icao': 'KSFO', 'name': 'San Francisco International Airport', 'elevation': rnd(elev, 2),
            'fieldElevationPublished': 4.0, 'runways': runways, 'taxiways': taxiways, 'aprons': aprons,
            'gates': gates, 'tower': tower, 'windsocks': windsocks, 'stopways': stopways, 'boundary': boundary,
            'terminals': [ring_xz(p, 1.0) for p in getattr(terminals, 'geoms', [terminals]) if p is not None and p.geom_type == 'Polygon' and p.area > 2000] if terminals is not None else []}


# ============================================================================== bridges
def _segments():
    t = pq.read_table(CACHE / 'overture' / 'segment_inner.parquet', columns=['id', 'names', 'class', 'road_flags', 'level_rules', 'routes', 'geometry'])
    nm = pc.struct_field(t.column('names'), 'primary').to_pylist()
    g = to_local(shapely.from_wkb(t.column('geometry').to_numpy(zero_copy_only=False)))
    return t, nm, g


def _axis_fit(pts):
    c = pts.mean(0)
    u, s, vt = np.linalg.svd(pts - c, full_matrices=False)
    d = vt[0]
    t = (pts - c) @ d
    return c, d, t.min(), t.max()


def deck_profile(kind, s, L, h0, h1):
    """Deck surface elevation along a bridge centerline. s: distance from start (m), L: length,
    h0/h1: road elevation where the deck meets the ground at start/end."""
    t = np.clip(s / max(L, 1), 0, 1)
    if kind == 'goldenGate':
        # nearly level deck; 67 m at mid-span (crest), ends from the terrain
        base = h0 + (h1 - h0) * t
        crest = 67.0 - (h0 + (h1 - h0) * 0.5)
        return base + crest * (1 - (2 * t - 1) ** 2)
    if kind == 'bayBridgeWest':
        # SF end climbs over ~600 m to the deck level, suspension spans ~58-60 m, reaches YBI ~ 58 m
        rise = np.clip(s / 650.0, 0, 1)
        rise = rise * rise * (3 - 2 * rise)
        deck = 57.0 + 2.5 * np.sin(np.clip((s - 650) / max(L - 650, 1), 0, 1) * math.pi * 2) ** 2
        return h0 + (deck - h0) * rise * (1 - 0) + 0 * h1
    if kind == 'bayBridgeEast':
        # YBI (high) -> SAS span ~ 50 m -> skyway descending to the Oakland touchdown
        dec = np.clip((s - 800) / max(L - 800, 1), 0, 1)
        dec = dec * dec * (3 - 2 * dec)
        top = 52.0 if h0 < 52 else h0
        return top + (h1 - top) * dec
    return h0 + (h1 - h0) * t


def bridges(T):
    t, nm, g = _segments()
    cls = t.column('class').to_pylist()
    flags = t.column('road_flags').to_pylist()
    lv = t.column('level_rules').to_pylist()
    routes = t.column('routes').to_pylist()
    is_bridge = [any('is_bridge' in (f['values'] or []) for f in (fl or [])) for fl in flags]
    out = {}

    def build(key, idx, start_hint, extra=None):
        # curved centerline: resample the longest carriageway, average with the parallel ones
        ref = max(idx, key=lambda i: g[i].length)
        Lr = g[ref].length
        dist = np.r_[np.arange(0, Lr, 20.0), Lr]
        base = np.array([g[ref].interpolate(d).coords[0] for d in dist])
        others = [g[i] for i in idx if i != ref and g[i].length > 0.3 * Lr]
        cen = []
        for p in base:
            pp = [p]
            for o in others:
                q = o.interpolate(o.project(shapely.Point(p)))
                if q.distance(shapely.Point(p)) < 70:
                    pp.append(np.array(q.coords[0]))
            cen.append(np.mean(pp, 0))
        cen = np.array(cen)
        if np.hypot(*(cen[0] - np.asarray(start_hint))) > np.hypot(*(cen[-1] - np.asarray(start_hint))):
            cen = cen[::-1]
        # extend both ends along the end tangents until the centerline reaches land (sdf > 3 m)
        def extend(pts, forward):
            a, b = (pts[-2], pts[-1]) if forward else (pts[1], pts[0])
            d = (b - a) / max(np.hypot(*(b - a)), 1e-6)
            add = []
            q = b.copy()
            for _ in range(45):
                if T.sdf(*q)[0] > 3:
                    break
                q = q + d * 20
                add.append(q.copy())
            return add
        tail = extend(cen, True)
        head = extend(cen, False)
        xy = np.array(head[::-1] + list(cen) + tail)
        seg = np.hypot(*np.diff(xy, axis=0).T)
        s = np.r_[0, np.cumsum(seg)]
        L = float(s[-1])
        ns = len(xy)
        sd = T.sdf(xy[:, 0], xy[:, 1])
        land = sd > 0
        h0 = float(T.h(*xy[0])[0])
        h1 = float(T.h(*xy[-1])[0])
        y = deck_profile(key, s, L, h0, h1)
        shore = []
        for k in range(ns - 1):
            if land[k] != land[k + 1]:
                f = sd[k] / (sd[k] - sd[k + 1])
                p = xy[k] + (xy[k + 1] - xy[k]) * f
                shore.append([rnd(p[0]), rnd(p[1])])
        dvec = xy[-1] - xy[0]
        ent = {'deck': [[rnd(x), rnd(yy), rnd(z)] for (x, z), yy in zip(xy, y)], 'shore': shore[:1] + shore[-1:] if len(shore) >= 2 else shore,
               'shoreAll': shore, 'length': rnd(L, 1), 'heading': rnd(heading(*dvec), 3), 'segments': len(idx)}
        if extra:
            ent.update(extra)
        out[key] = ent
        log(f'bridge {key}: {len(idx)} segments, L={L:.0f} m, hdg {heading(*dvec):.1f}, ends h {h0:.1f}/{h1:.1f}, shore {len(shore)}, mid y {y[len(y) // 2]:.1f}')

    gg = [i for i in range(len(nm)) if nm[i] and 'golden gate bridge' in nm[i].lower() and cls[i] == 'motorway' and is_bridge[i]]
    if gg:
        sx, sz = lonlat_to_local(-122.4747, 37.8073)
        build('goldenGate', gg, (sx, sz))
    r80 = [any((r.get('ref') or '') in ('80', 'I 80', 'I-80') for r in (routes[i] or [])) or (nm[i] or '').startswith('Dwight D. Eisenhower')
           or 'bay bridge' in (nm[i] or '').lower() for i in range(len(nm))]
    cen = shapely.centroid(g)

    def corridor(a_ll, b_ll, width):
        a = np.array(lonlat_to_local(*a_ll)); bb = np.array(lonlat_to_local(*b_ll))
        line = shapely.LineString([a, bb])
        return [i for i in range(len(nm)) if cls[i] == 'motorway' and is_bridge[i] and r80[i] and g[i].length > 150
                and line.distance(cen[i]) < width and line.project(cen[i], normalized=True) not in (0.0, 1.0)]
    west = corridor((-122.3890, 37.7870), (-122.3680, 37.8100), 250)
    if west:
        lvl = {i: max([l['value'] for l in (lv[i] or [])] or [0]) for i in west}
        up = max(lvl.values())
        build('bayBridgeWest', west, lonlat_to_local(-122.3900, 37.7860),
              {'levels': sorted(set(lvl.values())), 'lowerDeckOffset': -9.0})
    east = corridor((-122.3620, 37.8130), (-122.3130, 37.8240), 300)
    if east:
        build('bayBridgeEast', east, lonlat_to_local(-122.3649, 37.8104))
    return out


# ============================================================================== named features
LANDMARKS = {
    'transamerica': (['transamerica pyramid'], 37.79518, -122.40279),
    'salesforce': (['salesforce tower'], 37.78976, -122.39679),
    'coitTower': (['coit tower'], 37.80239, -122.40582),
    'ferryBuilding': (['ferry building'], 37.79551, -122.39346),
    'cityHall': (['city hall'], 37.77927, -122.41925),
    'palaceOfFineArts': (['palace of fine arts'], 37.80291, -122.44842),
    'oraclePark': (['oracle park'], 37.77858, -122.38927),
    'chaseCenter': (['chase center'], 37.76797, -122.38751),
    'alcatrazCellhouse': (['cellhouse', 'penitentiary', 'main cell'], 37.82670, -122.42290),
    'alcatrazLighthouse': (['alcatraz island lighthouse', 'lighthouse'], 37.82610, -122.42210),
    'fortPoint': (['fort point'], 37.81065, -122.47701),
    'deYoung': (['de young'], 37.77147, -122.46867),
    'legionOfHonor': (['legion of honor'], 37.78448, -122.50079),
    'graceCathedral': (['grace cathedral'], 37.79196, -122.41318),
    'stMarysCathedral': (["mary", 'cathedral'], 37.78443, -122.42560),
    'millenniumTower': (['millennium tower'], 37.79024, -122.39613),
    'fremont181': (['181 fremont'], 37.78958, -122.39530),
    'bankOfAmerica': (['555 california', 'bank of america'], 37.79203, -122.40372),
    'salesforceTransitCenter': (['salesforce transit center', 'transit center'], 37.78951, -122.39640),
    'ghirardelli': (['ghirardelli'], 37.80590, -122.42290),
    'conservatoryOfFlowers': (['conservatory of flowers'], 37.77196, -122.46036),
    'missionDolores': (['mission dolores', 'mission san francisco'], 37.76415, -122.42707),
    'pier39': (['pier 39'], 37.80867, -122.40983),
    'oaklandCityHall': (['oakland city hall', 'frank h. ogawa', 'city hall'], 37.80527, -122.27228),
    'moscone': (['moscone'], 37.78420, -122.40140),
    'embarcaderoCenter': (['embarcadero center'], 37.79480, -122.39870),
    'sfMoma': (['museum of modern art', 'sfmoma'], 37.78570, -122.40110),
    'dutchWindmill': (['dutch windmill', 'windmill'], 37.77008, -122.50923),
    'cliffHouse': (['cliff house'], 37.77843, -122.51397),
}


def named_features(T):
    bt = pq.read_table(CACHE / 'overture' / 'building_inner.parquet', columns=['id', 'names', 'height', 'num_floors', 'geometry'])
    bn = [(n or '').lower() for n in pc.struct_field(bt.column('names'), 'primary').to_pylist()]
    bg = to_local(shapely.from_wkb(bt.column('geometry').to_numpy(zero_copy_only=False)))
    bh = bt.column('height').to_pylist()
    bid = bt.column('id').to_pylist()
    cen = shapely.centroid(bg)
    cx, cz = shapely.get_x(cen), shapely.get_y(cen)
    feats = {}
    for key, (pats, lat, lon) in LANDMARKS.items():
        x0, z0 = lonlat_to_local(lon, lat)
        near = np.where(np.hypot(cx - x0, cz - z0) < 450)[0]
        cand = [i for i in near if bn[i] and any(p in bn[i] for p in pats)]
        if cand:
            i = max(cand, key=lambda k: ((bh[k] or 0), bg[k].area))
        else:
            close = [k for k in near if np.hypot(cx[k] - x0, cz[k] - z0) < 130]
            if not close:
                continue
            i = max(close, key=lambda k: bg[k].area)
        poly = bg[i] if bg[i].geom_type == 'Polygon' else max(bg[i].geoms, key=lambda p: p.area)
        ring = np.asarray(poly.exterior.coords)
        base = float(T.h(ring[:, 0], ring[:, 1]).min())
        nm0 = (bt.column('names')[i].as_py() or {}).get('primary') or key
        feats[key] = {'name': nm0, 'x': rnd(cx[i]), 'y': rnd(base), 'z': rnd(cz[i]),
                      'footprint': ring_xz(poly, 0.3), 'height': rnd(bh[i] or 0, 1), 'id': bid[i], 'building': -1}
    # Sutro Tower: infrastructure (communication tower)
    df, g = load('infrastructure_inner', ['class', 'names', 'height', 'geometry'])
    for i in range(len(df)):
        n = df['names'].values[i]
        if n is not None and n['primary'] and 'sutro tower' in n['primary'].lower():
            c = g[i].centroid
            h = df['height'].values[i]
            feats['sutroTower'] = {'name': 'Sutro Tower', 'x': rnd(c.x), 'y': rnd(T.h(c.x, c.y)[0]), 'z': rnd(c.y),
                                   'height': rnd(h if h and h == h else 298.0, 1), 'footprint': ring_xz(g[i], 0.3) if g[i].geom_type == 'Polygon' else None, 'building': -1}
            break
    if 'sutroTower' not in feats:
        x, z = lonlat_to_local(-122.45280, 37.75523)
        feats['sutroTower'] = {'name': 'Sutro Tower', 'x': rnd(x), 'y': rnd(T.h(x, z)[0]), 'z': rnd(z), 'height': 298.0, 'footprint': None, 'building': -1}
    # islands
    ldf, lg = load('land_outer', ['class', 'names', 'geometry'])
    ISL = {'alcatraz': (37.8267, -122.4230, 'Alcatraz Island'), 'yerbaBuena': (37.8104, -122.3649, 'Yerba Buena Island'),
           'treasureIsland': (37.8240, -122.3708, 'Treasure Island'), 'angelIsland': (37.8609, -122.4329, 'Angel Island')}
    for key, pat in (('alcatraz', 'alcatraz'), ('yerbaBuena', 'yerba buena'), ('treasureIsland', 'treasure island'), ('angelIsland', 'angel island')):
        cands = [i for i in range(len(ldf)) if ldf['names'].values[i] is not None and ldf['names'].values[i]['primary']
                 and pat in ldf['names'].values[i]['primary'].lower() and not ldf['names'].values[i]['primary'].lower().startswith('little')
                 and ldf['class'].values[i] in ('island', 'islet') and lg[i].geom_type in ('Polygon', 'MultiPolygon')]
        if not cands:   # unnamed coastline polygon containing the reference point
            la, lo, _ = ISL[key]
            px_, pz_ = lonlat_to_local(lo, la)
            cands = [i for i in range(len(ldf)) if ldf['class'].values[i] in ('land', 'island', 'islet') and lg[i].geom_type in ('Polygon', 'MultiPolygon')
                     and lg[i].area < 5e7 and lg[i].contains(shapely.Point(px_, pz_))]
        for i in sorted(cands, key=lambda k: -lg[k].area)[:1]:
            n = ldf['names'].values[i]
            if True:
                p = lg[i] if lg[i].geom_type == 'Polygon' else max(lg[i].geoms, key=lambda q: q.area)
                c = p.centroid
                hh = T.h(*np.asarray(p.exterior.coords).T)
                feats[key] = {'name': (n['primary'] if n is not None and n['primary'] else ISL[key][2]), 'x': rnd(c.x), 'y': 0.0, 'z': rnd(c.y), 'footprint': ring_xz(p, 2.0),
                              'height': rnd(float(np.max(T.h(np.array([c.x]), np.array([c.y])))), 1), 'kind': 'island', 'building': -1}
                break
    for k, v in feats.items():
        log(f"landmark {k}: {v['name']} h={v['height']} at ({v['x']:.0f},{v['z']:.0f})")
    return feats


# ============================================================================== piers & places
def piers(T):
    df, g = load('infrastructure_inner', ['class', 'names', 'source_tags', 'geometry'])
    out = []
    for i in np.where(df['class'].values == 'pier')[0]:
        gi = g[i]
        if gi.geom_type in ('LineString', 'MultiLineString'):
            try:
                w = float(tag(df['source_tags'].values[i], 'width', 4) or 4)
            except ValueError:
                w = 4.0
            if gi.length < 15:
                continue
            gi = gi.buffer(w / 2, cap_style='flat')
        for p in getattr(gi, 'geoms', [gi]):
            if p.geom_type != 'Polygon' or p.area < 60:
                continue
            # fraction over water (sample a grid of points)
            b = p.bounds
            xs, zs = np.meshgrid(np.linspace(b[0], b[2], 9), np.linspace(b[1], b[3], 9))
            m = shapely.contains_xy(p, xs.ravel(), zs.ravel())
            if m.sum() < 3:
                c = p.representative_point()
                xs_, zs_ = np.array([c.x]), np.array([c.y])
            else:
                xs_, zs_ = xs.ravel()[m], zs.ravel()[m]
            if np.abs(xs_).max() > 18000 or np.abs(zs_).max() > 18000:
                continue
            wf = float((T.sdf(xs_, zs_) < 0).mean())
            if wf < 0.3:
                continue
            n = df['names'].values[i]
            out.append({'poly': ring_xz(p, 0.3), 'y': 3.0, 'name': (n['primary'] if n is not None else '') or '',
                        'waterFraction': rnd(wf, 2)})
    log(f'piers: {len(out)} over water')
    return out


def places(T, feats):
    df, g = load('division_outer', ['subtype', 'class', 'names', 'population', 'geometry'])
    out = []
    for i in range(len(df)):
        st = df['subtype'].values[i]
        if st not in ('neighborhood', 'macrohood', 'locality', 'microhood'):
            continue
        if g[i].geom_type != 'Point':
            continue
        n = df['names'].values[i]
        if n is None or not n['primary']:
            continue
        x, z = g[i].x, g[i].y
        if abs(x) > 64000 or abs(z) > 64000:
            continue
        pop = df['population'].values[i]
        out.append({'name': n['primary'], 'x': rnd(x, 1), 'z': rnd(z, 1), 'kind': st,
                    **({'population': int(pop)} if pop == pop and pop is not None and pop > 0 else {})})
    for k, v in feats.items():
        out.append({'name': v['name'], 'x': v['x'], 'z': v['z'], 'kind': 'island' if v.get('kind') == 'island' else 'landmark', 'key': k})
    ldf, lg = load('land_outer', ['subtype', 'class', 'names', 'elevation', 'geometry'])
    for i in range(len(ldf)):
        if ldf['class'].values[i] not in ('peak', 'hill') or lg[i].geom_type != 'Point':
            continue
        n = ldf['names'].values[i]
        if n is None or not n['primary']:
            continue
        x, z = lg[i].x, lg[i].y
        if abs(x) > 64000 or abs(z) > 64000:
            continue
        e = ldf['elevation'].values[i]
        out.append({'name': n['primary'], 'x': rnd(x, 1), 'z': rnd(z, 1), 'kind': 'peak',
                    'elevation': rnd(e if e == e and e is not None else T.h(x, z)[0], 0)})
    for name, lat, lon in (('Pacific Ocean', 37.72, -122.60), ('San Francisco Bay', 37.70, -122.30), ('Golden Gate', 37.8175, -122.4785),
                           ('San Pablo Bay', 38.05, -122.40), ('Richardson Bay', 37.87, -122.49)):
        x, z = lonlat_to_local(lon, lat)
        out.append({'name': name, 'x': rnd(x, 1), 'z': rnd(z, 1), 'kind': 'water'})
    log(f'places: {len(out)}')
    return out


def build(force=False):
    if OUT.exists() and not force:
        log('features: exists')
        return
    T = Terrain()
    ap = airport(T)
    lm = {'bridges': bridges(T), 'features': named_features(T)}
    pr = piers(T)
    pl = places(T, lm['features'])
    obj = {'airport': ap, 'landmarks': lm, 'piers': pr, 'places': pl}
    prev = json.loads(OUT.read_text()) if OUT.exists() else {}
    write_json(OUT, obj)
    idf = CACHE / 'buildings_ids.json'
    if idf.exists() and (DATA / 'buildings.bin').exists():
        set_building_indices(json.loads(idf.read_text()))
    log(f'features.json: {OUT.stat().st_size / 1024:.0f} KB')


def set_building_indices(id_to_index):
    """Called by the buildings stage: fill landmarks.features[*].building with output indices."""
    if not OUT.exists():
        return
    obj = json.loads(OUT.read_text())
    for v in obj.get('landmarks', {}).get('features', {}).values():
        if v.get('id') in id_to_index:
            v['building'] = int(id_to_index[v['id']])
    write_json(OUT, obj)


def report(obj, res):
    ap = obj.get('airport') or {}
    known = {'10L/28R': 3618, '10R/28L': 3469, '01R/19L': 2637, '01L/19R': 2332}
    for rw in ap.get('runways', []):
        k = known.get(rw['name'])
        tot = rw['length']
        ok = k is None or abs(tot - k) < 40
        h = rw['ends'][0]['heading']
        exp = 118 if rw['name'].startswith('10') else 28
        okh = abs(((h - exp) + 180) % 360 - 180) < 2.5
        res['checks'].append({'name': f"runway {rw['name']}", 'value': [tot, h], 'ok': bool(ok and okh)})
        log(f"  [{'OK ' if ok and okh else 'BAD'}] runway {rw['name']}: length {tot} m (known {k}), heading {h} (expect ~{exp}), y {rw['ends'][0]['y']}")
    lm = (obj.get('landmarks') or {})
    for k, b in (lm.get('bridges') or {}).items():
        ys = [p[1] for p in b['deck']]
        log(f"  bridge {k}: L {b['length']} m, deck y {min(ys):.1f}..{max(ys):.1f}, shore {b['shore']}")
        res['checks'].append({'name': f'bridge {k} shore crossings', 'value': len(b['shoreAll']), 'ok': len(b['shoreAll']) >= 2})
    for k in ('transamerica', 'salesforce'):
        f = (lm.get('features') or {}).get(k)
        if f:
            exp = {'transamerica': 260, 'salesforce': 326}[k]
            ok = abs(f['height'] - exp) < 15
            res['checks'].append({'name': f'{k} height', 'value': f['height'], 'ok': ok})
            log(f"  [{'OK ' if ok else 'BAD'}] {k} height {f['height']} (expect ~{exp})")


if __name__ == '__main__':
    import sys
    build(force='--force' in sys.argv)
