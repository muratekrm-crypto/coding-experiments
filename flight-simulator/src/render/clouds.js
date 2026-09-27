// Volumetric cumulus: a ray-marched cloud layer rendered at reduced resolution as a post pass. Shapes come from a baked
// tileable 3D Perlin-Worley noise and a drifting 2D weather map (coverage and cloud height); lighting uses Beer-Lambert
// transmittance toward the sun with a powder term, a two-lobe Henyey-Greenstein phase (silver linings), sky ambient,
// and the same height fog as the rest of the scene. The ray stops at the scene depth (log depth), so mountains and
// towers poke through, and clouds never draw over nearer geometry.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { renderer, camera, quality, addPostPass } from '../core/engine.js';
import { bake2D } from './textures.js';
import { GU } from '../core/materials.js';

const N3 = 96;
const NOISE3 = /* glsl */`
vec3 h33(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float perlin3(vec3 p, float per){ vec3 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6. - 15.) + 10.); float n[8];
  for (int k = 0; k < 8; k++){ vec3 o = vec3(k & 1, (k >> 1) & 1, (k >> 2) & 1); vec3 g = h33(mod(i + o, per)) * 2. - 1.; n[k] = dot(g, f - o); }
  return mix(mix(mix(n[0], n[1], u.x), mix(n[2], n[3], u.x), u.y), mix(mix(n[4], n[5], u.x), mix(n[6], n[7], u.x), u.y), u.z) * .5 + .5; }
float worley3(vec3 p, float per){ vec3 i = floor(p), f = fract(p); float d = 8.;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec3 o = vec3(x, y, z); vec3 r = o + h33(mod(i + o, per)) - f; d = min(d, dot(r, r)); }
  return 1. - sqrt(d); }
float wfbm(vec3 p, float per){ return worley3(p, per) * .625 + worley3(p * 2., per * 2.) * .25 + worley3(p * 4., per * 4.) * .125; }
float pfbm(vec3 p, float per){ float a = 0., w = .5, t = 0.; for (int k = 0; k < 4; k++){ a += w * perlin3(p, per); t += w; p *= 2.; per *= 2.; w *= .5; } return a / t; }
`;
/** bake the tileable 3D noise: r = Perlin-Worley, g/b/a = Worley fBm at increasing frequency */
function bakeNoise3D() {
  const rt = new THREE.WebGL3DRenderTarget(N3, N3, N3, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const tex = rt.texture; tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping;
  const mat = new THREE.ShaderMaterial({
    uniforms: { uZ: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `precision highp float; varying vec2 vUv; uniform float uZ;\n${NOISE3}\nvoid main(){
      vec3 p = vec3(vUv, uZ);
      float pw = pfbm(p * 4., 4.), w = wfbm(p * 4., 4.);
      float base = clamp(pw - (1. - w) * .55, 0., 1.) * 1.35;               // Perlin-Worley
      gl_FragColor = vec4(base, wfbm(p * 6., 6.), wfbm(p * 12., 12.), wfbm(p * 20., 20.)); }`,
    depthTest: false, depthWrite: false,
  });
  const q = new FullScreenQuad(mat), prev = renderer.getRenderTarget();
  for (let z = 0; z < N3; z++) { mat.uniforms.uZ.value = (z + 0.5) / N3; renderer.setRenderTarget(rt, z); q.render(renderer); }
  renderer.setRenderTarget(prev); mat.dispose(); q.dispose();
  return tex;
}

export const clouds = { enabled: true, coverage: 0.42, base: 1500, top: 3300, wind: new THREE.Vector2(9, 3), offset: new THREE.Vector2(), pass: null };
export const WEATHER = { clear: 0.0, few: 0.28, scattered: 0.42, broken: 0.6, overcast: 0.85 };

class CloudPass extends Pass {
  constructor() {
    super();
    this.needsSwap = true;
    const weather = bake2D(512, `vec4 bake(vec2 uv){ float c = fbmP(uv * 5., 5., 5); float d = fbmP(uv * 13. + 3.7, 13., 4); float h = fbmP(uv * 3. + 9.1, 3., 3);
      return vec4(clamp((c - .38) * 2.2 + (d - .5) * .7, 0., 1.), h, d, 1.); }`);
    weather.wrapS = weather.wrapT = THREE.RepeatWrapping;
    const noise = bakeNoise3D();
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.u = {
      tDepth: { value: null }, tNoise: { value: noise }, tWeather: { value: weather },
      uInvProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() }, uCamPos: { value: new THREE.Vector3() },
      uLogFar: { value: 1 }, uBase: { value: clouds.base }, uTop: { value: clouds.top }, uCoverage: { value: clouds.coverage }, uOffset: { value: clouds.offset },
      uSunDir: GU.sunDir, uSunCol: { value: new THREE.Color() }, uAmbTop: { value: new THREE.Color() }, uAmbBot: { value: new THREE.Color() },
      uFogCol: { value: new THREE.Color() }, uFogDens: { value: 3e-5 }, uFogH: { value: 1500 }, uSteps: { value: 48 }, uFrame: { value: 0 }, uRes: { value: new THREE.Vector2() },
    };
    this.march = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: this.u, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: /* glsl */`
precision highp float; precision highp sampler3D;
varying vec2 vUv;
uniform sampler2D tDepth, tWeather; uniform sampler3D tNoise;
uniform mat4 uInvProj, uCamWorld; uniform vec3 uCamPos, uSunDir, uSunCol, uAmbTop, uAmbBot, uFogCol;
uniform float uLogFar, uBase, uTop, uCoverage, uFogDens, uFogH, uSteps, uFrame; uniform vec2 uOffset, uRes;
float remap(float v, float a, float b, float c, float d){ return c + (v - a) / max(b - a, 1e-4) * (d - c); }
float hg(float c, float g){ float g2 = g * g; return (1. - g2) / (4. * 3.14159 * pow(1. + g2 - 2. * g * c, 1.5)); }
float density(vec3 p, bool detail){
  float h = (p.y - uBase) / (uTop - uBase); if (h < 0. || h > 1.) return 0.;
  vec4 w = texture(tWeather, (p.xz + uOffset) / 36000.);
  float cov = clamp(uCoverage + (w.r - .32) * .8, 0., 1.);
  if (cov < .002) return 0.;
  float topH = mix(.4, 1., w.g * w.g);                                       // some clouds tower higher than others
  float grad = smoothstep(0., .08, h) * (1. - smoothstep(topH * .5, topH, h));
  vec4 n = texture(tNoise, (p + vec3(uOffset.x, 0., uOffset.y) * .3) / 3800.);
  float s = n.r * .7 + (n.g * .625 + n.b * .25 + n.a * .125) * .3;
  float d = clamp((s * mix(.55, 1., grad) - (1. - cov) * .85) / .16, 0., 1.) * grad;
  if (detail && d > 0.) { vec4 m = texture(tNoise, p / 900. + vec3(.3, .1, .7)); float e = m.g * .625 + m.b * .25 + m.a * .125; d = clamp(remap(d, e * .28 * (1. - h * .5), 1., 0., 1.), 0., 1.); }
  return d;
}
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main(){
  float dz = texture(tDepth, vUv).r;
  vec4 v = uInvProj * vec4(vUv * 2. - 1., 1., 1.); vec3 dv = normalize(v.xyz / v.w);
  vec3 dir = normalize((uCamWorld * vec4(dv, 0.)).xyz);
  float viewZ = dz >= .99999 ? 1e9 : exp2(dz * uLogFar) - 1.;
  float sceneT = viewZ / max(1e-4, -dv.z);
  // intersect the cloud slab
  float t0, t1;
  if (abs(dir.y) < 1e-4) { if (uCamPos.y < uBase || uCamPos.y > uTop) { gl_FragColor = vec4(0., 0., 0., 1.); return; } t0 = 0.; t1 = 60000.; }
  else { float a = (uBase - uCamPos.y) / dir.y, b = (uTop - uCamPos.y) / dir.y; t0 = max(0., min(a, b)); t1 = max(a, b); }
  t1 = min(t1, min(sceneT, 90000.)); if (t1 <= t0) { gl_FragColor = vec4(0., 0., 0., 1.); return; }
  float len = min(t1 - t0, 30000.), steps = uSteps, dt = len / steps;
  float jit = ign(gl_FragCoord.xy + uFrame * 5.588238);
  float T = 1., mu = dot(dir, uSunDir), ph = mix(hg(mu, .75), hg(mu, -.25), .35) * 3.;
  vec3 L = vec3(0.); float tSum = 0., wSum = 0.;
  for (int i = 0; i < 96; i++) {
    if (float(i) >= steps || T < .02) break;
    float t = t0 + (float(i) + jit) * dt; vec3 p = uCamPos + dir * t;
    float d = density(p, t < 12000.);
    if (d > .002) {
      float sig = d * .045;
      // light march toward the sun
      float od = 0.; for (int k = 1; k <= 5; k++) { float s = float(k * k) * 42.; od += density(p + uSunDir * s, false) * (float(k * 2 - 1) * 42.); }
      float sunT = exp(-od * .045 * .9), powder = 1. - exp(-od * .045 * 2.);
      float h = clamp((p.y - uBase) / (uTop - uBase), 0., 1.);
      vec3 S = uSunCol * sunT * (ph * mix(1., powder, .6) * 2.2) + mix(uAmbBot, uAmbTop, h) * (.7 + .3 * h);
      float a = exp(-sig * dt);
      L += T * S * (1. - a); tSum += t * T * (1. - a); wSum += T * (1. - a); T *= a;
    }
  }
  // aerial perspective between the camera and the cloud
  if (wSum > 0.) { float tm = tSum / wSum; vec3 pm = uCamPos + dir * tm;
    float h0 = max(uCamPos.y, 0.), h1 = max(pm.y, 0.), dh = h1 - h0, e0 = exp(-h0 / uFogH);
    float avg = abs(dh) > .5 ? uFogDens * uFogH * (e0 - exp(-h1 / uFogH)) / dh : uFogDens * e0;
    float f = 1. - exp(-avg * tm); L = mix(L, uFogCol * (1. - T), f); }
  gl_FragColor = vec4(L, T);
}`,
    }));
    this.comp = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { tScene: { value: null }, tCloud: { value: this.rt.texture }, uTexel: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      // upsample with a small tent blur: smooths the low-resolution, jittered cloud buffer
      fragmentShader: `uniform sampler2D tScene, tCloud; uniform vec2 uTexel; varying vec2 vUv;
        void main(){ vec4 s = texture2D(tScene, vUv), c = vec4(0.); float w = 0.;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { float k = (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); c += texture2D(tCloud, vUv + vec2(x, y) * uTexel * 1.2) * k; w += k; }
          c /= w;
          // never let a NaN / Inf pixel reach the bloom chain, where it would spread into black blotches
          if (!(s.r == s.r && s.g == s.g && s.b == s.b)) s.rgb = vec3(0.); if (!(c.r == c.r && c.g == c.g && c.b == c.b && c.a == c.a)) c = vec4(0., 0., 0., 1.);
          gl_FragColor = vec4(min(s.rgb * clamp(c.a, 0., 1.) + max(c.rgb, 0.), vec3(6e4)), 1.); }`,
    }));
  }
  setSize(w, h) { const k = quality.cloudRes[quality.level]; this.rt.setSize(Math.max(4, Math.round(w * k)), Math.max(4, Math.round(h * k))); this.u.uRes.value.set(this.rt.width, this.rt.height); this.comp.material.uniforms.uTexel.value.set(1 / this.rt.width, 1 / this.rt.height); }
  render(r, writeBuffer, readBuffer) {
    const u = this.u;
    if (!clouds.enabled || clouds.coverage <= 0.01) this.clearCloud(r);
    else {
      u.tDepth.value = readBuffer.depthTexture;
      u.uInvProj.value.copy(camera.projectionMatrixInverse); u.uCamWorld.value.copy(camera.matrixWorld); u.uCamPos.value.copy(camera.position);
      u.uLogFar.value = Math.log2(camera.far + 1); u.uCoverage.value = clouds.coverage; u.uBase.value = clouds.base; u.uTop.value = clouds.top;
      u.uSteps.value = quality.cloudSteps[quality.level]; u.uFrame.value = (u.uFrame.value + 1) % 64;
      r.setRenderTarget(this.rt); this.march.render(r);
    }
    this.comp.material.uniforms.tScene.value = readBuffer.texture;
    r.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.comp.render(r);
  }
  clearCloud(r) { r.setRenderTarget(this.rt); r.setClearColor(0x000000, 1); r.clear(true, false, false); r.setClearColor(0x000000, 0); }
}
/** colours for the clouds from the current atmosphere (called when the sky changes) */
export function updateCloudLighting(sunCol, sunI, ambTop, ambBot, fogCol, fogDens, fogH) {
  if (!clouds.pass) return; const u = clouds.pass.u;
  u.uSunCol.value.copy(sunCol).multiplyScalar(sunI); u.uAmbTop.value.copy(ambTop); u.uAmbBot.value.copy(ambBot); u.uFogCol.value.copy(fogCol); u.uFogDens.value = fogDens; u.uFogH.value = fogH;
}
export function updateClouds(dt) { clouds.offset.addScaledVector(clouds.wind, dt); GU.cloudOff.value.copy(clouds.offset); GU.cloudCov.value = clouds.enabled ? clouds.coverage : 0; GU.cloudBase.value = clouds.base; GU.cloudTop.value = clouds.top; }
export function initClouds() { clouds.pass = new CloudPass(); addPostPass(clouds.pass); GU.cloudW.value = clouds.pass.u.tWeather.value; GU.cloudN.value = clouds.pass.u.tNoise.value; return clouds; }
