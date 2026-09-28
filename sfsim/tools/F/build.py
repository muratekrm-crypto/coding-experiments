"""F — SFO airport data: apt.dat (X-Plane Scenery Gateway via FlightGear fgdata, GPL) + Overture gates (ODbL)
-> models/airport/ksfo.json (linear features, lights along lines, signs, windsocks, beacon, startups, stands,
taxi network). Runways/pavements come from A1 (engine.data.airport) at runtime.

Usage: python3 tools/F/build.py
"""
import gzip, json, math, os, re, sys
import numpy as np

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
APT = '/home/user/fg/fgdata/Airports/apt.dat.gz'
OVERTURE = '/home/user/work/A2/overture/infrastructure.parquet'
OUT = os.path.join(REPO, 'models/airport/ksfo.json')

# --- projection: identical to src/core/geo.js
LAT0, LON0 = 37.725, -122.38
_phi = math.radians(LAT0)
MLAT = 111132.92 - 559.82 * math.cos(2 * _phi) + 1.175 * math.cos(4 * _phi) - 0.0023 * math.cos(6 * _phi)
MLON = 111412.84 * math.cos(_phi) - 93.5 * math.cos(3 * _phi) + 0.118 * math.cos(5 * _phi)
def xz(lat, lon): return np.array([(float(lon) - LON0) * MLON, -(float(lat) - LAT0) * MLAT])
def hdg(dx, dz): return (math.degrees(math.atan2(dx, -dz)) + 360) % 360

def read_block(icao):
    rows, cur = [], False
    with gzip.open(APT, 'rt', encoding='latin-1') as f:
        for line in f:
            p = line.split()
            if not p: continue
            if p[0] in ('1', '16', '17'):
                if cur: break
                cur = len(p) > 4 and p[4] == icao
            if cur: rows.append(p)
    return rows

def bez(p0, c0, c1, p1, n):
    t = np.linspace(0, 1, n + 1)[1:-1, None]
    return ((1 - t) ** 3) * p0 + 3 * ((1 - t) ** 2) * t * c0 + 3 * (1 - t) * t ** 2 * c1 + t ** 3 * p1

def chains(rows):
    """Yield (kind, closed, nodes) where nodes = [(pt, ctrl|None, lineType, light)] for 110 (pavement) / 120 (lines)."""
    kind, nodes = None, []
    for p in rows:
        c = p[0]
        if c in ('110', '120', '130'):
            kind, nodes = c, []
            continue
        if c not in ('111', '112', '113', '114', '115', '116') or kind is None: continue
        pt = xz(p[1], p[2]); ctrl = None; rest = p[3:]
        if c in ('112', '114', '116'):
            ctrl = xz(p[3], p[4]); rest = p[5:]
        codes = [int(v) for v in rest if re.fullmatch(r'-?\d+', v)]
        lt = next((v for v in codes if v < 100), 0); li = next((v for v in codes if v >= 100), 0)
        nodes.append((pt, ctrl, lt, li))
        if c in ('113', '114'):
            yield kind, True, nodes; nodes = []
        elif c in ('115', '116'):
            yield kind, False, nodes; nodes = []

def tess_segments(nodes, closed):
    """-> list of (pts[], lineType, light) per original segment (bezier tessellated)."""
    out, n = [], len(nodes)
    m = n if closed else n - 1
    for k in range(m):
        (a, ca, lt, li), (b, cb, _, _) = nodes[k], nodes[(k + 1) % n]
        seg = float(np.linalg.norm(b - a))
        pts = [a]
        if ca is not None or cb is not None:
            c0 = ca if ca is not None else a
            c1 = (2 * b - cb) if cb is not None else b
            steps = max(2, min(32, int(seg / 3)))
            pts += list(bez(a, c0, c1, b, steps))
        pts.append(b)
        out.append((pts, lt, li))
    return out

def merge_runs(segs, idx):
    """Merge consecutive segments with the same attribute (idx 1 = lineType, 2 = light) into polylines."""
    runs, cur, cur_v = [], None, None
    for pts, lt, li in segs:
        v = (lt, li)[idx - 1]
        if v and v == cur_v and cur is not None:
            cur.extend(pts[1:])
        else:
            if cur is not None and cur_v: runs.append((cur_v, cur))
            cur, cur_v = list(pts), v
    if cur is not None and cur_v: runs.append((cur_v, cur))
    return runs

def flat(pts): return [round(float(v), 2) for p in pts for v in p]

# --- signs
def parse_sign(text):
    sides, cur, style = [[], []], 0, 'Y'
    i = 0
    while i < len(text):
        ch = text[i]
        if ch == '{':
            j = text.index('}', i)
            for tok in text[i + 1:j].split(','):
                tok = tok.strip()
                if tok.startswith('@@'): cur = 1
                elif tok.startswith('@'): style = tok[1:2]
                elif tok.startswith('^'): sides[cur].append([style, tok])
                elif tok: sides[cur].append([style, '{' + tok + '}'])
            i = j + 1; continue
        if ch == '@' and text[i:i + 2] == '@@': cur = 1; i += 2; continue
        sides[cur].append([style, ch]); i += 1
    return sides

def main():
    rows = read_block('KSFO')
    lines, light_lines = [], []
    for kind, closed, nodes in chains(rows):
        if len(nodes) < 2: continue
        segs = tess_segments(nodes, closed)
        for lt, pts in merge_runs(segs, 1):
            lines.append({'t': lt, 'e': 1 if kind == '110' else 0, 'pts': flat(pts)})
        for li, pts in merge_runs(segs, 2):
            light_lines.append({'l': li, 'pts': flat(pts)})

    signs, socks, startups, beacon, tower, pav_hdg = [], [], [], None, None, {}
    for p in rows:
        if p[0] == '110' and len(p) > 4:
            pav_hdg[' '.join(p[4:])] = float(p[3])
        if p[0] == '20':
            v = xz(p[1], p[2]); sides = parse_sign(' '.join(p[6:]))
            signs.append({'x': round(float(v[0]), 2), 'z': round(float(v[1]), 2), 'hdg': float(p[3]), 'size': int(p[5]), 'front': sides[0], 'back': sides[1]})
        elif p[0] == '19':
            v = xz(p[1], p[2]); socks.append({'x': round(float(v[0]), 2), 'z': round(float(v[1]), 2), 'lit': int(p[3])})
        elif p[0] == '18':
            v = xz(p[1], p[2]); beacon = {'x': round(float(v[0]), 2), 'z': round(float(v[1]), 2), 'type': int(p[3])}
        elif p[0] == '14':
            v = xz(p[1], p[2]); tower = {'x': round(float(v[0]), 2), 'z': round(float(v[1]), 2), 'heightFt': float(p[3])}
        elif p[0] in ('15', '1300'):
            v = xz(p[1], p[2]); startups.append({'name': ' '.join(p[4:]), 'x': round(float(v[0]), 2), 'z': round(float(v[1]), 2), 'hdg': float(p[3])})

    # --- taxi network from yellow centrelines (types 1, 51, 7, 57)
    CL = {1, 51, 7, 57}
    polys = [np.array(l['pts']).reshape(-1, 2) for l in lines if l['t'] in CL and not l['e']]
    nodes, index, edges = [], {}, set()
    def node(p):
        key = (int(round(p[0] / 3)), int(round(p[1] / 3)))
        for dx in (-1, 0, 1):
            for dz in (-1, 0, 1):
                k = index.get((key[0] + dx, key[1] + dz))
                if k is not None and np.hypot(*(nodes[k] - p)) < 3.0: return k
        nodes.append(np.array(p)); index[key] = len(nodes) - 1; return len(nodes) - 1
    for P in polys:
        # resample to ~20 m along the polyline (keep both ends)
        seg = np.hypot(*(P[1:] - P[:-1]).T); cum = np.concatenate([[0], np.cumsum(seg)]); L = cum[-1]
        n = max(1, int(math.ceil(L / 20)))
        pts = [np.array([np.interp(s, cum, P[:, 0]), np.interp(s, cum, P[:, 1])]) for s in np.linspace(0, L, n + 1)]
        ids = [node(p) for p in pts]
        for a, b in zip(ids[:-1], ids[1:]):
            if a != b: edges.add((min(a, b), max(a, b)))
    # join dangling endpoints to nearby nodes of other lines (<= 12 m)
    deg = np.zeros(len(nodes), int)
    for a, b in edges: deg[a] += 1; deg[b] += 1
    N = np.array(nodes)
    for k in np.where(deg == 1)[0]:
        d = np.hypot(*(N - N[k]).T); d[k] = 1e9
        nb = [a for a, b in edges if b == k] + [b for a, b in edges if a == k]
        for j in nb: d[j] = 1e9
        j = int(np.argmin(d))
        if d[j] < 12: edges.add((min(k, j), max(k, j)))
    taxi = {'nodes': [[round(float(p[0]), 1), round(float(p[1]), 1)] for p in nodes], 'edges': sorted([[int(a), int(b)] for a, b in edges])}

    # --- stands from Overture airport_gate points (OSM aeroway=gate, ODbL) + apt.dat startups
    gates = {}
    try:
        import pyarrow.parquet as pq, shapely.wkb as wkb
        t = pq.read_table(OVERTURE, columns=['geometry', 'class', 'source_tags']).to_pylist()
        for r in t:
            if r['class'] != 'airport_gate': continue
            g = wkb.loads(r['geometry']).centroid
            if not (37.60 < g.y < 37.64 and -122.40 < g.x < -122.35): continue
            tags = dict(r['source_tags'] or [])
            ref = tags.get('ref')
            if not ref: continue
            gates.setdefault(ref, []).append(xz(g.y, g.x))
    except Exception as e:
        print('overture gates unavailable:', e)
    cl_pts = np.concatenate([np.array(l['pts']).reshape(-1, 2) for l in lines if l['t'] in CL and not l['e']])
    ends = []   # (endpoint, unit direction INTO the endpoint) of every centreline polyline, both ends
    for P in polys:
        if len(P) < 2: continue
        for E, Q in ((P[-1], P[::-1]), (P[0], P)):
            seg = np.hypot(*(Q[1:] - Q[:-1]).T); cum = np.concatenate([[0], np.cumsum(seg)])
            back = np.array([np.interp(min(15, cum[-1]), cum, Q[:, 0]), np.interp(min(15, cum[-1]), cum, Q[:, 1])])
            v = E - back; l = np.hypot(*v)
            if l > 3: ends.append((E, v / l))
    stands = []
    for ref, ps in sorted(gates.items()):
        g = np.mean(ps, axis=0)
        wide = ref[0] in 'AG'
        best = None
        for E, u in ends:
            d = np.hypot(*(E - g))
            if d < 32 and np.dot(g - E, u) > 0 and (best is None or d < best[0]): best = (d, E, u)
        if best:
            _, E, u = best; nose = E
        else:
            d = np.hypot(*(cl_pts - g).T); k = int(np.argmin(d)); dist = float(d[k])
            if dist > 200 or dist < 45: continue
            u = (g - cl_pts[k]) / dist; nose = g - u * 7
        L = 64.0 if wide else 38.0
        c = nose - u * (L / 2)
        stands.append({'name': 'Gate ' + ref, 'ref': ref, 'x': round(float(c[0]), 2), 'z': round(float(c[1]), 2),
                       'hdg': round(hdg(u[0], u[1]), 2), 'nx': round(float(nose[0]), 2), 'nz': round(float(nose[1]), 2),
                       'gx': round(float(g[0]), 2), 'gz': round(float(g[1]), 2),
                       'size': 'heavy' if wide else 'medium', 'terminal': ref[0], 'jetway': True, 'leadIn': bool(best)})
    # greedy spacing
    stands.sort(key=lambda s: (s['size'] != 'heavy', s['ref']))
    kept = []
    for s in stands:
        r = 58 if s['size'] == 'heavy' else 37
        if all(math.hypot(s['x'] - o['x'], s['z'] - o['z']) >= max(r, 58 if o['size'] == 'heavy' else 37) for o in kept): kept.append(s)
    for s in startups:
        if s['name'].startswith('Gate'): continue
        kept.append({'name': s['name'], 'ref': s['name'], 'x': s['x'], 'z': s['z'], 'hdg': s['hdg'], 'size': 'medium', 'terminal': 'GA', 'jetway': False})
    kept.sort(key=lambda s: s['ref'])

    out = {'version': 1, 'icao': 'KSFO', 'source': 'apt.dat 1000 (X-Plane Scenery Gateway via FlightGear fgdata, GPL-2.0); gates: Overture Maps / OpenStreetMap (ODbL)',
           'lines': lines, 'lightLines': light_lines, 'signs': signs, 'windsocks': socks, 'beacon': beacon, 'tower': tower,
           'startups': startups, 'stands': kept, 'taxi': taxi, 'pavementHeadings': pav_hdg}
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w') as f: json.dump(out, f, separators=(',', ':'))
    print(f'lines {len(lines)} lightLines {len(light_lines)} signs {len(signs)} socks {len(socks)} stands {len(kept)} '
          f'taxi nodes {len(nodes)} edges {len(edges)} -> {OUT} ({os.path.getsize(OUT) // 1024} KB)')

if __name__ == '__main__':
    main()
