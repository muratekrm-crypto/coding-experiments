"""Binary container + codecs shared by all baked files (decoded by src/data/codec.js).

File layout (little endian):
  'SFD1' | u32 headerLen | header JSON (utf-8, space padded to 4-byte multiple) | payload
header.chunks = [[offset, length], ...] byte ranges inside payload; each chunk is a zlib stream
(inflated in the browser with DecompressionStream('deflate')).

Raster codec 'med16': int16 values, LOCO-I median-edge predictor, zigzag, split into low/high byte
planes, zlib. One chunk per horizontal band (bands decode independently).
Column codecs (tables): 'raw' (typed array bytes), 'dvarint' (delta + zigzag + LEB128 varint of
int values), 'varint' (zigzag LEB128), each column its own chunk.
"""
from __future__ import annotations

import json
import zlib

import numpy as np

MAGIC = b'SFD1'


def pack(header: dict, chunks: list[bytes]) -> bytes:
    offs = []
    o = 0
    for c in chunks:
        offs.append([o, len(c)])
        o += len(c)
    header = dict(header)
    header['chunks'] = offs
    hj = json.dumps(header, separators=(',', ':')).encode()
    hj += b' ' * ((-len(hj)) % 4)
    return MAGIC + np.uint32(len(hj)).tobytes() + hj + b''.join(chunks)


def unpack(buf: bytes):
    assert buf[:4] == MAGIC
    hl = int(np.frombuffer(buf[4:8], np.uint32)[0])
    header = json.loads(buf[8:8 + hl].decode())
    base = 8 + hl
    chunks = [buf[base + o: base + o + n] for o, n in header['chunks']]
    return header, chunks


def zigzag16(r):
    r = r.astype(np.int32)
    return ((r << 1) ^ (r >> 31)).astype(np.uint16)


def unzigzag16(z):
    z = z.astype(np.int32)
    return ((z >> 1) ^ -(z & 1)).astype(np.int32)


def med_residual(v):
    """LOCO-I MED predictor residuals of an int32 2-D array (first row: left; first col: up)."""
    v = v.astype(np.int32)
    pred = np.zeros_like(v)
    a = np.zeros_like(v)  # left
    b = np.zeros_like(v)  # up
    c = np.zeros_like(v)  # up-left
    a[:, 1:] = v[:, :-1]
    b[1:, :] = v[:-1, :]
    c[1:, 1:] = v[:-1, :-1]
    mx = np.maximum(a, b)
    mn = np.minimum(a, b)
    p = np.where(c >= mx, mn, np.where(c <= mn, mx, a + b - c))
    pred[1:, 1:] = p[1:, 1:]
    pred[0, 1:] = v[0, :-1]
    pred[1:, 0] = v[:-1, 0]
    pred[0, 0] = 0
    return v - pred


def med_reconstruct(res):
    """Reference decoder (slow, python) for tests."""
    rows, cols = res.shape
    v = np.zeros((rows, cols), np.int32)
    for r in range(rows):
        for cc in range(cols):
            if r == 0:
                p = v[r, cc - 1] if cc else 0
            elif cc == 0:
                p = v[r - 1, 0]
            else:
                a, b, c = v[r, cc - 1], v[r - 1, cc], v[r - 1, cc - 1]
                mx, mn = max(a, b), min(a, b)
                p = mn if c >= mx else (mx if c <= mn else a + b - c)
            v[r, cc] = p + res[r, cc]
    return v


def encode_raster_i16(q: np.ndarray, bands=4, level=9):
    """q: int16-range int array [rows, cols] -> (list of band dicts, chunks)."""
    rows, cols = q.shape
    assert q.min() >= -32768 and q.max() <= 32767
    band_rows = (rows + bands - 1) // bands
    out_bands, chunks = [], []
    for b in range(bands):
        r0 = b * band_rows
        r1 = min(rows, r0 + band_rows)
        if r0 >= r1:
            break
        res = med_residual(q[r0:r1])
        assert res.min() >= -32768 and res.max() <= 32767, 'residual overflow'
        zz = zigzag16(res)
        planes = np.concatenate([(zz & 0xFF).astype(np.uint8).ravel(), (zz >> 8).astype(np.uint8).ravel()])
        chunks.append(zlib.compress(planes.tobytes(), level))
        out_bands.append({'row0': r0, 'rows': r1 - r0, 'chunk': len(chunks) - 1})
    return out_bands, chunks


def raster_file(values: np.ndarray, reg: dict, scale: float, kind: str, extra=None, bands=4):
    """Encode a float raster quantised as round(v/scale) int16 (clamped). Returns file bytes."""
    rows, cols = values.shape
    if kind == 'sdf':   # distance-dependent precision: exact near the coast, coarse far away
        a = np.abs(values)
        step = np.where(a < 60, scale, np.where(a < 400, max(scale, 0.5), np.where(a < 2000, max(scale, 2.0), max(scale, 8.0))))
        values = np.round(values / step) * step
    q = np.clip(np.round(values / scale), -32768, 32767).astype(np.int32)
    if kind == 'sdf':   # keep the sign of tiny distances (coastline side must survive quantisation)
        q = np.where((q == 0) & (values < 0), -1, np.where((q == 0), 1, q)).astype(np.int32)
    bl, chunks = encode_raster_i16(q, bands=bands)
    header = {'type': 'raster', 'kind': kind, 'codec': 'med16', 'cols': cols, 'rows': rows,
              'minX': reg['minX'], 'minZ': reg['minZ'], 'maxX': reg['maxX'], 'maxZ': reg['maxZ'],
              'scale': scale, 'bands': bl}
    if extra:
        header.update(extra)
    return pack(header, chunks), q.astype(np.float32) * scale


def raster_u8_file(values: np.ndarray, reg: dict, kind: str, extra=None, bands=4, level=9):
    rows, cols = values.shape
    band_rows = (rows + bands - 1) // bands
    bl, chunks = [], []
    for b in range(bands):
        r0 = b * band_rows
        r1 = min(rows, r0 + band_rows)
        if r0 >= r1:
            break
        chunks.append(zlib.compress(np.ascontiguousarray(values[r0:r1], dtype=np.uint8).tobytes(), level))
        bl.append({'row0': r0, 'rows': r1 - r0, 'chunk': len(chunks) - 1})
    header = {'type': 'raster', 'kind': kind, 'codec': 'u8', 'cols': cols, 'rows': rows,
              'minX': reg['minX'], 'minZ': reg['minZ'], 'maxX': reg['maxX'], 'maxZ': reg['maxZ'], 'bands': bl}
    if extra:
        header.update(extra)
    return pack(header, chunks)


# ------------------------------------------------------------------------------ column tables
def _varint_bytes(u: np.ndarray) -> bytes:
    """LEB128 of a uint64 array (vectorised)."""
    u = u.astype(np.uint64)
    out = []
    n = len(u)
    if n == 0:
        return b''
    # number of bytes per value
    nb = np.ones(n, np.int64)
    t = u >> np.uint64(7)
    while True:
        m = t > 0
        if not m.any():
            break
        nb += m
        t = t >> np.uint64(7)
    total = int(nb.sum())
    buf = np.zeros(total, np.uint8)
    pos = np.concatenate([[0], np.cumsum(nb)[:-1]])
    t = u.copy()
    for k in range(int(nb.max())):
        m = nb > k
        byte = (t[m] & np.uint64(0x7F)).astype(np.uint8)
        more = (nb[m] > k + 1).astype(np.uint8) << 7
        buf[pos[m] + k] = byte | more
        t[m] = t[m] >> np.uint64(7)
    return buf.tobytes()


def zz64(v):
    v = v.astype(np.int64)
    return ((v << 1) ^ (v >> 63)).astype(np.uint64)


def column(name, arr, codec='raw', scale=None, level=9):
    """Encode one column -> (meta, chunk bytes). codec: raw | varint | dvarint.
    scale: for float data stored as ints (value = int * scale)."""
    arr = np.asarray(arr)
    meta = {'name': name, 'codec': codec, 'count': int(arr.shape[0]) if arr.ndim else 1}
    if codec == 'raw':
        meta['dtype'] = {np.dtype('float32'): 'f32', np.dtype('uint8'): 'u8', np.dtype('int8'): 'i8',
                         np.dtype('uint16'): 'u16', np.dtype('int16'): 'i16', np.dtype('uint32'): 'u32',
                         np.dtype('int32'): 'i32'}[arr.dtype]
        data = np.ascontiguousarray(arr).tobytes()
    else:
        if scale is not None:
            iv = np.round(arr.astype(np.float64) / scale).astype(np.int64)
            meta['scale'] = scale
        else:
            iv = arr.astype(np.int64)
        if codec == 'dvarint':
            d = np.diff(iv, prepend=np.int64(0))
            data = _varint_bytes(zz64(d))
        elif codec == 'varint':
            data = _varint_bytes(zz64(iv))
        elif codec == 'uvarint':
            assert iv.min() >= 0
            data = _varint_bytes(iv.astype(np.uint64))
        else:
            raise ValueError(codec)
    return meta, zlib.compress(data, level)


def table_file(kind: str, columns: list, extra=None):
    """columns: list of (meta, chunk). Returns file bytes."""
    metas, chunks = [], []
    for i, (m, c) in enumerate(columns):
        m = dict(m)
        m['chunk'] = i
        metas.append(m)
        chunks.append(c)
    header = {'type': 'table', 'kind': kind, 'columns': metas}
    if extra:
        header.update(extra)
    return pack(header, chunks)
