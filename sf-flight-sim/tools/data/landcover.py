"""Landcover raster for the simulator.

Output: public/data/landcover.png (+ landcover.json), RGBA over WORLD_BOUNDS on the same 20 m grid as
imagery-base.jpg (2428 x 2830). Every channel is a COVERAGE FRACTION 0..255 of the texel:

  R  open water   Overture base/water ocean polygon (sea + bay, derived from the OSM coastline, so SFO
                  and all fill land are land) + inland water polygons (lakes, reservoirs, lagoons, river
                  and canal areas, tidal channels, docks, salt ponds). Rasterised 4x4 supersampled, so the
                  0.5 iso-line of bilinear sampling follows the real shoreline to ~1-2 m.
  G  tree cover   ESA WorldCover 2021 class 10, on land.
  B  built-up     max(WorldCover class 50, Overture developed land use x 0.6), on land.
  A  low veg      WorldCover 20/30/40/90 (shrub, grass, crops, herbaceous wetland) plus Overture parks,
                  golf courses, pitches, lawns, cemeteries, gardens (minus their tree cover), on land.

Optional: landcover-hi.png, same channels on the 10 m imagery-hi grid over HI_BOUNDS (--hi).
Alpha carries data: decode with src/data/landcover.js (never through a canvas).

Run:  python3 tools/data/landcover.py [--hi]
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import (CACHE, HI_BOUNDS, PUBLIC_DATA, SHOTS, WORLD_BOUNDS, WORLD_LATLON, Grid, log,  # noqa: E402
                    overture_read, to_latlon, to_local, write_json)

WORLDCOVER_URL = ('https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/'
                  'ESA_WorldCover_10m_2021_v200_N36W123_Map.tif')
WC_RES = 1.0 / 12000.0  # degrees per WorldCover pixel
SS = 4                  # supersampling factor per axis for polygon rasterisation / class fractions

INLAND_WATER_CLASSES = {
    'lake', 'lagoon', 'reservoir', 'basin', 'pond', 'river', 'canal', 'tidal_channel', 'dock',
    'salt_pond', 'water', 'wastewater', 'moat', 'oxbow', 'fishpond', 'water_hazard', 'lateral_water_hazard',
}
DEVELOPED_SUBTYPES = {'residential', 'developed', 'education', 'medical', 'military', 'religious',
                      'transportation', 'construction', 'landfill', 'entertainment'}
GRASSY = {
    ('park', 'park'), ('park', 'dog_park'), ('park', 'village_green'), ('managed', 'grass'),
    ('recreation', 'pitch'), ('recreation', 'recreation_ground'), ('recreation', 'playground'),
    ('recreation', 'track'), ('recreation', 'stadium'), ('cemetery', 'cemetery'), ('cemetery', 'grave_yard'),
    ('horticulture', 'garden'), ('horticulture', 'allotments'), ('agriculture', 'meadow'),
    ('golf', 'golf_course'), ('golf', 'fairway'), ('golf', 'green'), ('golf', 'tee'), ('golf', 'rough'),
    ('golf', 'driving_range'), ('education', 'schoolyard'),
}


def world_grid():
    return Grid.for_resolution(WORLD_BOUNDS, 20.0)


def hi_grid():
    return Grid.for_resolution(HI_BOUNDS, 10.0)


# ----------------------------------------------------------------------------------------------
def load_worldcover():
    """WorldCover classes over WORLD_LATLON (+margin) as (array, west, north) in degrees."""
    path = CACHE / 'worldcover_world.npz'
    if path.exists():
        d = np.load(path)
        return d['wc'], float(d['west']), float(d['north'])
    import rasterio
    from rasterio.windows import from_bounds
    m = 0.01
    with rasterio.open('/vsicurl/' + WORLDCOVER_URL) as ds:
        w = from_bounds(WORLD_LATLON['west'] - m, WORLD_LATLON['south'] - m,
                        WORLD_LATLON['east'] + m, WORLD_LATLON['north'] + m, ds.transform)
        w = w.round_offsets().round_lengths()
        wc = ds.read(1, window=w)
        tr = ds.window_transform(w)
    west, north = tr.c, tr.f
    np.savez_compressed(path, wc=wc, west=west, north=north)
    log('worldcover window', wc.shape)
    return wc, west, north


def worldcover_on_grid(grid, ss=SS):
    """Nearest WorldCover class at every supersample of `grid` -> (H*ss, W*ss) uint8.
    The local projection is linear in lat/lon, so rows/cols map independently (exact)."""
    wc, west, north = load_worldcover()
    fine = grid.scaled(ss)
    lat, _ = to_latlon(0, fine.zs())
    _, lon = to_latlon(fine.xs(), 0)
    rows = np.clip(np.floor((north - lat) / WC_RES).astype(int), 0, wc.shape[0] - 1)
    cols = np.clip(np.floor((lon - west) / WC_RES).astype(int), 0, wc.shape[1] - 1)
    return wc[rows[:, None], cols[None, :]]


# ----------------------------------------------------------------------------------------------
def local_geoms(table):
    """WKB lon/lat geometries -> shapely geometries in local meters (x, z)."""
    import shapely
    g = shapely.from_wkb(table.column('geometry').to_numpy(zero_copy_only=False))

    def f(coords):
        x, z = to_local(coords[:, 1], coords[:, 0])
        return np.column_stack([x, z])
    return shapely.transform(g, f)


def rasterize_cover(geoms, grid, ss=SS):
    """Coverage fraction (H, W) float32 of the union of polygons, via ss x ss supersampling."""
    import shapely
    from affine import Affine
    from rasterio import features
    fine = grid.scaled(ss)
    polys = [g for g in geoms if g is not None and not g.is_empty and g.geom_type in ('Polygon', 'MultiPolygon')]
    if not polys:
        return np.zeros((grid.height, grid.width), np.float32)
    b = grid.bounds
    tr = Affine(fine.px, 0, b['minX'], 0, fine.pz, b['minZ'])
    mask = features.rasterize(((p, 1) for p in polys), out_shape=(fine.height, fine.width), transform=tr,
                              fill=0, dtype='uint8', all_touched=False)
    return mask.reshape(grid.height, ss, grid.width, ss).mean(axis=(1, 3), dtype=np.float32)


def class_fractions(wcfine, grid, classes, ss=SS):
    m = np.isin(wcfine, classes)
    return m.reshape(grid.height, ss, grid.width, ss).mean(axis=(1, 3), dtype=np.float32)


# ----------------------------------------------------------------------------------------------
def overture_layers():
    """Local-meter shapely geometries: sea, inland water, developed land use, grassy land use."""
    import pyarrow.compute as pc  # noqa: F401
    w = overture_read('base', 'water', ['id', 'names', 'subtype', 'class', 'is_salt', 'is_intermittent', 'level', 'geometry'])
    lu = overture_read('base', 'land_use', ['id', 'names', 'subtype', 'class', 'level', 'geometry'])
    land = overture_read('base', 'land', ['id', 'names', 'subtype', 'class', 'level', 'geometry'])
    wg = local_geoms(w)
    wsub = np.array(w.column('subtype').to_pylist(), dtype=object)
    wcls = np.array(w.column('class').to_pylist(), dtype=object)
    sea = [g for g, s in zip(wg, wsub) if s == 'ocean']
    inland = [g for g, s, c in zip(wg, wsub, wcls) if s != 'ocean' and c in INLAND_WATER_CLASSES]
    lg = local_geoms(lu)
    lsub = lu.column('subtype').to_pylist()
    lcls = lu.column('class').to_pylist()
    dev = [g for g, s in zip(lg, lsub) if s in DEVELOPED_SUBTYPES]
    grassy = [g for g, s, c in zip(lg, lsub, lcls) if (s, c) in GRASSY]
    ag = local_geoms(land)
    asub = land.column('subtype').to_pylist()
    landpolys = [g for g, s in zip(ag, asub) if s == 'land']
    return dict(sea=sea, inland=inland, dev=dev, grassy=grassy, land=landpolys)


def build(grid, layers, name):
    log(f'{name}: rasterising {grid.width}x{grid.height} (x{SS} supersampled)')
    sea = rasterize_cover(layers['sea'], grid)
    land = rasterize_cover(layers['land'], grid)
    inland = rasterize_cover(layers['inland'], grid)
    # sea = inside the ocean polygon; cross-check against "not land" (they agree except for rounding)
    notland = 1 - land
    log(f'  sea vs not-land mean abs diff {np.abs(sea - notland).mean():.5f}')
    water = np.clip(np.maximum(sea, inland), 0, 1)
    dev = rasterize_cover(layers['dev'], grid)
    grassy = rasterize_cover(layers['grassy'], grid)
    wcf = worldcover_on_grid(grid)
    f = {k: class_fractions(wcf, grid, v) for k, v in
         dict(tree=[10, 95], built=[50], low=[20, 30, 40, 90], water=[80], any=[10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 100]).items()}
    landfrac = 1 - water
    wland = np.maximum(f['any'] - f['water'], 1e-6)  # WorldCover land share of the texel
    has = (f['any'] - f['water']) > 0.01
    tree = np.where(has, f['tree'] / wland, 0) * landfrac
    built = np.where(has, f['built'] / wland, 0) * landfrac
    low = np.where(has, f['low'] / wland, 0) * landfrac
    built = np.maximum(built, 0.6 * dev * landfrac * (1 - tree))
    low = np.maximum(low, np.clip(grassy * landfrac - tree, 0, 1))
    rgba = np.stack([water, tree, built, low], -1)
    return (np.clip(rgba, 0, 1) * 255 + 0.5).astype(np.uint8)


def save_png(rgba, path):
    from PIL import Image
    Image.fromarray(rgba, 'RGBA').save(path, optimize=True)
    return Path(path).stat().st_size


def quicklook(rgba, path, step=2):
    """Channels as a false-colour image: water blue, trees green, built grey/red, grass yellow."""
    from PIL import Image
    a = rgba[::step, ::step].astype(np.float32) / 255
    w, t, b, g = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    col = np.zeros(a.shape[:2] + (3,), np.float32) + 0.1
    for frac, c in ((w, (0.1, 0.35, 0.8)), (t, (0.05, 0.45, 0.1)), (b, (0.75, 0.3, 0.3)), (g, (0.85, 0.8, 0.35))):
        col += frac[..., None] * np.array(c, np.float32)
    Image.fromarray((np.clip(col, 0, 1) * 255).astype(np.uint8)).save(path)


def describe(grid, name):
    return {
        'format': 'sf-flight-sim landcover v1',
        'file': name,
        **grid.describe(),
        'channels': {
            'r': 'open water fraction (sea/bay from the OSM-coastline ocean polygon + lakes, reservoirs, '
                 'lagoons, rivers, canals, tidal channels, docks, salt ponds)',
            'g': 'tree cover fraction (ESA WorldCover 2021 class 10), on land',
            'b': 'built-up fraction: max(WorldCover class 50, 0.6 x Overture developed land use), on land',
            'a': 'grass / shrub / park / golf fraction (WorldCover 20/30/40/90 + Overture parks, golf, '
                 'pitches, lawns, cemeteries, gardens, minus trees), on land',
        },
        'encoding': 'RGBA8 PNG, value/255 = coverage fraction of the texel. Row 0 = north edge (minZ), '
                    'column 0 = west edge (minX), texel centres at +0.5. Alpha carries data: decode with '
                    'src/data/landcover.js (never via canvas getImageData, which premultiplies).',
        'sources': ['Overture Maps Foundation base theme (ODbL, (c) OpenStreetMap contributors)',
                    'ESA WorldCover 10 m 2021 v200 (CC-BY 4.0, (c) ESA WorldCover project / Contains modified '
                    'Copernicus Sentinel data (2021) processed by ESA WorldCover consortium)'],
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--hi', action='store_true', help='also write landcover-hi.png over HI_BOUNDS at 10 m')
    args = ap.parse_args()
    layers = overture_layers()
    log({k: len(v) for k, v in layers.items()})
    g = world_grid()
    rgba = build(g, layers, 'landcover')
    n = save_png(rgba, PUBLIC_DATA / 'landcover.png')
    write_json(PUBLIC_DATA / 'landcover.json', describe(g, 'landcover.png'))
    log(f'landcover.png {g.width}x{g.height} {n/1e6:.2f} MB')
    quicklook(rgba, SHOTS / 'data-landcover.png')
    if args.hi:
        h = hi_grid()
        rgba = build(h, layers, 'landcover-hi')
        n = save_png(rgba, PUBLIC_DATA / 'landcover-hi.png')
        write_json(PUBLIC_DATA / 'landcover-hi.json', describe(h, 'landcover-hi.png'))
        log(f'landcover-hi.png {h.width}x{h.height} {n/1e6:.2f} MB')
        quicklook(rgba, SHOTS / 'data-landcover-hi.png', 1)


if __name__ == '__main__':
    main()
