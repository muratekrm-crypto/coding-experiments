"""Stage 4b: roads + rail (Overture transportation segments) -> data/roads.bin"""
from __future__ import annotations

import json
import math

import numpy as np
import pyarrow.compute as pc
import pyarrow.parquet as pq
import shapely

import codec
from common import CACHE, DATA, INNER, bilinear, fmt_mb, log, write_bytes
from geom import to_local

OUT = DATA / 'roads.bin'
S1 = CACHE / 'stage1'
GRID = {'cellSize': 250.0, 'cols': 144, 'rows': 144, 'minX': INNER['minX'], 'minZ': INNER['minZ']}
MOTORWAY, TRUNK, PRIMARY, SECONDARY, TERTIARY, RESIDENTIAL, SERVICE, UNCLASSIFIED, PATH, TRACK, RAIL, TRAM, PIER, PARKING_AISLE = range(14)
BRIDGE, TUNNEL, ONEWAY, LINK = 1, 2, 4, 8
ROAD_CLASS = {'motorway': MOTORWAY, 'trunk': TRUNK, 'primary': PRIMARY, 'secondary': SECONDARY, 'tertiary': TERTIARY,
              'residential': RESIDENTIAL, 'living_street': RESIDENTIAL, 'service': SERVICE, 'unclassified': UNCLASSIFIED,
              'unknown': UNCLASSIFIED, 'pedestrian': PATH, 'footway': PATH, 'path': PATH, 'cycleway': PATH, 'steps': PATH,
              'bridleway': PATH, 'track': TRACK}
RAIL_CLASS = {'standard_gauge': RAIL, 'narrow_gauge': RAIL, 'subway': RAIL, 'light_rail': TRAM, 'tram': TRAM,
              'funicular': TRAM, 'monorail': RAIL}
WIDTH = {MOTORWAY: 12.0, TRUNK: 11.0, PRIMARY: 13.0, SECONDARY: 11.0, TERTIARY: 9.5, RESIDENTIAL: 8.5, SERVICE: 4.5,
         UNCLASSIFIED: 7.0, PATH: 2.2, TRACK: 3.0, RAIL: 3.2, TRAM: 2.8, PIER: 4.0, PARKING_AISLE: 6.0}
LANES = {MOTORWAY: 3, TRUNK: 3, PRIMARY: 4, SECONDARY: 2, TERTIARY: 2, RESIDENTIAL: 2, SERVICE: 1, UNCLASSIFIED: 2,
         PATH: 1, TRACK: 1, RAIL: 1, TRAM: 1, PIER: 1, PARKING_AISLE: 1}


def cut_line(coords, cum, a, b):
    """Sub-polyline between fractional positions a<b (fractions of total length)."""
    L = cum[-1]
    sa, sb = a * L, b * L
    out = []
    def interp(s):
        i = int(np.clip(np.searchsorted(cum, s) - 1, 0, len(cum) - 2))
        t = (s - cum[i]) / max(cum[i + 1] - cum[i], 1e-9)
        return coords[i] + (coords[i + 1] - coords[i]) * t
    out.append(interp(sa))
    for i in range(len(cum)):
        if sa < cum[i] < sb:
            out.append(coords[i])
    out.append(interp(sb))
    return np.array(out)


def densify(c, step=30.0):
    out = [c[0]]
    for i in range(1, len(c)):
        d = np.hypot(*(c[i] - c[i - 1]))
        k = int(d // step)
        for j in range(1, k + 1):
            t = j / (k + 1)
            out.append(c[i - 1] + (c[i] - c[i - 1]) * t)
        out.append(c[i])
    return np.array(out)


def build(force=False):
    if OUT.exists() and not force:
        log('roads: exists')
        return
    t = pq.read_table(CACHE / 'overture' / 'segment_inner.parquet')
    g = to_local(shapely.from_wkb(t.column('geometry').to_numpy(zero_copy_only=False)))
    sub = t.column('subtype').to_pylist(); cls = t.column('class').to_pylist(); scl = t.column('subclass').to_pylist()
    names = pc.struct_field(t.column('names'), 'primary').to_pylist()
    rflags = t.column('road_flags').to_pylist(); lflags = t.column('rail_flags').to_pylist()
    lvl = t.column('level_rules').to_pylist(); wid = t.column('width_rules').to_pylist()
    th = np.load(S1 / 'terrain_inner.npy')
    feats = json.loads((DATA / 'features.json').read_text()) if (DATA / 'features.json').exists() else {}
    decks = {}
    for k, b in (feats.get('landmarks', {}).get('bridges') or {}).items():
        d = np.array(b['deck'])
        decks[k] = (shapely.LineString(d[:, [0, 2]]), d, b.get('lowerDeckOffset', 0.0))
    pieces = []   # dict(coords, cls, flags, level, width, name)
    for i in range(t.num_rows):
        gi = g[i]
        if gi.geom_type != 'LineString':
            continue
        if sub[i] == 'road':
            if scl[i] in ('sidewalk', 'crosswalk'):
                continue
            c = ROAD_CLASS.get(cls[i], UNCLASSIFIED)
            if cls[i] == 'service' and scl[i] == 'parking_aisle':
                c = PARKING_AISLE
            flags_l = rflags[i]
        elif sub[i] == 'rail':
            c = RAIL_CLASS.get(cls[i])
            if c is None:
                continue
            flags_l = lflags[i]
        else:
            continue
        coords = np.asarray(gi.coords)
        if len(coords) < 2 or gi.length < 1:
            continue
        # breakpoints from linear references
        cuts = {0.0, 1.0}
        for r in (flags_l or []) + (lvl[i] or []):
            if r.get('between'):
                cuts.update(float(x) for x in r['between'])
        cuts = sorted(x for x in cuts if 0 <= x <= 1)
        cum = np.r_[0, np.cumsum(np.hypot(*np.diff(coords, axis=0).T))]
        w0 = None
        for r in (wid[i] or []):
            if r.get('value') and not r.get('between'):
                w0 = float(r['value'])
        for a, b in zip(cuts[:-1], cuts[1:]):
            if b - a < 1e-6 or (b - a) * cum[-1] < 0.5:
                continue
            mid = (a + b) / 2
            fl = 0
            for r in (flags_l or []):
                bt = r.get('between')
                if bt is None or (bt[0] <= mid <= bt[1]):
                    v = r.get('values') or []
                    if 'is_bridge' in v:
                        fl |= BRIDGE
                    if 'is_tunnel' in v:
                        fl |= TUNNEL
                    if 'is_link' in v:
                        fl |= LINK
            level = 0
            for r in (lvl[i] or []):
                bt = r.get('between')
                if bt is None or (bt[0] <= mid <= bt[1]):
                    level = int(r.get('value') or 0)
            if scl[i] == 'link':
                fl |= LINK
            if c in (MOTORWAY,) or (c == TRUNK and fl & LINK):
                fl |= ONEWAY
            pc_ = coords if (a == 0 and b == 1) else cut_line(coords, cum, a, b)
            pieces.append({'c': pc_, 'cls': c, 'flags': fl, 'level': level, 'width': w0 or WIDTH[c], 'name': names[i]})
    log(f'roads: {len(pieces)} pieces from {t.num_rows} segments')
    # ------------------------------------------------ elevations
    ends = {}
    for k, p in enumerate(pieces):
        for e in (0, -1):
            key = (round(p['c'][e][0], 1), round(p['c'][e][1], 1))
            ends.setdefault(key, []).append(k)
    for p in pieces:
        p['c'] = densify(p['c'], 30.0)
        p['t'] = bilinear(th, INNER, p['c'][:, 0], p['c'][:, 1])
        p['y'] = p['t'].copy()
    # bridges: landmark decks
    handled = set()
    for k, p in enumerate(pieces):
        if not (p['flags'] & BRIDGE):
            continue
        for name, (line, d, lower_off) in decks.items():
            mid = shapely.Point(p['c'][len(p['c']) // 2])
            if line.distance(mid) < 45 and line.distance(shapely.Point(p['c'][0])) < 60 and line.distance(shapely.Point(p['c'][-1])) < 60 and p['cls'] in (MOTORWAY, TRUNK, PRIMARY, PATH, SERVICE):
                s = np.array([line.project(shapely.Point(q)) for q in p['c']])
                cum = np.r_[0, np.cumsum(np.hypot(*np.diff(d[:, [0, 2]], axis=0).T))]
                y = np.interp(s, cum, d[:, 1])
                if name == 'bayBridgeWest' and p['level'] < 2 and p['cls'] == MOTORWAY:
                    y = y + lower_off
                p['y'] = y
                p['deck'] = name
                handled.add(k)
                break
    # generic bridges: components of connected bridge pieces
    bridge_ids = [k for k, p in enumerate(pieces) if p['flags'] & BRIDGE and k not in handled]
    parent = {k: k for k in bridge_ids}

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a
    bset = set(bridge_ids)
    for key, ks in ends.items():
        bk = [k for k in ks if k in bset]
        for a in bk[1:]:
            ra, rb = find(a), find(bk[0])
            if ra != rb:
                parent[ra] = rb
    comps = {}
    for k in bridge_ids:
        comps.setdefault(find(k), []).append(k)
    for comp in comps.values():
        # anchors: piece ends touching a non-bridge piece (or dangling)
        anchors = []
        for k in comp:
            for e in (0, -1):
                key = (round(pieces[k]['c'][e][0], 1), round(pieces[k]['c'][e][1], 1))
                others = [o for o in ends.get(key, []) if o not in comp]
                if others or len(ends.get(key, [])) == 1:
                    anchors.append((pieces[k]['c'][e], max(pieces[k]['t'][e], 0.5)))
        lv = max(1, max(pieces[k]['level'] for k in comp))
        clear = 6.0 * lv
        if not anchors:
            for k in comp:
                pieces[k]['y'] = np.maximum(pieces[k]['t'], 0) + clear
            continue
        A = np.array([a[0] for a in anchors]); Ah = np.array([a[1] for a in anchors])
        for k in comp:
            c = pieces[k]['c']
            d = np.hypot(c[:, None, 0] - A[None, :, 0], c[:, None, 1] - A[None, :, 1])
            w = 1.0 / np.maximum(d, 1.0) ** 2
            ylin = (w * Ah[None, :]).sum(1) / w.sum(1)
            dmin = d.min(1)
            ramp = np.clip(dmin / 120.0, 0, 1)
            ramp = ramp * ramp * (3 - 2 * ramp)
            y = np.maximum(ylin, np.maximum(pieces[k]['t'], 0) + clear * ramp)
            if len(y) > 3:
                y = np.convolve(np.pad(y, 2, mode='edge'), np.ones(5) / 5, mode='valid')
            pieces[k]['y'] = y
    # ------------------------------------------------ encode (spatial order)
    cx = np.array([p['c'][:, 0].mean() for p in pieces]); cz = np.array([p['c'][:, 1].mean() for p in pieces])
    cell = (np.clip((cz - GRID['minZ']) // 250, 0, 143) * 144 + np.clip((cx - GRID['minX']) // 250, 0, 143)).astype(np.int64)
    order = np.lexsort((cx, cell))
    keep = [k for k in order if np.abs(pieces[k]['c']).max() < 18500]
    names_l, nd = [], {}
    name_idx = []
    for k in keep:
        nm = pieces[k]['name']
        if nm:
            if nm not in nd:
                nd[nm] = len(names_l)
                names_l.append(nm)
            name_idx.append(nd[nm])
        else:
            name_idx.append(-1)
    P = np.concatenate([pieces[k]['c'] for k in keep])
    Y = np.concatenate([pieces[k]['y'] for k in keep])
    npts = np.array([len(pieces[k]['c']) for k in keep])
    assert npts.max() < 65535
    columns = [
        codec.column('npts', npts, 'uvarint'),
        codec.column('px', P[:, 0], 'dvarint', scale=0.1),
        codec.column('pz', P[:, 1], 'dvarint', scale=0.1),
        codec.column('py', Y, 'dvarint', scale=0.1),
        codec.column('cls', np.array([pieces[k]['cls'] for k in keep], np.uint8)),
        codec.column('width', np.array([pieces[k]['width'] for k in keep]), 'uvarint', scale=0.1),
        codec.column('lanes', np.array([LANES[pieces[k]['cls']] for k in keep], np.uint8)),
        codec.column('flags', np.array([pieces[k]['flags'] for k in keep], np.uint8)),
        codec.column('name', np.array(name_idx), 'varint'),
        codec.column('level', np.array([pieces[k]['level'] for k in keep]), 'varint'),
    ]
    blob = codec.table_file('roads', columns, {'count': len(keep), 'names': names_l, 'grid': GRID})
    write_bytes(OUT, blob)
    nb = sum(1 for k in keep if pieces[k]['flags'] & BRIDGE)
    log(f'roads.bin: {len(keep)} roads, {len(P)} pts, bridges {nb}, names {len(names_l)}, {fmt_mb(len(blob))}')
    for name in decks:
        ys = [pieces[k]['y'].max() for k in keep if pieces[k].get('deck') == name]
        log(f'  deck {name}: {len(ys)} road pieces, max y {max(ys) if ys else 0:.1f}')


def report(res):
    h, chunks = codec.unpack(OUT.read_bytes())
    log(f"  roads: {h['count']} pieces, {len(h['names'])} names, file {fmt_mb(OUT.stat().st_size)}")


if __name__ == '__main__':
    import sys
    build(force='--force' in sys.argv)
