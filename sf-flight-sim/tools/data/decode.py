"""Python decoders for the shipped binary files (mirror src/data/buildings.js and src/data/roads.js).

Used by the quick-look overlays and by the imagery pipeline (bridge masks). Vectorised: the
varint streams are decoded with numpy in one pass.
"""
from __future__ import annotations

import struct

import numpy as np


def varints(buf: bytes, pos: int, n: int):
    """Decodes n unsigned LEB128 varints starting at pos -> (int64 array, end pos)."""
    a = np.frombuffer(buf, np.uint8, offset=pos)
    # every value ends at a byte < 0x80; take the first n such ends
    ends = np.flatnonzero(a < 0x80)[:n]
    if len(ends) < n:
        raise ValueError('truncated varint stream')
    last = int(ends[-1]) + 1
    a = a[:last].astype(np.int64)
    starts = np.concatenate([[0], ends[:-1] + 1])
    vid = np.repeat(np.arange(n), ends - starts + 1)
    shift = 7 * (np.arange(last) - starts[vid])
    vals = np.zeros(n, np.int64)
    np.add.at(vals, vid, (a & 0x7F) << shift)
    return vals, pos + last


def unzig(u):
    u = np.asarray(u, np.int64)
    return (u >> 1) ^ -(u & 1)


def _polylines(buf, off_len, off_c, count, quantum):
    lens, _ = varints(buf, off_len, count)
    d, _ = varints(buf, off_c, int(lens.sum()) * 2)
    d = unzig(d).reshape(-1, 2)
    starts = np.cumsum(lens) - lens
    # absolute first vertices (delta-coded across items), then running sums within each item
    firsts = np.cumsum(d[starts], 0)
    dd = d.copy()
    dd[starts] = 0
    cs = np.cumsum(dd, 0)
    xy = cs - np.repeat(cs[starts], lens, 0) + np.repeat(firsts, lens, 0)
    return xy * quantum, starts, lens


def _strings(buf, pos):
    n, pos = varints(buf, pos, 1)
    out = {}
    idx = 0
    for _ in range(int(n[0])):
        (di, ln), pos = varints(buf, pos, 2)
        idx += int(di)
        out[idx] = buf[pos:pos + int(ln)].decode('utf-8')
        pos += int(ln)
    return out


def buildings(path):
    """dict(count, xy (V,2) float, start, length, height, minHeight, kind, roof (N,3), names {i: str})."""
    buf = open(path, 'rb').read()
    magic, ver, count, nv, q, hs, _nn = struct.unpack_from('<4sIIIffI', buf, 0)
    assert magic == b'SFBL', magic
    off_h, off_k, off_r, off_id, off_mh, off_len, off_c, off_n = struct.unpack_from('<8I', buf, 28)
    xy, starts, lens = _polylines(buf, off_len, off_c, count, q)
    height = np.frombuffer(buf, '<u2', count, off_h) * hs
    kind = np.frombuffer(buf, np.uint8, count, off_k)
    roof = np.frombuffer(buf, np.uint8, count * 3, off_r).reshape(-1, 3)
    nmin, p = varints(buf, off_mh, 1)
    mh = np.zeros(count)
    if nmin[0]:
        v, _ = varints(buf, p, int(nmin[0]) * 2)
        v = v.reshape(-1, 2)
        mh[np.cumsum(v[:, 0])] = v[:, 1] * hs
    return dict(count=count, xy=xy, start=starts, length=lens, height=height, minHeight=mh, kind=kind,
                roof=roof, names=_strings(buf, off_n))


def roads(path):
    """dict(count, xy, start, length, cls, bridge, tunnel, link, oneway, level, lanes, names [str|None])."""
    buf = open(path, 'rb').read()
    magic, ver, count, nv, q = struct.unpack_from('<4sIIIf', buf, 0)
    assert magic == b'SFRD', magic
    off_cls, off_fl, off_lv, off_ln, off_len, off_c, off_nid, off_nt = struct.unpack_from('<8I', buf, 20)
    xy, starts, lens = _polylines(buf, off_len, off_c, count, q)
    fl = np.frombuffer(buf, np.uint8, count, off_fl)
    nid, _ = varints(buf, off_nid, count)
    table = _strings(buf, off_nt)
    names = [table.get(int(k) - 1) if k else None for k in nid]
    return dict(count=count, xy=xy, start=starts, length=lens, cls=np.frombuffer(buf, np.uint8, count, off_cls),
                bridge=(fl & 1) > 0, tunnel=(fl & 2) > 0, link=(fl & 4) > 0, oneway=(fl >> 3) & 3,
                level=np.frombuffer(buf, np.int8, count, off_lv), lanes=np.frombuffer(buf, np.uint8, count, off_ln),
                names=names)
