// Post-processing for the ink look: outline extraction from depth + normals,
// bloom, light shafts, depth of field, filmic grading, paper and film grain.
import * as THREE from "../vendor/three.module.min.js";

const VERT = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const COMMON = /* glsl */ `
varying vec2 vUv;
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * vnoise(p); p *= 2.03; a *= 0.5; } return v; }
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
`;

function fsMat(frag, uniforms) {
  return new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: COMMON + frag, uniforms,
    depthTest: false, depthWrite: false,
  });
}

const BRIGHT = /* glsl */ `
uniform sampler2D tColor; uniform vec2 uTexel; uniform float uThreshold;
void main() {
  vec3 c = vec3(0.0);
  c += texture2D(tColor, vUv + uTexel * vec2(-1.0, -1.0)).rgb;
  c += texture2D(tColor, vUv + uTexel * vec2( 1.0, -1.0)).rgb;
  c += texture2D(tColor, vUv + uTexel * vec2(-1.0,  1.0)).rgb;
  c += texture2D(tColor, vUv + uTexel * vec2( 1.0,  1.0)).rgb;
  c *= 0.25;
  float l = luma(c);
  float knee = uThreshold * 0.5;
  float soft = clamp(l - uThreshold + knee, 0.0, 2.0 * knee);
  soft = soft * soft / (4.0 * knee + 1e-4);
  float w = max(soft, l - uThreshold) / max(l, 1e-4);
  gl_FragColor = vec4(min(c * w, vec3(40.0)), 1.0);
}`;

const DOWN = /* glsl */ `
uniform sampler2D tSrc; uniform vec2 uTexel;
void main() {
  vec3 c = texture2D(tSrc, vUv).rgb * 0.5;
  c += texture2D(tSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb * 0.125;
  c += texture2D(tSrc, vUv + uTexel * vec2( 1.0, -1.0)).rgb * 0.125;
  c += texture2D(tSrc, vUv + uTexel * vec2(-1.0,  1.0)).rgb * 0.125;
  c += texture2D(tSrc, vUv + uTexel * vec2( 1.0,  1.0)).rgb * 0.125;
  gl_FragColor = vec4(c, 1.0);
}`;

const UP = /* glsl */ `
uniform sampler2D tSrc; uniform sampler2D tBase; uniform vec2 uTexel; uniform float uRadius;
void main() {
  vec2 o = uTexel * uRadius;
  vec3 c = texture2D(tSrc, vUv).rgb * 4.0;
  c += texture2D(tSrc, vUv + vec2(-o.x, 0.0)).rgb * 2.0 + texture2D(tSrc, vUv + vec2(o.x, 0.0)).rgb * 2.0;
  c += texture2D(tSrc, vUv + vec2(0.0, -o.y)).rgb * 2.0 + texture2D(tSrc, vUv + vec2(0.0, o.y)).rgb * 2.0;
  c += texture2D(tSrc, vUv + o).rgb + texture2D(tSrc, vUv - o).rgb + texture2D(tSrc, vUv + vec2(o.x, -o.y)).rgb + texture2D(tSrc, vUv + vec2(-o.x, o.y)).rgb;
  c /= 16.0;
  gl_FragColor = vec4(texture2D(tBase, vUv).rgb + c, 1.0);
}`;

const RAYS = /* glsl */ `
uniform sampler2D tSrc; uniform vec2 uLight; uniform float uDecay, uDensity;
void main() {
  vec2 d = (vUv - uLight) * uDensity / 48.0;
  vec2 uv = vUv;
  float illum = 1.0; vec3 acc = vec3(0.0);
  float j = hash12(gl_FragCoord.xy);
  uv -= d * j;
  for (int i = 0; i < 48; i++) { uv -= d; acc += texture2D(tSrc, clamp(uv, 0.001, 0.999)).rgb * illum; illum *= uDecay; }
  gl_FragColor = vec4(acc / 48.0, 1.0);
}`;

const COMPOSITE = /* glsl */ `
#include <packing>
uniform sampler2D tColor, tNormal, tDepth, tBloom, tRays;
uniform vec2 uRes; uniform float uNear, uFar, uTime;
uniform float uLineW, uLineAmt, uBloomAmt, uRaysAmt, uFogDensity, uLineFar;
uniform vec3 uInk, uFogColor, uBloomTint;
float linDepth(vec2 uv) { return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, uNear, uFar); }
vec3 nrm(vec2 uv) { return texture2D(tNormal, uv).xyz * 2.0 - 1.0; }
void main() {
  vec3 col = texture2D(tColor, vUv).rgb;
  // wobbling, hand-drawn line width
  float wv = 0.7 + 0.6 * vnoise(vUv * uRes / 70.0 + floor(uTime * 8.0) * 3.1);
  vec2 px = uLineW * wv / uRes;
  float d0 = linDepth(vUv);
  float dl = linDepth(vUv - vec2(px.x, 0.0)), dr = linDepth(vUv + vec2(px.x, 0.0));
  float du = linDepth(vUv + vec2(0.0, px.y)), dd = linDepth(vUv - vec2(0.0, px.y));
  float lap = abs(dl + dr + du + dd - 4.0 * d0) / max(d0, 1e-3);
  float eDepth = smoothstep(0.018, 0.05, lap);
  vec3 n0 = nrm(vUv);
  float a0 = texture2D(tNormal, vUv).a;
  float nd = max(max(1.0 - dot(n0, nrm(vUv - vec2(px.x, 0.0))), 1.0 - dot(n0, nrm(vUv + vec2(px.x, 0.0)))),
                 max(1.0 - dot(n0, nrm(vUv + vec2(0.0, px.y))), 1.0 - dot(n0, nrm(vUv - vec2(0.0, px.y)))));
  float eNorm = smoothstep(0.28, 0.55, nd) * a0 * step(0.015, a0);
  float edge = max(eDepth, eNorm * 0.75);
  edge *= 1.0 - smoothstep(uLineFar * 0.35, uLineFar, d0);
  float fogAmt = 1.0 - exp(-uFogDensity * uFogDensity * d0 * d0);
  vec3 lineCol = mix(uInk, uFogColor, clamp(fogAmt * 1.1, 0.0, 1.0));
  col = mix(col, lineCol, clamp(edge * uLineAmt, 0.0, 1.0));
  col += texture2D(tBloom, vUv).rgb * uBloomAmt * uBloomTint;
  col += texture2D(tRays, vUv).rgb * uRaysAmt;
  gl_FragColor = vec4(col, d0);
}`;

const DOF = /* glsl */ `
#include <packing>
uniform sampler2D tSrc, tDepth; uniform vec2 uRes; uniform float uNear, uFar, uFocus, uAperture, uMaxBlur;
float linDepth(vec2 uv) { return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, uNear, uFar); }
float coc(float d) { return clamp(abs(d - uFocus) / max(d, 1e-3) * uAperture, 0.0, 1.0) * uMaxBlur; }
void main() {
  float d0 = linDepth(vUv);
  float c0 = coc(d0);
  vec3 acc = texture2D(tSrc, vUv).rgb; float wsum = 1.0;
  if (c0 > 0.35) {
    float ang = hash12(gl_FragCoord.xy) * 6.2831;
    for (int i = 1; i < 22; i++) {
      float r = sqrt(float(i) / 22.0) * c0;
      float a = float(i) * 2.39996 + ang;
      vec2 uv = vUv + vec2(cos(a), sin(a)) * r / uRes;
      float ds = linDepth(uv);
      float cs = coc(ds);
      float w = ds < d0 ? smoothstep(0.0, 1.0, cs / max(r, 0.5)) : 1.0;
      acc += texture2D(tSrc, uv).rgb * w; wsum += w;
    }
  }
  gl_FragColor = vec4(acc / wsum, 1.0);
}`;

const FINAL = /* glsl */ `
uniform sampler2D tSrc, tPrev; uniform vec2 uRes; uniform float uTime, uPrevMix;
uniform float uExposure, uContrast, uSat, uVignette, uGrain, uPaper, uFade, uCA;
uniform vec3 uShadowTint, uHighTint, uFlash, uLift;
vec3 aces(vec3 x) { const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14; return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0); }
vec3 toSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
void main() {
  vec2 cuv = vUv - 0.5;
  float r2 = dot(cuv, cuv);
  vec3 col;
  col.r = texture2D(tSrc, vUv - cuv * r2 * uCA).r;
  col.g = texture2D(tSrc, vUv).g;
  col.b = texture2D(tSrc, vUv + cuv * r2 * uCA).b;
  col = aces(col * uExposure);
  float l = luma(col);
  col = mix(vec3(l), col, uSat);
  col = mix(col * uShadowTint * 1.6, col, smoothstep(0.0, 0.45, l));
  col = mix(col, col * uHighTint * 1.25, smoothstep(0.35, 1.0, l));
  col = clamp((col - 0.5) * uContrast + 0.5, 0.0, 1.0);
  col = col + uLift * (1.0 - col);
  vec2 asp = vec2(uRes.x / uRes.y, 1.0);
  float v = length(cuv * asp * vec2(0.62, 1.0));
  col *= mix(1.0, 1.0 - uVignette, smoothstep(0.28, 0.95, v));
  // paper tooth and film grain
  float paper = fbm(vUv * asp * 9.0) - 0.5 + (hash12(floor(vUv * uRes * 0.5)) - 0.5) * 0.35;
  col *= 1.0 + paper * uPaper * (0.35 + l);
  float g = hash12(vUv * uRes + fract(uTime * 17.13) * 311.0) - 0.5;
  col += g * uGrain * (0.25 + 0.75 * (1.0 - abs(l - 0.45) * 1.6));
  col += uFlash;
  col *= 1.0 - uFade;
  col = clamp(col, 0.0, 1.0);
  if (uPrevMix > 0.0) col = mix(col, texture2D(tPrev, vUv).rgb, uPrevMix);
  gl_FragColor = vec4(toSRGB(col) + (hash12(gl_FragCoord.xy + 7.0) - 0.5) / 255.0, 1.0);
}`;

const COPY = /* glsl */ `uniform sampler2D tSrc; void main() { gl_FragColor = texture2D(tSrc, vUv); }`;

export const defaultGrade = {
  exposure: 1.05, contrast: 1.16, sat: 0.74, vignette: 0.45, grain: 0.03, paper: 0.06, ca: 0.008,
  shadowTint: [0.62, 0.72, 0.86], highTint: [1.0, 0.95, 0.84], lift: [0.012, 0.012, 0.018],
  lineW: 1.9, lineAmt: 1.0, lineFar: 260, bloom: 0.5, bloomThreshold: 1.35, bloomTint: [1.0, 0.86, 0.7],
  rays: 0, raysDecay: 0.965, raysDensity: 0.9, raysPos: [0.5, 0.7],
  fogColor: [0.1, 0.11, 0.13], fogDensity: 0.0,
  focus: 8, aperture: 0, maxBlur: 9,
};

const normalMats = new Map();
function normalMatFor(w) {
  const k = Math.round(w * 20) / 20;
  if (normalMats.has(k)) return normalMats.get(k);
  const m = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(/#ifdef OPAQUE\s*gl_FragColor\.a = 1\.0;\s*#endif/, `gl_FragColor.a = ${Math.max(0.02, k).toFixed(3)};`);
  };
  m.customProgramCacheKey = () => "nw" + k;
  normalMats.set(k, m);
  return m;
}

export class Post {
  constructor(renderer) {
    this.r = renderer;
    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    this.normalMat = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });
    this.w = 0; this.h = 0;
    this.m = {
      bright: fsMat(BRIGHT, { tColor: { value: null }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 1 } }),
      down: fsMat(DOWN, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } }),
      up: fsMat(UP, { tSrc: { value: null }, tBase: { value: null }, uTexel: { value: new THREE.Vector2() }, uRadius: { value: 1 } }),
      rays: fsMat(RAYS, { tSrc: { value: null }, uLight: { value: new THREE.Vector2(0.5, 0.5) }, uDecay: { value: 0.96 }, uDensity: { value: 0.9 } }),
      comp: fsMat(COMPOSITE, {
        tColor: { value: null }, tNormal: { value: null }, tDepth: { value: null }, tBloom: { value: null }, tRays: { value: null },
        uRes: { value: new THREE.Vector2() }, uNear: { value: 0.1 }, uFar: { value: 500 }, uTime: { value: 0 },
        uLineW: { value: 1.3 }, uLineAmt: { value: 1 }, uLineFar: { value: 260 }, uBloomAmt: { value: 1 }, uRaysAmt: { value: 0 },
        uFogDensity: { value: 0 }, uInk: { value: new THREE.Color(0.01, 0.01, 0.012) }, uFogColor: { value: new THREE.Color() },
        uBloomTint: { value: new THREE.Color(1, 0.9, 0.75) },
      }),
      dof: fsMat(DOF, {
        tSrc: { value: null }, tDepth: { value: null }, uRes: { value: new THREE.Vector2() }, uNear: { value: 0.1 }, uFar: { value: 500 },
        uFocus: { value: 8 }, uAperture: { value: 0 }, uMaxBlur: { value: 8 },
      }),
      final: fsMat(FINAL, {
        tSrc: { value: null }, tPrev: { value: null }, uPrevMix: { value: 0 }, uRes: { value: new THREE.Vector2() }, uTime: { value: 0 },
        uExposure: { value: 1 }, uContrast: { value: 1.1 }, uSat: { value: 0.7 }, uVignette: { value: 0.5 }, uGrain: { value: 0.06 },
        uPaper: { value: 0.1 }, uFade: { value: 0 }, uCA: { value: 0.01 },
        uShadowTint: { value: new THREE.Color() }, uHighTint: { value: new THREE.Color() }, uFlash: { value: new THREE.Color(0, 0, 0) },
        uLift: { value: new THREE.Color() },
      }),
      copy: fsMat(COPY, { tSrc: { value: null } }),
    };
  }

  setSize(w, h) {
    w = Math.max(2, Math.floor(w)); h = Math.max(2, Math.floor(h));
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h;
    this.dispose();
    const hf = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    const depthTex = new THREE.DepthTexture(w, h);
    depthTex.type = THREE.UnsignedIntType;
    this.rtNormal = new THREE.WebGLRenderTarget(w, h, { ...hf, depthTexture: depthTex });
    this.rtColor = new THREE.WebGLRenderTarget(w, h, { ...hf, samples: 4 });
    this.rtComp = new THREE.WebGLRenderTarget(w, h, hf);
    this.rtDof = new THREE.WebGLRenderTarget(w, h, hf);
    this.rtPrev = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.down = []; this.up = [];
    let bw = w, bh = h;
    for (let i = 0; i < 6; i++) {
      bw = Math.max(1, Math.floor(bw / 2)); bh = Math.max(1, Math.floor(bh / 2));
      this.down.push(new THREE.WebGLRenderTarget(bw, bh, hf));
      this.up.push(new THREE.WebGLRenderTarget(bw, bh, hf));
    }
    this.rtRays = new THREE.WebGLRenderTarget(Math.floor(w / 2), Math.floor(h / 2), hf);
  }

  dispose() {
    for (const k of ["rtNormal", "rtColor", "rtComp", "rtDof", "rtPrev", "rtRays"]) if (this[k]) this[k].dispose();
    for (const rt of this.down || []) rt.dispose();
    for (const rt of this.up || []) rt.dispose();
  }

  quadPass(material, target) {
    this.quad.material = material;
    this.r.setRenderTarget(target);
    this.r.render(this.scene, this.cam);
  }

  // g: grade/effect settings (see defaultGrade). opts.prevMix for dissolves.
  render(scene, camera, g, time, opts = {}) {
    const r = this.r;
    const m = this.m;
    const w = this.w, h = this.h;
    // 1. normals + depth of solid geometry (layer 0); alpha carries each material's crease-line weight
    const bg = scene.background;
    const oldMask = camera.layers.mask;
    camera.layers.set(0);
    const swapped = [];
    scene.traverse((o) => {
      if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
      const lw = o.material.userData?.lineW ?? 1;
      swapped.push([o, o.material]);
      o.material = o.material.userData?.normalMat || normalMatFor(lw);
    });
    scene.background = null;
    const shadowAuto = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    r.setClearColor(0x8080ff, 0);
    r.setRenderTarget(this.rtNormal);
    r.clear();
    r.render(scene, camera);
    r.shadowMap.autoUpdate = shadowAuto;
    for (const [o, mat] of swapped) o.material = mat;
    scene.background = bg;
    camera.layers.mask = oldMask;
    // 2. colour
    r.setClearColor(0x000000, 1);
    r.setRenderTarget(this.rtColor);
    r.clear();
    r.render(scene, camera);
    // 3. bloom
    m.bright.uniforms.tColor.value = this.rtColor.texture;
    m.bright.uniforms.uTexel.value.set(1 / w, 1 / h);
    m.bright.uniforms.uThreshold.value = g.bloomThreshold;
    this.quadPass(m.bright, this.down[0]);
    for (let i = 1; i < this.down.length; i++) {
      m.down.uniforms.tSrc.value = this.down[i - 1].texture;
      m.down.uniforms.uTexel.value.set(1 / this.down[i - 1].width, 1 / this.down[i - 1].height);
      this.quadPass(m.down, this.down[i]);
    }
    const n = this.down.length;
    // top of the chain: copy
    m.copy.uniforms.tSrc.value = this.down[n - 1].texture;
    this.quadPass(m.copy, this.up[n - 1]);
    for (let i = n - 2; i >= 0; i--) {
      m.up.uniforms.tSrc.value = this.up[i + 1].texture;
      m.up.uniforms.tBase.value = this.down[i].texture;
      m.up.uniforms.uTexel.value.set(1 / this.up[i + 1].width, 1 / this.up[i + 1].height);
      m.up.uniforms.uRadius.value = 1.0;
      this.quadPass(m.up, this.up[i]);
    }
    // 4. light shafts
    if (g.rays > 0) {
      m.rays.uniforms.tSrc.value = this.down[0].texture;
      m.rays.uniforms.uLight.value.set(g.raysPos[0], g.raysPos[1]);
      m.rays.uniforms.uDecay.value = g.raysDecay;
      m.rays.uniforms.uDensity.value = g.raysDensity;
      this.quadPass(m.rays, this.rtRays);
    }
    // 5. composite: ink lines + bloom + shafts
    const cu = m.comp.uniforms;
    cu.tColor.value = this.rtColor.texture;
    cu.tNormal.value = this.rtNormal.texture;
    cu.tDepth.value = this.rtNormal.depthTexture;
    cu.tBloom.value = this.up[0].texture;
    cu.tRays.value = this.rtRays.texture;
    cu.uRes.value.set(w, h);
    cu.uNear.value = camera.near; cu.uFar.value = camera.far;
    cu.uTime.value = time;
    cu.uLineW.value = g.lineW * Math.max(0.75, h / 900);
    cu.uLineAmt.value = g.lineAmt;
    cu.uLineFar.value = g.lineFar;
    cu.uBloomAmt.value = g.bloom;
    cu.uBloomTint.value.setRGB(...g.bloomTint);
    cu.uRaysAmt.value = g.rays;
    cu.uFogDensity.value = g.fogDensity;
    cu.uFogColor.value.setRGB(...g.fogColor);
    this.quadPass(m.comp, this.rtComp);
    // 6. depth of field
    let img = this.rtComp;
    if (g.aperture > 0) {
      const du = m.dof.uniforms;
      du.tSrc.value = this.rtComp.texture;
      du.tDepth.value = this.rtNormal.depthTexture;
      du.uRes.value.set(w, h);
      du.uNear.value = camera.near; du.uFar.value = camera.far;
      du.uFocus.value = g.focus; du.uAperture.value = g.aperture; du.uMaxBlur.value = g.maxBlur * (h / 700);
      this.quadPass(m.dof, this.rtDof);
      img = this.rtDof;
    }
    // 7. grade to screen
    const fu = m.final.uniforms;
    fu.tSrc.value = img.texture;
    fu.tPrev.value = opts.target === this.rtPrev ? null : this.rtPrev.texture;
    fu.uPrevMix.value = opts.prevMix || 0;
    fu.uRes.value.set(w, h);
    fu.uTime.value = time;
    fu.uExposure.value = g.exposure;
    fu.uContrast.value = g.contrast;
    fu.uSat.value = g.sat;
    fu.uVignette.value = g.vignette;
    fu.uGrain.value = g.grain;
    fu.uPaper.value = g.paper;
    fu.uCA.value = g.ca;
    fu.uFade.value = opts.fade || 0;
    fu.uShadowTint.value.setRGB(...g.shadowTint);
    fu.uHighTint.value.setRGB(...g.highTint);
    fu.uLift.value.setRGB(...g.lift);
    const fl = opts.flash || [0, 0, 0];
    fu.uFlash.value.setRGB(fl[0], fl[1], fl[2]);
    this.quadPass(m.final, opts.target ?? null);
  }

  // Keep the current frame for cross-dissolves.
  capture(scene, camera, g, time) {
    this.render(scene, camera, g, time, { target: this.rtPrev });
  }
}
