// Cumulus / stratocumulus layer at 1200–2500 m: ONE instanced draw call of camera-facing "puff"
// impostors, eroded by noise for fluffy edges. A cumulus is a BODY of big low puffs over its footprint
// plus smaller TOWERS heaped toward the middle; every puff is cut at the cloud's flat base by an exact
// per-pixel ray test (flat bottoms from the side, a seamless base from below, nothing hanging under
// it). Each CLOUD is shaded as one mass: every puff takes its normal from where the pixel's view ray
// meets the cloud's enclosing ellipsoid (+ a little of its own bulge), lit with wrap diffuse, height
// self-shadowing, multiple scattering and a cloud-scale silver lining — so overlapping puffs never show
// ball outlines. Puffs are generated per 2 km cell in AIR-MASS coordinates (they drift with the wind),
// sorted back to front when the camera moves, and clouds grow / shrink as a whole when settings.clouds
// changes. Inside a cloud the env fog gets an in-cloud term (whiteout).
// The layer installs a cloud-aware transparent sort on the renderer (see transparentSort below).
import * as THREE from 'three';
import { hash2 } from './noise.js';

const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
const CELL = 2000;
const MAX_PUFFS = 7000;
/** Squared quad radius of the dense puff core written by the cloud-core depth pass. */
const CORE_R2 = 0.33;
const RADIUS_BY_QUALITY = { low: 16000, medium: 22000, high: 28000 };
export const CLOUD_BASE = 1200;
export const CLOUD_TOP = 2500;

// scratch for the nearest-first cell order (key = floor(distance) * 8192 + cell index)
let cellKeys = new Float64Array(2048);

/**
 * Generates the puffs of every cloud cell within `radius` of (ax, az) (air-mass coordinates),
 * NEAREST CELLS FIRST: when the MAX_PUFFS budget runs out (high coverage, high quality) the far edge
 * of the field is what gets dropped, all around — `reach` says how far the field is complete (the
 * shader fades the clouds out before it).
 * Pure function (exported for tests).
 * @returns {{count:number, reach:number, pos:Float32Array, data:Float32Array, cloud:Float32Array, shape:Float32Array}}
 *   pos xyz, data = radius, seed, heightFrac, rank; cloud = centre xyz of the ellipsoid ENCLOSING the
 *   puff's cloud (a bit below mid-height) + the cloud's flat base y; shape = that ellipsoid's
 *   horizontal and vertical semi-axes (per-pixel cloud-scale shading)
 */
export function generatePuffs(ax, az, radius, maxRank, out = null) {
  const pos = out?.pos ?? new Float32Array(MAX_PUFFS * 3);
  const data = out?.data ?? new Float32Array(MAX_PUFFS * 4);
  const cloud = out?.cloud ?? new Float32Array(MAX_PUFFS * 4);
  const shape = out?.shape ?? new Float32Array(MAX_PUFFS * 2);
  let n = 0;
  let reach = radius;
  const i0 = Math.floor((ax - radius) / CELL);
  const i1 = Math.floor((ax + radius) / CELL);
  const j0 = Math.floor((az - radius) / CELL);
  const j1 = Math.floor((az + radius) / CELL);
  const GW = i1 - i0 + 1;
  const cells = GW * (j1 - j0 + 1);
  if (cellKeys.length < cells) cellKeys = new Float64Array(cells * 2);
  let m = 0;
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const d = Math.hypot((i + 0.5) * CELL - ax, (j + 0.5) * CELL - az);
      if (d > radius + CELL) continue;
      cellKeys[m++] = Math.floor(d) * 8192 + (j - j0) * GW + (i - i0);
    }
  }
  const order = cellKeys.subarray(0, m);
  order.sort();
  for (let c = 0; c < m; c++) {
    const key = order[c];
    const idx = key % 8192;
    const i = i0 + (idx % GW);
    const j = j0 + Math.floor(idx / GW);
    {
      const rank = hash2(i, j, 101);
      if (rank > maxRank) continue;
      const cx = (i + 0.2 + 0.6 * hash2(i, j, 102)) * CELL;
      const cz = (j + 0.2 + 0.6 * hash2(i, j, 103)) * CELL;
      if (Math.hypot(cx - ax, cz - az) > radius + 600) continue;
      const hs = hash2(i, j, 104);
      // more stratocumulus (flat, wide) as the sky fills up
      const strato = hash2(i, j, 105) < 0.18 + 0.55 * maxRank;
      const size = 0.75 + 0.6 * hash2(i, j, 106) + 0.35 * Math.min(1, maxRank);
      const base = strato ? 1450 + 450 * hs : CLOUD_BASE + 250 * hs;
      let W;
      let H;
      let nBody;
      let puffs;
      if (strato) {
        // a flat, wide clump of the stratocumulus layer: dense enough to read as one sheet with a few
        // gaps (a sparse spread of puffs reads as scattered cotton balls)
        W = (600 + 450 * hash2(i, j, 107)) * size;
        H = 160 + 140 * hs;
        nBody = puffs = Math.round(14 + 10 * hash2(i, j, 109) * size);
      } else {
        // fair-weather cumulus: wider than tall (humilis) up to about as tall as wide (mediocris).
        // A BODY of big, low puffs fills the footprint (one continuous mass with a flat base: no loose
        // balls), smaller TOWERS heap up toward the middle (the cauliflower dome).
        W = (430 + 450 * hash2(i, j, 107)) * size;
        H = Math.min(CLOUD_TOP - base - 300, W * (0.45 + 0.75 * hash2(i, j, 108)));
        nBody = Math.round(5 + 4 * hash2(i, j, 109) * size);
        puffs = nBody + Math.round(4 + 7 * hash2(i, j, 111) * size);
      }
      if (n + puffs > MAX_PUFFS) {
        // budget exhausted: everything nearer than this cell (minus a cloud's extent) is complete
        reach = Math.max(CELL, Math.floor(key / 8192) - CELL);
        break;
      }
      const n0 = n;
      let ext = 0; // horizontal extent of the puffs around the cloud centre
      let yTop = base;
      const sx = strato ? 1.0 : 0.85 + 0.3 * hash2(i, j, 110);
      for (let k = 0; k < puffs; k++) {
        const a = hash2(i * 31 + k, j, 201) * Math.PI * 2;
        const u = hash2(i, j * 31 + k, 202);
        const v = hash2(k, i - j, 203);
        const w = hash2(k, i * j, 204);
        let rr;
        let hf;
        let rad;
        if (strato) {
          // (one low puff in the middle: no hole under the core)
          rr = k === 0 ? 0.05 * u : Math.sqrt(u);
          hf = hash2(k, i + j, 203) * (k === 0 ? 0.15 : 0.8);
          rad = (210 + 150 * w) * Math.min(size, 1.25) * (1 - 0.25 * rr);
        } else if (k < nBody) {
          // body: one big puff in the middle + a ring over the footprint, all centred low (seen from
          // below the base is one continuous sheet, no holes)
          rr = k === 0 ? 0.05 * u : 0.3 + 0.58 * Math.sqrt(u);
          hf = 0.1 * v * (1 - rr * rr);
          rad = Math.min(560, W * (k === 0 ? 0.58 : 0.4 + 0.16 * w) * (1 - 0.3 * rr));
        } else {
          // towers: toward the middle, higher there, smaller as they rise
          rr = 0.62 * Math.sqrt(u);
          hf = Math.pow(1 - rr * rr, 0.8) * (0.3 + 0.7 * Math.sqrt(v));
          rad = Math.min(420, W * (0.27 + 0.14 * w) * (1 - 0.3 * hf));
        }
        const px = cx + Math.cos(a) * rr * W * sx;
        const pz = cz + Math.sin(a) * rr * W;
        const py = base + rad * (strato || k >= nBody ? 0.32 : 0.42) + hf * H;
        pos[3 * n] = px;
        pos[3 * n + 1] = py;
        pos[3 * n + 2] = pz;
        ext = Math.max(ext, Math.hypot(px - cx, pz - cz) + rad * 0.85);
        yTop = Math.max(yTop, py + rad * 0.85);
        data[4 * n] = rad;
        data[4 * n + 1] = hash2(k, i, j + 205);
        data[4 * n + 2] = hf;
        data[4 * n + 3] = rank;
        n++;
      }
      // cloud-scale shading volume: an ellipsoid ENCLOSING the puffs (flat base at `base`); the
      // shader shades every puff of the cloud from the point where the view ray meets it, so the
      // cloud reads as one continuous mass
      const h = yTop - base;
      for (let m = n0; m < n; m++) {
        cloud[4 * m] = cx;
        cloud[4 * m + 1] = base + h * 0.42;
        cloud[4 * m + 2] = cz;
        cloud[4 * m + 3] = base;
        shape[2 * m] = ext;
        shape[2 * m + 1] = Math.max(h * 0.58, 150);
      }
    }
  }
  return { count: n, reach, pos, data, cloud, shape };
}

export function createClouds(ctx, shared) {
  const { scene, settings } = ctx;
  const geo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(2, 2);
  geo.index = quad.index;
  geo.setAttribute('position', quad.getAttribute('position'));
  const iPos = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PUFFS * 3), 3);
  const iData = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PUFFS * 4), 4);
  const iCloud = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PUFFS * 4), 4);
  const iShape = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PUFFS * 2), 2);
  for (const a of [iPos, iData, iCloud, iShape]) a.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('iPos', iPos);
  geo.setAttribute('iData', iData);
  geo.setAttribute('iCloud', iCloud);
  geo.setAttribute('iShape', iShape);
  geo.instanceCount = 0;

  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    ...shared.fogUniforms,
    uWind: { value: new THREE.Vector3() },
    uCoverage: { value: settings.clouds ?? 0.35 },
    uFar: { value: RADIUS_BY_QUALITY.high },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunColor: { value: new THREE.Vector3(1, 1, 1) },
    uAmbTop: { value: new THREE.Vector3(0.3, 0.35, 0.45) },
    uAmbBottom: { value: new THREE.Vector3(0.12, 0.12, 0.13) },
    uMs: { value: 0.3 },
    uMsColor: { value: new THREE.Vector3(1, 1, 1) },
    uMsShade: { value: 0.45 },
    uSilver: { value: 1 },
    uNoise: { value: shared.noiseTexture },
  };
  const material = new THREE.ShaderMaterial({
    name: 'env-clouds',
    uniforms,
    // the puffs must not be darkened by the shadow map of their own layer
    defines: { ENV_FOG_NO_CLOUD_SHADOW: '' },
    fog: true,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      #include <logdepthbuf_pars_vertex>
      attribute vec3 iPos;
      attribute vec4 iData;
      attribute vec4 iCloud;
      attribute vec2 iShape;
      uniform vec3 uWind;
      uniform float uCoverage;
      uniform float uFar;
      varying vec2 vUv;
      varying vec4 vData;
      varying float vAlpha;
      varying vec3 vWorld;
      varying vec3 vCloudC;
      varying vec2 vShape;
      varying vec4 vCentre;
      varying float vBase;
      void main() {
        float vis = clamp((uCoverage - iData.w) / 0.06, 0.0, 1.0);
        // a cloud (dis)appearing with the coverage grows / shrinks AS A WHOLE, like a developing
        // cumulus: a small flat cloud that widens and heaps up into the full one (never a set of loose
        // shrunken balls). Same transform on the CPU (insideCloud).
        float gw = mix(0.6, 1.0, vis);
        float gh = mix(0.4, 1.0, vis);
        vBase = iCloud.w;
        vec3 c = vec3(iCloud.x + (iPos.x - iCloud.x) * gw, vBase + (iPos.y - vBase) * gh, iCloud.z + (iPos.z - iCloud.z) * gw) + uWind;
        vCloudC = vec3(iCloud.x, vBase + (iCloud.y - vBase) * gh, iCloud.z) + uWind;
        vShape = iShape * vec2(gw, gh);
        float dist = distance(cameraPosition, c);
        // far away the puffs of one cloud swell a little and merge into one mass (no strings of beads
        // on the horizon); near they keep their cauliflower size
        float rad = iData.x * mix(0.55, 1.0, vis) * mix(1.0, 1.3, smoothstep(5000.0, 20000.0, dist));
        float far = 1.0 - smoothstep(uFar * 0.72, uFar, dist);
        float near = smoothstep(rad * 0.45, rad * 1.25, dist);
        // growing clouds: the size follows vis, the opacity ramps quickly (no ghostly half-clouds)
        vAlpha = smoothstep(0.0, 0.08, vis) * far * near;
        vUv = position.xy;
        vData = iData;
        vec4 mvPosition = viewMatrix * vec4(c, 1.0);
        mvPosition.xy += position.xy * rad * 1.12;
        vWorld = c + (vec4(position.xy * rad * 1.12, 0.0, 0.0) * viewMatrix).xyz;
        vCentre = vec4(c, rad);
        gl_Position = projectionMatrix * mvPosition;
        if (vAlpha < 0.003) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        #include <logdepthbuf_vertex>
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      #include <logdepthbuf_pars_fragment>
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uAmbTop;
      uniform vec3 uAmbBottom;
      uniform float uMs;
      uniform float uSilver;
      uniform vec3 uMsColor;
      uniform float uMsShade;
      uniform vec3 uWind;
      uniform sampler2D uNoise;
      varying vec2 vUv;
      varying vec4 vData;
      varying float vAlpha;
      varying vec3 vWorld;
      varying vec3 vCloudC;
      varying vec2 vShape;
      varying vec4 vCentre;
      varying float vBase;
      void main() {
        #include <logdepthbuf_fragment>
        float r2c = dot(vUv, vUv);
        if (r2c > 1.0) discard;
        float seed = vData.y;
        // fluffy erosion: two noise scales, rotated per puff
        float ca = cos(seed * 6.2832), sa = sin(seed * 6.2832);
        vec2 q = mat2(ca, -sa, sa, ca) * vUv;
        float n1 = texture(uNoise, q * 0.32 + seed * 7.13).g;
        float n2 = texture(uNoise, q * 0.9 + seed * 3.71).b;
        float nz = n1 * 0.7 + n2 * 0.3;
        // lumpy, non-circular silhouette: the radial falloff itself is warped by a low-frequency noise
        float lump = texture(uNoise, q * 0.16 + seed * 5.3).a;
        float r2 = r2c * (0.8 + 0.55 * lump);
        float dens = clamp((1.0 - r2) * 2.4 - (1.0 - nz) * 1.7, 0.0, 1.0);
        float alpha = dens * vAlpha;
        if (alpha < 0.004) discard;
        vec3 V0 = normalize(vWorld - cameraPosition);
        // shading normal: mostly the CLOUD's normal (one coherent mass), a little of the puff sphere
        vec3 nV = vec3(vUv * (0.75 + 0.5 * nz), sqrt(max(1.0 - r2c, 0.0)));
        vec3 nP = normalize((vec4(nV, 0.0) * viewMatrix).xyz);
        vec3 V = V0;
        vec3 sp = vCentre.xyz + nP * vCentre.w;
        // Flat cumulus base, from EVERY angle: take the stretch of this pixel's view ray inside the
        // puff's sphere (its closest approach at the fluffy rim, where the ray misses the sphere).
        // Only the part above the cloud's base exists: when all of it lies below the base the pixel
        // shows nothing (from below this trims the puffs that would hang under the base, from the
        // side it cuts the flat bottom); when the ray enters through the base plane (seen from
        // below) the pixel shows the flat base.
        float rS = vCentre.w * 0.9;
        vec3 oc = cameraPosition - vCentre.xyz;
        float ob = dot(oc, V0);
        float sq = sqrt(max(ob * ob - dot(oc, oc) + rS * rS, 0.0));
        float tIn = max(-ob - sq, 0.0);
        float yIn = cameraPosition.y + V0.y * tIn;
        float yHi = max(yIn, cameraPosition.y + V0.y * max(-ob + sq, 0.0));
        alpha *= smoothstep(-0.03, 0.08, (yHi - vBase) / vCentre.w + (nz - 0.55) * 0.12);
        if (alpha < 0.004) discard;
        // darker toward (and on) the base: the light there came through the whole cloud
        float baseShade = smoothstep(-0.3, 0.05, (vBase - yIn) / vCentre.w);
        // the base seen from below: thinner (lighter) toward the cloud's edge, darker under its core,
        // with soft turbulent mottling (all evaluated where the ray crosses the base plane, so every
        // puff of the cloud agrees: one seamless base)
        // (sampled outside any branch: the noise is mip-mapped)
        vec3 pb = cameraPosition + V0 * ((vBase - cameraPosition.y) / max(V0.y, 0.02));
        vec2 dq = (pb.xz - vCloudC.xz) / max(vShape.x, 1.0);
        float core = clamp(1.0 - dot(dq, dq), 0.0, 1.0);
        float mott = texture(uNoise, (pb.xz - uWind.xz) * (1.0 / 1700.0)).a;
        float under = step(cameraPosition.y, vBase) * smoothstep(0.02, 0.08, V0.y);
        float baseTex = mix(1.0, mix(1.25, 0.8, sqrt(core)) * (0.82 + 0.36 * mott), under);
        // Cloud-scale shading point: where THIS PIXEL's view ray meets the cloud's ellipsoid (its
        // closest approach when the ray misses it). It is the same for every puff of the cloud at this
        // pixel, so overlapping puffs shade as one continuous mass: no ball outlines inside a cloud.
        // (Camera inside the ellipsoid: the puff's own sphere point.)
        vec3 er = vec3(vShape.x, vShape.y, vShape.x);
        vec3 eo = (cameraPosition - vCloudC) / er;
        vec3 ed = V0 / er;
        float ea = dot(ed, ed);
        float eb = dot(eo, ed);
        float ec = dot(eo, eo) - 1.0;
        vec3 pE;
        if (ec > 0.0) {
          float disc = eb * eb - ea * ec;
          float te = disc > 0.0 ? (-eb - sqrt(disc)) / ea : -eb / ea;
          pE = eo + ed * max(te, 0.0);
          pE /= max(length(pE), 1e-3);
        } else {
          pE = (sp - vCloudC) / er;
        }
        // + a quarter of the puff's own position in the cloud (its bulge): cauliflower relief
        vec3 pS = (sp - vCloudC) / er;
        vec3 cloudN = normalize(vec3(pE.x, pE.y + 0.15, pE.z) + 0.25 * normalize(vec3(pS.x, pS.y + 0.15, pS.z)));
        // (inside: puffs on the far side are seen through the cloud — shade them like its front)
        vec3 cn = cloudN - V * (1.6 * max(dot(cloudN, V), 0.0));
        vec3 n = normalize(normalize(cn) + nP * 0.1);
        float ndl = dot(n, uSunDir);
        float wrap = clamp(ndl * 0.5 + 0.5, 0.0, 1.0);
        wrap *= wrap;
        // the flat base faces DOWN: direct sunlight reaches it only from below the horizon (the red,
        // under-lit clouds just after sunset), never as a soft wrap of a low sun (no sun-tinted,
        // wine-coloured bases at golden hour)
        wrap = mix(wrap, clamp(ndl, 0.0, 1.0), baseShade);
        // self shadowing: low in the cloud is darker (beer-powder-ish), never black
        // per-pixel height in the cloud (continuous across puffs)
        float yE = vCloudC.y + pE.y * er.y;
        float hf = clamp((yE - vBase) / (vShape.y * 1.25 + 120.0), 0.0, 1.0);
        float shade = mix(0.45, 1.0, clamp(hf * 0.7 + (cloudN.y * 0.5 + 0.5) * 0.35, 0.0, 1.0));
        // cauliflower detail: crevices (low noise) a little darker
        shade *= 0.82 + 0.3 * nz;
        float cosA = dot(V, uSunDir);
        float g = 0.65;
        float hg = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * cosA, 1.5) * 0.08;
        // silver lining only where the CLOUD is thin: its silhouette (cloud normal across the view).
        // Cloud-scale only (no per-puff edge term): per-puff rims read as rings / cotton balls.
        // (not along the flat base: a glowing line under every cloud reads as a neon outline)
        float sil = 1.0 - abs(dot(cloudN, V));
        float silver = hg * sil * sil * sil * 2.0 * uSilver * smoothstep(-0.6, 0.15, cloudN.y);
        // multiple scattering: light diffuses through the cloud (keeps backlit clouds grey, not
        // black), but far less of it reaches the side turned away from the sun — there the sky light
        // dominates. At a low sun it is also paler than the direct, reddened sunlight (uMsColor): the
        // shaded sides read blue-grey at golden hour, not sun-tinted taupe.
        float ms = uMs * mix(uMsShade, 1.0, clamp(ndl * 0.5 + 0.5, 0.0, 1.0));
        float baseK = mix(1.0, 0.45 * baseTex, baseShade);
        vec3 amb = mix(uAmbBottom, uAmbTop, clamp(n.y * 0.5 + 0.5, 0.0, 1.0));
        vec3 col = uSunColor * (wrap * shade * baseK + silver) + uMsColor * (ms * shade * baseK)
          + amb * (mix(0.7, 1.0, shade) * mix(1.0, baseTex, baseShade));
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #ifdef ENV_FOG_PARS
        #include <fog_fragment>
        #endif
      }`,
  });
  // Cloud-shadow map (air-mass coordinates), rasterized ONCE per puff generation for every generated
  // puff: R = shadow coverage with all of them present, G = the lowest cloud rank covering the texel.
  // The shader thresholds G by the live coverage exactly like the puffs fade in (vis ramp), so a
  // coverage change needs no re-rasterization. The rasterization itself is time-sliced over a few
  // frames (back buffers; the previous map stays bound until the new one is complete).
  const SH = 512;
  const shadowData = new Uint8Array(SH * SH * 2);
  const shadowAcc = new Float32Array(SH * SH);
  const shadowBlur = new Float32Array(SH * SH);
  const shadowRank = new Uint8Array(SH * SH);
  const shadowTexture = new THREE.DataTexture(shadowData, SH, SH, THREE.RGFormat, THREE.UnsignedByteType);
  shadowTexture.minFilter = shadowTexture.magFilter = THREE.LinearFilter;
  shadowTexture.wrapS = shadowTexture.wrapT = THREE.ClampToEdgeWrapping;
  shadowTexture.generateMipmaps = false;
  shadowTexture.colorSpace = THREE.NoColorSpace;
  shadowTexture.name = 'env-cloud-shadows';
  const shadowRect = new THREE.Vector4(0, 0, 0, 0);
  /** Rasterization job: a snapshot of the puffs (x, z, radius, rank) + progress. */
  const job = { active: false, phase: 0, i: 0, n: 0, x0: 0, z0: 0, size: 1, puffs: new Float32Array(MAX_PUFFS * 4) };
  /** Max main-thread time (ms) the shadow rasterization may take per frame (manual mode: unlimited). */
  const JOB_BUDGET_MS = ctx.manual ? Infinity : 1.5;

  function startShadowJob(ax, az, radius) {
    job.active = true;
    job.phase = 0;
    job.i = 0;
    job.size = radius * 2;
    job.x0 = ax - radius;
    job.z0 = az - radius;
    const P = src.pos;
    const D = src.data;
    const J = job.puffs;
    for (let i = 0; i < count; i++) {
      J[4 * i] = P[3 * i];
      J[4 * i + 1] = P[3 * i + 2];
      J[4 * i + 2] = D[4 * i];
      J[4 * i + 3] = D[4 * i + 3];
    }
    job.n = count;
    shadowAcc.fill(0);
    shadowRank.fill(255);
  }

  /** Splats puffs [job.i, end) into shadowAcc (optical-depth-like) and shadowRank (min rank). */
  function splat(end) {
    const px = job.size / SH;
    const J = job.puffs;
    for (; job.i < end; job.i++) {
      const i = job.i;
      const rp = (J[4 * i + 2] * 0.85) / px;
      const rank = Math.round(Math.min(1, Math.max(0, J[4 * i + 3])) * 255);
      const cx = (J[4 * i] - job.x0) / px;
      const cz = (J[4 * i + 1] - job.z0) / px;
      // the rank footprint covers the blur halo too (5-tap blur = 2 texels per pass)
      const rg = rp * 1.25 + 2.5;
      const i0 = Math.max(0, Math.floor(cx - rg));
      const i1 = Math.min(SH - 1, Math.ceil(cx + rg));
      const j0 = Math.max(0, Math.floor(cz - rg));
      const j1 = Math.min(SH - 1, Math.ceil(cz + rg));
      const inv = 1 / rp;
      const rg2 = rg * rg;
      for (let j = j0; j <= j1; j++) {
        const dz = j + 0.5 - cz;
        for (let k = i0; k <= i1; k++) {
          const dx = k + 0.5 - cx;
          const d2 = dx * dx + dz * dz;
          if (d2 > rg2) continue;
          const idx = j * SH + k;
          if (rank < shadowRank[idx]) shadowRank[idx] = rank;
          const q = 1 - d2 * inv * inv;
          if (q > 0) shadowAcc[idx] += q * q * 0.9;
        }
      }
    }
  }

  /** One separable 5-tap blur pass (~250 m) over rows [j0, j1): pass 0 horizontal acc->blur, 1 vertical blur->acc. */
  function blurRows(pass, j0, j1) {
    const from = pass === 0 ? shadowAcc : shadowBlur;
    const to = pass === 0 ? shadowBlur : shadowAcc;
    const step = pass === 0 ? 1 : SH;
    for (let j = j0; j < j1; j++) {
      for (let i = 0; i < SH; i++) {
        const k = j * SH + i;
        const c = pass === 0 ? i : j;
        let acc = from[k] * 0.36;
        acc += (c > 0 ? from[k - step] : from[k]) * 0.24 + (c < SH - 1 ? from[k + step] : from[k]) * 0.24;
        acc += (c > 1 ? from[k - 2 * step] : from[k]) * 0.08 + (c < SH - 2 ? from[k + 2 * step] : from[k]) * 0.08;
        to[k] = acc;
      }
    }
  }

  /** Advances the rasterization job within `budget` ms; uploads the finished map. */
  function stepShadowJob(budget) {
    if (!job.active) return;
    const t0 = performance.now();
    do {
      if (job.phase === 0) {
        splat(Math.min(job.n, job.i + 400));
        if (job.i >= job.n) {
          job.phase = 1;
          job.i = 0;
        }
      } else if (job.phase === 1 || job.phase === 2) {
        const j1 = Math.min(SH, job.i + 64);
        blurRows(job.phase - 1, job.i, j1);
        job.i = j1;
        if (job.i >= SH) {
          job.phase++;
          job.i = 0;
        }
      } else if (job.phase === 3) {
        const k1 = Math.min(SH * SH, job.i + SH * 64);
        for (let k = job.i; k < k1; k++) {
          shadowData[2 * k] = Math.round((1 - Math.exp(-shadowAcc[k] * 1.6)) * 255);
          shadowData[2 * k + 1] = shadowRank[k];
        }
        job.i = k1;
        if (job.i >= SH * SH) {
          shadowTexture.needsUpdate = true;
          shadowRect.set(job.x0, job.z0, 1 / job.size, 1 / job.size);
          job.active = false;
        }
      }
    } while (job.active && performance.now() - t0 < budget);
  }

  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'env-clouds';
  mesh.frustumCulled = false;
  // transparent ordering fallback (if someone replaces the sort below): below the layer the clouds
  // are behind every other transparent object -> drawn first; above it they cover the ground ones
  mesh.renderOrder = -5;
  scene.add(mesh);

  // Cloud CORES: a depth-only pass of the dense middle of every puff (same instances, same placement,
  // the flat-base cut, no noise, no lighting: cheap), drawn right AFTER the clouds. Every transparent
  // object drawn after the clouds is then depth-tested against them: whatever lies behind a dense
  // cloud is hidden even when one batch spans both sides of the layer (AI lights from the runway up
  // to 3.6 km) or an object was put on the wrong side. (Only its soft edges are not attenuated.)
  const coreMaterial = new THREE.ShaderMaterial({
    name: 'env-cloud-cores',
    uniforms: { uWind: uniforms.uWind, uCoverage: uniforms.uCoverage, uFar: uniforms.uFar },
    defines: { ENV_CLOUD_CORES: '' },
    transparent: true,
    colorWrite: false,
    depthWrite: true,
    vertexShader: material.vertexShader,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec2 vUv;
      varying float vAlpha;
      varying vec3 vWorld;
      varying vec4 vCentre;
      varying float vBase;
      void main() {
        // the dense middle of a fully grown, opaque-enough puff only
        if (dot(vUv, vUv) > ${CORE_R2.toFixed(3)} || vAlpha < 0.6) discard;
        // flat base: the part of the view ray inside the puff must reach above the cloud's base
        vec3 V0 = normalize(vWorld - cameraPosition);
        vec3 oc = cameraPosition - vCentre.xyz;
        float ob = dot(oc, V0);
        float rS = vCentre.w * 0.9;
        float sq = sqrt(max(ob * ob - dot(oc, oc) + rS * rS, 0.0));
        float yHi = max(cameraPosition.y + V0.y * max(-ob - sq, 0.0), cameraPosition.y + V0.y * max(-ob + sq, 0.0));
        if ((yHi - vBase) / vCentre.w < 0.12) discard;
        #include <logdepthbuf_fragment>
        gl_FragColor = vec4(0.0);
      }`,
  });
  const coreMesh = new THREE.Mesh(geo, coreMaterial);
  coreMesh.name = 'env-cloud-cores';
  coreMesh.frustumCulled = false;
  coreMesh.renderOrder = mesh.renderOrder + 0.5;
  scene.add(coreMesh);

  // Transparent sort. three orders transparent objects by renderOrder, then by depth — neither works
  // for ONE object spanning kilometres of sky: a fixed order draws the clouds over the aircraft's
  // canopy / lights / contrail when above the layer, or ground lights, wakes and shadows over the
  // clouds. So env installs three's default order with one extra primary key: the SIDE of the cloud
  // layer an object is on — behind (drawn first: farther than NEAR_M and across the layer's mid-plane
  // from the camera), the clouds, their cores (depth only), in front (everything else, depth-tested
  // against the cores). Below the layer (most of the time) nearly everything is "in front", so other
  // systems' relative order is unchanged.
  //
  // SORT HINTS other systems may put on their transparent objects (object.userData):
  //   envCloudSide  'near'  always in front of the clouds (camera-attached things, the player's effects)
  //                 'sky'   at infinity, always behind them (env's stars and moon; also `envSky: true`)
  //                 'below' / 'above'  entirely below / above the layer (1200–2500 m)
  //                 'mixed' spans the layer (one batch of lights from the ground up to 4 km): drawn
  //                         after the clouds, hidden behind their dense cores by the depth test
  //   envSortPoint  {x, y, z} representative WORLD point for the side test — for world-space batches
  //                 whose mesh sits at the origin (its matrixWorld says nothing about where they are)
  // Without hints an object is placed by its matrixWorld translation, except the player aircraft's
  // world-space effect pools (contrails, vapour, smoke: ctx.aircraftVisual.effects.group), which live
  // around the aircraft (ctx.aircraftVisual.holder), and the few batches listed in KNOWN_SIDES.
  const NEAR_M = 600;
  const MID = (CLOUD_BASE + CLOUD_TOP) / 2;
  const SIDE = { behind: 0, clouds: 1, cores: 1.5, front: 2 };
  /** World-space batches of other systems whose extent env knows (until their owners tag them). */
  const KNOWN_SIDES = { 'ambient-lights': 'mixed' };
  const sortCam = new THREE.Vector3(); // camera of the current render (scene.onBeforeRender), else of update()
  let fxGroup = null; // ctx.aircraftVisual.effects.group (refreshed every update)
  let fxHolder = null;
  const sideOf = (o) => {
    if (o === mesh) return SIDE.clouds;
    if (o === coreMesh) return SIDE.cores;
    const ud = o.userData;
    const hint = ud.envCloudSide ?? (ud.envSky === true ? 'sky' : KNOWN_SIDES[o.name]);
    const camBelow = sortCam.y < MID;
    if (hint !== undefined) {
      if (hint === 'near' || hint === 'mixed') return SIDE.front;
      if (hint === 'sky') return SIDE.behind;
      if (hint === 'below') return camBelow ? SIDE.front : SIDE.behind;
      if (hint === 'above') return camBelow ? SIDE.behind : SIDE.front;
    }
    let x;
    let y;
    let z;
    const sp = ud.envSortPoint;
    if (sp) {
      x = sp.x;
      y = sp.y;
      z = sp.z;
    } else {
      const p = o.parent;
      const fx = fxGroup !== null && fxHolder !== null && (p === fxGroup || (p !== null && p.parent === fxGroup));
      const e = (fx ? fxHolder : o).matrixWorld.elements;
      x = e[12];
      y = e[13];
      z = e[14];
    }
    const dx = x - sortCam.x;
    const dy = y - sortCam.y;
    const dz = z - sortCam.z;
    if (dx * dx + dy * dy + dz * dz < NEAR_M * NEAR_M) return SIDE.front;
    return (y < MID) === camBelow ? SIDE.front : SIDE.behind;
  };
  function transparentSort(a, b) {
    if (a.groupOrder !== b.groupOrder) return a.groupOrder - b.groupOrder;
    if (mesh.visible && mesh.parent) {
      const sa = sideOf(a.object);
      const sb = sideOf(b.object);
      if (sa !== sb) return sa - sb;
    }
    if (a.renderOrder !== b.renderOrder) return a.renderOrder - b.renderOrder;
    if (a.z !== b.z) return b.z - a.z;
    return a.id - b.id;
  }
  ctx.renderer?.setTransparentSort?.(transparentSort);
  // the camera of THIS render (the camera system moves it after env's update)
  const prevSceneBefore = scene.onBeforeRender;
  const sceneBefore = function (renderer, s, camera, target) {
    if (camera?.matrixWorld) sortCam.setFromMatrixPosition(camera.matrixWorld);
    prevSceneBefore?.call(this, renderer, s, camera, target);
  };
  scene.onBeforeRender = sceneBefore;

  // CPU copies (unsorted) + scratch for sorting
  const src = {
    pos: new Float32Array(MAX_PUFFS * 3),
    data: new Float32Array(MAX_PUFFS * 4),
    cloud: new Float32Array(MAX_PUFFS * 4),
    shape: new Float32Array(MAX_PUFFS * 2),
  };
  let count = 0;
  // back-to-front sort keys: (quantized far-ness) * 8192 + index, sorted NUMERICALLY by the native
  // typed-array sort (no comparator callback: ~10x faster than sort((a, b) => ...))
  const sortKeys = new Float64Array(MAX_PUFFS);
  const genAt = new THREE.Vector2(1e12, 1e12);
  let genRank = -1;
  let genRadius = 0;
  const lastSort = new THREE.Vector3(1e12, 0, 0);
  const wind = new THREE.Vector3();
  const cam = new THREE.Vector3();
  let coverage = settings.clouds ?? 0.35;
  let target = coverage;
  let insideFactor = 0;

  function regenerate(ax, az) {
    const radius = RADIUS_BY_QUALITY[settings.quality] ?? RADIUS_BY_QUALITY.high;
    const maxRank = Math.min(1, Math.max(coverage, target) + 0.07);
    const r = generatePuffs(ax, az, radius, target <= 0.001 && coverage <= 0.001 ? -1 : maxRank, src);
    count = r.count;
    genAt.set(ax, az);
    genRank = maxRank;
    genRadius = radius;
    // (re-)generation happens every ~1.5 km: the field is complete out to r.reach from here
    uniforms.uFar.value = Math.max(4000, r.reach - CELL * 0.75);
    lastSort.set(1e12, 0, 0);
    startShadowJob(ax, az, radius);
  }

  function sortAndUpload() {
    const ox = cam.x - wind.x;
    const oy = cam.y;
    const oz = cam.z - wind.z;
    const P = src.pos;
    for (let i = 0; i < count; i++) {
      const dx = P[3 * i] - ox;
      const dy = P[3 * i + 1] - oy;
      const dz = P[3 * i + 2] - oz;
      // farthest first: key ascends as the distance (0.5 m steps, < 200 km) falls
      const q = Math.min(400000, Math.floor(Math.sqrt(dx * dx + dy * dy + dz * dz) * 2));
      sortKeys[i] = (400000 - q) * 8192 + i;
    }
    const keys = sortKeys.subarray(0, count);
    keys.sort();
    const dp = iPos.array;
    const dd = iData.array;
    const dc = iCloud.array;
    const ds = iShape.array;
    const D = src.data;
    const C = src.cloud;
    const S = src.shape;
    for (let k = 0; k < count; k++) {
      const i = keys[k] % 8192;
      dp[3 * k] = P[3 * i];
      dp[3 * k + 1] = P[3 * i + 1];
      dp[3 * k + 2] = P[3 * i + 2];
      dd[4 * k] = D[4 * i];
      dd[4 * k + 1] = D[4 * i + 1];
      dd[4 * k + 2] = D[4 * i + 2];
      dd[4 * k + 3] = D[4 * i + 3];
      dc[4 * k] = C[4 * i];
      dc[4 * k + 1] = C[4 * i + 1];
      dc[4 * k + 2] = C[4 * i + 2];
      dc[4 * k + 3] = C[4 * i + 3];
      ds[2 * k] = S[2 * i];
      ds[2 * k + 1] = S[2 * i + 1];
    }
    for (const [a, w] of [[iPos, 3], [iData, 4], [iCloud, 4], [iShape, 2]]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, count * w);
      a.needsUpdate = true;
    }
    geo.instanceCount = count;
    lastSort.copy(cam);
  }

  /** How deep the camera is inside a puff (0..1), for the in-cloud fog. */
  function insideCloud() {
    if (cam.y < CLOUD_BASE - 400 || cam.y > CLOUD_TOP + 400 || count === 0) return 0;
    const ox = cam.x - wind.x;
    const oz = cam.z - wind.z;
    const P = src.pos;
    const D = src.data;
    const C = src.cloud;
    let best = 0;
    for (let i = 0; i < count; i++) {
      const vis = Math.min(1, Math.max(0, (coverage - D[4 * i + 3]) / 0.06));
      if (vis <= 0) continue;
      // the puff as the vertex shader places it (a growing cloud contracts toward its centre/base)
      const gw = 0.6 + 0.4 * vis;
      const gh = 0.4 + 0.6 * vis;
      const base = C[4 * i + 3];
      const r = D[4 * i] * (0.55 + 0.45 * vis);
      const dx = C[4 * i] + (P[3 * i] - C[4 * i]) * gw - ox;
      if (dx > r || dx < -r) continue;
      const dz = C[4 * i + 2] + (P[3 * i + 2] - C[4 * i + 2]) * gw - oz;
      if (dz > r || dz < -r) continue;
      const dy = base + (P[3 * i + 1] - base) * gh - cam.y;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      // (nothing below the flat base)
      const f = (1 - Math.min(1, Math.max(0, (d - r * 0.35) / (r * 0.75)))) * vis * smooth(base - 30, base + 40, cam.y);
      if (f > best) best = f;
    }
    return best;
  }

  return {
    mesh,
    /** Depth-only pass of the dense puff cores, drawn right after `mesh` (see coreMaterial). */
    coreMesh,
    /** The renderer's transparent sort installed by the cloud layer (exposed for tests). */
    transparentSort,
    /** Cloud-shadow map (R8 in an RG texture: coverage of the visible puffs) over `shadowRect` (minX, minZ, 1/size, 1/size) in air-mass coords. */
    shadowTexture,
    shadowRect,
    /** Air-mass offset (m): world = air + wind. */
    wind,
    get coverage() {
      return coverage;
    },
    /** 0..1: how deep the camera is inside a cloud (drives envFog.cloudSigma). */
    get inside() {
      return insideFactor;
    },
    setCoverage(c, immediate = false) {
      target = Math.min(1, Math.max(0, c));
      if (immediate) coverage = target;
    },
    setPalette(p, cloudSun, cloudAmbTop, cloudAmbBottom, ms = 0.3, silver = 1) {
      uniforms.uMs.value = ms;
      uniforms.uSilver.value = silver;
      uniforms.uSunDir.value.set(p.key.dir.x, p.key.dir.y, p.key.dir.z);
      uniforms.uSunColor.value.copy(cloudSun);
      uniforms.uAmbTop.value.copy(cloudAmbTop);
      uniforms.uAmbBottom.value.copy(cloudAmbBottom);
      // the multiply-scattered light: at a low sun paler than the reddened direct beam (same
      // luminance), and less of it reaches the side turned away from the sun
      const low = p.key.isMoon ? 0 : smooth(14, 2, p.sunElevation) * smooth(-3, 1, p.sunElevation);
      const L = 0.2126 * cloudSun.x + 0.7152 * cloudSun.y + 0.0722 * cloudSun.z;
      uniforms.uMsColor.value.set(L, L, L).lerp(cloudSun, 1 - 0.65 * low);
      uniforms.uMsShade.value = 0.45 - 0.2 * low;
    },
    /** dt: sim time (wind drift; 0 while paused), rdt: real frame time (coverage ramp, also in menus). */
    update(dt, camera, windVel, rdt = dt) {
      camera.getWorldPosition(cam);
      sortCam.copy(cam); // (refined by scene.onBeforeRender with the camera actually rendered)
      const av = ctx.aircraftVisual;
      fxGroup = av?.effects?.group ?? null;
      fxHolder = av?.holder ?? null;
      // wind drift (clouds move ~1.5x the surface wind)
      wind.x += windVel.x * 1.5 * dt;
      wind.z += windVel.z * 1.5 * dt;
      uniforms.uWind.value.copy(wind);
      // smooth coverage changes (~4 s for the full range)
      if (coverage !== target) {
        const step = rdt * 0.25;
        coverage = Math.abs(target - coverage) <= step ? target : coverage + Math.sign(target - coverage) * step;
      }
      uniforms.uCoverage.value = coverage;
      const radius = RADIUS_BY_QUALITY[settings.quality] ?? RADIUS_BY_QUALITY.high;
      const ax = cam.x - wind.x;
      const az = cam.z - wind.z;
      const needRank = Math.min(1, Math.max(coverage, target) + 0.07);
      // spread the work: a regeneration frame only generates; the sort and the shadow-map slices
      // follow on the next frames (the GPU keeps the previous, consistent puff set meanwhile)
      let busy = false;
      if (Math.hypot(ax - genAt.x, az - genAt.y) > CELL * 0.75 || needRank > genRank + 1e-6 || (needRank < genRank - 0.15) || radius !== genRadius) {
        regenerate(ax, az);
        busy = !ctx.manual;
      }
      if (!busy) stepShadowJob(JOB_BUDGET_MS);
      mesh.visible = coverage > 0.001 && count > 0;
      mesh.renderOrder = cam.y < (CLOUD_BASE + CLOUD_TOP) / 2 ? -5 : 25;
      coreMesh.visible = mesh.visible;
      coreMesh.renderOrder = mesh.renderOrder + 0.5;
      if (mesh.visible && !busy && cam.distanceToSquared(lastSort) > 40 * 40) sortAndUpload();
      insideFactor = mesh.visible ? insideCloud() : 0;
    },
    dispose() {
      ctx.renderer?.setTransparentSort?.(null);
      if (scene.onBeforeRender === sceneBefore) scene.onBeforeRender = prevSceneBefore;
      scene.remove(mesh, coreMesh);
      geo.dispose();
      quad.dispose();
      material.dispose();
      coreMaterial.dispose();
      shadowTexture.dispose();
    },
  };
}
