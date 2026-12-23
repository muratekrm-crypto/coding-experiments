/** What a ray meets: triangles one by one, then the region map of the plate. */
import { Matrix4, Ray, Sphere, Vector3 } from 'three';
import type { FaceObj } from './face.ts';
import { OUTSIDE, THROUGH } from './pack.ts';
import type { RegionMap } from './kit.ts';

export interface FaceHit { /** Distance from the eye. */ d: number; /** Place on the plate, px. */ u: number; v: number; /** Place in the world of the stage. */ x: number; y: number; z: number; /** Region of the plate, or '' */ region: string }

const inv = new Matrix4(), ray = new Ray(), ball = new Sphere(), hit = new Vector3();

/** Name of the region at a place of a plate; null outside the silhouette, undefined where one looks through glass. */
export function regionAt(r: RegionMap | null, u: number, v: number): string | null | undefined {
  if (!r) return ''; const i = Math.floor(u / r.step), j = Math.floor(v / r.step); if (i < 0 || j < 0 || i >= r.w || j >= r.h) return null;
  const n = r.map[j * r.w + i]!; return n === OUTSIDE ? null : n === THROUGH ? undefined : r.names[n]!;
}

/** Eye and direction as three.js has them (y up). Only faces that look towards the eye are met. `solid`: glass is met as well, because it has a name. */
export function hitFace(f: FaceObj, eye: Vector3, dir: Vector3, solid = false): FaceHit | null {
  if (!f.visible) return null; const g = f.geometry; ball.copy(g.boundingSphere!).applyMatrix4(f.matrixWorld); ray.origin.copy(eye); ray.direction.copy(dir); if (!ray.intersectsSphere(ball)) return null;
  const l = ray.applyMatrix4(inv.copy(f.matrixWorld).invert()), { x: ox, y: oy, z: oz } = l.origin, { x: dx, y: dy, z: dz } = l.direction, P = g.attributes.position!.array, I = g.index!.array, U = g.attributes.uv!.array; let best = Infinity, at = -1, bu = 0, bv = 0;
  for (let i = 0; i < I.length; i += 3) {
    const a = I[i]! * 3, b = I[i + 1]! * 3, c = I[i + 2]! * 3, ax = P[a]!, ay = P[a + 1]!, az = P[a + 2]!, e1 = P[b]! - ax, e2 = P[b + 1]! - ay, e3 = P[b + 2]! - az, f1 = P[c]! - ax, f2 = P[c + 1]! - ay, f3 = P[c + 2]! - az;
    const px = dy * f3 - dz * f2, py = dz * f1 - dx * f3, pz = dx * f2 - dy * f1, det = e1 * px + e2 * py + e3 * pz; if (det <= 1e-9) continue;
    const tx = ox - ax, ty = oy - ay, tz = oz - az, u = tx * px + ty * py + tz * pz; if (u < 0 || u > det) continue;
    const qx = ty * e3 - tz * e2, qy = tz * e1 - tx * e3, qz = tx * e2 - ty * e1, v = dx * qx + dy * qy + dz * qz; if (v < 0 || u + v > det) continue;
    const t = (f1 * qx + f2 * qy + f3 * qz) / det; if (t > 0 && t < best) { best = t; at = i; bu = u / det; bv = v / det; }
  }
  if (at < 0) return null;
  const mix = (o: 0 | 1) => { const a = U[I[at]! * 2 + o]!; return a + (U[I[at + 1]! * 2 + o]! - a) * bu + (U[I[at + 2]! * 2 + o]! - a) * bv; }, u = mix(0) * f.fit.x, v = mix(1) * f.fit.y, region = f.plate ? regionAt(f.plate.regions, u, v) : f.glass ? undefined : '';
  if ((region === null && f.cutOut) || (region === undefined && !solid)) return null; // through a hole, past a torn edge, through glass
  hit.set(ox + dx * best, oy + dy * best, oz + dz * best).applyMatrix4(f.matrixWorld); return { d: hit.distanceTo(eye), u, v, x: hit.x, y: -hit.y, z: hit.z, region: region ?? '' };
}

/** Calls back with every place of the world where a region of a face is seen, on a grid of the region map. */
export function eachSpot(f: FaceObj, region: string, eye: Vector3, spot: (x: number, y: number, z: number) => void) {
  const r = f.plate?.regions, n = r ? r.names.indexOf(region) : -1; if (!r || n < 0) return;
  const g = f.geometry, P = g.attributes.position!.array, I = g.index!.array, U = g.attributes.uv!.array, m = f.matrixWorld, o = new Vector3().copy(eye).applyMatrix4(inv.copy(m).invert()), a = new Vector3(), b = new Vector3(), c = new Vector3(), k = 1 / r.step;
  for (let i = 0; i < I.length; i += 3) {
    const [q, s, t] = [I[i]!, I[i + 1]!, I[i + 2]!], ua = U[q * 2]! * f.fit.x * k, va = U[q * 2 + 1]! * f.fit.y * k, ub = U[s * 2]! * f.fit.x * k - ua, vb = U[s * 2 + 1]! * f.fit.y * k - va, uc = U[t * 2]! * f.fit.x * k - ua, vc = U[t * 2 + 1]! * f.fit.y * k - va, det = ub * vc - uc * vb; if (Math.abs(det) < 1e-9) continue;
    a.fromArray(P, q * 3); b.fromArray(P, s * 3).sub(a); c.fromArray(P, t * 3).sub(a); if (hit.crossVectors(b, c).dot(ray.origin.copy(o).sub(a)) <= 0) continue;
    const x0 = Math.max(0, Math.floor(ua + Math.min(0, ub, uc))), x1 = Math.min(r.w - 1, Math.ceil(ua + Math.max(0, ub, uc))), y0 = Math.max(0, Math.floor(va + Math.min(0, vb, vc))), y1 = Math.min(r.h - 1, Math.ceil(va + Math.max(0, vb, vc)));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { if (r.map[y * r.w + x] !== n) continue; const du = x + .5 - ua, dv = y + .5 - va, p = (du * vc - dv * uc) / det, w = (dv * ub - du * vb) / det; if (p < -.01 || w < -.01 || p + w > 1.01) continue; hit.copy(a).addScaledVector(b, p).addScaledVector(c, w).applyMatrix4(m); spot(hit.x, -hit.y, hit.z); }
  }
}
