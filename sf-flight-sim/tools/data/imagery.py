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
    mild contrast/saturation), JPEG q~86.

Outputs: public/data/imagery-base.jpg (WORLD @ 20 m), imagery-hi.jpg (HI @ 10 m), imagery.json.
"""
from __future__ import annotations

import argparse
import os
import zipfile

import numpy as np
from PIL import Image

from common import CACHE, HI, PUBLIC, SHOTS, WORLD, Grid, log, write_json, atomic_save, to_latlon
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
    """Fast nan-aware q-quantile (nearest-lower rank) along axis 0; NaNs sort last."""
    srt = np.sort(np.where(np.isnan(b), np.inf, b), axis=0)
    idx = np.clip(np.floor(q * (n - 1)).astype(np.int64), 0, b.shape[0] - 1)
    ref = np.take_along_axis(srt, idx[None], 0)[0]
    return np.where(np.isfinite(ref), ref, 0.0)


def composite(paths, strip=192):
    """Robust multi-date composite -> float16 (rows, cols, 3) reflectance (R, G, B)."""
    if os.path.exists(COMPOSITE) and os.path.getmtime(COMPOSITE) > max(os.path.getmtime(p) for p in paths):
        meta = np.load(COMPOSITE + '.dates.npy', allow_pickle=True).tolist()
        if sorted(meta) == sorted(os.path.basename(p) for p in paths):
            log('composite: cached')
            return np.load(COMPOSITE, mmap_mode='r')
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
        # low-ish percentile reference: clouds, fog and glint are much more common than unflagged shadows
        ref = _lower_ref(b, use.sum(0), 0.4)
        lo = ref * 0.80 - 0.006
        hi = ref * 1.18 + 0.006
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
    atomic_save(COMPOSITE, lambda p: np.save(p, out))
    np.save(COMPOSITE + '.dates.npy', np.array([os.path.basename(p) for p in paths], dtype=object))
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


def clean_water(lin, water, px_m):
    """Open water: blend toward mask-normalised blurs with distance from shore (removes residual
    glint, wakes, boats, fog shadows and composite seams while keeping shoreline detail)."""
    from scipy.ndimage import distance_transform_edt
    wmask = water >= 0.5
    d = distance_transform_edt(wmask) * px_m
    w = water.astype(np.float32)
    s1 = _blur_masked(lin, w, 120 / px_m)
    s2 = _blur_masked(lin, w, 1500 / px_m)
    w1 = _smoothstep(80, 600, d)[..., None]
    w2 = _smoothstep(1500, 6000, d)[..., None] * 0.9
    wat = lin * (1 - w1) + s1 * w1
    wat = wat * (1 - w2) + s2 * w2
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
    haze=(0.010, 0.009, 0.006),   # per-channel dark offset removed (residual path radiance, R G B)
    gain=2.95,                     # reflectance -> scene-linear exposure
    wb=(1.025, 1.00, 0.975),       # white balance multipliers (slightly warm, Californian light)
    shoulder=0.78,                 # start of the soft highlight roll-off (linear)
    contrast=0.12,                 # S-curve amount around mid-grey (display space)
    saturation=1.18,
    golden=0.16,                   # warm shift of dry grass (landcover grass, not trees/built)
    water_sat=0.80,                # water saturation multiplier (Bay reads too cyan otherwise)
    water_dark=0.93,
)


def _srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(x, 1 / 2.4) - 0.055)


def grade(lin, lc=None, g=GRADE):
    """Linear reflectance (h, w, 3) -> display sRGB uint8 (h, w, 3). lc: optional landcover fractions."""
    out = np.empty(lin.shape, np.uint8)
    step = 512
    for r0 in range(0, lin.shape[0], step):
        r1 = min(lin.shape[0], r0 + step)
        x = np.asarray(lin[r0:r1], np.float32)
        x = np.clip(x - np.array(g['haze'], np.float32), 0, None) * g['gain'] * np.array(g['wb'], np.float32)
        if lc is not None:
            l = lc[r0:r1]
            dry = (l[..., 3] * (1 - l[..., 1]) * (1 - l[..., 0]))
            # only where the pixel is not lush green already (keeps irrigated lawns / golf green)
            notgreen = np.clip(2.2 - 1.6 * x[..., 1] / np.maximum(x[..., 0], 1e-4), 0, 1)
            k = g['golden'] * dry * notgreen
            x[..., 0] *= 1 + k
            x[..., 2] *= 1 - 1.4 * k
        s = g['shoulder']
        x = np.where(x > s, s + (1 - s) * (1 - np.exp(-(x - s) / (1 - s))), x)
        y = _srgb(x)
        lum = (y * np.array([0.2126, 0.7152, 0.0722], np.float32)).sum(-1, keepdims=True)
        sat = g['saturation']
        if lc is not None:
            wf = lc[r0:r1, :, :1]
            sat = sat * (1 - wf * (1 - g['water_sat']))
            y = y * (1 - wf * (1 - g['water_dark']))
            lum = lum * (1 - wf * (1 - g['water_dark']))
        y = lum + (y - lum) * sat
        c = g['contrast']
        y = np.clip(y, 0, 1)
        y = y + c * (y - 0.5) * (1 - np.abs(2 * y - 1))
        out[r0:r1] = (np.clip(y, 0, 1) * 255 + 0.5).astype(np.uint8)
    return out


def save_jpeg(path, img, q=86):
    atomic_save(path, lambda p: Image.fromarray(img).save(p, quality=q, optimize=True, progressive=True, subsampling=2))


def linear_products(window_dates, rebuild=False):
    """Reprojected linear reflectance on the hi (10 m) and base (20 m) grids, cached."""
    ph = os.path.join(CACHE, 'v3_imagery_hi_lin_f16.npy')
    pb = os.path.join(CACHE, 'v3_imagery_base_lin_f16.npy')
    paths, window = window_dates
    newest = max(os.path.getmtime(p) for p in paths)
    if not rebuild and all(os.path.exists(p) and os.path.getmtime(p) > newest for p in (ph, pb)):
        log('linear imagery: cached')
        return np.load(ph).astype(np.float32), np.load(pb).astype(np.float32)
    comp = composite(paths)
    world10 = Grid.over(WORLD, 10)
    base = Grid.over(WORLD, 20)
    hi = Grid.over(HI, 10)
    assert base.width * 2 == world10.width and base.height * 2 == world10.height
    lin_hi = reproject(comp, window, hi)
    np.save(ph, lin_hi.astype(np.float16))
    lin_w = reproject(comp, window, world10)
    lin_b = lin_w.reshape(base.height, 2, base.width, 2, 3).mean((1, 3))
    del lin_w
    np.save(pb, lin_b.astype(np.float16))
    return lin_hi, lin_b


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--preview', action='store_true')
    ap.add_argument('--rebuild', action='store_true', help='recompute composite-derived linear products')
    ap.add_argument('--quality', type=int, default=86)
    args = ap.parse_args()

    dates = sentinel.choose_dates()
    log('dates:', [d for d, _ in dates])
    paths, window = sentinel.fetch_all(dates)
    lin_hi, lin_b = linear_products((paths, window), args.rebuild)
    base = Grid.over(WORLD, 20)
    hi = Grid.over(HI, 10)

    outs = {}
    for key, lin, grid, lcname, px in (('hi', lin_hi, hi, 'landcover-hi', 10.0), ('base', lin_b, base, 'landcover', 20.0)):
        lc = load_landcover(lcname, grid)
        if lc is not None:
            lin = clean_water(lin, lc[..., 0], px)
            log(f'{key}: water cleaned')
        img = grade(lin, lc)
        save_jpeg(os.path.join(PUBLIC, f'imagery-{key}.jpg'), img, args.quality)
        log(f'wrote imagery-{key}.jpg {img.shape} {os.path.getsize(os.path.join(PUBLIC, f"imagery-{key}.jpg")) / 1e6:.2f} MB')
        outs[key] = img

    dates_iso = [f'{d[:4]}-{d[4:6]}-{d[6:]}' for d, _ in dates]
    meta = dict(
        version=3,
        attribution='Contains modified Copernicus Sentinel data 2025',
        source='Sentinel-2 L2A (ESA Copernicus) via s3://sentinel-cogs (Element 84), MGRS 10SEG+10SEH, bands B04/B03/B02',
        dates=dates_iso,
        method='per-pixel cloud/fog/glint-rejecting robust composite of the dates, cubic reprojection onto the '
               'local grid, open-water clean-up, colour graded for a plane-window look',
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
    'ocean': (37.76, -122.51, 2500),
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
    for name, (lat, lon, half) in {'marin': (37.86, -122.52, 3400), 'eastbay': (37.83, -122.21, 3400)}.items():
        x, z = to_local(lat, lon)
        c, r = base.to_pixel(x, z)
        h = int(half / base.px)
        Image.fromarray(base_img[int(r) - h:int(r) + h, int(c) - h:int(c) + h]).save(os.path.join(SHOTS, f'imagery-{name}.png'))


if __name__ == '__main__':
    main()
