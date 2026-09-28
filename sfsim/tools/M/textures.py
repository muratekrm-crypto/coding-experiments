"""Texture loading/encoding for glTF export (tools/M, reusable).

load_image(path)            -> PIL.Image (PNG/JPG/DDS/RGB/SGI/BMP/TGA; '.png' requested but only '.dds'
                               present and vice versa are tried too)
encode(img, max_size, kind) -> (bytes, mime, info)   kind: 'color' | 'normal' | 'data'
  * resizes (Lanczos) to <= max_size, power-of-two not required (WebGL2)
  * opaque -> JPEG (q 86 colour, 92 normal), alpha -> PNG (quantised to 256 colours when it keeps quality)
  * info: {'alpha': 'opaque'|'mask'|'blend', 'w', 'h'}
"""
import io
import os

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
_ALT_EXT = ['.png', '.dds', '.rgb', '.rgba', '.sgi', '.jpg', '.jpeg', '.bmp', '.tga']


def find_texture(name, dirs):
    """Find a texture file by name in dirs; tolerant to extension swaps and case."""
    if not name:
        return None
    name = name.replace('\\', '/')
    base, ext = os.path.splitext(name)
    for d in dirs:
        for cand in [name] + [base + e for e in _ALT_EXT if e != ext.lower()]:
            p = os.path.join(d, cand)
            if os.path.isfile(p):
                return os.path.normpath(p)
        # case-insensitive fallback
        dd = os.path.join(d, os.path.dirname(name))
        if os.path.isdir(dd):
            low = os.path.basename(base).lower()
            for f in os.listdir(dd):
                fb, fe = os.path.splitext(f)
                if fb.lower() == low and fe.lower() in _ALT_EXT:
                    return os.path.normpath(os.path.join(dd, f))
    return None


def load_image(path):
    img = Image.open(path)
    img.load()
    if img.mode in ('P', 'PA'):
        img = img.convert('RGBA')
    elif img.mode in ('L', 'LA', 'I', 'I;16', 'F'):
        img = img.convert('RGBA' if 'A' in img.mode else 'RGB')
    elif img.mode not in ('RGB', 'RGBA'):
        img = img.convert('RGBA')
    return img


def alpha_kind(img):
    if img.mode != 'RGBA':
        return 'opaque'
    a = np.asarray(img.getchannel('A'))
    if a.min() >= 250:
        return 'opaque'
    mid = np.count_nonzero((a > 16) & (a < 240))
    return 'mask' if mid < 0.02 * a.size else 'blend'


def encode(img, max_size=1024, kind='color', quality=None, force_png=False):
    w, h = img.size
    s = min(1.0, max_size / max(w, h))
    if s < 1.0:
        nw, nh = max(1, round(w * s)), max(1, round(h * s))
        img = img.resize((nw, nh), Image.LANCZOS)
    ak = alpha_kind(img) if kind == 'color' else 'opaque'
    if ak == 'opaque':
        if img.mode == 'RGBA':
            img = img.convert('RGB')
        if force_png:
            buf = io.BytesIO()
            img.save(buf, 'PNG', optimize=True)
            return buf.getvalue(), 'image/png', {'alpha': ak, 'w': img.size[0], 'h': img.size[1]}
        q = quality or (92 if kind == 'normal' else 86)
        buf = io.BytesIO()
        img.save(buf, 'JPEG', quality=q, optimize=True, progressive=False,
                 subsampling=0 if kind == 'normal' else 2)
        return buf.getvalue(), 'image/jpeg', {'alpha': ak, 'w': img.size[0], 'h': img.size[1]}
    buf = io.BytesIO()
    img.save(buf, 'PNG', optimize=True)
    data = buf.getvalue()
    # palette quantisation when it is much smaller (UI-like textures, decals)
    try:
        q = img.quantize(256, method=Image.Quantize.FASTOCTREE)
        b2 = io.BytesIO()
        q.save(b2, 'PNG', optimize=True)
        err = np.abs(np.asarray(q.convert('RGBA'), np.int16) - np.asarray(img, np.int16)).mean()
        if err < 2.0 and b2.tell() < 0.6 * len(data):
            data = b2.getvalue()
    except Exception:  # noqa: BLE001
        pass
    return data, 'image/png', {'alpha': ak, 'w': img.size[0], 'h': img.size[1]}
