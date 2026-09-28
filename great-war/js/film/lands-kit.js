// Landscape toolkit shared by the land sets (lands.js and lands-*.js):
// painted terrain, instanced scatter (rocks, scrub, stones), sky / fog / sun set-up for wide
// exteriors, the camera far plane, distant ridge silhouettes and small helpers.
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial, glowMaterial } from "./ink.js";
import { cached } from "./figures.js";
import { sky } from "./sets.js";
import { M } from "./props.js";
import { rng, clamp, lerp, smoothstep, fbm2, noise2 } from "./util.js";
import { vcSafe, terrain as terrainMeshFn } from "./terrain.js";

export const V3 = THREE.Vector3;
export const col = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
export const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
// ridged fbm in [0, 1]: sharp crests where the noise crosses zero
export function ridged(x, z, oct = 4) {
  let v = 0, a = 0.5, f = 1, w = 1;
  for (let i = 0; i < oct; i++) { let n = 1 - Math.abs(noise2(x * f, z * f)); n *= n; v += n * a * w; w = clamp(n * 1.6); f *= 2.03; a *= 0.5; }
  return v;
}
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
// distance from (x, z) to a polyline [[x,z],...]; returns { d, u } (u: 0..1 along the line)
export function polyDist(pts, x, z) {
  let best = 1e9, bu = 0, acc = 0, total = 0, cx = 0, cz = 0;
  for (let i = 0; i < pts.length - 1; i++) total += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz, L = Math.sqrt(L2);
    const h = clamp(((x - ax) * vx + (z - az) * vz) / Math.max(L2, 1e-9));
    const d = Math.hypot(x - ax - vx * h, z - az - vz * h);
    if (d < best) { best = d; bu = (acc + h * L) / Math.max(total, 1e-9); cx = ax + vx * h; cz = az + vz * h; }
    acc += L;
  }
  return { d: best, u: bu, cx, cz };
}

// ---------------------------------------------------------------- camera far plane
// The director's camera stops at 900 m; land vistas (ridges above the sea, aerial views) need more.
export function farPlane(far) {
  return (ctx) => { const c = ctx?.camera; if (c && c.far !== far) { c.far = far; c.updateProjectionMatrix(); } };
}

// ---------------------------------------------------------------- sky, fog, sun
// Replace the rig's sky dome with one tinted to match the fog at the horizon; the dome follows the camera.
export function setSky(group, rig, o = {}) {
  if (rig.sky) group.remove(rig.sky);
  const m = sky({ ...o, sunDir: o.sunDir || rig.sun.position.clone().sub(rig.sun.target.position).normalize().toArray() });
  const r = o.radius ?? 2400;
  m.scale.setScalar(r / 700);
  m.onBeforeRender = (renderer, scene, camera) => { m.position.copy(camera.position); m.updateMatrixWorld(); };
  group.add(m);
  rig.sky = m;
  return m;
}
export function setFog(rig, color, density) {
  rig.fog.color.set(color);
  rig.fog.density = density;
  rig.fogColor = rig.fog.color.toArray();
  rig.fogDensity = density;
}
// Aim the sun at `center` from far away with a shadow frustum `span` wide (for big terrains).
export function wideSun(rig, center = [0, 0, 0], span = 150, dist = 900, mapSize = 2048) {
  const s = rig.sun;
  const dir = s.position.clone().sub(s.target.position).normalize();
  s.target.position.set(...center);
  s.position.copy(dir).multiplyScalar(dist).add(s.target.position);
  Object.assign(s.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: Math.max(1, dist - span * 3), far: dist + span * 3 });
  s.shadow.camera.updateProjectionMatrix();
  s.shadow.mapSize.set(mapSize, mapSize);
  s.shadow.bias = -0.0005;
  s.shadow.normalBias = 0.03 + span * 0.0016;
  return dir;
}

// ---------------------------------------------------------------- geometry helpers
// Noise-displaced, faceted rock. Unit size (about 1 m across).
export function rockGeometry(seed = 1, detail = 1, flat = 0.7) {
  return cached(`lk-rock:${seed}:${detail}:${flat}`, () => {
    const g = new THREE.IcosahedronGeometry(0.5, detail);
    const p = g.attributes.position, v = new V3();
    const r = rng(seed * 7 + 3);
    const ox = r() * 50, oz = r() * 50;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n = noise2(v.x * 2.2 + ox, v.z * 2.2 + v.y * 1.7 + oz) * 0.28 + noise2(v.x * 5 + oz, v.y * 5 + ox) * 0.1;
      v.multiplyScalar(1 + n);
      v.y *= flat;
      if (v.y < -0.12) v.y = -0.12 + (v.y + 0.12) * 0.3; // flattened base sits in the ground
      p.setXYZ(i, v.x, v.y, v.z);
    }
    const out = g.index ? g.toNonIndexed() : g;
    out.computeVertexNormals();
    out.userData.cached = true;
    return out;
  });
}
// A clump of foliage lumps (bush, scrub). Unit ~1 m high.
export function bushGeometry(seed = 1, lumps = 4, detail = 1, spread = 0.6, crinkle = 0) {
  return cached(`lk-bush:${seed}:${lumps}:${detail}:${spread}:${crinkle}`, () => {
    const r = rng(seed * 13 + 1);
    const parts = [];
    for (let i = 0; i < lumps; i++) {
      const g = new THREE.IcosahedronGeometry(1, detail);
      const p = g.attributes.position, v = new V3();
      const ox = r() * 40, oz = r() * 40;
      for (let k = 0; k < p.count; k++) {
        v.fromBufferAttribute(p, k);
        v.multiplyScalar(1 + noise2(v.x * 2.4 + ox, v.y * 2.4 + v.z * 1.3 + oz) * 0.3 + (crinkle ? (noise2(v.x * 7.3 + oz, v.z * 7.3 + v.y * 5.1 + ox) - 0.1) * crinkle : 0));
        if (crinkle && v.y < -0.3) v.y = -0.3 + (v.y + 0.3) * 0.4;
        p.setXYZ(k, v.x, v.y, v.z);
      }
      const s = (i === 0 ? 0.55 : 0.32 + r() * 0.22);
      const a = r() * Math.PI * 2, d = i === 0 ? 0 : spread * (0.45 + r() * 0.5);
      g.scale(s * (1 + r() * 0.3), s * (0.75 + r() * 0.25), s * (1 + r() * 0.3));
      g.translate(Math.cos(a) * d, s * 0.7 + (i === 0 ? 0.05 : r() * 0.2), Math.sin(a) * d);
      parts.push(g);
    }
    const out = mergeGeos(parts.map((g) => { g.computeVertexNormals(); return g; }));
    if (!crinkle) smoothNormals(out);
    out.userData.cached = true;
    return out;
  });
}
// Foliage clump: small rounded lumps heaped into a low dome (scalloped, hand-drawn silhouette).
export function shrubGeometry(seed = 1, lumps = 6, detail = 0, flat = 0.75) {
  return cached(`lk-shrub:${seed}:${lumps}:${detail}:${flat}`, () => {
    const r = rng(seed * 29 + 5);
    const parts = [];
    for (let i = 0; i < lumps; i++) {
      const g = new THREE.IcosahedronGeometry(1, detail);
      const a = r() * Math.PI * 2, u = i === 0 ? 0 : Math.sqrt(r()) * 0.6;
      const rad = (i === 0 ? 0.38 : 0.2 + r() * 0.18);
      const cx = Math.cos(a) * u, cz = Math.sin(a) * u;
      const cy = (Math.sqrt(Math.max(0, 0.4 - u * u)) * (0.7 + r() * 0.5) + 0.05) * flat;
      const p = g.attributes.position, v = new V3();
      const ox = r() * 30;
      for (let k = 0; k < p.count; k++) {
        v.fromBufferAttribute(p, k);
        v.multiplyScalar(rad * (1 + noise2(v.x * 3 + ox, v.y * 3 + v.z * 2) * 0.22));
        p.setXYZ(k, cx + v.x, cy + v.y * 0.85, cz + v.z);
      }
      g.computeVertexNormals();
      parts.push(g);
    }
    const out = smoothNormals(mergeGeos(parts));
    out.userData.cached = true;
    return out;
  });
}
// Average the normals of coincident vertices (soft shading on non-indexed geometry).
export function smoothNormals(g) {
  const p = g.attributes.position, n = g.attributes.normal;
  const map = new Map();
  const key = (i) => `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i); const a = map.get(k); if (a) { a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); } else map.set(k, [n.getX(i), n.getY(i), n.getZ(i)]); }
  for (let i = 0; i < p.count; i++) { const a = map.get(key(i)); const l = Math.hypot(a[0], a[1], a[2]) || 1; n.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); }
  n.needsUpdate = true;
  return g;
}
// Merge geometries keeping position / normal / color / uv (large arrays safe).
export function mergeGeos(geos) {
  const list = geos.filter(Boolean).map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0;
  for (const g of list) n += g.attributes.position.count;
  const hasC = list.length && list.every((g) => g.attributes.color);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), colA = hasC ? new Float32Array(n * 3) : null;
  let o = 0;
  for (const g of list) {
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    if (hasC) colA.set(g.attributes.color.array, o * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  if (hasC) out.setAttribute("color", new THREE.BufferAttribute(colA, 3));
  out.computeBoundingSphere();
  return out;
}
// Paint a geometry with a flat vertex colour (returns non-indexed copy).
export function tint(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  const c = new THREE.Color(color);
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- scatter
// Candidates on a jittered grid inside `area` [x0, z0, x1, z1] every `spacing` metres, kept with
// probability density(x, z, y, ny) (ny = up component of the ground normal). Returns
// [{x, y, z, ny, r}] (r: a random 0..1 per item).
export function scatterPoints(o) {
  const r = rng(o.seed ?? 1);
  const [x0, z0, x1, z1] = o.area;
  const sp = o.spacing ?? 4;
  const h = o.heightAt;
  const out = [];
  const e = sp * 0.5;
  for (let z = z0; z < z1; z += sp) for (let x = x0; x < x1; x += sp) {
    const px = x + r() * sp * (o.jitter ?? 1), pz = z + r() * sp * (o.jitter ?? 1);
    const rr = r(), keep = r();
    if (o.inside && !o.inside(px, pz)) continue;
    const y = h(px, pz);
    const dx = h(px + e, pz) - h(px - e, pz), dz = h(px, pz + e) - h(px, pz - e);
    const ny = (2 * e) / Math.hypot(dx, 2 * e, dz);
    const p = o.density ? o.density(px, pz, y, ny, rr) : 1;
    if (keep < p) out.push({ x: px, y, z: pz, ny, r: rr, gx: dx / (2 * e), gz: dz / (2 * e) });
  }
  return out;
}
// Instanced meshes from points. geos: array of geometry variants; each point picks one.
// o.scale(p) -> number | [sx, sy, sz]; o.color(p) -> [r,g,b] | hex; o.tilt (radians of lean toward the slope)
export function instances(points, geos, material, o = {}) {
  const g = new THREE.Group();
  const r = rng(o.seed ?? 3);
  const buckets = geos.map(() => []);
  for (const p of points) buckets[Math.floor((o.pick ? o.pick(p) : p.r) * geos.length * 0.9999) % geos.length].push(p);
  const o3 = new THREE.Object3D(), c = new THREE.Color();
  buckets.forEach((list, vi) => {
    if (!list.length) return;
    const inst = new THREE.InstancedMesh(geos[vi], material, list.length);
    list.forEach((p, i) => {
      const s = o.scale ? o.scale(p) : 1;
      o3.position.set(p.x, p.y + (o.sink ?? 0) * (Array.isArray(s) ? s[1] : s), p.z);
      o3.rotation.set(0, r() * Math.PI * 2, 0);
      if (o.tilt) { o3.rotation.x = (p.gz || 0) * o.tilt + (r() - 0.5) * 0.1; o3.rotation.z = -(p.gx || 0) * o.tilt + (r() - 0.5) * 0.1; }
      if (Array.isArray(s)) o3.scale.set(s[0], s[1], s[2]); else o3.scale.setScalar(s);
      o3.updateMatrix();
      inst.setMatrixAt(i, o3.matrix);
      if (o.color) { const cc = o.color(p); if (Array.isArray(cc)) c.setRGB(cc[0], cc[1], cc[2]); else c.set(cc); inst.setColorAt(i, c); }
    });
    inst.castShadow = o.shadows ?? true;
    inst.receiveShadow = true;
    inst.computeBoundingSphere();
    g.add(inst);
  });
  return g;
}

// ---------------------------------------------------------------- materials
export function rockMat(key = "lk-rock", o = {}) {
  return vcSafe(M(key, { color: 0xffffff, roughness: 0.9, pattern: o.pattern ?? "plaster", patScale: o.patScale ?? 1.4, hatch: o.hatch ?? 1.2, lineW: o.lineW ?? 1.1, paint: 0.3, ...o }));
}
export function foliageMat(key = "lk-leaf", o = {}) {
  return vcSafe(M(key, { color: 0xffffff, roughness: 0.95, pattern: o.pattern ?? "plaster", patScale: o.patScale ?? 2.5, hatch: o.hatch ?? 1.5, lineW: o.lineW ?? 0.4, paint: 0.35, rim: o.rim ?? 0, ...o }));
}
// Vertex-coloured ink material (cached), safe against colour extrapolation
export function vcMat(key, o = {}) { return vcSafe(M(key, { color: 0xffffff, vertexColors: true, roughness: 0.95, ...o })); }

// ---------------------------------------------------------------- distant silhouettes
// A band of hills / mountains beyond the terrain: a ring segment of ridges at distance `dist`,
// heights `h` (m), spanning angles a0..a1 (radians, 0 = -Z, positive toward +X).
export function distantRidge(o = {}) {
  const r = rng(o.seed ?? 5);
  const n = o.seg ?? 160;
  const a0 = o.a0 ?? -1.2, a1 = o.a1 ?? 1.2;
  const dist = o.dist ?? 1800, h = o.h ?? 120, base = o.base ?? -20;
  const pos = [], cols = [], idx = [];
  const c0 = new THREE.Color(o.color ?? 0x5a5c60), c1 = new THREE.Color(o.top ?? o.color ?? 0x5a5c60);
  const ox = r() * 100;
  for (let i = 0; i <= n; i++) {
    const a = lerp(a0, a1, i / n);
    const sx = Math.sin(a), sz = -Math.cos(a);
    const env = o.shape ? o.shape(i / n) : Math.pow(Math.sin(Math.PI * clamp(i / n)), o.taper ?? 0.6);
    const ridge = o.profile ? o.profile(i / n) : (0.55 + 0.45 * ridged(i / n * (o.freq ?? 5) + ox, 0.5, 4)) * env;
    const hh = base + h * ridge;
    const cx = o.center?.[0] ?? 0, cz = o.center?.[1] ?? 0;
    pos.push(cx + sx * dist, base - 40, cz + sz * dist, cx + sx * (dist - 1), hh, cz + sz * (dist - 1));
    cols.push(c0.r, c0.g, c0.b, c1.r, c1.g, c1.b);
    if (i < n) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: o.fog ?? true, side: THREE.DoubleSide }));
  m.layers.set(1);
  m.frustumCulled = false;
  m.renderOrder = -5;
  return m;
}

// Flat ribbon of glowing / pale geometry that follows the ground (tracks, roads, surf lines).
export function ribbon(pts, width, heightAt, o = {}) {
  const pos = [], idx = [], uv = [];
  let acc = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x, z] = pts[i];
    const [px, pz] = pts[Math.max(0, i - 1)], [nx2, nz2] = pts[Math.min(pts.length - 1, i + 1)];
    let tx = nx2 - px, tz = nz2 - pz; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    const w = typeof width === "function" ? width(i / (pts.length - 1)) : width;
    const lx = x - tz * w / 2, lz = z + tx * w / 2, rx = x + tz * w / 2, rz = z - tx * w / 2;
    if (i > 0) acc += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
    pos.push(lx, heightAt(lx, lz) + (o.lift ?? 0.05), lz, rx, heightAt(rx, rz) + (o.lift ?? 0.05), rz);
    uv.push(0, acc, 1, acc);
    if (i < pts.length - 1) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// Sample a closed / open curve given as a function u -> [x, z]
export function curvePts(f, n) { const out = []; for (let i = 0; i <= n; i++) out.push(f(i / n)); return out; }

// Posterised haze plane hugging the ground far away (heat shimmer, mist in valleys).
export function hazeBand(o = {}) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(o.color ?? 0xd8c8a8) }, uAmt: { value: o.opacity ?? 0.5 }, uNear: { value: o.near ?? 120 }, uFar: { value: o.far ?? 700 } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uTime, uAmt, uNear, uFar; uniform vec3 uColor; varying vec3 vW;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){
        float d = distance(cameraPosition.xz, vW.xz);
        float k = smoothstep(uNear, uFar, d);
        float w = n(vW.xz * 0.02 + vec2(uTime * 0.05, 0.0)) * 0.6 + n(vW.xz * 0.07 - vec2(0.0, uTime * 0.08)) * 0.4;
        float a = k * uAmt * (0.6 + 0.5 * w);
        gl_FragColor = vec4(uColor, clamp(a, 0.0, 1.0));
      }`,
  });
  const g = new THREE.Group();
  const layers = o.layers ?? 3;
  for (let i = 0; i < layers; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(o.size ?? 3000, o.size ?? 3000), mat);
    p.rotation.x = -Math.PI / 2;
    p.position.set(o.center?.[0] ?? 0, (o.y ?? 1) + i * (o.gap ?? 2.5), o.center?.[1] ?? 0);
    p.layers.set(1);
    p.renderOrder = 3;
    g.add(p);
  }
  return { object: g, update(t) { mat.uniforms.uTime.value = t; } };
}
// Carve trenches into a height function: [{pts: [[x, z]...], w, d, parapet}]
export function carveTrenches(hf, list) {
  return (x, z) => {
    let y = hf(x, z);
    for (const t of list) {
      const w = t.w ?? 1.1;
      const q = polyDist(t.pts, x, z);
      if (q.d > w + 1.6) continue;
      const floor = hf(q.cx, q.cz) - (t.d ?? 1.4);
      y = lerp(y, floor, 1 - smoothstep(w * 0.42, w * 0.56, q.d));
      if (q.d > w * 0.5) y += (t.parapet ?? 0.45) * Math.sin(clamp((q.d - w * 0.5) / (w * 0.5 + 1.1)) * Math.PI);
    }
    return y;
  };
}

// Scrub / undergrowth in rings of decreasing detail around a focus point.
// o: heightAt, focus [x, z], box [x0, z0, x1, z1] (outer limit), density(x, z, y, ny) -> 0..1, material,
//    color(p) -> [r, g, b], seed, rings [{ r (outer radius), spacing, geos, scale(p), shadows, tilt, sink, density }]
export function scrubRings(o) {
  const g = new THREE.Group();
  const [fx, fz] = o.focus;
  let r0 = 0;
  o.rings.forEach((ring, i) => {
    const r1 = ring.r ?? 1e9;
    const [bx0, bz0, bx1, bz1] = o.box;
    const area = [Math.max(bx0, fx - r1), Math.max(bz0, fz - r1), Math.min(bx1, fx + r1), Math.min(bz1, fz + r1)];
    const lo = r0;
    const pts = scatterPoints({ area, spacing: ring.spacing, heightAt: o.heightAt, seed: (o.seed ?? 1) * 17 + i,
      density: (x, z, y, ny, rr) => { const d = Math.hypot(x - fx, z - fz); return d >= lo && d < r1 ? o.density(x, z, y, ny, rr) * (ring.density ?? 1) : 0; } });
    g.add(instances(pts, ring.geos, o.material, { scale: ring.scale, color: o.color, tilt: ring.tilt ?? 0.25, sink: ring.sink ?? -0.1, shadows: ring.shadows ?? (i === 0), seed: (o.seed ?? 1) + i }));
    r0 = r1;
  });
  return g;
}

// Continuous low vegetation (maquis, heather, scrub): a lumpy skin laid over the ground, sunk
// below it where cover(x, z) is 0, so clumps emerge from the soil with natural outlines.
// o: heightAt, cover(x, z) -> 0..1, height (m, default 0.9), focus [x, z], near (half size of the
//    fine region, 70), far (half size, 330), step (0.6), color(x, z, lump) -> [r, g, b], material
export function canopy(o) {
  const [fx, fz] = o.focus;
  const near = o.near ?? 70, far = o.far ?? 330, H = o.height ?? 0.9;
  const lumpAt = (x, z) => {
    const a = noise2(x * 0.55 + 3.1, z * 0.55 - 1.7), b = noise2(x * 1.25 - 7.3, z * 1.25 + 2.2);
    return clamp(0.55 + 0.45 * a + 0.25 * b);
  };
  const hAt = (x, z) => {
    const c = o.cover(x, z);
    if (c <= 0.001) return o.heightAt(x, z) - 0.25;
    return o.heightAt(x, z) - 0.25 + c * (0.25 + H * (0.35 + 0.65 * lumpAt(x, z)));
  };
  const ext = o.extent || [fx - far, fz - far, fx + far, fz + far];
  const ter = terrainMesh({
    height: hAt, extent: ext, detail: [fx - near, fz - near, fx + near, fz + near], step: o.step ?? 0.6, growth: o.growth ?? 0.07,
    paint: (x, y, z, nx, ny, nz) => (o.color ? o.color(x, z, lumpAt(x, z), ny) : [0.06, 0.07, 0.04]),
    material: o.material, castShadow: o.shadows ?? true,
  });
  return ter;
}
const terrainMesh = (o) => terrainMeshFn(o);

// ---------------------------------------------------------------- palettes
// Sky / fog / sea palettes for land exteriors, by time of day or weather.
export const LAND_SKY = {
  dawn: { fill: 0.13, grade: { highTint: [1.07, 0.98, 0.86] }, top: 0x121a2a, mid: 0x7a7678, bottom: 0x2a2a2c, sun: 1.1, sunColor: 0xffc88e, clouds: 0.55, cloudColor: 0x3e3a44, fog: 0x6c6a6e, seaDeep: 0x121a22, seaShallow: 0x2e3a42, seaSky: 0x5e5e66, hemi: [0x7e8aa8, 0x2e2a26, 1.0], sunPower: 1.8 },
  day: { fill: 0.2, top: 0x36547e, mid: 0xb4b8b4, bottom: 0x6a665e, sun: 0.7, sunColor: 0xfff2dc, clouds: 0.42, cloudColor: 0xd4d0c8, fog: 0x9ea4a8, seaDeep: 0x16283a, seaShallow: 0x3a5664, seaSky: 0x8a9aa6, hemi: [0x9ab0c8, 0x4a4032, 0.7] },
  dusk: { fill: 0.1, grade: { shadowTint: [0.6, 0.62, 0.78], highTint: [1.06, 0.95, 0.84] }, top: 0x121a30, mid: 0x8a6252, bottom: 0x2a2322, sun: 1.1, sunColor: 0xffa066, clouds: 0.6, cloudColor: 0x34292e, fog: 0x604a44, seaDeep: 0x121218, seaShallow: 0x322c30, seaSky: 0x7a5a4c, hemi: [0x7a6e88, 0x2e2622, 0.8], sunPower: 2.1 },
  night: { lightScale: 0.4, fill: 0.14, top: 0x03050b, mid: 0x121b2b, bottom: 0x06080c, moon: 1, stars: 1, clouds: 0.35, cloudColor: 0x161d2a, fog: 0x0f1520, sunColor: 0xaec2ee, seaDeep: 0x04080e, seaShallow: 0x101a26, seaSky: 0x18202e, hemi: [0x33426a, 0x0a0a0e, 0.45] },
  overcast: { top: 0x50565e, mid: 0x92948f, bottom: 0x4a4a48, clouds: 0.9, cloudColor: 0x6e7278, fog: 0x80827f, seaDeep: 0x1e262c, seaShallow: 0x3e4a50, seaSky: 0x8a8e90 },
  storm: { top: 0x1a1e24, mid: 0x4a5058, bottom: 0x202224, clouds: 1, cloudColor: 0x2a2e34, fog: 0x44484c, seaDeep: 0x0e1418, seaShallow: 0x2a3438, seaSky: 0x4a5058 },
  fog: { top: 0x8a8c8a, mid: 0x9a9a96, bottom: 0x7a7a78, clouds: 0.2, cloudColor: 0x9a9a98, fog: 0x94948f, seaDeep: 0x2a3034, seaShallow: 0x4a5458, seaSky: 0x9a9a96 },
};
export function sunFor(time, table) { return table[time] || table.day || [0.5, 0.8, 0.3]; }

// ---------------------------------------------------------------- surf
// Foam along a shoreline (points [x, z] on the waterline at height W): a lace band that washes up
// and back; pale line at the water's edge. Returns { object, update(t) }.
export function surfLine(pts, W, o = {}) {
  // uv.x runs 0 (seaward, +z side of a path heading +x) to 1 (landward); the waterline is at 0.5
  const geo = ribbon(pts, o.width ?? 5, o.heightAt || (() => W + 0.1), { lift: 0 });
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(o.color ?? 0xd8d6cc) }, uAmt: { value: o.opacity ?? 0.85 }, uFogColor: { value: new THREE.Color(o.fogColor ?? 0x808080) }, uFogDensity: { value: o.fogDensity ?? 0.0 } },
    vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uTime, uAmt, uFogDensity; uniform vec3 uColor, uFogColor; varying vec2 vUv; varying vec3 vW;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){
        float across = vUv.x;                     // 0: seaward edge, 1: landward edge
        float along = vUv.y;
        float ph = uTime / 7.0 + n(vec2(along * 0.012, 0.0)) * 1.3;
        float a = 0.0;
        for (int i = 0; i < 2; i++) {
          float k = fract(ph + float(i) * 0.5);
          float front = mix(0.28, 0.72, sqrt(k)) + (n(vec2(along * 0.15, float(i) * 7.0)) - 0.5) * 0.06;
          float w = mix(0.035, 0.012, k);
          float line = 1.0 - smoothstep(w * 0.5, w, abs(across - front));
          float dash = step(0.35, n(vec2(along * 0.6 + float(i) * 13.0, k * 3.0)));
          float lace = step(0.62, n(vec2(along * 1.3, across * 22.0 + float(i) * 5.0))) * smoothstep(front - 0.18, front - 0.02, across) * (1.0 - step(front, across));
          a = max(a, (line * dash * 0.9 + lace * 0.35) * (1.0 - k * 0.85));
        }
        a = max(a, (1.0 - smoothstep(0.004, 0.012, abs(across - 0.47))) * 0.5 * step(0.3, n(vec2(along * 0.4, 3.0))));
        float d = distance(cameraPosition, vW);
        float fog = 1.0 - exp(-uFogDensity * uFogDensity * d * d);
        gl_FragColor = vec4(mix(uColor, uFogColor, fog), a * uAmt * (1.0 - fog * 0.8));
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.layers.set(1);
  m.renderOrder = 2;
  m.frustumCulled = false;
  return { object: m, mat, update(t) { mat.uniforms.uTime.value = t; } };
}
export { glowMaterial, inkMaterial };
