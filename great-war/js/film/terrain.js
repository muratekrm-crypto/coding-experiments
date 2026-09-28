// Terrain heightfields and terrain meshes. (The animated sea lives in water.js.)
//
// heightFn(kind, o) -> (x, z) => y
//   kinds: flat | rolling | fields | dunes | mountains | moor | cliffs
//   o.amp, o.scale, o.craters [{x,z,r,d}], o.trenches [{pts,w,d,base,parapet}], o.flatten [{x,z,r,y}],
//   o.shoreZ / o.gullyX (cliffs)
//
// terrain(o) -> { mesh, heightAt(x, z), hf, xs, zs }
//   o.height (fn) | o.kind (+ heightFn options)
//   Uniform grid (legacy):   o.size, o.depth, o.seg, o.center [x, z]
//   Stretched grid (new):    o.extent [x0, z0, x1, z1]   whole terrain
//                            o.detail [x0, z0, x1, z1]   region meshed at o.step metres
//                            o.step (m, default 2), o.growth (per-row spacing growth outside the detail box, default 0.045)
//   o.paint(x, y, z, nx, ny, nz) -> [r, g, b] (0..1) vertex colours (white material × colour)
//   o.material | o.color, o.pattern, o.patScale, o.hatch, o.lineW, o.paint (amount when a number)
//   o.castShadow
// heightAt(x, z) returns the height of the rendered triangles (feet stay on the ground).
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial } from "./ink.js";
import { fbm2, noise2, clamp, lerp, smoothstep, rng } from "./util.js";

// Vertex colours are extrapolated at partially covered (MSAA) pixels and can go negative; the ink
// shader divides light by albedo, so clamp the interpolated colour before lighting.
export function vcSafe(m) {
  if (m.userData.vcSafe) return m;
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    prev && prev.call(m, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )\n  diffuseColor.rgb = clamp( diffuseColor.rgb, vec3( 0.012 ), vec3( 1.0 ) );\n#endif");
  };
  const key = m.customProgramCacheKey.bind(m);
  m.customProgramCacheKey = () => key() + "-vcsafe";
  m.userData.vcSafe = true;
  return m;
}

// Height functions ---------------------------------------------------------
export function heightFn(kind = "rolling", o = {}) {
  const amp = o.amp ?? 1, sc = o.scale ?? 1;
  const craters = o.craters || [];
  const flatten = o.flatten || []; // [{x,z,r,y}] pads for sets/props
  const trenches = o.trenches || []; // [{pts:[[x,z]...], w, d}]
  const base = {
    flat: () => 0,
    rolling: (x, z) => fbm2(x * 0.02 * sc, z * 0.02 * sc, 4) * 6 * amp + fbm2(x * 0.12, z * 0.12, 3) * 0.35 * amp,
    fields: (x, z) => fbm2(x * 0.012 * sc, z * 0.012 * sc, 3) * 4 * amp + fbm2(x * 0.2, z * 0.2, 2) * 0.12,
    dunes: (x, z) => { const r = 1 - Math.abs(noise2(x * 0.03 * sc + fbm2(x * 0.01, z * 0.01) * 2, z * 0.012 * sc)); return r * r * 7 * amp + fbm2(x * 0.05, z * 0.05, 3) * 1.2 * amp; },
    mountains: (x, z) => { const r = 1 - Math.abs(fbm2(x * 0.006 * sc, z * 0.006 * sc, 5)); return Math.pow(r, 2.2) * 90 * amp + fbm2(x * 0.05, z * 0.05, 3) * 3 * amp; },
    moor: (x, z) => fbm2(x * 0.03 * sc, z * 0.03 * sc, 5) * 2.2 * amp + fbm2(x * 0.3, z * 0.3, 2) * 0.25 * amp,
    cliffs: (x, z) => {
      // sea toward +z; a beach, then steep scrubby cliffs rising inland (Gallipoli-like)
      const shore = (o.shoreZ ?? 0) + fbm2(x * 0.03, 3.1) * 6;
      const d = shore - z;
      const beach = smoothstep(-2, 12, d) * 1.2;
      const cliff = smoothstep(10, 30, d) * (38 + fbm2(x * 0.02, 7.3, 4) * 26) * amp;
      const gully = Math.exp(-Math.pow((x - (o.gullyX ?? 0)) / 14, 2)) * smoothstep(12, 40, d) * 18;
      return beach + cliff - gully + fbm2(x * 0.15, z * 0.15, 3) * 0.8 * smoothstep(8, 20, d) + (d < 0 ? d * 0.08 : 0);
    },
  }[kind] || (() => 0);
  return (x, z) => {
    let y = base(x, z);
    for (const c of craters) {
      const d = Math.hypot(x - c.x, z - c.z) / c.r;
      if (d < 1.35) y += d < 1 ? -c.d * (1 - d * d) : c.d * 0.35 * Math.sin(((d - 1) / 0.35) * Math.PI);
    }
    for (const t of trenches) {
      let best = 1e9;
      for (let i = 0; i < t.pts.length - 1; i++) {
        const [ax, az] = t.pts[i], [bx, bz] = t.pts[i + 1];
        const vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz;
        const h = clamp(((x - ax) * vx + (z - az) * vz) / L2);
        best = Math.min(best, Math.hypot(x - ax - vx * h, z - az - vz * h));
      }
      const w = t.w ?? 1.1;
      if (best < w + 0.9) y = lerp(y, (t.base ?? 0) - (t.d ?? 2.1), 1 - smoothstep(w * 0.55, w * 0.62, best)) + (best > w * 0.6 && best < w + 0.9 ? (t.parapet ?? 0.5) * Math.sin(((best - w * 0.6) / (w * 0.4 + 0.9)) * Math.PI) : 0);
    }
    for (const f of flatten) {
      const d = Math.hypot(x - f.x, z - f.z);
      y = lerp(y, f.y ?? 0, 1 - smoothstep(f.r * 0.7, f.r, d));
    }
    return y;
  };
}

// 1D coordinates: uniform `step` inside [d0, d1], spacing growing by (1 + growth) per row out to [e0, e1].
export function axisCoords(e0, e1, d0, d1, step = 2, growth = 0.045) {
  d0 = clamp(d0, e0, e1); d1 = clamp(d1, e0, e1);
  const mid = [];
  const n = Math.max(1, Math.round((d1 - d0) / step));
  for (let i = 0; i <= n; i++) mid.push(d0 + ((d1 - d0) * i) / n);
  const lo = [];
  let s = step, x = d0;
  while (x > e0 + 1e-6) { s *= 1 + growth; x = Math.max(e0, x - s); if (x - e0 < s * 0.35) x = e0; lo.push(x); }
  const hi = [];
  s = step; x = d1;
  while (x < e1 - 1e-6) { s *= 1 + growth; x = Math.min(e1, x + s); if (e1 - x < s * 0.35) x = e1; hi.push(x); }
  return Float64Array.from([...lo.reverse(), ...mid, ...hi]);
}
function findCell(arr, v) {
  let lo = 0, hi = arr.length - 1;
  if (v <= arr[0]) return 0;
  if (v >= arr[hi]) return hi - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (arr[m] <= v) lo = m; else hi = m; }
  return lo;
}

// Grid mesh over a height function. Returns { mesh, heightAt(x,z), hf, xs, zs }.
export function terrain(o = {}) {
  const h = o.height || heightFn(o.kind, o);
  let xs, zs;
  if (o.extent) {
    const [X0, Z0, X1, Z1] = o.extent;
    const [D0, E0, D1, E1] = o.detail || [X0, Z0, X1, Z1];
    xs = axisCoords(X0, X1, D0, D1, o.step ?? 2, o.growth ?? 0.045);
    zs = axisCoords(Z0, Z1, E0, E1, o.step ?? 2, o.growth ?? 0.045);
  } else {
    const size = o.size ?? 200, depth = o.depth ?? size, seg = o.seg ?? 200;
    const segZ = Math.max(1, Math.round(seg * (depth / size)));
    const cx = o.center?.[0] ?? 0, cz = o.center?.[1] ?? 0;
    xs = new Float64Array(seg + 1); zs = new Float64Array(segZ + 1);
    for (let i = 0; i <= seg; i++) xs[i] = cx - size / 2 + (size * i) / seg;
    for (let j = 0; j <= segZ; j++) zs[j] = cz - depth / 2 + (depth * j) / segZ;
  }
  const nx = xs.length, nz = zs.length;
  const H = new Float32Array(nx * nz);
  const pos = new Float32Array(nx * nz * 3);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = xs[i], z = zs[j], y = h(x, z);
    H[k] = y; pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
  }
  const idx = new (nx * nz > 65535 ? Uint32Array : Uint16Array)((nx - 1) * (nz - 1) * 6);
  let q = 0;
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    // triangles (a, c, b) and (b, c, d): diagonal b-c; counter-clockwise seen from above
    idx[q++] = a; idx[q++] = c; idx[q++] = b;
    idx[q++] = b; idx[q++] = c; idx[q++] = d;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  if (typeof o.paint === "function") {
    const nor = g.attributes.normal.array;
    const col = new Float32Array(nx * nz * 3);
    for (let k = 0; k < nx * nz; k++) {
      const c = o.paint(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2], nor[k * 3], nor[k * 3 + 1], nor[k * 3 + 2]);
      col[k * 3] = c[0]; col[k * 3 + 1] = c[1]; col[k * 3 + 2] = c[2];
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  }
  g.computeBoundingSphere();
  const vc = typeof o.paint === "function";
  const mat = o.material || vcSafe(inkMaterial({
    color: vc ? 0xffffff : (o.color ?? 0x6a5a44), vertexColors: vc, roughness: 0.95,
    pattern: o.pattern ?? "plaster", patScale: o.patScale ?? 0.6, hatch: o.hatch ?? 0.8,
    paint: typeof o.paint === "number" ? o.paint : 0.25, lineW: o.lineW ?? 1,
  }));
  const mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = !!o.castShadow;
  // exact height of the rendered surface
  const heightAt = (x, z) => {
    const i = findCell(xs, x), j = findCell(zs, z);
    const x0 = xs[i], x1 = xs[i + 1], z0 = zs[j], z1 = zs[j + 1];
    const u = clamp((x - x0) / (x1 - x0)), v = clamp((z - z0) / (z1 - z0));
    const ha = H[j * nx + i], hb = H[j * nx + i + 1], hc = H[(j + 1) * nx + i], hd = H[(j + 1) * nx + i + 1];
    return u + v <= 1 ? ha + (hb - ha) * u + (hc - ha) * v : hd + (hc - hd) * (1 - u) + (hb - hd) * (1 - v);
  };
  return { mesh, heightAt, hf: h, xs, zs };
}

// Stylised sea ----------------------------------------------------------------
export { sea } from "./water.js";
