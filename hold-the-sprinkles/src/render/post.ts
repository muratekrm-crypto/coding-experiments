// The frame after it is drawn (Medium and High; Low and the test preset draw
// straight to the screen and have none of this). The world and the hand are
// drawn into one half-float target in linear light, before exposure and tone
// mapping (every material's finalize() returns its light as it is while
// uPost is 1, glsl.ts). Then:
//
//   1. bloom: the bright parts (lamps, neon, the glints on glaze and candy) are
//      taken down a chain of ever smaller targets, each a blur of the one
//      before (a dual-filter blur: five taps down, eight up), and brought back
//      up adding every level, so a highlight has a tight core and a wide soft
//      skirt, as through a camera lens;
//   2. composite: the scene and its bloom, exposed, tone-mapped with the same
//      curve the Low preset uses in its materials (glsl.ts, toneMap), the
//      brightness setting applied, encoded to sRGB and dithered.
//
// One more full-screen pass (the tilt-shift of job M6-4) belongs between the
// two: it can read `mips[0]` (half size, lightly blurred) or `mips[1]` and mix
// them into the scene by screen height in the composite, where the bloom is
// added, so it costs no extra pass at all; or it can be a pass of its own in
// end(), drawn into a second full-size target. Nothing else needs to change.
//
// The bloom setting (0 to 150%) scales the bloom; with reduced flashing the
// light that can bloom is capped, so a brief flash of sparks cannot spread
// over a large part of the view.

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
export const BLOOM_GAIN = 0.32;
/** Where light starts to bloom (after exposure, in the tone curve's units) and how soft the knee is. */
export const BLOOM_THRESHOLD = 0.92;
export const BLOOM_KNEE = 0.45;
/** With reduced flashing: no light blooms as if it were brighter than this. */
export const BLOOM_CAP_CALM = 1.6;
const BLOOM_CAP = 24;

const VERT = /* glsl */ `
${HEADER}
in vec3 position;
out vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/** The first step down: only the light above the threshold, each tap weighted against fireflies. */
const PREFILTER = /* glsl */ `
${HEADER}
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
  vec3 c = bright(texture(uSrc, uv).rgb);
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
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uSrc;
uniform vec2 uTexel;
void main() {
  vec2 h = uTexel;
  vec3 s = texture(uSrc, vUv).rgb * 4.0;
  s += texture(uSrc, vUv - h).rgb + texture(uSrc, vUv + h).rgb;
  s += texture(uSrc, vUv + vec2(h.x, -h.y)).rgb + texture(uSrc, vUv - vec2(h.x, -h.y)).rgb;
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
${OUTPUT}
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform float uBloomK;
uniform float uExposure;
uniform float uBrightness;
void main() {
  vec3 hdr = texture(uScene, vUv).rgb;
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
}

export class PostFx {
  /** The world and the hand are drawn into this while the post pass is on. */
  scene: WebGLRenderTarget | null = null;
  /** The bloom chain: half size first. */
  readonly mips: WebGLRenderTarget[] = [];
  readonly stats: PostStats = { passes: 0, frames: 0, bytes: 0 };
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
    this.composite = mat(COMPOSITE, { uScene: { value: null }, uBloom: { value: null }, uBloomK: { value: 0 }, uExposure: shared.uExposure, uBrightness: shared.uBrightness });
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

  /** The preset's chain, the drawing buffer's size, and the settings that reach the post pass. */
  configure(q: PostQuality, width: number, height: number, bloom: number, reduceFlashing: boolean): void {
    const levels = this.supported ? q.bloomLevels : 0;
    this.bloom = bloom;
    this.calm = reduceFlashing;
    (this.prefilter.uniforms.uCurve.value as number[])[2] = reduceFlashing ? BLOOM_CAP_CALM : BLOOM_CAP;
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    if (levels === this.levels && w === this.width && h === this.height && (levels === 0 || this.scene)) return;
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
    let bytes = w * h * 8;
    for (const m of this.mips) bytes += m.width * m.height * 8;
    this.stats.bytes = bytes;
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
    this.levels = 0;
    this.stats.bytes = 0;
  }

  /** For the tests: the bloom setting and reduced flashing as the post pass has them. */
  get settings(): { bloom: number; calm: boolean } {
    return { bloom: this.bloom, calm: this.calm };
  }
}
