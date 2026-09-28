"""Parse apt.dat (X-Plane Scenery Gateway, GPL) -> data/airport/ksfo.json (ARCHITECTURE §4.5).
Usage: python3 airport.py [--dem g4|g4_final]
Heights (y) come from WORK/dem/g4_final.npy (flattened) when present, else g4.npy.
"""
import os, sys, gzip, json, math
import numpy as np
from scipy import ndimage as ndi
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

APT = '/home/user/fg/fgdata/Airports/apt.dat.gz'
OUT = f'{REPO}/data/airport/ksfo.json'
FT = 0.3048
G4_X0, G4_RES = -18432.0, 4.0

def read_blocks(icaos):
    blocks, cur = {}, None
    with gzip.open(APT, 'rt', encoding='latin-1') as f:
        for line in f:
            if line[:2] in ('1 ', '16', '17'):
                p = line.split()
                if p[0] in ('1', '16', '17'):
                    cur = p[4] if len(p) > 4 and p[4] in icaos else None
                    if cur: blocks[cur] = []
            if cur and line.split(): blocks[cur].append(line.split())
    return blocks

def ll2xz(lat, lon):
    x, z = lonlat_to_local(float(lon), float(lat))
    return float(x), float(z)

class DEM:
    def __init__(self):
        p = f'{WORK}/dem/g4_final.npy'
        self.g = np.load(p if os.path.exists(p) else f'{WORK}/dem/g4.npy', mmap_mode='r')
    def h(self, x, z):
        c = (x - G4_X0) / G4_RES; r = (z - G4_X0) / G4_RES
        c0, r0 = int(math.floor(c)), int(math.floor(r)); ax, az = c - c0, r - r0
        g = self.g
        return float((g[r0, c0] * (1 - ax) + g[r0, c0 + 1] * ax) * (1 - az) + (g[r0 + 1, c0] * (1 - ax) + g[r0 + 1, c0 + 1] * ax) * az)

def heading(x0, z0, x1, z1):
    return (math.degrees(math.atan2(x1 - x0, -(z1 - z0))) + 360) % 360

def bez(p0, p1, p2, p3=None, n=8):
    t = np.linspace(0, 1, n + 1)[1:, None]
    if p3 is None:
        return ((1 - t) ** 2) * p0 + 2 * (1 - t) * t * p1 + t ** 2 * p2
    return ((1 - t) ** 3) * p0 + 3 * ((1 - t) ** 2) * t * p1 + 3 * (1 - t) * t ** 2 * p2 + t ** 3 * p3

def ring_points(nodes):
    """nodes: list of (pt, ctrl|None). Returns closed polyline (list of xz) with beziers tessellated."""
    out = []
    n = len(nodes)
    for k in range(n):
        (a, ca), (b, cb) = nodes[k], nodes[(k + 1) % n]
        out.append(a)
        seg = np.linalg.norm(b - a)
        m = max(2, min(24, int(seg / 6)))
        if ca is None and cb is None: continue
        if ca is not None and cb is not None:
            pts = bez(a, ca, 2 * b - cb, b, m)
        elif ca is not None:
            pts = bez(a, ca, b, None, m)
        else:
            pts = bez(a, 2 * b - cb, b, None, m)
        out.extend(list(pts[:-1]))
    return [[round(float(p[0]), 2), round(float(p[1]), 2)] for p in out]

def parse_pavements(lines):
    pav = []; cur = None; ring = []
    def close_ring():
        nonlocal ring
        if cur is not None and len(ring) >= 3:
            pts = ring_points(ring)
            if not cur['rings']: cur['rings'].append(pts)
            else: cur['rings'].append(pts)
        ring = []
    for p in lines:
        code = p[0]
        if code == '110':
            close_ring()
            if cur: pav.append(cur)
            cur = {'surface': int(p[1]), 'name': ' '.join(p[4:]), 'rings': []}
        elif code in ('111', '112', '113', '114', '115', '116') and cur is not None:
            x, z = ll2xz(p[1], p[2])
            pt = np.array([x, z]); ctrl = None
            if code in ('112', '114', '116'):
                cx, cz = ll2xz(p[3], p[4]); ctrl = np.array([cx, cz])
            ring.append((pt, ctrl))
            if code in ('113', '114', '115', '116'): close_ring()
        elif code in ('120', '130', '100', '101', '102', '14', '18', '19', '20', '21', '1300', '1301', '1302', '15', '50', '51', '52', '53', '54', '55', '56', '1050', '1051', '1052', '1053', '1054', '1055', '1056'):
            close_ring()
            if cur: pav.append(cur); cur = None
    close_ring()
    if cur: pav.append(cur)
    return pav

def classify(name, surface, ring):
    n = name.lower()
    if surface == 15: return None
    if 'shoulder' in n: return 'shoulder'
    if 'runway' in n or n.startswith('rwy') or ' rwy' in n: return 'runway'
    if any(w in n for w in ('taxiway', 'twy', 'taxi', 'txy', 'tw ')): return 'taxiway'
    if any(w in n for w in ('ramp', 'apron', 'pad', 'park', 'gate', 'boarding', 'terminal', 'cargo', 'hangar', 'ron', 'conc', 'term', 'mx')): return 'apron'
    a = np.array(ring); x, z = a[:, 0], a[:, 1]
    area = 0.5 * abs(np.dot(x, np.roll(z, 1)) - np.dot(z, np.roll(x, 1)))
    per = np.sum(np.hypot(np.diff(np.r_[x, x[0]]), np.diff(np.r_[z, z[0]])))
    return 'taxiway' if area / max(per, 1) < 18 else 'apron'

def parse_airport(lines, dem, full=True):
    hdr = lines[0]
    ap = {'icao': hdr[4], 'name': ' '.join(hdr[5:]), 'elevation': round(float(hdr[1]) * FT, 2)}
    runways = []
    for p in lines:
        if p[0] != '100': continue
        width = float(p[1]); surf = int(p[2]); shoulder = int(p[3])
        ends = []
        for e in (p[8:17], p[17:26]):
            ident, lat, lon, disp, over, mark, appr, tdz, reil = e
            x, z = ll2xz(lat, lon)
            ends.append({'ident': ident, 'lat': float(lat), 'lon': float(lon), 'x': round(x, 2), 'z': round(z, 2), 'displaced': float(disp), 'overrun': float(over),
                         'marking': int(mark), 'approachLights': int(appr), 'tdzLights': int(tdz), 'reil': int(reil)})
        a, b = ends
        L = math.hypot(b['x'] - a['x'], b['z'] - a['z'])
        a['heading'] = round(heading(a['x'], a['z'], b['x'], b['z']), 3); b['heading'] = round(heading(b['x'], b['z'], a['x'], a['z']), 3)
        for e in ends: e['y'] = round(dem.h(e['x'], e['z']), 2) if dem else ap['elevation']
        runways.append({'id': f"{a['ident']}/{b['ident']}", 'width': width, 'length': round(L, 1), 'surface': surf, 'shoulder': shoulder,
                        'smoothness': float(p[4]), 'lights': {'centerline': int(p[5]), 'edge': int(p[6]), 'distanceSigns': int(p[7])}, 'ends': ends})
    ap['runways'] = runways
    pavs = []
    for pv in parse_pavements(lines):
        if not pv['rings']: continue
        t = classify(pv['name'], pv['surface'], pv['rings'][0])
        if t is None: continue
        pavs.append({'type': t, 'surface': pv['surface'], 'name': pv['name'], 'polygon': pv['rings'][0], 'holes': pv['rings'][1:]})
    ap['pavements'] = pavs
    if full:
        for p in lines:
            if p[0] == '14':
                x, z = ll2xz(p[1], p[2]); g = dem.h(x, z) if dem else ap['elevation']
                ap['tower'] = {'x': round(x, 2), 'y': round(g + float(p[3]) * FT, 2), 'z': round(z, 2), 'ground': round(g, 2), 'name': ' '.join(p[5:])}
            elif p[0] == '18':
                x, z = ll2xz(p[1], p[2]); ap['beacon'] = {'x': round(x, 2), 'z': round(z, 2), 'y': round(dem.h(x, z), 2) if dem else 0, 'type': int(p[3])}
        lights = []
        for p in lines:
            if p[0] == '21':
                x, z = ll2xz(p[1], p[2])
                lights.append({'type': int(p[3]), 'x': round(x, 2), 'y': round(dem.h(x, z), 2) if dem else 0, 'z': round(z, 2), 'heading': float(p[4]), 'glideslope': float(p[5]), 'runway': p[6], 'name': ' '.join(p[7:])})
        ap['visualApproachLights'] = lights
    return ap

def main():
    blocks = read_blocks({'KSFO', 'KOAK'})
    dem = DEM()
    sfo = parse_airport(blocks['KSFO'], dem)
    oak = parse_airport(blocks['KOAK'], dem, full=False)
    sfo['others'] = {'KOAK': oak}
    sfo['source'] = 'X-Plane Scenery Gateway apt.dat via FlightGear fgdata (GPL-2.0+); heights from A1 DEM (NAVD88 m)'
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    json.dump(sfo, open(OUT, 'w'), separators=(',', ':'))
    print('KSFO runways', [r['id'] for r in sfo['runways']], 'pavements', len(sfo['pavements']), 'KOAK pav', len(oak['pavements']), os.path.getsize(OUT) / 1e3, 'KB')
    for r in sfo['runways']:
        for e in r['ends']: print(' ', e['ident'], e['x'], e['z'], e['y'], e['heading'], e['displaced'])

if __name__ == '__main__':
    main()
