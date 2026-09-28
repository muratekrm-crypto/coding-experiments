"""Fetch Overture Maps features inside a lon/lat bbox via HTTP range reads + row-group bbox statistics.
Usage: python3 overture.py <type> <out.parquet> [columns...]   (theme=base)
"""
import os, sys, re, io, json, threading
import requests, pyarrow as pa, pyarrow.parquet as pq
import concurrent.futures as cf

B = 'https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com'
REL = 'release/2026-09-23.1'
BBOX = (-123.13, 37.13, -121.63, 38.32)
_tl = threading.local()

def sess():
    if not hasattr(_tl, 's'): _tl.s = requests.Session()
    return _tl.s

class HTTPFile(io.RawIOBase):
    def __init__(self, url, size):
        self.url, self.size, self.pos = url, size, 0
        self.cache = {}
    def readable(self): return True
    def seekable(self): return True
    def tell(self): return self.pos
    def seek(self, off, whence=0):
        self.pos = off if whence == 0 else (self.pos + off if whence == 1 else self.size + off)
        return self.pos
    def read(self, n=-1):
        if n < 0: n = self.size - self.pos
        if n == 0: return b''
        a, b = self.pos, min(self.size, self.pos + n) - 1
        for k in range(6):
            try:
                r = sess().get(self.url, headers={'Range': f'bytes={a}-{b}'}, timeout=120)
                r.raise_for_status(); d = r.content; break
            except Exception:
                if k == 5: raise
        self.pos += len(d)
        return d
    def readinto(self, buf):
        d = self.read(len(buf)); buf[:len(d)] = d; return len(d)

def list_files(typ, theme='base'):
    t = sess().get(f'{B}/?list-type=2&prefix={REL}/theme%3D{theme}/type%3D{typ}/&max-keys=1000', timeout=60).text
    return [(k, int(s)) for k, s in zip(re.findall(r'<Key>([^<]*)</Key>', t), re.findall(r'<Size>(\d+)</Size>', t))]

def rg_hits(pf, bbox):
    md = pf.metadata; names = [md.schema.column(i).path for i in range(md.num_columns)]
    idx = {n: i for i, n in enumerate(names)}
    hits = []
    for g in range(md.num_row_groups):
        rg = md.row_group(g)
        try:
            xmin = rg.column(idx['bbox.xmin']).statistics.min; xmax = rg.column(idx['bbox.xmax']).statistics.max
            ymin = rg.column(idx['bbox.ymin']).statistics.min; ymax = rg.column(idx['bbox.ymax']).statistics.max
        except Exception:
            hits.append(g); continue
        if xmax < bbox[0] or xmin > bbox[2] or ymax < bbox[1] or ymin > bbox[3]: continue
        hits.append(g)
    return hits

def fetch(typ, out, columns=None, theme='base', bbox=BBOX):
    files = list_files(typ, theme)
    def one(f):
        key, size = f
        pf = pq.ParquetFile(HTTPFile(f'{B}/{key}', size))
        hits = rg_hits(pf, bbox)
        if not hits: return None
        cols = columns or [c for c in pf.schema_arrow.names]
        t = pf.read_row_groups(hits, columns=cols)
        bb = t.column('bbox').combine_chunks()
        xmin = bb.field('xmin'); xmax = bb.field('xmax'); ymin = bb.field('ymin'); ymax = bb.field('ymax')
        import pyarrow.compute as pc
        m = pc.and_(pc.and_(pc.less_equal(xmin, bbox[2]), pc.greater_equal(xmax, bbox[0])), pc.and_(pc.less_equal(ymin, bbox[3]), pc.greater_equal(ymax, bbox[1])))
        return t.filter(m)
    tabs = []
    with cf.ThreadPoolExecutor(8) as ex:
        for t in ex.map(one, files):
            if t is not None and t.num_rows: tabs.append(t)
    t = pa.concat_tables(tabs, promote_options='default') if tabs else None
    if t is not None: pq.write_table(t, out)
    print(typ, 'rows', 0 if t is None else t.num_rows)

if __name__ == '__main__':
    typ, out = sys.argv[1], sys.argv[2]
    cols = sys.argv[3].split(',') if len(sys.argv) > 3 else None
    theme = sys.argv[4] if len(sys.argv) > 4 else 'base'
    fetch(typ, out, cols, theme)
