// Energy-conserving mip-chain bloom (Jimenez 2014, "Next Generation Post Processing in Call of
// Duty: Advanced Warfare"): 13-tap downsample chain, 3x3 tent upsample accumulated additively.
// The composite blends lerp(scene, bloom, strength) so total energy is preserved.
import * as THREE from 'three';
import { FullScreenPass, passMaterial } from './fullscreen.js';

const DOWN_FRAG = /* glsl */ `
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform float uFirst;
varying vec2 vUv;
vec3 s(vec2 o) { return texture(tSrc, vUv + o * uTexel).rgb; }
void main() {
  vec3 a = s(vec2(-2.0, 2.0)), b = s(vec2(0.0, 2.0)), c = s(vec2(2.0, 2.0));
  vec3 d = s(vec2(-2.0, 0.0)), e = s(vec2(0.0)), f = s(vec2(2.0, 0.0));
  vec3 g = s(vec2(-2.0, -2.0)), h = s(vec2(0.0, -2.0)), i = s(vec2(2.0, -2.0));
  vec3 j = s(vec2(-1.0, 1.0)), k = s(vec2(1.0, 1.0)), l = s(vec2(-1.0, -1.0)), m = s(vec2(1.0, -1.0));
  vec3 o = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
  if (uFirst > 0.5) {
    o = max(o, vec3(0.0));
    if (any(isnan(o)) || any(isinf(o))) o = vec3(0.0);
    float lum = dot(o, vec3(0.2126, 0.7152, 0.0722));
    if (lum > 4000.0) o *= 4000.0 / lum;   // firefly / inf guard
  }
  gl_FragColor = vec4(o, 1.0);
}`;

const UP_FRAG = /* glsl */ `
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform float uWeight;
varying vec2 vUv;
vec3 s(vec2 o) { return texture(tSrc, vUv + o * uTexel).rgb; }
void main() {
  vec3 o = s(vec2(0.0)) * 4.0
    + (s(vec2(-1.0, 0.0)) + s(vec2(1.0, 0.0)) + s(vec2(0.0, 1.0)) + s(vec2(0.0, -1.0))) * 2.0
    + s(vec2(-1.0, 1.0)) + s(vec2(1.0, 1.0)) + s(vec2(-1.0, -1.0)) + s(vec2(1.0, -1.0));
  gl_FragColor = vec4(o * (uWeight / 16.0), 1.0);
}`;

export class Bloom {
  constructor() {
    this.mips = [];
    this.down = new FullScreenPass(passMaterial({ fragmentShader: DOWN_FRAG, uniforms: { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 } } }));
    this.up = new FullScreenPass(passMaterial({
      fragmentShader: UP_FRAG,
      uniforms: { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uWeight: { value: 1 } },
      blending: THREE.CustomBlending,
    }));
    const um = this.up.material;
    um.blendEquation = THREE.AddEquation; um.blendSrc = THREE.OneFactor; um.blendDst = THREE.OneFactor;
    um.blendSrcAlpha = THREE.ZeroFactor; um.blendDstAlpha = THREE.OneFactor;
    this.weight = 0.8;   // relative weight of each wider level
    this.norm = 1;
    this.w = 0; this.h = 0; this.levels = 0;
  }

  setSize(w, h, levels) {
    if (w === this.w && h === this.h && levels === this.levels) return;
    for (const m of this.mips) m.dispose();
    this.mips = [];
    let mw = w, mh = h;
    for (let i = 0; i < levels; i++) {
      mw = Math.max(1, mw >> 1); mh = Math.max(1, mh >> 1);
      const rt = new THREE.WebGLRenderTarget(mw, mh, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
      rt.texture.wrapS = rt.texture.wrapT = THREE.ClampToEdgeWrapping;
      this.mips.push(rt);
    }
    this.w = w; this.h = h; this.levels = levels;
    // total weight of all levels after accumulation: sum weight^i
    let n = 0; for (let i = 0; i < levels; i++) n += Math.pow(this.weight, i);
    this.norm = 1 / n;
  }

  /** Runs the chain on `input` (size w x h). Result in this.texture (mip 0), scale by this.norm. */
  render(renderer, input) {
    const d = this.down.material.uniforms;
    let src = input, sw = this.w, sh = this.h;
    for (let i = 0; i < this.mips.length; i++) {
      d.tSrc.value = src; d.uTexel.value.set(1 / sw, 1 / sh); d.uFirst.value = i === 0 ? 1 : 0;
      this.down.render(renderer, this.mips[i]);
      src = this.mips[i].texture; sw = this.mips[i].width; sh = this.mips[i].height;
    }
    const u = this.up.material.uniforms;
    const ac = renderer.autoClear;
    renderer.autoClear = false;
    for (let i = this.mips.length - 2; i >= 0; i--) {
      const s = this.mips[i + 1];
      u.tSrc.value = s.texture; u.uTexel.value.set(1 / s.width, 1 / s.height); u.uWeight.value = this.weight;
      this.up.render(renderer, this.mips[i]);
    }
    renderer.autoClear = ac;
  }

  get texture() { return this.mips[0]?.texture || null; }
  mip(i) { return this.mips[Math.min(i, this.mips.length - 1)]?.texture || null; }
  dispose() { for (const m of this.mips) m.dispose(); this.down.dispose(); this.up.dispose(); }
}
