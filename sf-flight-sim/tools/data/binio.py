"""Little helpers to write the compact binary formats (buildings.bin, roads.bin).

Varints are unsigned LEB128 (7 bits per byte, low bits first, high bit = continuation);
signed values use zigzag ((v << 1) ^ (v >> 63)). All vectorised with numpy.
"""
from __future__ import annotations

import struct

import numpy as np


def zigzag(v):
    v = np.asarray(v, np.int64)
    return ((v << 1) ^ (v >> 63)).astype(np.uint64)


def varint(v) -> bytes:
    v = np.asarray(v, np.uint64).ravel()
    if v.size == 0:
        return b''
    n = np.ones(v.shape, np.int64)
    for k in range(1, 10):
        n += v >= np.uint64(1 << (7 * k))
    off = np.cumsum(n) - n
    out = np.zeros(int(n.sum()), np.uint8)
    for k in range(int(n.max())):
        m = n > k
        byte = ((v[m] >> np.uint64(7 * k)) & np.uint64(0x7F)).astype(np.uint8)
        byte |= np.where(n[m] > k + 1, 0x80, 0).astype(np.uint8)
        out[off[m] + k] = byte
    return out.tobytes()


def decode_varints(buf: bytes, count: int, pos: int = 0):
    """Reference decoder (tests): returns (values list, new pos)."""
    out = []
    for _ in range(count):
        v = 0
        s = 0
        while True:
            b = buf[pos]
            pos += 1
            v |= (b & 0x7F) << s
            s += 7
            if b < 0x80:
                break
        out.append(v)
    return out, pos


class Writer:
    """Accumulates sections, keeping every section 4-byte aligned."""

    def __init__(self, header_size):
        self.parts = [bytes(header_size)]
        self.size = header_size

    def add(self, data: bytes) -> int:
        pad = (-self.size) % 4
        if pad:
            self.parts.append(bytes(pad))
            self.size += pad
        off = self.size
        self.parts.append(data)
        self.size += len(data)
        return off

    def finish(self, header: bytes) -> bytes:
        pad = (-self.size) % 4
        if pad:
            self.parts.append(bytes(pad))
            self.size += pad
        assert len(header) <= len(self.parts[0]), 'header larger than reserved space'
        self.parts[0] = header.ljust(len(self.parts[0]), b'\0')
        return b''.join(self.parts)


def strings_section(index_value_pairs):
    """[(index, str)] sorted by index -> varint (indexDelta, byteLength) + utf8 bytes per entry."""
    out = bytearray()
    prev = 0
    for i, s in index_value_pairs:
        b = s.encode('utf-8')
        out += varint([i - prev, len(b)])
        out += b
        prev = i
    return bytes(out)


def pack_header(fmt, *vals):
    return struct.pack('<' + fmt, *vals)
