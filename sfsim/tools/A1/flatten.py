"""Bake airport pavement flattening into the 4 m DEM: WORK/dem/g4.npy -> WORK/dem/g4_final.npy
Runways: smooth longitudinal profile (Gaussian, sigma 150 m along track), laterally flat, blended over 45 m.
Taxiways/aprons: normalised-convolution smoothing of the DEM inside the paved mask (sigma 30 m), blended over 20 m.
Optional: LiDAR DTM merge (see lidar_dtm_merge) happens before flattening when WORK/dem/g4_lidar.npy exists.
"""
import os, sys, json, math
import numpy as np, cv2
from scipy import ndimage as ndi
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

G4_X0, RES = -18432.0, 4.0

def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)

def to_px(pts):
    a = np.asarray(pts, np.float64)
    return np.stack([(a[:, 0] - G4_X0) / RES - 0.5, (a[:, 1] - G4_X0) / RES - 0.5], 1)

def main():
    src = f'{WORK}/dem/g4_lidar.npy' if os.path.exists(f'{WORK}/dem/g4_lidar.npy') else f'{WORK}/dem/g4.npy'
    g = np.load(src).astype(np.float32)
    orig = g.copy()
    ap = json.load(open(f'{REPO}/data/airport/ksfo.json'))
    airports = [ap] + list(ap.get('others', {}).values())
    n = g.shape[0]
    wsum = np.zeros_like(g); tsum = np.zeros_like(g)
    # --- runways
    for a in airports:
        for rw in a['runways']:
            A, B = rw['ends']
            ax, az, bx, bz = A['x'], A['z'], B['x'], B['z']
            L = math.hypot(bx - ax, bz - az); ux, uz = (bx - ax) / L, (bz - az) / L; vx, vz = -uz, ux
            s0 = -A.get('overrun', 0) - 60; s1 = L + B.get('overrun', 0) + 60
            hw = rw['width'] / 2 + (7.5 if rw.get('shoulder') else 0) + 12
            ss = np.arange(s0, s1 + 1, 8.0)
            prof = []
            for s in ss:
                vals = []
                for t in np.linspace(-rw['width'] / 2, rw['width'] / 2, 7):
                    x = ax + ux * s + vx * t; z = az + uz * s + vz * t
                    c = (x - G4_X0) / RES; r = (z - G4_X0) / RES
                    vals.append(ndi.map_coordinates(orig, [[r], [c]], order=1)[0])
                prof.append(np.median(vals))
            prof = np.array(prof)
            pad = 40
            pp = np.r_[np.full(pad, prof[:8].mean()), prof, np.full(pad, prof[-8:].mean())]
            prof_s = ndi.gaussian_filter1d(pp, 150 / 8.0)[pad:-pad]
            prof_s = np.maximum(prof_s, 1.0)   # keep pavement above the water plane
            # cells in the influence box
            B_ = 45.0
            corners = []
            for s in (s0 - B_, s1 + B_):
                for t in (-hw - B_, hw + B_):
                    corners.append((ax + ux * s + vx * t, az + uz * s + vz * t))
            cs = np.array(corners)
            c0 = max(int((cs[:, 0].min() - G4_X0) / RES) - 1, 0); c1 = min(int((cs[:, 0].max() - G4_X0) / RES) + 2, n)
            r0 = max(int((cs[:, 1].min() - G4_X0) / RES) - 1, 0); r1 = min(int((cs[:, 1].max() - G4_X0) / RES) + 2, n)
            XX, ZZ = np.meshgrid(G4_X0 + RES * np.arange(c0, c1), G4_X0 + RES * np.arange(r0, r1))
            S = (XX - ax) * ux + (ZZ - az) * uz; T = (XX - ax) * vx + (ZZ - az) * vz
            tgt = np.interp(S, ss, prof_s)
            w = (1 - smoothstep(hw, hw + B_, np.abs(T))) * (1 - smoothstep(0, B_, s0 - S)) * (1 - smoothstep(0, B_, S - s1))
            w = w.astype(np.float32) * 4.0     # runways dominate pavements
            wsum[r0:r1, c0:c1] += w; tsum[r0:r1, c0:c1] += w * tgt
            print(a['icao'], rw['id'], f'profile {prof_s.min():.2f}..{prof_s.max():.2f} m')
    # --- taxiways / aprons
    paved = np.zeros((n, n), np.uint8)
    for a in airports:
        for p in a['pavements']:
            rings = [to_px(p['polygon'])] + [to_px(h) for h in p.get('holes', [])]
            rr = [np.round(q * 16).astype(np.int32) for q in rings]
            tmp = np.zeros((n, n), np.uint8) if False else None
            cv2.fillPoly(paved, [rr[0]], 1, shift=4)
            for h in rr[1:]: cv2.fillPoly(paved, [h], 0, shift=4)
    ys, xs = np.nonzero(paved)
    if len(ys):
        r0, r1 = max(ys.min() - 60, 0), min(ys.max() + 60, n); c0, c1 = max(xs.min() - 60, 0), min(xs.max() + 60, n)
        M = ndi.binary_dilation(paved[r0:r1, c0:c1] > 0, iterations=2).astype(np.float32)
        H = orig[r0:r1, c0:c1]
        sm = ndi.gaussian_filter(H * M, 30 / RES) / np.maximum(ndi.gaussian_filter(M, 30 / RES), 1e-4)
        sm = np.maximum(sm, 1.0)
        dist = ndi.distance_transform_edt(M < 0.5) * RES
        w = (1 - smoothstep(0, 20, dist)).astype(np.float32)
        wsum[r0:r1, c0:c1] += w; tsum[r0:r1, c0:c1] += w * sm
    tgt = np.where(wsum > 0, tsum / np.maximum(wsum, 1e-6), g)
    wf = np.clip(wsum, 0, 1)
    g = g * (1 - wf) + tgt * wf
    np.save(f'{WORK}/dem/g4_final.npy', g.astype(np.float32))
    d = np.abs(g - orig); print('changed cells', int((d > 0.01).sum()), 'max change', float(d.max()))

if __name__ == '__main__':
    main()
