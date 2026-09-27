#!/usr/bin/env python3
"""SF Flight data pipeline orchestrator (Agent A).

  python3 tools/data/build.py --all            # every stage (skips stages whose outputs exist)
  python3 tools/data/build.py --all --force    # rebuild everything
  python3 tools/data/build.py terrain imagery  # selected stages
  python3 tools/data/build.py manifest         # only rewrite data/manifest.json

Stages: extract (Overture downloads) | terrain (terrain, waterSdf, landclass) | imagery |
        features (airport, landmarks, piers, places) | buildings | roads | trees | manifest | check
Raw downloads are cached in tools/data/.cache/ (restartable).
"""
from __future__ import annotations

import datetime
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from common import DATA, INNER, M_PER_DEG_LAT, M_PER_DEG_LON, ORIGIN_LAT, ORIGIN_LON, OUTER, OVERTURE_RELEASE, log, write_json

FILES = {
    # key: (path relative to project root, label, extra meta)
    'terrainInner': ('data/terrain_inner.bin', 'terrain', {}),
    'terrainOuter': ('data/terrain_outer.bin', 'terrain', {}),
    'sdfInner': ('data/sdf_inner.bin', 'coastline', {}),
    'sdfOuter': ('data/sdf_outer.bin', 'coastline', {}),
    'landclassInner': ('data/landclass_inner.bin', 'land cover', {}),
    'landclassOuter': ('data/landclass_outer.bin', 'land cover', {}),
    'imageryInner': ('data/imagery_inner.jpg', 'imagery', {'mime': 'image/jpeg', **INNER}),
    'imageryOuter': ('data/imagery_outer.jpg', 'imagery', {'mime': 'image/jpeg', **OUTER}),
    'buildings': ('data/buildings.bin', 'buildings', {}),
    'roads': ('data/roads.bin', 'roads', {}),
    'trees': ('data/trees.bin', 'trees', {}),
    'features': ('data/features.json', 'airport & landmarks', {}),
}

SOURCES = [
    'Elevation: AWS Terrain Tiles (terrarium; USGS 3DEP/NED, NOAA coastal DEMs, GMRT/ETOPO bathymetry) — https://registry.opendata.aws/terrain-tiles/',
    f'Overture Maps Foundation {OVERTURE_RELEASE} (buildings, transportation, base, divisions; incl. OpenStreetMap contributors (ODbL), Esri Community Maps, Microsoft/Google ML buildings) — https://overturemaps.org',
    'Imagery: Copernicus Sentinel-2 L2A (ESA), sentinel-cogs on AWS (Element 84) — contains modified Copernicus Sentinel data',
]


def write_manifest():
    root = DATA.parent
    files = {}
    for k, (p, label, extra) in FILES.items():
        fp = root / p
        if fp.exists():
            files[k] = {'path': p, 'bytes': fp.stat().st_size, 'label': label, **extra}
    m = {
        'version': 1,
        'created': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'),
        'origin': {'lat': ORIGIN_LAT, 'lon': ORIGIN_LON},
        'mPerDegLat': M_PER_DEG_LAT, 'mPerDegLon': M_PER_DEG_LON,
        'inner': INNER, 'outer': OUTER,
        'files': files,
        'totalBytes': sum(f['bytes'] for f in files.values()),
        'sources': SOURCES,
        'notes': 'Heights m MSL (NAVD88-based DEM). Rasters texel-center, row 0 = North (minZ). See docs/agents/A.md.',
    }
    extra = DATA / 'manifest_extra.json'
    if extra.exists():
        import json
        m.update(json.loads(extra.read_text()))
    write_json(DATA / 'manifest.json', m, indent=1)
    log(f"manifest: {len(files)} files, {m['totalBytes'] / 1048576:.1f} MB total")


def main(argv):
    force = '--force' in argv
    stages = [a for a in argv if not a.startswith('--')]
    if '--all' in argv:
        # terrain is re-run after buildings (URBAN_DENSE from building density) and features after
        # buildings (landmark -> building indices); '!' = force that step
        stages = ['extract', 'terrain', 'imagery', 'features', 'buildings', 'terrain!', 'features!', 'roads', 'trees', 'manifest', 'check']
    if not stages:
        print(__doc__)
        return
    for st in stages:
        f_all = force
        if st.endswith('!'):
            st, force = st[:-1], True
        log(f'=== stage {st}')
        if st == 'extract':
            import extract
            extract.run(force=force)
        elif st == 'terrain':
            import terrain
            terrain.build(force=force)
        elif st == 'imagery':
            import imagery
            imagery.build(force=force)
        elif st == 'features':
            import features
            features.build(force=force)
        elif st == 'buildings':
            import buildings
            buildings.build(force=force)
        elif st == 'roads':
            import roads
            roads.build(force=force)
        elif st == 'trees':
            import trees
            trees.build(force=force)
        elif st == 'check':
            import check
            check.run()
        write_manifest()
        force = f_all


if __name__ == '__main__':
    main(sys.argv[1:])
