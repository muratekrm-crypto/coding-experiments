#!/usr/bin/env python3
"""SF Flight Sim — far-ring colour + water mask (owner: terrain agent).

The data agent's Sentinel-2 imagery covers WORLD_BOUNDS only; beyond it (out to the 150 km horizon:
Point Reyes, Farallones, Mt Diablo, Santa Cruz Mtns, the Delta) the terrain needs real colour too,
or the map edge shows as a seam from altitude. This builds:

  public/data/terrain.far.jpg   2048² true colour over the FAR grid (±122.88 km, 120 m/px),
                                colour-matched to imagery-base.jpg where they overlap
  .cache/terrain/far_water.npz  ESA WorldCover water fraction on the FAR grid (240 m) — used by
                                build_terrain.py to keep below-sea-level land (Delta islands,
                                salt ponds behind levees) dry and to align far coastlines.

Sources (public buckets, anonymous range reads of COG overviews only):
  s3://sentinel-cogs  Sentinel-2 L2A TCI + SCL (Element 84), MGRS 10S{D,E,F}{F,G,H}, Aug–Oct 2025
  s3://esa-worldcover ESA WorldCover 10 m 2021 v200, tiles N36W123 + N36W126

Usage: python3 tools/terrain/build_far.py [--skip-s2] [--skip-worldcover]
"""
from __future__ import annotations

import argparse
import json
import math
import os
import sys
import time
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / '.cache' / 'terrain'
S2DIR = CACHE / 's2far'
OUT = ROOT / 'public' / 'data'
SHOTS = ROOT / 'shots'

CA = '/root/.ccr/ca-bundle.crt'
if os.path.exists(CA):
    for k in ('CURL_CA_BUNDLE', 'REQUESTS_CA_BUNDLE', 'AWS_CA_BUNDLE', 'GDAL_CURL_CA_BUNDLE', 'SSL_CERT_FILE'):
        os.environ.setdefault(k, CA)
os.environ.setdefault('AWS_NO_SIGN_REQUEST', 'YES')
os.environ.setdefault('GDAL_DISABLE_READDIR_ON_OPEN', 'EMPTY_DIR')
os.environ.setdefault('CPL_VSIL_CURL_ALLOWED_EXTENSIONS', '.tif,.tiff,.json')
os.environ.setdefault('GDAL_HTTP_MAX_RETRY', '4')
os.environ.setdefault('GDAL_HTTP_RETRY_DELAY', '2')

# ---------------------------------------------------------------- projection (== src/core/geo.js)
LAT0, LON0 = 37.6213, -122.3790
_phi = math.radians(LAT0)
M_PER_DEG_LAT = 111132.954 - 559.822 * math.cos(2 * _phi) + 1.175 * math.cos(4 * _phi)
M_PER_DEG_LON = 111412.84 * math.cos(_phi) - 93.5 * math.cos(3 * _phi) + 0.118 * math.cos(5 * _phi)

FAR_HALF = 122_880.0
SIZE = 2048  # output pixels per side (120 m)
PX = 2 * FAR_HALF / SIZE

BUCKET = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com'
PREFIX = 'sentinel-s2-l2a-cogs'
TILES = ['10SDF', '10SDG', '10SDH', '10SEF', '10SEG', '10SEH', '10SFF', '10SFG', '10SFH']
WC_URL = 'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_{tile}_Map.tif'
WC_TILES = ['N36W123', 'N36W126']


def log(*a):
    print(time.strftime('%H:%M:%S'), *a, flush=True)


def grid_latlon(n, half):
    """lat/lon of pixel centres of an n×n grid over [-half, half]² (row 0 = north)."""
    px = 2 * half / n
    c = -half + (np.arange(n) + 0.5) * px
    X, Z = np.meshgrid(c, c)  # X east (columns), Z south (rows)
    lat = LAT0 - Z / M_PER_DEG_LAT
    lon = LON0 + X / M_PER_DEG_LON
    return lat, lon


def _get(url, timeout=60):
    req = urllib.request.Request(url, headers={'User-Agent': 'sf-flight-sim-terrain/3'})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001
            if attempt == 3:
                raise
            log('  retry', url, e)
            time.sleep(2 * (attempt + 1))


def list_prefixes(prefix):
    ns = {'s3': 'http://s3.amazonaws.com/doc/2006-03-01/'}
    root = ET.fromstring(_get(f'{BUCKET}/?list-type=2&prefix={prefix}&delimiter=/'))
    return [e.find('s3:Prefix', ns).text for e in root.findall('s3:CommonPrefixes', ns)]


def scene_meta(prefix):
    sid = prefix.rstrip('/').split('/')[-1]
    p = CACHE / 's2meta' / f'{sid}.json'
    shared = ROOT / '.cache' / 'data' / 's2meta' / f'{sid}.json'  # the data agent's cache (same files)
    if shared.exists():
        return json.loads(shared.read_text())
    if not p.exists():
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(_get(f'{BUCKET}/{prefix}{sid}.json'))
    return json.loads(p.read_text())


def choose_scenes(tile, per_tile=6, year=2025, months=(8, 9, 10)):
    zone, band, sq = tile[:2], tile[2], tile[3:]
    cands = []
    for m in months:
        for p in list_prefixes(f'{PREFIX}/{zone}/{band}/{sq}/{year}/{m}/'):
            try:
                st = scene_meta(p)
            except Exception as e:  # noqa: BLE001
                log('  meta failed', p, e)
                continue
            pr = st['properties']
            nod = pr.get('s2:nodata_pixel_percentage', 0)
            cc = pr.get('eo:cloud_cover', 100)
            if nod > 60 or cc > 40:
                continue
            cands.append((cc + 0.3 * nod, st))
    cands.sort(key=lambda t: t[0])
    return [st for _, st in cands[:per_tile]]


def read_scene(st, factor=8):
    """TCI (uint8 RGB) + SCL-derived valid mask at 10 m * factor, cached. Returns dict."""
    import rasterio
    from rasterio.enums import Resampling

    sid = st['id']
    path = S2DIR / f'{sid}_f{factor}.npz'
    if path.exists():
        d = np.load(path)
        return {k: d[k] for k in d.files}
    tci = st['assets']['visual']['href']
    scl = st['assets']['scl']['href']
    with rasterio.Env(GDAL_HTTP_MULTIRANGE='YES', GDAL_HTTP_MERGE_CONSECUTIVE_RANGES='YES'):
        with rasterio.open(tci) as ds:
            h, w = ds.height // factor, ds.width // factor
            rgb = ds.read(out_shape=(3, h, w), resampling=Resampling.average)
            T = ds.transform
        with rasterio.open(scl) as ds:
            s = ds.read(1, out_shape=(h, w), resampling=Resampling.nearest)
    # SCL: 0 nodata, 1 saturated, 3 cloud shadow, 8/9 cloud, 10 cirrus, 11 snow
    valid = ~np.isin(s, [0, 1, 3, 8, 9, 10]) & (rgb.sum(0) > 0)
    d = dict(rgb=rgb.astype(np.uint8), valid=valid, e0=np.float64(T.c), n0=np.float64(T.f), res=np.float64(T.a * factor))
    S2DIR.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(path, **d)
    return d


def build_s2(lat, lon):
    from pyproj import Transformer

    tr = Transformer.from_crs(4326, 32610, always_xy=True)
    E, N = tr.transform(lon, lat)
    scenes = []
    for t in TILES:
        try:
            sel = choose_scenes(t)
        except Exception as e:  # noqa: BLE001
            log('listing failed', t, e)
            sel = []
        log(f'{t}: {len(sel)} scenes', [s['id'][-20:-7] for s in sel])
        scenes += sel
    t0 = time.time()

    def load(st):
        try:
            return st['id'], read_scene(st)
        except Exception as e:  # noqa: BLE001
            log('  read failed', st['id'], e)
            return st['id'], None

    with ThreadPoolExecutor(6) as ex:
        loaded = [d for _, d in ex.map(load, scenes) if d is not None]
    log(f'read {len(loaded)}/{len(scenes)} scenes in {time.time() - t0:.0f} s; compositing…')
    # composite in row blocks (a full [scenes, 2048, 2048, 3] stack would need ~3 GB)
    comp = np.full(E.shape + (3,), np.nan, np.float32)
    cnt = np.zeros(E.shape, np.int16)
    B = 128
    for y0 in range(0, E.shape[0], B):
        Eb, Nb = E[y0:y0 + B], N[y0:y0 + B]
        layers = []
        for d in loaded:
            c = (Eb - d['e0']) / d['res'] - 0.5
            r = (d['n0'] - Nb) / d['res'] - 0.5
            H, W = d['valid'].shape
            inside = (c >= 0) & (r >= 0) & (c <= W - 1) & (r <= H - 1)
            if not inside.any():
                continue
            ci = np.clip(np.round(c).astype(int), 0, W - 1)
            ri = np.clip(np.round(r).astype(int), 0, H - 1)
            ok = inside & d['valid'][ri, ci]
            if not ok.any():
                continue
            a = np.full(Eb.shape + (3,), np.nan, np.float32)
            for k in range(3):
                a[..., k][ok] = ndimage.map_coordinates(d['rgb'][k], [r[ok], c[ok]], order=1, mode='nearest')
            layers.append(a)
        if not layers:
            continue
        st = np.stack(layers, 0)
        lum = np.nanmean(st, -1)
        n = np.sum(~np.isnan(lum), 0)
        with np.errstate(all='ignore'):
            import warnings
            with warnings.catch_warnings():
                warnings.simplefilter('ignore')
                # drop the brightest third (haze, fog, missed clouds), median of the rest
                q = np.nanpercentile(lum, 66, axis=0)
                st = np.where((lum <= q[None] + 1e-3)[..., None], st, np.nan)
                comp[y0:y0 + B] = np.nanmedian(st, 0)
        cnt[y0:y0 + B] = n
    log(f'coverage {np.mean(cnt > 0) * 100:.1f}%  mean samples {cnt.mean():.1f}')
    return comp, cnt


def build_worldcover(lat, lon):
    """[water, land] fractions on the given grid from WorldCover overviews (~80 m); NaN = no tile."""
    import rasterio
    from rasterio.enums import Resampling

    out = np.full((2,) + lat.shape, np.nan, np.float32)  # [water, land] fractions
    for t in WC_TILES:
        url = WC_URL.format(tile=t)
        cache = CACHE / f'wc_{t}_f8.npz'
        if cache.exists():
            d = np.load(cache)
            cls, west, north, res = d['cls'], float(d['west']), float(d['north']), float(d['res'])
        else:
            log('WorldCover', t)
            with rasterio.Env(GDAL_HTTP_MULTIRANGE='YES'):
                with rasterio.open(url) as ds:
                    f = 8
                    cls = ds.read(1, out_shape=(ds.height // f, ds.width // f), resampling=Resampling.mode)
                    west, north, res = ds.transform.c, ds.transform.f, ds.transform.a * f
            np.savez_compressed(cache, cls=cls, west=west, north=north, res=res)
        c = (lon - west) / res - 0.5
        r = (north - lat) / res - 0.5
        H, W = cls.shape
        ok = (c >= 0) & (r >= 0) & (c <= W - 1) & (r <= H - 1)
        # 3x3 box: fractions at ~240 m. Class 0 = no data (open ocean far offshore): neither.
        water = ndimage.uniform_filter((cls == 80).astype(np.float32), 3, mode='nearest')
        land = ndimage.uniform_filter(np.isin(cls, [10, 20, 30, 40, 50, 60, 70, 90, 95, 100]).astype(np.float32), 3, mode='nearest')
        out[0][ok] = ndimage.map_coordinates(water, [r[ok], c[ok]], order=1, mode='nearest')
        out[1][ok] = ndimage.map_coordinates(land, [r[ok], c[ok]], order=1, mode='nearest')
    return out


def calibrate(comp, lat, lon):
    """Quantile-maps each channel onto the data agent's imagery-base.jpg (same scenes' grading)."""
    js = OUT / 'imagery.json'
    if not js.exists():
        log('no imagery.json: calibration skipped')
        return comp
    meta = json.loads(js.read_text())['base']
    img = np.asarray(Image.open(OUT / meta['file']).convert('RGB')).astype(np.float32)
    b = meta['bounds']
    X = (lon - LON0) * M_PER_DEG_LON
    Z = -(lat - LAT0) * M_PER_DEG_LAT
    H, W = img.shape[:2]
    c = (X - b['minX']) / (b['maxX'] - b['minX']) * W - 0.5
    r = (Z - b['minZ']) / (b['maxZ'] - b['minZ']) * H - 0.5
    inside = (c >= 2) & (r >= 2) & (c <= W - 3) & (r <= H - 3) & ~np.isnan(comp[..., 0])
    # the base imagery is 20 m: blur it to ~120 m before pairing
    out = comp.copy()
    for k in range(3):
        ch = ndimage.uniform_filter(img[..., k], 6)
        ref = ndimage.map_coordinates(ch, [r[inside], c[inside]], order=1)
        src = comp[..., k][inside]
        qs = np.linspace(0.5, 99.5, 120)
        sq = np.percentile(src, qs)
        rq = np.percentile(ref, qs)
        sq, idx = np.unique(sq, return_index=True)
        rq = rq[idx]
        v = comp[..., k]
        m = ~np.isnan(v)
        out[..., k][m] = np.interp(v[m], sq, rq, left=None, right=None)
        log(f'  channel {k}: src median {np.median(src):.1f} -> ref median {np.median(ref):.1f}')
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--skip-s2', action='store_true')
    ap.add_argument('--skip-worldcover', action='store_true')
    args = ap.parse_args()
    CACHE.mkdir(parents=True, exist_ok=True)

    if not args.skip_worldcover:
        # water on the FAR terrain grid (1024², 240 m) — same pixel centres as terrain.bin's far grid
        lat, lon = grid_latlon(1024, FAR_HALF)
        wf = build_worldcover(lat, lon)
        np.savez_compressed(CACHE / 'far_water.npz', water=wf[0], land=wf[1], half=FAR_HALF, n=1024)
        log(f'far mask: {np.nanmean(wf[0] > 0.5) * 100:.1f}% water, {np.nanmean(wf[1] > 0.5) * 100:.1f}% land, '
            f'{np.isnan(wf[0]).mean() * 100:.1f}% no tile')

    if not args.skip_s2:
        lat, lon = grid_latlon(SIZE, FAR_HALF)
        comp, cnt = build_s2(lat, lon)
        comp = calibrate(comp, lat, lon)
        # fill gaps (no clear sample) from neighbours, then a light blur inside them only
        miss = np.isnan(comp[..., 0])
        if miss.any():
            idx = ndimage.distance_transform_edt(miss, return_distances=False, return_indices=True)
            comp = comp[tuple(idx)]
        img = np.clip(comp, 0, 255).astype(np.uint8)
        OUT.mkdir(parents=True, exist_ok=True)
        Image.fromarray(img).save(OUT / 'terrain.far.jpg', quality=86, optimize=True, progressive=True)
        log(f'terrain.far.jpg {os.path.getsize(OUT / "terrain.far.jpg") / 1e6:.2f} MB, {miss.mean() * 100:.1f}% filled')
        SHOTS.mkdir(exist_ok=True)
        Image.fromarray(img).resize((1024, 1024), Image.LANCZOS).save(SHOTS / 'terrain-far-colour.png')


if __name__ == '__main__':
    main()
