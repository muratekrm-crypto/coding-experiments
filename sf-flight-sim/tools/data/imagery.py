"""Sentinel-2 L2A true-colour imagery for the simulator.

Outputs (public/data/):
  imagery-base.jpg  WORLD_BOUNDS at ~20 m/px
  imagery-hi.jpg    HI_BOUNDS at ~10 m/px
  imagery.json      grids (local-meter + lat/lon bounds, pixel sizes), dates, attribution

Pipeline:
  1. fetch   — range-read B02/B03/B04 (10 m) + SCL (20 m) of MGRS tiles 10SEG (+ the 10SEH sliver
               north of N 4 200 000) for a set of clear orbit-113 acquisitions (Aug–Oct 2025) from the
               public sentinel-cogs bucket into one UTM-10N canvas per date (cached as .npy).
  2. composite — per-pixel robust composite in reflectance space: SCL cloud/shadow masks (dilated),
               median, outlier rejection against the median (fog, haze, boats, glint), mean of inliers.
  3. reproject — exact inverse mapping local grid -> lat/lon -> UTM, cubic B-spline sampling.
               The 20 m base is sampled at 10 m then 2x2 box-filtered (no aliasing).
  4. grade   — soft black point (residual haze), soft reflectance floor (Sen2Cor clips dark water to 0),
               exposure / white balance, saturation, soft highlight shoulder, sRGB, S-curve, unsharp
               mask; open sea > 300 m offshore is blended towards a blurred copy (calm_sea).

Run:  python3 tools/data/imagery.py [--force-composite] [--force-reproject]
      python3 tools/data/imagery.py --contact 2025 6 11    # contact sheet of candidate scenes -> shots/
"""
from __future__ import annotations

import argparse
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import (CACHE, HI_BOUNDS, PUBLIC_DATA, SHOTS, WORLD_BOUNDS, Grid, log, to_latlon,  # noqa: E402
                    write_json)

S2_BASE = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/10/S'

# Clear (over our area) acquisitions of relative orbit 113 — the orbit that covers the whole tile at
# ~12:04 PDT. Orbit 013 only reaches the Pacific west of -122.56 and is not used. Chosen from a
# contact sheet of every Jun–Nov 2025 scene (tools/data/README.md): late summer / early autumn for
# golden grass, high-ish sun (short shadows) and no marine layer over the city on most dates.
SCENES = [
    'S2C_{t}_20250806_0_L2A',
    'S2A_{t}_20250818_0_L2A',
    'S2B_{t}_20250831_0_L2A',
    'S2C_{t}_20250915_0_L2A',
    'S2B_{t}_20250920_0_L2A',
    'S2C_{t}_20251005_0_L2A',
    'S2B_{t}_20251010_0_L2A',
    'S2A_{t}_20251017_0_L2A',
    'S2B_{t}_20251020_1_L2A',
]

# UTM 10N canvas (10 m pixels, aligned with the Sentinel-2 grid) covering WORLD_LATLON + margin.
E0, N1 = 530700.0, 4201800.0          # west edge, north edge
CW, CH = 4900, 5700                   # columns, rows  -> E 530700..579700, N 4144800..4201800
RES = 10.0
SEG_TOP = 4200000.0                   # 10SEG north edge; 10SEH fills the sliver above it
BLEND = (4199000.0, 4200000.0)        # SEH->SEG feather band (northings) inside the tile overlap

BANDS = ['B04', 'B03', 'B02']          # red, green, blue (L2A BOA reflectance x 10000, offset applied)

SCENE_DIR = CACHE / 's2'
SCENE_DIR.mkdir(parents=True, exist_ok=True)


def scene_url(scene_id, tile, name):
    date = scene_id.split('_')[2]
    y, m = int(date[:4]), int(date[4:6])
    sid = scene_id.format(t=f'10S{tile}')
    return f'{S2_BASE}/{tile}/{y}/{m}/{sid}/{name}'


def contact_sheet(year, m0, m1):
    """Low-res true-colour thumbnails + SCL cloud fraction over the world box of every orbit-113
    10SEG scene in [m0, m1] of `year` -> shots/data-s2-contact.png (how SCENES was chosen)."""
    import json
    import re
    import rasterio
    from rasterio.windows import from_bounds
    from PIL import Image, ImageDraw
    from common import http_get
    root = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/'
    metas = []
    for m in range(m0, m1 + 1):
        xml = http_get(root + f'?list-type=2&prefix=sentinel-s2-l2a-cogs/10/S/EG/{year}/{m}/&delimiter=/').decode()
        for pre in re.findall(r'<Prefix>([^<]*)</Prefix>', xml)[1:]:
            name = pre.rstrip('/').split('/')[-1]
            d = json.loads(http_get(root + pre + name + '.json', cache_name=f's2meta/{name}.json'))
            pr = d['properties']
            if '_R113_' in pr['s2:product_uri'] and pr['s2:nodata_pixel_percentage'] < 5 and pr['eo:cloud_cover'] < 60:
                metas.append((d['id'], d['assets']['visual']['href'], d['assets']['scl']['href']))
    south = N1 - CH * RES

    def get(m):
        sid, tci, scl = m
        with rasterio.open('/vsicurl/' + tci) as ds:
            a = ds.read(window=from_bounds(E0, south, E0 + CW * RES, SEG_TOP, ds.transform), out_shape=(3, 552, 490))
        with rasterio.open('/vsicurl/' + scl) as ds:
            c = ds.read(1, window=from_bounds(E0, south, E0 + CW * RES, SEG_TOP, ds.transform), out_shape=(552, 490))
        return sid, a, float(np.isin(c, [8, 9, 10]).mean())
    with ThreadPoolExecutor(8) as ex:
        res = list(ex.map(get, sorted(metas)))
    cols = 6
    sheet = Image.new('RGB', (cols * 245, ((len(res) + cols - 1) // cols) * 290), 'black')
    for i, (sid, a, cloud) in enumerate(res):
        x, y = (i % cols) * 245, (i // cols) * 290
        sheet.paste(Image.fromarray(np.transpose(a, (1, 2, 0))).resize((245, 276)), (x, y + 14))
        ImageDraw.Draw(sheet).text((x + 2, y + 1), f'{sid[4:18]} cloud {cloud * 100:.0f}%', fill='yellow')
    sheet.save(SHOTS / 'data-s2-contact.png')
    log(f'contact sheet of {len(res)} scenes -> shots/data-s2-contact.png')


# ----------------------------------------------------------------------------------------------
# 1. fetch
# ----------------------------------------------------------------------------------------------
def _read_window(url, north, south, res):
    """Reads [E0, E0+CW*RES] x [south, north] from a COG; returns array + canvas row offset."""
    import rasterio
    from rasterio.windows import from_bounds
    for attempt in range(5):
        try:
            with rasterio.open('/vsicurl/' + url) as ds:
                w = from_bounds(E0, south, E0 + CW * RES, north, ds.transform)
                return ds.read(1, window=w, boundless=True, fill_value=0)
        except Exception as e:  # noqa: BLE001
            if attempt == 4:
                raise
            log(f'retry {url}: {e}')


def fetch_scene(scene):
    """Builds the per-date canvas: 3 x uint16 bands (10 m) + uint8 SCL (upsampled to 10 m)."""
    out = SCENE_DIR / f'{scene.format(t="10S")}.npz'
    if out.exists():
        return out
    log('fetch', scene)
    seg_rows = int(round((N1 - SEG_TOP) / RES))           # canvas rows above the SEG tile
    seh_south = BLEND[0] - 200.0
    seh_rows = int(round((N1 - seh_south) / RES))
    canvas = {}
    for name in BANDS + ['SCL']:
        res = 20.0 if name == 'SCL' else RES
        f = 2 if name == 'SCL' else 1
        seg = _read_window(scene_url(scene, 'EG', f'{name}.tif'), SEG_TOP, N1 - CH * RES, res)
        seh = _read_window(scene_url(scene, 'EH', f'{name}.tif'), N1, seh_south, res)
        if f == 2:  # SCL: nearest 2x upsampling onto the 10 m grid (grids are aligned)
            seg = seg.repeat(2, 0).repeat(2, 1)
            seh = seh.repeat(2, 0).repeat(2, 1)
        full = np.zeros((CH, CW), seg.dtype)
        full[seg_rows:, :] = seg[: CH - seg_rows, :CW]
        if name == 'SCL':
            top = int(round((N1 - BLEND[1]) / RES))       # SEH classes where SEH wins the blend
            full[:top] = seh[:top, :CW]
        else:
            # rows above SEG_TOP: SEH only; blend band: linear feather SEH -> SEG
            full[:seg_rows] = seh[:seg_rows, :CW]
            r0 = int(round((N1 - BLEND[1]) / RES))
            r1 = int(round((N1 - BLEND[0]) / RES))
            for r in range(r0, r1):
                t = (r - r0 + 0.5) / (r1 - r0)
                a = seh[r, :CW].astype(np.float32)
                b = full[r].astype(np.float32)
                ok = (a > 0) & (b > 0)
                row = np.where(ok, a * (1 - t) + b * t, np.where(b > 0, b, a))
                full[r] = np.round(row).astype(np.uint16)
        canvas[name] = full
    tmp = out.with_suffix('.tmp.npz')
    np.savez(tmp, **canvas)
    tmp.rename(out)
    return out


def fetch_all():
    with ThreadPoolExecutor(3) as ex:
        return list(ex.map(fetch_scene, SCENES))


# ----------------------------------------------------------------------------------------------
# 2. composite
# ----------------------------------------------------------------------------------------------
def composite(force=False):
    """Robust multi-date composite in the UTM canvas -> float32 reflectance (3, CH, CW)."""
    out = CACHE / 's2_composite.npy'
    if out.exists() and not force:
        return np.load(out, mmap_mode='r')
    from scipy.ndimage import binary_dilation
    files = fetch_all()
    S = len(files)
    log(f'composite of {S} dates')
    data = [np.load(f) for f in files]
    comp = np.zeros((3, CH, CW), np.float32)
    nvalid = np.zeros((CH, CW), np.uint8)
    strip = 300
    st = np.ones((5, 5), bool)  # 20 m dilation of cloud/shadow masks (on the 10 m grid, 2 px)
    for r0 in range(0, CH, strip):
        r1 = min(CH, r0 + strip)
        pad0, pad1 = max(0, r0 - 4), min(CH, r1 + 4)
        stack = np.empty((S, 3, r1 - r0, CW), np.float32)
        valid = np.empty((S, r1 - r0, CW), bool)
        for s, d in enumerate(data):
            for b, name in enumerate(BANDS):
                stack[s, b] = d[name][r0:r1] / 10000.0
            scl = d['SCL'][pad0:pad1]
            bad = np.isin(scl, [3, 8, 9, 10])
            bad = binary_dilation(bad, st)
            bad |= np.isin(scl, [0, 1])
            v = ~bad[r0 - pad0: r0 - pad0 + (r1 - r0)]
            v &= (stack[s] > 0).all(0)
            valid[s] = v
        present = (stack > 0).all(1)                      # has data at all
        cnt = valid.sum(0)
        # too few cloud-free looks (bright roofs/concrete are sometimes flagged as cloud): use all data
        use = np.where((cnt >= 3)[None], valid, present)
        x = np.where(use[:, None], stack, np.nan)
        med = np.nanmedian(x, axis=0)                     # (3, h, w)
        # outlier rejection against the median: fog/haze/glint (bright), shadows (dark), boats
        lum = x.mean(1)                                    # (S, h, w)
        mlum = med.mean(0)
        dev = np.abs(lum - mlum[None])
        tol = np.maximum(0.012, 0.12 * mlum)[None]
        inl = use & (dev <= tol)
        ninl = inl.sum(0)
        xm = np.where(inl[:, None], stack, 0).sum(0) / np.maximum(ninl, 1)[None]
        res = np.where((ninl >= 2)[None], xm, med)
        # open water: clouds, haze, glint and boats are all BRIGHTER than clear water, so the mean of
        # the darkest ~40 % of looks is the robust estimate there (removes the Pacific cloud mottle)
        sclw = np.stack([d['SCL'][r0:r1] == 6 for d in data])
        wfrac = (sclw & present).sum(0) / np.maximum(present.sum(0), 1)
        okw = present & ~np.stack([np.isin(d['SCL'][r0:r1], [3, 8, 9, 10]) for d in data])
        okw = np.where((okw.sum(0) >= 2)[None], okw, present)
        lumw = np.where(okw, stack.mean(1), np.inf)
        order = np.argsort(lumw, axis=0)
        k = np.maximum(1, np.round(0.4 * okw.sum(0))).astype(np.int32)
        dark = np.zeros_like(res)
        for j in range(S):
            idx = order[j]
            take = (j < k)
            vals = np.take_along_axis(stack, idx[None, None].repeat(3, 1), 0)[0]
            dark += np.where(take[None], vals, 0)
        dark /= k[None]
        wb = np.clip((wfrac - 0.3) / 0.4, 0, 1)[None]
        res = np.where(np.isfinite(res), res, dark)
        res = res * (1 - wb) + dark * wb
        res = np.nan_to_num(res, nan=0.0)
        comp[:, r0:r1] = res
        nvalid[r0:r1] = ninl
        log(f'  rows {r0}-{r1}')
    np.save(CACHE / 's2_composite_count.npy', nvalid)
    np.save(out, comp)
    return np.load(out, mmap_mode='r')


# ----------------------------------------------------------------------------------------------
# 3. reproject onto local grids
# ----------------------------------------------------------------------------------------------
def utm_coords(grid, rows=None):
    """Canvas (col, row) float coordinates of every pixel centre of `grid` (exact projection)."""
    from pyproj import Transformer
    t = Transformer.from_crs('EPSG:4326', 'EPSG:32610', always_xy=True)
    xs = grid.xs()
    zs = grid.zs() if rows is None else grid.zs()[rows[0]:rows[1]]
    X, Z = np.meshgrid(xs, zs)
    lat, lon = to_latlon(X, Z)
    E, N = t.transform(lon, lat)
    col = (E - E0) / RES - 0.5
    row = (N1 - N) / RES - 0.5
    return col, row


def reproject(img, grid, order=3):
    """Samples a (C, CH, CW) canvas array at the pixel centres of `grid` -> (C, H, W) float32."""
    from scipy.ndimage import map_coordinates, spline_filter
    C = img.shape[0]
    out = np.zeros((C, grid.height, grid.width), np.float32)
    for c in range(C):
        coeffs = spline_filter(np.asarray(img[c], np.float64), order=order) if order > 1 else np.asarray(img[c])
        step = 512
        for r0 in range(0, grid.height, step):
            r1 = min(grid.height, r0 + step)
            col, row = utm_coords(grid, (r0, r1))
            out[c, r0:r1] = map_coordinates(coeffs, [row, col], order=order, mode='nearest', prefilter=False)
    return out


# ----------------------------------------------------------------------------------------------
# 4. colour grade
# ----------------------------------------------------------------------------------------------
def srgb_encode(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(x, 1 / 2.4) - 0.055)


GRADE = dict(
    offset=(0.005, 0.007, 0.010),  # residual path radiance (reflectance) removed per band (R, G, B)
    gain=(3.15, 3.0, 2.82),        # exposure per band (slightly warm white balance)
    white=1.6,                     # soft-shoulder white point (linear, after gain) -> display 1.0
    contrast=1.15,                 # S-curve strength around the pivot (display space)
    pivot=0.42,
    saturation=1.38,
    sharpen=0.5,                   # unsharp mask amount (sigma 1 px) applied after grading
    floor=(0.004, 0.008, 0.011),   # soft reflectance floor after dehaze: Sen2Cor over-corrects dark
                                   # water to <= 0 (lagoons, reservoirs) -> keep it a deep blue-teal
)


def soft_black(x, o):
    """x - o with a quadratic toe below 2o instead of a hard clip (deep lakes stay dark, not black)."""
    return np.where(x > 2 * o, x - o, x * x / (4 * o))


def grade(refl, g=GRADE, sharpen=None):
    """(3, H, W) reflectance -> (H, W, 3) uint8 sRGB."""
    r = np.empty(refl.shape, np.float32)
    for c in range(3):
        v = soft_black(np.maximum(refl[c], 0), g['offset'][c])
        v = np.sqrt(v * v + g['floor'][c] ** 2)          # soft floor (no effect above ~3x floor)
        r[c] = v * g['gain'][c]
    # saturation in linear light around luminance
    lum = 0.2126 * r[0] + 0.7152 * r[1] + 0.0722 * r[2]
    r = np.maximum(lum[None] + g['saturation'] * (r - lum[None]), 0)
    # extended Reinhard shoulder: identity-ish in the shadows, maps `white` to exactly 1.0 (keeps SFO
    # concrete, salt ponds and white roofs from clipping)
    w2 = g['white'] ** 2
    r = r * (1 + r / w2) / (1 + r)
    d = srgb_encode(r)
    d = np.clip(g['pivot'] + (d - g['pivot']) * g['contrast'], 0, 1)
    amt = g.get('sharpen', 0) if sharpen is None else sharpen
    if amt:
        from scipy.ndimage import gaussian_filter
        blur = np.stack([gaussian_filter(d[c], 1.0) for c in range(3)])
        d = np.clip(d + amt * (d - blur), 0, 1)
    return (np.transpose(d, (1, 2, 0)) * 255 + 0.5).astype(np.uint8)


def calm_sea(img, grid, start=300.0, full=1400.0, sigma_m=150.0, strength=0.85):
    """Blends open sea (Overture ocean polygon) far from shore towards a blurred copy: removes the
    multi-date compositing blotches and faint wakes while keeping surf, plumes and shallows near land."""
    from scipy.ndimage import distance_transform_edt, gaussian_filter
    from landcover import overture_layers, rasterize_cover
    sea = rasterize_cover(overture_layers()['sea'], grid, ss=2) >= 0.5
    d = distance_transform_edt(sea) * min(grid.px, grid.pz)
    w = (np.clip((d - start) / (full - start), 0, 1) * strength).astype(np.float32)
    s = sigma_m / min(grid.px, grid.pz)
    out = img.copy()
    for c in range(img.shape[0]):
        out[c] = img[c] * (1 - w) + gaussian_filter(img[c], s) * w
    return out


def box2(img):
    """2x2 box filter (C, 2H, 2W) -> (C, H, W)."""
    C, H, W = img.shape
    return img.reshape(C, H // 2, 2, W // 2, 2).mean(axis=(2, 4))


# ----------------------------------------------------------------------------------------------
def base_grid():
    return Grid.for_resolution(WORLD_BOUNDS, 20.0)


def hi_grid():
    return Grid.for_resolution(HI_BOUNDS, 10.0)


def reprojected(name, grid, comp, force=False):
    """Reflectance (3, H, W) float32 of the composite on a local grid (cached)."""
    path = CACHE / f's2_{name}_{grid.width}x{grid.height}.npy'
    if path.exists() and not force:
        return np.load(path)
    log(f'reproject {name} {grid.width}x{grid.height}')
    img = reproject(comp, grid)
    np.save(path, img)
    return img


def save_jpeg(rgb, path, quality=85):
    from PIL import Image
    Image.fromarray(rgb).save(path, quality=quality, optimize=True, progressive=False, subsampling=0)
    return Path(path).stat().st_size


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--force-composite', action='store_true')
    ap.add_argument('--force-reproject', action='store_true')
    ap.add_argument('--contact', nargs=3, type=int, metavar=('YEAR', 'MONTH0', 'MONTH1'))
    args = ap.parse_args()
    if args.contact:
        return contact_sheet(*args.contact)
    comp = composite(force=args.force_composite)
    force = args.force_composite or args.force_reproject
    bg, hg = base_grid(), hi_grid()
    world10 = reprojected('world10', bg.scaled(2), comp, force)
    hi = reprojected('hi', hg, comp, force)
    base = calm_sea(box2(world10), bg)
    hi = calm_sea(hi, hg)
    PUBLIC_DATA.mkdir(parents=True, exist_ok=True)
    nb = save_jpeg(grade(base, sharpen=0.35), PUBLIC_DATA / 'imagery-base.jpg')
    nh = save_jpeg(grade(hi), PUBLIC_DATA / 'imagery-hi.jpg')
    log(f'imagery-base.jpg {bg.width}x{bg.height} {nb/1e6:.2f} MB, imagery-hi.jpg {hg.width}x{hg.height} {nh/1e6:.2f} MB')
    dates = sorted({s.split('_')[2] for s in SCENES})
    meta = {
        'format': 'sf-flight-sim imagery v1',
        'description': 'Sentinel-2 L2A true colour, robust multi-date composite, colour graded for display. '
                       'Row 0 = north edge (minZ), column 0 = west edge (minX), texel centres at +0.5. '
                       'u = (x - minX) / (maxX - minX), v = (z - minZ) / (maxZ - minZ) with v = 0 at the TOP row. '
                       'sRGB colour data (use SRGBColorSpace).',
        'attribution': 'Contains modified Copernicus Sentinel data 2025',
        'source': 'Sentinel-2 L2A COGs (s3://sentinel-cogs, MGRS 10SEG + 10SEH, relative orbit 113), bands B04/B03/B02',
        'dates': [f'{d[:4]}-{d[4:6]}-{d[6:]}' for d in dates],
        'scenes': [s.format(t='10SEG') for s in SCENES],
        'images': {
            'base': {'file': 'imagery-base.jpg', 'nominalResolution': 20, **bg.describe()},
            'hi': {'file': 'imagery-hi.jpg', 'nominalResolution': 10, **hg.describe()},
        },
        'grade': {k: v for k, v in GRADE.items()},
    }
    write_json(PUBLIC_DATA / 'imagery.json', meta)
    log('wrote imagery.json')


if __name__ == '__main__':
    main()
