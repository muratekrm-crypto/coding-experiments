// Sky: physically based sky-view LUT (rendered on the GPU from atmosphere.js' single-scattering
// model, only when the sun/moon/altitude change), a sky dome with the sun disc, a moon with its real
// phase, a star field rotating with the real sidereal time, and the PMREM environment map.
//
// Draw calls per frame: dome 1 + stars 1 + moon 1. The LUT (1 call) and the PMREM refresh (~20 small
// calls) only run when the sky changed noticeably.
import * as THREE from 'three';
import { ATMOSPHERE_GLSL, atmosphereDefines, ATMOSPHERE } from './atmosphere.js';
import { rng } from './noise.js';

export const LUT_SIZE = Object.freeze({ width: 192, height: 96 });
const DOME_RADIUS = 140000;
const STAR_RADIUS = 130000;
const MOON_RADIUS = 125000;
/** The moon is drawn larger than life (0.26 deg radius x this) so it reads at game FOVs. */
const MOON_SCALE = 2.4;

const LUT_FRAG = /* glsl */ `
${atmosphereDefines()}
${ATMOSPHERE_GLSL}
uniform vec3 uSunDir;
uniform vec3 uSunE;
uniform vec3 uMoonDir;
uniform vec3 uMoonE;
uniform float uAlt;
uniform float uNight;
uniform vec3 uNightZenith;
uniform vec3 uNightHorizon;
uniform vec3 uCityGlow;
uniform float uTwilight;
uniform vec3 uTwiZenith;
uniform vec3 uTwiHorizon;
varying vec2 vUv;
void main() {
  float az = vUv.x * 6.28318531;
  float el = vUv.y * vUv.y * 1.57079633;
  vec3 dir = vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el));
  vec3 c = vec3(0.0);
  if (uSunE.x + uSunE.y + uSunE.z > 0.0) c += atmSkyRadiance(dir, uSunDir, uAlt, uSunE);
  if (uMoonE.x + uMoonE.y + uMoonE.z > 0.0) c += atmSkyRadiance(dir, uMoonDir, uAlt, uMoonE);
  // night floor: deep blue, brighter toward the horizon, warm light-pollution glow just above it
  float hz = 1.0 - el / 1.57079633;
  vec3 nightSky = mix(uNightZenith, uNightHorizon, hz * hz * hz) + uCityGlow * exp(-el * 9.0);
  c += uNight * nightSky;
  // blue hour: a deep, luminous blue that peaks a while after sunset
  c += uTwilight * mix(uTwiZenith, uTwiHorizon, hz * hz);
  gl_FragColor = vec4(c, 1.0);
}`;

const SKY_LOOKUP = /* glsl */ `
vec3 skyLUT(sampler2D lut, vec3 dir) {
  float u = atan(dir.x, -dir.z) * 0.15915494;
  float v = sqrt(asin(clamp(dir.y, 0.0, 1.0)) * 0.63661977);
  return texture(lut, vec2(u, clamp(v, 0.004, 0.996))).rgb;
}`;

/**
 * @param {object} ctx engine context
 * @param {{fogUniforms:object, noiseTexture:THREE.Texture}} shared
 */
export function createSky(ctx, shared) {
  const { renderer, scene } = ctx;

  // ---------------------------------------------------------------- sky-view LUT
  const lutTarget = new THREE.WebGLRenderTarget(LUT_SIZE.width, LUT_SIZE.height, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    depthBuffer: false,
    stencilBuffer: false,
    generateMipmaps: false,
  });
  lutTarget.texture.name = 'env-sky-lut';
  const lutUniforms = {
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunE: { value: new THREE.Vector3() },
    uMoonDir: { value: new THREE.Vector3(0, 1, 0) },
    uMoonE: { value: new THREE.Vector3() },
    uAlt: { value: 0 },
    uNight: { value: 0 },
    uNightZenith: { value: new THREE.Vector3() },
    uNightHorizon: { value: new THREE.Vector3() },
    uCityGlow: { value: new THREE.Vector3() },
    uTwilight: { value: 0 },
    uTwiZenith: { value: new THREE.Vector3() },
    uTwiHorizon: { value: new THREE.Vector3() },
  };
  const lutMaterial = new THREE.ShaderMaterial({
    name: 'env-sky-lut',
    uniforms: lutUniforms,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: LUT_FRAG,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const lutScene = new THREE.Scene();
  const lutQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), lutMaterial);
  lutQuad.frustumCulled = false;
  lutScene.add(lutQuad);
  const lutCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  function renderLUT() {
    const prevTarget = renderer.getRenderTarget();
    const prevXr = renderer.xr.enabled;
    renderer.xr.enabled = false;
    renderer.setRenderTarget(lutTarget);
    renderer.render(lutScene, lutCamera);
    renderer.setRenderTarget(prevTarget);
    renderer.xr.enabled = prevXr;
  }

  // ---------------------------------------------------------------- dome (+ sun disc)
  const domeUniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    ...shared.fogUniforms,
    uLut: { value: lutTarget.texture },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunDisc: { value: new THREE.Vector3() },
    uSunCos: { value: Math.cos(ATMOSPHERE.sunAngularRadius * 1.25) },
    uHorizonShade: { value: new THREE.Vector3(0.5, 0.5, 0.5) },
  };
  const domeMaterial = new THREE.ShaderMaterial({
    name: 'env-sky-dome',
    uniforms: domeUniforms,
    defines: { ENV_FOG_SKY: '' },
    fog: true,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <logdepthbuf_vertex>
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      #include <logdepthbuf_pars_fragment>
      uniform sampler2D uLut;
      uniform vec3 uSunDir;
      uniform vec3 uSunDisc;
      uniform float uSunCos;
      uniform vec3 uHorizonShade;
      varying vec3 vDir;
      ${SKY_LOOKUP}
      void main() {
        #include <logdepthbuf_fragment>
        vec3 d = normalize(vDir);
        vec3 c = skyLUT(uLut, d);
        // below the horizon (beyond the sea plane): hazy sea colour
        if (d.y < 0.0) c = mix(c, c * uHorizonShade, smoothstep(0.0, -0.03, d.y));
        // sun disc with limb darkening + a little glare (no bloom pass)
        float cs = dot(d, uSunDir);
        if (cs > uSunCos - 0.0002 && d.y > -0.01) {
          float r = sqrt(max(0.0, 1.0 - cs * cs)) / sqrt(max(1e-9, 1.0 - uSunCos * uSunCos));
          float limb = 1.0 - 0.55 * (1.0 - sqrt(max(0.0, 1.0 - r * r)));
          c += uSunDisc * limb * (1.0 - smoothstep(0.92, 1.0, r));
        }
        float g = max(cs, 0.0);
        c += uSunDisc * (pow(g, 9000.0) * 0.12 + pow(g, 900.0) * 0.012);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #ifdef ENV_FOG_PARS
        #include <fog_fragment>
        #endif
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(DOME_RADIUS, 48, 24), domeMaterial);
  dome.name = 'env-sky-dome';
  dome.frustumCulled = false;
  dome.renderOrder = -1000;
  scene.add(dome);

  // ---------------------------------------------------------------- stars
  const starCount = 3200;
  const rand = rng(1977);
  const pos = new Float32Array(starCount * 3);
  const attr = new Float32Array(starCount * 4); // brightness, r, g, b (tint)
  // galactic north pole (J2000) for a hint of the Milky Way band
  const gp = new THREE.Vector3();
  const raG = THREE.MathUtils.degToRad(192.86);
  const decG = THREE.MathUtils.degToRad(27.13);
  gp.set(Math.cos(decG) * Math.cos(raG), Math.cos(decG) * Math.sin(raG), Math.sin(decG));
  const v = new THREE.Vector3();
  for (let i = 0; i < starCount; i++) {
    // equatorial cartesian: x -> RA 0, y -> RA 90, z -> north celestial pole
    for (;;) {
      const z = rand() * 2 - 1;
      const t = rand() * Math.PI * 2;
      const r = Math.sqrt(1 - z * z);
      v.set(r * Math.cos(t), r * Math.sin(t), z);
      const gal = Math.abs(v.dot(gp)); // sin(galactic latitude)
      if (i % 3 !== 0 || rand() > gal * 2.2) break; // a third of the stars prefer the galactic band
    }
    pos.set([v.x, v.y, v.z], i * 3);
    const m = 6.2 + Math.log10(Math.max(rand(), 1e-4)) / 0.45; // magnitude, N(<m) ~ 10^(0.45 m)
    const b = Math.pow(10, -0.4 * (m - 1.5)); // relative flux, mag 1.5 -> 1
    const temp = rand();
    const tint = temp < 0.25 ? [0.78, 0.86, 1.0] : temp < 0.7 ? [1, 1, 1] : temp < 0.9 ? [1, 0.93, 0.8] : [1, 0.8, 0.62];
    attr.set([Math.min(b, 6), ...tint], i * 4);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  starGeo.setAttribute('aStar', new THREE.BufferAttribute(attr, 4));
  const starUniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    ...shared.fogUniforms,
    uCelestial: { value: new THREE.Matrix3() },
    uVisible: { value: 0 },
    uTime: { value: 0 },
    uPixel: { value: 1 },
  };
  const starMaterial = new THREE.ShaderMaterial({
    name: 'env-stars',
    uniforms: starUniforms,
    defines: { ENV_FOG_ADDITIVE: '' },
    fog: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      #include <logdepthbuf_pars_vertex>
      attribute vec4 aStar;
      uniform mat3 uCelestial;
      uniform float uVisible;
      uniform float uTime;
      uniform float uPixel;
      varying vec3 vCol;
      void main() {
        vec3 dir = uCelestial * position;
        vec4 mvPosition = viewMatrix * vec4(cameraPosition + dir * ${STAR_RADIUS.toFixed(1)}, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        float h = fract(sin(dot(position.xy, vec2(12.9898, 78.233))) * 43758.5453);
        float tw = 1.0 + 0.28 * sin(uTime * (2.0 + 5.0 * h) + h * 60.0) * smoothstep(0.5, 0.05, dir.y);
        float b = aStar.x * uVisible * tw * smoothstep(-0.02, 0.06, dir.y);
        gl_PointSize = clamp(1.2 + 0.45 * sqrt(aStar.x), 1.0, 2.3) * uPixel;
        vCol = aStar.yzw * min(b, 2.5) * 0.07;
        if (b < 0.004) gl_PointSize = 0.0;
        #include <logdepthbuf_vertex>
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      #include <logdepthbuf_pars_fragment>
      varying vec3 vCol;
      void main() {
        #include <logdepthbuf_fragment>
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(p, p);
        if (r2 > 1.0) discard;
        gl_FragColor = vec4(vCol * exp(-r2 * 3.5), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #ifdef ENV_FOG_PARS
        #include <fog_fragment>
        #endif
      }`,
  });
  const stars = new THREE.Points(starGeo, starMaterial);
  stars.name = 'env-stars';
  stars.frustumCulled = false;
  stars.renderOrder = -999;
  // at infinity: the cloud-aware transparent sort (clouds.js) always draws it behind the clouds
  stars.userData.envSky = true;
  scene.add(stars);

  // ---------------------------------------------------------------- moon
  const moonUniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    ...shared.fogUniforms,
    uMoonDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uMoonColor: { value: new THREE.Vector3(1, 1, 1) },
    uSize: { value: MOON_RADIUS * Math.tan(THREE.MathUtils.degToRad(0.26) * MOON_SCALE) },
    uNoise: { value: shared.noiseTexture },
  };
  const moonMaterial = new THREE.ShaderMaterial({
    name: 'env-moon',
    uniforms: moonUniforms,
    defines: { ENV_FOG_ADDITIVE: '' },
    fog: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      #include <logdepthbuf_pars_vertex>
      uniform vec3 uMoonDir;
      uniform float uSize;
      varying vec2 vUv;
      varying vec3 vRight;
      varying vec3 vUp;
      void main() {
        vec3 f = -uMoonDir;
        vec3 right = normalize(cross(abs(f.y) > 0.99 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0), f));
        vec3 up = cross(f, right);
        vUv = position.xy;
        vRight = right;
        vUp = up;
        vec3 wp = cameraPosition + uMoonDir * ${MOON_RADIUS.toFixed(1)} + (right * position.x + up * position.y) * uSize;
        vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <logdepthbuf_vertex>
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      #include <logdepthbuf_pars_fragment>
      uniform vec3 uMoonDir;
      uniform vec3 uSunDir;
      uniform vec3 uMoonColor;
      uniform sampler2D uNoise;
      varying vec2 vUv;
      varying vec3 vRight;
      varying vec3 vUp;
      // one dark mare: a soft ellipse (centre c, semi-axes r on the disc) with a ragged edge
      float mare(vec2 p, vec2 c, vec2 r, float rag) {
        return smoothstep(1.15, 0.35, length((p - c) / r) + rag);
      }
      void main() {
        #include <logdepthbuf_fragment>
        float r2 = dot(vUv, vUv);
        if (r2 > 1.0) discard;
        // sphere normal (world): facing the viewer
        vec3 n = normalize(vRight * vUv.x + vUp * vUv.y - uMoonDir * sqrt(1.0 - r2));
        float lit = smoothstep(-0.04, 0.12, dot(n, uSunDir));
        // the real near side as seen from the northern hemisphere (north up): the dark maria where
        // they are, merging into each other, edges broken up by the noise, + fine crater mottling
        vec2 q = vUv * 0.5 + 0.5;
        float rag = (texture(uNoise, q * 1.7 + vec2(0.31, 0.17)).a - 0.5) * 0.55;
        float fine = texture(uNoise, q * 2.3).g;
        vec2 p = vUv;
        float maria = mare(p, vec2(-0.56, 0.04), vec2(0.33, 0.56), rag); // Oceanus Procellarum
        maria = max(maria, mare(p, vec2(-0.26, 0.44), vec2(0.32, 0.26), rag)); // Imbrium
        maria = max(maria, mare(p, vec2(0.19, 0.44), vec2(0.18, 0.16), rag)); // Serenitatis
        maria = max(maria, mare(p, vec2(0.37, 0.14), vec2(0.24, 0.19), rag)); // Tranquillitatis
        maria = max(maria, mare(p, vec2(0.72, 0.31), vec2(0.13, 0.11), rag)); // Crisium
        maria = max(maria, mare(p, vec2(0.6, -0.1), vec2(0.14, 0.2), rag)); // Fecunditatis
        maria = max(maria, mare(p, vec2(0.42, -0.26), vec2(0.1, 0.09), rag) * 0.85); // Nectaris
        maria = max(maria, mare(p, vec2(-0.2, -0.35), vec2(0.22, 0.16), rag) * 0.9); // Nubium
        maria = max(maria, mare(p, vec2(-0.52, -0.38), vec2(0.11, 0.1), rag) * 0.85); // Humorum
        maria = max(maria, mare(p, vec2(0.02, 0.76), vec2(0.46, 0.07), rag) * 0.6); // Frigoris
        maria = max(maria, mare(p, vec2(0.02, 0.15), vec2(0.13, 0.1), rag) * 0.7); // Vaporum / Medii
        // Tycho: a bright young crater in the south
        float tycho = smoothstep(0.07, 0.02, length(p - vec2(-0.1, -0.74)));
        float albedo = mix(1.0, 0.48, maria) * (0.86 + 0.28 * fine) + 0.25 * tycho;
        float limb = mix(0.78, 1.0, sqrt(1.0 - r2));
        float edge = 1.0 - smoothstep(0.93, 1.0, r2);
        vec3 c = uMoonColor * (albedo * limb * lit + 0.012) * edge;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #ifdef ENV_FOG_PARS
        #include <fog_fragment>
        #endif
      }`,
  });
  const moon = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), moonMaterial);
  moon.name = 'env-moon';
  moon.frustumCulled = false;
  moon.renderOrder = -998;
  moon.userData.envSky = true; // (see stars)
  scene.add(moon);

  // ---------------------------------------------------------------- environment map (PMREM)
  const envUniforms = {
    uLut: { value: lutTarget.texture },
    uGround: { value: new THREE.Vector3(0.05, 0.05, 0.05) },
    uHorizon: { value: new THREE.Vector3(0.2, 0.2, 0.2) },
  };
  const envMaterial = new THREE.ShaderMaterial({
    name: 'env-sky-envmap',
    uniforms: envUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform sampler2D uLut;
      uniform vec3 uGround;
      uniform vec3 uHorizon;
      varying vec3 vDir;
      ${SKY_LOOKUP}
      void main() {
        vec3 d = normalize(vDir);
        vec3 c = skyLUT(uLut, d);
        // below the horizon: lit ground/sea, hazing into the horizon colour
        if (d.y < 0.0) c = mix(uHorizon, uGround, smoothstep(0.0, -0.25, d.y));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const envScene = new THREE.Scene();
  const envSphere = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), envMaterial);
  envSphere.frustumCulled = false;
  envScene.add(envSphere);
  const cubeTarget = new THREE.WebGLCubeRenderTarget(32, { type: THREE.HalfFloatType, generateMipmaps: false });
  const cubeCamera = new THREE.CubeCamera(0.5, 100, cubeTarget);
  const pmrem = new THREE.PMREMGenerator(renderer);
  let pmremTarget = null;

  function renderEnvironment() {
    const prevXr = renderer.xr.enabled;
    renderer.xr.enabled = false;
    cubeCamera.update(renderer, envScene);
    renderer.xr.enabled = prevXr;
    pmremTarget = pmrem.fromCubemap(cubeTarget.texture, pmremTarget);
    scene.environment = pmremTarget.texture;
  }

  const _sunDisc = new THREE.Vector3();
  return {
    dome,
    stars,
    moon,
    lutTexture: lutTarget.texture,
    renderLUT,
    renderEnvironment,
    /**
     * Applies a palette (palette.js) + altitude to the LUT uniforms and the visible sky objects.
     * Does NOT re-render the LUT (call renderLUT when the result differs noticeably).
     */
    setPalette(p, NIGHT, altitude) {
      const I = ATMOSPHERE.sunIrradiance;
      const sun = p.sunDir;
      const moonD = p.moonDir;
      lutUniforms.uSunDir.value.set(sun.x, sun.y, sun.z);
      lutUniforms.uSunE.value.set(I, I, I).multiplyScalar(p.sunElevation > -12 ? 1 : 0);
      lutUniforms.uMoonDir.value.set(moonD.x, moonD.y, moonD.z);
      const moonSky = p.moonElevation > -3 && p.nightFactor > 0.05 ? NIGHT.moonSky * I * p.moonIllumination * p.nightFactor : 0;
      lutUniforms.uMoonE.value.set(moonSky * 0.8, moonSky * 0.9, moonSky);
      lutUniforms.uAlt.value = Math.min(Math.max(altitude, 0), 12000);
      lutUniforms.uNight.value = p.nightFactor;
      lutUniforms.uNightZenith.value.fromArray(NIGHT.skyZenith);
      lutUniforms.uNightHorizon.value.fromArray(NIGHT.skyHorizon);
      lutUniforms.uCityGlow.value.fromArray(NIGHT.cityGlow);
      lutUniforms.uTwilight.value = p.twilight;
      lutUniforms.uTwiZenith.value.fromArray(NIGHT.twilightZenith);
      lutUniforms.uTwiHorizon.value.fromArray(NIGHT.twilightHorizon);

      domeUniforms.uSunDir.value.set(sun.x, sun.y, sun.z);
      const T = p.sunTransmittance;
      _sunDisc.set(T[0], T[1], T[2]).multiplyScalar(14);
      domeUniforms.uSunDisc.value.copy(_sunDisc);
      domeUniforms.uHorizonShade.value.set(0.55, 0.6, 0.66);

      starUniforms.uCelestial.value.set(...rowMajor(p.sky.celestial));
      starUniforms.uVisible.value = Math.pow(p.nightFactor, 2.5) * (1 - 0.35 * p.moonIllumination * (p.moonElevation > 0 ? 1 : 0));
      // stars + moon stay `visible` (their shaders output nothing when off): toggling visibility would
      // compile their programs mid-flight at the first dusk instead of during loading

      moonUniforms.uMoonDir.value.set(moonD.x, moonD.y, moonD.z);
      moonUniforms.uSunDir.value.set(sun.x, sun.y, sun.z);
      // the disc: reddened by the air mass near the horizon (no artistic blue tint), bright by night
      // but below the tone curve's shoulder (~1.8 after the night exposure) so its grey maria still
      // read; a pale ghost by day (it is up in the morning)
      const mt = p.moon.transmittance;
      const mb = (0.55 + 0.45 * p.nightFactor) / Math.max(0.35, Math.max(...mt));
      const moonOn = p.moonElevation > -2 ? 1 : 0;
      moonUniforms.uMoonColor.value.set(mt[0] * mb, mt[1] * mb * 0.97, mt[2] * mb * 0.92).multiplyScalar(moonOn);

      envUniforms.uGround.value.fromArray(p.hemi.ground).multiplyScalar(1 / Math.PI);
      envUniforms.uHorizon.value.fromArray(p.horizon);
    },
    update(dt, camera) {
      camera.getWorldPosition(dome.position);
      starUniforms.uTime.value += dt;
      starUniforms.uPixel.value = renderer.getPixelRatio();
    },
    dispose() {
      for (const o of [dome, stars, moon]) {
        scene.remove(o);
        o.geometry.dispose();
        o.material.dispose();
      }
      lutTarget.dispose();
      lutMaterial.dispose();
      lutQuad.geometry.dispose();
      envMaterial.dispose();
      envSphere.geometry.dispose();
      cubeTarget.dispose();
      pmremTarget?.dispose();
      pmrem.dispose();
      if (scene.environment === pmremTarget?.texture) scene.environment = null;
    },
  };
}

/** Column-major 3x3 array -> row-major arguments for Matrix3.set(). */
function rowMajor(c) {
  return [c[0], c[3], c[6], c[1], c[4], c[7], c[2], c[5], c[8]];
}
