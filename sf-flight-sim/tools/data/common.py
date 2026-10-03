"""Shared helpers for the SF Flight Sim data pipelines (tools/data/*.py).

Everything here mirrors src/core/geo.js EXACTLY (see tools/README.md): local frame in meters,
+X east, +Z south (north = -Z), origin at SFO. Rasters: row 0 = north edge (minZ), column 0 =
west edge (minX), pixel centres at +0.5.
"""
from __future__ import annotations

import math
import os
import sys
import time
from dataclasses import dataclass

import numpy as np

# --- paths ---------------------------------------------------------------------------------
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
CACHE = os.path.join(ROOT, '.cache', 'data')
PUBLIC = os.path.join(ROOT, 'public', 'data')
SHOTS = os.path.join(ROOT, 'shots')
os.makedirs(CACHE, exist_ok=True)
os.makedirs(PUBLIC, exist_ok=True)

# --- projection (== src/core/geo.js) ----------------------------------------------------------
LAT0, LON0 = 37.6213, -122.3790
_phi = math.radians(LAT0)
M_PER_DEG_LAT = 111132.954 - 559.822 * math.cos(2 * _phi) + 1.175 * math.cos(4 * _phi)
M_PER_DEG_LON = 111412.84 * math.cos(_phi) - 93.5 * math.cos(3 * _phi) + 0.118 * math.cos(5 * _phi)


def to_local(lat, lon):
    """lat/lon (deg, scalars or numpy arrays) -> (x east, z south) meters."""
    return ((np.asarray(lon) - LON0) * M_PER_DEG_LON, -(np.asarray(lat) - LAT0) * M_PER_DEG_LAT)


def to_latlon(x, z):
    """local (x, z) meters -> (lat, lon) degrees."""
    return (LAT0 - np.asarray(z) / M_PER_DEG_LAT, LON0 + np.asarray(x) / M_PER_DEG_LON)


@dataclass(frozen=True)
class Box:
    south: float
    north: float
    west: float
    east: float

    @property
    def local(self):
        """{minX,maxX,minZ,maxZ} like boundsFromLatLon() in geo.js (minZ = north edge)."""
        x0, z1 = to_local(self.south, self.west)
        x1, z0 = to_local(self.north, self.east)
        return dict(minX=float(x0), maxX=float(x1), minZ=float(z0), maxZ=float(z1))

    @property
    def latlon(self):
        return dict(south=self.south, north=self.north, west=self.west, east=self.east)


WORLD = Box(37.45, 37.96, -122.65, -122.10)
HI = Box(37.585, 37.845, -122.535, -122.345)


@dataclass(frozen=True)
class Grid:
    """A north-up raster over a local box. Pixel (r, c) centre = (minX + (c+.5)*px, minZ + (r+.5)*pz)."""
    minX: float
    maxX: float
    minZ: float
    maxZ: float
    width: int
    height: int

    @staticmethod
    def over(box: Box, meters: float) -> 'Grid':
        b = box.local
        w = int(round((b['maxX'] - b['minX']) / meters))
        h = int(round((b['maxZ'] - b['minZ']) / meters))
        return Grid(b['minX'], b['maxX'], b['minZ'], b['maxZ'], w, h)

    @staticmethod
    def sized(box: Box, width: int, height: int) -> 'Grid':
        b = box.local
        return Grid(b['minX'], b['maxX'], b['minZ'], b['maxZ'], width, height)

    @property
    def px(self):
        return (self.maxX - self.minX) / self.width

    @property
    def pz(self):
        return (self.maxZ - self.minZ) / self.height

    def centers(self, r0=0, r1=None):
        """(X, Z) 2-D arrays of pixel-centre local coordinates for rows r0..r1."""
        r1 = self.height if r1 is None else r1
        xs = self.minX + (np.arange(self.width) + 0.5) * self.px
        zs = self.minZ + (np.arange(r0, r1) + 0.5) * self.pz
        return np.meshgrid(xs, zs)

    def to_pixel(self, x, z):
        """local -> fractional (col, row) in pixel units where integer+0.5 is a pixel centre."""
        return ((np.asarray(x) - self.minX) / self.px, (np.asarray(z) - self.minZ) / self.pz)

    def meta(self):
        return dict(width=self.width, height=self.height,
                    bounds=dict(minX=self.minX, maxX=self.maxX, minZ=self.minZ, maxZ=self.maxZ),
                    pixelSizeX=self.px, pixelSizeZ=self.pz)


# --- misc ---------------------------------------------------------------------------------------
_t0 = time.time()


def log(*a):
    print(f'[{time.time() - _t0:7.1f}s]', *a, file=sys.stderr, flush=True)


def ensure_ca_env():
    """GDAL/curl/pyarrow need the proxy CA bundle; never disable verification."""
    ca = '/root/.ccr/ca-bundle.crt'
    if os.path.exists(ca):
        for k in ('CURL_CA_BUNDLE', 'REQUESTS_CA_BUNDLE', 'AWS_CA_BUNDLE', 'GDAL_CURL_CA_BUNDLE', 'SSL_CERT_FILE'):
            os.environ.setdefault(k, ca)
    os.environ.setdefault('AWS_NO_SIGN_REQUEST', 'YES')
    os.environ.setdefault('GDAL_DISABLE_READDIR_ON_OPEN', 'EMPTY_DIR')
    os.environ.setdefault('CPL_VSIL_CURL_ALLOWED_EXTENSIONS', '.tif,.tiff,.json')


def write_json(path, obj):
    import json
    tmp = path + '.tmp'
    with open(tmp, 'w') as f:
        json.dump(obj, f, indent=1)
    os.replace(tmp, path)


def atomic_save(path, writer):
    """writer(tmp_path) then rename, so pollers never see half-written files."""
    base, ext = os.path.splitext(path)
    tmp = f'{base}.tmp{ext}'
    writer(tmp)
    os.replace(tmp, path)


def hash01(ids):
    """Deterministic pseudo-random 0..1 per string id (FNV-1a 32-bit)."""
    out = np.empty(len(ids), np.float64)
    for i, s in enumerate(ids):
        h = 2166136261
        for ch in s.encode():
            h = ((h ^ ch) * 16777619) & 0xFFFFFFFF
        out[i] = h / 4294967296.0
    return out
