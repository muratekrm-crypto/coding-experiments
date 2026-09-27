"""Shared helpers for the SF Flight data pipeline (Agent A).

Projection: EXACTLY the one in src/core/geo.js (local equirectangular about ORIGIN with the
WGS84 meters-per-degree series at the origin latitude). World frame: +X East, +Z South.
Raster convention: texel-center, row 0 = North (minZ).
"""
from __future__ import annotations

import json
import math
import os
import sys
import time
import threading
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]          # sf-flight-sim/
DATA = ROOT / 'data'                                # baked outputs (served to the browser)
CACHE = ROOT / 'tools' / 'data' / '.cache'          # raw downloads + intermediates (gitignored)
SHOTS = ROOT / 'shots' / 'A'
for _d in (DATA, CACHE, SHOTS):
    _d.mkdir(parents=True, exist_ok=True)

ORIGIN_LAT = 37.725
ORIGIN_LON = -122.38
_phi = math.radians(ORIGIN_LAT)
M_PER_DEG_LAT = 111132.92 - 559.82 * math.cos(2 * _phi) + 1.175 * math.cos(4 * _phi) - 0.0023 * math.cos(6 * _phi)
M_PER_DEG_LON = 111412.84 * math.cos(_phi) - 93.5 * math.cos(3 * _phi) + 0.118 * math.cos(5 * _phi)

# Regions (world meters). Inner = high detail, outer = horizon ring.
INNER = dict(minX=-18000.0, minZ=-18000.0, maxX=18000.0, maxZ=18000.0)
OUTER = dict(minX=-64000.0, minZ=-64000.0, maxX=64000.0, maxZ=64000.0)
INNER_N = 4096
OUTER_N = 2048

OVERTURE_RELEASE = 'release/2026-09-23.1'
OVERTURE_BASE = 'https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com'


def lonlat_to_local(lon, lat):
    """lon/lat degrees (scalars or numpy arrays) -> (x, z) meters."""
    x = (np.asarray(lon, dtype=np.float64) - ORIGIN_LON) * M_PER_DEG_LON
    z = -(np.asarray(lat, dtype=np.float64) - ORIGIN_LAT) * M_PER_DEG_LAT
    return x, z


def local_to_lonlat(x, z):
    lon = ORIGIN_LON + np.asarray(x, dtype=np.float64) / M_PER_DEG_LON
    lat = ORIGIN_LAT - np.asarray(z, dtype=np.float64) / M_PER_DEG_LAT
    return lon, lat


def region_lonlat_bbox(reg, margin_m=0.0):
    """(minLon, minLat, maxLon, maxLat) of a local region (+margin)."""
    lon0, lat1 = local_to_lonlat(reg['minX'] - margin_m, reg['minZ'] - margin_m)
    lon1, lat0 = local_to_lonlat(reg['maxX'] + margin_m, reg['maxZ'] + margin_m)
    return float(lon0), float(lat0), float(lon1), float(lat1)


def grid_centers(reg, n_cols, n_rows=None):
    """Texel-center coordinates (xs[cols], zs[rows]) of a raster covering reg. Row 0 = minZ (North)."""
    n_rows = n_rows or n_cols
    dx = (reg['maxX'] - reg['minX']) / n_cols
    dz = (reg['maxZ'] - reg['minZ']) / n_rows
    xs = reg['minX'] + (np.arange(n_cols) + 0.5) * dx
    zs = reg['minZ'] + (np.arange(n_rows) + 0.5) * dz
    return xs, zs


def world_to_pixel(reg, n_cols, n_rows, x, z):
    """World x,z -> continuous pixel coords (col, row) with texel centers at integer+0.5 -> returns
    fractional index where texel centers are integers (i.e. col = (x-minX)/dx - 0.5)."""
    dx = (reg['maxX'] - reg['minX']) / n_cols
    dz = (reg['maxZ'] - reg['minZ']) / n_rows
    return (np.asarray(x) - reg['minX']) / dx - 0.5, (np.asarray(z) - reg['minZ']) / dz - 0.5


def bilinear(grid, reg, x, z):
    """Bilinear sample (texel-center convention) of a 2-D grid covering reg at world x,z (arrays)."""
    rows, cols = grid.shape
    c, r = world_to_pixel(reg, cols, rows, x, z)
    c = np.clip(c, 0, cols - 1)
    r = np.clip(r, 0, rows - 1)
    c0 = np.floor(c).astype(np.int64)
    r0 = np.floor(r).astype(np.int64)
    c1 = np.minimum(c0 + 1, cols - 1)
    r1 = np.minimum(r0 + 1, rows - 1)
    fc = c - c0
    fr = r - r0
    g = grid
    return ((g[r0, c0] * (1 - fc) + g[r0, c1] * fc) * (1 - fr) + (g[r1, c0] * (1 - fc) + g[r1, c1] * fc) * fr)


# ----------------------------------------------------------------------------------- logging
_T0 = time.time()


def log(*a):
    print(f'[{time.time() - _T0:7.1f}s]', *a, flush=True)


# ----------------------------------------------------------------------------------- HTTP
_session_local = threading.local()


def session():
    import requests
    s = getattr(_session_local, 's', None)
    if s is None:
        s = requests.Session()
        adapter = requests.adapters.HTTPAdapter(pool_connections=16, pool_maxsize=16, max_retries=3)
        s.mount('https://', adapter)
        _session_local.s = s
    return s


def http_get(url, headers=None, retries=5, timeout=120):
    last = None
    for i in range(retries):
        try:
            r = session().get(url, headers=headers or {}, timeout=timeout)
            if r.status_code in (200, 206):
                return r.content
            if r.status_code in (403, 404):
                raise FileNotFoundError(f'HTTP {r.status_code} {url}')
            last = RuntimeError(f'HTTP {r.status_code} {url}')
        except FileNotFoundError:
            raise
        except Exception as e:  # network hiccup -> retry
            last = e
        time.sleep(1.5 * (i + 1))
    raise last


def cached_get(url, path: Path, retries=5):
    """Download url to path (atomic) unless it already exists. Returns bytes."""
    path = Path(path)
    if path.exists() and path.stat().st_size > 0:
        return path.read_bytes()
    data = http_get(url, retries=retries)
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + '.part')
    tmp.write_bytes(data)
    os.replace(tmp, path)
    return data


def s3_list(bucket_url, prefix, delimiter=None):
    """ListObjectsV2 over HTTPS (anonymous). Returns (keys[(key,size)], common_prefixes)."""
    import xml.etree.ElementTree as ET
    import urllib.parse as up
    keys, prefixes = [], []
    token = None
    while True:
        q = {'list-type': '2', 'prefix': prefix}
        if delimiter:
            q['delimiter'] = delimiter
        if token:
            q['continuation-token'] = token
        xml = http_get(bucket_url + '/?' + up.urlencode(q)).decode()
        root = ET.fromstring(xml)
        ns = {'s': root.tag.split('}')[0].strip('{')} if root.tag.startswith('{') else {}
        p = 's:' if ns else ''
        for c in root.findall(f'{p}Contents', ns):
            keys.append((c.find(f'{p}Key', ns).text, int(c.find(f'{p}Size', ns).text)))
        for c in root.findall(f'{p}CommonPrefixes', ns):
            prefixes.append(c.find(f'{p}Prefix', ns).text)
        trunc = root.find(f'{p}IsTruncated', ns)
        if trunc is not None and trunc.text == 'true':
            token = root.find(f'{p}NextContinuationToken', ns).text
        else:
            break
    return keys, prefixes


class HttpRangeFile:
    """Minimal seekable read-only file over HTTP range requests with a block cache
    (for pyarrow.parquet / tifffile). Blocks are cached on disk under CACHE/ranges/."""

    def __init__(self, url, size=None, block=1 << 20, disk_cache=True):
        import hashlib
        self.url = url
        self.block = block
        self.pos = 0
        self.mem = {}
        self.disk = CACHE / 'ranges' / hashlib.sha1(url.encode()).hexdigest()[:16] if disk_cache else None
        if self.disk:
            self.disk.mkdir(parents=True, exist_ok=True)
        if size is None:
            meta = self.disk / 'size' if self.disk else None
            if meta and meta.exists():
                size = int(meta.read_text())
            else:
                r = session().head(url, timeout=60)
                size = int(r.headers['Content-Length'])
                if meta:
                    meta.write_text(str(size))
        self.size = size

    # file protocol ------------------------------------------------------------
    def seekable(self):
        return True

    def readable(self):
        return True

    def writable(self):
        return False

    @property
    def closed(self):
        return False

    def close(self):
        pass

    def flush(self):
        pass

    def tell(self):
        return self.pos

    def seek(self, off, whence=0):
        if whence == 0:
            self.pos = off
        elif whence == 1:
            self.pos += off
        else:
            self.pos = self.size + off
        return self.pos

    def _block(self, i):
        b = self.mem.get(i)
        if b is not None:
            return b
        f = self.disk / f'{i}.bin' if self.disk else None
        if f is not None and f.exists():
            b = f.read_bytes()
        else:
            lo = i * self.block
            hi = min(self.size, lo + self.block) - 1
            b = http_get(self.url, headers={'Range': f'bytes={lo}-{hi}'})
            if f is not None:
                tmp = f.with_suffix(f'.{os.getpid()}.{threading.get_ident()}.part')
                tmp.write_bytes(b)
                os.replace(tmp, f)
        if len(self.mem) > 256:
            self.mem.clear()
        self.mem[i] = b
        return b

    def prefetch(self, ranges, workers=8):
        """Fetch the blocks covering [(offset, length), ...] in parallel."""
        from concurrent.futures import ThreadPoolExecutor
        need = set()
        for off, ln in ranges:
            for i in range(off // self.block, (off + ln - 1) // self.block + 1):
                need.add(i)
        need = sorted(i for i in need if not (self.disk and (self.disk / f'{i}.bin').exists()))
        if need:
            with ThreadPoolExecutor(workers) as ex:
                list(ex.map(self._block, need))

    def read(self, n=-1):
        if n is None or n < 0:
            n = self.size - self.pos
        n = max(0, min(n, self.size - self.pos))
        out = bytearray()
        while n > 0:
            i = self.pos // self.block
            b = self._block(i)
            o = self.pos - i * self.block
            chunk = b[o:o + n]
            out += chunk
            self.pos += len(chunk)
            n -= len(chunk)
        return bytes(out)

    def readinto(self, buf):
        d = self.read(len(buf))
        buf[:len(d)] = d
        return len(d)

    def read_at(self, off, n):
        self.seek(off)
        return self.read(n)


# ----------------------------------------------------------------------------------- outputs
def write_json(path, obj, indent=None):
    path = Path(path)
    tmp = path.with_suffix(path.suffix + '.part')
    tmp.write_text(json.dumps(obj, indent=indent, separators=(',', ':') if indent is None else None))
    os.replace(tmp, path)


def write_bytes(path, data: bytes):
    path = Path(path)
    tmp = path.with_suffix(path.suffix + '.part')
    tmp.write_bytes(data)
    os.replace(tmp, path)


def fmt_mb(n):
    return f'{n / 1048576:.2f} MB'
