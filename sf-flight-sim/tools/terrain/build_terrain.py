#!/usr/bin/env python3
"""SF Flight Sim — terrain DEM pipeline (owner: terrain agent).

Builds public/data/terrain.bin + terrain.json: three nested height grids (real elevation AND
bathymetry) resampled exactly onto the simulator's local frame (src/core/geo.js):

    FAR   240 m  over +-122.9 km around the origin (SFO)   — horizon: Farallones, Diablo, Santa Cruz Mtns
    BASE   30 m  over WORLD_BOUNDS                          — the whole flyable map
    HI     10 m  over HI_BOUNDS                             — SF, Golden Gate, Marin Headlands, SFO

Source: AWS Terrain Tiles (Mapzen "terrarium" PNG: h = R*256 + G + B/256 - 32768 m), cached in
.cache/terrain/terrarium/{z}/{x}/{y}.png. Each grid is sampled from a zoom with 2-4 source pixels per
output sample, Gaussian-prefiltered (anti-aliasing) then bilinearly interpolated at the exact sample
positions (sample (i, j) = texel centre: x = minX + (i + 0.5) * spacing, z = minZ + (j + 0.5) * spacing;
row 0 = NORTH edge, column 0 = WEST edge — same raster convention as every other data file).

Encoding (see src/world/terrain/codec.js for the decoder):
    q = round(h / 0.1)  as int16 (decimetres, clamped to +-3276.7 m)
    r = q - MED(left, up, upLeft)   (LOCO-I median edge predictor; first row: left, first column: up)
    r wrapped to int16, zig-zagged to uint16, split into a low-byte plane then a high-byte plane,
    zlib-deflated (level 9). The bin is the concatenation of the blocks; terrain.json gives the
    byte offset/length of each.

Conformance: inside WORLD_BOUNDS the 0 m contour is pushed onto the data agent's land-cover coastline;
beyond it ESA WorldCover fractions (tools/terrain/build_far.py -> .cache/terrain/far_water.npz) keep
below-sea-level land dry (Delta islands) and low open water wet. Coarse grids keep isolated islands at
their footprint peak, and the Farallones' FAR samples take the cell maximum of a z13 source (patch_islands),
so the SE Farallon keeps its ~109 m summit.
terrain.json also lists terrain.far.jpg (far-ring true colour from build_far.py) when it exists.

Usage:  python3 tools/terrain/build_far.py            # optional, first (far colour + WorldCover)
        python3 tools/terrain/build_terrain.py [--fetch-only] [--quicklook]
Network: needs only https://s3.amazonaws.com/elevation-tiles-prod (proxy/CA from the environment).
"""
from __future__ import annotations

import argparse
import concurrent.futures as cf
import json
import math
import os
import sys
import time
import zlib
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / '.cache' / 'terrain' / 'terrarium'
OUT = ROOT / 'public' / 'data'
QUICKLOOK = ROOT / 'shots'

# ---------------------------------------------------------------- projection (== src/core/geo.js)
LAT0, LON0 = 37.6213, -122.3790
_phi = math.radians(LAT0)
M_PER_DEG_LAT = 111132.954 - 559.822 * math.cos(2 * _phi) + 1.175 * math.cos(4 * _phi)
M_PER_DEG_LON = 111412.84 * math.cos(_phi) - 93.5 * math.cos(3 * _phi) + 0.118 * math.cos(5 * _phi)


def to_local(lat, lon):
    return ((lon - LON0) * M_PER_DEG_LON, -(lat - LAT0) * M_PER_DEG_LAT)


def to_latlon(x, z):
    return (LAT0 - z / M_PER_DEG_LAT, LON0 + x / M_PER_DEG_LON)


def bounds_from_latlon(south, north, west, east):
    sx, sz = to_local(south, west)
    nx, nz = to_local(north, east)
    return dict(minX=sx, maxX=nx, minZ=nz, maxZ=sz)


WORLD_BOUNDS = bounds_from_latlon(37.45, 37.96, -122.65, -122.10)
HI_BOUNDS = bounds_from_latlon(37.585, 37.845, -122.535, -122.345)

# ---------------------------------------------------------------- grid definitions
FAR_HALF = 122_880.0  # 512 * 240 m


def snapped(b, s, margin=0.0):
    """Grid aligned to the s-metre lattice covering bounds b (+ margin)."""
    minX = math.floor((b['minX'] - margin) / s) * s
    maxX = math.ceil((b['maxX'] + margin) / s) * s
    minZ = math.floor((b['minZ'] - margin) / s) * s
    maxZ = math.ceil((b['maxZ'] + margin) / s) * s
    return dict(minX=minX, minZ=minZ, spacing=s, width=int(round((maxX - minX) / s)), height=int(round((maxZ - minZ) / s)))


GRIDS = [
    # name, grid, source zoom, fallback zoom
    ('far', dict(minX=-FAR_HALF, minZ=-FAR_HALF, spacing=240.0, width=1024, height=1024), 11, 10),
    ('base', snapped(WORLD_BOUNDS, 30.0, 60.0), 13, 11),
    ('hi', snapped(HI_BOUNDS, 10.0, 20.0), 15, 13),
]

QUANT = 0.1  # metres per int16 step

# ---------------------------------------------------------------- tiles
TILE_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'


def lonlat_to_px(lon, lat, z):
    """Global web-mercator pixel coordinates (pixel CENTRES at integer + 0.5) at zoom z."""
    n = 256 * 2 ** z
    x = (np.asarray(lon) + 180.0) / 360.0 * n
    lat_r = np.radians(np.asarray(lat))
    y = (1.0 - np.arcsinh(np.tan(lat_r)) / math.pi) / 2.0 * n
    return x, y


def tile_path(z, x, y):
    return CACHE / str(z) / str(x) / f'{y}.png'


def fetch_tile(z, x, y, session):
    p = tile_path(z, x, y)
    if p.exists() and p.stat().st_size > 0:
        return True
    p.parent.mkdir(parents=True, exist_ok=True)
    url = TILE_URL.format(z=z, x=x, y=y)
    for attempt in range(4):
        try:
            r = session.get(url, timeout=60)
            if r.status_code == 200:
                tmp = p.with_suffix('.tmp')
                tmp.write_bytes(r.content)
                tmp.replace(p)
                return True
            if r.status_code in (403, 404):
                return False
        except Exception as e:  # network hiccup: retry
            print(f'  retry {z}/{x}/{y}: {e}', file=sys.stderr)
        time.sleep(1.5 * (attempt + 1))
    return False


def ensure_tiles(z, x0, x1, y0, y1):
    import requests

    need = [(z, x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1) if not tile_path(z, x, y).exists()]
    if not need:
        return
    print(f'  fetching {len(need)} tiles at z{z}…')
    s = requests.Session()
    ca = os.environ.get('REQUESTS_CA_BUNDLE') or ('/root/.ccr/ca-bundle.crt' if Path('/root/.ccr/ca-bundle.crt').exists() else None)
    if ca:
        s.verify = ca
    with cf.ThreadPoolExecutor(8) as ex:
        ok = list(ex.map(lambda t: fetch_tile(*t, s), need))
    print(f'  fetched {sum(ok)}/{len(need)}')


def decode_tile(z, x, y):
    p = tile_path(z, x, y)
    if not p.exists():
        return None
    a = np.asarray(Image.open(p).convert('RGB')).astype(np.float64)
    return (a[..., 0] * 256.0 + a[..., 1] + a[..., 2] / 256.0 - 32768.0).astype(np.float32)


def mosaic(z, lat_min, lat_max, lon_min, lon_max, pad_px=8):
    """Float32 mosaic of the tiles covering the box (+pad). Returns (array, px0, py0) where array[0,0]
    is global pixel (px0, py0). Missing tiles are NaN."""
    gx0, gy0 = lonlat_to_px(lon_min, lat_max, z)
    gx1, gy1 = lonlat_to_px(lon_max, lat_min, z)
    tx0 = int((gx0 - pad_px) // 256)
    tx1 = int((gx1 + pad_px) // 256)
    ty0 = int((gy0 - pad_px) // 256)
    ty1 = int((gy1 + pad_px) // 256)
    ensure_tiles(z, tx0, tx1, ty0, ty1)
    W = (tx1 - tx0 + 1) * 256
    H = (ty1 - ty0 + 1) * 256
    out = np.full((H, W), np.nan, np.float32)
    for tx in range(tx0, tx1 + 1):
        for ty in range(ty0, ty1 + 1):
            t = decode_tile(z, tx, ty)
            if t is not None:
                out[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = t
    return out, tx0 * 256, ty0 * 256


def grid_latlon(g):
    i = np.arange(g['width'], dtype=np.float64)
    j = np.arange(g['height'], dtype=np.float64)
    x = g['minX'] + (i + 0.5) * g['spacing']
    zz = g['minZ'] + (j + 0.5) * g['spacing']
    lat = LAT0 - zz / M_PER_DEG_LAT  # per row
    lon = LON0 + x / M_PER_DEG_LON  # per column
    return lat, lon


def nan_fill(a):
    """Fill NaNs with the nearest valid value (keeps the Gaussian prefilter from spreading NaN)."""
    m = np.isnan(a)
    if not m.any():
        return a
    idx = ndimage.distance_transform_edt(m, return_distances=False, return_indices=True)
    return a[tuple(idx)]


def resample_grid(name, g, z, zfb):
    lat, lon = grid_latlon(g)
    print(f'[{name}] {g["width"]}x{g["height"]} @ {g["spacing"]} m from z{z}')
    src, px0, py0 = mosaic(z, lat.min(), lat.max(), lon.min(), lon.max())
    missing = np.isnan(src)
    # Terrarium quirk: some z11+ ocean tiles hold exactly 0 m where only coarse bathymetry exists
    # (lower zooms have the ETOPO depths). Exact zeros are re-checked against the fallback zoom.
    zeros = src == 0.0
    if missing.any() or zeros.any():
        fb, fpx0, fpy0 = mosaic(zfb, lat.min(), lat.max(), lon.min(), lon.max())
        fb = nan_fill(fb)
        f = 2 ** (z - zfb)

        def fb_at(yy, xx):
            fx = (xx + px0 + 0.5) / f - 0.5 - fpx0
            fy = (yy + py0 + 0.5) / f - 0.5 - fpy0
            return ndimage.map_coordinates(fb, [fy, fx], order=1, mode='nearest')

        if zeros.any():
            yy, xx = np.nonzero(zeros)
            v = fb_at(yy, xx)
            bad = v < -2.0
            missing[yy[bad], xx[bad]] = True
            print(f'  {bad.sum()} zero-filled ocean pixels at z{z} replaced from z{zfb}')
        if missing.any():
            print(f'  {missing.mean() * 100:.2f}% of z{z} missing; filling from z{zfb}')
            yy, xx = np.nonzero(missing)
            src[yy, xx] = fb_at(yy, xx)
    # source pixel size (m) at the grid's centre latitude -> Gaussian prefilter sigma
    lat_c = float(lat.mean())
    px_m = 156543.03392 * math.cos(math.radians(lat_c)) / 2 ** z
    ratio = g['spacing'] / px_m
    sigma = max(0.0, 0.3 * ratio) if ratio > 1.05 else 0.0
    peaks = None
    if ratio > 2.5:
        # coarse grids: remember footprint maxima so small offshore islands (the Farallones) keep
        # their height instead of being averaged into a 15 m pancake
        peaks = ndimage.maximum_filter(src, size=int(math.ceil(ratio)) + 1, mode='nearest')
    if sigma > 0:
        src = ndimage.gaussian_filter(src.astype(np.float64), sigma, mode='nearest').astype(np.float32)
    gx, _ = lonlat_to_px(lon, np.full_like(lon, lat_c), z)
    _, gy = lonlat_to_px(np.full_like(lat, lon[0]), lat, z)
    cx = gx - 0.5 - px0  # array coordinates of pixel centres
    cy = gy - 0.5 - py0
    CY, CX = np.meshgrid(cy, cx, indexing='ij')
    out = ndimage.map_coordinates(src, [CY, CX], order=1, mode='nearest').astype(np.float32)
    if peaks is not None:
        pk = ndimage.map_coordinates(peaks, [CY, CX], order=1, mode='nearest').astype(np.float32)
        seaish = ndimage.uniform_filter((out < -3.0).astype(np.float32), 5, mode='nearest')
        isle = (pk > 5.0) & (out < 0.6 * pk) & (seaish > 0.6)
        out[isle] = np.maximum(out[isle], 0.8 * pk[isle])
        print(f'  {isle.sum()} isolated island samples kept at their peak height')
    print(f'  range {out.min():.1f} .. {out.max():.1f} m (prefilter sigma {sigma:.2f} px, {ratio:.2f} src px/sample)')
    return out


# ---------------------------------------------------------------- coastline conformance
def load_landcover_water(name):
    """Water fraction raster (0..1) + bounds from the DATA agent's landcover PNG (R channel)."""
    png, js = OUT / f'{name}.png', OUT / f'{name}.json'
    if not png.exists() or not js.exists():
        return None
    meta = json.loads(js.read_text())
    a = np.asarray(Image.open(png).convert('RGBA'))  # PIL keeps straight alpha: R is intact
    return meta['bounds'], a[..., 0].astype(np.float32) / 255.0


def smooth01(t):
    t = np.clip(t, 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def conform_coast(name, g, h, covers):
    """Makes the DEM's 0 m contour follow the land-cover coastline (imagery-consistent shores):
    open water below +3 m is pushed under the sea surface (<= -0.3 m), land is lifted above it
    (>= +0.4 m). Inland lakes higher up are left alone."""
    i = np.arange(g['width'])
    j = np.arange(g['height'])
    X = g['minX'] + (i + 0.5) * g['spacing']
    Z = g['minZ'] + (j + 0.5) * g['spacing']
    w = np.full(h.shape, np.nan, np.float32)
    for b, R in covers:  # coarse first, finer rasters override inside their bounds
        H_, W_ = R.shape
        fx = (X - b['minX']) / (b['maxX'] - b['minX']) * W_ - 0.5
        fz = (Z - b['minZ']) / (b['maxZ'] - b['minZ']) * H_ - 0.5
        cx = (fx >= 0) & (fx <= W_ - 1)
        cz = (fz >= 0) & (fz <= H_ - 1)
        if not cx.any() or not cz.any():
            continue
        jj, ii = np.nonzero(cz)[0], np.nonzero(cx)[0]
        FZ, FX = np.meshgrid(fz[jj], fx[ii], indexing='ij')
        w[np.ix_(jj, ii)] = ndimage.map_coordinates(R, [FZ, FX], order=1, mode='nearest')
    known = ~np.isnan(w)
    if not known.any():
        return h
    wk = np.where(known, w, 0.0)
    water = known & (wk >= 0.5) & (h < 3.0)
    land = known & (wk < 0.5)
    lo = -0.3 - 1.2 * smooth01((wk - 0.5) / 0.5)
    hi = 0.4 + 0.6 * smooth01((0.5 - wk) / 0.5)
    out = h.copy()
    out[water] = np.minimum(h[water], lo[water])
    out[land] = np.maximum(h[land], hi[land])
    print(f'  [{name}] coast conformance: {np.sum(water & (h > lo)):,} samples lowered, {np.sum(land & (h < hi)):,} lifted')
    return out


def conform_far(g, h):
    """Beyond the land-cover rasters (FAR grid outside WORLD_BOUNDS): ESA WorldCover fractions from
    build_far.py keep below-sea-level LAND dry (Sacramento–San Joaquin Delta islands, diked salt
    ponds) and push low open water under the sea surface, so the env's y = 0 sea plane matches."""
    f = CACHE.parent / 'far_water.npz'
    if not f.exists():
        print('  (no far_water.npz: run tools/terrain/build_far.py — far conformance skipped)')
        return h
    d = np.load(f)
    if 'land' not in d.files or int(d['n']) != g['width'] or abs(float(d['half']) + g['minX']) > 1e-6:
        print('  far_water.npz does not match the FAR grid: skipped')
        return h
    water = np.nan_to_num(d['water'], nan=0.0)
    land = np.nan_to_num(d['land'], nan=0.0)
    x = g['minX'] + (np.arange(g['width']) + 0.5) * g['spacing']
    z = g['minZ'] + (np.arange(g['height']) + 0.5) * g['spacing']
    X, Z = np.meshgrid(x, z)
    wb = WORLD_BOUNDS
    outside = (X < wb['minX']) | (X > wb['maxX']) | (Z < wb['minZ']) | (Z > wb['maxZ'])
    dry = outside & (land > 0.55) & (water < 0.35) & (h < 0.6)
    wet = outside & (water > 0.6) & (land < 0.3) & (h > -0.4) & (h < 4.0)
    out = h.copy()
    out[dry] = 0.6 + 0.8 * land[dry]
    out[wet] = np.minimum(h[wet], -0.4 - 1.5 * (water[wet] - 0.6))
    print(f'  [far] WorldCover conformance: {dry.sum():,} samples kept dry, {wet.sum():,} lowered')
    return out


# Small offshore islands far outside WORLD_BOUNDS: (name, south, north, west, east, source zoom,
# surveyed summits). The FAR grid's 240 m samples average their summits away (the SE Farallon came
# out at ~53 m), so their texels take the footprint MAXIMUM of a fine source instead. The terrarium
# source itself is smoothed there (its SE Farallon tops out at ~72 m at z13, ~73 m even at z15), so
# an island holding a surveyed summit is rescaled to that height (Tower Hill, SE Farallon: 109 m).
ISLANDS = [('Farallones', 37.685, 37.805, -123.115, -122.985, 13,
            [('SE Farallon (Tower Hill)', 37.6990, -123.0026, 109.0)])]


def patch_islands(g, h):
    """Each FAR sample whose 240 m cell holds a fair share of island ground (>= 12 % above +2 m in the
    z13 source) is raised to the highest source pixel of that cell, so every summit survives as one
    sample at its true height (the bilinear surface peaks there) without fattening the coastline."""
    out = h.copy()
    lat, lon = grid_latlon(g)
    for name, s_, n_, w_, e_, z, summits in ISLANDS:
        rows = np.nonzero((lat >= s_) & (lat <= n_))[0]
        cols = np.nonzero((lon >= w_) & (lon <= e_))[0]
        if not len(rows) or not len(cols):
            continue
        src, px0, py0 = mosaic(z, s_, n_, w_, e_)
        src = nan_fill(src)
        lab, _ = ndimage.label(src > 2.0)
        for sname, slat, slon, sh in summits:
            gx, gy = lonlat_to_px(slon, slat, z)
            cx, cy = int(float(gx) - px0), int(float(gy) - py0)
            ids = lab[max(cy - 10, 0):cy + 11, max(cx - 10, 0):cx + 11]
            ids = ids[ids > 0]
            if not ids.size:
                print(f'  [far] {sname}: no island ground in the source — not corrected')
                continue
            m = lab == np.bincount(ids).argmax()
            k = sh / float(src[m].max())
            print(f'  [far] {sname}: source summit {src[m].max():.1f} m -> {sh:.0f} m (island heights x{k:.2f})')
            src[m] *= k
        px_m = 156543.03392 * math.cos(math.radians((s_ + n_) / 2)) / 2 ** z
        half = 0.5 * g['spacing'] / px_m  # cell half-size in source pixels
        changed = []
        for j in rows:
            for i in cols:
                gx, gy = lonlat_to_px(lon[i], lat[j], z)
                cx, cy = float(gx) - 0.5 - px0, float(gy) - 0.5 - py0
                y0, y1 = int(math.floor(cy - half)), int(math.ceil(cy + half)) + 1
                x0, x1 = int(math.floor(cx - half)), int(math.ceil(cx + half)) + 1
                win = src[max(y0, 0):max(y1, 0), max(x0, 0):max(x1, 0)]
                if win.size == 0:
                    continue
                land = float((win > 2.0).mean())
                peak = float(win.max())
                if land >= 0.12 and peak > out[j, i]:
                    changed.append((round(peak, 1), round(float(out[j, i]), 1)))
                    out[j, i] = peak
        top = max(changed) if changed else None
        print(f'  [far] {name}: {len(changed)} samples raised to their cell peak (highest {top})')
    return out


# ---------------------------------------------------------------- encoding
def encode(h):
    q = np.clip(np.round(h / QUANT), -32767, 32767).astype(np.int32)
    H, W = q.shape
    a = np.zeros_like(q)
    b = np.zeros_like(q)
    c = np.zeros_like(q)
    a[:, 1:] = q[:, :-1]
    b[1:, :] = q[:-1, :]
    c[1:, 1:] = q[:-1, :-1]
    mx = np.maximum(a, b)
    mn = np.minimum(a, b)
    pred = np.where(c >= mx, mn, np.where(c <= mn, mx, a + b - c))
    pred[0, 1:] = q[0, :-1]  # first row: left
    pred[1:, 0] = q[:-1, 0]  # first column: up
    pred[0, 0] = 0
    r = (q - pred).astype(np.int64)
    r = ((r + 32768) % 65536) - 32768  # wrap to int16
    zz = ((r << 1) ^ (r >> 63)).astype(np.uint16)  # zig-zag
    planes = np.concatenate([(zz & 0xFF).astype(np.uint8).ravel(), (zz >> 8).astype(np.uint8).ravel()])
    return zlib.compress(planes.tobytes(), 9)


def decode(buf, W, H):
    """Reference decoder (mirrors src/world/terrain/codec.js) — used for the round-trip check."""
    planes = np.frombuffer(zlib.decompress(buf), np.uint8)
    n = W * H
    zz = planes[:n].astype(np.int32) | (planes[n:].astype(np.int32) << 8)
    r = (zz >> 1) ^ -(zz & 1)
    r = r.reshape(H, W)
    q = np.zeros((H, W), np.int32)
    for y in range(H):  # python loop over rows, vectorised MED needs the row above + sequential left
        row = r[y]
        if y == 0:
            q[0] = np.cumsum(row)
            q[0] = ((q[0] + 32768) % 65536) - 32768
            continue
        up = q[y - 1]
        out = q[y]
        out[0] = ((up[0] + row[0] + 32768) % 65536) - 32768
        left = int(out[0])
        for x in range(1, W):
            a_, b_, c_ = left, int(up[x]), int(up[x - 1])
            if c_ >= max(a_, b_):
                p = min(a_, b_)
            elif c_ <= min(a_, b_):
                p = max(a_, b_)
            else:
                p = a_ + b_ - c_
            v = ((p + int(row[x]) + 32768) % 65536) - 32768
            out[x] = v
            left = v
    return q.astype(np.float32) * QUANT


# ---------------------------------------------------------------- sanity + quicklooks
SANITY = [
    # name, lat, lon, radius (m), kind, lo, hi
    ('Twin Peaks', 37.7520, -122.4475, 300, 'max', 265, 295),
    ('Mt Davidson', 37.7383, -122.4545, 200, 'max', 265, 295),
    ('Mt Tam East Peak', 37.9293, -122.5776, 250, 'max', 740, 800),
    ('San Bruno Mtn', 37.6855, -122.4335, 600, 'max', 370, 415),
    ('Golden Gate channel', 37.8170, -122.4780, 700, 'min', -125, -80),
    ('mid-Bay (Hunters Pt–Alameda)', 37.7200, -122.3200, 300, 'mean', -16, -4),
    ('mid-Bay (San Mateo Br. N)', 37.6200, -122.2700, 300, 'mean', -16, -2),
    ('SFO ARP', 37.6213, -122.3790, 150, 'mean', 1.5, 5.5),
    ('Mt Diablo', 37.8817, -121.9142, 600, 'max', 1050, 1190),
    ('SE Farallon', 37.6989, -123.0034, 600, 'max', 90, 125),
    ('Pacific 25 km W of Ocean Beach', 37.75, -122.80, 1000, 'mean', -80, -20),
]


def sample_grid(h, g, x, z):
    fx = (x - g['minX']) / g['spacing'] - 0.5
    fz = (z - g['minZ']) / g['spacing'] - 0.5
    return ndimage.map_coordinates(h, [np.atleast_1d(fz), np.atleast_1d(fx)], order=1, mode='nearest')


def stat_near(h, g, lat, lon, r, kind):
    x, z = to_local(lat, lon)
    s = g['spacing']
    n = max(2, int(r / s))
    xs = x + np.arange(-n, n + 1) * s
    zs = z + np.arange(-n, n + 1) * s
    X, Z = np.meshgrid(xs, zs)
    m = (X - x) ** 2 + (Z - z) ** 2 <= r * r
    v = sample_grid(h, g, X[m], Z[m])
    return float(dict(max=v.max(), min=v.min(), mean=v.mean())[kind])


def inside(g, x, z, margin=0):
    return (g['minX'] + margin <= x <= g['minX'] + g['width'] * g['spacing'] - margin and
            g['minZ'] + margin <= z <= g['minZ'] + g['height'] * g['spacing'] - margin)


def hillshade(h, spacing, az=315, alt=45, zf=1.5):
    gy, gx = np.gradient(h.astype(np.float64), spacing)
    slope = np.arctan(zf * np.hypot(gx, gy))
    aspect = np.arctan2(-gx, gy)
    azr, altr = math.radians(az), math.radians(alt)
    hs = np.sin(altr) * np.cos(slope) + np.cos(altr) * np.sin(slope) * np.cos(azr - aspect)
    hs = np.clip(hs, 0, 1)
    rgb = np.zeros(h.shape + (3,), np.float64)
    land = h > 0
    rgb[land] = np.array([0.55, 0.62, 0.42]) * 0.35 + 0.65 * hs[land, None]
    depth = np.clip(-h / 120.0, 0, 1)
    sea = np.stack([0.55 - 0.45 * depth, 0.75 - 0.45 * depth, 0.92 - 0.35 * depth], -1)
    rgb[~land] = sea[~land] * (0.75 + 0.25 * hs[~land, None])
    return (np.clip(rgb, 0, 1) * 255).astype(np.uint8)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--quicklook', action='store_true', help='write hillshade PNGs to shots/')
    ap.add_argument('--fetch-only', action='store_true')
    ap.add_argument('--check-decode', action='store_true', help='slow python round-trip of the HI block')
    args = ap.parse_args()

    t0 = time.time()
    grids = {}
    for name, g, z, zfb in GRIDS:
        h = np.clip(resample_grid(name, g, z, zfb), -3000.0, 3200.0)  # int16 decimetres; deep ocean is invisible anyway
        if args.fetch_only:
            continue
        grids[name] = (g, h)
    if args.fetch_only:
        return

    covers = [c for c in (load_landcover_water('landcover'), load_landcover_water('landcover-hi')) if c]
    if covers:
        for name in grids:
            g, h = grids[name]
            grids[name] = (g, conform_coast(name, g, h, covers))
    else:
        print('  (no landcover yet: coastline conformance skipped)')
    g, h = grids['far']
    grids['far'] = (g, patch_islands(g, conform_far(g, h)))

    # sanity: each landmark sampled in the finest grid that contains it
    print('\nSanity checks:')
    failures = 0
    for label, lat, lon, r, kind, lo, hi in SANITY:
        x, z = to_local(lat, lon)
        for name in ('hi', 'base', 'far'):
            g, h = grids[name]
            if inside(g, x, z, r + 2 * g['spacing']):
                v = stat_near(h, g, lat, lon, r, kind)
                ok = lo <= v <= hi
                failures += not ok
                print(f'  {"OK " if ok else "BAD"} {label:34s} {kind:4s} {v:8.1f} m  [{lo}, {hi}]  ({name})')
                break
    if failures:
        print(f'WARNING: {failures} sanity check(s) out of range')

    # encode
    OUT.mkdir(parents=True, exist_ok=True)
    blocks = []
    meta_grids = []
    offset = 16  # 16-byte header
    for name in ('far', 'base', 'hi'):
        g, h = grids[name]
        enc = encode(h)
        meta_grids.append(dict(name=name, minX=g['minX'], minZ=g['minZ'], spacing=g['spacing'], width=g['width'],
                               height=g['height'], offset=offset, byteLength=len(enc), scale=QUANT,
                               min=round(float(h.min()), 1), max=round(float(h.max()), 1)))
        blocks.append(enc)
        offset += len(enc)
        print(f'  {name}: {g["width"]}x{g["height"]} -> {len(enc) / 1e6:.2f} MB ({len(enc) * 8 / h.size:.2f} bits/sample)')
    header = b'SFTR' + (1).to_bytes(4, 'little') + offset.to_bytes(4, 'little') + len(blocks).to_bytes(4, 'little')
    data = header + b''.join(blocks)
    (OUT / 'terrain.bin').write_bytes(data)
    meta = dict(
        version=1,
        format='SFTR1: int16 decimetres, MED predictor residuals, zig-zag uint16, byte planes (lo, hi), zlib',
        source='AWS Terrain Tiles (terrarium; USGS 3DEP, NOAA/GEBCO bathymetry via Mapzen) resampled to the local frame',
        frame='x east, z south (north = -z), metres from SFO ARP 37.6213,-122.3790 (src/core/geo.js)',
        raster='sample (i, j) at x = minX + (i + 0.5) * spacing, z = minZ + (j + 0.5) * spacing; row 0 = north',
        byteLength=len(data),
        grids=meta_grids,
        worldBounds=WORLD_BOUNDS,
        hiBounds=HI_BOUNDS,
        **({'far': dict(file='terrain.far.jpg', bounds=dict(minX=-FAR_HALF, maxX=FAR_HALF, minZ=-FAR_HALF, maxZ=FAR_HALF),
                        source='Sentinel-2 L2A TCI composite Aug-Oct 2025 (ESA Copernicus, via s3://sentinel-cogs), colour-matched to imagery-base.jpg',
                        raster='row 0 = north, pixel centres at +0.5, sRGB')}
           if (OUT / 'terrain.far.jpg').exists() else {}),
        built=time.strftime('%Y-%m-%d'),
    )
    (OUT / 'terrain.json').write_text(json.dumps(meta, indent=1))
    print(f'\nterrain.bin {len(data) / 1e6:.2f} MB written in {time.time() - t0:.0f} s')

    # independent round-trip check of the smallest block via the reference decoder
    if args.check_decode:
        g, h = grids['far']
        m = meta_grids[0]
        d = decode(data[m['offset']:m['offset'] + m['byteLength']], g['width'], g['height'])
        err = np.abs(d - np.round(h / QUANT) * QUANT).max()
        print(f'  far round-trip max error {err:.3f} m')

    if args.quicklook:
        QUICKLOOK.mkdir(exist_ok=True)
        for name in ('far', 'base', 'hi'):
            g, h = grids[name]
            img = hillshade(h, g['spacing'], zf=1.0 if name != 'far' else 3.0)
            im = Image.fromarray(img)
            if max(im.size) > 1800:
                f = 1800 / max(im.size)
                im = im.resize((int(im.size[0] * f), int(im.size[1] * f)), Image.LANCZOS)
            im.save(QUICKLOOK / f'terrain-hillshade-{name}.png')
        print('  quicklooks in shots/terrain-hillshade-*.png')


if __name__ == '__main__':
    main()
