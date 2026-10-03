"""Overture Maps access via pyarrow only (no duckdb): footer-statistics row-group pruning + caching.

  table = load('buildings', 'building', ['id', 'geometry', 'height', ...])

Overture GeoParquet files are huge and spatially sorted. For each file of a theme/type we read
only the parquet FOOTER, keep the row groups whose bbox statistics intersect the world box, then
fetch just those row groups (only the requested columns) and drop rows outside the box. Every
row group is cached as .cache/data/overture_<release>/<theme>_<type>/<file>.rg<N>.<colhash>.<box>.parquet;
a cached file with a SUPERSET of the requested columns is reused.
"""
from __future__ import annotations

import glob
import hashlib
import os
import pickle
import re

import pyarrow as pa
import pyarrow.compute as pc
import pyarrow.parquet as pq

from common import CACHE, WORLD, ensure_ca_env, log

RELEASE = '2026-09-23.1'
BASE = f'overturemaps-us-west-2/release/{RELEASE}'


def _box_tag(box):
    return f'{box.south}_{box.north}_{box.west}_{box.east}'


def _fs():
    ensure_ca_env()
    from pyarrow import fs
    kw = dict(anonymous=True, region='us-west-2')
    proxy = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
    if proxy:
        kw['proxy_options'] = proxy
    return fs.S3FileSystem(**kw)


def _rg_intersects(md, rg, box):
    """True if row group `rg` bbox statistics intersect box (or stats are missing)."""
    g = md.row_group(rg)
    st = {}
    for i in range(g.num_columns):
        c = g.column(i)
        p = c.path_in_schema
        if p in ('bbox.xmin', 'bbox.xmax', 'bbox.ymin', 'bbox.ymax') and c.statistics is not None and c.statistics.has_min_max:
            st[p] = (c.statistics.min, c.statistics.max)
    if len(st) < 4:
        return True
    return not (st['bbox.xmin'][0] > box.east or st['bbox.xmax'][1] < box.west or
                st['bbox.ymin'][0] > box.north or st['bbox.ymax'][1] < box.south)


def row_groups(theme, type_, box=WORLD):
    """[(s3 path, row group index, rows)] whose bbox stats intersect the box (cached index)."""
    idx = os.path.join(CACHE, f'overture_{RELEASE}_{theme}_{type_}_{_box_tag(box)}.pkl')
    if os.path.exists(idx):
        with open(idx, 'rb') as f:
            return pickle.load(f)
    from pyarrow import fs as pafs
    s3 = _fs()
    files = [f.path for f in s3.get_file_info(pafs.FileSelector(f'{BASE}/theme={theme}/type={type_}/'))
             if f.path.endswith('.parquet')]
    log(f'overture {theme}/{type_}: scanning {len(files)} footers')
    out = []
    for p in files:
        with s3.open_input_file(p) as fh:
            md = pq.ParquetFile(fh).metadata
            for rg in range(md.num_row_groups):
                if _rg_intersects(md, rg, box):
                    out.append((p, rg, md.row_group(rg).num_rows))
    log(f'overture {theme}/{type_}: {len(out)} row groups intersect')
    with open(idx, 'wb') as f:
        pickle.dump(out, f)
    return out


def _cached_rg(cdir, fname, rg, tag, columns):
    for f in glob.glob(os.path.join(cdir, f'{fname}.rg{rg}.*.{tag}.parquet')):
        try:
            names = set(pq.read_schema(f).names)
        except Exception:
            continue
        if set(columns) <= names:
            return f
    return None


def _bbox_filter(t, box):
    b = t['bbox']
    xmin, xmax = pc.struct_field(b, 'xmin'), pc.struct_field(b, 'xmax')
    ymin, ymax = pc.struct_field(b, 'ymin'), pc.struct_field(b, 'ymax')
    m = pc.and_(pc.and_(pc.less_equal(xmin, box.east), pc.greater_equal(xmax, box.west)),
                pc.and_(pc.less_equal(ymin, box.north), pc.greater_equal(ymax, box.south)))
    return t.filter(m)


def load(theme, type_, columns, box=WORLD):
    """pyarrow Table of the requested columns (+bbox) for features intersecting `box`."""
    columns = list(dict.fromkeys(list(columns) + ['bbox']))
    tag = _box_tag(box)
    cdir = os.path.join(CACHE, f'overture_{RELEASE}', f'{theme}_{type_}')
    os.makedirs(cdir, exist_ok=True)
    chash = hashlib.md5(','.join(sorted(columns)).encode()).hexdigest()[:8]
    tables = []
    s3 = None
    for path, rg, _ in row_groups(theme, type_, box):
        fname = os.path.basename(path)
        f = _cached_rg(cdir, fname, rg, tag, columns)
        if f is None:
            s3 = s3 or _fs()
            with s3.open_input_file(path) as fh:
                t = pq.ParquetFile(fh).read_row_group(rg, columns=columns)
            t = _bbox_filter(t, box)
            f = os.path.join(cdir, f'{fname}.rg{rg}.{chash}.{tag}.parquet')
            pq.write_table(t, f + '.tmp')
            os.replace(f + '.tmp', f)
            log(f'overture {theme}/{type_}: cached {fname} rg{rg} ({t.num_rows} rows)')
        t = pq.read_table(f, columns=columns)
        if t.num_rows:
            tables.append(t)
    if not tables:
        raise RuntimeError(f'no Overture data for {theme}/{type_}')
    # schemas of different files may differ slightly (struct field order) -> unify
    return pa.concat_tables(tables, promote_options='permissive')


def primary_name(names_col):
    """names struct column -> list of primary names (or None)."""
    out = []
    for n in names_col.to_pylist():
        out.append(n.get('primary') if n else None)
    return out


def geoms(table):
    """Shapely geometries (lon/lat) from the WKB geometry column."""
    import shapely
    return shapely.from_wkb(table['geometry'].to_numpy(zero_copy_only=False))
