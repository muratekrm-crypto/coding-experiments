"""Shared helpers for E's landmark pipeline (tools/E/*). Projection = exact copy of src/core/geo.js."""
import math, os, json
import numpy as np

ORIGIN_LAT, ORIGIN_LON = 37.725, -122.38
_phi = ORIGIN_LAT * math.pi / 180
M_PER_DEG_LAT = 111132.92 - 559.82 * math.cos(2 * _phi) + 1.175 * math.cos(4 * _phi) - 0.0023 * math.cos(6 * _phi)
M_PER_DEG_LON = 111412.84 * math.cos(_phi) - 93.5 * math.cos(3 * _phi) + 0.118 * math.cos(5 * _phi)

def ll2xz(lon, lat):
    return (lon - ORIGIN_LON) * M_PER_DEG_LON, -(lat - ORIGIN_LAT) * M_PER_DEG_LAT

def xz2ll(x, z):
    return ORIGIN_LON + x / M_PER_DEG_LON, ORIGIN_LAT - z / M_PER_DEG_LAT

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
WORK = os.environ.get('E_WORK', '/home/user/work/E')
A2_OVERTURE = os.environ.get('A2_OVERTURE', '/home/user/work/A2/overture')
OVERTURE_RELEASE = os.environ.get('OVERTURE_RELEASE', '2026-09-23.1')
