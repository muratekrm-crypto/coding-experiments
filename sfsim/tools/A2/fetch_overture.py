"""Download the Bay Area subset of Overture Maps GeoParquet themes using row-group bbox statistics.

usage: python3 tools/A2/fetch_overture.py <theme>/<type> [...]   (e.g. buildings/building transportation/segment)
Writes $A2_WORK/overture/<type>.parquet (rows whose bbox intersects FETCH_BBOX; geometry = WKB).
"""
import os, sys, json, time, concurrent.futures as cf
import pyarrow as pa, pyarrow.fs as pafs, pyarrow.parquet as pq, pyarrow.compute as pc
sys.path.insert(0, os.path.dirname(__file__))
from common import WORK, OVERTURE_RELEASE, FETCH_BBOX

BUCKET = 'overturemaps-us-west-2'
proxy = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
FS = pafs.S3FileSystem(anonymous=True, region='us-west-2', proxy_options=proxy) if proxy else pafs.S3FileSystem(anonymous=True, region='us-west-2')

def rg_bbox(md, rg, names):
    r = md.row_group(rg); st = {}
    for c in range(r.num_columns):
        col = r.column(c); p = col.path_in_schema
        if p in names and col.statistics is not None and col.statistics.has_min_max:
            st[p] = (col.statistics.min, col.statistics.max)
    return st

def scan_file(path, bbox):
    f = FS.open_input_file(path)
    pf = pq.ParquetFile(f)
    md = pf.metadata
    names = {'bbox.xmin', 'bbox.xmax', 'bbox.ymin', 'bbox.ymax'}
    hits = []
    for rg in range(md.num_row_groups):
        st = rg_bbox(md, rg, names)
        if len(st) < 4: hits.append(rg); continue
        if st['bbox.xmin'][0] <= bbox[2] and st['bbox.xmax'][1] >= bbox[0] and st['bbox.ymin'][0] <= bbox[3] and st['bbox.ymax'][1] >= bbox[1]:
            hits.append(rg)
    return path, md.num_row_groups, hits

def read_hits(path, rgs, bbox, columns):
    f = FS.open_input_file(path)
    pf = pq.ParquetFile(f)
    cols = [c for c in pf.schema_arrow.names if (columns is None or c in columns)]
    out = []
    for rg in rgs:
        t = pf.read_row_group(rg, columns=cols)
        b = t.column('bbox')
        xmin = pc.struct_field(b, 'xmin'); xmax = pc.struct_field(b, 'xmax'); ymin = pc.struct_field(b, 'ymin'); ymax = pc.struct_field(b, 'ymax')
        m = pc.and_(pc.and_(pc.less_equal(xmin, bbox[2]), pc.greater_equal(xmax, bbox[0])), pc.and_(pc.less_equal(ymin, bbox[3]), pc.greater_equal(ymax, bbox[1])))
        t = t.filter(m)
        if t.num_rows: out.append(t)
    return out

def fetch(theme_type, bbox=FETCH_BBOX, columns=None):
    theme, typ = theme_type.split('/')
    sel = pafs.FileSelector(f'{BUCKET}/release/{OVERTURE_RELEASE}/theme={theme}/type={typ}/')
    files = [i.path for i in FS.get_file_info(sel) if i.path.endswith('.parquet')]
    t0 = time.time()
    with cf.ThreadPoolExecutor(16) as ex:
        scans = list(ex.map(lambda p: scan_file(p, bbox), files))
    hits = [(p, h) for p, n, h in scans if h]
    nrg = sum(len(h) for _, h in hits)
    print(f'{typ}: {len(files)} files scanned in {time.time()-t0:.0f}s; {len(hits)} files / {nrg} row groups intersect', flush=True)
    tables = []
    with cf.ThreadPoolExecutor(6) as ex:
        for ts in ex.map(lambda ph: read_hits(ph[0], ph[1], bbox, columns), hits):
            tables.extend(ts)
    if not tables:
        print('no rows'); return
    t = pa.concat_tables(tables, promote_options='default')
    os.makedirs(f'{WORK}/overture', exist_ok=True)
    pq.write_table(t, f'{WORK}/overture/{typ}.parquet', compression='zstd')
    print(f'{typ}: {t.num_rows} rows written ({time.time()-t0:.0f}s)', flush=True)

if __name__ == '__main__':
    for a in sys.argv[1:]:
        fetch(a)
