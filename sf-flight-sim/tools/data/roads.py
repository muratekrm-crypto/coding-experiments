"""Road network for the simulator (public/data/roads.bin + roads.json).

Source: Overture Maps transportation/segment (subtype road), release common.OVERTURE_RELEASE.

Selection: motorway, trunk, primary, secondary, tertiary (+ their links) over WORLD_BOUNDS; residential,
living_street and unclassified inside San Francisco; SF service roads (no driveways / parking aisles)
while the byte budget allows. Dropped: under construction, abandoned, indoor.

Segments are split wherever Overture's linear-referenced flags change (is_bridge / is_tunnel / is_link,
level_rules and the one-way access rules), then consecutive pieces with identical attributes are merged
into long polylines and simplified (Douglas-Peucker, 1 m). Coordinates are local meters
(tools/README.md projection).

One-way: Overture 2026-09 encodes directionality as access_restrictions rules
{access_type: 'denied', when: {heading: 'backward'|'forward'}} (no mode, or a motor-vehicle mode, and
no during/using/recognized/vehicle condition). Pieces that are one-way AGAINST their geometry are
reversed, so every one-way polyline in the file runs along the traffic direction (oneway = 1); pieces
are merged with a directed line merge so this is preserved.

Binary format: see write_bin() / src/data/roads.js.
Run:  python3 tools/data/roads.py
"""
from __future__ import annotations

import json
import struct
import sys
import zlib
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import (PUBLIC_DATA, WORLD_BOUNDS, log, overture_read, to_local, write_json)  # noqa: E402

MAGIC = b'SFRD'
VERSION = 1
Q = 0.1                  # m
SIMPLIFY = 1.0           # m
MAX_BYTES = 3_000_000
CLS = {'motorway': 0, 'trunk': 1, 'primary': 2, 'secondary': 3, 'tertiary': 4,
       'residential': 5, 'living_street': 5, 'unclassified': 5, 'service': 6}
CLS_NAMES = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'service']
# estimated lanes on ONE polyline's carriageway (dual carriageways are two polylines in OSM/Overture)
LANES = {0: 3, 1: 2, 2: 2, 3: 2, 4: 2, 5: 2, 6: 1}
COLS = ['id', 'names', 'subtype', 'class', 'subclass', 'road_flags', 'level_rules', 'width_rules', 'routes',
        'access_restrictions', 'geometry']
CAR_MODES = {'motor_vehicle', 'vehicle', 'car', 'motorcar'}


def _between(b):
    return (0.0, 1.0) if b is None else (float(b[0]), float(b[1]))


def oneway_at(rules, tm):
    """Car directionality at linear position tm: 0 two-way, 1 one-way along the geometry, 2 against it."""
    fwd = bwd = False
    for e in (rules or []):
        w = e.get('when') or {}
        h = w.get('heading')
        if not h or e.get('access_type') != 'denied':
            continue
        a, b = _between(e.get('between'))
        if not (a <= tm <= b):
            continue
        modes = set(w.get('mode') or [])
        if modes and not (modes & CAR_MODES):
            continue           # e.g. "no bicycles backwards" on a two-way street
        if w.get('during') or w.get('using') or w.get('recognized') or w.get('vehicle'):
            continue           # conditional (time windows, HOV, destination-only, vehicle size)
        if h == 'backward':
            bwd = True
        elif h == 'forward':
            fwd = True
    return 1 if (bwd and not fwd) else 2 if (fwd and not bwd) else 0


def pieces(flags, levels, widths, access=None):
    """Splits [0,1] at every flag/level/one-way change ->
    list of (t0, t1, bridge, tunnel, link, drop, level, width, oneway)."""
    cuts = {0.0, 1.0}
    for e in (flags or []):
        cuts.update(_between(e['between']))
    for e in (levels or []):
        cuts.update(_between(e['between']))
    for e in (access or []):
        if (e.get('when') or {}).get('heading'):
            cuts.update(_between(e.get('between')))
    cuts = sorted(c for c in cuts if 0.0 <= c <= 1.0)
    out = []
    for t0, t1 in zip(cuts[:-1], cuts[1:]):
        if t1 - t0 < 1e-6:
            continue
        tm = 0.5 * (t0 + t1)
        f = set()
        for e in (flags or []):
            a, b = _between(e['between'])
            if a <= tm <= b:
                f.update(e['values'] or [])
        lv = 0
        for e in (levels or []):
            a, b = _between(e['between'])
            if a <= tm <= b:
                lv = int(e['value'] or 0)
        w = None
        for e in (widths or []):
            a, b = _between(e['between'])
            if a <= tm <= b and e['value']:
                w = float(e['value'])
        drop = bool(f & {'is_under_construction', 'is_abandoned', 'is_indoor'})
        out.append((t0, t1, 'is_bridge' in f, 'is_tunnel' in f, 'is_link' in f, drop, lv, w, oneway_at(access, tm)))
    return out


def load():
    import shapely
    t = overture_read('transportation', 'segment', COLS, threads=12)
    sub = np.array(t.column('subtype').to_pylist(), dtype=object)
    cls = np.array(t.column('class').to_pylist(), dtype=object)
    keep = (sub == 'road') & np.isin(cls, list(CLS))
    t = t.filter(keep)
    log(f'{t.num_rows} road segments of interest')
    g = shapely.from_wkb(t.column('geometry').to_numpy(zero_copy_only=False))

    def f(c):
        x, z = to_local(c[:, 1], c[:, 0])
        return np.column_stack([x, z])
    g = shapely.transform(g, f)
    names = []
    for n, r in zip(t.column('names').to_pylist(), t.column('routes').to_pylist()):
        nm = (n or {}).get('primary') or ''
        if not nm and r:
            refs = [e.get('ref') for e in r if e.get('ref')]
            nm = refs[0] if refs else ''
        names.append(nm)
    return dict(geom=g, cls=np.array(t.column('class').to_pylist(), dtype=object),
                subclass=np.array(t.column('subclass').to_pylist(), dtype=object),
                flags=t.column('road_flags').to_pylist(), levels=t.column('level_rules').to_pylist(),
                widths=t.column('width_rules').to_pylist(), access=t.column('access_restrictions').to_pylist(),
                name=np.array(names, dtype=object))


def sf_polygon():
    from buildings import area_polys
    return area_polys(None)['sf']


def build():
    import shapely
    import shapely.ops
    S = load()
    sf = sf_polygon().buffer(100)
    shapely.prepare(sf)
    wb = WORLD_BOUNDS
    world = shapely.box(wb['minX'], wb['minZ'], wb['maxX'], wb['maxZ'])
    rows = []  # (geom, cls, bridge, tunnel, link, level, lanes, name, priority, oneway)
    n = len(S['geom'])
    in_sf = shapely.intersects(sf, S['geom'])
    for i in range(n):
        c = S['cls'][i]
        code = CLS[c]
        sc = S['subclass'][i]
        if code == 5 and not in_sf[i]:
            continue
        if code == 6 and (not in_sf[i] or sc in ('driveway', 'parking_aisle')):
            continue
        geom = S['geom'][i]
        if geom is None or geom.is_empty:
            continue
        for t0, t1, br, tu, lk, drop, lv, w, ow in pieces(S['flags'][i], S['levels'][i], S['widths'][i],
                                                          S['access'][i]):
            if drop:
                continue
            part = geom if (t0 == 0.0 and t1 == 1.0) else shapely.ops.substring(geom, t0, t1, normalized=True)
            if part.is_empty or part.length < 0.5:
                continue
            if ow == 2:           # one-way against the geometry: store it along the traffic direction
                part = shapely.reverse(part)
                ow = 1
            link = lk or sc == 'link'
            lanes = LANES[code] if not link else 1
            if w and w > 2:
                lanes = int(np.clip(round(w / 3.5), 1, 8))
            prio = 0 if code <= 4 else (1 if code == 5 else 2)
            rows.append((part, code, br, tu, link, int(np.clip(lv, -8, 8)), lanes, S['name'][i], prio, ow))
    log(f'{len(rows)} uniform pieces')
    # merge pieces with identical attributes into long polylines
    groups = {}
    for r in rows:
        groups.setdefault(r[1:], []).append(r[0])
    lines = []
    for key, geoms in groups.items():
        oneway = bool(key[-1])
        # one-way pieces only join head-to-tail (directed merge keeps the traffic direction)
        merged = shapely.line_merge(shapely.MultiLineString([np.asarray(g.coords) for g in geoms]), directed=oneway)
        for p in getattr(merged, 'geoms', [merged]):
            clipped = p if world.contains(p) else shapely.intersection(p, world)
            for q in getattr(clipped, 'geoms', [clipped]):
                if q.geom_type != 'LineString' or q.length < 1.0:
                    continue
                if oneway and q is not p and p.project(shapely.Point(q.coords[0])) > p.project(shapely.Point(q.coords[-1])):
                    q = shapely.reverse(q)   # clipping may flip a line; keep the traffic direction
                q = shapely.simplify(q, SIMPLIFY, preserve_topology=False)
                lines.append((np.asarray(q.coords), key))
    log(f'{len(lines)} merged polylines, {sum(len(l[0]) for l in lines)} vertices')
    return lines


def split_long_edges(c, max_len=3000.0):
    """Inserts vertices so that no edge exceeds max_len (keeps i16 0.1 m deltas in range)."""
    out = [c[0]]
    for a, b in zip(c[:-1], c[1:]):
        L = float(np.hypot(*(b - a)))
        k = int(np.ceil(L / max_len))
        for j in range(1, k):
            out.append(a + (b - a) * (j / k))
        out.append(b)
    return np.array(out)


def shuffle_bytes(a):
    b = np.ascontiguousarray(a).view(np.uint8).reshape(-1, a.dtype.itemsize)
    return b.T.copy().tobytes()


def unshuffle_bytes(buf, dtype, n):
    dt = np.dtype(dtype)
    b = np.frombuffer(buf, np.uint8, n * dt.itemsize).reshape(dt.itemsize, n)
    return b.T.copy().view(dt).reshape(n)


def write_bin(path, lines):
    """Binary layout (little-endian). Header 32 bytes, uncompressed:
         magic 'SFRD', u32 version, u32 count N, u32 vertexCount V, u32 nameDictCount D,
         u32 rawPayloadBytes, u32 zlibPayloadBytes, u32 flags (1 = zlib)
       Payload (zlib), multi-byte arrays byte-plane shuffled:
         f32[4] bounds minX, maxX, minZ, maxZ
         u8[N]  class (0 motorway, 1 trunk, 2 primary, 3 secondary, 4 tertiary, 5 residential, 6 service)
         u8[N]  flags: bit0 bridge, bit1 tunnel, bit2 link, bits3-4 oneway (0 two-way, 1 one-way in
                polyline direction, 2 one-way against it; this pipeline only writes 0/1). Readers that
                predate the one-way bits ignore them, so the layout and version stay 1.
         i8[N]  level (Overture level_rules: 1 = first overpass level, -1 = underground, 0 = ground)
         u8[N]  lanes (estimate, this polyline's carriageway)
         u16[N] vertex count
         u32[N] name index into the dictionary (0xFFFFFFFF = unnamed)
         i32[N] first vertex x, delta-coded from the previous road's first vertex (0.1 m)
         i32[N] first vertex z, delta-coded (0.1 m)
         i16[V-N] x steps between consecutive vertices (0.1 m)
         i16[V-N] z steps
         u32 L, then L bytes UTF-8 JSON array of D names
    """
    N = len(lines)
    q = [np.round(split_long_edges(c) / Q).astype(np.int64) for c, _ in lines]
    length = np.array([len(c) for c in q], np.uint16)
    assert all(len(c) < 65535 for c in q)
    first = np.array([c[0] for c in q])
    fx = np.diff(first[:, 0], prepend=0).astype(np.int32)
    fz = np.diff(first[:, 1], prepend=0).astype(np.int32)
    steps = np.concatenate([np.diff(c, axis=0) for c in q])
    assert np.abs(steps).max() < 32767
    allv = np.concatenate(q) * Q
    bounds = np.array([allv[:, 0].min(), allv[:, 0].max(), allv[:, 1].min(), allv[:, 1].max()], np.float32)
    cls = np.array([k[0] for _, k in lines], np.uint8)
    flags = np.array([(1 if k[1] else 0) | (2 if k[2] else 0) | (4 if k[3] else 0) | ((k[8] & 3) << 3)
                      for _, k in lines], np.uint8)
    level = np.array([k[4] for _, k in lines], np.int8)
    lanes = np.array([k[5] for _, k in lines], np.uint8)
    dict_names = sorted({k[6] for _, k in lines if k[6]})
    di = {n: i for i, n in enumerate(dict_names)}
    name = np.array([di.get(k[6], 0xFFFFFFFF) for _, k in lines], np.uint32)
    nj = json.dumps(dict_names, ensure_ascii=False).encode()
    raw = b''.join([bounds.tobytes(), cls.tobytes(), flags.tobytes(), level.tobytes(), lanes.tobytes(),
                    shuffle_bytes(length), shuffle_bytes(name), shuffle_bytes(fx), shuffle_bytes(fz),
                    shuffle_bytes(steps[:, 0].astype(np.int16)), shuffle_bytes(steps[:, 1].astype(np.int16)),
                    struct.pack('<I', len(nj)), nj])
    comp = zlib.compress(raw, 9)
    V = int(length.astype(np.int64).sum())
    data = MAGIC + struct.pack('<7I', VERSION, N, V, len(dict_names), len(raw), len(comp), 1) + comp
    Path(path).write_bytes(data)
    return len(data), V


def read_roads_bin(path):
    """Python reader mirroring src/data/roads.js (tests / quick-looks)."""
    data = Path(path).read_bytes()
    assert data[:4] == MAGIC
    version, N, V, D, rawn, compn, fl = struct.unpack('<7I', data[4:32])
    raw = zlib.decompress(data[32:32 + compn])
    o = 0

    def take(dtype, n, shuffled=True):
        nonlocal o
        dt = np.dtype(dtype)
        buf = raw[o:o + dt.itemsize * n]
        o += dt.itemsize * n
        return unshuffle_bytes(buf, dt, n) if shuffled else np.frombuffer(buf, dt, n).copy()
    bounds = take('<f4', 4, False)
    cls = take('u1', N, False)
    flags = take('u1', N, False)
    level = take('i1', N, False)
    lanes = take('u1', N, False)
    length = take('<u2', N)
    name = take('<u4', N)
    fx = np.cumsum(take('<i4', N).astype(np.int64))
    fz = np.cumsum(take('<i4', N).astype(np.int64))
    sx = take('<i2', V - N).astype(np.int64)
    sz = take('<i2', V - N).astype(np.int64)
    L = struct.unpack('<I', raw[o:o + 4])[0]
    names = json.loads(raw[o + 4:o + 4 + L].decode())
    start = np.concatenate([[0], np.cumsum(length.astype(np.int64))[:-1]])
    xs = np.empty(V, np.float64)
    zs = np.empty(V, np.float64)
    k = 0
    for i in range(N):
        n = int(length[i])
        s = int(start[i])
        xs[s] = fx[i]
        zs[s] = fz[i]
        xs[s + 1:s + n] = fx[i] + np.cumsum(sx[k:k + n - 1])
        zs[s + 1:s + n] = fz[i] + np.cumsum(sz[k:k + n - 1])
        k += n - 1
    return dict(count=N, cls=cls, isBridge=(flags & 1) > 0, isTunnel=(flags & 2) > 0, isLink=(flags & 4) > 0,
                oneway=(flags >> 3) & 3,
                level=level, lanes=lanes, start=start.astype(np.uint32), length=length,
                xs=(xs * Q).astype(np.float32), zs=(zs * Q).astype(np.float32),
                names=[names[j] if j != 0xFFFFFFFF else '' for j in name], bounds=bounds)


def main():
    lines = build()
    # budget: drop service roads (then residential) if needed
    for drop_cls in (None, 6, 5):
        cur = [l for l in lines if drop_cls is None or l[1][0] < drop_cls]
        nbytes, V = write_bin(PUBLIC_DATA / 'roads.bin', cur)
        log(f'roads.bin: {len(cur)} polylines, {V} vertices, {nbytes/1e6:.2f} MB (dropped class >= {drop_cls})')
        if nbytes <= MAX_BYTES:
            lines = cur
            break
    cls = np.array([k[0] for _, k in lines])
    lengths = {}
    for c, k in lines:
        lengths[CLS_NAMES[k[0]]] = lengths.get(CLS_NAMES[k[0]], 0) + float(np.sum(np.hypot(*np.diff(c, axis=0).T)))
    stats = {
        'format': 'sf-flight-sim roads v1 (see src/data/roads.js)',
        'count': len(lines), 'vertexCount': int(V), 'bytes': nbytes,
        'classes': {CLS_NAMES[i]: int((cls == i).sum()) for i in range(7)},
        'kilometres': {k: round(v / 1000, 1) for k, v in lengths.items()},
        'bridges': int(sum(1 for _, k in lines if k[1])), 'tunnels': int(sum(1 for _, k in lines if k[2])),
        'links': int(sum(1 for _, k in lines if k[3])),
        'oneway': int(sum(1 for _, k in lines if k[8])),
        'classCodes': {n: i for i, n in enumerate(CLS_NAMES)},
        'lanes': 'estimated lanes of this polyline carriageway (dual carriageways are two polylines); '
                 'from Overture width_rules when present (width / 3.5 m), else by class',
        'onewayCodes': '0 two-way, 1 one-way along the polyline, 2 one-way against it (not written: one-way '
                       'polylines are stored along the traffic direction)',
        'source': 'Overture Maps Foundation transportation theme release ' + __import__('common').OVERTURE_RELEASE +
                  ' (ODbL; (c) OpenStreetMap contributors)',
    }
    write_json(PUBLIC_DATA / 'roads.json', stats)
    log(json.dumps(stats['classes']), json.dumps(stats['kilometres']))


if __name__ == '__main__':
    main()
