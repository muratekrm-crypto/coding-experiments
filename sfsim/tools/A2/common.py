"""Shared constants/helpers for the A2 city pipeline (tools/A2/*).

Projection: EXACT copy of src/core/geo.js (local equirectangular about ORIGIN).
World frame: +X east, +Z south, metres; heights metres MSL (NAVD88).
"""
import math, os
import numpy as np

ORIGIN_LAT, ORIGIN_LON = 37.725, -122.38
_phi = ORIGIN_LAT * math.pi / 180
M_PER_DEG_LAT = 111132.92 - 559.82 * math.cos(2 * _phi) + 1.175 * math.cos(4 * _phi) - 0.0023 * math.cos(6 * _phi)
M_PER_DEG_LON = 111412.84 * math.cos(_phi) - 93.5 * math.cos(3 * _phi) + 0.118 * math.cos(5 * _phi)

def lonlat_to_local(lon, lat):
    lon = np.asarray(lon, dtype=np.float64); lat = np.asarray(lat, dtype=np.float64)
    return (lon - ORIGIN_LON) * M_PER_DEG_LON, -(lat - ORIGIN_LAT) * M_PER_DEG_LAT

def local_to_lonlat(x, z):
    x = np.asarray(x, dtype=np.float64); z = np.asarray(z, dtype=np.float64)
    return ORIGIN_LON + x / M_PER_DEG_LON, ORIGIN_LAT - z / M_PER_DEG_LAT

# Tile grid (ARCHITECTURE §4.1): root x0=z0=-65536, size 131072; L7 tile = 1024 m.
ROOT_X0 = ROOT_Z0 = -65536.0
ROOT_SIZE = 131072.0
def tile_size(L): return ROOT_SIZE / (1 << L)
def tile_of(x, z, L=7):
    s = tile_size(L)
    return np.floor((np.asarray(x) - ROOT_X0) / s).astype(np.int64), np.floor((np.asarray(z) - ROOT_Z0) / s).astype(np.int64)
def tile_origin(i, j, L=7):
    s = tile_size(L)
    return ROOT_X0 + i * s, ROOT_Z0 + j * s

WORK = os.environ.get('A2_WORK', '/home/user/work/A2')
LIDAR = os.environ.get('A2_LIDAR', '/home/user/work/lidar')
REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OVERTURE_RELEASE = os.environ.get('OVERTURE_RELEASE', '2026-09-23.1')
# Area fetched from Overture (lon/lat): SF, SFO, Marin waterfront, Treasure Island, East Bay shore.
FETCH_BBOX = (-122.56, 37.57, -122.17, 37.92)

# ---- enums shared by the pipeline, the packer, src/data/city.js and docs/agents/A2.md ----
BUILDING_CLASSES = ['unknown', 'house', 'apartments', 'commercial', 'retail', 'office', 'hotel', 'industrial', 'warehouse',
                    'civic', 'education', 'religious', 'medical', 'transportation', 'hangar', 'parking', 'garage',
                    'outbuilding', 'roof', 'entertainment', 'military', 'agricultural', 'service', 'houseboat']
ROOF_SHAPES = ['flat', 'gabled', 'hipped', 'pyramidal', 'dome', 'skillion', 'gambrel', 'mansard', 'half_hipped', 'onion', 'round', 'cone']
FACADE_STYLES = ['generic', 'victorian', 'stucco', 'glass_tower', 'masonry_office', 'modern_midrise', 'brick_warehouse',
                 'industrial_shed', 'civic_classical', 'suburban_house', 'apartment_block', 'mixed_use', 'airport',
                 'church', 'institutional', 'parking_garage', 'houseboat', 'military_historic']
BF_LIDAR, BF_ESTIMATED, BF_PART, BF_OUTLINE, BF_ROOF_FIT, BF_ATTACHED, BF_ELEVATED, BF_MESH = 1, 2, 4, 8, 16, 32, 64, 128
