"""Shared helpers for the data pipeline (imagery, landcover, buildings, roads).

* The local projection is an exact replica of src/core/geo.js (see tools/README.md).
* Raster grids follow the project convention: row 0 = NORTH edge (minZ), column 0 = WEST edge (minX),
  texel centres at +0.5.
* Network access goes through the agent proxy; everything downloaded is cached in
  <project>/.cache/data/ so every script is cheap to re-run.
"""
from __future__ import annotations

import json
import math
import os
import pickle
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

# --------------------------------------------------------------------------------------------
# Paths
# --------------------------------------------------------------------------------------------
ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / '.cache' / 'data'
PUBLIC_DATA = ROOT / 'public' / 'data'
SHOTS = ROOT / 'shots'
CACHE.mkdir(parents=True, exist_ok=True)

CA_BUNDLE = '/root/.ccr/ca-bundle.crt'


def setup_network_env():
    """Environment for GDAL (/vsicurl/, /vsis3/), requests and pyarrow behind the agent proxy."""
    env = {
        'AWS_NO_SIGN_REQUEST': 'YES',
        'GDAL_DISABLE_READDIR_ON_OPEN': 'EMPTY_DIR',
        'CPL_VSIL_CURL_ALLOWED_EXTENSIONS': '.tif,.TIF,.tiff,.json',
        'GDAL_HTTP_MULTIRANGE': 'YES',
        'GDAL_HTTP_MERGE_CONSECUTIVE_RANGES': 'YES',
        'GDAL_HTTP_MAX_RETRY': '5',
        'GDAL_HTTP_RETRY_DELAY': '2',
        'VSI_CACHE': 'TRUE',
        'VSI_CACHE_SIZE': str(64 << 20),
    }
    if os.path.exists(CA_BUNDLE):
        for k in ('CURL_CA_BUNDLE', 'REQUESTS_CA_BUNDLE', 'AWS_CA_BUNDLE', 'SSL_CERT_FILE'):
            env.setdefault(k, CA_BUNDLE)
    for k, v in env.items():
        os.environ.setdefault(k, v)


setup_network_env()

# --------------------------------------------------------------------------------------------
# Projection — exact replica of src/core/geo.js
# --------------------------------------------------------------------------------------------
LAT0, LON0 = 37.6213, -122.3790
_phi = math.radians(LAT0)
M_PER_DEG_LAT = 111132.954 - 559.822 * math.cos(2 * _phi) + 1.175 * math.cos(4 * _phi)
M_PER_DEG_LON = 111412.84 * math.cos(_phi) - 93.5 * math.cos(3 * _phi) + 0.118 * math.cos(5 * _phi)


def to_local(lat, lon):
    """lat/lon degrees (scalars or numpy arrays) -> (x east, z south) meters."""
    return ((np.asarray(lon, dtype=np.float64) - LON0) * M_PER_DEG_LON,
            -(np.asarray(lat, dtype=np.float64) - LAT0) * M_PER_DEG_LAT)


def to_latlon(x, z):
    """local meters -> (lat, lon) degrees."""
    return (LAT0 - np.asarray(z, dtype=np.float64) / M_PER_DEG_LAT,
            LON0 + np.asarray(x, dtype=np.float64) / M_PER_DEG_LON)


def bounds_from_latlon(ll):
    x0, z1 = to_local(ll['south'], ll['west'])
    x1, z0 = to_local(ll['north'], ll['east'])
    return {'minX': float(x0), 'maxX': float(x1), 'minZ': float(z0), 'maxZ': float(z1)}


WORLD_LATLON = {'south': 37.45, 'north': 37.96, 'west': -122.65, 'east': -122.10}
HI_LATLON = {'south': 37.585, 'north': 37.845, 'west': -122.535, 'east': -122.345}
WORLD_BOUNDS = bounds_from_latlon(WORLD_LATLON)
HI_BOUNDS = bounds_from_latlon(HI_LATLON)


class Grid:
    """A north-up raster over a local-meter box: row 0 = north edge (minZ), col 0 = west edge (minX)."""

    def __init__(self, bounds, width, height):
        self.bounds = dict(bounds)
        self.width = int(width)
        self.height = int(height)
        self.px = (bounds['maxX'] - bounds['minX']) / self.width   # meters per pixel along X
        self.pz = (bounds['maxZ'] - bounds['minZ']) / self.height  # meters per pixel along Z

    @classmethod
    def for_resolution(cls, bounds, res):
        w = round((bounds['maxX'] - bounds['minX']) / res)
        h = round((bounds['maxZ'] - bounds['minZ']) / res)
        return cls(bounds, w, h)

    def scaled(self, factor):
        """Same bounds, `factor` times as many pixels per side."""
        return Grid(self.bounds, self.width * factor, self.height * factor)

    def xs(self):
        return self.bounds['minX'] + (np.arange(self.width) + 0.5) * self.px

    def zs(self):
        return self.bounds['minZ'] + (np.arange(self.height) + 0.5) * self.pz

    def to_pixel(self, x, z):
        """local meters -> continuous pixel coords (col, row); pixel centres at +0.5."""
        return ((np.asarray(x) - self.bounds['minX']) / self.px,
                (np.asarray(z) - self.bounds['minZ']) / self.pz)

    def latlon_bounds(self):
        b = self.bounds
        s, w = to_latlon(b['minX'], b['maxZ'])
        n, e = to_latlon(b['maxX'], b['minZ'])
        return {'south': float(s), 'north': float(n), 'west': float(w), 'east': float(e)}

    def describe(self):
        return {
            'width': self.width, 'height': self.height,
            'bounds': {k: round(v, 3) for k, v in self.bounds.items()},
            'latlon': {k: round(v, 6) for k, v in self.latlon_bounds().items()},
            'pixelSizeX': round(self.px, 5), 'pixelSizeZ': round(self.pz, 5),
        }


# --------------------------------------------------------------------------------------------
# Misc helpers
# --------------------------------------------------------------------------------------------
def log(*a):
    print(time.strftime('%H:%M:%S'), *a, flush=True)


def cached_pickle(path, fn):
    """Returns pickle at `path`, computing it with fn() on a miss."""
    path = Path(path)
    if path.exists():
        with open(path, 'rb') as f:
            return pickle.load(f)
    val = fn()
    tmp = path.with_suffix(path.suffix + '.tmp')
    with open(tmp, 'wb') as f:
        pickle.dump(val, f, protocol=pickle.HIGHEST_PROTOCOL)
    os.replace(tmp, path)
    return val


def write_json(path, obj):
    path = Path(path)
    tmp = path.with_suffix(path.suffix + '.tmp')
    with open(tmp, 'w') as f:
        json.dump(obj, f, indent=1)
        f.write('\n')
    os.replace(tmp, path)


def atomic_write_bytes(path, data):
    path = Path(path)
    tmp = path.with_suffix(path.suffix + '.tmp')
    with open(tmp, 'wb') as f:
        f.write(data)
    os.replace(tmp, path)


def http_get(url, *, cache_name=None, timeout=120, retries=4):
    """GET with retries through the proxy; optionally cached in CACHE/cache_name."""
    import requests
    if cache_name:
        p = CACHE / cache_name
        if p.exists():
            return p.read_bytes()
    last = None
    for i in range(retries):
        try:
            r = requests.get(url, timeout=timeout)
            r.raise_for_status()
            data = r.content
            if cache_name:
                p.parent.mkdir(parents=True, exist_ok=True)
                atomic_write_bytes(p, data)
            return data
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(1.5 * (i + 1))
    raise RuntimeError(f'GET {url} failed: {last}')


def hash01(i, salt=0):
    """Deterministic pseudo-random in [0,1) for integer ids (vectorised)."""
    v = (np.asarray(i, dtype=np.uint64) * np.uint64(2654435761) + np.uint64(salt * 97 + 12345)) & np.uint64(0xFFFFFFFF)
    v ^= v >> np.uint64(15)
    v = (v * np.uint64(2246822519)) & np.uint64(0xFFFFFFFF)
    v ^= v >> np.uint64(13)
    v = (v * np.uint64(3266489917)) & np.uint64(0xFFFFFFFF)
    v ^= v >> np.uint64(16)
    return v.astype(np.float64) / 4294967296.0


# --------------------------------------------------------------------------------------------
# Overture Maps (GeoParquet on S3) — pyarrow only, row-group pruning by bbox statistics
# --------------------------------------------------------------------------------------------
OVERTURE_RELEASE = '2026-09-23.1'
OVERTURE_BUCKET = 'overturemaps-us-west-2'


def overture_fs():
    import pyarrow.fs as pafs
    kw = dict(anonymous=True, region='us-west-2', connect_timeout=30, request_timeout=120)
    proxy = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
    if proxy:
        kw['proxy_options'] = proxy
    return pafs.S3FileSystem(**kw)


def overture_prefix(theme, typ):
    return f'{OVERTURE_BUCKET}/release/{OVERTURE_RELEASE}/theme={theme}/type={typ}/'


def _bbox_stats(md, rg_index, names):
    """min/max statistics of the bbox.* columns of one row group (None if missing)."""
    rg = md.row_group(rg_index)
    out = {}
    for ci in range(rg.num_columns):
        col = rg.column(ci)
        p = col.path_in_schema
        if p in names and col.statistics is not None and col.statistics.has_min_max:
            out[p] = (col.statistics.min, col.statistics.max)
    return out


def overture_scan(theme, typ, latlon=WORLD_LATLON, *, threads=16):
    """Footer scan of every parquet file of a theme/type (cached): list of
    (path, row_group_index, num_rows) whose bbox statistics intersect `latlon`."""
    key = f'overture_{OVERTURE_RELEASE}_{theme}_{typ}_{latlon["south"]}_{latlon["north"]}_{latlon["west"]}_{latlon["east"]}.pkl'

    def compute():
        import pyarrow.parquet as pq
        s3 = overture_fs()
        from pyarrow.fs import FileSelector
        infos = s3.get_file_info(FileSelector(overture_prefix(theme, typ), recursive=False))
        files = sorted(i.path for i in infos if i.path.endswith('.parquet') or 'part-' in i.path)
        log(f'overture {theme}/{typ}: scanning {len(files)} footers')
        names = {'bbox.xmin', 'bbox.xmax', 'bbox.ymin', 'bbox.ymax'}

        def scan(path):
            for attempt in range(5):
                try:
                    with s3.open_input_file(path) as f:
                        md = pq.ParquetFile(f).metadata
                    hits = []
                    for i in range(md.num_row_groups):
                        st = _bbox_stats(md, i, names)
                        if len(st) < 4:
                            hits.append((path, i, md.row_group(i).num_rows))  # no stats: must read
                            continue
                        if (st['bbox.xmax'][1] < latlon['west'] or st['bbox.xmin'][0] > latlon['east'] or
                                st['bbox.ymax'][1] < latlon['south'] or st['bbox.ymin'][0] > latlon['north']):
                            continue
                        hits.append((path, i, md.row_group(i).num_rows))
                    return hits
                except Exception as e:  # noqa: BLE001
                    if attempt == 4:
                        raise
                    time.sleep(2 * (attempt + 1))
            return []

        out = []
        with ThreadPoolExecutor(threads) as ex:
            for n, hits in enumerate(ex.map(scan, files)):
                out.extend(hits)
        log(f'overture {theme}/{typ}: {len(out)} row groups intersect ({sum(h[2] for h in out)} rows)')
        return out

    return cached_pickle(CACHE / key, compute)


def overture_read(theme, typ, columns, latlon=WORLD_LATLON, *, threads=8, filter_fn=None):
    """Reads the intersecting row groups (cached per row group as parquet in CACHE) and returns
    one pyarrow Table filtered to features whose bbox intersects `latlon`.
    `filter_fn(table) -> boolean mask` can drop more rows before concatenation."""
    import pyarrow as pa
    import pyarrow.compute as pc
    import pyarrow.parquet as pq
    hits = overture_scan(theme, typ, latlon)
    s3 = overture_fs()
    cdir = CACHE / f'overture_{OVERTURE_RELEASE}' / f'{theme}_{typ}'
    cdir.mkdir(parents=True, exist_ok=True)
    cols = sorted(set(columns) | {'bbox'})
    import hashlib
    colkey = hashlib.md5(','.join(cols).encode()).hexdigest()[:8]  # stable across processes
    wkey = f'{latlon["south"]}_{latlon["north"]}_{latlon["west"]}_{latlon["east"]}'

    def fetch(hit):
        path, rg, _ = hit
        fn = cdir / f'{Path(path).name}.rg{rg}.{colkey}.{wkey}.parquet'
        if fn.exists():
            return pq.read_table(fn)
        for attempt in range(6):
            try:
                with s3.open_input_file(path) as f:
                    t = pq.ParquetFile(f).read_row_group(rg, columns=cols)
                break
            except Exception as e:  # noqa: BLE001
                if attempt == 5:
                    raise
                log(f'retry {Path(path).name} rg{rg}: {e}')
                time.sleep(3 * (attempt + 1))
        bb = t.column('bbox')
        m = pc.and_(pc.and_(pc.less_equal(pc.struct_field(bb, 'xmin'), latlon['east']),
                            pc.greater_equal(pc.struct_field(bb, 'xmax'), latlon['west'])),
                    pc.and_(pc.less_equal(pc.struct_field(bb, 'ymin'), latlon['north']),
                            pc.greater_equal(pc.struct_field(bb, 'ymax'), latlon['south'])))
        t = t.filter(m)
        tmp = fn.with_suffix('.tmp')
        pq.write_table(t, tmp)
        os.replace(tmp, fn)
        return t

    tables = []
    done = 0
    with ThreadPoolExecutor(threads) as ex:
        for t in ex.map(fetch, hits):
            done += 1
            if filter_fn is not None and t.num_rows:
                t = t.filter(filter_fn(t))
            if t.num_rows:
                tables.append(t)
            if done % 25 == 0:
                log(f'  {theme}/{typ}: {done}/{len(hits)} row groups')
    if not tables:
        return None
    return pa.concat_tables(tables, promote_options='permissive')
