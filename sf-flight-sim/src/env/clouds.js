// Cumulus / stratocumulus layer at 1200–2500 m: ONE instanced draw call of camera-facing "puff"
// impostors, lit like small spheres (wrap diffuse + height self-shadowing + forward-scattering silver
// lining), eroded by noise for fluffy edges. Puffs are generated per 2 km cell in AIR-MASS coordinates
// (they drift with the wind), sorted back to front when the camera moves, and fade in/out smoothly
// when settings.clouds changes. Inside a cloud the env fog gets an in-cloud term (whiteout).
import * as THREE from 'three';
import { hash2 } from './noise.js';

const CELL = 2000;
const MAX_PUFFS = 7000;
const RADIUS_BY_QUALITY = { low: 16000, medium: 22000, high: 28000 };
export const CLOUD_BASE = 1200;
export const CLOUD_TOP = 2500;

/**
 * Generates the puffs of every cloud cell within `radius` of (ax, az) (air-mass coordinates).
 * Pure function (exported for tests).
 * @returns {{count:number, pos:Float32Array, data:Float32Array, norm:Float32Array}} pos xyz, data = radius, seed,
 *   heightFrac, rank; norm = unit direction from the cloud's centre to the puff (cloud-scale shading normal)
 */
export function generatePuffs(ax, az, radius, maxRank, out = null) {
  const pos = out?.pos ?? new Float32Array(MAX_PUFFS * 3);
  const data = out?.data ?? new Float32Array(MAX_PUFFS * 4);
  const norm = out?.norm ?? new Float32Array(MAX_PUFFS * 4);
  let n = 0;
  const i0 = Math.floor((ax - radius) / CELL);
  const i1 = Math.floor((ax + radius) / CELL);
  const j0 = Math.floor((az - radius) / CELL);
  const j1 = Math.floor((az + radius) / CELL);
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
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
      const W = (strato ? 800 + 500 * hash2(i, j, 107) : 380 + 420 * hash2(i, j, 107)) * size;
      const H = strato ? 160 + 140 * hs : Math.min(CLOUD_TOP - base - 250, (420 + 650 * hash2(i, j, 108)) * size);
      const puffs = Math.round((strato ? 13 : 9) + 9 * hash2(i, j, 109) * size);
      for (let k = 0; k < puffs && n < MAX_PUFFS; k++) {
        const a = hash2(i * 31 + k, j, 201) * Math.PI * 2;
        const rr = Math.sqrt(hash2(i, j * 31 + k, 202));
        const sx = strato ? 1.0 : 0.85 + 0.3 * hash2(i, j, 110);
        const px = cx + Math.cos(a) * rr * W * sx;
        const pz = cz + Math.sin(a) * rr * W;
        const hf = strato ? hash2(k, i + j, 203) * 0.8 : Math.pow(1 - rr * rr, 0.8) * (0.35 + 0.65 * Math.sqrt(hash2(k, i - j, 203)));
        const rad = strato ? (190 + 140 * hash2(k, i * j, 204)) * Math.min(size, 1.2) : (150 + 230 * (1 - rr * 0.7)) * (0.7 + 0.45 * hash2(k, i * j, 204)) * Math.min(size, 1.25);
        const py = base + rad * 0.32 + hf * H;
        pos[3 * n] = px;
        pos[3 * n + 1] = py;
        pos[3 * n + 2] = pz;
        // cloud-scale normal: from a centre a bit below mid-height, flattened for wide clouds
        const nx = (px - cx) / W;
        const ny = (py - (base + H * 0.35)) / Math.max(H, 150) + 0.15;
        const nz = (pz - cz) / W;
        const nl = Math.hypot(nx, ny, nz) || 1;
        norm[4 * n] = nx / nl;
        norm[4 * n + 1] = ny / nl;
        norm[4 * n + 2] = nz / nl;
        norm[4 * n + 3] = base;
        data[4 * n] = rad;
        data[4 * n + 1] = hash2(k, i, j + 205);
        data[4 * n + 2] = hf;
        data[4 * n + 3] = rank;
        n++;
      }
    }
  }
  return { count: n, pos, data, norm };
}

export function createClouds(ctx, shared) {
  const { scene, settings } = ctx;
  const geo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(2, 2);
  geo.index = quad.index;
  geo.setAttribute('position', quad.getAttribute('position'));
  const iPos = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PUFFS * 3), 3);
  const iData = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PUFFS * 4), 4);
  const iNorm = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PUFFS * 4), 4);
  for (const a of [iPos, iData, iNorm]) a.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('iPos', iPos);
  geo.setAttribute('iData', iData);
  geo.setAttribute('iNorm', iNorm);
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
    uSilver: { value: 1 },
    uNoise: { value: shared.noiseTexture },
  };
  const material = new THREE.ShaderMaterial({
    name: 'env-clouds',
    uniforms,
    fog: true,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      #include <logdepthbuf_pars_vertex>
      attribute vec3 iPos;
      attribute vec4 iData;
      attribute vec4 iNorm;
      uniform vec3 uWind;
      uniform float uCoverage;
      uniform float uFar;
      varying vec2 vUv;
      varying vec4 vData;
      varying float vAlpha;
      varying vec3 vWorld;
      varying vec3 vCloudN;
      varying vec4 vCentre;
      varying float vBase;
      void main() {
        vec3 c = iPos + uWind;
        vCloudN = iNorm.xyz;
        vBase = iNorm.w;
        float vis = clamp((uCoverage - iData.w) / 0.06, 0.0, 1.0);
        float rad = iData.x * mix(0.55, 1.0, vis);
        float dist = distance(cameraPosition, c);
        float far = 1.0 - smoothstep(uFar * 0.72, uFar, dist);
        float near = smoothstep(rad * 0.45, rad * 1.25, dist);
        // growing clouds: the size follows vis, the opacity ramps quickly (no ghostly half-clouds)
        vAlpha = smoothstep(0.0, 0.3, vis) * far * near;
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
      uniform sampler2D uNoise;
      varying vec2 vUv;
      varying vec4 vData;
      varying float vAlpha;
      varying vec3 vWorld;
      varying vec3 vCloudN;
      varying vec4 vCentre;
      varying float vBase;
      void main() {
        #include <logdepthbuf_fragment>
        float r2 = dot(vUv, vUv);
        if (r2 > 1.0) discard;
        float seed = vData.y;
        // fluffy erosion: two noise scales, rotated per puff
        float ca = cos(seed * 6.2832), sa = sin(seed * 6.2832);
        vec2 q = mat2(ca, -sa, sa, ca) * vUv;
        float n1 = texture(uNoise, q * 0.32 + seed * 7.13).g;
        float n2 = texture(uNoise, q * 0.9 + seed * 3.71).b;
        float nz = n1 * 0.7 + n2 * 0.3;
        float dens = clamp((1.0 - r2) * 2.6 - (1.0 - nz) * 1.55, 0.0, 1.0);
        float alpha = dens * vAlpha;
        if (alpha < 0.004) discard;
        vec3 V0 = normalize(vWorld - cameraPosition);
        // shading normal: mostly the CLOUD's normal (one coherent mass), a little of the puff sphere
        vec3 nV = vec3(vUv * (0.75 + 0.5 * nz), sqrt(max(1.0 - r2, 0.0)));
        vec3 nP = normalize((vec4(nV, 0.0) * viewMatrix).xyz);
        vec3 V = V0;
        // flat cumulus bases: seen from the side the sphere part below the base is cut off; from
        // below it reads as the flat, darker base
        vec3 sp = vCentre.xyz + nP * vCentre.w;
        float below = (vBase - sp.y) / vCentre.w;
        // only near-horizontal views cut the silhouette; from below the base stays opaque (and darker)
        float side = smoothstep(0.7, 0.95, 1.0 - abs(V.y));
        alpha *= mix(1.0, 1.0 - smoothstep(-0.06, 0.1, below), side);
        if (alpha < 0.004) discard;
        float baseShade = smoothstep(-0.3, 0.05, below);
        // puffs on the far side of a cloud are seen THROUGH the cloud: shade them like the cloud's
        // front surface at that spot (mirror the cloud normal toward the camera) -> one coherent body
        vec3 cn = vCloudN - V * (1.6 * max(dot(vCloudN, V), 0.0));
        vec3 n = normalize(normalize(cn) + nP * 0.1);
        float ndl = dot(n, uSunDir);
        float wrap = clamp(ndl * 0.5 + 0.5, 0.0, 1.0);
        wrap *= wrap;
        // self shadowing: low in the cloud is darker (beer-powder-ish), never black
        float hf = vData.z;
        float shade = mix(0.45, 1.0, clamp(hf * 0.7 + (vCloudN.y * 0.5 + 0.5) * 0.35, 0.0, 1.0));
        // cauliflower detail: crevices (low noise) a little darker
        shade *= 0.82 + 0.3 * nz;
        float cosA = dot(V, uSunDir);
        float g = 0.65;
        float hg = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * cosA, 1.5) * 0.08;
        // silver lining only where the CLOUD is thin: its silhouette (cloud normal across the view)
        float sil = 1.0 - abs(dot(vCloudN, V));
        float silver = hg * (1.0 - dens) * sil * sil * 2.2 * uSilver;
        // multiple scattering: light diffuses through the whole cloud (keeps backlit clouds grey, not black)
        float direct = (wrap * shade + uMs * shade) * mix(1.0, 0.45, baseShade) + silver;
        vec3 amb = mix(uAmbBottom, uAmbTop, clamp(n.y * 0.5 + 0.5, 0.0, 1.0));
        vec3 col = uSunColor * direct + amb * mix(0.7, 1.0, shade);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #ifdef ENV_FOG_PARS
        #include <fog_fragment>
        #endif
      }`,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'env-clouds';
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  scene.add(mesh);

  // CPU copies (unsorted) + scratch for sorting
  const src = { pos: new Float32Array(MAX_PUFFS * 3), data: new Float32Array(MAX_PUFFS * 4), norm: new Float32Array(MAX_PUFFS * 4) };
  let count = 0;
  const order = new Uint32Array(MAX_PUFFS);
  const dist = new Float32Array(MAX_PUFFS);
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
    uniforms.uFar.value = radius;
    lastSort.set(1e12, 0, 0);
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
      dist[i] = dx * dx + dy * dy + dz * dz;
      order[i] = i;
    }
    const ord = order.subarray(0, count);
    ord.sort((a, b) => dist[b] - dist[a]);
    const dp = iPos.array;
    const dd = iData.array;
    const dn = iNorm.array;
    const D = src.data;
    const Nn = src.norm;
    for (let k = 0; k < count; k++) {
      const i = ord[k];
      dp[3 * k] = P[3 * i];
      dp[3 * k + 1] = P[3 * i + 1];
      dp[3 * k + 2] = P[3 * i + 2];
      dd[4 * k] = D[4 * i];
      dd[4 * k + 1] = D[4 * i + 1];
      dd[4 * k + 2] = D[4 * i + 2];
      dd[4 * k + 3] = D[4 * i + 3];
      dn[4 * k] = Nn[4 * i];
      dn[4 * k + 1] = Nn[4 * i + 1];
      dn[4 * k + 2] = Nn[4 * i + 2];
      dn[4 * k + 3] = Nn[4 * i + 3];
    }
    for (const [a, w] of [[iPos, 3], [iData, 4], [iNorm, 4]]) {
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
    let best = 0;
    for (let i = 0; i < count; i++) {
      const vis = Math.min(1, Math.max(0, (coverage - D[4 * i + 3]) / 0.06));
      if (vis <= 0) continue;
      const r = D[4 * i] * (0.55 + 0.45 * vis);
      const dx = P[3 * i] - ox;
      if (dx > r || dx < -r) continue;
      const dz = P[3 * i + 2] - oz;
      if (dz > r || dz < -r) continue;
      const dy = P[3 * i + 1] - cam.y;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const f = (1 - Math.min(1, Math.max(0, (d - r * 0.35) / (r * 0.75)))) * vis;
      if (f > best) best = f;
    }
    return best;
  }

  return {
    mesh,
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
    },
    update(dt, camera, windVel) {
      camera.getWorldPosition(cam);
      // wind drift (clouds move ~1.5x the surface wind)
      wind.x += windVel.x * 1.5 * dt;
      wind.z += windVel.z * 1.5 * dt;
      uniforms.uWind.value.copy(wind);
      // smooth coverage changes (~4 s for the full range)
      if (coverage !== target) {
        const step = dt * 0.25;
        coverage = Math.abs(target - coverage) <= step ? target : coverage + Math.sign(target - coverage) * step;
      }
      uniforms.uCoverage.value = coverage;
      const radius = RADIUS_BY_QUALITY[settings.quality] ?? RADIUS_BY_QUALITY.high;
      const ax = cam.x - wind.x;
      const az = cam.z - wind.z;
      const needRank = Math.min(1, Math.max(coverage, target) + 0.07);
      if (Math.hypot(ax - genAt.x, az - genAt.y) > CELL * 0.75 || needRank > genRank + 1e-6 || (needRank < genRank - 0.15) || radius !== genRadius) {
        regenerate(ax, az);
      }
      mesh.visible = coverage > 0.001 && count > 0;
      if (mesh.visible && cam.distanceToSquared(lastSort) > 40 * 40) sortAndUpload();
      insideFactor = mesh.visible ? insideCloud() : 0;
    },
    dispose() {
      scene.remove(mesh);
      geo.dispose();
      quad.dispose();
      material.dispose();
    },
  };
}
