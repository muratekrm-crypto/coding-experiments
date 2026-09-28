"""Stage R: Overture transportation segments -> per-tile road & rail polylines with heights + global road graph.

  python3 tools/A2/roads.py      -> $A2_WORK/stage/roads.parquet, rails.parquet, roadgraph.bin, road_edges.parquet

Segments are split at connectors (graph edges) and at bridge/tunnel/level boundaries, heights are sampled from the
ground model (LiDAR DTM where available, else Terrarium) and elevated structures get a deck profile (LiDAR DSM where
available, else an abutment-to-abutment ramp model), then pieces are clipped to the 1024 m tile grid.
"""
import os, sys, time, struct
import numpy as np, pyarrow as pa, pyarrow.parquet as pq, shapely
sys.path.insert(0, os.path.dirname(__file__))
from common import *
from layers import ROAD_CLASSES, RAIL_CLASSES, ROAD_FLAGS
import ground as G

RC = {n: i for i, n in enumerate(ROAD_CLASSES)}
RLC = {n: i for i, n in enumerate(RAIL_CLASSES)}
# (lanes two-way, width two-way, lanes one-way, width one-way)
LW = {'motorway': (4, 15.0, 3, 11.5), 'trunk': (4, 14.0, 2, 8.5), 'primary': (4, 15.0, 3, 10.5), 'secondary': (4, 13.0, 2, 8.0),
      'tertiary': (2, 10.5, 2, 7.0), 'residential': (2, 9.5, 1, 6.0), 'unclassified': (2, 8.0, 1, 5.5), 'service': (1, 5.0, 1, 4.0),
      'living_street': (1, 6.0, 1, 5.0), 'pedestrian': (0, 6.0, 0, 6.0), 'footway': (0, 2.0, 0, 2.0), 'cycleway': (0, 2.5, 0, 2.0),
      'path': (0, 2.0, 0, 2.0), 'steps': (0, 2.5, 0, 2.5), 'track': (0, 3.0, 0, 3.0), 'bridleway': (0, 2.0, 0, 2.0), 'unknown': (1, 5.0, 1, 4.0)}
DRIVABLE = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'service', 'living_street'}
GRAPH = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary'}
DROP_SUB = {'sidewalk', 'crosswalk', 'parking_aisle', 'driveway'}
MINOR = {'footway', 'path', 'steps', 'cycleway', 'bridleway', 'track'}


def cumlen(c):
    d = np.hypot(np.diff(c[:, 0]), np.diff(c[:, 1]))
    return np.concatenate([[0], np.cumsum(d)])


def cut(c, s, f0, f1):
    """sub-polyline of c (with cumulative length s) between fractions f0 < f1."""
    L = s[-1]
    a, b = f0 * L, f1 * L
    ia = np.searchsorted(s, a, 'right'); ib = np.searchsorted(s, b, 'left')
    def at(t):
        k = min(max(np.searchsorted(s, t, 'right') - 1, 0), len(s) - 2)
        u = 0 if s[k + 1] == s[k] else (t - s[k]) / (s[k + 1] - s[k])
        return c[k] + (c[k + 1] - c[k]) * u
    pts = [at(a)] + [c[k] for k in range(ia, ib)] + [at(b)]
    out = [pts[0]]
    for p in pts[1:]:
        if np.hypot(*(p - out[-1])) > 0.05: out.append(p)
    if len(out) < 2: out = [pts[0], pts[-1]]
    return np.array(out)


def densify(c, step):
    out = [c[0]]
    for k in range(1, len(c)):
        d = np.hypot(*(c[k] - c[k - 1]))
        n = int(np.ceil(d / step))
        for t in range(1, n): out.append(c[k - 1] + (c[k] - c[k - 1]) * t / n)
        out.append(c[k])
    return np.array(out)


def ranges(rules, key='values'):
    """[(f0, f1, value)] from Overture 'between' rules (None = whole segment)."""
    out = []
    for r in rules or []:
        b = r.get('between') or [0.0, 1.0]
        out.append((float(b[0]), float(b[1]), r.get(key) if key else r))
    return out


def oneway_of(acc):
    fwd_denied = back_denied = False
    for r in acc or []:
        if r.get('access_type') != 'denied': continue
        w = r.get('when') or {}
        h = w.get('heading'); modes = w.get('mode'); using = w.get('using'); veh = w.get('vehicle'); dur = w.get('during')
        if dur or using or veh: continue
        if modes and not any(m in ('motor_vehicle', 'vehicle', 'car') for m in modes): continue
        if h == 'backward': back_denied = True
        elif h == 'forward': fwd_denied = True
    if back_denied and not fwd_denied: return 1
    if fwd_denied and not back_denied: return 2
    return 0


def split_tiles(c, y):
    """Split a 3D polyline at L7 tile borders -> [(ti, tj, c, y)] (each piece inside one tile)."""
    S = tile_size(7)
    pts = [c[0]]; ys = [y[0]]
    for k in range(1, len(c)):
        a, b = c[k - 1], c[k]
        ts = []
        for ax in (0, 1):
            g0 = (a[ax] - ROOT_X0) / S; g1 = (b[ax] - ROOT_X0) / S
            lo, hi = min(g0, g1), max(g0, g1)
            for gl in range(int(np.floor(lo)) + 1, int(np.floor(hi)) + 1):
                if hi - lo > 1e-12: ts.append((gl - g0) / (g1 - g0))
        for t in sorted(ts):
            if 1e-9 < t < 1 - 1e-9:
                pts.append(a + (b - a) * t); ys.append(y[k - 1] + (y[k] - y[k - 1]) * t)
        pts.append(b); ys.append(y[k])
    pts = np.array(pts); ys = np.array(ys)
    mids = (pts[1:] + pts[:-1]) / 2
    ti, tj = tile_of(mids[:, 0], mids[:, 1], 7)
    out = []; s = 0
    for k in range(1, len(mids) + 1):
        if k == len(mids) or ti[k] != ti[s] or tj[k] != tj[s]:
            out.append((int(ti[s]), int(tj[s]), pts[s:k + 1], ys[s:k + 1])); s = k
    return out


def deck_profile(c, gy, level, gmodel):
    """Heights along an elevated piece: LiDAR deck where available, else ramp model between abutments."""
    s = cumlen(c); L = s[-1]
    yl = gmodel.deck(c) if gmodel.has_deck else None
    lin = gy[0] + (gy[-1] - gy[0]) * (s / max(L, 1e-6))
    clr = 6.5 * max(1, level)
    ramp = 0.06 * np.minimum(s, L - s)
    model = np.maximum(lin, np.minimum(gy + clr, lin + ramp))
    if yl is not None:
        ok = np.isfinite(yl) & (yl > gy + 1.0)
        return np.where(ok, yl, model), ok
    return model, np.zeros(len(c), bool)


def main():
    t0 = time.time()
    T = pq.read_table(f'{WORK}/overture/segment.parquet',
                      columns=['id', 'names', 'subtype', 'class', 'subclass', 'connectors', 'road_flags', 'rail_flags', 'level_rules',
                               'width_rules', 'access_restrictions', 'road_surface', 'geometry'])
    geoms = shapely.from_wkb(T.column('geometry').to_numpy(zero_copy_only=False))
    geoms = shapely.transform(geoms, lambda c: np.column_stack(lonlat_to_local(c[:, 0], c[:, 1])))
    sub = T.column('subtype').to_pylist(); cls = T.column('class').to_pylist(); scl = T.column('subclass').to_pylist()
    cons = T.column('connectors').to_pylist(); rflags = T.column('road_flags').to_pylist(); rlflags = T.column('rail_flags').to_pylist()
    lev = T.column('level_rules').to_pylist(); wid = T.column('width_rules').to_pylist(); acc = T.column('access_restrictions').to_pylist()
    surf = T.column('road_surface').to_pylist(); names = [(n or {}).get('primary') for n in T.column('names').to_pylist()]
    gm = G.GroundModel()
    # clip everything to the fetch box; minor paths only inside San Francisco
    bx0, bz1 = lonlat_to_local(FETCH_BBOX[0], FETCH_BBOX[1]); bx1, bz0 = lonlat_to_local(FETCH_BBOX[2], FETCH_BBOX[3])
    geoms = shapely.clip_by_rect(geoms, float(bx0), float(bz0), float(bx1), float(bz1))
    geoms = np.array([shapely.line_merge(g) if shapely.get_type_id(g) == 5 else g for g in geoms])
    bb = shapely.bounds(geoms)
    from zones import in_zone
    insf = in_zone('sf', np.nan_to_num((bb[:, 0] + bb[:, 2]) / 2, nan=1e9), np.nan_to_num((bb[:, 1] + bb[:, 3]) / 2, nan=1e9))
    print('segments', len(geoms), 'ground model', gm.describe(), flush=True)
    roads = {k: [] for k in ('ti', 'tj', 'x', 'z', 'y', 'cls', 'flags', 'width', 'lanes', 'layer', 'edge', 'name')}
    rails = {k: [] for k in ('ti', 'tj', 'x', 'z', 'y', 'cls', 'flags', 'layer')}
    gnodes = {}; gedges = []   # graph
    pieces = []
    nb_lidar = 0
    for k in range(len(geoms)):
        st, cl = sub[k], cls[k]
        if st not in ('road', 'rail') or cl is None: continue
        if st == 'road' and scl[k] in DROP_SUB: continue
        if st == 'road' and cl in MINOR and not insf[k]: continue
        if shapely.get_type_id(geoms[k]) != 1: continue   # empty after clipping, or split into several lines (rare)
        c = shapely.get_coordinates(geoms[k])
        if len(c) < 2: continue
        s = cumlen(c)
        if s[-1] < 0.5: continue
        fl = rflags[k] if st == 'road' else rlflags[k]
        fr = ranges(fl)
        if st == 'rail' and any('is_abandoned' in (v or []) or 'is_disused' in (v or []) for _, _, v in fr): continue
        lr = ranges(lev[k], 'value')
        cuts = {0.0, 1.0}
        for f0, f1, _ in fr + lr: cuts.add(min(max(f0, 0), 1)); cuts.add(min(max(f1, 0), 1))
        cat = []
        for cn in cons[k] or []:
            cuts.add(min(max(float(cn['at']), 0), 1)); cat.append((float(cn['at']), cn['connector_id']))
        cuts = sorted(cuts)
        ow = oneway_of(acc[k]) if st == 'road' else 0
        wr = ranges(wid[k], 'value'); w_given = wr[0][2] if wr else None
        unpaved = any(v == 'unpaved' for _, _, v in ranges(surf[k], 'value')) if surf[k] else False
        link = scl[k] == 'link'
        if st == 'road':
            key = cl if cl in LW else 'unknown'
            ln2, w2, ln1, w1 = LW[key]
            lanes, width = (ln1, w1) if ow else (ln2, w2)
            if link: lanes, width = 1, 5.5
            if w_given: width = float(w_given)
        cat.sort()
        # graph edge ids: interval between consecutive connectors
        edge_of_interval = []
        if st == 'road' and cl in GRAPH and len(cat) >= 2:
            for a in range(len(cat) - 1):
                f0, f1 = cat[a][0], cat[a + 1][0]
                if f1 - f0 < 1e-9: edge_of_interval.append(-1); continue
                ec = cut(c, s, f0, f1)
                eid = len(gedges)
                gedges.append({'a': cat[a][1], 'b': cat[a + 1][1], 'c': ec, 'f0': f0, 'f1': f1, 'seg': k, 'cls': RC[cl],
                               'flags': (1 if ow == 1 else 0) | (2 if ow == 2 else 0) | (16 if link else 0), 'lanes': lanes, 'width': width})
                edge_of_interval.append(eid)
        for a in range(len(cuts) - 1):
            f0, f1 = cuts[a], cuts[a + 1]
            if (f1 - f0) * s[-1] < 0.3: continue
            fm = (f0 + f1) / 2
            vals = set()
            for r0, r1, v in fr:
                if r0 <= fm <= r1: vals |= set(v or [])
            level = 0
            for r0, r1, v in lr:
                if r0 <= fm <= r1 and v is not None: level = int(v)
            bridge = 'is_bridge' in vals; tunnel = 'is_tunnel' in vals or level < 0 and 'is_bridge' not in vals and False
            tunnel = 'is_tunnel' in vals
            pc_ = cut(c, s, f0, f1)
            if bridge or level > 0: pc_ = densify(pc_, 12.0)
            flags = (1 if ow == 1 else 0) | (2 if ow == 2 else 0) | (4 if bridge else 0) | (8 if tunnel else 0) | (16 if link else 0) | (32 if unpaved else 0)
            eid = -1
            if edge_of_interval:
                for q, (ca, _) in enumerate(cat[:-1]):
                    if ca <= fm <= cat[q + 1][0]: eid = edge_of_interval[q]; break
                if eid >= 0:
                    flags |= 128; e = gedges[eid]
                    e['flags'] |= (4 if bridge else 0) | (8 if tunnel else 0)
            pieces.append((k, st, cl, pc_, flags, level, bridge, tunnel, eid, f0, f1, lanes if st == 'road' else 0, width if st == 'road' else 0))
        if k % 20000 == 0: print(' ', k, f'{time.time()-t0:.0f}s', flush=True)
    # ---- heights (batched ground sampling, deck profiles for elevated pieces) ----
    allc = np.concatenate([p[3] for p in pieces])
    gall = gm.ground(allc)
    offs = np.concatenate([[0], np.cumsum([len(p[3]) for p in pieces])])
    print('ground sampled', len(allc), f'{time.time()-t0:.0f}s', flush=True)
    for q, (k, st, cl, pc_, flags, level, bridge, tunnel, eid, f0, f1, lanes, width) in enumerate(pieces):
        gy = gall[offs[q]:offs[q + 1]]
        lidar_ok = False
        if bridge or (level > 0 and not tunnel):
            y, okm = deck_profile(pc_, gy, level, gm); lidar_ok = okm.mean() > 0.5
        elif tunnel:
            y = gy - 8.0
        else:
            y = gy
        if lidar_ok: nb_lidar += 1; flags |= 64
        if eid >= 0: gedges[eid].setdefault('parts', []).append((f0, f1, pc_, y))
        if True:
            for ti, tj, cc, yy in split_tiles(pc_, y):
                if len(cc) > 1 and np.hypot(*np.diff(cc, axis=0).T).max() > 300:
                    s_ = cumlen(cc); cc = densify(cc, 300.0); yy = np.interp(cumlen(cc), s_, yy)
                D = roads if st == 'road' else rails
                D['ti'].append(ti); D['tj'].append(tj); D['x'].append(cc[:, 0].tolist()); D['z'].append(cc[:, 1].tolist()); D['y'].append(yy.astype(np.float32).tolist())
                if st == 'road':
                    D['cls'].append(RC.get(cl, RC['unknown'])); D['flags'].append(flags); D['width'].append(int(min(255, round(width * 4))))
                    D['lanes'].append(lanes); D['layer'].append(max(-128, min(127, level))); D['edge'].append(eid); D['name'].append(names[k])
                else:
                    D['cls'].append(RLC.get(cl, RLC['unknown'])); D['flags'].append(flags & 0x7f); D['layer'].append(max(-128, min(127, level)))
    print('road pieces', len(roads['ti']), 'rail pieces', len(rails['ti']), 'graph edges', len(gedges), 'lidar decks', nb_lidar, f'{time.time()-t0:.0f}s', flush=True)
    os.makedirs(f'{WORK}/stage', exist_ok=True)
    pq.write_table(pa.table({k: pa.array(v) for k, v in roads.items()}), f'{WORK}/stage/roads.parquet')
    pq.write_table(pa.table({k: pa.array(v) for k, v in rails.items()}), f'{WORK}/stage/rails.parquet')
    write_graph(gedges)
    print('done', f'{time.time()-t0:.0f}s')


def write_graph(gedges):
    """Nodes = Overture connectors; edge polyline = concatenated pieces (with deck heights)."""
    nodes = {}; nx = []
    def node(cid, p, y):
        if cid not in nodes:
            nodes[cid] = len(nx); nx.append((p[0], y, p[1]))
        return nodes[cid]
    E = []; pts = []
    for e in gedges:
        parts = sorted(e.get('parts', []), key=lambda t: t[0])
        if not parts: continue
        cc = np.concatenate([p[2] if q == 0 else p[2][1:] for q, p in enumerate(parts)])
        yy = np.concatenate([p[3] if q == 0 else p[3][1:] for q, p in enumerate(parts)])
        a = node(e['a'], cc[0], yy[0]); b = node(e['b'], cc[-1], yy[-1])
        L = float(np.sum(np.hypot(np.diff(cc[:, 0]), np.diff(cc[:, 1]))))
        E.append((a, b, len(pts), e['cls'], e['flags'], e['lanes'], int(min(255, round(e['width'] * 4))), L))
        pts.extend(zip(cc[:, 0], yy, cc[:, 1]))
    import pack as PK
    P3 = np.array(pts, np.float64)
    runs = np.diff(np.array([e[2] for e in E] + [len(pts)]))
    xzv = PK.encode_xz(P3[:, [0, 2]], runs, 0.0, 0.0)
    buf = bytearray(b'A2G2') + struct.pack('<IIII', len(nx), len(E), len(pts), len(xzv))
    buf += np.array(nx, np.float32).tobytes()
    for a, b, ps, c_, f, ln, w, L in E:
        buf += struct.pack('<IIIBBBBf', a, b, ps, c_, f, ln, w, L)
    buf += xzv.tobytes()
    buf += b'\0' * ((-len(buf)) % 2)
    buf += PK.qh(P3[:, 1]).tobytes()
    open(f'{WORK}/stage/roadgraph.bin', 'wb').write(bytes(buf))
    print('graph', len(nx), 'nodes', len(E), 'edges', len(pts), 'pts', len(buf) / 1e6, 'MB')


if __name__ == '__main__':
    main()
