#!/usr/bin/env python3
"""Extract SFO + OAK aeroway features (runways, taxiways, aprons, ...) from Overture Maps.

Only reads parquet footers + the row groups whose bbox statistics intersect the airport
bounding boxes (the Overture files are hundreds of MB each and spatially sorted), so a full
run downloads a few MB.

    python3 tools/airport/extract_overture.py            # -> tools/airport/out/aeroways.json

Needs pyarrow and the HTTPS_PROXY env var (S3 through the agent proxy). Also writes piers.json (approach light piers). Output is a JSON list
of {id, subtype, class, name, surface, ref, geometry: GeoJSON-ish (lon/lat)} used by
tools/airport/build_data.py to bake src/world/airports/sfo-data.js.
"""
import json
import os
import struct
import sys

import pyarrow.fs as pafs
import pyarrow.parquet as pq

RELEASE = 'overturemaps-us-west-2/release/2026-09-23.1/'
THEMES = ['theme=base/type=infrastructure/']

# lon/lat boxes (xmin, ymin, xmax, ymax)
BOXES = {
    'SFO': (-122.405, 37.595, -122.345, 37.640),
    'OAK': (-122.245, 37.695, -122.190, 37.735),
}

OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out')


def s3fs():
    proxy = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
    kw = dict(anonymous=True, region='us-west-2')
    if proxy:
        kw['proxy_options'] = proxy
    return pafs.S3FileSystem(**kw)


def intersects(a, b):
    return not (a[2] < b[0] or a[0] > b[2] or a[3] < b[1] or a[1] > b[3])


def rg_bbox(md, rg_index, colidx):
    rg = md.row_group(rg_index)
    vals = []
    for name in ('bbox.xmin', 'bbox.ymin', 'bbox.xmax', 'bbox.ymax'):
        st = rg.column(colidx[name]).statistics
        if st is None or not st.has_min_max:
            return None
        vals.append(st)
    # conservative bbox of the row group: min of xmin, min of ymin, max of xmax, max of ymax
    return (vals[0].min, vals[1].min, vals[2].max, vals[3].max)


# ---- tiny WKB parser (Point, LineString, Polygon, Multi*) -----------------------------------
def parse_wkb(buf, off=0):
    bo = buf[off]
    e = '<' if bo == 1 else '>'
    (gtype,) = struct.unpack_from(e + 'I', buf, off + 1)
    off += 5
    gtype &= 0xFFFF
    if gtype == 1:
        x, y = struct.unpack_from(e + 'dd', buf, off)
        return {'type': 'Point', 'coordinates': [x, y]}, off + 16
    if gtype == 2:
        (n,) = struct.unpack_from(e + 'I', buf, off)
        off += 4
        pts = [list(struct.unpack_from(e + 'dd', buf, off + 16 * i)) for i in range(n)]
        return {'type': 'LineString', 'coordinates': pts}, off + 16 * n
    if gtype == 3:
        (nr,) = struct.unpack_from(e + 'I', buf, off)
        off += 4
        rings = []
        for _ in range(nr):
            (n,) = struct.unpack_from(e + 'I', buf, off)
            off += 4
            rings.append([list(struct.unpack_from(e + 'dd', buf, off + 16 * i)) for i in range(n)])
            off += 16 * n
        return {'type': 'Polygon', 'coordinates': rings}, off
    if gtype in (4, 5, 6, 7):
        (n,) = struct.unpack_from(e + 'I', buf, off)
        off += 4
        parts = []
        for _ in range(n):
            g, off = parse_wkb(buf, off)
            parts.append(g)
        name = {4: 'MultiPoint', 5: 'MultiLineString', 6: 'MultiPolygon', 7: 'GeometryCollection'}[gtype]
        if gtype == 7:
            return {'type': name, 'geometries': parts}, off
        return {'type': name, 'coordinates': [p['coordinates'] for p in parts]}, off
    raise ValueError(f'unsupported WKB type {gtype}')


def main():
    s3 = s3fs()
    feats = []
    piers = []  # approach-light piers over the bay (man_made=pier)
    fetched_rgs = 0
    for theme in THEMES:
        infos = s3.get_file_info(pafs.FileSelector(RELEASE + theme, recursive=False))
        files = [i.path for i in infos if i.path.endswith('.parquet')]
        print(f'{theme}: {len(files)} files', file=sys.stderr)
        for path in files:
            f = s3.open_input_file(path)
            pf = pq.ParquetFile(f)
            md = pf.metadata
            colidx = {md.schema.column(i).path: i for i in range(len(md.schema))}
            hits = []
            for r in range(md.num_row_groups):
                bb = rg_bbox(md, r, colidx)
                if bb is None:
                    continue
                if any(intersects(bb, box) for box in BOXES.values()):
                    hits.append(r)
            if not hits:
                continue
            print(f'  {path.rsplit("/", 1)[-1]}: row groups {hits}', file=sys.stderr)
            fetched_rgs += len(hits)
            tbl = pf.read_row_groups(
                hits,
                columns=['id', 'geometry', 'subtype', 'class', 'names', 'surface', 'source_tags', 'bbox', 'height'],
            )
            rows = tbl.to_pylist()
            for row in rows:
                bb = row['bbox']
                b = (bb['xmin'], bb['ymin'], bb['xmax'], bb['ymax'])
                airport = next((k for k, box in BOXES.items() if intersects(b, box)), None)
                if not airport:
                    continue
                if row['class'] in ('pier', 'breakwater'):
                    g, _ = parse_wkb(row['geometry'])
                    piers.append({'airport': airport, 'class': row['class'], 'name': (row['names'] or {}).get('primary'),
                                  'tags': dict(row['source_tags'] or []), 'geometry': g})
                    continue
                if row['subtype'] not in ('airport',) and row['class'] not in (
                    'runway', 'taxiway', 'apron', 'helipad', 'stopway', 'airport', 'international_airport',
                    'regional_airport', 'terminal', 'gate', 'navigationaid', 'windsock', 'tower', 'hangar',
                    'airport_gate', 'aerodrome', 'airstrip', 'parking_position', 'holding_position', 'lighting',
                ):
                    continue
                geom, _ = parse_wkb(row['geometry'])
                tags = dict(row['source_tags'] or [])
                feats.append({
                    'airport': airport,
                    'id': row['id'],
                    'subtype': row['subtype'],
                    'class': row['class'],
                    'name': (row['names'] or {}).get('primary'),
                    'surface': row['surface'],
                    'height': row['height'],
                    'tags': tags,
                    'geometry': geom,
                })
    os.makedirs(OUT_DIR, exist_ok=True)
    out = os.path.join(OUT_DIR, 'aeroways.json')
    with open(out, 'w') as fh:
        json.dump(feats, fh)
    with open(os.path.join(OUT_DIR, 'piers.json'), 'w') as fh:
        json.dump(piers, fh)
    by = {}
    for ft in feats:
        k = (ft['airport'], ft['subtype'], ft['class'], ft['geometry']['type'])
        by[k] = by.get(k, 0) + 1
    for k in sorted(by):
        print(k, by[k], file=sys.stderr)
    print(f'{len(feats)} features from {fetched_rgs} row groups -> {out}', file=sys.stderr)


if __name__ == '__main__':
    main()
