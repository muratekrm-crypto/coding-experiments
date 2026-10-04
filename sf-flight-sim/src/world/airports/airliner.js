// Generic parked airliners (no real airline branding): a twin-engine narrow body and a twin-engine
// wide body built from a lofted fuselage, swept wings with dihedral, tailplane, fin, nacelles and
// gear. Instanced (one draw per type); fictional liveries tint the fin, nacelles and cheatline per
// instance. Model frame: nose at the origin on the ground, aft = +Z, up = +Y, right wing = +X.
import * as THREE from 'three';

export const AIRLINER_TYPES = Object.freeze({
  narrow: { length: 39.5, span: 35.8, R: 1.95, axisY: 3.3, finTop: 12.4, engR: 0.98, engLen: 4.4, engSpan: 0.32, wingLE: 0.37, rootChord: 0.21, tail: 0.17, winglet: 1.8 },
  wide: { length: 63.7, span: 60.9, R: 3.1, axisY: 5.0, finTop: 18.5, engR: 1.75, engLen: 7.0, engSpan: 0.31, wingLE: 0.36, rootChord: 0.22, tail: 0.18, winglet: 0 },
});

/** Fictional liveries (linear-ish sRGB hex): fin / nacelle / cheatline tint. */
export const LIVERIES = [0x1d4e89, 0xc8102e, 0x0f7a5c, 0x5b2a86, 0xe87722, 0x1a1a1a, 0x2a9fd6, 0x8a1538];

class Builder {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.t = [];
  }

  tri(a, b, c, col, tint = 0, n = null) {
    let nx;
    let ny;
    let nz;
    if (n) [nx, ny, nz] = n;
    else {
      const ux = b[0] - a[0];
      const uy = b[1] - a[1];
      const uz = b[2] - a[2];
      const vx = c[0] - a[0];
      const vy = c[1] - a[1];
      const vz = c[2] - a[2];
      nx = uy * vz - uz * vy;
      ny = uz * vx - ux * vz;
      nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l;
      ny /= l;
      nz /= l;
    }
    for (const v of [a, b, c]) {
      this.p.push(v[0], v[1], v[2]);
      this.n.push(nx, ny, nz);
      this.c.push(col[0], col[1], col[2]);
      this.t.push(tint);
    }
  }

  quad(a, b, c, d, col, tint = 0) {
    this.tri(a, b, c, col, tint);
    this.tri(a, c, d, col, tint);
  }

  /** Closed prism between two outlines (same vertex count, e.g. a wing's root and tip airfoil). */
  loft(rings, col, tint = 0, capStart = true, capEnd = true) {
    for (let r = 0; r + 1 < rings.length; r++) {
      const A = rings[r];
      const B = rings[r + 1];
      for (let i = 0; i < A.length; i++) {
        const j = (i + 1) % A.length;
        this.quad(A[i], A[j], B[j], B[i], col, tint);
      }
    }
    const fan = (R, flip) => {
      for (let i = 1; i + 1 < R.length; i++) flip ? this.tri(R[0], R[i + 1], R[i], col, tint) : this.tri(R[0], R[i], R[i + 1], col, tint);
    };
    if (capStart) fan(rings[0], true);
    if (capEnd) fan(rings[rings.length - 1], false);
  }

  /** Smooth tube along z: stations [{z, cy, rx, ry}] with `seg` sides; colour fn(angle, y, z). */
  tube(stations, seg, colFn, tintFn) {
    const ring = (s) => {
      const out = [];
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * Math.PI * 2;
        const x = Math.sin(a) * s.rx;
        const y = s.cy + Math.cos(a) * s.ry;
        const nl = Math.hypot(Math.sin(a) / Math.max(s.rx, 0.01), Math.cos(a) / Math.max(s.ry, 0.01)) || 1;
        out.push({ v: [x, y, s.z], n: [Math.sin(a) / Math.max(s.rx, 0.01) / nl, Math.cos(a) / Math.max(s.ry, 0.01) / nl, 0] });
      }
      return out;
    };
    const rings = stations.map(ring);
    for (let r = 0; r + 1 < rings.length; r++) {
      const A = rings[r];
      const B = rings[r + 1];
      for (let i = 0; i < seg; i++) {
        const j = (i + 1) % seg;
        const verts = [A[i], B[i], B[j], A[i], B[j], A[j]];
        for (const q of verts) {
          this.p.push(...q.v);
          this.n.push(...q.n);
          const col = colFn(q.v);
          this.c.push(col[0], col[1], col[2]);
          this.t.push(tintFn ? tintFn(q.v) : 0);
        }
      }
    }
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aTint', new THREE.Float32BufferAttribute(this.t, 1));
    g.computeBoundingSphere();
    return g;
  }
}

const WHITE = [0.86, 0.87, 0.88];
const BELLY = [0.6, 0.62, 0.65];
const GREY = [0.55, 0.57, 0.6];
const DARK = [0.05, 0.05, 0.06];
const METAL = [0.42, 0.43, 0.45];
const TYRE = [0.03, 0.03, 0.03];

/** Builds the airliner geometry of a type ('narrow' | 'wide'). */
export function buildAirlinerGeometry(kind = 'narrow') {
  const T = AIRLINER_TYPES[kind];
  const L = T.length;
  const R = T.R;
  const yc = T.axisY;
  const b = new Builder();

  // --- fuselage ---
  const noseLen = R * 2.9;
  const tailStart = L * 0.74;
  const st = [];
  const N = 30;
  for (let i = 0; i <= N; i++) {
    const z = (i / N) ** 1.15 * L;
    let rx;
    let top;
    let bot;
    if (z < noseLen) {
      const u = z / noseLen;
      const e = Math.sqrt(Math.max(1 - (1 - u) ** 2.2, 0));
      rx = R * e;
      top = yc - 0.25 * R + (R + 0.25 * R) * e;
      bot = yc - 0.25 * R - (R - 0.25 * R) * e;
    } else if (z < tailStart) {
      rx = R;
      top = yc + R;
      bot = yc - R;
    } else {
      const u = (z - tailStart) / (L - tailStart);
      rx = R * (1 - u * 0.86);
      top = yc + R - u * R * 0.12;
      bot = yc - R + u ** 0.85 * R * 1.55;
    }
    if (i === 0) {
      rx = 0.05;
      top = yc - 0.2 * R;
      bot = yc - 0.3 * R;
    }
    st.push({ z, cy: (top + bot) / 2, rx: Math.max(rx, 0.05), ry: Math.max((top - bot) / 2, 0.05) });
  }
  const fusCol = (v) => (v[1] < yc - R * 0.42 ? BELLY : WHITE);
  const fusTint = (v) => (v[1] > yc - R * 0.42 && v[1] < yc - R * 0.18 && v[2] > noseLen * 0.8 ? 1 : 0);
  b.tube(st, 20, fusCol, fusTint);

  // --- wings (low, swept 25°, dihedral 5°) ---
  const half = T.span / 2;
  const rootLE = L * T.wingLE;
  const rootC = L * T.rootChord;
  const sweep = Math.tan((27 * Math.PI) / 180);
  const dih = Math.tan((5 * Math.PI) / 180);
  const rootY = yc - R * 0.62;
  const tipC = rootC * 0.24;
  const wingAt = (x) => {
    const u = Math.abs(x) / half;
    const le = rootLE + Math.abs(x) * sweep * (Math.abs(x) > R ? 1 : 0.6);
    const c = rootC + (tipC - rootC) * u;
    const y = rootY + Math.max(Math.abs(x) - R * 0.6, 0) * dih;
    const th = 0.75 * (1 - u) + 0.16;
    return { le, c, y, th };
  };
  const airfoil = (x) => {
    const w = wingAt(x);
    return [
      [x, w.y, w.le],
      [x, w.y + w.th * 0.6, w.le + w.c * 0.3],
      [x, w.y + w.th * 0.25, w.le + w.c],
      [x, w.y - w.th * 0.2, w.le + w.c * 0.98],
      [x, w.y - w.th * 0.4, w.le + w.c * 0.3],
    ];
  };
  for (const sgn of [-1, 1]) {
    const xs = [sgn * R * 0.6, sgn * half * 0.35, sgn * half];
    const rings = xs.map(airfoil);
    if (sgn < 0) rings.forEach((r) => r.reverse());
    b.loft(rings, GREY, 0);
    // winglet
    if (T.winglet > 0) {
      const w = wingAt(half);
      const x = sgn * half;
      const r0 = [[x, w.y, w.le + 0.2], [x, w.y, w.le + w.c * 0.9], [x - sgn * 0.08, w.y, w.le + w.c * 0.5]];
      const r1 = [[x + sgn * 0.25, w.y + T.winglet, w.le + w.c * 0.55], [x + sgn * 0.25, w.y + T.winglet, w.le + w.c * 0.95], [x + sgn * 0.17, w.y + T.winglet, w.le + w.c * 0.75]];
      b.loft(sgn > 0 ? [r0, r1] : [r0.slice().reverse(), r1.slice().reverse()], WHITE, 1);
    }
  }

  // --- engines (under the wing, tinted nacelles, dark intakes) ---
  for (const sgn of [-1, 1]) {
    const ex = sgn * half * T.engSpan;
    const w = wingAt(ex);
    const ey = w.y - T.engR - 0.25 * R;
    const ez0 = w.le - T.engLen * 0.55;
    const nac = [
      { z: ez0, cy: ey, rx: T.engR * 0.92, ry: T.engR * 0.92 },
      { z: ez0 + 0.25, cy: ey, rx: T.engR, ry: T.engR },
      { z: ez0 + T.engLen * 0.6, cy: ey, rx: T.engR * 0.96, ry: T.engR * 0.96 },
      { z: ez0 + T.engLen, cy: ey + 0.05, rx: T.engR * 0.55, ry: T.engR * 0.55 },
    ].map((s) => ({ ...s }));
    const nb = new Builder();
    nb.tube(nac, 16, () => WHITE, () => 1);
    // offset x
    for (let i = 0; i < nb.p.length; i += 3) nb.p[i] += ex;
    b.p.push(...nb.p);
    b.n.push(...nb.n);
    b.c.push(...nb.c);
    b.t.push(...nb.t);
    // intake disc
    const seg = 16;
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2;
      const a1 = ((i + 1) / seg) * Math.PI * 2;
      const r = T.engR * 0.9;
      b.tri([ex, ey, ez0 + 0.15], [ex + Math.sin(a1) * r, ey + Math.cos(a1) * r, ez0 + 0.15], [ex + Math.sin(a0) * r, ey + Math.cos(a0) * r, ez0 + 0.15], DARK, 0, [0, 0, -1]);
    }
    // pylon
    const py = [
      [ex - 0.15, ey + T.engR * 0.7, ez0 + T.engLen * 0.2],
      [ex + 0.15, ey + T.engR * 0.7, ez0 + T.engLen * 0.2],
      [ex + 0.15, ey + T.engR * 0.7, ez0 + T.engLen * 0.95],
      [ex - 0.15, ey + T.engR * 0.7, ez0 + T.engLen * 0.95],
    ];
    const pt = py.map((v) => [v[0], w.y + 0.1, v[2] + 0.8]);
    b.loft([py, pt], GREY, 0);
  }

  // --- horizontal stabiliser ---
  const hsHalf = T.span * T.tail;
  const hsLE = L * 0.86;
  const hsC = L * 0.085;
  const hsY = yc + R * 0.35;
  for (const sgn of [-1, 1]) {
    const root = [[sgn * 0.3, hsY, hsLE], [sgn * 0.3, hsY + 0.3, hsLE + hsC * 0.35], [sgn * 0.3, hsY, hsLE + hsC], [sgn * 0.3, hsY - 0.2, hsLE + hsC * 0.35]];
    const tz = hsLE + hsHalf * 0.6;
    const tip = [[sgn * hsHalf, hsY + hsHalf * 0.08, tz], [sgn * hsHalf, hsY + hsHalf * 0.08 + 0.08, tz + hsC * 0.15], [sgn * hsHalf, hsY + hsHalf * 0.08, tz + hsC * 0.4], [sgn * hsHalf, hsY + hsHalf * 0.08 - 0.06, tz + hsC * 0.15]];
    b.loft(sgn > 0 ? [root, tip] : [root.slice().reverse(), tip.slice().reverse()], WHITE, 0);
  }

  // --- vertical fin (livery) ---
  const finRootZ = L * 0.79;
  const finRootC = L * 0.17;
  const finBase = yc + R * 0.7;
  const finH = T.finTop - finBase;
  const finSweep = Math.tan((38 * Math.PI) / 180);
  const fr = [[0, finBase, finRootZ], [0.32 * (R / 2), finBase, finRootZ + finRootC * 0.35], [0, finBase, finRootZ + finRootC], [-0.32 * (R / 2), finBase, finRootZ + finRootC * 0.35]];
  const ftz = finRootZ + finH * finSweep;
  const ftc = finRootC * 0.4;
  const ft = [[0, T.finTop, ftz], [0.1, T.finTop, ftz + ftc * 0.35], [0, T.finTop, ftz + ftc], [-0.1, T.finTop, ftz + ftc * 0.35]];
  b.loft([fr, ft], WHITE, 1);

  // --- landing gear: nose + 2 mains (struts + tyres) ---
  const strut = (x, z, top, wheelR, n, gap) => {
    const s = 0.12;
    b.loft([
      [[x - s, wheelR, z - s], [x + s, wheelR, z - s], [x + s, wheelR, z + s], [x - s, wheelR, z + s]],
      [[x - s, top, z - s], [x + s, top, z - s], [x + s, top, z + s], [x - s, top, z + s]],
    ], METAL, 0);
    for (let k = 0; k < n; k++) {
      const wx = x + (k - (n - 1) / 2) * gap;
      const seg = 10;
      const rings = [];
      for (const dx of [-0.2, 0.2]) {
        const ring = [];
        for (let i = 0; i < seg; i++) {
          const a = (i / seg) * Math.PI * 2;
          ring.push([wx + dx, wheelR + Math.cos(a) * wheelR, z + Math.sin(a) * wheelR]);
        }
        rings.push(ring);
      }
      b.loft(rings, TYRE, 0);
    }
  };
  const noseZ = L * 0.11;
  strut(0, noseZ, yc - R * 0.8, 0.38 * (R / 1.95), 2, 0.5);
  const mainZ = rootLE + rootC * 0.75;
  for (const sgn of [-1, 1]) strut(sgn * R * 1.25, mainZ, rootY, 0.55 * (R / 1.95), kind === 'wide' ? 2 : 2, 0.62 * (R / 1.95));
  if (kind === 'wide') for (const sgn of [-1, 1]) strut(sgn * R * 1.25, mainZ + 1.5, rootY, 0.55 * (R / 1.95), 2, 1.0);

  const g = b.geometry();
  g.userData = { type: T, kind, noseLen, yc, R };
  return g;
}

/** Material: vertex colours + livery tint + procedural windows / cockpit glazing (shared by both types). */
export function createAirlinerMaterial(fus, night = { value: 0 }) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.15 });
  const uniforms = { uNight: night, uFus: { value: fus } };
  m.userData.uniforms = uniforms;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aTint;\nvarying vec3 vLocal;')
      .replace(
        '#include <color_vertex>',
        `#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
  vColor = vec4(1.0);
#endif
#ifdef USE_COLOR
  vColor.rgb *= color;
#endif
#ifdef USE_INSTANCING_COLOR
  vColor.rgb = mix(vColor.rgb, instanceColor.rgb, aTint);
#endif`,
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLocal;\nuniform float uNight;\nuniform vec4 uFus;\nfloat gWin = 0.0;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          // uFus: axis height, radius, nose length, cabin end
          float yc = uFus.x; float R = uFus.y;
          float z = vLocal.z; float y = vLocal.y; float ax = abs(vLocal.x);
          float fw = fwidth(z);
          // passenger windows along both sides
          float wy = yc + R * 0.27;
          float pitch = R * 0.28;
          float inBand = 1.0 - smoothstep(R * 0.075, R * 0.075 + fwidth(y), abs(y - wy));
          float wz = smoothstep(0.0, fw, fract(z / pitch) * pitch - pitch * 0.45) * (1.0 - smoothstep(pitch * 0.9 - fw, pitch * 0.9, fract(z / pitch) * pitch));
          float side = step(R * 0.55, ax);
          float cabin = step(uFus.z * 1.05, z) * step(z, uFus.w);
          gWin = inBand * mix(1.0, wz, clamp(1.0 - fw * 6.0, 0.0, 1.0)) * side * cabin * (fw < pitch ? 1.0 : 0.5);
          // cockpit glazing
          float ck = step(uFus.z * 0.38, z) * step(z, uFus.z * 0.78) * step(yc + R * 0.08, y) * step(y, yc + R * 0.55) * step(0.15, ax);
          float g = max(gWin, ck);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.025, 0.03, 0.04), g);
        }`,
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.8, 0.55) * gWin * uNight * 0.6;');
  };
  m.customProgramCacheKey = () => 'airport-airliner-v1';
  return m;
}

/** Instanced parked airliners of one type. stands: [{ nose:{x,z}, heading:{x,z} }]; night: shared {value} uniform. */
export function createAirlinerInstances(kind, stands, y, night) {
  const geo = buildAirlinerGeometry(kind);
  const ud = geo.userData;
  const mat = createAirlinerMaterial(new THREE.Vector4(ud.yc, ud.R, ud.noseLen, ud.type.length * 0.78), night);
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(stands.length, 1));
  mesh.count = stands.length;
  const m4 = new THREE.Matrix4();
  const X = new THREE.Vector3();
  const Y = new THREE.Vector3(0, 1, 0);
  const Z = new THREE.Vector3();
  const col = new THREE.Color();
  stands.forEach((s, i) => {
    // model -Z (forward) -> heading; +X (right wing) -> right of heading
    X.set(-s.heading.z, 0, s.heading.x);
    Z.set(-s.heading.x, 0, -s.heading.z);
    m4.makeBasis(X, Y, Z);
    m4.setPosition(s.nose.x, y, s.nose.z);
    mesh.setMatrixAt(i, m4);
    const h = Math.abs(Math.sin(s.nose.x * 12.9898 + s.nose.z * 78.233) * 43758.5453) % 1;
    mesh.setColorAt(i, col.setHex(LIVERIES[Math.floor(h * LIVERIES.length) % LIVERIES.length]));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = `airport-airliners-${kind}`;
  return mesh;
}
