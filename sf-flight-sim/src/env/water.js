// Sea surface: a plane that is geometrically FLAT at y = 0 (boats, wakes and the physics rely on it),
// ~280 km across, following the camera in 1 km steps. All the waves live in the shading:
// procedural tiling normal maps scrolling with settings.wind, Fresnel reflection of the real sky
// (sky-view LUT), sun/moon glitter widening with distance, depth colour (Bay greener/greyer and
// shallow, Pacific deep blue) and surf foam on the Pacific beaches. One draw call; fogged like
// everything else (fog: true).
import * as THREE from 'three';
import { createWaterNormals } from './noise.js';

const HALF = 140000; // half size (m): the camera far plane is 150 km
const SNAP = 1000;
/** A wave octave fades out (into roughness) while one tile spans OCT_PX_HI -> OCT_PX_LO pixels. */
const OCT_PX_LO = 22;
const OCT_PX_HI = 90;
/** RMS slope (per axis, encoded units) of the wave normal map (createWaterNormals). */
const NORMAL_RMS = 0.25;

/**
 * @param {object} ctx engine context
 * @param {{fogUniforms:object, noiseTexture:THREE.Texture, lutTexture:THREE.Texture}} shared
 */
export function createWater(ctx, shared) {
  const { scene, renderer } = ctx;
  const nm = createWaterNormals(256);
  const normals = new THREE.DataTexture(nm.data, nm.size, nm.size, THREE.RGBAFormat, THREE.UnsignedByteType);
  normals.wrapS = normals.wrapT = THREE.RepeatWrapping;
  normals.magFilter = THREE.LinearFilter;
  normals.minFilter = THREE.LinearMipmapLinearFilter;
  normals.generateMipmaps = true;
  normals.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy?.() ?? 1);
  normals.colorSpace = THREE.NoColorSpace;
  normals.name = 'env-water-normals';
  normals.needsUpdate = true;

  const empty = new THREE.DataTexture(new Uint16Array([0, 0, 0, 0]), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType);
  empty.needsUpdate = true;

  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    ...shared.fogUniforms,
    uNormals: { value: normals },
    uNoise: { value: shared.noiseTexture },
    uLut: { value: shared.lutTexture },
    uFine: { value: empty },
    uFineRect: { value: new THREE.Vector4(0, 0, 0, 0) },
    uFineOn: { value: 0 },
    uCoarse: { value: empty },
    uCoarseRect: { value: new THREE.Vector4(0, 0, 0, 0) },
    uCoarseOn: { value: 0 },
    uWindDir: { value: new THREE.Vector2(1, 0) },
    uWindSpeed: { value: 4 },
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunIrr: { value: new THREE.Vector3(3, 3, 3) },
    uMoonDir: { value: new THREE.Vector3(0, 1, 0) },
    uMoonIrr: { value: new THREE.Vector3() },
    uSkyIrr: { value: new THREE.Vector3(0.5, 0.6, 0.8) },
    // body reflectances (albedo of the water column): the open Pacific a deep navy; the Bay turbid
    // (suspended sediment scatters several times more light back, peaking in the green), browner over
    // the mudflats and in the plumes; clear Pacific shallows show a little sandy bottom
    uDeep: { value: new THREE.Vector3(0.0035, 0.0105, 0.024) },
    uBay: { value: new THREE.Vector3(0.056, 0.077, 0.05) },
    uBayMud: { value: new THREE.Vector3(0.072, 0.076, 0.045) },
    uShallow: { value: new THREE.Vector3(0.028, 0.045, 0.036) },
    uDetail: { value: 1 },
  };

  const material = new THREE.ShaderMaterial({
    name: 'env-water',
    uniforms,
    fog: true,
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <logdepthbuf_vertex>
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      #include <logdepthbuf_pars_fragment>
      uniform sampler2D uNormals;
      uniform sampler2D uNoise;
      uniform sampler2D uLut;
      uniform sampler2D uFine;
      uniform vec4 uFineRect;
      uniform float uFineOn;
      uniform sampler2D uCoarse;
      uniform vec4 uCoarseRect;
      uniform float uCoarseOn;
      uniform vec2 uWindDir;
      uniform float uWindSpeed;
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunIrr;
      uniform vec3 uMoonDir;
      uniform vec3 uMoonIrr;
      uniform vec3 uSkyIrr;
      uniform vec3 uDeep;
      uniform vec3 uBay;
      uniform vec3 uBayMud;
      uniform vec3 uShallow;
      uniform float uDetail;
      varying vec3 vWorld;

      vec3 skyLUT(vec3 dir) {
        float u = atan(dir.x, -dir.z) * 0.15915494;
        float v = sqrt(asin(clamp(dir.y, 0.0, 1.0)) * 0.63661977);
        return texture(uLut, vec2(u, clamp(v, 0.004, 0.996))).rgb;
      }

      // seabed height (m, < 0 under water), "open ocean" weight, distance to the shore (m)
      vec3 seabed(vec2 xz) {
        float h = -60.0;
        float ocean = xz.x < -12000.0 ? 1.0 : 0.0;
        float shore = 5000.0;
        if (uCoarseOn > 0.5) {
          vec2 uv = (xz - uCoarseRect.xy) * uCoarseRect.zw;
          vec3 c = texture(uCoarse, uv).rgb;
          float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
          h = mix(h, c.r, inside);
          ocean = mix(ocean, c.g, inside);
          shore = mix(shore, c.b, inside);
        }
        if (uFineOn > 0.5) {
          vec2 uv = (xz - uFineRect.xy) * uFineRect.zw;
          vec2 e = min(uv, 1.0 - uv);
          float w = smoothstep(0.0, 0.01, min(e.x, e.y));
          if (w > 0.0) h = mix(h, texture(uFine, uv).r, w);
        }
        return vec3(h, ocean, shore);
      }

      // One octave of the tiling wave map WITHOUT visible repetition: two copies (the second rotated
      // ~143 deg and offset) blended by a noise weight that varies over ~1 tile (so neighbouring
      // tiles never look alike), variance-preserving so the blend zones keep their contrast; slopes
      // come back in the octave's own frame.
      const mat2 RB = mat2(-0.8, 0.6, -0.6, -0.8);
      vec2 waveOctave(vec2 uv, vec2 seed) {
        float w = smoothstep(0.3, 0.7, texture(uNoise, uv * 0.2971 + seed).g);
        vec2 a = texture(uNormals, uv).rg * 2.0 - 1.0;
        vec2 b = texture(uNormals, RB * uv + vec2(0.413, 0.271)).rg * 2.0 - 1.0;
        b = b * RB; // transpose = inverse rotation back into this octave's frame
        return (a * (1.0 - w) + b * w) * inversesqrt((1.0 - w) * (1.0 - w) + w * w);
      }

      // GGX normal distribution
      float ggx(float NdH, float a) {
        float a2 = a * a;
        float d = NdH * NdH * (a2 - 1.0) + 1.0;
        return a2 / (3.14159265 * d * d);
      }

      void main() {
        #include <logdepthbuf_fragment>
        vec2 xz = vWorld.xz;
        vec3 toCam = cameraPosition - vWorld;
        float dist = length(toCam);
        vec3 V = toCam / dist;
        float wind = uWindSpeed;                       // m/s
        float rough01 = clamp(wind / 12.0, 0.0, 1.0);
        // wind-aligned frame (waves travel downwind)
        vec2 wd = uWindDir;
        float t = uTime;
        float sp = 0.6 + 0.08 * wind;
        // pixel footprint on the water (m, the coarser screen axis: grazing views stretch it)
        float fp = max(max(length(dFdx(xz)), length(dFdy(xz))), 1e-3);
        // An octave of tile size S is drawn only while one tile spans enough pixels; smaller, its
        // repetition reads as a lattice (and its waves are unresolved anyway): its slope variance
        // moves into the roughness of the glitter / reflection lobe instead (LEAN-style).
        #define OCT_VIS(S) smoothstep(${OCT_PX_LO.toFixed(1)}, ${OCT_PX_HI.toFixed(1)}, (S) / fp)
        float v0 = OCT_VIS(1130.0);
        float v1 = OCT_VIS(233.0);
        float v2 = OCT_VIS(71.0);
        float v3 = OCT_VIS(23.0);
        float v4 = OCT_VIS(7.7) * uDetail;
        // anti-tiling: a gentle domain warp bends whatever lattice is left
        vec4 big = texture(uNoise, xz / 16000.0 + vec2(0.37, 0.11));
        vec2 warped = xz + (big.ra - 0.5) * 260.0;
        vec2 p = vec2(dot(warped, wd), dot(warped, vec2(-wd.y, wd.x)));
        // long swell (~1.1 km) + four wave octaves, each rotated
        vec2 s0 = texture(uNormals, mat2(0.28, 0.96, -0.96, 0.28) * p / 1130.0 + vec2(t * 0.0016 * sp, 0.53)).rg * 2.0 - 1.0;
        vec2 s1 = waveOctave(p / 233.0 + vec2(t * 0.0045 * sp, 0.0), vec2(0.11, 0.73));
        vec2 s2 = waveOctave(mat2(0.8, 0.6, -0.6, 0.8) * p / 71.0 + vec2(t * 0.011 * sp, 0.37), vec2(0.59, 0.21));
        vec2 s3 = waveOctave(mat2(0.6, -0.8, 0.8, 0.6) * p / 23.0 + vec2(t * 0.024 * sp, 0.71), vec2(0.83, 0.47));
        vec2 s4 = texture(uNormals, mat2(0.96, 0.28, -0.28, 0.96) * p / 7.7 + vec2(t * 0.05 * sp, 0.13)).rg * 2.0 - 1.0;
        // rotate octave slopes back into the wind frame
        s0 = mat2(0.28, -0.96, 0.96, 0.28) * s0;
        s2 = mat2(0.8, -0.6, 0.6, 0.8) * s2;
        s3 = mat2(0.6, 0.8, -0.8, 0.6) * s3;
        s4 = mat2(0.96, -0.28, 0.28, 0.96) * s4;
        // gusts / calmer patches ("cat's paws"): non-repeating large-scale roughness variation
        vec4 gust = texture(uNoise, xz / 5200.0 + vec2(t * 0.0011, t * 0.0007));
        float patchy = 0.55 + 0.9 * gust.a;
        float amp = (mix(0.1, 0.36, rough01) + 0.05) * patchy;
        const vec4 W = vec4(0.32, 0.42, 0.4, 0.3); // octave weights 1..4 (swell 0.22)
        vec2 slope = (s0 * (0.22 * v0) + s1 * (W.x * v1) + s2 * (W.y * v2) + s3 * (W.z * v3) + s4 * (W.w * v4)) * amp;
        // slope variance of the hidden octaves (map RMS ~${NORMAL_RMS.toFixed(2)} per axis)
        vec4 hid = vec4(1.0 - v1, 1.0 - v2, 1.0 - v3, 1.0 - v4);
        float hidVar = (dot(hid, W * W) + 0.0484 * (1.0 - v0)) * amp * amp * ${(NORMAL_RMS * NORMAL_RMS).toFixed(4)};
        // wind frame -> world
        vec2 sw = slope.x * wd + slope.y * vec2(-wd.y, wd.x);
        vec3 N = normalize(vec3(-sw.x, 1.0, -sw.y));

        float NdV = max(dot(N, V), 0.02);
        vec3 R = reflect(-V, N);
        R.y = abs(R.y);
        // body colour: Pacific deep blue vs. the turbid green-grey Bay (suspended sediment scatters
        // a lot more light back, browner over the mudflats and in slow sediment plumes); the bottom
        // shows only in the clear Pacific shallows
        vec3 sb = seabed(xz);
        float ocean = sb.y;
        float depth = max(-sb.x, 0.0);
        float mud = clamp(smoothstep(0.4, 0.85, big.a) * 0.55 + exp(-depth / 2.5) * 0.6, 0.0, 1.0);
        vec3 bayCol = mix(uBay, uBayMud, mud) * (0.88 + 0.24 * big.g);
        vec3 deepCol = mix(bayCol, uDeep, ocean);
        float shallow = exp(-depth / 8.0) * ocean;
        vec3 albedo = mix(deepCol, uShallow, shallow * 0.75);

        // Fresnel on the micro-facets the pixel averages: a rough (far) sea reflects a little less
        // at grazing angles than a mirror would; the short, steep chop of the Bay a little less again
        float F = (0.02 + 0.98 * pow(1.0 - NdV, 5.0) / (1.0 + 40.0 * hidVar)) * mix(0.75, 1.0, ocean);
        vec3 sky = skyLUT(R);
        vec3 E = uSunIrr * max(uSunDir.y, 0.0) + uSkyIrr + uMoonIrr * max(uMoonDir.y, 0.0);
        vec3 body = albedo * E * (1.0 / 3.14159265);

        // sun + moon glitter (GGX; the lobe widens with wind and with the hidden octaves' slopes)
        float a = sqrt(pow(0.03 + 0.03 * rough01, 2.0) + 2.0 * hidVar);
        a = clamp(a, 0.03, 0.4);
        vec3 Hs = normalize(V + uSunDir);
        float NdLs = max(dot(N, uSunDir), 0.0);
        float Fs = 0.02 + 0.98 * pow(1.0 - max(dot(V, Hs), 0.0), 5.0);
        vec3 spec = uSunIrr * min(ggx(max(dot(N, Hs), 0.0), a) * Fs / (4.0 * NdV) * step(0.0, uSunDir.y) * NdLs, 40.0);
        vec3 Hm = normalize(V + uMoonDir);
        float NdLm = max(dot(N, uMoonDir), 0.0);
        spec += uMoonIrr * min(ggx(max(dot(N, Hm), 0.0), a * 0.8) * 0.03 / (4.0 * NdV) * step(0.0, uMoonDir.y) * NdLm, 60.0);

        vec3 col = body * (1.0 - F) + sky * F + spec;

        // foam: the surf zone right at the SHORE (Pacific beaches; a little at Bay shores) + whitecaps
        // in strong wind. Two noise samples at unrelated scales/rotations: no 140 m lattice.
        float n = texture(uNoise, xz / 137.0 + vec2(t * 0.004, 0.0)).b * 0.6
                + texture(uNoise, mat2(0.8, -0.6, 0.6, 0.8) * xz / 61.0 + vec2(0.31, t * 0.003)).b * 0.4;
        float exposed = mix(0.15, 1.0, smoothstep(0.1, 0.5, ocean)); // Pacific surf >> Bay chop
        float nearShore = 1.0 - smoothstep(280.0, 650.0, sb.z);
        float surf = smoothstep(7.0, 0.5, depth) * exposed * nearShore * step(0.5, uFineOn + uCoarseOn);
        // breaker lines rolling shoreward + a thin swash line right at the shore
        float bands = smoothstep(0.45, 0.95, sin(depth * 1.5 - t * 0.9 + n * 6.0) * 0.5 + 0.5);
        float swash = smoothstep(1.4, 0.3, depth) * nearShore * step(0.5, uFineOn);
        float foam = surf * (0.45 + 0.75 * bands) * smoothstep(0.25, 0.55, n + 0.25 * shallow) + swash * 0.6;
        float crest = texture(uNormals, mat2(0.6, -0.8, 0.8, 0.6) * p / 23.0 + vec2(t * 0.024 * sp, 0.71)).a;
        foam += smoothstep(0.55, 0.95, crest * n * 1.6) * smoothstep(7.0, 13.0, wind) * v3 * 0.6;
        foam = clamp(foam, 0.0, 0.85) * (1.0 - smoothstep(3000.0, 9000.0, dist));
        vec3 foamCol = 0.8 * E * (1.0 / 3.14159265);
        col = mix(col, foamCol, foam);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #ifdef ENV_FOG_PARS
        #include <fog_fragment>
        #endif
      }`,
  });

  const geo = new THREE.PlaneGeometry(HALF * 2, HALF * 2, 24, 24);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'env-water';
  mesh.frustumCulled = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = -10;
  scene.add(mesh);

  const cam = new THREE.Vector3();
  const windTarget = new THREE.Vector2(1, 0);
  let windSpeedTarget = 4;
  let fineTex = null;
  let coarseTex = null;

  return {
    mesh,
    uniforms,
    /** Wind from settings ({speedKt, fromDeg}); applied smoothly. */
    setWind(w) {
      const from = ((w?.fromDeg ?? 280) * Math.PI) / 180;
      // blowing TOWARD (from + 180): heading convention 0 = north (-Z), 90 = east (+X)
      windTarget.set(-Math.sin(from), Math.cos(from));
      windSpeedTarget = Math.max(0, (w?.speedKt ?? 8) * 0.514444);
    },
    /** Seabed textures (half-float). fine: R = height over rect; coarse: R = height, G = open ocean, B = distance to land (m). */
    setFine(tex, rect) {
      if (fineTex && fineTex !== tex && fineTex.userData.ownedByEnv) fineTex.dispose();
      fineTex = tex;
      uniforms.uFine.value = tex;
      uniforms.uFineRect.value.set(rect.minX, rect.minZ, 1 / (rect.maxX - rect.minX), 1 / (rect.maxZ - rect.minZ));
      uniforms.uFineOn.value = 1;
    },
    setCoarse(tex, rect) {
      if (coarseTex && coarseTex !== tex) coarseTex.dispose();
      coarseTex = tex;
      uniforms.uCoarse.value = tex;
      uniforms.uCoarseRect.value.set(rect.minX, rect.minZ, 1 / (rect.maxX - rect.minX), 1 / (rect.maxZ - rect.minZ));
      uniforms.uCoarseOn.value = 1;
    },
    get hasFine() {
      return uniforms.uFineOn.value > 0.5;
    },
    setPalette(p) {
      uniforms.uSunDir.value.set(p.sunDir.x, p.sunDir.y, p.sunDir.z);
      uniforms.uSunIrr.value.fromArray(p.sunIrradiance);
      uniforms.uMoonDir.value.set(p.moonDir.x, p.moonDir.y, p.moonDir.z);
      const m = p.moon.intensity;
      uniforms.uMoonIrr.value.set(p.moon.color[0] * m, p.moon.color[1] * m, p.moon.color[2] * m);
      uniforms.uSkyIrr.value.fromArray(p.skyIrradiance);
    },
    setQuality(q) {
      uniforms.uDetail.value = q === 'low' ? 0 : 1;
    },
    /** dt: sim time (waves; 0 while paused), rdt: real frame time (wind-setting easing). */
    update(dt, camera, rdt = dt) {
      camera.getWorldPosition(cam);
      mesh.position.set(Math.round(cam.x / SNAP) * SNAP, 0, Math.round(cam.z / SNAP) * SNAP);
      uniforms.uTime.value += dt;
      // ease wind changes over a few seconds
      const k = 1 - Math.exp(-rdt * 0.6);
      const wd = uniforms.uWindDir.value;
      wd.lerp(windTarget, k);
      if (wd.lengthSq() < 1e-6) wd.copy(windTarget);
      wd.normalize();
      uniforms.uWindSpeed.value += (windSpeedTarget - uniforms.uWindSpeed.value) * k;
    },
    dispose() {
      scene.remove(mesh);
      geo.dispose();
      material.dispose();
      normals.dispose();
      empty.dispose();
      if (fineTex?.userData.ownedByEnv) fineTex.dispose();
      coarseTex?.dispose();
    },
  };
}
