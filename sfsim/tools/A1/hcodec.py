"""Height tile codec 'h1' (decoded by src/data/tiles.js).
blob = [0x68 'h', 1 (version), q (quant step in raw units), 0] + deflate-raw(varint stream)
raw grid u (129x129 uint16, row = z north->south, col = x west->east), h = -300 + 0.025*u.
Closed-loop DPCM with the MED (LOCO-I) predictor on reconstructed values; residuals r are
quantised by q (rec = pred + q*r), zigzag-encoded as LEB128 varints."""
import zlib
import numpy as np
from numba import njit

N = 129

@njit(cache=True)
def _encode(u, q, out):
    n = u.shape[0]
    rec = np.zeros((n, n), np.int64)
    p = 0
    for l in range(n):
        for k in range(n):
            if l == 0 and k == 0: pred = 32768
            elif l == 0: pred = rec[l, k - 1]
            elif k == 0: pred = rec[l - 1, k]
            else:
                a = rec[l, k - 1]; b = rec[l - 1, k]; c = rec[l - 1, k - 1]
                mx = a if a > b else b; mn = a if a < b else b
                if c >= mx: pred = mn
                elif c <= mn: pred = mx
                else: pred = a + b - c
            d = int(u[l, k]) - pred
            r = (abs(d) + q // 2) // q
            if d < 0: r = -r
            v = pred + r * q
            while v < 0: r += 1; v += q
            while v > 65535: r -= 1; v -= q
            rec[l, k] = v
            z = (r << 1) if r >= 0 else ((-r) << 1) - 1
            while True:
                b7 = z & 0x7F
                z >>= 7
                if z:
                    out[p] = b7 | 0x80; p += 1
                else:
                    out[p] = b7; p += 1
                    break
    return p, rec

def encode(u, q=1):
    u = np.ascontiguousarray(u, dtype=np.uint16)
    assert u.shape == (N, N)
    buf = np.zeros(N * N * 4, np.uint8)
    p, rec = _encode(u, int(q), buf)
    c = zlib.compressobj(9, zlib.DEFLATED, -15)
    data = c.compress(buf[:p].tobytes()) + c.flush()
    return bytes([0x68, 1, int(q), 0]) + data, rec.astype(np.uint16)

def decode(blob):
    q = blob[2]
    raw = zlib.decompress(blob[4:], -15)
    n = N; rec = np.zeros((n, n), np.int64); p = 0
    for l in range(n):
        for k in range(n):
            z = 0; s = 0
            while True:
                b = raw[p]; p += 1
                z |= (b & 0x7F) << s; s += 7
                if not (b & 0x80): break
            r = (z >> 1) if not (z & 1) else -((z + 1) >> 1)
            if l == 0 and k == 0: pred = 32768
            elif l == 0: pred = rec[l, k - 1]
            elif k == 0: pred = rec[l - 1, k]
            else:
                a = rec[l, k - 1]; b2 = rec[l - 1, k]; c = rec[l - 1, k - 1]
                mx, mn = max(a, b2), min(a, b2)
                pred = mn if c >= mx else (mx if c <= mn else a + b2 - c)
            rec[l, k] = pred + r * q
    return rec.astype(np.uint16)

if __name__ == '__main__':
    rng = np.random.default_rng(1)
    u = np.clip(np.cumsum(np.cumsum(rng.normal(0, 3, (N, N)), 0), 1) + 20000, 0, 65535).astype(np.uint16)
    for q in (1, 2, 4):
        b, rec = encode(u, q)
        d = decode(b)
        assert (d == rec).all(), 'mismatch'
        print(q, len(b), np.abs(d.astype(int) - u).max())

# ---------------------------------------------------------------------------------------------
# 'h2': hierarchical. blob = [0x68, 2, q, 1] + deflate-raw(varints of r), where the prediction P is
# the 4-point Deslauriers-Dubuc (-1,9,9,-1)/16 integer subdivision of the parent's reconstructed
# quadrant (ci = i&1, cj = j&1); parent indices clamped to 0..128. rec = clamp(P + q*r, 0, 65535).
@njit(cache=True)
def _dd(a, b, c, d):
    return (-a + 9 * b + 9 * c - d + 8) // 16

@njit(cache=True)
def predict_from_parent(par, ci, cj):
    n = 129
    R = np.zeros((67, n), np.int64)
    for rr in range(67):
        pr = cj * 64 - 1 + rr
        if pr < 0: pr = 0
        if pr > 128: pr = 128
        for k in range(n):
            if k % 2 == 0:
                R[rr, k] = par[pr, ci * 64 + k // 2]
            else:
                b0 = ci * 64 + (k - 1) // 2
                i0 = b0 - 1; i1 = b0; i2 = b0 + 1; i3 = b0 + 2
                if i0 < 0: i0 = 0
                if i3 > 128: i3 = 128
                if i2 > 128: i2 = 128
                R[rr, k] = _dd(np.int64(par[pr, i0]), np.int64(par[pr, i1]), np.int64(par[pr, i2]), np.int64(par[pr, i3]))
    P = np.zeros((n, n), np.int64)
    for l in range(n):
        for k in range(n):
            if l % 2 == 0:
                v = R[l // 2 + 1, k]
            else:
                a = (l - 1) // 2
                v = _dd(R[a, k], R[a + 1, k], R[a + 2, k], R[a + 3, k])
            if v < 0: v = 0
            if v > 65535: v = 65535
            P[l, k] = v
    return P

@njit(cache=True)
def _encode_res(u, P, q, out):
    n = u.shape[0]; p = 0
    rec = np.zeros((n, n), np.int64)
    for l in range(n):
        for k in range(n):
            d = int(u[l, k]) - P[l, k]
            r = (abs(d) + q // 2) // q
            if d < 0: r = -r
            v = P[l, k] + r * q
            while v < 0: r += 1; v += q
            while v > 65535: r -= 1; v -= q
            rec[l, k] = v
            z = (r << 1) if r >= 0 else ((-r) << 1) - 1
            while True:
                b7 = z & 0x7F
                z >>= 7
                if z:
                    out[p] = b7 | 0x80; p += 1
                else:
                    out[p] = b7; p += 1
                    break
    return p, rec

def encode2(u, parent_rec, ci, cj, q):
    u = np.ascontiguousarray(u, dtype=np.uint16)
    P = predict_from_parent(np.ascontiguousarray(parent_rec, dtype=np.uint16), ci, cj)
    buf = np.zeros(N * N * 4, np.uint8)
    p, rec = _encode_res(u, P, int(q), buf)
    c = zlib.compressobj(9, zlib.DEFLATED, -15)
    return bytes([0x68, 2, int(q), 1]) + c.compress(buf[:p].tobytes()) + c.flush(), rec.astype(np.uint16)

def decode2(blob, parent_rec, ci, cj):
    q = blob[2]
    raw = zlib.decompress(blob[4:], -15)
    P = predict_from_parent(np.ascontiguousarray(parent_rec, dtype=np.uint16), ci, cj)
    rec = np.zeros((N, N), np.int64); p = 0
    for l in range(N):
        for k in range(N):
            z = 0; s = 0
            while True:
                b = raw[p]; p += 1
                z |= (b & 0x7F) << s; s += 7
                if not (b & 0x80): break
            r = (z >> 1) if not (z & 1) else -((z + 1) >> 1)
            rec[l, k] = P[l, k] + r * q
    return rec.astype(np.uint16)
