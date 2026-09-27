#!/usr/bin/env python3
"""Fetch Overture Maps features around SFO and OAK (airport agent).

Reads ONLY the parquet footers of each file of a theme/type, then downloads just the row groups
whose bbox statistics intersect the airport boxes (the files are spatially sorted, so this is a
handful of row groups out of ~13 GB). Results are cached as parquet in .cache/airport/.

    python3 tools/airport/fetch_overture.py            # infrastructure + buildings
    python3 tools/airport/fetch_overture.py --only buildings

Requires pyarrow (anonymous S3 through the agent proxy in $HTTPS_PROXY).
"""
import argparse
import os
import sys
from concurrent.futures import ThreadPoolExecutor

import pyarrow as pa
import pyarrow.compute as pc
import pyarrow.fs as pafs
import pyarrow.parquet as pq

RELEASE = 'overturemaps-us-west-2/release/2026-09-23.1/'
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
CACHE = os.path.join(ROOT, '.cache', 'airport')

# (west, south, east, north). SFO box reaches into the Bay for the 28L/28R approach-light piers.
BOXES = {
    'SFO': (-122.415, 37.585, -122.325, 37.648),
    'OAK': (-122.265, 37.690, -122.185, 37.745),
}

DATASETS = {
    'infrastructure': ('theme=base/type=infrastructure/',
                       ['id', 'geometry', 'subtype', 'class', 'names', 'source_tags', 'height', 'surface', 'level', 'bbox']),
    'buildings': ('theme=buildings/type=building/',
                  ['id', 'geometry', 'subtype', 'class', 'names', 'height', 'num_floors', 'roof_shape', 'roof_height',
                   'facade_color', 'roof_color', 'is_underground', 'bbox']),
    'building_parts': ('theme=buildings/type=building_part/',
                       ['id', 'geometry', 'building_id', 'names', 'height', 'min_height', 'num_floors', 'roof_shape',
                        'roof_height', 'is_underground', 'bbox']),
    'land_use': ('theme=base/type=land_use/', ['id', 'geometry', 'subtype', 'class', 'names', 'bbox']),
    'water': ('theme=base/type=water/', ['id', 'geometry', 'subtype', 'class', 'names', 'is_salt', 'is_intermittent', 'bbox']),
    'land': ('theme=base/type=land/', ['id', 'geometry', 'subtype', 'class', 'names', 'bbox']),
}


def fs_():
    return pafs.S3FileSystem(anonymous=True, region='us-west-2', proxy_options=os.environ.get('HTTPS_PROXY'),
                             connect_timeout=30, request_timeout=120)


def rg_bbox(md, rg_index, names):
    """Row-group bbox from parquet column statistics (xmin, ymin, xmax, ymax) or None."""
    rg = md.row_group(rg_index)
    vals = {}
    for i in range(rg.num_columns):
        col = rg.column(i)
        p = col.path_in_schema
        if p in names and col.statistics is not None and col.statistics.has_min_max:
            vals[p] = col.statistics
    try:
        return (vals['bbox.xmin'].min, vals['bbox.ymin'].min, vals['bbox.xmax'].max, vals['bbox.ymax'].max)
    except KeyError:
        return None


def intersects(a, b):
    return not (a[2] < b[0] or a[0] > b[2] or a[3] < b[1] or a[1] > b[3])


def scan(name):
    prefix, columns = DATASETS[name]
    fs = fs_()
    infos = [i for i in fs.get_file_info(pafs.FileSelector(RELEASE + prefix, recursive=False)) if i.path.endswith('.parquet')]
    print(f'[{name}] {len(infos)} files, {sum(i.size for i in infos) / 1e9:.1f} GB total', flush=True)
    stat_names = {'bbox.xmin', 'bbox.ymin', 'bbox.xmax', 'bbox.ymax'}

    def footer(info):
        f = fs_().open_input_file(info.path)
        md = pq.ParquetFile(f).metadata
        hits = []
        for r in range(md.num_row_groups):
            bb = rg_bbox(md, r, stat_names)
            if bb is None or any(intersects(bb, box) for box in BOXES.values()):
                hits.append(r)
        return info.path, hits

    with ThreadPoolExecutor(8) as ex:
        plan = [p for p in ex.map(footer, infos) if p[1]]
    total = sum(len(h) for _, h in plan)
    print(f'[{name}] {total} row groups to read in {len(plan)} files', flush=True)

    def read(item):
        path, groups = item
        pf = pq.ParquetFile(fs_().open_input_file(path))
        cols = [c for c in columns if c in pf.schema_arrow.names]
        tables = []
        for g in groups:
            t = pf.read_row_group(g, columns=cols)
            bb = t.column('bbox')
            xmin = pc.struct_field(bb, 'xmin')
            xmax = pc.struct_field(bb, 'xmax')
            ymin = pc.struct_field(bb, 'ymin')
            ymax = pc.struct_field(bb, 'ymax')
            mask = None
            for (w, s, e, n) in BOXES.values():
                m = pc.and_(pc.and_(pc.less_equal(xmin, e), pc.greater_equal(xmax, w)),
                            pc.and_(pc.less_equal(ymin, n), pc.greater_equal(ymax, s)))
                mask = m if mask is None else pc.or_(mask, m)
            t = t.filter(mask)
            if t.num_rows:
                tables.append(t)
        return tables

    out = []
    with ThreadPoolExecutor(6) as ex:
        for tables in ex.map(read, plan):
            out.extend(tables)
    if not out:
        print(f'[{name}] nothing found', flush=True)
        return
    table = pa.concat_tables(out, promote_options='default')
    os.makedirs(CACHE, exist_ok=True)
    dst = os.path.join(CACHE, f'{name}.parquet')
    pq.write_table(table, dst)
    print(f'[{name}] {table.num_rows} features -> {dst}', flush=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', nargs='*', default=['infrastructure', 'buildings', 'building_parts'])
    args = ap.parse_args()
    for name in args.only:
        scan(name)


if __name__ == '__main__':
    sys.exit(main())
