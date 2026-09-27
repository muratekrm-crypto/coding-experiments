"""Validation: decode the baked files (round trip), print stats + sanity checks, write debug images
to shots/A/. Run: python3 tools/data/build.py check"""
from __future__ import annotations

import json

import numpy as np
from numba import njit
from PIL import Image

import codec
from common import DATA, INNER, OUTER, SHOTS, bilinear, fmt_mb, lonlat_to_local, log


@njit(cache=True)
def _med16(lo, hi, rows, cols, out, off, scale):
    n = rows * cols
    prev = np.zeros(cols, np.int32)
    cur = np.zeros(cols, np.int32)
    i = 0
    for r in range(rows):
        for c in range(cols):
            zz = np.int32(lo[i]) | (np.int32(hi[i]) << 8)
            res = (zz >> 1) ^ -(zz & 1)
            if r == 0:
                p = cur[c - 1] if c > 0 else 0
            elif c == 0:
                p = prev[0]
            else:
                a = cur[c - 1]
                b = prev[c]
                d = prev[c - 1]
                mx = max(a, b)
                mn = min(a, b)
                p = mn if d >= mx else (mx if d <= mn else a + b - d)
            v = p + res
            cur[c] = v
            out[off + i] = v * scale
            i += 1
        prev, cur = cur, prev


def read_raster(path):
    import zlib
    h, chunks = codec.unpack(path.read_bytes())
    rows, cols = h['rows'], h['cols']
    if h['codec'] == 'u8':
        out = np.zeros(rows * cols, np.uint8)
        for b in h['bands']:
            d = np.frombuffer(zlib.decompress(chunks[b['chunk']]), np.uint8)
            out[b['row0'] * cols:(b['row0'] + b['rows']) * cols] = d
    else:
        out = np.zeros(rows * cols, np.float32)
        for b in h['bands']:
            d = np.frombuffer(zlib.decompress(chunks[b['chunk']]), np.uint8)
            n = b['rows'] * cols
            _med16(d[:n], d[n:2 * n], b['rows'], cols, out, b['row0'] * cols, np.float32(h['scale']))
    reg = {k: h[k] for k in ('minX', 'minZ', 'maxX', 'maxZ')}
    return out.reshape(rows, cols), reg, h


POINTS = [  # name, lat, lon, check(value) description
    ('Twin Peaks', 37.75240, -122.44740, 'h', 250, 300),
    ('Mt Davidson', 37.73833, -122.45417, 'h', 255, 300),
    ('Mt Sutro', 37.75830, -122.45650, 'h', 240, 300),
    ('San Bruno Mtn', 37.68750, -122.43350, 'h', 360, 410),
    ('Pacific (off Ocean Beach)', 37.7500, -122.5400, 'h', -60, -1),
    ('Bay (mid, off Hunters Pt)', 37.7200, -122.3300, 'h', -30, -1),
    ('Golden Gate strait', 37.8170, -122.4780, 'h', -130, -5),
    ('SFO 28R/10L mid', 37.6230, -122.3790, 'h', 2.0, 5.0),
    ('SFO 01R/19L mid', 37.6170, -122.3770, 'h', 2.0, 5.0),
    ('GG south anchorage (land)', 37.8073, -122.4747, 'sdf', 1, 1e9),
    ('GG north anchorage (land)', 37.8324, -122.4810, 'sdf', 1, 1e9),
    ('Alcatraz (land)', 37.8267, -122.4230, 'sdf', 1, 1e9),
    ('Treasure Island (land)', 37.8240, -122.3708, 'sdf', 1, 1e9),
    ('Lake Merced (water)', 37.7195, -122.4926, 'sdf', -1e9, -1),
    ('Stow Lake (water?)', 37.7700, -122.4760, 'sdf', -1e9, 1e9),
]


def hillshade(h, px, az=315, alt=45):
    gy, gx = np.gradient(h, px)
    slope = np.arctan(np.hypot(gx, gy))
    aspect = np.arctan2(-gx, gy)
    a, z = np.radians(az), np.radians(90 - alt)
    s = np.cos(z) * np.cos(slope) + np.sin(z) * np.sin(slope) * np.cos(a - aspect)
    return np.clip(s, 0, 1)


def debug_images(th, sdf, lc, reg, tag):
    import landclass as LC
    n = th.shape[0]
    px = (reg['maxX'] - reg['minX']) / n
    hs = hillshade(th, px)
    land = sdf > 0
    col = np.zeros(th.shape + (3,), np.float32)
    # elevation tint on land, depth tint on water
    e = np.clip(th / 300.0, 0, 1)[..., None]
    col[:] = np.where(land[..., None], (np.array([0.45, 0.62, 0.35]) * (1 - e) + np.array([0.85, 0.8, 0.7]) * e) * (0.35 + 0.65 * hs[..., None]),
                      np.array([0.1, 0.25, 0.5]) * (1 - np.clip(-th / 60, 0, 1)[..., None] * 0.6))
    coast = np.zeros_like(land)
    coast[:-1] |= land[:-1] != land[1:]
    coast[:, :-1] |= land[:, :-1] != land[:, 1:]
    col[coast] = (1, 0.2, 0.1)
    img = Image.fromarray((col * 255).astype(np.uint8))
    step = max(1, n // 2048)
    img = img.resize((n // step, n // step), Image.LANCZOS) if step > 1 else img
    img.save(SHOTS / f'hillshade_{tag}.png')
    Image.fromarray(LC.COLORS[lc]).resize((n // step, n // step), Image.NEAREST).save(SHOTS / f'landclass_{tag}.png')


def run():
    res = {'files': {}, 'checks': []}
    for p in sorted(DATA.glob('*')):
        res['files'][p.name] = p.stat().st_size
        log(f'{p.name:28s} {fmt_mb(p.stat().st_size)}')
    log(f"total {fmt_mb(sum(res['files'].values()))}")
    rasters = {}
    for tag in ('inner', 'outer'):
        try:
            th, reg, _ = read_raster(DATA / f'terrain_{tag}.bin')
            sdf, _, _ = read_raster(DATA / f'sdf_{tag}.bin')
            lc, _, _ = read_raster(DATA / f'landclass_{tag}.bin')
        except FileNotFoundError:
            continue
        rasters[tag] = (th, sdf, lc, reg)
        w = sdf < 0
        log(f'{tag}: terrain {th.min():.1f}..{th.max():.1f} m, water {w.mean() * 100:.1f}%, '
            f'water max h {th[w].max():.2f}, land min h {th[~w].min():.2f}, '
            f'land<0.3 texels {(th[~w] < 0.3).sum()}, water>-1 texels {(th[w] > -1).sum()}')
        counts = np.bincount(lc.ravel(), minlength=16)
        import landclass as LC
        log('  classes: ' + ', '.join(f'{LC.NAMES[i]} {counts[i] / lc.size * 100:.1f}%' for i in range(16) if counts[i]))
        debug_images(th, sdf, lc, reg, tag)
    if 'inner' in rasters:
        th, sdf, lc, reg = rasters['inner']
        for name, lat, lon, kind, lo, hi in POINTS:
            x, z = lonlat_to_local(lon, lat)
            v = float(bilinear(th if kind == 'h' else sdf, reg, np.array([x]), np.array([z]))[0])
            # for peaks report the local max within 150 m
            if kind == 'h' and lo > 100:
                c = int((x - reg['minX']) / (reg['maxX'] - reg['minX']) * th.shape[1])
                r = int((z - reg['minZ']) / (reg['maxZ'] - reg['minZ']) * th.shape[0])
                v = float(th[r - 17:r + 18, c - 17:c + 18].max())
            ok = lo <= v <= hi
            res['checks'].append({'name': name, 'kind': kind, 'value': round(v, 2), 'ok': ok})
            log(f"  [{'OK ' if ok else 'BAD'}] {name}: {kind}={v:.2f} (expect {lo}..{hi})")
    feat = DATA / 'features.json'
    if feat.exists():
        import features
        features.report(json.loads(feat.read_text()), res)
    for mod in ('buildings', 'roads', 'trees'):
        if (DATA / f'{mod}.bin').exists():
            try:
                m = __import__(mod)
                if hasattr(m, 'report'):
                    m.report(res)
            except Exception as e:  # never fail the whole check
                log(f'  {mod} report failed: {e}')
    for tag, box, sc in (('downtown', (-3600, -9600, -600, -6600), 2.0), ('sfo', (-1800, 9800, 2600, 14200), 3.0),
                         ('goldengate', (-10200, -12600, -7200, -8600), 2.5)):
        try:
            overlay(tag, box, sc)
        except Exception as e:
            log(f'overlay {tag} failed: {e}')
    (SHOTS / 'check.json').write_text(json.dumps(res, indent=1))
    bad = [c for c in res['checks'] if not c['ok']]
    log(f"checks: {len(res['checks']) - len(bad)}/{len(res['checks'])} OK")
    return res


@njit(cache=True)
def _varints(b, count, mode):
    out = np.zeros(count, np.float64)
    p = 0
    acc = 0.0
    for i in range(count):
        v = 0
        shift = 0
        while True:
            x = b[p]
            p += 1
            v |= (np.int64(x) & 0x7F) << shift
            shift += 7
            if x < 128:
                break
        if mode != 0:
            fv = float(v >> 1) if (v & 1) == 0 else float(-((v + 1) >> 1))
        else:
            fv = float(v)
        if mode == 2:
            acc += fv
            out[i] = acc
        else:
            out[i] = fv
    return out


def read_table(path):
    import zlib
    h, chunks = codec.unpack(path.read_bytes())
    cols = {}
    dt = {'f32': np.float32, 'u8': np.uint8, 'i8': np.int8, 'u16': np.uint16, 'i16': np.int16, 'u32': np.uint32, 'i32': np.int32}
    for c in h['columns']:
        raw = np.frombuffer(zlib.decompress(chunks[c['chunk']]), np.uint8)
        if c['codec'] == 'raw':
            cols[c['name']] = raw.view(dt[c['dtype']])
        else:
            v = _varints(raw, c['count'], {'uvarint': 0, 'varint': 1, 'dvarint': 2}[c['codec']])
            cols[c['name']] = v * c['scale'] if c.get('scale') else v
    return h, cols


def overlay(tag, box, scale=2.0):
    """Imagery crop with building outlines (yellow) and roads (by class colour) — alignment check."""
    from PIL import ImageDraw
    x0, z0, x1, z1 = box
    img = Image.open(DATA / 'imagery_inner.jpg')
    n = img.size[0]
    px = 36000 / n
    crop = img.crop((int((x0 + 18000) / px), int((z0 + 18000) / px), int((x1 + 18000) / px), int((z1 + 18000) / px)))
    W, H = int((x1 - x0) / scale), int((z1 - z0) / scale)
    crop = crop.resize((W, H), Image.BICUBIC).convert('RGB')
    d = ImageDraw.Draw(crop)
    tf = lambda x, z: ((x - x0) / scale, (z - z0) / scale)
    if (DATA / 'roads.bin').exists():
        h, c = read_table(DATA / 'roads.bin')
        cols = [(255, 80, 60), (255, 140, 60), (255, 200, 80), (255, 230, 120), (240, 240, 160), (230, 230, 230), (180, 180, 180),
                (200, 200, 200), (120, 220, 120), (160, 120, 80), (120, 120, 255), (200, 100, 255), (0, 255, 255), (150, 150, 150)]
        s = 0
        for i in range(h['count']):
            k = int(c['npts'][i])
            xs, zs = c['px'][s:s + k], c['pz'][s:s + k]
            s += k
            if xs.max() < x0 or xs.min() > x1 or zs.max() < z0 or zs.min() > z1:
                continue
            fl = int(c['flags'][i])
            col = (255, 0, 255) if fl & 1 else cols[int(c['cls'][i])]
            if fl & 2:
                continue
            d.line([tf(x, z) for x, z in zip(xs, zs)], fill=col, width=1)
    if (DATA / 'buildings.bin').exists():
        h, c = read_table(DATA / 'buildings.bin')
        rc = c['ringCount'].astype(np.int64)
        st = np.r_[0, np.cumsum(rc)]
        vx, vz = c['vx'], c['vz']
        for i in range(h['count']):
            a, b = st[i], st[i + 1]
            xs, zs = vx[a:b], vz[a:b]
            if xs.max() < x0 or xs.min() > x1 or zs.max() < z0 or zs.min() > z1:
                continue
            hh = c['height'][i]
            col = (255, 255, 0) if hh < 30 else ((255, 150, 0) if hh < 100 else (255, 0, 0))
            d.polygon([tf(x, z) for x, z in zip(xs, zs)], outline=col)
    crop.save(SHOTS / f'overlay_{tag}.png')
