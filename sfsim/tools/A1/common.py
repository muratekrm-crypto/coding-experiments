"""Shared constants/helpers for the A1 ground-data pipeline.
Projection = src/core/geo.js EXACTLY (local equirectangular about ORIGIN, +X east, +Z south)."""
import math, os
import numpy as np

ORIGIN_LAT, ORIGIN_LON = 37.725, -122.38
_phi = ORIGIN_LAT * math.pi / 180
M_PER_DEG_LAT = 111132.92 - 559.82 * math.cos(2 * _phi) + 1.175 * math.cos(4 * _phi) - 0.0023 * math.cos(6 * _phi)
M_PER_DEG_LON = 111412.84 * math.cos(_phi) - 93.5 * math.cos(3 * _phi) + 0.118 * math.cos(5 * _phi)

ROOT_X0, ROOT_Z0, ROOT_SIZE = -65536.0, -65536.0, 131072.0
H_OFF, H_SCALE = -300.0, 0.025          # height tiles: h = -300 + 0.025*u (uint16)
R_MERC = 6378137.0

WORK = '/home/user/work/A1'
LIDAR = '/home/user/work/lidar'
REPO = '/home/user/coding-experiments/sfsim'

def lonlat_to_local(lon, lat):
    return (np.asarray(lon) - ORIGIN_LON) * M_PER_DEG_LON, -(np.asarray(lat) - ORIGIN_LAT) * M_PER_DEG_LAT

def local_to_lonlat(x, z):
    return ORIGIN_LON + np.asarray(x) / M_PER_DEG_LON, ORIGIN_LAT - np.asarray(z) / M_PER_DEG_LAT

def merc_to_lonlat(X, Y):
    lon = np.asarray(X) / R_MERC * (180 / math.pi)
    lat = (2 * np.arctan(np.exp(np.asarray(Y) / R_MERC)) - math.pi / 2) * (180 / math.pi)
    return lon, lat

def lonlat_to_merc(lon, lat):
    lon = np.asarray(lon, dtype=np.float64); lat = np.asarray(lat, dtype=np.float64)
    return lon * math.pi / 180 * R_MERC, R_MERC * np.log(np.tan(math.pi / 4 + lat * math.pi / 360))

def tile_size(L):
    return ROOT_SIZE / (1 << L)

def tile_bounds(L, i, j):
    s = tile_size(L)
    return ROOT_X0 + i * s, ROOT_Z0 + j * s, ROOT_X0 + (i + 1) * s, ROOT_Z0 + (j + 1) * s

def enc_h(h):
    return np.clip(np.round((np.asarray(h, dtype=np.float64) - H_OFF) / H_SCALE), 0, 65535).astype(np.uint16)

def dec_h(u):
    return H_OFF + H_SCALE * np.asarray(u, dtype=np.float32)
