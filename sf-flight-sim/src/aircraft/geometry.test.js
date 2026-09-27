import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { pchip, body, wing, profileFns, surfacePoint, merge, mirrorX, airfoil } from './geometry.js';

/** Fraction of triangles whose normal points away from `inside(p)` (optionally skipping some). */
function outwardFraction(g, inside, skip = null) {
  const P = g.attributes.position;
  const idx = g.index.array;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  let ok = 0;
  let total = 0;
  for (let i = 0; i < idx.length; i += 3) {
    a.fromBufferAttribute(P, idx[i]);
    b.fromBufferAttribute(P, idx[i + 1]);
    c.fromBufferAttribute(P, idx[i + 2]);
    n.subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    if (n.lengthSq() < 1e-14) continue;
    const m = a.clone().add(b).add(c).multiplyScalar(1 / 3);
    if (skip && skip(n, m)) continue;
    total++;
    if (n.dot(m.clone().sub(inside(m))) > 0) ok++;
  }
  return ok / total;
}

describe('aircraft geometry', () => {
  it('pchip does not overshoot monotone data', () => {
    const f = pchip([0, 1, 2, 3], [0, 0.1, 5, 5]);
    for (let x = 0; x <= 3; x += 0.01) {
      expect(f(x)).toBeGreaterThanOrEqual(-1e-9);
      expect(f(x)).toBeLessThanOrEqual(5 + 1e-9);
    }
  });

  const keys = [
    { z: 0, y: 2, w: 0.05, ht: 0.05, hb: 0.05 },
    { z: 2, y: 2, w: 1, ht: 1.1, hb: 0.9, n: 2.5 },
    { z: 8, y: 2.2, w: 0.2, ht: 0.2, hb: 0.2 },
  ];

  it('body() faces point outwards and uv covers 0..1', () => {
    const g = body(keys, { stations: 20, radial: 16, capEnd: true });
    const f = profileFns(keys);
    expect(outwardFraction(g, (m) => new THREE.Vector3(f.x(m.z), f.y(m.z), m.z))).toBeGreaterThan(0.97);
    const uv = g.attributes.uv;
    let umin = 1;
    let umax = 0;
    for (let i = 0; i < uv.count; i++) {
      umin = Math.min(umin, uv.getX(i));
      umax = Math.max(umax, uv.getX(i));
    }
    expect(umin).toBeLessThan(0.01);
    expect(umax).toBeGreaterThan(0.99);
  });

  it('profileFns.v / surfacePoint round-trip heights', () => {
    const f = profileFns(keys);
    for (const y of [1.5, 2.0, 2.6]) {
      const v = f.v(3, y);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(0.5);
      const p = surfacePoint(f, 3, v, -1);
      expect(p.y).toBeCloseTo(y, 2);
      expect(p.x).toBeLessThanOrEqual(0);
    }
  });

  it('wing() is closed with outward faces, and chord windows tile the section', () => {
    const st = [
      { le: new THREE.Vector3(0, 0, 0), chord: 2, t: 0.12 },
      { le: new THREE.Vector3(5, 0.2, 0.5), chord: 1, t: 0.1 },
    ];
    const mid = (m) => {
      const k = THREE.MathUtils.clamp(m.x / 5, 0, 1);
      const le = st[0].le.clone().lerp(st[1].le, k);
      const c = 2 - k;
      return new THREE.Vector3(m.x, le.y, THREE.MathUtils.clamp(m.z, le.z + 0.05 * c, le.z + 0.95 * c));
    };
    const full = wing(st);
    // skip the flat end caps (normal along the span)
    const caps = (n) => Math.abs(n.x) > 0.7 * n.length();
    expect(outwardFraction(full, mid, caps)).toBeGreaterThan(0.95);
    const main = wing(st, { f1: 0.7 });
    const flap = wing(st, { f0: 0.7 });
    main.computeBoundingBox();
    flap.computeBoundingBox();
    expect(flap.boundingBox.min.z).toBeGreaterThan(main.boundingBox.min.z);
  });

  it('airfoil thickness is ~t at 30% chord', () => {
    const [u, l] = airfoil(0.3, 0.12, 0);
    expect(u - l).toBeGreaterThan(0.11);
    expect(u - l).toBeLessThan(0.13);
  });

  it('mirrorX keeps outward orientation', () => {
    const g = body(keys, { stations: 10, radial: 12 });
    g.translate(3, 0, 0);
    const m = mirrorX(g);
    const f = profileFns(keys);
    expect(outwardFraction(m, (p) => new THREE.Vector3(-3 - f.x(p.z), f.y(p.z), p.z))).toBeGreaterThan(0.97);
    const merged = merge([g, m]);
    expect(merged.index.count).toBe(g.index.count + m.index.count);
  });
});
