"""Minimal glTF 2.0 binary (GLB) writer (tools/M, reusable)."""
import json
import struct

import numpy as np

FLOAT, UBYTE, USHORT, UINT, BYTE, SHORT = 5126, 5121, 5123, 5125, 5120, 5122
_COMP = {np.dtype(np.float32): FLOAT, np.dtype(np.uint8): UBYTE, np.dtype(np.uint16): USHORT,
         np.dtype(np.uint32): UINT, np.dtype(np.int8): BYTE, np.dtype(np.int16): SHORT}
_TYPE = {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4', 16: 'MAT4'}
ARRAY_BUFFER, ELEMENT_ARRAY_BUFFER = 34962, 34963


class GLB:
    def __init__(self, generator='sfsim tools/M'):
        self.j = {'asset': {'version': '2.0', 'generator': generator}, 'scene': 0, 'scenes': [{'nodes': []}],
                  'nodes': [], 'meshes': [], 'materials': [], 'textures': [], 'images': [], 'samplers': [],
                  'accessors': [], 'bufferViews': [], 'buffers': []}
        self.bin = bytearray()
        self._tex_cache = {}

    def view(self, data, target=None, stride=None):
        while len(self.bin) % 4:
            self.bin.append(0)
        off = len(self.bin)
        self.bin += data
        v = {'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}
        if target:
            v['target'] = target
        if stride:
            v['byteStride'] = stride
        self.j['bufferViews'].append(v)
        return len(self.j['bufferViews']) - 1

    def accessor(self, arr, target=ARRAY_BUFFER, normalized=False, minmax=False):
        arr = np.ascontiguousarray(arr)
        comps = 1 if arr.ndim == 1 else arr.shape[1]
        ctype = _COMP[arr.dtype]
        data = arr.tobytes()
        stride = None
        if target == ARRAY_BUFFER and arr.itemsize * comps % 4:
            # pad each element to 4-byte alignment (glTF vertex attribute rule)
            es = arr.itemsize * comps
            pad = (4 - es % 4) % 4
            buf = np.zeros((len(arr), es + pad), np.uint8)
            buf[:, :es] = np.frombuffer(data, np.uint8).reshape(len(arr), es)
            data = buf.tobytes()
            stride = es + pad
        bv = self.view(data, target, stride)
        acc = {'bufferView': bv, 'componentType': ctype, 'count': int(len(arr)), 'type': _TYPE[comps]}
        if normalized:
            acc['normalized'] = True
        if minmax:
            a2 = arr.reshape(len(arr), -1)
            acc['min'] = [float(x) for x in a2.min(axis=0)]
            acc['max'] = [float(x) for x in a2.max(axis=0)]
        self.j['accessors'].append(acc)
        return len(self.j['accessors']) - 1

    def image(self, data, mime, name=None):
        bv = self.view(data)
        im = {'bufferView': bv, 'mimeType': mime}
        if name:
            im['name'] = name
        self.j['images'].append(im)
        return len(self.j['images']) - 1

    def sampler(self, wrap_s=10497, wrap_t=10497):
        s = {'magFilter': 9729, 'minFilter': 9987, 'wrapS': wrap_s, 'wrapT': wrap_t}
        for i, e in enumerate(self.j['samplers']):
            if e == s:
                return i
        self.j['samplers'].append(s)
        return len(self.j['samplers']) - 1

    def texture(self, key, data, mime, name=None, wrap=(10497, 10497)):
        if key in self._tex_cache:
            return self._tex_cache[key]
        img = self.image(data, mime, name)
        self.j['textures'].append({'source': img, 'sampler': self.sampler(*wrap)})
        idx = len(self.j['textures']) - 1
        self._tex_cache[key] = idx
        return idx

    def material(self, m):
        self.j['materials'].append(m)
        return len(self.j['materials']) - 1

    def mesh(self, name, prims, extras=None):
        m = {'name': name, 'primitives': prims}
        if extras:
            m['extras'] = extras
        self.j['meshes'].append(m)
        return len(self.j['meshes']) - 1

    def node(self, n, root=True):
        self.j['nodes'].append(n)
        idx = len(self.j['nodes']) - 1
        if root:
            self.j['scenes'][0]['nodes'].append(idx)
        return idx

    def write(self, path, extensions_used=None):
        while len(self.bin) % 4:
            self.bin.append(0)
        self.j['buffers'] = [{'byteLength': len(self.bin)}]
        for k in ['textures', 'images', 'samplers', 'materials']:
            if not self.j[k]:
                del self.j[k]
        if extensions_used:
            self.j['extensionsUsed'] = sorted(set(extensions_used))
        js = json.dumps(self.j, separators=(',', ':')).encode('utf-8')
        while len(js) % 4:
            js += b' '
        total = 12 + 8 + len(js) + 8 + len(self.bin)
        with open(path, 'wb') as f:
            f.write(struct.pack('<III', 0x46546C67, 2, total))
            f.write(struct.pack('<II', len(js), 0x4E4F534A))
            f.write(js)
            f.write(struct.pack('<II', len(self.bin), 0x004E4942))
            f.write(self.bin)
        return total
