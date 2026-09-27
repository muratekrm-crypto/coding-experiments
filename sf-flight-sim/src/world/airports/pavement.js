// Paved surfaces: runways (procedural FAA markings in the fragment shader), taxiways, aprons,
// taxiway centerlines and runway holding-position markings. Everything is merged per material:
// 5 draw calls for both airports.
//
// Depth: the renderer uses a logarithmic depth buffer, which writes gl_FragDepth — so
// polygonOffset has NO effect. Paved meshes therefore sit 10 cm above the flattened terrain
// (see flatten.js) and markings get a small relative depth bias in log space (applyDepthBias).
import * as THREE from 'three';
import { packDesignator } from './textures.js';

/** Glyph cell geometry (meters): FAA numerals 60 ft tall, 20 ft wide. */
const GLYPH_H = 18.29;
const CELL_H = GLYPH_H / (137.1 / 192); // glyph occupies 9/12.6 of the 192 px atlas cell
const CELL_W = CELL_H / 3;

/**
 * Pull fragments towards the camera by `bias` in log-depth units (≈ 1.17e-5 relative distance
 * per 1e-6). Works like polygonOffset for the logarithmic depth buffer.
 */
export function applyDepthBias(shader, bias) {
  shader.uniforms.uDepthBias = { value: bias };
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <logdepthbuf_pars_fragment>', '#include <logdepthbuf_pars_fragment>\nuniform float uDepthBias;')
    .replace(
      '#include <logdepthbuf_fragment>',
      '#include <logdepthbuf_fragment>\n#if defined( USE_LOGDEPTHBUF )\n\tgl_FragDepth -= uDepthBias;\n#endif',
    );
}

const SHADER_UTILS = /* glsl */ `
varying vec2 vWorldXZ;
uniform sampler2D tNoise;
uniform sampler2D tPool;
uniform vec4 uPoolRect;
uniform float uNight;
// coverage of [a,b] by a box filter of width w centred on x (analytic anti-aliasing)
float boxCov(float x, float w, float a, float b) {
  return (clamp(x + 0.5 * w, a, b) - clamp(x - 0.5 * w, a, b)) / w;
}
// integral of a periodic square wave (period P, duty d)
float sqInt(float x, float P, float d) {
  float c = floor(x / P);
  return c * d * P + min(x - c * P, d * P);
}
float periodicCov(float x, float w, float P, float d, float off) {
  return (sqInt(x - off + 0.5 * w, P, d) - sqInt(x - off - 0.5 * w, P, d)) / w;
}
vec3 apronLightPool() {
  vec2 puv = (vWorldXZ - uPoolRect.xy) / uPoolRect.zw;
  if (puv.x < 0.0 || puv.y < 0.0 || puv.x > 1.0 || puv.y > 1.0) return vec3(0.0);
  return texture2D(tPool, puv).rgb * uNight;
}
`;

function commonUniforms(shared) {
  return {
    tNoise: { value: shared.noise },
    tPool: shared.pool.uniform,
    uPoolRect: { value: shared.pool.rect },
    uNight: shared.night,
  };
}

function worldVaryingVertex(shader) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec2 vWorldXZ;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorldXZ = (modelMatrix * vec4(position, 1.0)).xz;');
}

// ------------------------------------------------------------------------------------------------
// Runway material
// ------------------------------------------------------------------------------------------------
function createRunwayMaterial(shared) {
  const mat = new THREE.MeshStandardMaterial({ color: 0x8e8e90, roughness: 0.92, metalness: 0 });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, commonUniforms(shared), {
      tAsphalt: { value: shared.asphalt },
      tGlyph: { value: shared.glyphs },
    });
    worldVaryingVertex(shader);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec2 rwyUv;\nattribute vec4 rwyP;\nattribute vec4 rwyG;\nvarying vec2 vRwyUv;\nvarying vec4 vRwyP;\nvarying vec4 vRwyG;',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRwyUv = rwyUv; vRwyP = rwyP; vRwyG = rwyG;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
${SHADER_UTILS}
uniform sampler2D tAsphalt;
uniform sampler2D tGlyph;
varying vec2 vRwyUv;
varying vec4 vRwyP;
varying vec4 vRwyG;
float rwPaint = 0.0;
const float CELL_W = ${CELL_W.toFixed(4)};
const float CELL_H = ${CELL_H.toFixed(4)};
float glyphAt(float code, float gx, float gy, vec2 gdx, vec2 gdy) {
  if (code > 14.5 || gx < 0.0 || gx > 1.0 || gy < 0.0 || gy > 1.0) return 0.0;
  vec2 tuv = vec2((code + gx) / 16.0, gy);
  return textureGrad(tGlyph, tuv, gdx, gdy).a;
}
// triangle arrowhead pointing to -a (tip at a = 0), half base hb at a = len
float arrowHead(float a, float x, float len, float hb, float fw) {
  if (a < 0.0 || a > len) return 0.0;
  float hwid = a / len * hb;
  return clamp((hwid - abs(x)) / fw + 0.5, 0.0, 1.0);
}
`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
{
  float u = vRwyUv.x;
  float s = vRwyUv.y;
  float L = vRwyP.x;
  float W = vRwyP.y;
  float fu = max(abs(dFdx(u)) + abs(dFdy(u)), 1e-4);
  float fs = max(abs(dFdx(s)) + abs(dFdy(s)), 1e-4);
  vec2 du = vec2(dFdx(u), dFdy(u));
  vec2 ds = vec2(dFdx(s), dFdy(s));
  vec3 asph = texture2D(tAsphalt, vWorldXZ / 16.0).rgb;
  vec4 nz = texture2D(tNoise, vWorldXZ / 900.0);
  vec3 base = diffuseColor.rgb * asph * (0.82 + 0.36 * nz.r);
  float white = 0.0;
  float yellow = 0.0;
  float rub = 0.0;
  if (s < 0.0 || s > L) {
    // blast pad / stopway: yellow chevrons pointing at the runway + demarcation bar
    float q = s < 0.0 ? -s : s - L;
    float c = q - abs(u);
    float chev = periodicCov(c, fs + fu, 30.48, 1.3 / 30.48, 6.0) * boxCov(abs(u), fu, 0.0, 0.5 * W - 1.5) * step(2.0, q);
    yellow = max(chev, boxCov(q, fs, 0.0, 0.9));
    base *= 0.9 + 0.1 * nz.g;
  } else {
    bool endA = s < 0.5 * L;
    float d = endA ? s : L - s;
    float disp = endA ? vRwyP.z : vRwyP.w;
    float x = endA ? u : -u;
    float code = endA ? vRwyG.x : vRwyG.y;
    float flags = endA ? vRwyG.z : vRwyG.w;
    vec2 dx = endA ? du : -du;
    vec2 dd = endA ? ds : -ds;
    float dt = d - disp;
    float ax = abs(x);
    // edge stripes: 3 ft wide, just inside the pavement edge
    white = boxCov(ax, fu, 0.5 * W - 1.2, 0.5 * W - 0.3);
    if (dt < 0.0) {
      // displaced threshold: 10 ft threshold bar, centreline arrows, row of arrowheads
      white = max(white, boxCov(dt, fs, -3.05, 0.0));
      float back = -dt - 9.15;
      if (back > 0.0 && d > 12.0) {
        float a = mod(back, 61.0);
        white = max(white, arrowHead(a, x, 9.0, 2.4, fu));
        white = max(white, boxCov(x, fu, -0.45, 0.45) * boxCov(a, fs, 9.0, 45.6));
      }
      if (back > 0.0 && back < 9.0) {
        white = max(white, arrowHead(back, ax - 7.6, 9.0, 2.4, fu));
        if (W > 40.0) white = max(white, arrowHead(back, ax - 20.0, 9.0, 2.4, fu));
      }
    } else {
      // threshold "piano keys": 5.75 ft stripes / gaps, symmetric about the centreline
      float keyLimit = floor((0.5 * W - 2.0) / 3.5) * 3.5;
      float keys = periodicCov(ax, fu, 3.5, 0.5, 1.75) * boxCov(ax, fu, 1.75, keyLimit);
      white = max(white, keys * boxCov(dt, fs, 6.1, 51.8));
      // designation: letter nearest the threshold, number beyond it
      float d0 = mod(code, 16.0);
      float d1 = mod(floor(code / 16.0), 16.0);
      float lt = floor(code / 256.0);
      bool hasLetter = lt < 14.5;
      float numC = hasLetter ? 91.4 : 67.1;
      vec2 gdx = vec2(dx.x / CELL_W / 16.0, dd.x / CELL_H);
      vec2 gdy = vec2(dx.y / CELL_W / 16.0, dd.y / CELL_H);
      float gyN = (dt - numC) / CELL_H + 0.5;
      if (gyN > 0.0 && gyN < 1.0) {
        if (d1 < 14.5) {
          float off = 0.5 * CELL_W + 0.2;
          float g = x < 0.0 ? glyphAt(d0, (x + off) / CELL_W + 0.5, gyN, gdx, gdy) : glyphAt(d1, (x - off) / CELL_W + 0.5, gyN, gdx, gdy);
          white = max(white, g);
        } else {
          white = max(white, glyphAt(d0, x / CELL_W + 0.5, gyN, gdx, gdy));
        }
      }
      if (hasLetter) {
        float gyL = (dt - 67.1) / CELL_H + 0.5;
        if (gyL > 0.0 && gyL < 1.0) white = max(white, glyphAt(lt, x / CELL_W + 0.5, gyL, gdx, gdy));
      }
      // centreline: 120 ft stripes, 80 ft gaps, 36 in wide
      float clStart = hasLetter ? 121.9 : 97.5;
      white = max(white, boxCov(x, fu, -0.457, 0.457) * periodicCov(dt, fs, 60.96, 0.6, clStart) * step(clStart, dt));
      // aiming point (1020-1170 ft) + touchdown zone bars (precision runways)
      float inner = W > 40.0 ? 10.97 : 5.5;
      if (flags > -0.5) {
        white = max(white, boxCov(dt, fs, 310.9, 356.6) * boxCov(ax, fu, inner, inner + (W > 40.0 ? 9.14 : 3.0)));
      }
      if (flags > 0.5) {
        float b1 = boxCov(ax, fu, inner, inner + 1.83);
        float b2 = boxCov(ax, fu, inner + 3.35, inner + 5.18);
        float b3 = boxCov(ax, fu, inner + 6.71, inner + 8.53);
        float t = 0.0;
        t = max(t, boxCov(dt, fs, 152.4, 175.3) * (b1 + b2 + b3));
        t = max(t, (boxCov(dt, fs, 457.2, 480.1) + boxCov(dt, fs, 609.6, 632.5)) * (b1 + b2));
        t = max(t, (boxCov(dt, fs, 762.0, 784.9) + boxCov(dt, fs, 914.4, 937.3)) * b1);
        white = max(white, t);
      }
      // rubber deposits in the touchdown zone: long streaks along the main-gear tracks
      float env = smoothstep(90.0, 300.0, dt) * (1.0 - smoothstep(520.0, 1150.0, dt));
      float lat = 1.0 - smoothstep(6.0, 15.0, ax);
      float st1 = texture2D(tNoise, vec2(x * 0.13, dt * 0.0021)).r;
      float st2 = texture2D(tNoise, vec2(x * 0.41 + 0.37, dt * 0.0073)).g;
      float st3 = texture2D(tNoise, vec2(x * 1.3 + 0.11, dt * 0.019)).r;
      rub = env * lat * smoothstep(0.32, 0.72, 0.55 * st1 + 0.3 * st2 + 0.25 * st3);
      rub = max(rub, env * lat * 0.25);
    }
    // oil / polish along the centreline, wear everywhere
    float cl = 1.0 - smoothstep(1.2, 5.0, abs(u));
    base *= 1.0 - 0.13 * cl * (0.5 + nz.g);
    white *= 0.82 + 0.18 * texture2D(tNoise, vWorldXZ / 37.0).b;
  }
  vec3 col = mix(base, vec3(0.78, 0.78, 0.76), clamp(white, 0.0, 1.0));
  col = mix(col, vec3(0.80, 0.55, 0.05), clamp(yellow, 0.0, 1.0));
  col = mix(col, vec3(0.03, 0.03, 0.032), rub * 0.72);
  rwPaint = clamp(white + yellow, 0.0, 1.0) * (1.0 - rub);
  diffuseColor.rgb = col;
}
`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.62, rwPaint);',
      )
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * apronLightPool() * 0.6;',
      );
    applyDepthBias(shader, 1.5e-6);
  };
  mat.customProgramCacheKey = () => 'sfsim-runway';
  return mat;
}

/** Runway strips → one merged mesh (quad per runway incl. blast pads). */
function buildRunwayGeometry(strips) {
  const pos = [];
  const uv = [];
  const p = [];
  const g = [];
  const idx = [];
  for (const s of strips) {
    const { a, u, lengthM: L, widthM: W, elevation: h } = s;
    const n = { x: -u.z, z: u.x }; // right of travel A→B: right = (-u.z, u.x)
    const s0 = -s.ends[0].stopway;
    const s1 = L + s.ends[1].stopway;
    const hw = W / 2;
    const flags = (id) => (s.airport === 'OAK' && W < 30 ? -1 : s.airport === 'OAK' && !/^(12|30)$/.test(id) ? 0 : 1);
    const gA = packDesignator(s.ends[0].id);
    const gB = packDesignator(s.ends[1].id);
    // split along the length every ~400 m (keeps the fragment derivatives well behaved)
    const segs = Math.max(1, Math.ceil((s1 - s0) / 400));
    const base = pos.length / 3;
    for (let i = 0; i <= segs; i++) {
      const t = s0 + ((s1 - s0) * i) / segs;
      for (const side of [-1, 1]) {
        const x = a.x + u.x * t + n.x * hw * side;
        const z = a.z + u.z * t + n.z * hw * side;
        pos.push(x, h, z);
        uv.push(hw * side, t);
        p.push(L, W, s.ends[0].displaced, s.ends[1].displaced);
        g.push(gA, gB, flags(s.ends[0].id), flags(s.ends[1].id));
      }
    }
    for (let i = 0; i < segs; i++) {
      const k = base + i * 2;
      // left(-1)=k, right(+1)=k+1 ; next row k+2, k+3 — wind so the normal points up
      pushUpTri(idx, pos, k, k + 1, k + 2);
      pushUpTri(idx, pos, k + 1, k + 3, k + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setAttribute('rwyUv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('rwyP', new THREE.Float32BufferAttribute(p, 4));
  geo.setAttribute('rwyG', new THREE.Float32BufferAttribute(g, 4));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  return geo;
}

/** Push triangle (a, b, c) with its winding fixed so the face normal points up (+Y). */
function pushUpTri(idx, pos, a, b, c) {
  const ax = pos[a * 3];
  const az = pos[a * 3 + 2];
  const e1x = pos[b * 3] - ax;
  const e1z = pos[b * 3 + 2] - az;
  const e2x = pos[c * 3] - ax;
  const e2z = pos[c * 3 + 2] - az;
  if (e1z * e2x - e1x * e2z >= 0) idx.push(a, b, c);
  else idx.push(a, c, b);
}

// ------------------------------------------------------------------------------------------------
// Taxiway / apron polygons
// ------------------------------------------------------------------------------------------------
function createGroundMaterial(shared, { tex, tile, color, roughness, bias, key, variation = 0.3 }) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, commonUniforms(shared), { tGround: { value: tex } });
    worldVaryingVertex(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${SHADER_UTILS}\nuniform sampler2D tGround;`)
      .replace(
        '#include <map_fragment>',
        `{
  vec3 t = texture2D(tGround, vWorldXZ / ${tile.toFixed(2)}).rgb;
  vec4 nz = texture2D(tNoise, vWorldXZ / 700.0);
  vec4 nz2 = texture2D(tNoise, vWorldXZ / 97.0);
  diffuseColor.rgb *= t * (${(1 - variation / 2).toFixed(3)} + ${variation.toFixed(3)} * nz.r) * (0.9 + 0.2 * nz2.g);
}`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * apronLightPool();',
      );
    applyDepthBias(shader, bias);
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

/** Triangulate [outer, ...holes] flat polygons into one geometry at per-polygon height. */
function buildPolygonGeometry(items) {
  const pos = [];
  const idx = [];
  for (const { polys, height } of items) {
    for (const poly of polys) {
      const rings = poly.map((flat) => {
        const pts = [];
        for (let i = 0; i < flat.length; i += 2) pts.push(new THREE.Vector2(flat[i], flat[i + 1]));
        return pts;
      });
      const [outer, ...holes] = rings;
      const tris = THREE.ShapeUtils.triangulateShape(outer, holes);
      const base = pos.length / 3;
      for (const r of rings) for (const v of r) pos.push(v.x, height, v.y);
      for (const t of tris) pushUpTri(idx, pos, base + t[0], base + t[1], base + t[2]);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const nrm = new Float32Array(pos.length);
  for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  return geo;
}

// ------------------------------------------------------------------------------------------------
// Lines (taxiway centrelines, lead-in lines) — anti-aliased ribbons
// ------------------------------------------------------------------------------------------------
function createLineMaterial(shared) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xe0a106,
    roughness: 0.7,
    metalness: 0,
    transparent: true,
    depthWrite: false,
  });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, commonUniforms(shared));
    worldVaryingVertex(shader);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 lineUv;\nvarying vec3 vLineUv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLineUv = lineUv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${SHADER_UTILS}\nvarying vec3 vLineUv;`)
      .replace(
        '#include <map_fragment>',
        `{
  float x = vLineUv.x;
  float hw = vLineUv.z;
  float fx = max(abs(dFdx(x)) + abs(dFdy(x)), 1e-4);
  float cov = boxCov(x, fx, -hw, hw);
  diffuseColor.a *= cov * (0.8 + 0.2 * texture2D(tNoise, vWorldXZ / 23.0).b);
  if (diffuseColor.a < 0.004) discard;
}`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * apronLightPool();',
      );
    applyDepthBias(shader, 6e-6);
  };
  mat.customProgramCacheKey = () => 'sfsim-lines';
  return mat;
}

/**
 * Polylines (flat [x,z,...]) → ribbon geometry. Geometry half-width `gw` is wider than the paint
 * half-width `hw` so the analytic AA has room; the paint fades out smoothly with distance.
 */
function buildLineGeometry(lines, { hw = 0.15, gw = 0.6 } = {}) {
  const pos = [];
  const luv = [];
  const idx = [];
  for (const { flat, height } of lines) {
    const n = flat.length / 2;
    if (n < 2) continue;
    const base = pos.length / 3;
    let along = 0;
    for (let i = 0; i < n; i++) {
      const x = flat[i * 2];
      const z = flat[i * 2 + 1];
      const pi = Math.max(0, i - 1);
      const ni = Math.min(n - 1, i + 1);
      // tangents of adjacent segments
      let t0x = x - flat[pi * 2];
      let t0z = z - flat[pi * 2 + 1];
      let t1x = flat[ni * 2] - x;
      let t1z = flat[ni * 2 + 1] - z;
      const l0 = Math.hypot(t0x, t0z) || 1;
      const l1 = Math.hypot(t1x, t1z) || 1;
      t0x /= l0;
      t0z /= l0;
      t1x /= l1;
      t1z /= l1;
      if (i === 0) {
        t0x = t1x;
        t0z = t1z;
      }
      if (i === n - 1) {
        t1x = t0x;
        t1z = t0z;
      }
      let tx = t0x + t1x;
      let tz = t0z + t1z;
      const tl = Math.hypot(tx, tz) || 1;
      tx /= tl;
      tz /= tl;
      // miter normal
      const nx = -tz;
      const nz = tx;
      const cosH = Math.max(0.5, nx * -t1z + nz * t1x);
      const m = gw / cosH;
      if (i > 0) along += l0;
      pos.push(x + nx * m, height, z + nz * m, x - nx * m, height, z - nz * m);
      luv.push(m, along, hw, -m, along, hw);
      if (i > 0) {
        const k = base + (i - 1) * 2;
        pushUpTri(idx, pos, k, k + 1, k + 2);
        pushUpTri(idx, pos, k + 1, k + 3, k + 2);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const nrm = new Float32Array(pos.length);
  for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setAttribute('lineUv', new THREE.Float32BufferAttribute(luv, 3));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  return geo;
}

// ------------------------------------------------------------------------------------------------
// Holding position markings
// ------------------------------------------------------------------------------------------------
function buildHoldGeometry(holds) {
  const pos = [];
  const uv = [];
  const idx = [];
  const DEPTH = 2.44; // 128 px texture = 8 ft
  for (const { x, z, dx, dz, w, height } of holds) {
    const ax = -dz;
    const az = dx; // across
    const hw = w / 2;
    const base = pos.length / 3;
    const pts = [
      [-hw, 0],
      [hw, 0],
      [-hw, DEPTH],
      [hw, DEPTH],
    ];
    for (const [a, d] of pts) {
      pos.push(x + ax * a + dx * (d - DEPTH / 2), height, z + az * a + dz * (d - DEPTH / 2));
      uv.push(a / 1.83, d / DEPTH);
    }
    pushUpTri(idx, pos, base, base + 1, base + 2);
    pushUpTri(idx, pos, base + 1, base + 3, base + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const nrm = new Float32Array(pos.length);
  for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Build all paved meshes.
 * @param {object} p
 * @param {object[]} p.strips   RUNWAY_STRIPS
 * @param {object} p.data       AIRPORT_DATA
 * @param {object} p.shared     { noise, asphalt, asphalt2, concrete, glyphs, hold, pool:{uniform, rect}, night:{value} }
 * @param {{x:number,z:number,heading:number,height:number}[]} p.leadIns  gate lead-in lines
 */
export function buildPavement({ strips, data, shared, leadIns = [] }) {
  const group = new THREE.Group();
  group.name = 'airport-pavement';

  const runway = new THREE.Mesh(buildRunwayGeometry(strips), createRunwayMaterial(shared));
  runway.name = 'runways';
  runway.receiveShadow = true;

  const taxiItems = [];
  const apronItems = [];
  const lineItems = [];
  const holdItems = [];
  for (const ap of Object.values(data)) {
    taxiItems.push({ polys: ap.taxiways, height: ap.elevation });
    apronItems.push({ polys: ap.aprons, height: ap.elevation });
    for (const l of ap.taxiLines) lineItems.push({ flat: l, height: ap.elevation + 0.02 });
    for (const h of ap.holds) holdItems.push({ ...h, height: ap.elevation + 0.02 });
  }
  for (const l of leadIns) lineItems.push(l);

  const taxi = new THREE.Mesh(
    buildPolygonGeometry(taxiItems),
    createGroundMaterial(shared, { tex: shared.asphalt2, tile: 14, color: 0x9a9a98, roughness: 0.93, bias: 1e-6, key: 'sfsim-taxi' }),
  );
  taxi.name = 'taxiways';
  taxi.receiveShadow = true;

  const apron = new THREE.Mesh(
    buildPolygonGeometry(apronItems),
    createGroundMaterial(shared, { tex: shared.concrete, tile: 15, color: 0xb4b2ac, roughness: 0.88, bias: 1e-6, key: 'sfsim-apron', variation: 0.22 }),
  );
  apron.name = 'aprons';
  apron.receiveShadow = true;

  const lines = new THREE.Mesh(buildLineGeometry(lineItems), createLineMaterial(shared));
  lines.name = 'taxi-lines';
  lines.renderOrder = 1;
  lines.receiveShadow = true;

  const holdMat = new THREE.MeshStandardMaterial({ map: shared.hold, roughness: 0.75, metalness: 0 });
  holdMat.onBeforeCompile = (shader) => applyDepthBias(shader, 6e-6);
  holdMat.customProgramCacheKey = () => 'sfsim-hold';
  const holds = new THREE.Mesh(buildHoldGeometry(holdItems), holdMat);
  holds.name = 'hold-short';
  holds.receiveShadow = true;

  group.add(runway, taxi, apron, lines, holds);
  return group;
}
