#!/usr/bin/env python3
"""DEM pipeline for SF Flight Sim: AWS Terrain Tiles (terrarium) -> public/data/terrain.bin + terrain.json.

    python3 tools/terrain/build_terrain.py            # build (tiles cached in .cache/terrain/)
    python3 tools/terrain/build_terrain.py --check    # only re-print sanity heights of the built file

Three nested grids, all resampled EXACTLY onto the local frame of src/core/geo.js (x east, z south,
metres). Every grid is a vertex lattice: sample (i, j) sits at x = x0 + i*dx, z = z0 + j*dx, and
x0/z0 are integer multiples of dx, so the grids nest (every 4th HI 7.5 m lattice point is a BASE
30 m point, every 8th BASE point is a FAR point) and the runtime's CDLOD vertex lattice
(7.5 m * 2^L) lands on data samples.

    far   240 m   WORLD_BOUNDS grown by 120 km  (z11: Farallones, Mt Diablo, Santa Cruz Mtns, horizon)
    base   30 m   WORLD_BOUNDS                  (z13 source, Gaussian pre-filtered)
    hi    7.5 m   HI_BOUNDS                     (z15 source = USGS 3DEP LiDAR-derived, pre-filtered)

Source: https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png
        height_m = R*256 + G + B/256 - 32768   (includes bathymetry). Pixel values are treated as
        samples at pixel centres (+0.5) of the Web-Mercator tile grid.

Post-processing (baked into terrain.bin):
    * FAR grid is summit-preserving: h = max(gauss, local max - min(40 m, 0.3 max)), so small islands
      (Farallones) and peaks (Mt Diablo) survive the 240 m lattice on the horizon.
    * Shoreline consistency with public/data/landcover.png (DATA agent; re-run this script when it
      changes): clearly-land samples are lifted to >= +0.5 m (the sea plane at y = 0 must not flood
      Oakland airport's fill), sea-level water margins (marinas, tidal channels, mudflats) are lowered
      below 0 so the sea plane shows water where the imagery does. Lakes/reservoirs/salt ponds at
      elevation are left alone.
    * Inland depressions east of the Bay (Sacramento-San Joaquin Delta islands, ~-5 m behind levees
      the 240 m grid cannot resolve) are raised to +0.6 m so the sea plane does not flood them.

Encoding (terrain.bin = concatenation of one zlib stream per grid; terrain.json has the offsets):
    q = round(height_m * 10) as int (decimetres), clamped to [-300 m, 3000 m] (deep Pacific is invisible)
    residual r = q - pred, planar predictor pred = left + up - upleft (row 0: left, col 0: up, [0,0]: 0)
    zigzag u = (r << 1) ^ (r >> 31) (fits uint16), stored as two byte planes (all low bytes, then
    all high bytes) and compressed with zlib level 9 (the browser inflates with
    DecompressionStream('deflate'); see src/world/terrain/data.js).
"""
from __future__ import annotations

import argparse
import io
import json
import math
import ssl
import sys
import time
import urllib.request
import zlib
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / '.cache' / 'terrain'
OUT_DIR = ROOT / 'public' / 'data'
SHOTS = ROOT / 'shots'
CA_BUNDLE = '/root/.ccr/ca-bundle.crt'
TILE_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'

# ---------------------------------------------------------------------------------------------
# Projection: exact replica of src/core/geo.js (tools/README.md)
# ---------------------------------------------------------------------------------------------
LAT0, LON0 = 37.6213, -122.3790
_phi = math.radians(LAT0)
M_PER_DEG_LAT = 111132.954 - 559.822 * math.cos(2 * _phi) + 1.175 * math.cos(4 * _phi)
M_PER_DEG_LON = 111412.84 * math.cos(_phi) - 93.5 * math.cos(3 * _phi) + 0.118 * math.cos(5 * _phi)


def to_local(lat, lon):
    return ((np.asarray(lon, np.float64) - LON0) * M_PER_DEG_LON, -(np.asarray(lat, np.float64) - LAT0) * M_PER_DEG_LAT)


def to_latlon(x, z):
    return (LAT0 - np.asarray(z, np.float64) / M_PER_DEG_LAT, LON0 + np.asarray(x, np.float64) / M_PER_DEG_LON)


def bounds_from_latlon(south, north, west, east):
    x0, z1 = to_local(south, west)
    x1, z0 = to_local(north, east)
    return dict(minX=float(x0), maxX=float(x1), minZ=float(z0), maxZ=float(z1))


WORLD_BOUNDS = bounds_from_latlon(37.45, 37.96, -122.65, -122.10)
HI_BOUNDS = bounds_from_latlon(37.585, 37.845, -122.535, -122.345)
FAR_MARGIN = 120_000.0

Q_SCALE = 10  # decimetres
H_MIN, H_MAX = -300.0, 3000.0

# Sanity points: (name, lat, lon, expected, tolerance, summit search radius m (0 = value at point))
SANITY = [
    ('Twin Peaks', 37.7544, -122.4477, 280, 25, 400),
    ('Mt Davidson', 37.7383, -122.4546, 283, 25, 300),
    ('Mt Tam East Peak', 37.9291, -122.5780, 780, 40, 300),
    ('San Bruno Mtn', 37.6878, -122.4337, 400, 40, 600),
    ('Golden Gate channel', 37.8175, -122.4780, -100, 30, 0),
    ('mid-Bay', 37.75, -122.35, -10, 10, 0),
    ('SFO', 37.6213, -122.3790, 3.5, 3, 0),
    ('Mt Diablo', 37.8816, -121.9142, 1173, 80, 1500),
    ('SE Farallon', 37.6989, -123.0034, 60, 60, 1500),
    ('Alcatraz', 37.8267, -122.4230, 35, 20, 200),
    ('Ocean Beach surf', 37.7600, -122.5140, -3, 6, 0),
]


def log(*a):
    print(time.strftime('%H:%M:%S'), *a, flush=True)


# ---------------------------------------------------------------------------------------------
# Web Mercator tiles
# ---------------------------------------------------------------------------------------------
def merc_px(lat, lon, z):
    """Global Web-Mercator pixel coordinates at zoom z; pixel k covers [k, k+1) (centre k+0.5)."""
    n = 256.0 * (2 ** z)
    lat = np.radians(np.asarray(lat, np.float64))
    px = (np.asarray(lon, np.float64) + 180.0) / 360.0 * n
    py = (1.0 - np.log(np.tan(lat) + 1.0 / np.cos(lat)) / math.pi) / 2.0 * n
    return px, py


_ssl_ctx = None


def _ctx():
    global _ssl_ctx
    if _ssl_ctx is None:
        _ssl_ctx = ssl.create_default_context(cafile=CA_BUNDLE) if Path(CA_BUNDLE).exists() else ssl.create_default_context()
    return _ssl_ctx


def fetch_tile(z, x, y):
    """Terrarium tile -> float32 (256, 256) heights (cached on disk)."""
    path = CACHE / 'terrarium' / str(z) / str(x) / f'{y}.png'
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        url = TILE_URL.format(z=z, x=x, y=y)
        for attempt in range(5):
            try:
                with urllib.request.urlopen(url, context=_ctx(), timeout=60) as r:
                    data = r.read()
                break
            except Exception as e:  # noqa: BLE001 - retry any transport error
                if attempt == 4:
                    raise
                log(f'retry {url}: {e}')
                time.sleep(2 * (attempt + 1))
        tmp = path.with_suffix('.tmp')
        tmp.write_bytes(data)
        tmp.rename(path)
    rgb = np.asarray(Image.open(path).convert('RGB'), dtype=np.float64)
    return (rgb[..., 0] * 256.0 + rgb[..., 1] + rgb[..., 2] / 256.0 - 32768.0).astype(np.float32)


def mosaic(z, tx0, tx1, ty0, ty1):
    """Height mosaic of tiles [tx0..tx1] x [ty0..ty1] (inclusive) at zoom z."""
    nx, ny = tx1 - tx0 + 1, ty1 - ty0 + 1
    out = np.zeros((ny * 256, nx * 256), np.float32)
    jobs = [(tx, ty) for ty in range(ty0, ty1 + 1) for tx in range(tx0, tx1 + 1)]
    log(f'  z{z}: {len(jobs)} tiles ({nx}x{ny})')
    with ThreadPoolExecutor(8) as ex:
        tiles = list(ex.map(lambda t: fetch_tile(z, t[0], t[1]), jobs))
    for (tx, ty), t in zip(jobs, tiles):
        out[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = t
    return out


# ---------------------------------------------------------------------------------------------
# Grids
# ---------------------------------------------------------------------------------------------
def lattice(bounds, dx, margin=0.0):
    """Vertex lattice covering bounds (+margin): x0, z0 multiples of dx."""
    i0 = math.floor((bounds['minX'] - margin) / dx)
    i1 = math.ceil((bounds['maxX'] + margin) / dx)
    j0 = math.floor((bounds['minZ'] - margin) / dx)
    j1 = math.ceil((bounds['maxZ'] + margin) / dx)
    return dict(x0=i0 * dx, z0=j0 * dx, dx=dx, nx=i1 - i0 + 1, nz=j1 - j0 + 1)


def build_grid(name, g, zoom, sigma_scale=0.42, summit_keep=None, with_zero_mask=False):
    """Resamples terrarium tiles at `zoom` onto lattice g (Gaussian pre-filter, then bilinear).
    summit_keep (m): also keep max(source max within the sample's cell) - summit_keep.
    with_zero_mask: also return where the raw source is exactly 0 (z11+ tiles have no offshore
    bathymetry: the open Pacific reads 0 there)."""
    xs = g['x0'] + np.arange(g['nx']) * g['dx']
    zs = g['z0'] + np.arange(g['nz']) * g['dx']
    lat_n, lon_w = to_latlon(xs[0], zs[0])
    lat_s, lon_e = to_latlon(xs[-1], zs[-1])
    px0, py0 = merc_px(lat_n, lon_w, zoom)
    px1, py1 = merc_px(lat_s, lon_e, zoom)
    pad = 8
    tx0, tx1 = int((px0 - pad) // 256), int((px1 + pad) // 256)
    ty0, ty1 = int((py0 - pad) // 256), int((py1 + pad) // 256)
    log(f'{name}: {g["nx"]}x{g["nz"]} @ {g["dx"]} m from z{zoom}')
    m = mosaic(zoom, tx0, tx1, ty0, ty1)
    # source pixel size (m) at the grid's centre latitude
    lat_c = 0.5 * (lat_n + lat_s)
    src_px = 40075016.686 * math.cos(math.radians(lat_c)) / (256 * 2 ** zoom)
    ratio = g['dx'] / src_px
    raw = m
    if ratio > 1.2:
        sigma = sigma_scale * ratio
        log(f'  pre-filter sigma {sigma:.2f} px (output {g["dx"]} m / source {src_px:.1f} m)')
        m = ndimage.gaussian_filter(m.astype(np.float64), sigma, mode='nearest').astype(np.float32)
    X, Z = np.meshgrid(xs, zs)
    lat, lon = to_latlon(X, Z)
    px, py = merc_px(lat, lon, zoom)
    # array index of a global pixel coordinate p is p - 0.5 (values are pixel-centre samples)
    col = px - tx0 * 256 - 0.5
    row = py - ty0 * 256 - 0.5
    h = ndimage.map_coordinates(m, [row.ravel(), col.ravel()], order=1, mode='nearest').reshape(X.shape)
    if summit_keep is not None:
        size = int(math.ceil(ratio)) + 1
        mx = ndimage.maximum_filter(raw, size=size, mode='nearest')
        hmax = ndimage.map_coordinates(mx, [row.ravel(), col.ravel()], order=0, mode='nearest').reshape(X.shape)
        lifted = np.where(hmax > 0, np.maximum(h, hmax - np.minimum(summit_keep, 0.3 * hmax)), h)
        log(f'  summit-preserving: {(lifted > h + 1).sum()} samples raised (max +{(lifted - h).max():.0f} m)')
        h = lifted
    h = np.clip(h, H_MIN, H_MAX).astype(np.float32)
    if with_zero_mask:
        zero = ndimage.maximum_filter(np.abs(raw), size=5, mode='nearest') == 0
        zm = ndimage.map_coordinates(zero.astype(np.uint8), [row.ravel(), col.ravel()], order=0, mode='nearest').reshape(X.shape) > 0
        return h, zm
    return h


def load_landcover_water():
    """Water fraction (0..1) from public/data/landcover.png + its bounds, or None."""
    png, meta = OUT_DIR / 'landcover.png', OUT_DIR / 'landcover.json'
    if not png.exists() or not meta.exists():
        log('landcover.png not found: skipping shoreline consistency')
        return None
    m = json.loads(meta.read_text())
    w = np.asarray(Image.open(png).convert('RGBA'))[..., 0].astype(np.float32) / 255.0
    return w, m['bounds']


def shoreline_consistency(g, water):
    """Makes the DEM agree with the landcover coastline (see module docstring)."""
    wf, b = water
    hgt, wid = wf.shape
    xs = g['x0'] + np.arange(g['nx']) * g['dx']
    zs = g['z0'] + np.arange(g['nz']) * g['dx']
    X, Z = np.meshgrid(xs, zs)
    u = (X - b['minX']) / (b['maxX'] - b['minX']) * wid - 0.5
    v = (Z - b['minZ']) / (b['maxZ'] - b['minZ']) * hgt - 0.5
    inside = (u >= -0.5) & (v >= -0.5) & (u <= wid - 0.5) & (v <= hgt - 0.5)
    W = ndimage.map_coordinates(wf, [v.ravel(), u.ravel()], order=1, mode='nearest').reshape(X.shape)
    h = g['h'].astype(np.float64)
    # land floor: fully land (W <= 0.2) -> >= +0.5 m, fading out by W = 0.45
    wl = np.clip((0.45 - W) / 0.25, 0, 1) * inside
    lift = wl * np.maximum(0.5 - h, 0)
    # sea-level water margins: W >= 0.85 and h < 1.2 m -> <= -0.6 m (fading in from W = 0.6 / h = 1.2)
    ww = np.clip((W - 0.6) / 0.25, 0, 1) * np.clip((1.2 - h) / 0.6, 0, 1) * inside
    drop = ww * np.maximum(h + 0.6, 0)
    out = h + lift - drop
    log(f'  {g["name"]}: shoreline consistency lifted {(lift > 0.05).sum()} samples, lowered {(drop > 0.05).sum()}')
    g['h'] = out.astype(np.float32)


def raise_inland(g, min_x=52000.0, floor=0.6):
    xs = g['x0'] + np.arange(g['nx']) * g['dx']
    cols = xs >= min_x
    if cols.any():
        sub = g['h'][:, cols]
        n = (sub < floor).sum()
        g['h'][:, cols] = np.maximum(sub, floor)
        log(f'  {g["name"]}: raised {n} inland samples east of x = {min_x / 1000:.0f} km')


# ---------------------------------------------------------------------------------------------
# Encoding
# ---------------------------------------------------------------------------------------------
def encode(h):
    q = np.round(h.astype(np.float64) * Q_SCALE).astype(np.int64)
    pred = np.zeros_like(q)
    pred[0, 1:] = q[0, :-1]
    pred[1:, 0] = q[:-1, 0]
    pred[1:, 1:] = q[1:, :-1] + q[:-1, 1:] - q[:-1, :-1]
    r = q - pred
    if np.abs(r).max() >= 32768:
        raise ValueError(f'residual out of int16 range: {np.abs(r).max()}')
    u = ((r << 1) ^ (r >> 63)).astype(np.uint16)
    planes = np.concatenate([(u & 0xFF).astype(np.uint8).ravel(), (u >> 8).astype(np.uint8).ravel()])
    return zlib.compress(planes.tobytes(), 9), q


def decode(buf, nx, nz):
    """Reference decoder (mirrors src/world/terrain/data.js)."""
    planes = np.frombuffer(zlib.decompress(buf), np.uint8)
    n = nx * nz
    u = planes[:n].astype(np.int64) | (planes[n:].astype(np.int64) << 8)
    r = ((u >> 1) ^ -(u & 1)).reshape(nz, nx)
    q = np.zeros_like(r)
    q[0] = np.cumsum(r[0])
    q[:, 0] = np.cumsum(r[:, 0])
    # planar predictor: q[i,j] = r + q[i,j-1] + q[i-1,j] - q[i-1,j-1]
    # => d[i,j] = q[i,j] - q[i-1,j] satisfies d[i,j] = r[i,j] + d[i,j-1]  (cumsum along rows)
    for i in range(1, nz):
        d = np.cumsum(r[i, 1:]) + (q[i, 0] - q[i - 1, 0])
        q[i, 1:] = q[i - 1, 1:] + d
    return q.astype(np.float32) / Q_SCALE


# ---------------------------------------------------------------------------------------------
# Sampling / checks / quick-looks
# ---------------------------------------------------------------------------------------------
def sample(grids, x, z):
    """Bilinear height from the finest grid containing (x, z) (same rule as the runtime)."""
    for g in grids:  # finest first
        fx = (x - g['x0']) / g['dx']
        fz = (z - g['z0']) / g['dx']
        if 0 <= fx <= g['nx'] - 1 and 0 <= fz <= g['nz'] - 1:
            i = min(int(fx), g['nx'] - 2)
            j = min(int(fz), g['nz'] - 2)
            tx, tz = fx - i, fz - j
            h = g['h']
            a = h[j, i] * (1 - tx) + h[j, i + 1] * tx
            b = h[j + 1, i] * (1 - tx) + h[j + 1, i + 1] * tx
            return float(a * (1 - tz) + b * tz), g['name']
    return float('nan'), None


def sanity(grids):
    ok = True
    for name, lat, lon, exp, tol, radius in SANITY:
        x, z = (float(v) for v in to_local(lat, lon))
        h, src = sample(grids, x, z)
        extra = ''
        best = h
        if radius > 0:  # summit: the listed coordinate may sit a little off the top
            step = 7.5 if radius <= 600 else 60.0
            n = int(radius / step)
            for dj in range(-n, n + 1):
                for di in range(-n, n + 1):
                    if di * di + dj * dj <= n * n:
                        best = max(best, sample(grids, x + di * step, z + dj * step)[0])
            extra = f'  summit within {radius} m: {best:7.1f} m'
        good = abs(best - exp) <= tol
        ok &= good
        print(f'  {name:20s} ({lat:.4f},{lon:.4f}) x={x:9.1f} z={z:9.1f}  {h:8.1f} m [{src}]{extra}  expect ~{exp}  {"ok" if good else "CHECK"}')
    return ok


def hillshade(h, dx, path, vmin=None, vmax=None, max_side=1600):
    step = max(1, int(math.ceil(max(h.shape) / max_side)))
    hs = h[::step, ::step].astype(np.float64)
    d = dx * step
    gz, gx = np.gradient(hs, d)
    nx, ny, nz = -gx, np.ones_like(hs), -gz
    n = np.sqrt(nx * nx + ny * ny + nz * nz)
    L = np.array([-0.6, 0.6, -0.55])  # light from the north-west (x east, z south)
    L /= np.linalg.norm(L)
    shade = np.clip((nx * L[0] + ny * L[1] + nz * L[2]) / n, 0, 1)
    vmin = hs.min() if vmin is None else vmin
    vmax = hs.max() if vmax is None else vmax
    t = np.clip((hs - 0) / max(vmax, 1), 0, 1)
    land = np.stack([0.35 + 0.5 * t, 0.55 + 0.25 * t, 0.3 + 0.3 * t], -1)
    tw = np.clip(-hs / 120.0, 0, 1)[..., None]
    water = np.stack([0.45 - 0.35 * tw[..., 0], 0.65 - 0.4 * tw[..., 0], 0.85 - 0.35 * tw[..., 0]], -1)
    col = np.where((hs > 0)[..., None], land, water)
    img = col * (0.35 + 0.75 * shade[..., None])
    Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).save(path)
    log(f'  quick-look {path.relative_to(ROOT)} ({hs.shape[1]}x{hs.shape[0]})')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--check', action='store_true', help='only re-check the built terrain.bin')
    args = ap.parse_args()
    bin_path, json_path = OUT_DIR / 'terrain.bin', OUT_DIR / 'terrain.json'

    if args.check:
        meta = json.loads(json_path.read_text())
        blob = bin_path.read_bytes()
        grids = []
        for g in meta['grids']:
            h = decode(blob[g['byteOffset']:g['byteOffset'] + g['byteLength']], g['nx'], g['nz'])
            grids.append({**g, 'h': h})
        order = {'hi': 0, 'base': 1, 'far': 2}
        grids.sort(key=lambda g: order[g['name']])
        sys.exit(0 if sanity(grids) else 1)

    specs = [
        ('far', lattice(WORLD_BOUNDS, 240.0, FAR_MARGIN), 11),
        ('base', lattice(WORLD_BOUNDS, 30.0), 13),
        ('hi', lattice(HI_BOUNDS, 7.5), 15),
    ]
    grids = []
    water = load_landcover_water()
    for name, g, zoom in specs:
        if name == 'far':
            h, zero = build_grid(name, g, zoom, summit_keep=40.0, with_zero_mask=True)
            h10 = build_grid('far (z10 bathymetry fill)', g, 10)
            fill = zero & (h10 < -2)
            # feather the fill so the seam between sources is smooth
            wgt = ndimage.gaussian_filter(fill.astype(np.float32), 2.0)
            h = (h * (1 - wgt) + h10 * wgt).astype(np.float32)
            h[fill] = h10[fill]
            log(f'  far: {fill.sum()} offshore samples filled from z10 bathymetry')
        else:
            h = build_grid(name, g, zoom)
        gg = {'name': name, **g, 'zoom': zoom, 'h': h}
        if water is not None and name != 'far':
            shoreline_consistency(gg, water)
        raise_inland(gg)
        grids.append(gg)
        log(f'  {name}: min {gg["h"].min():.1f} max {gg["h"].max():.1f}')

    fine_first = sorted(grids, key=lambda g: g['dx'])
    log('sanity (float grids):')
    sanity(fine_first)

    blob = bytearray()
    meta_grids = []
    for g in grids:
        buf, q = encode(g['h'])
        back = decode(buf, g['nx'], g['nz'])
        err = np.abs(back - q / Q_SCALE).max()
        assert err < 1e-4, f'{g["name"]}: decode mismatch {err}'
        meta_grids.append({
            'name': g['name'], 'x0': g['x0'], 'z0': g['z0'], 'dx': g['dx'], 'nx': g['nx'], 'nz': g['nz'],
            'byteOffset': len(blob), 'byteLength': len(buf), 'sourceZoom': g['zoom'],
            'min': round(float(g['h'].min()), 1), 'max': round(float(g['h'].max()), 1),
        })
        log(f'  {g["name"]}: {g["nx"] * g["nz"]} samples -> {len(buf) / 1e6:.2f} MB ({8 * len(buf) / (g["nx"] * g["nz"]):.2f} bit/sample)')
        blob += buf
        g['h'] = back  # check with what the runtime will see
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    bin_path.write_bytes(bytes(blob))
    meta = {
        'format': 'sf-terrain', 'version': 1,
        'encoding': {
            'type': 'int16-planar-zigzag-planes-zlib', 'scale': 1 / Q_SCALE,
            'note': 'q=round(h*10); r=q-(left+up-upleft) (row0: left, col0: up); u=zigzag(r) uint16; '
                    'bytes = [u & 255 for all] + [u >> 8 for all]; zlib stream per grid (DecompressionStream "deflate")',
        },
        'lattice': 'sample (i,j) at x = x0 + i*dx, z = z0 + j*dx; row j=0 is the NORTH edge (minZ)',
        'grids': meta_grids,
        'worldBounds': WORLD_BOUNDS, 'hiBounds': HI_BOUNDS,
        'source': 'AWS Terrain Tiles (terrarium; 3DEP/NED, SRTM, GMTED, ETOPO1, NOAA coastal DEMs) — https://registry.opendata.aws/terrain-tiles/',
        'generated': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
    }
    json_path.write_text(json.dumps(meta, indent=1))
    log(f'wrote {bin_path.relative_to(ROOT)} ({len(blob) / 1e6:.2f} MB) and {json_path.relative_to(ROOT)}')
    log('sanity (decoded, as shipped):')
    sanity(fine_first)

    SHOTS.mkdir(exist_ok=True)
    for g in grids:
        hillshade(g['h'], g['dx'], SHOTS / f'terrain-{g["name"]}-hillshade.png')


if __name__ == '__main__':
    main()
