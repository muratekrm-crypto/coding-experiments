"""LANDCLASS raster painting (values fixed by ARCHITECTURE.md §7)."""
from __future__ import annotations

import numpy as np
import shapely

from geom import rasterize, tag

WATER, URBAN_DENSE, RESIDENTIAL, GRASS, FOREST, SHRUB, SAND, ROCK, WETLAND, SALT_POND, \
    AIRPORT_PAVED, AIRPORT_GRASS, INDUSTRIAL, GOLF, FARMLAND, PAVED = range(16)
NAMES = ['WATER', 'URBAN_DENSE', 'RESIDENTIAL', 'GRASS', 'FOREST', 'SHRUB', 'SAND', 'ROCK', 'WETLAND',
         'SALT_POND', 'AIRPORT_PAVED', 'AIRPORT_GRASS', 'INDUSTRIAL', 'GOLF', 'FARMLAND', 'PAVED']
# debug colours (sRGB) for the landclass preview image
COLORS = np.array([
    (40, 80, 150), (150, 90, 90), (205, 170, 150), (140, 200, 100), (40, 110, 50), (130, 150, 80),
    (235, 220, 160), (150, 140, 130), (90, 150, 140), (220, 100, 120), (70, 70, 75), (170, 210, 120),
    (170, 150, 190), (90, 230, 90), (220, 210, 90), (120, 120, 120)], np.uint8)

LANDCOVER = {'urban': RESIDENTIAL, 'forest': FOREST, 'shrub': SHRUB, 'grass': GRASS, 'barren': ROCK,
             'wetland': WETLAND, 'crop': FARMLAND, 'mangrove': WETLAND, 'moss': GRASS, 'snow': ROCK}

NATURAL = {'forest': FOREST, 'shrub': SHRUB, 'grass': GRASS, 'sand': SAND, 'rock': ROCK, 'wetland': WETLAND}
SOFT = {GRASS, RESIDENTIAL, URBAN_DENSE, INDUSTRIAL, PAVED, FARMLAND}   # classes parks may override


def landuse_class(sub, cls):
    if sub == 'residential':
        return RESIDENTIAL
    if sub == 'developed':
        if cls in ('commercial', 'retail', 'institutional'):
            return URBAN_DENSE
        if cls in ('industrial', 'works', 'brownfield', 'depot', 'port', 'garages'):
            return INDUSTRIAL
        return None
    if sub == 'transportation':
        return INDUSTRIAL
    if sub == 'golf':
        if cls == 'bunker':
            return SAND
        if cls in ('water_hazard', 'lateral_water_hazard'):
            return None
        return GOLF
    if sub in ('park', 'recreation', 'managed', 'cemetery', 'protected', 'campground', 'horticulture'):
        if cls in ('pitch', 'track', 'stadium', 'marina', 'greenhouse_horticulture', 'plant_nursery'):
            return None
        return 'park'
    if sub == 'agriculture':
        return FARMLAND if cls not in ('farmyard', 'animal_keeping') else None
    if sub == 'pedestrian':
        return PAVED
    if sub == 'resource_extraction':
        return SALT_POND if cls == 'salt_pond' else ROCK
    if sub == 'landfill':
        return ROCK
    if sub == 'construction':
        return PAVED if cls == 'construction' else None
    return None


def paint(reg, n, sdf, lu, g_lu, land, g_land, lc, g_lc, airports=None, dense=None):
    """Paint the class raster. lu/land/lc = pandas frames, g_* = local geometry arrays.
    airports = list of {'area': geom, 'paved': geom}. dense = optional bool raster (URBAN_DENSE)."""
    out = np.full((n, n), RESIDENTIAL, np.uint8)
    polys = lambda g: g[np.isin(shapely.get_type_id(g), [3, 6])]
    # 1) land cover (coarse, WorldCover derived) — highest detail zoom only
    if lc is not None and len(lc):
        mz = np.array([c['max_zoom'] if c is not None else 99 for c in lc['cartography']])
        keep = mz >= mz.max()
        for sub, cls in LANDCOVER.items():
            m = keep & (lc['subtype'].values == sub)
            if m.any():
                rasterize(polys(g_lc[m]), reg, n, out, cls)
    # barren near the coast = sand (beaches, dunes)
    out[(out == ROCK) & (sdf < 250)] = SAND
    # 2) land use
    if lu is not None and len(lu):
        subs, clss = lu['subtype'].values, lu['class'].values
        codes = [landuse_class(s, c) for s, c in zip(subs, clss)]
        # paint large first so small features win
        areas = shapely.area(g_lu)
        order = np.argsort(-areas)
        park = np.zeros((n, n), bool)
        for i in order:
            c = codes[i]
            if c is None or shapely.get_type_id(g_lu[i]) not in (3, 6):
                continue
            if c == 'park':
                rasterize([g_lu[i]], reg, n, park.view(np.uint8), 1)
            else:
                rasterize([g_lu[i]], reg, n, out, c)
        out[park & np.isin(out, list(SOFT))] = GRASS
    # 3) OSM natural areas (detailed)
    if land is not None and len(land):
        subs = land['subtype'].values
        areas = shapely.area(g_land)
        order = np.argsort(-areas)
        for i in order:
            c = NATURAL.get(subs[i])
            if c is None or shapely.get_type_id(g_land[i]) not in (3, 6):
                continue
            if subs[i] == 'rock' and land['class'].values[i] in ('shingle',):
                c = SAND
            rasterize([g_land[i]], reg, n, out, c)
    # 4) dense urban from building statistics
    if dense is not None:
        out[dense & np.isin(out, [RESIDENTIAL, URBAN_DENSE])] = URBAN_DENSE
    # 5) airports
    if airports:
        for ap in airports:
            if ap.get('area') is not None:
                m = rasterize([ap['area']], reg, n) > 0
                out[m & ~np.isin(out, [AIRPORT_PAVED])] = AIRPORT_GRASS
        for ap in airports:
            if ap.get('paved') is not None:
                rasterize([ap['paved']], reg, n, out, AIRPORT_PAVED)
    # 6) water (salt ponds keep their class; they are water: sdf < 0)
    w = sdf < 0
    salt = out == SALT_POND
    out[w & ~salt] = WATER
    out[salt & ~w] = WETLAND
    return out
