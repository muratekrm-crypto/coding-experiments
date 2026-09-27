#!/usr/bin/env python3
"""Bake src/world/airports/airport-data.js from the Overture extracts.

    python3 tools/airport/extract_overture.py     # aeroways.json (+ piers.json via --piers)
    python3 tools/airport/extract_buildings.py    # buildings.json (gate orientation only)
    python3 tools/airport/build_data.py [--plot]  # -> src/world/airports/airport-data.js

Everything is converted to the sim's local frame with the SAME projection as src/core/geo.js
(x east, z south, meters, origin SFO ARP). Runway ends are kept in lat/lon too; runways.js turns
them into the RUNWAYS table. Paved areas are unioned/cleaned with shapely so the renderer gets
non-overlapping polygons per surface type (no z-fighting) and the flatten polygon hugs the field.
"""
import json
import math
import os
import sys

import shapely
from shapely.geometry import LineString, MultiLineString, MultiPolygon, Point, Polygon, box
from shapely.ops import linemerge, unary_union

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT_JS = os.path.join(ROOT, 'src', 'world', 'airports', 'airport-data.js')

# ---- projection: identical to src/core/geo.js ------------------------------------------------
O_LAT, O_LON = 37.6213, -122.3790
_phi = math.radians(O_LAT)
M_LAT = 111132.954 - 559.822 * math.cos(2 * _phi) + 1.175 * math.cos(4 * _phi)
M_LON = 111412.84 * math.cos(_phi) - 93.5 * math.cos(3 * _phi) + 0.118 * math.cos(5 * _phi)
FT = 0.3048


def xz(lon, lat):
    return ((lon - O_LON) * M_LON, -(lat - O_LAT) * M_LAT)


def to_ll(x, z):
    return (O_LON + x / M_LON, O_LAT - z / M_LAT)


def heading(dx, dz):
    return (math.degrees(math.atan2(dx, -dz)) + 360) % 360


def angdiff(a, b):
    return abs((a - b + 180) % 360 - 180)


# ---- per-airport config ----------------------------------------------------------------------
AIRPORTS = {
    'SFO': {
        'elevation': 4.0,  # 13 ft field elevation
        'magvar': 13.5,  # deg east (for sanity-checking runway numbers)
        # published FAA lengths (ft) — OSM centerlines are within a few meters; we rescale to these.
        'published_ft': {'10L/28R': 11870, '10R/28L': 11381, '1R/19L': 8650, '1L/19R': 7650},
        'taxi_width': 30.0,  # taxiway incl. paved shoulders
        'taxilane_width': 22.0,
        # landside core (roads/garage ring) — never paved as ramp
        'core': (-122.3867, 37.6164, 190.0),
    },
    'OAK': {
        'elevation': 3.0,  # 12/30 is on bay fill (~9 ft)
        'magvar': 13.5,
        'published_ft': {'12/30': 10520},
        'taxi_width': 26.0,
        'taxilane_width': 18.0,
        'core': None,
    },
}


def norm_ref(ref):
    return '/'.join(p.lstrip('0') or '0' for p in ref.split('/'))


def ring_xz(coords):
    return [xz(*c) for c in coords]


def load():
    feats = json.load(open(os.path.join(HERE, 'out', 'aeroways.json')))
    piers = json.load(open(os.path.join(HERE, 'out', 'piers.json')))
    bpath = os.path.join(HERE, 'out', 'buildings.json')
    buildings = json.load(open(bpath)) if os.path.exists(bpath) else []
    return feats, piers, buildings


def build_runways(ap, feats, cfg):
    rw = [f for f in feats if f['airport'] == ap and f['class'] == 'runway']
    sw = [f for f in feats if f['airport'] == ap and f['class'] == 'stopway']
    groups = {}
    for f in rw:
        groups.setdefault(norm_ref(f['tags']['ref']), []).append(f)
    out = []
    for ref, parts in groups.items():
        lines = [LineString(ring_xz(p['geometry']['coordinates'])) for p in parts]
        merged = linemerge(MultiLineString(lines)) if len(lines) > 1 else lines[0]
        if merged.geom_type != 'LineString':
            raise SystemExit(f'{ap} {ref}: could not merge runway pieces')
        p0 = merged.coords[0]
        p1 = merged.coords[-1]
        d1, d2 = ref.split('/')
        num1 = int(''.join(ch for ch in d1 if ch.isdigit()))
        h01 = heading(p1[0] - p0[0], p1[1] - p0[1])
        if angdiff(h01, num1 * 10 + cfg['magvar']) > 90:
            p0, p1 = p1, p0
            h01 = heading(p1[0] - p0[0], p1[1] - p0[1])
        osm_len = math.dist(p0, p1)
        width = float(parts[0]['tags'].get('width', 45))
        pub = cfg['published_ft'].get(ref)
        length = pub * FT if pub else osm_len
        # rescale symmetrically about the midpoint to the published length
        mx, mz = (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2
        ux, uz = (p1[0] - p0[0]) / osm_len, (p1[1] - p0[1]) / osm_len
        a = (mx - ux * length / 2, mz - uz * length / 2)
        b = (mx + ux * length / 2, mz + uz * length / 2)
        # displaced thresholds: pieces tagged runway=displaced_threshold, assigned to nearest end
        disp = [0.0, 0.0]
        for p in parts:
            if p['tags'].get('runway') == 'displaced_threshold':
                ls = LineString(ring_xz(p['geometry']['coordinates']))
                ends = [ls.coords[0], ls.coords[-1]]
                da = min(math.dist(e, p0) for e in ends)
                db = min(math.dist(e, p1) for e in ends)
                disp[0 if da < db else 1] = round(ls.length, 1)
        # stopways / blast pads beyond each end
        stop = [0.0, 0.0]
        for s in sw:
            if s['airport'] != ap:
                continue
            ls = LineString(ring_xz(s['geometry']['coordinates']))
            for i, e in enumerate((p0, p1)):
                ends = [ls.coords[0], ls.coords[-1]]
                if min(math.dist(q, e) for q in ends) < 8:
                    far = max(ends, key=lambda q: math.dist(q, e))
                    # must continue beyond the end, roughly along the runway axis
                    dx, dz = far[0] - e[0], far[1] - e[1]
                    sgn = -1 if i == 0 else 1
                    along = (dx * ux + dz * uz) * sgn
                    if along > 0.9 * math.hypot(dx, dz):
                        stop[i] = max(stop[i], round(along, 1))
        lo, la = to_ll(*a)
        lob, lb = to_ll(*b)
        print(f'  {ap} {ref}: osm {osm_len:.1f} m, published {length:.1f} m (diff {length - osm_len:+.1f}), '
              f'hdg {h01:.2f}/{(h01 + 180) % 360:.2f}, width {width}, displaced {disp}, stopways {stop}', file=sys.stderr)
        out.append({
            'ref': ref, 'ids': [d1, d2], 'width': width, 'length': round(length, 2),
            'ends': [
                {'id': d1, 'lat': round(la, 7), 'lon': round(lo, 7), 'displaced': disp[0], 'stopway': stop[0]},
                {'id': d2, 'lat': round(lb, 7), 'lon': round(lob, 7), 'displaced': disp[1], 'stopway': stop[1]},
            ],
            '_a': a, '_b': b, '_u': (ux, uz),
        })
    return out


def runway_rect(r, extra_len=0.0, extra_w=0.0, stopways=False):
    ax_, az = r['_a']
    bx, bz = r['_b']
    ux, uz = r['_u']
    ea = extra_len + (r['ends'][0]['stopway'] if stopways else 0)
    eb = extra_len + (r['ends'][1]['stopway'] if stopways else 0)
    ax_, az = ax_ - ux * ea, az - uz * ea
    bx, bz = bx + ux * eb, bz + uz * eb
    hw = r['width'] / 2 + extra_w
    nx, nz = -uz, ux
    return Polygon([(ax_ + nx * hw, az + nz * hw), (bx + nx * hw, bz + nz * hw),
                    (bx - nx * hw, bz - nz * hw), (ax_ - nx * hw, az - nz * hw)])


def polys_of(g):
    if g.is_empty:
        return []
    if g.geom_type == 'Polygon':
        return [g]
    if g.geom_type in ('MultiPolygon', 'GeometryCollection'):
        return [p for p in g.geoms if p.geom_type == 'Polygon']
    return []


def fill_holes(g, max_area=None):
    out = []
    for p in polys_of(g):
        holes = [h for h in p.interiors if max_area is not None and Polygon(h).area > max_area]
        out.append(Polygon(p.exterior, holes))
    return unary_union(out)


def closing(g, r):
    return g.buffer(r, join_style='round').buffer(-r, join_style='round')


def enc_poly(p, digits=1):
    """Polygon -> [outer flat [x,z,...], hole1 flat, ...] (outer CCW in x/z-as-y, holes CW)."""
    p = shapely.geometry.polygon.orient(p, 1.0)
    rings = [p.exterior] + list(p.interiors)
    res = []
    for ring in rings:
        cs = list(ring.coords)[:-1]
        flat = []
        for x, z in cs:
            flat += [round(x, digits), round(z, digits)]
        res.append(flat)
    return res


def enc_line(ls, digits=1):
    flat = []
    for x, z in ls.coords:
        flat += [round(x, digits), round(z, digits)]
    return flat


def build_airport(ap, feats, piers, buildings, cfg):
    print(f'{ap}:', file=sys.stderr)
    runways = build_runways(ap, feats, cfg)
    rw_rects = unary_union([runway_rect(r) for r in runways])
    rw_full = unary_union([runway_rect(r, stopways=True) for r in runways])

    # --- taxiway network -----------------------------------------------------------------------
    taxi_lines = []
    taxi_buf = []
    for f in feats:
        if f['airport'] != ap or f['class'] not in ('taxiway', 'taxilane'):
            continue
        g = f['geometry']
        w = cfg['taxilane_width'] if f['class'] == 'taxilane' else cfg['taxi_width']
        if 'width' in f['tags']:
            try:
                w = max(w, float(f['tags']['width']) + 8)
            except ValueError:
                pass
        if g['type'] == 'LineString':
            ls = LineString(ring_xz(g['coordinates'])).simplify(0.25)
            if ls.length < 1:
                continue
            taxi_lines.append((ls, w, f['tags'].get('ref')))
            taxi_buf.append(ls.buffer(w / 2, cap_style='round', join_style='round', quad_segs=6))
        elif g['type'] == 'Polygon':
            taxi_buf.append(Polygon(ring_xz(g['coordinates'][0])))
    taxi_area = unary_union(taxi_buf)
    taxi_area = closing(taxi_area, 14)  # fillets at junctions

    # --- aprons (+ synthesized terminal ramp) ----------------------------------------------------
    aprons = []
    for f in feats:
        if f['airport'] == ap and f['class'] == 'apron' and f['geometry']['type'] == 'Polygon':
            rings = [ring_xz(r) for r in f['geometry']['coordinates']]
            aprons.append(Polygon(rings[0], rings[1:]).buffer(0))
    apron_area = unary_union(aprons)
    if aprons:
        # the OSM aprons at SFO are the stand areas along each concourse; the ramp between them and
        # the taxilanes is paved too: close the gaps between aprons and the taxi network nearby.
        near = apron_area.buffer(70)
        ramp = closing(unary_union([apron_area, taxi_area.intersection(near)]), 38).intersection(near.buffer(-10))
        ramp = fill_holes(ramp, max_area=25000)
        apron_area = unary_union([apron_area, ramp])
    if cfg['core']:
        lon, lat, rad = cfg['core']
        cx, cz = xz(lon, lat)
        apron_area = apron_area.difference(Point(cx, cz).buffer(rad, quad_segs=24))

    # final non-overlapping sets: runway (+stopways) > apron > taxiway
    apron_area = apron_area.difference(rw_full).buffer(0)
    taxi_area = taxi_area.difference(rw_full).difference(apron_area).buffer(0)
    # drop slivers
    taxi_polys = [p.simplify(0.4) for p in polys_of(taxi_area) if p.area > 60]
    apron_polys = [p.simplify(0.4) for p in polys_of(apron_area) if p.area > 60]

    # --- taxiway centerlines (markings), clipped outside runways ------------------------------
    clip = rw_full.buffer(1.0)
    center_lines = []
    for ls, w, ref in taxi_lines:
        rest = ls.difference(clip)
        for part in (rest.geoms if hasattr(rest, 'geoms') else [rest]):
            if part.geom_type == 'LineString' and part.length > 3:
                center_lines.append(part)

    # --- hold-short positions ---------------------------------------------------------------------
    hold_dist = 76.0 if ap == 'SFO' else 76.0  # 250 ft from runway centerline
    holds = []
    for r in runways:
        zone = runway_rect(r, extra_len=0, extra_w=hold_dist - r['width'] / 2)
        boundary = zone.exterior
        (ax_, az), (ux, uz) = r['_a'], r['_u']
        for ls, w, ref in taxi_lines:
            if not ls.intersects(zone):
                continue
            inter = ls.intersection(boundary)
            pts = [inter] if inter.geom_type == 'Point' else [g for g in getattr(inter, 'geoms', []) if g.geom_type == 'Point']
            for pt in pts:
                # skip crossings that lie on another runway / stopway or in the end zones
                if rw_full.buffer(3).contains(pt):
                    continue
                s = ls.project(pt)
                p_a = ls.interpolate(max(0, s - 2))
                p_b = ls.interpolate(min(ls.length, s + 2))
                tx, tz = p_b.x - p_a.x, p_b.y - p_a.y
                tl = math.hypot(tx, tz)
                if tl < 1e-6:
                    continue
                tx, tz = tx / tl, tz / tl
                # point toward the runway centerline
                t_along = (pt.x - ax_) * ux + (pt.y - az) * uz
                cx_, cz_ = ax_ + ux * t_along, az + uz * t_along
                if (cx_ - pt.x) * tx + (cz_ - pt.y) * tz < 0:
                    tx, tz = -tx, -tz
                # ignore taxiways grazing the zone almost parallel to the runway
                if abs(tx * ux + tz * uz) > 0.8:
                    continue
                if any(math.dist((h['x'], h['z']), (pt.x, pt.y)) < 8 for h in holds):
                    continue
                holds.append({'x': round(pt.x, 1), 'z': round(pt.y, 1), 'dx': round(tx, 4), 'dz': round(tz, 4),
                              'w': round(w - 6, 1), 'rwy': r['ref']})

    # --- gates -> parked aircraft stands ---------------------------------------------------------
    gates = build_gates(ap, feats, buildings, apron_area, taxi_area, rw_full)

    # --- approach light piers ---------------------------------------------------------------------
    ap_box = rw_full.buffer(1500)
    pier_lines = []
    for f in piers:
        g = f['geometry']
        if g['type'] != 'LineString':
            continue
        note = (f['tags'].get('note') or '').lower()
        ls = LineString(ring_xz(g['coordinates']))
        if not ap_box.intersects(ls):
            continue
        near_rwy = ls.distance(rw_full) < 30
        # long piers aligned with a runway axis (e.g. OAK 30 approach lights, untagged)
        aligned = False
        if ls.length > 300:
            h = heading(ls.coords[-1][0] - ls.coords[0][0], ls.coords[-1][1] - ls.coords[0][1])
            for r in runways:
                hr = heading(*r['_u'])
                if min(angdiff(h, hr), angdiff(h, hr + 180)) < 3 and ls.distance(rw_full) < 150:
                    aligned = True
        if 'approach' in note or aligned or (near_rwy and ls.length > 300) or (near_rwy and ls.length < 5):
            pier_lines.append(ls)

    # --- high-mast apron lighting (man_made=mast, tower:type=lighting) ---------------------------------
    masts = []
    for f in feats:
        if f['airport'] == ap and f['class'] == 'lighting' and f['geometry']['type'] == 'Point':
            x, z = xz(*f['geometry']['coordinates'])
            if rw_full.buffer(80).contains(Point(x, z)):
                continue
            masts += [round(x, 1), round(z, 1)]

    # --- flatten zone -----------------------------------------------------------------------------
    paved = unary_union([rw_full, taxi_area, apron_area])
    core_fill = []
    if cfg['core']:
        # the landside terminal core (roads, garages, terminal ring) is flat fill too
        lon, lat, rad = cfg['core']
        cx, cz = xz(lon, lat)
        core_fill.append(Point(cx, cz).buffer(rad + 90, quad_segs=24))
    flat = fill_holes(closing(unary_union([paved.buffer(45)] + core_fill), 110))
    flat_polys = sorted(polys_of(flat), key=lambda p: -p.area)
    flat_poly = flat_polys[0].simplify(12)
    extra_flat = [p.simplify(12) for p in flat_polys[1:] if p.area > 20000]
    print(f'  taxi polys {len(taxi_polys)} ({sum(p.area for p in taxi_polys) / 1e6:.2f} km2), apron polys {len(apron_polys)} '
          f'({sum(p.area for p in apron_polys) / 1e6:.2f} km2), center lines {len(center_lines)}, holds {len(holds)}, '
          f'gates {len(gates)}, piers {len(pier_lines)}, masts {len(masts) // 2}, flatten verts {len(flat_poly.exterior.coords)} + {len(extra_flat)} extra',
          file=sys.stderr)

    return {
        'elevation': cfg['elevation'],
        'runways': [{k: v for k, v in r.items() if not k.startswith('_')} for r in runways],
        'taxiways': [enc_poly(p) for p in taxi_polys],
        'aprons': [enc_poly(p) for p in apron_polys],
        'taxiLines': [enc_line(l) for l in center_lines],
        'holds': holds,
        'gates': gates,
        'piers': [enc_line(l) for l in pier_lines],
        'masts': masts,
        'flatten': [enc_poly(flat_poly)[0]] + [enc_poly(p)[0] for p in extra_flat],
        '_geo': {'paved': paved, 'taxi': taxi_polys, 'apron': apron_polys, 'rw': rw_full, 'flat': [flat_poly] + extra_flat,
                 'lines': center_lines, 'holds': holds, 'gates': gates, 'piers': pier_lines},
    }


def build_gates(ap, feats, buildings, apron_area, taxi_area, rw_full):
    pts = [f for f in feats if f['airport'] == ap and f['class'] == 'airport_gate']
    if not pts or not buildings:
        return []
    bpolys = []
    for b in buildings:
        g = b['geometry']
        rings = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
        for r in rings:
            try:
                bpolys.append(Polygon(ring_xz(r[0])).buffer(0))
            except Exception:
                pass
    tree = shapely.STRtree(bpolys)
    raw = []
    for f in pts:
        x, z = xz(*f['geometry']['coordinates'])
        p = Point(x, z)
        idx = tree.nearest(p)
        bp = bpolys[idx]
        if bp.distance(p) > 25:
            continue
        # outward normal = from nearest point on building boundary toward the gate (or away from centroid)
        q = bp.exterior.interpolate(bp.exterior.project(p))
        nx, nz = p.x - q.x, p.y - q.y
        if math.hypot(nx, nz) < 0.5:
            # gate exactly on the wall: use the edge normal
            s = bp.exterior.project(p)
            a = bp.exterior.interpolate(max(0, s - 2))
            b = bp.exterior.interpolate(s + 2)
            nx, nz = -(b.y - a.y), b.x - a.x
            c = bp.centroid
            if (p.x - c.x) * nx + (p.y - c.y) * nz < 0:
                nx, nz = -nx, -nz
        n = math.hypot(nx, nz)
        nx, nz = nx / n, nz / n
        raw.append({'x': x, 'z': z, 'nx': nx, 'nz': nz, 'ref': f['tags'].get('ref') or f['name']})
    # dedupe (some gates are mapped twice)
    gates = []
    for g in raw:
        if all(math.dist((g['x'], g['z']), (h['x'], h['z'])) > 6 for h in gates):
            gates.append(g)
    # size class from neighbour spacing, then greedy overlap rejection
    sizes = [('wide', 64.0, 61.0), ('narrow', 38.0, 35.0), ('regional', 30.0, 26.0)]  # name, length, span
    placed = []
    import random
    rnd = random.Random(7)
    blds = unary_union(bpolys)
    for g in sorted(gates, key=lambda g: (g['x'], g['z'])):
        others = [math.dist((g['x'], g['z']), (h['x'], h['z'])) for h in gates if h is not g]
        spacing = min(others) if others else 100
        for name, length, span in sizes:
            if name == 'wide' and spacing < 50:
                continue
            nose_off = 7.0
            cx = g['x'] + g['nx'] * (nose_off + length / 2)
            cz = g['z'] + g['nz'] * (nose_off + length / 2)
            hd = heading(-g['nx'], -g['nz'])
            # footprint: fuselage box + wing box
            fx, fz = -g['nx'], -g['nz']  # forward
            rx, rz = -fz, fx
            def rect(cxx, czz, hl, hw):
                return Polygon([(cxx + fx * hl + rx * hw, czz + fz * hl + rz * hw), (cxx + fx * hl - rx * hw, czz + fz * hl - rz * hw),
                                (cxx - fx * hl - rx * hw, czz - fz * hl - rz * hw), (cxx - fx * hl + rx * hw, czz - fz * hl + rz * hw)])
            body = rect(cx, cz, length / 2, 3.0)
            wing = rect(cx + fx * length * 0.02, cz + fz * length * 0.02, length * 0.12, span / 2)
            fp = unary_union([body, wing])
            if fp.intersects(blds) or fp.intersects(rw_full) or any(fp.buffer(2.5).intersects(o['_fp']) for o in placed):
                continue
            if fp.difference(apron_area.buffer(15)).area > fp.area * 0.2:
                continue
            placed.append({'x': round(cx, 1), 'z': round(cz, 1), 'heading': round(hd, 1), 'type': name,
                           'ref': g['ref'], 'occupied': rnd.random() < 0.8, '_fp': fp,
                           'gx': round(g['x'], 1), 'gz': round(g['z'], 1)})
            break
    return [{k: v for k, v in p.items() if not k.startswith('_')} for p in placed]


def plot(data, path):
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    for ap, d in data.items():
        g = d['_geo']
        fig, ax = plt.subplots(figsize=(18, 14))
        for p in g['flat']:
            xs, ys = p.exterior.xy
            ax.plot(xs, ys, 'r-', lw=1)
        for p in g['apron']:
            xs, ys = p.exterior.xy
            ax.fill(xs, ys, color='#c9c3b0')
            for h in p.interiors:
                xs, ys = h.xy
                ax.fill(xs, ys, color='white')
        for p in g['taxi']:
            xs, ys = p.exterior.xy
            ax.fill(xs, ys, color='#707070')
            for h in p.interiors:
                xs, ys = h.xy
                ax.fill(xs, ys, color='white')
        for p in polys_of(g['rw']):
            xs, ys = p.exterior.xy
            ax.fill(xs, ys, color='#303030')
        for l in g['lines']:
            xs, ys = l.xy
            ax.plot(xs, ys, color='#e0b000', lw=0.6)
        for h in g['holds']:
            ax.plot([h['x'] - h['dz'] * 10, h['x'] + h['dz'] * 10], [h['z'] + h['dx'] * 10, h['z'] - h['dx'] * 10], 'r-', lw=2)
        for s in g['gates']:
            r = math.radians(s['heading'])
            fx, fz = math.sin(r), -math.cos(r)
            L = {'wide': 64, 'narrow': 38, 'regional': 30}[s['type']]
            ax.plot([s['x'] - fx * L / 2, s['x'] + fx * L / 2], [s['z'] - fz * L / 2, s['z'] + fz * L / 2],
                    'b-' if s['occupied'] else 'c-', lw=2)
        for l in g['piers']:
            xs, ys = l.xy
            ax.plot(xs, ys, color='orange', lw=2)
        ax.set_aspect(1)
        ax.invert_yaxis()  # z south -> down
        plt.savefig(path.replace('.png', f'-{ap}.png'), dpi=70)
        plt.close(fig)


def main():
    feats, piers, buildings = load()
    data = {}
    for ap, cfg in AIRPORTS.items():
        data[ap] = build_airport(ap, feats, piers, buildings if ap == 'SFO' else [], cfg)
    if '--plot' in sys.argv:
        plot(data, os.path.join(HERE, 'out', 'plot.png'))
    clean = {ap: {k: v for k, v in d.items() if not k.startswith('_')} for ap, d in data.items()}
    js = ['// GENERATED by tools/airport/build_data.py — do not edit by hand.',
          '// Source: Overture Maps Foundation release 2026-09-23.1 (base/infrastructure: aeroway features,',
          '// derived from OpenStreetMap © OpenStreetMap contributors, ODbL). Runway lengths rescaled to',
          '// published FAA values. Coordinates: local meters (x east, z south; see src/core/geo.js),',
          '// polygons/lines as flat [x0, z0, x1, z1, ...] arrays; polygon = [outer, ...holes].',
          '/* eslint-disable */',
          'export const AIRPORT_DATA = ' + json.dumps(clean, separators=(',', ':')) + ';', '']
    with open(OUT_JS, 'w') as fh:
        fh.write('\n'.join(js))
    print(f'wrote {OUT_JS} ({os.path.getsize(OUT_JS) / 1024:.0f} KB)', file=sys.stderr)


if __name__ == '__main__':
    main()
