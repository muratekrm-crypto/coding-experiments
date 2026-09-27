"""Stage 2: Sentinel-2 L2A imagery (median of 3 clean September scenes), colour graded, resampled to the
local grid. Outputs data/imagery_inner.jpg (4096², inner bounds) and data/imagery_outer.jpg (4096²,
outer bounds)."""
from __future__ import annotations

import math
from concurrent.futures import ThreadPoolExecutor

import cv2
import numpy as np
import tifffile
from PIL import Image
from pyproj import Transformer

import s2scenes
from common import CACHE, DATA, INNER, OUTER, SHOTS, HttpRangeFile, local_to_lonlat, log, fmt_mb

DATES = ['2019-09-12', '2019-09-17', '2022-09-06']
TILES = ['10SEG', '10SEH', '10SFG', '10SFH', '10SDG', '10SDH']
BANDS = ['B04', 'B03', 'B02']
S2C = CACHE / 's2'
_utm = Transformer.from_crs('EPSG:4326', 'EPSG:32610', always_xy=True)


def scene_for(tile, date):
    y, m = int(date[:4]), int(date[5:7])
    s = s2scenes.scenes(tile, years=[y], months=(m,))
    cands = [(d, v) for d, v in s.items() if (v.get('date') or '')[:10] == date and v.get('cloud') is not None]
    if not cands:
        return None
    cands.sort(key=lambda dv: (dv[1]['name'].endswith('_1_L2A') is False, dv[1]['cloud']))
    return cands[0]


class Cog:
    def __init__(self, url):
        self.f = HttpRangeFile(url, block=1 << 20)
        self.tif = tifffile.TiffFile(self.f)
        p0 = self.tif.pages[0]
        sc = p0.tags['ModelPixelScaleTag'].value
        tp = p0.tags['ModelTiepointTag'].value
        self.e0, self.n0, self.px0 = tp[3], tp[4], sc[0]
        self.levels = self.tif.series[0].levels

    def window(self, level, e0, n0, e1, n1):
        """Read the pixel window covering UTM bbox at an overview level -> (arr uint16, E of col 0 left edge,
        N of row 0 top edge, pixel size)."""
        page = self.levels[level].keyframe if hasattr(self.levels[level], 'keyframe') else self.levels[level].pages[0]
        H, W = page.shape[:2]
        px = self.px0 * (self.levels[0].shape[1] / W)
        c0 = max(0, int(math.floor((e0 - self.e0) / px)) - 2)
        c1 = min(W, int(math.ceil((e1 - self.e0) / px)) + 2)
        r0 = max(0, int(math.floor((self.n0 - n1) / px)) - 2)
        r1 = min(H, int(math.ceil((self.n0 - n0) / px)) + 2)
        if c0 >= c1 or r0 >= r1:
            return None
        tw, th = page.tilewidth, page.tilelength
        ntx = (W + tw - 1) // tw
        tx0, tx1, ty0, ty1 = c0 // tw, (c1 - 1) // tw, r0 // th, (r1 - 1) // th
        idx = [ty * ntx + tx for ty in range(ty0, ty1 + 1) for tx in range(tx0, tx1 + 1)]
        offs, cnts = page.dataoffsets, page.databytecounts
        self.f.prefetch([(offs[i], cnts[i]) for i in idx if cnts[i]], workers=12)
        out = np.zeros(((ty1 - ty0 + 1) * th, (tx1 - tx0 + 1) * tw), np.uint16)
        dec = page.decode
        for i in idx:
            if not cnts[i]:
                continue
            data = self.f.read_at(offs[i], cnts[i])
            tile, _, _ = dec(data, i, jpegtables=page.jpegtables)
            tile = np.asarray(tile).reshape(th, tw)
            ty, tx = divmod(i, ntx)
            out[(ty - ty0) * th:(ty - ty0 + 1) * th, (tx - tx0) * tw:(tx - tx0 + 1) * tw] = tile
        out = out[r0 - ty0 * th:r1 - ty0 * th, c0 - tx0 * tw:c1 - tx0 * tw]
        return out, self.e0 + c0 * px, self.n0 - r0 * px, px


def sample_scene(date, reg, n, level, ss):
    """Reflectance [3, n, n] float32 (NaN = no data) for one date, mosaicking all tiles."""
    cache = S2C / f'refl_{date}_{n}_{int(reg["maxX"])}_{level}.npy'
    if cache.exists():
        return np.load(cache)
    out = np.full((3, n, n), np.nan, np.float32)
    dx = (reg['maxX'] - reg['minX']) / n
    offs = (np.arange(ss) + 0.5) / ss - 0.5
    for tile in TILES:
        sc = scene_for(tile, date)
        if sc is None:
            continue
        d, v = sc
        # region corner UTM bbox
        cx, cz = np.meshgrid([reg['minX'], reg['maxX']], [reg['minZ'], reg['maxZ']])
        lon, lat = local_to_lonlat(cx, cz)
        E, N = _utm.transform(lon, lat)
        boa = 1000.0 if (str(v.get('baseline', '00')) >= '04.00' and not v.get('boa_offset')) else 0.0
        for bi, band in enumerate(BANDS):
            cog = Cog(f'{s2scenes.BUCKET}/{d}{band}.tif')
            w = cog.window(level, E.min() - 200, N.min() - 200, E.max() + 200, N.max() + 200)
            if w is None:
                break
            arr, we, wn, px = w
            log(f'  {date} {tile} {band}: window {arr.shape} @ {px:.0f} m')
            acc = np.zeros((n, n), np.float32)
            cnt = np.zeros((n, n), np.float32)
            valid_arr = (arr > 0).astype(np.float32)
            refl = np.where(arr > 0, (arr.astype(np.float32) - boa) / 10000.0, 0).astype(np.float32)
            for oz in offs:
                for ox in offs:
                    for r0 in range(0, n, 512):
                        r1 = min(n, r0 + 512)
                        xs = reg['minX'] + (np.arange(n) + 0.5 + ox) * dx
                        zs = reg['minZ'] + (np.arange(r0, r1) + 0.5 + oz) * dx
                        X, Z = np.meshgrid(xs, zs)
                        lo, la = local_to_lonlat(X, Z)
                        e, nn = _utm.transform(lo, la)
                        mc = ((e - we) / px - 0.5).astype(np.float32)
                        mr = ((wn - nn) / px - 0.5).astype(np.float32)
                        val = cv2.remap(refl, mc, mr, cv2.INTER_CUBIC if ss == 1 else cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
                        vm = cv2.remap(valid_arr, mc, mr, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
                        ok = vm > 0.999
                        acc[r0:r1] += np.where(ok, val, 0)
                        cnt[r0:r1] += ok
            good = cnt >= ss * ss
            fill = good & np.isnan(out[bi])
            out[bi][fill] = acc[fill] / cnt[fill]
    np.save(cache, out)
    return out


def composite(reg, n, level, ss):
    stack = []
    for date in DATES:
        stack.append(sample_scene(date, reg, n, level, ss))
    st = np.stack(stack)                     # [scenes, 3, n, n]
    med = np.nanmedian(st, axis=0)
    return med


def srgb_encode(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(x, 1 / 2.4) - 0.055)


def grade(refl, sdf, reg):
    """Reflectance [3,n,n] -> sRGB uint8 [n,n,3]. Natural, bright, MSFS-like."""
    n = refl.shape[1]
    r, g, b = [np.nan_to_num(refl[i], nan=0.0) for i in range(3)]
    # mild dehaze: subtract a fraction of the dark-object value per band (land pixels)
    land = sdf > 30
    for arr, frac in ((r, 0.5), (g, 0.5), (b, 0.7)):
        dark = np.percentile(arr[land], 0.5) if land.any() else 0
        arr -= frac * max(0.0, dark)
    gain = 3.1
    lin = np.stack([r, g, b], -1) * gain
    # white balance: slightly warm (Sentinel L2A true colour is a bit cool)
    lin *= np.array([1.03, 1.0, 0.94], np.float32)
    # saturation in linear light around luminance
    Y = (0.2126 * lin[..., 0] + 0.7152 * lin[..., 1] + 0.0722 * lin[..., 2])[..., None]
    lin = Y + (lin - Y) * 1.22
    # soft shoulder above 0.72
    k = 0.72
    over = lin > k
    lin = np.where(over, k + (1 - k) * (1 - np.exp(-(lin - k) / (1 - k))), lin)
    lin = np.clip(lin, 0, 1)
    # gentle contrast S-curve in display space
    s = srgb_encode(lin)
    s = s + 0.06 * np.sin((s - 0.5) * math.pi) * (s * (1 - s)) * 4 * 0.5
    # water: blend toward calm deep colours, keeping texture; ocean (west of the Golden Gate) bluer
    xs = reg['minX'] + (np.arange(n) + 0.5) * (reg['maxX'] - reg['minX']) / n
    ocean = np.clip((-xs - 8000.0) / 4000.0, 0, 1)[None, :, None]
    ocean_c = np.array([0.105, 0.19, 0.29])
    bay_c = np.array([0.14, 0.235, 0.26])
    tgt = ocean_c * ocean + bay_c * (1 - ocean)
    lum = s.mean(-1, keepdims=True)
    wmask = sdf < 0
    wl = lum[wmask]
    ref = np.median(wl) if wl.size else 0.2
    tex = np.clip(lum / max(ref, 1e-3), 0.85, 1.2)
    depth_w = np.clip((-sdf - 10.0) / 150.0, 0, 1)[..., None] * 0.55 + 0.25
    far = np.clip((-sdf - 1500.0) / 3000.0, 0, 1)[..., None]      # open water: uniform (hides scene seams)
    depth_w = depth_w + (1 - depth_w) * far
    tex = tex * (1 - far) + far
    wcol = tgt * tex
    s = np.where(wmask[..., None], s * (1 - depth_w) + wcol * depth_w, s)
    return (np.clip(s, 0, 1) * 255 + 0.5).astype(np.uint8)


def unsharp(img, sigma=1.1, amount=0.35):
    f = img.astype(np.float32)
    bl = cv2.GaussianBlur(f, (0, 0), sigma)
    return np.clip(f + amount * (f - bl), 0, 255).astype(np.uint8)


def build(force=False):
    for name, reg, n, level, ss, sharp in (('inner', INNER, 4096, 0, 1, True), ('outer', OUTER, 4096, 1, 2, False)):
        out = DATA / f'imagery_{name}.jpg'
        if out.exists() and not force:
            log(f'imagery {name}: exists')
            continue
        med = composite(reg, n, level, ss)
        np.save(S2C / f'median_{name}.npy', med.astype(np.float16))
        sdf = np.load(CACHE / 'stage1' / f'sdf_{name}.npy')
        if sdf.shape[0] != n:
            sdf = cv2.resize(sdf, (n, n), interpolation=cv2.INTER_LINEAR)
        img = grade(med, sdf, reg)
        if sharp:
            img = unsharp(img)
        Image.fromarray(img).save(out, quality=88, optimize=True, progressive=False, subsampling='4:2:0')
        Image.fromarray(img).resize((1024, 1024), Image.LANCZOS).save(SHOTS / f'imagery_{name}_preview.jpg', quality=85)
        log(f'imagery {name}: {fmt_mb(out.stat().st_size)}')


if __name__ == '__main__':
    import sys
    build(force='--force' in sys.argv)
