#!/bin/sh
# Rebuilds every DATA product in dependency order (each step caches its raw downloads in .cache/data).
#   landcover -> roads -> imagery (uses landcover water + roads bridges) -> buildings (roof colours
#   from the imagery) -> quick-look overlays + alignment check.
set -e
cd "$(dirname "$0")"
python3 landcover.py
python3 roads.py
python3 imagery.py --preview
python3 buildings.py
python3 quicklook.py
