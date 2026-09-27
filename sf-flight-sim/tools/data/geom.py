"""Geometry helpers: Overture tables -> shapely geometries in local meters, rasterisation,
exact signed distance fields."""
from __future__ import annotations

import numpy as np
import pyarrow.parquet as pq
import shapely
import cv2
from scipy import ndimage

from common import CACHE, M_PER_DEG_LAT, M_PER_DEG_LON, ORIGIN_LAT, ORIGIN_LON, log

OVDIR = CACHE / 'overture'


def to_local(geoms):
    """Vectorised lon/lat -> local x,z for an array of shapely geometries."""
    def f(c):
        out = np.empty_like(c)
        out[:, 0] = (c[:, 0] - ORIGIN_LON) * M_PER_DEG_LON
        out[:, 1] = -(c[:, 1] - ORIGIN_LAT) * M_PER_DEG_LAT
        return out
    return shapely.transform(geoms, f)


def load(name, columns=None):
    """Read a cached Overture extract as pandas DataFrame + local geometry array."""
    t = pq.read_table(OVDIR / f'{name}.parquet', columns=columns)
    df = t.to_pandas()
    g = to_local(shapely.from_wkb(df['geometry'].values))
    return df, g


def tag(tags, k, default=None):
    if tags is None:
        return default
    try:
        for kk, vv in tags:
            if kk == k:
                return vv
    except (TypeError, ValueError):
        try:
            return dict(tags).get(k, default)
        except Exception:
            return default
    return default


def polygons_of(g):
    """Iterate shapely Polygons of a (multi)polygon/collection."""
    if g is None or g.is_empty:
        return
    t = g.geom_type
    if t == 'Polygon':
        yield g
    elif t in ('MultiPolygon', 'GeometryCollection'):
        for p in g.geoms:
            yield from polygons_of(p)


def px_coords(coords, reg, n_cols, n_rows, shift=8):
    dx = (reg['maxX'] - reg['minX']) / n_cols
    dz = (reg['maxZ'] - reg['minZ']) / n_rows
    c = (coords[:, 0] - reg['minX']) / dx - 0.5
    r = (coords[:, 1] - reg['minZ']) / dz - 0.5
    return np.round(np.stack([c, r], 1) * (1 << shift)).astype(np.int32)


def rasterize(geoms, reg, n, out=None, value=1, shift=8, dtype=np.uint8, where=None):
    """Fill polygons (array/list of shapely geoms, local coords) into an n x n raster (texel centers).
    If `where` (bool raster) is given, only texels where it is True are painted."""
    if out is None:
        out = np.zeros((n, n), dtype)
    tmp = np.zeros((n, n), np.uint8) if where is not None else None
    target = tmp if tmp is not None else out
    val = 1 if tmp is not None else value
    x0, z0, x1, z1 = reg['minX'], reg['minZ'], reg['maxX'], reg['maxZ']
    for g in geoms:
        for p in polygons_of(g):
            b = p.bounds
            if b[2] < x0 or b[0] > x1 or b[3] < z0 or b[1] > z1:
                continue
            rings = [px_coords(np.asarray(p.exterior.coords), reg, n, n, shift)]
            rings += [px_coords(np.asarray(i.coords), reg, n, n, shift) for i in p.interiors]
            cv2.fillPoly(target, rings, int(val), lineType=cv2.LINE_8, shift=shift)
    if tmp is not None:
        out[(tmp > 0) & where] = value
    return out


def segments_of(lines):
    """Split (multi)linestrings into an array of 2-point LineStrings (for STRtree nearest queries)."""
    coords, idx = shapely.get_coordinates(lines, return_index=True)
    if len(coords) < 2:
        return np.array([], dtype=object)
    same = idx[1:] == idx[:-1]
    a = coords[:-1][same]
    b = coords[1:][same]
    segs = np.stack([a, b], 1)
    return shapely.linestrings(segs)


def signed_distance(water_geom, reg, n, band_m, water_mask=None):
    """SDF (meters, + land, - water) on the n x n texel-center grid of reg.
    Coarse EDT everywhere, exact (shapely) distance & sign within band_m of the coast."""
    px = (reg['maxX'] - reg['minX']) / n
    if water_mask is None:
        water_mask = rasterize([water_geom], reg, n) > 0
    land = ~water_mask
    d_land = ndimage.distance_transform_edt(land) * px      # land texels: dist to nearest water texel
    d_water = ndimage.distance_transform_edt(water_mask) * px
    coarse = np.where(land, d_land - 0.5 * px, -(d_water - 0.5 * px)).astype(np.float32)
    near = np.abs(coarse) < band_m
    rr, cc = np.nonzero(near)
    log(f'  sdf: exact distances for {len(rr)} texels')
    xs = reg['minX'] + (cc + 0.5) * px
    zs = reg['minZ'] + (rr + 0.5) * px
    # clip the boundary to the region (+band) to keep the tree small
    box = shapely.box(reg['minX'] - band_m * 2, reg['minZ'] - band_m * 2, reg['maxX'] + band_m * 2, reg['maxZ'] + band_m * 2)
    wg = shapely.intersection(water_geom, box)
    bnd = shapely.boundary(wg)
    # remove the artificial boundary along the clip box
    bnd = shapely.difference(bnd, shapely.boundary(box).buffer(1.0))
    segs = segments_of(bnd)
    tree = shapely.STRtree(segs)
    pts = shapely.points(xs, zs)
    exact = np.empty(len(pts), np.float64)
    step = 400000
    for i in range(0, len(pts), step):
        _, dist = tree.query_nearest(pts[i:i + step], return_distance=True, all_matches=False)
        exact[i:i + step] = dist
    shapely.prepare(wg)
    inside = shapely.contains_xy(wg, xs, zs)
    exact = np.where(inside, -exact, exact)
    sdf = coarse.copy()
    # blend exact -> coarse over the outer 30% of the band to hide the seam
    a = np.abs(coarse[rr, cc])
    w = np.clip((a - 0.7 * band_m) / (0.3 * band_m), 0, 1)
    val = exact * (1 - w) + coarse[rr, cc] * w
    # never let the blend flip the (exact) sign
    val = np.where(np.sign(val) != np.sign(exact), exact, val)
    sdf[rr, cc] = val
    return sdf.astype(np.float32)
