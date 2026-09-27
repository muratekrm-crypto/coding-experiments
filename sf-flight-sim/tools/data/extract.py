"""Download stage: DEM tiles + Overture extracts (bbox-filtered row groups via HTTP ranges)."""
from common import INNER, OUTER, region_lonlat_bbox, log
import dem
import overture as ov

BCOLS = ['id', 'names', 'level', 'height', 'min_height', 'is_underground', 'num_floors', 'min_floor', 'subtype', 'class',
         'facade_color', 'facade_material', 'roof_material', 'roof_shape', 'roof_direction', 'roof_orientation', 'roof_color',
         'roof_height', 'geometry']


def run(force=False):
    dem.download(region_lonlat_bbox(INNER, 1500), 14)
    dem.download(region_lonlat_bbox(OUTER, 3000), 12)
    bi = region_lonlat_bbox(INNER, 1500)
    bi5 = region_lonlat_bbox(INNER, 500)
    bo = region_lonlat_bbox(OUTER, 2000)
    ov.extract('base', 'water', bo, 'outer', columns=['id', 'names', 'subtype', 'class', 'source_tags', 'level', 'is_intermittent', 'is_salt', 'geometry'], force=force)
    ov.extract('base', 'land', bo, 'outer', columns=['id', 'names', 'subtype', 'class', 'source_tags', 'level', 'surface', 'elevation', 'geometry'], force=force)
    ov.extract('base', 'land_use', bo, 'outer', columns=['id', 'names', 'subtype', 'class', 'source_tags', 'level', 'surface', 'geometry'], force=force)
    ov.extract('base', 'infrastructure', bi, 'inner', columns=['id', 'names', 'subtype', 'class', 'source_tags', 'level', 'height', 'surface', 'geometry'], force=force)
    ov.extract('base', 'land_cover', bi, 'inner', columns=['id', 'subtype', 'cartography', 'geometry'], force=force)
    ov.extract('base', 'land_cover', bo, 'outer', columns=['id', 'subtype', 'cartography', 'geometry'], force=force)
    ov.extract('buildings', 'building_part', bi5, 'inner', columns=BCOLS + ['building_id'], force=force)
    ov.extract('buildings', 'building', bi5, 'inner', columns=BCOLS + ['has_parts'], force=force)
    ov.extract('transportation', 'segment', bi5, 'inner', columns=['id', 'names', 'subtype', 'class', 'subclass', 'subclass_rules', 'connectors', 'road_flags', 'rail_flags', 'width_rules', 'level_rules', 'routes', 'geometry'], force=force)
    ov.extract('divisions', 'division', bo, 'outer', columns=['id', 'geometry', 'subtype', 'class', 'names', 'admin_level', 'population'], force=force)
    log('extract done')
