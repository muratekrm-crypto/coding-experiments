"""Stage P: pack the stage layers into data/city/*.pak + data/city/index.json (layouts: docs/agents/A2.md).

  python3 tools/A2/pack.py [--max-pack-mb 7]

Tile blob (zlib-deflated):  'A2T1' | u32 headerBytes | header JSON (utf8, padded to 4) | binary arrays (4-byte aligned)
header = { i, j, counts:{...}, arrays:{ name: [dtype, byteOffset, length] }, strings:[...] }
Coordinate streams ('*.xz' dtype 'vz'): zigzag LEB128 varints in centimetres; each ring/polyline starts relative to
the tile origin (x0 = -65536 + 1024 i, z0 = -65536 + 1024 j) and continues with deltas to the previous vertex.
"""
import os, sys, json, time, zlib, argparse, math
import numpy as np, pyarrow.parquet as pq, shapely
sys.path.insert(0, os.path.dirname(__file__))
from common import *

L = 7; TS = tile_size(L)
OUT = os.path.join(REPO, 'data', 'city')
H_OFF, H_SCALE = -100.0, 0.02      # u16 heights: h = -100 + 0.02 u  (-100 .. 1210.7 m)


def zigzag(v):
    v = np.asarray(v, np.int64)
    return ((v << 1) ^ (v >> 63)).astype(np.uint64)


def varint(u):
    u = np.asarray(u, np.uint64)
    if len(u) == 0: return np.zeros(0, np.uint8)
    nb = np.ones(len(u), np.int64)
    for s in (7, 14, 21, 28, 35, 42):
        nb += (u >= np.uint64(1 << s))
    starts = np.concatenate([[0], np.cumsum(nb)[:-1]])
    out = np.zeros(int(nb.sum()), np.uint8)
    for b in range(int(nb.max())):
        m = nb > b
        byte = ((u[m] >> np.uint64(7 * b)) & np.uint64(0x7f)).astype(np.uint8)
        out[starts[m] + b] = byte | ((nb[m] > b + 1).astype(np.uint8) << 7)
    return out


def encode_xz(xz, run_len, x0, z0):
    """xz (N,2) world metres, run_len: vertices per ring/polyline (each run restarts from the tile origin)."""
    q = np.round((xz - np.array([x0, z0])) * 100.0).astype(np.int64)
    d = q.copy()
    if len(q):
        d[1:] -= q[:-1]
        starts = np.concatenate([[0], np.cumsum(run_len)[:-1]]).astype(np.int64)
        d[starts] = q[starts]
    return varint(zigzag(d.reshape(-1)))


def encode_runs(xz, run_len, x0, z0):
    """Rings / polylines -> (start Int32[2*runs] cm rel. tile origin, byte planes of Int16 cm deltas (x,z interleaved,
    vertices 1..n-1 of every run): [low bytes of all values][high bytes of all values])."""
    q = np.round((np.asarray(xz, np.float64) - np.array([x0, z0])) * 100.0).astype(np.int64)
    run_len = np.asarray(run_len, np.int64)
    starts = np.concatenate([[0], np.cumsum(run_len)[:-1]]).astype(np.int64)
    first = np.zeros(len(q), bool); first[starts[run_len > 0]] = True
    d = np.zeros_like(q); d[1:] = q[1:] - q[:-1]
    d = d[~first].reshape(-1)
    if len(d) and np.abs(d).max() > 32767:
        raise ValueError(f'delta overflow {np.abs(d).max()} cm (segmentize long edges)')
    v = d.astype(np.int16).view(np.uint8).reshape(-1, 2)
    st = q[starts[run_len > 0]]
    ds = st.copy(); ds[1:] -= st[:-1]           # run starts: deltas to the previous run start (first: tile origin)
    return varint(zigzag(ds.reshape(-1))), np.concatenate([v[:, 0], v[:, 1]]) if len(v) else np.zeros(0, np.uint8)


def encode_points_sorted(xz, x0, z0):
    """Point sets (trees, lights): caller sorts; one continuous delta chain from the tile origin."""
    return encode_xz(xz, np.array([len(xz)]), x0, z0)


def qh(h):
    return np.clip(np.round((np.asarray(h, np.float64) - H_OFF) / H_SCALE), 0, 65535).astype(np.uint16)


class Blob:
    def __init__(self, i, j):
        self.i, self.j = i, j; self.arrays = {}; self.counts = {}; self.strings = []; self._sidx = {}; self.types = {}
    def add_runs(self, prefix, xz, run_len, x0, z0):
        st, planes = encode_runs(xz, run_len, x0, z0)
        self.add(prefix + '.start', st, np.uint8); self.types[prefix + '.start'] = 'vz'
        self.add(prefix + '.xz', planes, np.uint8); self.types[prefix + '.xz'] = 'd16'
    def add_points(self, prefix, xz, x0, z0):
        self.add(prefix + '.xz', encode_points_sorted(xz, x0, z0), np.uint8); self.types[prefix + '.xz'] = 'vz'
    def add(self, name, arr, dtype=None):
        a = np.ascontiguousarray(arr if dtype is None else np.asarray(arr).astype(dtype))
        self.arrays[name] = a
    def string(self, s):
        if s is None: return 0xffff
        if s not in self._sidx:
            self._sidx[s] = len(self.strings); self.strings.append(s)
        return self._sidx[s]
    def encode(self):
        DT = {np.dtype('uint8'): 'u8', np.dtype('int8'): 'i8', np.dtype('uint16'): 'u16', np.dtype('int16'): 'i16',
              np.dtype('uint32'): 'u32', np.dtype('int32'): 'i32', np.dtype('float32'): 'f32'}
        meta = {}; parts = []; off = 0
        for k, a in self.arrays.items():
            pad = (-off) % 4
            if pad: parts.append(b'\0' * pad); off += pad
            tname = self.types.get(k) or DT[a.dtype]
            meta[k] = [tname, off, int(a.size)]
            b = a.tobytes(); parts.append(b); off += len(b)
        hdr = json.dumps({'i': int(self.i), 'j': int(self.j), 'counts': self.counts, 'arrays': meta, 'strings': self.strings},
                         separators=(',', ':')).encode()
        hdr += b' ' * ((-len(hdr)) % 4)
        raw = b'A2T1' + np.uint32(len(hdr)).tobytes() + hdr + b''.join(parts)
        return zlib.compress(raw, 9), len(raw)


def ring_arrays(geoms):
    """-> coords (N,2) without closing vertex, ring_len per ring, rings_per_geom."""
    rings, gidx = shapely.get_rings(geoms, return_index=True)
    c, ridx = shapely.get_coordinates(rings, return_index=True)
    cnt = np.bincount(ridx, minlength=len(rings))
    last = np.cumsum(cnt) - 1
    keep = np.ones(len(c), bool); keep[last] = False
    return c[keep], cnt - 1, np.bincount(gidx, minlength=len(geoms))


# ------------------------------------------------------------------ layers
def load_buildings():
    p = f'{WORK}/stage/buildings_lidar.parquet'
    if not os.path.exists(p): p = f'{WORK}/stage/buildings.parquet'
    T = pq.read_table(p)
    d = {k: T.column(k).to_numpy(zero_copy_only=False) for k in T.schema.names if k not in ('geom', 'wall_rgb', 'roof_rgb', 'edge_flags')}
    d['geom'] = shapely.from_wkb(T.column('geom').to_numpy(zero_copy_only=False))
    d['wall_rgb'] = np.array(T.column('wall_rgb').to_pylist(), np.uint8).reshape(-1, 3)
    d['roof_rgb'] = np.array(T.column('roof_rgb').to_pylist(), np.uint8).reshape(-1, 3)
    d['edge_flags'] = T.column('edge_flags').to_pylist()
    d['wall_pal'], d['wall_palette'] = palette(d['wall_rgb'])
    d['roof_pal'], d['roof_palette'] = palette(d['roof_rgb'])
    print('buildings from', os.path.basename(p), len(d['geom']), 'palettes', len(d['wall_palette']), len(d['roof_palette']), flush=True)
    return d


def palette(rgb, n=256):
    """Exact palette if <= n unique colours, else k-means (sRGB) to n entries. -> (index u8, palette list)"""
    u, inv = np.unique(rgb, axis=0, return_inverse=True)
    if len(u) <= n: return inv.reshape(-1).astype(np.uint8), u.tolist()
    import cv2
    data = rgb.astype(np.float32)
    samp = data[np.random.default_rng(1).choice(len(data), min(len(data), 200000), replace=False)]
    _, _, centers = cv2.kmeans(samp, n, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, 0.5), 2, cv2.KMEANS_PP_CENTERS)
    from scipy.spatial import cKDTree
    _, idx = cKDTree(centers).query(data)
    return idx.astype(np.uint8), np.clip(np.round(centers), 0, 255).astype(int).tolist()


def assign_building_tiles(d):
    parent = d['parent']
    cx = d['cx'].astype(np.float64).copy(); cz = d['cz'].astype(np.float64).copy()
    m = parent >= 0
    cx[m] = cx[parent[m]]; cz[m] = cz[parent[m]]    # parts live in their outline's tile
    ti, tj = tile_of(cx, cz, L)
    return ti, tj


def add_buildings(blob, d, sel, x0, z0):
    """sel: indices of the blocks in this tile (any order); sorted here by importance (visual size) desc."""
    g = d['geom'][sel]
    H = (d['top'][sel] - d['ground'][sel]).astype(np.float64)
    imp = np.maximum(H, 1) * np.sqrt(np.maximum(d['area'][sel], 1))
    # outlines first among equals, parts right after: sort by importance of the family head
    parent = d['parent'][sel]
    head_imp = imp.copy()
    pos = {int(s): k for k, s in enumerate(sel)}
    for k, p in enumerate(parent):
        if p >= 0 and int(p) in pos: head_imp[k] = imp[pos[int(p)]] - 1e-3
    lod = np.where((H >= 40) | (imp >= 400), 0, np.where(imp >= 150, 1, np.where(imp >= 60, 2, 3))).astype(np.uint8)
    par = d['parent'][sel]
    for k, p in enumerate(par):     # parts share the LOD class of their outline
        if p >= 0 and int(p) in pos: lod[k] = min(lod[k], lod[pos[int(p)]])
    ccx = np.clip((d['cx'][sel] - x0 + 512) / 8, 0, 65535).astype(np.int64); ccz = np.clip((d['cz'][sel] - z0 + 512) / 8, 0, 65535).astype(np.int64)
    order = np.lexsort((morton(ccx, ccz), lod))
    sel = sel[order]; g = g[order]; lod = lod[order]
    n = len(sel)
    c, rlen, rpg = ring_arrays(g)
    blob.add('b.rings', rpg, np.uint16)
    blob.add('b.ringLen', rlen, np.uint16)
    blob.add_runs('b', c, rlen, x0, z0)
    # per-vertex edge flags (outer ring from stage; holes 0)
    ef = np.zeros(len(c), np.uint8)
    o = 0; ri = 0
    for k in range(n):
        f = d['edge_flags'][sel[k]]
        L0 = rlen[ri]
        if f is not None and len(f) == L0: ef[o:o + L0] = f
        for r in range(rpg[k]):
            o += rlen[ri]; ri += 1
    blob.add('b.edge', ef)
    gr = d['ground'][sel].astype(np.float64)
    blob.add('b.ground', qh(gr))
    rel = lambda v: np.clip(np.round(np.asarray(v, np.float64) / H_SCALE), 0, 65535).astype(np.uint16)
    blob.add('b.base', rel(d['base'][sel] - gr))          # base above ground
    blob.add('b.top', rel(d['top'][sel] - gr))            # roof top above ground
    blob.add('b.eave', rel(d['top'][sel] - d['eave'][sel]))  # roof height (top - eave)
    blob.add('b.cls', d['cls'][sel], np.uint8); blob.add('b.style', d['style'][sel], np.uint8)
    blob.add('b.roof', d['roof'][sel], np.uint8); blob.add('b.levels', d['levels'][sel], np.uint8)
    blob.add('b.flags', d['flags'][sel], np.uint8)
    blob.add('b.lod', lod, np.uint8)
    rd = d['roof_dir'][sel].astype(np.float64)
    skill = d['roof'][sel] == ROOF_SHAPES.index('skillion')
    q = np.where(skill, np.mod(rd, 2 * np.pi) / (2 * np.pi) * 256, np.mod(rd, np.pi) / np.pi * 256)
    blob.add('b.roofDir', np.round(q).astype(np.int64) % 256, np.uint8)
    blob.add('b.wallPal', d['wall_pal'][sel], np.uint8)
    blob.add('b.roofPal', d['roof_pal'][sel], np.uint8)
    # parent index within the tile (-1 none)
    loc = {int(s): k for k, s in enumerate(sel)}
    par = np.array([loc.get(int(p), -1) if p >= 0 else -1 for p in d['parent'][sel]], np.int32)
    if (par >= 0).any(): blob.add('b.parent', par.astype(np.int16) if n < 32767 else par, None)
    # names of notable buildings (sparse)
    nm = d['name'][sel]
    ks = [k for k in range(n) if nm[k] is not None and len(nm[k]) > 0]
    if ks:
        blob.add('b.nameIdx', np.array(ks, np.uint32)); blob.add('b.nameStr', np.array([blob.string(nm[k]) for k in ks], np.uint16))
    blob.counts['buildings'] = n
    blob.counts['buildingVerts'] = int(len(c))


def load_optional(name):
    p = f'{WORK}/stage/{name}.parquet'
    return pq.read_table(p) if os.path.exists(p) else None


def morton(i, j):
    def spread(v):
        v = np.asarray(v, np.uint64) & np.uint64(0xffff)
        v = (v | (v << np.uint64(8))) & np.uint64(0x00FF00FF)
        v = (v | (v << np.uint64(4))) & np.uint64(0x0F0F0F0F)
        v = (v | (v << np.uint64(2))) & np.uint64(0x33333333)
        v = (v | (v << np.uint64(1))) & np.uint64(0x55555555)
        return v
    return spread(i) | (spread(j) << np.uint64(1))


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--max-pack-mb', type=float, default=4.5); a = ap.parse_args()
    t0 = time.time()
    import layers  # roads, rails, areas, trees, lights, graph (optional stage files)
    d = load_buildings()
    bti, btj = assign_building_tiles(d)
    extra = layers.load_all()
    keys = set(zip(bti.tolist(), btj.tolist()))
    for lay in extra.values(): keys |= lay.tile_keys()
    keys = sorted(keys)
    order = np.argsort(morton([k[0] for k in keys], [k[1] for k in keys]))
    keys = [keys[k] for k in order]
    bidx = {}
    for k, (i, j) in enumerate(zip(bti.tolist(), btj.tolist())):
        bidx.setdefault((i, j), []).append(k)
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):
        if f.endswith('.pak'): os.remove(os.path.join(OUT, f))
    packs = []; tiles = []; cur = []; cur_bytes = 0; raw_total = 0
    stats = {'buildings': 0, 'trees': 0, 'roadKm': 0.0, 'lights': 0}
    def flush():
        nonlocal cur, cur_bytes
        if not cur: return
        name = f'city_{len(packs):02d}.pak'
        with open(os.path.join(OUT, name), 'wb') as fh:
            for b in cur: fh.write(b)
        packs.append({'file': f'data/city/{name}', 'bytes': cur_bytes, 'preload': False})
        cur = []; cur_bytes = 0
    maxb = a.max_pack_mb * 1e6
    for (i, j) in keys:
        x0, z0 = tile_origin(i, j, L)
        blob = Blob(i, j)
        sel = np.array(bidx.get((i, j), []), np.int64)
        if len(sel): add_buildings(blob, d, sel, x0, z0)
        for lay in extra.values(): lay.add_to(blob, i, j, x0, z0)
        data, rawlen = blob.encode(); raw_total += rawlen
        if cur_bytes + len(data) > maxb: flush()
        tiles.append([int(i), int(j), len(packs), cur_bytes, len(data), blob.counts.get('buildings', 0), blob.counts.get('trees', 0),
                      round(blob.counts.get('roadMeters', 0) / 1000, 2), blob.counts.get('lights', 0)])
        cur.append(data); cur_bytes += len(data)
        stats['buildings'] += blob.counts.get('buildings', 0); stats['trees'] += blob.counts.get('trees', 0)
        stats['roadKm'] += blob.counts.get('roadMeters', 0) / 1000; stats['lights'] += blob.counts.get('lights', 0)
    flush()
    glob = {}
    gblobs = layers.global_blobs()
    if gblobs:
        name = 'city_global.pak'; off = 0
        with open(os.path.join(OUT, name), 'wb') as fh:
            for k, data in gblobs.items():
                fh.write(data); glob[k] = [len(packs), off, len(data)]; off += len(data)
        packs.append({'file': f'data/city/{name}', 'bytes': off, 'preload': False, 'global': True})
    # preload packs covering the default spawn (SFO) and downtown
    pre = [(-490, 11760)]      # default spawn (SFO 01R); everything else streams on demand
    for (px, pz) in pre:
        pi, pj = tile_of(px, pz, L)
        for t in tiles:
            if t[0] == int(pi) and t[1] == int(pj): packs[t[2]]['preload'] = True
    index = {
        'version': 1, 'format': 'A2T1',
        'grid': {'x0': ROOT_X0, 'z0': ROOT_Z0, 'size': TS, 'level': L},
        'heights': {'offset': H_OFF, 'scale': H_SCALE},
        'enums': {'buildingClass': BUILDING_CLASSES, 'roofShape': ROOF_SHAPES, 'facadeStyle': FACADE_STYLES,
                  'buildingFlags': {'lidar': BF_LIDAR, 'estimated': BF_ESTIMATED, 'part': BF_PART, 'outline': BF_OUTLINE,
                                    'roofFit': BF_ROOF_FIT, 'attached': BF_ATTACHED, 'elevated': BF_ELEVATED, 'mesh': BF_MESH},
                  'wallPalette': d['wall_palette'], 'roofPalette': d['roof_palette'],
                  **layers.enums()},
        'packs': packs,
        'tileFields': ['i', 'j', 'pack', 'offset', 'length', 'buildings', 'trees', 'roadKm', 'lights'],
        'tiles': tiles,
        'global': glob,
        'stats': {k: (round(v, 1) if isinstance(v, float) else v) for k, v in stats.items()},
        'source': {'overture': OVERTURE_RELEASE, 'lidar': layers.lidar_note()},
        'attribution': ['Buildings, roads, land use: Overture Maps Foundation (release ' + OVERTURE_RELEASE + '), '
                        'incl. OpenStreetMap contributors (ODbL 1.0), Esri Community Maps (CC BY 4.0), Microsoft ML Buildings (ODbL)',
                        'Heights, roof shapes, trees: USGS 3DEP LiDAR CA_SanFrancisco_1_B23 (public domain)',
                        'Terrain fallback: AWS Terrain Tiles / USGS 3DEP (public domain)'],
        'generated': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
    }
    with open(os.path.join(OUT, 'index.json'), 'w') as fh:
        json.dump(index, fh, separators=(',', ':'))
    tot = sum(p['bytes'] for p in packs)
    print(f'{len(tiles)} tiles, {len(packs)} packs, {tot/1e6:.2f} MB (raw {raw_total/1e6:.1f} MB), stats {index["stats"]}, {time.time()-t0:.0f}s')


if __name__ == '__main__':
    main()
