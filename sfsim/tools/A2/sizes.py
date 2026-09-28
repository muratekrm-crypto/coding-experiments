"""Report compressed bytes per layer/array of the packed city data (diagnostics)."""
import sys, zlib, json, os
sys.path.insert(0, os.path.dirname(__file__))
from common import REPO
idx = json.load(open(f'{REPO}/data/city/index.json'))
packs = [open(f'{REPO}/' + p['file'], 'rb').read() for p in idx['packs']]
tot = {}
for t in idx['tiles']:
    raw = zlib.decompress(packs[t[2]][t[3]:t[3] + t[4]])
    hl = int.from_bytes(raw[4:8], 'little'); h = json.loads(raw[8:8 + hl]); base = 8 + hl
    for name, (dt, off, ln) in h['arrays'].items():
        sz = {'u8': 1, 'i8': 1, 'u16': 2, 'i16': 2, 'u32': 4, 'i32': 4, 'f32': 4, 'vz': 1, 'd16': 1}[dt] * ln
        c = len(zlib.compress(raw[base + off:base + off + sz], 6))
        tot[name.split('.')[0]] = tot.get(name.split('.')[0], 0) + c; tot[name] = tot.get(name, 0) + c
for k, v in sorted(tot.items(), key=lambda kv: -kv[1])[:int(sys.argv[1]) if len(sys.argv) > 1 else 25]: print(f'{k:14s} {v/1e6:6.2f} MB')
print('global', {k: v[2] for k, v in idx.get('global', {}).items()}, 'total', sum(p['bytes'] for p in idx['packs']) / 1e6)
