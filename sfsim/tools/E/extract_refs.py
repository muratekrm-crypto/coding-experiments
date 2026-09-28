"""Extract reference geometry for E's hand-built landmarks from Overture (A2's parquet downloads, read-only)
and the USGS 1/3" DEM (A1's downloads) -> models/landmarks/refs.json (local metres, see src/core/geo.js).

usage: python3 tools/E/extract_refs.py            (needs pyarrow, shapely, rasterio)
Contents: bridge axes / tower parts / deck centrelines, landmark footprints + base heights, DEM profiles.
"""
import sys, os, json, math
import numpy as np, pyarrow.parquet as pq, pyarrow.compute as pc
from shapely import wkb
from shapely.geometry import Polygon, LineString
sys.path.insert(0, os.path.dirname(__file__))
from common import ll2xz, REPO, A2_OVERTURE, WORK
from dem import sample_xz

def load(name, bbox, cols, src=A2_OVERTURE):
    t = pq.read_table(f'{src}/{name}.parquet', columns=cols + ['geometry', 'bbox'])
    b = t.column('bbox')
    m = pc.and_(pc.and_(pc.less_equal(pc.struct_field(b, 'xmin'), bbox[2]), pc.greater_equal(pc.struct_field(b, 'xmax'), bbox[0])),
                pc.and_(pc.less_equal(pc.struct_field(b, 'ymin'), bbox[3]), pc.greater_equal(pc.struct_field(b, 'ymax'), bbox[1])))
    return t.filter(m).to_pylist()

def xz_poly(g):
    g = wkb.loads(g) if isinstance(g, (bytes, bytearray)) else g
    if g.geom_type == 'MultiPolygon': g = max(g.geoms, key=lambda p: p.area)
    return [ll2xz(*c) for c in g.exterior.coords][:-1]

def xz_line(g):
    g = wkb.loads(g) if isinstance(g, (bytes, bytearray)) else g
    return [ll2xz(*c) for c in g.coords]

R1 = lambda v: round(float(v), 1)
R2 = lambda v: round(float(v), 2)
def pts(a, r=R1): return [[r(x), r(z)] for x, z in a]

def resample(line, step):
    ls = LineString(line); n = max(2, int(math.ceil(ls.length / step)) + 1)
    return [(p.x, p.y) for p in (ls.interpolate(s) for s in np.linspace(0, ls.length, n))]

def dem_profile(line):
    return [R1(h) if np.isfinite(h) else 0.0 for h in sample_xz(line)]

out = {'version': 1, 'source': 'Overture Maps (ODbL/CDLA) + USGS 3DEP 1/3" DEM', 'gg': {}, 'bay': {}, 'sites': {}, 'bridges': {}}

# ------------------------------------------------------------------ Golden Gate Bridge
bbox = (-122.4845, 37.806, -122.472, 37.8345)
parts = load('building_part', bbox, ['height', 'min_height', 'building_id'])
by = {}
for r in parts: by.setdefault(r['building_id'], []).append(r)
towers = []
for bid, ps in by.items():
    if max(p['height'] or 0 for p in ps) < 200: continue
    allp = np.array([c for p in ps for c in xz_poly(p['geometry'])])
    towers.append((allp.mean(0), ps))
towers.sort(key=lambda t: -t[0][1])            # south (larger z) first
S, N = towers[0][0], towers[1][0]
d = (N - S) / np.linalg.norm(N - S); RT = np.array([-d[1], d[0]])
loc = lambda p, o: (float((np.array(p) - o) @ d), float((np.array(p) - o) @ RT))
tp = []
for p in sorted(towers[0][1], key=lambda p: ((p['min_height'] or 0), p['height'])):
    q = [loc(c, S) for c in xz_poly(p['geometry'])]
    tp.append({'y0': R1(p['min_height'] or 0), 'y1': R1(p['height']), 'poly': [[R2(u), R2(t)] for u, t in q]})
gg = out['gg']
gg['S'] = pts([S], R2)[0]; gg['N'] = pts([N], R2)[0]; gg['span'] = R2(np.linalg.norm(N - S))
gg['heading'] = R2((math.degrees(math.atan2(d[0], -d[1])) + 360) % 360)
gg['towerParts'] = tp
sup = []
for r in load('infrastructure', bbox, ['class']):
    if r['class'] != 'bridge_support': continue
    g = wkb.loads(r['geometry'])
    if g.geom_type != 'LineString': continue
    q = np.array([loc(c, S) for c in xz_line(g)])
    if np.abs(q[:, 1]).max() < 40: sup.append(R1(q[:, 0].mean()))
sup.sort(); gg['pylonsU'] = sup
# carriageways: NB and SB are mapped separately; the deck centre = midpoint between them
cw = {}
for r in load('segment', bbox, ['names', 'subtype']):
    if ((r['names'] or {}).get('primary') or '') != 'Golden Gate Bridge': continue
    line = resample(xz_line(r['geometry']), 5.0)
    q = np.array([loc(c, S) for c in line])
    cw['nb' if q[0, 0] < q[-1, 0] else 'sb'] = line
nb = LineString(cw['nb']); sb = LineString(cw['sb'])
cen = []
for p in cw['nb']:
    o = sb.interpolate(sb.project(__import__('shapely').geometry.Point(p)))
    cen.append(((p[0] + o.x) / 2, (p[1] + o.y) / 2))
cq = np.array([loc(c, S) for c in cen])
gg['carriagewayT'] = [R2(np.median([loc(c, S)[1] for c in cw[k] if 0 < loc(c, S)[0] < 1280])) for k in ('nb', 'sb')]
gg['roadSouth'] = pts([c for c, u in zip(cen, cq[:, 0]) if u < -440][::-1])
gg['roadNorth'] = pts([c for c, u in zip(cen, cq[:, 0]) if u > 1780])
gg['nb'] = pts(cw['nb']); gg['sb'] = pts(cw['sb'])
# ground profile under the axis (u from -900 to 2400, 10 m) at t = 0
us = np.arange(-900, 2401, 10)
gg['demAxis'] = {'u0': -900, 'du': 10, 'h': dem_profile([S + d * u for u in us])}

# ------------------------------------------------------------------ Bay Bridge
bbox = (-122.40, 37.78, -122.29, 37.84)
st = []
for r in load('building', bbox, ['height', 'class', 'names']):
    if r['class'] == 'bridge_structure':
        p = Polygon(xz_poly(r['geometry'])); st.append((r['height'], p))
west = sorted([p for h, p in st if h == 160], key=lambda p: p.centroid.x)
sas = west.pop()                                            # easternmost 160 m structure = SAS tower
anch = [p for h, p in st if h != 160][0]
A = np.array([[p.centroid.x, p.centroid.y] for p in west]); W2 = A[0]
bd = (A[-1] - A[0]) / np.linalg.norm(A[-1] - A[0]); BRT = np.array([-bd[1], bd[0]])
bl = lambda p: (float((np.array(p) - W2) @ bd), float((np.array(p) - W2) @ BRT))
bay = out['bay']
bay['W2'] = pts([W2], R2)[0]; bay['dir'] = [round(float(bd[0]), 6), round(float(bd[1]), 6)]
bay['heading'] = R2((math.degrees(math.atan2(bd[0], -bd[1])) + 360) % 360)
bay['towersU'] = [R1(bl(a)[0]) for a in A]
bay['towerPolys'] = [pts(list(p.exterior.coords)[:-1]) for p in west]
bay['anchorU'] = R1(bl((anch.centroid.x, anch.centroid.y))[0])
bay['anchorPoly'] = pts(list(anch.exterior.coords)[:-1])
bay['sasTower'] = pts([(sas.centroid.x, sas.centroid.y)], R2)[0]
bay['sasTowerPoly'] = pts(list(sas.exterior.coords)[:-1])
sup = []
for r in load('infrastructure', bbox, ['class', 'names']):
    if r['class'] != 'bridge_support': continue
    g = wkb.loads(r['geometry'])
    if g.geom_type not in ('LineString', 'Polygon', 'MultiPolygon'): continue
    cs = xz_line(g) if g.geom_type == 'LineString' else xz_poly(g)
    q = np.array([bl(c) for c in cs])
    if np.abs(q[:, 1]).max() < 40 and -1500 < q[:, 0].mean() < 2700: sup.append(R1(q[:, 0].mean()))
bay['supportsU'] = sorted(sup)
segs = {}
for r in load('segment', bbox, ['id', 'class', 'names', 'level_rules', 'subtype']):
    if r['subtype'] != 'road' or r['class'] != 'motorway': continue
    segs[r['id']] = (xz_line(r['geometry']), r)
def chain(pred):
    ls = [(c, r) for c, r in segs.values() if pred(c, r)]
    return ls
# west span main lines (long segments along the axis)
for c, r in segs.values():
    q = np.array([bl(p) for p in c])
    if LineString(c).length > 2500 and np.abs(q[:, 1]).max() < 30:
        lv = (r['level_rules'] or [{}])[0].get('value')
        key = 'westUpper' if lv == 2 else 'westLower'
        cc = c if q[0, 0] < q[-1, 0] else c[::-1]
        bay[key] = pts(cc)
    if LineString(c).length > 3000 and min(p[0] for p in c) > 1500:
        key = 'eastEB' if c[0][0] < c[-1][0] else 'eastWB'
        bay[key] = pts(resample(c, 20.0))
us = np.arange(-1500, 2951, 10)
bay['demAxis'] = {'u0': -1500, 'du': 10, 'h': dem_profile([W2 + bd * u for u in us])}
for k in ('eastEB', 'eastWB'):
    if k in bay: bay['dem_' + k] = dem_profile([tuple(p) for p in bay[k]])

# ------------------------------------------------------------------ landmark sites (footprints, heights, base DEM)
SITES = {
    'salesforce': 'Salesforce Tower', 'transamerica': 'Transamerica Pyramid', 'coit': 'Coit Tower', 'sutro': 'Sutro Tower',
    'ferry': 'San Francisco Ferry Building', 'cityhall': 'San Francisco City Hall', 'pfa': 'Palace of Fine Arts',
    'fortpoint': 'Fort Point', 'chase': 'Chase Center', 'fremont181': '181 Fremont Tower', 'millennium': 'Millennium Tower',
    'alcatrazLight': 'Alcatraz Island Lighthouse', 'alcatrazWater': 'Water Tower', 'wardens': "Warden's House",
}
bbox = (-122.56, 37.70, -122.35, 37.84)
B = pq.read_table(f'{A2_OVERTURE}/building.parquet', columns=['id', 'names', 'height', 'geometry', 'bbox'])
names = [(n or {}).get('primary') for n in B.column('names').to_pylist()]
for key, nm in SITES.items():
    idx = [i for i, n in enumerate(names) if n == nm]
    if not idx: print('missing', nm); continue
    r = B.slice(idx[0], 1).to_pylist()[0]
    poly = xz_poly(r['geometry']); P = Polygon(poly)
    base = sample_xz([(P.centroid.x, P.centroid.y)] + [tuple(p) for p in poly])
    out['sites'][key] = {'name': nm, 'c': pts([(P.centroid.x, P.centroid.y)], R2)[0], 'h': r['height'], 'poly': pts(poly),
                         'base': R1(np.nanmin(base)), 'baseC': R1(base[0])}
# Alcatraz cellhouse / other island buildings (largest footprints on the island)
isl = []
for r in load('building', (-122.4260, 37.8240, -122.4190, 37.8290), ['names', 'height']):
    P = Polygon(xz_poly(r['geometry']))
    isl.append({'name': (r['names'] or {}).get('primary'), 'h': r['height'], 'c': pts([(P.centroid.x, P.centroid.y)], R2)[0],
                'area': R1(P.area), 'poly': pts(xz_poly(r['geometry'])), 'base': R1(sample_xz([(P.centroid.x, P.centroid.y)])[0])})
out['sites']['alcatrazBuildings'] = sorted(isl, key=lambda b: -b['area'])[:25]

# ------------------------------------------------------------------ San Mateo-Hayward Bridge carriageways
smb = {}
for r in load('segment', (-122.27, 37.57, -122.10, 37.64), ['names', 'subtype', 'class', 'road_flags']):
    nm = (r['names'] or {}).get('primary') or ''
    if r['subtype'] != 'road' or 'San Mateo' not in nm or 'Bridge' not in nm: continue
    line = xz_line(r['geometry'])
    key = 'eb' if line[0][0] < line[-1][0] else 'wb'
    if key in smb and LineString(smb[key]).length > LineString(line).length: continue
    smb[key] = line
for k in list(smb):
    ln = resample(smb[k], 25.0); smb[k] = pts(ln); smb['dem_' + k] = dem_profile(ln)
out['bridges']['sanMateo'] = smb
print('san mateo', {k: len(v) for k, v in smb.items()})

os.makedirs(f'{REPO}/models/landmarks', exist_ok=True)
with open(f'{REPO}/models/landmarks/refs.json', 'w') as f: json.dump(out, f, separators=(',', ':'), allow_nan=False)
print('wrote', f'{REPO}/models/landmarks/refs.json', os.path.getsize(f'{REPO}/models/landmarks/refs.json'), 'bytes')
print('gg', gg['S'], gg['N'], gg['span'], gg['heading'], 'pylons', gg['pylonsU'], 'carriageway t', gg['carriagewayT'], len(gg['roadSouth']), len(gg['roadNorth']))
print('bay', bay['W2'], bay['heading'], bay['towersU'], bay['anchorU'], 'sas', bay['sasTower'], 'supports', bay['supportsU'])
print('keys', list(bay.keys()))
