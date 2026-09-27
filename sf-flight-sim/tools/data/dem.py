"""AWS Terrain Tiles (terrarium PNG) download + resampling onto the local grid.

elevation = R*256 + G + B/256 - 32768   (meters; includes bathymetry)
"""
from __future__ import annotations

import io
import math
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from PIL import Image

from common import CACHE, cached_get, log, local_to_lonlat, region_lonlat_bbox

URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'


def lonlat_to_tile(lon, lat, z):
    n = 2 ** z
    x = (np.asarray(lon) + 180.0) / 360.0 * n
    lr = np.radians(np.asarray(lat))
    y = (1.0 - np.log(np.tan(lr) + 1.0 / np.cos(lr)) / math.pi) / 2.0 * n
    return x, y


def tile_range(bbox, z):
    lon0, lat0, lon1, lat1 = bbox
    x0, y0 = lonlat_to_tile(lon0, lat1, z)
    x1, y1 = lonlat_to_tile(lon1, lat0, z)
    return int(math.floor(x0)), int(math.floor(y0)), int(math.floor(x1)), int(math.floor(y1))


def tile_path(z, x, y):
    return CACHE / 'terrarium' / str(z) / f'{x}_{y}.png'


def fetch_tile(z, x, y):
    return cached_get(URL.format(z=z, x=x, y=y), tile_path(z, x, y))


def decode(png_bytes):
    a = np.asarray(Image.open(io.BytesIO(png_bytes)).convert('RGB')).astype(np.float32)
    return a[..., 0] * 256.0 + a[..., 1] + a[..., 2] / 256.0 - 32768.0


def download(bbox, z, workers=12):
    tx0, ty0, tx1, ty1 = tile_range(bbox, z)
    jobs = [(z, x, y) for y in range(ty0, ty1 + 1) for x in range(tx0, tx1 + 1)]
    missing = [j for j in jobs if not tile_path(*j).exists()]
    log(f'terrarium z{z}: {len(jobs)} tiles ({len(missing)} to download)')
    if missing:
        with ThreadPoolExecutor(workers) as ex:
            for i, _ in enumerate(ex.map(lambda j: fetch_tile(*j), missing)):
                if i % 50 == 0:
                    log(f'  z{z} {i}/{len(missing)}')
    return tx0, ty0, tx1, ty1


def mosaic(bbox, z):
    """Returns (elev float32 [H,W], tx0, ty0) — mosaic of all tiles covering bbox."""
    tx0, ty0, tx1, ty1 = download(bbox, z)
    W = (tx1 - tx0 + 1) * 256
    H = (ty1 - ty0 + 1) * 256
    out = np.zeros((H, W), np.float32)
    for ty in range(ty0, ty1 + 1):
        for tx in range(tx0, tx1 + 1):
            out[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = decode(fetch_tile(z, tx, ty))
    return out, tx0, ty0


def sample_mosaic(mos, tx0, ty0, z, lon, lat, order=1):
    """Sample the mosaic at lon/lat arrays. order 1 = bilinear, 3 = cubic (scipy map_coordinates).
    Mercator pixel centers: pixel (i,j) covers [i, i+1) in tile-pixel units -> center at i+0.5."""
    from scipy.ndimage import map_coordinates
    tx, ty = lonlat_to_tile(lon, lat, z)
    px = (tx - tx0) * 256.0 - 0.5
    py = (ty - ty0) * 256.0 - 0.5
    return map_coordinates(mos, [py.ravel(), px.ravel()], order=order, mode='nearest').reshape(np.shape(lon)).astype(np.float32)


def resample_to_grid(reg, n, z, supersample=1, order=1, margin_m=1500.0):
    """Resample terrarium tiles onto the local texel-center grid (n x n) of region reg.
    supersample>1 box-averages s*s sub-samples per texel (anti-aliasing when downsampling)."""
    bbox = region_lonlat_bbox(reg, margin_m)
    mos, tx0, ty0 = mosaic(bbox, z)
    log(f'mosaic z{z}: {mos.shape}, range {mos.min():.1f}..{mos.max():.1f}')
    dx = (reg['maxX'] - reg['minX']) / n
    dz = (reg['maxZ'] - reg['minZ']) / n
    out = np.zeros((n, n), np.float32)
    s = supersample
    offs = (np.arange(s) + 0.5) / s - 0.5
    # process in row bands to limit memory
    band = max(1, 2 ** 22 // (n * s * s))
    for r0 in range(0, n, band):
        r1 = min(n, r0 + band)
        acc = np.zeros((r1 - r0, n), np.float32)
        for oz in offs:
            zs = reg['minZ'] + (np.arange(r0, r1) + 0.5 + oz) * dz
            for ox in offs:
                xs = reg['minX'] + (np.arange(n) + 0.5 + ox) * dx
                X, Z = np.meshgrid(xs, zs)
                lon, lat = local_to_lonlat(X, Z)
                acc += sample_mosaic(mos, tx0, ty0, z, lon, lat, order=order)
        out[r0:r1] = acc / (s * s)
    return out
