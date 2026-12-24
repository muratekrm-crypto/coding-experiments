import { Buffer, BufferUsage, Geometry, Shader } from 'pixi.js';
import { DOT_ANGLE, DOT_PITCH, GLSL_PRINT, noiseTexture, PrintMesh } from '../ink.ts';
import { INK, mix, PAPER, rgb, SUNFLOWER, TURQUOISE } from '../palette.ts';
import type { GroundStyle, Rect, SkyHour, SkyStyle } from './types.ts';

const VERTEX = /* glsl */ `#version 300 es
precision highp float;
in vec2 aPosition;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
out vec2 vP;
void main() {
  vP = aPosition;
  gl_Position = vec4((uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
}
`;

const v3 = (c: number): string => `vec3(${rgb(c).map((v) => v.toFixed(4)).join(', ')})`;

/** One rectangle with a shader on it: covers any window, costs no texture. */
class Plane {
  readonly view: PrintMesh;
  private readonly data = new Float32Array(8);
  private readonly buffer: Buffer;
  private readonly shader: Shader;
  protected readonly values: Record<string, Float32Array>;

  constructor(name: string, fragment: string, uniforms: Record<string, number>) {
    this.buffer = new Buffer({ data: this.data, usage: BufferUsage.VERTEX | BufferUsage.COPY_DST, label: name });
    const geometry = new Geometry({
      attributes: { aPosition: { buffer: this.buffer, format: 'float32x2', stride: 8, offset: 0 } },
      indexBuffer: new Uint32Array([0, 1, 2, 1, 3, 2]),
    });
    this.values = {};
    const spec: Record<string, { value: Float32Array; type: 'vec4<f32>'; size?: number }> = {};
    for (const [k, n] of Object.entries(uniforms)) {
      const value = (this.values[k] = new Float32Array(4 * n));
      spec[k] = n > 1 ? { value, type: 'vec4<f32>', size: n } : { value, type: 'vec4<f32>' };
    }
    this.shader = Shader.from({
      gl: { vertex: VERTEX, fragment, name },
      resources: { uNoise: noiseTexture(), planeUniforms: spec },
    });
    this.view = new PrintMesh({ geometry, shader: this.shader, label: name });
  }

  protected cover(r: Rect): void {
    const { data } = this;
    const [x0, y0, x1, y1] = [r.x - 4, r.y - 4, r.x + r.width + 4, r.y + r.height + 4];
    if (data[0] !== x0 || data[1] !== y0 || data[6] !== x1 || data[7] !== y1) {
      data.set([x0, y0, x1, y0, x0, y1, x1, y1]);
      this.buffer.update();
      this.view.area.set(x0, y0, x1, y1);
    }
    const u = this.shader.resources.planeUniforms.uniforms;
    for (const k in this.values) u[k] = this.values[k];
    this.shader.resources.planeUniforms.update();
  }

  destroy(): void {
    const { geometry } = this.view;
    this.view.destroy();
    geometry.destroy(true);
    this.shader.destroy();
  }
}

// ------------------------------------------------------------------------------------------------------------------ sky

/** Field and rays of a wet sky. */
const DULL = [mix(mix(PAPER, INK, 0.3), TURQUOISE, 0.34), mix(mix(PAPER, INK, 0.2), TURQUOISE, 0.26)] as const;

const skyFragment = (s: SkyStyle): string => /* glsl */ `#version 300 es
precision highp float;
in vec2 vP;
uniform sampler2D uNoise;
uniform vec4 uSky;   // turn, width of the rays 0..1, heat 0..1, flash 0..1
uniform vec4 uBox;   // the window: x, y, width, height
uniform vec4 uAir;   // rain clouds 0..1, how far the sky has opened 0..1, how far the sun is below its place
${s.hours ? 'uniform vec4 uHour[3]; // field, ray, glare of the sun\n' : ''}out vec4 finalColor;
${GLSL_PRINT}
void main() {
  vec4 n = texture(uNoise, grainAt(vP));
  vec2 d = vP - vec2(${s.center[0].toFixed(1)}, ${s.center[1].toFixed(1)} + uAir.z);
  float r = length(d);
  float turn = ${(s.rays / (Math.PI * 2)).toFixed(5)};
  float a = atan(d.y, d.x) * turn + uSky.x;
  // Distance to the nearest edge of a ray, in design units, with a hand that shook a little.
  float k = abs(fract(a) - 0.5) - 0.5 * uSky.y;
  float e = k / turn * r + (texture(uNoise, vP / 1900.0).g - 0.5) * 14.0 + (n.r - 0.5) * 2.0;
  float aa = max(fwidth(vP.x), 0.5) * 0.7;
  float ray = smoothstep(aa, -aa, e);
  vec3 col = mix(${s.hours ? 'uHour[0].rgb, uHour[1].rgb' : `${v3(s.field)}, ${v3(s.ray)}`}, ray);
  // In the rain the sun is only an idea. Heat burns it away.
  col = mix(col, mix(${v3(DULL[0])}, ${v3(DULL[1])}, ray), uAir.x * (1.0 - 0.75 * uSky.z));
  // Paper glows through in the middle.
  float glow = max(0.0, 1.0 - r / (820.0 + 160.0 * uSky.w));
  float light = 0.34 * glow * glow * (1.0 - 0.6 * uAir.x) + 0.4 * uSky.w * glow;
  col = mix(col, cPaper, halftone(vP, light) * 0.8 * smoothstep(0.03, 0.1, light));
  // Heat comes in from the edges as dots.
  vec2 m = min(vP - uBox.xy, uBox.xy + uBox.zw - vP) / vec2(560.0, 420.0);
  float edge = 1.0 - clamp(min(m.x, m.y), 0.0, 1.0);
  col = mix(col, ${s.covers ? v3(s.heat) : `col * ${v3(s.heat)} * 1.02`}, halftone(vP, uSky.z * edge * edge * 0.62));
${s.sun ? sunFragment(s.sun, s.hours ? 'uHour[2].rgb' : undefined) : ''}  n.a *= 0.55; // The sky is large: fewer flecks than on small things.
  col = grain(col, n);
  // A new sky opens like a fan: along every ray at once, from the sun outwards, with an edge of bare paper.
  float cover = 1.0;
  if (uAir.y < 1.0) {
    float open = clamp(uAir.y * 1.9 - r / 2600.0 * 0.9, 0.0, 1.0);
    float side = (abs(fract(a) - 0.5) - 0.5 * open) / turn * r;
    cover = open >= 1.0 ? 1.0 : smoothstep(aa, -aa, side) * step(0.001, open);
    col = mix(col, cPaper, smoothstep(-16.0 - aa, -16.0 + aa, side) * step(open, 0.999));
  }
  finalColor = vec4(col, 1.0) * cover;
}
`;

/** Bare paper with a loose ring round it. It dims in the rain, blushes under strain and jumps with a bang. */
const sunFragment = (r: number, glare = v3(mix(SUNFLOWER, PAPER, 0.25))): string => /* glsl */ `
  float q = r - ${r.toFixed(1)} * (1.0 + 0.10 * uSky.w + 0.02 * (uSky.y - 0.5)) + (texture(uNoise, vP / 700.0).g - 0.5) * 9.0;
  float edgeW = max(fwidth(vP.x), 0.5) * 0.7;
  float under = 0.5 * smoothstep(-0.25, 1.1, dot(d, vec2(0.5, 0.866)) / ${r.toFixed(1)});
  vec3 disc_ = mix(cPaper, ${glare}, halftone(vP, under) * smoothstep(0.03, 0.14, under));
  disc_ = mix(disc_, col, uAir.x * 0.6);
  col = mix(col, disc_, smoothstep(edgeW, -edgeW, q));
  col = mix(col, disc_, smoothstep(2.6 + edgeW, 2.6 - edgeW, abs(q - 17.0) + (n.r - 0.5) * 2.0) * 0.9);
`;

/** The sky between two of its hours. */
export function skyAt(hours: readonly SkyHour[], at: number): SkyHour {
  const n = hours.findIndex((h) => h.at >= at);
  if (n <= 0) return hours[n < 0 ? hours.length - 1 : 0]!;
  const [a, b] = [hours[n - 1]!, hours[n]!];
  const t = (at - a.at) / (b.at - a.at);
  return { at, field: mix(a.field, b.field, t), ray: mix(a.ray, b.ray, t), sunk: a.sunk + (b.sunk - a.sunk) * t, glare: mix(a.glare, b.glare, t) };
}

export class SkyPlane extends Plane {
  constructor(s: SkyStyle) {
    super('sky', skyFragment(s), s.hours ? { uSky: 1, uBox: 1, uAir: 1, uHour: 3 } : { uSky: 1, uBox: 1, uAir: 1 });
    this.hours = s.hours ?? null;
  }
  private readonly hours: readonly SkyHour[] | null;
  /** `breath` 0..1 = how full the lungs are. */
  update(box: Rect, time: number, breath: number, strain: number, flash: number, gloom = 0, open = 1, sunk = 0, hour = 0): void {
    const v = this.values.uSky!;
    if (this.hours) {
      const h = skyAt(this.hours, hour);
      sunk += h.sunk;
      [h.field, h.ray, h.glare].forEach((c, i) => this.values.uHour!.set(rgb(c), i * 4));
    }
    this.values.uAir!.set([gloom, open, sunk, 0]);
    this.view.visible = open > 0;
    v[0] = (time * 0.012) % 1;
    v[1] = 0.5 + 0.035 * breath + 0.05 * strain * Math.sin(time * 9) * Math.max(0, strain - 0.7);
    v[2] = Math.max(0, (strain - 0.45) / 0.55);
    v[3] = flash;
    this.values.uBox!.set([box.x, box.y, box.width, box.height]);
    this.cover(box);
  }
}

// --------------------------------------------------------------------------------------------------------------- ground

/** Heights in the street. Wheels and feet stand on LANE. */
export const WALK_TOP = 934;
export const LANE = 968;
export const KERB = 1012;
/** Where the row of houses stands: a strip behind the pavement. */
export const ROW_Y = 906;
const FAR_KERB = 1178;

export const MAX_SHADOWS = 14;
const TILE = 80;

const paint = (s: GroundStyle, what: 'walk' | 'road' | 'back' | 'mark'): string => {
  const day = s.late ? `mix(${v3(s[what])}, ${v3(s.late[what])}, uHour.x)` : v3(s[what]);
  return s.late && s.night ? `mix(${day}, ${v3(s.night[what])}, uHour.y)` : day;
};

const groundFragment = (s: GroundStyle): string => /* glsl */ `#version 300 es
precision highp float;
in vec2 vP;
uniform sampler2D uNoise;
uniform vec4 uMove;    // lane offset for tiles, speed 0..1, dots offset (2)
uniform vec4 uGrain;   // offset of the grain in noise texels (2), wobble offset, time
uniform vec4 uShade[${MAX_SHADOWS}]; // x, y, rx, ry
${s.late ? 'uniform vec4 uHour;    // how late it is, 0..1, and how much of it is night\n' : ''}out vec4 finalColor;
${GLSL_PRINT}
float inkLine(float d, float w, float aa) { return smoothstep(w * 0.5 + aa, w * 0.5 - aa, abs(d)); }
void main() {
  float x = vP.x + uMove.x;   // place in the world, wrapped to a whole number of tiles
  float y = vP.y;
  vec4 n = texture(uNoise, grainAt(vP) + uGrain.xy);
  float wob = (texture(uNoise, vec2(vP.x / 700.0 + uGrain.z, y / 900.0)).g - 0.5);
  float aa = max(fwidth(vP.y), 0.4) * 0.75;
  float fast = smoothstep(0.25, 0.8, uMove.y);
  // The dots of the world, not of the screen. At speed they run together into flat tint.
  vec2 dp = vP + uMove.zw;
  vec3 col = ${paint(s, 'back')};
  float tone = 0.0;
  vec3 ink = ${v3(INK)};
  float line = 0.0;

  float top = y - ${WALK_TOP.toFixed(1)} + wob * 3.0;
  float kerb = y - ${KERB.toFixed(1)} + wob * 3.0;
  float far = y - ${FAR_KERB.toFixed(1)} + wob * 3.0;
  if (top < 0.0) {
    tone = 0.55 * smoothstep(-34.0, 0.0, top);
  } else if (kerb < 0.0) {
    col = ${paint(s, 'walk')};
    tone = 0.32 * smoothstep(18.0, 80.0, top);
    float seam = mod(x + top * 0.46 + wob * 6.0 + 40.0, ${TILE.toFixed(1)}) - 40.0;
    line = inkLine(seam, 2.2 + n.r * 1.6, aa) * (1.0 - fast);
  } else if (far < 0.0) {
    col = ${paint(s, 'road')};
    tone = 0.62 * smoothstep(52.0, 4.0, kerb) + 0.34 * smoothstep(-60.0, 0.0, far);
    // Dashes of worn paint.
    float dash = mod(x + (y - 1080.0) * 0.5, 240.0);
    float in_ = smoothstep(0.0, aa * 2.0, dash - 8.0) * smoothstep(0.0, aa * 2.0, 132.0 - dash);
    in_ = mix(in_, 0.62, fast);
    float band = smoothstep(aa, -aa, abs(y - 1081.0 + wob * 3.0) - 10.0 - (n.r - 0.5) * 2.0);
    float worn = smoothstep(0.62, 0.5, n.g * 0.6 + n.r * 0.4);
    col = mix(col, ${paint(s, 'mark')}, band * in_ * mix(1.0, worn, 0.5));
    tone *= 1.0 - band * in_;
  } else {
    // Our side of the road: seen in tall windows only.
    float step_ = far - 26.0;
    col = ${paint(s, 'walk')};
    tone = step_ < 0.0 ? 0.42 : 0.10 + 0.7 * smoothstep(40.0, 900.0, step_);
    line = inkLine(step_, 5.0, aa);
    float row = floor(step_ / 118.0);
    float cell = mod(x + row * 60.0 + step_ * 0.46 + wob * 8.0 + 40.0, ${(TILE * 1.5).toFixed(1)}) - 40.0;
    float joint = mod(step_ + 4.0, 118.0) - 4.0;
    if (step_ > 0.0) line = max(line, max(inkLine(cell, 2.6, aa) * (1.0 - fast), inkLine(joint, 2.6, aa) * step(20.0, step_)));
  }
  line = max(line, inkLine(top, 7.0 + (n.r - 0.5) * 2.5, aa));
  line = max(line, inkLine(kerb, 8.0 + (n.r - 0.5) * 2.5, aa));
  line = max(line, inkLine(far, 8.0 + (n.r - 0.5) * 2.5, aa));
  // Streaks in place of seams when it goes fast.
  float streak = texture(uNoise, vec2(vP.x / 2600.0 + uGrain.z * 0.27, y / 46.0)).b;
  tone += fast * 0.55 * smoothstep(0.62, 0.8, streak) * step(0.0, top);

  float dots = mix(halftone(dp, tone), tone, fast * 0.85);
  col = mix(grain(col, n), overprint(col, 0.95), dots);
  // Shadows: one more pass of ink dots. They belong to what stands there, so they do not run with the street.
  float shade = 0.0;
  for (int i = 0; i < ${MAX_SHADOWS}; i++) {
    vec4 s = uShade[i];
    if (s.z <= 0.0) continue;
    float q = length((vP - s.xy) / s.zw);
    shade = max(shade, 0.46 * smoothstep(1.0, 0.82, q));
  }
  col = mix(col, ink, halftone(vP * vec2(1.0, 1.0), shade));
  finalColor = vec4(mix(col, ink, line), 1.0);
}
`;

export class GroundPlane extends Plane {
  constructor(s: GroundStyle) {
    super('ground', groundFragment(s), { uMove: 1, uGrain: 1, uShade: MAX_SHADOWS, ...(s.late && { uHour: 1 }) });
  }

  /** `run` = lane units travelled since the start of the game. Everything is wrapped here, in doubles. No width: nothing to see. */
  update(box: Rect, run: number, speed: number, shadows: readonly { x: number; y: number; rx: number; ry: number }[], hour = 0): void {
    this.view.visible = box.width > 0;
    if (!this.view.visible) return;
    const m = this.values.uMove!;
    this.values.uHour?.set(hour < 2 ? [hour, 0, 0, 0] : [0, 1 - 0.6 * Math.max(0, (hour - 2.8) / 0.2), 0, 0]);
    m[0] = wrap(run, TILE * 3);
    m[1] = speed;
    const [dx, dy] = wrapDots(run);
    m[2] = dx;
    m[3] = dy;
    const g = this.values.uGrain!;
    g[0] = wrap(0.829 * run * 0.0052, 1);
    g[1] = wrap(0.559 * run * 0.0052 * GRAIN_SIGN, 1);
    g[2] = wrap(run / 700, 100);
    const s = this.values.uShade!;
    s.fill(0);
    shadows.slice(0, MAX_SHADOWS).forEach((q, i) => s.set([q.x, q.y, q.rx, q.ry], i * 4));
    this.cover({ x: box.x, y: Math.max(box.y, ROW_Y), width: box.width, height: box.y + box.height - Math.max(box.y, ROW_Y) });
  }
}

export const wrap = (x: number, m: number): number => x - Math.floor(x / m) * m;

// grainAt() turns by mat2(0.829, -0.559, 0.559, 0.829), given by columns: x' = 0.829 x + 0.559 y, y' = -0.559 x + 0.829 y.
const GRAIN_SIGN = -1;

/** The same place on the grid of dots as (run, 0), but near the origin, so that floats stay exact on long journeys. */
function wrapDots(run: number): [number, number] {
  const c = Math.cos(DOT_ANGLE);
  const s = Math.sin(DOT_ANGLE);
  // halftone(): grid = [c, -s; s, c] by columns, so u = c x + s y, v = -s x + c y.
  const u = wrap((c * run) / DOT_PITCH, 1) * DOT_PITCH;
  const v = wrap((-s * run) / DOT_PITCH, 1) * DOT_PITCH;
  return [c * u - s * v, s * u + c * v];
}

/** The same for the grain of an InkBatch: moving its pin by the result changes nothing that can be seen. */
export function wrapPin(x: number, y: number): [number, number] {
  const u = wrap((0.829 * x + 0.559 * y) * 0.0052, 1) / 0.0052;
  const v = wrap((-0.559 * x + 0.829 * y) * 0.0052, 1) / 0.0052;
  const k = 0.829 * 0.829 + 0.559 * 0.559;
  return [(0.829 * u - 0.559 * v) / k, (0.559 * u + 0.829 * v) / k];
}
