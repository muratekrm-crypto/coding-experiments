#!/bin/sh
# Regenerate data/city from scratch (A2). Intermediates: ${A2_WORK:-/home/user/work/A2}. LiDAR: A1's /home/user/work/lidar.
set -e
T=$(dirname "$0")
N="nice -n 10 python3"
$N $T/fetch_overture.py buildings/building buildings/building_part transportation/segment base/land_use base/infrastructure base/water base/land
$N $T/dem.py
$N $T/buildings.py
$N $T/lidar_buildings.py --workers 3
$N $T/roads.py
$N $T/extras.py
$N $T/trees.py --workers 3
$N $T/pack.py
node $T/test_decode.mjs 62,56
python3 $T/sizes.py
