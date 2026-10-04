"""Land-cover rasters for the sim: public/data/landcover.png (+.json) over WORLD at 20 m and
landcover-hi.png (+.json) over HI at 10 m.

  python3 tools/data/landcover.py

RGBA, each channel a 0..255 coverage FRACTION of the pixel (anti-aliased by 4x4 supersampling):
  R = open water : sea = complement of Overture base/land (OSM coastline landmass + islands, so
                   SFO and all Bay fill are land; pier / breakwater AREAS also count as land) +
                   inland water (lakes, ponds, reservoirs, rivers, salt ponds, lagoons, docks, golf
                   water hazards; covered reservoirs are skipped). Unnamed land specks < 2000 m2
                   (bridge-pier caps, pilings, levee crumbs) are open water; named islets stay land.
  G = tree cover : ESA WorldCover 10 m 2021 v200 class 10.
  B = built-up   : WorldCover class 50, max'd with Overture developed land use (residential,
                   commercial, retail, industrial, institutional, education, medical, transport).
  A = grass/shrub/park/golf : WorldCover 20/30/40/90 + Overture parks, golf, pitches, cemeteries.
Land channels are made consistent: G + B + A <= 1 - R. The PNG carries a tEXt chunk 'sfsim'
with the JSON metadata (bounds) so the loader can decode it without the sidecar.
"""
from __future__ import annotations

import json
import os

import numpy as np
import shapely
from PIL import Image
from PIL.PngImagePlugin import PngInfo

from common import CACHE, HI, PUBLIC, WORLD, Box, Grid, log, to_local, write_json, atomic_save, ensure_ca_env
import overture

WC_URL = 'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N36W123_Map.tif'
WC_CACHE = os.path.join(CACHE, 'worldcover_world.npz')
WC_RES = 1 / 12000

INLAND_WATER = {'lake', 'lagoon', 'pond', 'reservoir', 'basin', 'river', 'canal', 'water', 'salt_pond',
                'dock', 'tidal_channel', 'wastewater', 'oxbow', 'moat', 'water_hazard', 'lateral_water_hazard'}
NOT_WATER = {'swimming_pool', 'reflecting_pool', 'fountain', 'ocean', 'bay', 'strait', 'sea', 'fairway'}
DEVELOPED = {('residential', None), ('developed', None), ('education', None), ('medical', None),
             ('religious', None), ('transportation', None), ('construction', None), ('landfill', None)}
PARKLIKE = {('park', None), ('golf', None), ('managed', 'grass'), ('recreation', 'pitch'),
            ('recreation', 'recreation_ground'), ('recreation', 'track'), ('cemetery', None),
            ('agriculture', 'meadow'), ('agriculture', 'farmland'), ('horticulture', 'garden'),
            ('horticulture', 'allotments'), ('horticulture', 'vineyard'), ('horticulture', 'orchard'),
            ('education', 'schoolyard'), ('campground', None)}


def _is_covered(tags):
    t = dict(tags or [])
    return t.get('man_made') == 'reservoir_covered' or t.get('covered') == 'yes' or t.get('location') == 'underground'


def _match(sub, cls, table):
    return (sub, cls) in table or (sub, None) in table


def worldcover():
    """(classes uint8 (rows, cols), west, north) window of WorldCover around WORLD (+0.01 deg)."""
    if os.path.exists(WC_CACHE):
        z = np.load(WC_CACHE)
        return z['wc'], float(z['west']), float(z['north'])
    ensure_ca_env()
    import rasterio
    from rasterio.windows import Window
    west, north = WORLD.west - 0.01, WORLD.north + 0.01
    east, south = WORLD.east + 0.01, WORLD.south - 0.01
    with rasterio.Env(AWS_NO_SIGN_REQUEST='YES', GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'):
        with rasterio.open(WC_URL) as ds:
            T = ds.transform
            c0 = int(round((west - T.c) / T.a))
            r0 = int(round((T.f - north) / -T.e))
            cols = int(round((east - west) / T.a))
            rows = int(round((north - south) / -T.e))
            wc = ds.read(1, window=Window(c0, r0, cols, rows))
            west, north = T.c + c0 * T.a, T.f + r0 * T.e
    np.savez_compressed(WC_CACHE, wc=wc, west=west, north=north)
    return wc, west, north


def to_local_geom(g):
    return shapely.transform(g, lambda xy: np.stack(to_local(xy[:, 1], xy[:, 0]), -1))


def rasterize_frac(geoms, grid: Grid, ss=4):
    """Coverage fraction (float32 0..1) of `geoms` (local coords) per pixel of grid (ss x ss supersampled)."""
    from rasterio.features import rasterize
    from affine import Affine
    if len(geoms) == 0:
        return np.zeros((grid.height, grid.width), np.float32)
    W, H = grid.width * ss, grid.height * ss
    T = Affine(grid.px / ss, 0, grid.minX, 0, grid.pz / ss, grid.minZ)
    out = np.zeros((grid.height, grid.width), np.float32)
    strip = max(1, 4096 // ss) * ss  # rows of the fine raster per pass
    for r0 in range(0, H, strip):
        r1 = min(H, r0 + strip)
        Ts = T * Affine.translation(0, r0)
        m = rasterize(((g, 1) for g in geoms), out_shape=(r1 - r0, W), transform=Ts, fill=0, dtype='uint8')
        out[r0 // ss:r1 // ss] = m.reshape((r1 - r0) // ss, ss, grid.width, ss).mean((1, 3))
    return out


def wc_fracs(wc, west, north, grid: Grid, ss=4):
    """Fractions of WorldCover class groups per grid pixel (nearest sampling at ss x ss points)."""
    from common import to_latlon
    groups = {'tree': (10,), 'built': (50,), 'grass': (20, 30, 40, 90), 'water': (80,), 'bare': (60,)}
    lut = {k: np.zeros(256, np.float32) for k in groups}
    for k, cl in groups.items():
        lut[k][list(cl)] = 1.0
    out = {k: np.zeros((grid.height, grid.width), np.float32) for k in groups}
    strip = 256
    for r0 in range(0, grid.height, strip):
        r1 = min(grid.height, r0 + strip)
        n = r1 - r0
        xs = grid.minX + (np.arange(grid.width * ss) + 0.5) * grid.px / ss
        zs = grid.minZ + (np.arange(r0 * ss, r1 * ss) + 0.5) * grid.pz / ss
        lat = to_latlon(0, zs)[0]
        lon = to_latlon(xs, 0)[1]
        ri = np.clip(((north - lat) / WC_RES).astype(np.int64), 0, wc.shape[0] - 1)
        ci = np.clip(((lon - west) / WC_RES).astype(np.int64), 0, wc.shape[1] - 1)
        cls = wc[ri[:, None], ci[None, :]]
        for k in groups:
            out[k][r0:r1] = lut[k][cls].reshape(n, ss, grid.width, ss).mean((1, 3))
    return out


def load_vectors():
    log('loading Overture land / water / land_use')
    land = overture.load('base', 'land', ['id', 'geometry', 'subtype', 'class', 'names'])
    g = overture.geoms(land)
    cls = np.array(land['class'].to_pylist(), dtype=object)
    poly = np.isin(shapely.get_type_id(g), (3, 6))
    landmass = g[poly & np.isin(cls, ['land', 'island', 'islet'])]

    water = overture.load('base', 'water', ['id', 'geometry', 'subtype', 'class', 'source_tags'])
    gw = overture.geoms(water)
    cw = np.array(water['class'].to_pylist(), dtype=object)
    sw = np.array(water['subtype'].to_pylist(), dtype=object)
    pw = np.isin(shapely.get_type_id(gw), (3, 6))
    # covered reservoirs (e.g. Sunset Reservoir, under solar panels) are roofs, not open water
    covered = np.array([_is_covered(tags) for tags in water['source_tags'].to_pylist()])
    inland = gw[pw & ~covered & ~np.isin(cw, list(NOT_WATER)) &
                (np.isin(cw, list(INLAND_WATER)) | np.isin(sw, ['lake', 'pond', 'reservoir', 'river', 'canal']))]
    log(f'covered reservoirs skipped: {int((covered & pw).sum())}')

    # piers / breakwaters mapped as areas are solid ground for the sim (pier sheds, the Ferry
    # Building's wharf, Pier 39, ...): they count as land, not open water
    infra = overture.load('base', 'infrastructure', ['id', 'geometry', 'subtype', 'class'])
    gi = overture.geoms(infra)
    ci = np.array(infra['class'].to_pylist(), dtype=object)
    solid = gi[np.isin(shapely.get_type_id(gi), (3, 6)) & np.isin(ci, ['pier', 'breakwater', 'quay'])]
    log(f'pier / breakwater polygons as land: {len(solid)}')

    lu = overture.load('base', 'land_use', ['id', 'geometry', 'subtype', 'class'])
    gl = overture.geoms(lu)
    sub = lu['subtype'].to_pylist()
    cl = lu['class'].to_pylist()
    pl = np.isin(shapely.get_type_id(gl), (3, 6))
    dev = np.array([_match(s, c, DEVELOPED) for s, c in zip(sub, cl)]) & pl
    park = np.array([_match(s, c, PARKLIKE) and c not in ('bunker', 'water_hazard', 'lateral_water_hazard') for s, c in zip(sub, cl)]) & pl
    hazard = np.array([c in ('water_hazard', 'lateral_water_hazard') for c in cl]) & pl
    salt = np.array([c == 'salt_pond' for c in cl]) & pl
    inland = np.concatenate([inland, gl[hazard | salt]])

    # named islands / islets (Seal Rocks, Mile Rock, Little Alcatraz, ...) are real land however small
    names = np.array([bool(n) for n in overture.primary_name(land['names'])])
    islets = g[poly & names & np.isin(cls, ['island', 'islet'])]

    clip = shapely.box(WORLD.west - 0.02, WORLD.south - 0.02, WORLD.east + 0.02, WORLD.north + 0.02)
    prep = lambda arr: [to_local_geom(x) for x in shapely.intersection(arr, clip) if not x.is_empty]
    v = dict(landmass=prep(landmass), solid=prep(solid), inland=prep(inland), developed=prep(gl[dev]),
             park=prep(gl[park]), islets=prep(islets))
    log({k: len(x) for k, x in v.items()})
    return v


MIN_ISLET_M2 = 2000.0  # unnamed land specks smaller than this become open water


def remove_islets(R, grid: Grid, named):
    """Open water over tiny UNNAMED land components (< MIN_ISLET_M2): bridge-pier caps, pier
    pilings, levee fragments and rasterisation crumbs of thin piers would otherwise make isWater()
    false over open water. Named islands / islets (Seal Rocks, Mile Rock, ...) and components
    touching the raster edge are kept. Returns (R, removed component count)."""
    from scipy.ndimage import binary_dilation, label
    from rasterio.features import rasterize
    from affine import Affine
    land = R < 0.5
    lab, n = label(land, structure=np.ones((3, 3), bool))
    sizes = np.bincount(lab.ravel(), minlength=n + 1)
    cand = np.zeros(n + 1, bool)
    cand[1:] = sizes[1:] * grid.px * grid.pz < MIN_ISLET_M2
    cand[np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))] = False
    if named:
        T = Affine(grid.px, 0, grid.minX, 0, grid.pz, grid.minZ)
        nm = rasterize(((g, 1) for g in named), out_shape=R.shape, transform=T, fill=0, all_touched=True, dtype='uint8')
        cand[np.unique(lab[binary_dilation(nm > 0)])] = False
    cand[0] = False
    rm = cand[lab]
    # also clear the anti-aliased rim of the removed specks (unless it borders other land)
    rim = binary_dilation(rm) & ~land & ~binary_dilation(land & ~rm)
    R = np.where(rm | rim, 1.0, R).astype(np.float32)
    return R, int(cand.sum())


def build(grid: Grid, vec, wc, ss=4):
    land = rasterize_frac(vec['landmass'], grid, ss)
    inland = rasterize_frac(vec['inland'], grid, ss)
    solid = rasterize_frac(vec['solid'], grid, ss)
    R = np.clip(np.minimum(np.maximum(1 - land, inland), 1 - solid), 0, 1)
    R, removed = remove_islets(R, grid, vec.get('islets', []))
    log(f'{grid.width}x{grid.height}: {removed} unnamed land specks < {MIN_ISLET_M2:.0f} m2 -> water')
    f = wc_fracs(*wc, grid, ss)
    dev = rasterize_frac(vec['developed'], grid, ss)
    park = rasterize_frac(vec['park'], grid, ss)
    land_f = 1 - R
    G = np.minimum(f['tree'], land_f)
    rem = land_f - G
    A = np.minimum(np.maximum(f['grass'], park * rem), rem)
    B = np.minimum(np.maximum(f['built'], 0.85 * dev * (1 - park)), rem - A)
    # WorldCover 'water' / 'bare' on land in the middle of the city = deep skyscraper shadows and
    # construction sites -> built-up (beaches, quarries and mud flats elsewhere stay bare)
    from scipy.ndimage import uniform_filter
    urban = uniform_filter(B, 7) > 0.5
    B = np.minimum(B + (f['water'] + f['bare']) * urban, rem - A)
    # (WorldCover grass wins over the developed land-use polygons: lawns are real at 10 m)
    B = np.maximum(B, 0)
    rgba = np.stack([R, G, B, A], -1)
    return (np.clip(rgba, 0, 1) * 255 + 0.5).astype(np.uint8)


def write(name, img, grid: Grid, box: Box, extra):
    meta = dict(version=3, file=name + '.png', latlon=box.latlon, **grid.meta(),
                channels=dict(r='open water fraction', g='tree cover fraction', b='built-up fraction',
                              a='grass / shrub / park / golf fraction'),
                convention='row 0 = north edge (minZ), column 0 = west edge (minX), pixel centres at +0.5. '
                           'Straight (non-premultiplied) alpha carries data: decode the PNG yourself.',
                sources=['Overture Maps Foundation base theme (ODbL, incl. OpenStreetMap)',
                         'ESA WorldCover 10 m 2021 v200 (CC-BY 4.0)'], **extra)
    info = PngInfo()
    info.add_text('sfsim', json.dumps(meta))
    path = os.path.join(PUBLIC, name + '.png')
    atomic_save(path, lambda p: Image.fromarray(img, 'RGBA').save(p, pnginfo=info, optimize=True))
    write_json(os.path.join(PUBLIC, name + '.json'), meta)
    log(f'wrote {name}.png {img.shape} {os.path.getsize(path) / 1e6:.2f} MB')


def main():
    wc = worldcover()
    vec = load_vectors()
    for name, box, m in (('landcover', WORLD, 20), ('landcover-hi', HI, 10)):
        grid = Grid.over(box, m)
        img = build(grid, vec, wc)
        stats = {k: round(float(img[..., i].mean() / 255), 4) for i, k in enumerate(('water', 'tree', 'built', 'grass'))}
        write(name, img, grid, box, dict(meanFractions=stats))
        np.save(os.path.join(CACHE, f'v3_{name}.npy'), img)


if __name__ == '__main__':
    main()
