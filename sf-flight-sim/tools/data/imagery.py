"""Sentinel-2 true-colour imagery for the sim.

  python3 tools/data/imagery.py            # fetch (cached) -> composite -> grade -> write outputs
  python3 tools/data/imagery.py --preview  # also write graded crops to shots/imagery-*.png

Pipeline
 1. sentinel.choose_dates(): clear Aug-Oct 2025 acquisitions of the 19:04 UTC orbit (full Bay
    coverage), 10SEG + the 10SEH north sliver, windowed range reads (cached).
 2. Per-pixel robust composite in UTM 10N (10 m): samples flagged by the L2A scene classification
    as cloud / shadow / cirrus / saturated are dropped, then a low-percentile brightness
    reference is taken and only samples within a tolerance band around it are averaged. This
    removes clouds, Karl the Fog, sun glint, boats and cloud shadows while averaging down noise.
 3. Exact reprojection onto the local grid (common.Grid; local -> lat/lon -> UTM, cubic spline).
 4. Colour grade for a plane-window look (gentle dehaze, sRGB tone curve with a soft shoulder,
    mild contrast/saturation), JPEG q90 4:4:4.

Outputs: public/data/imagery-base.jpg (WORLD @ 20 m), imagery-hi.jpg (HI @ 10 m), imagery.json.
"""
from __future__ import annotations

import argparse
import os
import zipfile

import numpy as np
from PIL import Image

from common import CACHE, HI, PUBLIC, SHOTS, WORLD, Grid, log, write_json, atomic_save, to_latlon, to_local
import sentinel

COMPOSITE = os.path.join(CACHE, 'v3_s2_composite_f16.npy')
# SCL classes: 0 nodata, 1 saturated, 2 dark/topo shadow, 3 cloud shadow, 4 vegetation, 5 bare,
# 6 water, 7 unclassified, 8 cloud medium, 9 cloud high, 10 cirrus, 11 snow (bright roofs!)
BAD_SCL = (0, 1, 3, 8, 9, 10)


def npz_memmap(path, key):
    """Memory-maps one member of an UNCOMPRESSED .npz (np.savez) without loading it."""
    with zipfile.ZipFile(path) as zf:
        info = zf.getinfo(key + '.npy')
        assert info.compress_type == zipfile.ZIP_STORED
    with open(path, 'rb') as f:
        f.seek(info.header_offset)
        hdr = f.read(30)
        n_name = int.from_bytes(hdr[26:28], 'little')
        n_extra = int.from_bytes(hdr[28:30], 'little')
        start = info.header_offset + 30 + n_name + n_extra
        f.seek(start)
        version = np.lib.format.read_magic(f)
        shape, fortran, dtype = (np.lib.format.read_array_header_1_0(f) if version == (1, 0)
                                 else np.lib.format.read_array_header_2_0(f))
        off = f.tell()
    return np.memmap(path, dtype=dtype, mode='r', offset=off, shape=shape, order='F' if fortran else 'C')


def _lower_ref(b, n, q):
    """Fast nan-aware q-quantile (nearest-lower rank) along axis 0; NaNs sort last.
    q may be a scalar or a per-pixel array."""
    srt = np.sort(np.where(np.isnan(b), np.inf, b), axis=0)
    idx = np.clip(np.floor(q * (n - 1)).astype(np.int64), 0, b.shape[0] - 1)
    ref = np.take_along_axis(srt, idx[None], 0)[0]
    return np.where(np.isfinite(ref), ref, 0.0)


# composite reference percentile: land 40 % (clouds, fog and glint are much more common than
# unflagged shadows); open water 15 % (haze, fog veils, glint and whitecaps only ever brighten it)
Q_LAND, Q_WATER = 0.40, 0.15


def composite(paths, strip=192, water_only=False):
    """Robust multi-date composite -> float16 (rows, cols, 3) reflectance (R, G, B).
    water_only: use the open-water percentile/tolerance for EVERY pixel (blended in later wherever
    the land-cover says water, so surf zones and shore water get the clean low-percentile look)."""
    path = COMPOSITE.replace('.npy', '_water.npy') if water_only else COMPOSITE
    key = sorted(os.path.basename(p) for p in paths) + [f'q{Q_LAND}/{Q_WATER}' + ('/water' if water_only else '')]
    if os.path.exists(path) and os.path.getmtime(path) > max(os.path.getmtime(p) for p in paths):
        meta = np.load(path + '.dates.npy', allow_pickle=True).tolist()
        if sorted(meta) == sorted(key):
            log('composite: cached', os.path.basename(path))
            return np.load(path, mmap_mode='r')
    mm = {k: [npz_memmap(p, k) for p in paths] for k in ('B04', 'B03', 'B02', 'SCL')}
    rows, cols = mm['B04'][0].shape
    out = np.zeros((rows, cols, 3), np.float16)
    D = len(paths)
    for r0 in range(0, rows, strip):
        r1 = min(rows, r0 + strip)
        rgb = np.stack([np.stack([m[r0:r1] for m in mm[k]]) for k in ('B04', 'B03', 'B02')], -1).astype(np.float32) * 1e-4
        scl = np.stack([m[r0:r1] for m in mm['SCL']])
        nodata = (rgb[..., 0] <= 0) | (scl == 0)
        valid = ~np.isin(scl, BAD_SCL) & ~nodata
        br = rgb.mean(-1)
        # brightest rooftops / salt flats get flagged as cloud on every date -> fall back to all data
        nvalid = valid.sum(0)
        use = np.where(nvalid[None] >= 2, valid, ~nodata)
        b = np.where(use, br, np.nan)
        # pixels the L2A scene classification calls water (SCL 6) on most usable dates
        water = (use & (scl == 6)).sum(0) * 2 > np.maximum(use.sum(0), 1)
        if water_only:
            water[:] = True
        ref = _lower_ref(b, use.sum(0), np.where(water, Q_WATER, Q_LAND))
        lo = np.where(water, ref * 0.85 - 0.003, ref * 0.80 - 0.006)
        hi = np.where(water, ref * 1.12 + 0.003, ref * 1.18 + 0.006)
        keep = use & (br >= lo[None]) & (br <= hi[None])
        k = keep.sum(0)
        acc = (rgb * keep[..., None]).sum(0)
        res = acc / np.maximum(k, 1)[..., None]
        # (rare) nothing within tolerance -> per-channel median of usable samples
        bad = k == 0
        if bad.any():
            med = np.nanmedian(np.where(use[..., None], rgb, np.nan), axis=0)
            res[bad] = med[bad]
        out[r0:r1] = np.nan_to_num(res, nan=0.0).astype(np.float16)
        if (r0 // strip) % 6 == 0:
            log(f'composite rows {r0}-{r1} of {rows} (mean kept {k.mean():.1f}/{D})')
    atomic_save(path, lambda p: np.save(p, out))
    np.save(path + '.dates.npy', np.array(key, dtype=object))
    return out


def reproject(comp, window, grid: Grid, strip=512):
    """Samples the UTM composite at every pixel centre of `grid` (cubic spline) -> float32 (h, w, 3)."""
    from pyproj import Transformer
    from scipy.ndimage import map_coordinates, spline_filter
    e0, n0, _, _ = window
    t = Transformer.from_crs(4326, sentinel.EPSG, always_xy=True)
    out = np.zeros((grid.height, grid.width, 3), np.float32)
    # prefilter each channel once (the spline coefficients), then sample with prefilter=False
    for ch in range(3):
        coef = spline_filter(np.asarray(comp[..., ch], np.float32), order=3, mode='nearest')
        for r0 in range(0, grid.height, strip):
            r1 = min(grid.height, r0 + strip)
            X, Z = grid.centers(r0, r1)
            lat, lon = to_latlon(X, Z)
            E, N = t.transform(lon.ravel(), lat.ravel())
            cc = (np.asarray(E) - e0) / 10.0 - 0.5
            rr = (n0 - np.asarray(N)) / 10.0 - 0.5
            v = map_coordinates(coef, [rr, cc], order=3, mode='nearest', prefilter=False)
            out[r0:r1, :, ch] = v.reshape(r1 - r0, grid.width)
        del coef
        log(f'reprojected channel {ch} onto {grid.width}x{grid.height}')
    return np.clip(out, 0, None)


# --- water clean-up -----------------------------------------------------------------------------
def _smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def _blur_masked(img, w, sigma_px):
    """Normalised (mask-weighted) gaussian blur; large sigmas run on a decimated copy."""
    from scipy.ndimage import gaussian_filter, zoom
    k = max(1, int(sigma_px // 8))
    h, wd = w.shape
    H, W = (h // k) * k, (wd // k) * k
    def dec(a):
        a = a[:H, :W]
        return a.reshape(H // k, k, W // k, k, *a.shape[2:]).mean((1, 3)) if k > 1 else a
    ws = dec(w)
    num = np.stack([gaussian_filter(dec(img[..., c] * w), sigma_px / k, mode='nearest') for c in range(img.shape[-1])], -1)
    den = gaussian_filter(ws, sigma_px / k, mode='nearest')[..., None]
    sm = num / np.maximum(den, 1e-4)
    if k > 1:
        sm = np.stack([zoom(sm[..., c], (h / sm.shape[0], wd / sm.shape[1]), order=1, mode='nearest') for c in range(sm.shape[-1])], -1)
    return sm[:h, :wd]


# Bridges the landmarks system models in 3D (src/world/landmarks: goldenGate, bayBridge, bridges.js):
# their decks, towers, piers and shadows are painted out of the water so the 3D bridges don't get a
# misaligned painted twin underneath. Other (small) bridges stay in the imagery.
REMOVED_BRIDGES = {  # name: lat/lon box of the over-water span(s)
    'Golden Gate Bridge': (37.800, 37.835, -122.4850, -122.4700),
    'San Francisco-Oakland Bay Bridge': (37.783, 37.830, -122.392, -122.292),
    'San Mateo-Hayward Bridge': (37.570, 37.625, -122.265, -122.110),
    'Richmond-San Rafael Bridge': (37.925, 37.950, -122.482, -122.395),
    'Dumbarton Bridge': (37.490, 37.512, -122.135, -122.100),
}
# sun at the ~19:00 UTC overpass, late summer: azimuth ~155 deg, elevation ~50 deg -> a deck at
# h meters casts its shadow h / tan(50 deg) toward azimuth ~335 deg
SHADOW_PER_M = 0.84
SHADOW_AZ = 335.0
BRIDGE_TOP_MAX = 230.0  # m: the Golden Gate towers (Bay Bridge towers ~160 m, decks 60-70 m)


def bridge_mask(grid: Grid, ss=2):
    """Coverage fraction of the removed bridges' decks + shadows (+ margin) on `grid`."""
    import decode
    import shapely
    from shapely.affinity import translate
    path = os.path.join(PUBLIC, 'roads.bin')
    if not os.path.exists(path):
        log('roads.bin missing: bridges stay in the imagery')
        return np.zeros((grid.height, grid.width), np.float32), []
    r = decode.roads(path)
    geoms, found = [], []
    az = np.radians(SHADOW_AZ)
    sx, sz = np.sin(az) * SHADOW_PER_M * BRIDGE_TOP_MAX, -np.cos(az) * SHADOW_PER_M * BRIDGE_TOP_MAX
    for name, (s_, n_, w_, e_) in REMOVED_BRIDGES.items():
        x0, z1 = to_local(s_, w_)
        x1, z0 = to_local(n_, e_)
        lines = []
        for i in np.flatnonzero(r['bridge'] & (r['cls'] <= 2)):
            xy = r['xy'][r['start'][i]:r['start'][i] + r['length'][i]]
            c = xy.mean(0)
            if x0 <= c[0] <= x1 and z0 <= c[1] <= z1:
                lines.append(shapely.linestrings(xy))
        if not lines:
            continue
        found.append(name)
        ml = shapely.union_all(lines)
        # deck (+ tower bases / fenders) and the swept shadow
        parts = [shapely.buffer(translate(ml, sx * k, sz * k), 32 if k == 0 else 26, cap_style='flat') for k in np.linspace(0, 1, 9)]
        geoms.append(shapely.union_all(parts))
    from landcover import rasterize_frac
    return rasterize_frac(geoms, grid, ss), found


def clean_water(lin, water, px_m, remove=None):
    """Open-water clean-up (lin: linear reflectance, water: 0..1 fraction on the same grid).

    1. A robust local water background (150 m, two passes: the second ignores pixels clearly
       brighter than the first) separates the water from what floats on it.
    2. `remove` (0..1 mask, e.g. bridge decks + shadows), per-pixel anomalies more than ~150 m
       offshore (wakes, buoys, residual glint/cloud flecks: luminance far from the background) and
       small isolated bright specks more than ~120 m offshore (boats: white top-hat over ~50 m) are
       replaced by the mask-normalised blur of the surrounding water.
    3. Bright structures close to shore (marina docks, moored boats, surf) stay in place but are
       EXCLUDED from every blur, so they never smear halos out over the water.
    4. Multi-scale damping with distance from shore: fine texture fades out 80-600 m offshore,
       the ~1 km blotches (composite seams, fog shadows) are damped 0.4-3 km out, and only half of
       the >3 km variation is kept far offshore. Shorelines, surf and river plumes stay intact.
    """
    from scipy.ndimage import binary_dilation, distance_transform_edt, grey_opening
    wmask = water >= 0.5
    d = distance_transform_edt(wmask) * px_m
    w = water.astype(np.float32)
    rem = np.zeros_like(w) if remove is None else np.clip(remove, 0, 1) * wmask
    lum = lin.mean(-1)
    bg = _blur_masked(lum[..., None], w * (1 - rem), 150 / px_m)[..., 0]
    bright = wmask & (lum - bg > np.maximum(0.004, 0.15 * bg))
    bg = _blur_masked(lum[..., None], w * (1 - rem) * ~bright, 150 / px_m)[..., 0]
    bright = wmask & (lum - bg > np.maximum(0.004, 0.15 * bg))
    anomaly = wmask & (d > 150) & (np.abs(lum - bg) > np.maximum(0.005, 0.22 * bg))
    k = max(3, int(round(50 / px_m)) | 1)
    tophat = lum - grey_opening(lum, size=(k, k))
    speck = wmask & (d > 120) & (tophat > np.maximum(0.004, 0.3 * bg))
    anomaly = binary_dilation(anomaly | speck, iterations=max(1, int(round(20 / px_m))))
    rem = np.maximum(rem, anomaly.astype(np.float32))
    # bright pixels (and their 1-px rim) never feed the blurs: no halos around docks / surf
    keep_out = binary_dilation(bright, iterations=1).astype(np.float32)
    wt = w * (1 - rem) * (1 - keep_out)
    s1 = _blur_masked(lin, wt, 100 / px_m)
    # the wide blurs ignore the surf / shore zone, so breakers and beaches don't bleed out to sea
    wt_open = wt * _smoothstep(150, 400, d)
    s2 = _blur_masked(lin, wt_open, 700 / px_m)
    s3 = _blur_masked(lin, wt_open, 3000 / px_m)
    base = lin * (1 - rem[..., None]) + s1 * rem[..., None]
    a0 = (1 - 0.8 * _smoothstep(80, 600, d))[..., None]
    a1 = (1 - 0.88 * _smoothstep(250, 1500, d))[..., None]
    a2 = (1 - 0.55 * _smoothstep(1500, 6000, d))[..., None]
    wat = s3 + (s2 - s3) * a2 + (s1 - s2) * a1 + (base - s1) * a0
    log(f'water: {anomaly.mean() / max(wmask.mean(), 1e-6):.2%} of water pixels in-painted '
        f'({(speck & ~(np.abs(lum - bg) > 0.22 * bg)).sum()} boat specks), {bright.mean() / max(wmask.mean(), 1e-6):.2%} bright')
    return lin * (1 - w[..., None]) + wat * w[..., None]


def load_landcover(name, grid: Grid):
    """(water, tree, built, grass) float32 0..1 on `grid` from the landcover cache/PNG, or None."""
    p = os.path.join(CACHE, f'v3_{name}.npy')
    a = None
    if os.path.exists(p):
        a = np.load(p)
    elif os.path.exists(os.path.join(PUBLIC, name + '.png')):
        a = np.asarray(Image.open(os.path.join(PUBLIC, name + '.png')))
    if a is None or a.shape[:2] != (grid.height, grid.width):
        log(f'landcover {name} unavailable for grading')
        return None
    return a.astype(np.float32) / 255


# --- colour grading -----------------------------------------------------------------------------
GRADE = dict(
    haze=(0.010, 0.009, 0.006),   # per-channel residual path radiance removed (R G B, reflectance)
    haze_toe=0.5,                  # soft toe (fraction of haze) so dark water never clips to black
    gain=2.95,                     # reflectance -> scene-linear exposure
    wb=(1.025, 1.00, 0.975),       # white balance multipliers (slightly warm, Californian light)
    shoulder=0.78,                 # start of the soft highlight roll-off (linear)
    contrast=0.12,                 # S-curve amount around mid-grey (display space)
    saturation=1.15,
    knee=0.88,                     # display-space highlight roll-off start (max channel) ...
    ceiling=0.96,                  # ... and its asymptote (~245/255): no clipped highlights, and
                                   # headroom for JPEG ringing (q90 overshoots bright edges by ~10)
    golden=0.07,                   # warm/yellow shift of dry grass (landcover grass, not trees/built)
    grass_sat=0.84,                # saturation multiplier on dry grass (avoid rusty orange hills)
    water_wb=(0.93, 0.985, 1.10),  # water tint: slightly bluer (the Bay reads too cyan-green otherwise)
    water_floor=(0.0045, 0.0075, 0.0095),  # soft minimum (reflectance) so deep lagoons/reservoirs aren't black
    water_sat=0.85,
    water_dark=0.95,
)


def _srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(x, 1 / 2.4) - 0.055)


def _dehaze(x, h, toe):
    """Soft subtraction of the haze offset h: ~x - h for bright pixels, but a smooth toe (width
    toe*h) instead of a hard clip, so dark water / shadows keep their hue instead of going black."""
    t = toe * h
    y = x - h
    return 0.5 * (y + np.sqrt(y * y + 4 * t * t))


def grade(lin, lc=None, g=GRADE):
    """Linear reflectance (h, w, 3) -> display sRGB uint8 (h, w, 3). lc: optional landcover fractions."""
    out = np.empty(lin.shape, np.uint8)
    step = 512
    haze = np.array(g['haze'], np.float32)
    for r0 in range(0, lin.shape[0], step):
        r1 = min(lin.shape[0], r0 + step)
        x = np.asarray(lin[r0:r1], np.float32)
        x = _dehaze(x, haze, g['haze_toe'])
        if lc is not None:
            f = np.array(g['water_floor'], np.float32)
            wf = lc[r0:r1, :, :1]
            x = x * (1 - wf) + np.sqrt(x * x + f * f) * wf
        x = x * g['gain'] * np.array(g['wb'], np.float32)
        sat = np.full(x.shape[:2] + (1,), g['saturation'], np.float32)
        if lc is not None:
            l = lc[r0:r1]
            dry = (l[..., 3] * (1 - l[..., 1]) * (1 - l[..., 0]))
            # only where the pixel is not lush green already (keeps irrigated lawns / golf green)
            notgreen = np.clip(2.2 - 1.6 * x[..., 1] / np.maximum(x[..., 0], 1e-4), 0, 1)
            k = g['golden'] * dry * notgreen
            x[..., 0] *= 1 + k
            x[..., 1] *= 1 + 0.45 * k
            x[..., 2] *= 1 - 1.1 * k
            sat *= (1 - (dry * notgreen)[..., None] * (1 - g['grass_sat']))
            wf = l[..., :1]
            x = x * (1 + wf * (np.array(g['water_wb'], np.float32) - 1))
            sat *= 1 - wf * (1 - g['water_sat'])
        s = g['shoulder']
        x = np.where(x > s, s + (1 - s) * (1 - np.exp(-(x - s) / (1 - s))), x)
        y = _srgb(x)
        lum = (y * np.array([0.2126, 0.7152, 0.0722], np.float32)).sum(-1, keepdims=True)
        if lc is not None:
            dk = 1 - lc[r0:r1, :, :1] * (1 - g['water_dark'])
            y, lum = y * dk, lum * dk
        y = np.maximum(lum + (y - lum) * sat, 0)
        # hue-preserving soft roll-off of the brightest channel in display space: saturation pushes
        # bright warm roofs over 1.0 and white roofs sit at the shoulder's asymptote, which would
        # clip to flat 255 patches downtown / at SFO -> scale such pixels so max(rgb) eases toward
        # `ceiling` (the S-curve below maps [0, ceiling] into [0, ~ceiling])
        m = y.max(-1, keepdims=True)
        k, top = g['knee'], g['ceiling']
        m2 = np.where(m > k, k + (top - k) * (1 - np.exp(-(m - k) / (top - k))), m)
        y = y * (m2 / np.maximum(m, 1e-6))
        c = g['contrast']
        y = y + c * (y - 0.5) * (1 - np.abs(2 * y - 1))
        out[r0:r1] = (np.clip(y, 0, 1) * 255 + 0.5).astype(np.uint8)
    return out


def save_jpeg(path, img, q=86):
    # 4:4:4 (no chroma subsampling): crisper roof / road colour edges at 10-20 m per pixel, and the
    # per-channel overshoot of subsampled chroma would clip bright roofs back to 255
    atomic_save(path, lambda p: Image.fromarray(img).save(p, quality=q, optimize=True, progressive=True, subsampling=0))


def linear_products(window_dates, rebuild=False):
    """Reprojected linear reflectance on the hi (10 m) and base (20 m) grids, cached:
    {'hi': (land, water), 'base': (land, water)} float32 (h, w, 3) arrays."""
    paths, window = window_dates
    names = {(k, m): os.path.join(CACHE, f'v3_imagery_{k}_lin{"_water" if m else ""}_f16.npy')
             for k in ('hi', 'base') for m in (False, True)}
    newest = max(os.path.getmtime(p) for p in paths)
    if not rebuild and all(os.path.exists(p) and os.path.getmtime(p) > newest for p in names.values()):
        log('linear imagery: cached')
        return {k: tuple(np.load(names[(k, m)]).astype(np.float32) for m in (False, True)) for k in ('hi', 'base')}
    world10 = Grid.over(WORLD, 10)
    base = Grid.over(WORLD, 20)
    hi = Grid.over(HI, 10)
    assert base.width * 2 == world10.width and base.height * 2 == world10.height
    out = {'hi': [None, None], 'base': [None, None]}
    for m in (False, True):
        comp = composite(paths, water_only=m)
        lin_hi = reproject(comp, window, hi)
        np.save(names[('hi', m)], lin_hi.astype(np.float16))
        lin_w = reproject(comp, window, world10)
        lin_b = lin_w.reshape(base.height, 2, base.width, 2, 3).mean((1, 3))
        del lin_w, comp
        np.save(names[('base', m)], lin_b.astype(np.float16))
        out['hi'][m], out['base'][m] = lin_hi, lin_b
    return {k: tuple(v) for k, v in out.items()}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--preview', action='store_true')
    ap.add_argument('--rebuild', action='store_true', help='recompute composite-derived linear products')
    ap.add_argument('--quality', type=int, default=90)
    ap.add_argument('--dry', action='store_true', help='only write the preview crops (no public/data outputs)')
    args = ap.parse_args()
    if args.dry:
        args.preview = True

    dates = sentinel.choose_dates()
    log('dates:', [d for d, _ in dates])
    paths, window = sentinel.fetch_all(dates)
    lins = linear_products((paths, window), args.rebuild)
    base = Grid.over(WORLD, 20)
    hi = Grid.over(HI, 10)

    outs = {}
    removed = []
    for key, grid, lcname, px in (('hi', hi, 'landcover-hi', 10.0), ('base', base, 'landcover', 20.0)):
        lin, lin_water = lins[key]
        lc = load_landcover(lcname, grid)
        if lc is not None:
            # open water (incl. surf zone & shore water) from the low-percentile water composite
            from scipy.ndimage import gaussian_filter
            wf = np.clip(gaussian_filter(lc[..., 0], 20 / px) * 1.2, 0, 1)[..., None]
            lin = lin * (1 - wf) + lin_water * wf
            bm, removed = bridge_mask(grid)
            lin = clean_water(lin, lc[..., 0], px, bm)
            log(f'{key}: water cleaned, bridges painted out: {removed}')
        img = grade(lin, lc)
        outs[key] = img
        if args.dry:  # full-size previews next to the cache (not shipped)
            save_jpeg(os.path.join(CACHE, f'v3_preview_{key}.jpg'), img, args.quality)
            continue
        save_jpeg(os.path.join(PUBLIC, f'imagery-{key}.jpg'), img, args.quality)
        log(f'wrote imagery-{key}.jpg {img.shape} {os.path.getsize(os.path.join(PUBLIC, f"imagery-{key}.jpg")) / 1e6:.2f} MB')
    if args.dry:
        preview(outs['hi'], hi, outs['base'], base)
        return

    dates_iso = sorted(f'{d[:4]}-{d[4:6]}-{d[6:]}' for d, _ in dates)
    meta = dict(
        version=3,
        attribution='Contains modified Copernicus Sentinel data 2025',
        source='Sentinel-2 L2A (ESA Copernicus) via s3://sentinel-cogs (Element 84), MGRS 10SEG+10SEH, bands B04/B03/B02',
        dates=dates_iso,
        method='per-pixel cloud/fog/glint-rejecting robust composite of the dates, cubic reprojection onto the '
               'local grid, open-water clean-up (boats/wakes/glint removed, distance-from-shore smoothing), '
               'colour graded for a plane-window look',
        bridgesRemoved=removed,
        bridgesRemovedNote='decks, towers and shadows of these bridges are painted out of the water (the 3D '
                           'landmarks replace them); other bridges remain in the imagery',
        convention='row 0 = north edge (minZ), column 0 = west edge (minX), pixel centres at +0.5; '
                   'u = (x-minX)/(maxX-minX), v = (z-minZ)/(maxZ-minZ)',
        colorSpace='srgb',
        base=dict(file='imagery-base.jpg', latlon=WORLD.latlon, **base.meta()),
        hi=dict(file='imagery-hi.jpg', latlon=HI.latlon, **hi.meta()),
    )
    write_json(os.path.join(PUBLIC, 'imagery.json'), meta)
    log('wrote imagery.json')

    if args.preview:
        preview(outs['hi'], hi, outs['base'], base)


CROPS = {  # name: (lat, lon, half-size m) — hi image
    'sf': (37.775, -122.44, 5000),
    'sfo': (37.618, -122.38, 3000),
    'gg': (37.815, -122.48, 2500),
    'ti': (37.818, -122.37, 2000),
    'baybridge': (37.80, -122.385, 2500),
    'ocean': (37.76, -122.51, 2500),
    'headlands': (37.83, -122.50, 1500),
}
BASE_CROPS = {  # base image (20 m)
    'marin': (37.86, -122.52, 3400),
    'eastbay': (37.83, -122.21, 3400),
    'sanmateo': (37.585, -122.19, 5000),
    'lakes': (37.55, -122.37, 5000),
}


def preview(hi_img, hi, base_img, base):
    from common import to_local
    os.makedirs(SHOTS, exist_ok=True)
    for name, (lat, lon, half) in CROPS.items():
        x, z = to_local(lat, lon)
        c, r = hi.to_pixel(x, z)
        h = int(half / hi.px)
        crop = hi_img[max(0, int(r) - h):int(r) + h, max(0, int(c) - h):int(c) + h]
        Image.fromarray(crop).save(os.path.join(SHOTS, f'imagery-{name}.png'))
    Image.fromarray(base_img).resize((base.width // 3, base.height // 3), Image.LANCZOS).save(os.path.join(SHOTS, 'imagery-base-small.png'))
    for name, (lat, lon, half) in BASE_CROPS.items():
        x, z = to_local(lat, lon)
        c, r = base.to_pixel(x, z)
        h = int(half / base.px)
        Image.fromarray(base_img[max(0, int(r) - h):int(r) + h, max(0, int(c) - h):int(c) + h]).save(os.path.join(SHOTS, f'imagery-{name}.png'))


if __name__ == '__main__':
    main()
