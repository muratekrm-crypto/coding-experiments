"""Sentinel-2 L2A access (public bucket s3://sentinel-cogs, Element 84 COGs) for the imagery pipeline.

- list_scenes(): lists scene folders per MGRS square / month via the S3 ListObjectsV2 API and
  caches each scene's STAC JSON in .cache/data/s2meta/.
- fetch_window(): windowed range reads of B02/B03/B04 (10 m) + SCL (20 m, upsampled x2 by
  repetition) over a UTM zone 10N box, mosaicking MGRS squares 10SEG and 10SEH (the north
  sliver of the world box lies in 10SEH). Cached as .cache/data/s2/<scene>.npz (uint16 DN with
  the BOA offset already applied by Element 84: reflectance = DN / 10000).
"""
from __future__ import annotations

import json
import math
import os
import re
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor

import numpy as np

from common import CACHE, WORLD, ensure_ca_env, log

BUCKET = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com'
PREFIX = 'sentinel-s2-l2a-cogs'
META_DIR = os.path.join(CACHE, 's2meta')
S2_DIR = os.path.join(CACHE, 's2')
os.makedirs(META_DIR, exist_ok=True)
os.makedirs(S2_DIR, exist_ok=True)

EPSG = 32610
BANDS = ('B02', 'B03', 'B04')


def _get(url, timeout=60):
    ensure_ca_env()
    req = urllib.request.Request(url, headers={'User-Agent': 'sf-flight-sim-data/3'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def _list_prefixes(prefix):
    ns = {'s3': 'http://s3.amazonaws.com/doc/2006-03-01/'}
    xml = _get(f'{BUCKET}/?list-type=2&prefix={prefix}&delimiter=/')
    root = ET.fromstring(xml)
    return [e.find('s3:Prefix', ns).text for e in root.findall('s3:CommonPrefixes', ns)]


def scene_meta(scene_prefix):
    """STAC item JSON of a scene folder like 'sentinel-s2-l2a-cogs/10/S/EG/2025/8/S2A_10SEG_20250818_0_L2A/'."""
    sid = scene_prefix.rstrip('/').split('/')[-1]
    path = os.path.join(META_DIR, sid + '.json')
    if not os.path.exists(path):
        data = _get(f'{BUCKET}/{scene_prefix}{sid}.json')
        with open(path, 'wb') as f:
            f.write(data)
    with open(path) as f:
        return json.load(f)


def list_scenes(square, year, months):
    """[(scene_id, stac_json)] for an MGRS square like '10SEG'."""
    zone, band, sq = square[:2], square[2], square[3:]
    out = []
    for m in months:
        for p in _list_prefixes(f'{PREFIX}/{zone}/{band}/{sq}/{year}/{m}/'):
            sid = p.rstrip('/').split('/')[-1]
            out.append((sid, scene_meta(p)))
    return out


def utm_window(box=WORLD, snap=100.0):
    """UTM 10N box covering `box`, snapped outward to `snap` meters: (e0, n0, cols, rows) at 10 m."""
    from pyproj import Transformer
    t = Transformer.from_crs(4326, EPSG, always_xy=True)
    lons = np.linspace(box.west, box.east, 64)
    lats = np.linspace(box.south, box.north, 64)
    LO, LA = np.meshgrid(lons, lats)
    E, N = t.transform(LO.ravel(), LA.ravel())
    e0 = math.floor(E.min() / snap) * snap
    e1 = math.ceil(E.max() / snap) * snap
    n0 = math.ceil(N.max() / snap) * snap
    n1 = math.floor(N.min() / snap) * snap
    return e0, n0, int(round((e1 - e0) / 10)), int(round((n0 - n1) / 10))


def _read_band(href, res, e0, n0, cols, rows):
    """Reads the part of the COG `href` (pixel size `res`) that overlaps the 10 m window;
    returns (array at 10 m, valid-mask) — zeros where the COG has no data."""
    import rasterio
    from rasterio.windows import Window
    out = np.zeros((rows, cols), np.uint16)
    with rasterio.Env(AWS_NO_SIGN_REQUEST='YES', GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',
                      GDAL_HTTP_MULTIRANGE='YES', GDAL_HTTP_MERGE_CONSECUTIVE_RANGES='YES',
                      GDAL_HTTP_MAX_RETRY='4', GDAL_HTTP_RETRY_DELAY='2'):
        with rasterio.open(href) as ds:
            T = ds.transform
            # window in COG pixels
            c0 = (e0 - T.c) / res
            r0 = (T.f - n0) / res
            assert abs(c0 - round(c0)) < 1e-6 and abs(r0 - round(r0)) < 1e-6, 'window not grid aligned'
            c0, r0 = int(round(c0)), int(round(r0))
            k = int(round(res / 10))  # 10 m pixels per COG pixel
            wc, wr = -(-cols // k), -(-rows // k)
            cc0, rr0 = max(c0, 0), max(r0, 0)
            cc1, rr1 = min(c0 + wc, ds.width), min(r0 + wr, ds.height)
            if cc1 <= cc0 or rr1 <= rr0:
                return out
            a = ds.read(1, window=Window(cc0, rr0, cc1 - cc0, rr1 - rr0))
            if k > 1:
                a = np.repeat(np.repeat(a, k, 0), k, 1)
            oy, ox = (rr0 - r0) * k, (cc0 - c0) * k
            h, w = min(a.shape[0], rows - oy), min(a.shape[1], cols - ox)
            out[oy:oy + h, ox:ox + w] = a[:h, :w]
    return out


def fetch_date(scenes_by_square, window=None):
    """Mosaic of one acquisition date across MGRS squares -> cached npz path.
    scenes_by_square: list of (scene_id, stac) for the same date (10SEG first = priority)."""
    e0, n0, cols, rows = window or utm_window()
    sid0 = scenes_by_square[0][0]
    name = re.sub(r'_10S[A-Z]{2}_', '_10S_', sid0)
    path = os.path.join(S2_DIR, name + '.npz')
    if os.path.exists(path):
        try:
            import zipfile
            with zipfile.ZipFile(path) as zf, zf.open('B04.npy') as f:
                version = np.lib.format.read_magic(f)
                hdr = (np.lib.format.read_array_header_1_0 if version == (1, 0) else np.lib.format.read_array_header_2_0)
                shape = hdr(f)[0]
            if shape == (rows, cols):
                return path
        except Exception:
            pass
    log('fetch', name, [s for s, _ in scenes_by_square])
    res = {}
    for key, asset, r in (('B02', 'blue', 10), ('B03', 'green', 10), ('B04', 'red', 10), ('SCL', 'scl', 20)):
        acc = None
        for sid, stac in scenes_by_square:
            a = _read_band(stac['assets'][asset]['href'], r, e0, n0, cols, rows)
            if key == 'SCL':
                a = a.astype(np.uint8)
            acc = a if acc is None else np.where(acc == 0, a, acc)
        res[key] = acc
    tmp = path + '.tmp.npz'
    np.savez(tmp, **res)
    os.replace(tmp, path)
    return path


def choose_dates(year=2025, months=(8, 9, 10), max_cloud=30.0, max_nodata=5.0):
    """Clear late-summer/autumn acquisitions that fully cover the Bay (10SEG nodata < max_nodata)."""
    eg = list_scenes('10SEG', year, months)
    eh = list_scenes('10SEH', year, months)
    by_date_eh = {}
    for sid, st in eh:
        d = sid.split('_')[2]
        by_date_eh.setdefault((sid[:3], d), []).append((sid, st))
    picked = []
    seen = set()
    for sid, st in sorted(eg, key=lambda s: s[0]):
        p = st['properties']
        d = sid.split('_')[2]
        if p['eo:cloud_cover'] > max_cloud or p.get('s2:nodata_pixel_percentage', 100) > max_nodata:
            continue
        if d in seen:
            continue
        # the EH scene of the same platform/date/orbit with the least nodata
        cands = sorted(by_date_eh.get((sid[:3], d), []), key=lambda s: s[1]['properties'].get('s2:nodata_pixel_percentage', 100))
        group = [(sid, st)] + cands[:1]
        picked.append((d, group))
        seen.add(d)
    return picked


def fetch_all(dates):
    win = utm_window()
    with ThreadPoolExecutor(3) as ex:
        paths = list(ex.map(lambda g: fetch_date(g[1], win), dates))
    return paths, win


if __name__ == '__main__':
    ds = choose_dates()
    for d, g in ds:
        print(d, [(s, round(st['properties']['eo:cloud_cover'], 1)) for s, st in g])
    print(utm_window())
