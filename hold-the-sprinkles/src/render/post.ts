// The frame after it is drawn (Medium and High; Low and the test preset draw
// straight to the screen and have none of this). The world is drawn into one
// half-float target in linear light, before exposure and tone mapping (every
// material's finalize() returns its light as it is while uPost is 1, glsl.ts).
// Then the passes below; the tool in the hand is drawn after them, straight
// onto the finished frame (renderer.ts), so that nothing here softens it.
//
//   1. bloom: the bright parts (lamps, neon, the glints on glaze and candy) are
//      taken down a chain of ever smaller targets, each a blur of the one
//      before (a dual-filter blur: five taps down, eight up), and brought back
//      up adding every level, so a highlight has a tight core and a wide soft
//      skirt, as through a camera lens;
//   2. tilt-shift: the scene itself (not only its bright light, which is all the
//      bloom's chain holds) taken down three small levels, half, quarter and
//      eighth size, each a blur of the one before (the same five taps);
//   3. composite: the scene and its bloom, the top and bottom of the frame
//      mixed toward the scene's small levels (sharp in the middle, softer
//      toward the edges, as through a tilted lens on a model), exposed,
//      tone-mapped with the same curve the Low preset uses in its materials
//      (tone.ts, toneMap), the brightness setting applied, encoded to sRGB and
//      dithered.
//
// The bloom setting (0 to 150%) scales the bloom; with reduced flashing the
// light that can bloom is capped, so a brief flash of sparks cannot spread
// over a large part of the view. Reduced motion turns the tilt-shift off (its
// three levels are not even made).

import {
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  GLSL3,
  HalfFloatType,
  LinearFilter,
  Mesh,
  NoBlending,
  OneFactor,
  OrthographicCamera,
  RawShaderMaterial,
  RGBAFormat,
  Scene,
  Vector2,
  WebGLRenderTarget,
  type IUniform,
  type WebGLRenderer,
} from 'three';
import { HEADER, OUTPUT } from './glsl.ts';

export interface PostQuality {
  /** Levels in the bloom chain (half size first); 0 draws straight to the screen with no post pass at all. */
  bloomLevels: number;
}

/** Bloom at the setting's 100%: the share of the blurred bright light added back over the scene. */
export const BLOOM_GAIN = 0.8;
/**
 * Where light starts to bloom (after exposure, in the tone curve's units) and how soft the knee is: above anything the
 * room's light makes of glaze, candy and paper, so that lamps, neon and glints glow and no veil lies over the colours.
 */
export const BLOOM_THRESHOLD = 1.25;
export const BLOOM_KNEE = 0.3;
/** With reduced flashing: no light blooms as if it were brighter than this. */
export const BLOOM_CAP_CALM = 1.6;
const BLOOM_CAP = 24;

/**
 * The tilt-shift (docs/SPEC.md, "Look.": "a subtle tilt-shift blur at the top and bottom of the frame to sell
 * the scale"). `band`: the middle of the frame that stays sharp, as a share of the height (where the player
 * works: the reticle and the ground the tools take from). Outside it the blur grows with the square of the
 * distance into the top or bottom margin, to `edge` at the frame's edge: a level of the scene's small chain
 * (1 half size, 2 quarter, 3 eighth; between whole levels by mixing), for a frame `refHeight` pixels tall.
 * Each level's blur is twice as wide as the one before, so a frame twice as tall goes one level deeper: the
 * blur is the same share of the picture at any size and pixel ratio, up to twice the reference height (the
 * third level is the last; a taller frame is softened a little less).
 */
export const TILT = { band: 0.4, edge: 2, refHeight: 800, levels: 3 } as const;

const VERT = /* glsl */ `
${HEADER}
in vec3 position;
out vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/**
 * The scene as the passes read it. A pixel whose light is no number (or without end) would be spread by every blur
 * below: one such pixel, beside the glaze's lip, was a black patch 300 pixels across in two browsers (D481).
 * Here it counts as dark, or as bright as half floats go, and stays one pixel. (mix with a bool picks a value, it does
 * not multiply; and nothing the game draws is meant to be darker than nothing.)
 */
const SANE = /* glsl */ `
vec3 sane(vec3 c) { return mix(vec3(0.0), min(c, vec3(65504.0)), greaterThan(c, vec3(0.0))); }
`;

/** The first step down: only the light above the threshold, each tap weighted against fireflies. */
const PREFILTER = /* glsl */ `
${HEADER}
${SANE}
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uSrc;
uniform vec2 uTexel;      // the source's texel
uniform float uExposure;
uniform vec3 uCurve;      // threshold, knee, cap
vec3 bright(vec3 c) {
  c *= uExposure;
  float l = max(max(c.r, c.g), c.b);
  float t = uCurve.x;
  float k = uCurve.y;
  float soft = clamp(l - t + k, 0.0, 2.0 * k);
  soft = soft * soft / (4.0 * k + 1e-5);
  float w = max(soft, l - t) / max(l, 1e-4);
  c = c * w;
  // the cap: no tap counts brighter than this
  float m = max(max(c.r, c.g), c.b);
  return m > uCurve.z ? c * (uCurve.z / m) : c;
}
vec3 tap(vec2 uv) {
  vec3 c = bright(sane(texture(uSrc, uv).rgb));
  // Karis: a lone very bright texel does not flicker as the view moves
  return c / (1.0 + max(max(c.r, c.g), c.b));
}
void main() {
  vec2 h = uTexel;
  vec3 s = tap(vUv) * 4.0 + tap(vUv - h) + tap(vUv + h) + tap(vUv + vec2(h.x, -h.y)) + tap(vUv - vec2(h.x, -h.y));
  s /= 8.0;
  // undo the Karis weighting on the average
  s /= max(1.0 - max(max(s.r, s.g), s.b), 1e-3);
  fragColor = vec4(s, 1.0);
}
`;

const DOWN = /* glsl */ `
${HEADER}
${SANE}
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uSrc;
uniform vec2 uTexel;
void main() {
  vec2 h = uTexel;
  vec3 s = sane(texture(uSrc, vUv).rgb) * 4.0;
  s += sane(texture(uSrc, vUv - h).rgb) + sane(texture(uSrc, vUv + h).rgb);
  s += sane(texture(uSrc, vUv + vec2(h.x, -h.y)).rgb) + sane(texture(uSrc, vUv - vec2(h.x, -h.y)).rgb);
  fragColor = vec4(s / 8.0, 1.0);
}
`;

/** One step up, added onto the level below (blending ONE, ONE), so every level of the chain counts. */
const UP = /* glsl */ `
${HEADER}
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uSrc;
uniform vec2 uTexel;
uniform float uGain;
void main() {
  vec2 h = uTexel;
  vec3 s = texture(uSrc, vUv + vec2(-2.0 * h.x, 0.0)).rgb + texture(uSrc, vUv + vec2(2.0 * h.x, 0.0)).rgb;
  s += texture(uSrc, vUv + vec2(0.0, 2.0 * h.y)).rgb + texture(uSrc, vUv + vec2(0.0, -2.0 * h.y)).rgb;
  s += (texture(uSrc, vUv + vec2(-h.x, h.y)).rgb + texture(uSrc, vUv + vec2(h.x, h.y)).rgb) * 2.0;
  s += (texture(uSrc, vUv + vec2(h.x, -h.y)).rgb + texture(uSrc, vUv + vec2(-h.x, -h.y)).rgb) * 2.0;
  fragColor = vec4(s / 12.0 * uGain, 1.0);
}
`;

const COMPOSITE = /* glsl */ `
${HEADER}
${SANE}
${OUTPUT}
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform float uBloomK;
uniform float uExposure;
uniform float uBrightness;
// The tilt-shift: the scene at half, quarter and eighth size; where the sharp band ends (from the middle, as
// a share of half the height), 1 / the margin's length, and the level reached at the top and bottom edges
// (0: off).
uniform sampler2D uLv1;
uniform sampler2D uLv2;
uniform sampler2D uLv3;
uniform vec3 uTilt;
vec3 tiltShift(vec3 sharp) {
  float t = clamp((abs(vUv.y - 0.5) * 2.0 - uTilt.x) * uTilt.y, 0.0, 1.0);
  float lv = t * t * uTilt.z;
  if (lv <= 0.0) return sharp;
  vec3 a = texture(uLv1, vUv).rgb;
  if (lv <= 1.0) return mix(sharp, a, lv);
  vec3 b = texture(uLv2, vUv).rgb;
  if (lv <= 2.0) return mix(a, b, lv - 1.0);
  return mix(b, texture(uLv3, vUv).rgb, min(lv - 2.0, 1.0));
}
void main() {
  vec3 hdr = tiltShift(sane(texture(uScene, vUv).rgb));
  // the bloom was taken after exposure: bring it back to the scene's units
  hdr += texture(uBloom, vUv).rgb * (uBloomK / max(uExposure, 1e-3));
  vec3 c = displayColour(hdr, uExposure, uBrightness);
  // half a step of noise: no bands in the soft gradients of the room and the glaze
  float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  fragColor = vec4(c + (n - 0.5) / 255.0, 1.0);
}
`;

function target(w: number, h: number, depth: boolean, samples: number): WebGLRenderTarget {
  return new WebGLRenderTarget(w, h, {
    type: HalfFloatType,
    format: RGBAFormat,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: depth,
    stencilBuffer: false,
    generateMipmaps: false,
    samples,
  });
}

/** Counts for the report and the tests: full-screen passes and the pixels they cover, per frame. */
export interface PostStats {
  passes: number;
  /** Pixels written by the post passes, in full frames (1 = one frame's worth). */
  frames: number;
  /** Bytes held by the post targets (colour only; the scene target's depth and MSAA buffers not counted). */
  bytes: number;
  /** The tilt-shift's level at the top and bottom edges this frame (0: off). */
  tilt: number;
}

/** The tilt-shift's level at the top and bottom edges of a frame `height` pixels tall (TILT). */
export function tiltEdge(height: number): number {
  return Math.max(0, Math.min(TILT.levels, TILT.edge + Math.log2(height / TILT.refHeight)));
}

export class PostFx {
  /** The world is drawn into this while the post pass is on (the tool in the hand after the composite, onto the screen). */
  scene: WebGLRenderTarget | null = null;
  /** The bloom chain: half size first. */
  readonly mips: WebGLRenderTarget[] = [];
  /** The tilt-shift's levels: the scene at half, quarter and eighth size (none while it is off). */
  readonly tiltLv: WebGLRenderTarget[] = [];
  readonly stats: PostStats = { passes: 0, frames: 0, bytes: 0, tilt: 0 };
  /** For the tests: the tilt-shift held off whatever the settings say, nothing else changed. */
  tiltHeldOff = false;
  /** The shared uniform every material reads: 1 while drawing into the target in linear light. */
  private readonly uPost: IUniform<number>;
  private readonly quadScene = new Scene();
  private readonly quadCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly quad: Mesh;
  private readonly prefilter: RawShaderMaterial;
  private readonly down: RawShaderMaterial;
  private readonly up: RawShaderMaterial;
  private readonly composite: RawShaderMaterial;
  private levels = 0;
  private width = 1;
  private height = 1;
  private samples: number;
  private readonly supported: boolean;
  private bloom = 1;
  private calm = false;
  /** The settings allow the tilt-shift (reduced motion is off), and the level it reaches at the edges of this frame (0: off). */
  private tiltWanted = true;
  private tilt = 0;

  constructor(gl: WebGLRenderer, shared: Record<string, IUniform>, antialias: boolean) {
    this.uPost = shared.uPost as IUniform<number>;
    this.samples = antialias ? 4 : 0;
    this.supported = gl.extensions.has('EXT_color_buffer_float') || gl.extensions.has('EXT_color_buffer_half_float');
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const mat = (frag: string, uniforms: Record<string, IUniform>, add = false): RawShaderMaterial =>
      new RawShaderMaterial({
        glslVersion: GLSL3,
        vertexShader: VERT,
        fragmentShader: frag,
        uniforms,
        depthTest: false,
        depthWrite: false,
        blending: add ? CustomBlending : NoBlending,
        blendSrc: OneFactor,
        blendDst: OneFactor,
      });
    this.prefilter = mat(PREFILTER, { uSrc: { value: null }, uTexel: { value: new Vector2() }, uExposure: shared.uExposure, uCurve: { value: [BLOOM_THRESHOLD, BLOOM_KNEE, BLOOM_CAP] } });
    this.down = mat(DOWN, { uSrc: { value: null }, uTexel: { value: new Vector2() } });
    this.up = mat(UP, { uSrc: { value: null }, uTexel: { value: new Vector2() }, uGain: { value: 1 } }, true);
    this.composite = mat(COMPOSITE, {
      uScene: { value: null },
      uBloom: { value: null },
      uBloomK: { value: 0 },
      uExposure: shared.uExposure,
      uBrightness: shared.uBrightness,
      uLv1: { value: null },
      uLv2: { value: null },
      uLv3: { value: null },
      uTilt: { value: [TILT.band, 1 / (1 - TILT.band), 0] },
    });
    this.quad = new Mesh(geo, this.prefilter);
    this.quad.frustumCulled = false;
    this.quad.matrixAutoUpdate = false;
    this.quadScene.add(this.quad);
    this.quadScene.matrixAutoUpdate = false;
    this.quadScene.matrixWorldAutoUpdate = false;
  }

  /** Whether the frame goes through the post pass (a preset with a bloom chain, on hardware that can draw half floats). */
  get active(): boolean {
    return this.levels > 0 && this.scene !== null;
  }

  /**
   * The preset's chain, the drawing buffer's size, and the settings that reach the post pass: the bloom
   * setting, reduced flashing, and whether the tilt-shift is wanted (reduced motion off).
   */
  configure(q: PostQuality, width: number, height: number, bloom: number, reduceFlashing: boolean, tiltShift: boolean): void {
    const levels = this.supported ? q.bloomLevels : 0;
    this.bloom = bloom;
    this.calm = reduceFlashing;
    this.tiltWanted = tiltShift;
    (this.prefilter.uniforms.uCurve.value as number[])[2] = reduceFlashing ? BLOOM_CAP_CALM : BLOOM_CAP;
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    const tilt = levels > 0 && tiltShift && !this.tiltHeldOff ? tiltEdge(h) : 0;
    if (levels === this.levels && w === this.width && h === this.height && (levels === 0 || this.scene) && (tilt > 0) === (this.tiltLv.length > 0)) {
      this.setTilt(tilt);
      return;
    }
    this.dispose();
    this.levels = levels;
    this.width = w;
    this.height = h;
    if (levels === 0) {
      this.uPost.value = 0;
      return;
    }
    this.scene = target(w, h, true, this.samples);
    let mw = w;
    let mh = h;
    for (let i = 0; i < levels; i++) {
      mw = Math.max(1, Math.ceil(mw / 2));
      mh = Math.max(1, Math.ceil(mh / 2));
      this.mips.push(target(mw, mh, false, 0));
    }
    // the tilt-shift's levels: the sizes of the bloom chain's first three, but holding the scene itself
    if (tilt > 0) {
      let tw = w;
      let th = h;
      for (let i = 0; i < TILT.levels; i++) {
        tw = Math.max(1, Math.ceil(tw / 2));
        th = Math.max(1, Math.ceil(th / 2));
        this.tiltLv.push(target(tw, th, false, 0));
      }
    }
    this.setTilt(tilt);
    let bytes = w * h * 8;
    for (const m of this.mips) bytes += m.width * m.height * 8;
    for (const m of this.tiltLv) bytes += m.width * m.height * 8;
    this.stats.bytes = bytes;
  }

  /** The tilt-shift's level at the frame's edges (0: off), as the composite reads it. */
  private setTilt(edge: number): void {
    this.tilt = this.tiltLv.length > 0 ? edge : 0;
    const u = this.composite.uniforms;
    (u.uTilt.value as number[])[2] = this.tilt;
    u.uLv1.value = this.tilt > 0 ? this.tiltLv[0].texture : null;
    u.uLv2.value = this.tilt > 0 ? this.tiltLv[1].texture : null;
    u.uLv3.value = this.tilt > 0 ? this.tiltLv[2].texture : null;
  }

  /** Start a frame: the world is drawn into the target in linear light. */
  begin(gl: WebGLRenderer): void {
    if (!this.active) {
      this.uPost.value = 0;
      gl.setRenderTarget(null);
      return;
    }
    this.uPost.value = 1;
    gl.setRenderTarget(this.scene);
  }

  /** Finish a frame: bloom, then the composite onto the screen. */
  end(gl: WebGLRenderer): void {
    const st = this.stats;
    st.passes = 0;
    st.frames = 0;
    st.tilt = 0;
    if (!this.active || !this.scene) return;
    const full = this.width * this.height;
    const pass = (m: RawShaderMaterial, to: WebGLRenderTarget | null, src: WebGLRenderTarget, texelOf: WebGLRenderTarget): void => {
      m.uniforms.uSrc.value = src.texture;
      (m.uniforms.uTexel.value as Vector2).set(1 / texelOf.width, 1 / texelOf.height);
      this.quad.material = m;
      gl.setRenderTarget(to);
      gl.render(this.quadScene, this.quadCam);
      st.passes++;
      st.frames += to ? (to.width * to.height) / full : 1;
    };
    const k = (BLOOM_GAIN * this.bloom) / 100;
    if (this.tilt > 0) {
      // the scene itself at half, quarter and eighth size, each a blur of the one before
      pass(this.down, this.tiltLv[0], this.scene, this.scene);
      for (let i = 1; i < this.tiltLv.length; i++) pass(this.down, this.tiltLv[i], this.tiltLv[i - 1], this.tiltLv[i - 1]);
    }
    st.tilt = this.tilt;
    if (k > 0) {
      // down: the bright light at half size, then each level a blur of the one before
      pass(this.prefilter, this.mips[0], this.scene, this.scene);
      for (let i = 1; i < this.levels; i++) pass(this.down, this.mips[i], this.mips[i - 1], this.mips[i - 1]);
      // up: each level blurred onto the one above it, adding up; the wider levels weigh a little less
      for (let i = this.levels - 1; i >= 1; i--) {
        this.up.uniforms.uGain.value = 0.85;
        pass(this.up, this.mips[i - 1], this.mips[i], this.mips[i]);
      }
    }
    // the sum of the levels, brought to the strength the setting asks for
    this.composite.uniforms.uScene.value = this.scene.texture;
    this.composite.uniforms.uBloom.value = this.mips[0].texture;
    this.composite.uniforms.uBloomK.value = k > 0 ? k / this.levels : 0;
    this.quad.material = this.composite;
    gl.setRenderTarget(null);
    gl.render(this.quadScene, this.quadCam);
    st.passes++;
    st.frames += 1;
    this.uPost.value = 0;
  }

  /** The context came back, or the preset changed: the targets are made again on the next configure(). */
  dispose(): void {
    this.scene?.dispose();
    this.scene = null;
    for (const m of this.mips) m.dispose();
    this.mips.length = 0;
    for (const m of this.tiltLv) m.dispose();
    this.tiltLv.length = 0;
    this.setTilt(0);
    this.levels = 0;
    this.stats.bytes = 0;
  }

  /** For the tests: the bloom setting, reduced flashing and the tilt-shift's wish as the post pass has them. */
  get settings(): { bloom: number; calm: boolean; tiltShift: boolean } {
    return { bloom: this.bloom, calm: this.calm, tiltShift: this.tiltWanted };
  }
}
