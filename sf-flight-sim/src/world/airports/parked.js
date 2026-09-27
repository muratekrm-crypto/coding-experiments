// Generic parked airliners at the SFO gates (no airline branding): one procedural twin-jet model
// (nose -> -Z, origin on the ground under the fuselage centre), instanced at the stands and scaled to a
// narrow-body (~38 m) or wide-body (~64 m). Tails get neutral per-instance colours.
import * as THREE from 'three';
import { rng } from './structures.js';

const NARROW = { length: 37.6, span: 35.8 };

/** Builds the airliner geometry (≈1.5 k triangles). Attributes: position, normal, color, aTint. */
export function buildAirlinerGeometry() {
  const pos = [];
  const nrm = [];
  const col = [];
  const tint = [];
  const idx = [];
  const white = [0.82, 0.83, 0.84];
  const belly = [0.5, 0.52, 0.54];
  const dark = [0.03, 0.035, 0.04];
  const metal = [0.55, 0.56, 0.58];
  const engine = [0.72, 0.73, 0.75];
  const add = (p, n, c, t = 0) => {
    pos.push(...p);
    nrm.push(...n);
    col.push(...c);
    tint.push(t);
    return pos.length / 3 - 1;
  };

  // ---- fuselage: rings along z, 18 around
  const R = 1.98;
  const yc = 2.2 + R;
  const S = [
    [-18.8, 0.05, -0.35],
    [-18.45, 0.62, -0.25],
    [-17.9, 1.08, -0.15],
    [-17.1, 1.48, -0.07],
    [-16.1, 1.78, -0.02],
    [-14.8, 1.95, 0],
    [-13.0, R, 0],
    [9.0, R, 0],
    [11.5, 1.86, 0.18],
    [14.0, 1.45, 0.55],
    [16.4, 0.95, 0.95],
    [18.3, 0.45, 1.3],
    [18.8, 0.18, 1.42],
  ];
  const NA = 18;
  const rings = [];
  for (const [z, r, dy] of S) {
    const ring = [];
    for (let i = 0; i < NA; i++) {
      const a = (i / NA) * Math.PI * 2;
      const nx = Math.cos(a);
      const ny = Math.sin(a);
      const x = nx * r;
      const y = yc + dy + ny * r * 1.04;
      let c = ny < -0.35 ? belly : white;
      // cockpit windscreen band
      if (z > -17.3 && z < -15.5 && ny > 0.15 && ny < 0.75 && Math.abs(nx) < 0.95) c = dark;
      ring.push(add([x, y, z], [nx, ny, 0], c));
    }
    rings.push(ring);
  }
  for (let k = 0; k + 1 < rings.length; k++) {
    for (let i = 0; i < NA; i++) {
      const j = (i + 1) % NA;
      const a = rings[k][i];
      const b = rings[k][j];
      const c = rings[k + 1][j];
      const d = rings[k + 1][i];
      idx.push(a, c, b, a, d, c);
    }
  }

  // ---- flat-shaded panel helper
  const quad = (p0, p1, p2, p3, c, t = 0) => {
    const u = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
    const v = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    const nn = [n[0] / l, n[1] / l, n[2] / l];
    const a = add(p0, nn, c, t);
    const b = add(p1, nn, c, t);
    const cc = add(p2, nn, c, t);
    const d = add(p3, nn, c, t);
    idx.push(a, b, cc, a, cc, d);
  };
  /** thick tapered surface between a root and tip chord (each: [x, y, zLE], chord, thickness). */
  const surface = (root, tip, c, t = 0) => {
    const [rx, ry, rz, rc, rt] = root;
    const [tx, ty, tz, tc, tt] = tip;
    const rLE = [rx, ry, rz];
    const rTE = [rx, ry, rz + rc];
    const tLE = [tx, ty, tz];
    const tTE = [tx, ty, tz + tc];
    const up = (p, h) => [p[0], p[1] + h, p[2]];
    // top, bottom, leading and trailing faces, tip cap (both winding orders handled by the side sign)
    const s = Math.sign(tx - rx || 1);
    const top = [up(rLE, rt / 2), up(tLE, tt / 2), up(tTE, tt / 2), up(rTE, rt / 2)];
    const bot = [up(rLE, -rt / 2), up(tLE, -tt / 2), up(tTE, -tt / 2), up(rTE, -rt / 2)];
    if (s > 0) {
      quad(top[0], top[3], top[2], top[1], c, t);
      quad(bot[0], bot[1], bot[2], bot[3], c, t);
      quad(bot[0], top[0], top[1], bot[1], c, t);
      quad(bot[3], bot[2], top[2], top[3], c, t);
      quad(bot[1], top[1], top[2], bot[2], c, t);
    } else {
      quad(top[0], top[1], top[2], top[3], c, t);
      quad(bot[0], bot[3], bot[2], bot[1], c, t);
      quad(bot[0], bot[1], top[1], top[0], c, t);
      quad(bot[3], top[3], top[2], bot[2], c, t);
      quad(bot[1], bot[2], top[2], top[1], c, t);
    }
  };
  // wings (low, swept 25°, dihedral 5°)
  for (const s of [-1, 1]) {
    surface([s * 1.6, yc - 1.2, -3.2, 6.6, 0.75], [s * 17.9, yc - 1.2 + 1.45, 4.6, 1.5, 0.18], white);
    // winglet
    surface([s * 17.6, yc + 0.25, 4.7, 1.3, 0.12], [s * 17.9, yc + 2.3, 5.9, 0.6, 0.08], white, 1);
    // horizontal stabiliser
    surface([s * 0.9, yc + 0.9, 13.8, 3.6, 0.35], [s * 6.3, yc + 1.4, 17.2, 1.3, 0.1], white);
  }
  // vertical fin (tinted)
  {
    const x0 = -0.2;
    const x1 = 0.2;
    const b0 = [yc + 1.7, 11.8, 18.3];
    const b1 = [yc + 7.6, 16.6, 18.4];
    const L = (x, y, z) => [x, y, z];
    const p = [L(x0, b0[0], b0[1]), L(x0, b1[0], b1[1]), L(x0, b1[0], b1[2]), L(x0, b0[0], b0[2])];
    const q = p.map((v) => [x1, v[1], v[2]]);
    quad(p[0], p[1], p[2], p[3], white, 1);
    quad(q[0], q[3], q[2], q[1], white, 1);
    quad(p[0], q[0], q[1], p[1], white, 1);
    quad(p[1], q[1], q[2], p[2], white, 1);
    quad(p[2], q[2], q[3], p[3], white, 1);
  }
  // engines under the wings
  const cyl = (cx, cy, z0, z1, r0, r1, c, seg = 12) => {
    const base = pos.length / 3;
    for (const [z, r] of [
      [z0, r0],
      [z1, r1],
    ]) {
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * Math.PI * 2;
        add([cx + Math.cos(a) * r, cy + Math.sin(a) * r, z], [Math.cos(a), Math.sin(a), 0], c);
      }
    }
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg;
      idx.push(base + i, base + seg + j, base + j, base + i, base + seg + i, base + seg + j);
    }
    // front disc (dark intake)
    const fc = add([cx, cy, z0], [0, 0, -1], dark);
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg;
      const a = add([cx + Math.cos((i / seg) * Math.PI * 2) * r0 * 0.92, cy + Math.sin((i / seg) * Math.PI * 2) * r0 * 0.92, z0 + 0.02], [0, 0, -1], dark);
      const b = add([cx + Math.cos((j / seg) * Math.PI * 2) * r0 * 0.92, cy + Math.sin((j / seg) * Math.PI * 2) * r0 * 0.92, z0 + 0.02], [0, 0, -1], dark);
      idx.push(fc, b, a);
    }
  };
  for (const s of [-1, 1]) {
    cyl(s * 5.8, yc - 2.35, -4.6, -0.6, 1.05, 0.8, engine);
    // pylon
    quad([s * 5.8, yc - 1.35, -3.4], [s * 5.8, yc - 1.35, 0.4], [s * 5.8, yc - 0.9, 1.0], [s * 5.8, yc - 0.9, -2.8], metal);
  }
  // landing gear
  cyl(0, 0.35, -14.9, -14.5, 0.36, 0.36, dark, 8);
  cyl(0, 1.1, -14.75, -14.65, 0.1, 0.1, metal, 6);
  for (const s of [-1, 1]) {
    cyl(s * 3.0, 0.55, -0.8, 0.8, 0.56, 0.56, dark, 10);
    cyl(s * 3.0, 1.5, -0.08, 0.08, 0.15, 0.15, metal, 6);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aTint', new THREE.Float32BufferAttribute(tint, 1));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

// neutral, unbranded tail colours (linear)
const TAILS = [0x1f3a68, 0xb3261e, 0x0f6e6a, 0xd9822b, 0x4b2e83, 0x2e7d32, 0x4f9bd9, 0xd0d4d8, 0x6b1f3a, 0x243447, 0xe0b000, 0x7d8a96];

/**
 * InstancedMesh of parked airliners at the given stands. Registers nothing: the caller adds obstacles
 * via `parkedObstacles`.
 */
export function createParkedAircraft(stands, y0, seed = 11) {
  const geometry = buildAirlinerGeometry();
  const n = stands.length;
  const tail = new Float32Array(n * 3);
  const rand = rng(seed);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.15 });
  material.name = 'parked-airliners';
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aTint;\nattribute vec3 aTail;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb = mix(vColor.rgb, aTail, aTint);');
  };
  material.customProgramCacheKey = () => 'parked-airliners-v1';
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(n, 1));
  mesh.count = n;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const p = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  stands.forEach((s, i) => {
    const k = s.length / NARROW.length;
    const ks = s.span / NARROW.span;
    sc.set(ks, s.kind === 'wide' ? k * 0.93 : 1, k);
    q.setFromAxisAngle(up, (-s.heading * Math.PI) / 180);
    p.set(s.x, y0, s.z);
    m.compose(p, q, sc);
    mesh.setMatrixAt(i, m);
    const c = new THREE.Color(TAILS[Math.floor(rand() * TAILS.length)]);
    tail.set([c.r, c.g, c.b], i * 3);
  });
  geometry.setAttribute('aTail', new THREE.InstancedBufferAttribute(tail, 3));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = 'parked-airliners';
  return mesh;
}

/** Obstacle shapes (fuselage + wing oriented boxes) for parked airliners. */
export function parkedObstacles(stands, y0) {
  const out = [];
  for (const s of stands) {
    const h = (s.heading * Math.PI) / 180;
    const dx = Math.sin(h);
    const dz = -Math.cos(h);
    const k = s.length / NARROW.length;
    const label = s.kind === 'wide' ? 'Parked wide-body airliner' : 'Parked airliner';
    out.push({ kind: 'obox', cx: s.x, cz: s.z, dx, dz, hl: s.length / 2, hw: 2.1 * k, y0: y0 - 1, y1: y0 + 6.2 * k, name: 'parked-aircraft', label });
    out.push({ kind: 'obox', cx: s.x + dx * 0.4 * k, cz: s.z + dz * 0.4 * k, dx: -dz, dz: dx, hl: s.span / 2, hw: 3.4 * k, y0: y0 + 0.5, y1: y0 + 4.2 * k, name: 'parked-aircraft', label });
    out.push({ kind: 'obox', cx: s.x - dx * 16.5 * k, cz: s.z - dz * 16.5 * k, dx, dz, hl: 2.5 * k, hw: 0.6, y0: y0 + 4 * k, y1: y0 + 12 * k, name: 'parked-aircraft', label });
  }
  return out;
}
