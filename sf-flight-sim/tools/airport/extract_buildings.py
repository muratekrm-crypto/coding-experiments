#!/usr/bin/env python3
"""Extract Overture building footprints around SFO (reference only: tower position, terminal
outline for placing aprons / parked aircraft). Reads only intersecting row groups.

    python3 tools/airport/extract_buildings.py   # -> tools/airport/out/buildings.json
"""
import json
import os
import sys

import pyarrow.fs as pafs
import pyarrow.parquet as pq

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from extract_overture import RELEASE, OUT_DIR, intersects, parse_wkb, rg_bbox, s3fs  # noqa: E402

BOX = (-122.400, 37.600, -122.370, 37.635)


def main():
    s3 = s3fs()
    infos = s3.get_file_info(pafs.FileSelector(RELEASE + 'theme=buildings/type=building/', recursive=False))
    files = [i.path for i in infos if i.path.endswith('.parquet')]
    out = []
    for path in files:
        pf = pq.ParquetFile(s3.open_input_file(path))
        md = pf.metadata
        colidx = {md.schema.column(i).path: i for i in range(len(md.schema))}
        hits = [r for r in range(md.num_row_groups) if (bb := rg_bbox(md, r, colidx)) and intersects(bb, BOX)]
        if not hits:
            continue
        print(path.rsplit('/', 1)[-1], hits, file=sys.stderr)
        tbl = pf.read_row_groups(hits, columns=['id', 'geometry', 'bbox', 'height', 'num_floors', 'class', 'subtype', 'names'])
        for row in tbl.to_pylist():
            bb = row['bbox']
            if not intersects((bb['xmin'], bb['ymin'], bb['xmax'], bb['ymax']), BOX):
                continue
            g, _ = parse_wkb(row['geometry'])
            out.append({'id': row['id'], 'height': row['height'], 'floors': row['num_floors'], 'class': row['class'],
                        'subtype': row['subtype'], 'name': (row['names'] or {}).get('primary'), 'geometry': g})
    os.makedirs(OUT_DIR, exist_ok=True)
    with open(os.path.join(OUT_DIR, 'buildings.json'), 'w') as fh:
        json.dump(out, fh)
    print(len(out), 'buildings', file=sys.stderr)


if __name__ == '__main__':
    main()
