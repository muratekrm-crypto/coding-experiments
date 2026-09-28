"""Coarse DEM heightmap for sandbox/E-viewer.html (only used by the sandbox, not the app).
Covers x in [X0, X1], z in [Z0, Z1] (local metres) at STEP m/px. PNG RGB: h = ((R << 8) | G) / 50 - 100."""
import sys, os
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from common import REPO
from dem import sample_xz
X0, X1, Z0, Z1, STEP = -14000, 10000, -15000, 1000, 25
xs = np.arange(X0, X1 + 1, STEP); zs = np.arange(Z0, Z1 + 1, STEP)
H = np.zeros((len(zs), len(xs)), np.float32)
for j, z in enumerate(zs):
    H[j] = sample_xz([(x, z) for x in xs])
H = np.nan_to_num(H, nan=-5.0)
v = np.clip((H + 100) * 50, 0, 65535).astype(np.uint16)
img = np.zeros((len(zs), len(xs), 3), np.uint8); img[..., 0] = v >> 8; img[..., 1] = v & 255
Image.fromarray(img).save(f'{REPO}/sandbox/E-dem.png', optimize=True)
print('sandbox/E-dem.png', img.shape, os.path.getsize(f'{REPO}/sandbox/E-dem.png'))
