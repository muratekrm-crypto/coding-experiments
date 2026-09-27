"""Sentinel-2 L2A scene discovery (sentinel-cogs bucket): list scenes of an MGRS tile, read cloud cover
from the STAC item JSON, cache the result."""
from __future__ import annotations

import json
from concurrent.futures import ThreadPoolExecutor

from common import CACHE, http_get, log, s3_list

BUCKET = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com'
PREFIX = 'sentinel-s2-l2a-cogs'


def scenes(tile='10SEG', years=range(2019, 2026), months=(9, 10, 11)):
    cache = CACHE / 's2' / f'scenes_{tile}.json'
    cache.parent.mkdir(parents=True, exist_ok=True)
    known = json.loads(cache.read_text()) if cache.exists() else {}
    zone, band, sq = tile[:2], tile[2], tile[3:]
    dirs = []
    for y in years:
        for m in months:
            _, pre = s3_list(BUCKET, f'{PREFIX}/{zone}/{band}/{sq}/{y}/{m}/', delimiter='/')
            dirs += pre
    todo = [d for d in dirs if d not in known]

    def item(d):
        name = d.rstrip('/').split('/')[-1]
        try:
            j = json.loads(http_get(f'{BUCKET}/{d}{name}.json'))
            p = j.get('properties', {})
            return d, {'name': name, 'date': p.get('datetime'), 'cloud': p.get('eo:cloud_cover'),
                       'coverage': p.get('s2:nodata_pixel_percentage', p.get('sentinel:data_coverage')),
                       'sun_el': 90 - p['view:sun_elevation'] if 'view:sun_elevation' not in p else p.get('view:sun_elevation'),
                       'assets': sorted(j.get('assets', {}).keys()),
                       'boa_offset': p.get('earthsearch:boa_offset_applied'),
                       'baseline': p.get('s2:processing_baseline')}
        except Exception as e:
            return d, {'name': name, 'error': str(e)}

    with ThreadPoolExecutor(16) as ex:
        for d, it in ex.map(item, todo):
            known[d] = it
    cache.write_text(json.dumps(known, indent=0))
    return known


if __name__ == '__main__':
    import sys
    tile = sys.argv[1] if len(sys.argv) > 1 else '10SEG'
    s = scenes(tile)
    good = sorted([v for v in s.values() if v.get('cloud') is not None and v['cloud'] < 3], key=lambda v: v['date'])
    for v in good:
        print(v['name'], v['date'][:10], 'cloud', round(v['cloud'], 2), 'nodata', v['coverage'], 'sunEl', v.get('sun_el'), 'bl', v.get('baseline'), 'off', v.get('boa_offset'))
    print(len(s), 'scenes;', len(good), 'with cloud<3%')
