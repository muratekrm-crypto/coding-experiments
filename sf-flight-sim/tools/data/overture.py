"""Overture Maps GeoParquet extraction for a bbox via HTTP range requests (no full downloads).

extract(theme, type, bbox, columns) -> pyarrow.Table (rows whose bbox intersects), cached as
CACHE/overture/<type>_<tag>.parquet.
"""
from __future__ import annotations

import json
import struct
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pyarrow as pa
import pyarrow.parquet as pq

from common import CACHE, OVERTURE_BASE, OVERTURE_RELEASE, HttpRangeFile, http_get, log, s3_list

OVDIR = CACHE / 'overture'
OVDIR.mkdir(parents=True, exist_ok=True)


def list_files(theme, typ):
    cache = OVDIR / f'files_{theme}_{typ}.json'
    if cache.exists():
        return json.loads(cache.read_text())
    keys, _ = s3_list(OVERTURE_BASE, f'{OVERTURE_RELEASE}/theme={theme}/type={typ}/')
    keys = [(k, s) for k, s in keys if k.endswith('.parquet')]
    cache.write_text(json.dumps(keys))
    return keys


def _footer(key, size):
    """Fetch and cache the parquet footer bytes (incl. trailing length + magic)."""
    f = OVDIR / 'footers' / (key.replace('/', '_') + '.footer')
    if f.exists():
        return f.read_bytes()
    url = f'{OVERTURE_BASE}/{key}'
    tail = http_get(url, headers={'Range': f'bytes={size - 8}-{size - 1}'})
    flen = struct.unpack('<I', tail[:4])[0]
    assert tail[4:] == b'PAR1', 'not parquet'
    need = min(size, max(flen + 8, 1 << 18))   # pyarrow may read up to 64 KB+ before the footer
    body = http_get(url, headers={'Range': f'bytes={size - need}-{size - 1}'})
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_bytes(body)
    return body


class _FooterFile:
    """Pseudo-file that serves only the footer region (enough for pq.read_metadata)."""

    def __init__(self, footer, size):
        self.footer, self.size, self.pos = footer, size, 0
        self.base = size - len(footer)

    def seekable(self): return True
    def readable(self): return True
    def writable(self): return False
    @property
    def closed(self): return False
    def close(self): pass
    def tell(self): return self.pos

    def seek(self, off, whence=0):
        self.pos = off if whence == 0 else (self.pos + off if whence == 1 else self.size + off)
        return self.pos

    def read(self, n=-1):
        if n is None or n < 0:
            n = self.size - self.pos
        lo = self.pos - self.base
        if lo < 0:
            raise IOError('read outside footer')
        d = self.footer[lo:lo + n]
        self.pos += len(d)
        return d


def metadata(key, size):
    return pq.read_metadata(_FooterFile(_footer(key, size), size))


def _rg_bbox(md, i, names):
    """Row-group bbox from column statistics of bbox.xmin/xmax/ymin/ymax."""
    rg = md.row_group(i)
    out = {}
    for j in range(rg.num_columns):
        c = rg.column(j)
        p = c.path_in_schema
        if p in names:
            st = c.statistics
            if st is None or not st.has_min_max:
                return None
            out[p] = (st.min, st.max)
    if len(out) < 4:
        return None
    return (out['bbox.xmin'][0], out['bbox.ymin'][0], out['bbox.xmax'][1], out['bbox.ymax'][1])


BBOX_COLS = {'bbox.xmin', 'bbox.xmax', 'bbox.ymin', 'bbox.ymax'}


def candidate_row_groups(theme, typ, bbox, workers=16):
    """[(key, size, [row group indices])] of row groups whose bbox stats intersect bbox."""
    files = list_files(theme, typ)
    lon0, lat0, lon1, lat1 = bbox

    def one(ks):
        key, size = ks
        md = metadata(key, size)
        rgs = []
        for i in range(md.num_row_groups):
            b = _rg_bbox(md, i, BBOX_COLS)
            if b is None or (b[0] <= lon1 and b[2] >= lon0 and b[1] <= lat1 and b[3] >= lat0):
                rgs.append(i)
        return key, size, rgs, md.num_row_groups

    out = []
    with ThreadPoolExecutor(workers) as ex:
        for key, size, rgs, n in ex.map(one, files):
            if rgs:
                out.append((key, size, rgs))
    return out


def extract(theme, typ, bbox, tag, columns=None, filter_fn=None, force=False, workers=8):
    """Extract rows intersecting bbox (lon0,lat0,lon1,lat1) into a cached parquet. Returns pa.Table."""
    out_path = OVDIR / f'{typ}_{tag}.parquet'
    if out_path.exists() and not force:
        return pq.read_table(out_path)
    cands = candidate_row_groups(theme, typ, bbox)
    nrg = sum(len(r) for _, _, r in cands)
    log(f'overture {theme}/{typ}: {len(cands)} files, {nrg} row groups intersect bbox')
    lon0, lat0, lon1, lat1 = bbox
    tables = []

    def read_rg(args):
        key, size, i = args
        url = f'{OVERTURE_BASE}/{key}'
        md = metadata(key, size)
        rg = md.row_group(i)
        ranges = []
        want = None if columns is None else set(columns)
        for j in range(rg.num_columns):
            c = rg.column(j)
            top = c.path_in_schema.split('.')[0]
            if want is not None and top not in want and top != 'bbox':
                continue
            start = c.dictionary_page_offset if c.has_dictionary_page and c.dictionary_page_offset else c.data_page_offset
            ranges.append((start, c.total_compressed_size))
        f = HttpRangeFile(url, size=size, block=1 << 20)
        f.prefetch(ranges, workers=4)
        pf = pq.ParquetFile(f, metadata=md)
        cols = None if columns is None else list(dict.fromkeys(list(columns) + ['bbox']))
        t = pf.read_row_group(i, columns=cols)
        bb = t.column('bbox').combine_chunks()
        import pyarrow.compute as pc
        xmin = bb.field('xmin'); xmax = bb.field('xmax'); ymin = bb.field('ymin'); ymax = bb.field('ymax')
        m = pc.and_(pc.and_(pc.less_equal(xmin, lon1), pc.greater_equal(xmax, lon0)),
                    pc.and_(pc.less_equal(ymin, lat1), pc.greater_equal(ymax, lat0)))
        t = t.filter(m)
        if filter_fn is not None and t.num_rows:
            t = filter_fn(t)
        return t

    jobs = [(k, s, i) for k, s, rgs in cands for i in rgs]
    done = 0
    with ThreadPoolExecutor(workers) as ex:
        for t in ex.map(read_rg, jobs):
            done += 1
            if t.num_rows:
                tables.append(t)
            if done % 10 == 0 or done == len(jobs):
                log(f'  {typ}: {done}/{len(jobs)} row groups, rows so far {sum(x.num_rows for x in tables)}')
    if tables:
        schema = tables[0].schema
        tables = [t.cast(schema) if t.schema != schema else t for t in tables]
        table = pa.concat_tables(tables, promote_options='permissive')
    else:
        table = pa.table({})
    tmp = out_path.with_suffix('.part')
    pq.write_table(table, tmp, compression='zstd')
    tmp.replace(out_path)
    log(f'overture {typ}: {table.num_rows} rows -> {out_path.name}')
    return table
