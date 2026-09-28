"""Optional tile layers for pack.py: roads, rails, areas (land use / parks / piers / parking / sports), trees, lights,
plus global blobs (road graph). Each reads its stage file from $A2_WORK/stage/ if present."""
import os, json, zlib
import numpy as np, pyarrow.parquet as pq, shapely
from common import *
import pack as P

ROAD_CLASSES = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'service', 'living_street',
                'pedestrian', 'footway', 'cycleway', 'path', 'steps', 'track', 'bridleway', 'unknown']
RAIL_CLASSES = ['standard_gauge', 'light_rail', 'tram', 'subway', 'funicular', 'monorail', 'narrow_gauge', 'unknown']
AREA_CLASSES = ['park', 'grass', 'garden', 'forest', 'scrub', 'pitch', 'track', 'playground', 'golf', 'golf_green', 'golf_bunker',
                'cemetery', 'parking', 'pier', 'marina', 'beach', 'plaza', 'stadium', 'school', 'industrial', 'commercial',
                'residential', 'military', 'construction', 'wetland', 'swimming_pool', 'dog_park', 'farmland', 'bridge', 'railway',
                'water', 'breakwater', 'baseball', 'tennis', 'basketball', 'soccer', 'airport', 'zoo']
TREE_TYPES = ['broadleaf', 'conifer', 'cypress', 'palm', 'eucalyptus', 'shrub']
LIGHT_TYPES = ['street', 'arterial', 'freeway', 'pedestrian', 'osm']
ROAD_FLAGS = {'oneway': 1, 'reverse': 2, 'bridge': 4, 'tunnel': 8, 'link': 16, 'unpaved': 32, 'yHeightFromLidar': 64, 'graph': 128}


def enums():
    return {'roadClass': ROAD_CLASSES, 'railClass': RAIL_CLASSES, 'areaClass': AREA_CLASSES, 'treeType': TREE_TYPES,
            'lightType': LIGHT_TYPES, 'roadFlags': ROAD_FLAGS}


def lidar_note():
    p = f'{WORK}/stage/lidar_note.json'
    return json.load(open(p)) if os.path.exists(p) else None


class Polylines:
    """stage parquet with columns ti, tj, x (list<f64>), z (list<f64>), y (list<f32>), + scalar attrs."""
    def __init__(self, prefix, T, attrs):
        self.prefix = prefix; self.attrs = attrs
        self.ti = T.column('ti').to_numpy(); self.tj = T.column('tj').to_numpy()
        self.x = T.column('x').to_pylist(); self.z = T.column('z').to_pylist(); self.y = T.column('y').to_pylist()
        self.cols = {a: T.column(a).to_numpy(zero_copy_only=False) for a, _ in attrs}
        self.name = T.column('name').to_pylist() if 'name' in T.schema.names else None
        self.by = {}
        for k, key in enumerate(zip(self.ti.tolist(), self.tj.tolist())): self.by.setdefault(key, []).append(k)
    def tile_keys(self): return set(self.by)
    def add_to(self, blob, i, j, x0, z0):
        ks = self.by.get((i, j))
        if not ks: return
        n = len(ks)
        # spatial order (Morton of the first vertex) -> small start deltas
        fx = np.array([self.x[k][0] for k in ks]); fz = np.array([self.z[k][0] for k in ks])
        ks = [ks[q] for q in np.argsort(P.morton(np.clip((fx - x0 + 512) / 4, 0, 65535).astype(np.int64), np.clip((fz - z0 + 512) / 4, 0, 65535).astype(np.int64)))]
        lens = np.array([len(self.x[k]) for k in ks])
        xz = np.column_stack([np.concatenate([self.x[k] for k in ks]), np.concatenate([self.z[k] for k in ks])])
        y = np.concatenate([self.y[k] for k in ks])
        p = self.prefix
        blob.add(p + '.len', lens, np.uint16)
        blob.add_runs(p, xz, lens, x0, z0)
        blob.add(p + '.y', P.qh(y))
        for a, dt in self.attrs:
            blob.add(f'{p}.{a}', self.cols[a][ks], dt)
        if self.name is not None:
            blob.add(p + '.name', np.array([blob.string(self.name[k]) for k in ks], np.uint16))
        blob.counts[p] = n
        if p == 'r':
            seg = np.hypot(np.diff(xz[:, 0]), np.diff(xz[:, 1]))
            brk = np.cumsum(lens)[:-1] - 1
            seg[brk] = 0
            blob.counts['roadMeters'] = float(seg.sum())


class Areas:
    def __init__(self, T):
        self.g = shapely.from_wkb(T.column('geom').to_numpy(zero_copy_only=False))
        self.cls = T.column('cls').to_numpy(); self.y = T.column('y').to_numpy()
        self.ti = T.column('ti').to_numpy(); self.tj = T.column('tj').to_numpy()
        self.by = {}
        for k, key in enumerate(zip(self.ti.tolist(), self.tj.tolist())): self.by.setdefault(key, []).append(k)
    def tile_keys(self): return set(self.by)
    def add_to(self, blob, i, j, x0, z0):
        ks = self.by.get((i, j))
        if not ks: return
        ks = np.array(ks)
        rp = shapely.get_coordinates(shapely.get_exterior_ring(self.g[ks]))
        b = shapely.bounds(self.g[ks])
        ks = ks[np.argsort(P.morton(np.clip((b[:, 0] - x0 + 512) / 4, 0, 65535).astype(np.int64), np.clip((b[:, 1] - z0 + 512) / 4, 0, 65535).astype(np.int64)))]
        c, rlen, rpg = P.ring_arrays(self.g[ks])
        blob.add('a.rings', rpg, np.uint16); blob.add('a.ringLen', rlen, np.uint16)
        blob.add_runs('a', c, rlen, x0, z0)
        blob.add('a.cls', self.cls[ks], np.uint8); blob.add('a.y', P.qh(self.y[ks]))
        blob.counts['areas'] = len(ks)


class Points:
    def __init__(self, prefix, T, attrs, count_key):
        self.prefix = prefix; self.attrs = attrs; self.count_key = count_key
        self.x = T.column('x').to_numpy(); self.z = T.column('z').to_numpy(); self.y = T.column('y').to_numpy()
        self.cols = {a: T.column(a).to_numpy() for a, _ in attrs}
        ti, tj = tile_of(self.x, self.z, 7)
        o = np.lexsort((self.x, self.z, tj, ti))
        self.x, self.z, self.y = self.x[o], self.z[o], self.y[o]
        self.cols = {a: v[o] for a, v in self.cols.items()}
        ti, tj = ti[o], tj[o]
        key = ti * 100000 + tj
        u, st, cnt = np.unique(key, return_index=True, return_counts=True)
        self.by = {(int(k // 100000), int(k % 100000)): (s, c) for k, s, c in zip(u, st, cnt)}
    def tile_keys(self): return set(self.by)
    def add_to(self, blob, i, j, x0, z0):
        if (i, j) not in self.by: return
        s, c = self.by[(i, j)]
        sl = slice(s, s + c)
        # sort by row (z) then x inside the tile for small deltas
        zz = self.z[sl]; xx = self.x[sl]
        o = np.lexsort((xx, np.floor((zz - z0) / 8)))
        p = self.prefix
        blob.add_points(p, np.column_stack([xx[o], zz[o]]), x0, z0)
        blob.add(p + '.y', P.qh(self.y[sl][o]))
        for a, dt in self.attrs:
            blob.add(f'{p}.{a}', self.cols[a][sl][o], dt)
        blob.counts[self.count_key] = int(c)


def load_all():
    out = {}
    T = P.load_optional('roads')
    if T is not None:
        out['roads'] = Polylines('r', T, [('cls', np.uint8), ('flags', np.uint8), ('width', np.uint8), ('lanes', np.uint8), ('layer', np.int8), ('edge', np.int32)])
    T = P.load_optional('rails')
    if T is not None:
        out['rails'] = Polylines('rl', T, [('cls', np.uint8), ('flags', np.uint8), ('layer', np.int8)])
    T = P.load_optional('areas')
    if T is not None: out['areas'] = Areas(T)
    T = P.load_optional('trees')
    if T is not None: out['trees'] = Points('t', T, [('h', np.uint8), ('r', np.uint8), ('type', np.uint8)], 'trees')
    T = P.load_optional('lights')
    if T is not None: out['lights'] = Points('l', T, [('type', np.uint8)], 'lights')
    return out


def global_blobs():
    out = {}
    p = f'{WORK}/stage/roadgraph.bin'
    if os.path.exists(p):
        out['roadGraph'] = zlib.compress(open(p, 'rb').read(), 9)
    return out
