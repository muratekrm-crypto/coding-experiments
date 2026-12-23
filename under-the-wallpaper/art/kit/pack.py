"""Packs: typed arrays in one file that the page may load.

A pack is a valid, empty WebAssembly module that carries its data in a custom section, because the viewer
serves .wasm files but no .bin files. The format is described in docs/architecture.md, section 13. The same is
written and read by tools/lib/pack.mjs and read by src/shared/pack.ts; tests/shared/pack.test.mjs compares all three.

    from pack import read_pack, write_pack
    write_pack("shelving.wasm", "solids", "shelving", {"position": positions, "index": indices}, {"meshes": meshes})

Needs Python and NumPy only. `python pack.py <file>` prints what is in a pack.
"""

from __future__ import annotations

import json
import struct
import sys
import zlib
from pathlib import Path
from typing import Any, NamedTuple

import numpy as np

TYPES = {"f32": "<f4", "f16": "<f2", "u32": "<u4", "u16": "<u2", "i16": "<i2", "u8": "u1", "i8": "i1"}
NAMES = {np.dtype(code): name for name, code in TYPES.items()}

EMPTY_MODULE = b"\0asm\x01\0\0\0"
SECTION = b"utw"
VERSION = 1
DEFLATED = 1


class Pack(NamedTuple):
    kind: str
    name: str
    blocks: dict[str, np.ndarray]
    meta: Any


def write_pack(path: str | Path, kind: str, name: str, blocks: dict[str, np.ndarray], meta: Any = None, compress: bool = True) -> int:
    """Writes the arrays in their own types, row after row, and returns the size of the file in bytes."""
    table: dict[str, dict[str, Any]] = {}
    body = bytearray()
    for block, array in blocks.items():
        if array.dtype not in NAMES:
            raise TypeError(f"{name}: block {block} is {array.dtype}, but a pack holds only {', '.join(TYPES)}")
        data = array.tobytes()
        entry: dict[str, Any] = {"type": NAMES[array.dtype], "n": int(array.size), "off": len(body)}
        if compress and array.itemsize > 1:
            shuffled = _shuffle(data, array.itemsize)
            if len(_deflate(shuffled, 6)) < len(_deflate(data, 6)):
                entry["filter"], data = "shuffle", shuffled
        table[block] = entry
        body += data + bytes(-len(data) % 4)

    head = json.dumps({"kind": kind, "name": name, "blocks": table, "meta": meta}, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
    text = head.encode()
    packed = _deflate(bytes(body), 9) if compress else bytes(body)
    content = b"UTWP" + struct.pack("<III", VERSION, DEFLATED if compress else 0, len(text)) + text + packed
    section = _leb(len(SECTION)) + SECTION + content
    file = EMPTY_MODULE + b"\0" + _leb(len(section)) + section
    Path(path).write_bytes(file)
    return len(file)


def read_pack(path: str | Path) -> Pack:
    file = Path(path).read_bytes()
    if file[:9] != EMPTY_MODULE + b"\0":
        raise ValueError(f"{path} is not a pack")
    size, at = _read_leb(file, 9)
    if at + size != len(file):
        raise ValueError(f"{path} is cut off or has something behind its end")
    length, at = _read_leb(file, at)
    at += length
    magic, version, flags, text_size = struct.unpack_from("<4sIII", file, at)
    if magic != b"UTWP" or version != VERSION:
        raise ValueError(f"{path} is not a pack of version {VERSION}")
    at += 16
    head = json.loads(file[at : at + text_size])
    body = file[at + text_size :]
    if flags & DEFLATED:
        body = zlib.decompress(body, -15)

    blocks = {}
    for block, entry in head["blocks"].items():
        kind = np.dtype(TYPES[entry["type"]])
        data = body[entry["off"] : entry["off"] + entry["n"] * kind.itemsize]
        if entry.get("filter") == "shuffle":
            data = np.frombuffer(data, "u1").reshape(kind.itemsize, -1).T.tobytes()
        blocks[block] = np.frombuffer(data, kind)
    return Pack(head["kind"], head["name"], blocks, head["meta"])


def _shuffle(data: bytes, size: int) -> bytes:
    """First the first bytes of all numbers, then all second bytes, and so on: neighbours that differ little then look alike."""
    return np.frombuffer(data, "u1").reshape(-1, size).T.tobytes()


def _deflate(data: bytes, level: int) -> bytes:
    deflater = zlib.compressobj(level, zlib.DEFLATED, -15)
    return deflater.compress(data) + deflater.flush()


def _leb(number: int) -> bytes:
    """WebAssembly writes sizes in groups of seven bits, the lowest first."""
    groups = bytearray()
    while number > 0x7F:
        groups.append(number & 0x7F | 0x80)
        number >>= 7
    groups.append(number)
    return bytes(groups)


def _read_leb(data: bytes, at: int) -> tuple[int, int]:
    number = shift = 0
    while True:
        number |= (data[at] & 0x7F) << shift
        shift += 7
        at += 1
        if data[at - 1] < 0x80:
            return number, at


if __name__ == "__main__":
    pack = read_pack(sys.argv[1])
    print(f"{pack.kind}: {pack.name}")
    for label, values in pack.blocks.items():
        span = f"{values.min():g} to {values.max():g}" if values.size else "empty"
        print(f"  {label:<12}{NAMES[values.dtype]:<5}{values.size:>10}   {span}")
    print(json.dumps(pack.meta, ensure_ascii=False, indent=2))
