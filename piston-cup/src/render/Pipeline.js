// Render pipeline: HDR (half-float) MSAA scene target -> [GTAO] -> camera motion blur (depth based) -> bloom
// -> filmic tone mapping (OutputPass) -> cinematic finish (grain, vignette, chromatic aberration, grade).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';

export const QUALITY = {
  low:    { pixelRatio: 0.75, msaa: 0, ao: false, bloom: false, motionBlur: false, shadows: 1024, grain: false },
  medium: { pixelRatio: 1.0,  msaa: 0, ao: false, bloom: true,  motionBlur: true,  shadows: 2048, grain: true, smaa: true },
  high:   { pixelRatio: 1.0,  msaa: 4, ao: false, bloom: true,  motionBlur: true,  shadows: 4096, grain: true },
  ultra:  { pixelRatio: 1.0,  msaa: 4, ao: true,  bloom: true,  motionBlur: true,  shadows: 4096, grain: true },
};

const MotionBlurShader = {
  name: 'CameraMotionBlur',
  uniforms: {
    tDiffuse: { value: null }, tDepth: { value: null },
    uInvViewProj: { value: new THREE.Matrix4() }, uPrevViewProj: { value: new THREE.Matrix4() },
    uStrength: { value: 0.3 }, uMaxBlur: { value: 0.016 }, uRadial: { value: 0 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform sampler2D tDepth;
    uniform mat4 uInvViewProj; uniform mat4 uPrevViewProj;
    uniform float uStrength; uniform float uMaxBlur; uniform float uRadial;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      float depth = texture2D(tDepth, vUv).x;
      vec4 ndc = vec4(vUv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
      vec4 wp = uInvViewProj * ndc; wp /= wp.w;
      vec4 pp = uPrevViewProj * wp; pp /= pp.w;
      vec2 vel = (ndc.xy - pp.xy) * 0.5 * uStrength;     // UV-space motion this frame
      // radial 'speed' blur toward the screen centre, stronger at the edges
      vec2 c = vUv - 0.5; float r2 = dot(c, c);
      vel += -c * uRadial * r2 * 2.0;
      float len = length(vel);
      if (len > uMaxBlur) vel *= uMaxBlur / len;
      if (len < 0.0004) { gl_FragColor = texture2D(tDiffuse, vUv); return; }
      const int N = 10;
      vec4 sum = vec4(0.0); float jitter = hash(gl_FragCoord.xy) - 0.5;
      for (int i = 0; i < N; i++) {
        float t = (float(i) + jitter) / float(N - 1) - 0.5;
        sum += texture2D(tDiffuse, vUv + vel * t);
      }
      gl_FragColor = sum / float(N);
    }`,
};

const ExposureShader = {
  name: 'Exposure',
  uniforms: { tDiffuse: { value: null }, uExposure: { value: 1 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uExposure; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv); gl_FragColor = vec4(c.rgb * uExposure, c.a); }`,
};

const FinishShader = {
  name: 'CinematicFinish',
  uniforms: {
    tDiffuse: { value: null }, uTime: { value: 0 }, uGrain: { value: 0.035 }, uVignette: { value: 0.32 },
    uCA: { value: 0.0009 }, uSaturation: { value: 1.08 }, uContrast: { value: 0.10 }, uWarmth: { value: 0.015 },
    uAspect: { value: 1.7777 }, uFlash: { value: 0 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uTime, uGrain, uVignette, uCA, uSaturation, uContrast, uWarmth, uAspect, uFlash;
    varying vec2 vUv;
    float hash(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
    void main(){
      vec2 c = vUv - 0.5; c.x *= uAspect;
      float r2 = dot(c, c);
      vec2 dir = normalize(c + 1e-5) * r2 * uCA;
      vec3 col;
      col.r = texture2D(tDiffuse, vUv + dir).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv - dir).b;
      // gentle S-curve + saturation + warmth (display space)
      col = mix(col, col * col * (3.0 - 2.0 * col), uContrast);
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, uSaturation);
      col *= vec3(1.0 + uWarmth, 1.0, 1.0 - uWarmth);
      // vignette
      col *= 1.0 - uVignette * smoothstep(0.15, 0.95, r2 * 1.6);
      // film grain (luminance-weighted)
      float g = hash(vec3(gl_FragCoord.xy, floor(uTime * 24.0))) - 0.5;
      col += g * uGrain * (1.0 - l * 0.6);
      col += uFlash;
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export class Pipeline {
  constructor(parent, { quality = 'high', toneMapping = THREE.ACESFilmicToneMapping, exposure = 0.9 } = {}) {
    this.parent = parent;
    this.quality = quality;
    this.q = QUALITY[quality];
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false, alpha: false });
    const r = this.renderer;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = toneMapping;
    r.toneMappingExposure = 1;        // exposure is applied in HDR *before* bloom (see ExposurePass) so the bloom threshold is display-referred
    this.exposure = exposure;
    r.info.autoReset = false;          // stats accumulate over every pass of a frame; reset manually in render()
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
    parent.appendChild(r.domElement);
    this.scene = null; this.camera = null;
    this.composer = null;
    this.prevVP = new THREE.Matrix4(); this.curVP = new THREE.Matrix4(); this.invVP = new THREE.Matrix4();
    this.havePrev = false;
    this.time = 0;
    this.speedBlur = 0;      // 0..1 radial blur amount driven by the game
    this.size = new THREE.Vector2();
    this.resize();
  }

  get domElement() { return this.renderer.domElement; }

  setScene(scene, camera) { this.scene = scene; this.camera = camera; this._build(); }

  setQuality(name) { this.quality = name; this.q = QUALITY[name]; this._build(); }

  _build() {
    if (!this.scene) return;
    const r = this.renderer, q = this.q;
    if (this.composer) { this.composer.dispose?.(); }
    const w = this.size.x, h = this.size.y;
    r.setPixelRatio(1);
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: q.msaa, depthBuffer: true });
    rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.composer = new EffectComposer(r, rt);
    this.composer.setPixelRatio(1);
    this.composer.setSize(w, h);

    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    this.gtao = null;
    if (q.ao) {
      this.gtao = new GTAOPass(this.scene, this.camera, w, h);
      this.gtao.output = GTAOPass.OUTPUT.Default;
      this.gtao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.6, thickness: 1.2, scale: 1.0, samples: 12, distanceFallOff: 1.0, screenSpaceRadius: false });
      this.gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 12 });
      this.composer.addPass(this.gtao);
    }
    this.motionPass = null;
    if (q.motionBlur) {
      this.motionPass = new ShaderPass(MotionBlurShader);
      this.composer.addPass(this.motionPass);
    }
    this.exposurePass = new ShaderPass(ExposureShader);
    this.exposurePass.uniforms.uExposure.value = this.exposure;
    this.composer.addPass(this.exposurePass);
    this.bloom = null;
    if (q.bloom) {
      this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.22, 0.55, 2.6); // strength, radius, threshold (HDR, after exposure)
      this.composer.addPass(this.bloom);
    }
    this.composer.addPass(new OutputPass());
    this.finish = new ShaderPass(FinishShader);
    this.finish.uniforms.uGrain.value = q.grain ? 0.035 : 0;
    this.composer.addPass(this.finish);
    if (q.smaa) this.composer.addPass(new SMAAPass(w, h));
    this.havePrev = false;
  }

  resize() {
    const el = this.parent;
    const w = Math.max(2, Math.floor((el.clientWidth || window.innerWidth) * this.q.pixelRatio * Math.min(window.devicePixelRatio || 1, 2) * (this.resolutionScale ?? 1)));
    const h = Math.max(2, Math.floor((el.clientHeight || window.innerHeight) * this.q.pixelRatio * Math.min(window.devicePixelRatio || 1, 2) * (this.resolutionScale ?? 1)));
    this.size.set(w, h);
    this.renderer.setSize(w, h, false);
    if (this.camera) { this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
    if (this.composer) this._build();
  }

  setResolutionScale(s) { this.resolutionScale = s; this.resize(); }

  setExposure(e) { this.exposure = e; if (this.exposurePass) this.exposurePass.uniforms.uExposure.value = e; }
  setToneMapping(t) { this.renderer.toneMapping = t; if (this.composer) this._build(); }

  render(dt) {
    if (!this.composer) return;
    this.time += dt;
    const cam = this.camera;
    cam.updateMatrixWorld();
    this.curVP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    if (this.motionPass) {
      const u = this.motionPass.uniforms;
      if (!this.havePrev) this.prevVP.copy(this.curVP);
      u.uInvViewProj.value.copy(this.curVP).invert();
      u.uPrevViewProj.value.copy(this.prevVP);
      u.tDepth.value = this.composer.readBuffer.depthTexture;
      // scale: 60 fps shutter model -> blur length proportional to frame motion (already per-frame)
      u.uStrength.value = 0.3;
      u.uRadial.value = this.speedBlur * 0.16;
    }
    this.renderer.info.reset();
    this.finish.uniforms.uTime.value = this.time;
    this.finish.uniforms.uAspect.value = this.size.x / this.size.y;
    this.composer.render(dt);
    this.prevVP.copy(this.curVP);
    this.havePrev = true;
  }
}
