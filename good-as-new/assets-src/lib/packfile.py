"""The file format of a pack, written and read. `src/world/render/pack.ts` reads the same.

    \\0asm, version 1              a valid, empty WebAssembly module, because the place the game is
    custom section "gan":          published at serves no other binary files
        gzip:
            u32 header length, header (JSON), streams

A stream holds whole numbers. Each column is stored as differences between neighbours, folded so
small ones stay small whatever their sign, low bytes first and high bytes after them. That is what
gzip likes, and it halves the file.
"""
import gzip
import json
import struct
import zlib
from pathlib import Path

import numpy as np

MAGIC = b'\0asm\1\0\0\0'
SECTION = b'gan'
VERSION = 1


def squeeze(values: np.ndarray, width: int) -> bytes:
    """Rows × columns of whole numbers of `width` bytes, made small for gzip."""
    v = np.asarray(values, np.int64).reshape(len(values), -1)
    top = 1 << (8 * width)
    d = np.diff(v, axis=0, prepend=np.zeros((1, v.shape[1]), np.int64)) % top
    d = np.where(d >= top // 2, d - top, d)
    folded = np.where(d < 0, -2 * d - 1, 2 * d).T.reshape(-1)
    return b''.join(((folded >> (8 * i)) & 255).astype(np.uint8).tobytes() for i in range(width))


def unsqueeze(data: bytes, rows: int, columns: int, width: int) -> np.ndarray:
    raw = np.frombuffer(data, np.uint8).reshape(width, columns, rows).astype(np.int64)
    folded = sum(raw[i] << (8 * i) for i in range(width))
    d = np.where(folded & 1, -(folded + 1) // 2, folded // 2)
    return (np.cumsum(d, axis=1) % (1 << (8 * width))).T


def _step(span: float, room: int) -> float:
    """The smallest power of two that spans the range, so the browser loses nothing."""
    return 2.0 ** np.ceil(np.log2(max(span, 1e-6) / room))


def fit_normals(n: np.ndarray) -> np.ndarray:
    """Three signed bytes whose direction is as close as possible. Their length may vary, the
    shader makes them one long anyway: ten times finer than rounding a unit vector."""
    n = n / np.maximum(np.abs(n).max(1, keepdims=True), 1e-12)
    best, error = np.zeros((len(n), 3), np.int64), np.full(len(n), np.inf)
    true = n / np.linalg.norm(n, axis=1, keepdims=True)
    for size in range(64, 128):
        q = np.round(n * size)
        e = 1 - (q * true).sum(1) / np.linalg.norm(q, axis=1)
        better = e < error - 1e-12
        best[better], error[better] = q[better], e[better]
    return best


def fit_weights(w: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """The four strongest bones per point, as bytes that add up to exactly 255."""
    count = min(4, w.shape[1])
    order = np.argsort(-w, axis=1, kind='stable')[:, :count]
    v = np.take_along_axis(w, order, 1)
    v = v / v.sum(1, keepdims=True) * 255
    b = np.floor(v).astype(np.int64)
    left = 255 - b.sum(1)
    rank = np.argsort(np.argsort(-(v - b), axis=1, kind='stable'), axis=1)
    b += rank < left[:, None]
    joints = np.zeros((len(w), 4), np.int64)
    weights = np.zeros((len(w), 4), np.int64)
    joints[:, :count], weights[:, :count] = np.where(b > 0, order, 0), b
    return joints, weights


class Writer:
    def __init__(self):
        self.streams: list[bytes] = []
        self.at = 0

    def add(self, values, width: int) -> list[int]:
        data = squeeze(values, width)
        place = [self.at, len(data)]
        self.streams.append(data)
        self.at += len(data)
        return place

    def mesh(self, baked) -> dict:
        """Writes the streams of one mesh and returns its entry for the header."""
        n = len(baked.position)
        low, high = baked.position.min(0), baked.position.max(0)
        step = _step(float((high - low).max()), 65000)
        origin = np.floor(low / step)
        uv_step = _step(float(np.ptp(baked.uv, 0).max()), 65000)
        uv_origin = np.floor(baked.uv.min(0) / uv_step)
        kinds, surface = np.unique(baked.surface, return_inverse=True)
        entry = {
            'points': n, 'tris': len(baked.index), 'step': step, 'origin': (origin * step).tolist(),
            'uvStep': uv_step, 'uvOrigin': (uv_origin * uv_step).tolist(), 'surfaces': kinds.tolist(),
            'at': {
                'position': self.add(np.round(baked.position / step) - origin, 2),
                'normal': self.add(fit_normals(baked.normal), 1),
                'uv': self.add(np.round(baked.uv / uv_step) - uv_origin, 2),
                'surface': self.add(surface, 1),
                'mask': self.add(np.round(baked.mask * 255), 1),
                'index': self.add(baked.index.reshape(-1, 1), 2 if n <= 65535 else 4),
            },
        }
        if len(kinds) > 256:
            raise ValueError('more than 256 different surfaces in one mesh')
        if baked.uv1 is not None:
            entry['at']['uv1'] = self.add(np.round(baked.uv1 * 65535), 2)
        if baked.weights is not None:
            joints, weights = fit_weights(baked.weights)
            entry['at']['joints'] = self.add(joints, 1)
            entry['at']['weights'] = self.add(weights, 1)
        return entry

    def finish(self, header: dict) -> bytes:
        text = json.dumps(header, ensure_ascii=False, separators=(',', ':')).encode()
        body = gzip.compress(struct.pack('<I', len(text)) + text + b''.join(self.streams), 9, mtime=0)
        name = bytes([len(SECTION)]) + SECTION
        return MAGIC + b'\0' + _leb(len(name) + len(body)) + name + body


def _leb(n: int) -> bytes:
    out = bytearray()
    while True:
        out.append(n & 127 | (128 if n > 127 else 0))
        n >>= 7
        if not n:
            return bytes(out)


def read(path: Path) -> tuple[dict, list[dict]]:
    """Header and meshes, with real metres, unit normals and masks from 0 to 1."""
    data = Path(path).read_bytes()
    if data[:8] != MAGIC or data[8] != 0:
        raise ValueError(f'{path} is not a pack')
    at, shift, size = 9, 0, 0
    while True:
        byte = data[at]
        size |= (byte & 127) << shift
        shift, at = shift + 7, at + 1
        if byte < 128:
            break
    if data[at + 1:at + 1 + data[at]] != SECTION or at + size != len(data):
        raise ValueError(f'{path} is not a pack')
    body = zlib.decompress(data[at + 1 + data[at]:], 31)
    length = struct.unpack_from('<I', body)[0]
    header, start = json.loads(body[4:4 + length]), 4 + length
    if header['v'] != VERSION:
        raise ValueError(f"{path} has version {header['v']}, this library reads {VERSION}: build it again")
    return header, [_read_mesh(m, body, start) for m in header['meshes']]


def _read_mesh(m: dict, body: bytes, start: int) -> dict:
    def get(name, rows, columns, width):
        o, n = m['at'][name]
        return unsqueeze(body[start + o:start + o + n], rows, columns, width)

    def signed(a):
        return np.where(a > 127, a - 256, a).astype(float)
    n = m['points']
    normal = signed(get('normal', n, 3, 1))
    out = {
        'position': get('position', n, 3, 2) * m['step'] + m['origin'],
        'normal': normal / np.linalg.norm(normal, axis=1, keepdims=True),
        'uv': get('uv', n, 2, 2) * m['uvStep'] + m['uvOrigin'],
        'surface': np.array(m['surfaces'])[get('surface', n, 1, 1)[:, 0]],
        'mask': get('mask', n, 4, 1) / 255,
        'index': get('index', m['tris'] * 3, 1, 2 if n <= 65535 else 4).reshape(-1, 3),
    }
    if 'joints' in m['at']:
        out['joints'], out['weights'] = get('joints', n, 4, 1), get('weights', n, 4, 1) / 255
    return out
