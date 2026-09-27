"""Stage 1: terrain (inner/outer), water SDF, land classes, airport flattening.

Outputs (data/): terrain_inner.bin, terrain_outer.bin, sdf_inner.bin, sdf_outer.bin,
landclass_inner.bin, landclass_outer.bin (+ intermediates in .cache/stage1/*.npy for later stages).
"""
from __future__ import annotations

import numpy as np
import shapely
from scipy import ndimage

import codec
import dem
import landclass as LC
from common import CACHE, DATA, INNER, INNER_N, OUTER, OUTER_N, fmt_mb, log, write_bytes
from geom import load, rasterize, signed_distance, tag

S1 = CACHE / 'stage1'
S1.mkdir(parents=True, exist_ok=True)

WATER_KEEP = {
    ('ocean', 'ocean'), ('lake', 'lake'), ('lake', 'lagoon'), ('pond', 'pond'), ('reservoir', 'reservoir'),
    ('river', 'river'), ('canal', 'canal'), ('water', 'water'), ('water', 'dock'), ('water', 'tidal_channel'),
    ('human_made', 'salt_pond'), ('lake', 'oxbow'),
}


def water_geometry(min_area=900.0):
    """Union of sea + inland water polygons (local coords). Returns (union geom, salt pond geoms)."""
    cache = S1 / 'water.wkb'
    salt_cache = S1 / 'salt.wkb'
    if cache.exists():
        return shapely.from_wkb(cache.read_bytes()), shapely.from_wkb(salt_cache.read_bytes())
    df, g = load('water_outer', ['subtype', 'class', 'source_tags', 'is_intermittent', 'geometry'])
    keep = []
    salt = []
    for i in range(len(df)):
        st, cl = df['subtype'].values[i], df['class'].values[i]
        if (st, cl) not in WATER_KEEP:
            continue
        gi = g[i]
        if gi.geom_type not in ('Polygon', 'MultiPolygon'):
            continue
        tags = df['source_tags'].values[i]
        if tag(tags, 'covered') == 'yes' or tag(tags, 'intermittent') == 'yes' or df['is_intermittent'].values[i]:
            continue
        if st != 'ocean' and gi.area < min_area:
            continue
        gi = shapely.make_valid(gi)
        keep.append(gi)
        if cl == 'salt_pond':
            salt.append(gi)
    log(f'water polygons kept: {len(keep)} (salt ponds {len(salt)})')
    u = shapely.union_all(np.array(keep, dtype=object))
    u = shapely.make_valid(u)
    su = shapely.union_all(np.array(salt, dtype=object)) if salt else shapely.GeometryCollection()
    cache.write_bytes(shapely.to_wkb(u))
    salt_cache.write_bytes(shapely.to_wkb(su))
    return u, su


def airports():
    """Paved areas + aerodrome boundaries from Overture infrastructure (inner region)."""
    df, g = load('infrastructure_inner', ['subtype', 'class', 'names', 'source_tags', 'geometry'])
    ap = df['subtype'].values == 'airport'
    cls = df['class'].values
    areas = []
    for i in np.where(ap & np.isin(cls, ['international_airport', 'regional_airport', 'aerodrome', 'airport', 'military_airport']))[0]:
        if g[i].geom_type in ('Polygon', 'MultiPolygon') and g[i].area > 1e6:
            nm = df['names'].values[i]
            areas.append({'name': nm['primary'] if nm is not None else None, 'area': shapely.make_valid(g[i]), 'parts': []})
    for i in np.where(ap & np.isin(cls, ['runway', 'taxiway', 'taxilane', 'apron', 'stopway']))[0]:
        gi = g[i]
        c = cls[i]
        tags = df['source_tags'].values[i]
        if gi.geom_type in ('LineString', 'MultiLineString'):
            try:
                w = float(tag(tags, 'width', 0) or 0)
            except ValueError:
                w = 0
            if w <= 0:
                w = {'runway': 61, 'taxiway': 23, 'taxilane': 15, 'stopway': 61}.get(c, 20)
            gi = shapely.buffer(gi, w / 2, cap_style='flat' if c in ('runway', 'stopway') else 'round')
        elif gi.geom_type not in ('Polygon', 'MultiPolygon'):
            continue
        for a in areas:
            if a['area'].intersects(gi):
                a['parts'].append(shapely.make_valid(gi))
                break
    out = []
    for a in areas:
        if a['parts']:
            a['paved'] = shapely.union_all(np.array(a['parts'], dtype=object))
            out.append({'name': a['name'], 'area': a['area'], 'paved': a['paved']})
            log(f"airport {a['name']}: paved {a['paved'].area / 1e6:.2f} km2")
    return out


FIELD_ELEV = {'San Francisco International Airport': 3.0, 'Oakland International Airport': 2.5}


def hydro_flatten(h, sdf, px, k_coast, aps=None, reg=None, n=None):
    water = sdf < 0
    dist = np.abs(sdf)
    # water: masked gaussian smoothing of the bathymetry, then clamp below -1 m with a shallow shelf
    wf = water.astype(np.float32)
    sig = max(1.0, 40.0 / px)
    num = ndimage.gaussian_filter(np.where(water, h, 0).astype(np.float32), sig)
    den = ndimage.gaussian_filter(wf, sig)
    hs = np.where(den > 1e-3, num / np.maximum(den, 1e-3), h)
    floor_w = -1.0 - np.minimum(0.05 * dist, 1.5)
    hw = np.minimum(hs, floor_w)
    # land: at least 0.3 m, rising to >= 1.2 m some 20 m inland
    hl = np.maximum(h, 0.3 + np.minimum(0.04 * dist, 0.9))
    out = np.where(water, hw, hl).astype(np.float32)
    # airports: flatten paved areas to their median elevation, smooth 100 m blend, land only
    stats = []
    if aps:
        for ap in aps:
            m = rasterize([ap['paved']], reg, n) > 0
            m &= sdf > 0
            if m.sum() < 10:
                continue
            e = float(np.median(out[m]))
            # published field elevations are the highest runway point (SFO 13 ft, OAK 9 ft); the DEM
            # median of all paved texels is ~1 m lower -> use a data/published compromise
            e = max(e, FIELD_ELEV.get(ap['name'], -99))
            d = ndimage.distance_transform_edt(~m) * px
            t = np.clip(1 - d / 120.0, 0, 1)
            wgt = t * t * (3 - 2 * t)
            wgt *= np.clip(sdf / 15.0, 0, 1)
            out = out * (1 - wgt) + e * wgt
            out[m] = e
            stats.append({'name': ap['name'], 'elevation': round(e, 2), 'texels': int(m.sum())})
            log(f"  flattened {ap['name']} paved -> {e:.2f} m ({m.sum()} texels)")
    # coast texels (3x3 neighbourhood has both signs): h = k * sdf  -> terrain crosses 0 exactly where sdf does
    wmax = ndimage.maximum_filter(water.astype(np.uint8), 3)
    wmin = ndimage.minimum_filter(water.astype(np.uint8), 3)
    coast = wmax != wmin
    out[coast] = k_coast * sdf[coast]
    return out.astype(np.float32), stats


def dense_mask(reg, n):
    """URBAN_DENSE mask from building coverage/height (64 m cells), None if buildings not built yet."""
    st = CACHE / 'buildings_stats.npy'
    if not st.exists() or reg is not INNER:
        return None
    cx, cz, H, A = np.load(st).T.astype(np.float64)
    cell = 64.0
    m = int((reg['maxX'] - reg['minX']) / cell)
    ci = np.clip(((cx - reg['minX']) / cell).astype(int), 0, m - 1)
    ri = np.clip(((cz - reg['minZ']) / cell).astype(int), 0, m - 1)
    cov = np.zeros((m, m)); hsum = np.zeros((m, m))
    np.add.at(cov, (ri, ci), A)
    np.add.at(hsum, (ri, ci), A * H)
    hmean = hsum / np.maximum(cov, 1)
    cov = ndimage.uniform_filter(cov / (cell * cell), 3)
    hmean = ndimage.uniform_filter(hmean, 3)
    dense = ((cov > 0.42) & (hmean > 13)) | ((cov > 0.25) & (hmean > 28))
    dense = ndimage.binary_opening(dense, iterations=1)
    idx = (np.arange(n) * m // n)
    return dense[idx][:, idx]


def build(force=False):
    outs = {k: DATA / f'{k}.bin' for k in ('terrain_inner', 'terrain_outer', 'sdf_inner', 'sdf_outer', 'landclass_inner', 'landclass_outer')}
    if not force and all(p.exists() for p in outs.values()):
        log('stage1: outputs exist (use --force)')
        return {}
    wg, salt = water_geometry()
    aps = airports()
    lu, g_lu = load('land_use_outer', ['subtype', 'class', 'geometry'])
    land, g_land = load('land_outer', ['subtype', 'class', 'geometry'])
    lci, g_lci = load('land_cover_inner', ['subtype', 'cartography', 'geometry'])
    try:
        lco, g_lco = load('land_cover_outer', ['subtype', 'cartography', 'geometry'])
    except Exception:
        lco, g_lco = lci, g_lci
    info = {}
    for name, reg, n, z, ss, k, band, sdf_scale, lcx in (
            ('inner', INNER, INNER_N, 14, 2, 0.15, 100.0, 0.1, (lci, g_lci)),
            ('outer', OUTER, OUTER_N, 12, 3, 0.03, 250.0, 1.0, (lco, g_lco))):
        px = (reg['maxX'] - reg['minX']) / n
        dem_path = S1 / f'dem_{name}.npy'
        if dem_path.exists():
            h = np.load(dem_path)
        else:
            h = dem.resample_to_grid(reg, n, z, supersample=ss)
            np.save(dem_path, h)
        log(f'{name}: dem {h.min():.1f}..{h.max():.1f}')
        sdf_path = S1 / f'sdf_{name}.npy'
        if sdf_path.exists():
            sdf = np.load(sdf_path)
        else:
            sdf = signed_distance(wg, reg, n, band)
            np.save(sdf_path, sdf)
        log(f'{name}: sdf {sdf.min():.0f}..{sdf.max():.0f}, water {(sdf < 0).mean() * 100:.1f}%')
        hf, ap_stats = hydro_flatten(h, sdf, px, k, aps if name == 'inner' else aps, reg, n)
        np.save(S1 / f'terrain_{name}.npy', hf)
        blob, _ = codec.raster_file(hf, reg, 0.1, 'terrain', {'units': 'm', 'region': name})
        write_bytes(outs[f'terrain_{name}'], blob)
        blob2, _ = codec.raster_file(np.clip(sdf, -3000 if name == 'inner' else -30000, 3000 if name == 'inner' else 30000), reg,
                                     sdf_scale, 'sdf', {'units': 'm', 'region': name})
        write_bytes(outs[f'sdf_{name}'], blob2)
        # land classes
        cls = LC.paint(reg, n, sdf, lu, g_lu, land, g_land, lcx[0], lcx[1], airports=aps, dense=dense_mask(reg, n))
        if not salt.is_empty:
            sm = rasterize([salt], reg, n) > 0
            cls[sm & (sdf < 0)] = LC.SALT_POND
        np.save(S1 / f'landclass_{name}.npy', cls)
        write_bytes(outs[f'landclass_{name}'], codec.raster_u8_file(cls, reg, 'landclass', {'region': name}))
        log(f'{name}: terrain {fmt_mb(outs[f"terrain_{name}"].stat().st_size)}, sdf {fmt_mb(outs[f"sdf_{name}"].stat().st_size)}, '
            f'landclass {fmt_mb(outs[f"landclass_{name}"].stat().st_size)}')
        info[name] = {'airports': ap_stats, 'px': px}
    return info


if __name__ == '__main__':
    import sys
    build(force='--force' in sys.argv)
