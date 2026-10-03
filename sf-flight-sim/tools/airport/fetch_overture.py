#!/usr/bin/env python3
"""Fetch the Overture Maps features the airport pipeline needs (SFO + OAK only).

Reads ONLY the parquet row groups whose bbox statistics intersect the airport boxes (the files are
huge and spatially sorted), filters rows to the boxes and writes small GeoParquet-ish files to
.cache/airport/ :

    infrastructure.parquet   theme=base/type=infrastructure  (aeroways, gates, masts, ALS piers)
    buildings.parquet        theme=buildings/type=building
    building_parts.parquet   theme=buildings/type=building_part
    land_use.parquet, land.parquet, water.parquet (debug plots only)

Usage:  python3 tools/airport/fetch_overture.py [--force]
Network: HTTPS goes through $HTTPS_PROXY; set AWS_CA_BUNDLE=/root/.ccr/ca-bundle.crt.
"""
import os
import sys

import pyarrow as pa
import pyarrow.compute as pc
import pyarrow.fs as pafs
import pyarrow.parquet as pq

RELEASE = '2026-09-23.1'
BASE = f'overturemaps-us-west-2/release/{RELEASE}/'
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, '.cache', 'airport')

# lon/lat boxes: SFO (incl. the ALS piers in the Bay) and OAK (south + north field)
BOXES = [(-122.474, 37.529, -122.330, 37.660), (-122.260, 37.690, -122.150, 37.763)]

TARGETS = {
    'infrastructure.parquet': 'theme=base/type=infrastructure',
    'buildings.parquet': 'theme=buildings/type=building',
    'building_parts.parquet': 'theme=buildings/type=building_part',
    'land_use.parquet': 'theme=base/type=land_use',
    'land.parquet': 'theme=base/type=land',
    'water.parquet': 'theme=base/type=water',
}


def s3():
    os.environ.setdefault('AWS_CA_BUNDLE', '/root/.ccr/ca-bundle.crt')
    kw = dict(anonymous=True, region='us-west-2')
    if os.environ.get('HTTPS_PROXY'):
        kw['proxy_options'] = os.environ['HTTPS_PROXY']
    return pafs.S3FileSystem(**kw)


def bbox_stats(md, rg):
    """(xmin, ymin, xmax, ymax) of a row group from the bbox.* column statistics, or None."""
    g = md.row_group(rg)
    vals = {}
    for c in range(g.num_columns):
        col = g.column(c)
        name = col.path_in_schema
        if name.startswith('bbox.') and col.statistics is not None and col.statistics.has_min_max:
            key = name.split('.')[1]
            vals[key] = (col.statistics.min, col.statistics.max)
    if not all(k in vals for k in ('xmin', 'ymin', 'xmax', 'ymax')):
        return None
    return vals['xmin'][0], vals['ymin'][0], vals['xmax'][1], vals['ymax'][1]


def intersects(a, b):
    return not (a[2] < b[0] or a[0] > b[2] or a[3] < b[1] or a[1] > b[3])


def fetch(fs, prefix):
    tables = []
    infos = fs.get_file_info(pafs.FileSelector(BASE + prefix))
    for info in infos:
        if not info.path.endswith('.parquet'):
            continue
        f = pq.ParquetFile(info.path, filesystem=fs)
        md = f.metadata
        groups = []
        for rg in range(md.num_row_groups):
            bb = bbox_stats(md, rg)
            if bb is None or any(intersects(bb, box) for box in BOXES):
                groups.append(rg)
        if not groups:
            continue
        print(f'  {info.path.split("/")[-1]}: {len(groups)}/{md.num_row_groups} row groups', flush=True)
        t = f.read_row_groups(groups)
        bb = t.column('bbox')
        mask = None
        for box in BOXES:
            m = pc.and_(
                pc.and_(pc.less_equal(pc.struct_field(bb, 'xmin'), box[2]), pc.greater_equal(pc.struct_field(bb, 'xmax'), box[0])),
                pc.and_(pc.less_equal(pc.struct_field(bb, 'ymin'), box[3]), pc.greater_equal(pc.struct_field(bb, 'ymax'), box[1])),
            )
            mask = m if mask is None else pc.or_(mask, m)
        t = t.filter(mask)
        if t.num_rows:
            tables.append(t)
    return pa.concat_tables(tables, promote_options='default') if tables else None


def main():
    force = '--force' in sys.argv
    os.makedirs(OUT, exist_ok=True)
    fs = s3()
    for name, prefix in TARGETS.items():
        path = os.path.join(OUT, name)
        if os.path.exists(path) and not force:
            print(f'{name}: cached')
            continue
        print(f'{name}: fetching {prefix}', flush=True)
        t = fetch(fs, prefix)
        if t is None:
            print(f'{name}: nothing found')
            continue
        pq.write_table(t, path)
        print(f'{name}: {t.num_rows} rows')


if __name__ == '__main__':
    main()
