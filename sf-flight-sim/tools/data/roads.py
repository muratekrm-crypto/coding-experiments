"""Road network for the sim: public/data/roads.bin + roads.json.

  python3 tools/data/roads.py

Source: Overture Maps transportation/segment (ODbL, OpenStreetMap). Kept: motorway, trunk,
primary, secondary, tertiary everywhere in the world box; residential / living_street /
unclassified and main service roads (no driveways / parking aisles) inside San Francisco. Segments are split where Overture's linearly-referenced flags change (bridge, tunnel,
level, one-way), so every piece has uniform attributes. Coordinates sit on a global 0.25 m grid,
so connected segments share bit-identical end points.

One-way: from Overture access_restrictions — 'denied' when heading 'backward' (for all modes or
motor vehicles) -> 1 (travel only along the polyline); 'denied' heading 'forward' -> 2 (only against).
Lanes: Overture has no lane counts -> per-carriageway counts for the big bridges / freeways
(LANE_OVERRIDES), else width_rules / 3.5 m, else a class/one-way heuristic; two-way totals are even.
"""
from __future__ import annotations

import collections
import os

import numpy as np
import shapely
from shapely.ops import substring

from common import PUBLIC, WORLD, log, to_local, write_json, atomic_save
import overture
from binio import Writer, pack_header, strings_section, varint, zigzag

QUANTUM = 0.25
SIMPLIFY = 0.5
MAX_BYTES = 3_000_000
CLASSES = {'motorway': 0, 'trunk': 1, 'primary': 2, 'secondary': 3, 'tertiary': 4,
           'residential': 5, 'living_street': 5, 'unclassified': 5, 'service': 6}
CLASS_NAMES = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'service']
LOCAL_ONLY = {5, 6}   # classes only kept inside SF / airports
SKIP_SERVICE = {'driveway', 'parking_aisle', 'drive_through', 'emergency_access'}
F_BRIDGE, F_TUNNEL, F_LINK = 1, 2, 4


def _active(rules, f):
    """rules: list of (between or None, value); value of the LAST rule covering fraction f."""
    v = None
    for between, val in rules:
        if between is None or (between[0] <= f <= between[1]):
            v = val
    return v


def _car_mode(when):
    mode = (when or {}).get('mode')
    if when and (when.get('using') or when.get('recognized') or when.get('during') or when.get('vehicle')):
        return False
    return not mode or any(m in ('motor_vehicle', 'car', 'vehicle') for m in mode)


def default_lanes(cls, oneway, link):
    """Lane count when Overture gives no width: per carriageway for one-way roads, the TOTAL of both
    directions (always even) for two-way roads (narrow two-way service alleys: 1)."""
    if link:
        return 1 if oneway else 2
    two = {0: 6, 1: 4, 2: 4, 3: 4, 4: 2, 5: 2, 6: 1}[cls]
    one = {0: 3, 1: 2, 2: 3, 3: 2, 4: 2, 5: 1, 6: 1}[cls]
    return one if oneway else two


def lanes_from_width(width, oneway):
    """Lanes from an Overture width (m): 3.5 m per lane, an even total on two-way roads."""
    if oneway:
        return int(np.clip(round(width / 3.5), 1, 6))
    return int(np.clip(2 * round(width / 7.0), 2, 8))


# Per-carriageway lane counts of the big bridges and freeways (each direction is mapped as its own
# one-way carriageway): (name substring, lat/lon box or None, lanes per direction, bridges only?)
LANE_OVERRIDES = [
    ('Eisenhower', (37.783, 37.830, -122.392, -122.292), 5, False),   # Bay Bridge decks + YBI tunnel
    ('Golden Gate Bridge', None, 3, True),
    ('San Mateo - Hayward Bridge', None, 3, True),
    ('Richmond-San Rafael Bridge', None, 2, True),
    ('Dumbarton Bridge', None, 3, True),
    ('Eastshore Freeway', None, 5, False),    # I-80 Emeryville / Berkeley
    ('Bayshore Freeway', None, 4, False),     # US 101 SF -> peninsula
    ('James Lick Freeway', None, 4, False),   # US 101 in SF
    ('Nimitz Freeway', None, 4, False),       # I-880 Oakland
]


def lane_override(name, cls, oneway, bridge, lat, lon):
    """Lanes per carriageway from LANE_OVERRIDES (one-way motorway pieces only), else None."""
    if not name or cls != 0 or not oneway:
        return None
    for key, box, lanes, bridges_only in LANE_OVERRIDES:
        if key not in name or (bridges_only and not bridge):
            continue
        if box and not (box[0] <= lat <= box[1] and box[2] <= lon <= box[3]):
            continue
        return lanes
    return None


def main():
    cols = ['id', 'geometry', 'subtype', 'class', 'subclass', 'names', 'road_flags', 'level_rules',
            'access_restrictions', 'width_rules']
    t = overture.load('transportation', 'segment', cols)
    log(f'{t.num_rows} segments')
    sub = t['subtype'].to_pylist()
    cls_s = t['class'].to_pylist()
    subc = t['subclass'].to_pylist()
    names = overture.primary_name(t['names'])
    flags = t['road_flags'].to_pylist()
    levels = t['level_rules'].to_pylist()
    access = t['access_restrictions'].to_pylist()
    widths = t['width_rules'].to_pylist()
    g = overture.geoms(t)

    divs = overture.load('divisions', 'division_area', ['id', 'geometry', 'subtype', 'names', 'is_land'])
    sf = [gg for n, s, il, gg in zip(overture.primary_name(divs['names']), divs['subtype'].to_pylist(),
                                     divs['is_land'].to_pylist(), overture.geoms(divs))
          if n == 'San Francisco' and s == 'county' and il][0]
    # residential + service roads only inside SF (airport service roads would cross runways/aprons)
    local_area = shapely.buffer(sf, 0.001)
    shapely.prepare(local_area)
    clip = shapely.box(WORLD.west - 0.003, WORLD.south - 0.003, WORLD.east + 0.003, WORLD.north + 0.003)

    pieces = []  # (local coords array, cls, flags, level, lanes, oneway, name)
    stats = collections.Counter()
    for i in range(len(g)):
        if sub[i] != 'road' or cls_s[i] not in CLASSES:
            continue
        c = CLASSES[cls_s[i]]
        if c == 6 and subc[i] in SKIP_SERVICE:
            continue
        geom = g[i]
        if c in LOCAL_ONLY:
            mid = shapely.line_interpolate_point(geom, 0.5, normalized=True)
            if not local_area.contains(mid):
                continue
        if not clip.contains(geom):
            geom = shapely.intersection(geom, clip)
            if geom.is_empty:
                continue
        fl = flags[i] or []
        lv = levels[i] or []
        ac = access[i] or []
        link = subc[i] == 'link'
        brk = {0.0, 1.0}
        flag_rules = []
        for r in fl:
            b = r.get('between')
            flag_rules.append((b, set(r.get('values') or [])))
            if b:
                brk.update(b)
        level_rules = []
        for r in lv:
            b = r.get('between')
            level_rules.append((b, r.get('value') or 0))
            if b:
                brk.update(b)
        one_rules = []
        for r in ac:
            if r.get('access_type') != 'denied':
                continue
            w = r.get('when') or {}
            hd = w.get('heading')
            if hd not in ('forward', 'backward') or not _car_mode(w):
                continue
            b = r.get('between')
            one_rules.append((b, 1 if hd == 'backward' else 2))
            if b:
                brk.update(b)
        width = None
        for r in widths[i] or []:
            if r.get('between') is None and r.get('value'):
                width = r['value']
        lines = [geom] if geom.geom_type == 'LineString' else list(getattr(geom, 'geoms', []))
        for line in lines:
            if line.geom_type != 'LineString' or line.length == 0:
                continue
            br = sorted(b for b in brk if 0 <= b <= 1)
            # merge tiny ranges (< 1 % of the segment)
            cuts = [br[0]]
            for b in br[1:]:
                if b - cuts[-1] > 0.01:
                    cuts.append(b)
            cuts[-1] = 1.0
            for a0, a1 in zip(cuts[:-1], cuts[1:]):
                part = line if (a0 == 0 and a1 == 1) else substring(line, a0, a1, normalized=True)
                if part.geom_type != 'LineString' or part.length == 0:
                    continue
                fm = (a0 + a1) / 2
                fset = set()
                for b, v in flag_rules:
                    if b is None or b[0] <= fm <= b[1]:
                        fset |= v
                f = (F_BRIDGE if 'is_bridge' in fset else 0) | (F_TUNNEL if 'is_tunnel' in fset else 0) | \
                    (F_LINK if (link or 'is_link' in fset) else 0)
                level = _active(level_rules, fm) or 0
                one = _active(one_rules, fm) or 0
                xy = np.asarray(part.coords)
                link_ = bool(f & F_LINK)
                lanes = None if link_ else lane_override(names[i], c, one, bool(f & F_BRIDGE), *xy.mean(0)[::-1])
                if lanes is None:
                    lanes = lanes_from_width(width, one) if width else default_lanes(c, one, link_)
                    if link_:
                        lanes = min(lanes, 2)
                x, z = to_local(xy[:, 1], xy[:, 0])
                pieces.append((np.stack([x, z], 1), c, f, int(level), lanes, one, names[i]))
                stats[CLASS_NAMES[c]] += 1
    log('pieces', dict(stats))

    # simplify (planar, local meters), quantise, drop degenerate
    out = []
    for xy, c, f, lv, ln, one, nm in pieces:
        ls = shapely.simplify(shapely.linestrings(xy), SIMPLIFY)
        q = np.round(np.asarray(ls.coords) / QUANTUM).astype(np.int64)
        keep = np.ones(len(q), bool)
        keep[1:] = np.any(q[1:] != q[:-1], 1)
        q = q[keep]
        if len(q) < 2:
            continue
        out.append((q, c, f, lv, ln, one, nm))
    # spatial order (Morton on the first vertex, 64 m cells) for locality
    from buildings import morton
    b = WORLD.local
    fx = np.array([o[0][0, 0] for o in out]) * QUANTUM
    fz = np.array([o[0][0, 1] for o in out]) * QUANTUM
    order = np.argsort(morton(((fx - b['minX'] + 2000) / 64).astype(np.int64), ((fz - b['minZ'] + 2000) / 64).astype(np.int64)), kind='stable')
    out = [out[k] for k in order]

    count = len(out)
    lens = np.array([len(o[0]) for o in out], np.int64)
    allq = np.concatenate([o[0] for o in out])
    starts = np.cumsum(lens) - lens
    d = np.diff(allq, axis=0, prepend=np.zeros((1, 2), np.int64))
    firsts = allq[starts]
    d[starts] = np.diff(firsts, axis=0, prepend=np.zeros((1, 2), np.int64))
    coords = varint(zigzag(d.ravel()))
    table = sorted({o[6] for o in out if o[6]})
    tidx = {n: k + 1 for k, n in enumerate(table)}
    cls = np.array([o[1] for o in out], np.uint8)
    fl = np.array([o[2] | (o[5] << 3) for o in out], np.uint8)        # bits 0 bridge, 1 tunnel, 2 link, 3-4 oneway
    level = np.array([o[3] for o in out], np.int8)
    lanes = np.array([o[4] for o in out], np.uint8)
    name_ids = varint([tidx.get(o[6], 0) for o in out])

    w = Writer(64)
    off_cls = w.add(cls.tobytes())
    off_fl = w.add(fl.tobytes())
    off_lv = w.add(level.tobytes())
    off_ln = w.add(lanes.tobytes())
    off_len = w.add(varint(lens))
    off_c = w.add(coords)
    off_nid = w.add(name_ids)
    off_nt = w.add(varint([len(table)]) + strings_section([(k, n) for k, n in enumerate(table)]))
    header = pack_header('4sIIIfIIIIIIII', b'SFRD', 1, count, int(lens.sum()), QUANTUM,
                         off_cls, off_fl, off_lv, off_ln, off_len, off_c, off_nid, off_nt)
    data = w.finish(header)
    log(f'roads.bin: {count} polylines, {lens.sum()} vertices, {len(table)} names, {len(data) / 1e6:.2f} MB')
    assert len(data) <= MAX_BYTES, 'roads.bin over budget'
    atomic_save(os.path.join(PUBLIC, 'roads.bin'), lambda p: open(p, 'wb').write(data))

    one = fl >> 3
    lengths_m = [float(np.sum(np.hypot(*np.diff(o[0] * QUANTUM, axis=0).T))) for o in out]
    km = collections.Counter()
    for o, L in zip(out, lengths_m):
        km[CLASS_NAMES[o[1]]] += L / 1000
    write_json(os.path.join(PUBLIC, 'roads.json'), dict(
        version=1, file='roads.bin', bytes=len(data), count=count, vertices=int(lens.sum()), quantum=QUANTUM,
        classes=CLASS_NAMES, counts={CLASS_NAMES[k]: int((cls == k).sum()) for k in range(7)},
        km={k: round(v, 1) for k, v in km.items()},
        bridges=int((fl & F_BRIDGE).astype(bool).sum()), tunnels=int((fl & F_TUNNEL).astype(bool).sum()),
        links=int((fl & F_LINK).astype(bool).sum()), oneway={'forward': int((one == 1).sum()), 'backward': int((one == 2).sum())},
        names=len(table),
        lanes='lanes of the carriageway (one-way) or of both directions (two-way, even): overrides for the big '
              'bridges/freeways, else width_rules / 3.5 m, else a class heuristic (Overture has no lane counts)',
        source='Overture Maps Foundation, transportation theme, release ' + overture.RELEASE + ' (ODbL, OpenStreetMap)',
        format='see src/data/roads.js',
    ))


if __name__ == '__main__':
    main()
